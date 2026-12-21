/**
 * Rule-based analyzer. It is the fallback when the model is unavailable and
 * the baseline in the eval. Pure TypeScript: no network, no DOM.
 */
import type { Analysis, Category, Flag, LineItem, ServiceType } from "./schema";

interface Bill {
  label: string;
  text: string;
}

const AMOUNT_AT_END = /(?:^|[\s.|:])([-–−]?)\s*([$£€]?)\s?([-–−]?)(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})(\s?CR)?\s*$/;
const SKIP =
  /\b(total|subtotal|balance|payments?\s+(?:received|applied|thank)|paid|amount due|previous|current charges|thank you|due by)\b/i;
const TOTAL_DUE = /\b(total amount due|amount due|total due|total current charges|new charges|please pay)\b/i;
const HEADERLIKE = /^[A-Z0-9 &'/-]+$/;

function round(n: number) {
  return Math.round(n * 100) / 100;
}

interface RawLine {
  description: string;
  amount: number;
}

function parseAmount(m: RegExpMatchArray): number {
  const negative = Boolean(m[1] || m[3] || m[6]);
  const value = Number(`${m[4].replace(/,/g, "")}.${m[5]}`);
  return negative ? -value : value;
}

function cleanDescription(s: string) {
  return s
    .replace(/[|]+/g, " ")
    .replace(/\.{2,}/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s:–-]+$/, "")
    .trim();
}

export function parseLines(text: string): { items: RawLine[]; totalDue: number | null } {
  const lines = text.split("\n").map((l) => l.trim());
  const items: RawLine[] = [];
  let totalDue: number | null = null;
  let pendingTotal = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const m = line.match(AMOUNT_AT_END);
    if (!m) {
      pendingTotal = TOTAL_DUE.test(line);
      continue;
    }
    const amount = parseAmount(m);
    let description = cleanDescription(line.slice(0, m.index));
    if (!description) {
      // Amount on its own line: pair it with the line above (pdf.js layout).
      const prev = lines[i - 1] ?? "";
      if (!prev || prev.match(AMOUNT_AT_END)) continue;
      if (pendingTotal || TOTAL_DUE.test(prev)) {
        if (totalDue === null) totalDue = Math.abs(amount);
        pendingTotal = false;
        continue;
      }
      description = cleanDescription(prev);
    }
    pendingTotal = false;
    if (TOTAL_DUE.test(description)) {
      if (totalDue === null) totalDue = Math.abs(amount);
      continue;
    }
    if (SKIP.test(description) && !/\blate\b/i.test(description)) continue;
    if (HEADERLIKE.test(description) && description.length > 3 && !/\d/.test(description) && Math.abs(amount) > 0 && /CHARGES|DETAIL|SUMMARY/.test(description)) continue;
    if (/^(page|statement|billing period|due)\b/i.test(description)) continue;
    items.push({ description, amount });
  }
  return { items, totalDue };
}

const UTILITY_USAGE = /\b(kwh|therms?|ccf|gallons|m3|cubic|energy charge|delivery charge|distribution|transmission|supply charge|water usage|sewer)\b/i;

export function categorize(description: string, amount: number): Category {
  const d = description.toLowerCase();
  if (/\blate\b|past due fee|overdue/.test(d)) return "late_fee";
  if (amount < 0 || /\b(credit|discount|rebate|savings)\b/.test(d)) return "discount";
  if (/\b(tax|gst|hst|pst|qst|vat|911|e911|franchise fee|universal service fund|municipal|county|city fee)\b/.test(d)) return "government_tax";
  if (/\b(activation|installation|install|technician|setup|set-up|one[- ]time|connection fee|visit|restocking|change fee|upgrade fee)\b/.test(d)) return "one_time";
  if (UTILITY_USAGE.test(d)) return "usage";
  if (/\b(pay-per-view|ppv|roaming|day pass|overage|long distance|international|usage|data top-?up|movie rental)\b/.test(d)) return "usage";
  if (/\b(rental|lease|receiver|gateway|modem|router|extender|set[- ]top|device payment|equipment|installment|financing)\b/.test(d)) return "equipment";
  if (/\b(fee|surcharge|recovery|administrative|regulatory)\b/.test(d) && !/\bservice charge\b/.test(d)) return "company_fee";
  if (/\b(protection|insurance|warranty|premium|add-on|addon|music|streaming|movies|dvr|identity|antivirus|security|shield|care plan|bundle extra)\b/.test(d)) return "add_on";
  if (/\b(plan|package|service|unlimited|internet|mbps|gig|fiber|fibre|basic|line|tv|talk|text|data)\b/.test(d)) return "plan";
  return "other";
}

function detectService(text: string): ServiceType {
  const t = text.toLowerCase();
  const hits = {
    mobile: /\b(mobile|wireless|cellular|unlimited|lines?\b.*\bdata|device payment|roaming)\b/.test(t),
    internet: /\b(internet|fiber|fibre|mbps|gigabit|wi-?fi|modem|gateway)\b/.test(t),
    tv: /\b(tv|television|receiver|channels|pay-per-view|dvr)\b/.test(t),
    electricity: /\b(kwh|electric|electricity)\b/.test(t),
    gas: /\b(therms?|natural gas|ccf)\b/.test(t),
    water: /\b(water|sewer|gallons)\b/.test(t),
  };
  const on = (Object.keys(hits) as (keyof typeof hits)[]).filter((k) => hits[k]);
  if (on.length === 0) return "other";
  if (on.length === 1) return on[0];
  if (on.includes("tv") && on.includes("internet")) return "bundle";
  return on[0];
}

function detectCurrency(text: string): string {
  if (/£/.test(text)) return "GBP";
  if (/€/.test(text)) return "EUR";
  if (/\b(HST|GST|PST|QST)\b/.test(text) || /\b(ON|BC|AB|QC|MB|SK|NS|NB|NL|PE)\s+[A-Z]\d[A-Z]/.test(text)) return "CAD";
  return "USD";
}

function detectProvider(text: string): string {
  const first = text.split("\n").map((l) => l.trim()).find((l) => l && !/\[|\d/.test(l));
  if (!first || first.length > 40) return "your provider";
  return first
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bTv\b/, "TV");
}

function norm(description: string) {
  return description
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fmt(n: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);
}

export function analyzeWithRules(bills: Bill[]): Analysis {
  const all = bills.map((b) => b.text).join("\n");
  const serviceType = detectService(all);
  const currency = detectCurrency(all);
  const isUtility = serviceType === "electricity" || serviceType === "gas" || serviceType === "water";
  const lineItems: LineItem[] = [];
  const billTotals: number[] = [];
  let n = 0;

  bills.forEach((bill, bi) => {
    const { items, totalDue } = parseLines(bill.text);
    let sum = 0;
    for (const raw of items) {
      const category = categorize(raw.description, raw.amount);
      const recurring =
        category === "one_time" || category === "late_fee"
          ? false
          : category === "usage"
            ? isUtility && UTILITY_USAGE.test(raw.description)
            : true;
      lineItems.push({
        id: `li${++n}`,
        bill: bi + 1,
        description: raw.description,
        amount: round(raw.amount),
        category,
        recurring,
      });
      sum += raw.amount;
    }
    billTotals.push(round(totalDue ?? sum));
  });

  const flags: Flag[] = [];
  const latest = bills.length;
  const onLatest = lineItems.filter((li) => li.bill === latest);
  const money = (v: number) => fmt(Math.abs(v), currency);

  for (const li of onLatest) {
    const d = li.description.toLowerCase();
    if (/\b(paper|statement fee|invoice fee|bill fee|pay(?:ment)? by (?:phone|mail|card)|convenience fee|processing fee|non-autopay|cheque|check payment)\b/.test(d)) {
      flags.push({
        type: "avoidable_fee",
        lineItemIds: [li.id],
        title: `${li.description}`,
        explanation: "This fee usually goes away when you switch to e-billing or autopay.",
        ask: `Please remove the ${money(li.amount)} ${li.description.toLowerCase()} and switch me to the option that avoids it.`,
        estimatedMonthlySaving: li.amount,
        estimatedOneTimeRefund: 0,
        confidence: "high",
      });
    } else if (li.category === "late_fee") {
      flags.push({
        type: "late_fee",
        lineItemIds: [li.id],
        title: `${li.description}`,
        explanation: "Providers often waive a first or occasional late fee as a courtesy if you ask.",
        ask: `Could you waive the ${money(li.amount)} late fee as a one-time courtesy?`,
        estimatedMonthlySaving: 0,
        estimatedOneTimeRefund: li.amount,
        confidence: "medium",
      });
    } else if (li.category === "equipment" && /\b(rental|lease|receiver|gateway|modem|router|extender|set[- ]top)\b/.test(d)) {
      const tv = /\b(receiver|set[- ]top|box)\b/.test(d);
      flags.push({
        type: "equipment_rental",
        lineItemIds: [li.id],
        title: `${li.description}`,
        explanation: tv
          ? "You may not need every box. Fewer or cheaper boxes, or the provider's streaming app, can cut this."
          : "Renting this costs a lot over a year. Buying a compatible device often pays for itself in under a year.",
        ask: tv
          ? `Can you review my ${li.description.toLowerCase()} and lower or remove it if I return a box?`
          : `If I use my own compatible equipment, can you remove the ${money(li.amount)} rental charge?`,
        estimatedMonthlySaving: tv ? round(li.amount / 2) : li.amount,
        estimatedOneTimeRefund: 0,
        confidence: tv ? "low" : "medium",
      });
    } else if (li.category === "add_on" && !/\bdvr\b/.test(d)) {
      flags.push({
        type: "add_on",
        lineItemIds: [li.id],
        title: `${li.description}`,
        explanation: "Add-ons are optional. Check you still want this, especially if it began as a free trial.",
        ask: `Please remove ${li.description} from my account${/trial|preview/.test(d) ? " and credit the charge, since I didn't choose to continue after the trial" : ""}.`,
        estimatedMonthlySaving: li.amount,
        estimatedOneTimeRefund: 0,
        confidence: "medium",
      });
    } else if (li.category === "one_time" && li.amount >= 20) {
      flags.push({
        type: "one_time_charge",
        lineItemIds: [li.id],
        title: `${li.description}`,
        explanation: "One-time charges are worth checking: visits for a problem on the provider's side are often credited.",
        ask: `Can you explain the ${money(li.amount)} ${li.description.toLowerCase()} and credit it if the issue was on your side?`,
        estimatedMonthlySaving: 0,
        estimatedOneTimeRefund: li.amount,
        confidence: "low",
      });
    }
  }

  // Promotions that end soon.
  const promoEnding =
    /(promo|promotional|discount|credit|offer)[^\n]{0,90}\b(ends?|expires?|expiring|final|last|will go up)\b|\b(ends?|expires?)\b[^\n]{0,60}(promo|promotional|discount|credit)/i;
  const latestText = bills[latest - 1]?.text ?? "";
  for (const li of onLatest) {
    if (li.category !== "discount") continue;
    const d = li.description.toLowerCase();
    const isPromo = /\b(promo|promotional|loyalty|introductory|offer|discount|credit)\b/.test(d);
    const finalMonth = /\b(\d+)\s*of\s*\1\b/.test(d);
    if (isPromo && (finalMonth || promoEnding.test(latestText))) {
      flags.push({
        type: "promo_ending",
        lineItemIds: [li.id],
        title: `${li.description} ending`,
        explanation: `When this ends your bill goes up by about ${money(li.amount)} a month. Ask for a new offer before it does.`,
        ask: `My ${li.description.toLowerCase()} is ending. What current offers can you apply so my monthly price doesn't go up by ${money(li.amount)}?`,
        estimatedMonthlySaving: Math.abs(li.amount),
        estimatedOneTimeRefund: 0,
        confidence: "medium",
      });
    }
  }

  // Price increases across bills.
  if (bills.length > 1) {
    for (const li of onLatest) {
      if (li.category === "government_tax" || li.category === "usage" || li.category === "discount") continue;
      const earlier = lineItems.filter((x) => x.bill < latest && norm(x.description) === norm(li.description));
      const before = earlier[earlier.length - 1];
      if (before && li.amount - before.amount >= 0.25) {
        const diff = round(li.amount - before.amount);
        flags.push({
          type: "price_increase",
          lineItemIds: [before.id, li.id],
          title: `${li.description} went up ${money(diff)}`,
          explanation: `It was ${money(before.amount)} on bill ${before.bill} and is ${money(li.amount)} now.`,
          ask: `My ${li.description.toLowerCase()} went from ${money(before.amount)} to ${money(li.amount)}. Can you bring it back to the earlier price or find me a plan that costs the same?`,
          estimatedMonthlySaving: diff,
          estimatedOneTimeRefund: 0,
          confidence: "medium",
        });
      }
    }
  }

  // A price change the bill announces itself: "increased from $40.00 to $45.00".
  const notice = latestText.match(
    /\b(?:increase[sd]?|went up|changed|raised|rising|update[sd]?)\b[^\n]{0,60}?from\s*[$£€]?\s?(\d+(?:\.\d{2})?)\s*to\s*[$£€]?\s?(\d+(?:\.\d{2})?)/i,
  );
  if (notice) {
    const from = Number(notice[1]);
    const to = Number(notice[2]);
    const li = onLatest.find((x) => Math.abs(x.amount - to) < 0.005);
    if (li && to > from && !flags.some((f) => f.type === "price_increase" && f.lineItemIds.includes(li.id))) {
      const diff = round(to - from);
      flags.push({
        type: "price_increase",
        lineItemIds: [li.id],
        title: `${li.description} went up ${money(diff)}`,
        explanation: `The bill says this went from ${money(from)} to ${money(to)}.`,
        ask: `My ${li.description.toLowerCase()} went from ${money(from)} to ${money(to)}. Can you keep me at ${money(from)} or offer a plan at that price?`,
        estimatedMonthlySaving: diff,
        estimatedOneTimeRefund: 0,
        confidence: "medium",
      });
    }
  }

  const taxes = onLatest.filter((l) => l.category === "government_tax").reduce((s, l) => s + l.amount, 0);
  const fees = onLatest.filter((l) => l.category === "company_fee").reduce((s, l) => s + l.amount, 0);
  const notes: string[] = [];
  if (taxes > 0) notes.push(`Taxes and government charges are ${money(taxes)}. These are set by law and can't be negotiated.`);
  if (fees > 0) notes.push(`Company fees are ${money(fees)}. They look like taxes but the provider sets them.`);

  return {
    serviceType,
    currency,
    providerLabel: detectProvider(bills[0]?.text ?? ""),
    billTotals,
    lineItems,
    flags,
    notes,
  };
}
