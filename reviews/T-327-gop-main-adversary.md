---
type: review
task: T-327
from: adversary
to: chief-of-staff
subject: bước gộp main vào T-327 — tohong-front#108 head 3a038fd (gộp front main dc6a043, có #106 T-325), tohong-back#119 head c8b91ac (gộp back main 765c2bf)
verdict: CHẤP NHẬN, merge được (bậc B giữ nguyên)
gate: T-327 GREEN 41/41 (tầng 1 19/19, tầng 2 14/14, tầng 3 8/8), eval/T-327/gate-latest.json 2026-12-24; T-325 GREEN 36/36 cùng hai worktree
sources: [handoffs/T-327-gop-main.md, products/T-320-sua-xoa-viec-moc-giai-doan.md, products/T-321-trang-chu-sap-toi.md, products/T-319-ngay-cuoi-va-so-khach.md, eval/T-327/gate-latest.json, eval/T-325/gate-latest.json]
---

## Kết luận
- Bước gộp không sinh lỗi. Ba đổi hành vi engineering tự nêu đều đúng với spec, không xung đột giữa các spec.
- Phân loại: không có lỗi code, không có lỗi spec.
- Bậc B giữ nguyên. Phần thêm ngoài hai bên là 1 dòng ở Dashboard.jsx cộng 1 test. Phần này chỉ đọc kế hoạch, không ghi gì.

## Câu hỏi chính: (1) và (2) có trái T-321 / inv-006 / inv-007 không? KHÔNG.
- (1) "Sắp tới" không còn hiện việc chưa xong của giai đoạn đã qua.
  - T-321 điều 1 viết: "Bắt đầu từ giai đoạn mà tab Kế hoạch đang ghi 'Đang làm' … (sau T-320 là H8, theo ngày cưới) … Giai đoạn đứng trước giai đoạn 'Đang làm' không được lấy."
  - T-320 H10 viết: "dùng đúng giai đoạn 'Đang làm' của H8".
  - Hai câu cùng một ý. (1) là hành vi hai spec đòi. Trên main dc6a043 "Sắp tới" còn chọn theo trạng thái đã lưu. Đó là chỗ hở H10 mà lần accept trước tôi đã ghi: "H10 phải đi qua viewPhases ở PR sau". PR này lấp chỗ hở đó.
- (2) Ngày cưới đã qua, kế hoạch mẫu: "Sắp tới" hiện việc "Sau cưới", không còn "quá hạn".
  - T-320 H8: "Sau cưới — không bao giờ qua". Vì vậy "Sau cưới" là giai đoạn Đang làm.
  - T-321 điều 3: "Giai đoạn 'Sau cưới' … dòng không có chữ hạn".
  - T-321 điều 3, gạch cuối: "'hạn hôm nay' và 'quá hạn' chỉ xảy ra khi tab vẫn ghi 'Đang làm' cho một giai đoạn đã tới hạn. Sau T-320, điều đó chỉ còn ở kế hoạch giữ trạng thái đã lưu (có giai đoạn tên ngoài bảng)."
  - Vậy (2) đúng chữ spec. "Quá hạn" vẫn còn với kế hoạch có giai đoạn tên ngoài bảng: eval/T-321 --only 2 xanh, adv-06 ca G xanh.
- Câu "về việc chưa tick" (T-321 điều 1, 7): vẫn lấy tối đa 3 việc chưa tick, từ giai đoạn Đang làm trở xuống. Lưu mọi giai đoạn "done" mà ngày nói 9–6 tháng thì mục vẫn hiện việc (adv-06 ca E). Mục không bị ẩn nhầm.
- inv-007 (mỗi dòng là việc chưa tick có thật, đúng tên, đúng giai đoạn): đổi này chỉ thu hẹp tập việc, không thêm việc bịa. Gate T-325 PASS.
- inv-006 (Trang chủ nói rõ "Ngày cưới đã qua"): câu này độc lập với "Sắp tới". Gate T-325 PASS. adv-06 ca C kiểm câu này cùng lúc với dòng "Sau cưới".
- T-319: không có điều nào về "Sắp tới".
- (3) Chat tạo giai đoạn "Cần làm" nay hiện "Đang làm".
  - Back chỉ tạo "Cần làm" khi kế hoạch không có giai đoạn nào. Lúc đó "Cần làm" là giai đoạn duy nhất, tên ngoài bảng, giữ trạng thái đã lưu.
  - Không thể có hai giai đoạn "Đang làm". Khớp H8 và H9.
- Ghi chú cho người viết spec (không đỏ, không cần phân xử): ngày cưới đúng hôm nay thì giai đoạn "1 tuần trước – đêm trước cưới" là "Đã qua" (R <= e với e = 0). Theo inv-006, ngày đó chưa phải "Ngày cưới đã qua". Đây là hai khái niệm khác nhau, cả hai spec đều nhất quán.

## Đối chiếu văn bản
- PR front: `git diff dc6a043 3a038fd` có 16 file. Toàn bộ là phần của T-327 (src kế hoạch, cards.jsx, App.jsx, package.json +test:plan, ảnh docs/screenshots/T-327), cộng Dashboard.jsx (+2/−1, H10).
- Không đụng AppChat.jsx hay index.css (thành phần bảo vệ). coupleView.js giữ đúng bản main.
- PR back: 4 file (actionExecutor.js, lib/planPhases.js, package.json, test). Danh sách test chỉ thêm test_plan_phase_t320.js, không bỏ test nào.
- GitHub ghi: mergeable=true, clean. main front vẫn là dc6a043, main back vẫn là 765c2bf (đo lúc review).
- Front build qua, test:plan 4/4. Back npm test 280/280.
- Ba bất biến chờ merge của T-320 (a, b, c) đều PASS trên hai worktree.
- Không có bí mật trong diff. Không có test hay eval bị tắt (skip/only). Hai dòng eslint-disable chỉ là exhaustive-deps.

## Gate
- Lượt 1, T-327: RED 36/38. T-320 --only 5 (locator.fill timeout) và planner/front inv-001 (locator.evaluate timeout) đỏ.
  - Cả hai là quá thời gian chờ, trùng lúc tôi chạy thêm eval trình duyệt song song.
  - Cùng mã, cùng lượt đó, planner/front inv-001 PASS trong gate T-325.
- Lượt 2, T-327 chạy một mình: GREEN 41/41. Kết quả này nằm trong eval/T-327/gate-latest.json.
- T-325 (cùng hai worktree): GREEN 36/36, gồm inv-006, inv-007, inv-008 của planner/front/home.
- Lần sau: không chạy eval playwright song song với gate.

## Eval đối kháng (3 mới, giữ lại, đều XANH trên 3a038fd + c8b91ac)
1. **adv-06-sap-toi-theo-ngay-khong-theo-trang-thai-luu.cjs** (eval riêng cho H10). Mở thẳng Trang chủ, kế hoạch đã lưu có trạng thái lệch với ngày cưới, chạy 7 ca:
   - A: lưu Đang làm ở giai đoạn sau.
   - B: lưu Đang làm ở giai đoạn trước.
   - C: cưới đã qua, kế hoạch mẫu.
   - D: biên R = e = 180.
   - E: lưu mọi giai đoạn done.
   - F: chưa có ngày, giữ trạng thái lưu.
   - G: có tên ngoài bảng, giữ trạng thái lưu, có "quá hạn".
   - Mỗi ca so dòng, tên giai đoạn, chữ hạn. Rồi so với giai đoạn tab ghi "Đang làm", quay lại, và kiểm 0 lệnh ghi.
   - Đối chứng: trên front main dc6a043 (trước H10), eval ĐỎ ở A, B, C, D, E, còn F, G xanh. Eval bắt được thật.
2. **adv-07-sap-toi-khi-ho-so-tai-cham.cjs**: giữ /summary 2,5 giây, để kế hoạch về trước ngày cưới. Lấy mẫu mục mỗi 100 ms.
   - Mong đợi: không lúc nào hiện việc của giai đoạn đã qua hay chữ "quá hạn".
   - Kết quả: Trang chủ chờ summary rồi mới vẽ, nên xanh.
3. **adv-08-ngay-doi-tu-noi-khac-sap-toi-khop-tab.cjs**: ngày cưới đổi từ nơi khác (PATCH thẳng lên back) trong lúc app mở. Đi qua lại tab hai lượt rồi tải lại.
   - Mong đợi: lúc nào "Sắp tới" và tab cũng cùng giai đoạn Đang làm. Sau tải lại cả hai theo ngày mới. 0 lệnh ghi.
- Ba eval này chỉ đúng cho việc này, cùng bối cảnh hai PR. Không chép vào bể.
- Đề nghị: khi inv-T320-a đưa vào planner/front/plan, Chief of Staff cân nhắc kéo adv-06 vào planner/front/home như bất biến "Sắp tới theo giai đoạn của tab".
- Đã đọc, không đỏ: `viewPhases` gọi `.every` trên phases. Nếu phases không phải mảng thì lỗi, trước đây pickUpcoming chịu được. Ca này không với tới được: PUT /timeline của back từ chối phases không phải mảng (api/timeline.js dòng 43).

## Trạng thái
- Không đổi state (T-327 vẫn done). Không chạy git trong tohong-hq. Không sửa code hay eval cũ.
