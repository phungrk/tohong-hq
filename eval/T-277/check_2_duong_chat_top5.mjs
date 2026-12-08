// T-277 tiêu chí 2. Đường chat (top 5 người dùng thấy), đo hộp đen qua buildChatContext trên pool dựng (không điểm nối nào trong code sản phẩm).
// (a) ca chụp màn hình dựng; (b) thiếu ảnh thì vẫn lấp chỗ; (c) ca MMR: vendor có ảnh không nhãn không bị vendor không ảnh tag lệch vượt mặt;
// (d) ca giống decor thật (không gu, nhiều vendor có ảnh trùng "không nhãn", một vendor không ảnh có tag); (e) không quá tay: vendor không ảnh hơn 5 điểm vẫn đứng trên.
// Luật xếp trong top 5: giữa vendor có ảnh và không ảnh, điểm hiển thị (final_score) cao hơn thì đứng trên, tức không đảo theo độ đa dạng (P5).
import { chatTop, caCapu, mk, GPHOTO, expect, done } from "./lib/dung.mjs";
const hasPhoto = (id) => id === "m_ngoisao" || id.startsWith("g_") || id.startsWith("p_");
const ids = (r) => r.map((m) => m.vendor_id);
// Không cặp (có ảnh, không ảnh) nào ở vị trí i<j mà điểm i < điểm j.
const dao = (r) => { for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++)
  if (hasPhoto(r[i].vendor_id) !== hasPhoto(r[j].vendor_id) && r[i].final_score < r[j].final_score) return `${r[i].vendor_id}:${r[i].final_score} trên ${r[j].vendor_id}:${r[j].final_score}`; return null; };

// (a)
const a = await chatTop(caCapu());
expect(a.length === 5 && ids(a).every(hasPhoto), `(a) top 5 chat có vendor không ảnh hoặc không đủ 5: ${ids(a)}`);
// (b)
const pool2 = [mk("p1", { photos: [GPHOTO()] }), mk("n1", { styles: ["korean"] }), mk("n2", { styles: ["korean"] }), mk("n3", { styles: ["korean"] }), mk("n4", { styles: ["soft"] })];
const b = ids(await chatTop(pool2));
expect(b.length === 5 && b[0] === "p1", `(b) pool chỉ 1 vendor có ảnh: cần đủ 5 và p1 đứng đầu, nhận ${b}`);
// (c) 6 vendor có ảnh không nhãn (cùng điểm) + 3 vendor không ảnh tag lệch gu korean (editorial/rustic/luxury); cùng giá, lịch, rating. Cùng nhóm "không khớp gu".
const poolC = [...[1, 2, 3, 4, 5, 6].map((i) => mk("p_" + i, { photos: [GPHOTO()] })), ...[["editorial"], ["rustic"], ["luxury"]].map((st, i) => mk("n_" + (i + 1), { styles: st }))];
const c = await chatTop(poolC);
expect(c.length === 5 && ids(c).every(hasPhoto), `(c) vendor có ảnh không nhãn bị vendor không ảnh tag lệch vượt mặt: ${c.map((m) => m.vendor_id + ":" + m.final_score)}`);
// (d) giống decor thật: không gu, ngân sách 100tr; 2 vendor có ảnh không nhãn + 3 có ảnh tag khác nhau + 1 không ảnh có tag; cùng điểm gốc.
const dc = (id, over) => mk(id, { category: "decor", catLabel: "Hoa cưới", priceMin: 10, priceMax: 30, ...over });
const poolD = [dc("p_1", { photos: [GPHOTO()] }), dc("p_2", { photos: [GPHOTO()] }), dc("p_3", { photos: [GPHOTO()], styles: ["rustic"] }),
  dc("p_4", { photos: [GPHOTO()], styles: ["modern"] }), dc("p_5", { photos: [GPHOTO()], styles: ["luxury"] }), dc("n_1", { styles: ["classic"] })];
const d = await chatTop(poolD, { message: "Kiếm hoa cưới cầm tay 100tr", styles: [] });
expect(d.length === 5 && ids(d).every(hasPhoto), `(d) ca decor: vendor không ảnh lọt top 5 khi còn đủ 5 vendor có ảnh: ${d.map((m) => m.vendor_id + ":" + m.final_score)}`);
// (e) lịch tháng cưới (6) hơn 5 điểm: 4 vendor có ảnh lệch lịch (điểm 55) và 2 vendor không ảnh đúng lịch (điểm 60) -> hai vendor không ảnh phải đứng đầu.
const poolE = [...[1, 2, 3, 4].map((i) => mk("p_" + i, { photos: [GPHOTO()], availability: [1, 2] })), mk("n_1", { availability: [6] }), mk("n_2", { availability: [6] })];
const e = await chatTop(poolE);
expect(ids(e).slice(0, 2).every((id) => id.startsWith("n_")), `(e) vendor không ảnh hơn điểm bị đẩy xuống: ${e.map((m) => m.vendor_id + ":" + m.final_score)}`);
for (const [ten, r] of [["a", a], ["b", await chatTop(pool2)], ["c", c], ["d", d], ["e", e]]) { const x = dao(r); expect(!x, `(${ten}) đảo theo điểm giữa có ảnh/không ảnh: ${x}`); }
done("chat top 5: vendor có ảnh không nhãn không bị vendor không ảnh vượt mặt (ca dựng + ca decor), điểm cao hơn vẫn thắng, thiếu ảnh thì vẫn lấp chỗ");
