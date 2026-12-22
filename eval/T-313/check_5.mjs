// Tiêu chí 5: không có vendor khớp -> câu trả lời nói rõ, dù LLM nói gì; có vendor khớp -> không nói.
import { chat, check, done, POOL, UAT, PLAIN, N_AREA, nStyle, N_NONE } from "./lib.mjs";
const AI = "Mình gợi ý vài bên để anh chị tham khảo.";
const photo = POOL.filter((v) => v.category === "photography");
check(!photo.some((v) => v.priceMin <= 24 && (v.styles || []).includes("editorial")), "tiền đề: không studio thẻ editorial trong 20 triệu (kể cả nới 20%)");
check(!photo.some((v) => v.priceMin <= 0.6), "tiền đề: không studio nào trong 0,5 triệu (kể cả nới 20%)");
async function case_(name, opts, notices) {
  const r = await chat({ ...opts, parts: [AI] });
  const want = [...notices, AI].join("\n\n");
  check(r.visible === want && r.stored === want, `${name}: chữ hiện và chữ lưu đúng (thấy ${JSON.stringify(r.visible.slice(0, 120))})`);
}
await case_("không studio gu tạp chí", { message: "Gợi ý studio chụp ảnh phong cách tạp chí dưới 20 triệu" }, [nStyle("tạp chí")]);
await case_("không studio gu tạp chí + nêu quận", { message: "Gợi ý studio chụp ảnh phong cách tạp chí ở Q7 dưới 20 triệu" }, [N_AREA, nStyle("tạp chí")]);
await case_("không studio nào trong ngân sách", { message: "Gợi ý studio chụp ảnh dưới 0,5 triệu" }, [N_NONE]);
await case_("không studio nào, có nêu gu", { message: "Gợi ý studio chụp ảnh phong cách Hàn dưới 0,5 triệu" }, [nStyle("Hàn Quốc")]);
await case_("câu UAT (có studio Hàn, chỉ thiếu quận)", { message: UAT }, [N_AREA]);
await case_("có studio khớp", { message: PLAIN }, []);
await case_("chỉ hồ sơ có gu tạp chí, câu hỏi không nêu gu", { message: PLAIN, style: "editorial" }, []);
done();
