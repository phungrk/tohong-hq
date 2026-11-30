#!/usr/bin/env python3
"""T-262 tiêu chí 7: sau khi đăng, số liệu của bài được lấy về và lưu. Lệnh metrics gọi GET /{remote_id}/insights?metric=views,likes,replies,reposts,quotes,shares
cho bài published có remote_id trong 14 ngày sau khi đăng; lưu metrics = {fetched_at, values}. Bài chưa đăng: không gọi. Lỗi lấy số: bài không đổi."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib262 import *


def run():
    with Box() as b:
        a = b.add(text="đã đăng", at="2026-12-01 09:00"); b.sign(a); c = b.add(text="chưa duyệt", at="2026-12-01 09:00")
        b.sns("run", now="2026-12-01T09:00:00+07:00"); b.sns("run", now="2026-12-01T09:01:00+07:00")
        need(b.post(a)["state"] == "published" and b.post(a)["metrics"] is None, "tiền đề: bài a phải published, metrics null")
        r = b.sns("metrics", now="2026-12-02T09:00:00+07:00")
        need(r.returncode == 0, f"metrics thoát {r.returncode}: {r.stderr[-200:]}")
        q = b.fake.of("insights")
        need(len(q) == 1 and q[0]["path"].endswith("/v1.0/m5002/insights"), f"phải đúng 1 request insights cho bài đã đăng, được {[x['path'] for x in q]}")
        need(set((q[0]["query"].get("metric") or "").split(",")) == {"views", "likes", "replies", "reposts", "quotes", "shares"}, f"metric yêu cầu sai: {q[0]['query']}")
        m = b.post(a)["metrics"]
        need(m == {"fetched_at": "2026-12-02T02:00:00Z", "values": {"views": 120, "likes": 7, "replies": 2, "reposts": 1, "quotes": 0, "shares": 3}}, f"metrics lưu sai: {m}")
        need(b.post(c)["metrics"] is None and b.post(a)["state"] == "published", "metrics không được đổi bài chưa đăng hay state")
        b.fake.insights = {"likes": 9, "replies": 2, "reposts": 1, "quotes": 0}      # views/shares "in development": có thể vắng
        b.sns("metrics", now="2026-12-03T09:00:00+07:00")
        need(b.post(a)["metrics"] == {"fetched_at": "2026-12-03T02:00:00Z", "values": {"likes": 9, "replies": 2, "reposts": 1, "quotes": 0}}, f"lần lấy sau phải thay bản cũ, metric vắng thì không bịa: {b.post(a)['metrics']}")
        snap = b.snapshot()
        b.fake.plan("insights", [(500, {"error": {"message": "x", "code": 2}})])
        r = b.sns("metrics", now="2026-12-04T09:00:00+07:00")
        need(r.returncode == 0 and b.snapshot() == snap, "lỗi lấy số liệu phải để nguyên bài và thoát 0")
        n = len(b.fake.of("insights"))
        b.sns("metrics", now="2026-12-15T09:01:00+07:00")
        need(len(b.fake.of("insights")) == n + 1, "ngày thứ 14 sau khi đăng vẫn phải lấy số")
        b.sns("metrics", now="2026-12-15T09:01:01+07:00")
        need(len(b.fake.of("insights")) == n + 1, "quá 14 ngày sau khi đăng không lấy số nữa")
        need(not [x for x in b.fake.requests if x.get("kind") in ("create", "publish") and b.fake.requests.index(x) > 5], "metrics không được tạo/đăng bài")
    return "metrics gọi đúng endpoint insights cho bài đã đăng, lưu values + fetched_at, bỏ metric vắng, lỗi không đổi bài, dừng sau 14 ngày"

main(run)
