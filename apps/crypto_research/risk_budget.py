"""Research only: predeclared spot long/cash portfolio, not a live signal model.
Evaluate untouched rule parameters on previously viewed history (exploratory).
No broker, NSE, leverage, short sales, or customer publication.
"""
from daily_research import COINS, WARM, DAY, history
from datetime import datetime,UTC
from statistics import fmean
from math import isfinite
import json

VERSION="risk-budget-spot-v1"
# Fixed before evaluating. One weekly rebalance; at most two liquid leaders.
# Equal capital slots; 20% per asset maximum, 40% gross maximum.
# Cash is the default; no forced trade in weak or excessively volatile markets.
COSTS=(.002,.004)

def desired(data,i):
    if i<90:return {}
    b=data["BTC"]
    if b[i].close<=fmean(x.close for x in b[i-89:i+1]):return {}
    ranks=[]
    for s in COINS:
        rows=data[s]; close=rows[i].close
        ma=fmean(x.close for x in rows[i-49:i+1])
        momentum=close/rows[i-30].close-1
        atr=fmean(max(rows[j].high-rows[j].low,abs(rows[j].high-rows[j-1].close),abs(rows[j].low-rows[j-1].close)) for j in range(i-13,i+1))
        if close>ma and momentum>0 and .008<=atr/close<=.08:
            ranks.append((momentum,s,min(.20,.005/(2*atr/close))))
    return {s:w for _,s,w in sorted(ranks,reverse=True)[:2]}

def validate(data):
    if set(data)!=set(COINS):raise ValueError("Missing market")
    times=[x.time for x in data["BTC"]]
    if len(times)<92 or any(b-a!=DAY for a,b in zip(times,times[1:])):raise ValueError("Invalid dates")
    for rows in data.values():
        if [x.time for x in rows]!=times:raise ValueError("Misaligned")
        for b in rows:
            if not all(isfinite(v) for v in (b.open,b.high,b.low,b.close,b.volume)) or not 0<b.low<=min(b.open,b.close)<=max(b.open,b.close)<=b.high or b.volume<0:raise ValueError("Invalid candle")

def simulate(data,lo,hi,cost,mode="candidate"):
    # Position quantities held between open-to-open rebalances, cash residual.
    # Fees/slippage applied on both purchases and sales. Last open liquidates.
    cash=1.;qty={s:0. for s in COINS};peak=1.;dd=0.;turnover=0.;entries=0;exits=0;exposures=[]
    for i in range(lo,hi):
        px={s:data[s][i].open for s in COINS}
        equity=cash+sum(qty[s]*px[s] for s in COINS)
        if equity<=0:raise ValueError("Invalid equity")
        if i==hi-1:weights={}
        elif (i-lo)%7==0:
            weights=desired(data,i-1) if mode=="candidate" else ({"BTC":.4} if mode=="btc40" else {})
        else:weights=None
        if weights is not None:
            # Reserve costs before sizing, sell first, then purchase.
            target={s:equity*weights.get(s,0)/(1+cost)/px[s] for s in COINS}
            for s in COINS:
                q=max(0,qty[s]-target[s]);value=q*px[s]
                if q>1e-12:exits+=1
                cash+=value*(1-cost);qty[s]-=q;turnover+=value
            for s in COINS:
                q=min(max(0,target[s]-qty[s]),cash/(px[s]*(1+cost)));value=q*px[s]
                if q>1e-12:entries+=1
                cash-=value*(1+cost);qty[s]+=q;turnover+=value
        equity=cash+sum(qty[s]*px[s] for s in COINS)
        exposure=sum(qty[s]*px[s] for s in COINS)/equity
        exposures.append(exposure)
        peak=max(peak,equity);dd=max(dd,1-equity/peak)
        # Mark at daily close for drawdown reporting (not an intraday max).
        marked=cash+sum(qty[s]*data[s][i].close for s in COINS)
        peak=max(peak,marked);dd=max(dd,1-marked/peak)
        if cash< -1e-10:raise ValueError("Negative cash")
    return {"net_return_pct":round((cash-1)*100,4),"max_daily_mark_drawdown_pct":round(dd*100,4),"avg_gross_exposure_pct":round(fmean(exposures)*100,4),"turnover_initial_capital":round(turnover,4),"buy_orders":entries,"sell_orders":exits}

def audit(data):
    validate(data);n=len(data["BTC"]);lo=91;mid=lo+(n-lo)//2
    if mid-lo<60:raise ValueError("Too little history")
    periods={}
    for label,start,end in (("early",lo,mid),("late",mid,n)):
        p={}
        for cost in COSTS:
            p[str(cost)]={mode:simulate(data,start,end,cost,mode) for mode in ("candidate","btc40","cash")}
        periods[label]={"start":datetime.fromtimestamp(data["BTC"][start].time,UTC).date().isoformat(),"end":datetime.fromtimestamp(data["BTC"][end-1].time,UTC).date().isoformat(),"results":p}
    return {"version":VERSION,"periods":periods,"live_release":False,"note":"Previously examined daily history; exploratory comparison only. Spot buy/cash strategy, no shorting, no intraday stops. Aggregate prices not executable quotes. 20/40 bps EACH side. Compare equal maximum capital exposure and cash, not win rate of standalone directional trades."}

if __name__=="__main__":
    from pathlib import Path
    end=int(datetime.now(UTC).timestamp())//DAY*DAY
    result=audit(history(end))
    Path("crypto-risk-budget-report.json").write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result,indent=2))
