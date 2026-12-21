import Link from "next/link";
import { ArrowDown, CircleCheck, EyeOff, Lock, ServerOff, ShieldCheck, UserX } from "lucide-react";
import { BillChecker } from "@/components/BillChecker";
import { Receipt } from "@/components/Receipt";

const LOOKS_FOR = [
  ["Paper bill and payment fees", "avoidable", "Charges for paper statements, paying by phone or card. Usually gone when you switch to e-billing or autopay."],
  ["Add-ons and expired trials", "optional", "Protection plans, premium channels, music or security extras, especially ones that started free."],
  ["Equipment rentals", "rental", "Modems, routers, extenders and TV boxes you could own, return or replace with an app."],
  ["Promotions about to end", "ending", "Credits in their final month, so you can ask for a new offer before your price jumps."],
  ["Price increases", "went up", "Upload two bills and BillCheck compares them line by line. It also catches price changes a bill announces."],
  ["Late and one-time charges", "one-time", "Late fees, visits and activation charges that providers often waive or credit if you ask."],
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
    "Mobile, home internet, TV, electricity, gas and water bills from any provider, in English. PDFs work best. Photos work if the charges are in focus and well lit.",
  ],
  [
    "What happens if the AI is down?",
    "You still get a result: BillCheck falls back to a built-in rule-based check and tells you so. It's less thorough, so try again later for a full review.",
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
              Find the fees you <span className="hl">never agreed&nbsp;to.</span>
            </h1>
            <p className="hero__lede">
              Drop in a phone, internet, TV or utility bill. BillCheck hides your personal details before anything
              leaves your device, finds avoidable fees, add-ons and promos about to expire, and writes the call
              script to get them removed.
            </p>
            <ul className="hero__facts">
              <li>
                <CircleCheck size={18} aria-hidden="true" /> Works with any provider
              </li>
              <li>
                <CircleCheck size={18} aria-hidden="true" /> Bills are never stored
              </li>
              <li>
                <CircleCheck size={18} aria-hidden="true" /> Takes about a minute
              </li>
            </ul>
            <div className="hero__cta">
              <a className="btn btn--primary" href="#check">
                Check a bill <ArrowDown size={18} aria-hidden="true" />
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
            <h2 id="how-title">From bill to phone call in four steps</h2>
          </div>
          <ol className="steps">
            <li>
              <h3>Add your bill</h3>
              <p>Drop a PDF or snap a photo. The text is read in your browser. You can add up to four bills to compare months.</p>
            </li>
            <li>
              <h3>Check what&rsquo;s sent</h3>
              <p>Names, addresses, account, phone and card numbers, and emails are replaced with placeholders. You see the exact text first.</p>
            </li>
            <li>
              <h3>See what to question</h3>
              <p>Every charge is sorted into plan, equipment, add-ons, company fees and taxes, with the ones worth questioning flagged.</p>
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
            <h2 id="looks-title">The charges that quietly add up</h2>
            <p className="section__lede">
              It also separates real taxes from company fees that are named to look like taxes, so you know which
              charges are worth a conversation.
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
