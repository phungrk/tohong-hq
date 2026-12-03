#!/usr/bin/env python3
"""Đối kháng T-266 (spec T-265 Hành vi 1, 2, 7): lần chạy thật trả tiền chỉ có MỘT lần; --out không dùng được làm thư mục ra thì phải bị từ chối
TRƯỚC mọi request (như P265_OUT_IN_GIT / kiểm trần), không được gửi lượt trả tiền rồi chết ở bước ghi báo cáo.
Ca: (a) --out là symlink vòng (loopA -> loopB -> loopA); (b) --out nằm dưới symlink vòng; (c) --out là một FILE có sẵn; (d) --out nằm dưới một file.
Mong đợi mỗi ca: thoát khác 0, 0 request (tên dòng lỗi không ép: spec chưa đặt mã riêng). Đối chứng: --out mới trong thư mục tạm vẫn chạy bình thường.
Offline, Google giả."""
import os, sys
ADV = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ADV, "..", "T-265"))
from _lib265 import *  # noqa: F401,F403

bad = []
base, pool = write_world()
o = tmp()
os.symlink(os.path.join(o, "loopB"), os.path.join(o, "loopA")); os.symlink(os.path.join(o, "loopA"), os.path.join(o, "loopB"))
with open(os.path.join(o, "afile"), "w") as f:
    f.write("x")
cases = {"symlink vòng": os.path.join(o, "loopA"), "dưới symlink vòng": os.path.join(o, "loopA", "sub"),
         "--out là file": os.path.join(o, "afile"), "dưới một file": os.path.join(o, "afile", "x")}
for tag, d in cases.items():
    r = run_tool([], fake=world_fake(), base=base, pool=pool, outdir=d)
    if r.rc == 0 or r.log:
        bad.append("%s: rc=%s, %d request đã gửi (tiền đã tiêu) trước khi biết không ghi được báo cáo" % (tag, r.rc, len(r.log)))
r = run_tool([], fake=world_fake(), base=base, pool=pool, outdir=os.path.join(o, "fresh", "out"))
if r.rc != 0 or len(r.log) != WORLD_REQ or not r.public():
    bad.append("đối chứng --out mới: rc=%s request=%d" % (r.rc, len(r.log)))
done(bad, "--out không tạo được thư mục (symlink vòng, là file, dưới file) bị từ chối trước mọi request; --out mới chạy bình thường")
