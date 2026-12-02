import sys; sys.path.insert(0, sys.argv[1] + "/tools/scraper"); sys.path.insert(0, sys.argv[2])
from decide264 import verdict
def c(**k):
    b = dict(match2=None, phone_match=False, raw=0.3, core=0.3, status="OPERATIONAL", reviews=10); b.update(k); return b
T = [
 ([c(match2="exact", raw=0.97, reviews=5)], "found"),
 ([c(match2="exact", raw=0.97, status="CLOSED_PERMANENTLY")], "closed"),
 ([c(match2="exact", raw=0.97, status="CLOSED_TEMPORARILY")], "temp_closed"),
 ([c(match2="exact", raw=0.97, reviews=1)], "found_few_reviews"),
 ([c(phone_match=True, raw=0.8)], "address_mismatch"),
 ([c(phone_match=True, raw=0.1, core=0.1)], "not_found"),
 ([c(raw=0.99, core=0.99)], "not_found"),                         # chỉ tên giống: không nhận
 ([c(raw=0.99), c(match2="core_name", raw=0.5, reviews=3)], "found"),  # đúng nơi ở hạng 2
 ([], "not_found"),
]
bad = 0
for cands, want in T:
    got = verdict(cands)[0]
    if got != want: bad += 1; print("FAIL", want, got, cands)
print("PASS" if not bad else f"{bad} FAIL", len(T), "ca")
