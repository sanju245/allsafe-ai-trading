import type { Metadata } from "next";
import DashboardAccessGate from "@/components/auth/DashboardAccessGate";
import CryptoPublicChart from "@/app/crypto/CryptoPublicChart";
export const metadata: Metadata = {
  title: "Cryptocurrency markets | AllSafe AI Trading",
  description: "Daily cryptocurrency charts and moving-average crossover signals for Bitcoin, Ethereum, BNB, XRP and Solana.",
  robots: { index: false, follow: false },
};
export default function CryptoPage() {
  return (
    <DashboardAccessGate signInDestination="/terminal/crypto">
    <main className="as-container py-8 sm:py-12">
      <header className="mt-8">
        <p className="as-kicker">CRYPTOCURRENCY · 24/7 MARKETS</p>
        <h1 className="as-title mt-2">Cryptocurrency markets</h1>
        <p className="as-subtitle mt-3 max-w-2xl">Select a coin to see its daily BUY and SELL crossovers and compare historical strategy returns.</p>
      </header>
      <CryptoPublicChart />
      <footer className="mt-8 border-t border-ui-border py-4 text-xs text-ui-muted">Educational market analysis only. Cryptocurrency prices may be delayed, and trading involves risk of loss. No order placement or guaranteed returns.</footer>
    </main>
    </DashboardAccessGate>
  );
}
