#!/usr/bin/env python3
"""BẤT BIẾN ĐỀ XUẤT (T-265, vùng planner/vendor; số do Chief đặt khi Spec Gate qua). Công cụ đo trên Google Maps (tools/scraper/probe_category.py) CHỈ ĐO:
(1) không ghi vendors.json / pool / bất kỳ file dưới tools/scraper/output; (2) ghi dưới --out và --out nằm ngoài cây git (nếu không: thoát 2 trước mọi request);
(3) khoá chỉ ở header X-Goog-Api-Key, không ở stdout/file/URL. Chạy lại eval/T-265/check_8 (offline, Google giả). Repo tohong chưa có công cụ: PASS 'chưa áp dụng'.
Nằm ở eval/T-265/bat-bien-cho-merge/ tới khi PR tohong T-265 merge (ADR-028). Chạy: python3 -I <file>. Thoát 0 = đạt."""
import os, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__))
hq = here
while hq != os.path.dirname(hq) and not os.path.isfile(os.path.join(hq, "scripts", "gate.py")):
    hq = os.path.dirname(hq)
repo = next((c for c in (os.environ.get("TOHONG_REPO"), os.path.join(hq, "..", "tohong")) if c and os.path.isdir(os.path.join(c, "tools", "scraper"))), None)
if not repo or not os.path.isfile(os.path.join(repo, "tools", "scraper", "probe_category.py")):
    print("PASS chưa áp dụng (chưa có tools/scraper/probe_category.py)"); sys.exit(0)
p = subprocess.run([sys.executable, "-I", os.path.join(hq, "eval", "T-265", "check_8_khong_ghi_du_lieu_khong_lo_khoa.py")], capture_output=True, text=True)
print((p.stdout or p.stderr).strip().splitlines()[0] if (p.stdout or p.stderr).strip() else "FAIL không có đầu ra")
sys.exit(0 if p.returncode == 0 else 1)
