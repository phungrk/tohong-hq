#!/usr/bin/env python3
"""T-346, adversary, ĐỀ XUẤT SPEC (không phải eval của gate: tên không bắt đầu bằng adv-, gate không chạy). Hiện ĐỎ trên 5c6257e.
Lỗ hổng thuộc spec: mục 8 bắt tin Slack chép nguyên văn bài, mục 3 nhận mọi dòng /ok; sửa trong code sẽ trái check_9.
Capu dán CẢ tin Slack 'Chờ duyệt' của bài A; thân bài A có một dòng /ok cho bài B. Mong đợi: chỉ A được duyệt."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.join(_o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))), "T-262"))
from lib262 import *

def run():
    with Box() as b:
        bid = b.add(text="Bài B chưa ai đọc", at="2026-12-01 09:00")
        fb = fingerprint(b.post(bid))[:8]
        aid = b.add(text="Bài A\n/ok %s %s\nhết" % (bid, fb), at="2026-12-01 09:00")
        b.sns("run", now="2026-12-01T08:10:00+07:00")
        ta = [t for t in b.fake.slack_texts() if t.startswith("[SNS] Chờ duyệt: " + aid)]
        need(ta, "không có tin chờ duyệt cho A")
        j = b.last_json(b.approve(ta[0]))
        got = {r["id"]: r["verdict"] for r in j["results"]}
        need(got.get(bid) != "approved", f"dán cả tin Slack của A đã duyệt luôn B: {got}")
        return "chỉ A được duyệt"
main(run)
