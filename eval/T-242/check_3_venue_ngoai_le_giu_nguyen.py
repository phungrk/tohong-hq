"""T-242 tiêu chí 3: hạng mục có vendor verified và dưới 10 mẫu legacy_marry (venue) giữ nguyên khung estimate_category cũ của pool nền qua Sync
(ngoại lệ ADR-139, không đổi): mọi vendor venue giữ nguyên bốn trường giá."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib242 import build, by_cat, PRICE, Fail, run


def main():
    fx = build()
    try:
        p0 = fx.pool()
        v0 = {v["id"]: v for v in by_cat(p0)["venue"]}
        if not any(v.get("priceSource") == "verified" for v in v0.values()):
            raise Fail("phép thử không áp dụng: venue không có vendor verified")
        fx.regen(); p1 = fx.pool()
        ch = [i for i, v in v0.items() if i in p1 and any(p1[i].get(k) != v.get(k) for k in PRICE)]
        if ch:
            raise Fail(f"{len(ch)} vendor venue đổi giá, vd {ch[:3]}")
        return f"{len(v0)} vendor venue giữ nguyên giá"
    finally:
        fx.close()


run(main)
