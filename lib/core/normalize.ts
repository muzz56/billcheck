import { chronologyOf, lineKey } from "./changes";
import type { Analysis, Flag } from "./schema";

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Makes model output safe to render: valid bill numbers, links that point at
 * real line items, savings that are positive and never larger than the charge.
 */
export function normalizeAnalysis(a: Analysis, billCount: number): Analysis {
  const seen = new Set<string>();
  const lineItems = a.lineItems
    .filter((li) => Number.isFinite(li.amount) && li.description.trim())
    .map((li, i) => {
      let id = li.id?.trim() || `li${i + 1}`;
      if (seen.has(id)) id = `${id}_${i}`;
      seen.add(id);
      return {
        ...li,
        id,
        key: (li.key ?? "").trim().slice(0, 60) || lineKey(li.description),
        bill: Math.min(Math.max(1, Math.round(li.bill || 1)), billCount),
        amount: round(li.amount),
        description: li.description.trim().slice(0, 140),
      };
    });
  const byId = new Map(lineItems.map((li) => [li.id, li]));

  const flags: Flag[] = [];
  for (const f of a.flags) {
    const linked = f.lineItemIds.filter((id) => byId.has(id));
    if (linked.length === 0) continue;
    const maxAmount = Math.max(...linked.map((id) => Math.abs(byId.get(id)!.amount)));
    const monthly = Math.min(Math.abs(f.estimatedMonthlySaving || 0), maxAmount);
    const oneTime = Math.min(Math.abs(f.estimatedOneTimeRefund || 0), maxAmount);
    const key = `${f.type}:${linked.join(",")}`;
    if (flags.some((x) => `${x.type}:${x.lineItemIds.join(",")}` === key)) continue;
    flags.push({
      ...f,
      lineItemIds: linked,
      title: f.title.trim().slice(0, 90),
      estimatedMonthlySaving: round(monthly),
      estimatedOneTimeRefund: round(oneTime),
    });
  }

  const billTotals = a.billTotals.slice(0, billCount).map(round);
  return {
    ...a,
    chronology: chronologyOf({ chronology: a.chronology, billTotals: Array(billCount).fill(0), lineItems }),
    currency: /^[A-Z]{3}$/.test(a.currency) ? a.currency : "USD",
    billTotals,
    lineItems,
    flags,
    notes: a.notes.slice(0, 3),
  };
}

export function totals(a: Analysis) {
  const monthly = round(a.flags.reduce((s, f) => s + f.estimatedMonthlySaving, 0));
  const oneTime = round(a.flags.reduce((s, f) => s + f.estimatedOneTimeRefund, 0));
  return { monthly, oneTime, yearly: round(monthly * 12 + oneTime) };
}
