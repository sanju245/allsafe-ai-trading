// Compare actual authorized daily candle data with the frozen Python candidate.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import ts from "typescript";
import {spawnSync} from "node:child_process";
const load=(name,require)=>{const mod={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(new URL("./"+name,import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:mod.exports,module:mod,require});return mod.exports;};
const daily=load("cryptoDaily.ts",()=>{throw Error("unexpected import")});
const {historicalTrades,validateHistory}=load("cryptoHistorical.ts",()=>daily);
const now=Date.now()/1000,h={};
for(const c of daily.COINS){
 const r=await fetch("http://localhost:3100/api/crypto-daily?symbol="+c.symbol,{headers:{Authorization:"Bearer crypto-ci-active"}});
 assert.equal(r.status,200,c.symbol);
 h[c.symbol]=validateHistory(await r.json(),c.symbol,now);
 await new Promise(r=>setTimeout(r,1100));
}
fs.writeFileSync("/tmp/crypto-parity/history.json",JSON.stringify(h));
const py=spawnSync("python",["-c",`
import sys,json
sys.path.insert(0,"/tmp/crypto-parity")
from daily_research import Bar,candidates,replay
raw=json.load(sys.stdin)
dates=sorted(set.intersection(*(set(b["time"] for b in rows) for rows in raw.values())))
data={s:[Bar(**b) for b in rows if b["time"] in set(dates)] for s,rows in raw.items()}
signals=candidates(data)
print(json.dumps({s:replay(data[s],signals[s],60,len(dates),.002) for s in data}))
`],{input:JSON.stringify(h),encoding:"utf8"});
assert.equal(py.status,0,py.stderr);
const expected=JSON.parse(py.stdout);
const checked={};
const dates=h.BTC.map(b=>b.time).filter(t=>daily.COINS.every(c=>h[c.symbol].some(b=>b.time===t)));
for(const c of daily.COINS){
 const a=historicalTrades(h,c.symbol),b=expected[c.symbol];checked[c.symbol]=a;
 assert.equal(a.length,b.length,c.symbol+" count");
 for(let i=0;i<a.length;i++){
  assert.equal(a[i].side,b[i].side===1?"BUY":"SELL");
  assert.equal(a[i].exitTime,dates[b[i].exit]);
  assert.equal(a[i].reason,b[i].reason);
  assert.ok(Math.abs(a[i].netPct-b[i].net*100)<1e-8);
 }
 console.log("ACTUAL DATA PARITY PASS",c.symbol,a.length,"BUY",a.filter(t=>t.side==="BUY").length,"SELL",a.filter(t=>t.side==="SELL").length,"last",a.at(-1)?.entryTime??null);
}

fs.writeFileSync("/tmp/crypto-parity/trades.json",JSON.stringify(checked));
