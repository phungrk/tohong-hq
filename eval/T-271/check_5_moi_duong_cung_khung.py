"""T-271 tiêu chí 5: khung mặc định mới áp ở mọi đường của generator, không chỉ Sync: (a) sinh đầy đủ (--in pool-vendors.json), (b) --prices-only --base.
Vendor makeup không có giá riêng và hạng mục chưa đủ 10 mẫu: 13,5-20 estimate_default, không còn 3-8."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import os
from lib271 import build, node, read_pool, makeup, MAKEUP_DEFAULT, Fail, run


def main():
    fx = build()
    try:
        fx.regen()
        src = os.path.join(fx.tohong, "tools/scraper/output/pool-vendors.json")
        out_a = os.path.join(fx.tmp, "full.js"); open(out_a, "w").write(open(fx.pool_file()).read())
        out_b = os.path.join(fx.tmp, "prices.js"); open(out_b, "w").write(open(fx.pool_file()).read())
        bad = []
        c, o = node(fx, "--in", src, "--out", out_a, "--as-of", "2026-12-06")
        if c != 0: bad.append(f"(a) thoát {c}: {o[-160:]}")
        c, o = node(fx, "--prices-only", "--in", src, "--base", out_b, "--out", out_b, "--as-of", "2026-12-06")
        if c != 0: bad.append(f"(b) thoát {c}: {o[-160:]}")
        n = 0
        for tag, f in (("a", out_a), ("b", out_b)):
            if any(t.startswith(f"({tag})") for t in bad):
                continue
            D = [v for v in makeup(read_pool(f)) if v.get("priceSource") == "estimate_default"]
            n += len(D)
            if not D: bad.append(f"({tag}) không có vendor makeup estimate_default")
            bad += [f"({tag}) {v['id']} {v['priceMin']}-{v['priceMax']}" for v in D if (v["priceMin"], v["priceMax"]) != MAKEUP_DEFAULT][:2]
        if bad:
            raise Fail("; ".join(bad[:5]))
        return f"hai đường (sinh đầy đủ, --prices-only) cho {n} vendor makeup ước tính khung {MAKEUP_DEFAULT[0]}-{MAKEUP_DEFAULT[1]}"
    finally:
        fx.close()


run(main)
