// T-277 tiêu chí 3. Không phá inv-002/inv-003: hai vendor giống hệt nhau (kể cả ảnh) chỉ khác tag thì lệch = không tag, khớp cao hơn;
// làm với CẢ hai trạng thái ảnh. Và đo ba ca chéo ảnh x gu (mọi thứ khác bằng nhau).
import { list, mk, byId, GPHOTO, expect, done } from "./lib/dung.mjs";
for (const [nhan, photos] of [["có ảnh", [GPHOTO()]], ["không ảnh", []]]) {
  const r = list([mk("m", { styles: ["korean"], photos }), mk("a", { styles: ["editorial"], photos }), mk("b", { styles: [], photos })]);
  const s = (id) => byId(r, id).match.totalScore;
  expect(s("a") === s("b"), `(${nhan}) tag lệch ${s("a")} khác không tag ${s("b")}`);
  expect(s("m") > s("a"), `(${nhan}) khớp ${s("m")} không hơn lệch ${s("a")}`);
  const ids = r.map((v) => v.id);
  expect(ids[0] === "m", `(${nhan}) vendor khớp không đứng đầu: ${ids}`);
}
// Chéo: khớp+không ảnh (K0), lệch+có ảnh (L1), khớp+có ảnh (K1), không tag+không ảnh (N0), không tag+có ảnh (N1).
const r = list([mk("K0", { styles: ["korean"] }), mk("L1", { styles: ["editorial"], photos: [GPHOTO()] }), mk("K1", { styles: ["korean"], photos: [GPHOTO()] }),
  mk("N0", { styles: [] }), mk("N1", { styles: [], photos: [GPHOTO()] })]);
const pos = Object.fromEntries(r.map((v, i) => [v.id, i]));
expect(pos.K1 < pos.L1 && pos.K1 < pos.N1, "khớp+có ảnh phải trên lệch/không tag có ảnh");
expect(pos.L1 < pos.K0 && pos.N1 < pos.K0, `vendor có ảnh thiếu nhãn phải trên vendor khớp gu không ảnh: ${r.map((v) => v.id)}`);
expect(pos.K0 < pos.N0, "khớp+không ảnh phải trên lệch/không tag không ảnh (inv-002 giữ trong nhóm không ảnh)");
// Thứ tự trả về nhất quán với điểm hiển thị (R8, inv-039): không cặp nào điểm thấp hơn mà đứng trên.
for (let i = 0; i + 1 < r.length; i++) expect(r[i].match.totalScore >= r[i + 1].match.totalScore, `thứ tự không theo totalScore tại ${r[i].id}/${r[i + 1].id}`);
done("lệch = không tag, khớp cao hơn ở cả hai trạng thái ảnh; có ảnh thiếu nhãn trên khớp gu không ảnh; thứ tự theo totalScore");
