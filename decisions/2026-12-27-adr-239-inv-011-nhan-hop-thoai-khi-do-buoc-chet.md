# ADR-239 — inv-011 (và adv T-348) nhận chữ hộp thoại khi đo "bước chết"

- Ngày: 2026-12-27 · Chief of Staff phân xử (spec-critic báo khi duyệt T-352, `reviews/T-352-spec-critic.md` điểm 1).
- Vấn đề: phép thử "bước chết" trong `eval/T-348/lib/adv.cjs` (inv-011, adv ca 1–13) chỉ so địa chỉ, cờ "modal" (cặp tab Clerk) và 400 ký tự đầu chữ `#root`. Một hộp thoại không có tab (màn xong T-352) nằm sau app trong `#root`, hoặc portal ra `body`, thì Back đóng nó vẫn bị tính là "không có gì đổi". Spec T-352 v1 phải ép thứ tự DOM để né: đó là cài đặt rò vào spec.
- Quyết định: `snap` thêm trường `dlg` (chữ của các phần tử `[aria-modal="true"]` đang hiện, ở bất kỳ đâu trong trang). Các phép so "bước chết" đòi `dlg` cũng không đổi. Hàm `text` và mọi phép so khác giữ nguyên. Không nới gì khác: Back không đổi gì người dùng thấy vẫn đỏ.
- Bằng chứng:
  - Front main e91f36b: adv T-348 ca 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13 đều PASS (inv-011 = ca 9).
  - Head lỗi cũ 47f390e (PR #118): inv-011 vẫn FAIL "Back lần 2 là bước chết".
  - Bản thử đầu (gộp chữ hộp thoại vào `text`) làm ca 3 đỏ vì `under` chụp lúc modal đang mở; đã bỏ, dùng trường riêng.
- Hệ quả: spec T-352 v2 bỏ ràng buộc "hộp thoại đứng trước app trong trang".
- Ghi chú ADR-235 ("lib đóng băng"): ngoại lệ có ADR, chỉ hàm `snap` và các phép so bước chết.
