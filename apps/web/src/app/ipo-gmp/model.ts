export const IPO_WATCH_URL = "https://ipowatch.in/ipo-grey-market-premium-latest-ipo-gmp/";
export type Category = "Mainboard" | "NSE SME" | "BSE SME";
export type IssueStatus = "Upcoming" | "Open" | "Closed" | "Listed";
export type Row = {id:string;name:string;category:Category;status:IssueStatus;openDate:string|null;closeDate:string|null;issuePrice:number|null;gmp:number|null;updatedAt:string};
export type Snapshot = {source:string;sourceUrl:string;updatedAt:string;rows:Row[]};
const record=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("Invalid record");return v as Record<string,unknown>};
const str=(v:unknown,max:number)=>{if(typeof v!=="string"||!v.trim()||v.length>max)throw Error("Invalid text");return v.trim();};
const time=(v:unknown,now:number)=>{const s=str(v,40);if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(s))throw Error("Invalid timestamp");const ms=Date.parse(s);if(!Number.isFinite(ms)||ms>now+60_000)throw Error("Invalid timestamp");return s;};
const date=(v:unknown)=>{if(v===null)return null;const s=str(v,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw Error("Invalid date");return s;};
const amount=(v:unknown,positive:boolean)=>{if(v===null)return null;if(typeof v!=="number"||!Number.isFinite(v)||Math.abs(v)>1_000_000||(positive&&v<=0))throw Error("Invalid price");return v;};
export function validateSnapshot(input:unknown,now=Date.now()):Snapshot{
  const x=record(input),source=str(x.source,100),sourceUrl=str(x.sourceUrl,500),updatedAt=time(x.updatedAt,now);
  const url=new URL(sourceUrl);if(url.protocol!=="https:"||url.username||url.password)throw Error("Invalid source URL");
  if(!Array.isArray(x.rows)||x.rows.length>500)throw Error("Invalid rows");
  const ids=new Set<string>();
  const rows=x.rows.map((raw):Row=>{
    const r=record(raw),id=str(r.id,100),name=str(r.name,160);
    if(ids.has(id))throw Error("Duplicate IPO");ids.add(id);
    if(!["Mainboard","NSE SME","BSE SME"].includes(String(r.category))||!["Upcoming","Open","Closed","Listed"].includes(String(r.status)))throw Error("Invalid classification");
    const openDate=date(r.openDate),closeDate=date(r.closeDate),issuePrice=amount(r.issuePrice,true),gmp=amount(r.gmp,false),stamp=time(r.updatedAt,now);
    if(openDate&&closeDate&&closeDate<openDate)throw Error("Invalid date order");
    if(Date.parse(stamp)>Date.parse(updatedAt))throw Error("Row newer than feed");
    if(issuePrice!==null&&gmp!==null&&issuePrice+gmp<0)throw Error("Invalid implied price");
    return {id,name,category:r.category as Category,status:r.status as IssueStatus,openDate,closeDate,issuePrice,gmp,updatedAt:stamp};
  });
  return {source,sourceUrl:url.toString(),updatedAt,rows};
}
export function estimate(row:Pick<Row,"issuePrice"|"gmp">){if(row.issuePrice===null||row.gmp===null||row.issuePrice<=0)return null;return {price:row.issuePrice+row.gmp,pct:row.gmp/row.issuePrice*100};}
export function isStale(stamp:string,now=Date.now()){return now-Date.parse(stamp)>36*3600_000;}
export function authorizedFeedUrl(approved:string|undefined,value:string|undefined){if(approved!=="true"||!value)return null;try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&u.hostname!=="localhost"?u.toString():null;}catch{return null;}}
