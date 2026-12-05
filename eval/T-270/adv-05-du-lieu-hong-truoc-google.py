#!/usr/bin/env python3
"""adv-05 (Code Gate T-270, tầng 3). Dữ liệu nguồn hỏng/ghi dở trước `add`/`discover`: makeup/vendors.json bị cắt giữa chừng, vendors.json của hạng mục
khác hỏng, tệp rỗng. Mong đợi: thoát khác 0 TRƯỚC mọi request Google/Gemini (không tốn tiền), không ghi đè/ghi nối gì vào dữ liệu, stdout/stderr không
chứa nội dung Google (tên, địa chỉ, SĐT của fixture) hay khoá. Đối chứng: dữ liệu lành thì add thêm được vendor. Offline."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "T-268"))
from _lib268 import tmp, std_discover, run_tool, world_fake, tree_hash, SENTINELS, write_world  # noqa: E402

bad = []


def corrupt(base, folder, how):
    p = os.path.join(base, folder, "vendors.json")
    s = open(p, encoding="utf-8").read()
    open(p, "w", encoding="utf-8").write(s[: len(s) // 2] if how == "cut" else "")


for folder, how in (("makeup", "cut"), ("ceremony", "cut"), ("makeup", "empty")):
    root = tmp()
    dr, base, pool = std_discover(root=root)
    corrupt(base, folder, how)
    h0 = tree_hash(base, pool)
    ar = run_tool("add", [], fake=world_fake(), base=base, pool=pool, outdir=dr.outdir, usage=dr.usage, root=root)
    leak = [s for s in SENTINELS if s in ar.out]
    if ar.rc == 0 or ar.log or tree_hash(base, pool) != h0 or leak:
        bad.append("add với %s/vendors.json %s: rc=%s, %d request, dữ liệu đổi=%s, lộ=%s" % (folder, how, ar.rc, len(ar.log), tree_hash(base, pool) != h0, leak[:2]))
    # discover trên dữ liệu hỏng
    root2 = tmp()
    base2, pool2 = write_world(os.path.join(root2, "w"))
    corrupt(base2, folder, how)
    r = run_tool("discover", [], fake=world_fake(), base=base2, pool=pool2, root=root2)
    if r.rc == 0 or r.log:
        bad.append("discover với %s/vendors.json %s: rc=%s, %d request" % (folder, how, r.rc, len(r.log)))

root = tmp()
dr, base, pool = std_discover(root=root)
ar = run_tool("add", [], fake=world_fake(), base=base, pool=pool, outdir=dr.outdir, usage=dr.usage, root=root)
if ar.rc != 0 or "P268_ADDED n=0" in ar.out:
    bad.append("đối chứng: dữ liệu lành mà add không thêm (rc=%s)" % ar.rc)
if bad:
    print("FAIL %d vi phạm: %s" % (len(bad), " | ".join(bad)))
    sys.exit(1)
print("PASS vendors.json cắt dở/rỗng (makeup, hạng mục khác): add và discover thoát khác 0 trước mọi request, không ghi, không lộ nội dung Google")
