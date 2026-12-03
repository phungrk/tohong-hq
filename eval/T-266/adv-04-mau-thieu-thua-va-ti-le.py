#!/usr/bin/env python3
"""Đối kháng T-266 (spec T-265 Hành vi 8): mẫu duyệt khi THIẾU và khi THỪA, và tỉ lệ ở --stage report.
A. Thiếu: 3 moi, 0 old, 2 nhiễu -> đúng 5 dòng (lấy hết), không dòng old; gắn nhãn đủ -> status ok, precision_old = null (mẫu số 0),
   precision_kept = moi.yes/moi.sampled, noise_wedding_rate đúng; nhãn hoa/thường + khoảng trắng ('Yes ') vẫn đọc.
B. Thừa: 40 moi, 15 old (lớp cu_sdt_ten_khac), 12 nhiễu -> đúng 30/10/10, mỗi nhóm là các sha1(place_id) NHỎ NHẤT của nhóm, xếp chung theo sha1;
   samples.csv và samples-key.csv cùng thứ tự; nhãn: moi 25 yes + 5 unsure, old 4 yes + 6 no, noise 1 yes + 9 no ->
   precision_moi = 25/30, precision_old = 0.4, precision_kept = 29/40, noise_wedding_rate = 0.1; bỏ một nhãn -> cho_nhan, mọi tỉ lệ null.
Offline, Google giả."""
import os, sys, csv, hashlib
ADV = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ADV, "..", "T-265"))
from _lib265 import *  # noqa: F401,F403

bad = []
sha = lambda p: hashlib.sha1(p.encode()).hexdigest()


def spread(places):
    qs = {q: [[]] for q in QUERIES}
    for i, p in enumerate(places):
        qs[QUERIES[i % 6]][0].append(p)
    return {"queries": qs}


def report(run, labels):
    lf = os.path.join(tmp(), "labels.csv")
    with open(lf, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f); w.writerow(["place_id", "label"]); w.writerows(labels)
    rr = run_tool(["--stage", "report", "--run-dir", run.outdir, "--labels", lf], with_io=False)
    return rr, run.public("precision.json")


def near(a, b):
    return a is not None and b is not None and abs(a - b) < 1e-9


# ---- A
olds = [("makeup", vend("ov_x", "Không Liên Quan Makeup", "1 Đường Xa, Phường 1, Quận 5" + HCM), "makeup")]
mo = [place("A_M%d" % i, "Tiệm Mới %d" % i, ADDR3 % ("%d Võ Văn Tần" % (i + 1))) for i in range(3)]
no = [place("A_N%d" % i, "Ồn %d" % i, ADDR3 % ("%d Lê Lợi" % (i + 1)), reviews=1) for i in range(2)]
base, pool = write_world(old=olds, scope=EMPTY_SCOPE)
r = run_tool([], fake=spread(mo + no), base=base, pool=pool)
key = list(csv.DictReader(open(r.private("samples-key.csv"), encoding="utf-8")))
if sorted((k["place_id"], k["bucket"]) for k in key) != sorted([(p["id"], "moi") for p in mo] + [(p["id"], "noise") for p in no]):
    bad.append("A: mẫu thiếu phải lấy hết 3 moi + 2 noise: %r" % [(k["place_id"], k["bucket"]) for k in key])
labs = [("A_M0", "Yes "), ("A_M1", "yes"), ("A_M2", "NO"), ("A_N0", "yes"), ("A_N1", "unsure")]
rr, pr = report(r, labs)
if not pr or pr.get("status") != "ok" or pr.get("precision_old") is not None or not near(pr.get("precision_moi"), 2 / 3) \
        or not near(pr.get("precision_kept"), 2 / 3) or not near(pr.get("noise_wedding_rate"), 0.5) or pr.get("old", {}).get("sampled") != 0:
    bad.append("A: precision sai: %r (%s)" % (pr, rr.out[-200:]))

# ---- B
olds = [("makeup", vend("ov%02d" % i, "Chủ Cũ %d Makeup" % i, phone="09110000%02d" % i), "makeup") for i in range(15)]
mo = [place("B_M%02d" % i, "Tiệm Mới %d" % i, ADDR3 % ("%d Võ Văn Tần" % (i + 1))) for i in range(40)]
od = [place("B_O%02d" % i, "Tên Khác Hẳn %d" % i, ADDR10 % ("%d Ba Tháng Hai" % (i + 1)), nat="0911 0000 %02d" % i) for i in range(15)]
no = [place("B_N%02d" % i, "Ồn %d" % i, ADDR3 % ("%d Lê Lợi" % (i + 1)), reviews=0) for i in range(12)]
base, pool = write_world(old=olds, scope=EMPTY_SCOPE)
r = run_tool([], fake=spread(mo + od + no), base=base, pool=pool)
rep = r.public()
if not rep or rep["classes"] != {"cu_co_place_id": 0, "cu_chua_place_id": 0, "cu_sdt_ten_khac": 15, "moi": 40, "nhieu": 12}:
    fail("B: dựng thế giới sai: %r" % (rep and rep.get("classes")))
pick = {b: sorted((p["id"] for p in ps), key=sha)[:n] for b, ps, n in (("moi", mo, 30), ("old", od, 10), ("noise", no, 10))}
exp = sorted([(p, b) for b, ids in pick.items() for p in ids], key=lambda x: sha(x[0]))
key = [(k["place_id"], k["bucket"]) for k in csv.DictReader(open(r.private("samples-key.csv"), encoding="utf-8"))]
smp = [s["place_id"] for s in csv.DictReader(open(r.private("samples.csv"), encoding="utf-8"))]
if key != exp:
    bad.append("B: samples-key khác kỳ vọng 30/10/10 theo sha1 (có %d dòng)" % len(key))
if smp != [p for p, _ in exp]:
    bad.append("B: samples.csv không cùng thứ tự với samples-key")
labs = [(p, "yes") for p in pick["moi"][:25]] + [(p, "unsure") for p in pick["moi"][25:]] \
    + [(p, "yes") for p in pick["old"][:4]] + [(p, "no") for p in pick["old"][4:]] \
    + [(p, "yes") for p in pick["noise"][:1]] + [(p, "no") for p in pick["noise"][1:]]
rr, pr = report(r, labs)
if not pr or pr.get("status") != "ok" or not near(pr.get("precision_moi"), 25 / 30) or not near(pr.get("precision_old"), 0.4) \
        or not near(pr.get("precision_kept"), 29 / 40) or not near(pr.get("noise_wedding_rate"), 0.1):
    bad.append("B: precision sai: %r" % {k: (pr or {}).get(k) for k in ("status", "precision_moi", "precision_old", "precision_kept", "noise_wedding_rate")})
rr, pr = report(r, labs[1:])
if not pr or pr.get("status") != "cho_nhan" or any(pr.get(k) is not None for k in ("precision_moi", "precision_old", "precision_kept", "noise_wedding_rate")):
    bad.append("B: thiếu một nhãn phải cho_nhan và tỉ lệ null: %r" % pr)
done(bad, "mẫu thiếu lấy hết (5 dòng, precision_old null), mẫu thừa đúng 30/10/10 theo sha1 nhỏ nhất, tỉ lệ đúng (unsure = không đúng), thiếu nhãn -> cho_nhan")
