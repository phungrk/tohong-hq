# Spec T-245: giá nguồn Google AI Mode không bao giờ thành giá riêng trong pool

## Ý định
Pool không bao giờ mang `priceSource: "estimate_google_ai_mode"`; giá `price_range.price_source == "google_ai_mode"` được xử lý thống nhất với ADR-138/139; `planner/vendor/inv-001` (INV-A v2) xanh trên main. Nguồn: `board/T-245.md`, ADR-161, ADR-138, ADR-139, spec T-217/T-218, T-242.

## Bằng chứng
- Back a846f1c (Sync tohong-back#85 từ tohong 7574ca9): INV-A FAIL hai lỗi, cùng một vendor `marry_40917c8745e0` (photography -> venue, sinh lại từ nguồn): priceSource `estimate_google_ai_mode` 3,5-3,7, và venue dưới 10 mẫu mà không phải estimate_default/khung nhất quán.
- `tools/generate-vendor-pool.js` (7574ca9) `ownPrice`: nhánh `price_source === 'google_ai_mode'` trả `estimate_google_ai_mode` (giá riêng). Mọi đường đều qua `ownPrice` (`computePrices`): sinh đầy đủ, `--prices-only`, vendor thêm lại/sinh lại ở `--styles-only --prune`. `refreshEstimateFrames` (T-243) giữ nguyên vendor của hạng mục có verified dưới 10 mẫu (ngoại lệ ADR-139), nên giá lạ đó không bị sửa.
- Nguồn 7574ca9: 41 bản ghi `google_ai_mode` (ceremony 8, invitation 8, photography 7, wedding_gift 5, wedding_attire 5, venue 5, flower 1, wedding_ring 1, honeymoon 1); 40 vendor trong pool, hiện mang estimate_default 22, estimate_category 14, legacy_marry 3 (giá cũ của pool nền), estimate_google_ai_mode 1.
- ADR-138 là **quyết định dữ liệu** (Capu đổi `price_source` thành `verified` cho tập venue cụ thể), không phải luật pipeline; nhánh `verified` của generator đòi `verification_status: verified` và ném lỗi nếu lệch; `pool/inv-008` cấm giá nguồn chưa đủ tin cậy thành verified.

## Quyết định (chọn một trong hai cách của brief)
**Bỏ về khung ước tính.** Bản ghi nguồn có `price_range.price_source == "google_ai_mode"` không có giá riêng: vendor nhận khung ước tính của hạng mục như vendor không có giá (estimate_category nếu hạng mục >= 10 mẫu legacy_marry, ngược lại estimate_default). Không tự chuyển sang `verified`: lý do (1) ADR-138 chuyển verified bằng PR dữ liệu có Capu duyệt, từng vendor; (2) tự chuyển sẽ đòi `verification_status: verified` mà phần lớn 41 bản ghi không có (generator ném lỗi) và vi phạm `pool/inv-008`. Muốn giá AI Mode hiện như giá xác minh thì đi lại đúng đường ADR-138 (PR dữ liệu đổi `price_source` thành `verified`).

## Hành vi
1. `ownPrice` (mọi đường): `price_source == "google_ai_mode"` -> không giá riêng. Áp cho sinh đầy đủ, `--prices-only`, vendor được thêm lại hoặc sinh lại vì đổi hạng mục ở `--styles-only --prune`.
2. Sync (`--styles-only --prune`) sửa luôn pool nền đang mang nguồn giá ngoài `{legacy_marry, estimate_category, estimate_default, verified}`: vendor đó nhận khung của hạng mục theo luật T-242; ở hạng mục có vendor verified dưới 10 mẫu (ngoại lệ ADR-139), ngoại lệ chỉ giữ khung `estimate_category`/`estimate_default` **đang có**, vendor mang nguồn lạ nhận `estimate_default`. Vendor khác không đổi.
3. Không đổi bất biến, không đổi ngưỡng/bảng mặc định.

**Diff cho cặp đôi.** Sync trên dữ liệu hiện hành (bản tham chiếu): đổi đúng 1 vendor, `marry_40917c8745e0` (venue): 3,5-3,7 tr/bàn (nguồn AI Mode, không nhãn hợp lệ) -> 5-15 tr/bàn ước tính mặc định; mọi trường khác và 496 vendor khác không đổi. Nếu sau này chạy `--prices-only` hoặc sinh đầy đủ: trên main 23 vendor sẽ mang `estimate_google_ai_mode` (lỗ hổng), bản sửa cho 23 vendor đó khung ước tính (ceremony 8, venue 2, decor 1 -> mặc định; photography 7, attire 4, jewelry 1 -> khung hạng mục).

## Ràng buộc (vòi)
- Repo `phungrk/tohong`: `tools/generate-vendor-pool.js` (`ownPrice`, `refreshEstimateFrames`). Sau merge: Sync theo vòng đời. Vùng `planner/vendor`, bậc B.
- Bất biến đã đọc: `planner/vendor/inv-001` (đỏ -> xanh trên bản tham chiếu + Sync), `inv-002..014` (python: không đổi trạng thái), `pool/inv-008`. Không đổi bất biến.
- Eval: `TOHONG_REPO=<clone git nhánh tohong> TOHONG_BACK_REPO=<back có pool nền a846f1c> python3 -I eval/T-245/check_N_*.py`. Offline.

## Tiêu chí chấp nhận và eval
| # | Tiêu chí | Eval |
| --- | --- | --- |
| 1 | Sync trên 7574ca9 + pool a846f1c: không nguồn giá lạ; INV-A xanh | `python3 -I eval/T-245/check_1_sync_inv_a_xanh.py` |
| 2 | Sync chỉ đổi vendor mang nguồn lạ (hôm nay `marry_40917c8745e0`), chỉ bốn trường giá, giá mới là mặc định hoặc khung của hạng mục | `python3 -I eval/T-245/check_2_chi_doi_vendor_trong_pham_vi.py` |
| 3 | Giá google_ai_mode không thành giá riêng ở cả ba đường (sinh đầy đủ, `--prices-only`, thêm lại ở Sync), kể cả giá trong ngưỡng | `python3 -I eval/T-245/check_3_moi_duong_khong_co_gia_ai_mode.py` |

## Bất biến đề xuất
Không (INV-A (a) đã cấm; eval tầng 1 đủ cho đường generator).

## Không làm
Tự chuyển giá AI Mode thành verified; sửa dữ liệu nguồn; đổi ngoại lệ venue hay bảng mặc định.

## Câu hỏi mở
Không.
