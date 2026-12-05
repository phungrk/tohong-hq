#!/usr/bin/env python3
"""Tiêu chí 13: workflow `.github/workflows/find-new-vendors.yml` (repo tohong), kiểm TĨNH: dispatch tay, mặc định dry_run=true, trần cap_usd_google <= 10 và cap_usd_gemini <= 1 bị cổng chặn khi vượt, cổng không Re-run, chung nhóm
concurrency `google-places`, khoá chỉ qua env từ secrets, PR dữ liệu bậc C nhánh `new-vendors/run-<n>` chỉ add-paths trong danh sách cho phép (makeup/vendors.json, run-logs/T-268/*), artifact chứa private/ có retention <= 14 ngày và
không nằm trong add-paths, bước PR chỉ khi dry_run != true và stage = add, khai báo trong sổ đăng ký chạy của tools/scraper/check_runs.py (vòng `for wf in` của mọi bước check_runs và DATA_PR_PREFIXES chứa `new-vendors/`);
đồng thời các bất biến vendor/inv-010 và inv-011 PASS với repo thật (inv-016 không áp dụng: workflow này không chạy find_place_ids; main đang đỏ inv-016 do việc khác). Không gọi mạng. Thoát 0 = đạt."""
import sys as _s, os as _o, re, subprocess
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
try:
    import yaml
except ImportError:
    fail("thiếu PyYAML")
bad = []
R = repo()
wp = os.path.join(R, ".github", "workflows", "find-new-vendors.yml")
if not os.path.isfile(wp): fail("chưa có .github/workflows/find-new-vendors.yml")
raw = open(wp, encoding="utf-8").read()
w = yaml.safe_load(raw)
on = w.get(True) or w.get("on") or {}
ins = ((on.get("workflow_dispatch") or {}).get("inputs") or {})
for k in ("stage", "dry_run", "limit", "cap_usd_google", "cap_usd_gemini", "discover_run_id", "approvals"):
    if k not in ins: bad.append("thiếu input %s" % k)
if str((ins.get("dry_run") or {}).get("default")).lower() != "true": bad.append("dry_run mặc định phải 'true'")
if str((ins.get("stage") or {}).get("default")) != "discover": bad.append("stage mặc định phải 'discover'")
if str((ins.get("limit") or {}).get("default")) != "30": bad.append("limit mặc định phải '30'")
try:
    if float((ins.get("cap_usd_google") or {}).get("default", 99)) > 10 or float((ins.get("cap_usd_gemini") or {}).get("default", 99)) > 1: bad.append("cap mặc định vượt 10/1")
except ValueError:
    bad.append("cap mặc định không phải số")
if set(on) - {"workflow_dispatch"}: bad.append("chỉ được kích hoạt tay (workflow_dispatch), có %s" % sorted(set(on)))
conc = w.get("concurrency") or {}
if conc.get("group") != "google-places" or conc.get("cancel-in-progress") is not False: bad.append("concurrency phải group google-places, cancel-in-progress false: %s" % conc)
steps = [s for j in (w.get("jobs") or {}).values() for s in (j.get("steps") or [])]
first = str(steps[0].get("run", "")) if steps else ""
if "RUN_ATTEMPT" not in first or "exit 1" not in first: bad.append("bước đầu phải là cổng không Re-run (RUN_ATTEMPT ... exit 1)")
if not any("cap_usd_google" in str(s.get("run", "")) and "cap_usd_gemini" in str(s.get("run", "")) and "exit 1" in str(s.get("run", "")) and "10" in str(s.get("run", "")) for s in steps): bad.append("thiếu cổng chặn cap_usd_google > 10 hoặc cap_usd_gemini > 1 (exit 1) trước bước Google")
if not any("check_runs.py" in str(s.get("run", "")) for s in steps): bad.append("thiếu bước sổ đăng ký chạy (check_runs.py)")
if any(re.search(r"discover_category\.py\s+(discover|add)", str(s.get("run", ""))) and "--max-usd-google" not in str(s.get("run", "")) for s in steps): bad.append("mọi lệnh discover_category.py phải truyền --max-usd-google (và --max-usd-gemini)")
prs = [s for s in steps if str(s.get("uses", "")).startswith("peter-evans/create-pull-request")]
if len(prs) != 1: bad.append("cần đúng một bước mở PR dữ liệu")
else:
    pr = prs[0]; wi = pr.get("with") or {}
    if not str(wi.get("branch", "")).startswith("new-vendors/run-"): bad.append("nhánh PR phải bắt đầu new-vendors/run-: %s" % wi.get("branch"))
    if "bậc C" not in str(wi.get("title", "")): bad.append("tiêu đề PR phải nêu 'bậc C'")
    cond = str(pr.get("if", ""))
    if "dry_run" not in cond or "add" not in cond: bad.append("bước PR chỉ chạy khi dry_run != true và stage = add: if=%r" % cond)
    paths = [x.strip() for x in str(wi.get("add-paths", "")).splitlines() if x.strip()]
    ALLOWED = {"tools/scraper/output/HCMC/makeup/vendors.json", "tools/scraper/output/HCMC/makeup/name-match-accepted.csv", "tools/scraper/output/HCMC/makeup/low-review-demoted.csv", "tools/scraper/output/HCMC/enrich-report.json", "tools/scraper/run-logs/T-268/*"}
    if not paths or set(paths) - ALLOWED: bad.append("add-paths ngoài danh sách cho phép: %s" % sorted(set(paths) - ALLOWED))
    arts = [s for s in steps if str(s.get("uses", "")).startswith("actions/upload-artifact")]
    if not arts: bad.append("thiếu upload-artifact cho private/ (để người duyệt và lần add sau dùng)")
    for a in arts:
        aw = a.get("with") or {}
        if int(aw.get("retention-days", 99)) > 14: bad.append("retention-days artifact phải <= 14")
        if any(p.rstrip("*").rstrip("/") in str(aw.get("path", "")) for p in paths): bad.append("artifact không được chứa đường dẫn nằm trong add-paths")
# sổ đăng ký chạy
cr = open(os.path.join(R, "tools", "scraper", "check_runs.py"), encoding="utf-8").read()
m = re.search(r"DATA_PR_PREFIXES\s*=\s*\(([^)]*)\)", cr)
if not m or "new-vendors/" not in re.findall(r"[\"']([^\"']+)[\"']", m.group(1)): bad.append("DATA_PR_PREFIXES của check_runs.py phải có 'new-vendors/'")
for wf in sorted(os.listdir(os.path.join(R, ".github", "workflows"))):
    t = open(os.path.join(R, ".github", "workflows", wf), encoding="utf-8").read()
    for mm in re.finditer(r"for\s+wf\s+in\s+([^;\n]+);", t):
        if "check_runs.py" in t and "find-new-vendors.yml" not in mm.group(1).split(): bad.append("%s: vòng for wf thiếu find-new-vendors.yml" % wf)
# bất biến tĩnh hiện có
for f in ("inv-010-workflow-google-trong-so-dang-ky.py", "inv-011-khoa-api-chi-qua-env-secrets.py"):
    p = subprocess.run([sys.executable, "-I", os.path.join(HQ, "eval", "invariants", "planner", "vendor", f)], env=dict(os.environ, TOHONG_REPO=R), capture_output=True, text=True, timeout=120)
    if p.returncode != 0: bad.append("%s đỏ: %s" % (f, (p.stdout.strip().splitlines() or [""])[-1][:160]))
done(bad, "workflow find-new-vendors.yml: tay, dry_run mặc định, trần 10/1 có cổng, không Re-run, PR bậc C đúng nhánh/đường dẫn, artifact private ngoài git, đã vào sổ đăng ký chạy")
