import type { DailyCandle } from "./cryptoDaily";

const WARMUP = 60;
export const SCORE_DAYS = 90;
export const REQUIRED_DAYS = WARMUP + SCORE_DAYS;
const FEE = 0.001; // Fraction of traded value on each entry or exit.

type Decision = "enter" | "exit" | "hold";
type Features = ReturnType<typeof dailyFeatures>[number];

function dailyFeatures(bars: DailyCandle[]) {
  let fastEma = bars[0].close;
  let slowEma = fastEma;
  let macdSignal = 0;
  let gain = 0;
  let loss = 0;
  return bars.map((bar, i) => {
    const change = bar.close - (bars[i - 1]?.close ?? bar.close);
    // Seed Wilder's averages with the first 14 daily changes.
    const up = Math.max(change, 0);
    const down = Math.max(-change, 0);
    gain = i <= 14 ? gain + up / 14 : (13 * gain + up) / 14;
    loss = i <= 14 ? loss + down / 14 : (13 * loss + down) / 14;
    const rsi = gain + loss === 0 ? 50 : 100 * gain / (gain + loss);

    fastEma += (2 / 13) * (bar.close - fastEma);
    slowEma += (2 / 27) * (bar.close - slowEma);
    const macd = fastEma - slowEma;
    macdSignal += (2 / 10) * (macd - macdSignal);

    const last50 = bars.slice(Math.max(0, i - 49), i + 1);
    const last20 = last50.slice(-20);
    const average = (rows: DailyCandle[]) => rows.reduce((sum, b) => sum + b.close, 0) / rows.length;
    const sma20 = average(last20);
    const variance = last20.reduce((sum, b) => sum + (b.close - sma20) ** 2, 0) / last20.length;
    const previous = bars.slice(Math.max(0, i - 20), i);
    return {
      close: bar.close, sma20, sma50: average(last50), rsi, macd, macdSignal,
      lowerBand: sma20 - 2 * Math.sqrt(variance),
      priorHigh: Math.max(...previous.map(b => b.high)),
      priorLow: Math.min(...previous.slice(-10).map(b => b.low)),
    };
  });
}

// The two sums can round differently even when all closes are identical.
function aboveSlowAverage(day: Features) {
  return day.sma20 - day.sma50 > 50 * Number.EPSILON * day.sma50;
}

export type DailyCrossover = { time: number; side: "BUY" | "SELL"; close: number };
export const CROSSOVER_MIN_DAYS = 51;

// A crossover needs two completed 50-day averages. The first observable
// position is a baseline, so it never becomes an invented entry or exit.
export function movingAverageCrossovers(candles: DailyCandle[]): DailyCrossover[] {
  if (candles.length < CROSSOVER_MIN_DAYS) return [];
  const features = dailyFeatures(candles);
  const events: DailyCrossover[] = [];
  for (let i = CROSSOVER_MIN_DAYS - 1; i < candles.length; i++) {
    const above = aboveSlowAverage(features[i]);
    if (above !== aboveSlowAverage(features[i - 1])) {
      events.push({ time: candles[i].time, side: above ? "BUY" : "SELL", close: candles[i].close });
    }
  }
  return events;
}

type Rule = { name: string; description: string; decide: (day: Features) => Decision };
const rules: Rule[] = [
  { name: "Moving average", description: "Hold while the 20-day average exceeds the 50-day average.",
    decide: d => aboveSlowAverage(d) ? "enter" : "exit" },
  { name: "MACD", description: "Hold while the 12/26-day MACD exceeds its 9-day signal.",
    decide: d => d.macd > d.macdSignal ? "enter" : "exit" },
  { name: "Donchian breakout", description: "Enter above the prior 20-day high. Exit below the prior 10-day low.",
    decide: d => d.close > d.priorHigh ? "enter" : d.close < d.priorLow ? "exit" : "hold" },
  { name: "RSI recovery", description: "Enter below RSI(14) of 30. Exit at 50 or higher.",
    decide: d => d.rsi < 30 ? "enter" : d.rsi >= 50 ? "exit" : "hold" },
  { name: "Bollinger reversion", description: "Enter below the 20-day average minus two standard deviations. Exit at or above the average.",
    decide: d => d.close < d.lowerBand ? "enter" : d.close >= d.sma20 ? "exit" : "hold" },
];
const buyAndHold: Rule = { name: "Buy and hold", description: "Buy at the first open and sell at the final close.", decide: () => "enter" };

function simulate(rule: Rule, bars: DailyCandle[], features: Features[]) {
  let cash = 1;
  let units = 0;
  let trades = 0;
  let peak = 1;
  let drawdown = 0;
  for (let i = WARMUP; i < bars.length; i++) {
    const bar = bars[i];
    const action = rule.decide(features[i - 1]);
    if (units > 0 && action === "exit") {
      cash = units * bar.open * (1 - FEE);
      units = 0;
    } else if (units === 0 && action === "enter") {
      units = cash / (bar.open * (1 + FEE));
      cash = 0;
      trades++;
    }
    if (units > 0 && i === bars.length - 1) {
      cash = units * bar.close * (1 - FEE);
      units = 0;
    }
    const equity = cash + units * bar.close;
    peak = Math.max(peak, equity);
    drawdown = Math.max(drawdown, 1 - equity / peak);
  }
  return { name: rule.name, description: rule.description, netPct: (cash - 1) * 100, drawdownPct: drawdown * 100, trades };
}

// Caller supplies consecutive completed candles from validateHistory. A fixed
// warmup also makes the result reproducible with a longer copy of the same feed.
export function compareStrategies(history: DailyCandle[]) {
  if (history.length < REQUIRED_DAYS) return null;
  const bars = history.slice(-REQUIRED_DAYS);
  const features = dailyFeatures(bars);
  const results = rules.map(rule => simulate(rule, bars, features));
  results.sort((a, b) => b.netPct - a.netPct || a.name.localeCompare(b.name));
  return { start: bars[WARMUP].time, end: bars.at(-1)!.time, results, benchmark: simulate(buyAndHold, bars, features) };
}

export function compareConsecutivePeriods(history: DailyCandle[]) {
  const current = compareStrategies(history);
  const previous = compareStrategies(history.slice(0, -SCORE_DAYS));
  if (!previous || !current) return { current, previous, followUp: null };

  // Select from the earlier period only. Treat floating-point noise as a tie.
  const topReturn = previous.results[0].netPct;
  const leaders = previous.results.filter(row => topReturn - row.netPct < 1e-9).map(row => row.name);
  const selected = current.results.filter(row => leaders.includes(row.name));
  const netPct = selected.reduce((sum, row) => sum + row.netPct, 0) / selected.length;
  return { current, previous, followUp: { leaders, netPct, excessPoints: netPct - current.benchmark.netPct } };
}
