"""Frozen online learning diagnostic, never an independent prospective test."""
import sys,json
from pathlib import Path
from datetime import datetime,UTC
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.indicators.crypto_regime import SYMBOLS,STEP,WARM,fetch_bars,simulate
from app.indicators.crypto_cross_market import candidates
from app.indicators.crypto_adaptive_confidence import VERSION,filter_candidates,report_metrics

def ms(s):return int(datetime.fromisoformat(s).replace(tzinfo=UTC).timestamp()*1000)
START=ms("2024-06-12")
END=ms("2026-12-09")
def main():
    history={s:fetch_bars(s,START-WARM*STEP,END) for s in SYMBOLS}
    base=candidates(history);filtered,decisions=filter_candidates(history,base)
    periods={}
    for name,a,b in [("2024_25",START,ms("2025-06-12")),("2025_26",ms("2025-06-12"),ms("2026-06-12")),("recent",ms("2026-06-12"),END)]:
        lo=WARM+(a-START)//STEP;hi=WARM+(b-START)//STEP
        results={}
        for s in SYMBOLS:
            original=simulate(history[s],base[s],lo,hi,20)
            selected=simulate(history[s],filtered[s],lo,hi,20)
            stress=simulate(history[s],filtered[s],lo,hi,40)
            m=report_metrics(selected);sm=report_metrics(stress)
            results[s]={"baseline":report_metrics(original),"adaptive":m,"stress":sm,"buy":report_metrics([t for t in selected if t["side"]==1]),"sell":report_metrics([t for t in selected if t["side"]==-1]),"candidate_count":sum(lo<=x.index<hi for x in base[s]),"accepted_count":sum(lo<=x.index<hi for x in filtered[s]),"passes":m["n"]>=50 and min(m["buy_n"],m["sell_n"])>=10 and (m["profit_factor"] or 0)>=1.25 and (m["mean_net_pct"] or 0)>0 and (sm["mean_net_pct"] or 0)>0}
        periods[name]=results
    report={"version":VERSION,"periods":periods,"live_release":False,"note":"All history previously inspected. Online label availability enforced; overlapping shadow labels and correlated coin trades make naive intervals descriptive only. No borrow/funding or actual fill evidence."}
    Path("crypto-adaptive-report.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2));return 0
if __name__=="__main__":raise SystemExit(main())
