import unittest
from app.indicators.crypto_regime import SYMBOLS,STEP,HOLD,Bar,Signal
from app.indicators.crypto_adaptive_confidence import confidence,filter_candidates
class AdaptiveTests(unittest.TestCase):
    def test_no_small_sample(self):
        self.assertFalse(confidence([.1]*29)["accept"])
        self.assertTrue(confidence([.02]*30)["accept"])
        self.assertFalse(confidence([-.02]*80)["accept"])
    def test_causal_and_nonvacuous(self):
        # Every shadow candidate hits its target on the next bar.
        n=150
        history={s:[Bar(i*STEP,100,105,99,104,100) for i in range(n)] for s in SYMBOLS}
        sigs={s:[Signal(i,1,100,98,104) for i in range(1,n-1)] for s in SYMBOLS}
        accepted,decisions=filter_candidates(history,sigs)
        self.assertTrue(any(accepted.values()))
        early=[d for d in decisions if d["index"]==1]
        self.assertTrue(all(d["samples"]==0 and not d["accept"] for d in early))
        cut=100
        sub={s:b[:cut] for s,b in history.items()}
        ss={s:[x for x in sigs[s] if x.index<cut] for s in SYMBOLS}
        # The simulator requires a complete max holding window for a shadow label.
        # Compare away from the truncated end; no future data may change decisions.
        _,short=filter_candidates(sub,ss)
        self.assertEqual([d for d in decisions if d["index"]<cut-HOLD],[d for d in short if d["index"]<cut-HOLD])
    def test_stress_expectancy(self):
        self.assertFalse(confidence([.001]*80)["accept"])
        self.assertFalse(confidence([.01]*35+[-.03]*45)["accept"])
if __name__=="__main__":unittest.main()
