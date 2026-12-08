// T-277 tiêu chí 4. "Có ảnh" = đúng luật ảnh hiện được của front (usablePhotos): url chuỗi không rỗng; ảnh Google (source "google" không phân biệt hoa thường,
// hoặc url ở googleusercontent.com) chỉ tính khi attribution sau trim không rỗng. KHÔNG xét tuổi/hết hạn của ảnh.
// Đo: vendor X và bản sao không ảnh Y: totalScore(X) - totalScore(Y) = 20 nếu X có ảnh, 0 nếu không (ở điểm cơ sở giữa thang, không chạm 0/100).
import { list, mk, byId, expect, done } from "./lib/dung.mjs";
const G = "https://lh3.googleusercontent.com/grass-cs/abc=s4800-w800";
const CASES = [
  ["photos rỗng", [], false],
  ["thiếu khoá photos", undefined, false],
  ["url rỗng", [{ url: "", source: "marry" }], false],
  ["url không phải chuỗi", [{ url: null, source: "marry" }], false],
  ["ảnh marry có url, không attribution", [{ url: "https://img.marry.vn/a.jpg", source: "marry" }], true],
  ["ảnh không có source, url thường", [{ url: "https://example.com/a.jpg" }], true],
  ["Google, attribution có tên", [{ url: G, source: "google", attribution: "Truc Phạm" }], true],
  ["Google, thiếu attribution", [{ url: G, source: "google" }], false],
  ["Google, attribution toàn khoảng trắng", [{ url: G, source: "google", attribution: "   " }], false],
  ["Google viết hoa, thiếu attribution", [{ url: G, source: "GOOGLE" }], false],
  ["url googleusercontent không source, thiếu attribution", [{ url: G }], false],
  ["url googleusercontent không source, có attribution", [{ url: G, attribution: "An" }], true],
  ["hai ảnh: một Google thiếu tên, một marry hợp lệ", [{ url: G, source: "google" }, { url: "https://img.marry.vn/b.jpg", source: "marry" }], true],
  ["ảnh Google lấy từ lâu (trường tuổi cũ), vẫn có tên", [{ url: G, source: "google", attribution: "An", fetchedAt: "2026-01-01", fetched_at: "2026-01-01" }], true],
  ["url Google giả đã hết hạn (không kiểm mạng)", [{ url: G + "&expired=1", source: "google", attribution: "An" }], true],
];
for (const [ten, photos, ky] of CASES) {
  const X = mk("X", { styles: [], ...(photos === undefined ? {} : { photos }) });
  if (photos === undefined) delete X.photos;
  const r = list([X, mk("Y", { styles: [] })]);
  const d = byId(r, "X").match.totalScore - byId(r, "Y").match.totalScore;
  expect(d === (ky ? 20 : 0), `"${ten}": chênh điểm ${d}, cần ${ky ? 20 : 0}`);
}
done(`${CASES.length} ca định nghĩa "có ảnh" đúng, không phụ thuộc tuổi/hết hạn ảnh`);
