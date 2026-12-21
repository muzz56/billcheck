/**
 * npm run eval [-- --engine rules|claude] [--endpoint URL] [--only id,id] [--delay ms]
 *
 * Renders each fictional bill, runs it through the same redaction the app
 * uses, analyzes it, and scores line items and flags against the spec.
 *   --engine claude   calls Claude directly (needs ANTHROPIC_API_KEY)
 *   --engine rules    the offline rule-based analyzer
 *   --endpoint URL    posts to a deployed /api/analyze instead (uses its key)
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { renderBill } from "../lib/core/billText";
import { redact } from "../lib/core/redact";
import { analyzeWithRules } from "../lib/core/rules";
import type { Analysis, AnalyzeResponse, FlagType } from "../lib/core/schema";
import { EVAL_CASES } from "./cases";

const args = process.argv.slice(2);
const arg = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const endpoint = arg("endpoint");
const engine = endpoint ? "endpoint" : (arg("engine") ?? (process.env.ANTHROPIC_API_KEY ? "claude" : "rules"));
const only = arg("only")?.split(",");
const delay = Number(arg("delay") ?? (endpoint ? 8000 : 0));

interface ExpectedItem {
  key: string;
  bill: number;
  description: string;
  amount: number;
  category: string;
  recurring: boolean;
  flag?: FlagType;
}

function words(s: string) {
  return new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 1));
}
function similarity(a: string, b: string) {
  const A = words(a);
  const B = words(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

async function analyze(bills: { label: string; text: string }[]): Promise<AnalyzeResponse> {
  if (engine === "rules") return { analysis: analyzeWithRules(bills), engine: "rules" };
  if (engine === "claude") {
    const { analyzeWithClaude } = await import("../lib/server/claude");
    const { analysis, usage } = await analyzeWithClaude(bills);
    return { analysis, usage, engine: "claude" };
  }
  const res = await fetch(endpoint!, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "billcheck-eval" },
    body: JSON.stringify({ bills }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  return (await res.json()) as AnalyzeResponse;
}

function score(expected: ExpectedItem[], a: Analysis) {
  // Match each expected item to one predicted item on the same bill with the same amount.
  const used = new Set<string>();
  const match = new Map<string, string>(); // predicted id -> expected key
  let categoryOk = 0;
  let recurringOk = 0;
  let fullOk = 0;
  for (const e of expected) {
    const candidates = a.lineItems
      .filter((p) => !used.has(p.id) && p.bill === e.bill && Math.abs(p.amount - e.amount) < 0.011)
      .sort((x, y) => similarity(y.description, e.description) - similarity(x.description, e.description));
    const p = candidates[0];
    if (!p) continue;
    used.add(p.id);
    match.set(p.id, e.key);
    if (p.category === e.category) categoryOk++;
    if (p.recurring === e.recurring) recurringOk++;
    if (p.category === e.category && p.recurring === e.recurring) fullOk++;
  }

  const expectedFlags = expected.filter((e) => e.flag).map((e) => ({ key: e.key, type: e.flag! }));
  const hit = new Set<string>();
  const evalFlags = (minConfidence: "low" | "medium") => {
    const flags = a.flags.filter((f) => minConfidence === "low" || f.confidence !== "low");
    let tp = 0;
    let fp = 0;
    const found = new Set<string>();
    for (const f of flags) {
      const keys = f.lineItemIds.map((id) => match.get(id)).filter(Boolean) as string[];
      const target = expectedFlags.find((x) => x.type === f.type && keys.includes(x.key) && !found.has(x.key + x.type));
      if (target) {
        tp++;
        found.add(target.key + target.type);
      } else fp++;
    }
    return { tp, fp, fn: expectedFlags.length - found.size, found };
  };
  const all = evalFlags("low");
  const confident = evalFlags("medium");
  for (const k of all.found) hit.add(k);
  return {
    expectedItems: expected.length,
    predictedItems: a.lineItems.length,
    matchedItems: match.size,
    categoryOk,
    recurringOk,
    fullOk,
    flags: { tp: all.tp, fp: all.fp, fn: all.fn },
    confidentFlags: { tp: confident.tp, fp: confident.fp, fn: confident.fn },
    missedFlags: expectedFlags.filter((x) => !hit.has(x.key + x.type)).map((x) => `${x.type}:${expected.find((e) => e.key === x.key)?.description}`),
    extraFlags: a.flags
      .filter((f) => {
        const keys = f.lineItemIds.map((id) => match.get(id));
        return !expectedFlags.some((x) => x.type === f.type && keys.includes(x.key));
      })
      .map((f) => `${f.type}:${f.title}`),
  };
}

const pct = (n: number, d: number) => (d === 0 ? "n/a" : `${((100 * n) / d).toFixed(1)}%`);

async function main() {
  const cases = EVAL_CASES.filter((c) => !only || only.includes(c.id));
  console.log(`BillCheck eval · engine: ${engine} · ${cases.length} cases\n`);
  const rows: ReturnType<typeof score>[] = [];
  const details: unknown[] = [];
  let cost = 0;
  let billCount = 0;
  let latencyMs = 0;
  const engines = new Map<string, number>();
  let errors = 0;

  for (const [i, c] of cases.entries()) {
    if (i > 0 && delay) await new Promise((r) => setTimeout(r, delay));
    const bills = c.bills.map((b) => ({ label: `${b.provider} · ${b.period}`, text: redact(renderBill(b)).text }));
    const expected: ExpectedItem[] = c.bills.flatMap((b, bi) =>
      b.items.map((it, ii) => ({
        key: `${bi + 1}:${ii}`,
        bill: bi + 1,
        description: it.d,
        amount: it.a,
        category: it.c,
        recurring: it.r,
        flag: it.flag,
      })),
    );
    const t0 = Date.now();
    let res: AnalyzeResponse;
    try {
      res = await analyze(bills);
    } catch (err) {
      errors++;
      console.log(`  ✗ ${c.id}: ${(err as Error).message}`);
      continue;
    }
    const ms = Date.now() - t0;
    latencyMs += ms;
    billCount += c.bills.length;
    engines.set(res.engine, (engines.get(res.engine) ?? 0) + 1);
    if (res.usage) cost += res.usage.costUsd;
    const s = score(expected, res.analysis);
    rows.push(s);
    details.push({ id: c.id, engine: res.engine, ms, usage: res.usage, ...s });
    console.log(
      `  ${s.matchedItems === s.expectedItems && s.flags.fp === 0 && s.flags.fn === 0 ? "✓" : "·"} ${c.id.padEnd(26)} items ${s.matchedItems}/${s.expectedItems}  flags tp ${s.flags.tp} fp ${s.flags.fp} fn ${s.flags.fn}  ${ms} ms${res.usage ? `  $${res.usage.costUsd.toFixed(4)}` : ""}`,
    );
    for (const m of s.missedFlags) console.log(`      missed ${m}`);
    for (const x of s.extraFlags) console.log(`      extra  ${x}`);
  }

  const sum = (f: (r: ReturnType<typeof score>) => number) => rows.reduce((n, r) => n + f(r), 0);
  const E = sum((r) => r.expectedItems);
  const P = sum((r) => r.predictedItems);
  const M = sum((r) => r.matchedItems);
  const tp = sum((r) => r.flags.tp);
  const fp = sum((r) => r.flags.fp);
  const fn = sum((r) => r.flags.fn);
  const ctp = sum((r) => r.confidentFlags.tp);
  const cfp = sum((r) => r.confidentFlags.fp);
  const cfn = sum((r) => r.confidentFlags.fn);
  const summary = {
    engine: [...engines.keys()].join("+") || engine,
    cases: rows.length,
    errors,
    bills: billCount,
    extractionAccuracy: pct(sum((r) => r.fullOk), E),
    itemRecall: pct(M, E),
    itemPrecision: pct(M, P),
    categoryAccuracy: pct(sum((r) => r.categoryOk), M),
    recurringAccuracy: pct(sum((r) => r.recurringOk), M),
    flagPrecision: pct(tp, tp + fp),
    flagRecall: pct(tp, tp + fn),
    confidentFlagPrecision: pct(ctp, ctp + cfp),
    confidentFlagRecall: pct(ctp, ctp + cfn),
    costPerBillUsd: billCount ? Number((cost / billCount).toFixed(4)) : 0,
    avgLatencyMs: rows.length ? Math.round(latencyMs / rows.length) : 0,
    date: new Date().toISOString().slice(0, 10),
  };
  console.log("\nSummary");
  for (const [k, v] of Object.entries(summary)) console.log(`  ${k.padEnd(24)} ${v}`);

  mkdirSync("eval/results", { recursive: true });
  const name = summary.engine === "claude" ? `claude-${process.env.BILLCHECK_MODEL || "claude-opus-5-5"}` : summary.engine;
  writeFileSync(`eval/results/${name}.json`, JSON.stringify({ summary, details }, null, 2) + "\n");
  writeResultsTable();
}

function writeResultsTable() {
  const dir = "eval/results";
  const files = ["rules.json", "claude-claude-opus-5-5.json", "endpoint.json"].filter((f) => existsSync(`${dir}/${f}`));
  const lines = [
    "| Engine | Bills | Extraction accuracy | Item recall | Item precision | Flag precision | Flag recall | Cost per bill | Avg latency |",
    "|---|---|---|---|---|---|---|---|---|",
  ];
  for (const f of files) {
    const { summary: s } = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
    lines.push(
      `| ${s.engine} | ${s.bills} | ${s.extractionAccuracy} | ${s.itemRecall} | ${s.itemPrecision} | ${s.flagPrecision} | ${s.flagRecall} | $${s.costPerBillUsd.toFixed(4)} | ${(s.avgLatencyMs / 1000).toFixed(1)} s |`,
    );
  }
  writeFileSync(`${dir}/RESULTS.md`, lines.join("\n") + "\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
