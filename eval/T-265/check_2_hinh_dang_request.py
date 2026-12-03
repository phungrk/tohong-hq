#!/usr/bin/env python3
"""Tiêu chí 2: hình dạng request Text Search: URL, mask đúng tập trường (có SĐT, đánh giá; không googleMapsUri, không ảnh), body đúng khoá (pageSize 20, không includedType /
locationBias / locationRestriction), thứ tự lượt (trang 1 mọi truy vấn trước, rồi trang 2, rồi trang 3), pageToken đúng, tối đa 3 trang mỗi truy vấn (18 lượt, 0,72 USD),
dừng khi hết nextPageToken. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib265 import *

MASK = {"places.id", "places.displayName", "places.formattedAddress", "places.businessStatus", "places.primaryType", "places.types", "places.rating",
        "places.userRatingCount", "places.nationalPhoneNumber", "places.internationalPhoneNumber", "nextPageToken"}
OKB = {"textQuery", "languageCode", "regionCode", "pageSize", "pageToken"}
bad = []


def seq(r):
    out = []
    for q in r.log:
        b = q["body"]
        out.append((QUERIES.index(b.get("textQuery")) + 1 if b.get("textQuery") in QUERIES else -1, 1 if "pageToken" not in b else int(b["pageToken"].split(":")[1]) + 1))
    return out


def shape(r, tag):
    for q in r.log:
        b = q["body"]
        if q["method"] != "POST" or q["url"] != "https://places.googleapis.com/v1/places:searchText": bad.append("%s: request không phải POST places:searchText: %s" % (tag, q["url"]))
        if {x.strip() for x in (q["mask"] or "").split(",")} != MASK: bad.append("%s: mask sai: %s" % (tag, q["mask"]))
        if set(b) - OKB: bad.append("%s: body có khoá ngoài hợp đồng: %s" % (tag, sorted(set(b) - OKB)))
        if b.get("pageSize") != 20 or b.get("languageCode") != "vi" or b.get("regionCode") != "VN": bad.append("%s: pageSize/languageCode/regionCode sai: %s" % (tag, b))
        if not q["key"]: bad.append("%s: thiếu header X-Goog-Api-Key" % tag)


r, _, _ = std_run()
want = [(1, 1), (2, 1), (3, 1), (4, 1), (5, 1), (6, 1), (1, 2), (2, 2), (5, 2), (2, 3)]
if seq(r) != want: bad.append("thứ tự lượt sai: %s (cần %s)" % (seq(r), want))
shape(r, "chuẩn")
for q in r.log:
    p = q["body"].get("pageToken")
    if p and not p.startswith("tok:"): bad.append("pageToken không lấy từ nextPageToken của lượt trước: %r" % p)

many = {"queries": {qq: [[place("PX%d_%d" % (i, p), "Tiệm %d Makeup %d" % (i, p), "%d Đường Số, Phường 5, Quận 3%s" % (i * 10 + p + 1, HCM))] for p in range(5)] for i, qq in enumerate(QUERIES)}}
base, pool = write_world()
r = run_tool([], fake=many, base=base, pool=pool)
shape(r, "5 trang")
if len(r.log) != 18: bad.append("5 trang mỗi truy vấn phải đúng 18 lượt, có %d" % len(r.log))
pc = {}
for qi, pg in seq(r): pc.setdefault(qi, []).append(pg)
if any(v != [1, 2, 3] for v in pc.values()) or len(pc) != 6: bad.append("mỗi truy vấn phải đúng trang 1,2,3: %s" % pc)
rep = r.public()
if not rep or rep.get("requests") != 18 or abs(rep.get("usd_estimated", -1) - 0.72) > 1e-9: bad.append("báo cáo 18 lượt phải usd_estimated 0.72: %s" % (rep and (rep.get("requests"), rep.get("usd_estimated"))))
if rep and rep.get("unique_results") != 18: bad.append("unique_results phải 18 (mỗi lượt 1 place khác nhau), có %s" % rep.get("unique_results"))

one = {"queries": {qq: [[place("PY%d" % i, "Tiệm Y%d Makeup" % i, "%d Đường Số, Phường 5, Quận 3%s" % (i + 1, HCM))]] for i, qq in enumerate(QUERIES)}}
r = run_tool([], fake=one, base=base, pool=pool)
if len(r.log) != 6 or any("pageToken" in q["body"] for q in r.log): bad.append("mỗi truy vấn một trang thì đúng 6 lượt và không pageToken: %d lượt" % len(r.log))
done(bad, "6 truy vấn x tối đa 3 trang (18 lượt = 0,72 USD), trang 1 trước, mask/body đúng hợp đồng, dừng khi hết token")
