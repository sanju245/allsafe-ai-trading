"use client";
import { useState } from "react";
import { CRYPTO_MARKETS, cryptoWidgetHtml, type CryptoMarket } from "./cryptoWidget";

export default function CryptoPublicChart() {
  const [market,setMarket]=useState<CryptoMarket>(CRYPTO_MARKETS[0]);
  const [enabled,setEnabled]=useState(false);
  return (
    <section className="as-panel mt-6 p-4 sm:p-6" aria-label="Cryptocurrency charts">
      <div className="flex flex-wrap gap-2" aria-label="Select cryptocurrency">
        {CRYPTO_MARKETS.map(coin=><button key={coin.symbol} type="button" aria-pressed={coin.symbol===market.symbol} className={"as-button "+(coin.symbol===market.symbol?"as-button--primary":"as-button--quiet")} onClick={()=>setMarket(coin)}>{coin.label}</button>)}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{market.label} / USDT</h2>
        <a href={"https://www.tradingview.com/symbols/"+market.symbol.replace(":","-")+"/"} target="_blank" rel="noopener noreferrer" className="as-link text-sm">Open on TradingView</a>
      </div>
      {enabled?<iframe key={market.symbol} title={market.label+" chart by TradingView"} sandbox="allow-scripts allow-popups" referrerPolicy="strict-origin-when-cross-origin" srcDoc={cryptoWidgetHtml(market.symbol)} className="mt-4 h-[480px] w-full rounded-lg border-0 sm:h-[560px]"/>:
      <div className="as-inset mt-4 rounded-lg p-6 text-center">
        <p className="text-sm text-ui-muted">Load the third-party chart to display market prices. This connects your browser to TradingView.</p>
        <button type="button" className="as-button as-button--primary mt-4" onClick={()=>setEnabled(true)}>Load interactive chart</button>
      </div>}
      <p className="mt-3 text-xs text-ui-muted">Charts and exchange data are provided by TradingView. Availability and delay depend on the source. AllSafe does not extract or redistribute the widget's data.</p>
      {enabled&&<button type="button" className="as-link mt-2 text-xs" onClick={()=>setEnabled(false)}>Close third-party chart</button>}
    </section>
  );
}
