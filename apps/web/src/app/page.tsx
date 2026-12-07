import type { Metadata } from "next";
import LandingPage from "@/components/landing/LandingPage";

const title = "Nifty 50 & Bank Nifty Chart Analysis | AllSafe AI Trading";
const description = "Explore NSE index analysis, completed 15-minute candles, BUY, SELL and WAIT analysis outputs, and market-data freshness. Educational information only.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { title, description, url: "/", type: "website", siteName: "AllSafe AI Trading", locale: "en_IN" },
  twitter: { card: "summary", title, description },
};

const siteIdentity = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://allsafe-ai-trading.vercel.app/#website",
  url: "https://allsafe-ai-trading.vercel.app/",
  name: "AllSafe AI Trading",
  inLanguage: "en-IN",
  description,
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteIdentity).replace(/</g, "\\u003c") }} />
      <LandingPage />
    </>
  );
}
