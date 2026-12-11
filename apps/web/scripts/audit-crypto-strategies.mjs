// Run from apps/web. Only public, commit-pinned CSV data is downloaded.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function loadModule(name, imports = {}) {
  const source = readFileSync(new URL("../src/app/crypto/" + name + ".ts", import.meta.url), "utf8");
  const mod = { exports: {} };
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  } }).outputText, { module: mod, exports: mod.exports, require: id => {
    assert.ok(Object.hasOwn(imports, id));
    return imports[id];
  } });
  return mod.exports;
}

const { historicalTrades } = loadModule("cryptoHistorical", { "./cryptoDaily": loadModule("cryptoDaily") });
const { compareStrategies, REQUIRED_DAYS } = loadModule("strategyComparison");
const root = "https://raw.githubusercontent.com/";
const archive = root + "anirban5468/CryptoCurrency-Data-Analysis/555d24f381a84cca9e81d036ca1f908c300aa44e/Data/coin_";
const bitstamp = root + "alessiostomeo/btc-cycle-data/b57f460fab1afb82705eb813cee2ef4afb1f6848/bitstamp/1day/BTCUSD_bitstamp_daily_2012-2026.csv";

function download(url, symbol, timeField) {
  const csv = execFileSync("curl", ["-fsSL", "--max-time", "60", url], { encoding: "utf8", maxBuffer: 4_000_000 });
  const [header, ...rows] = csv.trim().split(/\r?\n/);
  const keys = header.toLowerCase().split(",");
  return rows.map(line => {
    const fields = line.split(",");
    assert.equal(fields.length, keys.length);
    const row = Object.fromEntries(keys.map((key, i) => [key, fields[i]]));
    if (row.symbol) assert.equal(row.symbol, symbol);
    const time = Date.parse(row[timeField].slice(0, 10) + "T00:00:00Z") / 1000;
    return { time, open: +row.open, high: +row.high, low: +row.low, close: +row.close, volume: +row.volume };
  });
}

function windowEnding(history, end) {
  const cutoff = Date.parse(end + "T00:00:00Z") / 1000;
  return Object.fromEntries(Object.entries(history).map(([symbol, history]) => {
    const rows = history.filter(b => b.time <= cutoff).slice(-REQUIRED_DAYS);
    assert.equal(rows.length, REQUIRED_DAYS);
    rows.forEach((b, i) => {
      assert.equal(b.time, cutoff - (REQUIRED_DAYS - 1 - i) * 86400);
      assert.ok(Object.values(b).every(Number.isFinite) && b.volume >= 0 && b.low > 0 &&
        b.low <= Math.min(b.open, b.close) && b.high >= Math.max(b.open, b.close));
    });
    return [symbol, rows];
  }));
}

const symbols = { BTC: "Bitcoin", ETH: "Ethereum", BNB: "BinanceCoin", XRP: "XRP", SOL: "Solana" };
const early = Object.fromEntries(Object.entries(symbols).map(([s, name]) => [s, download(archive + name + ".csv", s, "date")]));
const recent = { BTC: download(bitstamp, "BTC", "datetime_utc") };
const output = [];
for (const end of ["2020-12-31", "2021-03-31", "2021-06-30", "2025-12-31", "2026-03-31", "2026-06-30"]) {
  const fiveMarkets = end < "2022";
  const bars = windowEnding(fiveMarkets ? early : recent, end);
  for (const [symbol, history] of Object.entries(bars)) {
    const comparison = compareStrategies(history);
    const markers = fiveMarkets ? historicalTrades(bars, symbol) : null;
    output.push({ symbol, windowEnd: end, ...comparison, markerTrades: markers?.length ?? null,
      markerNetPct: markers ? 100 * (markers.reduce((v, m) => v * (1 + m.netPct / 100), 1) - 1) : null });
  }
}
console.log(JSON.stringify(output, null, 2));
