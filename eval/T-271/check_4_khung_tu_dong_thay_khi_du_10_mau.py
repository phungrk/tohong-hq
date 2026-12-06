"""T-271 tiêu chí 4: khung 1,5-5 chỉ dùng khi hạng mục makeup dưới 10 mẫu legacy_marry; đủ 10 thì khung tự động T-243 thay.
(i) Thêm một vendor marry makeup có giá riêng hợp lệ (mẫu thứ 10; vendor bị bỏ khỏi pool nền để Sync thêm lại với giá riêng) rồi Sync: mọi vendor makeup không giá mang estimate_category = P25-P75 (làm tròn 0,1) của 10 mẫu, có priceAsOf, và không vendor makeup nào còn ở 1,5-5.
(ii) Phép ngược: gỡ một mẫu legacy_marry (đóng cửa theo AI Mode, 8 mẫu) rồi Sync: mọi makeup không giá vẫn estimate_default 1,5-5, không priceAsOf."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib271 import build, makeup, pct, r1, MAKEUP_DEFAULT, Fail, run


def _edit_pool(fx, drop):
    s = open(fx.pool_file(), encoding="utf-8").read(); i0, j0 = s.index("= [") + 2, s.rindex("]") + 1
    arr = [v for v in json.loads(s[i0:j0]) if v["id"] not in drop]
    open(fx.pool_file(), "w", encoding="utf-8").write(s[:i0] + json.dumps(arr, ensure_ascii=False) + s[j0:])


def _edit_src(fx, cat, fn):
    import os
    f = os.path.join(fx.tohong, f"tools/scraper/output/HCMC/{cat}/vendors.json")
    d = json.load(open(f, encoding="utf-8")); vs = d["vendors"] if isinstance(d, dict) else d
    fn(vs); json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=2)


def main():
    st = {}

    def prep10(fx):
        cnt = {}
        for _, v in fx.records(): cnt[v["id"]] = cnt.get(v["id"], 0) + 1
        pool = fx.pool()

        def fn(vs):
            v = next(x for x in vs if x["source"] == "marry" and not x.get("price_range") and cnt[x["id"]] == 1 and x["id"] in pool
                     and pool[x["id"]]["category"] == "makeup" and x.get("ai_mode_result") in ("found", None)
                     and not any(c.isdigit() for c in x["name"]))
            v["price_range"] = {"min_vnd": 10000000, "max_vnd": 14000000, "unit": "package"}
            v["last_scraped"] = "2026-11-20T00:00:00"
            st["new"] = v["id"]
        _edit_src(fx, "makeup", fn)
        _edit_pool(fx, {st["new"]})

    fx = build(prep10)
    try:
        fx.regen(); mk = makeup(fx.pool())
        L = [v for v in mk if v.get("priceSource") == "legacy_marry"]
        if len(L) != 10:
            raise Fail(f"(i) dựng phép thử sai: {len(L)} mẫu legacy_marry (cần 10)")
        mids = [(v["priceMin"] + v["priceMax"]) / 2 for v in L]
        w = (r1(pct(mids, .25)), r1(pct(mids, .75))); asof = max(v["priceAsOf"] for v in L)
        E = [v for v in mk if v.get("priceSource") not in ("legacy_marry", "verified")]
        bad = [v["id"] for v in E if not (v.get("priceSource") == "estimate_category" and (v["priceMin"], v["priceMax"]) == w and v.get("priceAsOf") == asof)]
        if bad or not E:
            v = fx.pool().get(bad[0]) if bad else None
            raise Fail(f"(i) 10 mẫu, cần estimate_category {w} {asof}; {len(bad)}/{len(E)} sai, vd {bad[:1]} {v and (v['priceSource'], v['priceMin'], v['priceMax'])}")
        if any((v["priceMin"], v["priceMax"]) == MAKEUP_DEFAULT for v in mk):
            raise Fail("(i) vẫn còn vendor makeup ở 1,5-5 khi đủ 10 mẫu")
    finally:
        fx.close()

    def prep8(fx):
        def fn(vs):
            pool = fx.pool()
            v = next(x for x in vs if x["id"] in pool and pool[x["id"]].get("priceSource") == "legacy_marry" and pool[x["id"]]["category"] == "makeup")
            v["ai_mode_result"] = "closed"
        _edit_src(fx, "makeup", fn)

    fx = build(prep8)
    try:
        fx.regen(); mk = makeup(fx.pool())
        n = sum(1 for v in mk if v.get("priceSource") == "legacy_marry")
        D = [v for v in mk if v.get("priceSource") == "estimate_default"]
        bad = [v["id"] for v in D if (v["priceMin"], v["priceMax"]) != MAKEUP_DEFAULT or v.get("priceAsOf")]
        if n >= 10 or not D or bad or len(D) != len(mk) - n - sum(1 for v in mk if v.get("priceSource") == "verified"):
            raise Fail(f"(ii) {n} mẫu: cần mọi makeup không giá ở 1,5-5 estimate_default; {len(bad)}/{len(D)} sai")
        return f"(i) 10 mẫu: khung tự động {w} {asof} cho {len(E)} vendor; (ii) {n} mẫu: {len(D)} vendor vẫn {MAKEUP_DEFAULT[0]}-{MAKEUP_DEFAULT[1]}"
    finally:
        fx.close()


run(main)
