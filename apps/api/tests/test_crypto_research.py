import unittest
from types import SimpleNamespace as B
from app.indicators.crypto_research import levels,simulate,metrics,HOLD
class TestCrypto(unittest.TestCase):
    def test_levels_symmetric(self):
        for d in (-1,1):
            s=levels(0,d,100,2)
            self.assertEqual(s.stop,100-d*3)
            self.assertEqual(s.target,100+d*6)
        self.assertIsNone(levels(0,1,1,2))
    def test_stop_first_and_cost(self):
        s=levels(0,1,100,2)
        bars=[B(open=100,high=107,low=96,close=100)]*(HOLD+2)
        t=simulate(bars,[s],0,len(bars),20)[0]
        self.assertEqual(t["reason"],"stop")
        self.assertAlmostEqual(t["net"],-.032)
        self.assertEqual(metrics([t])["wins"],0)
    def test_sell_stop_first(self):
        s=levels(0,-1,100,2)
        bars=[B(open=100,high=104,low=93,close=100)]*(HOLD+2)
        self.assertEqual(simulate(bars,[s],0,len(bars))[0]["exit"],103)
    def test_no_overlap_or_cross_period(self):
        bars=[B(open=100,high=101,low=99,close=100)]*(2*HOLD+2)
        signals=[levels(i,1,100,2) for i in (0,1,HOLD+1)]
        self.assertEqual(len(simulate(bars,signals,0,len(bars))),2)
        self.assertEqual(len(simulate(bars,signals,0,HOLD)),0)
if __name__=="__main__": unittest.main()
