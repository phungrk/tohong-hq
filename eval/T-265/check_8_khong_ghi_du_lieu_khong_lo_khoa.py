#!/usr/bin/env python3
"""Tiêu chí 8: công cụ CHỈ ĐO: sau dry-run, chạy chuẩn, chạy bị dừng, lỗi HTTP, dữ liệu vào (base/**, pool.js) và cây tools/scraper/output của repo tohong giữ nguyên từng byte, thư mục làm việc
không thêm file lạ; --out nằm trong cây git bị từ chối (thoát 2 P265_OUT_IN_GIT) TRƯỚC mọi request; khoá (GOOGLE_MAPS_API_KEY nếu có) chỉ đi bằng header X-Goog-Api-Key, không ở stdout/public/private/log;
không có khoá thì gửi header giá trị chữ 'proxy-injects' (proxy phiên cloud chèn khoá). Offline. Thoát 0 = đạt."""
import os
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib265 import *

bad = []
KEY = "AIzaSyT265FAKEKEY000000000000000000000"[:39]
repo_root = repo()
out_tree = os.path.join(repo_root, "tools", "scraper", "output")
base, pool = write_world()
snap = lambda: (tree_hash(base, pool), tree_hash(out_tree) if os.path.isdir(out_tree) else "")
h0 = snap()


def same(tag):
    if snap() != h0: bad.append("%s: dữ liệu vào hoặc tools/scraper/output đổi" % tag)


r = run_tool([], fake=world_fake(), base=base, pool=pool, env_extra={"GOOGLE_MAPS_API_KEY": KEY}); same("chạy chuẩn")
if not r.log or any(q["key"] != KEY for q in r.log): bad.append("khoá phải đi bằng header X-Goog-Api-Key đúng giá trị biến môi trường")
blob = r.out
for dp, _, fs in os.walk(r.outdir):
    for f in fs: blob += open(os.path.join(dp, f), encoding="utf-8", errors="ignore").read()
if KEY in blob or "AIza" in blob: bad.append("khoá lộ ở stdout hoặc file dưới --out")
if any(KEY in (q["url"] or "") or "key=" in (q["url"] or "") for q in r.log): bad.append("khoá nằm trong URL")
if not os.listdir(r.outdir): bad.append("không ghi gì dưới --out")
cwd_files = sorted(os.listdir(os.path.dirname(r.outdir)))
if cwd_files != ["fake.json", "out", "req.jsonl"]: bad.append("thư mục làm việc có file lạ ngoài --out: %s" % cwd_files)
r = run_tool([], fake=world_fake(), base=base, pool=pool)
if not r.log or any(q["key"] != "proxy-injects" for q in r.log): bad.append("không có biến khoá phải gửi header 'proxy-injects'")
run_tool(["--dry-run"], fake=world_fake(), base=base, pool=pool); same("dry-run")
run_tool(["--max-requests", "3"], fake=world_fake(), base=base, pool=pool); same("bị dừng")
f = world_fake(); f["http_error"] = {"at": 2, "code": 429}
run_tool([], fake=f, base=base, pool=pool); same("HTTP 429")

g = tmp(); os.makedirs(os.path.join(g, ".git")); outd = os.path.join(g, "sub", "out")
r = run_tool([], fake=world_fake(), base=base, pool=pool, outdir=outd)
if r.rc != 2 or "P265_OUT_IN_GIT" not in r.out or r.log or os.path.exists(outd): bad.append("--out trong cây git phải thoát 2 P265_OUT_IN_GIT, 0 request, không tạo thư mục (rc=%s, request=%d)" % (r.rc, len(r.log)))
same("out trong git")
done(bad, "chỉ đo: dữ liệu vào và output/ nguyên byte sau 5 kiểu chạy, --out trong git bị từ chối trước request, khoá chỉ ở header")
