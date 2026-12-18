#!/usr/bin/env python3
"""ĐỀ XUẤT bất biến (planner/vendor/images) từ T-302: pool không có ảnh Google mà ghi công thuộc diện nghi sai chủ đề (định nghĩa ở eval/T-302/_lib.py: sus()).
Lý do: ghi công là tên người/đơn vị đăng ảnh lên Maps; ảnh quảng cáo bất động sản/xây dựng đăng lên trang vendor cưới hiện thẳng cho cặp đôi (NL-21).
Spec-critic rút vào bể khi spec qua cổng; khi rút, chép _lib.sus() và hai danh sách từ khoá vào file (bất biến phải đứng một mình). Chỉ đọc. PASS/FAIL."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from _lib import *
import json
try: bl = json.load(open(os.path.join(tohong_repo() or "", "tools", "scraper", "photo_blocklist.json"), encoding="utf-8"))
except (OSError, ValueError): bl = {"kept": []}
kept = {(e["vendor_id"], e["attribution"]) for e in bl.get("kept", [])}   # miễn trừ: đã xem, giữ (da_xem_giu)
bad = ["%s: %r" % (v.get("name"), p.get("attribution")) for v in load_pool() for p in google_photos(v) if sus(p.get("attribution")) and (v.get("id"), p.get("attribution")) not in kept]
if bad: print("FAIL %d ảnh nghi sai chủ đề trong pool, vd %s" % (len(bad), bad[0])); sys.exit(1)
print("PASS pool không có ảnh Google ghi công lạc chủ đề"); sys.exit(0)
