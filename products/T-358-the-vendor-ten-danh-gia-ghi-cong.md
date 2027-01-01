# Spec T-358: Thẻ vendor trong chat: tên đủ để phân biệt, đánh giá trống, ghi công ảnh hết bề ngang

## Ý định
Capu (2027-01-01, kèm ảnh chụp 3 màn): tên vendor trong thẻ, bảng so sánh và tin "Đã lưu" phải đọc được và phân biệt được; bảng so sánh không tô xanh vendor chưa có đánh giá; dòng ghi công ảnh giữ nguyên văn mà không bóp thẻ (`board/T-358.md`).

## Bằng chứng
- Ảnh chụp của Capu (mô tả lại): bảng so sánh 3 vendor đều hiện tên "Trung"; cả 3 ô Đánh giá tô xanh với "✓ —"; dòng "Ảnh: <tên rất dài>" chạy dọc dưới ô ảnh hẹp; tin "Đã lưu <tên rất dài> vào Vendors" tràn 7 dòng.
- Mã front main dc79e02, `src/screens/chat/VendorChatCards.jsx`: dòng 1101 và 1171 `v.name.split(' ')[0]`; dòng 1067 ô đánh giá ghi "—" và `bestMask(v.rating || 0)` đánh dấu mọi cột khi tất cả bằng 0; dòng 443 `PhotoCredit` nằm trong cột ảnh 100px; dòng 448 tên `nowrap`; dòng 88-101 `SaveFlash` không giới hạn dòng, `left: 50%` nên chỉ rộng tối đa nửa màn.
- Pool `tohong-back` c4a6626: 691 vendor. Tên dài nhất 118 ký tự (makeup), tên venue dài nhất 67 ký tự. Có nhiều venue cùng mở đầu "Trung Tâm Hội Nghị", gồm cặp "… Đại Hỷ Garden" và "… Đại Hỷ Palace" chỉ khác từ cuối. 86/87 venue trong pool có `rating` bằng 0. Tên tác giả ảnh dài nhất 118 ký tự.
- Đo trên main: tin "Đã lưu" với tên dài nhất cao 178px (10 dòng) ở 320px.

## Giả thuyết
Nếu tên hiện đủ và ô không có đánh giá không còn được tô xanh thì người dùng chọn đúng vendor định lưu từ bảng so sánh. Chỉ số bảo vệ: ghi công ảnh (INV-006, INV-007) vẫn xanh; trang không tràn ngang ở 320px. GIẢ ĐỊNH về tác động lên tỷ lệ lưu vendor, tự tin ~50%, không đo trong việc này.

## Hành vi (người dùng thấy gì)
Mọi quy tắc áp dụng ở bề rộng màn 320px và 390px; quy tắc 5 áp dụng cả ở màn rộng hơn.

1. **Đầu cột bảng so sánh.** Mỗi cột hiện **toàn bộ** tên vendor, nguyên văn, ở mọi độ dài: không giới hạn số dòng, không "…", không rút gọn. Tên xuống dòng trong cột của mình (từ dài hơn cột thì ngắt giữa từ), không tràn sang cột bên, không đè xuống hàng Giá. Cỡ chữ không nhỏ hơn 12px. Cột giữ rộng 86px. Đầu cột vì thế có thể cao hơn hiện nay.
2. **Câu "Tơ Hồng tư vấn".** Phần xếp hạng ghi tên đầy đủ, đúng dạng `Xếp theo độ phù hợp: <tên đủ> <điểm>% › <tên đủ> <điểm>%.`, xuống dòng tự nhiên. Vendor nào được đưa vào câu, thứ tự, và phần còn lại của đoạn không đổi.
3. **Ô hàng Đánh giá.**
   - Vendor không có đánh giá (không có số, hoặc bằng 0): ô ghi đúng hai chữ "Chưa có", không có "—", không tô xanh (cả nền lẫn chữ), không dấu ✓.
   - Vendor có đánh giá: ô ghi `★<số>` như hiện nay. Cột có số cao nhất **trong các vendor có đánh giá** được tô xanh kèm ✓; bằng nhau thì tất cả các cột bằng nhau đó. Chỉ một vendor có đánh giá thì ô đó được đánh dấu (như hiện nay).
   - Không vendor nào có đánh giá: không cột nào được coi là tốt nhất; cả hàng là "Chưa có", không xanh, không ✓. Hàng Đánh giá vẫn hiện.
4. **Tên trên thẻ gợi ý** (danh sách vendor trong chat). Tên dùng tối đa 2 dòng. Vừa 1 dòng thì 1 dòng; vừa 2 dòng thì hiện đủ; cần hơn 2 dòng thì cắt ở cuối dòng 2 bằng "…". Cỡ chữ không nhỏ hơn 13px.
5. **Tin nổi sau khi lưu** (lưu từ thẻ gợi ý, thẻ chi tiết, hoặc bảng so sánh). "Khung app" là cột giữa chứa toàn bộ app: rộng bằng màn khi màn không quá 768px, rộng 768px khi màn lớn hơn. Quy tắc này áp dụng ở mọi bề rộng màn từ 320px.
   - Luôn đúng 1 dòng (cao tối đa 44px), nhìn thấy được, nằm giữa khung app, rộng tối đa bằng **khung app** trừ 32px (không tính theo màn, không tính theo thẻ hay cột chat đang chứa nó).
   - Câu đầy đủ "Đã lưu <tên> vào Vendors" vừa trong giới hạn đó thì hiện đủ, tin ôm theo chữ.
   - Không vừa thì tin rộng đúng bằng khung app trừ 32px; **chỉ phần tên** bị cắt bằng "…"; "Đã lưu" và "vào Vendors" còn nguyên.
6. **Ghi công ảnh trên thẻ gợi ý.** Dòng "Ảnh: <tác giả>" chuyển ra khỏi cột ảnh 100px: nằm ngay dưới cả hàng (ô ảnh và cột thông tin), trên dải gợi ý, thẳng mép trái ô ảnh, dùng hết bề ngang hàng. Chữ nguyên văn, không cắt, xuống dòng khi dài, cách ô ảnh không quá 32px (T-156). Ô ảnh vẫn rộng 100px, cao ít nhất 100px và cao bằng cả hàng. Vendor không có ảnh Google thì không có dòng này.
7. **Giữ nguyên:** ghi công ở các bề mặt khác (chi tiết, chọn so sánh, bảng so sánh, Đã lưu, Ngân sách); cách đánh dấu hàng Giá, Phù hợp, Sức chứa; điểm phù hợp; chữ khác ngoài các điểm trên.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-front` · Nhánh: `feat/t358-the-vendor` · Vùng: `planner/front/vendor-images`
- Bất biến đã đọc: `_shared/`, `planner/`, `planner/front/`, `planner/front/vendor-images/` (INV-001 đến 007), `planner/front/layout` INV-003 (phủ nằm trong khung; quy tắc 5 giữ tính chất này). Tính chất của các bất biến giữ nguyên. Riêng cách INV-005 tìm cột bảng so sánh (theo chữ đầu của tên) đã lỗi thời vì Hành vi 1; Chief of Staff đã cập nhật theo ADR-247 (`decisions/2027-01-01-adr-247-inv-005-tim-cot-so-sanh-theo-du-ten.md`), nay nhận cả chữ đầu lẫn đủ tên. INV-006 và INV-007 (ghi công) đã chạy PASS trên bản sửa thử.
- T-156 (`products/T-156-ghi-cong-anh-google-o-moi-be-mat.md`) vẫn hiệu lực: tên tác giả nguyên văn, nhìn thấy được, không cắt, cỡ từ 10px, cách ảnh không quá 32px.
- Không đổi tên các export `VMatchChatCard`, `ChatActionsCtx`, `VendorProvider` (eval dựng bề mặt bằng chúng).
- Không chạm: API, dữ liệu vendor, cách tính phù hợp, dữ liệu đã lưu, payment, auth, schema.
- Bậc lưới lọc đề xuất: A. Chỉ hiển thị, eval phủ hết tiêu chí.

## Tiêu chí chấp nhận và eval
Chạy từ gốc `tohong-hq`. Biến: `TOHONG_FRONT_REPO`, `TOHONG_BACK_REPO` (pool thật). Eval dựng thẻ trong khung rộng như chat thật (khung app tối đa 768px; thẻ rộng 249px ở màn 320, 319px ở màn 390), API giả, ảnh PNG giả.

| # | Tiêu chí (có/không) | Eval | Trên main dc79e02 |
| --- | --- | --- | --- |
| 1 | Đầu cột bảng so sánh hiện đủ tên, trong cột, không cắt (3 "Trung Tâm Hội Nghị"; 3 tên dài nhất) | `node eval/T-358/check.cjs 1` | đỏ |
| 2 | Câu xếp hạng ghi đủ tên từng vendor | `node eval/T-358/check.cjs 2` | đỏ |
| 3 | Không có đánh giá thì "Chưa có", không xanh, không ✓; điểm cao nhất trong số có đánh giá vẫn được đánh dấu | `node eval/T-358/check.cjs 3` | đỏ |
| 4 | Tên trên thẻ gợi ý tối đa 2 dòng rồi "…"; tên ngắn và vừa hiện đủ | `node eval/T-358/check.cjs 4` | đỏ |
| 5 | Tin "Đã lưu" 1 dòng, trong khung app, rộng tối đa khung trừ 32px, chỉ tên bị "…" (cả 3 nơi bấm lưu; đo ở 320, 390, 1024px) | `node eval/T-358/check.cjs 5` | đỏ |
| 6 | Dòng ghi công trên thẻ gợi ý nằm dưới cả hàng, hết bề ngang, không bóp ô ảnh | `node eval/T-358/check.cjs 6` | đỏ |
| 7 | Giữ nguyên: ghi công nguyên văn cạnh ảnh; vendor không ảnh Google không có dòng ghi công; hàng Giá và Phù hợp vẫn tô ô tốt nhất | `node eval/T-358/check.cjs 7` | xanh |

Đã chạy cả 7 eval trên một bản sửa thử (ngoài worktree): 7/7 PASS, tức các tiêu chí đạt được cùng lúc.

Giới hạn đo: "…" được nhận ra khi phần tử cắt theo 2 dòng hoặc cắt 1 dòng của trình duyệt, hoặc chữ tự cắt kết thúc bằng "…"; eval không so ảnh chụp.

## Sửa sau Spec Gate
- Vòng 1 (T-358-D1): Hành vi 5 đổi "bề ngang màn trừ 32px" thành "khung app trừ 32px" theo phân xử của Chief of Staff (giữ tính chất layout INV-003); eval 5 thêm ca 1024px; eval 3 nhận cả dấu ✓ dạng chữ.
- Vòng 2 (T-358-D2): sửa câu về bất biến ở Ràng buộc, trỏ tới ADR-247. Hành vi và eval không đổi.

## Bất biến đề xuất (tầng 2)
- "Bảng so sánh không bao giờ đánh dấu tốt nhất (xanh, ✓) cho ô không có dữ liệu đánh giá." Eval: `node eval/T-358/check.cjs 3`.
- "Đầu cột bảng so sánh hiện đủ tên vendor, để hai vendor trùng phần đầu vẫn phân biệt được." Eval: `node eval/T-358/check.cjs 1`.
- "Tin Đã lưu nằm trong khung app, rộng tối đa khung trừ 32px." Eval: `node eval/T-358/check.cjs 5`.
- Chỉ đưa vào bể sau khi PR front merge (đang đỏ trên main).

## Không làm
- Không đổi dữ liệu vendor, API, cách tính phù hợp, chữ ngoài 5 điểm.
- Không đổi danh sách "Chọn tối đa 5 vendor", thẻ chi tiết, màn Vendors, Ngân sách.

## Câu hỏi mở
không. Màn "Chọn vendor để so sánh" (cũng cắt tên còn 1 dòng) để ngoài T-358; Chief of Staff mở việc riêng.
