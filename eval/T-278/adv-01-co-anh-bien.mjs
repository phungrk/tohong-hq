// T-278 adv-01 (adversary): luật "có ảnh" P1/P2 ở các input biên mà check_4 không chạm.
// Đo hộp đen qua computeMatches: hiệu điểm với bản sao không ảnh phải đúng 0 (có ảnh) hoặc 20 (không ảnh).
// Mong đợi lấy thẳng từ P1 (= usablePhotos của front, src/vendorImageUrls.js).
const { mk, list, byId, expect, done } = await import("../T-277/lib/dung.mjs");
const G = "https://lh3.googleusercontent.com/p/abc=s800";
const M = "https://www.marry.vn/images/x.jpg";
const cases = [
  // [tên, photos, có ảnh?]
  ["photos là chuỗi url", M, false],
  ["photos là object đơn", { url: M }, false],
  ["photos là null", null, false],
  ["photos là số", 3, false],
  ["phần tử null/số/chuỗi", [null, 5, M], false],
  ["url là số", [{ url: 123 }], false],
  ["url là mảng", [{ url: [M] }], false],
  ["source ' Google ' có khoảng trắng, thiếu tên", [{ url: M, source: " Google " }], false],
  ["host viết hoa googleusercontent, thiếu tên", [{ url: "HTTPS://LH3.GOOGLEUSERCONTENT.COM/x" }], false],
  ["url Google có khoảng trắng đầu, thiếu tên", [{ url: "  " + G }], false],
  ["tên miền gốc googleusercontent.com, thiếu tên", [{ url: "https://googleusercontent.com/x" }], false],
  ["Google, attribution là mảng", [{ url: G, source: "google", attribution: ["Truc"] }], false],
  ["Google, attribution là số", [{ url: G, source: "google", attribution: 7 }], false],
  ["Google, attribution tab/xuống dòng", [{ url: G, source: "google", attribution: "\t\n " }], false],
  ["host giả notgoogleusercontent.com, không source", [{ url: "https://notgoogleusercontent.com/x" }], true],
  ["host giả googleusercontent.com.evil.vn", [{ url: "https://googleusercontent.com.evil.vn/x" }], true],
  ["url không phân tích được, không source", [{ url: "anh-1.jpg" }], true],
  ["source marry, có attribution khoảng trắng", [{ url: M, source: "marry", attribution: "  " }], true],
  ["source khác Google, url Google có tên", [{ url: G, source: "marry", attribution: "A" }], true],
  ["Google thiếu tên + marry hợp lệ ở cuối", [{ url: G, source: "google" }, {}, { url: M }], true],
  ["source 'googlemaps' (không phải google), url marry", [{ url: M, source: "googlemaps" }], true],
];
const base = { styles: ["korean"], rating: 4.6, reviewCount: 30 };
const pool = [mk("ref_none", { ...base, photos: [] }), ...cases.map((c, i) => mk("c" + i, { ...base, photos: c[1] }))];
const vs = list(pool);
const ref = byId(vs, "ref_none")?.match.totalScore;
expect(typeof ref === "number", "vendor tham chiếu không có trong danh sách");
cases.forEach(([name, , has], i) => {
  const v = byId(vs, "c" + i);
  if (!v) return expect(false, `${name}: vendor bị ẩn khỏi danh sách (P6)`);
  const diff = v.match.totalScore - ref;
  expect(diff === (has ? 20 : 0), `${name}: mong ${has ? "có ảnh (+20 so với không ảnh)" : "không ảnh"}, hiệu = ${diff}`);
});
done(`${cases.length} ca biên của "có ảnh" đúng P1`);
