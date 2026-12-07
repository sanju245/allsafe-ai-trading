import type { Metadata } from "next";
import WhatWeDonePage from "@/components/landing/WhatWeDonePage";

export const metadata: Metadata = {
  title: "How Nifty 50 & Bank Nifty Analysis Works | AllSafe AI Trading",
  description:
    "Learn how AllSafe evaluates completed NSE index candles, identifies analysis states and displays market-data freshness. Read-only educational market analysis.",
  alternates: { canonical: "/what-we-done" },
  openGraph: {
    title: "How Nifty 50 & Bank Nifty Analysis Works | AllSafe AI Trading",
    description: "Learn about completed candles, analysis states and feed freshness.",
    url: "/what-we-done",
    type: "website",
    siteName: "AllSafe AI Trading",
    locale: "en_IN",
  },
};

export default function WhatWeDoneRoute() {
  return <WhatWeDonePage />;
}
