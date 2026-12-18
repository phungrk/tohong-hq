#!/usr/bin/env python3
"""T-302 tiêu chí 4 (ranh giới): sửa ảnh không tốn tiền: không workflow nào mới/đổi gọi Google vì việc này; công cụ phát hiện không có khoá API, không mạng.
Tĩnh. Đạt khi flag_suspect_photos.py không chứa 'googleapis', 'GOOGLE_MAPS_API_KEY', 'places.' và không có workflow nào ngoài các workflow Google đã có tham chiếu tới nó."""
import glob, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *
r = tohong_repo()
if not r: print("PASS chưa áp dụng"); sys.exit(0)
t = os.path.join(r, "tools", "scraper", "flag_suspect_photos.py")
if not os.path.isfile(t): print("FAIL chưa có flag_suspect_photos.py"); sys.exit(1)
s = open(t, encoding="utf-8").read()
for k in ("googleapis", "GOOGLE_MAPS_API_KEY", "places."):
    if k in s: print("FAIL công cụ chứa %r (phải chỉ đọc dữ liệu có sẵn)" % k); sys.exit(1)
for w in glob.glob(os.path.join(r, ".github", "workflows", "*.yml")):
    if "flag_suspect_photos" in open(w, encoding="utf-8").read() and "GOOGLE_MAPS_API_KEY" in open(w, encoding="utf-8").read():
        print("FAIL %s chạy công cụ cùng khoá Google" % os.path.basename(w)); sys.exit(1)
print("PASS công cụ phát hiện chỉ đọc, không có khoá Google"); sys.exit(0)
