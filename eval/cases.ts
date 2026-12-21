/**
 * The eval set: 34 fictional cases (6 are the in-app samples), 13 of them
 * month-over-month pairs. Expected line
 * items and flags come straight from each spec, so labels can't drift from
 * the rendered text. Every provider, person and number is invented.
 */
import type { BillSpec, SpecItem } from "../lib/core/billText";
import { SAMPLE_CASES } from "../lib/core/samples";

export interface EvalCase {
  id: string;
  title: string;
  bills: BillSpec[];
}

type C = BillSpec["customer"];
const cust = (name: string, street: string, city: string, account: string, extra: Partial<C> = {}): C => ({
  name,
  street,
  city,
  account,
  ...extra,
});

function bill(
  provider: string,
  providerAddress: string,
  service: BillSpec["service"],
  currency: BillSpec["currency"],
  customer: C,
  dates: { issue: string; period: string; due: string },
  style: BillSpec["style"],
  items: SpecItem[],
  messages?: string[],
  previousBalance = 0,
): BillSpec {
  return {
    provider,
    providerAddress,
    service,
    currency,
    customer,
    issueDate: dates.issue,
    period: dates.period,
    dueDate: dates.due,
    style,
    items,
    messages,
    previousBalance,
  };
}

const NOV = { issue: "2026-11-14", period: "Nov 14 - Dec 13, 2026", due: "Dec 5, 2026" };
const DEC = { issue: "2026-12-14", period: "Dec 14, 2026 - Jan 13, 2027", due: "Jan 4, 2027" };
const OCT = { issue: "2026-10-14", period: "Oct 14 - Nov 13, 2026", due: "Nov 4, 2026" };

const EXTRA: EvalCase[] = [
  {
    id: "gas-convenience-fee",
    title: "Gas utility with a pay-by-phone fee",
    bills: [
      bill("Brightwater Gas", "PO Box 3301, Omaha, NE 68103", "gas", "USD",
        cust("Dana Whitfield", "4410 Prairie View Road", "Lincoln, NE 68516", "5521 0093 7718"), NOV, 1, [
          { d: "Customer charge", a: 14, c: "plan", r: true, s: "Gas service" },
          { d: "Gas supply 48 therms", a: 42.3, c: "usage", r: true, s: "Gas service" },
          { d: "Distribution charge", a: 28.11, c: "usage", r: true, s: "Gas service" },
          { d: "Pay-by-phone convenience fee", a: 2.95, c: "company_fee", r: false, s: "Other charges", flag: "avoidable_fee" },
          { d: "City utility tax", a: 3.42, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 81.2),
    ],
  },
  {
    id: "water-protection-plan",
    title: "Water bill with a service line plan",
    bills: [
      bill("Clearbrook Water", "250 Reservoir Way, Boise, ID 83702", "water", "USD",
        cust("Hiroshi Tanaka-Lowe", "77 Juniper Court", "Boise, ID 83706", "CW-0094-2271"), NOV, 3, [
          { d: "Water base charge", a: 18, c: "plan", r: true, s: "Water" },
          { d: "Water usage 6,200 gallons", a: 38.2, c: "usage", r: true, s: "Water" },
          { d: "Sewer charge", a: 41, c: "usage", r: true, s: "Sewer" },
          { d: "Service line protection plan", a: 6.5, c: "add_on", r: true, s: "Optional services", flag: "add_on" },
          { d: "Municipal stormwater fee", a: 8, c: "government_tax", r: true, s: "Government fees" },
        ]),
    ],
  },
  {
    id: "bundle-internet-tv",
    title: "Internet + TV bundle with rentals and a sports pack",
    bills: [
      bill("Orbitel Home", "PO Box 9000, Charlotte, NC 28201", "bundle", "USD",
        cust("Grace Adeyemi", "3120 Beacon Hill Road", "Raleigh, NC 27610", "6602 4418 9930 1", { email: "grace.a@example.org" }), DEC, 0, [
          { d: "Orbitel Duo (Internet 300 + TV Essentials)", a: 129.99, c: "plan", r: true, s: "Bundle" },
          { d: "Bundle discount", a: -20, c: "discount", r: true, s: "Bundle" },
          { d: "Modem rental", a: 12, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Set-top box rental", a: 9.99, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Sports Extra pack", a: 12.99, c: "add_on", r: true, s: "Add-ons", flag: "add_on" },
          { d: "Broadcast TV fee", a: 21.5, c: "company_fee", r: true, s: "Fees" },
          { d: "Sales tax", a: 4.61, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 170.08),
    ],
  },
  {
    id: "mobile-family-cad",
    title: "Family mobile plan, Canada",
    bills: [
      bill("Brightline Mobile", "PO Box 1500, Station Main, Calgary, AB T2P 2M5", "mobile", "CAD",
        cust("Sofia Marchetti", "1408 Riverbend Drive SW", "Calgary, AB T2W 3K9", "40019 22847", { phone: "403-555-0163" }), NOV, 2, [
          { d: "Family Share 40GB (Line 1)", a: 85, c: "plan", r: true, s: "Plans" },
          { d: "Additional line access (x3)", a: 75, c: "plan", r: true, s: "Plans" },
          { d: "Caller ID & Voicemail Plus", a: 8, c: "add_on", r: true, s: "Features", flag: "add_on" },
          { d: "Device protection (x2)", a: 28, c: "add_on", r: true, s: "Features", flag: "add_on" },
          { d: "US roaming - 3 days", a: 36, c: "usage", r: false, s: "Usage" },
          { d: "9-1-1 fee", a: 3, c: "government_tax", r: true, s: "Taxes" },
          { d: "GST 5%", a: 11.75, c: "government_tax", r: true, s: "Taxes" },
        ]),
    ],
  },
  {
    id: "electricity-clean",
    title: "Electricity bill with nothing to flag",
    bills: [
      bill("Lakeshore Power", "PO Box 600, Madison, WI 53701", "electricity", "USD",
        cust("Owen Fairbanks", "912 Sheridan Avenue", "Madison, WI 53704", "1100 4482 9017"), NOV, 1, [
          { d: "Basic service charge", a: 10, c: "plan", r: true, s: "Electric service" },
          { d: "Energy charge 455 kWh", a: 58.24, c: "usage", r: true, s: "Electric service" },
          { d: "Delivery charge", a: 22.75, c: "usage", r: true, s: "Electric service" },
          { d: "Paperless billing credit", a: -1, c: "discount", r: true, s: "Credits" },
          { d: "State sales tax", a: 4.5, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 96.1),
    ],
  },
  {
    id: "mobile-clean",
    title: "Simple mobile plan with nothing to flag",
    bills: [
      bill("Pinecrest Wireless", "PO Box 211, Portland, OR 97207", "mobile", "USD",
        cust("Leila Haddad", "305 Alder Street Apt 9", "Portland, OR 97205", "7701 3359 2284", { phone: "503-555-0124" }), DEC, 3, [
          { d: "Talk + Text + 15GB plan", a: 35, c: "plan", r: true, s: "Plan" },
          { d: "Autopay discount", a: -5, c: "discount", r: true, s: "Plan" },
          { d: "911 service fee", a: 0.75, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 30.75),
    ],
  },
  {
    id: "internet-two-months",
    title: "Internet, 2 months, plan price went up",
    bills: [
      bill("Northgate Broadband", "PO Box 4100, Albany, NY 12212", "internet", "USD",
        cust("Benjamin Okafor", "58 Elmwood Terrace", "Troy, NY 12180", "NB-3308-1172"), OCT, 1, [
          { d: "Internet 400 Mbps", a: 70, c: "plan", r: true, s: "Internet" },
          { d: "Modem rental", a: 10, c: "equipment", r: true, s: "Equipment" },
          { d: "Sales tax", a: 3.2, c: "government_tax", r: true, s: "Taxes" },
        ]),
      bill("Northgate Broadband", "PO Box 4100, Albany, NY 12212", "internet", "USD",
        cust("Benjamin Okafor", "58 Elmwood Terrace", "Troy, NY 12180", "NB-3308-1172"), NOV, 1, [
          { d: "Internet 400 Mbps", a: 80, c: "plan", r: true, s: "Internet", flag: "price_increase" },
          { d: "Modem rental", a: 10, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Internet Security Suite", a: 5.99, c: "add_on", r: true, s: "Add-ons", flag: "add_on" },
          { d: "Sales tax", a: 3.84, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 83.2),
    ],
  },
  {
    id: "tv-satellite-promo",
    title: "Satellite TV with a promo ending",
    bills: [
      bill("Skyreach Satellite TV", "PO Box 8800, Denver, CO 80201", "tv", "USD",
        cust("Maria Kowalczyk", "2207 Aspen Ridge Way", "Aurora, CO 80013", "SR 5590 2231 07"), NOV, 2, [
          { d: "Choice package", a: 64.99, c: "plan", r: true, s: "Programming" },
          { d: "12-month promotional credit", a: -15, c: "discount", r: true, s: "Programming", flag: "promo_ending" },
          { d: "Receiver rental (3 rooms)", a: 21, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Protection plan", a: 7.99, c: "add_on", r: true, s: "Equipment", flag: "add_on" },
          { d: "Regional sports surcharge", a: 9.99, c: "company_fee", r: true, s: "Fees" },
          { d: "Sales tax", a: 2.98, c: "government_tax", r: true, s: "Taxes" },
        ], ["Promotional pricing ends with your next statement."], 91.95),
    ],
  },
  {
    id: "uk-broadband",
    title: "UK broadband with paper and late fees",
    bills: [
      bill("Hollins Broadband", "PO Box 120, Leeds LS1 4AP", "internet", "GBP",
        cust("Callum Fraser", "14 Rosebery Gardens", "York YO10 3JT", "HB-71180-552"), NOV, 0, [
          { d: "Fibre 150 broadband", a: 32, c: "plan", r: true, s: "Broadband" },
          { d: "Line rental", a: 22.99, c: "plan", r: true, s: "Broadband" },
          { d: "Calls outside allowance", a: 6.42, c: "usage", r: false, s: "Calls" },
          { d: "Paper bill charge", a: 2.5, c: "company_fee", r: true, s: "Other charges", flag: "avoidable_fee" },
          { d: "Late payment fee", a: 12, c: "late_fee", r: false, s: "Other charges", flag: "late_fee" },
        ]),
    ],
  },
  {
    id: "mobile-sim-fee",
    title: "Mobile bill with a SIM fee and voicemail add-on",
    bills: [
      bill("Halcyon Mobile", "PO Box 5050, Phoenix, AZ 85001", "mobile", "USD",
        cust("Rafael Domínguez", "8125 Saguaro Lane", "Tempe, AZ 85284", "2209 6614 7781", { phone: "(480) 555-0150" }), DEC, 1, [
          { d: "Unlimited Essentials", a: 55, c: "plan", r: true, s: "Plan" },
          { d: "Visual Voicemail", a: 4.99, c: "add_on", r: true, s: "Features", flag: "add_on" },
          { d: "SIM replacement fee", a: 25, c: "one_time", r: false, s: "One-time charges", flag: "one_time_charge" },
          { d: "Regulatory cost recovery fee", a: 2.25, c: "company_fee", r: true, s: "Fees" },
          { d: "State and local taxes", a: 5.11, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 64.11),
    ],
  },
  {
    id: "internet-first-bill",
    title: "First internet bill with setup charges",
    bills: [
      bill("Ridgeway Internet", "PO Box 700, Nashville, TN 37202", "internet", "USD",
        cust("Keisha Brown", "419 Magnolia Boulevard", "Murfreesboro, TN 37130", "RW 4410 2298"), NOV, 0, [
          { d: "Ridgeway Gig (partial month Nov 14-30)", a: 42.17, c: "plan", r: true, s: "Internet" },
          { d: "Router rental", a: 10, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Activation fee", a: 59.99, c: "one_time", r: false, s: "One-time charges", flag: "one_time_charge" },
          { d: "Professional installation", a: 99, c: "one_time", r: false, s: "One-time charges", flag: "one_time_charge" },
          { d: "Sales tax", a: 5.12, c: "government_tax", r: true, s: "Taxes" },
        ]),
    ],
  },
  {
    id: "electricity-late-cad",
    title: "Electricity with a late charge, Canada",
    bills: [
      bill("Prairie Electric", "PO Box 4000, Regina, SK S4P 3L7", "electricity", "CAD",
        cust("Amelie Gagnon", "2745 Albert Street", "Regina, SK S4S 3N4", "PE-6623-0091-4"), NOV, 3, [
          { d: "Basic monthly charge", a: 24.1, c: "plan", r: true, s: "Electricity" },
          { d: "Energy 702 kWh", a: 104.66, c: "usage", r: true, s: "Electricity" },
          { d: "Delivery charge", a: 18.4, c: "usage", r: true, s: "Electricity" },
          { d: "Late payment charge", a: 3.12, c: "late_fee", r: false, s: "Other", flag: "late_fee" },
          { d: "GST 5%", a: 7.51, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 141.2),
    ],
  },
  {
    id: "tv-two-months-fee-up",
    title: "TV, 2 months, broadcast fee went up",
    bills: [
      bill("Vantel Home TV", "1200 Commerce Plaza, Suite 900, Tampa, FL 33602", "tv", "USD",
        cust("Nathaniel Price", "77 Palmetto Way", "Orlando, FL 32803", "4471-0021-9984"), OCT, 0, [
          { d: "Vantel Select TV package", a: 74.99, c: "plan", r: true, s: "TV service" },
          { d: "Broadcast TV fee", a: 22.95, c: "company_fee", r: true, s: "Fees" },
          { d: "HD receiver rental", a: 11, c: "equipment", r: true, s: "TV service" },
          { d: "Sales tax", a: 2.9, c: "government_tax", r: true, s: "Taxes" },
        ]),
      bill("Vantel Home TV", "1200 Commerce Plaza, Suite 900, Tampa, FL 33602", "tv", "USD",
        cust("Nathaniel Price", "77 Palmetto Way", "Orlando, FL 32803", "4471-0021-9984"), NOV, 0, [
          { d: "Vantel Select TV package", a: 74.99, c: "plan", r: true, s: "TV service" },
          { d: "Broadcast TV fee", a: 24.95, c: "company_fee", r: true, s: "Fees", flag: "price_increase" },
          { d: "HD receiver rental", a: 11, c: "equipment", r: true, s: "TV service", flag: "equipment_rental" },
          { d: "Sales tax", a: 2.98, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 111.84),
    ],
  },
  {
    id: "mobile-byop-credit",
    title: "Mobile with a bring-your-own-phone credit expiring",
    bills: [
      bill("Corvid Mobile", "PO Box 3400, Station B, Ottawa, ON K1P 6H8", "mobile", "CAD",
        cust("Jun Park", "60 Clarence Street Unit 1104", "Ottawa, ON K1N 9K2", "CM-55102-338", { phone: "613-555-0186" }), DEC, 0, [
          { d: "Unlimited 75GB plan", a: 75, c: "plan", r: true, s: "Plan" },
          { d: "Bring-your-own-phone credit (24 months)", a: -10, c: "discount", r: true, s: "Plan", flag: "promo_ending" },
          { d: "Long distance package", a: 5, c: "add_on", r: true, s: "Add-ons", flag: "add_on" },
          { d: "9-1-1 fee", a: 0.62, c: "government_tax", r: true, s: "Taxes" },
          { d: "HST 13%", a: 9.18, c: "government_tax", r: true, s: "Taxes" },
        ], ["Your bring-your-own-phone credit expires next month."], 79.8),
    ],
  },
  {
    id: "gas-two-months",
    title: "Gas, 2 months, customer charge went up",
    bills: [
      bill("Brightwater Gas", "PO Box 3301, Omaha, NE 68103", "gas", "USD",
        cust("Ruth Lindqvist", "1180 Cottonwood Drive", "Omaha, NE 68114", "5521 0047 2210"), OCT, 1, [
          { d: "Customer charge", a: 14, c: "plan", r: true, s: "Gas service" },
          { d: "Gas supply 31 therms", a: 27.32, c: "usage", r: true, s: "Gas service" },
          { d: "City utility tax", a: 2.1, c: "government_tax", r: true, s: "Taxes" },
        ]),
      bill("Brightwater Gas", "PO Box 3301, Omaha, NE 68103", "gas", "USD",
        cust("Ruth Lindqvist", "1180 Cottonwood Drive", "Omaha, NE 68114", "5521 0047 2210"), NOV, 1, [
          { d: "Customer charge", a: 16.5, c: "plan", r: true, s: "Gas service", flag: "price_increase" },
          { d: "Gas supply 64 therms", a: 56.4, c: "usage", r: true, s: "Gas service" },
          { d: "City utility tax", a: 3.9, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 43.42),
    ],
  },
  {
    id: "internet-clean-own-modem",
    title: "Internet with own modem, nothing to flag",
    bills: [
      bill("Fernway Fiber", "PO Box 4410, Station A, Toronto, ON M5W 1A1", "internet", "CAD",
        cust("Ines Moreau", "15 Dundas Street West Unit 2203", "Toronto, ON M5G 2C2", "FF-30117-2209"), NOV, 2, [
          { d: "Fernway Fiber 1 Gig", a: 70, c: "plan", r: true, s: "Internet" },
          { d: "Autopay discount", a: -5, c: "discount", r: true, s: "Internet" },
          { d: "HST 13%", a: 8.45, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 73.45),
    ],
  },
  {
    id: "mobile-protection-heavy",
    title: "Mobile with stacked protection and a payment fee",
    bills: [
      bill("Brightline Mobile", "PO Box 1500, Dallas, TX 75221", "mobile", "USD",
        cust("Victor Nwosu", "6012 Live Oak Street", "Dallas, TX 75214", "BL 8820 1149 3", { phone: "214-555-0108" }), NOV, 3, [
          { d: "Unlimited Max (3 lines)", a: 120, c: "plan", r: true, s: "Plans" },
          { d: "Device protection (x3)", a: 51, c: "add_on", r: true, s: "Protection", flag: "add_on" },
          { d: "Premium Tech Support", a: 9.99, c: "add_on", r: true, s: "Protection", flag: "add_on" },
          { d: "Payment processing fee", a: 3.5, c: "company_fee", r: false, s: "Fees", flag: "avoidable_fee" },
          { d: "Administrative fee", a: 4.47, c: "company_fee", r: true, s: "Fees" },
          { d: "Sales tax", a: 9.12, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 198.08),
    ],
  },
  {
    id: "water-late-paper",
    title: "Water with a late penalty and paper bill fee",
    bills: [
      bill("Clearbrook Water", "250 Reservoir Way, Boise, ID 83702", "water", "USD",
        cust("Fatima Zahra Idrissi", "903 Larkspur Lane", "Meridian, ID 83642", "CW-0127-5530"), DEC, 0, [
          { d: "Water base charge", a: 18, c: "plan", r: true, s: "Water" },
          { d: "Water usage 4,800 gallons", a: 29.6, c: "usage", r: true, s: "Water" },
          { d: "Sewer charge", a: 37.5, c: "usage", r: true, s: "Sewer" },
          { d: "Late penalty 1.5%", a: 1.73, c: "late_fee", r: false, s: "Other charges", flag: "late_fee" },
          { d: "Paper bill fee", a: 1.5, c: "company_fee", r: true, s: "Other charges", flag: "avoidable_fee" },
        ], undefined, 115.4),
    ],
  },
  {
    id: "bundle-triple-play",
    title: "Triple-play bundle with a preview that turned paid",
    bills: [
      bill("Orbitel Home", "PO Box 9000, Charlotte, NC 28201", "bundle", "USD",
        cust("Chloe Bernstein", "48 Hollis Avenue", "Durham, NC 27701", "6602 5530 1184 7"), NOV, 2, [
          { d: "Orbitel Trio (Internet + TV + Home Phone)", a: 189.99, c: "plan", r: true, s: "Bundle" },
          { d: "Home phone voicemail", a: 3.99, c: "add_on", r: true, s: "Bundle", flag: "add_on" },
          { d: "Gateway rental", a: 15, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Receivers (2)", a: 18, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Cinema+ channels", a: 12.99, c: "add_on", r: true, s: "Premium channels", flag: "add_on" },
          { d: "Broadcast TV fee", a: 24.5, c: "company_fee", r: true, s: "Fees" },
          { d: "Regional sports fee", a: 12.5, c: "company_fee", r: true, s: "Fees" },
          { d: "Sales tax", a: 7.84, c: "government_tax", r: true, s: "Taxes" },
        ], ["Your free preview of Cinema+ has ended. Regular pricing now applies."], 262.32),
    ],
  },
  {
    id: "mobile-price-notice",
    title: "Mobile bill that announces its own price increase",
    bills: [
      bill("Pinecrest Wireless", "PO Box 211, Portland, OR 97207", "mobile", "USD",
        cust("Samuel Achterberg", "1450 Hawthorne Boulevard", "Portland, OR 97214", "7701 4410 9902", { phone: "971-555-0137" }), DEC, 0, [
          { d: "Talk + Text + 30GB plan", a: 45, c: "plan", r: true, s: "Plan", flag: "price_increase" },
          { d: "Hotspot add-on", a: 10, c: "add_on", r: true, s: "Add-ons", flag: "add_on" },
          { d: "911 service fee", a: 0.75, c: "government_tax", r: true, s: "Taxes" },
          { d: "State sales tax", a: 3.6, c: "government_tax", r: true, s: "Taxes" },
        ], ["Price update: your plan price increased from $40.00 to $45.00 starting this bill."], 54.35),
    ],
  },
];

/** Month-over-month pairs: what changed between last bill and this one. */
const PAIRS: EvalCase[] = [
  {
    id: "pair-mobile-loyalty-ended",
    title: "Phone, 2 months: loyalty credit ended",
    bills: [
      bill("Pinecrest Wireless", "PO Box 211, Portland, OR 97207", "mobile", "USD",
        cust("Gabriela Montoya", "908 Larch Street", "Salem, OR 97301", "7701 5520 3318", { phone: "503-555-0161" }), OCT, 0, [
          { d: "Unlimited Basic plan", a: 55, c: "plan", r: true, s: "Plan" },
          { d: "Loyalty credit", a: -10, c: "discount", r: true, s: "Credits", flag: "promo_ending" },
          { d: "Regulatory cost recovery fee", a: 2.49, c: "company_fee", r: true, s: "Fees" },
          { d: "State sales tax", a: 3.4, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 50.89),
      bill("Pinecrest Wireless", "PO Box 211, Portland, OR 97207", "mobile", "USD",
        cust("Gabriela Montoya", "908 Larch Street", "Salem, OR 97301", "7701 5520 3318", { phone: "503-555-0161" }), NOV, 0, [
          { d: "Unlimited Basic plan", a: 55, c: "plan", r: true, s: "Plan" },
          { d: "Regulatory cost recovery fee", a: 2.49, c: "company_fee", r: true, s: "Fees" },
          { d: "State sales tax", a: 4.08, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 50.89),
    ],
  },
  {
    id: "pair-mobile-new-addons",
    title: "Phone, 2 months: two add-ons and a SIM fee appeared",
    bills: [
      bill("Halcyon Mobile", "400 Granville Street, Vancouver, BC V6C 1T2", "mobile", "CAD",
        cust("Arjun Mehta", "2210 Kingsway", "Vancouver, BC V5N 2T7", "HM-55102-884", { phone: "604-555-0177" }), OCT, 1, [
          { d: "Talk & Text 25GB plan", a: 45, c: "plan", r: true, s: "Plan" },
          { d: "HST 13%", a: 5.85, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 50.85),
      bill("Halcyon Mobile", "400 Granville Street, Vancouver, BC V6C 1T2", "mobile", "CAD",
        cust("Arjun Mehta", "2210 Kingsway", "Vancouver, BC V5N 2T7", "HM-55102-884", { phone: "604-555-0177" }), NOV, 1, [
          { d: "Talk & Text 25GB plan", a: 45, c: "plan", r: true, s: "Plan" },
          { d: "Cloud backup 200 GB", a: 3, c: "add_on", r: true, s: "Add-ons", flag: "add_on" },
          { d: "International calling pack", a: 10, c: "add_on", r: true, s: "Add-ons", flag: "add_on" },
          { d: "SIM replacement fee", a: 15, c: "one_time", r: false, s: "One-time charges" },
          { d: "HST 13%", a: 9.49, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 50.85),
    ],
  },
  {
    id: "pair-internet-autopay-dropped",
    title: "Internet, 2 months: autopay discount dropped, paper fee added",
    bills: [
      bill("Quillon Fiber", "1800 Commerce Street, Dallas, TX 75201", "internet", "USD",
        cust("Keisha Brantley", "4416 Live Oak Street", "Dallas, TX 75204", "QF-2093-7741", { email: "k.brantley@example.com" }), OCT, 2, [
          { d: "Fiber 1 Gig", a: 75, c: "plan", r: true, s: "Internet" },
          { d: "Autopay & paperless discount", a: -10, c: "discount", r: true, s: "Credits", flag: "missing_discount" },
          { d: "Sales tax", a: 3.58, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 68.58),
      bill("Quillon Fiber", "1800 Commerce Street, Dallas, TX 75201", "internet", "USD",
        cust("Keisha Brantley", "4416 Live Oak Street", "Dallas, TX 75204", "QF-2093-7741", { email: "k.brantley@example.com" }), NOV, 2, [
          { d: "Fiber 1 Gig", a: 75, c: "plan", r: true, s: "Internet" },
          { d: "Paper bill fee", a: 2.99, c: "company_fee", r: true, s: "Fees", flag: "avoidable_fee" },
          { d: "Sales tax", a: 4.29, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 68.58),
    ],
  },
  {
    id: "pair-mobile-device-paid-off",
    title: "Phone, 2 months: device paid off but still charged",
    bills: [
      bill("Larkspur Mobile", "PO Box 9020, Raleigh, NC 27605", "mobile", "USD",
        cust("Thomas Nakagawa", "312 Glenwood Avenue", "Raleigh, NC 27603", "LM 4410 2287 9013", { phone: "919-555-0148" }), OCT, 0, [
          { d: "Everyday Unlimited plan", a: 60, c: "plan", r: true, s: "Plan" },
          { d: "Device payment - Novaphone 12 (24 of 24)", a: 37.5, c: "equipment", r: true, s: "Devices" },
          { d: "Device protection", a: 15, c: "add_on", r: true, s: "Add-ons" },
          { d: "Administrative fee", a: 3.5, c: "company_fee", r: true, s: "Fees" },
          { d: "State sales tax", a: 4.2, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 120.2),
      bill("Larkspur Mobile", "PO Box 9020, Raleigh, NC 27605", "mobile", "USD",
        cust("Thomas Nakagawa", "312 Glenwood Avenue", "Raleigh, NC 27603", "LM 4410 2287 9013", { phone: "919-555-0148" }), NOV, 0, [
          { d: "Everyday Unlimited plan", a: 60, c: "plan", r: true, s: "Plan" },
          { d: "Device payment - Novaphone 12 (25 of 24)", a: 37.5, c: "equipment", r: true, s: "Devices", flag: "device_payment" },
          { d: "Device protection", a: 15, c: "add_on", r: true, s: "Add-ons", flag: "add_on" },
          { d: "Administrative fee", a: 3.5, c: "company_fee", r: true, s: "Fees" },
          { d: "State sales tax", a: 4.2, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 120.2),
    ],
  },
  {
    id: "pair-tv-new-sports-fee",
    title: "TV, 2 months: broadcast fee up and a new regional sports fee",
    bills: [
      bill("Tidewater TV", "55 Harbor Drive, Norfolk, VA 23510", "tv", "USD",
        cust("Rosalind Okeke", "1207 Colonial Avenue", "Norfolk, VA 23517", "TW-881-20456"), OCT, 1, [
          { d: "Choice TV package", a: 79.99, c: "plan", r: true, s: "TV service" },
          { d: "Broadcast TV fee", a: 19.99, c: "company_fee", r: true, s: "Fees" },
          { d: "HD receiver rental", a: 10, c: "equipment", r: true, s: "Equipment" },
          { d: "Sales tax", a: 3.1, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 113.08),
      bill("Tidewater TV", "55 Harbor Drive, Norfolk, VA 23510", "tv", "USD",
        cust("Rosalind Okeke", "1207 Colonial Avenue", "Norfolk, VA 23517", "TW-881-20456"), NOV, 1, [
          { d: "Choice TV package", a: 79.99, c: "plan", r: true, s: "TV service" },
          { d: "Broadcast TV fee", a: 21.99, c: "company_fee", r: true, s: "Fees", flag: "price_increase" },
          { d: "Regional sports fee", a: 11.49, c: "company_fee", r: true, s: "Fees", flag: "price_increase" },
          { d: "HD receiver rental", a: 10, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Sales tax", a: 3.1, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 113.08),
    ],
  },
  {
    id: "pair-mobile-overage",
    title: "Phone, 2 months: data overage on a small plan",
    bills: [
      bill("Pinecrest Wireless", "PO Box 211, Portland, OR 97207", "mobile", "USD",
        cust("Wen-Li Huang", "77 Division Street", "Eugene, OR 97401", "7701 6631 0045", { phone: "541-555-0102" }), OCT, 3, [
          { d: "Basic 5GB plan", a: 30, c: "plan", r: true, s: "Plan" },
          { d: "Network access fee", a: 1.99, c: "company_fee", r: true, s: "Fees" },
          { d: "State sales tax", a: 2.1, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 34.09),
      bill("Pinecrest Wireless", "PO Box 211, Portland, OR 97207", "mobile", "USD",
        cust("Wen-Li Huang", "77 Division Street", "Eugene, OR 97401", "7701 6631 0045", { phone: "541-555-0102" }), NOV, 3, [
          { d: "Basic 5GB plan", a: 30, c: "plan", r: true, s: "Plan" },
          { d: "Network access fee", a: 1.99, c: "company_fee", r: true, s: "Fees" },
          { d: "Data overage 4 GB", a: 40, c: "usage", r: false, s: "Usage", flag: "usage_charge" },
          { d: "State sales tax", a: 2.1, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 34.09),
    ],
  },
  {
    id: "pair-internet-plan-change",
    title: "Internet, 2 months: plan changed and an extender added",
    bills: [
      bill("Brindle Broadband", "2000 Portage Avenue, Winnipeg, MB R3J 0K1", "internet", "CAD",
        cust("Chloé Tremblay", "45 Wellington Crescent", "Winnipeg, MB R3M 0A1", "BB-6620-1193"), OCT, 0, [
          { d: "Internet 300", a: 65, c: "plan", r: true, s: "Internet" },
          { d: "Modem rental", a: 8, c: "equipment", r: true, s: "Equipment" },
          { d: "GST 5%", a: 3.65, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 76.65),
      bill("Brindle Broadband", "2000 Portage Avenue, Winnipeg, MB R3J 0K1", "internet", "CAD",
        cust("Chloé Tremblay", "45 Wellington Crescent", "Winnipeg, MB R3M 0A1", "BB-6620-1193"), NOV, 0, [
          { d: "Internet 1 Gig", a: 95, c: "plan", r: true, s: "Internet" },
          { d: "Modem rental", a: 8, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "Wi-Fi extender rental", a: 7, c: "equipment", r: true, s: "Equipment", flag: "equipment_rental" },
          { d: "GST 5%", a: 5.5, c: "government_tax", r: true, s: "Taxes" },
        ], ["Your plan changed to Internet 1 Gig on Nov 2."], 76.65),
    ],
  },
  {
    id: "pair-mobile-no-change",
    title: "Phone, 2 months: nothing changed (control)",
    bills: [
      bill("Halcyon Mobile", "PO Box 4400, Denver, CO 80201", "mobile", "USD",
        cust("Marisol Etxeberria", "1630 Pearl Street", "Boulder, CO 80302", "HM 7720 0193 5584", { phone: "720-555-0124" }), OCT, 2, [
          { d: "Unlimited Plus plan", a: 70, c: "plan", r: true, s: "Plan" },
          { d: "Autopay discount", a: -5, c: "discount", r: true, s: "Credits" },
          { d: "Line access fee", a: 10, c: "company_fee", r: true, s: "Fees" },
          { d: "State sales tax", a: 4.5, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 79.5),
      bill("Halcyon Mobile", "PO Box 4400, Denver, CO 80201", "mobile", "USD",
        cust("Marisol Etxeberria", "1630 Pearl Street", "Boulder, CO 80302", "HM 7720 0193 5584", { phone: "720-555-0124" }), NOV, 2, [
          { d: "Unlimited Plus plan", a: 70, c: "plan", r: true, s: "Plan" },
          { d: "Autopay discount", a: -5, c: "discount", r: true, s: "Credits" },
          { d: "Line access fee", a: 10, c: "company_fee", r: true, s: "Fees" },
          { d: "State sales tax", a: 4.5, c: "government_tax", r: true, s: "Taxes" },
        ], undefined, 79.5),
    ],
  },
];

export const EVAL_CASES: EvalCase[] = [
  ...SAMPLE_CASES.map((c) => ({ id: c.id, title: c.title, bills: c.bills })),
  ...EXTRA,
  ...PAIRS,
];
