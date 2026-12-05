#!/usr/bin/env python3
"""Tiêu chí 1: phạm vi địa lý và từ khoá. 24 đơn vị (TP.HCM theo tên quận/huyện cũ, gồm Quận 2, Quận 9, Thủ Đức), 2 từ khoá, 48 truy vấn đúng văn bản, thứ tự từ khoá ngoài đơn vị trong;
dry-run in kế hoạch và ước chi mà 0 request; chạy thật: trang 1 của mọi truy vấn trước, rồi trang 2, rồi trang 3, tối đa 3 trang mỗi truy vấn (144 lượt = 5,76 USD), mask/body đúng hợp đồng,
dừng khi hết nextPageToken. Kết quả có địa chỉ ngoài TP.HCM (kể cả ghi Bình Dương cũ) bị loại ở lớp ngoai_pham_vi. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *

MASK = {"places.id", "places.displayName", "places.formattedAddress", "places.businessStatus", "places.primaryType", "places.types", "places.rating",
        "places.userRatingCount", "places.nationalPhoneNumber", "places.internationalPhoneNumber", "nextPageToken"}
OKB = {"textQuery", "languageCode", "regionCode", "pageSize", "pageToken"}
URL = "https://places.googleapis.com/v1/places:searchText"
bad = []

base, pool = write_world()
r = run_tool("discover", ["--dry-run"], base=base, pool=pool)
plan = [l for l in r.out.splitlines() if l.startswith("P268_PLAN ")]
want = ["P268_PLAN query=%d text=%s" % (i, q) for i, q in enumerate(QUERIES, 1)]
if r.rc != 0 or plan != want: bad.append("dry-run: rc=%s, %d dòng P268_PLAN (cần 48 đúng văn bản và thứ tự)" % (r.rc, len(plan)))
if "P268_ESTIMATE search_requests_max=144 usd_search_max=5.760" not in r.out: bad.append("dry-run thiếu dòng P268_ESTIMATE search_requests_max=144 usd_search_max=5.760")
if "P268_DRY_RUN_OK" not in r.out: bad.append("dry-run thiếu P268_DRY_RUN_OK")
if r.log: bad.append("dry-run không được gọi mạng, có %d request" % len(r.log))
if not any(l.startswith("P268_CAPS google=10.00 gemini=1.00") for l in r.out.splitlines()): bad.append("dry-run thiếu 'P268_CAPS google=10.00 gemini=1.00' (mặc định)")


def seq(run):
    o = []
    for q in run.search():
        b = q["body"]
        o.append((QUERIES.index(b.get("textQuery")) + 1 if b.get("textQuery") in QUERIES else -1, 1 if "pageToken" not in b else int(b["pageToken"].split(":")[1]) + 1))
    return o


def shape(run, tag):
    for q in run.search():
        b = q["body"]
        if q["method"] != "POST" or q["url"] != URL: bad.append("%s: không phải POST places:searchText: %s" % (tag, q["url"]))
        if {x.strip() for x in (q["mask"] or "").split(",")} != MASK: bad.append("%s: mask sai: %s" % (tag, q["mask"]))
        if set(b) - OKB: bad.append("%s: body có khoá ngoài hợp đồng: %s" % (tag, sorted(set(b) - OKB)))
        if b.get("pageSize") != 20 or b.get("languageCode") != "vi" or b.get("regionCode") != "VN": bad.append("%s: pageSize/languageCode/regionCode sai: %s" % (tag, b))
        if not q["key"]: bad.append("%s: thiếu header X-Goog-Api-Key" % tag)
        p = b.get("pageToken")
        if p and not p.startswith("tok:"): bad.append("%s: pageToken không lấy từ nextPageToken lượt trước: %r" % (tag, p))


r, base, pool = std_discover()
want_seq = [(i, 1) for i in range(1, 49)] + [(1, 2), (3, 2)] + [(3, 3)]
if seq(r) != want_seq: bad.append("thứ tự lượt sai: %s ... (cần 48 trang 1, rồi (1,2),(3,2), rồi (3,3))" % seq(r)[:6])
shape(r, "chuẩn")
rep = r.public()
if not rep: fail("không có public/report.json")
if rep.get("search_requests") != WORLD_SEARCH_REQ or abs(rep.get("usd_google", -1) - WORLD_SEARCH_REQ * 0.04) > 1e-9:
    bad.append("báo cáo: search_requests/usd_google phải %d / %.2f, có %s / %s" % (WORLD_SEARCH_REQ, WORLD_SEARCH_REQ * 0.04, rep.get("search_requests"), rep.get("usd_google")))
if rep.get("scope_units") != UNITS: bad.append("báo cáo scope_units không đúng 24 đơn vị theo thứ tự spec: %s" % rep.get("scope_units"))
if rep.get("keywords") != KW: bad.append("báo cáo keywords sai: %s" % rep.get("keywords"))
if rep.get("unique_results") != WORLD_UNIQUE: bad.append("unique_results phải %d (place_id trùng giữa các truy vấn chỉ tính một), có %s" % (WORLD_UNIQUE, rep.get("unique_results")))
res = classes_of(r) or {}
for pid in ("P_HN", "P_BD", "P_MULTI"):
    if res.get(pid, {}).get("class") != "ngoai_pham_vi": bad.append("%s phải ở lớp ngoai_pham_vi, có %s" % (pid, res.get(pid, {}).get("class")))
if res.get("P_CLOSED", {}).get("class") != "trang_thai": bad.append("địa chỉ HCM nhưng CLOSED_TEMPORARILY phải trang_thai")

many = {"queries": {qq: [[place("PX%d_%d" % (i, p), "Tiệm %d Makeup %d" % (i, p), "%d Đường Số, Phường 5, Quận 3%s" % (i * 10 + p + 1, HCM))] for p in range(5)] for i, qq in enumerate(QUERIES)},
        "gemini": {"default": {"label": "no", "reason": "x", "evidence": "tên"}}}
r, _, _ = std_discover(fake=many)
shape(r, "5 trang")
if len(r.search()) != 144: bad.append("5 trang mỗi truy vấn phải đúng 144 lượt, có %d" % len(r.search()))
pc = {}
for qi, pg in seq(r): pc.setdefault(qi, []).append(pg)
if len(pc) != 48 or any(v != [1, 2, 3] for v in pc.values()): bad.append("mỗi truy vấn phải đúng trang 1,2,3")
rep = r.public()
if not rep or rep.get("search_requests") != 144 or abs(rep.get("usd_google", -1) - 5.76) > 1e-9: bad.append("144 lượt phải usd_google 5.76: %s" % (rep and (rep.get("search_requests"), rep.get("usd_google"))))

one = {"queries": {qq: [[place("PY%d" % i, "Tiệm Y%d Makeup" % i, "%d Đường Số, Phường 5, Quận 3%s" % (i + 1, HCM))]] for i, qq in enumerate(QUERIES)}, "gemini": {"default": {"label": "no"}}}
r, _, _ = std_discover(fake=one)
if len(r.search()) != 48 or any("pageToken" in q["body"] for q in r.search()): bad.append("mỗi truy vấn một trang thì đúng 48 lượt, không pageToken: %d" % len(r.search()))
done(bad, "24 đơn vị x 2 từ khoá = 48 truy vấn, tối đa 3 trang (144 lượt = 5,76 USD), dry-run 0 request, mask/body đúng, ngoài TP.HCM bị loại")
