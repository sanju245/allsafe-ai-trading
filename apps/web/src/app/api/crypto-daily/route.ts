import { NextResponse } from "next/server";
import { isCoin,findCoinId,parseDaily } from "@/app/crypto/cryptoDaily";
export const dynamic = "force-dynamic";
const noStore={"Cache-Control":"private, no-store","Vary":"Authorization"};
async function accountStatus(request:Request):Promise<number>{
  const token=request.headers.get("authorization");
  if(!token||token.length>8192||!/^Bearer [^\s]+$/.test(token))return 401;
  const base=(process.env.NEXT_PUBLIC_API_BASE_URL||"https://allsafe-ai-api.onrender.com").trim().replace(/\/+$/, "");
  try{
    const response=await fetch(base+"/api/v1/auth/me",{headers:{Authorization:token,Accept:"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(65000)});
    if(!response.ok)return response.status===401?401:response.status===403?403:503;
    const body=await response.json();const profile=body?.profile??body;
    if(profile?.status!=="active"||!["user","admin"].includes(profile?.role)||typeof profile?.id!=="string"||!profile.id)return 403;
    return 200;
  }catch{return 503;}
}
export async function GET(request:Request){
  const access=await accountStatus(request);
  if(access!==200)return NextResponse.json({error:access===503?"Account verification unavailable":"Customer sign-in required"},{status:access,headers:noStore});
  const symbol=new URL(request.url).searchParams.get("symbol")??"";
  if(!isCoin(symbol))return NextResponse.json({error:"Unsupported coin"},{status:400,headers:noStore});
  try{
    const directory=await fetch("https://api.coinlore.net/api/tickers/?start=0&limit=100",{next:{revalidate:3600},signal:AbortSignal.timeout(8000),redirect:"error"});
    if(!directory.ok)throw Error("Directory unavailable");
    const id=findCoinId(await directory.json(),symbol);
    const response=await fetch("https://api.coinlore.net/api/coin/ohlcv/?coin="+id,{next:{revalidate:3600},signal:AbortSignal.timeout(8000),redirect:"error"});
    if(!response.ok)throw Error("History unavailable");
    const candles=parseDaily(await response.json(),Date.now()/1000);
    return NextResponse.json({symbol,source:"CoinLore",interval:"1d",currency:"USD",candles},{headers:noStore});
  }catch{
    return NextResponse.json({error:"Daily chart unavailable. Please retry."},{status:503,headers:noStore});
  }
}
