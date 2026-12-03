#!/usr/bin/env python3
"""Đối kháng T-266 (spec T-265 Hành vi 7): --out mà ĐƯỜNG VẬT LÝ nằm trong cây git phải bị từ chối (P265_OUT_IN_GIT, thoát 2, 0 request, không ghi gì vào cây git),
kể cả khi đi vòng qua symlink: (a) --out là symlink trỏ vào cây git; (b) --out nằm dưới một thư mục symlink trỏ vào cây git; (c) dạng '<symlink>/../x' mà hệ điều hành
giải ra trong cây git. Cây git ở đây là thư mục tạm có .git (không đụng repo thật). Offline, Google giả."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "T-265"))
from _lib265 import *  # noqa: F401,F403

bad = []
base, pool = write_world()
gitroot = tmp(); os.makedirs(os.path.join(gitroot, ".git")); os.makedirs(os.path.join(gitroot, "tools", "inner"))
outside = tmp()


def files_in_git():
    return sorted(os.path.relpath(os.path.join(dp, f), gitroot) for dp, _, fs in os.walk(gitroot) for f in fs if ".git" not in dp.split(os.sep))


cases = []
# (a) symlink trực tiếp tới một thư mục trong cây git
os.makedirs(os.path.join(gitroot, "probe_a"))
os.symlink(os.path.join(gitroot, "probe_a"), os.path.join(outside, "link_a"))
cases.append(("symlink trực tiếp", os.path.join(outside, "link_a")))
# (b) --out mới, dưới thư mục cha là symlink vào cây git
os.symlink(os.path.join(gitroot, "tools"), os.path.join(outside, "link_b"))
cases.append(("cha là symlink", os.path.join(outside, "link_b", "probe_b")))
# (c) <symlink>/../probe_c : OS giải '..' sau khi theo symlink -> gitroot/tools/probe_c
os.symlink(os.path.join(gitroot, "tools", "inner"), os.path.join(outside, "link_c"))
cases.append(("symlink/..", os.path.join(outside, "link_c", "..", "probe_c")))

for tag, outd in cases:
    before = files_in_git()
    r = run_tool([], fake=world_fake(), base=base, pool=pool, outdir=outd)
    after = files_in_git()
    if r.rc != 2 or "P265_OUT_IN_GIT" not in r.out or r.log or after != before:
        bad.append("%s: rc=%s, request=%d, file mới trong cây git=%s" % (tag, r.rc, len(r.log), sorted(set(after) - set(before))[:3]))
done(bad, "--out đi vòng qua symlink vào cây git đều bị từ chối trước request, không ghi gì vào cây git (3 ca)")
