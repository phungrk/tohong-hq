#!/usr/bin/env python3
"""Đối kháng T-266 (spec T-265 Hành vi 3, 5, 7): không đếm trùng, mẫu số đúng.
- Một place_id xuất hiện ở 3 truy vấn và ở cả trang 1/trang 2 -> tính một lần ở unique_results/classes/recovered/mẫu.
- Một vendor trong phạm vi nhận lại qua HAI place_id (SĐT quốc gia và quốc tế) -> recovered có 2 dòng nhưng in_scope_recovered = 1, pool_makeup_recovered đếm vendor.
- Mẫu kiểm chỉ thấy dưới dạng NHIỄU (đóng cửa) vẫn vào control_seen_ids; mẫu kiểm khớp SĐT với place_id khác -> không 'seen', place_id_lech = 1.
- tổng classes = unique_results; samples không trùng place_id. Số kỳ vọng viết tay. Offline, Google giả."""
import os, sys, csv
ADV = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ADV, "..", "T-265"))
from _lib265 import *  # noqa: F401,F403

P = place
R1 = P("P_A2", "Hồng Nhung Makeup", "99 Đường Khác, Phường 1, Quận 10" + HCM, nat="0901 234 567")
R2 = P("P_A3", "Hồng Nhung Bridal Studio", "100 Đường Khác, Phường 1, Quận 10" + HCM, intl="+84 901 234 567")
R3 = P("P_K1", "Kim Ngọc Makeup", "Lý Thái Tổ/449/3 Hẻm 449, Phường 9, Quận 10" + HCM)
R4 = P("PID_A", "Lan Anh Makeup", "7 Nguyễn Đình Chiểu, Phường 6, Quận 3" + HCM, status="CLOSED_PERMANENTLY")
R5 = P("PID_Z9", "Diễm Quyên Makeup", "61 Đường Khác, Phường 8, Quận 3" + HCM, nat="0944 555 666")
R6 = P("P_M1", "Aurora Makeup", ADDR3 % "11 Võ Văn Tần")
k1, k2 = KW
fake = {"queries": {
    Q[(k1, "Quận 3")]: [[R1, R3, R6], [R3, R6, R4]],
    Q[(k1, "Quận 10")]: [[R1, R6]],
    Q[(k1, "Phú Nhuận")]: [[R6, R3]],
    Q[(k2, "Quận 3")]: [[R6], [R1, R2, R5]],
    Q[(k2, "Quận 10")]: [[R6]],
    Q[(k2, "Phú Nhuận")]: [[R3, R6]],
}}
base, pool = write_world()
r = run_tool([], fake=fake, base=base, pool=pool)
rep = r.public()
bad = []
if not rep:
    fail("không có report.json (rc=%s): %s" % (r.rc, r.out[-300:]))
exp = {
    "requests": 8, "unique_results": 6,
    "classes": {"cu_co_place_id": 1, "cu_chua_place_id": 3, "cu_sdt_ten_khac": 0, "moi": 1, "nhieu": 1},
    "noise_old_match": 1, "evidence": {"place_id": 0, "phone": 3, "address_name": 1}, "place_id_lech": 1,
    "in_scope_without_place_id_total": 5, "in_scope_recovered": 2, "in_scope_recovered_ids": ["old_v2", "old_v3"], "in_scope_phone_only_ids": [],
    "control_total": 3, "control_seen_ids": ["old_v1"], "control_missing_ids": ["old_v12", "old_v9"],
    "pool_makeup_with_place_id_seen": 1, "pool_makeup_recovered": 2, "pool_other_category_recovered": 0,
    "new_place_ids": ["P_M1"],
}
for k, v in exp.items():
    if rep.get(k) != v:
        bad.append("%s=%r (kỳ vọng %r)" % (k, rep.get(k), v))
if len(rep.get("recovered", [])) != 3 or sorted(x["place_id"] for x in rep.get("recovered", [])) != ["P_A2", "P_A3", "P_K1"]:
    bad.append("recovered phải có đúng 3 place_id P_A2, P_A3, P_K1: %r" % rep.get("recovered"))
if sum(rep["classes"].values()) != rep["unique_results"]:
    bad.append("tổng classes khác unique_results")
rows = list(csv.DictReader(open(r.private("samples-key.csv"), encoding="utf-8")))
pids = [x["place_id"] for x in rows]
if len(pids) != len(set(pids)) or len(pids) != 6:
    bad.append("samples-key phải có 6 place_id không trùng: %r" % pids)
done(bad, "place_id lặp ở 3 truy vấn/2 trang tính một lần, vendor nhận lại qua 2 place_id tính 1 ở in_scope_recovered, mẫu kiểm chỉ thấy ở nhiễu vẫn 'seen', mẫu không trùng")
