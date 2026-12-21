/**
 * On-device redaction. Runs in the browser before anything is sent, and again
 * on the server as a second line of defence. Pure TypeScript, no DOM.
 *
 * It is deliberately greedy: hiding a harmless number costs little, while
 * sending a real account number would break the promise the UI makes.
 */

export type RedactionKind = "name" | "address" | "account" | "phone" | "email" | "card" | "custom";

export interface Redaction {
  start: number;
  end: number;
  kind: RedactionKind;
  original: string;
}

export type Segment =
  | { type: "text"; value: string }
  | { type: "redacted"; kind: RedactionKind; original: string; placeholder: string };

export interface RedactionResult {
  text: string;
  redactions: Redaction[];
  segments: Segment[];
  counts: Record<RedactionKind, number>;
}

export const PLACEHOLDERS: Record<RedactionKind, string> = {
  name: "[NAME]",
  address: "[ADDRESS]",
  account: "[ACCOUNT #]",
  phone: "[PHONE]",
  email: "[EMAIL]",
  card: "[CARD]",
  custom: "[REDACTED]",
};

export const KIND_SINGULAR: Record<RedactionKind, string> = {
  name: "name",
  address: "address",
  account: "account number",
  phone: "phone number",
  email: "email",
  card: "card number",
  custom: "extra term",
};

export const KIND_LABELS: Record<RedactionKind, string> = {
  name: "Names",
  address: "Addresses",
  account: "Account numbers",
  phone: "Phone numbers",
  email: "Emails",
  card: "Card digits",
  custom: "Your extra terms",
};

const STREET_SUFFIX =
  "Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Way|Place|Pl|Crescent|Cres|Terrace|Ter|Parkway|Pkwy|Circle|Cir|Highway|Hwy|Trail|Trl|Square|Sq|Row|Close|Grove|Gardens|Loop|Run|Path|Pike|Alley|Plaza|Centre|Center|Park|Point|Heights|Mews";

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// 10-digit numbers with optional country code and separators.
const PHONE = /(?<![\d.$])(?:\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?\d{3}[\s.-]?\d{4}(?![\d.])/g;
const TOLL_FREE = new Set(["800", "888", "877", "866", "855", "844", "833"]);
const STREET = new RegExp(
  String.raw`\b\d{1,6}[A-Z]?[ \t]+(?:[A-Za-z0-9][\w.'-]*[ \t]+){0,4}(?:${STREET_SUFFIX})\b\.?(?:[ ,]+(?:Apt|Apartment|Unit|Suite|Ste|#)\.?[ \t]*[\w-]+)?`,
  "g",
);
const PO_BOX = /\bP\.?\s?O\.?\s*Box\s+\d+/gi;
const CITY_ZIP =
  /\b[A-Z][A-Za-z.'-]+(?:[ \t][A-Z][A-Za-z.'-]+){0,3},?[ \t]+(?:[A-Z]{2}[ \t]+\d{5}(?:-\d{4})?|(?:AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)[ \t]+[A-Z]\d[A-Z][ \t]?\d[A-Z]\d)\b/g;
const CA_POSTAL = /\b[A-CEGHJ-NPR-TVXY]\d[A-CEGHJ-NPR-TV-Z]\s?\d[A-CEGHJ-NPR-TV-Z]\d\b/gi;
const UK_POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s\d[A-Z]{2}\b/g;
const LABELED_ADDRESS = /\b(?:service|billing|mailing|premises|supply|installation)\s+address\s*[:\-]\s*([^\n]+)/gi;
const CARD = /\b(?:ending(?:\s+in)?|last\s+(?:4|four)(?:\s+digits)?|card\s*(?:no\.?|number|#)?)\s*[:#]?\s*(?:[*xX•]{2,}[\s-]?)*(\d{4})\b/gi;
const MASKED = /[*xX•]{4,}[\s-]?\d{3,4}\b/g;
const LABELED_ID =
  /\b(?:account|acct|customer|member|invoice|reference|ref|meter|policy|contract|subscriber|client|premise|premises|service\s+id|ban)\b\.?[ \t]*(?:number|no\.?|#|id|num)?[ \t]*[:#.]?[ \t]*((?:[A-Z]{1,4}-?)?\d[\d \t-]*\d(?:-[A-Z0-9]*\d[A-Z0-9]*)*)/gi;
const LONG_NUMBER = /(?<![\d.$,])\d(?:[ -]?\d){6,}(?![\d.,]\d)/g;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const NAME_LABEL =
  /\b(?:customer(?:\s+name)?|name|account\s+(?:holder|name)|bill(?:ed)?\s+to|prepared\s+for|attention|attn|dear|hello|hi|subscriber|primary\s+user)\b\s*[:,\-]?[ \t]+/gi;
const NAME_AFTER_LABEL =
  /(?:(?:Mr|Mrs|Ms|Mx|Dr)\.?\s+)?\p{Lu}[\p{L}'-]+(?:\s+\p{Lu}\.)?(?:[ \t]+\p{Lu}[\p{L}'-]+){0,2}/uy;
const NOT_A_NAME = new Set(
  [
    "account", "customer", "service", "services", "summary", "total", "balance", "bill", "billing",
    "statement", "amount", "due", "date", "page", "plan", "your", "the", "thank", "thanks", "monthly",
    "charges", "payment", "number", "details", "inc", "llc", "ltd", "corp", "co", "company", "fiber",
    "mobile", "wireless", "energy", "power", "gas", "electric", "water", "cable", "tv", "telecom",
    "communications", "internet", "utilities", "utility", "home", "network", "new", "previous",
    "invoice", "usage", "taxes", "fees", "credit", "credits", "promo", "discount", "line", "lines",
    "period", "box", "po", "customer service", "support", "help", "online", "autopay", "paper",
    "fibre", "broadband", "satellite", "cellular", "phone", "telephone", "telecommunications", "media",
    "digital", "networks", "hydro", "electricity", "group", "systems", "wifi", "streaming", "connect",
  ].map((w) => w.toLowerCase()),
);

function looksLikeName(candidate: string): boolean {
  const words = candidate.replace(/\b(?:Mr|Mrs|Ms|Mx|Dr)\.?\s+/, "").split(/\s+/).filter(Boolean);
  if (words.length < 1 || words.length > 4) return false;
  if (/\d/.test(candidate)) return false;
  return words.every((w) => !NOT_A_NAME.has(w.toLowerCase().replace(/[.,]/g, "")));
}

function collect(re: RegExp, text: string, kind: RedactionKind, group = 0, out: Redaction[] = []) {
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const value = m[group];
    if (!value) continue;
    const start = group === 0 ? m.index : m.index + m[0].lastIndexOf(value);
    out.push({ start, end: start + value.length, kind, original: value });
    if (m[0].length === 0) re.lastIndex++;
  }
  return out;
}

function isTollFree(value: string) {
  const digits = value.replace(/\D/g, "");
  const area = digits.length === 11 && digits[0] === "1" ? digits.slice(1, 4) : digits.length === 10 ? digits.slice(0, 3) : "";
  return TOLL_FREE.has(area);
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Finds names after labels ("Customer: …") and on the line above a street address. */
function findNames(text: string, addressStarts: number[]): string[] {
  const names = new Set<string>();
  NAME_LABEL.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = NAME_LABEL.exec(text))) {
    NAME_AFTER_LABEL.lastIndex = m.index + m[0].length;
    const n = NAME_AFTER_LABEL.exec(text);
    if (n && looksLikeName(n[0])) names.add(n[0].trim());
  }
  // Header block: a short line of words right above an address line.
  const lines = text.split("\n");
  let offset = 0;
  const lineStarts = lines.map((l) => {
    const s = offset;
    offset += l.length + 1;
    return s;
  });
  for (const a of addressStarts) {
    const idx = lineStarts.findIndex((s, i) => a >= s && a < s + lines[i].length + 1);
    if (idx <= 0) continue;
    // Only when the address starts its line.
    if (lines[idx].slice(0, a - lineStarts[idx]).trim() !== "") continue;
    const prev = lines[idx - 1].trim();
    if (prev && prev.length <= 40 && /^\p{L}[\p{L}.' -]+$/u.test(prev) && looksLikeName(prev)) {
      const words = prev.split(/\s+/);
      if (words.length >= 2) names.add(prev);
    }
  }
  return [...names];
}

function merge(found: Redaction[]): Redaction[] {
  const sorted = [...found].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Redaction[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.start < last.end) {
      if (r.end > last.end) {
        last.end = r.end;
      }
      continue;
    }
    out.push({ ...r });
  }
  return out;
}

export function redact(input: string, extraTerms: string[] = []): RedactionResult {
  const text = input.replace(/\r\n?/g, "\n");
  const found: Redaction[] = [];

  collect(EMAIL, text, "email", 0, found);

  PHONE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PHONE.exec(text))) {
    // Keep toll-free business numbers: they are the provider's, and useful.
    if (TOLL_FREE.has(m[1])) continue;
    found.push({ start: m.index, end: m.index + m[0].length, kind: "phone", original: m[0] });
  }

  const addresses: Redaction[] = [];
  collect(STREET, text, "address", 0, addresses);
  collect(PO_BOX, text, "address", 0, addresses);
  collect(CITY_ZIP, text, "address", 0, addresses);
  collect(CA_POSTAL, text, "address", 0, addresses);
  collect(UK_POSTCODE, text, "address", 0, addresses);
  LABELED_ADDRESS.lastIndex = 0;
  while ((m = LABELED_ADDRESS.exec(text))) {
    const value = m[1].trim();
    const start = m.index + m[0].lastIndexOf(value);
    addresses.push({ start, end: start + value.length, kind: "address", original: value });
  }
  // A street with no suffix ("2210 Kingsway") still sits on the line above the city and postal code.
  {
    const lines = text.split("\n");
    let pos = 0;
    const starts = lines.map((l) => {
      const s = pos;
      pos += l.length + 1;
      return s;
    });
    const cityLines = new Set(
      addresses
        .filter((a) => !/^\d/.test(a.original))
        .map((a) => starts.findIndex((s, i) => a.start >= s && a.start < s + lines[i].length + 1)),
    );
    for (const i of cityLines) {
      if (i <= 0) continue;
      const line = lines[i - 1];
      const m = line.match(/^(\s*)(\d{1,6}[A-Z]?[ \t]+\p{L}[\p{L}.' -]{2,40}?)\s*$/u);
      if (!m) continue;
      const start = starts[i - 1] + m[1].length;
      if (addresses.some((a) => a.start <= start && a.end > start)) continue;
      addresses.push({ start, end: start + m[2].length, kind: "address", original: m[2] });
    }
  }
  found.push(...addresses);

  CARD.lastIndex = 0;
  while ((m = CARD.exec(text))) {
    const start = m.index + m[0].lastIndexOf(m[1]);
    found.push({ start, end: start + 4, kind: "card", original: m[1] });
  }
  collect(MASKED, text, "card", 0, found);

  LABELED_ID.lastIndex = 0;
  while ((m = LABELED_ID.exec(text))) {
    const value = m[1];
    // Needs at least 4 digits to be an identifier, not a word like "Summary".
    if ((value.match(/\d/g) ?? []).length < 4) continue;
    if (ISO_DATE.test(value)) continue;
    const start = m.index + m[0].lastIndexOf(value);
    found.push({ start, end: start + value.length, kind: "account", original: value });
  }

  LONG_NUMBER.lastIndex = 0;
  while ((m = LONG_NUMBER.exec(text))) {
    if (ISO_DATE.test(m[0])) continue;
    if (isTollFree(m[0])) continue;
    found.push({ start: m.index, end: m.index + m[0].length, kind: "account", original: m[0] });
  }

  const names = findNames(
    text,
    addresses.filter((a) => /^\d/.test(a.original) || /^P\.?\s?O/i.test(a.original)).map((a) => a.start),
  );
  for (const name of names) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(name)}(?![\\p{L}\\p{N}])`, "giu");
    collect(re, text, "name", 0, found);
    // Also the first name alone after a greeting, e.g. "Hi Jordan,".
    const first = name.replace(/^(?:Mr|Mrs|Ms|Mx|Dr)\.?\s+/, "").split(/\s+/)[0];
    if (first && first.length >= 3) {
      collect(new RegExp(`\\b(?:Hi|Hello|Dear|Thanks),?\\s+(${escapeRegExp(first)})(?![\\p{L}\\p{N}])`, "gu"), text, "name", 1, found);
    }
  }

  for (const term of extraTerms.map((t) => t.trim()).filter((t) => t.length >= 2)) {
    collect(new RegExp(escapeRegExp(term), "gi"), text, "custom", 0, found);
  }

  const redactions = merge(found).map((r) => ({ ...r, original: text.slice(r.start, r.end) }));
  const segments: Segment[] = [];
  const counts: Record<RedactionKind, number> = {
    name: 0, address: 0, account: 0, phone: 0, email: 0, card: 0, custom: 0,
  };
  let cursor = 0;
  let out = "";
  for (const r of redactions) {
    if (r.start > cursor) {
      const value = text.slice(cursor, r.start);
      segments.push({ type: "text", value });
      out += value;
    }
    const placeholder = PLACEHOLDERS[r.kind];
    segments.push({ type: "redacted", kind: r.kind, original: r.original, placeholder });
    out += placeholder;
    counts[r.kind]++;
    cursor = r.end;
  }
  if (cursor < text.length) {
    segments.push({ type: "text", value: text.slice(cursor) });
    out += text.slice(cursor);
  }
  return { text: out, redactions, segments, counts };
}
