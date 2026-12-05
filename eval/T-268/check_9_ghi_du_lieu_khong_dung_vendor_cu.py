#!/usr/bin/env python3
"""Tiêu chí 9: ghi dữ liệu. discover (kể cả --dry-run, dừng giữa chừng, lỗi) KHÔNG ghi gì ngoài --out và --usage-root. add chỉ nối thêm bản ghi vào <base>/makeup/vendors.json (khoá `vendors`; khoá khác của file y nguyên),
bản ghi cũ y nguyên từng khoá và thứ tự, bản mới nối cuối theo (đánh giá giảm dần, place_id tăng dần); mọi file khác dưới --base và --pool y nguyên; chạy add lần hai trên cùng run không thêm bản nào. Hạng mục khác
--category makeup thoát 2. --out nằm trong cây git thoát 2 trước mọi request. add không có run-dir hợp lệ thoát 2. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o, copy
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []

base, pool = write_world()
h0 = tree_hash(base, pool)
r = run_tool("discover", ["--dry-run"], base=base, pool=pool, fake=world_fake())
if tree_hash(base, pool) != h0: bad.append("dry-run đổi dữ liệu")
r, _, _ = std_discover(base=base, pool=pool)
if tree_hash(base, pool) != h0: bad.append("discover thật đổi base/pool")
r2 = run_tool("discover", ["--max-usd-google", "0.40"], base=base, pool=pool, fake=world_fake())
if tree_hash(base, pool) != h0: bad.append("discover dừng giữa chừng đổi base/pool")
f = world_fake(); f["http_error"] = {"at": 3, "code": 500, "persist": True}
r3 = run_tool("discover", [], base=base, pool=pool, fake=f)
if tree_hash(base, pool) != h0 or r3.rc != 1 or "P268_STOP http_500" not in r3.out: bad.append("discover lỗi 500 phải thoát 1, P268_STOP http_500, không đổi dữ liệu (rc=%s)" % r3.rc)

# --out trong cây git (dấu .git tự tạo, không chạy git)
root = tmp(); os.makedirs(os.path.join(root, "repo", ".git"))
r = run_tool("discover", [], base=base, pool=pool, fake=world_fake(), outdir=os.path.join(root, "repo", "sub", "out"))
if r.rc != 2 or "P268_OUT_IN_GIT" not in r.out or r.log: bad.append("--out trong cây git phải thoát 2 + P268_OUT_IN_GIT + 0 request (rc=%s, %d request)" % (r.rc, len(r.log)))
r = run_tool("discover", ["--category", "wedding_attire"], base=base, pool=pool, fake=world_fake())
if r.rc != 2 or "P268_CATEGORY_UNSUPPORTED" not in r.out or r.log: bad.append("hạng mục khác phải thoát 2 + P268_CATEGORY_UNSUPPORTED")
ar = run_tool("add", [], base=base, pool=pool, fake=world_fake(), outdir=os.path.join(tmp(), "khongco"))
if ar.rc != 2 or ar.log or tree_hash(base, pool) != h0: bad.append("add không có run-dir hợp lệ phải thoát 2, 0 request, không ghi (rc=%s)" % ar.rc)

# add
before = {f: json.load(open(os.path.join(base, f, "vendors.json"), encoding="utf-8")) for f in ("makeup", "ceremony")}
others = tree_hash(os.path.join(base, "ceremony"), pool)
dr, base, pool = std_discover(base=base, pool=pool)
ar = run_tool("add", [], base=base, pool=pool, fake=world_fake(), outdir=dr.outdir, usage=dr.usage, root=dr.root)
after = {f: json.load(open(os.path.join(base, f, "vendors.json"), encoding="utf-8")) for f in ("makeup", "ceremony")}
if tree_hash(os.path.join(base, "ceremony"), pool) != others: bad.append("add đổi file ngoài makeup/vendors.json (thư mục ceremony hoặc pool)")
mk0, mk1 = before["makeup"], after["makeup"]
if {k: v for k, v in mk1.items() if k != "vendors"} != {k: v for k, v in mk0.items() if k != "vendors"}: bad.append("khoá ngoài `vendors` của makeup/vendors.json đổi")
n0 = len(mk0["vendors"])
if mk1["vendors"][:n0] != mk0["vendors"]: bad.append("bản ghi cũ bị đổi hoặc đổi thứ tự")
newv = mk1["vendors"][n0:]
if len(newv) != 8 or not all(v["id"].startswith("google_places_") for v in newv): bad.append("phải nối đúng 8 bản ghi mới: %d" % len(newv))
order = [next(e["place_id"] for e in v["enrichment_log"] if e["source"] == "google_maps") for v in newv]
if order != ["P_G_YES", "P_C1", "P_C2", "P_M1a", "P_C3", "P_G_UNS", "P_M3a", "P_G_503"]: bad.append("thứ tự nối phải (đánh giá giảm dần, place_id tăng dần): %s" % order)
if after["ceremony"] != before["ceremony"]: bad.append("hạng mục khác bị đổi")
if "P268_ADDED n=8" not in ar.out: bad.append("thiếu dòng P268_ADDED n=8")
ar2 = run_tool("add", [], base=base, pool=pool, fake=world_fake(), outdir=dr.outdir, usage=dr.usage, root=dr.root)
if len(load_vendors(base)) != n0 + 8 or "P268_ADDED n=0" not in ar2.out or [q for q in ar2.log if "places.googleapis.com" in q["url"]]: bad.append("add lần hai phải thêm 0, không gọi Google: %s" % ar2.out[-200:])
done(bad, "discover không ghi vào dữ liệu; add chỉ nối vào makeup/vendors.json, bản cũ và file khác y nguyên, idempotent; hạng mục khác/--out trong git/thiếu run bị từ chối sớm")
