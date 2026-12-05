#!/usr/bin/env python3
"""T-269 adv-03 · bước dựng lại báo cáo trên dữ liệu biên (bản sao, offline), chạy nguyên văn `run` của bước trong YAML:
  (i) vendor có nhiều log google_maps, log CUỐI là name_near_exact -> có dòng; log cuối là đường 1 -> không dòng;
  (ii) cùng id ở hai hạng mục -> chỉ một dòng, ở hạng mục "nhà" theo ORDER;
  (iii) hạng mục có vendors.json rỗng ([] hoặc {"vendors": []}) -> không sinh CSV rỗng, bước exit 0;
  (iv) chạy hai lần liên tiếp -> lần hai không đổi byte nào (không tạo diff giả trong PR dữ liệu);
  (v) env không có khoá vẫn chạy được (không import cần khoá).
Chạy: python3 -I adv-03.py. Repo: $TOHONG_REPO hoặc ../tohong."""
import hashlib, json, os, shutil, subprocess, sys, tempfile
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
step = next(s for s in wf["jobs"]["find-place-photos"]["steps"] if "rebuild_reports" in str(s.get("run", "")))
tmp = tempfile.mkdtemp(prefix="t269adv03-")
bad = []
try:
    sc = os.path.join(tmp, "scraper")
    shutil.copytree(os.path.join(repo, "tools", "scraper"), sc, ignore=shutil.ignore_patterns("__pycache__", "output", "run-logs", "node_modules", ".venv"))
    city = os.path.join(sc, "output", "HCMC")
    def log(pid, by=None):
        e = {"source": "google_maps", "place_id": pid, "matched_name": "Tiệm Hoa 24", "confidence": 0.96, "formatted_address": "24 Hai Bà Trưng, Quận 1, TP. Hồ Chí Minh"}
        if by: e["accepted_by"] = by
        return e
    data = {
        "photography": {"vendors": [{"id": "dup1", "name": "Dup", "enrichment_log": [log("P_dup", "name_near_exact")]}]},
        "flower": {"vendors": [
            {"id": "last_name", "name": "Tiệm Hoa 24", "enrichment_log": [log("P_a"), log("P_b", "name_near_exact")]},
            {"id": "last_addr", "name": "Tiệm Hoa 25", "enrichment_log": [log("P_c", "name_near_exact"), log("P_d")]},
            {"id": "dup1", "name": "Dup", "enrichment_log": [log("P_dup", "name_near_exact")]},
        ]},
        "makeup": [],
        "wedding_car": {"vendors": []},
    }
    for cat, doc in data.items():
        os.makedirs(os.path.join(city, cat))
        json.dump(doc, open(os.path.join(city, cat, "vendors.json"), "w", encoding="utf-8"), ensure_ascii=False)
    env = {"PATH": os.environ.get("PATH", ""), "HOME": os.environ.get("HOME", "/tmp"), "PYTHONDONTWRITEBYTECODE": "1"}
    def run():
        return subprocess.run(["bash", "-e", "-c", step["run"]], cwd=sc, capture_output=True, text=True, env=env, timeout=120)
    def snap():
        out = {}
        for r, _, fs in os.walk(city):
            for f in fs:
                p = os.path.join(r, f); out[os.path.relpath(p, city)] = hashlib.sha256(open(p, "rb").read()).hexdigest()
        return out
    r = run()
    if r.returncode != 0:
        bad.append("(v) bước thoát %d: %s" % (r.returncode, r.stderr[-300:]))
    rd = lambda c: open(os.path.join(city, c, "name-match-accepted.csv"), encoding="utf-8-sig").read() if os.path.isfile(os.path.join(city, c, "name-match-accepted.csv")) else ""
    fl, ph = rd("flower"), rd("photography")
    if "last_name" not in fl: bad.append("(i) log cuối name_near_exact mà không có dòng")
    if "last_addr" in fl: bad.append("(i) log cuối đường 1 mà vẫn có dòng")
    if "dup1" not in ph or "dup1" in fl: bad.append("(ii) id ở hai hạng mục không nằm đúng một dòng ở hạng mục nhà (photography)")
    for c in ("makeup", "wedding_car"):
        if os.path.exists(os.path.join(city, c, "name-match-accepted.csv")): bad.append("(iii) sinh CSV cho hạng mục không có dòng: %s" % c)
    a = snap(); r2 = run(); b = snap()
    if r2.returncode != 0 or a != b: bad.append("(iv) lần chạy hai đổi file hoặc lỗi")
finally:
    shutil.rmtree(tmp, ignore_errors=True)
print(("FAIL " + "; ".join(bad)) if bad else "PASS dữ liệu biên (log cuối, trùng hạng mục, rỗng, chạy lặp, env không khoá) đúng")
sys.exit(1 if bad else 0)
