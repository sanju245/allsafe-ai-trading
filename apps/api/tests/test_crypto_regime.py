import unittest
from app.indicators.crypto_regime import *
class TestRegime(unittest.TestCase):
    def test_symmetric(self):
        for side in (1,-1):
            s=make_signal(0,side,100,2)
            self.assertEqual(s.stop,100-side*4); self.assertEqual(s.target,100+side*8)
        self.assertIsNone(make_signal(0,0,100,2))
    def test_stop_first_and_gap(self):
        s=make_signal(0,1,100,2)
        bars=[Bar(i*STEP,100,110,95,101,1) for i in range(HOLD+2)]
        t=simulate(bars,[s],0,len(bars),20)[0]
        self.assertEqual(t["reason"],"stop");self.assertAlmostEqual(t["net"],-.042)
        bars[1]=Bar(STEP,95,100,90,98,1)
        self.assertEqual(simulate(bars,[s],0,len(bars),20),[])
    def test_prefix_causality(self):
        bars=[Bar(i*STEP,100+i*.13,101+i*.13,99+i*.13,100+i*.13,100) for i in range(500)]
        x=candidates(bars); y=candidates(bars[:400])
        for mode in MODES:self.assertEqual([s for s in x[mode] if s.index<400],y[mode])
    def test_empty_is_not_success(self):
        self.assertIsNone(metrics([])["win_pct"])
if __name__=="__main__":unittest.main()
