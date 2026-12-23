import { describe, expect, it } from "vitest";
import { analyzeWithRules, categorize, CHARGE_PATTERNS, detectCurrency, detectProvider, notes, parseLines } from "@/lib/core/rules";
import { normalizeAnalysis, totals } from "@/lib/core/normalize";
import { buildCallScript, buildMessage } from "@/lib/core/scripts";
import { AnalyzeRequestSchema, LIMITS, type Analysis } from "@/lib/core/schema";

describe("rules", () => {
  it("parses amounts on the same line and on the next line", () => {
    const { items } = parseLines("Modem rental ........ $14.00\nLate payment charge\n$8.50\nPromo credit   -25.00\nTotal amount due   $97.50");
    expect(items).toEqual([
      { description: "Modem rental", amount: 14 },
      { description: "Late payment charge", amount: 8.5 },
      { description: "Promo credit", amount: -25 },
    ]);
  });

  it("separates company fees from government taxes", () => {
    expect(categorize("Regulatory cost recovery fee", 2.25)).toBe("company_fee");
    expect(categorize("911 emergency service fee", 1.4)).toBe("government_tax");
    expect(categorize("HST 13%", 16.18)).toBe("government_tax");
    expect(categorize("Wi-Fi gateway rental", 14)).toBe("equipment");
  });

  it("flags price increases across two bills", () => {
    const a = analyzeWithRules([
      { label: "Bill 1", text: "Essentials plan ...... $45.00\nState sales tax ...... $2.95" },
      { label: "Bill 2", text: "Essentials plan ...... $50.00\nState sales tax ...... $3.28" },
    ]);
    const f = a.flags.find((x) => x.type === "price_increase");
    expect(f?.estimatedMonthlySaving).toBe(5);
    expect(a.flags.some((x) => x.lineItemIds.some((id) => a.lineItems.find((l) => l.id === id)?.category === "government_tax"))).toBe(false);
  });
});

describe("normalize", () => {
  const base: Analysis = {
    serviceType: "internet",
    currency: "usd",
    providerLabel: "X",
    billTotals: [100],
    chronology: [1],
    lineItems: [
      { id: "li1", key: "modem-rental", bill: 1, description: "Modem rental", amount: 14, category: "equipment", recurring: true },
      { id: "li1", key: "late-fee", bill: 3, description: "Late fee", amount: 8.5, category: "late_fee", recurring: false },
    ],
    flags: [
      { type: "equipment_rental", lineItemIds: ["li1", "nope"], title: "Modem", explanation: "", ask: "", estimatedMonthlySaving: 99, estimatedOneTimeRefund: 0, confidence: "medium" },
      { type: "late_fee", lineItemIds: ["missing"], title: "Late", explanation: "", ask: "", estimatedMonthlySaving: 0, estimatedOneTimeRefund: 8.5, confidence: "medium" },
    ],
    notes: ["a", "b", "c", "d"],
  };

  it("fixes duplicate ids, clamps savings and bill numbers, drops dangling flags", () => {
    const n = normalizeAnalysis(base, 1);
    expect(new Set(n.lineItems.map((l) => l.id)).size).toBe(2);
    expect(n.lineItems[1].bill).toBe(1);
    expect(n.flags).toHaveLength(1);
    expect(n.flags[0].estimatedMonthlySaving).toBe(14);
    expect(n.currency).toBe("USD");
    expect(n.notes).toHaveLength(3);
    expect(totals(n)).toEqual({ monthly: 14, oneTime: 0, yearly: 168 });
  });

  it("builds scripts with amounts and placeholders, never personal data", () => {
    const n = normalizeAnalysis(base, 1);
    n.flags[0].ask = "Please remove the $14.00 modem rental.";
    expect(buildCallScript(n, n.flags)).toContain("($14.00)");
    expect(buildMessage(n, n.flags)).toContain("[your account number]");
  });
});

describe("request validation", () => {
  it("rejects too many bills and oversized text", () => {
    const bill = { label: "Bill", text: "x".repeat(100) };
    expect(AnalyzeRequestSchema.safeParse({ bills: Array(LIMITS.maxBills + 1).fill(bill) }).success).toBe(false);
    expect(AnalyzeRequestSchema.safeParse({ bills: [{ label: "B", text: "x".repeat(LIMITS.maxCharsPerBill + 1) }] }).success).toBe(false);
    expect(AnalyzeRequestSchema.safeParse({ bills: [bill] }).success).toBe(true);
  });
});

describe("rules building blocks for the mobile app", () => {
  it("detects currency and provider from statement text", () => {
    expect(detectCurrency("Total £42.00")).toBe("GBP");
    expect(detectCurrency("Total €42.00")).toBe("EUR");
    expect(detectCurrency("HST 13%  $5.20")).toBe("CAD");
    expect(detectCurrency("Vancouver BC V5K 0A1")).toBe("CAD");
    expect(detectCurrency("Total $42.00")).toBe("USD");
    expect(detectProvider("FERNWAY FIBRE\nAccount 1234\n")).toBe("Fernway Fibre");
    expect(detectProvider("[NAME]\n123 Main St")).toBe("your provider");
  });

  it("notes() matches the notes analyzeWithRules returns", () => {
    const bills = [
      { label: "Oct", text: "Statement date: Oct 1, 2026\nPlan  $50.00\nNetwork access fee  $3.00\nHST  $6.89\nTotal amount due  $59.89" },
      { label: "Nov", text: "Statement date: Nov 1, 2026\nPlan  $50.00\nNetwork access fee  $3.00\nHST  $6.89\nTotal amount due  $59.89" },
    ];
    const a = analyzeWithRules(bills);
    expect(notes(a)).toEqual(a.notes);
    expect(a.notes[0]).toBe("Nothing changed between these two bills apart from taxes.");
    expect(a.notes.some((n) => n.startsWith("Network access fee is a company fee"))).toBe(true);
  });

  it("CHARGE_PATTERNS are case-insensitive, stateless and drive categorize()", () => {
    for (const [name, re] of Object.entries(CHARGE_PATTERNS)) {
      expect(re.flags, name).toContain("i");
      expect(re.flags, name).not.toContain("g");
      expect(re.flags, name).not.toContain("y");
    }
    expect(Object.isFrozen(CHARGE_PATTERNS)).toBe(true);
    expect(CHARGE_PATTERNS.overage.test("DATA OVERAGE")).toBe(true);
    expect(CHARGE_PATTERNS.autopay.test("Autopay discount")).toBe(true);
    expect(categorize("Modem rental", 12)).toBe("equipment");
  });
});
