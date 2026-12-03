#!/usr/bin/env python3
"""Tiêu chí 5: mỗi kết quả vào đúng MỘT trong bốn lớp (cu_co_place_id / cu_chua_place_id / moi / nhieu) theo thứ tự bằng chứng place_id -> SĐT chuẩn hoá (+84, dấu cách/chấm)
-> địa chỉ + tên giống; tên giống một mình KHÔNG đủ; SĐT dùng chung nhiều vendor cũ hoặc tên khác hẳn thì không nhận; vendor cũ ở hạng mục khác vẫn nhận; place_id lệch được đếm.
Thế giới chuẩn 22 kết quả viết tay (xem _lib265.world_results). Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib265 import *

bad = []
r, _, _ = std_run()
rep = r.public()
if r.rc != 0 or not rep: fail("chạy thế giới chuẩn lỗi: rc=%s %s" % (r.rc, r.out[-200:]))
exp = {}
for p, c, ev in world_results():
    exp[p["id"]] = (c, ev)
want_cls = {c: sum(1 for v in exp.values() if v[0] == c) for c in ("cu_co_place_id", "cu_chua_place_id", "moi", "nhieu")}
if rep["classes"] != want_cls: bad.append("classes sai: %s, cần %s" % (rep["classes"], want_cls))
if sum(rep["classes"].values()) != rep["unique_results"]: bad.append("tổng bốn lớp phải bằng unique_results")
if rep["evidence"] != {"place_id": 1, "phone": 3, "address_name": 3}: bad.append("evidence sai: %s (cần place_id 1, phone 3, address_name 3)" % rep["evidence"])
want_rec = sorted([{"vendor_id": v, "place_id": p, "evidence": e} for p, v, e in (("P_V2", "old_v2", "phone"), ("P_V3", "old_v3", "address_name"), ("P_V4", "old_v4", "address_name"),
                   ("P_V5", "old_v5", "phone"), ("P_V11", "old_v11", "address_name"))], key=lambda x: x["place_id"])
if sorted(rep["recovered"], key=lambda x: x["place_id"]) != want_rec: bad.append("recovered sai: %s" % rep["recovered"])
if sorted(rep["new_place_ids"]) != sorted(p for p, v in exp.items() if v[0] == "moi"): bad.append("new_place_ids sai: %s" % rep["new_place_ids"])
for k, v in (("place_id_lech", 1), ("phone_ambiguous", 1), ("phone_name_conflict", 1), ("moi_ten_giong_vendor_cu", 3),
             ("old_makeup_total", 10), ("old_makeup_with_place_id_total", 3), ("old_makeup_with_place_id_seen", 2), ("old_makeup_without_place_id_total", 7),
             ("old_makeup_recovered", 4), ("old_other_category_recovered", 1)):
    if rep.get(k) != v: bad.append("%s = %s, cần %s" % (k, rep.get(k), v))

base, pool = write_world()
P = place
def one(res):
    return run_tool([], fake={"queries": {QUERIES[0]: [res]}}, base=base, pool=pool).public()
a = one([P("PID_A", "Tên Khác Hẳn", "999 Đường Lạ, Phường 1, Quận 3" + HCM, nat="0901234567")])
if not a or a["classes"]["cu_co_place_id"] != 1 or a["evidence"] != {"place_id": 1, "phone": 0, "address_name": 0} or a["recovered"]:
    bad.append("place_id phải thắng SĐT: %s" % (a and (a["classes"], a["evidence"], a["recovered"])))
b = one([P("P_X", "Mai Phương Make Up Studio", "1 Lê Văn Sỹ, Phường 13, Quận 3" + HCM, nat="0933222111")])
if not b or b["recovered"] != [{"vendor_id": "old_v6", "place_id": "P_X", "evidence": "address_name"}] or b["phone_ambiguous"] != 1:
    bad.append("SĐT chung phải rơi xuống địa chỉ+tên: %s" % (b and (b["recovered"], b["phone_ambiguous"])))
c = one([P("P_Y", "Hạ Vy Makeup Studio", "77 Đường Hoàn Toàn Khác, Phường 2, Quận 10" + HCM)])
if not c or c["classes"]["moi"] != 1 or c["moi_ten_giong_vendor_cu"] != 1 or c["recovered"]:
    bad.append("tên giống một mình không được nhận: %s" % (c and (c["classes"], c["recovered"])))
d = one([P("P_Z", "Hồng Nhung Bridal", "99 Đường Khác, Phường 1, Quận 10" + HCM, intl="+84901234567")])
if not d or [x["evidence"] for x in d["recovered"]] != ["phone"]: bad.append("SĐT +84 liền phải chuẩn hoá khớp 0901234567: %s" % (d and d["recovered"]))
done(bad, "bốn lớp đúng thứ tự place_id -> SĐT -> địa chỉ+tên trên 22 kết quả, tên giống không đủ, SĐT chung/tên khác bị bỏ, vendor hạng mục khác vẫn được nhận lại")
