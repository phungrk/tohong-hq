"""T-245 tiêu chí 1: bước 6 (Sync, tools/regen-pool-styles.sh) trên dữ liệu tohong và pool nền của TOHONG_BACK_REPO (main a846f1c, đang mang
priceSource "estimate_google_ai_mode") cho pool: không vendor nào có priceSource ngoài {legacy_marry, estimate_category, estimate_default, verified}, và INV-A
(planner/vendor/inv-001) xanh."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib245 import build, inv_a, ALLOWED, Fail, run


def main():
    fx = build()
    try:
        fx.regen(); p = fx.pool()
        bad = sorted(i for i, v in p.items() if v.get("priceSource") not in ALLOWED)
        if bad:
            raise Fail(f"{len(bad)} vendor có priceSource lạ sau Sync, vd {bad[:3]} ({p[bad[0]].get('priceSource')})")
        c, line = inv_a(fx.back)
        if c != 0:
            raise Fail("INV-A đỏ sau Sync: " + line)
        return f"{len(p)} vendor, nguồn giá hợp lệ; " + line
    finally:
        fx.close()


run(main)
