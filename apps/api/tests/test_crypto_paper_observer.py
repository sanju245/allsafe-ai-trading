import unittest
from app.indicators.crypto_regime import Bar,STEP,HOLD
from app.indicators.crypto_cross_market import VERSION
from app.indicators.crypto_paper_observer import FREEZE,Observation,settle,observe
class ObserverTests(unittest.TestCase):
    def setUp(self):
        self.entry=FREEZE+2*STEP
        self.o=Observation(VERSION,"BTCUSDT",FREEZE,FREEZE+STEP+1000,self.entry,1,100,96,108)
    def test_no_early_observation(self):
        self.assertEqual(observe({},FREEZE-1),[])
    def test_no_unclosed_bar_or_pre_entry(self):
        b=Bar(self.entry,100,110,95,105,1)
        self.assertEqual(settle(self.o,[b],self.entry+1000)["status"],"pending")
        t=settle(self.o,[b],self.entry+STEP)
        self.assertEqual(t["reason"],"stop")
        self.assertAlmostEqual(t["net_by_cost"]["40"],-.044)
    def test_gap_and_invalid_chronology(self):
        b=Bar(self.entry+STEP,100,110,95,105,1)
        self.assertEqual(settle(self.o,[b],self.entry+2*STEP)["status"],"data_gap")
        invalid=Observation(VERSION,"BTCUSDT",FREEZE,self.entry,self.entry,1,100,96,108)
        with self.assertRaises(ValueError):settle(invalid,[],self.entry+STEP)
    def test_short_and_timeout(self):
        short=Observation(VERSION,"ETHUSDT",FREEZE,FREEZE+STEP+1000,self.entry,-1,100,104,92)
        b=Bar(self.entry,100,105,91,99,1)
        self.assertEqual(settle(short,[b],self.entry+STEP)["reason"],"stop")
        bars=[Bar(self.entry+k*STEP,100,101,99,100,1) for k in range(HOLD)]
        self.assertEqual(settle(self.o,bars,self.entry+HOLD*STEP)["reason"],"timeout")
if __name__=="__main__":unittest.main()
