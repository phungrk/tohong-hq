// Tiêu chí 3: phong cách nêu trong prompt cho mỗi vendor đúng bằng thẻ của chính vendor đó (không suy rộng "nhẹ nhàng" thành "Hàn Quốc").
import { chat, candidates, vendorByName, expectedStyle, check, done, UAT, PLAIN, RULE_STYLE } from "./lib.mjs";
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
  check(r.system.split("\n").includes(RULE_STYLE), `${name}: prompt có dòng quy tắc phong cách`);
  check(c.length > 0, `${name}: có ứng viên`);
  for (const x of c) {
    const v = vendorByName(x.name);
    check(!!v, `${name}: "${x.name}" có trong dữ liệu`);
    if (!v) continue;
    check(x.style === expectedStyle(v), `${name}: "${x.name}" dòng Phong cách = "${expectedStyle(v)}" (thấy ${JSON.stringify(x.style)})`);
    for (const [tag, label] of [["korean", "Hàn Quốc"], ["modern", "hiện đại"]]) {
      if (!(v.styles || []).includes(tag)) check(!x.why.includes(label), `${name}: "${x.name}" không có thẻ ${tag} thì dòng Phù hợp vì không nói "${label}"`);
    }
  }
  if (name.includes("loại thẻ korean")) check(c.some((x) => (vendorByName(x.name)?.styles || []).includes("soft")), "tiền đề: có ứng viên gu nhẹ nhàng không có thẻ korean");
}
done();
