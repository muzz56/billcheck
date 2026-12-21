import { describe, expect, it } from "vitest";
import { computeChanges, isTaxLikeFee, lineKey } from "@/lib/core/changes";
import { analyzeWithRules, detectStatementDate } from "@/lib/core/rules";
import { renderBill } from "@/lib/core/billText";
import { SAMPLE_CASES } from "@/lib/core/samples";
import type { Analysis, LineItem } from "@/lib/core/schema";

const li = (id: string, bill: number, description: string, amount: number, category: LineItem["category"], key?: string): LineItem => ({
  id,
  key: key ?? lineKey(description),
  bill,
  description,
  amount,
  category,
  recurring: !["one_time", "late_fee"].includes(category),
});

const base = (lineItems: LineItem[], chronology = [1, 2]): Analysis => ({
  serviceType: "mobile",
  currency: "USD",
  providerLabel: "Test",
  billTotals: chronology.map((_, i) => lineItems.filter((l) => l.bill === i + 1).reduce((s, l) => s + l.amount, 0)),
  chronology,
  lineItems,
  flags: [],
  notes: [],
});

describe("computeChanges", () => {
  it("finds increases, new charges, ended credits, plan changes and one-time charges, and ignores taxes", () => {
    const r = computeChanges(
      base([
        li("a1", 1, "Essentials plan", 45, "plan"),
        li("a2", 1, "Loyalty credit", -10, "discount"),
        li("a3", 1, "Admin fee", 3.49, "company_fee"),
        li("a4", 1, "Sales tax", 2.95, "government_tax"),
        li("b1", 2, "Unlimited plan", 60, "plan"),
        li("b3", 2, "Admin fee", 3.98, "company_fee"),
        li("b5", 2, "Device protection", 12, "add_on"),
        li("b6", 2, "SIM card", 15, "one_time"),
        li("b4", 2, "Sales tax", 3.5, "government_tax"),
      ]),
    )!;
    const kinds = r.changes.map((c) => `${c.kind}:${c.before}->${c.after}`);
    expect(kinds).toEqual([
      "price_increase:3.49->3.98",
      "new_charge:null->12",
      "credit_ended:-10->null",
      "plan_change:45->60",
      "one_time:null->15",
    ]);
    expect(r.changes[0].pct).toBeCloseTo(14.04, 1);
    expect(r.taxDelta).toBeCloseTo(0.55);
    expect(r.increases).toBeCloseTo(0.49 + 12 + 10 + 15);
  });

  it("uses chronology, not input order, to decide which bill is latest", () => {
    const r = computeChanges(base([li("a", 1, "Plan", 50, "plan"), li("b", 2, "Plan", 45, "plan")], [2, 1]))!;
    expect(r.latestBill).toBe(1);
    expect(r.changes[0]).toMatchObject({ kind: "price_increase", before: 45, after: 50 });
  });

  it("marks a credit in its final month as ending next bill", () => {
    const r = computeChanges(
      base([li("a", 1, "Welcome credit (5 of 6)", -15, "discount", "welcome-credit"), li("b", 2, "Welcome credit (6 of 6)", -15, "discount", "welcome-credit")]),
    )!;
    expect(r.changes).toEqual([expect.objectContaining({ kind: "credit_ending", delta: 15 })]);
  });

  it("returns no changes for identical bills and null for one bill", () => {
    const same = [li("a", 1, "Plan", 70, "plan"), li("b", 2, "Plan", 70, "plan")];
    expect(computeChanges(base(same))!.changes).toEqual([]);
    expect(computeChanges(base([li("a", 1, "Plan", 70, "plan")], [1]))).toBeNull();
  });
});

describe("tax-like fees", () => {
  it("separates company fees named like taxes from real taxes", () => {
    expect(isTaxLikeFee({ category: "company_fee", description: "Regulatory cost recovery fee" })).toBe(true);
    expect(isTaxLikeFee({ category: "company_fee", description: "Paper bill fee" })).toBe(false);
    expect(isTaxLikeFee({ category: "government_tax", description: "State 911 fee" })).toBe(false);
  });
});

describe("rules on two bills", () => {
  it("orders bills by statement date even when uploaded newest first", () => {
    const pair = SAMPLE_CASES.find((c) => c.id === "internet-compare")!;
    const [oct, nov] = pair.bills.map(renderBill);
    expect(detectStatementDate(oct)).toBeLessThan(detectStatementDate(nov)!);
    const a = analyzeWithRules([
      { label: "Bill 1", text: nov },
      { label: "Bill 2", text: oct },
    ]);
    expect(a.chronology).toEqual([2, 1]);
    const kinds = computeChanges(a)!.changes.map((c) => c.kind);
    expect(kinds).toEqual(expect.arrayContaining(["price_increase", "new_charge", "credit_ended"]));
    const types = a.flags.map((f) => f.type);
    expect(types).toEqual(expect.arrayContaining(["missing_discount", "promo_ending", "price_increase", "equipment_rental"]));
  });
});
