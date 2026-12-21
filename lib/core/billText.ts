/**
 * Renders a fictional bill spec to plain text, in one of several layouts that
 * mimic what pdf.js or OCR give back from real statements. Used for the
 * sample bills in the app and for the eval set, so both share one source.
 */
import type { Category, FlagType, ServiceType } from "./schema";

export interface SpecItem {
  /** Description as printed. */
  d: string;
  /** Amount; negative for credits. */
  a: number;
  c: Category;
  r: boolean;
  /** Section header the item is printed under. */
  s?: string;
  /** Expected flag for this item, if any. */
  flag?: FlagType;
  /** Key linking the same charge across months when its wording differs. Defaults to lineKey(d). */
  k?: string;
}

export interface BillSpec {
  provider: string;
  providerAddress: string;
  service: ServiceType;
  currency: "USD" | "CAD" | "GBP";
  customer: { name: string; street: string; city: string; account: string; phone?: string; email?: string };
  issueDate: string;
  period: string;
  dueDate: string;
  previousBalance?: number;
  items: SpecItem[];
  /** Messages printed on the bill (promo endings, price change notices). */
  messages?: string[];
  /** 0 dotted columns, 1 plain table, 2 one cell per line (pdf.js), 3 noisy OCR. */
  style: 0 | 1 | 2 | 3;
  supportPhone?: string;
}

const SYMBOL: Record<BillSpec["currency"], string> = { USD: "$", CAD: "$", GBP: "£" };

function money(n: number, cur: BillSpec["currency"], style: BillSpec["style"]) {
  const abs = Math.abs(n).toFixed(2);
  const withSep = abs.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const sym = SYMBOL[cur];
  if (style === 1) return n < 0 ? `-${withSep}` : withSep;
  if (style === 3) return n < 0 ? `${sym} ${withSep} CR` : `${sym} ${withSep}`;
  return n < 0 ? `-${sym}${withSep}` : `${sym}${withSep}`;
}

export function billTotal(spec: BillSpec): number {
  const current = spec.items.reduce((sum, i) => sum + i.a, 0);
  return Math.round(current * 100) / 100;
}

function groupBySection(items: SpecItem[]) {
  const groups: { section: string; items: SpecItem[] }[] = [];
  for (const item of items) {
    const section = item.s ?? "Monthly charges";
    let g = groups.find((x) => x.section === section);
    if (!g) groups.push((g = { section, items: [] }));
    g.items.push(item);
  }
  return groups;
}

function pad(left: string, right: string, width: number, fill: string) {
  const space = Math.max(2, width - left.length - right.length);
  return left + " " + fill.repeat(space - 2) + " " + right;
}

export function renderBill(spec: BillSpec): string {
  const { style, currency } = spec;
  const m = (n: number) => money(n, currency, style);
  const total = billTotal(spec);
  const prev = spec.previousBalance ?? 0;
  const lines: string[] = [];
  const support = spec.supportPhone ?? "1-800-555-0199";

  lines.push(spec.provider.toUpperCase());
  lines.push(spec.providerAddress);
  lines.push(`Customer care ${support}`);
  lines.push("");
  lines.push(spec.customer.name);
  lines.push(spec.customer.street);
  lines.push(spec.customer.city);
  lines.push("");
  lines.push(`Account number: ${spec.customer.account}`);
  if (spec.customer.phone) lines.push(`Service phone: ${spec.customer.phone}`);
  if (spec.customer.email) lines.push(`Email on file: ${spec.customer.email}`);
  lines.push(`Statement date: ${spec.issueDate}`);
  lines.push(`Billing period: ${spec.period}`);
  lines.push("");
  lines.push("ACCOUNT SUMMARY");
  if (style === 2) {
    lines.push("Previous balance", m(prev), "Payment received - thank you", m(-prev));
    lines.push("Current charges", m(total), "Total amount due", m(total), `Due by ${spec.dueDate}`);
  } else {
    lines.push(pad("Previous balance", m(prev), 54, style === 0 ? "." : " "));
    lines.push(pad("Payment received - thank you", m(-prev), 54, style === 0 ? "." : " "));
    lines.push(pad("Current charges", m(total), 54, style === 0 ? "." : " "));
    lines.push(pad(`Total amount due by ${spec.dueDate}`, m(total), 54, style === 0 ? "." : " "));
  }
  lines.push("");

  if (spec.messages?.length) {
    lines.push(style === 3 ? "lmportant messages" : "Important messages");
    for (const msg of spec.messages) lines.push(msg);
    lines.push("");
  }

  lines.push(style === 1 ? "CHARGE DETAIL                                  AMOUNT" : "DETAILS OF CURRENT CHARGES");
  for (const g of groupBySection(spec.items)) {
    lines.push("");
    lines.push(style === 3 ? g.section.toUpperCase() : g.section);
    for (const item of g.items) {
      if (style === 2) {
        lines.push(item.d, m(item.a));
      } else if (style === 0) {
        lines.push(pad(item.d, m(item.a), 54, "."));
      } else if (style === 3) {
        lines.push(`${item.d} | ${m(item.a)}`.replace(/ {1}/g, (s, i) => (i % 17 === 0 ? "  " : s)));
      } else {
        lines.push(pad(item.d, m(item.a), 54, " "));
      }
    }
    const subtotal = g.items.reduce((sum, i) => sum + i.a, 0);
    if (style !== 2) lines.push(pad(`Total ${g.section.toLowerCase()}`, m(Math.round(subtotal * 100) / 100), 54, " "));
  }
  lines.push("");
  lines.push(style === 2 ? "Total current charges" : pad("Total current charges", m(total), 54, " "));
  if (style === 2) lines.push(m(total));
  lines.push("");
  lines.push("Questions about your bill? Visit our help centre or call customer care.");
  lines.push("Page 1 of 1");
  return lines.join("\n");
}
