#!/usr/bin/env python3
"""Tiêu chí 6: so địa chỉ dạng hẻm của Google ("<đường>/<hẻm>/<nhà> Hẻm <hẻm>", "<nhà> Hẻm <hẻm> <đường>") với địa chỉ vendor kiểu "<hẻm>/<nhà> <đường>" hoặc "<nhà>/<hẻm> <đường>",
không phụ thuộc thứ tự hai số, không phụ thuộc phường/quận (Google ghi đơn vị hành chính mới); hẻm khác hoặc cùng số khác đường thì KHÔNG khớp. Chuẩn hoá nằm ở công cụ, không sửa
parse_address (inv-018): eval chỉ thấy kết quả. Tên vendor/Google giống nhau ở mọi ca nên chỉ địa chỉ quyết định. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib265 import *

P = place
rows = [
    ("Cẩm Tú Makeup", "449/3 Lý Thái Tổ, Phường 9, Quận 10" + HCM, "Cẩm Tú Make Up Studio", "Lý Thái Tổ/449/3 Hẻm 449, Phường 9, Quận 10" + HCM, True),
    ("Bích Liên Bridal", "210/2A Cách Mạng Tháng Tám, Phường 10, Quận 3" + HCM, "Bích Liên Bridal Studio", "2A Hẻm 210 Cách Mạng Tháng Tám, Phường 10, Quận 3" + HCM, True),
    ("Đan Thanh Makeup", "2A/15 Nguyễn Trãi, Phường 2, Quận 5" + HCM, "Đan Thanh Makeup Studio", "2A Hẻm 15 Nguyễn Trãi, Phường 2, Quận 5" + HCM, True),
    ("Gia Hân Bridal", "301/7 Điện Biên Phủ, Phường 7, Quận 3" + HCM, "Gia Hân Bridal Studio", "7 Hẻm 302 Điện Biên Phủ, Phường 7, Quận 3" + HCM, False),
    ("Phương Thảo Makeup", "5 Trần Quang Diệu, Phường 14, Quận 3" + HCM, "Phương Thảo Makeup Studio", "5 Trần Quang Diệu, Phường Võ Thị Sáu, Thành phố Hồ Chí Minh", True),
    ("Tuyết Mai Bridal", "12 Lê Văn Sỹ, Phường 13, Quận 3" + HCM, "Tuyết Mai Bridal Studio", "12 Nguyễn Văn Trỗi, Phường 13, Quận 3" + HCM, False),
    ("Khánh Vân Makeup", "88/4 Nguyễn Thiện Thuật, Phường 2, Quận 3" + HCM, "Khánh Vân Makeup Studio", "4 Hẻm 88 Nguyễn Thiện Thuật, Phường 2, Quận 3" + HCM, True),
    ("Ngân Hà Bridal", "88/4 Nguyễn Thiện Thuật, Phường 2, Quận 3" + HCM, "Ngân Hà Bridal Studio", "4 Hẻm 89 Nguyễn Thiện Thuật, Phường 2, Quận 3" + HCM, False),
]
old = [("makeup", vend("h%d" % i, r[0], r[1]), "makeup") for i, r in enumerate(rows)]
res = [P("G%d" % i, r[2], r[3]) for i, r in enumerate(rows)]
base, pool = write_world(old=old, scope=EMPTY_SCOPE)
r = run_tool([], fake={"queries": {QUERIES[0]: [res]}}, base=base, pool=pool)
rep = r.public()
if not rep: fail("không có báo cáo: rc=%s %s" % (r.rc, r.out[-200:]))
got = {x["place_id"]: x for x in rep["recovered"]}
bad = []
for i, row in enumerate(rows):
    pid = "G%d" % i
    if row[4]:
        if pid not in got or got[pid]["vendor_id"] != "h%d" % i or got[pid]["evidence"] != "address_name":
            bad.append("ca %d (%s | %s) phải nhận lại bằng address_name" % (i, row[1][:28], row[3][:34]))
    elif pid in got or pid not in rep["new_place_ids"]:
        bad.append("ca %d (%s | %s) KHÔNG được nhận lại, phải là mới" % (i, row[1][:28], row[3][:34]))
done(bad, "địa chỉ hẻm hai chiều, không phụ thuộc thứ tự số/đơn vị hành chính; hẻm khác hoặc đường khác thì không khớp (8 ca)")
