"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import CryptoChart from "@/components/CryptoChart";
import { useAuth } from "@/components/auth/AuthProvider";
import { CRYPTO_SYMBOLS, type CryptoSymbol, type CryptoSnapshot } from "@/lib/cryptoMarket";

const names: Record<CryptoSymbol, string> = { BTCUSDT: "Bitcoin", ETHUSDT: "Ethereum", BNBUSDT: "BNB", XRPUSDT: "XRP", SOLUSDT: "Solana" };
const format = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 8 });
export default function CryptoDashboard() {
  const { session, profile } = useAuth();
  const token = session?.access_token;
  const isAdmin = profile?.role === "admin" && profile.status === "active";
  const [provider, setProvider] = useState<"binance" | "bybit">("binance");
  const [symbol, setSymbol] = useState<CryptoSymbol>("BTCUSDT");
  const [snapshot, setSnapshot] = useState<CryptoSnapshot | null>(null);
  const [status, setStatus] = useState("Connecting to market data…");
  useEffect(() => {
    if (!token || !isAdmin) return;
    let stopped = false;
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function refresh() {
      controller = new AbortController();
      try {
        const response = await fetch("/api/crypto-market?" + new URLSearchParams({ symbol, provider }), { cache: "no-store", signal: controller.signal, headers: { Authorization: "Bearer " + token } });
        if (!response.ok) throw new Error("Market data unavailable");
        const data: CryptoSnapshot = await response.json();
        if (data.symbol !== symbol || data.source !== (provider === "bybit" ? "Bybit spot" : "Binance spot") || !data.candles.length || data.signals !== "UNDER_VALIDATION") throw new Error("Unexpected market data");
        if (!stopped) {
          setSnapshot(data);
          setStatus("Market data received");
        }
      } catch {
        if (!stopped) { setSnapshot(null); setStatus("Market data unavailable — retrying"); }
      } finally {
        if (!stopped) timer = setTimeout(refresh, 30_000);
      }
    }
    void refresh();
    return () => { stopped = true; controller?.abort(); if (timer) clearTimeout(timer); };
  }, [symbol, provider, token, isAdmin]);
  if (!isAdmin) return <main className="as-container py-6"><p role="status">Cryptocurrency research is currently restricted to administrators.</p><Link href="/terminal" className="as-link">Return to dashboard</Link></main>;
  const active = snapshot?.symbol === symbol && snapshot.source === (provider === "bybit" ? "Bybit spot" : "Binance spot") ? snapshot : null;
  const latest = active?.candles.at(-1);
  return (
    <main className="as-container py-6 sm:pb-9">
      <Link href="/terminal" className="as-link text-sm">Back to NSE dashboard</Link>
      <p className="as-kicker mt-5">CRYPTO · 24/7 MARKET</p>
      <h1 className="as-title mt-2">Cryptocurrency dashboard</h1>
      <p className="mt-2 text-sm text-ui-muted">Administrator-only research preview. BUY and SELL signals are not available to customers.</p>
      <div className="mt-5 flex items-center gap-3">
        <label htmlFor="crypto-provider" className="text-sm font-semibold">Market-data source</label>
        <select id="crypto-provider" className="as-inset rounded-lg p-2 text-sm" value={provider} onChange={event => { const value = event.target.value; if (value === "binance" || value === "bybit") { setSnapshot(null); setStatus("Connecting to market data…"); setProvider(value); } }}>
          <option value="binance">Binance spot</option>
          <option value="bybit">Bybit spot (research)</option>
        </select>
      </div>
      <div className="mt-5 flex flex-wrap gap-2" aria-label="Choose cryptocurrency">
        {CRYPTO_SYMBOLS.map(s => <button key={s} type="button" aria-pressed={symbol === s} className={"as-button " + (symbol === s ? "as-button--primary" : "as-button--quiet")} onClick={() => { if (s !== symbol) { setSnapshot(null); setStatus("Connecting to market data…"); setSymbol(s); } }}>{names[s]}</button>)}
      </div>
      <section className="as-panel mt-5 p-5 sm:p-7" aria-label="Market chart">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{names[symbol]} · {symbol.replace("USDT", "/USDT")}</h2>
          <p role="status" className="text-xs text-ui-muted">{status}</p>
        </div>
        {active && latest ? <>
          <p className="mt-4 text-sm text-ui-muted">Latest completed 15-minute candle close (USDT)</p>
          <p className="mt-1 text-3xl font-bold">{format(latest.close)}</p>
          <p className="mt-2 text-xs text-ui-muted">Candle closed: {new Date(latest.time + 900_000).toISOString()} UTC · Retrieved: {new Date(active.retrievedAt).toISOString()} · {active.source} · 30-second refresh</p>
          <CryptoChart key={provider + symbol} candles={active.candles} />
          <p className="text-xs text-ui-muted">Completed candles only. {active.forming ? "Forming candle reference: " + format(active.forming.close) + " USDT (not a confirmed close)." : "Forming candle unavailable."}</p>
        </> : <p className="my-10 text-sm text-ui-muted">No current price is displayed until validated candle data arrives.</p>}
      </section>
      <section className="as-panel mt-5 p-5" aria-label="Signal availability">
        <p className="as-pill as-pill--amber">UNDER VALIDATION</p>
        <h2 className="mt-3 text-lg font-semibold">Crypto signal engine</h2>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {["BUY entry", "SELL entry", "Stop loss", "Targets"].map(label => <div key={label} className="as-inset p-3"><dt className="text-xs text-ui-muted">{label}</dt><dd className="mt-1 font-semibold">Not available</dd></div>)}
        </dl>
        <p className="mt-4 text-xs text-ui-muted">Educational market data only. No order placement or guaranteed returns.</p>
      </section>
    </main>
  );
}
