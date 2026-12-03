#!/usr/bin/env python3
"""Tiêu chí 3: trần chặn TRƯỚC khi gửi: --max-requests, --max-usd (lượt thứ k chỉ gửi khi k x 0,040 <= trần); lỗi HTTP (403/429) dừng ngay, không thử lại, thân lỗi không in ra;
dừng giữa chừng vẫn ghi báo cáo phần đã có kèm stopped_by. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib265 import *

bad = []
base, pool = write_world()


def go(args, fake=None):
    return run_tool(args, fake=fake or world_fake(), base=base, pool=pool)


def chk(tag, r, n, stop, rc, stopline):
    rep = r.public()
    if len(r.log) != n: bad.append("%s: gửi %d request, cần %d" % (tag, len(r.log), n))
    if r.rc != rc: bad.append("%s: thoát %s, cần %s" % (tag, r.rc, rc))
    if stopline and stopline not in r.out.splitlines(): bad.append("%s: thiếu dòng '%s'" % (tag, stopline))
    if not stopline and any(l.startswith("P265_STOP") for l in r.out.splitlines()): bad.append("%s: không được có P265_STOP" % tag)
    if rep is None: bad.append("%s: không ghi public/report.json" % tag); return
    if rep.get("requests") != n or rep.get("stopped_by") != stop or abs(rep.get("usd_estimated", -1) - round(n * UNIT, 3)) > 1e-9:
        bad.append("%s: báo cáo requests/stopped_by/usd = %s/%s/%s, cần %d/%s/%s" % (tag, rep.get("requests"), rep.get("stopped_by"), rep.get("usd_estimated"), n, stop, round(n * UNIT, 3)))


chk("max-requests 4", go(["--max-requests", "4"]), 4, "requests", 0, "P265_STOP requests")
chk("max-usd 0.10", go(["--max-usd", "0.10"]), 2, "usd", 0, "P265_STOP usd")
chk("max-usd 0.08 (biên)", go(["--max-usd", "0.08"]), 2, "usd", 0, "P265_STOP usd")
chk("max-requests 0", go(["--max-requests", "0"]), 0, "requests", 0, "P265_STOP requests")
chk("đủ trần, không chạm", go(["--max-requests", "10"]), 10, None, 0, None)
for code, at in ((429, 3), (403, 1)):
    f = world_fake(); f["http_error"] = {"at": at, "code": code}
    r = go([], fake=f)
    chk("HTTP %d ở lượt %d" % (code, at), r, at, "http_%d" % code, 1, "P265_STOP http_%d" % code)
    if "SENTINEL-HTTP-BODY-T265" in r.out: bad.append("HTTP %d: thân lỗi bị in ra" % code)
    if r.public() and at == 1 and r.public().get("unique_results") != 0: bad.append("HTTP 403 ở lượt đầu: unique_results phải 0")
done(bad, "trần lượt/USD chặn trước khi gửi, lỗi HTTP dừng không thử lại và không in thân lỗi, báo cáo dở dang vẫn ghi")
