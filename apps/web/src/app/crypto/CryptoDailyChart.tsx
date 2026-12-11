"use client";
import {useEffect,useRef,useState,useId} from "react";
import {createChart,CandlestickSeries,ColorType,createSeriesMarkers,LineStyle,type AutoscaleInfo,type IChartApi,type ISeriesApi,type IPriceLine,type UTCTimestamp} from "lightweight-charts";
import type {DailyCandle} from "./cryptoDaily";
import type {HistoricalTrade} from "./cryptoHistorical";
type ChartProps={candles:DailyCandle[];trades?:HistoricalTrade[];title?:string};
function ChartCanvas({candles,trades,expanded=false}:ChartProps&{expanded?:boolean}){
  const host=useRef<HTMLDivElement>(null);
  const api=useRef<IChartApi|null>(null);
  const seriesRef=useRef<ISeriesApi<"Candlestick">|null>(null);
  const lines=useRef<IPriceLine[]>([]);
  const [selected,setSelected]=useState<HistoricalTrade|null>(null);
  const buy=trades?.filter(t=>t.side==="BUY").at(-1),sell=trades?.filter(t=>t.side==="SELL").at(-1);
  function focusTrade(t:HistoricalTrade){
    const i=candles.findIndex(b=>b.time===t.entryTime),series=seriesRef.current,chart=api.current;
    if(i<0||!series||!chart)return;
    for(const line of lines.current)series.removePriceLine(line);
    const levels=[{price:t.entry,color:"#38bdf8",title:"Historical "+t.side+" entry"},{price:t.stop,color:"#f87171",title:"Historical SL"},{price:t.target,color:"#34d399",title:"Historical target"}];
    lines.current=levels.map(level=>series.createPriceLine({...level,lineWidth:2,lineStyle:LineStyle.Solid,axisLabelVisible:true,lineVisible:true}));
    // Price lines are not guaranteed to participate in the library's default autoscale.
    series.applyOptions({autoscaleInfoProvider:(base:()=>AutoscaleInfo|null)=>{const info=base();if(!info)return info;return {...info,priceRange:{minValue:Math.min(info.priceRange.minValue,...levels.map(l=>l.price)),maxValue:Math.max(info.priceRange.maxValue,...levels.map(l=>l.price))}};}});
    chart.priceScale("right").applyOptions({autoScale:true});
    chart.timeScale().setVisibleLogicalRange({from:Math.max(-1,i-18),to:Math.min(candles.length+1,i+18)});
    setSelected(t);
  }
  function allHistory(){
    const series=seriesRef.current;
    if(series){for(const line of lines.current)series.removePriceLine(line);lines.current=[];series.applyOptions({autoscaleInfoProvider:(base:()=>AutoscaleInfo|null)=>base()});}
    setSelected(null);api.current?.timeScale().fitContent();
  }
  useEffect(()=>{
    if(!host.current)return;
    const chart=createChart(host.current,{autoSize:true,localization:{locale:"en-US"},layout:{background:{type:ColorType.Solid,color:"#101827"},textColor:"#cbd5e1",attributionLogo:true},grid:{vertLines:{color:"#243044"},horzLines:{color:"#243044"}},timeScale:{timeVisible:false},handleScale:{pinch:true,mouseWheel:true},handleScroll:{horzTouchDrag:true,vertTouchDrag:false}});
    const series=chart.addSeries(CandlestickSeries,{upColor:"#16a34a",downColor:"#ef4444",wickUpColor:"#16a34a",wickDownColor:"#ef4444",borderVisible:false});
    series.setData(candles.map(b=>({time:b.time as UTCTimestamp,open:b.open,high:b.high,low:b.low,close:b.close})));
    if(trades?.length)createSeriesMarkers(series,trades.map(t=>({time:t.entryTime as UTCTimestamp,position:t.side==="BUY"?"belowBar" as const:"aboveBar" as const,color:t.side==="BUY"?"#16a34a":"#ef4444",shape:t.side==="BUY"?"arrowUp" as const:"arrowDown" as const,text:"Historical "+t.side})));
    api.current=chart;seriesRef.current=series;lines.current=[];
    chart.timeScale().fitContent();
    if(trades?.length)focusTrade(trades[trades.length-1]);else setSelected(null);
    return()=>{api.current=null;seriesRef.current=null;lines.current=[];chart.remove();};
  },[candles,trades]);
  return <div className={expanded?"flex h-full min-h-0 flex-col":"w-full"}>
    {trades&&<div className="flex shrink-0 flex-wrap items-center gap-2 p-2 text-xs"><span className="font-medium">Historical marker navigation</span><button type="button" className="as-button as-button--quiet" disabled={!buy} onClick={()=>buy&&focusTrade(buy)}>Last BUY</button><button type="button" className="as-button as-button--quiet" disabled={!sell} onClick={()=>sell&&focusTrade(sell)}>Last SELL</button><button type="button" className="as-button as-button--quiet" onClick={allHistory}>All history</button></div>}
    {selected&&trades&&<section aria-label="Selected historical trade levels" className="shrink-0 border-b border-slate-700 px-2 py-2 text-xs">
      <p className="font-semibold">Historical {selected.side} · {new Date(selected.entryTime*1000).toISOString().slice(0,10)} UTC · Closed simulation</p>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1"><span style={{color:"#38bdf8"}}>Entry ${fmt(selected.entry)}</span><span style={{color:"#f87171"}}>Stop-loss ${fmt(selected.stop)}</span><span style={{color:"#34d399"}}>Target ${fmt(selected.target)}</span></div>
      <p className="mt-1 text-ui-muted">Historical price levels, not a current trade. Select All history to clear the levels.</p>
    </section>}
    <div ref={host} aria-label={trades?"Historical simulated indicator candlestick chart":"Interactive daily USD candlestick chart"} role="img" className={expanded?"flex-1 min-h-0 w-full overflow-hidden":"mt-4 h-[360px] w-full overflow-hidden rounded-lg sm:h-[460px]"}/></div>;
}

const fmt=(n:number)=>n.toLocaleString("en-US",{maximumFractionDigits:8});
export default function CryptoDailyChart({candles,trades,title="Cryptocurrency chart"}:ChartProps){
  const dialog=useRef<HTMLDialogElement>(null),opener=useRef<HTMLButtonElement>(null),closeButton=useRef<HTMLButtonElement>(null);
  const titleId=useId();
  const [expanded,setExpanded]=useState(false);
  const previousOverflow=useRef<string|null>(null);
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
    <ChartCanvas candles={candles} trades={trades}/>
    <dialog ref={dialog} aria-labelledby={titleId} onClose={onClose} onCancel={e=>{e.preventDefault();close();}}
      className="fixed inset-0 m-0 max-h-none max-w-none border-0 bg-[#101827] p-0 text-[#e2e8f0] backdrop:bg-black/80"
      style={{width:"100vw",height:"100dvh"}}>
      {expanded&&<div className="flex h-full min-h-0 flex-col overflow-hidden" style={{paddingTop:"env(safe-area-inset-top)",paddingRight:"env(safe-area-inset-right)",paddingBottom:"env(safe-area-inset-bottom)",paddingLeft:"env(safe-area-inset-left)"}}>
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-700 p-3">
          <div><h2 id={titleId} className="text-sm font-bold sm:text-lg">{title}</h2><p className="text-xs text-slate-300">{trades?"Historical simulated trades only · Daily USD":"Daily USD · CoinLore · Not real-time"}</p></div>
          <button ref={closeButton} type="button" className="as-button as-button--quiet" onClick={close}>Exit full screen</button>
        </header>
        {trades&&<div className="shrink-0 border-b border-slate-700 px-3 py-2 text-xs text-slate-200">
          <p className="mt-1 text-slate-400">Not a current trading signal.</p>
        </div>}
        <div className="relative min-h-0 flex-1"><ChartCanvas candles={candles} trades={trades} expanded/></div>
      </div>}
    </dialog>
  </>;
}
