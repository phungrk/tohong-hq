"""T-271 tiêu chí 1: sau Sync (đường production --styles-only --prune) trên dữ liệu hiện hành, MỌI vendor makeup mang estimate_default có priceMin/priceMax = 1,5-5 (không còn 3-8),
không có priceAsOf; gồm cả vendor google_places mới thêm (id không có tiền tố marry_). Số vendor google_places đếm động từ dữ liệu nguồn (ai_mode_result không thuộc closed/not_found, tức vào pool), phải >= 1 và mọi vendor đó mang khung mới; không có ngưỡng cứng."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib271 import build, makeup, MAKEUP_DEFAULT, Fail, run


def main():
    fx = build()
    try:
        fx.regen(); p1 = fx.pool()
        D = [v for v in makeup(p1) if v.get("priceSource") == "estimate_default"]
        if not D:
            raise Fail("không có vendor makeup estimate_default nào sau Sync (phép thử không áp dụng)")
        bad = [v["id"] for v in D if (v["priceMin"], v["priceMax"]) != MAKEUP_DEFAULT or v.get("priceAsOf")]
        if bad:
            v = p1[bad[0]]
            raise Fail(f"{len(bad)}/{len(D)} vendor makeup ước tính sai khung, vd {bad[0]} {v['priceMin']}-{v['priceMax']} asOf={v.get('priceAsOf')} (cần {MAKEUP_DEFAULT[0]}-{MAKEUP_DEFAULT[1]}, không priceAsOf)")
        exp = {v["id"] for _, v in fx.records() if v.get("source") == "google_places" and v.get("ai_mode_result") not in ("closed", "not_found")}
        if not exp:
            raise Fail("dữ liệu không có vendor google_places nào sẽ vào pool (phép thử không áp dụng)")
        miss = [i for i in exp if i not in p1 or p1[i].get("priceSource") != "estimate_default" or (p1[i]["priceMin"], p1[i]["priceMax"]) != MAKEUP_DEFAULT]
        if miss:
            raise Fail(f"{len(miss)}/{len(exp)} vendor google_places vào pool không mang estimate_default {MAKEUP_DEFAULT[0]}-{MAKEUP_DEFAULT[1]}, vd {miss[0]}")
        g = [v for v in D if not v["id"].startswith("marry_")]
        return f"{len(D)} vendor makeup estimate_default = {MAKEUP_DEFAULT[0]}-{MAKEUP_DEFAULT[1]} tr (trong đó {len(g)} google_places)"
    finally:
        fx.close()


run(main)
