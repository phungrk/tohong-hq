#!/usr/bin/env python3
"""T-302 tiêu chí 3: ảnh đã chặn không quay lại ở lần làm mới ảnh (kế hoạch 01/01/2027, refresh-vendor-photos.yml). Chỉ đọc, không gọi Google.
Danh sách chặn: tools/scraper/photo_blocklist.json (tohong) = {"blocked":[{"vendor_id","contributor_uri" HOẶC "attribution","reason","decided_by"}]}.
Đạt khi: (a) có mục cho CEM Bridal Studio khoá theo contributor_uri .../101744723109321925117 (khoá theo URI người đăng, không theo URL ảnh vì URL ảnh đổi mỗi lần làm mới);
(b) mọi mục có reason không rỗng và decided_by; (c) trong dữ liệu nguồn vendors.json, vendor có mục chặn không còn google_photos mang đúng contributor đó
(nên lần build pool kế tiếp không đưa ảnh lại); (d) pool không có ảnh nào khớp bất kỳ mục chặn nào (theo tên ghi công khi mục chỉ có attribution)."""
import glob, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *
r = tohong_repo()
if not r: print("PASS chưa áp dụng (không thấy tohong)"); sys.exit(0)
f = os.path.join(r, "tools", "scraper", "photo_blocklist.json")
if not os.path.isfile(f): print("FAIL chưa có tools/scraper/photo_blocklist.json"); sys.exit(1)
try: bl = json.load(open(f, encoding="utf-8"))["blocked"]
except Exception as e: print("FAIL photo_blocklist.json sai khuôn: %s" % e); sys.exit(1)
bad = []
if not any(e.get("vendor_id") == "marry_37b430398e00" and str(e.get("contributor_uri", "")).endswith("/101744723109321925117") for e in bl): bad.append("thiếu mục CEM theo contributor_uri")
for e in bl:
    if not str(e.get("reason", "")).strip() or not str(e.get("decided_by", "")).strip(): bad.append("mục %s thiếu reason/decided_by" % e.get("vendor_id"))
    if not (e.get("contributor_uri") or e.get("attribution")): bad.append("mục %s không có khoá contributor_uri/attribution" % e.get("vendor_id"))
keys = {(e.get("vendor_id"), e.get("contributor_uri")) for e in bl if e.get("contributor_uri")}
for g in glob.glob(os.path.join(r, "tools", "scraper", "output", "HCMC", "*", "vendors.json")):
    d = json.load(open(g, encoding="utf-8")); vs = d if isinstance(d, list) else d.get("vendors", [])
    for v in vs:
        for gp in v.get("google_photos") or []:
            for a in gp.get("attributions") or []:
                if (v.get("id"), a.get("uri")) in keys: bad.append("nguồn %s còn ảnh bị chặn (%s)" % (v.get("id"), a.get("name")))
names = {(e.get("vendor_id"), e.get("attribution")) for e in bl if e.get("attribution")}
for v in load_pool():
    for p in google_photos(v):
        if (v.get("id"), p.get("attribution")) in names: bad.append("pool %s còn ảnh bị chặn" % v.get("id"))
if bad: print("FAIL " + "; ".join(bad[:3])); sys.exit(1)
print("PASS %d mục chặn hợp lệ, nguồn và pool không còn ảnh bị chặn" % len(bl))
