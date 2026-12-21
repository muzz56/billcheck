/**
 * Ground truth for one eval case, derived from its fictional bill specs.
 * Shared by the runner (eval/run.ts) and the JSON export (eval/cases.json).
 */
import { billTotal, type BillSpec } from "../lib/core/billText";
import { computeChanges, lineKey, type Change } from "../lib/core/changes";
import type { Category, FlagType } from "../lib/core/schema";

export interface ExpectedItem {
  /** "<bill>:<index>" within the case. */
  key: string;
  bill: number;
  description: string;
  amount: number;
  category: Category;
  recurring: boolean;
  /** Stable charge key used to compare months. */
  lineKey: string;
  flag?: FlagType;
}

export function expectedItems(specs: BillSpec[]): ExpectedItem[] {
  return specs.flatMap((b, bi) =>
    b.items.map((it, ii) => ({
      key: `${bi + 1}:${ii}`,
      bill: bi + 1,
      description: it.d,
      amount: it.a,
      category: it.c,
      recurring: it.r,
      lineKey: it.k ?? lineKey(it.d),
      ...(it.flag ? { flag: it.flag } : {}),
    })),
  );
}

/** Bill numbers oldest to newest by statement date. */
export function expectedChronology(specs: BillSpec[]): number[] {
  return specs.map((_, i) => i + 1).sort((x, y) => specs[x - 1].issueDate.localeCompare(specs[y - 1].issueDate));
}

/** "What changed", by running the app's diff on the specs' exact line items. */
export function expectedChanges(specs: BillSpec[]): Change[] {
  if (specs.length < 2) return [];
  const items = expectedItems(specs);
  const lineItems = items.map((e) => ({
    id: `e${e.key}`,
    key: e.lineKey,
    bill: e.bill,
    description: e.description,
    amount: e.amount,
    category: e.category,
    recurring: e.recurring,
  }));
  const flags = items
    .filter((e) => e.flag === "promo_ending")
    .map((e) => ({
      type: "promo_ending" as const,
      lineItemIds: [`e${e.key}`],
      title: "",
      explanation: "",
      ask: "",
      estimatedMonthlySaving: 0,
      estimatedOneTimeRefund: 0,
      confidence: "medium" as const,
    }));
  return computeChanges({ lineItems, flags, chronology: expectedChronology(specs), billTotals: specs.map(billTotal) })?.changes ?? [];
}
