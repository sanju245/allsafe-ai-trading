import {chromium} from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
const origin="https://allsafe-ai-trading.vercel.app";
const report={origin,commit:"ec174ef38b1ad17e21bc8fd3fbd050d0ed6ef391",checks:[],controls:[],sourceControls:[],errors:[]};
function scan(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())scan(p);else if(p.endsWith(".tsx")){const s=ts.createSourceFile(p,fs.readFileSync(p,"utf8"),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);function walk(n){if(ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n)){const tag=n.tagName.getText(s);if(["button","Link","a","input","select","textarea","form"].includes(tag)){report.sourceControls.push({file:p,line:s.getLineAndCharacterOfPosition(n.getStart(s)).line+1,tag,attributes:n.attributes.getText(s).slice(0,300)});}}ts.forEachChild(n,walk);}walk(s);}}}
scan("src");
const browser=await chromium.launch({headless:true});
const roleUser={id:"audit-fixture-user",email:"audit-fixture@example.invalid",role:"user",status:"active",created_at:"2026-01-01T00:00:00Z"};
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"Authorization, Content-Type, Accept","Access-Control-Allow-Methods":"GET, POST, PUT, PATCH, DELETE, OPTIONS","Content-Type":"application/json"};
const session={access_token:"audit-synthetic-not-real",expires_in:3600,user:{id:roleUser.id,email:roleUser.email}};
async function make(width,mode="anonymous"){
 const context=await browser.newContext({viewport:{width,height:900},locale:"en-IN",serviceWorkers:"block"});
 let signed=mode==="customer"||mode==="admin";
 const profile={...roleUser,role:mode==="admin"?"admin":"user"};
 const requests=[];
 await context.route("**/*",async r=>{
   const q=r.request(),u=new URL(q.url()),m=q.method(),p=u.pathname;
   if(u.origin===origin&&p==="/api/auth/session"){
     if(mode==="live"&&m==="POST")return r.continue();
     if(m==="DELETE"){signed=false;return r.fulfill({status:204});}
     if(m==="PUT"){signed=true;requests.push("fixture login");return r.fulfill({json:session});}
     return r.fulfill(signed?{json:session}:{status:401});
   }
   if(p.startsWith("/api/v1/")){
     if(m==="OPTIONS")return r.fulfill({status:204,headers});
     requests.push(m+" "+p);
     if(p.endsWith("/auth/me"))return r.fulfill({json:profile,headers});
     if(p.endsWith("/account-requests/email-code"))return r.fulfill({json:{message:"fixture verification"},headers});
     if(p==="/api/v1/account-requests")return r.fulfill({json:{message:"Fixture request awaiting administrator review"},headers});
     if(p.includes("/auth/password/")||p.endsWith("/auth/password"))return r.fulfill({json:{ok:true},headers});
     if(p==="/api/v1/admin/users")return r.fulfill({json:{users:[{...roleUser,id:"fixture-customer",email:"fixture-customer@example.invalid"},{...roleUser,id:"fixture-paused",email:"fixture-paused@example.invalid",status:"paused"}]},headers});
     if(p.includes("/admin/account-requests"))return r.fulfill({json:{requests:[],items:[],has_more:false,total:0},headers});
     if(p.includes("/sign-ins"))return r.fulfill({json:{sign_ins:[],entries:[],total:0},headers});
     if(p.includes("/warnings"))return r.fulfill({json:{warnings:[],recipient_count:0},headers});
     return r.fulfill({status:503,json:{detail:"Audit fixture: data deliberately unavailable"},headers});
   }
   if(u.origin===origin&&p==="/api/crypto-daily"){
     if(mode==="live")return r.continue();
     const day=86400,end=Math.floor(Date.now()/1000/day)*day;
     const candles=Array.from({length:180},(_,i)=>{const close=200+i*.35+(i%12===6?-4:i%12===7?4:0);return {time:end-(180-i)*day,open:close,high:close+2,low:close-2,close,volume:100};});
     return r.fulfill({json:{symbol:u.searchParams.get("symbol"),source:"CoinLore",interval:"1d",currency:"USD",candles}});
   }
   if(!["GET","HEAD","OPTIONS"].includes(m))return r.abort();
   return r.continue();
 });
 const page=await context.newPage();page.setDefaultTimeout(6000);
 page.on("pageerror",e=>report.errors.push({mode,width,path:new URL(page.url()).pathname,error:e.message.slice(0,200)}));
 return {page,context,requests};
}
async function check(name,fn){try{await fn();report.checks.push({name,result:"PASS"});console.log("PASS",name);}catch(e){report.checks.push({name,result:"FAIL",detail:String(e.message).slice(0,350)});console.log("FAIL",name,String(e.message).slice(0,220));}}
async function go(p,route){const r=await p.goto(origin+route,{waitUntil:"domcontentloaded",timeout:25000});await p.waitForTimeout(400);return r;}
async function inventory(p,mode,width,route){const items=await p.locator('a,button,input,select,textarea,[role="button"]').evaluateAll(es=>es.filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=="hidden").map(e=>({tag:e.tagName,label:(e.getAttribute("aria-label")||e.innerText||e.getAttribute("placeholder")||e.getAttribute("name")||e.labels?.[0]?.innerText||e.type||"").trim().slice(0,100),href:e.getAttribute("href"),disabled:!!e.disabled})));report.controls.push({mode,width,route,items});}
const publicPaths=["/","/what-we-done","/privacy","/nifty-50-bank-nifty-charts","/candlestick-chart-guide","/login","/admin/login","/forgot-password","/set-password","/ipo-gmp"];
const privatePaths=["/terminal","/terminal/crypto","/crypto","/account","/chart/NIFTY50","/chart/BANKNIFTY","/admin"];
try{
 for(const width of [390,1366]){
  const {page:p,context}=await make(width,"live");
  for(const route of [...publicPaths,...privatePaths]){
   await check("HTTP and layout "+width+" "+route,async()=>{
    const r=await go(p,route);assert.equal(r.status(),200);
    await inventory(p,"live",width,route);
    if(privatePaths.includes(route)){await p.getByRole("heading",{name:/sign in|admin.*access|administrator/i}).first().waitFor();assert.equal(await p.locator("canvas").count(),0);}
    else assert.ok(await p.locator("h1").first().isVisible());
    const sizes=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
    assert.ok(sizes.scroll<=sizes.client+3,JSON.stringify(sizes));
   });
  }
  await check("Unknown chart rejected "+width,async()=>{const r=await go(p,"/chart/INVALID");assert.equal(r.status(),404);});
  await check("Landing anchors and safe internal links "+width,async()=>{
   await go(p,"/");const links=await p.locator("a[href]").evaluateAll(es=>[...new Set(es.map(e=>e.getAttribute("href")))]);
   for(const h of links.filter(x=>x.startsWith("#")&&x.length>1)){assert.equal(await p.locator(h).count(),1,h);}
   for(const h of links.filter(x=>x.startsWith("/")&&!x.startsWith("//"))){const r=await p.request.get(origin+h);assert.ok(r.ok(),h+" "+r.status());}
  });
  await check("Landing demo buttons "+width,async()=>{await go(p,"/");const buttons=p.locator("button[aria-pressed]");assert.ok(await buttons.count()>0);for(let i=0;i<await buttons.count();i++){await buttons.nth(i).click();assert.equal(await buttons.nth(i).getAttribute("aria-pressed"),"true");}});
  await check("Account request dialog open and close "+width,async()=>{await go(p,"/");await p.getByRole("button",{name:"Create account with us"}).first().click();await p.getByRole("dialog").waitFor();await inventory(p,"live",width,"account request dialog");await p.getByRole("button",{name:"Close request form"}).click();assert.equal(await p.getByRole("dialog").count(),0);});
  await check("IPO price display, filtering and listing outcomes "+width,async()=>{await go(p,"/ipo-gmp");const area=p.getByRole("region",{name:width<768?"IPO price cards":"IPO factual data table"});await area.waitFor();const selector=width<768?"article":"tbody tr";const n=await area.locator(selector).count();assert.ok(n>0);await p.getByRole("button",{name:"Show listing results"}).click();assert.ok(await area.locator(selector).count()>0);await p.getByRole("textbox",{name:"Search IPO"}).fill("nonexistent-audit-zzzz");await p.getByText("No matching IPOs.").waitFor();await p.getByRole("textbox",{name:"Search IPO"}).clear();assert.equal(await p.locator('a[href*="ipowatch.in"]').count(),0);});
  await context.close();
 }
 const {page:p,context,requests}=await make(390,"anonymous");
 await check("Mock account registration: verification, resend, submit",async()=>{await go(p,"/");await p.getByRole("button",{name:"Create account with us"}).first().click();const d=p.getByRole("dialog");await d.locator('input[type=text]').first().fill("Audit Fixture");await d.locator('input[type=date]').fill("1995-01-01");await d.locator('input[type=email]').fill("audit-fixture@example.invalid");for(const input of await d.locator('input[type=tel]').all())await input.fill("9876543210");for(const input of await d.locator('input[type=password]').all())await input.fill("Synthetic-fixture-123");await d.getByRole("button",{name:"Send email verification code"}).click();await d.getByRole("button",{name:"Resend code"}).click();await d.locator('form[aria-busy="false"]').waitFor();const code=d.locator('input[name=email-code]');assert.equal(await code.inputValue(),"","Resend must clear the previous verification code");await code.fill("ABCDEFG2");assert.equal(await code.inputValue(),"ABCDEFG2");assert.equal(await code.evaluate(e=>e.checkValidity()),true);await d.getByRole("button",{name:"Verify email and submit request"}).click();try{await d.getByText(/Fixture request awaiting/).waitFor();}catch(e){throw Error("Fixture submission did not complete; observed calls: "+requests.filter(x=>x.includes("account-requests")).join(",")+"; form error: "+(await d.locator("[role=alert]").allTextContents()).join("; ")+"; invalid fields: "+JSON.stringify(await d.locator("input:invalid").evaluateAll(es=>es.map(e=>({name:e.name,type:e.type,validity:e.validationMessage})))));}assert.ok(requests.includes("POST /api/v1/account-requests"));});
 await check("Mock forgot password submission",async()=>{await go(p,"/forgot-password");await p.locator("input[type=email]").fill("audit-fixture@example.invalid");await p.getByRole("button",{name:"Send reset link"}).click();await p.getByText(/If the email has an active/).waitFor();});
 await check("Mock set password mismatch and success",async()=>{await go(p,"/set-password#token_hash=synthetic&type=recovery");await p.locator('input[type=password]').first().fill("Fixture-pass123");await p.locator('input[type=password]').last().fill("Fixture-other123");await p.getByRole("button",{name:"Set password"}).click();await p.getByText("The passwords do not match.").waitFor();await p.locator('input[type=password]').last().fill("Fixture-pass123");await p.getByRole("button",{name:"Set password"}).click();await p.getByText(/Your password is ready/).waitFor();});
 await check("Mock customer login return to crypto",async()=>{await go(p,"/login?next=%2Fterminal%2Fcrypto");await p.locator("input[type=email]").fill("audit-fixture@example.invalid");await p.locator("input[type=password]").fill("Synthetic-fixture-123");await p.getByRole("button",{name:"Sign in",exact:true}).click();await p.waitForURL("**/terminal/crypto");await p.getByRole("heading",{name:"Cryptocurrency markets"}).waitFor();});
 await context.close();
 for(const width of [390,1366]){
  const {page:p,context}=await make(width,"customer");
  await check("Customer navigation and controls "+width,async()=>{await go(p,"/terminal");await p.getByRole("button",{name:"Historical candles"}).click();assert.equal(await p.getByRole("button",{name:"Historical candles"}).getAttribute("aria-pressed"),"true");await inventory(p,"fixture customer",width,"/terminal history");await p.getByRole("button",{name:"Live overview"}).click();await inventory(p,"fixture customer",width,"/terminal live");await p.getByRole("link",{name:"Cryptocurrency",exact:true}).click();await p.waitForURL("**/terminal/crypto");});
  await check("Crypto all coins, toggle and full-screen "+width,async()=>{await go(p,"/terminal/crypto");const region=p.getByRole("region",{name:"Cryptocurrency charts"});await region.getByText(/completed simulated trades/).waitFor();const toggle=region.getByRole("checkbox",{name:"Show historical BUY/SELL markers"});assert.ok(await toggle.isChecked());for(const b of await region.locator('button[aria-pressed]').all()){await b.click();assert.equal(await b.getAttribute("aria-pressed"),"true");await region.getByText(/completed simulated trades/).waitFor();}await toggle.uncheck();await toggle.check();await inventory(p,"fixture customer",width,"/terminal/crypto");await region.getByRole("button",{name:"Full screen"}).click();await p.getByRole("dialog").waitFor();await inventory(p,"fixture customer",width,"crypto fullscreen");await p.getByRole("button",{name:"Exit full screen"}).click();await p.getByRole("dialog").waitFor({state:"hidden"});assert.equal(await p.evaluate(()=>document.body.style.overflow),"");});
  for(const route of ["/chart/NIFTY50","/chart/BANKNIFTY","/account"]){await check("Customer route UI "+width+" "+route,async()=>{await go(p,route);await p.getByRole("link",{name:"Cryptocurrency",exact:true}).waitFor();await inventory(p,"fixture customer",width,route);});}
  await check("Customer sign out "+width,async()=>{await go(p,"/terminal/crypto");await p.getByRole("button",{name:"Sign out",exact:true}).click();await p.waitForURL("**/login");});
  await context.close();
 }
 const {page:admin,context:ac}=await make(1366,"admin");
 await check("Admin fixture customer directory and controls",async()=>{await go(admin,"/admin");await admin.getByRole("button",{name:"Create customer",exact:true}).waitFor();await inventory(admin,"fixture admin",1366,"/admin customers");await admin.getByRole("button",{name:"Create customer",exact:true}).click();await inventory(admin,"fixture admin",1366,"create customer form");await admin.getByRole("button",{name:"Close form"}).click();await admin.getByRole("button",{name:"Warn all customers"}).click();await admin.getByRole("button",{name:"Cancel",exact:true}).click();await admin.getByRole("button",{name:"Refresh list"}).click();});
 await check("Admin fixture applications and history tabs",async()=>{await admin.getByRole("button",{name:"Applications",exact:true}).click();await admin.getByRole("button",{name:"All applications"}).click();assert.equal(await admin.getByRole("button",{name:"All applications"}).getAttribute("aria-pressed"),"true");await admin.getByRole("button",{name:"To review"}).click();await inventory(admin,"fixture admin",1366,"/admin applications");});
 await ac.close();
}finally{await browser.close();fs.writeFileSync("full-site-audit.json",JSON.stringify(report,null,2));console.log("AUDIT SUMMARY",JSON.stringify({pass:report.checks.filter(x=>x.result==="PASS").length,fail:report.checks.filter(x=>x.result==="FAIL").length,sourceControls:report.sourceControls.length,renderedControls:report.controls.reduce((n,x)=>n+x.items.length,0),errors:report.errors,failed:report.checks.filter(x=>x.result==="FAIL")}));}
if(report.checks.some(x=>x.result==="FAIL")||report.errors.length)process.exitCode=1;
