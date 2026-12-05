#!/usr/bin/env python3
"""Tiêu chí 16: kết quả không phụ thuộc chỗ cắt lô. Danh sách được phép thêm (kể cả giới hạn 3 chi nhánh mỗi chuỗi) chốt MỘT LẦN ở discover; `add` chỉ chọn theo (đánh giá giảm dần, place_id tăng dần) từ danh sách đó và không
cắt chuỗi lần nữa. Dedup lại ở `add` bỏ qua bản ghi google_places của CHÍNH lần discover đó khi xét SĐT/địa chỉ/tên (chỉ trùng khi cùng place_id), nên `add --limit 2` lặp lại tới hết ra đúng tập như một lần `add`
(chuỗi vẫn đúng 3 chi nhánh dù C1 ở lô trước, C2 C3 ở lô sau); dòng `google_places` ghi `run_id` = id của lần discover. Bản ghi google_places của lần discover KHÁC thì là vendor cũ bình thường (dedup đầy đủ).
Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []


def pids(base):
    return sorted(next(e["place_id"] for e in v["enrichment_log"] if e["source"] == "google_maps") for v in load_vendors(base) if v["id"].startswith("google_places_"))


dr1, ar1, base1, pool1, _ = std_add()
whole = pids(base1)
if whole != sorted(["P_G_YES", "P_C1", "P_C2", "P_M1a", "P_C3", "P_G_UNS", "P_M3a", "P_G_503"]): bad.append("một lần add: tập sai %s" % whole)
root = tmp()
dr, base, pool = std_discover(root=root)
steps = []
for i in range(6):
    ar = run_tool("add", ["--limit", "2"], fake=world_fake(), base=base, pool=pool, outdir=dr.outdir, usage=dr.usage, root=root)
    steps.append(ar.out.count("P268_ADDED n=2"))
    if "P268_ADDED n=0" in ar.out: break
if pids(base) != whole: bad.append("add --limit 2 lặp lại: tập %s khác một lần add %s" % (pids(base), whole))
if "P_C3" not in pids(base): bad.append("C3 (cùng SĐT chuỗi với C1, C2 đã thêm ở lô trước) phải vẫn được thêm")
vs = [v for v in load_vendors(base) if v["id"].startswith("google_places_")]
if any(next(e for e in v["enrichment_log"] if e["source"] == "google_places").get("run_id") != (dr.public() or {}).get("run_id") for v in vs): bad.append("run_id trong dòng google_places phải là id của lần discover")
if sum(1 for p in pids(base) if p.startswith("P_C")) != 3: bad.append("chuỗi phải đúng 3 chi nhánh")
# lần discover khác: bản ghi google_places cũ là vendor bình thường -> ghim cùng place_id/SĐT/địa chỉ+tên không được thêm lần nữa
dr2, _, _ = std_discover(base=base, pool=pool, root=root, usage=dr.usage, outdir=os.path.join(root, "out2"))
c2 = classes_of(dr2) or {}
if c2.get("P_G_YES", {}).get("class") != "trung_vendor_cu": bad.append("discover lần sau: ghim đã được thêm ở lần trước phải là trung_vendor_cu, có %s" % c2.get("P_G_YES", {}).get("class"))
done(bad, "danh sách + giới hạn chuỗi chốt ở discover; add theo lô ra cùng tập một lần; discover sau coi bản ghi google_places cũ là vendor cũ")
