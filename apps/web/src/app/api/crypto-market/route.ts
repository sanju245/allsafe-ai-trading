import { NextResponse } from "next/server";
import { cryptoResearchEnabled, verifyResearchAdmin } from "@/lib/cryptoResearchAccess";
import { isCryptoSymbol, parseCryptoCandles, parseBybitCandles } from "@/lib/cryptoMarket";

export async function GET(request: Request) {
  if (!cryptoResearchEnabled(process.env)) return NextResponse.json({ error: "Crypto research unavailable" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  const access = await verifyResearchAdmin(request.headers.get("authorization"), process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "");
  if (access !== 200) return NextResponse.json({ error: "Research access unavailable" }, { status: access, headers: { "Cache-Control": "no-store" } });
  const symbol = new URL(request.url).searchParams.get("symbol") ?? "";
  if (!isCryptoSymbol(symbol)) return NextResponse.json({ error: "Unsupported market" }, { status: 400 });
  const provider = new URL(request.url).searchParams.get("provider") ?? "binance";
  if (provider !== "binance" && provider !== "bybit") return NextResponse.json({ error: "Unsupported provider" }, { status: 400 });
  try {
    // Public exchange data only. No credentials, order placement or NSE integration.
    const url = new URL(provider === "bybit" ? "https://api.bybit.com/v5/market/kline" : "https://data-api.binance.vision/api/v3/klines");
    url.search = new URLSearchParams(provider === "bybit" ? { category: "spot", symbol, interval: "15", limit: "97" } : { symbol, interval: "15m", limit: "97" }).toString();
    const response = await fetch(url, { next: { revalidate: 10 }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("Upstream unavailable");
    const raw: unknown = await response.json();
    const snapshot = provider === "bybit" ? parseBybitCandles(raw, symbol, Date.now()) : parseCryptoCandles(raw, symbol, Date.now());
    return NextResponse.json(snapshot, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Crypto market data unavailable. Retry shortly." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
