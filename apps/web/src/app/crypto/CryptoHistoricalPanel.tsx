"use client";
import {useState,useEffect} from "react";
import {COINS,type Coin} from "./cryptoDaily";
import {historicalTrades,validateHistory,type History,type HistoricalTrade} from "./cryptoHistorical";
import CryptoDailyChart from "./CryptoDailyChart";
const date=(t:number)=>new Date(t*1000).toISOString().slice(0,10);
const price=(v:number)=>v.toLocaleString("en-US",{maximumFractionDigits:8});
export default function CryptoHistoricalPanel(){
  const [enabled,setEnabled]=useState(false);
  const [history,setHistory]=useState<History|null>(null);
  const [status,setStatus]=useState("Not loaded");
  const [coin,setCoin]=useState<Coin>("BTC");
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(!enabled)return;
    let alive=true;const ctrl=new AbortController();
    (async()=>{try{
      const pairs=await Promise.all(COINS.map(async c=>{const r=await fetch("/api/crypto-daily?symbol="+c.symbol,{signal:ctrl.signal,cache:"no-store"});if(!r.ok)throw Error("Feed unavailable");return [c.symbol,validateHistory(await r.json(),c.symbol,Date.now()/1000)] as const;}));
      const h=Object.fromEntries(pairs) as History;
      // Verify common history before rendering anything.
      for(const c of COINS)historicalTrades(h,c.symbol);
      if(alive){setHistory(h);setStatus("Historical replay loaded");}
    }catch{if(alive){setHistory(null);setStatus("Historical replay unavailable. No results displayed.");}}})();
    return()=>{alive=false;ctrl.abort();};
  },[enabled,attempt]);
  let trades:HistoricalTrade[]=[];
  if(history)trades=historicalTrades(history,coin);
  const last=trades.at(-1);
  return <section aria-labelledby="crypto-history-title" className="as-panel mt-6 p-5 sm:p-7">
    <p className="as-pill as-pill--amber">EXPERIMENTAL HISTORICAL REPLAY</p>
    <h2 id="crypto-history-title" className="mt-3 text-xl font-bold">Historical indicator research</h2>
    <p className="mt-2 text-sm text-ui-muted">Retrospective daily USD simulations, not live signals or trade recommendations. The strategy failed the release criteria. All shown positions are simulated and closed. No exchange fills, funding or borrowing costs are verified.</p>
    {!enabled?<button type="button" className="as-button as-button--quiet mt-4" onClick={()=>{setStatus("Loading five daily histories…");setEnabled(true);}}>Load historical indicator replay</button>:<>
      <div className="mt-4 flex flex-wrap gap-2">{COINS.map(c=><button key={c.symbol} type="button" aria-pressed={coin===c.symbol} className={"as-button "+(coin===c.symbol?"as-button--primary":"as-button--quiet")} onClick={()=>setCoin(c.symbol)}>{c.symbol} history</button>)}</div>
      <p role="status" className="mt-3 text-sm text-ui-muted">{status}</p>
      {history?<><CryptoDailyChart key={coin} candles={history[coin]} trades={trades} title={coin+" / USD — Historical indicator replay"}/>
      <p className="mt-3 text-sm">{trades.length} completed simulated trades · {trades.filter(t=>t.side==="BUY").length} BUY · {trades.filter(t=>t.side==="SELL").length} SELL</p>
      {last?<div className="as-inset mt-4 rounded-lg p-4"><h3 className="font-semibold">Last closed historical example — {last.side}</h3><p className="text-xs text-ui-muted">Entry {date(last.entryTime)} · Closed {date(last.exitTime)} · {last.reason} · Not a current signal</p><dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Simulated entry",last.entry],["Historical stop",last.stop],["Historical target",last.target],["Simulated exit",last.exit]].map(([label,v])=><div key={label}><dt className="text-xs text-ui-muted">{label}</dt><dd className="font-semibold">${price(Number(v))}</dd></div>)}</dl><p className="mt-2 text-xs text-ui-muted">Net simulated return at 20 bps cost: {last.netPct.toFixed(2)}%</p></div>:<p className="mt-3 text-sm text-ui-muted">No completed historical setups for this coin.</p>}</>:<button type="button" className="as-button as-button--quiet mt-3" onClick={()=>{setHistory(null);setStatus("Loading five daily histories…");setAttempt(v=>v+1);}}>Retry historical replay</button>}
      <button type="button" className="as-link mt-3 text-sm" onClick={()=>{setEnabled(false);setHistory(null);setStatus("Not loaded");}}>Close historical replay</button>
    </>}
  </section>;
}
