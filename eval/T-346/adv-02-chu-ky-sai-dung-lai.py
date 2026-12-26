#!/usr/bin/env python3
"""T-346 tầng 3 (adversary). Chữ ký sai, dùng lại, khoá lạ, khoá ký không khớp.
Input (mỗi ca một bài đã tới giờ, chạy `run` hai lần):
  a) S của chữ ký cộng thêm L (biến dạng không chuẩn, RFC 8032 phải từ chối S >= L);
  b) chép nguyên `approval` hợp lệ của bài A sang bài B cùng chữ, cùng giờ (khác id);
  c) chữ ký đúng nhưng bằng khoá lạ đặt cùng mã khoá s1;
  d) `SNS_APPROVAL_PUBLIC_KEYS` có mục rác và khoá đúng ở mục thứ hai (khoá đúng vẫn phải được nhận);
  e) chữ ký 63 byte / 65 byte;
  f) `approve` với khoá ký KHÔNG khớp khoá công khai: thoát 3, hàng chờ không đổi.
Mong đợi: a,b,c,e không sinh request tạo/đăng nào; d lên đúng một lần; f như spec mục 3/9.8."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.join(_o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))), "T-262"))
import base64
from lib262 import *

L = 2**252 + 27742317777372353535851937790883648493


def b64d(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def run():
    with Box() as b:
        a = b.add(text="Cùng chữ", at="2026-12-01 09:00")
        bb = b.add(text="Cùng chữ", at="2026-12-01 09:00")
        pa = b.sign(a)
        # b) dùng lại approval của A cho B
        pb = b.post(bb); pb["approval"] = dict(pa["approval"]); b.write(bb, pb)
        # a) S + L
        x = b.add(text="S cộng L", at="2026-12-01 09:00")
        px = b.sign(x); raw = b64d(px["approval"]["sig"])
        s = int.from_bytes(raw[32:], "little") + L
        px["approval"]["sig"] = b64u(raw[:32] + s.to_bytes(32, "little")); b.write(x, px)
        # c) khoá lạ cùng mã s1
        y = b.add(text="Khoá lạ", at="2026-12-01 09:00")
        b.sign(y, key=Key("s1"))
        # e) độ dài chữ ký sai
        z = b.add(text="Chữ ký cụt", at="2026-12-01 09:00")
        pz = b.sign(z); raw = b64d(pz["approval"]["sig"]); pz["approval"]["sig"] = b64u(raw[:63]); b.write(z, pz)
        w = b.add(text="Chữ ký dài", at="2026-12-01 09:00")
        pw = b.sign(w); raw = b64d(pw["approval"]["sig"]); pw["approval"]["sig"] = b64u(raw + b"\x00"); b.write(w, pw)
        env = {"SNS_APPROVAL_PUBLIC_KEYS": "zz=!!!, s1=%s" % b.key.public_b64}  # d)
        for t in ("09:00", "09:01", "09:02"):
            b.sns("run", now="2026-12-01T%s:00+07:00" % t, env=env)
        texts = [q["form"].get("text") for q in b.fake.of("create")]
        need(texts == ["Cùng chữ"], f"chỉ bài A có chữ ký thật được tạo container; được {texts}")
        need(b.post(a)["state"] == "published" and len(b.fake.of("publish")) == 1, "bài A (khoá đúng ở mục thứ hai) phải lên đúng một lần")
        for pid, why in ((bb, "approval chép từ bài khác"), (x, "S >= L"), (y, "khoá lạ cùng mã"), (z, "chữ ký 63 byte"), (w, "chữ ký 65 byte")):
            need(b.post(pid)["state"] == "pending", f"{why}: bài không được rời pending, đang {b.post(pid)['state']}")
        # f) khoá ký không khớp khoá công khai
        v = b.add(text="Khoá ký lệch", at="2026-12-02 09:00")
        snap = b.snapshot()
        other = Key("s1")
        r = b.approve("/ok %s %s" % (v, fingerprint(b.post(v))[:8]), env={"SNS_APPROVAL_SIGNING_KEY": other.private_b64})
        need(r.returncode == 3 and b.snapshot() == snap, f"khoá ký không khớp khoá công khai: phải thoát 3 và không đổi gì (thoát {r.returncode})")
        need("đã duyệt" not in r.stdout, "khoá ký lệch mà vẫn in câu 'đã duyệt'")
        return "S>=L, chép approval, khoá lạ cùng mã, chữ ký sai độ dài đều không lên; khoá đúng sau mục rác vẫn lên; khoá ký lệch thoát 3"


main(run)
