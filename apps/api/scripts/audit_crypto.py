"""Research-only 24/7 replay of the AllSafe indicator engine. No order placement."""
import argparse, json, math, sys
from dataclasses import dataclass
from datetime import datetime, timedelta, UTC
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.indicators.decision import calculate_decisions
from app.indicators.ema import calculate_ema_trend
from app.indicators.macd import calculate_macd
from app.indicators.rsi import calculate_rsi
from app.indicators.supertrend import calculate_supertrend
from app.indicators.ut_bot import calculate_ut_bot
from app.market_data.timeframes import Timeframe

SYMBOLS = ('BTCUSDT','ETHUSDT','BNBUSDT','XRPUSDT','SOLUSDT')
STEP = 900_000
HOLD = 4
WARMUP = 200
BASE = 'https://data-api.binance.vision/api/v3/klines'

@dataclass(frozen=True)
class Bar:
    timestamp: datetime
    instrument: str
    open: float
    high: float
    low: float
    close: float
    volume: float
    timeframe: Timeframe = Timeframe.M15

def get_bars(symbol, start, end):
    if symbol not in SYMBOLS or start % STEP or end % STEP or end <= start:
        raise ValueError('Invalid symbol or aligned period')
    rows = []
    cursor = start
    while cursor < end:
        query = urlencode(dict(symbol=symbol, interval='15m', startTime=cursor, endTime=end-1, limit=1000))
        with urlopen(BASE+'?'+query, timeout=20) as resp:
            batch = json.load(resp)
        if not isinstance(batch, list) or not batch:
            raise ValueError('Missing market data')
        for r in batch:
            t = int(r[0]); o,h,l,c,v = map(float,r[1:6])
            if t != cursor or t >= end or int(r[6]) != t+STEP-1:
                raise ValueError('Gap, duplicate or invalid close time')
            if not all(math.isfinite(x) for x in (o,h,l,c,v)) or not 0<l<=min(o,c)<=max(o,c)<=h or v<0:
                raise ValueError('Invalid OHLCV')
            rows.append(Bar(datetime.fromtimestamp(t/1000,UTC),symbol,o,h,l,c,v))
            cursor += STEP
    return rows

def signals(bars):
    baseline = [str(p.decision) for p in calculate_decisions(bars)]
    ut, ema, rsi, macd, trend = (fn(bars) for fn in (calculate_ut_bot,calculate_ema_trend,calculate_rsi,calculate_macd,calculate_supertrend))
    continuous = ['WAIT']*len(bars)
    previous = None
    for i in range(50,len(bars)):
        prior = bars[i-16:i]
        direction = 1 if bars[i].close>max(b.high for b in prior) else -1 if bars[i].close<min(b.low for b in prior) else 0
        if not direction:
            previous = None
            continue
        attr = 'bullish' if direction==1 else 'bearish'
        aligned = ut[i].position==direction and getattr(ema[i],attr) is True and getattr(trend[i],attr) is True and (getattr(rsi[i],attr) is True or getattr(macd[i],attr) is True)
        if aligned and previous != direction:
            continuous[i] = 'BUY' if direction==1 else 'SELL'
            previous = direction
    return {'existing_nse_rules':baseline,'candidate_rolling_4h':continuous}

def score(bars, actions, start, end, cost_bps):
    result = {}
    for side in ('BUY','SELL'):
        d = 1 if side=='BUY' else -1
        returns=[]
        for i,a in enumerate(actions):
            if a!=side or not start<=bars[i].timestamp<end or i+HOLD>=len(bars): continue
            if bars[i+HOLD].timestamp+timedelta(minutes=15)>end: continue
            entry=bars[i+1].open; exit=bars[i+HOLD].close
            returns.append(d*(exit/entry-1))
        n=len(returns); net=[r-cost_bps/10000 for r in returns]
        result[side]={'signals':n,'direction_wins':sum(r>0 for r in returns),'direction_accuracy_pct':100*sum(r>0 for r in returns)/n if n else None,'net_wins':sum(r>0 for r in net),'net_win_pct':100*sum(r>0 for r in net)/n if n else None,'mean_net_return_pct':100*sum(net)/n if n else None}
    n=sum(x['signals'] for x in result.values()); w=sum(x['direction_wins'] for x in result.values())
    result['all']={'signals':n,'direction_wins':w,'direction_accuracy_pct':100*w/n if n else None}
    return result

def main():
    p=argparse.ArgumentParser(); p.add_argument('--end',default='2026-12-09',help='exclusive UTC date'); p.add_argument('--cost-bps',type=float,default=20); p.add_argument('--output',type=Path,default=Path('crypto-audit.json')); args=p.parse_args()
    if not math.isfinite(args.cost_bps) or args.cost_bps<0: p.error('invalid cost')
    end=datetime.fromisoformat(args.end).replace(tzinfo=UTC); end_ms=int(end.timestamp()*1000)
    report={'end_exclusive_utc':end.isoformat(),'source':BASE,'interval':'15m','holding_bars':HOLD,'assumed_round_trip_cost_bps':args.cost_bps,'results':{},'errors':{}}
    for symbol in SYMBOLS:
        try:
            bars=get_bars(symbol,end_ms-(30*96+WARMUP)*STEP,end_ms)
            variants=signals(bars)
            report['results'][symbol]={str(days):{name:score(bars,actions,end-timedelta(days=days),end,args.cost_bps) for name,actions in variants.items()} for days in (7,30)}
        except Exception as e: report['errors'][symbol]=str(e)
    args.output.write_text(json.dumps(report,indent=2)+'\n'); print(json.dumps(report,indent=2)); return bool(report['errors'])

if __name__=='__main__': raise SystemExit(main())
