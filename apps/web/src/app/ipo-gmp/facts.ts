export const XflotSource="https://www.xflot.com/api-docs";
export const XflotEndpoint="https://www.xflot.com/api/public/market/ipos?limit=200";
export type IPO={id:string;name:string;board:"MAINBOARD"|"SME";status:"UPCOMING"|"OPEN"|"CLOSED"|"LISTED";openDate:string|null;closeDate:string|null;listingDate:string|null;priceMin:number|null;priceMax:number|null;issuePrice:number|null;listingPrice:number|null;lotSize:number|null;subscription:number|null;listingGain:number|null;updatedAt:string|null;conflict:boolean};
export type Facts={rows:IPO[];disclaimer:string;retrievedAt:string};
const obj=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
const str=(v:unknown,n:number)=>typeof v==="string"&&v.trim()&&v.length<=n?v.trim():null;
const number=(v:unknown,min=0,max=1e8)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
const date=(v:unknown)=>{if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}(?:T00:00:00(?:\.000)?Z)?$/.test(v))return null;const s=v.slice(0,10);const t=Date.parse(s);return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?s:null;};
export function parseFacts(raw:unknown,now=Date.now()):Facts{
 const x=obj(raw);if(!x||x.ok!==true||!Array.isArray(x.ipos)||x.ipos.length>2000||x.ipos.length!==x.count)throw Error("Invalid IPO feed");
 const disclaimer=str(x.disclaimer,2000);if(!disclaimer)throw Error("Missing source disclaimer");
 const rows:IPO[]=[];const ids=new Set<string>();
 for(const v of x.ipos){
  const r=obj(v);if(!r)continue;
  const id=str(r.id,100),name=str(r.name,180);
  if(!id||!name||ids.has(id)||!["MAINBOARD","SME"].includes(String(r.board))||!["UPCOMING","OPEN","CLOSED","LISTED"].includes(String(r.status)))continue;
  ids.add(id);
  const openDate=date(r.openDate),closeDate=date(r.closeDate),listingDate=date(r.listingDate);
  const min=number(r.priceMin,0.01,1e6),max=number(r.priceMax,0.01,1e6);
  const validBand=min!==null&&max!==null&&min<=max;
  const t=typeof r.updatedAt==="string"?Date.parse(r.updatedAt):NaN;
  const updatedAt=Number.isFinite(t)&&t<=now+60000?new Date(t).toISOString():null;
  const conflict=obj(r.lifecycle)?.conflicted===true||Boolean(openDate&&closeDate&&openDate>closeDate)||Boolean(closeDate&&listingDate&&closeDate>listingDate);
  const issuePrice=number(r.issuePrice,0.01,1e6), listingPrice=r.status==="LISTED"?number(r.listingPrice,0.01,1e6):null;
  const calculatedGain=issuePrice!==null&&listingPrice!==null?(listingPrice/issuePrice-1)*100:null;
  const reportedGain=r.status==="LISTED"?number(r.listingGainPct,-100,100000):null;
  rows.push({id,name,board:r.board as IPO["board"],status:r.status as IPO["status"],openDate,closeDate,listingDate,priceMin:validBand?min:null,priceMax:validBand?max:null,issuePrice,listingPrice,lotSize:number(r.lotSize,1,1e7),subscription:number(r.lastSubX),listingGain:calculatedGain??reportedGain,updatedAt,conflict:conflict||(calculatedGain!==null&&reportedGain!==null&&Math.abs(calculatedGain-reportedGain)>.1)});
 }
 if(!rows.length)throw Error("No usable IPOs");
 return {rows,disclaimer,retrievedAt:new Date(now).toISOString()};
}
