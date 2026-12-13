import type {Metadata} from "next";
import Link from "next/link";
import FactsTable from "./FactsTable";
import {parseFacts,XflotEndpoint,XflotSource,type Facts} from "./facts";
export const metadata:Metadata={title:"IPO tracker & Grey Market Premium | AllSafe AI Trading",description:"Public Indian IPO calendar, price bands, subscriptions and actual listing outcomes. Unofficial GMP publication is pending review. No login required.",alternates:{canonical:"/ipo-gmp"}};
export const revalidate=0;
async function getFacts():Promise<Facts|null>{
 try{
  const r=await fetch(XflotEndpoint,{next:{revalidate:3600},redirect:"error",signal:AbortSignal.timeout(10000),headers:{Accept:"application/json"}});
  if(!r.ok)throw Error("Unavailable");
  const content=await r.text();if(content.length>4_000_000)throw Error("Oversized response");
  return parseFacts(JSON.parse(content));
 }catch{return null;}
}
export default async function Page(){
 const facts=await getFacts();
 return <main className="as-container mx-auto max-w-6xl space-y-6 py-8 sm:py-12">
 <nav aria-label="IPO navigation" className="flex flex-wrap items-center justify-between gap-3"><Link href="/" className="as-button as-button--quiet">← AllSafe home</Link><span className="as-kicker">PUBLIC MARKET RESEARCH</span></nav>
 <header><p className="as-kicker">INDIA · MAINBOARD &amp; SME</p><h1 className="as-title mt-2">Grey Market Premium for IPOs</h1><p className="as-subtitle mt-3 max-w-3xl">See IPO names, final issue prices, actual listing prices, gains and subscriptions directly on AllSafe. No customer account required.</p></header>
 <section className="as-panel p-4 sm:p-6" aria-labelledby="gmp-data-title">
 <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="gmp-data-title" className="text-xl font-bold">IPO data tracker</h2><span className="as-pill as-pill--amber">{facts?"Source data available":"Data temporarily unavailable"}</span></div>
 <p className="mt-3 text-sm text-ui-muted">GMP is not published pending data rights and regulatory review. SEBI&apos;s 23 November 2026 advisory cautions against publishing unofficial premiums and treating them as listing forecasts. Actual listing gain uses the final issue price and actual listing price where both are available. Missing or not-yet-listed values are shown as —, not zero.</p>
 {facts?<><FactsTable rows={facts.rows} now={Date.parse(facts.retrievedAt)}/><p className="mt-4 text-xs text-ui-muted">Data: <a href={XflotSource} className="as-link" target="_blank" rel="noopener noreferrer">Xflot</a> · Refreshed on page access with a one-hour cache. Per-record update times are shown separately. {facts.disclaimer}</p></>:<div className="as-inset mt-4 rounded-lg p-4"><p role="status" className="font-semibold">The IPO data source could not be reached.</p><p className="mt-2 text-sm text-ui-muted">Reload this page later. No figures are fabricated or substituted.</p><p className="mt-2 text-xs text-ui-muted">Data source: Xflot.</p></div>}
 </section>
 <section className="as-panel p-5 sm:p-7 space-y-4"><h2 className="text-xl font-bold">What is IPO grey market premium?</h2><p>GMP is an unofficial indication of the difference between the issue price and a grey market quote before listing. It is not an exchange price or a guaranteed return.</p><p>Subscription indicates reported demand. Actual listing gain is the listing price change relative to the issue price. Neither is a forecast.</p></section>
 <footer className="border-t border-ui-border py-5 text-sm text-ui-muted">Educational information only. No investment recommendations, guaranteed returns or order placement. <Link href="/privacy" className="as-link">Privacy policy</Link>.</footer>
 </main>;
}
