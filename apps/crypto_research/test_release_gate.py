import unittest
from release_gate import assess,FREEZE,DAY
DIGEST="a"*64
def row(i=0,coin="BTC",side=1,gain=True):
    observed=FREEZE+(2*i)*DAY+1
    return dict(symbol=coin,side=side,observed=observed,signal_open=observed-1-DAY,entry_open=observed-1+DAY,exit_close=observed-1+2*DAY,candidate_sha256=DIGEST,evidence_id=f"{coin}-{i}",entry_price=100,exit_price=100+side*(3 if gain else -1))
class TestGate(unittest.TestCase):
    def test_missing_is_not_approval(self):
        r=assess([],FREEZE+200*DAY,DIGEST)
        self.assertFalse(r["all_numerical_gates_met"]);self.assertFalse(r["live_release"])
    def test_synthetic_numeric_pass_never_launches(self):
        records=[row(i,c,1 if i%2 else -1,i%4!=0) for c in ("BTC","ETH","BNB","XRP","SOL") for i in range(60)]
        r=assess(records,FREEZE+200*DAY,DIGEST)
        self.assertTrue(r["all_numerical_gates_met"]);self.assertFalse(r["live_release"]);self.assertFalse(r["evidence_provenance_verified"])
    def test_chronology(self):
        x=row();x["observed"]=x["entry_open"]
        with self.assertRaises(ValueError):assess([x],FREEZE+200*DAY,DIGEST)
    def test_duplicate_and_overlap(self):
        x=row()
        with self.assertRaises(ValueError):assess([x,x],FREEZE+200*DAY,DIGEST)
        y=dict(x,evidence_id="different")
        with self.assertRaises(ValueError):assess([x,y],FREEZE+200*DAY,DIGEST)
    def test_invalid_price_or_digest(self):
        for x in [dict(row(),entry_price=float("nan")),dict(row(),candidate_sha256="b"*64)]:
            with self.assertRaises(ValueError):assess([x],FREEZE+200*DAY,DIGEST)
if __name__=="__main__":unittest.main()
