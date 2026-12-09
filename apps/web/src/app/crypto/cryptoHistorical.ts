import {COINS,DAY,type Coin,type DailyCandle} from "./cryptoDaily";
export type History=Record<Coin,DailyCandle[]>;
export type HistoricalTrade={signalTime:number;entryTime:number;exitTime:number;side:"BUY"|"SELL";entry:number;stop:number;target:number;exit:number;reason:"stop"|"target"|"timeout";netPct:number};
const WARM=60,HOLD=10,COST=.002;
const mean=(a:number[])=>a.reduce((s,x)=>s+x,0)/a.length;
export function validateHistory(raw:unknown,coin:Coin,now:number,minBars=WARM+1):DailyCandle[]{
  if(!raw||typeof raw!=="object")throw Error("Invalid response");
  const x=raw as {symbol?:unknown;source?:unknown;interval?:unknown;currency?:unknown;candles?:unknown};
  if(x.symbol!==coin||x.source!=="CoinLore"||x.interval!=="1d"||x.currency!=="USD"||!Array.isArray(x.candles)||x.candles.length<minBars||x.candles.length>366||!Number.isFinite(now))throw Error("Invalid research feed");
  const end=Math.floor(now/DAY)*DAY;
  const bars=x.candles as DailyCandle[];
  for(let i=0;i<bars.length;i++){const b=bars[i];if(!b||![b.time,b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)||!Number.isSafeInteger(b.time)||b.time<=0||b.time%DAY!==0||b.time>=end||b.low<=0||b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close)||b.volume<0||(i>0&&b.time-bars[i-1].time!==DAY))throw Error("Invalid completed history");}
  if(bars.at(-1)!.time<end-2*DAY)throw Error("Stale history");
  return bars;
}
export function historicalTrades(history:History,coin:Coin):HistoricalTrade[]{
  if(!COINS.some(c=>c.symbol===coin)||Object.keys(history).length!==5||COINS.some(c=>!Array.isArray(history[c.symbol])))throw Error("Five markets required");
  const maps=Object.fromEntries(COINS.map(c=>[c.symbol,new Map(history[c.symbol].map(b=>[b.time,b]))])) as Record<Coin,Map<number,DailyCandle>>;
  const dates=history.BTC.map(b=>b.time).filter(t=>COINS.every(c=>maps[c.symbol].has(t)));
  if(dates.length<=WARM||dates.some((t,i)=>i>0&&t-dates[i-1]!==DAY))throw Error("History alignment failure");
  const bars=dates.map(t=>maps[coin].get(t)!);
  const series=Object.fromEntries(COINS.map(c=>[c.symbol,dates.map(t=>maps[c.symbol].get(t)!)])) as History;
  const trades:HistoricalTrade[]=[];let busy=-1;
  // Exact daily historical research candidate. Only settled replay trades, never active recommendations.
  for(let i=WARM;i+HOLD<bars.length;i++){
    if(i<=busy)continue;
    const b=bars[i],p=bars[i-1];
    const context=COINS.map(c=>series[c.symbol][i-1].close/series[c.symbol][i-31].close-1);
    const breadth=context.filter(r=>r>0).length;
    const atr=mean(bars.slice(i-13,i+1).map((v,k)=>{const prev=bars[i-14+k].close;return Math.max(v.high-v.low,Math.abs(v.high-prev),Math.abs(v.low-prev));}));
    if(atr/b.close<.008||atr/b.close>.12)continue;
    const fast=mean(bars.slice(i-9,i+1).map(v=>v.close)),slow=mean(bars.slice(i-49,i+1).map(v=>v.close)),prevFast=mean(bars.slice(i-10,i).map(v=>v.close));
    for(const side of [1,-1] as const){
      if(!(side===1?breadth>=4:breadth<=1)||side*context[0]<=0||side*(fast-slow)<=0||side*(b.close-fast)<=0||side*(p.close-prevFast)>0)continue;
      const risk=1.5*atr,stop=b.close-side*risk,target=b.close+side*2*risk,entry=bars[i+1].open;
      if(Math.min(stop,target)<=0||side*(entry-stop)<=0||side*(target-entry)<=0)continue;
      for(let j=i+1;j<=i+HOLD;j++){
        const v=bars[j],stopped=side===1?v.low<=stop:v.high>=stop,reached=side===1?v.high>=target:v.low<=target;
        let exit:number,reason:HistoricalTrade["reason"];
        if(stopped){exit=side===1?Math.min(v.open,stop):Math.max(v.open,stop);reason="stop";}
        else if(reached){exit=target;reason="target";}
        else if(j===i+HOLD){exit=v.close;reason="timeout";}
        else continue;
        trades.push({signalTime:b.time,entryTime:bars[i+1].time,exitTime:v.time,side:side===1?"BUY":"SELL",entry,stop,target,exit,reason,netPct:(side*(exit/entry-1)-COST)*100});busy=j;break;
      }
      break;
    }
  }
  return trades;
}
