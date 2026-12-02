"""Quyết định T-264 cho một vendor từ danh sách ứng viên đã chấm (bảng quy tắc của Capu, ADR-174)."""
from enrichment.place_match import decide


def name_similar(c):
    return (c.get("raw") or 0) >= 0.6 or (c.get("core") or 0) >= 0.8


def would_match(name, fl, addr, src, is_venue, d, cats):
    """Luật 2 yếu tố (tên + địa chỉ) có qua không nếu bỏ qua trạng thái và số đánh giá."""
    d2 = dict(d, businessStatus="OPERATIONAL", userRatingCount=99)
    rule, why, _ = decide(name, fl, addr, src, is_venue, d2, set(), cats)
    return rule


def verdict(cands):
    """cands: dict ứng viên có thêm 'match2' (luật 2 yếu tố, bỏ trạng thái/đánh giá). Trả (kết quả, ứng viên|None, lý do)."""
    m2 = [c for c in cands if c.get("match2") or c.get("match2_noveto")]
    # 1) địa chỉ + tên khớp (ưu tiên qua cả phủ quyết loại hình, rồi trùng SĐT, rồi tên)
    for c in sorted(m2, key=lambda c: (not c.get("match2"), not c["phone_match"], -(c.get("raw") or 0))):
        st, rv = c.get("status"), c.get("reviews") or 0
        if not c.get("match2"):
            return "found_type_veto", c, f"tên + địa chỉ khớp (luật {c['match2_noveto']}) nhưng loại hình Google ({c.get('primaryType')}) bị phủ quyết cho hạng mục: Capu xem"
        if st == "OPERATIONAL" and rv >= 2:
            return "found", c, f"luật {c.get('match2') or c.get('match2_noveto')}, còn hoạt động, {rv} đánh giá"
        if st == "CLOSED_PERMANENTLY":
            return "closed", c, f"luật {c.get('match2') or c.get('match2_noveto')}, Google báo đóng cửa vĩnh viễn"
        if st == "CLOSED_TEMPORARILY":
            return "temp_closed", c, f"luật {c.get('match2') or c.get('match2_noveto')}, tạm đóng cửa: không cờ, thử lại sau"
        if st == "OPERATIONAL" and rv < 2:
            return "found_few_reviews", c, f"luật {c.get('match2') or c.get('match2_noveto')}, còn hoạt động nhưng {rv} đánh giá (< 2, INV-029 chặn gán)"
    # 2) trùng SĐT
    ph = [c for c in cands if c["phone_match"]]
    for c in sorted(ph, key=lambda c: -(c.get("raw") or 0)):
        if name_similar(c):
            if c.get("status") == "CLOSED_PERMANENTLY":
                return "closed", c, "trùng SĐT, tên tương tự, khác địa chỉ, đóng cửa vĩnh viễn"
            return "address_mismatch", c, "trùng SĐT, tên tương tự, khác địa chỉ: địa chỉ mới = địa chỉ Google"
    if ph:
        return "not_found", None, "chỉ có ứng viên trùng SĐT nhưng tên khác hẳn (số dùng chung): không nhận"
    return "not_found", None, "không ứng viên nào qua luật 2 yếu tố hay trùng SĐT"
