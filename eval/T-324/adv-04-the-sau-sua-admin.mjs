// T-324 adv-04 (adversary): thẻ hiệu lực sau sửa của admin (H2 gạch 1, H4 câu 2 "M") mà eval tầng 1 chưa chạm.
// Admin sửa thẻ của một studio thành [" KOREAN ", "Editorial", "korean", "la-hoan"]:
// dòng Phong cách = "Hàn Quốc, tạp chí" (bỏ khoảng trắng, chữ thường, bỏ trùng, bỏ thẻ lạ);
// hỏi gu tạp chí trong ngân sách studio đó -> M > 0 nên không có câu báo gu; admin xoá hết thẻ -> "chưa có dữ liệu".
import path from "node:path";
import { pathToFileURL } from "node:url";
import { check, done, candidates, POOL, BACK_DIR, nStyle } from "../T-313/lib.mjs";
const imp = (rel) => import(pathToFileURL(path.join(BACK_DIR, rel)).href);
const cc = await imp("lib/contextBuilder.js");
const vo = await imp("lib/vendorOverlay.js");
const { MemoryBucket } = await imp("test/helpers/memoryBucket.js");
const tagsOf = (v) => (v.styles || []).map((t) => String(t).trim().toLowerCase());
const photo = POOL.filter((v) => v.category === "photography");
const cap = 2; // ngân sách 2 triệu: ít ứng viên, không ai có thẻ editorial (check_5 tiền đề: không editorial trong 20 triệu)
async function ctx(styles, message) {
  const bucket = new MemoryBucket();
  bucket.data.set("data/couples/c1/profile.yaml", JSON.stringify({ couple: { city: "HCMC", wedding_date: "2027-06-15" }, preferences: { style_tags: [] }, guest_count: 200 }));
  bucket.data.set(vo.OVERLAY_KEY, JSON.stringify({ version: 1, vendors: { [target.id]: { styles } } }));
  vo.resetOverlayCache();
  const r = await cc.buildChatContext({ CHAT_DATA: bucket }, "c1", null, message, null, "u1");
  return { cands: candidates(r.systemPrompt), notices: r.notices || [], matches: r.matchMetadata?.matches || [] };
}
const msg = `Gợi ý studio chụp ảnh phong cách tạp chí dưới ${cap} triệu`;
check(!photo.some((v) => v.priceMin <= cap * 1.2 && tagsOf(v).includes("editorial")), "tiền đề: pool gốc không studio editorial trong ngân sách");
let target;
{ // bản sửa rỗng của admin ở một vendor khác: lấy ứng viên đầu làm đích
  const ctx0 = await (async () => { const bucket = new MemoryBucket(); bucket.data.set("data/couples/c1/profile.yaml", JSON.stringify({ couple: { city: "HCMC", wedding_date: "2027-06-15" }, preferences: { style_tags: [] }, guest_count: 200 })); vo.resetOverlayCache(); return cc.buildChatContext({ CHAT_DATA: bucket }, "c1", null, msg, null, "u1"); })();
  const id = ctx0.matchMetadata?.matches?.[0]?.vendor_id;
  target = POOL.find((v) => v.id === id);
  check(!!target, `tiền đề: có ứng viên đầu (${target?.name})`);
}
{
  const r = await ctx([" KOREAN ", "Editorial", "korean", "la-hoan"], msg);
  const c = r.cands.find((x) => x.name === target.name);
  check(!!c, `tiền đề: studio được sửa có trong ứng viên (${r.cands.map((x) => x.name).join(", ")})`);
  check(c?.style === "Hàn Quốc, tạp chí", `thẻ admin chuẩn hoá: Phong cách = "Hàn Quốc, tạp chí" (thấy ${JSON.stringify(c?.style)})`);
  check(!r.notices.includes(nStyle("tạp chí")), `M tính thẻ admin: không câu báo gu (thấy ${JSON.stringify(r.notices)})`);
}
{
  const r = await ctx([], msg);
  const c = r.cands.find((x) => x.name === target.name);
  check(!!c, "tiền đề: studio vẫn trong ứng viên khi admin xoá hết thẻ");
  check(c?.style === "chưa có dữ liệu", `admin xoá hết thẻ: "chưa có dữ liệu" (thấy ${JSON.stringify(c?.style)})`);
  check(r.notices.includes(nStyle("tạp chí")), `admin xoá hết thẻ: có câu báo gu tạp chí (thấy ${JSON.stringify(r.notices)})`);
}
vo.resetOverlayCache();
done();
