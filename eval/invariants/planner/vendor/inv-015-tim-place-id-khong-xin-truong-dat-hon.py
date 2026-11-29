#!/usr/bin/env python3
# Nguồn: T-252 (spec products/T-252-hang-muc-khop-place-id.md v1, mục 2 và 5, "Bất biến đề xuất" 2), rút bởi spec-critic tại Spec Gate 2026-11-29.
# Nằm ở eval/T-252/bat-bien-cho-merge/ tới khi PR tohong T-252 merge (ADR-028); Chief đưa vào eval/invariants/planner/vendor/ và đặt số.
"""Bất biến (planner/vendor): công cụ tìm place_id (tools/scraper/find_place_ids.py) không âm thầm xin trường Google đắt hơn.
Chạy công cụ thật trên bản sao tạm với Google giả (khung eval/T-252: lib252 + lib/sitecustomize.py, chặn mạng), 30 ca giả:
 - mọi Text Search có X-Goog-FieldMask đúng "places.id" (SKU IDs Only, ADR-158/T-241);
 - mọi Place Details có mask là TẬP CON của {id, displayName, formattedAddress, businessStatus, rating, userRatingCount, primaryType, types}
   (Enterprise; thêm trường ngoài tập này có thể đổi SKU và làm trần USD tính sai);
 - không request Google nào khác ở bước tìm (ảnh/media thuộc bước ảnh, có trần riêng).
Đo hành vi gửi đi, không đọc hằng số trong code. Không gọi Google. Thiếu repo: PASS 'chưa áp dụng'. Chạy: python3 -I <file>. Thoát 0 = đạt."""
import os, sys
sys.dont_write_bytecode = True
_d = os.path.dirname(os.path.abspath(__file__))
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
HQ = _d
sys.path.insert(0, os.path.join(HQ, "eval", "T-252"))
ALLOWED = {"id", "displayName", "formattedAddress", "businessStatus", "rating", "userRatingCount", "primaryType", "types"}
try:
    from lib252 import build, cases30, install30, fake30, find, reqs, Fail  # noqa: E402
except SystemExit:
    raise
except Exception as e:  # khung eval vắng (đã lưu trữ): báo rõ, không im lặng
    print(f"FAIL không nạp được khung eval/T-252 ({e})"); sys.exit(1)


def main():
    cs = cases30(); st = {}
    fx = build(lambda fx: st.update(by=install30(fx, cs)))
    try:
        fake30(fx, cs)
        find(fx, "--limit", "1000")
        rs = reqs(fx)
        sr = [r for r in rs if r["url"].endswith("/places:searchText")]
        dr = [r for r in rs if "/places/" in r["url"] and "/media" not in r["url"] and not r["url"].endswith("/places:searchText")]
        other = [r["url"] for r in rs if r not in sr and r not in dr]
        bad = []
        if not sr:
            bad.append("không có Text Search nào: phép đo rỗng")
        if any((r["mask"] or "").strip() != "places.id" for r in sr):
            bad.append("Text Search xin trường ngoài places.id")
        extra = sorted({x.strip() for r in dr for x in (r["mask"] or "").split(",") if x.strip()} - ALLOWED)
        if extra:
            bad.append(f"Place Details xin trường ngoài tập Enterprise đã duyệt: {extra}")
        if other:
            bad.append(f"{len(other)} request Google khác ở bước tìm, vd {other[0][:80]}")
        if bad:
            raise Fail("; ".join(bad))
        return f"{len(sr)} Text Search places.id, {len(dr)} Place Details trong tập trường đã duyệt"
    finally:
        fx.close()


try:
    msg = main()
except Fail as e:
    if str(e).startswith("không thấy repo"):
        print("PASS chưa áp dụng (" + str(e) + ")"); sys.exit(0)
    print("FAIL " + str(e)); sys.exit(1)
print("PASS " + msg); sys.exit(0)
