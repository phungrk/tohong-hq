"""T-243 đối kháng 01 (adversary). Spec T-242 Hành vi 1, 2, 4, trên bản sao tạm (lib242), hạng mục attire (không có verified) và jewelry:
A. attire còn ĐÚNG 10 mẫu legacy_marry sau Sync (gỡ bằng ai_mode_result not_found): ước tính = estimate_category P25/P75 của 10 mẫu còn lại.
B. gỡ thêm 1 mẫu (còn 9): ước tính = estimate_default (8, 25), không priceAsOf.
C. jewelry: mọi mẫu legacy_marry trong pool nền có cùng giá (sửa pool nền): khung = min = max = trung điểm đó.
D. Sync hai lần liên tiếp: pool giống từng byte (idempotent).
E. Mọi bước: giá legacy_marry/verified và mọi trường ngoài bốn trường giá không đổi; INV-A (planner/vendor/inv-001) xanh.
Chạy: TOHONG_REPO=<clone nhánh> TOHONG_BACK_REPO=<back có pool nền> python3 -I eval/T-243/adv-01-bien-mau-idempotent.py"""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.join(_o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))), "T-242"))
import json
from lib242 import build, inv_a, by_cat, expected_frame, source_ids, set_flag, DEFAULTS, PRICE, Fail, run


def same_price_pool(fx, cat, lo, hi):
    p = fx.pool_file(); s = open(p, encoding="utf-8").read()
    i, j = s.index("= [") + 2, s.rindex("]") + 1
    arr = json.loads(s[i:j])
    for v in arr:
        if v.get("category") == cat and v.get("priceSource") == "legacy_marry":
            v["priceMin"], v["priceMax"] = lo, hi
    open(p, "w", encoding="utf-8").write(s[:i] + json.dumps(arr, ensure_ascii=False) + s[j:])


def check_rest(p_old, p_new, bad, tag):
    for i, v in p_new.items():
        o = p_old.get(i)
        if o is None:
            continue
        if {k: x for k, x in v.items() if k not in PRICE} != {k: x for k, x in o.items() if k not in PRICE}:
            bad.append(f"{tag}: {i} đổi trường ngoài giá"); return
        if o.get("priceSource") in ("legacy_marry", "verified") and {k: o.get(k) for k in PRICE} != {k: v.get(k) for k in PRICE}:
            bad.append(f"{tag}: {i} giá {o.get('priceSource')} bị đổi"); return


def ests(vs):
    return [v for v in vs if v.get("priceSource") not in ("legacy_marry", "verified")]


def main():
    fx = build()
    bad = []
    try:
        same_price_pool(fx, "jewelry", 6.0, 6.0)
        fx.regen(); p0 = fx.pool()
        c = source_ids(fx); cats = by_cat(p0)
        jw = ests(cats["jewelry"])
        if not jw or any((v.get("priceSource"), v["priceMin"], v["priceMax"]) != ("estimate_category", 6.0, 6.0) for v in jw):
            bad.append(f"C jewelry mẫu cùng giá 6-6: ước tính {[(v.get('priceSource'), v['priceMin'], v['priceMax']) for v in jw[:2]]}")
        L = sorted(v["id"] for v in cats["attire"] if v.get("priceSource") == "legacy_marry" and c.get(v["id"]) == 1)
        n = sum(1 for v in cats["attire"] if v.get("priceSource") == "legacy_marry")
        if n < 11 or len(L) < n - 9:
            raise Fail(f"attire không đủ mẫu để thử ({n})")
        set_flag(fx, L[: n - 10], "not_found")
        fx.regen(); p1 = fx.pool(); a1 = by_cat(p1)["attire"]
        w = expected_frame(a1)
        if sum(1 for v in a1 if v.get("priceSource") == "legacy_marry") != 10 or w is None:
            bad.append("A: attire không còn đúng 10 mẫu")
        elif any((v.get("priceSource"), v["priceMin"], v["priceMax"], v.get("priceAsOf")) != ("estimate_category",) + w for v in ests(a1)):
            bad.append(f"A attire 10 mẫu: ước tính khác khung {w}")
        check_rest(p0, p1, bad, "A")
        set_flag(fx, L[: n - 9], "not_found")
        fx.regen(); p2 = fx.pool(); a2 = by_cat(p2)["attire"]
        if any((v.get("priceSource"), v["priceMin"], v["priceMax"]) != ("estimate_default",) + DEFAULTS["attire"] or v.get("priceAsOf") for v in ests(a2)):
            bad.append("B attire 9 mẫu: ước tính không về estimate_default (8, 25)")
        check_rest(p1, p2, bad, "B")
        b1 = open(fx.pool_file(), "rb").read(); fx.regen(); b2 = open(fx.pool_file(), "rb").read()
        if b1 != b2:
            bad.append("D Sync lần hai đổi pool")
        code, last = inv_a(fx)
        if code != 0:
            bad.append(f"E INV-A đỏ: {last}")
        if bad:
            raise Fail("; ".join(bad))
        return f"attire 10 mẫu -> estimate_category {w}; 9 mẫu -> estimate_default; jewelry mẫu cùng giá -> 6-6; Sync hai lần giống từng byte; INV-A xanh"
    finally:
        fx.close()


run(main)
