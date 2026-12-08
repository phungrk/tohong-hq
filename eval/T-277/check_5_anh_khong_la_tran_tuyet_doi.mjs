// T-277 tiêu chí 5. Ảnh là một tín hiệu có chặn: (a) vendor không ảnh hơn vendor có ảnh 25 điểm ở tín hiệu KHÁC (còn lịch tháng cưới) vẫn đứng trên;
// (b) vendor không ảnh chỉ hơn ở style (khớp gu 17,5 điểm) thì đứng dưới; (c) điểm của vendor có ảnh không đổi so với trước (bảo vệ chỉ số: vendor có ảnh không bị trừ);
// (d) điểm vendor không ảnh bị trừ đúng 20 và chặn dưới ở 0 (đáy điểm gốc thật là 18); vendor 0 điểm vẫn nằm trong danh sách; mọi điểm trong [0,100].
import { list, mk, byId, GPHOTO, PROFILE, expect, done } from "./lib/dung.mjs";
const trongNgayCuoi = [6];            // cưới tháng 6
const khongTrongNgayCuoi = [1, 2];
// (a)
let r = list([mk("A", { photos: [GPHOTO()], availability: khongTrongNgayCuoi }), mk("B", { availability: trongNgayCuoi })]);
expect(r[0].id === "B", `(a) vendor không ảnh hơn 25 điểm ở lịch phải đứng trên; thứ tự ${r.map((v) => v.id)}`);
// (b)
r = list([mk("A", { photos: [GPHOTO()], styles: [] }), mk("B", { styles: ["korean"] })]);
expect(r[0].id === "A", `(b) chỉ hơn ở style thì vendor có ảnh phải đứng trên; thứ tự ${r.map((v) => v.id)}`);
// (c) vendor có ảnh: điểm = công thức cũ. Tính tay: 0.35*style + 0.25*lịch + 0.2*ngân sách + 0.1*sức chứa + 0.1*chất lượng.
// style 0,5 (không tag), lịch 1, ngân sách 1 (giá tối đa 5 <= 10), sức chứa 1 (không khai), chất lượng (4,6-3,5)/1,5=0,7333 (30 đánh giá < 100).
const goc = Math.round(100 * (0.35 * 0.5 + 0.25 + 0.2 + 0.1 + 0.1 * ((4.6 - 3.5) / 1.5)));
r = list([mk("P", { photos: [GPHOTO()] }), mk("Q")]);
expect(byId(r, "P").match.totalScore === goc, `(c) điểm vendor có ảnh ${byId(r, "P").match.totalScore}, công thức cũ cho ${goc}`);
expect(byId(r, "Q").match.totalScore === goc - 20, `(d) vendor không ảnh ${byId(r, "Q").match.totalScore}, cần ${goc - 20}`);
// (d) đáy thật của điểm gốc là 18 (sức chứa 0 + chất lượng 0): venue sức chứa 50-200, 500 khách, rating 3,5, lịch lệch, vượt ngân sách.
// Quy tắc chặn: điểm không ảnh = max(0, điểm gốc - 20). Vendor còn trong danh sách (không bị minScore mặc định 0 loại), hiện 0, không âm.
const lo = { category: "venue", catLabel: "Nhà hàng", styles: [], tags: [], availability: khongTrongNgayCuoi, priceMin: 50, priceMax: 100, rating: 3.5, reviewCount: 5, capacity: { min: 50, max: 200 } };
const P500 = { ...PROFILE, guestCount: 500, budgetByCategory: { venue: 10 } };
r = list([mk("T", lo), mk("U", { ...lo, photos: [GPHOTO()] })], P500, "venue");
expect(r.length === 2, `(d) vendor điểm gốc thấp bị ẩn: danh sách ${r.length} vendor, cần 2 (P6)`);
const t = byId(r, "T")?.match.totalScore, u = byId(r, "U")?.match.totalScore;
expect(u === 18, `(d) điểm gốc thấp nhất kỳ vọng 18, nhận ${u}`);
expect(t === 0, `(d) không ảnh điểm gốc 18 cần 0 (chặn ở 0), nhận ${t}`);
// Nhánh dương sau khi trừ: lịch đúng nâng điểm gốc lên trên 20, không ảnh = điểm gốc - 20 đúng.
const x = list([mk("X", { ...lo, availability: trongNgayCuoi, photos: [GPHOTO()] }), mk("Y", { ...lo, availability: trongNgayCuoi })], P500, "venue");
expect(byId(x, "Y").match.totalScore === Math.max(0, byId(x, "X").match.totalScore - 20), `(d) nhánh dương: không ảnh ${byId(x, "Y").match.totalScore}, có ảnh ${byId(x, "X").match.totalScore}`);
for (const v of list([mk("a"), mk("b", { photos: [GPHOTO()], styles: ["korean"] })], PROFILE)) expect(v.match.totalScore >= 0 && v.match.totalScore <= 100, "điểm ngoài [0,100]");
done("ảnh là tín hiệu có chặn: lịch 25 điểm thắng ảnh, style 17,5 điểm thua ảnh, vendor có ảnh giữ điểm cũ, vendor không ảnh trừ đúng 20");
