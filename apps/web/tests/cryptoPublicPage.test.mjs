import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";
const read=p=>fs.readFileSync(new URL(p,import.meta.url),"utf8");
const mod={exports:{}};
vm.runInNewContext(ts.transpileModule(read("../src/app/crypto/cryptoWidget.ts"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:mod.exports,module:mod});
const {CRYPTO_MARKETS,cryptoWidgetHtml}=mod.exports;
test("five supported symbols and official widget branding",()=>{assert.equal(CRYPTO_MARKETS.length,5);for(const m of CRYPTO_MARKETS){const h=cryptoWidgetHtml(m.symbol);assert.ok(h.includes(m.symbol));assert.ok(h.includes("embed-widget-advanced-chart.js"));assert.ok(h.includes("Chart by TradingView"));}});
test("reject arbitrary symbols and markup injection",()=>{for(const s of ["NSE:NIFTY","</script><script>alert(1)</script>","BTCUSDT"])assert.throws(()=>cryptoWidgetHtml(s));});
test("no embedded external scripts; intraday charts link out",()=>{const s=read("../src/app/crypto/CryptoPublicChart.tsx");assert.doesNotMatch(s,/<iframe|srcDoc|<script/);assert.match(s,/Open intraday chart on TradingView/);});
test("the authenticated portal mounts the data-driven crypto chart and omits static signal placeholders",()=>{
  const page=read("../src/app/terminal/crypto/page.tsx");
  assert.match(page,/<DashboardAccessGate[^>]*>[\s\S]*<CryptoPublicChart \/>[\s\S]*<\/DashboardAccessGate>/);
  assert.doesNotMatch(page,/Not available|api\/crypto-market|fetch\(/);
});

const daily={exports:{}};
vm.runInNewContext(ts.transpileModule(read("../src/app/crypto/cryptoDaily.ts"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:daily.exports,module:daily});
const {DAY,parseDaily,findCoinId}=daily.exports;
const now=DAY*20000+1;
const row=t=>[t,10,12,9,11,100];
test("sort daily USD candles, exclude forming candle",()=>{const x=parseDaily({b:row(DAY*19999),a:row(DAY*19998),c:row(DAY*20000)},now);assert.equal(x.length,2);assert.equal(x[0].time,DAY*19998);});
test("reject stale gaps, future and malformed rows",()=>{for(const raw of [{a:row(DAY*19995),b:row(DAY*19994)},{a:row(DAY*19999),b:row(DAY*19997)},{a:row(DAY*19999),b:row(DAY*20001)},{a:row(DAY*19999),b:[DAY*19998,10,9,8,11,100]}])assert.throws(()=>parseDaily(raw,now));});
test("directory coin identity is checked",()=>{assert.equal(findCoinId({data:[{symbol:"BTC",name:"Bitcoin",id:"90"}]},"BTC"),"90");assert.throws(()=>findCoinId({data:[{symbol:"BTC",name:"Fake",id:"1"}]},"BTC"));});

test("CoinLore BNB canonical provider name",()=>{assert.equal(findCoinId({data:[{symbol:"BNB",name:"Binance Coin",id:"2710"}]},"BNB"),"2710");});

test("crypto portal uses customer access gate and legacy URL redirects",()=>{const p=read("../src/app/terminal/crypto/page.tsx");assert.match(p,/DashboardAccessGate signInDestination="\/terminal\/crypto"/);assert.match(p,/index: false, follow: false/);assert.match(read("../src/app/crypto/page.tsx"),/redirect\("\/terminal\/crypto"\)/);assert.match(read("../src/components/auth/CustomerWorkspaceHeader.tsx"),/href="\/terminal\/crypto"/);assert.match(read("../src/lib/customerNavigation.ts"),/"\/terminal\/crypto"/);assert.doesNotMatch(read("../src/components/landing/LandingPage.tsx"),/href="\/crypto"/);});
