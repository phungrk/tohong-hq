#!/usr/bin/env python3
"""T-262 tiêu chí 4: lỗi tạm thời thì thử lại CÓ GIỚI HẠN (tối đa 5 lần cho một bài); lỗi hẳn thì bài failed kèm lý do.
Tạm thời: HTTP 5xx, 429, hết hạn chờ / không kết nối được, container IN_PROGRESS. Hẳn: 4xx khác (trừ 401/mã 190: xem check_10), container ERROR / EXPIRED."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib262 import *

E500 = (500, {"error": {"message": "An unexpected error has occurred. Please retry your request later.", "code": 2}})
E429 = (429, {"error": {"message": "Application request limit reached", "code": 4}})
E400 = (400, {"error": {"message": "Param text must be at most 500 characters long", "type": "THApiException", "code": 100}})
T = lambda i: f"2026-12-01T09:{i:02d}:00+07:00"

def run():
    with Box() as b:      # 5xx mãi -> đúng 5 lần rồi failed
        pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
        b.fake.plan("create", [E500] * 20)
        for i in range(8):
            b.sns("run", now=T(i))
            p = b.post(pid)
            if i < 4: need(p["state"] == "pending" and p["attempts"] == i + 1, f"sau {i + 1} lỗi tạm: state={p['state']} attempts={p['attempts']}")
        need(len(b.fake.of("create")) == 5, f"lỗi tạm thời phải thử đúng 5 lần rồi dừng, đã gọi {len(b.fake.of('create'))}")
        p = b.post(pid)
        need(p["state"] == "failed" and p["error"]["code"] == "retries_exhausted" and p["error"].get("http_status") == 500 and "retry" in p["error"].get("message", ""),
             f"hết lượt: phải failed/retries_exhausted kèm lỗi cuối, được {p['state']} {p['error']}")
    with Box() as b:      # 429, treo, rồi qua
        pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
        b.fake.plan("create", [E429, "hang", E500])
        for i in range(5): b.sns("run", now=T(i))
        p = b.post(pid)
        need(len(b.fake.of("create")) == 4 and p["state"] == "published" and p["attempts"] == 3 and p["error"] is None, f"429 + treo + 500 rồi qua: create={len(b.fake.of('create'))} state={p['state']} attempts={p['attempts']}")
    with Box() as b:      # lỗi hẳn ở bước tạo
        pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
        b.fake.plan("create", [E400])
        for i in range(3): b.sns("run", now=T(i))
        p = b.post(pid)
        need(len(b.fake.of("create")) == 1 and not b.fake.of("publish"), "lỗi hẳn (400) mà vẫn thử lại")
        need(p["state"] == "failed" and p["error"]["code"] == "rejected_by_platform" and p["error"].get("http_status") == 400 and "500 characters" in p["error"].get("message", ""),
             f"lỗi hẳn: phải failed/rejected_by_platform kèm thông điệp của nền tảng, được {p['error']}")
    with Box() as b:      # container IN_PROGRESS rồi FINISHED
        pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
        b.fake.default_status = "IN_PROGRESS"
        b.sns("run", now=T(0)); b.sns("run", now=T(1)); b.sns("run", now=T(2))
        need(not b.fake.of("publish") and b.post(pid)["state"] == "publishing" and b.post(pid)["attempts"] == 2, "container IN_PROGRESS: không được publish, phải đếm lượt")
        b.fake.containers["c1001"]["status"] = "FINISHED"
        b.sns("run", now=T(3))
        need(len(b.fake.of("publish")) == 1 and len(b.fake.of("create")) == 1 and b.post(pid)["state"] == "published", "container FINISHED sau IN_PROGRESS phải được publish đúng một lần")
    for status, code in (("ERROR", "container_error"), ("EXPIRED", "container_expired")):
        with Box() as b:
            pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
            b.fake.default_status = status
            for i in range(3): b.sns("run", now=T(i))
            p = b.post(pid)
            need(not b.fake.of("publish") and len(b.fake.of("create")) == 1 and p["state"] == "failed" and p["error"]["code"] == code, f"container {status}: phải failed/{code}, không publish, không tạo lại; được {p['state']} {p['error']}")
    with Box() as b:      # lỗi hẳn ở bước publish; và lỗi của một bài không chặn bài khác
        x = b.add(text="hỏng", at="2026-12-01 09:00"); b.sign(x); y = b.add(text="lành", at="2026-12-01 09:00"); b.sign(y)
        b.sns("run", now=T(0))
        b.fake.plan("publish", [(400, {"error": {"message": "The user has exceeded the publishing limit", "code": 100}})])
        r = b.sns("run", now=T(1)); b.sns("run", now=T(2))
        st = sorted(q["state"] for q in b.posts().values())
        need(st == ["failed", "published"] and len(b.fake.of("publish")) == 2 and r.returncode == 0, f"một bài bị từ chối ở publish không được chặn bài kia: {st}, publish={len(b.fake.of('publish'))}")
    return "5xx/429/treo/IN_PROGRESS thử lại tối đa 5 lần; 4xx và container ERROR/EXPIRED thành failed kèm lý do; bài hỏng không chặn bài lành"

main(run)
