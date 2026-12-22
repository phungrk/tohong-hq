// Tiêu chí 3: phong cách nêu trong prompt cho mỗi vendor đúng bằng thẻ của chính vendor đó (không suy rộng "nhẹ nhàng" thành "Hàn Quốc").
import { chat, candidates, vendorByName, expectedStyle, tagsOf, withPool, hasRule, check, done, UAT, PLAIN, RULE_STYLE } from "./lib.mjs";
const CASES = [
  ["câu UAT, khách chưa chọn gu", { message: UAT }],
  ["không nêu gu", { message: PLAIN }],
  ["hồ sơ gu korean", { message: PLAIN, style: "korean" }],
  ["hồ sơ gu korean, loại thẻ korean", { message: PLAIN, style: "korean", dealbreakers: ["korean"] }],
  ["hồ sơ gu modern, loại thẻ modern", { message: PLAIN, style: "modern", dealbreakers: ["modern"] }],
];
for (const [name, opts] of CASES) {
  const r = await chat(opts);
  const c = candidates(r.system);
  check(hasRule(r.system, RULE_STYLE), `${name}: prompt có dòng quy tắc phong cách`);
  check(c.length > 0, `${name}: có ứng viên`);
  for (const x of c) {
    const v = vendorByName(x.name);
    check(!!v, `${name}: "${x.name}" có trong dữ liệu`);
    if (!v) continue;
    check(x.style === expectedStyle(v), `${name}: "${x.name}" dòng Phong cách = "${expectedStyle(v)}" (thấy ${JSON.stringify(x.style)})`);
    for (const [tag, label] of [["korean", "Hàn Quốc"], ["modern", "hiện đại"]]) {
      if (!tagsOf(v).includes(tag)) check(!x.why.includes(label), `${name}: "${x.name}" không có thẻ ${tag} thì dòng Phù hợp vì không nói "${label}"`);
    }
  }
  if (name.includes("loại thẻ korean")) check(c.some((x) => tagsOf(vendorByName(x.name) || {}).includes("soft")), "tiền đề: có ứng viên gu nhẹ nhàng không có thẻ korean");
}
{ // thẻ trùng / hoa-thường / thẻ lạ (pool dựng)
  const mk = (id, styles) => ({ id, name: "V " + id, category: "photography", catLabel: "Chụp ảnh", catIcon: "camera", description: "", styles, tags: styles, priceMin: 5, priceMax: 16, city: "HCMC", rating: 4.6, reviewCount: 30, photos: [], availability: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], isVerified: true });
  const c = candidates((await withPool([mk("a", [" KOREAN ", "korean", "Soft"]), mk("b", ["boho"]), mk("c", ["Modern", "boho", "modern"])], { message: PLAIN })).system);
  const got = Object.fromEntries(c.map((x) => [x.name, x.style]));
  for (const [n, want] of [["V a", "Hàn Quốc, nhẹ nhàng"], ["V b", "chưa có dữ liệu"], ["V c", "hiện đại"]]) check(got[n] === want, `${n}: Phong cách = "${want}" (thấy ${JSON.stringify(got[n])})`);
}
done();
