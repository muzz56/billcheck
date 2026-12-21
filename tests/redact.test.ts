import { describe, expect, it } from "vitest";
import { redact } from "@/lib/core/redact";
import { renderBill } from "@/lib/core/billText";
import { EVAL_CASES } from "@/eval/cases";

describe("redact", () => {
  it("hides emails, phones, account numbers and card digits", () => {
    const r = redact(
      "Email: jo.smith@example.com\nMobile (415) 555-0134\nAccount number: 8841 2290 6613\nPaid with card ending in 4421",
    );
    expect(r.text).not.toMatch(/jo\.smith|555-0134|8841|4421/);
    expect(r.counts.email).toBe(1);
    expect(r.counts.phone).toBe(1);
    expect(r.counts.account).toBe(1);
    expect(r.counts.card).toBe(1);
  });

  it("keeps toll-free customer care numbers, amounts and dates", () => {
    const r = redact("Customer care 1-800-555-0199\nStatement date: 2026-11-28\nModem rental ...... $14.00");
    expect(r.text).toContain("1-800-555-0199");
    expect(r.text).toContain("2026-11-28");
    expect(r.text).toContain("$14.00");
  });

  it("finds a name above a street address and every repeat of it", () => {
    const r = redact("Jordan A. Rivera\n1482 Linden Avenue Apt 3\nSpringfield, IL 62704\n\nHi Jordan, thanks for being a customer.\nJordan A. Rivera");
    expect(r.text).not.toMatch(/Rivera|Linden|62704/);
    expect(r.text).not.toMatch(/Hi Jordan/);
  });

  it("finds a street with no suffix by the city line under it, and the name above", () => {
    const r = redact("HALCYON MOBILE\n\nArjun Mehta\n2210 Kingsway\nVancouver, BC V5N 2T7\n\nPlan 45.00");
    expect(r.text).not.toMatch(/Arjun|Mehta|Kingsway|V5N/);
    expect(r.text).toContain("Plan 45.00");
  });

  it("hides names after labels and user-supplied extra terms", () => {
    const r = redact("Customer name: Mei-Ling Cho\nService at the Maple Grove house", ["Maple Grove"]);
    expect(r.text).not.toMatch(/Mei-Ling|Maple Grove/);
  });

  it("handles accented names", () => {
    const r = redact("Account holder: José Peña\nDear José,");
    expect(r.text).not.toMatch(/José|Peña/);
  });

  it("handles Canadian and UK postcodes", () => {
    const r = redact("Hamilton, ON L8P 2K7\nYork YO10 3JT");
    expect(r.text).not.toMatch(/L8P|YO10/);
  });

  it("removes every customer detail from every eval bill", () => {
    for (const c of EVAL_CASES) {
      for (const b of c.bills) {
        const out = redact(renderBill(b)).text;
        const { name, street, account, phone, email } = b.customer;
        expect(out, `${c.id} name`).not.toContain(name);
        expect(out, `${c.id} street`).not.toContain(street);
        expect(out, `${c.id} account`).not.toContain(account);
        if (phone) expect(out, `${c.id} phone`).not.toContain(phone);
        if (email) expect(out, `${c.id} email`).not.toContain(email);
        // Every charge amount must survive redaction.
        for (const it of b.items) expect(out, `${c.id} ${it.d}`).toContain(Math.abs(it.a).toFixed(2));
      }
    }
  });
});
