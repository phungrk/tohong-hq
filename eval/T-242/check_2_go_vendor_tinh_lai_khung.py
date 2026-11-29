"""T-242 tiêu chí 2: khi Sync gỡ vendor làm tập mẫu legacy_marry của một hạng mục đổi:
(a) photography còn dưới 10 mẫu (gỡ các vendor legacy_marry bằng ai_mode_result not_found): mọi vendor ước tính của photography mang estimate_default (15, 30), không priceAsOf;
(b) attire còn >= 10 mẫu sau khi gỡ 2 mẫu: mọi vendor ước tính của attire mang khung tính lại P25..P75 của mẫu còn lại, priceAsOf = tháng mới nhất của mẫu;
(c) vendor legacy_marry/verified còn lại giữ nguyên bốn trường giá; mọi vendor giữ nguyên mọi trường ngoài bốn trường giá; INV-A xanh.
Đảo ngược (bỏ cờ) rồi Sync: photography quay lại khung estimate_category tính lại."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib242 import build, inv_a, by_cat, expected_frame, source_ids, set_flag, DEFAULTS, PRICE, Fail, run


def main():
    fx = build()
    try:
        fx.regen(); p0 = fx.pool()
        c = source_ids(fx)
        cats = by_cat(p0)
        photo_L = sorted(v["id"] for v in cats["photography"] if v.get("priceSource") == "legacy_marry" and c.get(v["id"]) == 1)
        attire_L = sorted(v["id"] for v in cats["attire"] if v.get("priceSource") == "legacy_marry" and c.get(v["id"]) == 1)
        nP = sum(1 for v in cats["photography"] if v.get("priceSource") == "legacy_marry")
        nA = sum(1 for v in cats["attire"] if v.get("priceSource") == "legacy_marry")
        drop_p = nP - 9
        if len(photo_L) < drop_p or nA < 12 or len(attire_L) < 2:
            raise Fail(f"dữ liệu không đủ để thử (photography {nP}, attire {nA})")
        gone = photo_L[:drop_p] + attire_L[:2]
        set_flag(fx, gone, "not_found")
        fx.regen(); p1 = fx.pool(); c1 = by_cat(p1)
        bad = []
        for v in c1["photography"]:
            if v.get("priceSource") not in ("legacy_marry", "verified") and ((v["priceMin"], v["priceMax"]) != DEFAULTS["photography"] or v.get("priceSource") != "estimate_default" or v.get("priceAsOf")):
                bad.append(f"photography {v['id']}: {v.get('priceSource')} {v['priceMin']}-{v['priceMax']} {v.get('priceAsOf')}"); break
        w = expected_frame(c1["attire"])
        for v in c1["attire"]:
            if v.get("priceSource") not in ("legacy_marry", "verified") and (v.get("priceSource"), v["priceMin"], v["priceMax"], v.get("priceAsOf")) != ("estimate_category",) + w:
                bad.append(f"attire {v['id']}: {v.get('priceSource')} {v['priceMin']}-{v['priceMax']} {v.get('priceAsOf')}, cần {w}"); break
        for i, v in p1.items():
            o = p0[i]
            if {k: x for k, x in v.items() if k not in PRICE} != {k: x for k, x in o.items() if k not in PRICE}:
                bad.append(f"{i}: đổi trường ngoài giá"); break
            if o.get("priceSource") in ("legacy_marry", "verified") and any(v.get(k) != o.get(k) for k in PRICE):
                bad.append(f"{i}: giá {o.get('priceSource')} bị đổi"); break
        code, line = inv_a(fx)
        if code != 0:
            bad.append("INV-A đỏ sau khi gỡ: " + line)
        if bad:
            raise Fail("; ".join(bad))
        set_flag(fx, gone, None)
        fx.regen(); c2 = by_cat(fx.pool())
        w2 = expected_frame(c2["photography"])
        if not w2 or any(v.get("priceSource") not in ("legacy_marry", "verified") and (v.get("priceSource"), v["priceMin"], v["priceMax"], v.get("priceAsOf")) != ("estimate_category",) + w2 for v in c2["photography"]):
            raise Fail(f"đảo ngược: photography không về khung tính lại {w2}")
        return f"gỡ {drop_p} mẫu photography -> estimate_default; gỡ 2 mẫu attire -> khung {w}; đảo ngược -> {w2}"
    finally:
        fx.close()


run(main)
