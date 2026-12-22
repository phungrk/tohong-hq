// Tiêu chí 5: cách nhận gu trong câu hỏi (H3) và câu báo khi không vendor nào khớp (H4 câu 2, 3).
import { chat, check, done, tagsOf, POOL, UAT, PLAIN, N_AREA, nStyle, N_NONE } from "./lib.mjs";
const AI = "Mình gợi ý vài bên để anh chị tham khảo.";
const photo = POOL.filter((v) => v.category === "photography");
const upTo = (tr, ...tags) => photo.filter((v) => v.priceMin <= tr && tagsOf(v).some((t) => tags.includes(t)));
check(upTo(24, "editorial").length === 0, "tiền đề: không studio thẻ editorial trong 20 triệu (kể cả nới 20%)");
check(upTo(4.8, "editorial", "rustic").length === 0, "tiền đề: không studio editorial/rustic trong 4 triệu");
check(upTo(20, "rustic").length > 0, "tiền đề: có studio rustic trong 20 triệu");
{ const m = upTo(2, "korean", "soft"); check(m.length > 0 && m.every((v) => tagsOf(v).includes("korean") && tagsOf(v).includes("soft")), "tiền đề: trong 2 triệu, studio korean/soft đều có cả hai thẻ"); }
check(!photo.some((v) => v.priceMin <= 0.6), "tiền đề: không studio nào trong 0,5 triệu (kể cả nới 20%)");
async function case_(name, opts, notices) {
  const r = await chat({ ...opts, parts: [AI] });
  const want = [...notices, AI].join("\n\n");
  check(r.visible === want && r.stored === want, `${name}: chữ hiện và chữ lưu đúng (thấy ${JSON.stringify(r.visible.slice(0, 160))})`);
}
const Q = (s) => ({ message: `${s} dưới 20 triệu` });
const ED = nStyle("tạp chí");
// Nhận gu: từ khoá + tên gu, thứ tự bất kỳ.
for (const s of ["Gợi ý studio chụp ảnh phong cách tạp chí", "Gợi ý studio chụp ảnh gu tạp chí", "Gợi ý studio chụp ảnh kiểu tạp chí", "Gợi ý studio chụp ảnh style editorial",
  "Gợi ý studio chụp ảnh tạp chí, phong cách nào cũng được", "Gợi ý studio chụp ảnh, phong cách nào đẹp, mình thích ảnh tạp chí", "Gợi ý studio chụp ảnh PHONG CÁCH Tạp Chí"])
  await case_(`nhận gu: "${s}"`, Q(s), [ED]);
// Không nhận gu: thiếu từ khoá, hoặc từ khoá / tên gu chỉ là một mảnh của từ khác.
for (const s of ["Gợi ý studio chụp ảnh tạp chí", "Gợi ý studio chụp ảnh Quý Nguyễn tạp chí", "Gợi ý studio chụp ảnh phong cách tạp chíx"])
  await case_(`không nhận gu: "${s}"`, Q(s), []);
// Nhiều gu: hợp, khớp = ít nhất một thẻ.
await case_("nhiều gu, chỉ một gu có vendor", Q("Gợi ý studio chụp ảnh phong cách tạp chí hoặc mộc mạc"), []);
await case_("nhiều gu, vendor có cả hai thẻ", { message: "Gợi ý studio chụp ảnh phong cách Hàn hoặc nhẹ nhàng dưới 2 triệu" }, []);
await case_("nhiều gu đều không có: nhãn theo thứ tự bảng", { message: "Gợi ý studio chụp ảnh phong cách tạp chí hoặc mộc mạc dưới 4 triệu" }, [nStyle("mộc mạc hoặc tạp chí")]);
await case_("không studio gu tạp chí + nêu quận", { message: "Gợi ý studio chụp ảnh phong cách tạp chí ở Q7 dưới 20 triệu" }, [N_AREA, ED]);
await case_("không studio nào trong ngân sách", { message: "Gợi ý studio chụp ảnh dưới 0,5 triệu" }, [N_NONE]);
await case_("không studio nào, có nêu gu", { message: "Gợi ý studio chụp ảnh phong cách Hàn dưới 0,5 triệu" }, [nStyle("Hàn Quốc")]);
await case_("chữ Hàn Quốc không cần từ khoá", { message: "Gợi ý studio chụp ảnh Hàn Quốc dưới 0,5 triệu" }, [nStyle("Hàn Quốc")]);
await case_("câu UAT (có studio Hàn, chỉ thiếu quận)", { message: UAT }, [N_AREA]);
await case_("có studio khớp", { message: PLAIN }, []);
await case_("chỉ hồ sơ có gu tạp chí, câu hỏi không nêu gu", { message: PLAIN, style: "editorial" }, []);
done();
