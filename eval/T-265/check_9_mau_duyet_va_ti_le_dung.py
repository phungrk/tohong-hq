#!/usr/bin/env python3
"""Tiêu chí 9: mẫu cho người duyệt: private/samples.csv (cột place_id,name,address,primary_type,maps_url,label; label để trống), tối đa 40 dòng từ nhóm giữ lại + 10 từ nhóm nhiễu, chọn theo
sha1(place_id) tăng dần, xếp chung theo sha1 (người duyệt không biết dòng nào là nhiễu); private/samples-key.csv ghi bucket/lớp; chạy lại cho cùng kết quả. `--stage report` chấm
tỉ lệ "đúng vendor cưới" = yes / số dòng mẫu giữ lại (unsure tính là không đúng); còn dòng trống thì status cho_nhan và tỉ lệ null; nhãn lạ hoặc place_id lạ thì thoát 2. Offline. Thoát 0 = đạt."""
import csv, hashlib, os
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib265 import *

bad = []
h = lambda p: hashlib.sha1(p.encode("utf-8")).hexdigest()
P = place
kept = [P("K%03d" % i, "Tiệm K%d Makeup" % i, "%d Đường Mẫu, Phường 5, Quận 3%s" % (i + 1, HCM)) for i in range(70)]
noise = [P("Z%03d" % i, "Tiệm Z%d" % i, "%d Đường Mẫu, Phường 5, Quận 3%s" % (i + 1, HCM), status="CLOSED_PERMANENTLY") for i in range(15)]
fake = {"queries": {QUERIES[0]: [kept[:20], kept[20:40], kept[40:60]], QUERIES[3]: [kept[60:] + noise]}}
base, pool = write_world(old=[])
r1 = run_tool([], fake=fake, base=base, pool=pool)
r2 = run_tool([], fake=fake, base=base, pool=pool)
if not r1.public(): fail("không có báo cáo: %s" % r1.out[-200:])
rows = list(csv.reader(open(r1.private("samples.csv"), encoding="utf-8", newline="")))
if rows[0] != ["place_id", "name", "address", "primary_type", "maps_url", "label"]: bad.append("cột samples.csv sai: %s" % rows[0])
rows = rows[1:]
want_k = sorted((p["id"] for p in kept), key=h)[:40]
want_n = sorted((p["id"] for p in noise), key=h)[:10]
want = sorted(want_k + want_n, key=h)
if [x[0] for x in rows] != want: bad.append("chọn mẫu sai: phải 40 giữ lại + 10 nhiễu, sha1(place_id) tăng dần, xếp chung theo sha1")
if any(x[5] != "" for x in rows): bad.append("cột label phải để trống")
if any(x[4] != "https://www.google.com/maps/place/?q=place_id:" + x[0] for x in rows): bad.append("maps_url phải dựng từ place_id")
key = list(csv.DictReader(open(r1.private("samples-key.csv"), encoding="utf-8", newline="")))
if [(k["place_id"], k["bucket"]) for k in key] != [(p, "noise" if p in want_n else "kept") for p in want] or {k["class"] for k in key if k["bucket"] == "noise"} != {"nhieu"}:
    bad.append("samples-key.csv sai (place_id,bucket,class theo cùng thứ tự)")
if open(r1.private("samples.csv"), "rb").read() != open(r2.private("samples.csv"), "rb").read(): bad.append("chạy lại cho mẫu khác")
r3, _, _ = std_run()
n3 = len(list(csv.reader(open(r3.private("samples.csv"), encoding="utf-8", newline="")))) - 1
if n3 != 22: bad.append("thế giới chuẩn (14 giữ lại + 8 nhiễu) phải lấy hết 22 dòng, có %d" % n3)


def label(run, ky, kn, ku, ny, blank=0):
    keymap = {k["place_id"]: k["bucket"] for k in csv.DictReader(open(run.private("samples-key.csv"), encoding="utf-8", newline=""))}
    out = os.path.join(os.path.dirname(run.outdir), "labels.csv")
    with open(out, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f); w.writerow(["place_id", "label", "ghi_chu"])
        for p in sorted(keymap):
            if keymap[p] == "kept":
                if ky: l, ky = "yes", ky - 1
                elif kn: l, kn = "no", kn - 1
                elif ku: l, ku = "unsure", ku - 1
                elif blank: l, blank = "", blank - 1
                else: l = "no"
            else:
                l, ny = ("yes", ny - 1) if ny else ("no", 0)
            w.writerow([p, l, "x"])
    return out


lab = label(r1, 30, 6, 4, 2)
rr = run_tool(["--stage", "report", "--run-dir", r1.outdir, "--labels", lab], with_io=False)
pr = r1.public("precision.json")
if rr.rc != 0 or not pr: bad.append("stage report lỗi: rc=%s %s" % (rr.rc, rr.out[-200:]))
else:
    if pr.get("status") != "ok": bad.append("status phải ok khi nhãn đủ: %s" % pr.get("status"))
    if pr.get("kept") != {"sampled": 40, "yes": 30, "no": 6, "unsure": 4, "unlabeled": 0}: bad.append("kept sai: %s" % pr.get("kept"))
    if pr.get("noise") != {"sampled": 10, "yes": 2, "no": 8, "unsure": 0, "unlabeled": 0}: bad.append("noise sai: %s" % pr.get("noise"))
    if abs((pr.get("precision_kept") or -1) - 0.75) > 1e-9: bad.append("precision_kept phải 30/40 = 0.75 (unsure tính không đúng), có %s" % pr.get("precision_kept"))
    if abs((pr.get("noise_wedding_rate") or -1) - 0.2) > 1e-9: bad.append("noise_wedding_rate phải 2/10 = 0.2, có %s" % pr.get("noise_wedding_rate"))
lab = label(r1, 30, 5, 4, 2, blank=1)
rr = run_tool(["--stage", "report", "--run-dir", r1.outdir, "--labels", lab], with_io=False)
pr = r1.public("precision.json")
if rr.rc != 0 or not pr or pr.get("status") != "cho_nhan" or pr.get("precision_kept") is not None or pr["kept"]["unlabeled"] != 1:
    bad.append("còn 1 dòng trống phải status cho_nhan, precision_kept null, unlabeled 1: %s" % (pr,))
for tag, mut in (("nhãn lạ", lambda rs: rs[1].__setitem__(1, "maybe")), ("place_id lạ", lambda rs: rs[1].__setitem__(0, "KHONG_CO"))):
    lab = label(r1, 30, 6, 4, 2)
    rs = list(csv.reader(open(lab, encoding="utf-8", newline="")))
    mut(rs)
    csv.writer(open(lab, "w", encoding="utf-8", newline="")).writerows(rs)
    rr = run_tool(["--stage", "report", "--run-dir", r1.outdir, "--labels", lab], with_io=False)
    if rr.rc != 2 or "P265_LABEL_INVALID" not in rr.out: bad.append("%s phải thoát 2 P265_LABEL_INVALID (rc=%s)" % (tag, rr.rc))
done(bad, "mẫu 40+10 theo sha1 xen kẽ, key riêng, chấm precision đúng (unsure = không đúng), thiếu nhãn thì chờ, nhãn lạ bị từ chối")
