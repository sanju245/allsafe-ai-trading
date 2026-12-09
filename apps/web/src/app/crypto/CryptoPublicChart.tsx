"use client";
import {useEffect,useState} from "react";
import {COINS,type Coin,type DailyCandle} from "./cryptoDaily";
import CryptoDailyChart from "./CryptoDailyChart";
export default function CryptoPublicChart(){
  const [symbol,setSymbol]=useState<Coin>("BTC");
  const [snapshot,setSnapshot]=useState<{symbol:Coin;candles:DailyCandle[]}|null>(null);
  const [status,setStatus]=useState("Loading daily history…");
  const [revision,retry]=useState(0);
  const coin=COINS.find(c=>c.symbol===symbol)!;
  useEffect(()=>{
    const controller=new AbortController();let alive=true;
    fetch("/api/crypto-daily?symbol="+symbol,{signal:controller.signal,cache:"no-store"}).then(async r=>{
      if(!r.ok)throw Error("Market data unavailable");
      const data=await r.json();
      if(data.symbol!==symbol||data.interval!=="1d"||data.source!=="CoinLore"||data.currency!=="USD"||!Array.isArray(data.candles)||data.candles.length<2)throw Error("Unexpected data");
      if(alive){setSnapshot(data);setStatus("Daily data available");}
    }).catch(()=>{if(alive){setSnapshot(null);setStatus("Daily chart unavailable — try again or open TradingView");}});
    return()=>{alive=false;controller.abort();};
  },[symbol,revision]);
  const active=snapshot?.symbol===symbol?snapshot:null;
  return <section className="as-panel mt-6 p-4 sm:p-6" aria-label="Cryptocurrency charts">
    <div className="flex flex-wrap gap-2" aria-label="Select cryptocurrency">
      {COINS.map(c=><button key={c.symbol} type="button" aria-pressed={c.symbol===symbol} className={"as-button "+(c.symbol===symbol?"as-button--primary":"as-button--quiet")} onClick={()=>{if(c.symbol!==symbol){setSnapshot(null);setStatus("Loading daily history…");setSymbol(c.symbol);}}}>{c.name}</button>)}
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-bold">{coin.name} / USD</h2>
      <a href={"https://www.tradingview.com/symbols/"+symbol+"USDT/"} target="_blank" rel="noopener noreferrer" className="as-link text-sm">Open intraday chart on TradingView</a>
    </div>
    <p role="status" className="mt-3 text-sm text-ui-muted">{status}</p>
    {active?<><p className="mt-2 text-2xl font-bold">${active.candles.at(-1)!.close.toLocaleString("en-US",{maximumFractionDigits:8})}</p><p className="text-xs text-ui-muted">Last completed daily candle · {new Date(active.candles.at(-1)!.time*1000).toISOString().slice(0,10)} UTC</p><CryptoDailyChart key={symbol} candles={active.candles} title={coin.name+" / USD"}/></>:<button type="button" className="as-button mt-4" onClick={()=>{setStatus("Loading daily history…");retry(x=>x+1);}}>Retry daily chart</button>}
    <p className="mt-3 text-xs text-ui-muted">Daily USD data provided by <a className="as-link" href="https://www.coinlore.com/cryptocurrency-data-api" target="_blank" rel="noopener noreferrer">CoinLore</a>. Not real-time or 15-minute candles. Intraday charts open on TradingView. No data from this display is used for signal generation.</p>
  </section>;
}
