"""Standalone crypto research on commercial-use daily USD data from CoinLore.
No NSE imports, shared storage, broker connections, or production signals.
Fixed parameters; historical results are diagnostic, not evidence of future performance.
"""
from dataclasses import dataclass
from statistics import fmean
from datetime import datetime, UTC
from math import isfinite
from urllib.request import urlopen
import json,time

COINS={"BTC":"Bitcoin","ETH":"Ethereum","BNB":"Binance Coin","XRP":"XRP","SOL":"Solana"}
DAY=86400
WARM=60
HOLD=10
COSTS=(.002,.004)
BASE="https://api.coinlore.net/api/"
@dataclass(frozen=True)
class Bar:
    time:int
    open:float
    high:float
    low:float
    close:float
    volume:float

@dataclass(frozen=True)
class Signal:
    index:int
    side:int
    reference:float
    stop:float
    target:float

def fetch(path):
    for attempt in range(3):
        try:
            with urlopen(BASE+path,timeout=15) as r:return json.load(r)
        except Exception:
            if attempt==2:raise
            time.sleep(2**attempt)

def parse(raw,end):
    if not isinstance(raw,dict) or not 2<=len(raw)<=366:raise ValueError("Invalid daily envelope")
    bars=[]
    for row in raw.values():
        if not isinstance(row,list) or len(row)<6 or any(type(x) not in (int,float) or not isfinite(x) for x in row[:6]):raise ValueError("Malformed daily candle")
        t,o,h,l,c,v=row[:6]
        if t!=int(t) or t%DAY or t>end or t<=0 or not 0<l<=min(o,c)<=max(o,c)<=h or v<0:raise ValueError("Invalid daily OHLCV")
        if t<end:bars.append(Bar(int(t),o,h,l,c,v))
    bars.sort(key=lambda b:b.time)
    if len(bars)<=WARM or bars[-1].time<end-2*DAY or any(b.time-a.time!=DAY for a,b in zip(bars,bars[1:])):raise ValueError("Incomplete or stale daily history")
    return bars

def history(end):
    directory=fetch("tickers/?start=0&limit=100")["data"]
    result={}
    for symbol,name in COINS.items():
        rows=[r for r in directory if r.get("symbol")==symbol and r.get("name")==name and isinstance(r.get("id"),str) and r["id"].isdigit()]
        if len(rows)!=1:raise ValueError("Coin identity mismatch: "+symbol)
        time.sleep(1.1)
        result[symbol]=parse(fetch("coin/ohlcv/?coin="+rows[0]["id"]),end)
    dates=sorted(set.intersection(*(set(b.time for b in bars) for bars in result.values())))
    if len(dates)<=WARM or any(b-a!=DAY for a,b in zip(dates,dates[1:])):raise ValueError("Unaligned daily history")
    return {s:[b for b in bars if b.time in set(dates)] for s,bars in result.items()}

def candidates(data):
    if set(data)!=set(COINS):raise ValueError("Missing market")
    dates=[b.time for b in data["BTC"]]
    if any([b.time for b in bars]!=dates for bars in data.values()):raise ValueError("Market alignment mismatch")
    out={s:[] for s in COINS}
    for i in range(WARM,len(dates)):
        # Prior completed days define the broad market regime; no future candles.
        context={s:bars[i-1].close/bars[i-31].close-1 for s,bars in data.items()}
        breadth=sum(r>0 for r in context.values())
        for s,bars in data.items():
            b=bars[i];p=bars[i-1]
            atr=fmean(max(bars[j].high-bars[j].low,abs(bars[j].high-bars[j-1].close),abs(bars[j].low-bars[j-1].close)) for j in range(i-13,i+1))
            if not .008<=atr/b.close<=.12:continue
            fast=fmean(x.close for x in bars[i-9:i+1]);slow=fmean(x.close for x in bars[i-49:i+1])
            prev_fast=fmean(x.close for x in bars[i-10:i])
            for side in (1,-1):
                broad=breadth>=4 if side==1 else breadth<=1
                if not broad or side*context["BTC"]<=0 or side*(fast-slow)<=0 or side*(b.close-fast)<=0 or side*(p.close-prev_fast)>0:continue
                risk=1.5*atr;stop=b.close-side*risk;target=b.close+side*2*risk
                if min(stop,target)>0:out[s].append(Signal(i,side,b.close,stop,target))
    return out

def settle(bars,sig,end,cost):
    i=sig.index
    if i+HOLD>=end:return None
    entry=bars[i+1].open
    if sig.side*(entry-sig.stop)<=0 or sig.side*(sig.target-entry)<=0:return None
    for j in range(i+1,i+HOLD+1):
        b=bars[j];stop=b.low<=sig.stop if sig.side==1 else b.high>=sig.stop;target=b.high>=sig.target if sig.side==1 else b.low<=sig.target
        if stop:price=min(b.open,sig.stop) if sig.side==1 else max(b.open,sig.stop);reason="stop"
        elif target:price=sig.target;reason="target"
        elif j==i+HOLD:price=b.close;reason="timeout"
        else:continue
        return {"side":sig.side,"exit":j,"net":sig.side*(price/entry-1)-cost,"reason":reason}
    return None

def replay(bars,signals,lo,hi,cost):
    trades=[];busy=-1
    for sig in signals:
        if sig.index<lo or sig.index<=busy:continue
        trade=settle(bars,sig,hi,cost)
        if trade:trades.append(trade);busy=trade["exit"]
    return trades

def metrics(trades):
    n=len(trades);w=sum(t["net"]>0 for t in trades);g=sum(max(t["net"],0) for t in trades);l=-sum(min(t["net"],0) for t in trades)
    return {"n":n,"wins":w,"win_pct":round(w*100/n,2) if n else None,"mean_net_pct":round((g-l)*100/n,4) if n else None,"profit_factor":round(g/l,4) if l else None,"buy_n":sum(t["side"]==1 for t in trades),"sell_n":sum(t["side"]==-1 for t in trades)}

def audit(data):
    sigs=candidates(data);n=len(data["BTC"]);split=WARM+(n-WARM)//2
    report={}
    for label,lo,hi in (("early",WARM,split),("late",split,n)):
        result={}
        for s in COINS:
            a=replay(data[s],sigs[s],lo,hi,COSTS[0]);b=replay(data[s],sigs[s],lo,hi,COSTS[1]);m=metrics(a);stress=metrics(b)
            result[s]={"normal":m,"stress":stress,"buy":metrics([t for t in a if t["side"]==1]),"sell":metrics([t for t in a if t["side"]==-1]),"historical_gate":m["n"]>=50 and min(m["buy_n"],m["sell_n"])>=10 and (m["profit_factor"] or 0)>=1.25 and (m["mean_net_pct"] or 0)>0 and (stress["mean_net_pct"] or 0)>0}
        report[label]={"start":datetime.fromtimestamp(data["BTC"][lo].time,UTC).date().isoformat(),"end":datetime.fromtimestamp(data["BTC"][hi-1].time,UTC).date().isoformat(),"results":result}
    return {"source":"CoinLore (https://www.coinlore.com/)","interval":"1d USD aggregated prices","bars":n,"periods":report,"live_release":False,"limitations":"No execution on aggregate price, no funding or borrowing costs, hypothetical SELL direction, short history; no prospective evidence."}
if __name__=="__main__":
    from pathlib import Path
    end=int(datetime.now(UTC).timestamp())//DAY*DAY
    report=audit(history(end))
    Path("crypto-authorized-daily-report.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))
