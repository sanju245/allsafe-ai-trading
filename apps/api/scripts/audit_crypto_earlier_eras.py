"""Historical robustness audit of the frozen, unchanged cross-market candidate.
This period was not used in the previous documented 2024–2026 evaluations.
It is historical only; no claim of prospective or independent third-party proof.
"""
import sys,json
from pathlib import Path
from datetime import datetime,UTC
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.indicators.crypto_regime import SYMBOLS,STEP,WARM,fetch_bars
from app.indicators.crypto_cross_market import VERSION,candidates,evaluate
def ms(s):return int(datetime.fromisoformat(s).replace(tzinfo=UTC).timestamp()*1000)
START=ms("2021-06-12")
END=ms("2024-06-12")
def gate(a,b):
    return a["n"]>=50 and min(a["buy_n"],a["sell_n"])>=10 and (a["profit_factor"] or 0)>=1.25 and (a["mean_net_pct"] or 0)>0 and (b["mean_net_pct"] or 0)>0
def main():
    history={s:fetch_bars(s,START-WARM*STEP,END) for s in SYMBOLS}
    signals=candidates(history)
    periods={}
    for year in (2021,2022,2023):
        start=ms(f"{year}-06-12");end=ms(f"{year+1}-06-12")
        a=WARM+(start-START)//STEP;b=WARM+(end-START)//STEP
        normal=evaluate(history,signals,a,b,20);stress=evaluate(history,signals,a,b,40)
        periods[str(year)]={s:{"normal":normal[s],"stress":stress[s],"gate":gate(normal[s]["all"],stress[s]["all"])} for s in SYMBOLS}
    report={"version":VERSION,"start":"2021-06-12","end_exclusive":"2024-06-12","periods":periods,"live_release":False,"note":"Frozen cross-market-v1 unchanged. Prior documented backtests used 2024–2026; these earlier eras are additional historical diagnostics only. No actual order fills or funding."}
    Path("crypto-earlier-era-report.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2));return 0
if __name__=="__main__":raise SystemExit(main())
