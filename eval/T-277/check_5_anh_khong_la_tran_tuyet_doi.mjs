// T-277 tiêu chí 5. Ảnh là một tín hiệu có chặn: (a) vendor không ảnh hơn vendor có ảnh 25 điểm ở tín hiệu KHÁC (còn lịch tháng cưới) vẫn đứng trên;
// (b) vendor không ảnh chỉ hơn ở style (khớp gu 17,5 điểm) thì đứng dưới; (c) điểm của vendor có ảnh không đổi so với trước (bảo vệ chỉ số: vendor có ảnh không bị trừ);
// (d) điểm vendor không ảnh bị trừ đúng 20; mọi điểm trong [0,100] (điểm gốc thấp nhất khả dĩ 27,5 nên phép trừ không cần chặn dưới).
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
// (d) ca điểm gốc thấp nhất: không lịch, vượt ngân sách, rating 3,5 -> vẫn đúng quy tắc trừ 20 và không âm.
const thap = mk("T", { availability: khongTrongNgayCuoi, priceMin: 30, priceMax: 60, rating: 3.5, reviewCount: 1, styles: [] });
r = list([thap, mk("U", { photos: [GPHOTO()], availability: khongTrongNgayCuoi, priceMin: 30, priceMax: 60, rating: 3.5, reviewCount: 1, styles: [] })]);
const t = byId(r, "T").match.totalScore, u = byId(r, "U").match.totalScore;
expect(t >= 0 && u <= 100 && t === Math.max(0, u - 20), `(d) điểm gốc thấp: không ảnh ${t}, có ảnh ${u}; cần ${Math.max(0, u - 20)} và >= 0`);
for (const v of list([mk("a"), mk("b", { photos: [GPHOTO()], styles: ["korean"] })], PROFILE)) expect(v.match.totalScore >= 0 && v.match.totalScore <= 100, "điểm ngoài [0,100]");
done("ảnh là tín hiệu có chặn: lịch 25 điểm thắng ảnh, style 17,5 điểm thua ảnh, vendor có ảnh giữ điểm cũ, vendor không ảnh trừ đúng 20");
