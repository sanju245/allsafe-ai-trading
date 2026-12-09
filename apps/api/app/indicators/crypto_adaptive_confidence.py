"""Prequential abstention layer for frozen cross-market-v1.
Research only: no live orders or customer signals.
Every candidate is shadow-scored at 40 bps, including rejected candidates.
A decision can only learn from outcomes closed strictly before its bar.
"""
from collections import deque
from heapq import heappush, heappop
from math import sqrt
from statistics import fmean
from app.indicators.crypto_regime import SYMBOLS, HOLD, STEP, simulate, metrics

VERSION="adaptive-confidence-v1"
WINDOW=80
MIN_LABELS=30
PRIOR_N=20
STRESS_BPS=40
MIN_WIN=.45
MIN_SHRUNK_NET=.001

def confidence(values):
    n=len(values)
    wins=sum(x>0 for x in values)
    # Conservative shrinkage towards neutral gross expectancy and 40% win rate.
    win=(wins+.4*PRIOR_N)/(n+PRIOR_N)
    net=sum(values)/(n+PRIOR_N)
    return {"samples":n,"shrunk_win":win,"shrunk_net":net,
            "accept":n>=MIN_LABELS and win>=MIN_WIN and net>=MIN_SHRUNK_NET}

def filter_candidates(history, base_signals):
    accepted={s:[] for s in SYMBOLS}
    outcomes={1:deque(maxlen=WINDOW),-1:deque(maxlen=WINDOW)}
    events=sorted((sig.index,s,sig) for s in SYMBOLS for sig in base_signals[s])
    pending=[]; seq=0; decisions=[]
    for i,s,sig in events:
        # Same-bar labels cannot influence other same-bar decisions.
        while pending and pending[0][0]<i:
            _,_,side,net=heappop(pending)
            outcomes[side].append(net)
        check=confidence(outcomes[sig.side])
        if check["accept"]: accepted[s].append(sig)
        decisions.append({"symbol":s,"index":i,"side":sig.side,**check})
        bars=history[s]
        # Evaluate each shadow signal independently, not merely executed trades.
        # Scheduling a future label is safe: it is unavailable until its exit bar.
        if i+HOLD<len(bars):
            trade=simulate(bars,[sig],i,i+HOLD+1,STRESS_BPS)
            if trade:
                t=trade[0]
                exit_idx=i+(t["exit_time"]-bars[i].time)//STEP
                if exit_idx<=i: raise ValueError("Invalid shadow exit")
                heappush(pending,(exit_idx,seq,sig.side,t["net"]))
                seq+=1
    return accepted,decisions

def report_metrics(trades):
    m=metrics(trades);n=m["n"]
    # Descriptive interval only: correlated trades are not independent.
    if n:
        p=m["wins"]/n;z=1.96;den=1+z*z/n
        mid=(p+z*z/(2*n))/den
        radius=z*sqrt(p*(1-p)/n+z*z/(4*n*n))/den
        m["naive_win_interval_pct"]=[round(100*(mid-radius),2),round(100*(mid+radius),2)]
    else:m["naive_win_interval_pct"]=None
    return m
