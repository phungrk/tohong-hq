"""T-241 tiêu chí 11 (ADR-159, phương án b): workflow .github/workflows/refresh-vendor-photos.yml lấy 1 ảnh mỗi vendor và trần hằng tháng vẫn trong hạn mức miễn phí:
input max_photos mặc định "1"; mọi lệnh refresh_photos.py trong workflow có --max-photos ra 1 khi không có input (lịch hằng tháng) — giá trị cố định 1 hoặc
biểu thức "${{ github.event.inputs.max_photos || '1' }}"; mọi --max-requests là số <= 950 (1.000 miễn phí/SKU/tháng trừ biên 50 của usage.py)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import os, re, sys
try:
    import yaml
except ImportError:
    print("FAIL thiếu PyYAML"); sys.exit(1)
from lib241 import R, Fail, run


def main():
    t, _ = R.repos(need_back=False)
    p = os.path.join(t, ".github", "workflows", "refresh-vendor-photos.yml")
    w = yaml.safe_load(open(p, encoding="utf-8")); on = w.get("on") or w.get(True) or {}
    inp = ((on.get("workflow_dispatch") or {}).get("inputs") or {})
    bad = []
    if str((inp.get("max_photos") or {}).get("default")) != "1":
        bad.append(f"max_photos mặc định {(inp.get('max_photos') or {}).get('default')!r}, cần '1'")
    runs = [l for j in (w.get("jobs") or {}).values() for s in j.get("steps") or [] for l in str(s.get("run") or "").splitlines() if re.search(r"python3?\s+refresh_photos\.py", l)]
    if not runs: bad.append("không có lệnh refresh_photos.py")
    for r in runs:
        mp = re.findall(r"--max-photos\s+(\$\{\{[^}]*\}\}|\S+)", r)
        if not mp or any(not (x == "1" or re.fullmatch(r"\$\{\{\s*github\.event\.inputs\.max_photos\s*\|\|\s*'1'\s*\}\}", x)) for x in mp):
            bad.append(f"--max-photos không ra 1 khi chạy theo lịch: {mp}")
        mr = re.findall(r"--max-requests\s+(\d+)", r)
        if not mr or any(int(x) > 950 for x in mr):
            bad.append(f"--max-requests {mr} (cần số <= 950)")
    if bad:
        raise Fail("; ".join(bad))
    return "làm mới hằng tháng: 1 ảnh/vendor, --max-requests <= 950"


run(main)
