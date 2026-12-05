#!/usr/bin/env python3
"""Tiêu chí 3: luật lọc mới cho trang điểm. Loại tự động CHỈ vì: (1) địa chỉ không ở TP.HCM (theo hàm in_province chuẩn: cuối địa chỉ là Hồ Chí Minh, địa chỉ Bình Dương/Bà Rịa-Vũng Tàu cũ vẫn ghi tỉnh cũ thì loại),
(2) businessStatus khác OPERATIONAL (kể cả vắng), (3) dưới 2 đánh giá (vắng = 0; đúng 2 thì qua; cùng ngưỡng INV-029). Thứ tự ưu tiên 1 > 2 > 3. BỎ luật phủ quyết theo loại hình: loại hình Google chỉ là
dữ liệu đưa Gemini quyết (bằng chứng mẫu T-265: 7/9 dòng bị luật cũ loại là thợ trang điểm thật, nên luật cũ loại oan tối thiểu 3/5 dòng sai loại hình và 2/4 dòng ít đánh giá). Dòng dưới 2 đánh giá
KHÔNG vào Gemini, KHÔNG vào dữ liệu, và có danh sách riêng it_danh_gia_place_ids trong báo cáo để Capu quyết riêng. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []
r, base, pool = std_discover()
res, rep = classes_of(r), r.public()
if not res or not rep: fail("thiếu private/results.json hoặc public/report.json")
for pid, want in (("P_HN", "ngoai_pham_vi"), ("P_BD", "ngoai_pham_vi"), ("P_MULTI", "ngoai_pham_vi"), ("P_CLOSED", "trang_thai"), ("P_NOSTATUS", "trang_thai"),
                  ("P_LOW1", "it_danh_gia"), ("P_LOW0", "it_danh_gia")):
    if res.get(pid, {}).get("class") != want: bad.append("%s: lớp %s, cần %s" % (pid, res.get(pid, {}).get("class"), want))
if res.get("P_G_503", {}).get("class") != "du_dieu_kien": bad.append("P_G_503 có đúng 2 đánh giá phải QUA luật (>= 2): lớp %s" % res.get("P_G_503", {}).get("class"))
if res.get("P_TYPE", {}).get("class") in ("ngoai_pham_vi", "trang_thai", "it_danh_gia"): bad.append("loại hình restaurant không còn là lý do loại tự động: lớp %s" % res.get("P_TYPE", {}).get("class"))
names = [((q["body"]["contents"][0]["parts"][0]["text"])) for q in r.gemini()]
if not any('tên="Bếp Và Makeup"' in t and 'loại hình Google="restaurant"' in t for t in names): bad.append("P_TYPE (loại hình restaurant) phải tới Gemini kèm loại hình Google")
for nm in ("Coral Makeup", "Opal Makeup", "Hà Nội Makeup", "Rose Makeup", "Pearl Makeup"):
    if any(('tên="%s"' % nm) in t for t in names): bad.append("%s bị loại ở bước lọc nhưng vẫn tới Gemini" % nm)
if sorted(rep.get("it_danh_gia_place_ids") or []) != ["P_LOW0", "P_LOW1"]: bad.append("it_danh_gia_place_ids phải [P_LOW0, P_LOW1]: %s" % rep.get("it_danh_gia_place_ids"))
cl = rep.get("classes") or {}
for c in ("ngoai_pham_vi", "trang_thai", "it_danh_gia"):
    if cl.get(c) != WORLD_CLASSES[c]: bad.append("classes.%s phải %d, có %s" % (c, WORLD_CLASSES[c], cl.get(c)))
if set(cl) != set(CLASSES) or sum(cl.values()) != rep.get("unique_results"): bad.append("classes phải đúng 12 lớp và tổng bằng unique_results: %s" % cl)
done(bad, "lọc tự động chỉ theo ngoài TP.HCM > trạng thái > dưới 2 đánh giá; không còn phủ quyết loại hình; dòng ít đánh giá không vào Gemini/dữ liệu và có danh sách riêng")
