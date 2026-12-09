import type { Metadata } from "next";
import Link from "next/link";
import CryptoPublicChart from "./CryptoPublicChart";
import CryptoHistoricalPanel from "./CryptoHistoricalPanel";
export const metadata: Metadata = {
  title: "Cryptocurrency markets | AllSafe AI Trading",
  description: "Explore Bitcoin, Ethereum, BNB, XRP and Solana charts. AllSafe cryptocurrency signals are under validation.",
  alternates: { canonical: "/crypto" },
};
export default function CryptoPage() {
  return (
    <main className="as-container py-8 sm:py-12">
      <nav aria-label="Crypto navigation" className="flex flex-wrap items-center justify-between gap-4"><Link href="/" className="as-link font-semibold">AllSafe AI Trading</Link><Link href="/" className="as-link text-sm">Home</Link></nav>
      <header className="mt-8">
        <p className="as-kicker">CRYPTOCURRENCY · 24/7 MARKETS</p>
        <h1 className="as-title mt-2">Cryptocurrency markets</h1>
        <p className="as-subtitle mt-3 max-w-2xl">Explore five cryptocurrency markets. Our independent cryptocurrency signal engine is undergoing research and validation.</p>
      </header>
      <CryptoPublicChart />
      <CryptoHistoricalPanel />
      <section aria-labelledby="crypto-signals" className="as-panel mt-6 p-5 sm:p-7">
        <p className="as-pill as-pill--amber">SIGNALS UNDER VALIDATION</p>
        <h2 id="crypto-signals" className="mt-3 text-xl font-bold">AllSafe cryptocurrency signals</h2>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {["BUY entry", "SELL entry", "Stop-loss", "Targets"].map(label => <div key={label} className="as-inset rounded-lg p-3"><dt className="text-xs text-ui-muted">{label}</dt><dd className="mt-1 font-semibold">Not available</dd></div>)}
        </dl>
        <p className="mt-4 text-sm text-ui-muted">No live trading signal is published until validation is complete. The separate historical replay uses CoinLore daily aggregated data only for retrospective simulation.</p>
      </section>
      <footer className="mt-8 border-t border-ui-border py-4 text-xs text-ui-muted">Educational market analysis only. Cryptocurrency prices may be delayed, and trading involves risk of loss. No order placement or guaranteed returns.</footer>
    </main>
  );
}
