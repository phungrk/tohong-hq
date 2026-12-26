#!/usr/bin/env python3
"""T-346 tầng 3 (adversary). Duyệt trùng / đăng trùng qua bình luận lặp.
Input: cùng một dòng /ok hai lần trong một bình luận, rồi bình luận thứ hai dán lại, rồi bình luận thứ ba sau khi bài đã lên.
Mong đợi (spec mục 3, 4): lần đầu approved, mọi lần sau duplicate / not_pending; `approval` ghi đúng một lần (không ký lại, không đổi approved_at);
đúng 1 request tạo container + đúng 1 request publish dù chạy run nhiều lần; bình luận sau khi đăng không đổi file một byte."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.join(_o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))), "T-262"))
from lib262 import *


def run():
    with Box() as b:
        pid = b.add(text="Duyệt trùng", at="2026-12-01 09:00")
        line = "/ok %s %s" % (pid, fingerprint(b.post(pid))[:8])
        j = b.last_json(b.approve(line + "\n" + line + "\r\n", cid=1, env={"SNS_NOW": "2026-12-01T08:01:00+07:00"}))
        v = [r["verdict"] for r in j["results"]]
        need(v == ["approved", "duplicate"], f"cùng dòng hai lần trong một bình luận: mong [approved, duplicate], được {v}")
        first = b.post(pid)["approval"]
        need(verify_approval(b.post(pid), b.pubkeys()), "chữ ký sau lần duyệt đầu không kiểm được")
        j = b.last_json(b.approve(line, cid=2, env={"SNS_NOW": "2026-12-01T08:05:00+07:00"}))
        need([r["verdict"] for r in j["results"]] == ["duplicate"] and "đã duyệt từ trước" in j["reply_if_saved"], f"bình luận dán lại phải là duplicate: {j}")
        need(b.post(pid)["approval"] == first, "bình luận dán lại đã ký lại / đổi approved_at")
        for t in ("09:00", "09:01", "09:02", "09:03", "09:10", "09:20"):
            b.sns("run", now="2026-12-01T%s:00+07:00" % t)
        need(b.post(pid)["state"] == "published", f"bài phải lên, đang {b.post(pid)['state']}")
        need(len(b.fake.of("create")) == 1 and len(b.fake.of("publish")) == 1 and len(b.fake.media) == 1,
             f"đăng trùng: create={len(b.fake.of('create'))} publish={len(b.fake.of('publish'))} bài thật={len(b.fake.media)}")
        snap = b.snapshot()
        j = b.last_json(b.approve(line, cid=3, env={"SNS_NOW": "2026-12-01T09:30:00+07:00"}))
        need([(r["verdict"], r["reason"]) for r in j["results"]] == [("rejected", "not_pending")], f"dán sau khi đã đăng phải not_pending: {j}")
        need(b.snapshot() == snap, "dán sau khi đã đăng làm đổi hàng chờ")
        n = len(b.fake.of("publish"))
        b.sns("run", now="2026-12-01T09:40:00+07:00")
        need(len(b.fake.of("publish")) == n, "run sau lần dán thứ ba gọi publish lần nữa")
        return "duyệt lặp 3 kiểu: ký đúng một lần, 1 container, 1 publish, dán sau khi đăng không đổi gì"


main(run)
