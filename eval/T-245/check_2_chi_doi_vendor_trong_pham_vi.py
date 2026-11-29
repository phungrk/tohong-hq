"""T-245 tiêu chí 2: Sync trên dữ liệu hiện hành (không đổi nguồn) chỉ đổi vendor đang mang nguồn giá ngoài tập hợp lệ: đổi đúng các vendor của pool nền có priceSource "estimate_google_ai_mode" (hôm nay: marry_40917c8745e0), mỗi vendor chỉ đổi bốn trường giá,
và giá mới là estimate_default theo bảng của hạng mục hoặc khung estimate_category đang dùng của hạng mục; mọi vendor khác giống pool nền từng byte (Sync trên dữ liệu không đổi)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib245 import build, read_pool, PRICE, Fail, run

DEFAULTS = {"photography": (15, 30), "venue": (5, 15), "decor": (10, 50), "attire": (8, 25), "makeup": (3, 8), "ceremony": (5, 15),
            "jewelry": (10, 40), "transport": (3, 8), "stationery": (2, 6), "honeymoon": (20, 60)}


def main():
    fx = build()
    try:
        p0 = fx.pool(); fx.regen(); p1 = fx.pool()
        target = {i for i, v in p0.items() if v.get("priceSource") == "estimate_google_ai_mode"}
        if not target:
            return "chưa áp dụng: pool nền không có estimate_google_ai_mode"
        changed = {i for i in set(p0) | set(p1) if json.dumps(p0.get(i), sort_keys=True) != json.dumps(p1.get(i), sort_keys=True)}
        if changed != target:
            raise Fail(f"đổi {sorted(changed)[:5]} (cần đúng {sorted(target)})")
        for i in target:
            a, b = p0[i], p1[i]
            if {k: x for k, x in a.items() if k not in PRICE} != {k: x for k, x in b.items() if k not in PRICE}:
                raise Fail(f"{i}: đổi trường ngoài giá")
            frames = {(v["priceMin"], v["priceMax"], v.get("priceAsOf")) for j, v in p0.items() if j != i and v["category"] == b["category"] and v.get("priceSource") == "estimate_category"}
            ok = ((b["priceSource"] == "estimate_default" and (b["priceMin"], b["priceMax"]) == DEFAULTS[b["category"]] and not b.get("priceAsOf"))
                  or (b["priceSource"] == "estimate_category" and (b["priceMin"], b["priceMax"], b.get("priceAsOf")) in frames))
            if not ok:
                raise Fail(f"{i}: giá mới {b['priceSource']} {b['priceMin']}-{b['priceMax']} không phải mặc định/khung của {b['category']}")
        return f"chỉ {sorted(target)} đổi giá: " + "; ".join(f"{i} {p0[i]['priceMin']}-{p0[i]['priceMax']} {p0[i]['priceSource']} -> {p1[i]['priceSource']} {p1[i]['priceMin']}-{p1[i]['priceMax']}" for i in sorted(target))
    finally:
        fx.close()


run(main)
