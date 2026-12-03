#!/usr/bin/env python3
"""Tiêu chí 5: mỗi kết quả vào đúng MỘT trong năm lớp (cu_co_place_id / cu_chua_place_id / cu_sdt_ten_khac / moi / nhieu) theo thứ tự bằng chứng place_id -> SĐT chuẩn hoá (+84, dấu cách/chấm)
-> địa chỉ + tên giống. "Tên giống" = so lõi tên sau khi bỏ từ hạng mục/từ chung, không phụ thuộc thứ tự từ ("Make up Thư Ngô" = "Thư Ngô Make Up"; "Lan Makeup" != "Mai Makeup").
Tên giống một mình KHÔNG đủ; SĐT dùng chung nhiều vendor thì bỏ; SĐT đúng một vendor mà tên khác (và địa chỉ không khớp) thành lớp cu_sdt_ten_khac kèm vendor_id, KHÔNG vào moi.
Vendor cũ ở hạng mục khác vẫn nhận; place_id lệch được đếm; scope lỗi thì thoát 2. Thế giới chuẩn 23 kết quả viết tay (_lib265.world_results). Offline. Thoát 0 = đạt."""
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
CL = ("cu_co_place_id", "cu_chua_place_id", "cu_sdt_ten_khac", "moi", "nhieu")
want_cls = {c: sum(1 for v in exp.values() if v[0] == c) for c in CL}
if rep["classes"] != want_cls: bad.append("classes sai: %s, cần %s" % (rep["classes"], want_cls))
if sum(rep["classes"].values()) != rep["unique_results"]: bad.append("tổng năm lớp phải bằng unique_results")
if rep["evidence"] != {"place_id": 2, "phone": 3, "address_name": 3}: bad.append("evidence sai: %s (cần place_id 2, phone 3, address_name 3)" % rep["evidence"])
want_rec = sorted([{"vendor_id": v, "place_id": p, "evidence": e} for p, v, e in (("P_V2", "old_v2", "phone"), ("P_V3", "old_v3", "address_name"), ("P_V4", "old_v4", "address_name"),
                   ("P_V5", "old_v5", "phone"), ("P_V11", "old_v11", "address_name"))], key=lambda x: x["place_id"])
if sorted(rep["recovered"], key=lambda x: x["place_id"]) != want_rec: bad.append("recovered sai: %s" % rep["recovered"])
if rep["phone_only"] != [{"vendor_id": "old_v8", "place_id": "P_V8"}]: bad.append("phone_only sai: %s" % rep["phone_only"])
if sorted(rep["new_place_ids"]) != sorted(p for p, v in exp.items() if v[0] == "moi"): bad.append("new_place_ids sai (P_V8 không được ở đây): %s" % rep["new_place_ids"])
for k, v in (("place_id_lech", 1), ("phone_ambiguous", 1), ("moi_ten_giong_vendor_cu", 3),
             ("pool_makeup_total", 11), ("pool_makeup_with_place_id_total", 4), ("pool_makeup_with_place_id_seen", 3), ("pool_makeup_without_place_id_total", 7),
             ("pool_makeup_recovered", 4), ("pool_other_category_recovered", 1),
             ("in_scope_without_place_id_total", 5), ("in_scope_recovered", 3), ("in_scope_recovered_ids", ["old_v2", "old_v3", "old_v4"]), ("in_scope_phone_only_ids", ["old_v8"]),
             ("control_total", 3), ("control_seen_ids", ["old_v1", "old_v12"]), ("control_missing_ids", ["old_v9"])):
    if rep.get(k) != v: bad.append("%s = %s, cần %s" % (k, rep.get(k), v))

base, pool = write_world()
P = place
def one(res, old=None, scope=None):
    b, p = (base, pool) if old is None else write_world(old=old, scope=scope or EMPTY_SCOPE)
    return run_tool([], fake={"queries": {QUERIES[0]: [res]}}, base=b, pool=p).public()
a = one([P("PID_A", "Tên Khác Hẳn", "999 Đường Lạ, Phường 1, Quận 3" + HCM, nat="0901234567")])
if not a or a["classes"]["cu_co_place_id"] != 1 or a["evidence"] != {"place_id": 1, "phone": 0, "address_name": 0} or a["recovered"] or a["phone_only"]:
    bad.append("place_id phải thắng SĐT: %s" % (a and (a["classes"], a["evidence"], a["recovered"])))
b = one([P("P_X", "Mai Phương Make Up Studio", "1 Lê Văn Sỹ, Phường 13, Quận 3" + HCM, nat="0933222111")])
if not b or b["recovered"] != [{"vendor_id": "old_v6", "place_id": "P_X", "evidence": "address_name"}] or b["phone_ambiguous"] != 1:
    bad.append("SĐT chung phải rơi xuống địa chỉ+tên: %s" % (b and (b["recovered"], b["phone_ambiguous"])))
c = one([P("P_Y", "Hạ Vy Makeup Studio", "77 Đường Hoàn Toàn Khác, Phường 2, Quận 10" + HCM)])
if not c or c["classes"]["moi"] != 1 or c["moi_ten_giong_vendor_cu"] != 1 or c["recovered"]:
    bad.append("tên giống một mình không được nhận: %s" % (c and (c["classes"], c["recovered"])))
d = one([P("P_Z", "Hồng Nhung Bridal", "99 Đường Khác, Phường 1, Quận 10" + HCM, intl="+84901234567")])
if not d or [x["evidence"] for x in d["recovered"]] != ["phone"]: bad.append("SĐT +84 liền phải chuẩn hoá khớp 0901234567: %s" % (d and d["recovered"]))

# so tên sau khi bỏ từ hạng mục, không phụ thuộc thứ tự từ (hai chiều); đối chứng Lan/Mai
NA = " Đường Xa, Phường 1, Quận 5" + HCM
old = [("makeup", vend("n1", "Make up Thư Ngô", "1" + NA, phone="0911000001"), "makeup"),
       ("makeup", vend("n2", "Makeup mimi", "2" + NA, phone="0911000002"), "makeup"),
       ("makeup", vend("n3", "Lan Makeup", "3" + NA, phone="0911000003"), "makeup"),
       ("makeup", vend("n4", "Makeup Hoa Hồng", "10 Nguyễn Du, Phường 1, Quận 1" + HCM), "makeup"),
       ("makeup", vend("n5", "Nina Nguyen Makeup", "5" + NA, phone="0911000005"), "makeup"),
       ("makeup", vend("n6", "Thu Hà Bridal Studio", "6" + NA, phone="0911000006"), "makeup")]
res = [P("R1", "Thư Ngô Make Up", "91 Phố Khác, Phường 2, Quận 3" + HCM, nat="0911 000 001"),
       P("R2", "Mimi Makeup", "92 Phố Khác, Phường 2, Quận 3" + HCM, nat="0911 000 002"),
       P("R3", "Mai Makeup", "93 Phố Khác, Phường 2, Quận 3" + HCM, nat="0911 000 003"),
       P("R4", "Hoa Hồng Make Up Studio", "10 Nguyễn Du, Phường Bến Nghé, Thành phố Hồ Chí Minh"),
       P("R5", "MiMi Makeup Store", "94 Phố Khác, Phường 2, Quận 3" + HCM, nat="0911 000 005"),     # SĐT của n5 nhưng tên "mimi" khác "nina nguyen"
       P("R6", "Studio Thu Hà", "95 Phố Khác, Phường 2, Quận 3" + HCM, nat="0911 000 006")]          # bỏ "bridal"/"studio" còn "thu ha": giống
e = one(res, old=old)
if not e: fail("không có báo cáo ca tên")
got = {x["place_id"]: (x["vendor_id"], x["evidence"]) for x in e["recovered"]}
want = {"R1": ("n1", "phone"), "R2": ("n2", "phone"), "R4": ("n4", "address_name"), "R6": ("n6", "phone")}
if got != want: bad.append("so tên bỏ từ hạng mục/không phụ thuộc thứ tự: có %s, cần %s" % (got, want))
if sorted((x["vendor_id"], x["place_id"]) for x in e["phone_only"]) != [("n3", "R3"), ("n5", "R5")]: bad.append("phone_only sai (Lan != Mai, nina nguyen != mimi): %s" % e["phone_only"])
if e["classes"]["moi"] != 0: bad.append("ca tên: không kết quả nào được rơi vào moi: %s" % e["classes"])

# scope lỗi: id không có trong pool, hoặc id "chưa place_id" thực ra đã có place_id, hoặc "mẫu kiểm" thực ra chưa có place_id
for tag, sc in (("id lạ", {"in_scope_without_place_id": ["khong_co"], "control": []}),
                ("chưa-place_id nhưng có", {"in_scope_without_place_id": ["old_v1"], "control": []}),
                ("mẫu kiểm không có place_id", {"in_scope_without_place_id": [], "control": ["old_v2"]})):
    b2, p2 = write_world(scope=sc)
    rr = run_tool(["--dry-run"], fake=world_fake(), base=b2, pool=p2)
    if rr.rc != 2 or "P265_SCOPE_INVALID" not in rr.out or rr.log: bad.append("scope %s phải thoát 2 P265_SCOPE_INVALID (rc=%s)" % (tag, rr.rc))
done(bad, "năm lớp đúng thứ tự place_id -> SĐT -> địa chỉ+tên trên 23 kết quả, tên so sau khi bỏ từ hạng mục và không phụ thuộc thứ tự, SĐT-tên-khác thành lớp riêng có vendor_id, phạm vi tách khỏi toàn pool")
