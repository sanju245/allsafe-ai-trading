import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
const mod={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(new URL("../src/app/ipo-gmp/facts.ts",import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:mod.exports,module:mod});
const {parseFacts}=mod.exports;
const now=Date.parse("2026-12-10T00:00:00Z");
const row={id:"fixture",name:"Synthetic IPO",board:"MAINBOARD",status:"OPEN",openDate:"2026-12-09T00:00:00.000Z",closeDate:"2026-12-11T00:00:00.000Z",priceMin:100,priceMax:120,lastGmp:500,lastGmpPct:500,lastSubX:2,listingGainPct:70,updatedAt:"2026-12-09T12:00:00.000Z"};
const input={ok:true,count:1,ipos:[row],disclaimer:"Fixture disclaimer"};
test("factual IPO import excludes unofficial premium and pre-listing gains",()=>{const r=parseFacts(input,now).rows[0];assert.equal(r.name,row.name);assert.equal(r.priceMax,120);assert.equal(r.subscription,2);assert.equal(r.listingGain,null);assert.equal("lastGmp" in r,false);assert.equal("gmp" in r,false);assert.equal(r.openDate,"2026-12-09");});
test("malformed inputs fail closed",()=>{for(const patch of [{ok:false},{count:2},{disclaimer:""},{ipos:[]}])assert.throws(()=>parseFacts({...input,...patch},now));});
test("invalid price bands, unknown values and inconsistent dates",()=>{const r=parseFacts({...input,ipos:[{...row,priceMax:50,updatedAt:"2026-12-12T00:00:00Z",closeDate:"2026-12-01",lastSubX:-1}]},now).rows[0];assert.equal(r.priceMin,null);assert.equal(r.updatedAt,null);assert.equal(r.subscription,null);assert.equal(r.conflict,true);});
test("actual listing gain retained for listed issue",()=>{assert.equal(parseFacts({...input,ipos:[{...row,status:"LISTED",listingGainPct:-5}]},now).rows[0].listingGain,-5);});

test("final issue and actual listing price calculate gain independently of band",()=>{const r=parseFacts({...input,ipos:[{...row,status:"LISTED",issuePrice:115,listingPrice:126.5,listingGainPct:99}]},now).rows[0];assert.equal(r.issuePrice,115);assert.equal(r.listingPrice,126.5);assert.ok(Math.abs(r.listingGain-10)<1e-8);assert.equal(r.conflict,true);});
test("unlisted issue cannot display actual listing price or gain",()=>{const r=parseFacts({...input,ipos:[{...row,issuePrice:115,listingPrice:126.5,listingGainPct:10}]},now).rows[0];assert.equal(r.listingPrice,null);assert.equal(r.listingGain,null);});
