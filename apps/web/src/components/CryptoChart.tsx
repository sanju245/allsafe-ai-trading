"use client";
import { useEffect, useRef } from "react";
import { createChart, CandlestickSeries, ColorType, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import type { CryptoCandle } from "@/lib/cryptoMarket";

export default function CryptoChart({ candles }: { candles: CryptoCandle[] }) {
  const host=useRef<HTMLDivElement>(null);
  const api=useRef<IChartApi|null>(null);
  const series=useRef<ISeriesApi<"Candlestick">|null>(null);
  const fitted=useRef(false);
  useEffect(()=>{
    if(!host.current)return;
    const chart=createChart(host.current,{
      autoSize:true,
      layout:{background:{type:ColorType.Solid,color:"#101827"},textColor:"#cbd5e1",attributionLogo:true},
      grid:{vertLines:{color:"#243044"},horzLines:{color:"#243044"}},
      timeScale:{timeVisible:true,secondsVisible:false},
      localization:{locale:"en-US"},
      handleScale:{mouseWheel:true,pinch:true,axisPressedMouseMove:true},
      handleScroll:{mouseWheel:true,pressedMouseMove:true,horzTouchDrag:true,vertTouchDrag:false},
    });
    api.current=chart;
    series.current=chart.addSeries(CandlestickSeries,{upColor:"#16a34a",downColor:"#ef4444",wickUpColor:"#16a34a",wickDownColor:"#ef4444",borderVisible:false,priceFormat:{type:"price",precision:6,minMove:0.000001}});
    return ()=>{series.current=null;api.current=null;fitted.current=false;chart.remove();};
  },[]);
  useEffect(()=>{
    if(!series.current||!api.current)return;
    series.current.setData(candles.map(b=>({time:(b.time/1000) as UTCTimestamp,open:b.open,high:b.high,low:b.low,close:b.close})));
    if(!fitted.current&&candles.length){api.current.timeScale().fitContent();fitted.current=true;}
  },[candles]);
  return <div ref={host} role="img" aria-label="Interactive completed 15-minute cryptocurrency candlestick chart; timestamps in UTC" className="mt-5 h-[340px] w-full overflow-hidden rounded-lg sm:h-[460px]" />;
}
