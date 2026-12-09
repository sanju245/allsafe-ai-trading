"""One fixed candidate, no selection on evaluation data.
All historical segments are diagnostic; future paper period starts after freeze.
"""
import json,sys
from pathlib import Path
from datetime import datetime,UTC
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.indicators.crypto_regime import SYMBOLS,STEP,WARM,fetch_bars,metrics,simulate
from app.indicators.crypto_cross_market import VERSION,candidates,evaluate

def ms(s):return int(datetime.fromisoformat(s).replace(tzinfo=UTC).timestamp()*1000)
START=ms("2024-06-12")
FREEZE=ms("2026-12-10")
END=ms("2026-12-09")
def gate(a,b):
    return a["n"]>=50 and min(a["buy_n"],a["sell_n"])>=10 and (a["profit_factor"] or 0)>=1.25 and (a["mean_net_pct"] or 0)>0 and (b["mean_net_pct"] or 0)>0
def main():
    import argparse
    p=argparse.ArgumentParser();p.add_argument("--prospective",action="store_true");args=p.parse_args()
    start=FREEZE if args.prospective else START
    end=int(datetime.now(UTC).timestamp()*1000)//STEP*STEP if args.prospective else END
    if end<=start:
        print("Prospective period has not started");return 0
    history={s:fetch_bars(s,start-WARM*STEP,end) for s in SYMBOLS}
    signals=candidates(history)
    periods={"prospective":(start,end)} if args.prospective else {"2024_25":(START,ms("2025-06-12")),"2025_26":(ms("2025-06-12"),ms("2026-06-12")),"recent":(ms("2026-06-12"),END)}
    out={}
    for name,(a,b) in periods.items():
        lo=WARM+(a-start)//STEP;hi=WARM+(b-start)//STEP
        normal=evaluate(history,signals,lo,hi,20);stress=evaluate(history,signals,lo,hi,40)
        baseline={}
        for s in SYMBOLS:
            bars=history[s]
            baseline[s]=round(100*(bars[hi-1].close/bars[lo].open-1)-.2,5)
        out[name]={"from":datetime.fromtimestamp(a/1000,UTC).isoformat(),"until":datetime.fromtimestamp(b/1000,UTC).isoformat(),"normal":normal,"stress":stress,"buy_hold_net_pct":baseline,"passes":{s:gate(normal[s]["all"],stress[s]["all"]) for s in SYMBOLS}}
    result={"version":VERSION,"source":"Binance spot internal research","interval":"4h","mode":"prospective" if args.prospective else "historical_diagnostic","freeze_utc":"2026-12-10T00:00:00Z","periods":out,"live_release":False,"limitations":"Prior historical segments have already been examined with other strategies. Hypothetical SELL only, no borrow/funding, no live execution or market data redistribution. Prospective replay must use immutable frozen candidate and independent evidence; not equivalent to actual paper fills."}
    Path("crypto-cross-market-report.json").write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result,indent=2));return 0
if __name__=="__main__":raise SystemExit(main())
