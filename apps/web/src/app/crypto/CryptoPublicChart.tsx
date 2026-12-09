"use client";
import {useEffect,useState,useMemo} from "react";
import {COINS,type Coin,type DailyCandle} from "./cryptoDaily";
import CryptoDailyChart from "./CryptoDailyChart";
import {validateHistory,historicalTrades,type History,type HistoricalTrade} from "./cryptoHistorical";
export default function CryptoPublicChart(){
  const [symbol,setSymbol]=useState<Coin>("BTC");
  const [snapshot,setSnapshot]=useState<{symbol:Coin;candles:DailyCandle[]}|null>(null);
  const [status,setStatus]=useState("Loading daily history…");
  const [revision,retry]=useState(0);
  const [showHistory,setShowHistory]=useState(true);
  const [context,setContext]=useState<History|null>(null);
  const [historyStatus,setHistoryStatus]=useState("Loading historical BUY/SELL markers…");
  const [historyRevision,retryHistory]=useState(0);
  const coin=COINS.find(c=>c.symbol===symbol)!;
  useEffect(()=>{
    let alive=true;let controller:AbortController|null=null;let running=false;
    async function refresh(){
      if(running||!alive)return;
      running=true;controller=new AbortController();
      try{
        const r=await fetch("/api/crypto-daily?symbol="+symbol,{signal:controller.signal,cache:"no-store"});
        if(!r.ok)throw Error("Market data unavailable");
        const candles=validateHistory(await r.json(),symbol,Date.now()/1000,2);
        if(alive){setSnapshot(prev=>prev?.symbol===symbol&&prev.candles.length===candles.length&&prev.candles.every((b,i)=>b.time===candles[i].time&&b.open===candles[i].open&&b.high===candles[i].high&&b.low===candles[i].low&&b.close===candles[i].close&&b.volume===candles[i].volume)?prev:{symbol,candles});setStatus("Daily data available");}
      }catch{if(alive){setSnapshot(null);setStatus("Daily chart unavailable — try again or open TradingView");}}
      finally{running=false;}
    }
    void refresh();
    const timer=window.setInterval(()=>void refresh(),300000);
    const onVisible=()=>{if(document.visibilityState==="visible")void refresh();};
    document.addEventListener("visibilitychange",onVisible);
    return()=>{alive=false;controller?.abort();window.clearInterval(timer);document.removeEventListener("visibilitychange",onVisible);};
  },[symbol,revision]);
  const active=snapshot?.symbol===symbol?snapshot:null;
  useEffect(()=>{
    if(!showHistory)return;
    let alive=true,running=false;let controller:AbortController|null=null;
    async function refresh(){
      if(!alive||running)return;
      running=true;controller=new AbortController();
      try{
        const entries=await Promise.all(COINS.map(async c=>{
          const r=await fetch("/api/crypto-daily?symbol="+c.symbol,{signal:controller!.signal,cache:"no-store"});
          if(!r.ok)throw Error("Historical context unavailable");
          return [c.symbol,validateHistory(await r.json(),c.symbol,Date.now()/1000)] as const;
        }));
        const data=Object.fromEntries(entries) as History;
        for(const c of COINS)historicalTrades(data,c.symbol);
        if(alive){setContext(data);setHistoryStatus("Historical BUY/SELL markers loaded");}
      }catch{if(alive){setContext(null);setHistoryStatus("Historical markers unavailable — retry. Daily chart can still work.");}}
      finally{running=false;}
    }
    void refresh();
    const timer=window.setInterval(()=>void refresh(),300000);
    const onVisible=()=>{if(document.visibilityState==="visible")void refresh();};
    document.addEventListener("visibilitychange",onVisible);
    return()=>{alive=false;controller?.abort();window.clearInterval(timer);document.removeEventListener("visibilitychange",onVisible);};
  },[showHistory,historyRevision]);
  // Do not combine candles from different snapshots. When data differs, withhold the overlay.
  const trades=useMemo<HistoricalTrade[]|undefined>(()=>{
    if(!showHistory||!context||!active)return undefined;
    const bars=context[symbol];
    if(bars.length!==active.candles.length||!bars.every((b,i)=>{
      const a=active.candles[i];return a.time===b.time&&a.open===b.open&&a.high===b.high&&a.low===b.low&&a.close===b.close&&a.volume===b.volume;
    }))return undefined;
    return historicalTrades(context,symbol);
  },[showHistory,context,active,symbol]);
  const last=trades?.at(-1);
  const price=(v:number)=>v.toLocaleString("en-US",{maximumFractionDigits:8});
  return <section className="as-panel mt-6 p-4 sm:p-6" aria-label="Cryptocurrency charts">
    <div className="flex flex-wrap gap-2" aria-label="Select cryptocurrency">
      {COINS.map(c=><button key={c.symbol} type="button" aria-pressed={c.symbol===symbol} className={"as-button "+(c.symbol===symbol?"as-button--primary":"as-button--quiet")} onClick={()=>{if(c.symbol!==symbol){setSnapshot(null);setStatus("Loading daily history…");setSymbol(c.symbol);}}}>{c.name}</button>)}
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-bold">{coin.name} / USD</h2>
      <a href={"https://www.tradingview.com/symbols/"+symbol+"USDT/"} target="_blank" rel="noopener noreferrer" className="as-link text-sm">Open intraday chart on TradingView</a>
    </div>
    <p role="status" className="mt-3 text-sm text-ui-muted">{status}</p>
    <div className="as-inset mt-4 rounded-lg p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="as-pill as-pill--amber">EXPERIMENTAL HISTORICAL REPLAY</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showHistory} onChange={e=>{setShowHistory(e.target.checked);setContext(null);setHistoryStatus("Loading historical BUY/SELL markers…");}}/>Show historical BUY/SELL</label>
      </div>
      <p className="mt-2 text-xs text-ui-muted">Markers are closed historical simulations, not current trading signals. The strategy has not passed the performance release criteria.</p>
      {showHistory&&<p role="status" className="mt-2 text-sm">{context&&!trades?"Waiting for matching daily chart data…":historyStatus}</p>}
      {showHistory&&!context&&historyStatus.startsWith("Historical markers unavailable")&&<button type="button" className="as-button as-button--quiet mt-2" onClick={()=>{setHistoryStatus("Loading historical BUY/SELL markers…");retryHistory(x=>x+1);}}>Retry historical markers</button>}
    </div>
    {active?<><p className="mt-2 text-2xl font-bold">${active.candles.at(-1)!.close.toLocaleString("en-US",{maximumFractionDigits:8})}</p><p className="text-xs text-ui-muted">Last completed daily candle · {new Date(active.candles.at(-1)!.time*1000).toISOString().slice(0,10)} UTC</p><CryptoDailyChart key={symbol} candles={active.candles} trades={trades} title={coin.name+" / USD"+(trades?" — Historical replay":"")}/></>:<button type="button" className="as-button mt-4" onClick={()=>{setStatus("Loading daily history…");retry(x=>x+1);}}>Retry daily chart</button>}
    {trades&&<div className="as-inset mt-4 rounded-lg p-4">
      <p className="text-sm font-semibold">{trades.length} completed simulated trades · {trades.filter(t=>t.side==="BUY").length} BUY · {trades.filter(t=>t.side==="SELL").length} SELL</p>
      {last?<><h3 className="mt-2 font-semibold">Last closed historical example — {last.side}</h3><p className="text-xs text-ui-muted">Entry {new Date(last.entryTime*1000).toISOString().slice(0,10)} UTC · Closed {new Date(last.exitTime*1000).toISOString().slice(0,10)} UTC · Not a current signal</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Simulated entry",last.entry],["Historical stop",last.stop],["Historical target",last.target],["Simulated exit",last.exit]].map(([label,v])=><div key={label}><dt className="text-xs text-ui-muted">{label}</dt><dd className="font-semibold">${price(Number(v))}</dd></div>)}</dl><p className="mt-2 text-xs text-ui-muted">Net simulated return at 20 bps: {last.netPct.toFixed(2)}%. Funding and borrowing costs are not included.</p></>:<p className="mt-2 text-sm">No closed historical setups for this coin.</p>}
    </div>}
    <p className="mt-3 text-xs text-ui-muted">Daily USD data provided by <a className="as-link" href="https://www.coinlore.com/cryptocurrency-data-api" target="_blank" rel="noopener noreferrer">CoinLore</a>. Not real-time or 15-minute candles. Intraday charts open on TradingView. Historical overlay is experimental. No live trading signals.</p>
  </section>;
}
