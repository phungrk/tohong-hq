#!/usr/bin/env python3
"""T-262 tiêu chí 5: đăng được bài kèm ảnh. add --image <file> chép ảnh vào media/<sha256>.<ext>; container gửi media_type=IMAGE,
image_url = SNS_MEDIA_BASE_URL/<sha256>.<ext> (Threads tự tải từ URL công khai), alt_text, text. Ảnh thuộc dấu vân tay: đổi byte ảnh sau khi duyệt -> không đăng.
Từ chối lúc add (mã 2): không phải JPEG/PNG, > 8 MB, hơn 1 ảnh, thiếu SNS_MEDIA_BASE_URL, file không có."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib262 import *

import hashlib

def run():
    with Box() as b:
        img = b.image(); sha = hashlib.sha256(PNG).hexdigest()
        r = b.sns("add", "--platform", "threads", "--at", "2026-12-01 09:00", "--text", "Ảnh cưới đẹp", "--image", img, "--alt", "Cô dâu cầm hoa", "--by", "x")
        need(r.returncode == 0, f"add kèm ảnh thoát {r.returncode}: {r.stderr[-200:]}")
        pid = b.last_json(r)["id"]; p = b.post(pid)
        need(p["media"] == [{"kind": "image", "file": f"media/{sha}.png", "sha256": sha, "alt": "Cô dâu cầm hoa"}], f"media sai hợp đồng: {p['media']}")
        need(open(os.path.join(b.q, "media", sha + ".png"), "rb").read() == PNG, "ảnh không được chép nguyên byte vào media/<sha256>.png")
        need(b.last_json(r)["fingerprint"] == fingerprint(p), "vân tay không gồm ảnh theo định nghĩa chuẩn")
        need(b.last_json(b.approve(f"/ok {pid} {fingerprint(p)[:8]}"))["results"][0]["verdict"] == "approved", "không duyệt được bài có ảnh")
        b.sns("run", now="2026-12-01T09:00:00+07:00"); b.sns("run", now="2026-12-01T09:01:00+07:00")
        c = b.fake.of("create")
        need(len(c) == 1, f"phải đúng 1 request tạo container, được {len(c)}")
        f = c[0]["form"]
        need(f.get("media_type") == "IMAGE" and f.get("image_url") == f"{b.fake.media_base}/{sha}.png" and f.get("alt_text") == "Cô dâu cầm hoa" and f.get("text") == "Ảnh cưới đẹp", f"form container ảnh sai: {f}")
        need(len(b.fake.of("publish")) == 1 and b.post(pid)["state"] == "published", "bài kèm ảnh không lên")
        jpg = b.image("a.jpg", b"\xff\xd8\xff\xe0" + b"\x00" * 64)
        r = b.sns("add", "--platform", "threads", "--at", "2026-12-02 09:00", "--text", "jpeg", "--image", jpg, "--by", "x")
        need(r.returncode == 0 and b.post(b.last_json(r)["id"])["media"][0]["file"].endswith(".jpg") and "alt" in b.post(b.last_json(r)["id"])["media"][0], "JPEG không được nhận hoặc thiếu khoá alt")
        snap = b.snapshot()
        bad = {"image_bad_format": (["--image", b.image("gia.png", b"GIF89a" + b"\x00" * 32)], ()),
               "image_too_large": (["--image", b.image("to.png", PNG + b"\x00" * (8 * 1024 * 1024))], ()),
               "too_many_images": (["--image", img, "--image", jpg], ()),
               "image_not_found": (["--image", os.path.join(b.tmp, "khong-co.png")], ()),
               "media_base_url_missing": (["--image", img], ("SNS_MEDIA_BASE_URL",))}
        for code, (args, drop) in bad.items():
            r = b.sns("add", "--platform", "threads", "--at", "2026-12-02 09:00", "--text", "x", "--by", "x", *args, drop=drop)
            need(r.returncode == 2 and ("ERROR " + code) in r.stderr and b.snapshot() == snap, f"{code}: phải thoát 2, stderr có 'ERROR {code}', hàng chờ không đổi (được {r.returncode})")
    with Box() as b:      # đổi byte ảnh sau khi duyệt
        r = b.sns("add", "--platform", "threads", "--at", "2026-12-01 09:00", "--text", "x", "--image", b.image(), "--by", "x")
        pid = b.last_json(r)["id"]; b.sign(pid)
        f = os.path.join(b.q, b.post(pid)["media"][0]["file"]); open(f, "wb").write(PNG + b"khac")
        b.sns("run", now="2026-12-01T09:00:00+07:00"); b.sns("run", now="2026-12-01T09:01:00+07:00")
        need(not b.fake.of("create") and not b.fake.of("publish"), "ảnh bị đổi byte sau khi duyệt mà vẫn đăng")
        need(b.post(pid)["state"] == "failed" and b.post(pid)["error"]["code"] == "media_mismatch", f"ảnh lệch sha256 phải failed/media_mismatch, được {b.post(pid)['state']}")
    return "bài kèm ảnh PNG/JPEG lên với image_url công khai + alt_text; 5 đầu vào ảnh sai bị từ chối; đổi byte ảnh sau duyệt thì không đăng"

main(run)
