"use client";
import { useState, type RefObject } from "react";
import { ArrowRight, Check, Copy, Cpu, FilePlus2, Info, Phone, Mail, Repeat, RotateCcw, Sparkle, Sparkles, TriangleAlert, WifiOff } from "lucide-react";
import { CATEGORY_LABELS, FLAG_LABELS, type AnalyzeResponse, type Category, type Flag } from "@/lib/core/schema";
import { CHANGE_LABELS, chronologyOf, computeChanges, isTaxLikeFee, type Change } from "@/lib/core/changes";
import { totals } from "@/lib/core/normalize";
import { buildCallScript, buildMessage, money } from "@/lib/core/scripts";

const CONFIDENCE = {
  high: "Likely to work",
  medium: "Worth asking",
  low: "Long shot",
} as const;

const GROUPS: { key: string; label: string; cats: Category[] }[] = [
  { key: "service", label: "Plan and usage", cats: ["plan", "usage", "other"] },
  { key: "equipment", label: "Equipment", cats: ["equipment"] },
  { key: "addons", label: "Add-ons", cats: ["add_on"] },
  { key: "fees", label: "Company fees", cats: ["company_fee", "late_fee", "one_time"] },
  { key: "taxes", label: "Taxes", cats: ["government_tax"] },
];

export function Results({
  data,
  headingRef,
  onReset,
  onAddBill,
  onDevice = false,
  online = true,
  onRerun,
}: {
  data: AnalyzeResponse;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onReset: () => void;
  onAddBill: () => void;
  /** True when the rules ran in the browser (offline or server unreachable). */
  onDevice?: boolean;
  online?: boolean;
  onRerun?: () => void;
}) {
  const { analysis: a, engine, notice } = data;
  const cur = a.currency;
  const fmt = (n: number) => money(n, cur);
  const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${money(Math.abs(n), cur)}`;
  const order = chronologyOf(a);
  const billCount = order.length;
  const latestBill = order[order.length - 1];
  const latest = a.lineItems.filter((l) => l.bill === latestBill);
  const report = computeChanges(a);
  const taxLike = latest.filter((l) => isTaxLikeFee(l));
  const flaggedIds = new Set(a.flags.flatMap((f) => f.lineItemIds));

  const flagKey = (f: Flag, i: number) => `${f.type}-${i}`;
  const [selected, setSelected] = useState<Set<string>>(() => new Set(a.flags.map(flagKey)));
  const chosen = a.flags.filter((f, i) => selected.has(flagKey(f, i)));
  const t = totals({ ...a, flags: chosen });

  const groups = (() => {
    const out = GROUPS.map((g) => ({
      ...g,
      amount: latest.filter((l) => g.cats.includes(l.category) && l.amount > 0).reduce((s, l) => s + l.amount, 0),
    })).filter((g) => g.amount > 0);
    const credits = latest.filter((l) => l.amount < 0).reduce((s, l) => s + l.amount, 0);
    return { list: out, credits, gross: out.reduce((s, g) => s + g.amount, 0) };
  })();
  const companyFees = latest.filter((l) => l.category === "company_fee").reduce((s, l) => s + l.amount, 0);
  const taxes = latest.filter((l) => l.category === "government_tax").reduce((s, l) => s + l.amount, 0);

  const [tab, setTab] = useState<"call" | "email">("call");
  const generated = { call: buildCallScript(a, chosen), email: buildMessage(a, chosen) };
  const [edits, setEdits] = useState<{ call?: string; email?: string }>({});
  const [copied, setCopied] = useState<string | null>(null);
  const text = edits[tab] ?? generated[tab];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(tab === "call" ? "Call script copied" : "Message copied");
    } catch {
      setCopied("Couldn't copy. Select the text and copy it instead.");
    }
    setTimeout(() => setCopied(null), 2500);
  };

  const toggle = (key: string) => {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelected(next);
  };

  const billTotal = a.billTotals[latestBill - 1] ?? latest.reduce((s, l) => s + l.amount, 0);
  const net = report ? Math.round((report.totalAfter - report.totalBefore) * 100) / 100 : 0;
  const flagCount = a.flags.length ? `${a.flags.length} ${a.flags.length === 1 ? "charge" : "charges"} worth questioning` : "Your bill looks clean";
  const title = report
    ? net > 0
      ? `Your bill went up ${fmt(net)}`
      : net < 0
        ? `Your bill went down ${fmt(-net)}`
        : "Same total as your last bill"
    : flagCount;

  return (
    <div className="results">
      <div className="results__head">
        <div className="engine-row">
          <span className={`engine engine--${onDevice ? "device" : engine}`}>
            {onDevice ? (
              <>
                <WifiOff size={14} aria-hidden="true" /> {online ? "On-device rules" : "Offline: on-device rules"}
              </>
            ) : engine === "claude" ? (
              <>
                <Sparkles size={14} aria-hidden="true" /> Reviewed by Claude
              </>
            ) : (
              <>
                <Cpu size={14} aria-hidden="true" /> Rule-based check
              </>
            )}
          </span>
          {onDevice && online && onRerun && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={onRerun}>
              <Sparkles size={16} aria-hidden="true" /> Re-run with Claude
            </button>
          )}
        </div>
        <h3 ref={headingRef} tabIndex={-1} className="stage__title">
          {title}
        </h3>
        <p className="stage__sub">
          {a.providerLabel !== "your provider" ? `${a.providerLabel} · ` : ""}
          {billCount > 1 ? `${billCount} bills compared · ` : ""}
          {a.lineItems.length} charges read
          {report ? ` · ${flagCount.toLowerCase()}` : ""}
        </p>
      </div>

      {notice && (
        <p className="alert alert--info" role="status">
          <Info size={18} aria-hidden="true" /> {notice}
        </p>
      )}

      {report && <WhatChanged report={report} fmt={fmt} signed={signed} billCount={billCount} />}

      <div className="savings">
        <div className="savings__main">
          <p className="savings__label">Estimated saving if your provider agrees</p>
          <p className="savings__value num">
            {fmt(t.monthly)}
            <span>/month</span>
          </p>
          <p className="savings__sub">
            About <strong className="num">{fmt(t.yearly)}</strong> over a year
            {t.oneTime > 0 && (
              <>
                , including <strong className="num">{fmt(t.oneTime)}</strong> in one-time credits
              </>
            )}
            .
          </p>
          <p className="savings__fine">An estimate from this bill. Your provider decides what it will change.</p>
        </div>
        <dl className="savings__stats">
          <div>
            <dt>{billCount > 1 ? "Latest bill" : "Bill total"}</dt>
            <dd className="num">{fmt(billTotal)}</dd>
          </div>
          <div>
            <dt>Company fees</dt>
            <dd className="num">{fmt(companyFees)}</dd>
          </div>
          <div>
            <dt>Taxes</dt>
            <dd className="num">{fmt(taxes)}</dd>
          </div>
        </dl>
      </div>

      {!report && (
        <div className="nudge">
          <FilePlus2 size={22} aria-hidden="true" />
          <div>
            <p className="nudge__title">Add last month&rsquo;s bill to spot increases</p>
            <p>With two bills, BillCheck shows what changed: new charges, price increases, and promos or credits that ended.</p>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onAddBill}>
            Add a bill <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {groups.gross > 0 && (
        <div className="breakdown">
          <p className="breakdown__title">Where the money goes{billCount > 1 ? " (latest bill)" : ""}</p>
          <div className="breakdown__bar" role="img" aria-label={groups.list.map((g) => `${g.label} ${fmt(g.amount)}`).join(", ")}>
            {groups.list.map((g) => (
              <span key={g.key} className={`seg seg--${g.key}`} style={{ flexGrow: g.amount }} />
            ))}
          </div>
          <ul className="breakdown__legend">
            {groups.list.map((g) => (
              <li key={g.key}>
                <span className={`dot seg--${g.key}`} aria-hidden="true" />
                {g.label} <span className="num">{fmt(g.amount)}</span>
              </li>
            ))}
            {groups.credits < 0 && (
              <li>
                <span className="dot seg--credit" aria-hidden="true" />
                Credits <span className="num">{fmt(groups.credits)}</span>
              </li>
            )}
          </ul>
          {companyFees > 0 && (
            <div className="breakdown__note">
              <p>
                <strong>Company fees aren&rsquo;t taxes.</strong> The {fmt(companyFees)} in fees is set by the provider, even when it&rsquo;s named like a government
                charge. Taxes ({fmt(taxes)}) are set by law and can&rsquo;t be negotiated.
              </p>
              {taxLike.length > 0 && (
                <ul className="taxlike" aria-label="Fees named like taxes">
                  {taxLike.map((l) => (
                    <li key={l.id}>
                      <span>{l.description}</span>
                      <span className="taxlike__tag">Set by the company</span>
                      <span className="num">{fmt(l.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {a.flags.length > 0 ? (
        <>
          <h4 className="results__h">What to question{report ? " on the latest bill" : ""}</h4>
          <ul className="flags">
            {a.flags.map((f, i) => {
              const key = flagKey(f, i);
              const items = a.lineItems.filter((l) => f.lineItemIds.includes(l.id)).sort((x, y) => y.bill - x.bill);
              const amount = items[0]?.amount;
              return (
                <li key={key} className={`flag${selected.has(key) ? "" : " is-off"}`} style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
                  <div className="flag__top">
                    <span className={`badge badge--${f.type}`}>{FLAG_LABELS[f.type]}</span>
                    <span className={`conf conf--${f.confidence}`}>{CONFIDENCE[f.confidence]}</span>
                    {amount !== undefined && <span className="flag__amount num">{fmt(amount)}</span>}
                  </div>
                  <h5 className="flag__title">{f.title}</h5>
                  <p className="flag__why">{f.explanation}</p>
                  <div className="flag__foot">
                    <span className="flag__save num">
                      {f.estimatedMonthlySaving > 0 && `Save ~${fmt(f.estimatedMonthlySaving)}/mo`}
                      {f.estimatedMonthlySaving > 0 && f.estimatedOneTimeRefund > 0 && " + "}
                      {f.estimatedOneTimeRefund > 0 && `~${fmt(f.estimatedOneTimeRefund)} credit`}
                      {f.estimatedMonthlySaving === 0 && f.estimatedOneTimeRefund === 0 && "Saving unclear"}
                    </span>
                    <label className="check">
                      <input type="checkbox" checked={selected.has(key)} onChange={() => toggle(key)} />
                      <span className="check__box" aria-hidden="true">
                        <Check size={14} />
                      </span>
                      Include in my script
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <div className="empty">
          <Sparkle size={22} aria-hidden="true" />
          <div>
            <p className="empty__title">Nothing obvious to question</p>
            <p>
              We didn&rsquo;t find avoidable fees, rentals, add-ons or expiring promos.
              {report ? "" : " If your bill went up recently, add last month's bill to compare."}
            </p>
          </div>
        </div>
      )}

      {a.notes.length > 0 && (
        <ul className="notes">
          {a.notes.map((n) => (
            <li key={n}>
              <Info size={16} aria-hidden="true" /> {n}
            </li>
          ))}
        </ul>
      )}

      <h4 className="results__h">All charges</h4>
      {[...order].reverse().map((bill) => {
        const rows = a.lineItems.filter((l) => l.bill === bill);
        const table = (
          <div className="table-scroll">
            <table className="charges">
              <caption className="visually-hidden">Charges on bill {bill}</caption>
              <thead>
                <tr>
                  <th scope="col">Charge</th>
                  <th scope="col">Type</th>
                  <th scope="col">
                    <span className="visually-hidden">Repeats monthly</span>
                    <Repeat size={14} aria-hidden="true" />
                  </th>
                  <th scope="col" className="r">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className={flaggedIds.has(l.id) ? "is-flagged" : ""}>
                    <td>
                      {flaggedIds.has(l.id) && <span className="visually-hidden">Flagged: </span>}
                      {l.description}
                    </td>
                    <td>
                      <span className={`cat cat--${l.category}`}>{CATEGORY_LABELS[l.category]}</span>
                    </td>
                    <td>{l.recurring ? <span title="Repeats every bill">Monthly</span> : <span className="muted">Once</span>}</td>
                    <td className="r num">{fmt(l.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        return billCount > 1 ? (
          <details key={bill} className="bill-details" open={bill === latestBill}>
            <summary>
              Bill {bill}
              {bill === latestBill ? " (latest)" : report && bill === report.previousBill ? " (previous)" : ""} · <span className="num">{fmt(a.billTotals[bill - 1] ?? rows.reduce((s, l) => s + l.amount, 0))}</span>
            </summary>
            {table}
          </details>
        ) : (
          <div key={bill}>{table}</div>
        );
      })}

      {a.flags.length > 0 && (
        <section className="ask" aria-labelledby="ask-title">
          <h4 className="results__h" id="ask-title">
            Ask your provider
          </h4>
          <p className="stage__sub">Edit anything you like. Fill in the bracketed parts yourself: we never see your name or account number.</p>
          <div className="tabs" role="tablist" aria-label="Script type">
            <button
              type="button"
              role="tab"
              id="tab-call"
              aria-selected={tab === "call"}
              aria-controls="panel-script"
              tabIndex={tab === "call" ? 0 : -1}
              onClick={() => setTab("call")}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                  setTab("email");
                  document.getElementById("tab-email")?.focus();
                }
              }}
            >
              <Phone size={16} aria-hidden="true" /> Call script
            </button>
            <button
              type="button"
              role="tab"
              id="tab-email"
              aria-selected={tab === "email"}
              aria-controls="panel-script"
              tabIndex={tab === "email" ? 0 : -1}
              onClick={() => setTab("email")}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                  setTab("call");
                  document.getElementById("tab-call")?.focus();
                }
              }}
            >
              <Mail size={16} aria-hidden="true" /> Email or chat
            </button>
          </div>
          <div id="panel-script" role="tabpanel" aria-labelledby={tab === "call" ? "tab-call" : "tab-email"} className="script">
            {chosen.length === 0 ? (
              <p className="alert alert--warn">
                <TriangleAlert size={18} aria-hidden="true" /> Tick at least one charge above to build your script.
              </p>
            ) : (
              <>
                <label htmlFor="script-text" className="visually-hidden">
                  {tab === "call" ? "Call script" : "Email or chat message"}
                </label>
                <textarea
                  id="script-text"
                  className="script__text"
                  value={text}
                  rows={tab === "call" ? 20 : 16}
                  onChange={(e) => setEdits({ ...edits, [tab]: e.target.value })}
                  spellCheck
                />
                <div className="script__actions">
                  <button type="button" className="btn btn--primary btn--sm" onClick={copy}>
                    <Copy size={16} aria-hidden="true" /> Copy {tab === "call" ? "script" : "message"}
                  </button>
                  {edits[tab] !== undefined && (
                    <button type="button" className="btn btn--quiet btn--sm" onClick={() => setEdits({ ...edits, [tab]: undefined })}>
                      <RotateCcw size={16} aria-hidden="true" /> Rebuild from ticked charges
                    </button>
                  )}
                  <span className="script__status" role="status" aria-live="polite">
                    {copied}
                  </span>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      <div className="results__foot">
        <button type="button" className="btn btn--ghost" onClick={onReset}>
          <RotateCcw size={18} aria-hidden="true" /> Check another bill
        </button>
        <p className="results__engine">
          {engine === "claude" ? "Reviewed by AI (Claude)." : onDevice ? "Checked on this device with built-in rules." : "Basic rule-based check."} Estimates only, not
          financial or legal advice.
        </p>
      </div>
    </div>
  );
}

const UP_KINDS = new Set(["price_increase", "new_charge", "credit_ended", "credit_ending", "one_time"]);

function WhatChanged({
  report,
  fmt,
  signed,
  billCount,
}: {
  report: NonNullable<ReturnType<typeof computeChanges>>;
  fmt: (n: number) => string;
  signed: (n: number) => string;
  billCount: number;
}) {
  const net = Math.round((report.totalAfter - report.totalBefore) * 100) / 100;
  const pct = report.totalBefore > 0 ? (net / report.totalBefore) * 100 : null;
  const values = (c: Change) => {
    if (c.before !== null && c.after !== null && c.kind !== "credit_ending") return `${fmt(c.before)} → ${fmt(c.after)}`;
    if (c.kind === "credit_ending") return `${fmt(c.after ?? 0)} this bill`;
    if (c.after === null) return `was ${fmt(c.before ?? 0)}`;
    return fmt(c.after);
  };
  const deltaText = (c: Change) => {
    if (c.kind === "credit_ending") return `${signed(c.delta)} next bill`;
    if (c.kind === "one_time") return "once";
    const pct = c.pct !== null ? ` · ${c.pct > 0 ? "+" : "−"}${Math.abs(c.pct).toFixed(Number.isInteger(c.pct) ? 0 : 1)}%` : "";
    return `${signed(c.delta)}/mo${pct}`;
  };

  return (
    <section className="changed" aria-labelledby="changed-title">
      <div className="changed__head">
        <h4 id="changed-title" className="changed__title">
          What changed since your last bill
        </h4>
        <p className="changed__total num">
          {fmt(report.totalBefore)} <span aria-hidden="true">→</span>
          <span className="visually-hidden">to</span> {fmt(report.totalAfter)}
          <span className={`delta ${net > 0 ? "delta--up" : net < 0 ? "delta--down" : ""}`}>
            {signed(net)}
            {pct !== null && net !== 0 ? ` (${pct > 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%)` : ""}
          </span>
        </p>
        {billCount > 2 && <p className="changed__fine">Comparing bill {report.latestBill} (latest) with bill {report.previousBill}.</p>}
      </div>
      {report.changes.length > 0 ? (
        <ul className="changed__list">
          {report.changes.map((c, i) => (
            <li key={`${c.kind}-${i}`} className={`chg ${UP_KINDS.has(c.kind) || (c.kind === "plan_change" && c.delta > 0) ? "chg--up" : "chg--down"}`}>
              <span className={`chg__kind chg__kind--${c.kind}`}>{CHANGE_LABELS[c.kind]}</span>
              <span className="chg__desc">{c.description}</span>
              <span className="chg__vals num">{values(c)}</span>
              <span className="chg__delta num">{deltaText(c)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="changed__none">
          <Sparkle size={18} aria-hidden="true" /> No charges changed between these bills{report.taxDelta !== 0 ? " apart from taxes" : ""}.
        </p>
      )}
      <p className="changed__fine">
        {report.taxDelta !== 0 && <>Taxes changed by {signed(report.taxDelta)}; they follow the rest of the bill. </>}
        {report.increases > 0 && (
          <>
            Increases you can question add up to <strong className="num">{fmt(report.increases)}</strong> a month.{" "}
          </>
        )}
        One-time charges won&rsquo;t repeat.
      </p>
    </section>
  );
}
