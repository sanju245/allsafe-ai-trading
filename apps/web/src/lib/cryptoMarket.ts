export const CRYPTO_SYMBOLS = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "XRPUSDT", "SOLUSDT"] as const;
export type CryptoSymbol = (typeof CRYPTO_SYMBOLS)[number];
export type CryptoCandle = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type CryptoSnapshot = { symbol: CryptoSymbol; source: "Binance spot" | "Bybit spot"; retrievedAt: number; candles: CryptoCandle[]; forming: CryptoCandle | null; signals: "UNDER_VALIDATION" };
export const INTERVAL_MS = 900_000;
export function isCryptoSymbol(value: string): value is CryptoSymbol {
  return (CRYPTO_SYMBOLS as readonly string[]).includes(value);
}
export function parseCryptoCandles(raw: unknown, symbol: CryptoSymbol, now: number): CryptoSnapshot {
  if (!Number.isSafeInteger(now) || !Array.isArray(raw) || raw.length < 2 || raw.length > 97) throw new Error("Invalid candle history");
  const currentOpen = Math.floor(now / INTERVAL_MS) * INTERVAL_MS;
  const bars: CryptoCandle[] = [];
  for (const row of raw) {
    if (!Array.isArray(row) || row.length < 7 || !Number.isSafeInteger(row[0]) || row[0] % INTERVAL_MS !== 0 || row[0] > currentOpen || row[6] !== row[0] + INTERVAL_MS - 1) throw new Error("Invalid timestamp");
    if (row.slice(1, 6).some(v => typeof v !== "string" || v.trim() === "")) throw new Error("Invalid price field");
    const [open, high, low, close, volume] = row.slice(1, 6).map(Number);
    if (![open, high, low, close, volume].every(Number.isFinite) || low <= 0 || low > Math.min(open, close) || high < Math.max(open, close) || volume < 0) throw new Error("Invalid OHLCV");
    if (bars.length && row[0] !== bars[bars.length - 1].time + INTERVAL_MS) throw new Error("Candle gap or duplicate");
    bars.push({ time: row[0], open, high, low, close, volume });
  }
  const forming = bars[bars.length - 1].time === currentOpen ? bars.pop()! : null;
  if (!bars.length || bars[bars.length - 1].time !== currentOpen - INTERVAL_MS) throw new Error("Stale candle history");
  return { symbol, source: "Binance spot", retrievedAt: now, candles: bars, forming, signals: "UNDER_VALIDATION" };
}

export function parseBybitCandles(raw: unknown, symbol: CryptoSymbol, now: number): CryptoSnapshot {
  if (!raw || typeof raw !== "object") throw new Error("Invalid Bybit response");
  const response = raw as { retCode?: unknown; result?: { symbol?: unknown; category?: unknown; list?: unknown } };
  const data = response.result;
  if (response.retCode !== 0 || data?.symbol !== symbol || data?.category !== "spot" || !Array.isArray(data.list)) throw new Error("Invalid Bybit market response");
  const rows = data.list.map(row => {
    if (!Array.isArray(row) || row.length < 7 || typeof row[0] !== "string" || !/^\d+$/.test(row[0])) throw new Error("Invalid Bybit candle");
    const time = Number(row[0]);
    return [time, ...row.slice(1, 6), time + INTERVAL_MS - 1];
  }).reverse();
  return { ...parseCryptoCandles(rows, symbol, now), source: "Bybit spot" };
}
