// T-278 adv-04 (adversary): P3 "minScore so với totalScore mới", phân trang offset/limit và chế độ không category (đường ids=/chi tiết dùng
// computeMatches limit Infinity không category) cho cùng điểm với danh sách theo hạng mục. Vendor không ảnh không bị mất khi minScore = 0 (P6).
const { mk, GPHOTO, PROFILE, computeMatches, expect, done } = await import("../T-277/lib/dung.mjs");
const pool = [
  mk("np_k", { styles: ["korean"] }),                         // không ảnh, khớp: 95 - 20 = 75
  mk("ph_none", { photos: [GPHOTO()], rating: 4.9, reviewCount: 500 }), // có ảnh, không tag
  mk("ph_k", { styles: ["korean"], photos: [GPHOTO()] }),
  mk("np_low", { styles: ["modern"], rating: 3.5, reviewCount: 0, availability: [1] }), // không ảnh, điểm thấp
  mk("ph_other", { category: "venue", photos: [GPHOTO()], capacity: { min: 50, max: 300 } }),
];
const all = computeMatches(PROFILE, { pool, category: "makeup", limit: 100 }).vendors;
const S = Object.fromEntries(all.map((v) => [v.id, v.match.totalScore]));
expect(all.length === 4, `minScore mặc định: mong 4 vendor makeup, thấy ${all.length}`);
expect(S.ph_k - S.np_k === 20, `cặp khớp gu: hiệu có ảnh/không ảnh phải 20, thấy ${S.ph_k}/${S.np_k}`);
// minScore nằm giữa điểm cũ và điểm mới của np_k => np_k phải bị loại; ph_none (>= ngưỡng) phải còn.
const thr = S.np_k + 1;
const f = computeMatches(PROFILE, { pool, category: "makeup", limit: 100, minScore: thr });
const fid = f.vendors.map((v) => v.id);
expect(!fid.includes("np_k"), `minScore=${thr}: np_k (${S.np_k}) phải bị loại (so điểm mới), thấy còn`);
expect(f.vendors.every((v) => v.match.totalScore >= thr), `minScore=${thr}: còn vendor dưới ngưỡng`);
expect(f.total === fid.length, `total ${f.total} khác số vendor ${fid.length}`);
// Phân trang: ghép các trang = danh sách đầy đủ, cùng thứ tự.
const pages = [0, 1, 2, 3].flatMap((o) => computeMatches(PROFILE, { pool, category: "makeup", limit: 1, offset: o }).vendors.map((v) => v.id));
expect(pages.join() === all.map((v) => v.id).join(), `phân trang lệch: ${pages.join()} vs ${all.map((v) => v.id).join()}`);
// Không category (đường ids=, chi tiết): cùng điểm.
const nocat = computeMatches(PROFILE, { pool, limit: Infinity }).vendors;
for (const v of nocat) if (v.id in S) expect(v.match.totalScore === S[v.id], `không category: ${v.id}=${v.match.totalScore}, theo hạng mục=${S[v.id]}`);
// Thứ tự trả về không tăng theo điểm.
for (let i = 1; i < all.length; i++) expect(all[i - 1].match.totalScore >= all[i].match.totalScore, `thứ tự đảo tại ${i}`);
done(`minScore/phân trang/không category nhất quán với điểm mới (${all.map((v) => v.id + ":" + v.match.totalScore).join(" ")})`);
