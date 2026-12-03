#!/usr/bin/env python3
"""Tiêu chí 9: mẫu cho người duyệt: private/samples.csv (cột place_id,name,address,primary_type,maps_url,label; label để trống), tối đa 30 dòng lớp moi + 10 dòng lớp cu_* ("old") + 10 dòng nhiễu,
mỗi nhóm chọn theo sha1(place_id) tăng dần, tất cả xếp CHUNG theo sha1 (người duyệt không biết dòng nào thuộc nhóm nào); private/samples-key.csv ghi bucket (moi|old|noise) và lớp; chạy lại cho
cùng kết quả. `--stage report` chấm: precision_moi (yes / số dòng mẫu moi), precision_old, precision_kept (moi + old), noise_wedding_rate; unsure tính là không đúng; còn dòng trống thì
status cho_nhan và các tỉ lệ null; nhãn lạ hoặc place_id lạ thì thoát 2. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import csv, hashlib, os
from _lib265 import *

bad = []
h = lambda p: hashlib.sha1(p.encode("utf-8")).hexdigest()
P = place
kept = [P("K%03d" % i, "Tiệm K%d Makeup" % i, "%d Đường Mẫu, Phường 5, Quận 3%s" % (i + 1, HCM)) for i in range(70)]
noise = [P("Z%03d" % i, "Tiệm Z%d" % i, "%d Đường Mẫu, Phường 5, Quận 3%s" % (i + 1, HCM), status="CLOSED_PERMANENTLY") for i in range(15)]
fake = {"queries": {QUERIES[0]: [kept[:20], kept[20:40], kept[40:60]], QUERIES[3]: [kept[60:] + noise]}}
base, pool = write_world(old=[], scope=EMPTY_SCOPE)
r1 = run_tool([], fake=fake, base=base, pool=pool)
r2 = run_tool([], fake=fake, base=base, pool=pool)
if not r1.public(): fail("không có báo cáo: %s" % r1.out[-200:])
rows = list(csv.reader(open(r1.private("samples.csv"), encoding="utf-8", newline="")))
if rows[0] != ["place_id", "name", "address", "primary_type", "maps_url", "label"]: bad.append("cột samples.csv sai: %s" % rows[0])
rows = rows[1:]
want_m = sorted((p["id"] for p in kept), key=h)[:30]
want_n = sorted((p["id"] for p in noise), key=h)[:10]
want = sorted(want_m + want_n, key=h)
if [x[0] for x in rows] != want: bad.append("chọn mẫu sai: phải 30 moi + 10 nhiễu (không có old), sha1(place_id) tăng dần, xếp chung theo sha1")
if any(x[5] != "" for x in rows): bad.append("cột label phải để trống")
if any(x[4] != "https://www.google.com/maps/place/?q=place_id:" + x[0] for x in rows): bad.append("maps_url phải dựng từ place_id")
key = list(csv.DictReader(open(r1.private("samples-key.csv"), encoding="utf-8", newline="")))
if [(k["place_id"], k["bucket"], k["class"]) for k in key] != [(p, "noise" if p in want_n else "moi", "nhieu" if p in want_n else "moi") for p in want]:
    bad.append("samples-key.csv sai (place_id,bucket,class theo cùng thứ tự)")
if open(r1.private("samples.csv"), "rb").read() != open(r2.private("samples.csv"), "rb").read(): bad.append("chạy lại cho mẫu khác")
r3, _, _ = std_run()
k3 = list(csv.DictReader(open(r3.private("samples-key.csv"), encoding="utf-8", newline="")))
cnt = {}
for k in k3: cnt[k["bucket"]] = cnt.get(k["bucket"], 0) + 1
if cnt != {"moi": 6, "old": 9, "noise": 8}: bad.append("thế giới chuẩn phải lấy hết: moi 6, old 9 (cu_co 3 + cu_chua 5 + cu_sdt_ten_khac 1), noise 8; có %s" % cnt)


def label(run, plan, blank=0):
    """plan: {bucket: (yes, no, unsure)}; còn lại 'no'. blank: số dòng bucket moi để trống."""
    km = {k["place_id"]: k["bucket"] for k in csv.DictReader(open(run.private("samples-key.csv"), encoding="utf-8", newline=""))}
    left = {b: list(v) for b, v in plan.items()}
    out = os.path.join(os.path.dirname(run.outdir), "labels.csv")
    with open(out, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f); w.writerow(["place_id", "label", "ghi_chu"])
        for p in sorted(km):
            b = km[p]; l = "no"
            if b == "moi" and blank:
                l, blank = "", blank - 1
            else:
                for i, name in enumerate(("yes", "no", "unsure")):
                    if left.get(b, [0, 0, 0])[i]:
                        left[b][i] -= 1; l = name; break
            w.writerow([p, l, "x"])
    return out


def rep_of(run, lab):
    rr = run_tool(["--stage", "report", "--run-dir", run.outdir, "--labels", lab], with_io=False)
    return rr, run.public("precision.json")


rr, pr = rep_of(r1, label(r1, {"moi": (24, 4, 2), "noise": (2, 8, 0)}))
if rr.rc != 0 or not pr: bad.append("stage report lỗi: rc=%s %s" % (rr.rc, rr.out[-200:]))
else:
    if pr.get("status") != "ok": bad.append("status phải ok khi nhãn đủ: %s" % pr.get("status"))
    if pr.get("moi") != {"sampled": 30, "yes": 24, "no": 4, "unsure": 2, "unlabeled": 0}: bad.append("moi sai: %s" % pr.get("moi"))
    if pr.get("old") != {"sampled": 0, "yes": 0, "no": 0, "unsure": 0, "unlabeled": 0}: bad.append("old sai: %s" % pr.get("old"))
    if pr.get("noise") != {"sampled": 10, "yes": 2, "no": 8, "unsure": 0, "unlabeled": 0}: bad.append("noise sai: %s" % pr.get("noise"))
    for k, v in (("precision_moi", 0.8), ("precision_kept", 0.8), ("noise_wedding_rate", 0.2), ("precision_old", None)):
        got = pr.get(k, "thiếu")
        if (v is None and got is not None) or (v is not None and (got is None or got == "thiếu" or abs(got - v) > 1e-9)): bad.append("%s phải %s (unsure tính không đúng; nhóm rỗng thì null), có %s" % (k, v, got))
rr, pr = rep_of(r3, label(r3, {"moi": (3, 3, 0), "old": (9, 0, 0), "noise": (1, 7, 0)}))
if rr.rc != 0 or not pr: bad.append("stage report (thế giới chuẩn) lỗi: %s" % rr.out[-200:])
else:
    for k, v in (("precision_moi", 0.5), ("precision_old", 1.0), ("precision_kept", 0.8), ("noise_wedding_rate", 0.125)):
        got = pr.get(k)
        if got is None or abs(got - v) > 1e-9: bad.append("thế giới chuẩn: %s phải %s, có %s (precision_kept = 12/15, gồm cả moi và old)" % (k, v, got))
rr, pr = rep_of(r1, label(r1, {"moi": (24, 4, 2), "noise": (2, 8, 0)}, blank=1))
if rr.rc != 0 or not pr or pr.get("status") != "cho_nhan" or any(pr.get(k) is not None for k in ("precision_moi", "precision_kept", "precision_old", "noise_wedding_rate")) or pr["moi"]["unlabeled"] != 1:
    bad.append("còn 1 dòng trống phải status cho_nhan, mọi tỉ lệ null, moi.unlabeled 1: %s" % (pr,))
for tag, mut in (("nhãn lạ", lambda rs: rs[1].__setitem__(1, "maybe")), ("place_id lạ", lambda rs: rs[1].__setitem__(0, "KHONG_CO"))):
    lab = label(r1, {"moi": (24, 4, 2), "noise": (2, 8, 0)})
    rs = list(csv.reader(open(lab, encoding="utf-8", newline="")))
    mut(rs)
    csv.writer(open(lab, "w", encoding="utf-8", newline="")).writerows(rs)
    rr = run_tool(["--stage", "report", "--run-dir", r1.outdir, "--labels", lab], with_io=False)
    if rr.rc != 2 or "P265_LABEL_INVALID" not in rr.out: bad.append("%s phải thoát 2 P265_LABEL_INVALID (rc=%s)" % (tag, rr.rc))
done(bad, "mẫu 30 moi + 10 old + 10 nhiễu theo sha1 xen kẽ, key riêng, precision_moi/old/kept và tỉ lệ nhiễu đúng, thiếu nhãn thì chờ, nhãn lạ bị từ chối")
