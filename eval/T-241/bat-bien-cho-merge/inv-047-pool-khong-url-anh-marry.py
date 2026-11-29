#!/usr/bin/env python3
# Nguồn: T-241 (spec products/T-241-anh-google-cho-vendor-chi-co-anh-marry.md v2, Hành vi 6 và "Bất biến đề xuất"; ADR-158), rút bởi spec-critic tại Spec Gate 2026-11-29.
# Nằm ở eval/T-241/bat-bien-cho-merge/ tới khi PR tohong T-241 merge VÀ Sync đầu tiên sau đó merge ở back (ADR-028); Chief đưa vào eval/invariants/planner/vendor/images/ và đặt số.
"""Bất biến (planner/vendor/images): pool app (TOHONG_BACK_REPO/lib/vendorPool.generated.js) không chứa ảnh nguồn marry.vn: không phần tử nào trong
mảng ảnh của vendor (mọi khoá ảnh: photos, images, portfolio...) có `source == "marry"` hoặc URL có host marry.vn (kể cả www.).
Lý do: URL marry.vn đã chết; vendor không có ảnh Google phải rơi về minh hoạ theo hạng mục (T-066), không treo ở trạng thái "đang kiểm".
Đo trên toàn văn bản pool để không phụ thuộc tên khoá: mọi chuỗi URL http(s) có host *.marry.vn đều là vi phạm.
Không mạng, chỉ đọc. Thiếu repo: PASS 'chưa áp dụng'. Chạy: python3 -I <file>. Thoát 0 = đạt."""
import json, os, re, sys
from urllib.parse import urlparse
sys.dont_write_bytecode = True
_d = os.path.dirname(os.path.abspath(__file__))
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
HQ = _d
b = next((os.path.abspath(c) for c in (os.environ.get("TOHONG_BACK_REPO"), os.path.join(HQ, "..", "tohong-back"))
          if c and os.path.isfile(os.path.join(c, "lib", "vendorPool.generated.js"))), None)
if not b:
    print("PASS chưa áp dụng (không thấy tohong-back; đặt TOHONG_BACK_REPO)"); sys.exit(0)
s = open(os.path.join(b, "lib", "vendorPool.generated.js"), encoding="utf-8").read()
pool = json.loads(s[s.index("= [") + 2: s.rindex("]") + 1])
bad = []


def walk(x, vid):
    if isinstance(x, dict):
        if x.get("source") == "marry":
            bad.append((vid, "source=marry"))
        for v in x.values():
            walk(v, vid)
    elif isinstance(x, list):
        for v in x:
            walk(v, vid)
    elif isinstance(x, str) and re.match(r"https?://", x):
        h = (urlparse(x).hostname or "").lower()
        if h == "marry.vn" or h.endswith(".marry.vn"):
            bad.append((vid, x[:80]))


for v in pool:
    walk({k: val for k, val in v.items() if k not in ("id", "name")}, v.get("id"))
if bad:
    ids = sorted({i for i, _ in bad})
    print(f"FAIL {len(ids)} vendor trong pool còn ảnh/URL marry.vn, vd {bad[:3]}"); sys.exit(1)
print(f"PASS {len(pool)} vendor, không còn ảnh hay URL marry.vn trong pool"); sys.exit(0)
