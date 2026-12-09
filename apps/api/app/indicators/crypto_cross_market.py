"""Frozen research candidate: cross-market confirmation, completed 4h bars only.
No customer signals or order execution. Parameters fixed before replay.
"""
from math import isfinite
from statistics import fmean, median
from app.indicators.crypto_regime import SYMBOLS, STEP, WARM, make_signal, simulate, metrics

VERSION = "cross-market-v1"
LOOKBACK = 42
FAST = 12
SLOW = 60

def signed_return(bars, i, length):
    return bars[i].close / bars[i-length].close - 1

def candidates(history):
    if set(history) != set(SYMBOLS):
        raise ValueError("All five markets required")
    timeline = [b.time for b in history[SYMBOLS[0]]]
    if any(b-a != STEP for a,b in zip(timeline,timeline[1:])):
        raise ValueError("Non-contiguous timestamps")
    for bars in history.values():
        if [b.time for b in bars] != timeline:
            raise ValueError("Markets must be timestamp aligned")
        if any(not all(isfinite(x) for x in (b.open,b.high,b.low,b.close,b.volume)) or not 0<b.low<=min(b.open,b.close)<=max(b.open,b.close)<=b.high or b.volume<0 for b in bars):
            raise ValueError("Invalid candles")
    result = {s:[] for s in SYMBOLS}
    previous = {s:0 for s in SYMBOLS}
    for i in range(WARM,len(timeline)):
        # Market context deliberately uses only the prior completed bar.
        context = {s:signed_return(history[s],i-1,LOOKBACK) for s in SYMBOLS}
        breadth = sum(x>0 for x in context.values())
        for s in SYMBOLS:
            bars=history[s]; b=bars[i]
            momentum=signed_return(bars,i,LOOKBACK)
            recent=signed_return(bars,i,FAST)
            benchmark=median(context[k] for k in SYMBOLS if k!=s)
            fast=fmean(x.close for x in bars[i-FAST+1:i+1])
            slow=fmean(x.close for x in bars[i-SLOW+1:i+1])
            atr=fmean(max(bars[j].high-bars[j].low,abs(bars[j].high-bars[j-1].close),abs(bars[j].low-bars[j-1].close)) for j in range(i-19,i+1))
            vol=median(x.volume for x in bars[i-42:i])
            direction=0
            if .004<=atr/b.close<=.045 and vol>0 and b.volume>=.8*vol:
                for side in (1,-1):
                    broad=(breadth>=4 if side==1 else breadth<=1)
                    if broad and side*context["BTCUSDT"]>0 and side*(momentum-benchmark)>0 and side*momentum>=.02 and side*recent>0 and side*(fast-slow)>0 and side*(b.close-fast)>0:
                        direction=side
            if direction and direction!=previous[s]:
                signal=make_signal(i,direction,b.close,atr)
                if signal: result[s].append(signal)
            previous[s]=direction
    return result

def evaluate(history,signals,start,end,cost):
    results={}
    for symbol in SYMBOLS:
        trades=simulate(history[symbol],signals[symbol],start,end,cost)
        equity=1.0; peak=1.0; max_drawdown=0.0
        # Unlevered 1% notional per trade for normalized illustrative drawdown.
        for trade in trades:
            equity*=1+.01*trade["net"]
            peak=max(peak,equity); max_drawdown=max(max_drawdown,1-equity/peak)
        results[symbol]={"all":metrics(trades),"buy":metrics([t for t in trades if t["side"]==1]),"sell":metrics([t for t in trades if t["side"]==-1]),"illustrative_drawdown_pct":round(100*max_drawdown,5)}
    return results
