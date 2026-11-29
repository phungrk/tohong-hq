#!/usr/bin/env python3
"""T-260 adv-03 (adversary, tầng 3) · Bước "Có vendor nào vừa khớp" của find-place-photos.yml.
Mong đợi:
(a) bước này không có GOOGLE_MAPS_API_KEY (env bước, env job, env workflow) và không chạy python/curl/gh (không thể gọi Google);
(b) chạy NGUYÊN VĂN script với ids.txt: thiếu, rỗng -> has_ids=false; có 1 id; có id không xuống dòng cuối; nhiều id -> has_ids=true;
(c) bước ảnh chạy khi và chỉ khi has_ids=='true' và dry_run!='true'; bước ids chạy cả khi bước find đỏ (find continue-on-error) nên id đã ghi trước lỗi
    vẫn lấy ảnh như trước; bước 'Fail if a Google step failed' không coi 'skipped' là failure.
Offline. Repo: TOHONG_REPO, rồi ../tohong cạnh tohong-hq."""
import os, re, subprocess, sys, tempfile, yaml

HQ = os.path.dirname(os.path.abspath(__file__))
while HQ != "/" and not os.path.isfile(os.path.join(HQ, "scripts", "gate.py")):
    HQ = os.path.dirname(HQ)
t = None
for c in (os.environ.get("TOHONG_REPO"), os.path.join(HQ, "..", "tohong"), os.getcwd()):
    if c and os.path.isfile(os.path.join(c, ".github", "workflows", "find-place-photos.yml")):
        t = os.path.abspath(c); break
if not t:
    print("PASS chưa áp dụng (thiếu repo tohong)"); sys.exit(0)
wf = yaml.safe_load(open(os.path.join(t, ".github", "workflows", "find-place-photos.yml"), encoding="utf-8"))
job = wf["jobs"]["find-place-photos"]
steps = job["steps"]
by = {s.get("id"): s for s in steps if s.get("id")}
bad = []
ids = by.get("ids")
if not ids:
    print("FAIL không có bước id=ids"); sys.exit(1)
envs = [wf.get("env") or {}, job.get("env") or {}, ids.get("env") or {}]
if any("GOOGLE" in k or "GOOGLE_MAPS_API_KEY" in str(v) for e in envs for k, v in e.items()):
    bad.append("(a) bước ids thấy khoá Google")
if re.search(r"\b(python3?|curl|wget|gh|node)\b", ids.get("run", "")):
    bad.append("(a) bước ids chạy chương trình có thể gọi mạng")
cases = {"thiếu": None, "rỗng": "", "1 id": "marry_aaa\n", "không xuống dòng": "marry_aaa", "nhiều id": "marry_aaa\nmarry_bbb\n"}
for name, content in cases.items():
    with tempfile.TemporaryDirectory() as d:
        rt = os.path.join(d, "rt"); os.makedirs(rt); out = os.path.join(d, "out")
        if content is not None:
            open(os.path.join(rt, "ids.txt"), "w").write(content)
        r = subprocess.run(["bash", "--noprofile", "--norc", "-eo", "pipefail", "-c", ids["run"]], cwd=d,
                           env={"PATH": "/usr/bin:/bin", "RUNNER_TEMP": rt, "GITHUB_OUTPUT": out}, capture_output=True, text=True)
        got = open(out).read().strip() if os.path.exists(out) else ""
        want = "has_ids=true" if content else "has_ids=false"
        if r.returncode != 0 or got != want:
            bad.append("(b) ids.txt %s: rc=%d output=%r, mong %r" % (name, r.returncode, got, want))
pc = str(by["photos"].get("if", ""))
if "steps.ids.outputs.has_ids == 'true'" not in pc or "dry_run != 'true'" not in pc:
    bad.append("(c) điều kiện bước ảnh: " + pc)
ic = str(ids.get("if", ""))
if "success()" in ic or "steps.find.outcome" in ic or "steps.find.conclusion" in ic:
    bad.append("(c) bước ids phụ thuộc kết quả bước find: " + ic)
if not by["find"].get("continue-on-error"):
    bad.append("(c) bước find không continue-on-error: find đỏ thì ids/ảnh bị bỏ")
fail = [s for s in steps if str(s.get("name", "")).startswith("Fail if")]
if not fail or "steps.photos.outcome == 'failure'" not in str(fail[0].get("if", "")):
    bad.append("(c) bước Fail không còn bắt photos failure")
if bad:
    print("FAIL " + " | ".join(bad)); sys.exit(1)
print("PASS bước ids không khoá Google, không gọi mạng; %d ca ids.txt cho has_ids đúng; ảnh chạy khi có id, kể cả find đỏ" % len(cases))
