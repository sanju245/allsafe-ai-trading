"use client";
import {useEffect,useMemo,useState} from "react";
import {COINS,type Coin,type DailyCandle} from "./cryptoDaily";
import {CROSSOVER_MIN_DAYS,movingAverageCrossovers} from "./strategyComparison";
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
  const [history,setHistory]=useState<Partial<Record<Coin,DailyCandle[] | null>>>({});
  const [revision,retry]=useState(0);
  const [markers,setMarkers]=useState("daily");
  const show = markers === "historical";
  const coin=COINS.find(c=>c.symbol===symbol)!;
  useEffect(()=>{
    if(!token)return;
    let alive=true;let controller:AbortController|null=null;let running=false;
    async function refresh(){
      if(running||!alive)return;
      running=true;controller=new AbortController();
      const signal=controller.signal;
      await Promise.all(COINS.map(async ({symbol}) => {
        let candles: DailyCandle[] | null;
        try {
          const response = await fetch("/api/crypto-daily?symbol=" + symbol, {
            signal, cache: "no-store", headers: {Authorization: "Bearer " + token},
          });
          if (response.status === 401 || response.status === 403) {
            if (alive) void signOut();
            return;
          }
          if (!response.ok) throw Error("Daily history unavailable");
          candles = validateHistory(await response.json(), symbol, Date.now() / 1000, 2);
        } catch {
          candles = null;
        }
        if (alive) setHistory(prev => JSON.stringify(prev[symbol]) === JSON.stringify(candles)
          ? prev : {...prev, [symbol]: candles});
      }));
      running=false;
    }
    void refresh();
    const timer=window.setInterval(()=>void refresh(),300000);
    const onVisible=()=>{if(document.visibilityState==="visible")void refresh();};
    document.addEventListener("visibilitychange",onVisible);
    return()=>{alive=false;controller?.abort();window.clearInterval(timer);document.removeEventListener("visibilitychange",onVisible);};
  },[revision,token,signOut]);
  const candles=history[symbol];
  const loading = candles === undefined;
  const crossovers = useMemo(() => movingAverageCrossovers(candles ?? []), [candles]);
  const latest = crossovers.at(-1);
  const lastBar = candles?.at(-1);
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
    {lastBar && <><p className="mt-2 text-2xl font-bold">${fmt(lastBar.close)}</p><p className="text-xs text-ui-muted">Daily close · {date(lastBar.time)} UTC</p></>}
    <section aria-labelledby="crypto-signals" className="as-inset mt-4 rounded-lg p-4">
      <h3 id="crypto-signals" className="font-semibold">{symbol} daily BUY / SELL signal</h3>
      <p className="mt-1 text-xs text-ui-muted">BUY marks the 20-day moving average crossing above the 50-day average. SELL marks a spot exit when it crosses back to or below it. Each marker uses a completed daily candle.</p>
      <div role="status" className="mt-3 text-sm">
        {loading ? "Loading daily candles…" : !candles || !lastBar ? "Signal unavailable. Daily candles could not be verified." :
          candles.length < CROSSOVER_MIN_DAYS ? `Need ${CROSSOVER_MIN_DAYS} completed daily candles to confirm a crossover. ${candles.length} available.` :
          latest ? <>
            <p>Last confirmed crossover <strong className={"as-pill " + (latest.side === "BUY" ? "as-pill--green" : "as-pill--red")}>{latest.side}</strong> · {date(latest.time)} UTC · close ${fmt(latest.close)}</p>
            {latest.time !== lastBar.time && <p className="mt-1 text-ui-muted">No new crossover on {date(lastBar.time)} UTC.</p>}
          </> : "No crossover in the available daily history."}
      </div>
      {crossovers.length > 0 && <details className="mt-3 text-sm">
        <summary className="cursor-pointer">Crossover history ({crossovers.length})</summary>
        <ul className="mt-2 space-y-1">{crossovers.slice().reverse().map(event =>
          <li key={event.time}>{date(event.time)} UTC · <strong>{event.side}</strong> · close ${fmt(event.close)}</li>
        )}</ul>
      </details>}
    </section>
    {candles ? <>
      <label className="mt-4 flex flex-wrap items-center gap-2 text-sm">Chart markers
        <select value={markers} onChange={e => setMarkers(e.target.value)} className="as-input w-auto">
          <option value="daily">Daily BUY / SELL crossovers</option>
          <option value="historical">Historical simulated trades</option>
          <option value="none">None</option>
        </select>
      </label>
      {show && <div className="mt-4 rounded-lg border border-amber-600/50 p-3">
        <p className="font-semibold text-sm">Experimental historical BUY / SELL indicators</p>
        <p className="mt-1 text-xs text-ui-muted">Closed simulations only. Strategy failed release criteria. These are not live signals or trading recommendations.</p>
        {result===null?<p className="mt-2 text-sm" role="status">Historical markers unavailable — five aligned daily histories required.</p>:<p className="mt-2 text-sm" role="status">{result.length} completed simulated trades · {result.filter(t=>t.side==="BUY").length} BUY · {result.filter(t=>t.side==="SELL").length} SELL</p>}
        {last && result && overlayReturn !== undefined && <p className="mt-1 text-xs text-ui-muted">Compounded return on closed marker trades: {((overlayReturn - 1) * 100).toFixed(2)}% after modeled costs · {date(result[0].entryTime)} to {date(last.exitTime)} UTC.</p>}
      </div>}
      <CryptoDailyChart key={symbol} candles={candles} trades={overlay} crossovers={markers === "daily" ? crossovers : undefined} title={coin.name+" / USD"}/>
      <StrategyComparisonPanel coin={symbol} candles={candles}/>
      {show&&last?<div className="as-inset mt-4 rounded-lg p-4"><h3 className="font-semibold">Last closed historical example — {last.side}</h3><p className="text-xs text-ui-muted">Entry {date(last.entryTime)} · Closed {date(last.exitTime)} · {last.reason} · Not a current signal</p><dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Simulated entry",last.entry],["Historical stop",last.stop],["Historical target",last.target],["Simulated exit",last.exit]].map(([label,v])=><div key={label}><dt className="text-xs text-ui-muted">{label}</dt><dd className="font-semibold">${fmt(Number(v))}</dd></div>)}</dl><p className="mt-2 text-xs text-ui-muted">Net simulated return at 20 bps cost: {last.netPct.toFixed(2)}%</p></div>:null}
      {show&&result?.length===0?<p className="mt-3 text-sm text-ui-muted">No completed historical setups for this coin.</p>:null}
    </>:!loading?<button type="button" className="as-button mt-4" onClick={()=>{setHistory(prev => ({...prev, [symbol]: undefined}));retry(x=>x+1);}}>Retry daily chart</button>:null}
    <p className="mt-3 text-xs text-ui-muted">Daily USD data provided by <a className="as-link" href="https://www.coinlore.com/cryptocurrency-data-api" target="_blank" rel="noopener noreferrer">CoinLore</a>. Signals update after daily closes. Historical simulations use modeled fills and costs.</p>
  </section>;
}
