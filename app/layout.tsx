import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Offramp",
  description: "Tell us the car you want. Agents search every major listing site and local dealer within your radius.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;700;800&family=Overpass+Mono:wght@500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <header className="topbar">
          <Link href="/" className="brand" aria-label="Offramp home">
            <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
              <rect x="1" y="1" width="24" height="24" rx="5" fill="var(--green)" stroke="var(--sign-white)" strokeWidth="1.5" />
              <path d="M9 19V11.5a4 4 0 0 1 4-4h3.5M14 4.5l3 3-3 3" fill="none" stroke="var(--sign-white)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Offramp
          </Link>
          <nav>
            <Link href="/buy">Buy</Link>
            <Link href="/sell">Sell or trade</Link>
          </nav>
        </header>
        {children}
        <footer style={{ padding: "12px 16px", textAlign: "right", fontSize: 12, opacity: 0.65 }}>
          &copy; 2026 Jon Christie &middot;{" "}
          <a href="https://jonchristie.net" style={{ color: "inherit" }}>jonchristie.net</a>
        </footer>
      </body>
    </html>
  );
}
