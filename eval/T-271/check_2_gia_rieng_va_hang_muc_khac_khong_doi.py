"""T-271 tiêu chí 2: Sync không đổi giá vendor có giá riêng và không đổi hạng mục khác: (a) mọi vendor legacy_marry/verified của pool nền giống từng byte sau Sync;
(b) mọi vendor không phải makeup của pool nền giống từng byte; (c) vendor makeup của pool nền chỉ có thể đổi bốn trường giá, và chỉ vendor estimate_default (3-8 -> khung mới)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib271 import build, PRICE, MAKEUP_DEFAULT, OLD_MAKEUP_DEFAULT, Fail, run

J = lambda x: json.dumps(x, sort_keys=True, ensure_ascii=False)


def main():
    fx = build()
    try:
        p0 = fx.pool(); fx.regen(); p1 = fx.pool()
        own = {i for i, v in p0.items() if v.get("priceSource") in ("legacy_marry", "verified")}
        if not own:
            raise Fail("pool nền không có vendor giá riêng (phép thử không áp dụng)")
        bad = [i for i in own if i not in p1 or J(p0[i]) != J(p1[i])]
        if bad:
            raise Fail(f"{len(bad)} vendor giá riêng đổi, vd {bad[:3]}")
        other = [i for i, v in p0.items() if v["category"] != "makeup" and (i not in p1 or J(v) != J(p1[i]))]
        if other:
            raise Fail(f"{len(other)} vendor hạng mục khác đổi, vd {other[:3]}")
        n = 0
        for i, a in p0.items():
            if a["category"] != "makeup" or a.get("priceSource") in ("legacy_marry", "verified"):
                continue
            b = p1.get(i)
            if b is None:
                continue
            if {k: x for k, x in a.items() if k not in PRICE} != {k: x for k, x in b.items() if k not in PRICE}:
                raise Fail(f"{i}: đổi trường ngoài giá")
            if J(a) != J(b):
                if not (a["priceSource"] == "estimate_default" and (a["priceMin"], a["priceMax"]) == OLD_MAKEUP_DEFAULT and (b["priceMin"], b["priceMax"]) == MAKEUP_DEFAULT):
                    raise Fail(f"{i}: giá đổi ngoài 3-8 -> 13,5-20 estimate_default: {a['priceSource']} {a['priceMin']}-{a['priceMax']} -> {b['priceSource']} {b['priceMin']}-{b['priceMax']}")
                n += 1
        return f"{len(own)} vendor giá riêng và mọi vendor hạng mục khác giữ nguyên; {n} vendor makeup nền đổi 3-8 -> {MAKEUP_DEFAULT[0]}-{MAKEUP_DEFAULT[1]}"
    finally:
        fx.close()


run(main)
