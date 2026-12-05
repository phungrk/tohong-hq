#!/usr/bin/env python3
"""adv-03 (Code Gate T-270, tầng 3). Gộp trùng qua HAI lần discover (spec H6, H8: bản ghi google_places của lần discover khác là vendor cũ).
Lần 1: discover + add hết (thế giới chuẩn của eval T-268). Lần 2 (run khác, cùng sổ, dữ liệu sau lần 1) Google trả thêm:
  - P_M1b "Trâm Makeup" (lần 1 bị gộp vào P_M1a cùng địa chỉ, cùng SĐT) nay đứng một mình;
  - P_C6 chi nhánh thứ 6 của chuỗi "Trang Beauty…" (địa chỉ khác, cùng đường dây chung) -> chuỗi đã đủ 3 ở lần 1;
  - P_NEWPH doanh nghiệp khác hẳn dùng đường dây chung của chuỗi (tên, địa chỉ khác);
  - lại toàn bộ ghim lần 1 (place_id đã có).
Đạt: sau lần 2 không place_id nào ở hai vendor, P_M1b và P_C6 không được thêm, chuỗi vẫn tối đa 3 chi nhánh, không vendor google_places nào
trùng (địa chỉ giống + tên giống) với vendor google_places khác. P_NEWPH: spec H6.3 (SĐT trùng >= 2 vendor cũ) -> không thêm. Offline."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "T-268"))
from _lib268 import tmp, std_discover, run_tool, world_fake, place, A, Q, KW, load_vendors, CHAIN_PHONE, vid  # noqa: E402

bad = []
root = tmp()
dr, base, pool = std_discover(root=root, env_extra={"GITHUB_RUN_ID": "5101"})
ar = run_tool("add", ["--limit", "100"], fake=world_fake(), base=base, pool=pool, outdir=dr.outdir, usage=dr.usage, root=root, env_extra={"GITHUB_RUN_ID": "5102"})
v1 = [v for v in load_vendors(base) if v.get("source") == "google_places"]
if ar.rc != 0 or not v1:
    print("FAIL tiền đề: add lần 1 rc=%s, %d vendor" % (ar.rc, len(v1))); sys.exit(1)

fake = world_fake()
W = {p["id"]: p for pages in fake["queries"].values() for pg in pages for p in pg}
extra = [W["P_M1b"],
         place("P_C6", "Trang Beauty Nail, Nối Mi, Gội Đầu, Makeup", A("106 Đường Chuỗi", "Phường 6, Thủ Đức"), nat=CHAIN_PHONE, reviews=60),
         place("P_NEWPH", "Phòng Vé Máy Bay Sao Việt", A("500 Cách Mạng Tháng Tám", "Phường 10, Quận 3"), nat=CHAIN_PHONE, reviews=30)]
fake2 = json.loads(json.dumps(fake))
fake2["queries"][Q[(KW[1], "Quận 7")]] = [extra]
out2 = os.path.join(root, "out2")
dr2 = run_tool("discover", [], fake=fake2, base=base, pool=pool, outdir=out2, usage=dr.usage, root=root, env_extra={"GITHUB_RUN_ID": "5103"})
ar2 = run_tool("add", ["--limit", "100"], fake=fake2, base=base, pool=pool, outdir=out2, usage=dr.usage, root=root, env_extra={"GITHUB_RUN_ID": "5104"})
if dr2.rc != 0 or ar2.rc != 0:
    bad.append("lần 2 rc discover=%s add=%s" % (dr2.rc, ar2.rc))
allv = load_vendors(base)
gp = [v for v in allv if v.get("source") == "google_places"]
pids = {}
for v in allv:
    for e in v.get("enrichment_log") or []:
        if e.get("source") == "google_maps" and e.get("place_id"):
            pids.setdefault(e["place_id"], set()).add(v["id"])
dup = {p: s for p, s in pids.items() if len(s) > 1}
if dup:
    bad.append("place_id ở nhiều vendor: %s" % dup)
ids = {v["id"] for v in gp}
for p in ("P_M1b", "P_C6", "P_NEWPH"):
    if vid(p) in ids:
        bad.append("%s được thêm ở lần 2" % p)
chain = [v for v in gp if v["name"].startswith("Trang Beauty")]
if len(chain) > 3:
    bad.append("chuỗi có %d chi nhánh (> 3)" % len(chain))
if len(ids) != len(gp):
    bad.append("id google_places trùng")
new2 = len(gp) - len(v1)
if new2 != 0:
    bad.append("lần 2 thêm %d vendor (kỳ vọng 0)" % new2)
if bad:
    print("FAIL %d vi phạm: %s" % (len(bad), " | ".join(bad)))
    sys.exit(1)
print("PASS hai lần discover: không place_id dùng chung, ghim bị gộp/chi nhánh dư/SĐT dùng chung không lọt ở lần 2 (lần 1 %d vendor, lần 2 +0)" % len(v1))
