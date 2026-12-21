# BillCheck

**See what changed on your phone or internet bill, and get it removed.** BillCheck is a free web app that compares this month's phone, internet or TV bill with last month's, shows every new charge, price increase and promo that ended, flags the charges worth questioning, and writes a polite, firm call script and email to get them removed. Utility bills work too.

Live: _set after deploy_ · No accounts, no ads, no tracking, no payments. Works offline with on-device rules; uses Claude for deeper analysis when online.

![BillCheck](docs/screenshot-desktop.png)

## The problem

Phone and internet bills drift. A plan goes up $5 with a one-line notice, a loyalty credit quietly ends, a "free" protection plan or streaming trial turns paid, an extender rental appears, an autopay discount drops off, a device stays on the bill after it's paid off. Each change is small, the statement rarely says what changed, and the fees are named to look like taxes ("regulatory cost recovery", "network access", "broadcast TV"). Most people only notice that the total is higher.

The question people actually have is "why is my bill higher than last month, and what can I do about it?" Answering it means lining up two dense statements, telling company fees from real taxes, and knowing what to say on the phone.

There are plenty of AI bill scanners, negotiation services that take a cut of the savings, and people pasting bills into a chatbot. BillCheck doesn't claim to be the only one. What it aims to be is:

- **Free.** No ads, subscriptions, accounts, upsells or share of savings.
- **Private.** The file is read on your device, personal details are redacted there, and you approve the exact text that's sent.
- **Telecom-aware.** It knows the usual mobile, internet and TV fees, credits, rentals and device payments.
- **Measured.** The month-over-month comparison is computed, not generated, and an eval set reports how often the right charges and changes are found.

## How it works

1. **Add this month's bill and last month's.** Drop PDFs or photos, paste text, or try one of six fictional samples (two are month-over-month pairs). Text is extracted in the browser: pdf.js for PDFs, Tesseract.js (OCR) for photos and scanned PDFs. One bill works too; up to four can be added.
2. **Check what's sent.** Personal details are replaced with placeholders on the device. The user sees the exact outgoing text, can compare it with the original, hide extra words, or edit it.
3. **Analyze.** A server route sends the redacted text to Claude, which returns structured line items (each with a stable `key` that is the same on every bill), the bills' order by statement date, and flags, all validated with zod. If the model is unavailable, a rule-based analyzer answers instead, and the UI says so.
4. **What changed.** With two or more bills, the results lead with a "What changed since your last bill" panel: price increases (old → new, dollars and percent), new charges, credits that ended or end next bill, plan changes and one-time charges, plus the change in the total. It's computed in [`lib/core/changes.ts`](lib/core/changes.ts) by matching line items by key, so the numbers always come from the bills themselves. With one bill, the results suggest adding last month's.
5. **Ask.** Flags become an editable call script and an email/chat message. Users choose which charges to include.

### What it flags

| Flag | Examples |
|---|---|
| Price increase | Plan or fee higher than last bill; a new company fee; a price change the bill announces |
| Promo ending | A credit in its final month ("12 of 12"), or a promo or loyalty credit that disappeared since last bill |
| Missing discount | Autopay or paperless discount that dropped off, or one the bill advertises but doesn't apply |
| Device payment | Still charged after the final installment, or a device credit that stopped while payments continue |
| Add-on | Protection or insurance, cloud storage, calling packs, premium channels, trials that turned paid |
| Equipment rental | Modem, gateway, extender or TV box rentals; high confidence if the bill says you own your equipment |
| Usage charge | Data overage or extra data, with a suggestion to find a plan that fits |
| Avoidable fee | Paper bill, pay-by-phone, card processing and convenience fees |
| Late fee, one-time charge | Late fees, SIM replacement, activation and technician visits |

Company fees named like taxes (administrative, regulatory or cost recovery, network or line access, broadcast TV, regional sports) are listed separately as "set by the company", and real taxes and government charges are shown as non-negotiable. They aren't counted as savings unless they went up or are new.

## Offline mode

BillCheck is an installable PWA. A service worker (generated after each build by [`scripts/build-sw.mjs`](scripts/build-sw.mjs)) caches:

- **The app shell:** both pages, every hashed file in `/_next/static` (code, CSS, fonts), the manifest and icons, the sample bills, and the pdf.js worker. These go in a cache named after the build id, so a new deploy installs a fresh cache and deletes the old one.
- **OCR:** the Tesseract worker, the English data and only the core build this browser will use (about 7 MB). This cache is named after a hash of the files, so it's only re-downloaded when they change. It's fetched in the background once the app is ready, skipped when the browser asks to save data, and also filled the first time a photo is read.

`/api/*` requests, POSTs and React Server Component payloads are never cached, and neither is any bill content.

When the browser is offline, or `/api/analyze` can't be reached, the same rules engine runs in the browser ([`lib/core/rules.ts`](lib/core/rules.ts)), including "What changed". Results show an "Offline: on-device rules" badge and offer **Re-run with Claude** once you're back online. Results always say which engine produced them (Claude, server rules, or on-device rules), and the eval report records the engine too.

## Privacy design

Privacy is a feature, not a footnote, so it's built into the flow:

- **The file never leaves the device.** PDFs and photos are read in the browser. Workers and the OCR language file are self-hosted under `/vendor`, so no third-party CDN is contacted.
- **Redaction runs twice.** [`lib/core/redact.ts`](lib/core/redact.ts) replaces names (after labels like "Customer:" and on the line above a street address, plus every repeat), street addresses, PO boxes, US ZIP, Canadian and UK postcodes, labeled account/reference/meter numbers, any long digit run, phone numbers, emails and card digits. Toll-free numbers are kept because they're the provider's. The server runs the same redaction again before calling the model.
- **The user approves the exact text.** Nothing is sent until they press Analyze on the review screen.
- **No file names, no storage, no logs of content.** Bills are sent as "Bill 1", "Bill 2". The API route keeps nothing and logs only an error reason code.
- **No cookies, no analytics.** The only things saved are the theme choice in `localStorage` and the offline app files in the service worker cache (never bills). Rate limiting uses a one-way hash of the IP, kept in memory only.
- A test checks that no customer name, street, account number, phone or email from any of the 47 eval statements survives redaction, and that every charge amount does. (It caught a street with no suffix, "2210 Kingsway", which is now found by the city line under it.)

The [privacy page](app/privacy/page.tsx) says this in plain language, including that redaction can miss unusual cases.

## Architecture

```
app/
  page.tsx                landing page (server component) + <BillChecker/>
  manifest.ts             installable PWA manifest
  api/analyze/route.ts    POST: validate → rate limit → redact again → Claude → fallback to rules
  privacy/, not-found, error, global-error, sitemap, robots, manifest, OG image, icons
components/
  BillChecker.tsx         add → review → analyzing → results state machine
  Results.tsx             what changed, savings, breakdown, flags, charges table, call script / email
lib/core/                 shared, framework-free TypeScript (ready for an Expo app)
  schema.ts               zod schemas: Analysis, LineItem, Flag, request limits
  redact.ts               on-device redaction
  changes.ts              "what changed" diff between the two latest bills, tax-like fee detection
  rules.ts                rule-based analyzer (fallback + eval baseline)
  prompt.ts               system prompt and bill message
  normalize.ts            makes model output safe to render (ids, links, savings caps)
  scripts.ts              call script and email builders
  billText.ts, samples.ts fictional bill specs rendered into realistic text
lib/server/
  claude.ts               Anthropic SDK call with structured output
  rateLimit.ts            per-IP sliding window + global cap
lib/client/extract.ts     pdf.js + Tesseract.js extraction
scripts/build-sw.mjs      writes public/sw.js after next build (versioned offline caches)
eval/                     34-case eval set (13 month-over-month pairs) and runner
```

**Model call.** `client.beta.messages.parse()` with `output_config.format: betaZodOutputFormat(AnalysisSchema)`, so the response is validated against the same zod schema the UI uses, then passed through `normalizeAnalysis`. The default model is `claude-opus-5-5` at `effort: "low"` (extraction doesn't need deep reasoning), with server-side refusal fallback (`fallbacks: "default"`). `BILLCHECK_MODEL` and `BILLCHECK_EFFORT` env vars override both, e.g. `claude-haiku-5-5` for a much cheaper run. The prompt treats bill text as data and tells the model to ignore instructions inside it.

**Abuse and failure handling.** Request bodies are capped at 120 KB, at most 4 bills, 12,000 characters each and 30,000 total. Each IP gets 8 analyses per 10 minutes and 40 per day, with a global cap of 400 per hour per instance. Cross-site browser POSTs are rejected. Timeouts, rate limits, refusals, bad output or a missing key all fall back to the rules engine with a clear notice, and a network failure in the browser runs the rules engine on the device. `BILLCHECK_AI=off` is a kill switch.

**Security headers.** CSP (self only, `wasm-unsafe-eval` and `blob:` workers for OCR), `frame-ancestors 'none'`, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options`, COOP.

**Shared core for the mobile app.** `lib/core` is pure TypeScript with zod as its only dependency (no DOM, Node, Next.js or network code; a test enforces it). The React Native (Expo) app imports it directly: schemas, redaction, rules, "what changed", scripts and the `/api/analyze` contract (`AnalyzeRequest` → `AnalyzeResponse`). The route accepts requests without an `Origin` header, which is what native apps send. See [`lib/core/README.md`](lib/core/README.md) for the public functions and schema, [`docs/analysis.schema.json`](docs/analysis.schema.json) for a JSON Schema export, and [`eval/cases.json`](eval/cases.json) for the eval bills with expected results (`npm run export:core` regenerates both, and a test fails if they're stale).

## Eval

`npm run eval` renders 34 fictional cases (47 statements) in four layouts: dotted columns, plain tables, one-cell-per-line (how pdf.js often splits PDFs), and noisy OCR-style text. 13 cases are month-over-month pairs covering price increases, ended and ending credits, a dropped autopay discount, new add-ons and fees, a plan change, a data overage, a device paid off but still charged, and two no-change controls. There are also CAD and GBP bills and clean bills with nothing to flag. Every carrier, person and number is invented. Each statement goes through the same redaction as the app, then gets analyzed and scored against the labels in its spec.

- **Extraction accuracy:** share of expected line items found with the right amount, category and recurring flag.
- **Item recall / precision:** line items matched by bill and amount (best description match).
- **Flag precision / recall:** a flag counts when its type matches and it points at the expected line item.
- **What changed precision / recall** (pairs only): a change counts when its kind (went up, new charge, credit ended, credit ending, plan changed, one-time, ...) and its old and new amounts match. The expected changes come from running the same diff on the specs' exact line items, so this measures whether the engine reads both bills correctly and keys the same charge consistently; the diff logic itself has hand-written unit tests in [`tests/changes.test.ts`](tests/changes.test.ts). A no-change control passes when no change is reported.
- **Cost per bill:** from the API's token usage at list prices ([`lib/core/pricing.ts`](lib/core/pricing.ts)).

```bash
npm run eval -- --engine rules                       # offline baseline
ANTHROPIC_API_KEY=... npm run eval -- --engine claude # direct model call
npm run eval -- --endpoint https://<deployment>/api/analyze   # through the live API (paced for the rate limit)
```

Results ([`eval/results/RESULTS.md`](eval/results/RESULTS.md)):

<!-- EVAL:START -->
| Engine | Cases (pairs) | Bills | Extraction accuracy | Item recall | Flag precision | Flag recall | What changed: precision | What changed: recall | Cost per bill | Avg latency |
|---|---|---|---|---|---|---|---|---|---|---|
| rules | 34 (13) | 47 | 94.6% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | $0.0000 | 0.0 s |
<!-- EVAL:END -->

The rules engine was tuned on these exact cases and layouts, so its perfect scores mean "no regressions", not "this works on your bill": on real statements with unfamiliar wording it misses far more. It's there as a fallback and a baseline, not the product. The Claude row is added after a run with a key (`--engine claude` or `--endpoint`).

## Running locally

Requires Node 20.9 or newer.

```bash
npm install          # also copies pdf.js and Tesseract assets into public/vendor
npm run dev
npm test             # vitest: redaction, rules, what-changed diff, normalization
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
