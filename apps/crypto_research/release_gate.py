"""Offline crypto-only evidence gate. Never authorizes a production release.
Inputs must be independently retrieved from immutable, timestamped observation records.
No NSE dependencies, execution, database writes, or network calls.
"""
from datetime import datetime, UTC
from math import isfinite
from daily_research import COINS,DAY,metrics

FREEZE=int(datetime(2026,12,10,tzinfo=UTC).timestamp())
MIN_TRADES=50
MIN_SIDE=10
MIN_DAYS=90
COSTS=(.002,.004)

def assess(records, now, frozen_digest):
    """Recompute per-coin paper diagnostics, rejecting overlaps and invalid chronology."""
    if not isinstance(now,int) or now<FREEZE or not isinstance(frozen_digest,str) or len(frozen_digest)!=64 or any(c not in "0123456789abcdef" for c in frozen_digest):
        raise ValueError("Invalid evaluation context")
    keys=set()
    groups={s:[] for s in COINS}
    for r in records:
        coin=r["symbol"];side=r["side"]; observed=r["observed"]; signal=r["signal_open"]; entry=r["entry_open"]; exit_at=r["exit_close"]
        if coin not in groups or type(side) is not int or side not in (-1,1) or r["candidate_sha256"]!=frozen_digest:
            raise ValueError("Invalid observation identity")
        if any(type(t) is not int for t in (observed,signal,entry,exit_at)) or not FREEZE<=observed<entry<exit_at<=now or signal+DAY>observed or signal%DAY or entry%DAY or exit_at%DAY:
            raise ValueError("Non-prospective or malformed observation")
        if not isinstance(r["evidence_id"],str) or not r["evidence_id"].strip() or r["evidence_id"] in keys:
            raise ValueError("Missing or duplicate evidence identifier")
        keys.add(r["evidence_id"])
        if any(type(r[k]) not in (float,int) or not isfinite(r[k]) or r[k]<=0 for k in ("entry_price","exit_price")):
            raise ValueError("Invalid paper fill")
        groups[coin].append(r)
    result={}
    for coin,items in groups.items():
        items.sort(key=lambda r:r["entry_open"])
        if any(b["entry_open"]<a["exit_close"] for a,b in zip(items,items[1:])):
            raise ValueError("Overlapping positions")
        gross=[(r["side"],r["side"]*(r["exit_price"]/r["entry_price"]-1)) for r in items]
        if any(not isfinite(v) for _,v in gross):raise ValueError("Invalid return")
        normal=metrics([{"side":s,"net":v-COSTS[0]} for s,v in gross])
        stress=metrics([{"side":s,"net":v-COSTS[1]} for s,v in gross])
        days=(items[-1]["exit_close"]-items[0]["observed"])/DAY if items else 0
        blockers=[]
        if normal["n"]<MIN_TRADES:blockers.append("sample_size")
        if min(normal["buy_n"],normal["sell_n"])<MIN_SIDE:blockers.append("direction_coverage")
        if days<MIN_DAYS:blockers.append("observation_duration")
        if (normal["profit_factor"] or 0)<1.25:blockers.append("profit_factor")
        if (normal["mean_net_pct"] or 0)<=0 or (stress["mean_net_pct"] or 0)<=0:blockers.append("cost_stress")
        result[coin]={"normal":normal,"stress":stress,"days":days,"numerical_gates_met":not blockers,"blockers":blockers}
    return {"results":result,"all_numerical_gates_met":all(v["numerical_gates_met"] for v in result.values()),"live_release":False,"evidence_provenance_verified":False,"note":"Numerical diagnostics only. Independently verify original observation receipt timestamps, candidate digest, source rights, complete signal coverage, execution assumptions and custody. Never backfill historical trades or infer live release from this tool."}
