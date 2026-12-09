import unittest
from daily_research import *
class TestDaily(unittest.TestCase):
    def data(self,n=180):
        return {s:[Bar((20000+i)*DAY,200+i*.2,203+i*.2,197+i*.2,200+i*.2,100) for i in range(n)] for s in COINS}
    def test_causal(self):
        data=self.data()
        full=candidates(data);short=candidates({s:b[:120] for s,b in data.items()})
        for s in COINS:self.assertEqual([x for x in full[s] if x.index<120],short[s])
    def test_parse(self):
        end=20100*DAY
        raw={str(i):[(20000+i)*DAY,10,12,9,11,1] for i in range(101)}
        self.assertEqual(len(parse(raw,end)),100)
        raw.pop("50")
        with self.assertRaises(ValueError):parse(raw,end)
    def test_stop_first(self):
        bars=[Bar(i*DAY,100,110,95,100,100) for i in range(HOLD+2)]
        t=settle(bars,Signal(0,1,100,96,108),len(bars),.004)
        self.assertEqual(t["reason"],"stop");self.assertAlmostEqual(t["net"],-.044)
    def test_empty_metrics(self):
        self.assertIsNone(metrics([])["win_pct"])
if __name__=="__main__":unittest.main()
