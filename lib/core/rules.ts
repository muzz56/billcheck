/**
 * Rule-based analyzer. It is the fallback when the model is unavailable and
 * the baseline in the eval. Pure TypeScript: no network, no DOM.
 */
import { chronologyOf, computeChanges, isFinalMonth, isTaxLikeFee, latestBillOf, lineKey } from "./changes";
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
const DEVICE_PAYMENT = /\b(device payment|device installment|phone payment|installment|financing|device balance)\b/i;
const AUTOPAY = /\b(auto-?pay|automatic payment|pre-?authori[sz]ed|paperless|e-?bill)\b/i;
const OWN_EQUIPMENT = /\b(customer[- ]owned|you own your|own (?:modem|router|equipment)|byo(?:d|m)?)\b/i;
const PROMO = /\b(promo|promotional|loyalty|introductory|offer|discount|credit|welcome|bonus)\b/i;

/**
 * Charge-type patterns, shared by categorize(), the flag checks and the mobile app.
 * All are case-insensitive and none use the `g` flag, so `.test()` has no state.
 * categorize() tries them in the order listed in its body; the rest are used by flags.
 */
export const CHARGE_PATTERNS = Object.freeze({
  // categorize(), in order
  lateFee: /\blate\b|past due fee|overdue/i,
  credit: /\b(credit|discount|rebate|savings)\b/i,
  governmentTax: /\b(tax|gst|hst|pst|qst|vat|911|e911|franchise fee|universal service fund|municipal|county|city fee)\b/i,
  oneTime:
    /\b(activation|installation|install|technician|setup|set-up|one[- ]time|connection fee|visit|restocking|change fee|upgrade fee|sim card|sim replacement|replacement fee|sim fee)\b/i,
  lineRental: /\bline rental\b/i,
  pack: /\b(pack|package|bundle|add-on|addon|plan)\b/i,
  calling: /\b(international|long distance|calling|roaming|travel)\b/i,
  utilityUsage: UTILITY_USAGE,
  usage: /\b(pay-per-view|ppv|roaming|day pass|overage|long distance|international|usage|data top-?up|movie rental)\b/i,
  equipment: /\b(rental|lease|receivers?|gateway|modem|router|extender|set[- ]top|device payment|equipment|installment|financing)\b/i,
  companyFee: /\b(fee|surcharge|recovery|administrative|regulatory)\b/i,
  serviceCharge: /\bservice charge\b/i,
  addOn:
    /\b(protection|insurance|warranty|premium|add-on|addon|music|streaming|movies|dvr|identity|antivirus|security|shield|care plan|bundle extra|voicemail|caller id|channels|extra pack|sports extra|cinema|cloud|backup|storage|hotspot)\b/i,
  plan: /\b(plan|package|service|unlimited|internet|mbps|gig|fiber|fibre|basic|line|tv|talk|text|data)\b/i,
  // flag checks
  avoidableFee:
    /\b(paper|statement fee|invoice fee|bill fee|pay(?:ment)? by (?:phone|mail|card)|convenience fee|processing fee|non-autopay|cheque|check payment)\b/i,
  rentedEquipment: /\b(rental|lease|receivers?|gateway|modem|router|extender|set[- ]top)\b/i,
  tvBox: /\b(receivers?|set[- ]top|box)\b/i,
  ownEquipment: OWN_EQUIPMENT,
  dvr: /\bdvr\b/i,
  protection: /\b(protection|insurance|warranty|care plan|shield)\b/i,
  overage: /\b(overage|over your|extra data|data top-?up)\b/i,
  devicePayment: DEVICE_PAYMENT,
  deviceCredit: /\b(device|phone|trade-?in|handset)\b/i,
  autopay: AUTOPAY,
  promo: PROMO,
});
const P = CHARGE_PATTERNS;

export function categorize(description: string, amount: number): Category {
  const d = description.toLowerCase();
  if (P.lateFee.test(d)) return "late_fee";
  if (amount < 0 || P.credit.test(d)) return "discount";
  if (P.governmentTax.test(d)) return "government_tax";
  if (P.oneTime.test(d)) return "one_time";
  if (P.lineRental.test(d)) return "plan";
  if (P.pack.test(d) && P.calling.test(d)) return "add_on";
  if (P.utilityUsage.test(d)) return "usage";
  if (P.usage.test(d)) return "usage";
  if (P.equipment.test(d)) return "equipment";
  if (P.companyFee.test(d) && !P.serviceCharge.test(d)) return "company_fee";
  if (P.addOn.test(d)) return "add_on";
  if (P.plan.test(d)) return "plan";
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

/** ISO currency code from symbols, Canadian tax names or a Canadian postal code; USD otherwise. */
export function detectCurrency(text: string): string {
  if (/£/.test(text)) return "GBP";
  if (/€/.test(text)) return "EUR";
  if (/\b(HST|GST|PST|QST)\b/.test(text) || /\b(ON|BC|AB|QC|MB|SK|NS|NB|NL|PE)\s+[A-Z]\d[A-Z]/.test(text)) return "CAD";
  return "USD";
}

/** Provider name from the first line with no digits or placeholders, else "your provider". */
export function detectProvider(text: string): string {
  const first = text.split("\n").map((l) => l.trim()).find((l) => l && !/\[|\d/.test(l));
  if (!first || first.length > 40) return "your provider";
  return first
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bTv\b/, "TV");
}

function fmt(n: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Parses the statement date (or the start of the billing period) to a sortable number. */
export function detectStatementDate(text: string): number | null {
  const parse = (s: string): number | null => {
    let m = s.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
    if (m) return Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
    m = s.match(/\b([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(20\d{2})\b/);
    if (m && MONTHS.includes(m[1].toLowerCase())) return Number(m[3]) * 10000 + (MONTHS.indexOf(m[1].toLowerCase()) + 1) * 100 + Number(m[2]);
    m = s.match(/\b(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(20\d{2})\b/);
    if (m && MONTHS.includes(m[2].toLowerCase())) return Number(m[3]) * 10000 + (MONTHS.indexOf(m[2].toLowerCase()) + 1) * 100 + Number(m[1]);
    m = s.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/);
    if (m) return Number(m[3]) * 10000 + Number(m[1]) * 100 + Number(m[2]);
    return null;
  };
  const lines = text.split("\n");
  for (const label of [/\b(statement|bill|billing|invoice|issue)\s+date\b/i, /\b(billing|service)\s+period\b|\bperiod\b/i]) {
    for (let i = 0; i < lines.length; i++) {
      if (!label.test(lines[i])) continue;
      const v = parse(lines[i].replace(label, "")) ?? parse(lines[i + 1] ?? "");
      if (v) return v;
    }
  }
  return null;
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
        key: lineKey(raw.description),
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

  // Oldest to newest by statement date when every bill has one, else the order given.
  const dates = bills.map((b) => detectStatementDate(b.text));
  const chronology = bills.map((_, i) => i + 1);
  if (dates.every((d) => d !== null)) chronology.sort((x, y) => dates[x - 1]! - dates[y - 1]! || x - y);
  const latest = chronology[chronology.length - 1];
  const previous = chronology.length > 1 ? chronology[chronology.length - 2] : null;

  const flags: Flag[] = [];
  const onLatest = lineItems.filter((li) => li.bill === latest);
  const onPrevious = previous ? lineItems.filter((li) => li.bill === previous) : [];
  const latestText = bills[latest - 1]?.text ?? "";
  const money = (v: number) => fmt(Math.abs(v), currency);
  const sameKey = (x: LineItem, y: LineItem) => x.key === y.key;
  const earlier = (li: LineItem) => onPrevious.filter((x) => sameKey(x, li));

  for (const li of onLatest) {
    const d = li.description.toLowerCase();
    if (P.avoidableFee.test(d)) {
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
    } else if (li.category === "equipment" && P.rentedEquipment.test(d)) {
      const tv = P.tvBox.test(d);
      const owned = !tv && P.ownEquipment.test(latestText);
      flags.push({
        type: "equipment_rental",
        lineItemIds: [li.id],
        title: owned ? `${li.description} on your own equipment` : `${li.description}`,
        explanation: owned
          ? "The bill says you use your own equipment, but a rental is still charged. That should come off, with a credit for past months."
          : tv
            ? "You may not need every box. Fewer or cheaper boxes, or the provider's streaming app, can cut this."
            : "Renting this costs a lot over a year. Buying a compatible device often pays for itself in under a year.",
        ask: owned
          ? `I use my own equipment, so please remove the ${money(li.amount)} rental and credit what I've been charged for it.`
          : tv
            ? `Can you review my ${li.description.toLowerCase()} and lower or remove it if I return a box?`
            : `If I use my own compatible equipment, can you remove the ${money(li.amount)} rental charge?`,
        estimatedMonthlySaving: tv ? round(li.amount / 2) : li.amount,
        estimatedOneTimeRefund: 0,
        confidence: owned ? "high" : tv ? "low" : "medium",
      });
    } else if (li.category === "add_on" && !P.dvr.test(d)) {
      const protection = P.protection.test(d);
      flags.push({
        type: "add_on",
        lineItemIds: [li.id],
        title: `${li.description}`,
        explanation: protection
          ? "Protection plans are optional and add up fast. Check whether your credit card or home insurance already covers your device, and whether the device is worth the yearly cost."
          : "Add-ons are optional. Check you still want this, especially if it began as a free trial.",
        ask: `Please remove ${li.description} from my account${/trial|preview/.test(d) ? " and credit the charge, since I didn't choose to continue after the trial" : ""}.`,
        estimatedMonthlySaving: li.amount,
        estimatedOneTimeRefund: 0,
        confidence: "medium",
      });
    } else if (li.category === "usage" && !li.recurring && li.amount > 0 && P.overage.test(d)) {
      flags.push({
        type: "usage_charge",
        lineItemIds: [li.id],
        title: `${li.description}`,
        explanation: /overage|extra data|top-?up|over your/.test(d)
          ? "Paying for extra data means your plan may be too small. A plan with more data can cost less than regular overages, and a first overage is often credited."
          : "Pay-as-you-go charges like roaming add up. Providers often credit part of a first one and can add a cheaper travel or calling pack.",
        ask: `Can you credit the ${money(li.amount)} ${li.description.toLowerCase()} and move me to an option that fits how I use my plan?`,
        estimatedMonthlySaving: 0,
        estimatedOneTimeRefund: li.amount,
        confidence: /overage|extra data|over your/.test(d) ? "medium" : "low",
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

  // Device payments: still charged after the last installment, or the credit stopped early.
  for (const li of onLatest.filter((x) => x.category === "equipment" && P.devicePayment.test(x.description))) {
    const before = earlier(li).find((x) => isFinalMonth(x.description));
    const overrun = li.description.match(/\b(\d+)\s*(?:of|\/)\s*(\d+)\b/);
    if (before || (overrun && Number(overrun[1]) > Number(overrun[2]))) {
      flags.push({
        type: "device_payment",
        lineItemIds: [before?.id, li.id].filter(Boolean) as string[],
        title: "Device payment charged after it was paid off",
        explanation: "The last installment was on an earlier bill, but the device payment is still being charged. It should stop, and the extra payment should be refunded.",
        ask: `My device was paid off, but I was charged ${money(li.amount)} again. Please stop the payment and refund the extra charge.`,
        estimatedMonthlySaving: li.amount,
        estimatedOneTimeRefund: 0,
        confidence: "high",
      });
    }
  }
  if (previous) {
    for (const credit of onPrevious.filter((x) => x.amount < 0 && P.deviceCredit.test(x.description) && !isFinalMonth(x.description))) {
      const still = onLatest.some((x) => sameKey(x, credit));
      const payment = onLatest.find((x) => x.category === "equipment" && P.devicePayment.test(x.description));
      if (!still && payment) {
        flags.push({
          type: "device_payment",
          lineItemIds: [credit.id, payment.id],
          title: `${credit.description} stopped early`,
          explanation: `The device credit (${money(credit.amount)}) is gone, but the device payment continues and the credit didn't show it was in its last month. Device credits usually run for the whole payment term.`,
          ask: `My ${credit.description.toLowerCase()} of ${money(credit.amount)} disappeared while I'm still paying for the device. Please put it back and credit this month.`,
          estimatedMonthlySaving: Math.abs(credit.amount),
          estimatedOneTimeRefund: 0,
          confidence: "medium",
        });
      }
    }
  }

  // Promotions that end soon, or ended since the last bill.
  const promoEnding =
    /(promo|promotional|discount|credit|offer)[^\n]{0,90}\b(ends?|expires?|expiring|final|last|will go up)\b|\b(ends?|expires?)\b[^\n]{0,60}(promo|promotional|discount|credit)/i;
  for (const li of onLatest) {
    if (li.category !== "discount" || P.autopay.test(li.description)) continue;
    if (P.promo.test(li.description) && (isFinalMonth(li.description) || promoEnding.test(latestText))) {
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
  if (previous) {
    for (const credit of onPrevious.filter((x) => x.amount < 0)) {
      if (onLatest.some((x) => sameKey(x, credit))) continue;
      if (flags.some((f) => f.lineItemIds.includes(credit.id))) continue;
      if (P.autopay.test(credit.description)) {
        flags.push({
          type: "missing_discount",
          lineItemIds: [credit.id],
          title: `${credit.description} is missing`,
          explanation: `Last bill had a ${money(credit.amount)} discount for autopay or paperless billing. It isn't on this bill. If you still pay that way, it should be back.`,
          ask: `My ${credit.description.toLowerCase()} of ${money(credit.amount)} is missing from this bill. I still use autopay and paperless billing, so please re-apply it and credit this month.`,
          estimatedMonthlySaving: Math.abs(credit.amount),
          estimatedOneTimeRefund: 0,
          confidence: "high",
        });
      } else if (P.promo.test(credit.description) && !P.deviceCredit.test(credit.description)) {
        flags.push({
          type: "promo_ending",
          lineItemIds: [credit.id],
          title: `${credit.description} ended`,
          explanation: `This ${money(credit.amount)} credit was on your last bill and is gone now, so you pay that much more each month. Providers often have a new offer if you ask.`,
          ask: `My ${credit.description.toLowerCase()} of ${money(credit.amount)} ended. What offers can you apply so my price goes back to what I was paying?`,
          estimatedMonthlySaving: Math.abs(credit.amount),
          estimatedOneTimeRefund: 0,
          confidence: "medium",
        });
      }
    }
  }
  // An autopay discount the bill advertises but doesn't apply.
  const offer = latestText.match(/\b(?:save|get|discount of)\s*[$£€]?\s?(\d+(?:\.\d{2})?)[^\n]{0,40}?\b(auto-?pay|paperless|e-?bill|pre-?authori[sz]ed)/i);
  if (offer && !onLatest.some((x) => x.amount < 0 && P.autopay.test(x.description)) && !flags.some((f) => f.type === "missing_discount")) {
    const plan = onLatest.find((x) => x.category === "plan") ?? onLatest[0];
    if (plan) {
      const value = Number(offer[1]);
      flags.push({
        type: "missing_discount",
        lineItemIds: [plan.id],
        title: `${offer[2].replace(/^\w/, (c) => c.toUpperCase())} discount not applied`,
        explanation: `The bill mentions a ${money(value)} discount for ${offer[2].toLowerCase()}, but none is applied. Setting it up, or asking for it if you already have, lowers every bill.`,
        ask: `Please apply the ${money(value)} ${offer[2].toLowerCase()} discount to my account.`,
        estimatedMonthlySaving: value,
        estimatedOneTimeRefund: 0,
        confidence: "medium",
      });
    }
  }

  // Price increases and new fees since the last bill.
  if (previous) {
    for (const li of onLatest) {
      if (li.category === "government_tax" || li.category === "usage" || li.category === "discount") continue;
      const before = earlier(li)[0];
      if (before && li.amount - before.amount >= 0.25) {
        const diff = round(li.amount - before.amount);
        flags.push({
          type: "price_increase",
          lineItemIds: [before.id, li.id],
          title: `${li.description} went up ${money(diff)}`,
          explanation: `It was ${money(before.amount)} on your last bill and is ${money(li.amount)} now.`,
          ask: `My ${li.description.toLowerCase()} went from ${money(before.amount)} to ${money(li.amount)}. Can you bring it back to the earlier price or find me a plan that costs the same?`,
          estimatedMonthlySaving: diff,
          estimatedOneTimeRefund: 0,
          confidence: "medium",
        });
      } else if (!before && li.category === "company_fee" && li.recurring && li.amount > 0 && !flags.some((f) => f.lineItemIds.includes(li.id))) {
        flags.push({
          type: "price_increase",
          lineItemIds: [li.id],
          title: `New ${li.description.toLowerCase()}`,
          explanation: `This ${money(li.amount)} fee wasn't on your last bill. It's set by the provider, so it's a price increase even if it's named like a tax.`,
          ask: `A new ${money(li.amount)} ${li.description.toLowerCase()} appeared on my bill. Can you remove it or give me a matching credit?`,
          estimatedMonthlySaving: li.amount,
          estimatedOneTimeRefund: 0,
          confidence: "low",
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

  const analysis: Analysis = {
    serviceType,
    currency,
    providerLabel: detectProvider(bills[0]?.text ?? ""),
    billTotals,
    chronology,
    lineItems,
    flags,
    notes: [],
  };
  analysis.notes = notes(analysis);
  return analysis;
}

/**
 * Up to 3 plain-language notes for an analysis: "nothing changed" when two bills differ only
 * in taxes, company fees named like taxes (or the company-fee total), and the tax total.
 * Uses the latest bill by chronology. Pure: reads the analysis, returns new strings.
 */
export function notes(analysis: Pick<Analysis, "currency" | "chronology" | "billTotals" | "lineItems" | "flags">): string[] {
  const latest = latestBillOf(analysis);
  const onLatest = analysis.lineItems.filter((li) => li.bill === latest);
  const money = (v: number) => fmt(Math.abs(v), analysis.currency);
  const taxes = onLatest.filter((l) => l.category === "government_tax").reduce((s, l) => s + l.amount, 0);
  const taxLike = onLatest.filter((l) => isTaxLikeFee(l));
  const fees = onLatest.filter((l) => l.category === "company_fee").reduce((s, l) => s + l.amount, 0);
  const out: string[] = [];
  if (chronologyOf(analysis).length > 1 && !computeChanges(analysis)?.changes.length) {
    out.push("Nothing changed between these two bills apart from taxes.");
  }
  if (taxLike.length) {
    out.push(
      taxLike.length === 1
        ? `${taxLike[0].description} is a company fee, not a tax: the provider sets it, so it's really part of the price of your service.`
        : `${taxLike.map((l) => l.description).join(", ")} are company fees, not taxes: the provider sets them, so they're really part of the price of your service.`,
    );
  } else if (fees > 0) {
    out.push(`Company fees are ${money(fees)}. They look like taxes but the provider sets them.`);
  }
  if (taxes > 0) out.push(`Taxes and government charges are ${money(taxes)}. These are set by law and can't be negotiated.`);
  return out.slice(0, 3);
}
