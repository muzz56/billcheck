/**
 * Shared types for BillCheck. This folder (lib/core) has no Next.js, DOM or
 * Node dependencies, so a future Expo app can import it unchanged.
 */
import { z } from "zod";

// No runtime code generation: keeps the strict CSP (no unsafe-eval) quiet in the browser.
z.config({ jitless: true });

export const CATEGORIES = [
  "plan",
  "equipment",
  "add_on",
  "company_fee",
  "government_tax",
  "discount",
  "usage",
  "one_time",
  "late_fee",
  "other",
] as const;

export const FLAG_TYPES = [
  "avoidable_fee",
  "promo_ending",
  "price_increase",
  "add_on",
  "equipment_rental",
  "late_fee",
  "one_time_charge",
  "device_payment",
  "missing_discount",
  "usage_charge",
] as const;

export const SERVICE_TYPES = [
  "mobile",
  "internet",
  "tv",
  "electricity",
  "gas",
  "water",
  "bundle",
  "other",
] as const;

export const LineItemSchema = z.object({
  id: z.string().describe("Short id like li1, li2. Unique across all bills."),
  key: z
    .string()
    .describe(
      "Stable kebab-case name for this charge that is identical on every bill where the same charge appears, even if the amount or wording changes slightly, e.g. 'plan', 'line-2-plan', 'device-protection', 'modem-rental', 'loyalty-credit', 'sales-tax'.",
    ),
  bill: z
    .number()
    .int()
    .describe("1-based index of the bill this charge appears on, in the order given."),
  description: z.string().describe("The charge name as printed, without amounts."),
  amount: z
    .number()
    .describe("Amount in the bill's currency. Credits and discounts are negative."),
  category: z.enum(CATEGORIES),
  recurring: z
    .boolean()
    .describe("True if it repeats every bill (plan, rental, monthly fee). False for one-time or usage."),
});

export const FlagSchema = z.object({
  type: z.enum(FLAG_TYPES),
  lineItemIds: z.array(z.string()).describe("Line items this flag is about."),
  title: z.string().describe("Plain title, under 60 characters."),
  explanation: z
    .string()
    .describe("One or two sentences: why this charge is worth questioning, in plain words."),
  ask: z
    .string()
    .describe(
      "One sentence the customer can say to the provider, e.g. 'Please remove the $4.99 paper bill fee and switch me to e-billing.'",
    ),
  estimatedMonthlySaving: z
    .number()
    .describe("Realistic recurring monthly saving if the provider agrees. 0 for one-time charges or if unknown."),
  estimatedOneTimeRefund: z
    .number()
    .describe("Refund or credit for one-time charges (late fee, visit fee) if the provider agrees, else 0."),
  confidence: z.enum(["high", "medium", "low"]),
});

export const AnalysisSchema = z.object({
  serviceType: z.enum(SERVICE_TYPES),
  currency: z.string().describe("ISO currency code, e.g. USD, CAD, EUR."),
  providerLabel: z
    .string()
    .describe("Provider name as printed on the bill, or 'your provider' if unclear."),
  billTotals: z
    .array(z.number())
    .describe("Total current charges for each bill, in the order given."),
  chronology: z
    .array(z.number().int())
    .describe("Bill numbers ordered oldest to newest by statement date, e.g. [2, 1] if bill 2 is older. [1] for one bill."),
  lineItems: z.array(LineItemSchema),
  flags: z.array(FlagSchema),
  notes: z
    .array(z.string())
    .describe("Up to 3 short observations that are not flags, e.g. 'Taxes look normal for your area.'"),
});

export type Category = (typeof CATEGORIES)[number];
export type FlagType = (typeof FLAG_TYPES)[number];
export type ServiceType = (typeof SERVICE_TYPES)[number];
export type LineItem = z.infer<typeof LineItemSchema>;
export type Flag = z.infer<typeof FlagSchema>;
export type Analysis = z.infer<typeof AnalysisSchema>;

/** Limits shared by the client (to warn early) and the server (to enforce). */
export const LIMITS = {
  maxBills: 4,
  maxCharsPerBill: 12_000,
  maxTotalChars: 30_000,
  minCharsPerBill: 40,
} as const;

export const BillInputSchema = z.object({
  label: z.string().max(80),
  text: z.string().min(LIMITS.minCharsPerBill).max(LIMITS.maxCharsPerBill),
});

export const AnalyzeRequestSchema = z
  .object({
    bills: z.array(BillInputSchema).min(1).max(LIMITS.maxBills),
  })
  .refine((v) => v.bills.reduce((n, b) => n + b.text.length, 0) <= LIMITS.maxTotalChars, {
    message: `Bills are too long together (limit ${LIMITS.maxTotalChars} characters).`,
  });

export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export type Engine = "claude" | "rules";

export interface AnalyzeResponse {
  analysis: Analysis;
  engine: Engine;
  /** Shown to the user when the AI was unavailable and rules were used. */
  notice?: string;
  /** Token usage and estimated cost of the model call (for the eval). */
  usage?: {
    model: string;
    inputTokens: number;
    outputTokens: number;
    costUsd: number;
  };
}

export const CATEGORY_LABELS: Record<Category, string> = {
  plan: "Plan",
  equipment: "Equipment",
  add_on: "Add-on",
  company_fee: "Company fee",
  government_tax: "Tax",
  discount: "Discount",
  usage: "Usage",
  one_time: "One-time",
  late_fee: "Late fee",
  other: "Other",
};

export const FLAG_LABELS: Record<FlagType, string> = {
  avoidable_fee: "Avoidable fee",
  promo_ending: "Promo ending",
  price_increase: "Price increase",
  add_on: "Add-on",
  equipment_rental: "Equipment rental",
  late_fee: "Late fee",
  one_time_charge: "One-time charge",
  device_payment: "Device payment",
  missing_discount: "Missing discount",
  usage_charge: "Usage charge",
};
