import { NextResponse } from "next/server";
import { isCoin,findCoinId,parseDaily } from "@/app/crypto/cryptoDaily";
export async function GET(request:Request){
  const symbol=new URL(request.url).searchParams.get("symbol")??"";
  if(!isCoin(symbol))return NextResponse.json({error:"Unsupported coin"},{status:400});
  try{
    const directory=await fetch("https://api.coinlore.net/api/tickers/?start=0&limit=100",{next:{revalidate:3600},signal:AbortSignal.timeout(8000),redirect:"error"});
    if(!directory.ok)throw Error("Directory unavailable");
    const id=findCoinId(await directory.json(),symbol);
    const response=await fetch("https://api.coinlore.net/api/coin/ohlcv/?coin="+id,{next:{revalidate:3600},signal:AbortSignal.timeout(8000),redirect:"error"});
    if(!response.ok)throw Error("History unavailable");
    const candles=parseDaily(await response.json(),Date.now()/1000);
    return NextResponse.json({symbol,source:"CoinLore",interval:"1d",currency:"USD",candles},{headers:{"Cache-Control":"public, s-maxage=3600, stale-while-revalidate=60"}});
  }catch{
    return NextResponse.json({error:"Daily chart unavailable. Please retry."},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
