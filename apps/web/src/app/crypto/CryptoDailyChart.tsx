"use client";
import {useEffect,useRef,useState,useId} from "react";
import {createChart,CandlestickSeries,ColorType,createSeriesMarkers,type UTCTimestamp} from "lightweight-charts";
import type {DailyCandle} from "./cryptoDaily";
import type {HistoricalTrade} from "./cryptoHistorical";
import {CROSSOVER_MIN_DAYS, type DailyCrossover} from "./strategyComparison";
type ChartProps={candles:DailyCandle[];trades?:HistoricalTrade[];crossovers?:DailyCrossover[];title?:string};
function ChartCanvas({candles,trades,crossovers,expanded=false}:ChartProps&{expanded?:boolean}){
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!host.current)return;
    const chart=createChart(host.current,{autoSize:true,layout:{background:{type:ColorType.Solid,color:"#101827"},textColor:"#cbd5e1",attributionLogo:true},grid:{vertLines:{color:"#243044"},horzLines:{color:"#243044"}},timeScale:{timeVisible:false},handleScale:{pinch:true,mouseWheel:true},handleScroll:{horzTouchDrag:true,vertTouchDrag:false}});
    const series=chart.addSeries(CandlestickSeries,{upColor:"#16a34a",downColor:"#ef4444",wickUpColor:"#16a34a",wickDownColor:"#ef4444",borderVisible:false});
    series.setData(candles.map(b=>({time:b.time as UTCTimestamp,open:b.open,high:b.high,low:b.low,close:b.close})));
    const events = crossovers ?? trades?.map(trade => ({time: trade.entryTime, side: trade.side}));
    if (events?.length) createSeriesMarkers(series, events.map(event => ({
      time: event.time as UTCTimestamp,
      position: event.side === "BUY" ? "belowBar" : "aboveBar",
      color: event.side === "BUY" ? "#16a34a" : "#ef4444",
      shape: event.side === "BUY" ? "arrowUp" : "arrowDown",
      text: crossovers ? event.side : "Historical " + event.side,
    })));
    chart.timeScale().fitContent();return()=>chart.remove();
  },[candles,trades,crossovers]);
  return <div ref={host} aria-label={crossovers?"Daily BUY and SELL crossover chart":trades?"Historical simulated indicator candlestick chart":"Interactive daily USD candlestick chart"} role="group" className={expanded?"h-full min-h-0 w-full overflow-hidden":"mt-4 h-[360px] w-full overflow-hidden rounded-lg sm:h-[460px]"}/>;
}

const fmt=(n:number)=>n.toLocaleString("en-US",{maximumFractionDigits:8});
const utcDate = (time: number) => new Date(time * 1000).toISOString().slice(0, 10);

export function DailyCrossoverStatus({candles, crossovers}: {candles: DailyCandle[]; crossovers: DailyCrossover[]}) {
  if (candles.length < CROSSOVER_MIN_DAYS) {
    return <>Need {CROSSOVER_MIN_DAYS} completed daily candles to confirm a crossover. {candles.length} available.</>;
  }
  const latest = crossovers.at(-1);
  if (!latest) return <>No crossover in the available daily history.</>;

  const lastBar = candles[candles.length - 1];
  return <>
    <p>Last confirmed crossover <strong className={"as-pill " + (latest.side === "BUY" ? "as-pill--green" : "as-pill--red")}>{latest.side}</strong> · {utcDate(latest.time)} UTC · close ${fmt(latest.close)}</p>
    {latest.time !== lastBar.time && <p className="mt-1">No new crossover on {utcDate(lastBar.time)} UTC.</p>}
  </>;
}

export default function CryptoDailyChart({candles,trades,crossovers,title="Cryptocurrency chart"}:ChartProps){
  const dialog=useRef<HTMLDialogElement>(null),opener=useRef<HTMLButtonElement>(null),closeButton=useRef<HTMLButtonElement>(null);
  const titleId=useId();
  const [expanded,setExpanded]=useState(false);
  const previousOverflow=useRef<string|null>(null);
  const last=trades?.at(-1);
  function unlockScroll(){
    if(previousOverflow.current!==null){
      document.body.style.overflow=previousOverflow.current;
      previousOverflow.current=null;
    }
  }
  useEffect(()=>{
    if(expanded)closeButton.current?.focus();
  },[expanded]);
  useEffect(()=>()=>{if(previousOverflow.current!==null){document.body.style.overflow=previousOverflow.current;previousOverflow.current=null;}},[]);
  function open(){
    const node=dialog.current;if(!node||node.open)return;
    // A native top-layer dialog works even when the mobile browser disallows the Fullscreen API.
    node.showModal();
    previousOverflow.current=document.body.style.overflow;
    document.body.style.overflow="hidden";
    setExpanded(true);
  }
  function close(){
    unlockScroll();
    dialog.current?.close();
    setExpanded(false);
    opener.current?.focus();
  }
  function onClose(){
    if(dialog.current?.open)return;
    unlockScroll();
    setExpanded(false);
    opener.current?.focus();
  }
  return <>
    <div className="mt-4 flex justify-end">
      <button ref={opener} type="button" className="as-button as-button--quiet" aria-haspopup="dialog" aria-expanded={expanded} onClick={open}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg>
        Full screen
      </button>
    </div>
    <ChartCanvas candles={candles} trades={trades} crossovers={crossovers}/>
    <dialog ref={dialog} aria-labelledby={titleId} onClose={onClose} onCancel={e=>{e.preventDefault();close();}}
      className="fixed inset-0 m-0 max-h-none max-w-none border-0 bg-[#101827] p-0 text-[#e2e8f0] backdrop:bg-black/80"
      style={{width:"100vw",height:"100dvh"}}>
      {expanded&&<div className="flex h-full min-h-0 flex-col overflow-hidden" style={{paddingTop:"env(safe-area-inset-top)",paddingRight:"env(safe-area-inset-right)",paddingBottom:"env(safe-area-inset-bottom)",paddingLeft:"env(safe-area-inset-left)"}}>
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-700 p-3">
          <div><h2 id={titleId} className="text-sm font-bold sm:text-lg">{title}</h2><p className="text-xs text-slate-300">{crossovers?"Daily BUY / SELL · 20/50 moving-average crossovers":trades?"Historical simulated trades only · Daily USD":"Daily USD · CoinLore · Not real-time"}</p></div>
          <button ref={closeButton} type="button" className="as-button" onClick={close}>Exit full screen</button>
        </header>
        {crossovers && <div role="status" className="shrink-0 border-b border-slate-700 px-3 py-2 text-sm">
          <DailyCrossoverStatus candles={candles} crossovers={crossovers}/>
        </div>}
        {trades&&<div className="shrink-0 border-b border-slate-700 px-3 py-2 text-xs text-slate-200">
          {last?<><p className="font-semibold">Last closed simulation · {last.side} · {new Date(last.exitTime*1000).toISOString().slice(0,10)} UTC</p>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1"><span>Entry ${fmt(last.entry)}</span><span>Stop ${fmt(last.stop)}</span><span>Target ${fmt(last.target)}</span><span>Exit ${fmt(last.exit)}</span></div></>:<p>No completed historical trades.</p>}
          <p className="mt-1 text-slate-400">Not a current trading signal.</p>
        </div>}
        <div className="relative min-h-0 flex-1"><ChartCanvas candles={candles} trades={trades} crossovers={crossovers} expanded/></div>
      </div>}
    </dialog>
  </>;
}
