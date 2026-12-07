import type { Metadata } from "next";
import Link from "next/link";

const title = "How to Read 15-Minute Candlestick Charts | AllSafe";
const description = "Understand candle bodies, wicks and OHLC values with a numerical example, then learn why completed candles and fresh NSE data matter.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: "/candlestick-chart-guide" },
  openGraph: { title, description, url: "/candlestick-chart-guide", type: "article", siteName: "AllSafe AI Trading", locale: "en_IN" },
};

export default function CandlestickGuide() {
  return (
    <main className="as-container mx-auto max-w-4xl space-y-8 py-12">
      <Link className="as-button as-button--quiet" href="/">← AllSafe AI Trading</Link>
      <header className="space-y-4">
        <p className="text-sm text-slate-400">Market education · 7 December 2026</p>
        <h1 className="text-3xl font-semibold sm:text-4xl">How to read candlestick charts</h1>
        <p>A candlestick condenses price movement over a selected interval into four numbers. Learn to interpret these values and avoid confusing an unfinished candle with a completed one.</p>
      </header>
      <section className="as-panel space-y-4 p-6">
        <h2 className="text-2xl font-semibold">Open, high, low and close (OHLC)</h2>
        <p>The open is the first recorded value of the interval, the high and low are its extremes, and the close is its last recorded value. The candle body spans the open and close; the wicks extend to the high and low.</p>
        <p>For illustration only, consider a hypothetical index candle with these values:</p>
        <table className="w-full text-left">
          <caption className="mb-2 text-sm">Hypothetical index points — not live market data</caption>
          <thead><tr><th scope="col">Open</th><th scope="col">High</th><th scope="col">Low</th><th scope="col">Close</th></tr></thead>
          <tbody><tr><td>100</td><td>108</td><td>98</td><td>105</td></tr></tbody>
        </table>
        <svg className="mx-auto max-w-xs" viewBox="0 0 250 170" role="img" aria-labelledby="candle-title">
          <title id="candle-title">Illustrative candle: high 108, close 105, open 100, low 98</title>
          <line x1="85" y1="18" x2="85" y2="138" stroke="currentColor" strokeWidth="2" />
          <rect x="65" y="54" width="40" height="60" fill="#15803d" stroke="currentColor" strokeWidth="1" />
          {[[18,"High 108"],[54,"Close 105"],[114,"Open 100"],[138,"Low 98"]].map(([y,label]) => <g key={label}><line x1="108" y1={y} x2="133" y2={y} stroke="currentColor" strokeDasharray="3 3"/><text x="139" y={Number(y)+4} fontSize="11" fill="currentColor">{label}</text></g>)}
        </svg>
        <p>The body spans five points, the upper wick spans three, and the lower wick spans two. The close is above the open, but the full interval traded both above and below that closing value.</p>
      </section>
      <section className="as-panel space-y-4 p-6">
        <h2 className="text-2xl font-semibold">What changes on a 15-minute chart?</h2>
        <p>A 15-minute candle combines the values recorded over a fifteen-minute interval. A shorter interval may expose more fluctuations; a longer interval compresses those fluctuations. Different intervals therefore give different views of the same market.</p>
        <p>While a candle is forming, its high, low and close can change. Comparing a completed candle with another completed candle avoids mixing final values with a moving observation.</p>
      </section>
      <section className="as-panel space-y-4 p-6">
        <h2 className="text-2xl font-semibold">Common chart-reading mistakes</h2>
        <ul className="list-disc space-y-2 pl-6">
          <li>Treating one green or red candle as proof of the next movement.</li>
          <li>Comparing different time intervals without checking their timestamps.</li>
          <li>Ignoring missing candles or a delayed feed.</li>
          <li>Confusing a historical chart pattern with a guaranteed future return.</li>
        </ul>
        <p>For index-specific context, see our <Link className="underline" href="/nifty-50-bank-nifty-charts">Nifty 50 and Bank Nifty chart guide</Link>. For AllSafe’s read-only analysis and data freshness, see <Link className="underline" href="/what-we-done">how it works</Link>.</p>
      </section>
      <footer className="text-sm">Educational content from AllSafe AI Trading. The example is hypothetical and is not personalized investment advice. Trading involves risk of loss. <Link className="underline" href="/privacy">Privacy policy</Link>.</footer>
    </main>
  );
}
