import type {Metadata} from "next";
import Link from "next/link";
import GmpTable from "./GmpTable";
import {authorizedFeedUrl,validateSnapshot,isStale,type Snapshot} from "./model";
export const metadata:Metadata={title:"Grey Market Premium for IPOs | AllSafe AI Trading",description:"Public Indian IPO grey market premium tracker. Understand unofficial GMP, issue prices and estimated listing gains. No login required.",alternates:{canonical:"/ipo-gmp"},openGraph:{title:"Grey Market Premium for IPOs",description:"Public IPO GMP research and estimates.",url:"/ipo-gmp",type:"website"}};
// Render freshness at request time, but retain the explicit daily data-cache TTL.
export const revalidate=0;
async function getFeed():Promise<{snapshot:Snapshot|null;state:"unconfigured"|"unavailable"|"stale"|"ready"}>{
 const url=authorizedFeedUrl(process.env.IPO_GMP_REPUBLICATION_APPROVED==="true"&&process.env.IPO_GMP_COMPLIANCE_REVIEWED==="true"?"true":undefined,process.env.IPO_GMP_FEED_URL);
 if(!url)return {snapshot:null,state:"unconfigured"};
 try{
  const r=await fetch(url,{next:{revalidate:86400},redirect:"error",signal:AbortSignal.timeout(8000),headers:{Accept:"application/json"}});
  if(!r.ok)throw Error("Unavailable");
  const content=await r.text();if(content.length>1_000_000)throw Error("Oversized response");
  const snapshot=validateSnapshot(JSON.parse(content));
  return {snapshot,state:isStale(snapshot.updatedAt)?"stale":"ready"};
 }catch{return {snapshot:null,state:"unavailable"};}
}
export default async function Page(){
 const {snapshot,state}=await getFeed();
 return <main className="as-container mx-auto max-w-6xl space-y-6 py-8 sm:py-12">
 <nav aria-label="IPO navigation" className="flex flex-wrap items-center justify-between gap-3"><Link href="/" className="as-button as-button--quiet">← AllSafe home</Link><span className="as-kicker">PUBLIC MARKET RESEARCH</span></nav>
 <header><p className="as-kicker">INDIA · MAINBOARD &amp; SME</p><h1 className="as-title mt-2">Grey Market Premium for IPOs</h1><p className="as-subtitle mt-3 max-w-3xl">Learn about IPO grey market premiums and their limitations. No customer account required.</p></header>
 <section className="as-panel p-4 sm:p-6" aria-labelledby="gmp-data-title">
 <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="gmp-data-title" className="text-xl font-bold">IPO GMP tracker</h2><span className="as-pill as-pill--amber">{state==="ready"?"Source data":state==="stale"?"Data delayed":"Data not available"}</span></div>
 {snapshot?<><p className="mt-3 text-sm text-ui-muted">Source: <a className="as-link" href={snapshot.sourceUrl} target="_blank" rel="noopener noreferrer">{snapshot.source}</a> · Last source update: {new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"}).format(new Date(snapshot.updatedAt))} IST.</p>{state==="stale"?<p role="status" className="mt-3 text-sm text-ui-amber">The last source snapshot is more than 36 hours old. Premiums and estimates are withheld until fresh data is available.</p>:<GmpTable rows={snapshot.rows} now={Date.now()}/>}</>:<div className="as-inset mt-4 rounded-lg p-4"><p className="font-semibold">{state==="unconfigured"?"Authorized GMP feed is not connected yet.":"The authorized GMP feed is temporarily unavailable."}</p><p className="mt-2 text-sm text-ui-muted">No premium or listing estimate is shown without a valid source update. When an authorized and compliance-reviewed feed is available, data can be displayed here on AllSafe.</p></div>}
 <p className="mt-3 text-xs text-ui-muted">Publication is pending data rights and regulatory review. SEBI's 23 November 2026 advisory cautions against publishing and relying on unofficial pre-listing premiums.</p>
 </section>
 <section className="as-panel p-5 sm:p-7 space-y-4"><h2 className="text-xl font-bold">What is IPO grey market premium?</h2><p>GMP is an informal, unofficial indication of the difference between an IPO's issue price and the price quoted in the grey market before listing. Quotes can change quickly and are not official exchange prices.</p><h3 className="font-semibold">Why GMP is not a reliable forecast</h3><p>Unofficial pre-listing premiums do not establish listing prices or future returns. Actual market prices depend on exchange price discovery. An unavailable quote is not zero.</p></section>
 <footer className="border-t border-ui-border py-5 text-sm text-ui-muted">Educational information only. Grey market quotes are unofficial and may be unreliable. No investment recommendations, guaranteed returns or order placement. <Link href="/privacy" className="as-link">Privacy policy</Link>.</footer>
 </main>;
}
