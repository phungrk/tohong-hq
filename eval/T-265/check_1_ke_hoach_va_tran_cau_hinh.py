#!/usr/bin/env python3
"""Tiêu chí 1: dry-run in đúng kế hoạch (6 truy vấn = 2 từ khoá x 3 quận, thứ tự từ khoá ngoài quận trong), trần và ước tính USD; 0 request; không tạo file;
trần ngoài giới hạn hoặc sai dạng thì thoát 2 trước mọi request; chỉ nhận hạng mục makeup. Offline (Google giả, mạng bị chặn). Thoát 0 = đạt."""
import os, re
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib265 import *

base, pool = write_world()
bad = []


def dry(args):
    return run_tool(["--dry-run"] + args, fake=world_fake(), base=base, pool=pool)


r = dry([])
lines = r.out.splitlines()
plan = [l.split("text=", 1)[1] for l in lines if l.startswith("P265_PLAN ")]
if r.rc != 0: bad.append("dry-run mặc định thoát %d: %s" % (r.rc, r.out[-200:]))
if plan != QUERIES: bad.append("P265_PLAN sai: %r" % plan)
if "P265_CAPS max_requests=18 max_usd=1.00 unit_usd=0.040" not in lines: bad.append("thiếu dòng P265_CAPS mặc định (18 / 1.00 / 0.040)")
if "P265_ESTIMATE usd_max=0.720" not in lines: bad.append("thiếu P265_ESTIMATE usd_max=0.720 (18 lượt x 0,040)")
if "P265_DRY_RUN_OK" not in lines: bad.append("thiếu P265_DRY_RUN_OK")
if r.log: bad.append("dry-run gửi %d request" % len(r.log))
if os.path.exists(r.outdir): bad.append("dry-run tạo thư mục --out")

r = dry(["--max-requests", "5"])
if "P265_ESTIMATE usd_max=0.200" not in r.out or r.rc != 0: bad.append("--max-requests 5 phải ước 0.200 (5 x 0,040): %s" % r.out[-150:])
r = dry(["--max-requests", "24", "--max-usd", "0.50"])
if r.rc != 0 or "P265_CAPS max_requests=24 max_usd=0.50 unit_usd=0.040" not in r.out or "P265_ESTIMATE usd_max=0.480" not in r.out:
    bad.append("--max-requests 24 --max-usd 0.50 phải chấp nhận và ước 0.480 (12 lượt x 0,040: trần 0,50 USD chặn trước kế hoạch 18 lượt): %s" % r.out[-200:])
for args, line in ((["--max-requests", "25"], "P265_CAP_TOO_HIGH max_requests"), (["--max-usd", "1.01"], "P265_CAP_TOO_HIGH max_usd"),
                   (["--max-usd", "abc"], "P265_CAP_INVALID"), (["--max-requests", "-1"], "P265_CAP_INVALID"), (["--max-requests", "1.5"], "P265_CAP_INVALID"),
                   (["--max-usd", "-0.1"], "P265_CAP_INVALID")):
    for dr in (["--dry-run"], []):
        r = run_tool(dr + args, fake=world_fake(), base=base, pool=pool)
        if r.rc != 2 or line not in r.out or r.log:
            bad.append("%s %s phải thoát 2 với '%s' và 0 request (rc=%s, request=%d)" % (dr, args, line, r.rc, len(r.log)))
r = run_tool(["--dry-run", "--category", "photography"], fake=world_fake(), base=base, pool=pool)
if r.rc != 2 or "P265_CATEGORY_UNSUPPORTED" not in r.out or r.log:
    bad.append("hạng mục khác makeup phải thoát 2 P265_CATEGORY_UNSUPPORTED")
done(bad, "kế hoạch 6 truy vấn, trần 18 lượt / 1,00 USD / 0,040 mỗi lượt, ước tối đa 0,720; trần sai bị từ chối")
