/**
 * "What changed since last bill": a deterministic diff of the two most recent
 * bills, computed from the line items either engine returns. The eval runs
 * the same function on the fictional bill specs to get its ground truth.
 */
import type { Analysis, Category, LineItem } from "./schema";

export const CHANGE_KINDS = [
  "price_increase",
  "new_charge",
  "credit_ended",
  "credit_ending",
  "plan_change",
  "one_time",
  "price_decrease",
  "removed_charge",
  "new_credit",
] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];

export const CHANGE_LABELS: Record<ChangeKind, string> = {
  price_increase: "Went up",
  new_charge: "New charge",
  credit_ended: "Credit ended",
  credit_ending: "Credit ends next bill",
  plan_change: "Plan changed",
  one_time: "One-time",
  price_decrease: "Went down",
  removed_charge: "No longer charged",
  new_credit: "New credit",
};

export interface Change {
  kind: ChangeKind;
  description: string;
  category: Category;
  /** Amount on the previous bill, or null if the charge is new. */
  before: number | null;
  /** Amount on the latest bill, or null if the charge is gone. */
  after: number | null;
  /** Effect on the bill: positive means you pay more. For credit_ending, the rise expected next bill. */
  delta: number;
  /** Percentage change for a charge on both bills, else null. */
  pct: number | null;
  lineItemIds: string[];
}

export interface ChangeReport {
  previousBill: number;
  latestBill: number;
  totalBefore: number;
  totalAfter: number;
  /** Change in taxes and government charges, which follow the rest. */
  taxDelta: number;
  changes: Change[];
  /** Total of the increases you could question (excludes one-time and credit_ending). */
  increases: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** A key from a printed description: lowercase words, no numbers, dates or brackets. */
export function lineKey(description: string): string {
  return description
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/\b\d+\s*of\s*\d+\b/g, " ")
    .replace(/[^a-z]+/g, " ")
    .replace(/\b(month|months|mo|monthly|charge|charges)\b/g, " ")
    .trim()
    .replace(/\s+/g, "-");
}

function cleanKey(k: string | undefined, description: string) {
  const v = (k ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return v || lineKey(description);
}

/** Bill numbers oldest to newest; falls back to the order given. */
export function chronologyOf(a: Pick<Analysis, "chronology" | "billTotals" | "lineItems">): number[] {
  const n = Math.max(1, a.billTotals.length, ...a.lineItems.map((l) => l.bill));
  const c = a.chronology ?? [];
  const valid = c.length === n && new Set(c).size === n && c.every((b) => Number.isInteger(b) && b >= 1 && b <= n);
  return valid ? c : Array.from({ length: n }, (_, i) => i + 1);
}

export function latestBillOf(a: Pick<Analysis, "chronology" | "billTotals" | "lineItems">): number {
  const c = chronologyOf(a);
  return c[c.length - 1];
}

/** True when a promo or credit shows it is in its last month, e.g. "12 of 12". */
export function isFinalMonth(description: string) {
  const m = description.match(/\b(\d+)\s*(?:of|\/)\s*(\d+)\b/i);
  return Boolean(m && m[1] === m[2]);
}

/**
 * Company fees that are named like taxes or government charges. They're set
 * by the provider, unlike real taxes, so the app explains them separately.
 */
export const TAX_LIKE_FEE =
  /\b(regulatory|recovery|administrative|admin\b|network access|access fee|line access|broadcast|regional sports|sports fee|cost recovery|compliance|connectivity fee|infrastructure|universal connectivity|federal programs|carrier|911 cost)\b/i;

export function isTaxLikeFee(li: Pick<LineItem, "category" | "description">) {
  return li.category === "company_fee" && TAX_LIKE_FEE.test(li.description);
}

const RECURRING_CATS: Category[] = ["plan", "equipment", "add_on", "company_fee", "other"];

export function computeChanges(
  a: Pick<Analysis, "chronology" | "billTotals" | "lineItems" | "flags">,
): ChangeReport | null {
  const order = chronologyOf(a);
  if (order.length < 2) return null;
  const latestBill = order[order.length - 1];
  const previousBill = order[order.length - 2];

  // Group each bill's items by key; repeats of one key (two lines on one plan) pair up in order.
  const keyed = (bill: number) => {
    const map = new Map<string, LineItem[]>();
    for (const li of a.lineItems.filter((l) => l.bill === bill)) {
      const k = cleanKey(li.key, li.description);
      map.set(k, [...(map.get(k) ?? []), li]);
    }
    return map;
  };
  const prev = keyed(previousBill);
  const next = keyed(latestBill);

  const pairs: { before?: LineItem; after?: LineItem }[] = [];
  for (const k of new Set([...prev.keys(), ...next.keys()])) {
    const p = prev.get(k) ?? [];
    const n = next.get(k) ?? [];
    for (let i = 0; i < Math.max(p.length, n.length); i++) pairs.push({ before: p[i], after: n[i] });
  }

  // Second pass: unmatched items whose printed descriptions match after normalizing.
  const lonelyBefore = pairs.filter((x) => x.before && !x.after);
  for (const pr of pairs.filter((x) => x.after && !x.before)) {
    const mate = lonelyBefore.find((x) => !x.after && lineKey(x.before!.description) === lineKey(pr.after!.description));
    if (mate) {
      mate.after = pr.after;
      pr.after = undefined;
    }
  }

  const promoEndingIds = new Set(a.flags.filter((f) => f.type === "promo_ending").flatMap((f) => f.lineItemIds));
  const changes: Change[] = [];
  let taxDelta = 0;
  const removedPlans: LineItem[] = [];
  const newPlans: LineItem[] = [];

  for (const { before: b, after: n } of pairs) {
    if (!b && !n) continue;
    const li = (n ?? b)!;
    if (li.category === "government_tax") {
      taxDelta += (n?.amount ?? 0) - (b?.amount ?? 0);
      continue;
    }
    const base = { description: li.description, category: li.category };

    if (n && (n.category === "one_time" || n.category === "late_fee" || (n.category === "usage" && !n.recurring))) {
      if (n.amount > 0) {
        changes.push({ ...base, kind: "one_time", before: b?.amount ?? null, after: n.amount, delta: n.amount, pct: null, lineItemIds: [n.id] });
      }
      continue;
    }
    if (!n) {
      if (b!.category === "one_time" || b!.category === "late_fee" || b!.category === "usage") continue;
      if (b!.amount < 0) {
        changes.push({ ...base, kind: "credit_ended", before: b!.amount, after: null, delta: round(-b!.amount), pct: null, lineItemIds: [b!.id] });
      } else if (b!.category === "plan") {
        removedPlans.push(b!);
      } else if (RECURRING_CATS.includes(b!.category)) {
        changes.push({ ...base, kind: "removed_charge", before: b!.amount, after: null, delta: round(-b!.amount), pct: null, lineItemIds: [b!.id] });
      }
      continue;
    }
    if (!b) {
      if (n.amount < 0) {
        changes.push({ ...base, kind: "new_credit", before: null, after: n.amount, delta: round(n.amount), pct: null, lineItemIds: [n.id] });
      } else if (n.category === "plan") {
        newPlans.push(n);
      } else if (RECURRING_CATS.includes(n.category)) {
        changes.push({ ...base, kind: "new_charge", before: null, after: n.amount, delta: round(n.amount), pct: null, lineItemIds: [n.id] });
      }
      continue;
    }
    // On both bills.
    if (n.category === "usage" && n.recurring) continue; // metered utility usage moves every month
    const delta = round(n.amount - b.amount);
    if (Math.abs(delta) >= 0.01) {
      changes.push({
        ...base,
        kind: delta > 0 ? "price_increase" : "price_decrease",
        before: b.amount,
        after: n.amount,
        delta,
        pct: b.amount > 0 ? round((delta / b.amount) * 100) : null,
        lineItemIds: [b.id, n.id],
      });
    }
    if (n.amount < 0 && (isFinalMonth(n.description) || promoEndingIds.has(n.id))) {
      changes.push({ ...base, kind: "credit_ending", before: b.amount, after: n.amount, delta: round(-n.amount), pct: null, lineItemIds: [n.id] });
    }
  }

  // A credit that first appears on the latest bill already in its final month.
  for (const n of a.lineItems.filter((l) => l.bill === latestBill && l.amount < 0)) {
    if (changes.some((c) => c.lineItemIds.includes(n.id))) continue;
    if (isFinalMonth(n.description) || promoEndingIds.has(n.id)) {
      changes.push({ kind: "credit_ending", description: n.description, category: n.category, before: null, after: n.amount, delta: round(-n.amount), pct: null, lineItemIds: [n.id] });
    }
  }

  // A plan that disappears while another appears is a plan change.
  while (removedPlans.length && newPlans.length) {
    const b = removedPlans.shift()!;
    const n = newPlans.shift()!;
    const delta = round(n.amount - b.amount);
    changes.push({
      kind: "plan_change",
      description: `${b.description} → ${n.description}`,
      category: "plan",
      before: b.amount,
      after: n.amount,
      delta,
      pct: b.amount > 0 ? round((delta / b.amount) * 100) : null,
      lineItemIds: [b.id, n.id],
    });
  }
  for (const b of removedPlans) {
    changes.push({ kind: "removed_charge", description: b.description, category: b.category, before: b.amount, after: null, delta: round(-b.amount), pct: null, lineItemIds: [b.id] });
  }
  for (const n of newPlans) {
    changes.push({ kind: "new_charge", description: n.description, category: n.category, before: null, after: n.amount, delta: round(n.amount), pct: null, lineItemIds: [n.id] });
  }

  const rank = (k: ChangeKind) => CHANGE_KINDS.indexOf(k);
  changes.sort((x, y) => rank(x.kind) - rank(y.kind) || Math.abs(y.delta) - Math.abs(x.delta));

  const sumBill = (bill: number) => round(a.lineItems.filter((l) => l.bill === bill).reduce((s, l) => s + l.amount, 0));
  const totalBefore = a.billTotals[previousBill - 1] ?? sumBill(previousBill);
  const totalAfter = a.billTotals[latestBill - 1] ?? sumBill(latestBill);
  const increases = round(
    changes
      .filter((c) => ["price_increase", "new_charge", "credit_ended"].includes(c.kind) || (c.kind === "plan_change" && c.delta > 0))
      .reduce((s, c) => s + c.delta, 0),
  );

  return { previousBill, latestBill, totalBefore, totalAfter, taxDelta: round(taxDelta), changes, increases };
}
