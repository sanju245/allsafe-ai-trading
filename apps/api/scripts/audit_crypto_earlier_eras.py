"""Additional historical robustness audit, no parameter tuning or missing-bar imputation."""
import sys,json,math,time
from pathlib import Path
from datetime import datetime,UTC
from urllib.parse import urlencode
from urllib.request import urlopen
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.indicators.crypto_regime import SYMBOLS,STEP,WARM,BASE,Bar,simulate,metrics
from app.indicators.crypto_cross_market import VERSION,candidates
def ms(s):return int(datetime.fromisoformat(s).replace(tzinfo=UTC).timestamp()*1000)
START=ms("2021-06-12")
END=ms("2024-06-12")
def fetch_sparse(symbol,start,end):
    result={};cursor=start;quarantined=set();issues=[]
    while cursor<end:
        url=BASE+"?"+urlencode(dict(symbol=symbol,interval="4h",startTime=cursor,endTime=end-1,limit=1000))
        for attempt in range(3):
            try:
                with urlopen(url,timeout=20) as r:rows=json.load(r)
                break
            except Exception:
                if attempt==2:raise
                time.sleep(2**attempt)
        if not isinstance(rows,list):raise ValueError("Invalid response")
        if not rows:break
        next_cursor=cursor
        for row in sorted(rows,key=lambda r:int(r[0])):
            t=int(row[0])
            if t>=end:continue
            next_cursor=max(next_cursor,t+STEP)
            o,h,l,c,v=map(float,row[1:6])
            valid=t>=cursor and t%STEP==0 and int(row[6])==t+STEP-1 and all(math.isfinite(x) for x in (o,h,l,c,v)) and 0<l<=min(o,c)<=max(o,c)<=h and v>=0
            if not valid or t in result or t in quarantined:
                result.pop(t,None);quarantined.add(t)
                if len(issues)<20:issues.append({"time":t,"close_time":int(row[6]),"cursor":cursor})
                continue
            result[t]=Bar(t,o,h,l,c,v)
        if next_cursor<=cursor:raise ValueError(f"{symbol}: pagination did not advance at {cursor}")
        cursor=next_cursor
    return result,{"quarantined":len(quarantined),"examples":issues}
def gate(a,b):
    return a["n"]>=50 and min(a["buy_n"],a["sell_n"])>=10 and (a["profit_factor"] or 0)>=1.25 and (a["mean_net_pct"] or 0)>0 and (b["mean_net_pct"] or 0)>0
def main():
    begin=START-WARM*STEP
    fetched={s:fetch_sparse(s,begin,END) for s in SYMBOLS}
    maps={s:v[0] for s,v in fetched.items()}
    issues={s:v[1] for s,v in fetched.items()}
    common=sorted(set.intersection(*(set(m) for m in maps.values())))
    segments=[]
    for t in common:
        if not segments or t!=segments[-1][-1]+STEP:segments.append([])
        segments[-1].append(t)
    batches=[]
    for segment in segments:
        if len(segment)<=WARM:continue
        h={s:[maps[s][t] for t in segment] for s in SYMBOLS}
        batches.append((segment,h,candidates(h)))
    if not batches:raise ValueError("No sufficient contiguous common data")
    periods={}
    for year in (2021,2022,2023):
        start=ms(f"{year}-06-12");end=ms(f"{year+1}-06-12")
        trades={s:{20:[],40:[]} for s in SYMBOLS};usable=0
        for seg,h,sigs in batches:
            lo=max(WARM,0,(start-seg[0])//STEP);hi=min(len(seg),(end-seg[0])//STEP)
            if hi<=lo:continue
            usable+=hi-lo
            for s in SYMBOLS:
                for cost in (20,40):
                    trades[s][cost].extend(simulate(h[s],sigs[s],lo,hi,cost))
        out={}
        for s in SYMBOLS:
            n=metrics(trades[s][20]);stress=metrics(trades[s][40])
            out[s]={"normal":n,"stress":stress,"gate":gate(n,stress) and usable/((end-start)//STEP)>=.95}
        periods[str(year)]={"usable_bars":usable,"expected_bars":(end-start)//STEP,"results":out}
    report={"version":VERSION,"start":"2021-06-12","end_exclusive":"2024-06-12","source":"Binance spot 4h","missing_by_coin":{s:(END-begin)//STEP-len(m) for s,m in maps.items()},"data_quality_issues":issues,"common_segments":len(segments),"usable_segments":len(batches),"periods":periods,"live_release":False,"note":"No imputation. Gaps split segments, reset warmup and prevent trades spanning missing bars. Additional earlier eras are historical diagnostics only; no funding or real fills."}
    Path("crypto-earlier-era-report.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2));return 0
if __name__=="__main__":raise SystemExit(main())
