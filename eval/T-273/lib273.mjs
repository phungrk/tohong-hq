// T-273: khung dùng chung cho check_1..4 (không phải eval). Offline, chỉ import tohong-back (TOHONG_BACK_REPO, rồi ../tohong-back cạnh gốc HQ).
// Dựng khối prompt chat bằng formatMatchBlock với kết quả ghép tổng hợp: chỉ giá (đồng) và hạng mục đổi, mọi thứ khác cố định.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
let HQ = path.dirname(fileURLToPath(import.meta.url));
while (HQ !== path.dirname(HQ) && !fs.existsSync(path.join(HQ, "scripts", "gate.py"))) HQ = path.dirname(HQ);
const BACK = [process.env.TOHONG_BACK_REPO, path.join(HQ, "..", "tohong-back")].filter(Boolean).map((p) => path.resolve(p))
  .find((p) => fs.existsSync(path.join(p, "lib", "matchFormatter.js")));
if (!BACK) { console.log("FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)"); process.exit(1); }
const { formatMatchBlock } = await import(pathToFileURL(path.join(BACK, "lib", "matchFormatter.js")).href);

// priceTr: [min, max] tính bằng triệu như pool (số lẻ float thật, vd 16.6); đổi sang đồng đúng như lib/chatMatcher.js (nhân 1_000_000).
export function block(category, priceTr, { basis = null, guests = 200 } = {}) {
  const [a, b] = priceTr;
  const m = { vendor_id: "v1", name: "Vendor Thu", final_score: 80, boost_detail: "", style_tags: [],
    price_range: { min_vnd: a * 1_000_000, max_vnd: b * 1_000_000 }, city: "TP.HCM", ...(basis ? { price_basis: basis } : {}) };
  return formatMatchBlock({ matches: [m], relaxations_applied: [] }, { category, guest_count: guests, style_preferences: [] });
}
export const giaLine = (blk) => (blk.split("\n").find((l) => l.startsWith("   Giá: ")) ?? "").slice("   Giá: ".length);
export const banLine = (blk) => blk.split("\n").find((l) => l.startsWith("   Theo số bàn: ")) ?? "";
export function done(fails) {
  if (fails.length) { console.log("FAIL " + fails.slice(0, 3).join(" | ") + (fails.length > 3 ? ` (+${fails.length - 3})` : "")); process.exit(1); }
  console.log("PASS"); process.exit(0);
}
