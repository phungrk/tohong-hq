#!/usr/bin/env python3
"""T-262 tiêu chí 11: thêm nền tảng khác (Facebook Page, X) sau này không phải đổi định dạng hàng chờ.
Kiểm bằng hành vi: (a) bài do add tạo có đúng bộ khoá chung, không khoá nào mang tên nền tảng, phần riêng của nền tảng chỉ nằm trong platform_state (kể cả sau khi đăng);
(b) một bài "facebook_page" / "x" viết đúng định dạng hiện tại: validate xanh, lịch hiện, duyệt bằng /ok được (vân tay + chữ ký không phụ thuộc nền tảng),
    run không gửi nó sang Threads và để file nguyên từng byte, bài Threads bên cạnh vẫn lên; (c) add --platform chưa hỗ trợ thì thoát 2."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib262 import *

import re

def keys(o, skip=("platform_state",), path=""):
    out = []
    if isinstance(o, dict):
        for k, v in o.items():
            out.append(path + k)
            if k not in skip: out += keys(v, skip, path + k + ".")
    elif isinstance(o, list):
        for v in o: out += keys(v, skip, path)
    return out

def run():
    with Box() as b:
        t = b.add(text="Bài Threads", at="2026-12-01 09:00"); b.sign(t)
        base = b.post(t)
        others = {}
        for plat in ("facebook_page", "x"):
            p = dict(base, id=f"p-20261201-0900-{plat.replace('_', '-')}", platform=plat, text=f"Bài {plat}", approval=None)
            b.write(p["id"], p); others[plat] = p["id"]
        need(b.sns("validate").returncode == 0, "bài của nền tảng khác viết đúng định dạng hiện tại mà validate đỏ: định dạng đang gắn vào Threads")
        fb = others["facebook_page"]
        r = b.approve(f"/ok {fb} {fingerprint(b.post(fb))[:8]}")
        need(b.last_json(r)["results"][0]["verdict"] == "approved" and verify_approval(b.post(fb), b.pubkeys()), "cơ chế duyệt phải dùng được cho nền tảng khác mà không đổi định dạng")
        frozen = {k: open(b.path(v), "rb").read() for k, v in others.items()}
        r1 = b.sns("run", now="2026-12-01T09:00:00+07:00"); r2 = b.sns("run", now="2026-12-01T09:01:00+07:00")
        need(r1.returncode == 0 and r2.returncode == 0, f"bài nền tảng chưa hỗ trợ làm run lỗi: {r1.returncode}/{r2.returncode} {r2.stderr[-200:]}")
        c = b.fake.of("create")
        need(len(c) == 1 and c[0]["form"].get("text") == "Bài Threads" and len(b.fake.of("publish")) == 1, f"chỉ bài Threads được gửi tới Threads: {[q['form'].get('text') for q in c]}")
        need(b.post(t)["state"] == "published", "bài Threads bên cạnh phải vẫn lên")
        for k, v in others.items():
            need(open(b.path(v), "rb").read() == frozen[k], f"run đã sửa file của bài {k} (nền tảng chưa hỗ trợ phải để nguyên từng byte)")
        b.sns("run", now="2026-12-02T09:00:00+07:00")
        need(open(b.path(fb), "rb").read() == frozen["facebook_page"], "bài nền tảng chưa hỗ trợ bị đánh quá hạn: phải để nguyên cho tới khi có nền tảng đó")
        need(not any(v in x for x in b.fake.slack_texts() for v in others.values() if x.startswith(("[SNS] Đã đăng", "[SNS] Thất bại"))), "Slack báo đăng/thất bại cho bài nền tảng chưa hỗ trợ")
        done = b.post(t)
        need(set(done) == POST_KEYS, "bộ khoá đổi sau khi đăng")
        bad = [k for k in keys(done) if re.search(r"thread|container|insight|meta", k, re.I)]
        need(not bad, f"khoá chung mang tên riêng của Threads (phải nằm trong platform_state): {bad}")
        need(isinstance(done["platform_state"], dict) and done["platform_state"].get("container_id"), "phần riêng của Threads (container_id) phải nằm trong platform_state")
        need(isinstance(done["remote_id"], str) and isinstance(done["remote_url"], str), "remote_id / remote_url là khoá chung của mọi nền tảng")
        out = os.path.join(b.tmp, "site"); b.sns("calendar", "--out", out)
        doc = open(os.path.join(out, "index.html"), encoding="utf-8").read()
        need(all(f'data-post-id="{v}"' in doc for v in others.values()) and "facebook_page" in doc, "trang lịch phải hiện bài của nền tảng khác")
        for plat in ("facebook_page", "x", "Threads", ""):
            r = b.sns("add", "--platform", plat, "--at", "2026-12-05 09:00", "--text", "x", "--by", "x")
            need(r.returncode == 2 and "ERROR unsupported_platform" in r.stderr, f"add --platform {plat!r}: phải thoát 2 unsupported_platform, được {r.returncode}")
    return "định dạng hàng chờ không gắn vào Threads: bài facebook_page/x hợp lệ, duyệt được, hiện trên lịch, không bị gửi sang Threads, file nguyên byte"

main(run)
