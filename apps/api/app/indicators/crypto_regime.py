"""Fixed, slower 4-hour experimental crypto strategies. Internal research only."""
from dataclasses import dataclass
from statistics import fmean
from math import isfinite
from datetime import datetime, UTC
from urllib.parse import urlencode
from urllib.request import urlopen
import json, time

SYMBOLS=("BTCUSDT","ETHUSDT","BNBUSDT","XRPUSDT","SOLUSDT")
STEP=14_400_000
BASE="https://data-api.binance.vision/api/v3/klines"
WARM=240
MODES=("breakout_20","trend_reclaim","range_reversion")
HOLD=24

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

def fetch_bars(symbol,start,end):
    if symbol not in SYMBOLS or start%STEP or end%STEP or end<=start: raise ValueError("Invalid interval")
    out=[]; cursor=start
    while cursor<end:
        url=BASE+"?"+urlencode(dict(symbol=symbol,interval="4h",startTime=cursor,endTime=end-1,limit=1000))
        for attempt in range(3):
            try:
                with urlopen(url,timeout=20) as r: rows=json.load(r)
                break
            except Exception:
                if attempt==2: raise
                time.sleep(2**attempt)
        if not isinstance(rows,list) or not rows: raise ValueError("Missing candles")
        for row in rows:
            t=int(row[0]); o,h,l,c,v=map(float,row[1:6])
            if t!=cursor or t>=end or int(row[6])!=t+STEP-1: raise ValueError("Gap, duplicate or bad close time")
            if not all(isfinite(x) for x in (o,h,l,c,v)) or not 0<l<=min(o,c)<=max(o,c)<=h or v<0: raise ValueError("Malformed candle")
            out.append(Bar(t,o,h,l,c,v)); cursor+=STEP
    return out

def make_signal(i,side,close,atr):
    if side not in (-1,1) or not all(isfinite(x) for x in (close,atr)) or min(close,atr)<=0: return None
    risk=2*atr
    stop=close-side*risk; target=close+side*2*risk
    if min(stop,target)<=0: return None
    return Signal(i,side,close,stop,target)

def candidates(bars):
    result={mode:[] for mode in MODES}
    if len(bars)<=WARM: return result
    for i in range(WARM,len(bars)):
        b=bars[i]; p=bars[i-1]
        tr=[max(bars[j].high-bars[j].low,abs(bars[j].high-bars[j-1].close),abs(bars[j].low-bars[j-1].close)) for j in range(i-19,i+1)]
        atr=fmean(tr)
        if not .003<=atr/b.close<=.06: continue
        ma20=fmean(x.close for x in bars[i-19:i+1])
        prev20=fmean(x.close for x in bars[i-20:i])
        ma60=fmean(x.close for x in bars[i-59:i+1])
        ma120=fmean(x.close for x in bars[i-119:i+1])
        old60=fmean(x.close for x in bars[i-65:i-5])
        hi=max(x.high for x in bars[i-20:i]); lo=min(x.low for x in bars[i-20:i])
        prevhi=max(x.high for x in bars[i-21:i-1]); prevlo=min(x.low for x in bars[i-21:i-1])
        for side in (1,-1):
            s=make_signal(i,side,b.close,atr)
            if not s: continue
            trend=side*(ma60-ma120)>0 and side*(ma60-old60)>0 and side*(b.close-ma60)>0
            breakout=(b.close>hi and p.close<=prevhi) if side==1 else (b.close<lo and p.close>=prevlo)
            reclaim=side*(p.close-prev20)<=0 and side*(b.close-ma20)>0
            if trend and breakout: result["breakout_20"].append(s)
            if trend and reclaim: result["trend_reclaim"].append(s)
            flat=abs(ma60-ma120)<atr and abs(ma60-old60)<atr*.5
            reject=(b.low<lo and b.close>lo and b.close>b.open) if side==1 else (b.high>hi and b.close<hi and b.close<b.open)
            if flat and reject: result["range_reversion"].append(s)
    return result

def simulate(bars,signals,start,end,cost_bps):
    trades=[]; busy=-1
    for s in signals:
        i=s.index
        if i<start or i<=busy or i+HOLD>=end: continue
        entry=bars[i+1].open
        if s.side*(entry-s.stop)<=0 or s.side*(s.target-entry)<=0: continue
        exit_price=bars[i+HOLD].close; exit_index=i+HOLD; reason="timeout"
        for j in range(i+1,i+HOLD+1):
            b=bars[j]
            hit_stop=b.low<=s.stop if s.side==1 else b.high>=s.stop
            hit_target=b.high>=s.target if s.side==1 else b.low<=s.target
            if hit_stop:
                exit_price=min(b.open,s.stop) if s.side==1 else max(b.open,s.stop)
                exit_index=j; reason="stop"; break
            if hit_target:
                exit_price=s.target; exit_index=j; reason="target"; break
        busy=exit_index
        gross=s.side*(exit_price/entry-1)
        trades.append(dict(signal_time=bars[i].time,exit_time=bars[exit_index].time,side=s.side,reference=s.reference,entry=entry,stop=s.stop,target=s.target,exit=exit_price,reason=reason,net=gross-cost_bps/10000))
    return trades

def metrics(ts):
    n=len(ts); wins=sum(t["net"]>0 for t in ts); gain=sum(max(0,t["net"]) for t in ts); loss=-sum(min(0,t["net"]) for t in ts)
    return dict(n=n,wins=wins,win_pct=round(wins*100/n,3) if n else None,mean_net_pct=round((gain-loss)*100/n,5) if n else None,profit_factor=round(gain/loss,4) if loss else None,buy_n=sum(t["side"]==1 for t in ts),sell_n=sum(t["side"]==-1 for t in ts))
