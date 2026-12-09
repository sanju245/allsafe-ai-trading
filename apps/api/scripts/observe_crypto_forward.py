"""Run at each 4h candle close to record a future-only observation.
Store the output in immutable private evidence storage; do not backfill observations.
"""
import sys,json,hashlib
from pathlib import Path
from datetime import datetime, UTC
from dataclasses import asdict
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.indicators.crypto_regime import SYMBOLS,STEP,fetch_bars
from app.indicators.crypto_cross_market import VERSION
from app.indicators.crypto_paper_observer import FREEZE,LOOKBACK,observe

def main():
    started=int(datetime.now(UTC).timestamp()*1000)
    end=started//STEP*STEP
    result={"version":VERSION,"mode":"forward observation only","observed_at":None,"signals":[],"live_release":False,"status":"before_freeze"}
    if started>=FREEZE:
        history={s:fetch_bars(s,end-LOOKBACK*STEP,end) for s in SYMBOLS}
        now=int(datetime.now(UTC).timestamp()*1000)
        result["observed_at"]=datetime.fromtimestamp(now/1000,UTC).isoformat()
        result["status"]="observed" if now//STEP*STEP==end and now-end<=30*60*1000 else "missed_observation_window"
        if result["status"]=="observed":
            result["signals"]=[asdict(x) for x in observe(history,now)]
    src=Path(__file__).resolve().parents[1]/"app"/"indicators"
    result["code_sha256"]={p:hashlib.sha256((src/p).read_bytes()).hexdigest() for p in ("crypto_cross_market.py","crypto_regime.py","crypto_paper_observer.py")}
    Path("crypto-paper-observation.json").write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps({"status":result["status"],"count":len(result["signals"]),"code_sha256":result["code_sha256"],"live_release":False},indent=2));return 0
if __name__=="__main__":raise SystemExit(main())
