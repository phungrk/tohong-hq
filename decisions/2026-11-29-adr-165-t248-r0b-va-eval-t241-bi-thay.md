# ADR-165: T-248 — chấp nhận R0b (siết); 5 eval T-241 bị thay

- Ngày: 2026-11-29
- Người quyết: Chief of Staff

1. R0b (bỏ vendor mà dòng `enrichment-audit.json` mới nhất có ứng viên Google bị luật chuẩn từ chối) nằm ngoài R0–R3 Capu duyệt nhưng chỉ siết, không nới; nó vá lỗ hổng có sẵn ở T-241 làm inv-015 (ii) đỏ nếu gán. Chấp nhận trong T-248.
2. R3 gửi tên lõi nên bộ giả của 5 eval T-241 (`check_2`, `check_3`, `check_6`, `check_8`, `check_10`) — khoá Text Search theo tên đầy đủ — đỏ trên code T-248 là có chủ ý (cách ADR-126/137/155). Hành vi của chúng được T-248 đo lại; trần luỹ kế vẫn do T-241 `check_5`, `check_9` đo. Giữ 5 eval trong board T-241 làm lịch sử, không sửa cho khớp code.

## Phụ lục: R0b áp cho mọi cờ; T-241 check_4 bị thay (T-249)

Engineering T-249 phát hiện spec T-248 tự mâu thuẫn: R0b (audit mới nhất bị luật chuẩn từ chối → không là ứng viên) không loại trừ cờ nào, nhưng T-248 check_6 đòi T-241 check_4 xanh, mà vendor thử của check_4 (`marry_08a97fff3e45`, cờ address_mismatch) có audit bị từ chối. Chief phân xử: **R0b áp cho mọi cờ, kể cả address_mismatch** — miễn R0b sẽ gán place_id cho vendor có audit bị từ chối, vi phạm inv-015 (ii) (bất biến pool thắng eval của việc). T-241 check_4 thêm vào danh sách eval bị thay có chủ ý; product sửa danh sách trong T-248 check_6 và một câu spec (sửa dựng eval, tiền lệ ADR-128, không tính spec rework).

## Phụ lục 2: T-241 check_5, check_9 phụ thuộc sổ chi thật (sửa dựng eval)

Sau khi merge PR #143, `run-logs/T-241/` có log chạy thật (run 46249299122) nên chi luỹ kế T-241 thật đã > 0; T-241 `check_5`/`check_9` dựng tình huống trần 0,05 USD trên sổ thật nên đỏ cả trên main (code đúng: trần luỹ kế trên sổ thật đúng spec T-241 mục 4, ADR-158). Đây là lỗi dựng eval phụ thuộc dữ liệu (tiền lệ ADR-128/131), không phải sửa eval cho khớp code: product cho hai eval dùng bản sao sổ đã bỏ log T-241 thật (hoặc `--usage-root` tạm), giữ nguyên điều chúng đo.

## Phụ lục 3: siết core_name chống gán nhầm (Chief, sau Code Gate T-249)

Adversary T-249 chỉ ra code đúng chữ spec nhưng luật `core_name` nhận các cặp khác đơn vị khi cùng số nhà và tên đường (toà nhà nhiều cửa hàng): "Áo cưới Hoa Mai" ~ "Nhà hàng Hoa Mai" (bỏ tiền tố hạng mục), "Studio Linh" ~ "Shop Linh" (lõi 1 từ), "Nhẫn cưới Bảo Tín" ~ "Vàng bạc Bảo Tín Minh Châu" (contain sang thương hiệu khác). Ý định của Capu là tăng khớp mà không tăng gán nhầm (ảnh chỗ khác là rủi ro thương hiệu), nên Chief siết:
1. `core_name` chỉ khi tên lõi có ≥ 2 từ (sau khi bỏ tiền tố/hình thức/chi nhánh).
2. Đường "contain" chỉ khi phần dư của tên dài hơn không vượt 1 từ.
3. Tiền tố hạng mục bị bỏ ở hai bên phải cùng nhóm hạng mục (hoặc một bên không có tiền tố); hai tiền tố khác hạng mục (vd "áo cưới" vs "nhà hàng") thì không khớp.
Product sửa spec + eval (spec rework vòng 2 của T-248, ghi rõ); kèm evalplus adv-01 (audit hỏng thì R0b phải an toàn — dừng trước mọi request).

## Phụ lục 4: từ dư hạng mục tiếng Anh (sau Spec Gate T-250)

Spec-critic T-250 chỉ ra lỗ còn lọt: vendor "Áo cưới Hoa Sen" và Google "Hoa Sen Restaurant" cùng địa chỉ — tên Google không có tiền tố tiếng Việt nên luật nhóm tiền tố bị bỏ qua, lõi 2 từ nằm trọn, dư 1 từ → khớp nhầm. Cùng loại rủi ro phụ lục 3. Chief quyết siết thêm: từ dư của đường "contain" không được là từ hạng mục (tiếng Việt hoặc tiếng Anh, vd restaurant, bridal, studio, photo, makeup, florist, jewelry, cards) thuộc nhóm khác với tiền tố hạng mục của vendor. Đưa vào qua evalplus tầng 3 (adversary viết eval) — không tính vòng spec; T-249 cài cùng lượt với v3.
