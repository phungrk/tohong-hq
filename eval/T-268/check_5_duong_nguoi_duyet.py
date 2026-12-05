#!/usr/bin/env python3
"""Tiêu chí 5: đường cho dòng Gemini no/unsure/chưa chấm. Chúng KHÔNG vào dữ liệu theo mặc định; discover ghi private/review.csv (cột place_id,name,address,primary_type,maps_url,gemini_label,decision,via; hai cột
cuối để trống) cho đúng các lớp cho_duyet_no, cho_duyet_unsure, chua_cham. Người duyệt (Capu, hoặc AI Mode do Capu chạy) điền file --approve (cột place_id,decision,via; decision yes|no; via capu|ai_mode).
`add --approve` chỉ nhận place_id nằm trong ba lớp trên của lần discover đó; place_id ở lớp khác (kể cả it_danh_gia, trung_vendor_cu), place_id lạ, decision/via ngoài tập, hoặc place_id lặp
thì thoát 2 với P268_APPROVE_INVALID TRƯỚC mọi request và mọi ghi. Dòng yes vào cùng đường dedup + ảnh như dòng Gemini yes; ghi nhận quyết định trong enrichment_log. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []

r, base, pool = std_discover()
p = r.private("review.csv")
if not os.path.isfile(p): fail("thiếu private/review.csv")
rows = list(csv.DictReader(open(p, encoding="utf-8")))
if list(rows[0].keys()) != ["place_id", "name", "address", "primary_type", "maps_url", "gemini_label", "decision", "via"]: bad.append("cột review.csv sai: %s" % list(rows[0].keys()))
if sorted(x["place_id"] for x in rows) != sorted(["P_TYPE", "P_G_NO", "P_G_UNS2", "P_G_BADJSON"]): bad.append("review.csv phải đúng các lớp cho_duyet_*: %s" % sorted(x["place_id"] for x in rows))
if any(x["decision"] or x["via"] for x in rows): bad.append("decision/via phải để trống")
if any(x["maps_url"] != "https://www.google.com/maps/place/?q=place_id:" + x["place_id"] for x in rows): bad.append("maps_url sai")
lab = {x["place_id"]: x["gemini_label"] for x in rows}
if lab.get("P_G_UNS2") != "unsure" or lab.get("P_G_NO") != "no": bad.append("gemini_label sai: %s" % lab)

BADS = [
    [("P_LOW1", "yes", "capu")], [("P_D2", "yes", "capu")], [("P_NOPE", "yes", "capu")], [("P_G_NO", "maybe", "capu")], [("P_G_NO", "yes", "boss")],
    [("P_G_NO", "yes", "capu"), ("P_G_NO", "no", "capu")], [("P_G_YES", "yes", "capu")], [("P_G_NO", "yes", "capu"), ("P_C4", "yes", "capu")],
]
for rows_ in BADS:
    dr, ar, base2, pool2, root = std_add(approve=rows_)
    if ar.rc != 2 or "P268_APPROVE_INVALID" not in ar.out: bad.append("approve %s: cần thoát 2 + P268_APPROVE_INVALID (rc=%s)" % (rows_, ar.rc))
    if ar.log: bad.append("approve sai vẫn gửi %d request" % len(ar.log))
    if any(v["id"].startswith("google_places_") for v in load_vendors(base2)): bad.append("approve sai vẫn ghi dữ liệu: %s" % rows_)

dr, ar, base, pool, root = std_add()
ids0 = {v["id"] for v in load_vendors(base) if v["id"].startswith("google_places_")}
if ids0 != {vid(x) for x in ["P_M1a", "P_M3a", "P_G_YES", "P_G_UNS", "P_G_503", "P_C1", "P_C2", "P_C3"]}: bad.append("không approve: chỉ 8 dòng du_dieu_kien được thêm: %s" % sorted(ids0))

dr, ar, base, pool, root = std_add(approve=[("P_G_NO", "yes", "capu"), ("P_G_UNS2", "yes", "ai_mode"), ("P_TYPE", "no", "capu")])
ids = {v["id"]: v for v in load_vendors(base) if v["id"].startswith("google_places_")}
if set(ids) != ids0 | {vid("P_G_NO"), vid("P_G_UNS2")}: bad.append("approve yes (P_G_NO capu, P_G_UNS2 ai_mode), no (P_TYPE): cần 10 bản ghi, có %s" % sorted(ids))
def dec(pid):
    v = ids.get(vid(pid)) or {}
    e = [x for x in v.get("enrichment_log", []) if x.get("source") == "google_places"]
    return (e[0].get("decision"), e[0].get("gemini")) if e else None
for pid, want in (("P_G_NO", ("capu_yes", "no")), ("P_G_UNS2", ("ai_mode_yes", "unsure")), ("P_G_YES", ("gemini_yes", "yes")), ("P_G_UNS", ("gemini_yes", "yes"))):
    if dec(pid) != want: bad.append("%s: (decision, gemini) phải %s, có %s" % (pid, want, dec(pid)))

# dữ liệu đổi giữa discover và add: P_G_NO nay trùng một vendor cũ có place_id đó -> không thêm, báo lý do
root = tmp()
dr, base, pool = std_discover(root=root)
old = list(OLD) + [("makeup", vend("old_9", "Tiệm Nail Xinh Cũ", "1 Đường A" + HCM, pid="P_G_NO"), "makeup"), ("makeup", vend("old_10", "Aurora Bridal Makeup", "2 Đường B" + HCM, pid="P_G_YES"), "makeup")]
base2, pool2 = write_world(os.path.join(root, "w2"), old=old)
ap = os.path.join(root, "ap.csv"); write_csv(ap, ["place_id", "decision", "via"], [("P_G_NO", "yes", "capu")])
ar = run_tool("add", ["--approve", ap], fake=world_fake(), base=base2, pool=pool2, outdir=dr.outdir, usage=dr.usage, root=root)
got = {v["id"] for v in load_vendors(base2) if v["id"].startswith("google_places_")}
if vid("P_G_NO") in got or vid("P_G_YES") in got: bad.append("place_id đã thuộc vendor cũ (kể cả dòng Capu yes) phải KHÔNG được thêm")
if "P268_SKIPPED place_id=P_G_NO reason=trung_vendor_cu" not in ar.out or "P268_SKIPPED place_id=P_G_YES reason=trung_vendor_cu" not in ar.out: bad.append("thiếu dòng P268_SKIPPED place_id=<pid> reason=trung_vendor_cu")

# thứ tự và --limit
dr, ar, base, pool, root = std_add(["--limit", "3"])
got = [next(e["place_id"] for e in v["enrichment_log"] if e["source"] == "google_maps") for v in load_vendors(base) if v["id"].startswith("google_places_")]
if got != ["P_G_YES", "P_C1", "P_C2"]: bad.append("--limit 3: chọn theo (đánh giá giảm dần, place_id tăng dần), cần [P_G_YES, P_C1, P_C2], có %s" % got)
done(bad, "no/unsure/chưa chấm chỉ vào khi người duyệt yes qua --approve hợp lệ; approve sai thoát 2 không ghi; dòng trùng vendor cũ không bao giờ vào; --limit chọn đúng thứ tự")
