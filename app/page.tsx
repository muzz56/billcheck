import Link from "next/link";
import { ArrowDown, CircleCheck, EyeOff, Lock, ServerOff, ShieldCheck, UserX } from "lucide-react";
import { BillChecker } from "@/components/BillChecker";
import { Receipt } from "@/components/Receipt";

const LOOKS_FOR = [
  ["Price increases", "went up", "Plan prices and fees that crept up since last month, shown old → new with the dollar and percent change."],
  ["Promos and credits that ended", "ended", "Loyalty, welcome and device credits that disappeared, or are in their final month, so you can ask for a new offer."],
  ["New charges and add-ons", "new", "Protection plans, cloud storage, calling packs and trials that turned paid. Optional, and often added without much notice."],
  ["Fees named like taxes", "not a tax", "Administrative, regulatory recovery, network access and broadcast TV fees are set by the company. Real taxes are shown apart."],
  ["Device payments", "paid off?", "A device payment still charged after the last installment, or a device credit that stopped while you're still paying."],
  ["Missing discounts", "missing", "An autopay or paperless discount that dropped off, or one the bill advertises but doesn't apply."],
  ["Rentals and overages", "fit", "Modem, gateway and TV box rentals you could own or return, and data overages that mean your plan doesn't fit."],
  ["Paper, late and one-time fees", "avoidable", "Paper bill and payment fees, late fees and SIM or visit charges that providers often waive if you ask."],
] as const;

const FAQ = [
  [
    "Is BillCheck really free?",
    "Yes. There are no ads, subscriptions, accounts or upsells, and nothing to pay for. It's a side project built to be useful.",
  ],
  [
    "What exactly gets sent to the server?",
    "Only the text of your bill after your details are replaced with placeholders like [NAME] and [ACCOUNT #]. You see that exact text before you press Analyze, and you can hide more words or delete lines. The PDF or photo itself never leaves your device.",
  ],
  [
    "Is the saving guaranteed?",
    "No. It's an estimate of what you'd save if your provider agrees to every request. Some will, some won't. Taxes and regulated charges can't be negotiated, and BillCheck tells you which those are.",
  ],
  [
    "Which bills does it work with?",
    "It's built for phone, home internet and TV bills from any provider, in English, and knows their usual fees, credits and rentals. Electricity, gas and water bills work too. PDFs work best; photos work if the charges are in focus and well lit.",
  ],
  [
    "How is this different from pasting my bill into a chatbot?",
    "Your name, address and account numbers are removed on your device before anything is sent, and you approve the exact text. The comparison between months is calculated, not guessed, so the old and new amounts always match your bills. And it's tested: an evaluation set of fictional bills measures how often it finds the right charges and changes.",
  ],
  [
    "Does it work offline?",
    "Yes. After your first visit BillCheck opens without internet (you can also install it from your browser). Offline, or if the AI is down, it checks your bill on your device with built-in rules, including what changed since last month, and says so. Re-run it with Claude when you're back online for a deeper review.",
  ],
] as const;

export default function Home() {
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="wrap hero__grid">
          <div>
            <p className="eyebrow">
              <span>Free</span>
              <span>No account</span>
              <span>Redacted on your device</span>
            </p>
            <h1 id="hero-title">
              See <span className="hl">what changed</span> on your phone or internet bill, and get it removed.
            </h1>
            <p className="hero__lede">
              Add this month&rsquo;s bill and last month&rsquo;s. BillCheck shows every new charge, price increase
              and promo that ended, flags the fees you can push back on, and writes the call script. Your personal
              details are hidden on your device before anything is sent.
            </p>
            <ul className="hero__facts">
              <li>
                <CircleCheck size={18} aria-hidden="true" /> Phone, internet and TV
              </li>
              <li>
                <CircleCheck size={18} aria-hidden="true" /> Bills are never stored
              </li>
              <li>
                <CircleCheck size={18} aria-hidden="true" /> Free, no account
              </li>
            </ul>
            <div className="hero__cta">
              <a className="btn btn--primary" href="#check">
                Compare my bills <ArrowDown size={18} aria-hidden="true" />
              </a>
              <a className="btn btn--ghost" href="#samples">
                Try a sample
              </a>
            </div>
          </div>
          <Receipt />
        </div>
      </section>

      <BillChecker />

      <section className="section" id="how" aria-labelledby="how-title">
        <div className="wrap">
          <div className="section__head">
            <p className="section__kicker">How it works</p>
            <h2 id="how-title">From two bills to one phone call</h2>
          </div>
          <ol className="steps">
            <li>
              <h3>Add this month and last month</h3>
              <p>Drop PDFs or snap photos. The text is read in your browser. One bill works too; two show what changed.</p>
            </li>
            <li>
              <h3>Check what&rsquo;s sent</h3>
              <p>Names, addresses, account, phone and card numbers, and emails are replaced with placeholders. You see the exact text first.</p>
            </li>
            <li>
              <h3>See what changed</h3>
              <p>New charges, price increases and ended credits come first, then every charge sorted into plan, equipment, add-ons, company fees and real taxes.</p>
            </li>
            <li>
              <h3>Make the ask</h3>
              <p>Get a call script and an email you can edit and copy, polite and firm, with the amounts filled in.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="section" aria-labelledby="looks-title">
        <div className="wrap">
          <div className="section__head">
            <p className="section__kicker">What it looks for</p>
            <h2 id="looks-title">Built for phone and internet bills</h2>
            <p className="section__lede">
              Telecom bills change a little every month and rarely say why. BillCheck knows their usual fees,
              credits and rentals, and separates real taxes from company fees named to look like them.
            </p>
          </div>
          <ul className="ledger">
            {LOOKS_FOR.map(([title, tag, body]) => (
              <li key={title}>
                <div className="ledger__row">
                  <span>{title}</span>
                  <span>{tag}</span>
                </div>
                <p>{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section" id="privacy" aria-labelledby="privacy-title">
        <div className="wrap privacy-band">
          <div className="section__head">
            <p className="section__kicker">Privacy</p>
            <h2 id="privacy-title">Your bill stays yours</h2>
            <p className="section__lede">
              A bill says a lot about you. BillCheck is built so it never needs to know who you are.{" "}
              <Link href="/privacy">Read the privacy page</Link>.
            </p>
          </div>
          <ul className="facts">
            <li>
              <EyeOff size={20} aria-hidden="true" />
              <div>
                <strong>Redacted before it leaves your device</strong>
                <p>Your details are replaced in the browser, and you review the exact text before sending. The server redacts it a second time.</p>
              </div>
            </li>
            <li>
              <ServerOff size={20} aria-hidden="true" />
              <div>
                <strong>Nothing is stored</strong>
                <p>The redacted text is analyzed and discarded. There&rsquo;s no database of bills and no logs of their contents.</p>
              </div>
            </li>
            <li>
              <UserX size={20} aria-hidden="true" />
              <div>
                <strong>No accounts, no tracking</strong>
                <p>No sign-up, no cookies, no analytics, no ads. Your theme choice is the only thing saved, on your device.</p>
              </div>
            </li>
            <li>
              <Lock size={20} aria-hidden="true" />
              <div>
                <strong>Your file never uploads</strong>
                <p>PDFs and photos are read on your device. Only text is sent, over an encrypted connection.</p>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <section className="section" id="faq" aria-labelledby="faq-title">
        <div className="wrap">
          <div className="section__head">
            <p className="section__kicker">Questions</p>
            <h2 id="faq-title">Good to know</h2>
          </div>
          <div className="faq">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
            <details>
              <summary>Is this financial or legal advice?</summary>
              <p>
                No. BillCheck points out charges worth asking about and helps you ask. It isn&rsquo;t financial or
                legal advice, and it can make mistakes, so check the flagged lines against your bill before you call.
              </p>
            </details>
          </div>
          <p className="section__lede" style={{ marginTop: "var(--s-6)", display: "flex", gap: 8, alignItems: "center" }}>
            <ShieldCheck size={18} aria-hidden="true" /> Not affiliated with any provider. Sample bills use fictional companies.
          </p>
        </div>
      </section>
    </>
  );
}
