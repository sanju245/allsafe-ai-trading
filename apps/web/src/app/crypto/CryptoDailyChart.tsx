"use client";
import {useEffect,useRef} from "react";
import {createChart,CandlestickSeries,ColorType,createSeriesMarkers,type UTCTimestamp} from "lightweight-charts";
import type {DailyCandle} from "./cryptoDaily";
import type {HistoricalTrade} from "./cryptoHistorical";
export default function CryptoDailyChart({candles,trades}:{candles:DailyCandle[];trades?:HistoricalTrade[]}){
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!host.current)return;
    const chart=createChart(host.current,{autoSize:true,layout:{background:{type:ColorType.Solid,color:"#101827"},textColor:"#cbd5e1",attributionLogo:true},grid:{vertLines:{color:"#243044"},horzLines:{color:"#243044"}},timeScale:{timeVisible:false},handleScale:{pinch:true,mouseWheel:true},handleScroll:{horzTouchDrag:true,vertTouchDrag:false}});
    const series=chart.addSeries(CandlestickSeries,{upColor:"#16a34a",downColor:"#ef4444",wickUpColor:"#16a34a",wickDownColor:"#ef4444",borderVisible:false});
    series.setData(candles.map(b=>({time:b.time as UTCTimestamp,open:b.open,high:b.high,low:b.low,close:b.close})));
    if(trades?.length)createSeriesMarkers(series,trades.map(t=>({time:t.entryTime as UTCTimestamp,position:t.side==="BUY"?"belowBar" as const:"aboveBar" as const,color:t.side==="BUY"?"#16a34a":"#ef4444",shape:t.side==="BUY"?"arrowUp" as const:"arrowDown" as const,text:"Historical "+t.side})));
    chart.timeScale().fitContent();return()=>chart.remove();
  },[candles,trades]);
  return <div ref={host} aria-label={trades?"Historical simulated indicator candlestick chart":"Interactive daily USD candlestick chart"} role="img" className="mt-4 h-[360px] w-full overflow-hidden rounded-lg sm:h-[460px]"/>;
}
