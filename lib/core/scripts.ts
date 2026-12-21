import { chronologyOf, computeChanges } from "./changes";
import type { Analysis, Flag, FlagType, ServiceType } from "./schema";

const SERVICE_WORDS: Record<ServiceType, string> = {
  mobile: "mobile",
  internet: "internet",
  tv: "TV",
  electricity: "electricity",
  gas: "gas",
  water: "water",
  bundle: "home services",
  other: "",
};

const IF_NO: Record<FlagType, string> = {
  avoidable_fee: "Could you switch me to e-billing or autopay today, so it stops from my next bill?",
  add_on: "I'd like it removed today. If I was charged after a free trial, please credit this bill too.",
  equipment_rental: "What would I need to return, and is there a cheaper option?",
  late_fee: "I've been a customer for a while. Could you make this a one-time exception?",
  one_time_charge: "Can you check the notes on this charge? If it was caused by a problem on your side, I'd like it credited.",
  promo_ending: "If there's nothing you can offer, could you transfer me to the loyalty or retention team?",
  price_increase: "Is there a plan that gives me what I have now at my previous price?",
  device_payment: "Can you check when my device balance reached zero and refund anything charged after that?",
  missing_discount: "Can you check my autopay and paperless settings and apply the discount from today, with a credit for this bill?",
  usage_charge: "Which plan or add-on would have covered this, and can you credit at least part of it as a one-time courtesy?",
};

export function money(n: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);
  } catch {
    return `$${n.toFixed(2)}`;
  }
}

function amountOf(a: Analysis, f: Flag) {
  const order = chronologyOf(a);
  const items = a.lineItems.filter((li) => f.lineItemIds.includes(li.id));
  const latest = items.sort((x, y) => order.indexOf(y.bill) - order.indexOf(x.bill))[0];
  return latest ? money(Math.abs(latest.amount), a.currency) : "";
}

function savingsLine(a: Analysis, flags: Flag[]) {
  const monthly = flags.reduce((s, f) => s + f.estimatedMonthlySaving, 0);
  const oneTime = flags.reduce((s, f) => s + f.estimatedOneTimeRefund, 0);
  const parts: string[] = [];
  if (monthly > 0) parts.push(`about ${money(monthly, a.currency)} a month`);
  if (oneTime > 0) parts.push(`${money(oneTime, a.currency)} in one-time credits`);
  return parts.join(" plus ");
}

export function buildCallScript(a: Analysis, flags: Flag[]): string {
  const service = SERVICE_WORDS[a.serviceType];
  const lines: string[] = [];
  lines.push("BEFORE YOU CALL");
  lines.push("- Have your account number ready. It's on your bill.");
  lines.push("- Write down the agent's name and ask for a reference number at the end.");
  const report = computeChanges(a);
  if (report && report.totalAfter > report.totalBefore) {
    lines.push(
      `- Your bill went from ${money(report.totalBefore, a.currency)} to ${money(report.totalAfter, a.currency)} since the last one. Mention it: it shows you've been paying attention.`,
    );
  }
  lines.push("");
  lines.push("OPENING");
  lines.push(
    `"Hi, I'm calling about my ${service ? `${service} ` : ""}account. I've gone through my latest bill and I'd like to ask about ${flags.length === 1 ? "one charge" : `${flags.length} charges`}."`,
  );
  lines.push("");
  flags.forEach((f, i) => {
    const amount = amountOf(a, f);
    lines.push(`${i + 1}. ${f.title}${amount ? ` (${amount})` : ""}`);
    lines.push(`   Say: "${f.ask}"`);
    lines.push(`   If they say no: "${IF_NO[f.type]}"`);
    lines.push("");
  });
  lines.push("CLOSING");
  lines.push(
    `"Thank you. Can you confirm what's been changed, my new monthly total, and when it starts? Could I have a reference number for this call?"`,
  );
  const s = savingsLine(a, flags);
  if (s) {
    lines.push("");
    lines.push(`If everything is approved, that's ${s}.`);
  }
  return lines.join("\n");
}

export function buildMessage(a: Analysis, flags: Flag[]): string {
  const service = SERVICE_WORDS[a.serviceType];
  const lines: string[] = [];
  lines.push("Subject: Request to review charges on my account");
  lines.push("");
  lines.push("Hello,");
  lines.push("");
  lines.push(
    `I'm writing about my ${service ? `${service} ` : ""}account (account number: [your account number]). After reviewing my latest bill, I'd like to ask for the following changes:`,
  );
  lines.push("");
  flags.forEach((f, i) => lines.push(`${i + 1}. ${f.ask}`));
  lines.push("");
  const s = savingsLine(a, flags);
  if (s) lines.push(`Together these come to ${s}.`);
  lines.push(
    "Please confirm in writing once the changes are made, along with my new monthly total. If any of these can't be changed, I'd appreciate a short explanation and any alternatives you can offer.",
  );
  lines.push("");
  lines.push("Thank you,");
  lines.push("[Your name]");
  return lines.join("\n");
}
