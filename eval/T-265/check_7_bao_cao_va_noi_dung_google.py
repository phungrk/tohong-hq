#!/usr/bin/env python3
"""Tiêu chí 7: báo cáo public/report.json đủ khoá hợp đồng với số khớp thế giới chuẩn; public/ chỉ có file đếm + place_id (không tên, địa chỉ, SĐT, loại hình, đánh giá, URL) và stdout cũng vậy;
nội dung Google chi tiết chỉ ở private/. Offline. Thoát 0 = đạt."""
import os, re
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib265 import *

KEYS = {"category", "districts", "keywords", "requests", "usd_estimated", "unit_usd_assumed", "stopped_by", "unique_results", "classes", "noise_reasons", "noise_old_match", "evidence",
        "place_id_lech", "phone_ambiguous", "moi_ten_giong_vendor_cu",
        "in_scope_without_place_id_total", "in_scope_recovered", "in_scope_recovered_ids", "in_scope_phone_only_ids", "control_total", "control_seen_ids", "control_missing_ids",
        "pool_makeup_total", "pool_makeup_with_place_id_total", "pool_makeup_with_place_id_seen", "pool_makeup_without_place_id_total", "pool_makeup_recovered", "pool_other_category_recovered",
        "recovered", "phone_only", "new_place_ids"}
bad = []
r, _, _ = std_run()
rep = r.public()
if r.rc != 0 or not rep: fail("chạy lỗi: rc=%s %s" % (r.rc, r.out[-200:]))
if set(rep) != KEYS: bad.append("khoá báo cáo lệch: thừa %s, thiếu %s" % (sorted(set(rep) - KEYS), sorted(KEYS - set(rep))))
for k, v in (("category", "makeup"), ("districts", DIST), ("keywords", KW), ("requests", 10), ("unit_usd_assumed", UNIT), ("stopped_by", None), ("unique_results", 23)):
    if rep.get(k) != v: bad.append("%s = %r, cần %r" % (k, rep.get(k), v))
if abs(rep.get("usd_estimated", -1) - 0.40) > 1e-9: bad.append("usd_estimated phải 0.40 (10 x 0,040), có %s" % rep.get("usd_estimated"))
if set(rep["classes"]) != {"cu_co_place_id", "cu_chua_place_id", "cu_sdt_ten_khac", "moi", "nhieu"} or set(rep["evidence"]) != {"place_id", "phone", "address_name"}: bad.append("khoá classes/evidence lệch")
for x in rep.get("phone_only", []):
    if set(x) != {"vendor_id", "place_id"}: bad.append("phone_only chỉ được có vendor_id, place_id: %s" % sorted(x))
for x in rep.get("recovered", []):
    if set(x) != {"vendor_id", "place_id", "evidence"}: bad.append("recovered chỉ được có vendor_id, place_id, evidence: %s" % sorted(x))
pub = os.path.join(r.outdir, "public")
if sorted(os.listdir(pub)) != ["report.json"]: bad.append("public/ chỉ được có report.json, có %s" % sorted(os.listdir(pub)))
blob = open(os.path.join(pub, "report.json"), encoding="utf-8").read() + "\n" + r.out
for s in SENTINELS + ["Hồng Nhung", "Kim Ngọc", "beauty_salon", "maps.google", "google.com/maps", "OPERATIONAL", "rating"]:
    if s in blob: bad.append("public/stdout lộ nội dung Google: %r" % s)
if re.search(r"(?<!\d)0\d{9,10}(?!\d)", blob): bad.append("public/stdout có dạng SĐT")
for n in ("results.json", "samples.csv", "samples-key.csv"):
    if not os.path.isfile(r.private(n)): bad.append("thiếu private/%s" % n)
if os.path.isfile(r.private("results.json")):
    if "Aurora Bridal Makeup" not in open(r.private("results.json"), encoding="utf-8").read(): bad.append("private/results.json phải giữ kết quả chi tiết để người duyệt")
done(bad, "báo cáo đủ %d khoá, public/ và stdout chỉ có số đếm + place_id, nội dung Google nằm ở private/" % len(KEYS))
