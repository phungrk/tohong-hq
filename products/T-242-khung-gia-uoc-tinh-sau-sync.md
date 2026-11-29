# Spec T-242: Sync tính lại khung giá ước tính sau khi gỡ/thêm vendor

## Ý định
Pool sau Sync phải giữ INV-A (`planner/vendor/inv-001`): giá có nguồn và khung ước tính tính lại được từ chính pool. Nguồn: `board/T-242.md` (spec-critic T-239), ADR-138, ADR-139, ADR-157.

## Bằng chứng (nguyên nhân: generator)
- INV-A đỏ trên back 427e1eb (Sync tohong-back#83, fab10b2), xanh trên 3d624c5 (đo 2026-11-29). Pool 867 -> 551 do gỡ `not_found`/`closed`.
- So pool hai commit: mọi vendor ước tính vẫn mang khung của pool 867 (vd ceremony `estimate_category` 1.8-6.3, makeup 9.8-19.5), trong khi mẫu `legacy_marry` còn lại đã đổi: ceremony 11 -> 8, makeup 14 -> 9 (dưới 10), attire 16 -> 12, decor 20 -> 11, jewelry 14 -> 12, photography 29 -> 25 (khung tính lại khác khung đang có).
- Nguyên nhân: `tools/generate-vendor-pool.js --styles-only --prune` (đường Sync production) chỉ tính giá cho vendor được **thêm** lại; vendor còn lại giữ bốn trường giá của pool nền, nên khi Sync **gỡ** vendor thì khung không được tính lại. Không phải dữ liệu (dữ liệu nguồn hợp lệ, INV-A xanh với đúng dữ liệu đó trên 3d624c5); không phải bất biến lỗi thời (luật (c) của INV-A là luật giá T-164; ngoại lệ ADR-139 chỉ dành cho hạng mục có vendor verified, và ceremony/makeup không có).
- **Không đổi bất biến.**

## Giả thuyết
Nếu Sync tính lại khung theo luật INV-A thì nhãn giá ước tính cặp đôi thấy khớp đúng tập vendor đang hiện. Chỉ số bảo vệ: giá `legacy_marry`/`verified` và mọi trường ngoài giá không đổi; venue (ngoại lệ ADR-139) không đổi.

## Hành vi
Mỗi lần bước 6 (Sync, `--styles-only --prune`) chạy trên pool đã có nguồn giá, sau khi gỡ/thêm vendor, khung ước tính của từng hạng mục được tính lại **từ pool sau Sync**:
1. Mẫu = vendor `legacy_marry` còn trong pool của hạng mục (dùng giá đang có trong pool). >= 10 mẫu: mọi vendor không phải `legacy_marry`/`verified` mang `estimate_category` với `priceMin`/`priceMax` = P25/P75 của trung điểm mẫu (làm tròn 0,1), `priceAsOf` = tháng mới nhất của mẫu.
2. Dưới 10 mẫu và hạng mục **không** có vendor `verified`: vendor ước tính mang `estimate_default` theo bảng mặc định của hạng mục, không `priceAsOf` (luật T-164).
3. Dưới 10 mẫu và hạng mục **có** vendor `verified` (hiện là venue): giữ nguyên khung cũ (ngoại lệ ADR-139, không đổi).
4. Giá `legacy_marry`, `verified` và mọi trường ngoài bốn trường giá không đổi. Bỏ cờ (vendor quay lại) thì Sync tính lại theo cùng luật.
- Sync trên pool hiện hành (427e1eb) sửa luôn khung cũ, không cần bước `--prices-only` riêng.

**Diff hành vi cho cặp đôi** (đo trên dữ liệu hiện hành, bản tham chiếu): đổi bốn trường giá của 239 vendor ước tính, không trường khác: ceremony 50 vendor 1,8-6,3 tr -> mặc định 5-15 tr; makeup 33 vendor 9,8-19,5 tr -> mặc định 3-8 tr; photography 27 vendor 4-15,3 -> 5-16,2; attire 43 vendor 2-10,2 -> 1,7-10,2; decor 59 vendor 2,1-69,6 -> 2-69,8; jewelry 27 vendor 4,2-12,5 -> 4,4-15,4. Venue không đổi.

## Ràng buộc (vòi)
- Repo `phungrk/tohong`: `tools/generate-vendor-pool.js` (nhánh `--styles-only`). Sau merge, chạy Sync (bước 6) để pool back nhận khung mới. Vùng `planner/vendor`, bậc B.
- Bất biến đã đọc: `planner/vendor/inv-001..014`, `pool/inv-001..011`. Trên bản tham chiếu + Sync: tất cả xanh (inv-001 từ đỏ thành xanh); không bất biến nào đổi trạng thái khác.
- Eval: `TOHONG_REPO=<clone git nhánh tohong> TOHONG_BACK_REPO=<back có pool nền, vd main 427e1eb> python3 -I eval/T-242/check_N_*.py`; offline, bản sao tạm.

## Tiêu chí chấp nhận và eval
| # | Tiêu chí | Eval |
| --- | --- | --- |
| 1 | Sync trên dữ liệu hiện hành và pool nền 427e1eb cho pool thoả INV-A | `python3 -I eval/T-242/check_1_sync_sua_khung_cu.py` |
| 2 | Gỡ vendor: hạng mục còn dưới 10 mẫu -> estimate_default; còn >= 10 -> khung tính lại; giá legacy/verified và trường khác không đổi; đảo ngược tính lại | `python3 -I eval/T-242/check_2_go_vendor_tinh_lai_khung.py` |
| 3 | Venue (có verified, dưới 10 mẫu) giữ nguyên giá qua Sync | `python3 -I eval/T-242/check_3_venue_ngoai_le_giu_nguyen.py` |

Ghi chú: check_3 xanh sẵn trên main (rào chắn).

## Bất biến đề xuất
Không (INV-A đã đủ; việc này làm Sync thoả nó).

## Không làm
Đổi bảng giá mặc định, ngưỡng 10 mẫu hay ngoại lệ venue; sửa dữ liệu; sửa tay `vendorPool.generated.js`.

## Câu hỏi mở
Không.
