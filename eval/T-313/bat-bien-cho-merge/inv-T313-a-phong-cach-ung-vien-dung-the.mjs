// Nguồn: T-313 (spec products/T-313-ai-khong-bia-vi-tri-phong-cach-vendor.md v2, H2, "Bất biến đề xuất" INV-A). Rút bởi spec-critic khi spec qua Spec Gate v2, 2026-12-22.
// Vùng: planner/back/chat. Chờ merge PR T-313 (ADR-028: ĐỎ trên tohong-back main 4db308a vì prompt chưa có dòng "Phong cách").
// Sau merge: Chief of Staff chép ../lib.mjs thành eval/invariants/planner/back/chat/lib/t313_harness.mjs, sửa import bên dưới, đặt số inv-0xx, rồi chuyển vào bể nếu PASS.
// Bất biến: mọi ứng viên vendor trong prompt chat có đúng một dòng "Phong cách: <nhãn>" bằng nhãn tiếng Việt của các thẻ hiệu lực của chính nó
// (bỏ khoảng trắng hai đầu, chữ thường, bỏ thẻ trùng, bỏ thẻ không có nhãn; không còn gì thì "chưa có dữ liệu"). Không dòng nào khác của ứng viên
// nêu nhãn phong cách mà vendor không có thẻ, kể cả gu hồ sơ hay gu nêu trong câu hỏi ("nhẹ nhàng" không thành "Hàn Quốc").
// Offline, LLM giả. Repo back: TOHONG_BACK_REPO, mặc định /home/user/tohong-back. Thoát 0 = đạt, 1 = vi phạm.
import { chat, candidates, vendorByName, expectedStyle, tagsOf, withPool, LABELS, check, done } from "../lib.mjs";
const labelsOf = (v) => new Set(tagsOf(v).map((t) => LABELS[t]).filter(Boolean));
function verify(name, list, lookup) {
  check(list.length > 0, `${name}: có ứng viên (tiền đề)`);
  for (const x of list) {
    const v = lookup(x.name);
    if (!v) { check(false, `${name}: "${x.name}" không có trong dữ liệu`); continue; }
    check(x.lines.filter((l) => l.startsWith("Phong cách: ")).length === 1 && x.style === expectedStyle(v), `${name}: "${x.name}" có đúng một dòng Phong cách = "${expectedStyle(v)}" (thấy ${JSON.stringify(x.style)})`);
    const own = labelsOf(v);
    for (const l of x.lines.filter((l) => !l.startsWith("Phong cách: "))) for (const lab of Object.values(LABELS))
      if (!own.has(lab) && l.includes(lab)) check(false, `${name}: "${x.name}" không có thẻ "${lab}" nhưng dòng "${l.slice(0, 60)}" nêu nó`);
  }
}
const MSG = ["Gợi ý studio chụp ảnh dưới 20 triệu", "Gợi ý 3 studio chụp ảnh phong cách Hàn ở Q7 dưới 20 triệu", "Tìm studio chụp ảnh style korean, tối giản dưới 20 triệu", "Gợi ý studio chụp ảnh phong cách nhẹ nhàng dưới 15 triệu"];
for (const message of MSG) for (const style of [null, "korean", "modern", "luxury"]) {
  const r = await chat({ message, style });
  verify(`"${message}" / hồ sơ ${style || "không gu"}`, candidates(r.system), vendorByName);
}
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const mk = (id, styles) => ({ id, name: "V " + id, category: "photography", catLabel: "Chụp ảnh", catIcon: "camera", description: "", styles, tags: styles, priceMin: 5, priceMax: 16, city: "HCMC", rating: 4.6, reviewCount: 30, photos: [], availability: ALL, isVerified: true });
const pool = [mk("a", [" KOREAN ", "korean", "Soft"]), mk("b", ["boho"]), mk("c", ["Modern", "boho", "modern"]), mk("d", ["soft"]), mk("e", [])];
for (const [message, style] of [["Gợi ý studio chụp ảnh dưới 20 triệu", ["korean"]], ["Gợi ý studio chụp ảnh phong cách Hàn dưới 20 triệu", []], ["Gợi ý studio chụp ảnh gu hiện đại dưới 20 triệu", ["minimalist"]]]) {
  const r = await withPool(pool, { message, style });
  verify(`pool dựng "${message}" / hồ sơ ${style.join(",") || "không gu"}`, candidates(r.system), (n) => pool.find((v) => v.name === n));
}
done();
