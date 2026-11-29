"""T-241 tiêu chí 7: workflow .github/workflows/find-place-photos.yml của TOHONG_REPO: workflow_dispatch có input dry_run mặc định "true", limit mặc định "30",
cap_usd mặc định là số <= 2, sku_verified mặc định "false"; mọi bước có GOOGLE_MAPS_API_KEY đều chỉ chạy khi dry_run != 'true' và đứng SAU một bước chạy check_runs.py
và SAU một bước kiểm sku_verified; bước tìm place_id truyền --cap-usd; bước ảnh (refresh_photos.py) truyền --cap-usd, --batch T-241 và --max-photos 1; PR mở ở nhánh tiền tố place-photos/ và thêm run-logs/T-241; bất biến planner/vendor/inv-010
(workflow Google trong sổ đăng ký) xanh."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import os, subprocess, sys
try:
    import yaml
except ImportError:
    print("FAIL thiếu PyYAML"); sys.exit(1)
from lib241 import R, HQ, Fail, run


def main():
    t, _ = R.repos(need_back=False)
    p = os.path.join(t, ".github", "workflows", "find-place-photos.yml")
    if not os.path.isfile(p):
        raise Fail("không có .github/workflows/find-place-photos.yml")
    w = yaml.safe_load(open(p, encoding="utf-8"))
    on = w.get("on") or w.get(True) or {}
    inp = ((on.get("workflow_dispatch") or {}).get("inputs") or {})
    bad = []
    if str((inp.get("dry_run") or {}).get("default")) != "true": bad.append("dry_run mặc định khác true")
    if str((inp.get("limit") or {}).get("default")) != "30": bad.append("limit mặc định khác 30")
    try:
        if float((inp.get("cap_usd") or {}).get("default")) > 2: bad.append("cap_usd mặc định > 2")
    except (TypeError, ValueError):
        bad.append("thiếu cap_usd")
    if str((inp.get("sku_verified") or {}).get("default")) != "false": bad.append("sku_verified mặc định khác false")
    steps = [s for j in (w.get("jobs") or {}).values() for s in j.get("steps") or []]
    gate = next((i for i, s in enumerate(steps) if "check_runs.py" in str(s.get("run"))), None)
    sku = next((i for i, s in enumerate(steps) if "sku_verified" in str(s.get("run")) and "GOOGLE_MAPS_API_KEY" not in str(s.get("env"))), None)
    goog = [i for i, s in enumerate(steps) if "GOOGLE_MAPS_API_KEY" in str(s.get("env") or {})]
    if not goog: bad.append("không có bước Google")
    for i in goog:
        s = steps[i]
        if "dry_run != 'true'" not in str(s.get("if")): bad.append(f"bước {s.get('name')} chạy cả khi dry_run")
        if gate is None or gate > i: bad.append(f"bước {s.get('name')} không đứng sau check_runs")
        if sku is None or sku > i: bad.append(f"bước {s.get('name')} không đứng sau cổng sku_verified")
    if not any("find_place_ids.py" in str(steps[i].get("run")) and "--cap-usd" in str(steps[i].get("run")) for i in goog):
        bad.append("bước tìm place_id không truyền --cap-usd")
    ph = [steps[i] for i in goog if "refresh_photos.py" in str(steps[i].get("run"))]
    if not ph or any("--cap-usd" not in str(s.get("run")) or "--batch T-241" not in str(s.get("run")) or "--max-photos 1" not in str(s.get("run")) for s in ph):
        bad.append("bước ảnh không chịu cùng trần USD T-241 (--cap-usd, --batch T-241) hoặc không --max-photos 1")
    pr = [s for s in steps if "create-pull-request" in str(s.get("uses"))]
    if not pr or not str((pr[0].get("with") or {}).get("branch", "")).startswith("place-photos/") or "run-logs/T-241" not in str((pr[0].get("with") or {}).get("add-paths")):
        bad.append("PR không ở nhánh place-photos/ hoặc không thêm run-logs/T-241")
    inv = os.path.join(HQ, "eval", "invariants", "planner", "vendor", "inv-010-workflow-google-trong-so-dang-ky.py")
    r = subprocess.run([sys.executable, "-I", inv], env=dict(os.environ, TOHONG_REPO=t), capture_output=True, text=True)
    if r.returncode != 0: bad.append("inv-010 đỏ: " + r.stdout.strip()[-150:])
    if bad:
        raise Fail("; ".join(bad))
    return "workflow: dry_run mặc định, trần, cổng SKU + sổ đăng ký trước Google, PR place-photos/; inv-010 xanh"


run(main)
