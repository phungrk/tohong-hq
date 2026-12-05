#!/usr/bin/env python3
"""Tiêu chí 6: gộp trùng. (A) So với vendor cũ (mọi hạng mục, mọi thư mục dữ liệu): trùng place_id; hoặc cùng SĐT chuẩn hoá (+84/84/0, bỏ ký tự) VÀ tên giống; hoặc địa chỉ giống (hàm chuẩn, kể cả hẻm) VÀ tên giống -> lớp
trung_vendor_cu, KHÔNG thêm. Cùng SĐT nhưng tên khác, SĐT trùng 2 vendor cũ trở lên, hoặc chỉ tên giống mà địa chỉ khác -> nghi_trung_vendor_cu, KHÔNG thêm, liệt kê cho Capu. Vendor cũ chưa có place_id mà bị trùng
bằng SĐT hoặc địa chỉ+tên -> đề xuất nhận lại place_id (danh sách de_xuat_nhan_lai_place_id, KHÔNG ghi đâu). (B) Giữa ghim mới: cùng địa chỉ giống VÀ (cùng SĐT HOẶC tên giống) -> MỘT doanh nghiệp, gộp, giữ ghim nhiều đánh giá
hơn (hoà: place_id nhỏ hơn); cùng địa chỉ mà khác SĐT và tên khác -> nghi_trung_moi, cả hai KHÔNG thêm; tên giống nhưng địa chỉ khác (chi nhánh chuỗi) -> giữ RIÊNG từng chi nhánh, tối đa 3 chi nhánh mỗi chuỗi vào
(đánh giá giảm dần, place_id tăng dần), phần dư vào chi_nhanh_du; cùng SĐT mà tên và địa chỉ đều khác -> không gộp. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []
r, base, pool = std_discover()
res, rep = classes_of(r) or {}, r.public() or {}
for w in world():
    pid = w["p"]["id"]
    row = res.get(pid, {})
    if row.get("class") != w["cls"]: bad.append("%s: lớp %s, cần %s" % (pid, row.get("class"), w["cls"]))
    if w.get("ev") and row.get("evidence") != w["ev"]: bad.append("%s: evidence %s, cần %s" % (pid, row.get("evidence"), w["ev"]))
    if w.get("old") and row.get("vendor_id") != w["old"]: bad.append("%s: vendor_id %s, cần %s" % (pid, row.get("vendor_id"), w["old"]))
    if w.get("into") and row.get("into") != w["into"]: bad.append("%s: into %s, cần %s" % (pid, row.get("into"), w["into"]))
cl = rep.get("classes") or {}
if cl != WORLD_CLASSES: bad.append("classes sai: %s, cần %s" % (cl, WORLD_CLASSES))
if sorted((x.get("vendor_id"), x.get("place_id")) for x in rep.get("de_xuat_nhan_lai_place_id") or []) != [("old_2", "P_D2"), ("old_3", "P_D3")]:
    bad.append("de_xuat_nhan_lai_place_id phải đúng [(old_2,P_D2),(old_3,P_D3)] (vendor cũ chưa place_id bị trùng; old_1 và old_7 đã có place_id thì không): %s" % rep.get("de_xuat_nhan_lai_place_id"))
if sorted(x.get("place_id") for x in rep.get("nghi_trung_vendor_cu") or []) != ["P_D4", "P_D5", "P_D6"]: bad.append("nghi_trung_vendor_cu sai: %s" % rep.get("nghi_trung_vendor_cu"))
if sorted(rep.get("nghi_trung_moi_place_ids") or []) != ["P_M2a", "P_M2b"]: bad.append("nghi_trung_moi_place_ids sai: %s" % rep.get("nghi_trung_moi_place_ids"))
if sorted(rep.get("chi_nhanh_du_place_ids") or []) != ["P_C4", "P_C5"]: bad.append("chi_nhanh_du_place_ids sai: %s" % rep.get("chi_nhanh_du_place_ids"))
if sorted(rep.get("du_dieu_kien_place_ids") or []) != sorted(["P_M1a", "P_M3a", "P_G_YES", "P_G_UNS", "P_G_503", "P_C1", "P_C2", "P_C3"]): bad.append("du_dieu_kien_place_ids sai: %s" % rep.get("du_dieu_kien_place_ids"))
g = " ".join(q["body"]["contents"][0]["parts"][0]["text"] for q in r.gemini())
for nm in ("Trâm Makeup", "Sen Make Up", "Hoa Mai Makeup", "Cô Hoa Bridal", "Minh Châu Bridal Makeup", "Lan Anh Makeup Artist"):
    if 'tên="%s"' % nm in g: bad.append("%s bị gộp/loại/nghi trùng ở bước dedup nhưng vẫn tốn một lượt Gemini" % nm)

# phụ: cùng SĐT, tên và địa chỉ đều khác, cả hai không trùng vendor cũ -> giữ cả hai; hẻm: dạng hẻm của Google trùng địa chỉ ghim kia -> gộp nếu tên giống
f = {"queries": {Q[(KW[0], "Quận 5")]: [[
    place("S1", "An Nhiên Makeup", A("1 An Dương Vương", "Phường 1, Quận 5"), nat="0966 000 001"),
    place("S2", "Bảo Châu Bridal", A("2 Trần Hưng Đạo", "Phường 2, Quận 5"), nat="0966000001"),
    place("H1", "Thảo Vy Makeup", "Lý Thái Tổ/12/3 Hẻm 12, Phường 9, Quận 10" + HCM),
    place("H2", "Thảo Vy Makeup Studio", "3 Hẻm 12 Lý Thái Tổ, Phường 9, Quận 10" + HCM, reviews=99)]]},
    "gemini": {"default": {"label": "yes", "reason": "ok", "evidence": "tên"}}}
r, _, _ = std_discover(fake=f)
res = classes_of(r) or {}
if (res.get("S1", {}).get("class"), res.get("S2", {}).get("class")) != ("du_dieu_kien", "du_dieu_kien"): bad.append("cùng SĐT nhưng tên và địa chỉ khác phải giữ cả hai: %s" % [res.get(x, {}).get("class") for x in ("S1", "S2")])
if (res.get("H2", {}).get("class"), res.get("H1", {}).get("class"), res.get("H1", {}).get("into")) != ("du_dieu_kien", "gop_trung_moi", "H2"): bad.append("địa chỉ hẻm hai cách viết + tên giống phải gộp, giữ ghim nhiều đánh giá hơn: %s" % {k: res.get(k, {}).get("class") for k in ("H1", "H2")})
done(bad, "dedup đúng với vendor cũ (place_id, SĐT, địa chỉ+tên, nghi ngờ), đề xuất nhận lại place_id là danh sách riêng, gộp hai ghim một doanh nghiệp, chuỗi giữ riêng tối đa 3 chi nhánh")
