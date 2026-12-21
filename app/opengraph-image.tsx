import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "BillCheck: see what changed on your phone or internet bill, and get it removed";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const bold = await readFile(join(process.cwd(), "assets/fonts/bricolage-grotesque-latin-700-normal.woff"));
const semi = await readFile(join(process.cwd(), "assets/fonts/bricolage-grotesque-latin-600-normal.woff"));

const rows: [string, string, boolean][] = [
  ["Unlimited plan  was 90", "95.00", true],
  ["Device protection  new", "15.00", true],
  ["Music Premium (trial)", "10.99", true],
  ["Loyalty credit 12 of 12", "-20.00", true],
  ["Admin & network fee", "3.98", false],
  ["State sales tax", "4.12", false],
];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0d1517", color: "#e9f1ef", padding: 72, fontFamily: "Bricolage" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 40, fontWeight: 700 }}>
            <svg width="52" height="52" viewBox="0 0 32 32">
              <path d="M7 3.5h18v24.5l-3-2.2-3 2.2-3-2.2-3 2.2-3-2.2-3 2.2z" fill="none" stroke="#e9f1ef" strokeWidth="2.2" strokeLinejoin="round" />
              <rect x="10.4" y="8.6" width="11.2" height="3.4" rx="1" fill="#ff5c93" />
              <path d="M11.2 17.6l3 3 6.2-6.6" fill="none" stroke="#e9f1ef" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            BillCheck
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 78, fontWeight: 700, lineHeight: 1.02, letterSpacing: -3, display: "flex", flexWrap: "wrap" }}>
              <span>See&nbsp;</span>
              <span style={{ background: "rgba(255,92,147,0.4)", padding: "0 6px" }}>what changed</span>
              <span>&nbsp;on your phone bill.</span>
            </div>
            <div style={{ fontSize: 30, fontWeight: 600, color: "#b0c3bf", marginTop: 28 }}>
              Free, private, built for phone and internet bills.
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, justifyContent: "flex-end", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: 380,
              background: "#f4f1ea",
              color: "#1b2326",
              padding: 28,
              borderRadius: 8,
              transform: "rotate(-2deg)",
              fontSize: 19,
              fontWeight: 600,
            }}
          >
            <div style={{ fontWeight: 700, letterSpacing: 2, fontSize: 18 }}>KESTREL MOBILE</div>
            <div style={{ display: "flex", height: 14, width: 170, background: "#1b2326", borderRadius: 3, marginTop: 14 }} />
            <div style={{ display: "flex", height: 14, width: 230, background: "#1b2326", borderRadius: 3, marginTop: 8, marginBottom: 18 }} />
            {rows.map(([l, a, f]) => (
              <div key={l} style={{ display: "flex", justifyContent: "space-between", padding: "5px 6px", background: f ? "rgba(255,92,147,0.4)" : "transparent", borderRadius: 3, marginTop: 4 }}>
                <span>{l}</span>
                <span>{a}</span>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, paddingTop: 12, borderTop: "2px dashed #cfc8ba", fontWeight: 700 }}>
              <span>Since last bill</span>
              <span style={{ color: "#b4251f" }}>+ $31.48</span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Bricolage", data: bold, weight: 700, style: "normal" },
        { name: "Bricolage", data: semi, weight: 600, style: "normal" },
      ],
    },
  );
}
