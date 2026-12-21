import type { Metadata } from "next";
import Link from "next/link";
import { REPO_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How BillCheck handles your bill: redacted on your device, analyzed without being stored, no accounts, cookies or tracking.",
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <div className="wrap">
      <article className="prose">
        <p className="updated">Last updated December 21, 2026</p>
        <h1>Privacy</h1>
        <p>
          BillCheck is built so it never needs to know who you are. This page says plainly what happens to your bill,
          and what doesn&rsquo;t.
        </p>

        <h2>What happens to your bill</h2>
        <ul>
          <li>Your PDF or photo is opened and read in your browser. The file itself is never uploaded.</li>
          <li>
            Before anything is sent, names, street addresses, postal codes, account and reference numbers, phone
            numbers, card digits and email addresses are replaced with placeholders like <code>[NAME]</code>. Toll-free
            customer service numbers are left in, because they belong to the provider.
          </li>
          <li>
            You see the exact text that will be sent, and you can hide more words or edit the text before you press
            Analyze.
          </li>
          <li>
            The redacted text goes over an encrypted connection to our server, which redacts it a second time and
            sends it to an AI model (Claude, by Anthropic) to sort the charges. The result comes back to your browser.
          </li>
          <li>
            Works offline with on-device rules; uses Claude for deeper analysis when online. When you&rsquo;re offline,
            or our server can&rsquo;t be reached, the check runs entirely in your browser with built-in rules and nothing
            is sent at all.
          </li>
          <li>
            We don&rsquo;t store your bill or the result. There&rsquo;s no database, and the server doesn&rsquo;t log the
            text of bills. Anthropic processes the text to produce the result under its commercial terms, which
            don&rsquo;t allow training on API data. It may keep API data for a limited period for safety and abuse
            monitoring.
          </li>
        </ul>

        <h2>What we don&rsquo;t do</h2>
        <ul>
          <li>No accounts or sign-in.</li>
          <li>No cookies, analytics, ads, tracking pixels or fingerprinting.</li>
          <li>No selling or sharing of data. There&rsquo;s nothing to sell.</li>
        </ul>

        <h2>What is kept</h2>
        <ul>
          <li>
            Your light or dark theme choice, saved in your browser&rsquo;s local storage. It never leaves your device.
          </li>
          <li>
            The app itself, so it opens without internet: pages, code, fonts, sample bills and the files that read PDFs
            and photos (about 10 MB) are kept in your browser&rsquo;s cache by a service worker. Your bills and results
            are never cached, and requests to our analysis server always go straight to the network. Clearing site
            data in your browser removes all of it.
          </li>
          <li>
            To stop abuse, the server counts requests per visitor for a few minutes using a one-way hash of your IP
            address, kept only in memory. Our host (Vercel) keeps standard request logs (time, page, IP address) for a
            short period. Those logs never contain your bill.
          </li>
        </ul>

        <h2>Redaction isn&rsquo;t perfect</h2>
        <p>
          Automatic redaction catches the common patterns but can miss something unusual, like a name printed in an odd
          place. That&rsquo;s why you review the text first. If you spot something personal, add it under &ldquo;Hide
          something else&rdquo; or edit it out.
        </p>

        <h2>Not advice</h2>
        <p>
          BillCheck gives estimates to help you ask your provider about charges. It isn&rsquo;t financial or legal
          advice, and your provider decides what it will change.
        </p>

        <h2>Check for yourself</h2>
        <p>
          BillCheck is open source. You can read exactly how redaction and analysis work in the{" "}
          <a href={REPO_URL} rel="noopener">
            code on GitHub
          </a>
          . <Link href="/">Back to BillCheck</Link>.
        </p>
      </article>
    </div>
  );
}
