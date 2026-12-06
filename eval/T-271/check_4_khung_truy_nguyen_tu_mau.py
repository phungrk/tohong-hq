"""T-271 tiêu chí 4 (bằng chứng): khung mặc định makeup 1,5-5 tr truy được về quyết định có trích dẫn, không phải suy từ mẫu legacy_marry (cả 9 mẫu là giá trọn gói của studio, sai hướng cho vendor lẻ).
(a) decisions/ có ADR-179 (số liệu tra 30 vendor: giá makeup riêng 1,5-2,5 tr, n=4) và ADR-180 (Capu chốt khung 1,5-5 tr), mỗi file nhắc "1,5" (ADR-180 nhắc "1,5–5").
(b) Sau Sync: dưới 10 mẫu legacy_marry makeup thì mọi vendor makeup estimate_default = 1,5-5, không priceAsOf; từ 10 mẫu thì khung tự động T-243 thay mặc định (không còn estimate_default)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import glob, os
from lib271 import build, makeup, MAKEUP_DEFAULT, HQ, Fail, run


def main():
    a179 = glob.glob(os.path.join(HQ, "decisions", "*adr-179*.md")); a180 = glob.glob(os.path.join(HQ, "decisions", "*adr-180*.md"))
    if not a179 or not a180:
        raise Fail("thiếu decisions/ ADR-179 hoặc ADR-180 (bằng chứng và quyết định khung)")
    if "1,5" not in open(a179[0], encoding="utf-8").read() or "1,5–5" not in open(a180[0], encoding="utf-8").read():
        raise Fail("ADR-179/180 không ghi số liệu 1,5 / khung 1,5–5")
    fx = build()
    try:
        fx.regen(); mk = makeup(fx.pool())
        n = sum(1 for v in mk if v.get("priceSource") == "legacy_marry")
        D = [v for v in mk if v.get("priceSource") == "estimate_default"]
        if n >= 10:
            if D:
                raise Fail(f"{n} mẫu >= 10 nhưng còn {len(D)} vendor makeup estimate_default")
            return f"{n} mẫu >= 10: khung tự động thay mặc định"
        bad = [v["id"] for v in D if (v["priceMin"], v["priceMax"]) != MAKEUP_DEFAULT or v.get("priceAsOf")]
        if not D or bad:
            raise Fail(f"{len(bad)}/{len(D)} vendor makeup mặc định không phải {MAKEUP_DEFAULT[0]}-{MAKEUP_DEFAULT[1]}, vd {bad[:1]}")
        return f"ADR-179/180 có trích dẫn; {n} mẫu legacy_marry < 10; {len(D)} vendor mặc định = 1,5-5"
    finally:
        fx.close()


run(main)
