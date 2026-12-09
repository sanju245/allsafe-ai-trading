// Use only the documented TradingView display widget, never its internal feeds.
export const CRYPTO_MARKETS = [
  { symbol: "BINANCE:BTCUSDT", label: "Bitcoin" },
  { symbol: "BINANCE:ETHUSDT", label: "Ethereum" },
  { symbol: "BINANCE:BNBUSDT", label: "BNB" },
  { symbol: "BINANCE:XRPUSDT", label: "XRP" },
  { symbol: "BINANCE:SOLUSDT", label: "Solana" },
] as const;
export type CryptoMarket = (typeof CRYPTO_MARKETS)[number];
export function cryptoWidgetHtml(symbol:string) {
  if (!CRYPTO_MARKETS.some(m=>m.symbol===symbol)) throw new Error("Unsupported crypto market");
  const config={autosize:true,symbol,interval:"15",timezone:"Etc/UTC",theme:"dark",style:"1",locale:"en",allow_symbol_change:false,hide_side_toolbar:false,hide_volume:false,calendar:false,save_image:false};
  const link="https://www.tradingview.com/symbols/"+symbol.replace(":","-")+"/";
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{height:100%;margin:0;background:#101827;color:#cbd5e1;font:12px system-ui}a{color:#93c5fd}</style></head><body><div class="tradingview-widget-container" style="height:100%;width:100%"><div class="tradingview-widget-container__widget" style="height:calc(100% - 32px);width:100%"></div><div class="tradingview-widget-copyright"><a href="'+link+'" rel="noopener nofollow" target="_blank">Chart by TradingView</a></div><script type="text/javascript" src="https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js" async>'+JSON.stringify(config)+'</script></div></body></html>';
}
