#!/usr/bin/env python3
"""BẢN ĐỀ XUẤT SỬA INV-035 (planner/vendor/images) theo ADR-184 (Chief phân xử T-276, 2026-12-08). KHÔNG phải bất biến mới và product KHÔNG tự thay file gốc: Chief of Staff áp dụng (thay
eval/invariants/planner/vendor/images/inv-035-*.py bằng bản này sau khi PR code T-276 xanh trên main) và ghi decisions/.
Khác bản gốc đúng hai chỗ:
  1. Câu ngoại lệ: "NỢ ĐÃ GHI ... xoá khi T-137 xong" -> "NGOẠI LỆ LÂU DÀI (ADR-184): refresh-vendor-photos.yml được có `schedule` hằng TUẦN (mỗi lần cách nhau <= 7 ngày) vì photoUri Google hết hạn (~30 ngày, ADR-183);
     T-137 không được xoá lịch này".
  2. Phép đo đi kèm ngoại lệ (không có thì ngoại lệ không còn hiệu lực): workflow đó (a) mọi lệnh Google chỉ là `refresh_photos.py` (chỉ photo_details/photo_media: không có text search: không `enrich.py`,
     `find_place_photos.py`, `discover*`, `resolve*`, `scrape*`); (b) có `--monthly-cap` <= 950 (hoặc dùng mặc định của công cụ mà công cụ có cổng hạn mức tháng; spec T-276 Hành vi 3) và không `--cap-usd`;
     (c) cron cách nhau <= 7 ngày; (d) phần còn lại của INV-035 (mọi workflow Google khác không `schedule`; không kích workflow Google từ workflow khác) giữ nguyên.
Tĩnh, không mạng. Repo: TOHONG_REPO hoặc ../tohong. Chạy: python3 -I <file>. 0 = đạt."""
import os, re, runpy, sys
src = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "invariants", "planner", "vendor", "images")
orig = next((os.path.join(src, f) for f in sorted(os.listdir(src)) if f.startswith("inv-035-")), None) if os.path.isdir(src) else None
if not orig:
    print("FAIL không thấy inv-035 gốc để so"); sys.exit(1)
try:
    import yaml
except ImportError:
    print("FAIL thiếu PyYAML"); sys.exit(1)
d = os.path.dirname(os.path.abspath(__file__))
while d != os.path.dirname(d) and not os.path.isfile(os.path.join(d, "scripts", "gate.py")):
    d = os.path.dirname(d)
repo = next((c for c in (os.environ.get("TOHONG_REPO"), os.path.join(d, "..", "tohong")) if c and os.path.isdir(os.path.join(c, ".github", "workflows"))), None)
if not repo:
    print("PASS chưa áp dụng (không thấy .github/workflows của tohong)"); sys.exit(0)
bad = []
p = os.path.join(repo, ".github", "workflows", "refresh-vendor-photos.yml")
if os.path.isfile(p):
    raw = open(p, encoding="utf-8").read(); w = yaml.safe_load(raw)
    on = w.get("on", w.get(True)) or {}
    runs = "\n".join(str(s.get("run", "")) for j in (w.get("jobs") or {}).values() for s in (j.get("steps") or []))
    for forbidden in ("enrich.py", "find_place_photos", "discover", "resolve_overrides", "scrape", "text_search", "places:searchText"):
        if forbidden in runs:
            bad.append("refresh-vendor-photos.yml gọi %s (ngoại lệ chỉ cho photo_details/photo_media)" % forbidden)
    if "--cap-usd" in runs:
        bad.append("refresh-vendor-photos.yml dùng --cap-usd (đường theo lịch phải nằm trong hạn mức miễn phí)")
    caps = [int(z) for z in re.findall(r"--monthly-cap\s+(\d+)", runs)]
    if any(c > 950 for c in caps):
        bad.append("--monthly-cap > 950")
    if "--monthly-cap" not in runs and "PHOTO_QUOTA" not in open(os.path.join(repo, "tools", "scraper", "refresh_photos.py"), encoding="utf-8").read():
        bad.append("không thấy cổng hạn mức tháng của công cụ (PHOTO_QUOTA) trong refresh_photos.py")
    cr = [s.get("cron", "") for s in (on.get("schedule") or []) if isinstance(s, dict)]
    for c in cr:
        f = c.split()
        if len(f) != 5 or f[2] != "*" or f[3] != "*":
            bad.append("cron %r cách nhau > 7 ngày" % c)
if bad:
    print("FAIL " + bad[0] + (" (+%d)" % (len(bad) - 1) if len(bad) > 1 else "")); sys.exit(1)
sys.argv = [orig]
runpy.run_path(orig, run_name="__main__")
