"""Fixed 180-day research protocol; final 90 days held out from selection."""
import json, sys
from pathlib import Path
from datetime import datetime, UTC
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from audit_crypto import get_bars, SYMBOLS, STEP
from app.indicators.crypto_research import candidates, simulate, metrics, VARIANTS
END=datetime(2026,12,9,tzinfo=UTC)
WARM=240
N=96
def main():
    end=int(END.timestamp()*1000)
    train=(WARM,WARM+90*N); holdout=(train[1],WARM+180*N)
    history={}; signals={}; errors={}
    for symbol in SYMBOLS:
        try:
            bars=get_bars(symbol,end-(180*N+WARM)*STEP,end)
            history[symbol]=bars; signals[symbol]=candidates(bars)
        except Exception as e: errors[symbol]=str(e)
    if errors:
        print(json.dumps({"errors":errors})); return 1
    calibration={}
    for name in VARIANTS:
        trades=[t for s in SYMBOLS for t in simulate(history[s],signals[s][name],*train,20)]
        calibration[name]=metrics(trades)
    eligible=[name for name in VARIANTS if calibration[name]["n"]>=100 and calibration[name]["mean_net_pct"] is not None]
    selected=max(eligible,key=lambda name:calibration[name]["mean_net_pct"]) if eligible else None
    results={}; all_trades=[]
    for s in SYMBOLS:
        if selected is None: continue
        trades=simulate(history[s],signals[s][selected],*holdout,20)
        stress=simulate(history[s],signals[s][selected],*holdout,40)
        first60=simulate(history[s],signals[s][selected],holdout[0],holdout[0]+60*N,20)
        last30=simulate(history[s],signals[s][selected],holdout[0]+60*N,holdout[1],20)
        m=metrics(trades); sm=metrics(stress)
        gate=(m["n"]>=50 and min(m["buy_n"],m["sell_n"])>=10 and (m["profit_factor"] or 0)>=1.25 and (m["mean_net_pct"] or 0)>0 and (sm["mean_net_pct"] or 0)>0)
        results[s]={"90d":m,"stress_40bps":sm,"first60":metrics(first60),"last30":metrics(last30),"eligible_for_paper_review":gate}
        all_trades.extend({"symbol":s,**t} for t in trades)
    report={"end_exclusive_utc":END.isoformat(),"calibration_days":90,"holdout_days":90,"note":"Historical holdout only; last 30 days previously examined. No independent future validation. Directional SELL is hypothetical, not spot short execution.","calibration":calibration,"selected":selected,"results":results,"pooled":metrics(all_trades),"live_release":False,"errors":errors}
    Path("crypto-walkforward.json").write_text(json.dumps(report,indent=2)+"\n")
    Path("crypto-walkforward-trades.json").write_text(json.dumps(all_trades)+"\n")
    print(json.dumps(report,indent=2)); return 0
if __name__=="__main__": raise SystemExit(main())
