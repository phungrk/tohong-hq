// T-278 adv-02 (adversary): P5/P5b/R8/P6 trên đường chat với pool ngẫu nhiên (hạt cố định, tái lập được), đo hộp đen như inv-039.
// Mỗi pool 3..12 vendor makeup (ảnh dùng được / ảnh Google thiếu tên / không ảnh; tag khớp / lệch / rỗng; lịch; rating; bằng điểm).
// Kiểm: (1) chat trả đúng min(5, số vendor) (P5b+R8 không làm thiếu); (2) final_score = totalScore của computeMatches (P5);
// (3) mọi cặp khác nhóm ảnh: vendor đứng trên có điểm >= vendor đứng dưới, HAI CHIỀU (P5b);
// (4) vendor được chọn thì mọi vendor khác nhóm ảnh có điểm cao hơn nó cũng được chọn (không bị MMR bỏ để nhường chỗ) (P5b);
// (5) R8: cặp khác nhóm gu, vendor đứng trên có điểm >= vendor dưới.
const { mk, GPHOTO, list, chatTop, expect, done } = await import("../T-277/lib/dung.mjs");
let seed = 2781;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const PH = [[], [GPHOTO()], [{ url: "https://lh3.googleusercontent.com/x=s1", source: "google" }], [{ url: "https://www.marry.vn/a.jpg" }]];
const usable = (ph) => ph.length > 0 && !(ph[0].source === "google" && !ph[0].attribution);
const ST = [[], ["korean"], ["modern"], ["korean", "soft"], ["rustic", "boho"], ["soft"]];
const AV = [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [1, 2], [6]];
const RT = [3.5, 4.0, 4.6, 4.9];
const N = Number(process.env.ADV_N || 40);
for (let it = 0; it < N; it++) {
  const n = 3 + Math.floor(rnd() * 10);
  const pool = Array.from({ length: n }, (_, i) => mk(`v${it}_${i}`, {
    photos: pick(PH), styles: pick(ST), availability: pick(AV), rating: pick(RT), reviewCount: pick([5, 30, 500]),
  }));
  const has = Object.fromEntries(pool.map((v) => [v.id, usable(v.photos)]));
  const lst = list(pool);
  const score = Object.fromEntries(lst.map((v) => [v.id, v.match.totalScore]));
  const matched = Object.fromEntries(lst.map((v) => [v.id, v.match.styleCoverage.matched > 0]));
  const top = await chatTop(pool);
  const ids = top.map((m) => m.vendor_id);
  const tag = `pool#${it} (n=${n}) [${top.map((m) => `${m.vendor_id}:${m.final_score}${has[m.vendor_id] ? "P" : "N"}`).join(" ")}]`;
  expect(top.length === Math.min(5, n), `${tag}: trả ${top.length}, mong ${Math.min(5, n)}`);
  for (const m of top) expect(m.final_score === score[m.vendor_id], `${tag}: final_score ${m.vendor_id}=${m.final_score} khác danh sách ${score[m.vendor_id]}`);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = ids[i], b = ids[j];
    if (has[a] !== has[b]) expect(score[a] >= score[b], `${tag}: P5b đảo ${a}(${score[a]}) trên ${b}(${score[b]})`);
    if (matched[a] !== matched[b]) expect(score[a] >= score[b], `${tag}: R8 đảo ${a}(${score[a]}) trên ${b}(${score[b]})`);
  }
  if (n > 5) for (const a of ids) for (const v of lst) {
    if (!ids.includes(v.id) && has[v.id] !== has[a] && score[v.id] > score[a])
      expect(false, `${tag}: bỏ ${v.id}(${score[v.id]}, ${has[v.id] ? "có ảnh" : "không ảnh"}) để chọn ${a}(${score[a]})`);
  }
}
done(`${N} pool ngẫu nhiên: chat đủ min(5,n), điểm khớp danh sách, P5b hai chiều, R8 giữ`);
