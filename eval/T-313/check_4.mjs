// Tiêu chí 4: phong cách nêu trong câu hỏi quyết định ai vào danh sách: số ứng viên đúng thẻ = min(5, số vendor đúng thẻ trong ngân sách), và đứng đầu.
import { chat, candidates, vendorByName, POOL, check, done, UAT } from "./lib.mjs";
const eligible = (tag, maxTr) => POOL.filter((v) => v.category === "photography" && v.city === "HCMC" && v.isVerified && !(v.rating > 0 && v.rating < 3.5) && v.priceMin <= maxTr && (v.styles || []).includes(tag));
async function case_(message, tag, style = null) {
  const n = eligible(tag, 20).length;
  check(n > 0, `tiền đề: dữ liệu có vendor thẻ ${tag} trong 20 triệu (${n})`);
  const c = candidates((await chat({ message, style })).system);
  const has = c.map((x) => (vendorByName(x.name)?.styles || []).includes(tag));
  const want = Math.min(5, n);
  check(c.length === 5, `"${message}": danh sách đủ 5 (thấy ${c.length})`);
  check(has.filter(Boolean).length === want && has.slice(0, want).every(Boolean), `"${message}"${style ? ` (hồ sơ ${style})` : ""}: ${want} vendor thẻ ${tag} đứng đầu (thấy ${has.map((h) => (h ? 1 : 0)).join("")})`);
}
await case_(UAT, "korean");
await case_("Gợi ý studio chụp ảnh phong cách Hàn Quốc dưới 20 triệu", "korean", "luxury");
await case_("Tìm studio chụp ảnh style korean dưới 20 triệu", "korean", "rustic");
await case_("Gợi ý studio chụp ảnh phong cách mộc mạc dưới 20 triệu", "rustic");
await case_("Gợi ý studio chụp ảnh gu tối giản dưới 20 triệu", "minimalist", "luxury");
done();
