#!/usr/bin/env python3
"""Tiêu chí 12: nội dung Google chi tiết không vào git, khoá không lộ. Danh sách được phép chứa chữ của Google: (a) <base>/makeup/vendors.json: chỉ trường vendor (tên, địa chỉ, SĐT, điểm, số đánh giá, ảnh+ghi công)
của vendor ĐƯỢC THÊM; (b) preview run-logs/T-268/preview-<run>.md do add ghi, chỉ chứa vendor_id, tên, địa chỉ, điểm/số đánh giá, nhãn Gemini+quyết định, uri ảnh của vendor ĐƯỢC THÊM. Mọi nơi còn lại (stdout/stderr của discover và add,
public/*, sổ .log, .stdout) chỉ có số đếm, place_id, vendor_id: không tên/địa chỉ/SĐT của BẤT KỲ ứng viên nào, không chữ lý do của Gemini, không thân lỗi HTTP, không khoá. Khoá chỉ đi bằng header (thiếu env thì 'proxy-injects').
add thất bại giữa chừng vẫn không in nội dung. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []
dr, ar, base, pool, root = std_add(approve=[("P_G_NO", "yes", "capu")])
W = [w["p"] for w in world()]
secrets_ = [p["displayName"]["text"] for p in W] + [p["formattedAddress"].split(",")[0] for p in W] + ["0901 234 567", "0988 111 222", "0901234567", "0988111222", "0977 000 111", "0977000111"]
reasons = ["chỉ nail", "có trang cô dâu", "nhà hàng", "thiếu tin", "không rõ", "xin lỗi", "spa?"]


def scan(label, text, allow_names=()):
    for s in secrets_ + reasons + [KEY_G, KEY_M, "SENTINEL-GEMINI-HTTP-BODY", "SENTINEL-HTTP-BODY-T268"]:
        if s in text and s not in allow_names: bad.append("%s chứa %r" % (label, s[:40]))


scan("stdout/stderr discover", dr.out); scan("stdout/stderr add", ar.out)
for dp, dn, fs in os.walk(os.path.join(dr.outdir, "public")):
    for f in fs: scan("public/" + f, open(os.path.join(dp, f), encoding="utf-8").read())
added = {v["name"] for v in load_vendors(base) if v["id"].startswith("google_places_")}
addr_added = {v["contact"]["address"].split(",")[0] for v in load_vendors(base) if v["id"].startswith("google_places_")}
phones_added = {s for w in W if w["displayName"]["text"] in added for s in [w.get("nationalPhoneNumber"), w.get("internationalPhoneNumber")] if s}
for dp, dn, fs in os.walk(dr.usage):
    for f in fs:
        t = open(os.path.join(dp, f), encoding="utf-8").read()
        if f.startswith("preview-") and f.endswith(".md"):
            for s in secrets_ + reasons + [KEY_G, KEY_M]:
                if s in t and s not in added and s not in addr_added and s not in phones_added and s.replace(" ", "") not in {x.replace(" ", "") for x in phones_added}:
                    bad.append("preview chứa %r của vendor không được thêm hoặc lý do Gemini" % s[:40])
            for nm in added:
                if nm not in t: bad.append("preview thiếu vendor được thêm: %s" % nm)
            if "reason" in t.lower() and "evidence" in t.lower(): bad.append("preview chứa trường lý do Gemini")
        else:
            scan("sổ %s" % f, t)
if not any(f.startswith("preview-") for _, _, fs in os.walk(dr.usage) for f in fs): bad.append("add phải ghi <usage-root>/T-268/preview-<run>.md")
# báo cáo công khai chỉ khoá đã hợp đồng
rep = dr.public() or {}
ALLOW = {"category", "scope_units", "keywords", "search_requests", "usd_google", "usd_gemini", "gemini_calls", "gemini_model", "gemini_model_versions", "prompt_sha1", "stopped_by", "unique_results", "classes",
         "du_dieu_kien_place_ids", "it_danh_gia_place_ids", "chi_nhanh_du_place_ids", "nghi_trung_moi_place_ids", "nghi_trung_vendor_cu", "de_xuat_nhan_lai_place_id", "cho_duyet_place_ids", "run_id"}
if set(rep) - ALLOW: bad.append("public/report.json có khoá ngoài hợp đồng: %s" % sorted(set(rep) - ALLOW))
for k in ("nghi_trung_vendor_cu", "de_xuat_nhan_lai_place_id"):
    for x in rep.get(k) or []:
        if set(x) - {"place_id", "vendor_id", "evidence"}: bad.append("%s chỉ được place_id/vendor_id/evidence: %s" % (k, sorted(x)))
# khoá chỉ bằng header; thiếu env thì proxy-injects
for q in dr.google() + dr.gemini():
    if (q["key"] or "") not in (KEY_G, KEY_M): bad.append("khoá trong header sai: %r" % q["key"])
    if KEY_G in q["url"] or KEY_M in q["url"] or KEY_G in json.dumps(q["body"]) or KEY_M in json.dumps(q["body"]): bad.append("khoá nằm ngoài header")
for q in dr.google():
    if q["key"] != KEY_G: bad.append("request Google phải dùng GOOGLE_MAPS_API_KEY")
for q in dr.gemini():
    if q["key"] != KEY_M: bad.append("request Gemini phải dùng GEMINI_API_KEY")
r, _, _ = std_discover(["--max-usd-google", "0.08"], env_extra={"GOOGLE_MAPS_API_KEY": "", "GEMINI_API_KEY": ""})
ks = {q["key"] for q in r.log}
if ks and ks != {"proxy-injects"}: bad.append("thiếu biến khoá thì dùng 'proxy-injects': %s" % ks)
# lỗi HTTP không in thân
f = world_fake(); f["http_error"] = {"at": 2, "code": 403}
r, _, _ = std_discover(fake=f)
if "SENTINEL-HTTP-BODY-T268" in r.out or r.rc != 1: bad.append("lỗi 403 phải thoát 1, không in thân lỗi (rc=%s)" % r.rc)
done(bad, "chỉ vendor được thêm mang chữ Google (vendors.json, preview); stdout, public, sổ chỉ id và số đếm; không lý do Gemini, không thân lỗi, khoá chỉ ở header")
