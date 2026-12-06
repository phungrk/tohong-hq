# Spec T-273: Định dạng giá lẻ trong prompt chat

## Ý định
Giá trong lời AI (prompt chat) phải khớp giá trên thẻ và pool, kể cả giá có số lẻ: cặp đôi phải thấy "ước tính 1,5-5 triệu" chứ không phải "2-5tr". Nguồn: ADR-180 phụ lục 3 (`decisions/2026-12-06-adr-180-t271-khung-1-5-5-va-dong-chi-dinh.md`), phát hiện của adversary T-272 (`eval/T-272/adv-01-gia-uoc-tinh-le-trong-prompt-chat.py`). Merge trước PR tohong #167; T-272 chờ việc này.

## Bằng chứng
- Chạy adv-01 trên tohong-back main với pool có khung makeup 1,5-5 (pool sinh từ `/home/user/wt-t272`): `FAIL 5/5 vendor makeup ước tính sai giá trong prompt chat, vd marry_6c3505d6564c pool 1.5-5 nhưng prompt 'Giá: 2-5tr'`.
- Nguyên nhân quan sát được: `lib/matchFormatter.js` `formatPrice` làm tròn mỗi đầu về số nguyên triệu (`Math.round(x / 1_000_000)`); dòng "Theo số bàn" cùng file làm tròn 1 chữ số nhưng in dấu chấm ("12.5tr/bàn"), trong khi chip/UI dùng dấu phẩy ("3,9tr/bàn", `test/test_chip_tong.js`).
- Giá lẻ legacy cũng bị làm tròn (1,7 thành 2; 16,6 thành 17) từ trước T-271. Tự tin cao (~95%): đã tái hiện bằng eval tổng hợp, đỏ trên main.

## Giả thuyết
Nếu prompt chat in đúng giá lẻ thì AI nói lại đúng giá cặp đôi thấy trên thẻ, hết lệch "2-5tr" với "1,5-5tr". Chỉ số bảo vệ: mọi chữ khác trong prompt giữ nguyên; giá số nguyên giữ đúng dạng cũ.

## Hành vi (người dùng thấy gì)
Mọi số giá triệu trong khối prompt chat theo MỘT quy tắc: làm tròn nửa lên tới một chữ số thập phân, tính trên số triệu (đồng chia 1.000.000) bằng đúng phép của thẻ front `fmtTr` (tohong-front `src/ui/priceText.js`, T-187: `Math.round(x*10)/10`), nên lời AI và thẻ ra cùng chuỗi; dấu phẩy thập phân kiểu Việt; nếu sau làm tròn là số nguyên thì in số nguyên, không có ",0".
1. Dòng `   Giá: <min>-<max>tr[/bàn]` của mọi hạng mục: min 1,5 max 5 in `1,5-5tr`; 1,7 và 16,6 in `1,7-16,6tr`; 4,26 và 9,04 in `4,3-9tr`; 6 và 8 in `6-8tr`. Nơi hiện tại không in đầu nào (đầu bằng 0 bị bỏ, hoặc không có giá: "Liên hệ để hỏi báo giá") giữ nguyên hành vi cũ. Hậu tố `/bàn` giữ điều kiện cũ (venue có nguồn giá).
2. Dòng `   Theo số bàn: ≈ <giá tối đa>tr/bàn × <n> bàn` dùng cùng quy tắc: 12,5 in `12,5tr/bàn` (hiện in `12.5`); 4 in `4tr/bàn`; 7,85 in `7,9tr/bàn`.
   Mốc 0,05 làm tròn lên như thẻ: 4,35 in 4,4; 7,85 in 7,9; 3,55 in 3,6; 1,15 in 1,2; 0,05 in 0,1; 2,95 in 3 (3,0 bỏ ",0"). Giá nhỏ hơn 0,05 làm tròn về 0 và in "0" như thẻ (0,04-5 in `0-5tr`). Lưu ý cài đặt: phải chia sang triệu rồi mới làm tròn; làm tròn trực tiếp `Math.round(đồng/1e5)/10` sai khác thẻ ở 50/40001 giá hai chữ số thập phân do sai số float (vd 2,05 in 2 thay vì 2,1; 16,65 in 16,6 thay vì 16,7), và `toFixed(1)` sai ở nhiều mốc nửa.
   Ngoài phạm vi, giữ hành vi cũ: vendor chỉ có min hoặc chỉ có max (in "1,5-" hoặc "5tr" như hiện tại; pool hiện không có ca này).
3. Không đổi gì khác trong prompt: nhãn, thứ tự dòng, cờ ngân sách, hướng dẫn trả lời, khối "không có vendor"; không đổi cách chọn vendor hay tính giá.

## Ràng buộc (vòi)
- Repo: `phungrk/tohong-back` · Nhánh: `t-273-format-gia-le-prompt-chat` · Vùng (`area`): `planner/back/chat`
- Phạm vi code: một hàm định dạng triệu dùng chung trong `lib/matchFormatter.js`, gọi ở đúng hai chỗ trên (giá và "Theo số bàn"). Hàm nhận đồng (VND) vì `price_range` là đồng.
- Bất biến đã đọc: `eval/invariants/_shared/`, `eval/invariants/planner/` (INV-001..007, không liên quan chuỗi giá), `eval/invariants/planner/back/` và `planner/back/chat/` (INV-001..008 về lỗi/KV/Slack/SSE, không liên quan). Spec không vi phạm INV nào. Không có bất biến nào đang ghim định dạng giá nên không cần đổi bất biến.
- Test hiện có ghim `Giá: 4-15tr`, `18-28tr`, `20-25tr`, `10-15tr` (số nguyên) vẫn phải xanh không sửa.
- Không chạm: payment, auth, schema, dữ liệu người dùng, pool, matcher, `lib/vendorMatcher.js`, UI.
- Bậc đề xuất: B (đã đặt) — logic hiển thị trong prompt AI, đảo ngược được bằng revert, eval tự động phủ hết tiêu chí.

### Chốt phạm vi: gộp `api/vendors.js` hay không
Quyết định: KHÔNG gộp. Lý do: (a) `api/vendors.js` (prompt "vì sao hợp", `giá ${vendor.priceMin}–${vendor.priceMax}tr`) in giá đúng giá trị (1.5 không bị làm tròn), chỉ khác dấu chấm; không gây lệch giá như lỗi này; (b) hàm `getOrGenerateWhy` không export, muốn eval phải dựng harness route + auth + store + LLM giả, vượt cỡ spec nhỏ chặn việc đang chờ PR #167; (c) câu "vì sao" nằm trong cache theo profile-hash, đổi chuỗi giá sẽ làm cache cũ không đổi nhưng tiêu chí "không đổi prompt ngoài chuỗi giá" khó chứng minh bằng eval tại đó. Admin VendorData ("1.5–5") là UI, ngoài phạm vi. Hệ quả ghi nhận: prompt chat dùng "1,5-5tr", prompt "vì sao hợp" vẫn "1.5–5tr" cho tới khi có việc riêng (đề xuất việc nhỏ sau, Chief of Staff quyết).

## Tiêu chí chấp nhận và eval
| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Với mọi hạng mục, giá lẻ trong dòng `Giá:` in đúng một chữ số thập phân, dấu phẩy (1,5-5tr; 1,7-16,6tr; 4,26 thành 4,3; 4,24 thành 4,2; 3-16,6tr) | `node eval/T-273/check_1_gia_le_mot_chu_so_dau_phay_moi_hang_muc.mjs` |
| 2 | Giá số nguyên giữ nguyên dạng cũ: không ",0", không dấu chấm thập phân, `/bàn` đúng chỗ (6-8tr; 3-4tr/bàn) | `node eval/T-273/check_2_so_nguyen_khong_them_phay_khong.mjs` |
| 3 | Dòng `Theo số bàn` dùng cùng định dạng (12,5tr/bàn; 4tr/bàn) | `node eval/T-273/check_3_dong_theo_so_ban_cung_dinh_dang.mjs` |
| 4 | Ngoài hai dòng giá, prompt không đổi ký tự nào (so bản chụp golden trên main trước T-273; bốn ca: makeup ước tính, venue có nguồn giá, photo giá lẻ, mc số nguyên) | `node eval/T-273/check_4_khong_doi_prompt_ngoai_chuoi_gia.mjs` |
| 5 | Đi trọn đường chat (ghép chat → khối prompt) trên pool fixture có makeup ước tính 1,5-5 và giá lẻ legacy: giá trong prompt = giá pool tới 1 chữ số; FAIL nếu top không có vendor giá lẻ | `node eval/T-273/check_5_duong_chat_tron_ven_gia_le.mjs` |
| 6 | Lời AI = thẻ: 8000 giá (0,05 đến 400 tr, bước 0,05) cho cùng chuỗi với `fmtTr` của front, ở dòng `Giá:` và `Theo số bàn` | `node eval/T-273/check_6_khop_the_front_fmttr.mjs` |
| 7 | Không hỏng test hiện có của back | `cd /home/user/tohong-back && npm test` |

Ghi chú eval: check_1..4 chạy offline, chỉ import `tohong-back/lib/matchFormatter.js` (`TOHONG_BACK_REPO` hoặc `../tohong-back`), không cần pool. Bản chụp golden của check_4 là chuỗi prompt hiện hành; việc nào sau này cố ý đổi chữ prompt phải chụp lại bằng `node check_4… --chup` kèm lý do. check_5 tự dựng pool fixture (bản sao tạm của back) nên không cần `TOHONG_REPO`. check_6 dùng hàm front thật nếu thấy `TOHONG_FRONT_REPO` hoặc `../tohong-front`, không thì dùng bản sao công thức. adv-01 của T-272 không thuộc eval của T-273 (gate T-273 không đặt `TOHONG_REPO` nên nó không đo được); nó ở lại cho gate T-272, nơi có pool khung 1,5-5.

## Bất biến đề xuất (tầng 2)
INV đề xuất cho `planner/back/chat`: "mọi số giá triệu trong prompt chat không mất phần lẻ và không có ',0'" = check_1 + check_2 gộp, chạy offline nhanh. Spec critic rút khi spec qua cổng.

## Không làm
- Không gộp `api/vendors.js`, admin VendorData, front (xem Chốt phạm vi).
- Không đổi hành vi min=0 hoặc "Liên hệ để hỏi báo giá"; không đổi cách ghép, pool, điểm.
- Không đổi chữ prompt ngoài chuỗi giá; không sửa test hiện có cho khớp.

## Câu hỏi mở
Không.

## Đã sửa (vòng 2, defect T-273-D1)
- Câu "làm tròn nửa lên" có hai cách hiểu (đồng, hay toFixed trên triệu): nay chốt theo thẻ front fmtTr trên số triệu, thêm mốc 0,05, giá nhỏ hơn 0,05, chú thích float; thêm check_6 (đối chiếu hàm front, 8000 giá).
- Tiêu chí 5 không đo được ở gate T-273 (adv-01 phụ thuộc TOHONG_REPO): thay bằng check_5 trên pool fixture; adv-01 bỏ khỏi eval T-273, ở lại gate T-272.
- Ghi rõ min-hoặc-max-đơn ngoài phạm vi; sửa chú thích check_4.
