#!/usr/bin/env python3
"""Tiêu chí 4: luật lọc nhiễu theo THỨ TỰ (khong_hcm > trang_thai > it_danh_gia > loai_hinh), các ca biên (2 đánh giá qua, 1 đánh giá loại; thiếu trạng thái loại; loại hình lạ/chung chung qua;
một loại bị phủ quyết trong types là đủ loại), place_id trùng giữa truy vấn/trang chỉ đếm một lần, nhiễu khớp vendor cũ vẫn là nhiễu và được đếm riêng. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib265 import *

bad = []
r, _, _ = std_run()
rep = r.public()
if r.rc != 0 or not rep: fail("chạy thế giới chuẩn lỗi: rc=%s %s" % (r.rc, r.out[-200:]))
if rep["unique_results"] != 23: bad.append("23 place_id khác nhau (PID_A, P_NEW1, P_V2, P_V4, P_V10 lặp giữa truy vấn), có %s" % rep["unique_results"])
if rep["classes"]["nhieu"] != 8: bad.append("nhiễu phải 8, có %s" % rep["classes"]["nhieu"])
if set(rep["noise_reasons"]) != {"khong_hcm", "trang_thai", "it_danh_gia", "loai_hinh"}: bad.append("noise_reasons phải đủ 4 khoá (kể cả 0): %s" % sorted(rep["noise_reasons"]))
if rep["noise_reasons"] != {"khong_hcm": 2, "trang_thai": 3, "it_danh_gia": 1, "loai_hinh": 2}: bad.append("noise_reasons sai: %s" % rep["noise_reasons"])
if rep["noise_old_match"] != 1: bad.append("noise_old_match phải 1 (PID_B đóng cửa vĩnh viễn nhưng trùng vendor cũ), có %s" % rep["noise_old_match"])
for pid in ("P_NEW2", "P_NEW3"):
    if pid not in rep["new_place_ids"]: bad.append("%s phải qua lọc (biên 2 đánh giá / loại hình chung chung)" % pid)
if "PID_B" in rep["new_place_ids"] or any(x["place_id"] == "PID_B" for x in rep["recovered"]): bad.append("PID_B (nhiễu) không được ở new/recovered")

P = place
cases = [
    (P("O1", "Tiệm Một", "1 Đường Số, Phường 5, Quận 3" + HCM, primary="bar", types=["bar"], status="CLOSED_PERMANENTLY", reviews=0), "trang_thai"),
    (P("O2", "Tiệm Hai", "2 Đường Số, Phường 5, Quận 3" + HCM, primary="bar", types=["bar"], reviews=0), "it_danh_gia"),
    (P("O3", "Tiệm Ba", "3 Đường Số, Hà Nội", primary="bar", types=["bar"], status="CLOSED_PERMANENTLY", reviews=0), "khong_hcm"),
    (P("O4", "Tiệm Bốn", "4 Đường Số, Phường 5, Quận 3" + HCM, primary="makeup_artist", types=["makeup_artist", "hair_salon", "beauty_salon"]), None),
    (P("O5", "Tiệm Năm", "5 Đường Số, Phường 5, Quận 3" + HCM, primary="clothing_store", types=["clothing_store"]), None),
    (P("O6", "Tiệm Sáu", "6 Đường Số, Phường 5, Quận 3" + HCM, primary="beauty_salon", types=["beauty_salon", "spa", "cafe"]), "loai_hinh"),
    (P("O7", "Tiệm Bảy", "7 Đường Số, Phường 5, Quận 3" + HCM, primary="wedding_service", types=["wedding_service"]), None),
    (P("O8", "Tiệm Tám", "8 Đường Số, Phường 5, Quận 3" + HCM, primary="beauty_salon", status="OPERATIONAL", reviews=None), "it_danh_gia"),
]
base, pool = write_world(old=[], scope=EMPTY_SCOPE)
f = {"queries": {QUERIES[0]: [[c[0] for c in cases]]}}
r = run_tool([], fake=f, base=base, pool=pool)
rep = r.public()
if not rep: fail("không có báo cáo ở ca thứ tự lọc: %s" % r.out[-200:])
want_noise = {}
for p, reason in cases:
    if reason: want_noise[reason] = want_noise.get(reason, 0) + 1
got = {k: v for k, v in rep["noise_reasons"].items() if v}
if got != want_noise: bad.append("thứ tự/biên luật lọc sai: có %s, cần %s" % (got, want_noise))
if sorted(rep["new_place_ids"]) != sorted(c[0]["id"] for c in cases if not c[1]): bad.append("new_place_ids sai ở ca lọc: %s" % rep["new_place_ids"])
done(bad, "4 luật lọc đúng thứ tự và ca biên, 23 place_id duy nhất, nhiễu khớp vendor cũ vẫn là nhiễu và được đếm riêng")
