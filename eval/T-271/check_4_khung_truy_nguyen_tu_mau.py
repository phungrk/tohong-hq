"""T-271 tiêu chí 4 (bằng chứng): khung mặc định makeup truy được về dữ liệu. Sau Sync, gọi M = trung điểm giá của vendor makeup legacy_marry trong pool.
Dưới 10 mẫu: mọi vendor makeup estimate_default mang đúng (làm tròn 0,1) P25..P75 của M (phương pháp T-243), và hôm nay là 9 mẫu, P25 13,5, P75 20.
Từ 10 mẫu: khung tự động T-243 (estimate_category) thay mặc định; không còn vendor makeup estimate_default."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib271 import build, makeup, pct, r1, Fail, run


def main():
    fx = build()
    try:
        fx.regen(); mk = makeup(fx.pool())
        M = [(v["priceMin"] + v["priceMax"]) / 2 for v in mk if v.get("priceSource") == "legacy_marry"]
        D = [v for v in mk if v.get("priceSource") == "estimate_default"]
        if len(M) >= 10:
            if D:
                raise Fail(f"{len(M)} mẫu >= 10 nhưng còn {len(D)} vendor makeup estimate_default")
            return f"{len(M)} mẫu >= 10: khung tự động thay mặc định"
        w = (r1(pct(M, .25)), r1(pct(M, .75)))
        bad = [v["id"] for v in D if (v["priceMin"], v["priceMax"]) != w]
        if bad:
            raise Fail(f"{len(M)} mẫu legacy_marry, P25-P75 = {w[0]}-{w[1]} nhưng {len(bad)} vendor mặc định mang khung khác, vd {bad[0]}")
        return f"{len(M)} mẫu legacy_marry makeup, P25-P75 = {w[0]}-{w[1]} = khung mặc định ({len(D)} vendor)"
    finally:
        fx.close()


run(main)
