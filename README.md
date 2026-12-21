# BillCheck

**Find the fees you never agreed to.** BillCheck is a free web app that reads a phone, internet, TV or utility bill, finds the charges worth questioning (avoidable fees, add-ons, rentals, promos about to end, price increases), estimates the saving, and writes a polite, firm call script and email to get them removed.

Live: _set after deploy_ · No accounts, no ads, no tracking, no payments.

![BillCheck](docs/screenshot-desktop.png)

## The problem

People overpay on recurring bills without noticing: a paper-bill fee nobody asked for, a "free preview" that quietly became $15.99 a month, a modem rented for years, a loyalty credit in its final month, a plan that went up $5 with a one-line notice. Each one is small. Together they're often $20 to $60 a month, and getting them removed usually just takes asking.

The hard parts are reading a dense statement, knowing which charges are negotiable (company fees named to look like taxes) and which aren't (real taxes, regulated usage), and knowing what to say. BillCheck does those three things.

## How it works

1. **Add a bill.** Drop a PDF or photo, paste text, or try one of five fictional sample bills. Text is extracted in the browser: pdf.js for PDFs, Tesseract.js (OCR) for photos and scanned PDFs. Up to four bills can be compared.
2. **Check what's sent.** Personal details are replaced with placeholders on the device. The user sees the exact outgoing text, can compare it with the original, hide extra words, or edit it.
3. **Analyze.** A server route sends the redacted text to Claude, which returns structured line items and flags validated with zod. If the model is unavailable, a rule-based analyzer answers instead, and the UI says so.
4. **Ask.** Flags become an editable call script and an email/chat message. Users choose which charges to include.

## Privacy design

Privacy is a feature, not a footnote, so it's built into the flow:

- **The file never leaves the device.** PDFs and photos are read in the browser. Workers and the OCR language file are self-hosted under `/vendor`, so no third-party CDN is contacted.
- **Redaction runs twice.** [`lib/core/redact.ts`](lib/core/redact.ts) replaces names (after labels like "Customer:" and on the line above a street address, plus every repeat), street addresses, PO boxes, US ZIP, Canadian and UK postcodes, labeled account/reference/meter numbers, any long digit run, phone numbers, emails and card digits. Toll-free numbers are kept because they're the provider's. The server runs the same redaction again before calling the model.
- **The user approves the exact text.** Nothing is sent until they press Analyze on the review screen.
- **No file names, no storage, no logs of content.** Bills are sent as "Bill 1", "Bill 2". The API route keeps nothing and logs only an error reason code.
- **No cookies, no analytics.** The only thing saved is the theme choice in `localStorage`. Rate limiting uses a one-way hash of the IP, kept in memory only.
- A test checks that no customer name, street, account number, phone or email from any of the 25 eval bills survives redaction, and that every charge amount does.

The [privacy page](app/privacy/page.tsx) says this in plain language, including that redaction can miss unusual cases.

## Architecture

```
app/
  page.tsx                landing page (server component) + <BillChecker/>
  api/analyze/route.ts    POST: validate → rate limit → redact again → Claude → fallback to rules
  privacy/, not-found, error, global-error, sitemap, robots, manifest, OG image, icons
components/
  BillChecker.tsx         add → review → analyzing → results state machine
  Results.tsx             savings, breakdown, flags, charges table, call script / email
lib/core/                 shared, framework-free TypeScript (ready for an Expo app)
  schema.ts               zod schemas: Analysis, LineItem, Flag, request limits
  redact.ts               on-device redaction
  rules.ts                rule-based analyzer (fallback + eval baseline)
  prompt.ts               system prompt and bill message
  normalize.ts            makes model output safe to render (ids, links, savings caps)
  scripts.ts              call script and email builders
  billText.ts, samples.ts fictional bill specs rendered into realistic text
lib/server/
  claude.ts               Anthropic SDK call with structured output
  rateLimit.ts            per-IP sliding window + global cap
lib/client/extract.ts     pdf.js + Tesseract.js extraction
eval/                     25-bill eval set and runner
```

**Model call.** `client.beta.messages.parse()` with `output_config.format: betaZodOutputFormat(AnalysisSchema)`, so the response is validated against the same zod schema the UI uses, then passed through `normalizeAnalysis`. The default model is `claude-opus-5-5` at `effort: "low"` (extraction doesn't need deep reasoning), with server-side refusal fallback (`fallbacks: "default"`). `BILLCHECK_MODEL` and `BILLCHECK_EFFORT` env vars override both, e.g. `claude-haiku-5-5` for a much cheaper run. The prompt treats bill text as data and tells the model to ignore instructions inside it.

**Abuse and failure handling.** Request bodies are capped at 120 KB, at most 4 bills, 12,000 characters each and 30,000 total. Each IP gets 8 analyses per 10 minutes and 40 per day, with a global cap of 400 per hour per instance. Cross-site browser POSTs are rejected. Timeouts, rate limits, refusals, bad output or a missing key all fall back to the rules engine with a clear notice, and a network failure in the browser runs the rules engine on the device. `BILLCHECK_AI=off` is a kill switch.

**Security headers.** CSP (self only, `wasm-unsafe-eval` and `blob:` workers for OCR), `frame-ancestors 'none'`, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options`, COOP.

**Ready for Expo.** `lib/core` has no Next.js, DOM or Node imports. A React Native app can reuse the schemas, redaction, scripts and the `/api/analyze` contract (`AnalyzeRequest` → `AnalyzeResponse`). The route accepts requests without an `Origin` header, which is what native apps send.

## Eval

`npm run eval` renders 25 fictional bills (29 statements, including 4 two-month comparisons, CAD and GBP bills, and clean bills with nothing to flag) in four layouts: dotted columns, plain tables, one-cell-per-line (how pdf.js often splits PDFs), and noisy OCR-style text. Each goes through the same redaction as the app, then gets analyzed and scored against the labels in its spec.

- **Extraction accuracy:** share of expected line items found with the right amount, category and recurring flag.
- **Item recall / precision:** line items matched by bill and amount (best description match).
- **Flag precision / recall:** a flag counts when its type matches and it points at the expected line item.
- **Cost per bill:** from the API's token usage at list prices ([`lib/core/pricing.ts`](lib/core/pricing.ts)).

```bash
npm run eval -- --engine rules                       # offline baseline
ANTHROPIC_API_KEY=... npm run eval -- --engine claude # direct model call
npm run eval -- --endpoint https://<deployment>/api/analyze   # through the live API (paced for the rate limit)
```

Results ([`eval/results/RESULTS.md`](eval/results/RESULTS.md)):

<!-- EVAL:START -->
| Engine | Bills | Extraction accuracy | Item recall | Item precision | Flag precision | Flag recall | Cost per bill | Avg latency |
|---|---|---|---|---|---|---|---|---|
| rules | 29 | 86.2% | 100.0% | 100.0% | 97.9% | 85.2% | $0.0000 | 0.0 s |
<!-- EVAL:END -->

The rules engine was written alongside these bill layouts, so its numbers flatter it: on real statements with unfamiliar wording it misses far more. It's there as a fallback and a baseline, not the product.

## Running locally

Requires Node 20.9 or newer.

```bash
npm install          # also copies pdf.js and Tesseract assets into public/vendor
npm run dev
npm test             # vitest: redaction, rules, normalization, request limits
npm run eval
```

Without `ANTHROPIC_API_KEY` the app works end to end on the rules engine. To use Claude locally, put the key in `.env.local` (never commit it).

`npx tsx scripts/make-sample-pdfs.ts` regenerates the downloadable sample PDFs in `public/samples`.

## Deploying (Vercel)

1. Import the GitHub repo in Vercel (framework: Next.js, defaults are fine).
2. In Project → Settings → Environment Variables, add `ANTHROPIC_API_KEY` for Production (and Preview if you want).
3. Optional: `BILLCHECK_MODEL`, `BILLCHECK_EFFORT`, `BILLCHECK_AI=off`, `NEXT_PUBLIC_SITE_URL` (set this if you add a custom domain).

## Limits

- English bills only. Photos need the charges in focus.
- Redaction is pattern-based. It's tested, and the user reviews the text, but unusual layouts can still slip through.
- Rate limits are per server instance, not global.
- Savings are estimates. The provider decides.

Not financial or legal advice. All sample providers, people and numbers are fictional.
