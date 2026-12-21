import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { LogoMark } from "@/components/Logo";
import { ServiceWorker } from "@/components/ServiceWorker";
import { ThemeToggle } from "@/components/ThemeToggle";
import { REPO_URL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const text = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono", display: "optional" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME}: see what changed on your phone or internet bill`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["phone bill went up", "internet bill increase", "compare phone bills", "hidden fees", "mobile bill checker", "internet bill", "cable bill", "negotiate bill"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME}: see what changed on your phone or internet bill`,
    description: SITE_DESCRIPTION,
    url: "/",
    locale: "en_US",
  },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: SITE_DESCRIPTION },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false, address: false, email: false },
};

export const viewport: Viewport = {
  themeColor: "#0d1517",
  colorScheme: "dark light",
  width: "device-width",
  initialScale: 1,
};

// Runs before first paint: dark is the default, light only if the visitor chose it.
const THEME_SCRIPT = `try{if(localStorage.getItem("billcheck-theme")==="light"){document.documentElement.dataset.theme="light";var m=document.querySelector('meta[name="theme-color"]');m&&m.setAttribute("content","#f5f6f2")}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={`${display.variable} ${text.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <header className="site-header">
          <div className="wrap site-header__inner">
            <Link href="/" className="brand" aria-label="BillCheck home">
              <LogoMark />
              <span>BillCheck</span>
            </Link>
            <nav className="site-nav" aria-label="Main">
              <Link className="nav-optional" href="/#how">
                How it works
              </Link>
              <Link href="/privacy">Privacy</Link>
              <ThemeToggle />
            </nav>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <div className="wrap site-footer__grid">
            <div>
              <p>
                <strong>BillCheck is free and has no ads, accounts or tracking.</strong> It gives estimates, not
                financial or legal advice. Your provider decides what it will change.
              </p>
              <p>Sample bills and providers on this site are fictional.</p>
            </div>
            <nav aria-label="Footer">
              <Link href="/privacy">Privacy</Link>
              <Link href="/#faq">FAQ</Link>
              <a href={REPO_URL} rel="noopener">
                Source on GitHub
              </a>
            </nav>
          </div>
        </footer>
        <ServiceWorker />
      </body>
    </html>
  );
}
