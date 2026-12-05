#!/usr/bin/env python3
"""T-269 adv-01 · mô phỏng bước "Sinh lại name-match-accepted.csv" của find-place-photos.yml trên BẢN SAO dữ liệu thật.
Input: lấy nguyên văn `run` của bước từ YAML, chạy bằng bash trong bản sao tools/scraper (working-directory mặc định của job),
env đã gỡ mọi biến chứa KEY/TOKEN/SECRET. Ba nhánh:
  (a) trạng thái không đổi (find thất bại/huỷ trước khi ghi, has_ids=false, không vendor nào khớp): exit 0, KHÔNG đổi một byte nào;
  (b) find vừa gán place_id theo tên cho một vendor chưa có trong báo cáo: exit 0, CSV đúng hạng mục có dòng của vendor đó;
  (c) git pathspec của add-paths (dòng CSV) chỉ kéo name-match-accepted.csv, kể cả file bị xoá; không kéo file nào khác.
Offline, không gọi Google, không đụng repo thật. Chạy: python3 -I adv-01.py. Repo: $TOHONG_REPO hoặc ../tohong."""
import json, os, shutil, subprocess, sys, tempfile
try:
    import yaml
except ImportError:
    print("FAIL thiếu PyYAML"); sys.exit(1)
d = os.path.dirname(os.path.abspath(__file__))
while d != os.path.dirname(d) and not os.path.isfile(os.path.join(d, "scripts", "gate.py")):
    d = os.path.dirname(d)
repo = next((c for c in (os.environ.get("TOHONG_REPO"), os.path.join(d, "..", "tohong")) if c and os.path.isdir(os.path.join(c, ".github", "workflows"))), None)
if not repo:
    print("FAIL không thấy repo tohong"); sys.exit(1)
wf = yaml.safe_load(open(os.path.join(repo, ".github/workflows/find-place-photos.yml"), encoding="utf-8"))
job = wf["jobs"]["find-place-photos"]
steps = job["steps"]
st = [s for s in steps if "rebuild_reports" in str(s.get("run", ""))]
if len(st) != 1:
    print("FAIL cần đúng một bước gọi rebuild_reports, thấy %d" % len(st)); sys.exit(1)
step = st[0]
wd = step.get("working-directory") or job.get("defaults", {}).get("run", {}).get("working-directory")
if wd != "tools/scraper":
    print("FAIL working-directory của bước là %r, cần tools/scraper" % wd); sys.exit(1)
bad = []
tmp = tempfile.mkdtemp(prefix="t269adv01-")
try:
    root = os.path.join(tmp, "r")
    os.makedirs(os.path.join(root, "tools"))
    shutil.copytree(os.path.join(repo, "tools", "scraper"), os.path.join(root, "tools", "scraper"),
                    ignore=shutil.ignore_patterns("__pycache__", "node_modules", ".venv", "run-logs", "raw", "cache"))
    sc = os.path.join(root, "tools", "scraper")
    city = os.path.join(sc, "output", "HCMC")
    env = {k: v for k, v in os.environ.items() if not any(x in k.upper() for x in ("KEY", "TOKEN", "SECRET"))}
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    def git(*a):
        return subprocess.run(["git", "-C", root, *a], capture_output=True, text=True)
    git("init", "-q"); git("add", "-A")
    git("-c", "user.email=a@a", "-c", "user.name=a", "commit", "-qm", "base")
    def run_step():
        return subprocess.run(["bash", "-e", "-c", step["run"]], cwd=os.path.join(root, wd), capture_output=True, text=True, env=env, timeout=300)
    # (a) không đổi trạng thái
    r = run_step()
    if r.returncode != 0:
        bad.append("(a) bước thoát %d: %s" % (r.returncode, (r.stderr or r.stdout)[-300:]))
    ch = git("status", "--porcelain").stdout.strip()
    if ch:
        bad.append("(a) trạng thái không đổi mà bước vẫn đổi file: %s" % ch[:300])
    # (b) gán theo tên cho một vendor chưa có trong báo cáo
    from_csv = set()
    for cat in os.listdir(city):
        p = os.path.join(city, cat, "name-match-accepted.csv")
        if os.path.isfile(p):
            from_csv |= {ln.split(",")[0].lstrip("﻿") for ln in open(p, encoding="utf-8")}
    target = None
    for cat in ("makeup", "wedding_car", "honeymoon", "photography"):
        p = os.path.join(city, cat, "vendors.json")
        if not os.path.isfile(p):
            continue
        doc = json.load(open(p, encoding="utf-8"))
        vs = doc.get("vendors", doc) if isinstance(doc, dict) else doc
        for v in vs:
            if v.get("id") and v["id"] not in from_csv and not any(e.get("source") == "google_maps" for e in v.get("enrichment_log") or []):
                v.setdefault("enrichment_log", []).append({"source": "google_maps", "place_id": "ChIJadv01T269", "matched_name": v.get("name"),
                                                           "confidence": 0.97, "formatted_address": "1 Lê Lợi, Quận 1, TP. Hồ Chí Minh",
                                                           "accepted_by": "name_near_exact"})
                target = (cat, v["id"])
                break
        if target:
            json.dump(doc, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
            break
    if not target:
        bad.append("(b) không dựng được input: không tìm thấy vendor chưa có google_maps")
    else:
        r = run_step()
        csvp = os.path.join(city, target[0], "name-match-accepted.csv")
        if r.returncode != 0:
            bad.append("(b) bước thoát %d" % r.returncode)
        elif not os.path.isfile(csvp) or target[1] not in open(csvp, encoding="utf-8").read():
            bad.append("(b) %s/%s vừa nhận theo tên mà không có dòng trong báo cáo" % target)
    # (c) pathspec add-paths: chỉ CSV, kể cả xoá
    csv_spec = [p for p in next(s for s in steps if s.get("id") == "cpr")["with"]["add-paths"].split() if "name-match-accepted" in p]
    if len(csv_spec) != 1:
        bad.append("(c) add-paths cần đúng một dòng name-match-accepted, thấy %r" % csv_spec)
    else:
        os.remove(os.path.join(city, "ceremony", "name-match-accepted.csv")) if os.path.isfile(os.path.join(city, "ceremony", "name-match-accepted.csv")) else None
        open(os.path.join(city, "makeup", "other-note.csv"), "w").write("x\n")
        open(os.path.join(sc, "name-match-accepted.csv"), "w").write("x\n")
        git("add", "--", csv_spec[0])
        staged = git("diff", "--cached", "--name-status").stdout.split("\n")
        staged = [s for s in staged if s.strip()]
        extra = [s for s in staged if not s.rstrip().endswith("/name-match-accepted.csv") or "/output/HCMC/" not in s]
        if extra:
            bad.append("(c) pathspec kéo thêm file ngoài ý muốn: %s" % extra)
        if not any(s.startswith("D") and "ceremony/name-match-accepted.csv" in s for s in staged):
            bad.append("(c) pathspec không kéo được việc xoá CSV: %s" % staged)
        if target and not any(target[0] + "/name-match-accepted.csv" in s for s in staged):
            bad.append("(c) pathspec không kéo CSV vừa dựng của %s" % target[0])
finally:
    shutil.rmtree(tmp, ignore_errors=True)
print(("FAIL " + "; ".join(bad)) if bad else "PASS (a) bất động khi không đổi, (b) dòng mới %s/%s vào báo cáo, (c) add-paths chỉ kéo CSV (kể cả xoá)" % target)
sys.exit(1 if bad else 0)
