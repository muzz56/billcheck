import type { CSSProperties } from "react";

const ROWS: { label: string; amount: string; tag?: string }[] = [
  { label: "Unlimited plan, 2 lines", amount: "95.00", tag: "Up $5" },
  { label: "Device protection", amount: "15.00", tag: "New" },
  { label: "Music Premium (trial)", amount: "10.99", tag: "Trial ended" },
  { label: "Loyalty credit 12 of 12", amount: "-20.00", tag: "Ends soon" },
  { label: "Admin & network fee", amount: "3.98", tag: "Not a tax" },
  { label: "Paper bill fee", amount: "2.50", tag: "Avoidable" },
  { label: "State sales tax", amount: "4.12" },
];

/** Decorative: a bill with lines being highlighted. Hidden from assistive tech. */
export function Receipt() {
  let flagIndex = 0;
  return (
    <div className="receipt-stage" aria-hidden="true">
      <div className="receipt">
        <div className="receipt__brand">KESTREL MOBILE</div>
        <div className="receipt__meta">Statement · Nov 2026</div>
        <div>
          <span className="receipt__redact" style={{ width: "9.5em" }} />
        </div>
        <div>
          <span className="receipt__redact" style={{ width: "13em" }} />
        </div>
        <div>
          Account <span className="receipt__redact" style={{ width: "7em" }} />
        </div>
        <hr className="receipt__sep" />
        {ROWS.map((r) => {
          const i = r.tag ? flagIndex++ : 0;
          return (
            <div key={r.label} className={`receipt__row${r.tag ? " is-flag" : ""}`} style={{ "--i": i } as CSSProperties}>
              <span>{r.label}</span>
              <span>{r.amount}</span>
              {r.tag && <span className="receipt__tag">{r.tag}</span>}
            </div>
          );
        })}
        <hr className="receipt__sep" />
        <div className="receipt__total">
          <span>TOTAL DUE</span>
          <span>$111.59</span>
        </div>
      </div>
      <div className="receipt__stamp">
        <small>since last bill</small>+ $31.48
      </div>
    </div>
  );
}
