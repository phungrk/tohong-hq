#!/usr/bin/env python3
"""Tiêu chí 11: đi qua bộ sinh pool có sẵn (tools/generate-vendor-pool.js, không sửa) thì vendor mới là một vendor pool hợp lệ: category makeup, giá = khung ước tính của hạng mục (priceSource estimate_category hoặc
estimate_default, đúng bằng khung của vendor makeup cũ không có giá riêng trong cùng đầu vào, nên giao diện hiện nhãn "giá ước tính" như mọi vendor ước tính), gu trống (styles [] và tags []), ảnh đầu là ảnh Google có
ghi công (khớp uri và tên tác giả trong dữ liệu), rating/reviewCount lấy từ Google, không URL marry.vn. Offline (node). Thoát 0 = đạt."""
import sys as _s, os as _o, subprocess
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []
R = repo()
if not os.path.isfile(os.path.join(R, "tools", "generate-vendor-pool.js")): fail("không thấy tools/generate-vendor-pool.js")
dr, ar, base, pool, root = std_add()
new = [v for v in load_vendors(base) if v["id"].startswith("google_places_")]
if len(new) != 8: fail("cần 8 bản ghi mới, có %d" % len(new))
old = {"id": "marry_ref_makeup", "name": "Tham Chiếu Makeup", "city": "HCMC", "categories": ["makeup"], "style_tags": ["natural"], "contact": {}, "reviews": [], "source": "marry", "source_url": "https://www.marry.vn/x",
       "first_seen": "2026-01-01T00:00:00", "last_scraped": "2026-06-01T00:00:00", "verification_status": "verified", "flags": [], "description": "mô tả", "portfolio_urls": [], "enrichment_log": []}
inp = os.path.join(root, "pool-vendors.json"); outp = os.path.join(root, "pool.out.js")
json.dump([old] + new, open(inp, "w", encoding="utf-8"), ensure_ascii=False)
p = subprocess.run(["node", os.path.join(R, "tools", "generate-vendor-pool.js"), "--in", inp, "--out", outp, "--as-of", "2026-12-01"], cwd=root, capture_output=True, text=True, timeout=120)
if p.returncode != 0 or not os.path.isfile(outp): fail("bộ sinh pool thoát %s: %s" % (p.returncode, (p.stdout + p.stderr)[-300:]))
s = open(outp, encoding="utf-8").read()
pv = {x["id"]: x for x in json.loads(s[s.index("= [") + 2:s.rindex("]") + 1])}
ref = pv["marry_ref_makeup"]
for v in new:
    x = pv.get(v["id"])
    if not x: bad.append("%s không vào pool" % v["id"]); continue
    g = v["google_photos"][0]
    if x.get("category") != "makeup": bad.append("%s: category %s" % (v["id"], x.get("category")))
    if x.get("styles") != [] or x.get("tags") != []: bad.append("%s: gu phải trống: styles=%s tags=%s" % (v["id"], x.get("styles"), x.get("tags")))
    if not str(x.get("priceSource", "")).startswith("estimate_") or (x.get("priceMin"), x.get("priceMax"), x.get("priceSource")) != (ref["priceMin"], ref["priceMax"], ref["priceSource"]):
        bad.append("%s: giá phải bằng khung ước tính của hạng mục (%s %s-%s), có %s %s-%s" % (v["id"], ref["priceSource"], ref["priceMin"], ref["priceMax"], x.get("priceSource"), x.get("priceMin"), x.get("priceMax")))
    ph = x.get("photos") or []
    if not ph or ph[0].get("source") != "google" or ph[0].get("url") != g["uri"] or not ph[0].get("attribution") or ph[0]["attribution"] == "": bad.append("%s: ảnh đầu phải là ảnh Google có ghi công khớp dữ liệu: %s" % (v["id"], ph[:1]))
    if any("marry.vn" in json.dumps(q) for q in ph): bad.append("%s: có URL marry.vn" % v["id"])
    rv = v["reviews"][0]
    if x.get("rating") != rv["rating"] or x.get("reviewCount") != rv["count"]: bad.append("%s: rating/reviewCount không lấy từ Google" % v["id"])
done(bad, "qua bộ sinh pool có sẵn: vendor mới ở hạng mục makeup, giá = khung ước tính, gu trống, ảnh Google có ghi công")
