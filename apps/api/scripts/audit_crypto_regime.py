"""Research-only 4h replay. Earlier historical holdout is not prospective proof."""
import sys,json
from pathlib import Path
from datetime import datetime,UTC
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.indicators.crypto_regime import *
def ms(s): return int(datetime.fromisoformat(s).replace(tzinfo=UTC).timestamp()*1000)
START=ms("2024-06-12"); SPLIT=ms("2025-06-12"); OLD_END=ms("2026-06-12"); END=ms("2026-12-09")
def gate(m,stress):
    return m["n"]>=50 and min(m["buy_n"],m["sell_n"])>=10 and (m["profit_factor"] or 0)>=1.25 and (m["mean_net_pct"] or 0)>0 and (stress["mean_net_pct"] or 0)>0
def main():
    bars={}; signals={}; errors={}
    for s in SYMBOLS:
        try:
            bars[s]=fetch_bars(s,START-WARM*STEP,END); signals[s]=candidates(bars[s])
        except Exception as exc: errors[s]=str(exc)
    if errors:
        print(json.dumps({"errors":errors})); return 1
    a=WARM; b=a+(SPLIT-START)//STEP; c=a+(OLD_END-START)//STEP; d=a+(END-START)//STEP
    calibration={}
    for mode in MODES:
        calibration[mode]=metrics([t for s in SYMBOLS for t in simulate(bars[s],signals[s][mode],a,b,20)])
    eligible=[m for m in MODES if calibration[m]["n"]>=100 and (calibration[m]["mean_net_pct"] or 0)>0]
    selected=max(eligible,key=lambda m:calibration[m]["mean_net_pct"]) if eligible else None
    # If no positive candidate, report least-bad diagnostic only, never pass it.
    diagnostic=selected or max(MODES,key=lambda m:calibration[m]["mean_net_pct"] if calibration[m]["mean_net_pct"] is not None else -999)
    results={}; trades=[]
    for s in SYMBOLS:
        old=simulate(bars[s],signals[s][diagnostic],b,c,20)
        recent=simulate(bars[s],signals[s][diagnostic],c,d,20)
        old_stress=metrics(simulate(bars[s],signals[s][diagnostic],b,c,40))
        recent_stress=metrics(simulate(bars[s],signals[s][diagnostic],c,d,40))
        om,rm=metrics(old),metrics(recent)
        results[s]={"earlier_holdout":om,"earlier_stress":old_stress,"recent_previously_examined":rm,"recent_stress":recent_stress,"paper_review_eligible":bool(selected and gate(om,old_stress) and gate(rm,recent_stress))}
        trades.extend({"symbol":s,"period":period,**t} for period,items in (("earlier_holdout",old),("recent",recent)) for t in items)
    report={"source":BASE,"interval":"4h","calibration":"2024-06-12 to 2025-06-12 UTC (end exclusive)","earlier_holdout":"2025-06-12 to 2026-06-12 UTC (end exclusive)","recent_previously_examined":"2026-06-12 to 2026-12-09 UTC (end exclusive)","cost_bps":[20,40],"calibration_results":calibration,"selected":selected,"diagnostic":diagnostic,"results":results,"live_release":False,"errors":errors,"limitations":"Hypothetical directional SELL, no actual borrow/funding, slippage only through cost assumptions, no prospective paper evidence."}
    Path("crypto-regime-report.json").write_text(json.dumps(report,indent=2)+"\n")
    # Only internal aggregate report is logged/artifacted; no raw market-data redistribution.
    print(json.dumps(report,indent=2)); return 0
if __name__=="__main__": raise SystemExit(main())
