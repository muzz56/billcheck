# lib/core

The portable heart of BillCheck: plain TypeScript with **zod as its only runtime dependency**. No DOM, Node, Next.js or network code. pdf.js and Tesseract (text extraction) live in `lib/client`, outside core. A test (`tests/core-contract.test.ts`) fails if core imports anything but `zod` and its own files, or touches `window`, `document`, `navigator`, `fetch`, `process` and similar.

The website, the offline mode and the React Native (Expo) app all import these files directly.

Runtime notes for other JavaScript engines:
- `redact.ts` uses ES2018 RegExp features: lookbehind, Unicode property escapes (`\p{L}`) and the `u`/`y` flags. Check that your engine supports them.
- `schema.ts` calls `z.config({ jitless: true })` when imported, so zod never generates code at runtime (needed for a strict CSP). This setting applies to every zod schema in the app.
- `scripts.ts` formats money with `Intl.NumberFormat` and a currency code.

## Flow

```
bill text ──redact()──▶ redacted text ──▶ analyzeWithRules()  (offline, on device)
                                     └──▶ /api/analyze → Claude → normalizeAnalysis()  (online)
                                                   │
                         Analysis ◀────────────────┘
                            ├─ computeChanges()      "what changed" between the two latest bills
                            ├─ totals()              estimated monthly / yearly saving
                            └─ buildCallScript(), buildMessage()
```

## Public functions

| File | Export | What it does |
|---|---|---|
| `redact.ts` | `redact(text, extraTerms?)` | Replaces names, addresses, account/phone/card numbers and emails with placeholders such as `[NAME]` or `[ACCOUNT #]`. Returns `{ text, redactions, segments, counts }`. Keeps toll-free provider numbers and every amount. |
| `rules.ts` | `analyzeWithRules(bills)` | Offline analyzer: `{ label, text }[]` → `Analysis`. Same output shape as the model. |
| | `parseLines(text)`, `categorize(description, amount)`, `detectStatementDate(text)` | Building blocks of the rules engine. |
| | `notes(analysis)` | Up to 3 plain-language notes from the latest bill: "nothing changed apart from taxes", company fees named like taxes, and the tax total. `analyzeWithRules` uses it; it works on any `Analysis`. |
| | `detectCurrency(text)`, `detectProvider(text)` | ISO currency code (from £, €, Canadian tax names or postal codes, else USD) and the provider name from the first line with no digits or placeholders (else "your provider"). |
| | `CHARGE_PATTERNS` | Frozen table of the charge-type regexes (`lateFee`, `governmentTax`, `oneTime`, `equipment`, `companyFee`, `addOn`, `plan`, `avoidableFee`, `overage`, `devicePayment`, `autopay`, `promo`...). `categorize()` and every rules flag check use it, so other code can share one source. All are case-insensitive and have no `g` flag, so `.test()` is safe to reuse. |
| `changes.ts` | `computeChanges(analysis)` | Compares the latest bill with the one before it (by `chronology`), matching line items by `key`. Returns `ChangeReport \| null` (null for one bill). |
| | `lineKey(description)` | Fallback key from a printed description (lowercase words, no numbers or brackets). |
| | `chronologyOf(a)`, `latestBillOf(a)` | Validated bill order and the latest bill number. |
| | `isTaxLikeFee(item)`, `isFinalMonth(description)` | Company fees named like taxes; credits in their last month ("12 of 12"). |
| `normalize.ts` | `normalizeAnalysis(a, billCount)` | Makes model output safe to show: unique ids, valid bill numbers and links, savings capped at the charge. |
| | `totals(a)` | `{ monthly, oneTime, yearly }` from the flags. |
| `scripts.ts` | `buildCallScript(a, flags)`, `buildMessage(a, flags)`, `money(n, currency)` | Editable call script and email/chat message. |
| `prompt.ts` | `SYSTEM_PROMPT`, `buildUserMessage(bills)` | What the server sends to Claude. |
| `pricing.ts` | `costUsd(model, usage)` | Estimated cost of a model call (for the eval). |
| `schema.ts` | `AnalysisSchema`, `LineItemSchema`, `FlagSchema`, `AnalyzeRequestSchema`, `LIMITS`, labels | The contract (below). |
| `billText.ts`, `samples.ts` | `renderBill(spec)`, `billTotal(spec)`, `SAMPLE_CASES`, `sampleBills(c)` | Fictional bills rendered to realistic statement text. |

## The analysis schema

Source of truth: `schema.ts` (zod). JSON Schema export: [`docs/analysis.schema.json`](../../docs/analysis.schema.json).

```ts
Analysis {
  serviceType: "mobile" | "internet" | "tv" | "electricity" | "gas" | "water" | "bundle" | "other"
  currency: string            // ISO code: USD, CAD, GBP...
  providerLabel: string       // as printed, or "your provider"
  billTotals: number[]        // total current charges per bill, in the order given
  chronology: number[]        // bill numbers oldest → newest, e.g. [2, 1]
  lineItems: LineItem[]
  flags: Flag[]
  notes: string[]             // up to 3 plain-language observations
}
LineItem {
  id: string                  // li1, li2... unique across bills
  key: string                 // same on every bill for the same charge ("device-protection")
  bill: number                // 1-based, order given
  description: string
  amount: number              // credits negative
  category: "plan" | "equipment" | "add_on" | "company_fee" | "government_tax"
          | "discount" | "usage" | "one_time" | "late_fee" | "other"
  recurring: boolean
}
Flag {
  type: "avoidable_fee" | "promo_ending" | "price_increase" | "add_on" | "equipment_rental" | "late_fee"
      | "one_time_charge" | "device_payment" | "missing_discount" | "usage_charge"
  lineItemIds: string[]
  title, explanation, ask: string
  estimatedMonthlySaving: number   // ≥ 0
  estimatedOneTimeRefund: number   // ≥ 0
  confidence: "high" | "medium" | "low"
}
AnalyzeRequest  { bills: { label: string; text: string }[] }   // 1–4 bills, ≤12,000 chars each, ≤30,000 total
AnalyzeResponse { analysis: Analysis; engine: "claude" | "rules"; notice?: string; usage?: {...} }
```

`computeChanges` returns `Change { kind, description, category, before, after, delta, pct, lineItemIds }`. The kinds are `price_increase`, `new_charge`, `credit_ended`, `credit_ending`, `plan_change`, `one_time`, `price_decrease`, `removed_charge` and `new_credit`. Taxes are left out of the list and summed in `taxDelta`.

## Eval data

[`eval/cases.json`](../../eval/cases.json) holds all 34 fictional cases (47 statements, 13 month-over-month pairs). Each case has the bill specs, the rendered statement text, and the expected line items, flags, chronology and changes. It can be imported from TypeScript (`import cases from "../eval/cases.json"`) or read from any language. It's generated from `eval/cases.ts` by `npm run export:core`, and a test fails if it's out of date.
