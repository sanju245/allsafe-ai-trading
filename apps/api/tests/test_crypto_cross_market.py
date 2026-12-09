import unittest
from app.indicators.crypto_regime import SYMBOLS,STEP,Bar
from app.indicators.crypto_cross_market import candidates
class CrossMarketTests(unittest.TestCase):
    def history(self,n=500,side=1):
        return {s:[Bar(i*STEP,200+side*i*.05*(k+1),202+side*i*.05*(k+1),198+side*i*.05*(k+1),200+side*i*.05*(k+1),100) for i in range(n)] for k,s in enumerate(SYMBOLS)}
    def test_prefix(self):
        for direction in (1,-1):
            h=self.history(side=direction)
            full=candidates(h);prefix=candidates({s:b[:400] for s,b in h.items()})
            self.assertTrue(any(full.values()), "Fixture must generate actual signals")
            for s in SYMBOLS:self.assertEqual([x for x in full[s] if x.index<400],prefix[s])
    def test_missing_market(self):
        h=self.history();h.pop("BTCUSDT")
        with self.assertRaises(ValueError):candidates(h)
    def test_gap(self):
        h=self.history();h["ETHUSDT"].pop(250)
        with self.assertRaises(ValueError):candidates(h)
    def test_wait_flat(self):
        h={s:[Bar(i*STEP,100,101,99,100,100) for i in range(300)] for s in SYMBOLS}
        self.assertTrue(all(not x for x in candidates(h).values()))
if __name__=="__main__":unittest.main()
