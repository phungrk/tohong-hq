# find-place-photos run 7 (30 vendor) — đọc log chuẩn hoá địa chỉ (T-259)

- Nguồn: https://github.com/phungrk/tohong/actions/runs/46427306032, log trong PR https://github.com/phungrk/tohong/pull/150 (`tools/scraper/run-logs/T-241/20261130T132017-run-46427306032-find.stdout`). Người đọc: Chief of Staff. Chỉ số đếm, không chép địa chỉ.
- Request: search_ids=30, details_count=29, 1 ảnh.

## Kết quả

Khớp 1/30 (marry_682d18c5ffc5, luật street_suffix). 29 không khớp: name 15, business_status 6, few_reviews 3, address 2, type_veto 2, no_result 1. 28 dòng có chẩn đoán địa chỉ.

| addr_diff | address_match | số dòng |
| --- | --- | --- |
| ward,district | 1 | 8 |
| none | 1 | 2 |
| ward,province | 1 | 1 |
| house,street,ward,district | 0 | 12 |
| house,ward,district | 0 | 4 |
| street,ward,district | 0 | 1 |

- Google có số nhà ở 27/28 dòng (g_digit=1 ở 28/28).
- Phường/quận lệch ở 26/28 dòng, kể cả khi số nhà + đường khớp: Google ghi đơn vị hành chính sau 2025, nhưng hàm chuẩn bỏ qua phường/quận nên **đây không phải nguyên nhân** (bác giả thuyết ở ADR-167, tự tin cao).
- 12/28: số nhà **và** đường đều khác, phần lớn kèm độ giống tên thấp (raw 0,24–0,77) → Google trả về **một nơi khác**, không phải lỗi so địa chỉ.
- 11/28 khớp địa chỉ (address_match=1); bị loại vì: tên 5, đóng cửa/không trạng thái 3, ít đánh giá 3. Trong 5 ca loại vì tên khi địa chỉ khớp, 3 ca tên khá giống (raw 0,78–0,86 hoặc core 0,81–0,90) — **ứng viên cho nới luật tên khi số nhà + đường khớp chính xác** (đoán, tự tin vừa; cần xem tên thật).
- 2 ca tên trùng tuyệt đối (raw 1,0) nhưng khác địa chỉ: có thể vendor dời chỗ hoặc chi nhánh. 1 ca type_veto với tên trùng tuyệt đối: nên soát luật phủ quyết loại hình.

## Đề xuất (Capu quyết)

1. Spec nới luật tên khi house + street khớp chính xác (vd raw ≥ 0,75 hoặc core ≥ 0,8), giữ chặn trạng thái và số đánh giá. Ước lượng thêm ~3/30.
2. Soát ca type_veto tên trùng tuyệt đối.
3. Nhóm "Google trả nơi khác" (12/28) không sửa bằng luật so; cần đổi truy vấn hoặc chấp nhận không có ảnh.

Ghi nhận thêm (adversary T-259): ghi chú "nay ở P. …" bị cắt ở dấu chấm nên địa chỉ tra của vendor address_mismatch có thể cụt.
