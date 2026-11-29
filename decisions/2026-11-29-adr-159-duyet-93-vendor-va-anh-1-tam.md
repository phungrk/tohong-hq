# ADR-159: Capu duyệt chuyển cả 93 vendor wrong_category; làm mới ảnh 1 tấm/vendor

- Ngày: 2026-11-29
- Người quyết: Capu ("duyệt hết 93 vendor, chọn (b)")

## Quyết định

1. T-239/T-240: duyệt toàn bộ 93 mục `wrong_category` theo đề xuất `category_moves.py propose` trên tohong 80fa673 (bản lưu `eval/T-239/propose-2026-11-29-tohong-80fa673.json`):
   - 14 mục có hạng mục đích (10 mức cao, 4 mức thấp) chuyển đúng như đề xuất; mục có id đã ở đích thì gộp.
   - 79 mục không có hạng mục đích chuyển sang `other` (ADR-158).
   Chief ghi tệp quyết định và chạy `apply` trong PR dữ liệu sau khi T-240 merge; nếu dữ liệu nguồn đổi trước lúc đó, chạy lại `propose` và chỉ áp các mục khớp đúng danh sách này (id + from + to), mục mới phát sinh hỏi lại Capu.
2. T-241: phương án (b) — workflow làm mới ảnh hằng tháng giữ 1 ảnh/vendor (~740 request/tháng, trong hạn mức miễn phí), không tăng trần.
