#!/usr/bin/env python3
"""BẤT BIẾN planner/vendor INV-016 · nguồn: sự cố lặp lại 2026-11-30 (T-260) và 2026-12-03 (T-267): tohong main ĐỎ inv-026
(báo cáo "vendor nhận chỉ nhờ tên", tools/scraper/output/HCMC/<hạng mục>/name-match-accepted.csv, thiếu dòng của vendor vừa được
gán place_id theo luật tên). Gốc (handoffs/T-267-v1.md): workflow find-place-photos.yml sau bước Google chỉ sinh lại
enrich-report.json; find_place_ids.py không gọi enrichment.name_match.rebuild_reports (chỉ enrich.py gọi), nên MỌI lần chạy
gán thêm vendor nhận theo tên đều làm inv-026 đỏ lại, và mỗi lần phải có một việc sửa dữ liệu.
Bất biến: mọi workflow của repo tohong có bước chạy find_place_ids thì, trong cùng job, một bước KHÔNG SỚM HƠN nó (hoặc chính
script của nó) phải gọi rebuild_reports (viết thẳng trong `run`, hoặc nằm trong file .py mà `run` gọi), để báo cáo nhận theo
tên được dựng lại trước khi mở PR dữ liệu.
Tĩnh, offline, không gọi Google. Repo: $TOHONG_REPO hoặc ../tohong cạnh tohong-hq. Không thấy repo hoặc không workflow nào
chạy find_place_ids: PASS 'chưa áp dụng'. Chạy: python3 -I <file>."""
import glob, os, re, sys
try:
    import yaml
except ImportError:
    print("FAIL thiếu PyYAML"); sys.exit(1)
d = os.path.dirname(os.path.abspath(__file__))
while d != os.path.dirname(d) and not os.path.isfile(os.path.join(d, "scripts", "gate.py")):
    d = os.path.dirname(d)
repo = next((c for c in (os.environ.get("TOHONG_REPO"), os.path.join(d, "..", "tohong")) if c and os.path.isdir(os.path.join(c, ".github", "workflows"))), None)
if not repo:
    print("PASS chưa áp dụng (không thấy tohong/.github/workflows)"); sys.exit(0)
KEY = "rebuild_reports"
def script_has_key(run):
    """True nếu `run` chứa KEY, hoặc gọi một file .py trong repo có chứa KEY."""
    if KEY in run:
        return True
    for p in re.findall(r"[\w./-]+\.py", run):
        for base in (repo, os.path.join(repo, "tools", "scraper")):
            f = os.path.join(base, p)
            if os.path.isfile(f) and KEY in open(f, encoding="utf-8", errors="replace").read():
                return True
    return False
checked, bad = 0, []
for path in sorted(glob.glob(os.path.join(repo, ".github", "workflows", "*.y*ml"))):
    wf = yaml.safe_load(open(path, encoding="utf-8")) or {}
    for jn, job in (wf.get("jobs") or {}).items():
        steps = job.get("steps") or []
        idx = [i for i, s in enumerate(steps) if "find_place_ids" in str(s.get("run", ""))]
        if not idx:
            continue
        checked += 1
        first = idx[0]
        if not any(script_has_key(str(s.get("run", ""))) for s in steps[first:]):
            bad.append("%s/%s chạy find_place_ids (bước %d) mà không bước nào từ đó trở đi gọi %s" % (os.path.basename(path), jn, first + 1, KEY))
if not checked:
    print("PASS chưa áp dụng (không workflow nào chạy find_place_ids)"); sys.exit(0)
print(("FAIL " + "; ".join(bad[:6])) if bad else "PASS (%d job gán place_id đều dựng lại báo cáo nhận theo tên)" % checked)
sys.exit(1 if bad else 0)
