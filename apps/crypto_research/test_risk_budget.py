import unittest
from daily_research import COINS,DAY,Bar
from risk_budget import desired,simulate,audit,validate
def fixture(direction):
    return {s:[Bar((20000+i)*DAY,100+direction*i*.2,102+direction*i*.2,98+direction*i*.2,100+direction*i*.2,1000) for i in range(240)] for s in COINS}
class RiskTests(unittest.TestCase):
    def test_downtrend_cash(self):
        h=fixture(-1)
        self.assertEqual(desired(h,100),{})
        self.assertEqual(simulate(h,91,200,.004)["net_return_pct"],0)
    def test_uptrend_exposure_and_cost(self):
        h=fixture(1);w=desired(h,100)
        self.assertEqual(len(w),2)
        self.assertLessEqual(sum(w.values()),.4)
        self.assertTrue(all(v<=.2 for v in w.values()))
        a=simulate(h,91,200,.002);b=simulate(h,91,200,.004)
        self.assertGreater(a["buy_orders"],0)
        self.assertGreater(a["net_return_pct"],b["net_return_pct"])
        self.assertGreater(a["net_return_pct"],0)
    def test_causal_weights(self):
        h=fixture(1)
        self.assertEqual(desired(h,100),desired({s:v[:101] for s,v in h.items()},100))
    def test_cash_and_reject_bad_data(self):
        h=fixture(1);validate(h)
        self.assertEqual(simulate(h,91,200,.004,"cash")["net_return_pct"],0)
        h["ETH"]=h["ETH"][:-1]
        with self.assertRaises(ValueError):validate(h)
    def test_report_never_approves_release(self):
        self.assertFalse(audit(fixture(1))["live_release"])
if __name__=="__main__":unittest.main()
