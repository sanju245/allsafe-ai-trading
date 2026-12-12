// Commercial display data from CoinLore. Daily USD candles for completed-day charts and indicators.
export const COINS = [{symbol:"BTC",name:"Bitcoin"},{symbol:"ETH",name:"Ethereum"},{symbol:"BNB",name:"BNB"},{symbol:"XRP",name:"XRP"},{symbol:"SOL",name:"Solana"}] as const;
export type Coin = typeof COINS[number]["symbol"];
export const DAY=86400;
export type DailyCandle={time:number;open:number;high:number;low:number;close:number;volume:number};
export function isCoin(s:string):s is Coin{return COINS.some(x=>x.symbol===s);}
export function parseDaily(raw:unknown,nowSeconds:number):DailyCandle[]{
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||!Number.isFinite(nowSeconds))throw Error("Invalid daily history");
  const today=Math.floor(nowSeconds/DAY)*DAY;
  const values=Object.values(raw);
  if(values.length<2||values.length>366)throw Error("Invalid history length");
  const rows:DailyCandle[]=[];
  for(const row of values){
    if(!Array.isArray(row)||row.length<6||row.slice(0,6).some(x=>typeof x!=="number"||!Number.isFinite(x)))throw Error("Invalid candle");
    const [time,open,high,low,close,volume]=row as number[];
    if(!Number.isSafeInteger(time)||time%DAY!==0||time>today||time<=0||low<=0||low>Math.min(open,close)||high<Math.max(open,close)||volume<0)throw Error("Invalid OHLCV");
    if(time===today)continue;
    rows.push({time,open,high,low,close,volume});
  }
  rows.sort((a,b)=>a.time-b.time);
  if(rows.length<2||rows.at(-1)!.time<today-2*DAY)throw Error("Stale daily history");
  for(let i=1;i<rows.length;i++)if(rows[i].time!==rows[i-1].time+DAY)throw Error("Missing or duplicate day");
  return rows;
}
export function findCoinId(raw:unknown,symbol:Coin):string{
  const rows=(raw as {data?:unknown})?.data;
  if(!Array.isArray(rows))throw Error("Invalid coin directory");
  const name=symbol==="BNB"?"Binance Coin":COINS.find(c=>c.symbol===symbol)!.name;
  const matches=rows.filter(r=>r?.symbol===symbol&&r?.name===name&&typeof r.id==="string"&&/^\d{1,12}$/.test(r.id));
  if(matches.length!==1)throw Error("Coin identity unavailable");
  return matches[0].id;
}
