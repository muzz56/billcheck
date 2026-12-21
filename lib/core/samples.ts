/**
 * Fictional sample bills. Every provider, person, address and number here is
 * invented. Phone numbers use the reserved 555-01xx range.
 */
import { renderBill, type BillSpec } from "./billText";

export interface SampleCase {
  id: string;
  title: string;
  blurb: string;
  bills: BillSpec[];
}

const ALL_SAMPLES: SampleCase[] = [
  {
    id: "mobile",
    title: "Phone, 2 lines",
    blurb: "Kestrel Mobile · insurance, a music trial and a promo about to end",
    bills: [
      {
        provider: "Kestrel Mobile",
        providerAddress: "PO Box 7781, Dayton, OH 45401",
        service: "mobile",
        currency: "USD",
        customer: {
          name: "Priya Natarajan",
          street: "2214 Willow Bend Drive",
          city: "Columbus, OH 43215",
          account: "8841 2290 6613",
          phone: "(614) 555-0142",
          email: "priya.n@example.com",
        },
        issueDate: "2026-11-28",
        period: "Nov 28 - Dec 27, 2026",
        dueDate: "Dec 19, 2026",
        previousBalance: 151.4,
        messages: [
          "Your Loyalty promo credit of $20.00/month ends after your next bill.",
          "Go paperless to stop paper bill charges.",
        ],
        style: 0,
        items: [
          { d: "Unlimited Plus plan (2 lines)", a: 90, c: "plan", r: true, s: "Plans" },
          { d: "Loyalty promo credit (12 of 12)", a: -20, c: "discount", r: true, s: "Plans", flag: "promo_ending" },
          { d: "Device payment - Line 1 (18 of 36)", a: 33.33, c: "equipment", r: true, s: "Devices" },
          { d: "Device protection - Line 1", a: 15, c: "add_on", r: true, s: "Add-ons", flag: "add_on" },
          { d: "Kestrel Music Premium (trial ended)", a: 10.99, c: "add_on", r: true, s: "Add-ons", flag: "add_on" },
          { d: "International day pass - Line 2", a: 12, c: "usage", r: false, s: "Usage" },
          { d: "Administrative & network fee", a: 3.98, c: "company_fee", r: true, s: "Fees" },
          { d: "Paper bill fee", a: 2.5, c: "company_fee", r: true, s: "Fees", flag: "avoidable_fee" },
          { d: "State sales tax", a: 4.12, c: "government_tax", r: true, s: "Taxes" },
          { d: "911 emergency service fee", a: 1.4, c: "government_tax", r: true, s: "Taxes" },
        ],
      },
    ],
  },
  {
    id: "internet",
    title: "Home internet",
    blurb: "Fernway Fiber · two rentals, a late fee and a discount that expires",
    bills: [
      {
        provider: "Fernway Fiber",
        providerAddress: "PO Box 4410, Station A, Toronto, ON M5W 1A1",
        service: "internet",
        currency: "CAD",
        customer: {
          name: "Marcus Oyelaran",
          street: "88 Larchmere Crescent Unit 4",
          city: "Hamilton, ON L8P 2K7",
          account: "FF-20931-7744",
          email: "m.oyelaran@example.net",
        },
        issueDate: "2026-12-02",
        period: "Dec 2, 2026 - Jan 1, 2027",
        dueDate: "Dec 23, 2026",
        previousBalance: 77.29,
        messages: [
          "Your promotional discount expires on Jan 14, 2027. After that, your monthly price will go up by $25.00.",
        ],
        style: 2,
        items: [
          { d: "Fernway Fiber 500", a: 65, c: "plan", r: true, s: "Internet" },
          { d: "Promotional discount - 12 months", a: -25, c: "discount", r: true, s: "Internet", flag: "promo_ending" },
          { d: "Wi-Fi gateway rental", a: 14, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Wi-Fi extender rental", a: 7, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Network enhancement fee", a: 4.95, c: "company_fee", r: true, s: "Fees and adjustments" },
          { d: "Late payment charge", a: 8.5, c: "late_fee", r: false, s: "Fees and adjustments", flag: "late_fee" },
          { d: "Technician visit - Nov 18", a: 49.99, c: "one_time", r: false, s: "One-time charges", flag: "one_time_charge" },
          { d: "HST 13%", a: 16.18, c: "government_tax", r: true, s: "Taxes" },
        ],
      },
    ],
  },
  {
    id: "tv",
    title: "TV package",
    blurb: "Vantel Home TV · box rentals, a premium preview that turned paid",
    bills: [
      {
        provider: "Vantel Home TV",
        providerAddress: "1200 Commerce Plaza, Suite 900, Tampa, FL 33602",
        service: "tv",
        currency: "USD",
        customer: {
          name: "Elena Vasquez-Hart",
          street: "517 Coral Ridge Avenue",
          city: "Sarasota, FL 34236",
          account: "4471-0098-2215",
          phone: "941-555-0177",
        },
        issueDate: "2026-12-05",
        period: "Dec 5, 2026 - Jan 4, 2027",
        dueDate: "Dec 26, 2026",
        previousBalance: 160.11,
        messages: ["Your free preview of Premium Movies ended on Nov 30. Regular pricing now applies."],
        style: 1,
        items: [
          { d: "Vantel Select TV package", a: 74.99, c: "plan", r: true, s: "TV service" },
          { d: "HD receiver rental (2 x $11.00)", a: 22, c: "equipment", r: true, s: "TV service", flag: "equipment_rental" },
          { d: "DVR service", a: 10, c: "add_on", r: true, s: "TV service" },
          { d: "Premium Movies add-on", a: 15.99, c: "add_on", r: true, s: "Add-ons", flag: "add_on" },
          { d: "Pay-per-view: Harbor Lights (Nov 22)", a: 6.99, c: "usage", r: false, s: "Add-ons" },
          { d: "Broadcast TV fee", a: 24.95, c: "company_fee", r: true, s: "Fees" },
          { d: "Regional sports fee", a: 11.99, c: "company_fee", r: true, s: "Fees" },
          { d: "Sales tax", a: 3.2, c: "government_tax", r: true, s: "Taxes and government fees" },
          { d: "Local franchise fee", a: 2.1, c: "government_tax", r: true, s: "Taxes and government fees" },
        ],
      },
    ],
  },
  {
    id: "electricity",
    title: "Electricity",
    blurb: "Northvale Energy · mostly regulated, plus a protection plan you may not need",
    bills: [
      {
        provider: "Northvale Energy",
        providerAddress: "PO Box 2290, Spokane, WA 99210",
        service: "electricity",
        currency: "USD",
        customer: {
          name: "Tomas Bergqvist",
          street: "1903 Hawthorne Lane",
          city: "Spokane, WA 99203",
          account: "3300 7712 0458 2",
        },
        issueDate: "2026-12-01",
        period: "Oct 30 - Nov 29, 2026 (31 days)",
        dueDate: "Dec 22, 2026",
        previousBalance: 139.52,
        messages: ["Meter read: actual. Usage this period: 612 kWh (last year: 598 kWh)."],
        style: 0,
        items: [
          { d: "Basic service charge", a: 12.5, c: "plan", r: true, s: "Electric service" },
          { d: "Energy charge 612 kWh @ $0.1320", a: 80.78, c: "usage", r: true, s: "Electric service" },
          { d: "Delivery charge", a: 31.2, c: "usage", r: true, s: "Electric service" },
          { d: "HomeShield appliance protection", a: 9.95, c: "add_on", r: true, s: "Other charges", flag: "add_on" },
          { d: "Paper statement fee", a: 2, c: "company_fee", r: true, s: "Other charges", flag: "avoidable_fee" },
          { d: "Late payment fee", a: 5, c: "late_fee", r: false, s: "Other charges", flag: "late_fee" },
          { d: "State utility tax", a: 4.1, c: "government_tax", r: true, s: "Taxes" },
        ],
      },
    ],
  },
  {
    id: "mobile-two-months",
    title: "Phone, last 2 months",
    blurb: "Kestrel Mobile · October vs November: a quiet plan and fee increase",
    bills: [
      {
        provider: "Kestrel Mobile",
        providerAddress: "PO Box 7781, Dayton, OH 45401",
        service: "mobile",
        currency: "USD",
        customer: {
          name: "Aisha Rahimi",
          street: "640 Fairmount Street Apt 12",
          city: "Pittsburgh, PA 15232",
          account: "7720 1184 3091",
          phone: "(412) 555-0119",
        },
        issueDate: "2026-10-09",
        period: "Oct 9 - Nov 8, 2026",
        dueDate: "Oct 30, 2026",
        previousBalance: 63.44,
        style: 0,
        items: [
          { d: "Essentials plan", a: 45, c: "plan", r: true, s: "Plan" },
          { d: "Device protection", a: 12, c: "add_on", r: true, s: "Add-ons" },
          { d: "Administrative & network fee", a: 3.49, c: "company_fee", r: true, s: "Fees" },
          { d: "State sales tax", a: 2.95, c: "government_tax", r: true, s: "Taxes" },
        ],
      },
      {
        provider: "Kestrel Mobile",
        providerAddress: "PO Box 7781, Dayton, OH 45401",
        service: "mobile",
        currency: "USD",
        customer: {
          name: "Aisha Rahimi",
          street: "640 Fairmount Street Apt 12",
          city: "Pittsburgh, PA 15232",
          account: "7720 1184 3091",
          phone: "(412) 555-0119",
        },
        issueDate: "2026-11-09",
        period: "Nov 9 - Dec 8, 2026",
        dueDate: "Nov 30, 2026",
        previousBalance: 63.44,
        messages: ["We've updated our prices. Thank you for being a Kestrel customer."],
        style: 0,
        items: [
          { d: "Essentials plan", a: 50, c: "plan", r: true, s: "Plan", flag: "price_increase" },
          { d: "Device protection", a: 12, c: "add_on", r: true, s: "Add-ons", flag: "add_on" },
          { d: "Administrative & network fee", a: 3.98, c: "company_fee", r: true, s: "Fees", flag: "price_increase" },
          { d: "State sales tax", a: 3.28, c: "government_tax", r: true, s: "Taxes" },
        ],
      },
    ],
  },
  {
    id: "internet-compare",
    title: "Home internet, last 2 months",
    blurb: "Fernway Fibre · a credit ended, a new fee and an extra rental appeared",
    bills: [
      {
        provider: "Fernway Fibre",
        providerAddress: "88 Harbourfront Lane, Halifax, NS B3J 1S9",
        service: "internet",
        currency: "CAD",
        customer: {
          name: "Owen Castellanos",
          street: "315 Aberdeen Avenue",
          city: "Hamilton, ON L8P 2S2",
          account: "FF-7731-0428",
          email: "owen.c@example.com",
        },
        issueDate: "2026-10-03",
        period: "Oct 3 - Nov 2, 2026",
        dueDate: "Oct 24, 2026",
        previousBalance: 87.01,
        messages: ["This is the last month of your Welcome credit."],
        style: 0,
        items: [
          { d: "Fibre 500 plan", a: 85, c: "plan", r: true, s: "Internet" },
          { d: "Wi-Fi gateway rental", a: 12, c: "equipment", r: true, s: "Equipment" },
          { d: "Welcome credit (6 of 6)", a: -15, c: "discount", r: true, s: "Credits", flag: "promo_ending" },
          { d: "Autopay discount", a: -5, c: "discount", r: true, s: "Credits", flag: "missing_discount" },
          { d: "HST 13%", a: 10.01, c: "government_tax", r: true, s: "Taxes" },
        ],
      },
      {
        provider: "Fernway Fibre",
        providerAddress: "88 Harbourfront Lane, Halifax, NS B3J 1S9",
        service: "internet",
        currency: "CAD",
        customer: {
          name: "Owen Castellanos",
          street: "315 Aberdeen Avenue",
          city: "Hamilton, ON L8P 2S2",
          account: "FF-7731-0428",
          email: "owen.c@example.com",
        },
        issueDate: "2026-11-03",
        period: "Nov 3 - Dec 2, 2026",
        dueDate: "Nov 24, 2026",
        previousBalance: 87.01,
        messages: ["New: Whole-home Wi-Fi extender added to your account."],
        style: 0,
        items: [
          { d: "Fibre 500 plan", a: 90, c: "plan", r: true, s: "Internet", flag: "price_increase" },
          { d: "Wi-Fi gateway rental", a: 12, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Wi-Fi extender rental", a: 6, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Network access fee", a: 4.95, c: "company_fee", r: true, s: "Fees", flag: "price_increase" },
          { d: "HST 13%", a: 14.68, c: "government_tax", r: true, s: "Taxes" },
        ],
      },
    ],
  },
];

/** Phone and internet first; month-over-month comparisons lead. */
const ORDER = ["mobile-two-months", "internet-compare", "mobile", "internet", "tv", "electricity"];
export const SAMPLE_CASES: SampleCase[] = ORDER.map((id) => ALL_SAMPLES.find((c) => c.id === id)!);

export function sampleBills(c: SampleCase) {
  return c.bills.map((b, i) => ({
    label: c.bills.length > 1 ? `${b.provider} · ${b.period}` : `${b.provider} · ${b.period}`,
    text: renderBill(b),
    index: i,
  }));
}
