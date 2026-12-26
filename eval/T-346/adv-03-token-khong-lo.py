#!/usr/bin/env python3
"""T-346 tầng 3 (adversary). Token lộ qua những đường check_10 chưa chạm.
Input: THREADS_ACCESS_TOKEN có xuống dòng cuối (secret dán từ file); Threads chép token lại trong
  (1) thông điệp lỗi 400 khi tạo container, dạng mã hoá URL kiểu form (quote_plus) và dạng thường;
  (2) error_message của container ERROR;
  (3) thân lỗi 500 lặp tới retries_exhausted;
  (4) thông điệp lỗi khi làm mới token.
Mong đợi (spec mục 0, 10): request gửi token đã bỏ khoảng trắng (máy chủ giả nhận đúng token);
token không xuất hiện ở stdout, stderr, file hàng chờ, trang lịch, tin Slack."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.join(_o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))), "T-262"))
import json, os, urllib.parse
from lib262 import *


def run():
    with Box() as b:
        b.env["THREADS_ACCESS_TOKEN"] = TOKEN + "\n"
        echo = "bad token %s / %s" % (TOKEN, urllib.parse.quote_plus(TOKEN))
        p1 = b.add(text="Lỗi 400 chép token", at="2026-12-01 09:00"); b.sign(p1)
        p2 = b.add(text="Container lỗi", at="2026-12-01 09:00"); b.sign(p2)
        p3 = b.add(text="Lỗi 500 chép token", at="2026-12-01 09:00"); b.sign(p3)
        b.fake.fail_text["Lỗi 400"] = (400, {"error": {"message": echo, "code": 100}})
        b.fake.fail_text["Lỗi 500"] = (500, {"error": {"message": echo, "code": 1}})
        b.sns("run", now="2026-12-01T09:00:00+07:00")
        for c in b.fake.containers.values():
            if "Container lỗi" in (c["form"].get("text") or ""):
                c["status"] = "ERROR"; c["error_message"] = echo
        for i in range(1, 7):
            b.sns("run", now="2026-12-01T09:%02d:00+07:00" % i)
        need(b.post(p1)["state"] == "failed" and b.post(p1)["error"]["code"] == "rejected_by_platform", f"tiền đề p1: {b.post(p1)['state']}")
        need(b.post(p2)["state"] == "failed" and b.post(p2)["error"]["code"] == "container_error", f"tiền đề p2: {b.post(p2)['state']} {b.post(p2)['error']}")
        need(b.post(p3)["state"] == "failed" and b.post(p3)["error"]["code"] == "retries_exhausted", f"tiền đề p3: {b.post(p3)['state']} {b.post(p3)['error']}")
        need(b.fake.of("create") and all(b.fake._token_of(q) == TOKEN for q in b.fake.of("create")), "token gửi đi phải là token đã bỏ xuống dòng")
        out = os.path.join(b.tmp, "newtok")
        b.fake.plan("refresh", [(400, {"error": {"message": echo, "code": 100}})])
        b.sns("token", "refresh", "--out", out, now="2026-12-01T10:00:00+07:00")
        b.sns("calendar", "--out", b.q, now="2026-12-01T10:00:00+07:00")
        forms = {TOKEN, urllib.parse.quote_plus(TOKEN), urllib.parse.quote(TOKEN, safe="")}
        where = {"stdout/stderr": "\n".join(b.outputs), "slack": "\n".join(b.fake.slack_texts())}
        for k, v in b.snapshot().items():
            where["queue/" + k] = v.decode("utf-8", "replace")
        hits = [(w, f[:12]) for w, text in where.items() for f in forms if f in text]
        need(not hits, f"token lộ ở: {hits}")
        need(not os.path.exists(out), "làm mới lỗi mà vẫn ghi file --out")
        return "token có xuống dòng vẫn gửi đúng; token chép trong lỗi 400/500/container ERROR/làm mới không lộ ra đâu"


main(run)
