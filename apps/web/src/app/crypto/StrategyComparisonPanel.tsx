import { useMemo } from "react";
import type { Coin, DailyCandle } from "./cryptoDaily";
import { compareConsecutivePeriods, REQUIRED_DAYS } from "./strategyComparison";

const day = (timestamp: number) => new Date(timestamp * 1000).toISOString().slice(0, 10);
const percent = (value: number) => value.toLocaleString("en-US", {
  minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "exceptZero",
}) + "%";

export default function StrategyComparisonPanel({ coin, candles }: { coin: Coin; candles: DailyCandle[] }) {
  const { current, previous, followUp } = useMemo(() => compareConsecutivePeriods(candles), [candles]);
  const previousScores = new Map(previous && [...previous.results, previous.benchmark].map(r => [r.name, r.netPct]));
  return <section aria-labelledby="strategy-comparison" className="as-inset my-5 rounded-lg p-4 sm:p-5">
    <h3 id="strategy-comparison" className="text-lg font-semibold">{coin} historical strategy scores</h3>
    {current ? <>
      <p className="mt-1 text-sm text-ui-muted">Score is the simulated return after fees over 90 days, from {day(current.start)} through {day(current.end)} UTC.</p>
      <div className="mt-4 overflow-x-auto" role="region" aria-label="Strategy comparison table" tabIndex={0}>
        <table className="w-full text-sm tabular-nums">
          <caption className="sr-only">Historical spot strategy results for {coin}, ranked by net return</caption>
          <thead className="text-right text-xs text-ui-muted">
            <tr>{["Strategy", "Score", "Prior 90 days", "Max drawdown", "Trades"].map((label, i) =>
              <th key={label} scope="col" className={"px-2 py-2 " + (i === 0 ? "text-left" : "")}>{label}</th>)}</tr>
          </thead>
          <tbody>{[...current.results, current.benchmark].map(row => <tr key={row.name} className="border-t border-ui-border text-right">
            <th scope="row" className="px-2 py-2 text-left font-medium">{row.name}</th>
            <td className="px-2 font-semibold">{percent(row.netPct)}</td>
            <td className="px-2">{previousScores.has(row.name) ? percent(previousScores.get(row.name)!) : "—"}</td>
            <td className="px-2">{row.drawdownPct.toFixed(1)}%</td>
            <td className="px-2">{row.trades}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {followUp && previous && <div className="mt-4 border-t border-ui-border pt-3">
        <h4 className="font-semibold">How the prior leader performed</h4>
        <p className="mt-1 text-sm text-ui-muted">{followUp.leaders.join(", ")} {followUp.leaders.length === 1 ? "ranked first" : "tied for first"} from {day(previous.start)} through {day(previous.end)}.
          {" "}In the following 90 days, {followUp.leaders.length === 1 ? "the strategy" : "an equal split across those strategies"} returned <strong>{percent(followUp.netPct)}</strong>. Buy and hold returned {percent(current.benchmark.netPct)}.</p>
      </div>}
      <details className="mt-4 text-sm text-ui-muted"><summary className="cursor-pointer font-medium text-ui-ink">Scoring method and entry rules</summary>
        <p className="mt-2">Each period starts in cash after 60 warmup days. A completed daily candle determines the position at the next open. Each rule can hold the coin or cash. The replay invests the full balance, charges 0.10% per side and closes any remaining position at the final close. Buy and hold uses the same dates and fees.</p>
        <p className="mt-2">Drawdown measures the largest peak-to-trough loss in daily closing equity. A zero-trade row held cash throughout. The prior column needs another 90 days of history. Slippage and taxes are excluded. Rankings describe past performance.</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">{current.results.map(r => <li key={r.name}><strong>{r.name}.</strong> {r.description}</li>)}</ul>
      </details>
    </> : <p role="status" className="mt-2 text-sm text-ui-muted">Scoring needs {REQUIRED_DAYS} consecutive completed days. {candles.length} available.</p>}
  </section>;
}
