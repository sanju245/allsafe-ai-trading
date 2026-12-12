import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const mod = { exports: {} };
const source = fs.readFileSync(new URL("../src/app/crypto/strategyComparison.ts", import.meta.url), "utf8");
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
} }).outputText, { module: mod, exports: mod.exports });
const { compareStrategies, REQUIRED_DAYS } = mod.exports;
const bars = (price = () => 100) => Array.from({ length: REQUIRED_DAYS }, (_, i) => {
  const close = price(i);
  return { time: (20000 + i) * 86400, open: close, close, high: close, low: close, volume: 10 };
});
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + " vs " + expected);
const feeFactor = 0.999 / 1.001;
test("requires the same full warmup and scoring period for every rule", () => {
  assert.equal(compareStrategies(bars().slice(1)), null);
  const data = bars(i => 100 + i);
  const scored = compareStrategies(data);
  assert.equal(scored.start, data[60].time);
  assert.equal(scored.end, data.at(-1).time);
  assert.equal(JSON.stringify(scored), JSON.stringify(compareStrategies([{ ...data[0], time: data[0].time - 86400 }, ...data])));
});
test("flat market has no setups and buy-and-hold pays entry and exit fees", () => {
  const { results, benchmark } = compareStrategies(bars());
  assert.equal(results.length, 5);
  for (const row of results) {
    assert.equal(row.trades, 0);
    near(row.netPct, 0);
    near(row.drawdownPct, 0);
  }
  assert.equal(benchmark.trades, 1);
  near(benchmark.netPct, 100 * (feeFactor - 1));
  near(benchmark.drawdownPct, -benchmark.netPct);
});
test("a closing breakout and MACD change enter at tomorrow's gapped open", () => {
  const data = bars(i => i <= 60 ? 100 : 120);
  data[60] = { ...data[60], close: 110, high: 110 };
  const { results } = compareStrategies(data);
  for (const name of ["Donchian breakout", "Moving average", "MACD"]) {
    const row = results.find(r => r.name === name);
    assert.equal(row.trades, 1);
    near(row.netPct, 100 * (feeFactor - 1));
  }
});
test("oversold rules enter and exit on subsequent opens and equity captures losses", () => {
  const data = bars(i => i < 60 ? 100 : i === 60 ? 70 : i === 61 ? 60 : 110);
  data[61] = { ...data[61], open: 75, high: 75 };
  data[63] = { ...data[63], open: 107, low: 107 };
  const { results } = compareStrategies(data);
  for (const name of ["RSI recovery", "Bollinger reversion"]) {
    const row = results.find(r => r.name === name);
    assert.equal(row.trades, 1);
    near(row.netPct, 100 * (107 / 75 * feeFactor - 1));
    near(row.drawdownPct, 100 * (1 - 60 / (75 * 1.001)));
  }
  for (let i = 1; i < results.length; i++) assert.ok(results[i - 1].netPct >= results[i].netPct);
});

test("follow-up needs 240 candles and splits tied past leaders equally regardless of later rank", () => {
  const { compareConsecutivePeriods } = mod.exports;
  const prior = bars();
  const future = bars(i => 100 + i).slice(0, 90).map((b, i) => ({ ...b, time: prior.at(-1).time + (i + 1) * 86400 }));
  const history = [...prior, ...future];
  assert.equal(compareConsecutivePeriods(history.slice(1)).followUp, null);
  const { previous, current, followUp } = compareConsecutivePeriods(history);
  assert.equal(previous.end + 86400, current.start);
  assert.equal(followUp.leaders.length, 5);
  assert.ok(current.results[0].netPct > current.results.at(-1).netPct);
  near(followUp.netPct, current.results.reduce((s, r) => s + r.netPct, 0) / 5);
  near(followUp.excessPoints, followUp.netPct - current.benchmark.netPct);
});

test("selection depends only on earlier candles", () => {
  const { compareConsecutivePeriods } = mod.exports;
  const prior = bars(i => 100 + i / 4 + Math.sin(i / 3) * 10);
  const build = direction => prior.concat(bars(i => 150 + direction * i).slice(0, 90).map((b, i) => ({
    ...b, time: prior.at(-1).time + (i + 1) * 86400,
  })));
  const a = compareConsecutivePeriods(build(1));
  const b = compareConsecutivePeriods(build(-1));
  assert.equal(a.followUp.leaders.length, 1);
  assert.deepEqual(a.followUp.leaders, b.followUp.leaders);
  assert.equal(a.followUp.leaders[0], compareStrategies(prior).results[0].name);
  near(a.followUp.netPct, a.current.results.find(r => r.name === a.followUp.leaders[0]).netPct);
});
