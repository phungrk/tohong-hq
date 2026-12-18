# Spec T-303: Ngân sách ban đầu của cặp đôi mới = tỷ lệ template × tổng đã chọn

## Ý định
Capu (2026-12-19, qua UAT lần 2 TC-BUD-03): tài khoản khách mới tạo qua onboarding, chưa sửa gì, mà vài hạng mục (Tiệc cưới, Chụp ảnh...) hiện "Ban đầu Xtr · ±Ytr" và nút Reset bật. Mong muốn: dự toán mỗi hạng mục của tài khoản mới = tỷ lệ trong template ngân sách × tổng ngân sách người dùng chọn.

## Bằng chứng
- Tái hiện bằng code thật (vite dev + Playwright + back thật với R2 giả, eval/T-303/check.cjs), tohong-front main 1e568e0, tohong-back main 74e7a2e. Khách 300tr, 200 khách, chưa sửa gì, màn Chụp ảnh: "DỰ TOÁN 30tr ... Ban đầu 24tr  +6tr ... Reset" — đúng dòng UAT báo.
- Nguyên nhân gốc (tự tin ~95%): có HAI bảng tỷ lệ khác nhau.
  - Back `lib/budgetCategories.js` `BUDGET_TEMPLATE` (tạo dự toán cho cặp đôi mới ở `initCategoriesFromBudget`, dùng bởi `GET /budget` khi chưa lưu): Tiệc cưới 48, Ăn hỏi 11, Chụp ảnh 10, Nhẫn 8, Trang phục 7, Trang trí 5, Makeup 2, Xe 2, Thiệp 1, Trăng mật 0, Dự phòng 6.
  - Front `src/budget/useBudget.js` `DEFAULT_CATEGORY_PCT` (nguồn của "Ban đầu" và đích của nút Reset, qua `getCategoryBaseline`): 40, 10, 8, 7, 6, 6, 3, 2, 2, 6, 10.
  - Hai bảng lệch ở cả 11 hạng mục (trừ Xe 2%). Với 300tr: Tiệc cưới 144 so với "Ban đầu 120", Chụp ảnh 30 so với 24 (+6), Trăng mật 0 so với 18, Dự phòng 18 so với 30.
- Không phải số khách: eval với 20/80/200/500 khách cho cùng dự toán; số khách không vào công thức khi chưa chốt nhà hàng. Chế độ khách và đã đăng nhập cho cùng kết quả (cùng back, chỉ khác lớp bọc front).
- Phụ (đo trên main, tổng không tròn trăm): back làm tròn từng hạng mục rồi dồn phần dư vào Dự phòng, nên Dự phòng lệch khỏi 6% (333tr: Dự phòng 19, tỷ lệ cho 19,98; Ăn hỏi 37, tỷ lệ cho 36,63). Menu onboarding (200/300/500/700/1000) luôn tròn, không lệch ở đây.
- Nền T-297 (back#110 `lib/budgetView.js`, front#99, đã accept, merge 20/12): `GET /budget` và `GET /summary` dùng chung `defaultBudgetDoc` -> `initCategoriesFromBudget` cho cặp đôi chưa lưu. Sửa tính dự toán ban đầu ở một chỗ đó thì cả hai cùng đúng; bắt buộc giữ `summary.budget.spent_tr` = tổng `allocated_tr` của `GET /budget` (INV-C T-285, inv-014 chờ merge T-295) và 11 hạng mục mẫu không có nút xoá (inv-015 chờ T-295/T-297).

## Giả thuyết
Nếu số "Ban đầu" và dự toán mới cùng đến từ một bảng tỷ lệ thì cặp đôi mới không còn thấy hạng mục "đã bị sửa" khi chưa sửa gì (UAT TC-BUD-03 đạt). Chỉ số bảo vệ: tổng các hạng mục luôn bằng tổng ngân sách đã chọn.

## Hành vi (người dùng thấy gì)
Định nghĩa dùng chung (gọi là "phân bổ mẫu của tổng T", T là số nguyên triệu > 0):
- Tỷ lệ template (%), thứ tự cố định: Tiệc cưới `venue` 48; Ăn hỏi `ceremony` 11; Chụp ảnh `photography` 10; Nhẫn `jewelry` 8; Trang phục `attire` 7; Trang trí `decor` 5; Makeup `makeup` 2; Xe `transport` 2; Thiệp `stationery` 1; Trăng mật `honeymoon` 0; Dự phòng `reserve` 6. Tổng 100. Đây là template hiện có của back; spec không đổi tỷ lệ nào.
- Phân bổ mẫu của T: mỗi hạng mục lấy phần nguyên của T × tỷ lệ / 100; số triệu còn thiếu cho đủ T chia mỗi hạng mục thêm 1tr, theo thứ tự phần lẻ giảm dần; phần lẻ bằng nhau thì hạng mục đứng trước trong thứ tự trên. (Phương pháp phần dư lớn nhất.) Hệ quả kiểm được: tổng đúng bằng T; không hạng mục nào lệch quá dưới 1tr so với T × tỷ lệ / 100; T là bội của 100 thì mọi số là số nguyên đúng, không làm tròn. Ví dụ T=300: 144, 33, 30, 24, 21, 15, 6, 6, 3, 0, 18. T=333: 160, 36, 33, 27, 23, 17, 7, 7, 3, 0, 20. T=350: 168, 39, 35, 28, 25, 18, 7, 7, 4, 0, 21.

1. Cặp đôi mới = vừa qua onboarding (có ngân sách T và số khách trong hồ sơ, chưa từng lưu bảng dự toán), kể cả khách chưa đăng ký lẫn tài khoản đã đăng nhập: dự toán mỗi hạng mục ở màn chi tiết hạng mục (và tab Ngân sách, Trang chủ qua GET /budget, GET /summary) bằng đúng phân bổ mẫu của T. Mọi mức onboarding (200, 300, 500, 700, 1000) và mọi số khách cho cùng kết quả. Số khách không là đầu vào của phép tính này; Tiệc cưới đi theo tỷ lệ 48%, không theo số khách × giá bàn (mặc định theo ý Capu).
2. "Ban đầu Xtr" của hạng mục (nhãn dưới thanh trượt) và số mà nút Reset đặt về luôn bằng phân bổ mẫu của tổng ngân sách hiện hành T, độc lập với số đã lưu. Hệ quả cho cặp đôi mới chưa sửa gì: "Ban đầu" bằng Dự toán, không hiện chữ chênh lệch ±Ytr trên thanh (chỉ hiện "Ban đầu"), nút Reset tắt, ở cả 11 hạng mục.
3. Cặp đôi sửa một hạng mục (vd Tiệc cưới +10tr): màn hiện "Ban đầu" là số phân bổ mẫu (không đổi), chữ "+10tr", Reset bật; bấm Reset đặt hạng mục về đúng số phân bổ mẫu, lưu lên server, Reset tắt trở lại.
4. Tổng các hạng mục = T với mọi T nguyên dương (kể cả không tròn trăm như 333, 350, vì T có thể đến từ hồ sơ qua chat).

Giữ nguyên: bảng đã lưu của cặp đôi cũ không bị sửa số; co theo hồ sơ (`reconcileBudgetDoc`) và bù hạng mục mẫu thiếu (`backfillTemplateCategories`) giữ hành vi hiện tại (ngoài phạm vi; số làm tròn của chúng có thể lệch phân bổ mẫu 1tr ở tổng lạ, ghi nhận không sửa ở đây); luật Trăng mật rút từ Dự phòng khi chỉnh tay; ghi tự động khi nhà hàng đã chốt và số khách đổi (INV-003); không thêm hạng mục, không đổi tên hạng mục, không đổi nhãn.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-back` (tính phân bổ ban đầu, `initCategoriesFromBudget` và đường `defaultBudgetDoc` của T-297) và `phungrk/tohong-front` (nguồn của "Ban đầu" và Reset); nhánh `fix/t303-ngan-sach-ban-dau-theo-template` mỗi repo. Vùng: `planner/front/budget`.
- Chốt một nguồn tỷ lệ: front không giữ bảng tỷ lệ riêng có thể lệch với back (cách làm do Engineering chọn: back trả số ban đầu cho từng hạng mục, hoặc front dùng đúng bảng và cùng phép làm tròn). Eval chỉ đo kết quả người dùng thấy ở mọi T, không đo cách.
- Nền T-297 (khoá): `GET /budget` và `GET /summary` vẫn dùng chung một đường dựng bảng (`lib/budgetView.js`); `summary.budget.spent_tr` = tổng `allocated_tr` của `GET /budget` ở mọi trạng thái dữ liệu; 11 hạng mục mẫu không có nút "Xoá hạng mục". Nếu PR T-297 chưa merge lúc làm, dựng trên nhánh của nó (hoặc đợi merge 20/12).
- Bất biến đã đọc: planner/front/budget inv-001..013 (không mâu thuẫn: inv-009/011 số phân bổ ghi đúng; inv-012 ghi dự toán không ép hạng mục không chỉnh, Reset chỉ ghi hạng mục bấm); chờ merge T-295/T-297: inv-014 (spent_tr = tổng tab; Trang chủ cùng trạng thái) và inv-015 (hạng mục mẫu không có nút xoá) — spec này không vi phạm; planner/front/home inv-001, 002, 005 — không chạm. Không đề nghị đổi bất biến nào.
- Không chạm: auth, thanh toán, schema lưu trữ (không đổi dạng `budget.json`), dữ liệu người dùng đã lưu (không migrate).
- Bậc đề xuất: B (logic nghiệp vụ hai repo, eval tự động phủ hết; không chạm ranh giới cứng).

## Tiêu chí chấp nhận và eval
Chạy: `node eval/T-303/check.cjs --repo <tohong-front> --back <tohong-back> --only N` (in PASS/FAIL, thoát 0/1). Cần `npm ci` ở hai repo; Chromium của playwright.
| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Khách mới qua onboarding, mỗi mức 200/300/500/700/1000 (số khách 80/200/500/150/300) và thêm 333, 350 (và 20 khách): tổng = T, mỗi hạng mục = phân bổ mẫu (GET /budget với cả 7 ca; màn chi tiết cả 11 hạng mục với 5 mức menu) | `node eval/T-303/check.cjs --repo <front> --back <back> --only 1` |
| 2 | Khách mới chưa sửa gì: 11 hạng mục "Ban đầu" = Dự toán, không chữ ±, Reset tắt (mọi mức menu và 333); sửa Tiệc cưới +10: "Ban đầu" = số mẫu, "+10tr", Reset bật; Reset về số mẫu, server lưu, Reset tắt | `node eval/T-303/check.cjs --repo <front> --back <back> --only 2` |
| 3 | Tài khoản đã đăng nhập tạo mới (200/80, 500/300, 1000/150, 333/120): cả tiêu chí 1 và 2 (sửa +10 ở 500 và 333) | `node eval/T-303/check.cjs --repo <front> --back <back> --only 3` |

Kết quả trên main (front 1e568e0, back 74e7a2e): eval 1 ĐỎ chỉ ở 333 và 350 (ceremony 37 so với 36, reserve 19 so với 20, decor 18 so với 17, stationery 4 so với 3, reserve 19 so với 21); menu tròn trăm xanh (back đã đúng). Eval 2 và 3 ĐỎ ở mọi hạng mục (venue "Ban đầu 80tr" so với 96, Reset bật...). Đã kiểm eval chuyển XANH (1, 2, 3 đều PASS) với bản vá thử ở thư mục tạm (back dùng phần dư lớn nhất, front dùng cùng phép tính), không để lại trong repo.

## Bất biến đề xuất (tầng 2)
- INV-A (planner/front/budget): với cặp đôi mới ở mọi tổng T (menu và không tròn trăm), "Ban đầu" của mỗi hạng mục bằng dự toán đang hiện khi chưa sửa gì: không chữ ±, Reset tắt. Bản nháp `eval/T-303/bat-bien-cho-merge/inv-016-ban-dau-bang-du-toan-khi-chua-sua.sh` (dùng check.cjs --only 2). Chờ merge T-303.
- INV-B (planner/front/budget): tổng `allocated_tr` các hạng mục của cặp đôi mới bằng đúng ngân sách hồ sơ, và mỗi hạng mục lệch dưới 1tr so với tỷ lệ template × tổng. Đo bằng check.cjs --only 1 (ca 333/350). Chờ merge T-303.

## Không làm
- Không đổi tỷ lệ template, không đổi tên/thứ tự/nhãn hạng mục, không thêm hạng mục.
- Không sửa số của cặp đôi đã có bảng dự toán lưu, không migrate, không sửa co theo hồ sơ và bù hạng mục thiếu.
- Không đổi luật Trăng mật/Dự phòng khi chỉnh tay, không đổi ghi tự động theo số khách khi đã chốt nhà hàng.
- Không làm Tiệc cưới theo số khách × giá bàn.

## Câu hỏi mở
Không. Điểm có hai cách hiểu (Tiệc cưới theo tỷ lệ hay theo số khách) đã chốt theo ý Capu: theo tỷ lệ.
