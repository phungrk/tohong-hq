#!/usr/bin/env python3
"""T-269 adv-02 · cấu trúc bước "Sinh lại name-match-accepted.csv" trong find-place-photos.yml, theo từng nhánh của job.
Kiểm: (1) env bước không có secrets/khoá, script không có `${{`, không gọi mạng; (2) `if` bằng đúng `if` của Open PR, nên mọi nhánh
(dry_run true: bỏ cả hai; find thất bại/huỷ, has_ids=false: chạy cả hai) báo cáo dựng lại đúng khi có PR dữ liệu và chỉ khi đó;
(3) thứ tự: sau bước find, sau bước ảnh, trước Open PR; (4) không có continue-on-error giấu lỗi và không có id trùng;
(5) bước "Fail if a Google step failed" không đổi điều kiện (chỉ find/photos), bước mới không làm run xanh giả hay đỏ giả;
(6) pipefail nếu có ống. Tĩnh, offline. Chạy: python3 -I adv-02.py. Repo: $TOHONG_REPO hoặc ../tohong."""
import os, re, sys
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
steps = wf["jobs"]["find-place-photos"]["steps"]
ix = {n: i for i, s in enumerate(steps) for n in [s.get("id") or s.get("name")]}
nm = [i for i, s in enumerate(steps) if "rebuild_reports" in str(s.get("run", ""))]
bad = []
if len(nm) != 1:
    print("FAIL cần đúng một bước rebuild_reports"); sys.exit(1)
i = nm[0]; s = steps[i]; run = str(s.get("run", ""))
env = s.get("env") or {}
if any(re.search(r"KEY|TOKEN|SECRET", k, re.I) or "secrets." in str(v) for k, v in env.items()):
    bad.append("(1) env bước có bí mật: %s" % list(env))
if "${{" in run or re.search(r"requests|urllib|http|googleapis|curl|wget", run, re.I):
    bad.append("(1) script có biểu thức hoặc gọi mạng")
cpr = ix.get("cpr")
if cpr is None:
    bad.append("không thấy Open PR")
else:
    norm = lambda x: re.sub(r"\s+", "", str(x))
    if norm(s.get("if")) != norm(steps[cpr].get("if")):
        bad.append("(2) if bước mới %r khác if Open PR %r" % (s.get("if"), steps[cpr].get("if")))
    if not (ix["find"] < i and ix["photos"] < i < cpr):
        bad.append("(3) thứ tự sai: find=%d photos=%d mới=%d cpr=%d" % (ix["find"], ix["photos"], i, cpr))
if s.get("continue-on-error"):
    bad.append("(4) continue-on-error giấu lỗi")
ids = [x.get("id") for x in steps if x.get("id")]
if len(ids) != len(set(ids)):
    bad.append("(4) id bước trùng")
fail = [x for x in steps if "Fail if a Google step failed" in str(x.get("name"))]
if not fail or re.sub(r"\s+", "", str(fail[0].get("if"))) != "${{steps.find.outcome=='failure'||steps.photos.outcome=='failure'}}":
    bad.append("(5) điều kiện bước Fail đổi: %r" % (fail[0].get("if") if fail else None))
if "|" in run.replace("||", "") and "pipefail" not in run:
    bad.append("(6) có ống mà không pipefail")
print(("FAIL " + "; ".join(bad)) if bad else "PASS bước mới offline, cùng điều kiện với Open PR, đúng thứ tự, không giấu lỗi")
sys.exit(1 if bad else 0)
