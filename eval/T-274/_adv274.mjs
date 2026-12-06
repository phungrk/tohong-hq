// T-274 adversary: khung dùng chung cho adv-01..03 (không phải eval). Import tohong-back (TOHONG_BACK_REPO, rồi ../tohong-back) và fmtTr front (TOHONG_FRONT_REPO, rồi ../tohong-front).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
let HQ = path.dirname(fileURLToPath(import.meta.url));
while (HQ !== path.dirname(HQ) && !fs.existsSync(path.join(HQ, "scripts", "gate.py"))) HQ = path.dirname(HQ);
const pick = (env, rel) => [process.env[env], path.join(HQ, "..", rel.split("/")[0])].filter(Boolean).map((p) => path.resolve(p))
  .find((p) => fs.existsSync(path.join(p, ...rel.split("/").slice(1))));
const BACK = pick("TOHONG_BACK_REPO", "tohong-back/lib/matchFormatter.js");
const FRONT = pick("TOHONG_FRONT_REPO", "tohong-front/src/ui/priceText.js");
if (!BACK || !FRONT) { console.log("ERROR không thấy tohong-back hoặc tohong-front"); process.exit(2); }
const { formatMatchBlock } = await import(pathToFileURL(path.join(BACK, "lib", "matchFormatter.js")).href);
export const { fmtTr } = await import(pathToFileURL(path.join(FRONT, "src", "ui", "priceText.js")).href);
export function block(category, price_range, { basis = null, guests = 200 } = {}) {
  const m = { vendor_id: "v1", name: "Vendor Thu", final_score: 80, boost_detail: "", style_tags: [], price_range, city: "TP.HCM", ...(basis ? { price_basis: basis } : {}) };
  return formatMatchBlock({ matches: [m], relaxations_applied: [] }, { category, guest_count: guests, style_preferences: [] });
}
export const gia = (b) => (b.split("\n").find((l) => l.startsWith("   Giá: ")) ?? "").slice(8);
export const ban = (b) => b.split("\n").find((l) => l.startsWith("   Theo số bàn: ")) ?? null;
export function done(fails, ok) {
  if (fails.length) { console.log("FAIL " + fails.slice(0, 3).join(" | ") + (fails.length > 3 ? ` (+${fails.length - 3})` : "")); process.exit(1); }
  console.log("PASS " + ok); process.exit(0);
}
