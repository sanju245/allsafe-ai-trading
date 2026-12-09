"""Crypto-only forward paper evidence collector. No real orders, no shared NSE code.
Frozen cross-market candidate remains experimental and has NOT passed release gates.
An observed signal must be recorded BEFORE the simulated entry bar opens.
"""
from dataclasses import dataclass, asdict
from datetime import datetime, UTC
from math import isfinite
from app.indicators.crypto_regime import SYMBOLS, STEP, HOLD
from app.indicators.crypto_cross_market import VERSION, candidates

FREEZE=1796860800000 # 2026-12-10T00:00:00Z
LOOKBACK=480
MAX_OBSERVATION_LAG=30*60*1000
COSTS=(20,40)

@dataclass(frozen=True)
class Observation:
    version:str
    symbol:str
    signal_open:int
    observed_at:int
    entry_open:int
    side:int
    reference:float
    stop:float
    target:float

def observe(history,now):
    if now<FREEZE:return []
    if set(history)!=set(SYMBOLS):raise ValueError("All five markets required")
    current=now//STEP*STEP
    # Only completed candles, strict freshness and alignment.
    if now-current>MAX_OBSERVATION_LAG:return []
    for bars in history.values():
        if len(bars)<LOOKBACK or bars[-1].time!=current-STEP:
            raise ValueError("Missing or stale completed bars")
    sigs=candidates(history)
    out=[]
    # First future candle open, not a retrospectively available entry.
    next_open=current+STEP
    for symbol in SYMBOLS:
        for sig in sigs[symbol]:
            if sig.index!=len(history[symbol])-1:continue
            out.append(Observation(VERSION,symbol,current-STEP,now,next_open,sig.side,sig.reference,sig.stop,sig.target))
    return out

def settle(obs, bars, now):
    if obs.version!=VERSION or obs.symbol not in SYMBOLS or obs.side not in (-1,1):
        raise ValueError("Unexpected observation")
    if obs.signal_open+STEP>obs.observed_at or obs.observed_at>=obs.entry_open or obs.entry_open%STEP or obs.observed_at<FREEZE:
        raise ValueError("Invalid observation chronology")
    if not all(isfinite(x) and x>0 for x in (obs.reference,obs.stop,obs.target)) or obs.side*(obs.reference-obs.stop)<=0 or obs.side*(obs.target-obs.reference)<=0:
        raise ValueError("Invalid levels")
    cutoff=now//STEP*STEP
    eligible=[b for b in bars if obs.entry_open<=b.time<cutoff]
    if not eligible:return {"status":"pending"}
    for k,b in enumerate(eligible):
        if b.time!=obs.entry_open+k*STEP: return {"status":"data_gap"}
        if not all(isfinite(v) for v in (b.open,b.high,b.low,b.close,b.volume)) or not 0<b.low<=min(b.open,b.close)<=max(b.open,b.close)<=b.high or b.volume<0: return {"status":"invalid_data"}
    entry=eligible[0].open
    if obs.side*(entry-obs.stop)<=0 or obs.side*(obs.target-entry)<=0:return {"status":"skipped_gap"}
    for k,b in enumerate(eligible[:HOLD]):
        stop=b.low<=obs.stop if obs.side==1 else b.high>=obs.stop
        target=b.high>=obs.target if obs.side==1 else b.low<=obs.target
        if stop:
            price=min(b.open,obs.stop) if obs.side==1 else max(b.open,obs.stop)
            reason="stop"
        elif target:price=obs.target;reason="target"
        elif k==HOLD-1:price=b.close;reason="timeout"
        else:continue
        gross=obs.side*(price/entry-1)
        return {"status":"closed","entry":entry,"exit":price,"exit_bar":b.time,"reason":reason,"net_by_cost":{str(cost):gross-cost/10000 for cost in COSTS}}
    return {"status":"pending"}
