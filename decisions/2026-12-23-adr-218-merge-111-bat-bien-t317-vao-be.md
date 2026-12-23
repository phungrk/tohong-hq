# ADR-218: Merge tohong-front#111 (T-331 + T-337) và đưa bất biến T-317 vào bể

- Ngày: 2026-12-23
- Người quyết: Capu ("merge #111 đi", trước hạn 48 giờ bậc B); Chief of Staff merge theo câu đó
- Việc: T-331, T-337 (ADR-216: hai việc trên cùng PR)

## Trước khi merge
- Head 9c27bf3 = head adversary đã chấm (gate T-337 GREEN 43/43, T-331 GREEN 40/40); main vẫn 81a0042, đã merge vào nhánh; mergeable clean.
- Merge → main fde5216.

## Bất biến vào bể planner/front/budget — xanh trên main fde5216
- inv-020-bo-luu-vendor-luon-hoi-lai.sh (từ inv-T317-a) + lib/t317/
- inv-021-huy-chot-ngay-va-hang-ghi-chung.sh (từ inv-T317-b)
- inv-T317-c KHÔNG vào bể (ADR-217); để nguyên trong eval/T-317/bat-bien-cho-merge/ làm lịch sử.
- T-316 đã đề xuất số inv-020..022 cho bất biến của mình: khi T-335 merge dùng số kế tiếp chưa dùng.

## Còn lại
- T-337 adv-01 (chốt thay vendor giữ mục con và hạng mục khác) đáng vào bể nhưng đang `require('../T-285/lib.cjs')` (đếm cấp, trái _shared inv-004): cần adversary chụp lib rồi mới chuyển.
