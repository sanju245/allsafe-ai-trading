"use client";
import {useEffect,useMemo,useState} from "react";
import {COINS,type Coin} from "./cryptoDaily";
import StrategyComparisonPanel from "./StrategyComparisonPanel";
import CryptoDailyChart from "./CryptoDailyChart";
import {useAuth} from "@/components/auth/AuthProvider";
import {historicalTrades,validateHistory,type History} from "./cryptoHistorical";
const fmt=(v:number)=>v.toLocaleString("en-US",{maximumFractionDigits:8});
const date=(t:number)=>new Date(t*1000).toISOString().slice(0,10);
export default function CryptoPublicChart(){
  const {session,signOut}=useAuth();
  const token=session?.access_token;
  const [symbol,setSymbol]=useState<Coin>("BTC");
  const [history,setHistory]=useState<Partial<History>>({});
  const [loading,setLoading]=useState(true);
  const [revision,retry]=useState(0);
  const [show,setShow]=useState(true);
  const [issues,setIssues]=useState<Partial<Record<Coin,string>>>({});
  const coin=COINS.find(c=>c.symbol===symbol)!;
  useEffect(()=>{
    if(!token)return;
    let alive=true;let controller:AbortController|null=null;let running=false;
    async function refresh(){
      if(running||!alive)return;
      running=true;controller=new AbortController();
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(85000)]),now=Date.now()/1000;
      const results=await Promise.allSettled(COINS.map(async c=>{
        const r=await fetch("/api/crypto-daily?symbol="+c.symbol,{signal,cache:"no-store",headers:{Authorization:"Bearer "+token}});
        if(r.status===401||r.status===403){if(alive)void signOut();throw Error("Customer access denied");}
        if(!r.ok)throw Error(r.status===503?"Data or account service unavailable (503)":"Data request failed ("+r.status+")");
        return [c.symbol,validateHistory(await r.json(),c.symbol,now,2)] as const;
      }));
      if(alive){
        const next=Object.fromEntries(results.flatMap(r=>r.status==="fulfilled"?[r.value]:[])) as Partial<History>;
        setHistory(prev=>JSON.stringify(prev)===JSON.stringify(next)?prev:next);
        setIssues(Object.fromEntries(results.flatMap((r,i)=>r.status==="rejected"?[[COINS[i].symbol,r.reason instanceof Error?r.reason.message:"Data unavailable"]]:[])));
        setLoading(false);
      }
      running=false;
    }
    void refresh();
    const timer=window.setInterval(()=>void refresh(),300000);
    const onVisible=()=>{if(document.visibilityState==="visible")void refresh();};
    document.addEventListener("visibilitychange",onVisible);
    return()=>{alive=false;controller?.abort();window.clearInterval(timer);document.removeEventListener("visibilitychange",onVisible);};
  },[revision,token,signOut]);
  const candles=history[symbol];
  const missing=COINS.filter(c=>!history[c.symbol]||history[c.symbol]!.length<=60);
  const result=useMemo(()=>{
    if(!COINS.every(c=>history[c.symbol]&&history[c.symbol]!.length>60))return null;
    try{return historicalTrades(history as History,symbol);}catch{return null;}
  },[history,symbol]);
  const last=result?.at(-1);
  const overlayReturn = result?.reduce((balance, trade) => balance * (1 + trade.netPct / 100), 1);
  const overlay=show&&result!==null?result:undefined;
  return <section className="as-panel mt-6 p-4 sm:p-6" aria-label="Cryptocurrency charts">
    <div className="flex flex-wrap gap-2" aria-label="Select cryptocurrency">
      {COINS.map(c=><button key={c.symbol} type="button" aria-pressed={c.symbol===symbol} className={"as-button "+(c.symbol===symbol?"as-button--primary":"as-button--quiet")} onClick={()=>setSymbol(c.symbol)}>{c.name}</button>)}
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-bold">{coin.name} / USD</h2>
      <a href={"https://www.tradingview.com/symbols/"+symbol+"USDT/"} target="_blank" rel="noopener noreferrer" className="as-link text-sm">Open intraday chart on TradingView</a>
    </div>
    <p role="status" className="mt-3 text-sm text-ui-muted">{loading?"Loading daily history…":candles?"Daily data available":"Daily chart unavailable — try again or open TradingView"}</p>
    {candles?<><p className="mt-2 text-2xl font-bold">${fmt(candles.at(-1)!.close)}</p><p className="text-xs text-ui-muted">Last completed daily candle · {date(candles.at(-1)!.time)} UTC</p>
      <div className="mt-4 rounded-lg border border-amber-600/50 p-3">
        <p className="font-semibold text-sm">Experimental historical BUY / SELL indicators</p>
        <p className="mt-1 text-xs text-ui-muted">Closed simulations only. Strategy failed release criteria. These are not live signals or trading recommendations.</p>
        <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> Show historical BUY/SELL markers</label>
        {result===null?<p className="mt-2 text-sm" role="status">Historical markers unavailable — {missing.length?missing.map(c=>c.symbol+(issues[c.symbol]?" ("+issues[c.symbol]+")":" (insufficient history)")).join(", "):"daily histories could not be aligned"}. Five valid coin histories are required.</p>:<p className="mt-2 text-sm" role="status">{result.length} completed simulated trades · {result.filter(t=>t.side==="BUY").length} BUY · {result.filter(t=>t.side==="SELL").length} SELL</p>}
        {last && result && overlayReturn !== undefined && <p className="mt-1 text-xs text-ui-muted">Compounded return on closed marker trades: {((overlayReturn - 1) * 100).toFixed(2)}% after modeled costs · {date(result[0].entryTime)} to {date(last.exitTime)} UTC.</p>}
      </div>
      {result===null&&<button type="button" className="as-button as-button--quiet mt-3" onClick={()=>{setLoading(true);retry(x=>x+1);}}>Retry all indicator data</button>}
      <CryptoDailyChart key={symbol} candles={candles} trades={overlay} title={coin.name+" / USD"}/>
      {show&&result&&result.length>0&&<section className="as-inset my-4 rounded-lg p-4" aria-label="Historical BUY and SELL trades"><h3 className="font-semibold">Recent historical BUY/SELL markers</h3><p className="mt-1 text-xs text-ui-muted">Closed simulated trades only. Dates and prices are historical, not active recommendations.</p><div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Entry date (UTC)","Side","Entry","Stop","Target","Net return"].map(h=><th key={h} scope="col" className="p-2">{h}</th>)}</tr></thead><tbody>{result.slice(-12).reverse().map(t=><tr key={t.entryTime} className="border-t border-ui-line"><td className="p-2">{date(t.entryTime)}</td><td className={"p-2 font-bold "+(t.side==="BUY"?"text-ui-green":"text-ui-red")}>{t.side}</td><td className="p-2">${fmt(t.entry)}</td><td className="p-2">${fmt(t.stop)}</td><td className="p-2">${fmt(t.target)}</td><td className="p-2">{t.netPct.toFixed(2)}%</td></tr>)}</tbody></table></div></section>}
      <StrategyComparisonPanel coin={symbol} candles={candles}/>
      {show&&last?<div className="as-inset mt-4 rounded-lg p-4"><h3 className="font-semibold">Last closed historical example — {last.side}</h3><p className="text-xs text-ui-muted">Entry {date(last.entryTime)} · Closed {date(last.exitTime)} · {last.reason} · Not a current signal</p><dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Simulated entry",last.entry],["Historical stop",last.stop],["Historical target",last.target],["Simulated exit",last.exit]].map(([label,v])=><div key={label}><dt className="text-xs text-ui-muted">{label}</dt><dd className="font-semibold">${fmt(Number(v))}</dd></div>)}</dl><p className="mt-2 text-xs text-ui-muted">Net simulated return at 20 bps cost: {last.netPct.toFixed(2)}%</p></div>:null}
      {show&&result?.length===0?<p className="mt-3 text-sm text-ui-muted">No completed historical setups for this coin.</p>:null}
    </>:!loading?<button type="button" className="as-button mt-4" onClick={()=>{setLoading(true);retry(x=>x+1);}}>Retry daily chart</button>:null}
    <p className="mt-3 text-xs text-ui-muted">Daily USD data provided by <a className="as-link" href="https://www.coinlore.com/cryptocurrency-data-api" target="_blank" rel="noopener noreferrer">CoinLore</a>. Not real-time or 15-minute candles. No exchange fills, funding or borrowing costs verified. No live trading signals.</p>
  </section>;
}
