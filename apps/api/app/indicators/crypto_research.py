"""Experimental continuous crypto signals; not an order-execution engine."""
from dataclasses import dataclass
from statistics import fmean, median
from math import isfinite
from app.indicators.ema import calculate_ema_trend
from app.indicators.macd import calculate_macd
from app.indicators.rsi import calculate_rsi
from app.indicators.supertrend import calculate_supertrend
from app.indicators.ut_bot import calculate_ut_bot

VARIANTS = ("trend_breakout", "volume_breakout", "trend_pullback")
HOLD = 16
STOP_ATR = 1.5
REWARD_RISK = 2.0

@dataclass(frozen=True)
class Signal:
    index: int
    direction: int
    reference: float
    stop: float
    target: float
    risk: float

def levels(index, direction, close, atr):
    risk = STOP_ATR * atr
    stop, target = close-direction*risk, close+direction*REWARD_RISK*risk
    if direction not in (-1,1) or not all(isfinite(v) for v in (close,atr,risk,stop,target)) or min(close,risk,stop,target)<=0:
        return None
    return Signal(index,direction,close,stop,target,risk)

def candidates(bars):
    result = {name: [] for name in VARIANTS}
    if len(bars)<201:
        return result
    ut, ema, rsi, macd, trend = (fn(bars) for fn in (calculate_ut_bot,calculate_ema_trend,calculate_rsi,calculate_macd,calculate_supertrend))
    for i in range(200,len(bars)):
        b=bars[i]; atr=ut[i].atr
        if atr is None or not .001<=atr/b.close<=.025: continue
        prior=bars[i-16:i]
        hi=max(x.high for x in prior); lo=min(x.low for x in prior)
        long_avg=fmean(x.close for x in bars[i-96:i])
        older_avg=fmean(x.close for x in bars[i-192:i-96])
        rolling=bars[i-31:i+1]; vol=sum(x.volume for x in rolling)
        if vol<=0: continue
        vwap=sum((x.high+x.low+x.close)/3*x.volume for x in rolling)/vol
        relvol=b.volume/max(median(x.volume for x in bars[i-32:i]),1e-12)
        for d in (1,-1):
            attr="bullish" if d==1 else "bearish"
            if ut[i].position!=d or not getattr(ema[i],attr) or not getattr(trend[i],attr): continue
            if d*(b.close-long_avg)<=0 or d*(long_avg-older_avg)<=0: continue
            if not (getattr(rsi[i],attr) or getattr(macd[i],attr)): continue
            breakout=b.close>hi if d==1 else b.close<lo
            first_breakout=breakout and (bars[i-1].close<=max(x.high for x in bars[i-17:i-1]) if d==1 else bars[i-1].close>=min(x.low for x in bars[i-17:i-1]))
            signal=levels(i,d,b.close,atr)
            if signal is None: continue
            if first_breakout: result["trend_breakout"].append(signal)
            if first_breakout and relvol>=1.25 and d*(b.close-vwap)>0:
                result["volume_breakout"].append(signal)
            if d*(bars[i-1].close-vwap)<=0 and d*(b.close-vwap)>0 and relvol>=1:
                result["trend_pullback"].append(signal)
    return result

def simulate(bars, signals, start, end, cost_bps=20):
    """One position per coin; next-open entry; pessimistic same-bar stop first.
    Reference levels are fixed at signal close. Gaps outside levels are skipped.
    No look-ahead in selection, no executable spot shorts or funding simulation.
    """
    trades=[]; busy=-1
    for s in signals:
        i=s.index
        if i<=busy or i+HOLD>=end or i<start: continue
        entry=bars[i+1].open
        if s.direction*(entry-s.stop)<=0 or s.direction*(s.target-entry)<=0: continue
        exit_price=bars[i+HOLD].close; exit_index=i+HOLD; reason="timeout"
        for j in range(i+1,i+HOLD+1):
            b=bars[j]
            stop_hit=b.low<=s.stop if s.direction==1 else b.high>=s.stop
            target_hit=b.high>=s.target if s.direction==1 else b.low<=s.target
            if stop_hit:
                exit_price=min(b.open,s.stop) if s.direction==1 else max(b.open,s.stop)
                exit_index=j; reason="stop"; break
            if target_hit:
                exit_price=s.target; exit_index=j; reason="target"; break
        busy=exit_index
        gross=s.direction*(exit_price/entry-1)
        trades.append({"index":i,"direction":s.direction,"entry":entry,"stop":s.stop,"target":s.target,"exit":exit_price,"exit_index":exit_index,"reason":reason,"gross":gross,"net":gross-cost_bps/10000})
    return trades

def metrics(trades):
    n=len(trades); wins=sum(t["net"]>0 for t in trades)
    gains=sum(max(0,t["net"]) for t in trades); losses=-sum(min(0,t["net"]) for t in trades)
    return {"n":n,"wins":wins,"win_pct":round(100*wins/n,3) if n else None,"mean_net_pct":round(100*(gains-losses)/n,5) if n else None,"profit_factor":round(gains/losses,4) if losses else None,"buy_n":sum(t["direction"]==1 for t in trades),"sell_n":sum(t["direction"]==-1 for t in trades),"target_n":sum(t["reason"]=="target" for t in trades),"stop_n":sum(t["reason"]=="stop" for t in trades)}
