"""Independent third-party research, not production or trading execution.
All input is aggregate daily USD, not executable venue quotes.
"""
from daily_research import COINS, history
from datetime import datetime, UTC
from pathlib import Path
from importlib.metadata import version
import json
import math
import sys

def export():
    end=int(datetime.now(UTC).timestamp())//86400*86400
    data=history(end)
    Path("framework-candles.json").write_text(json.dumps({s:[vars(b) for b in rows] for s,rows in data.items()}))
    print("Validated daily data:",{s:len(rows) for s,rows in data.items()})

def load():
    raw=json.loads(Path("framework-candles.json").read_text())
    if set(raw)!=set(COINS):raise ValueError("Missing market")
    import pandas as pd
    frames={}
    for s,rows in raw.items():
        d=pd.DataFrame(rows)
        if len(d)<180 or not all(math.isfinite(v) for v in d[["open","high","low","close","volume"]].to_numpy().ravel()):raise ValueError("Invalid history")
        if (d.low<=0).any() or (d.low>d[["open","close"]].min(axis=1)).any() or (d.high<d[["open","close"]].max(axis=1)).any() or (d.volume<0).any() or not (d.time.diff().iloc[1:]==86400).all():raise ValueError("Malformed candle")
        d.index=pd.to_datetime(d.time,unit="s",utc=True)
        frames[s]=d.drop(columns="time").rename(columns=str.capitalize)
    if any(not d.index.equals(frames["BTC"].index) for d in frames.values()):raise ValueError("Unaligned history")
    return frames

def baseline_flags(d):
    # Frozen 20/50 trend crossing; no use of the future.
    fast=d.Close.rolling(20).mean()
    slow=d.Close.rolling(50).mean()
    up=(fast>slow)&(fast.shift(1)<=slow.shift(1))
    down=(fast<slow)&(fast.shift(1)>=slow.shift(1))
    return up,down

def check_flags(d,up,down):
    a,b=baseline_flags(d)
    if not (up.to_numpy()==a.to_numpy()).all() or not (down.to_numpy()==b.to_numpy()).all():raise AssertionError("Signal parity failed")

def jesse_check(frames):
    import numpy as np
    import pandas as pd
    from jesse.indicators import sma
    result={}
    for s,d in frames.items():
        def flags(x):
            candles=np.column_stack([x.index.astype("int64")//1_000_000,x.Open,x.Close,x.High,x.Low,x.Volume]).astype(float)
            a=pd.Series(sma(candles,period=20,sequential=True),index=x.index)
            b=pd.Series(sma(candles,period=50,sequential=True),index=x.index)
            return (a>b)&(a.shift(1)<=b.shift(1)),(a<b)&(a.shift(1)>=b.shift(1))
        a,b=flags(d);check_flags(d,a,b)
        for n in (90,140,len(d)-1):
            x,y=flags(d.iloc[:n])
            assert (x==a.iloc[:n]).all() and (y==b.iloc[:n]).all()
        result[s]={"buy_crosses":int(a.sum()),"sell_crosses":int(b.sum()),"prefix_pass":True}
    return {"engine":"Jesse indicators","version":version("jesse"),"results":result,"scope":"Independent SMA signal calculation and prefix tests only; no Jesse fill simulation."}

def freqtrade_check(frames):
    from freqtrade.strategy import IStrategy
    from freqtrade.vendor.qtpylib.indicators import crossed_above,crossed_below
    class ResearchTrend(IStrategy):
        INTERFACE_VERSION=3
        timeframe="1d"
        can_short=False
        startup_candle_count=50
        minimal_roi={"0":100.0}
        stoploss=-.99
        def populate_indicators(self,dataframe,metadata):
            dataframe["fast"]=dataframe.close.rolling(20).mean()
            dataframe["slow"]=dataframe.close.rolling(50).mean()
            return dataframe
        def populate_entry_trend(self,dataframe,metadata):
            dataframe["enter_long"]=crossed_above(dataframe.fast,dataframe.slow).astype(int)
            return dataframe
        def populate_exit_trend(self,dataframe,metadata):
            dataframe["exit_long"]=crossed_below(dataframe.fast,dataframe.slow).astype(int)
            return dataframe
    strategy=ResearchTrend(config={})
    result={}
    for s,d in frames.items():
        def flags(x):
            frame=x.rename(columns=str.lower).copy()
            frame=strategy.populate_indicators(frame,{})
            frame=strategy.populate_entry_trend(frame,{})
            frame=strategy.populate_exit_trend(frame,{})
            return frame.enter_long.astype(bool),frame.exit_long.astype(bool)
        a,b=flags(d);check_flags(d,a,b)
        for n in (90,140,len(d)-1):
            x,y=flags(d.iloc[:n])
            assert (x==a.iloc[:n]).all() and (y==b.iloc[:n]).all()
        result[s]={"buy_crosses":int(a.sum()),"sell_crosses":int(b.sum()),"prefix_pass":True}
    return {"engine":"Freqtrade IStrategy","version":version("freqtrade"),"results":result,"scope":"Strategy entry/exit adapter and prefix tests only; not exchange backtesting or live trading."}

def independent_backtest(frames):
    from backtesting import Backtest,Strategy
    from backtesting.lib import crossover
    import pandas as pd
    class Trend(Strategy):
        def init(self):
            self.fast=self.I(lambda a:pd.Series(a).rolling(20).mean().to_numpy(),self.data.Close)
            self.slow=self.I(lambda a:pd.Series(a).rolling(50).mean().to_numpy(),self.data.Close)
        def next(self):
            if self.position and crossover(self.slow,self.fast):self.position.close()
            elif not self.position and crossover(self.fast,self.slow):self.buy(size=.2)
    result={}
    for s,d in frames.items():
        # Use disjoint evaluation slices; each has its own 50-day warm-up.
        # Previously viewed history, diagnostic only, no selection or optimization.
        mid=len(d)//2
        result[s]={}
        for label,segment in (("early",d.iloc[:mid]),("late",d.iloc[mid:])):
            result[s][label]={}
            for fee in (.002,.004):
                stats=Backtest(segment,Trend,cash=1000000,commission=fee,trade_on_close=False,exclusive_orders=True,finalize_trades=True).run()
                def clean(k):
                    v=float(stats[k]);return round(v,4) if math.isfinite(v) else None
                result[s][label][str(fee)]={"start":str(segment.index[50].date()),"end":str(segment.index[-1].date()),"trades":int(stats["# Trades"]),"return_pct":clean("Return [%]"),"drawdown_pct":clean("Max. Drawdown [%]"),"win_pct":clean("Win Rate [%]"),"profit_factor":clean("Profit Factor")}
    return {"engine":"Backtesting.py","version":version("backtesting"),"results":result,"scope":"Independent spot long/cash trend candidate; 20% allocation, next open, both-side fees, integer unit sizing, terminal liquidation. Not identical to existing directional replay. Reused daily history."}

if __name__=="__main__":
    mode=sys.argv[1]
    if mode=="export":export()
    else:
        report={"live_release":False,"data":"CoinLore aggregate daily USD, previously examined history",**{"jesse":jesse_check,"freqtrade":freqtrade_check,"backtesting":independent_backtest}[mode](load())}
        Path("framework-"+mode+".json").write_text(json.dumps(report,indent=2)+"\n")
        print(json.dumps(report,indent=2))
