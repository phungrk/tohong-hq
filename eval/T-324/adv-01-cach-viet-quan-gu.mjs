// T-324 adv-01 (adversary): cách viết quận/gu mà eval tầng 1 chưa chạm (H3, H4).
// NFD (bàn phím Mac/iOS gửi chữ tổ hợp), khoảng trắng lạ (NBSP, tab), dấu câu sát số quận, "Q. 7",
// tên vendor chứa quận/gu, "hairstyle" không phải từ khoá "style", câu phủ định vẫn coi như có nêu (spec "Không làm"),
// thứ tự gu trong câu không đổi danh sách.
import { chat, check, done, candidates, N_AREA, nStyle } from "../T-313/lib.mjs";
const AI = "Mình gợi ý vài bên.";
const run = async (message, style = null) => { const r = await chat({ message, style, parts: [AI] }); return r; };
const expect = async (name, message, notices) => {
  const r = await run(message);
  const want = [...notices, AI].join("\n\n");
  check(r.visible === want && r.stored === want, `${name}: ${JSON.stringify(r.visible.slice(0, 140))}`);
};
const Q = "Gợi ý studio chụp ảnh";
// Quận
// NFD chỉ ở phần quận/gu: cả câu NFD thì bộ nhận ý định cũ (không đổi theo spec) không coi là lượt tìm vendor.
await expect("NFD 'quận 7'", `${Q} ở ${"quận 7".normalize("NFD")} dưới 20 triệu`, [N_AREA]);
await expect("NFD 'Thủ Đức'", `${Q} ở ${"Thủ Đức".normalize("NFD")} dưới 20 triệu`, [N_AREA]);
await expect("viết hoa 'THỦ ĐỨC'", `${Q.toUpperCase()} Ở THỦ ĐỨC DƯỚI 20 TRIỆU`, [N_AREA]);
await expect("'Q.7,' dấu phẩy sát", `${Q} Q.7, dưới 20 triệu`, [N_AREA]);
await expect("'Q. 7' chấm + dấu cách", `${Q} ở Q. 7 dưới 20 triệu`, [N_AREA]);
await expect("'q7?' cuối câu", `${Q} dưới 20 triệu ở q7?`, [N_AREA]);
await expect("NBSP giữa 'quận' và số", `${Q} ở quận\u00a07 dưới 20 triệu`, [N_AREA]);
await expect("'Q0'/'Q13' không là quận", `${Q} gói Q0 hoặc Q13 dưới 20 triệu`, []);
await expect("'Phú Mỹ Hưng' ngoài danh sách spec: không câu báo", `${Q} gần Phú Mỹ Hưng dưới 20 triệu`, []);
await expect("tên vendor chứa quận vẫn tính là nêu quận", `${Q} giống Luxury Wedding Quận Gò Vấp dưới 20 triệu`, [N_AREA]);
// Gu
await expect("NFD 'phong cách Hàn Quốc', không vendor", `${Q} ${"phong cách Hàn Quốc".normalize("NFD")} dưới 0,5 triệu`, [nStyle("Hàn Quốc")]);
await expect("NBSP/tab trong gu", `${Q} phong\tcách Hàn\u00a0Quốc dưới 0,5 triệu`, [nStyle("Hàn Quốc")]);
await expect("'hairstyle' không phải từ khoá", `${Q} như Hằng Nguyễn Makeup & Hairstyle tạp chí dưới 20 triệu`, []);
await expect("lẫn tiếng Anh viết hoa 'STYLE EDITORIAL'", `${Q} STYLE EDITORIAL dưới 20 triệu`, [nStyle("tạp chí")]);
await expect("không dấu 'phong cach tap chi' không nhận", `${Q} phong cach tap chi dưới 20 triệu`, []);
await expect("phủ định vẫn coi như nêu", `${Q} không thích kiểu tạp chí dưới 20 triệu`, [nStyle("tạp chí")]);
await expect("hai gu + quận, nhãn theo thứ tự bảng", `${Q} ở Q7 kiểu tạp chí hoặc mộc mạc dưới 4 triệu`, [N_AREA, nStyle("mộc mạc hoặc tạp chí")]);
// Thứ tự gu trong câu không đổi danh sách (tập gu, không phải dãy)
{
  const names = async (message, style) => candidates((await run(message, style)).system).map((c) => c.name).join(" | ");
  const a = await names(`${Q} phong cách tối giản và Hàn Quốc dưới 20 triệu`);
  const b = await names(`${Q} phong cách Hàn Quốc, tối giản dưới 20 triệu`);
  const p = await names(`${Q} dưới 20 triệu`, ["minimalist", "korean"]);
  check(a && a === b && a === p, `thứ tự gu không đổi danh sách (${a})`);
}
done();
