import type { Metadata } from "next";
import Link from "next/link";

const title = "Nifty 50 & Bank Nifty Candlestick Chart Guide | AllSafe";
const description = "Learn how to compare Nifty 50 and Bank Nifty charts, interpret completed 15-minute candles and check market data freshness before reading analysis.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: "/nifty-50-bank-nifty-charts" },
  openGraph: { title, description, url: "/nifty-50-bank-nifty-charts", type: "article", siteName: "AllSafe AI Trading", locale: "en_IN" },
};

export default function IndexChartGuide() {
  return (
    <main className="as-container mx-auto max-w-4xl space-y-8 py-12">
      <Link className="as-button as-button--quiet" href="/">← AllSafe AI Trading</Link>
      <header className="space-y-4">
        <p className="text-sm text-slate-400">Market education · 7 December 2026</p>
        <h1 className="text-3xl font-semibold sm:text-4xl">Nifty 50 and Bank Nifty candlestick charts</h1>
        <p>Use this guide to understand what each index represents, compare chart intervals and distinguish completed candles from a changing market quote. This is educational information, not a live price page or a trade recommendation.</p>
      </header>
      <section className="as-panel space-y-4 p-6">
        <h2 className="text-2xl font-semibold">Nifty 50 vs Bank Nifty</h2>
        <p>Nifty 50 tracks 50 stocks across several sectors. Bank Nifty (Nifty Bank) tracks major, liquid Indian banking stocks. A banking-sector move can therefore affect Bank Nifty differently from the broader Nifty 50.</p>
        <p>For a useful comparison, select the same timeframe and compare percentage changes instead of comparing raw index point movements. Neither index is a single company share.</p>
        <p>Official index definitions and current factsheets: <a className="underline" href="https://niftyindices.com/indices/equity/broad-based-indices/NIFTY--50">Nifty 50</a> and <a className="underline" href="https://niftyindices.com/indices/equity/sectoral-indices/nifty-bank">Nifty Bank</a> (NSE Indices).</p>
      </section>
      <section className="as-panel space-y-4 p-6">
        <h2 className="text-2xl font-semibold">How to read a 15-minute index chart</h2>
        <ol className="list-decimal space-y-2 pl-6">
          <li>Confirm the symbol and whether the timestamp represents the intended trading session in Indian Standard Time.</li>
          <li>Each candle summarizes the opening, highest, lowest and closing values of the index during that interval.</li>
          <li>Check that a candle is complete before comparing it with previous intervals; an unfinished candle can change until it closes.</li>
          <li>Compare the sequence of highs, lows and closes across several candles, rather than relying on the colour of a single candle.</li>
          <li>Check whether the feed is current, delayed or missing. A stale chart may not describe the present market.</li>
        </ol>
        <p>For a numerical example, read the <Link className="underline" href="/candlestick-chart-guide">candlestick chart reading guide</Link>.</p>
      </section>
      <section className="as-panel space-y-4 p-6">
        <h2 className="text-2xl font-semibold">What AllSafe displays</h2>
        <p>AllSafe provides read-only analysis of completed NSE index candles and shows analysis states and data freshness. The public homepage contains an illustrative preview, not a substitute for a current exchange quote. The authenticated terminal is available to approved users.</p>
        <p>Technical analysis describes historical market behaviour; it does not guarantee the next price movement. No broker order is placed by the website.</p>
        <Link className="as-button" href="/what-we-done">Understand the analysis workflow</Link>
      </section>
      <footer className="text-sm">Educational content from AllSafe AI Trading. Trading involves risk of loss. <Link className="underline" href="/privacy">Privacy policy</Link>.</footer>
    </main>
  );
}
