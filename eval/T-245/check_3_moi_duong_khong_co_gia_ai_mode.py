"""T-245 tiêu chí 3: giá nguồn price_range.price_source == "google_ai_mode" KHÔNG BAO GIỜ thành giá riêng của vendor ở mọi đường của generator
(không thành estimate_google_ai_mode, legacy_marry hay verified): vendor đó mang khung ước tính (estimate_category/estimate_default) như vendor không có giá.
Đo trên ba đường: (a) sinh đầy đủ (--in pool-vendors.json), (b) --prices-only --base, (c) Sync --styles-only --prune khi vendor được thêm lại.
Mọi bản ghi nguồn google_ai_mode có giá trong ngưỡng hạng mục, cả giá AI Mode tổng hợp (một bản ghi photography, đặt unit=package, giá trong ngưỡng); kết quả mọi đường: nguồn giá hợp lệ."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib245 import build, node, read_pool, ai_mode_ids, ALLOWED, Fail, run
from lib245 import R


def main():
    st = {}

    def prep(fx):
        # thêm một ca tổng hợp chắc chắn trong ngưỡng: vendor photography một bản ghi, giá AI Mode 8-12 tr/gói
        f = os.path.join(fx.tohong, "tools/scraper/output/HCMC/photography/vendors.json")
        d = json.load(open(f, encoding="utf-8")); vs = d["vendors"] if isinstance(d, dict) else d
        cnt = {}
        for _, v in fx.records(): cnt[v["id"]] = cnt.get(v["id"], 0) + 1
        v = next(x for x in vs if cnt[x["id"]] == 1 and x["id"] in fx.pool())
        v["price_range"] = {"min_vnd": 8000000, "max_vnd": 12000000, "unit": "package", "price_source": "google_ai_mode", "note": "nguồn: Google AI Mode (thử)"}
        v["last_scraped"] = "2026-11-20T00:00:00"
        json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        st["syn"] = v["id"]
    fx = build(prep)
    try:
        ids = set(ai_mode_ids(fx)) | {st["syn"]}
        fx.regen()                                   # tạo output/pool-vendors.json (đường production)
        src = os.path.join(fx.tohong, "tools/scraper/output/pool-vendors.json")
        bad = []
        out_a = os.path.join(fx.tmp, "full.js"); open(out_a, "w").write(open(fx.pool_file()).read())
        c, o = node(fx, "--in", src, "--out", out_a, "--as-of", "2026-11-29")
        if c != 0: bad.append(f"(a) sinh đầy đủ thoát {c}: {o[-160:]}")
        else:
            pa = read_pool(out_a)
            bad += [f"(a) {i}: {pa[i]['priceSource']}" for i in ids if i in pa and pa[i]["priceSource"] not in {"estimate_category", "estimate_default"}][:3]
            bad += [f"(a) {i}: nguồn lạ {v['priceSource']}" for i, v in pa.items() if v.get("priceSource") not in ALLOWED][:2]
        out_b = os.path.join(fx.tmp, "prices.js"); open(out_b, "w").write(open(fx.pool_file()).read())
        c, o = node(fx, "--prices-only", "--in", src, "--base", out_b, "--out", out_b, "--as-of", "2026-11-29")
        if c != 0: bad.append(f"(b) --prices-only thoát {c}: {o[-160:]}")
        else:
            pb = read_pool(out_b)
            bad += [f"(b) {i}: {pb[i]['priceSource']}" for i in ids if i in pb and pb[i]["priceSource"] not in {"estimate_category", "estimate_default"}][:3]
        # (c) vendor tổng hợp bị bỏ khỏi pool nền rồi Sync: được thêm lại
        s = open(fx.pool_file(), encoding="utf-8").read(); i0, j0 = s.index("= [") + 2, s.rindex("]") + 1
        arr = [v for v in json.loads(s[i0:j0]) if v["id"] != st["syn"]]
        open(fx.pool_file(), "w", encoding="utf-8").write(s[:i0] + json.dumps(arr, ensure_ascii=False) + s[j0:])
        fx.regen(); pc = fx.pool()
        if st["syn"] not in pc: bad.append("(c) vendor không được thêm lại")
        elif pc[st["syn"]]["priceSource"] not in {"estimate_category", "estimate_default"}:
            bad.append(f"(c) vendor thêm lại mang {pc[st['syn']]['priceSource']} {pc[st['syn']]['priceMin']}-{pc[st['syn']]['priceMax']}")
        if bad:
            raise Fail("; ".join(bad[:6]))
        return f"{len(ids)} vendor nguồn google_ai_mode: cả ba đường cho khung ước tính"
    finally:
        fx.close()


run(main)
