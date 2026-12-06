// Nguồn: T-273 (spec products/T-273-format-gia-le-prompt-chat.md v2, Hành vi 1-2, tiêu chí 1/2/3/6; defect T-273-D1). Rút bởi spec-critic khi spec qua Spec Gate v2.
// Vùng: planner/back/chat. Chờ merge PR T-273 (tohong-back); Chief of Staff đưa file này vào eval/invariants/planner/back/chat/ sau merge (trên main hiện tại nó đỏ).
// Bất biến: mọi số giá (triệu) trong khối prompt chat, ở dòng "Giá:" và dòng "Theo số bàn", là đúng chuỗi cặp đôi thấy trên thẻ:
// làm tròn nửa lên tới 1 chữ số trên số triệu như fmtTr front (T-187), dấu phẩy thập phân, không ",0", không phân cách nghìn. Không mất phần lẻ (1,5 không thành 2).
// Không gắn hạng mục: kiểm mọi hạng mục; venue có nguồn giá kiểm cả hậu tố "/bàn" và dòng "Theo số bàn".
// Đối chiếu: hàm fmtTr thật của front nếu thấy (TOHONG_FRONT_REPO, rồi ../tohong-front cạnh gốc HQ), không thì công thức T-187 ghi trong file này.
// Offline, chỉ đọc tohong-back (TOHONG_BACK_REPO, rồi ../tohong-back). Gốc HQ dò ngược tới scripts/gate.py (INV-004). Thoát 0 = đạt.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

let HQ = path.dirname(fileURLToPath(import.meta.url));
while (HQ !== path.dirname(HQ) && !fs.existsSync(path.join(HQ, "scripts", "gate.py"))) HQ = path.dirname(HQ);
const pick = (env, sib, rel) => [process.env[env], path.join(HQ, "..", sib)].filter(Boolean).map((p) => path.resolve(p)).find((p) => fs.existsSync(path.join(p, rel)));
const BACK = pick("TOHONG_BACK_REPO", "tohong-back", path.join("lib", "matchFormatter.js"));
if (!BACK) { console.log("FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)"); process.exit(1); }
const { formatMatchBlock } = await import(pathToFileURL(path.join(BACK, "lib", "matchFormatter.js")).href);
const FRONT = pick("TOHONG_FRONT_REPO", "tohong-front", path.join("src", "ui", "priceText.js"));
const card = FRONT
  ? (await import(pathToFileURL(path.join(FRONT, "src", "ui", "priceText.js")).href)).fmtTr
  : (x) => { const r = Math.round(Math.abs(Number(x)) * 10) / 10; return r === 0 ? "0" : String(r).replace(".", ","); };

// Giá pool tính bằng triệu; đường chat đưa vào prompt bằng đồng (triệu × 1.000.000).
function block(category, [a, b], basis) {
  const m = { vendor_id: "v1", name: "Vendor Inv", final_score: 80, boost_detail: "", style_tags: [], city: "TP.HCM",
    price_range: { min_vnd: a * 1_000_000, max_vnd: b * 1_000_000 }, ...(basis ? { price_basis: basis } : {}) };
  return formatMatchBlock({ matches: [m], relaxations_applied: [] }, { category, guest_count: 200, style_preferences: [] }).split("\n");
}
const line = (ls, label) => (ls.find((l) => l.startsWith(`   ${label}: `)) ?? "").slice(`   ${label}: `.length);

const CATS = ["makeup", "photo", "venue", "mc", "bridal", "decor", "vendor"];
const PRICES = [];
for (let k = 1; k <= 4000; k++) PRICES.push(k / 20);          // 0,05 .. 200: mọi mốc nửa
PRICES.push(1.5, 1.7, 16.6, 4.26, 4.24, 8.96, 0.04, 2.95, 4.35, 7.85, 3.55, 1.15, 16.65, 135, 1200, 1234.5);
const fails = [];
PRICES.forEach((x, i) => {
  const y = Math.round((x + 1.3) * 100) / 100;                    // cận trên khác cận dưới, thường có phần lẻ
  const cat = CATS[i % CATS.length];
  const venue = cat === "venue";
  const ls = block(cat, [x, y], venue ? "verified" : null);
  const want = `${card(x)}-${card(y)}tr${venue ? "/bàn" : ""}`;
  const got = line(ls, "Giá");
  if (got !== want) fails.push(`${cat} ${x}-${y}: thẻ "${want}" prompt "${got}"`);
  if (/,0(?!\d)|\d\.\d/.test(got)) fails.push(`${cat} ${x}-${y}: có ",0" hoặc dấu chấm trong "${got}"`);
  if (venue) {
    const b = line(ls, "Theo số bàn").match(/^≈ (\S+)tr\/bàn × \d+ bàn$/);
    if (!b || b[1] !== card(y)) fails.push(`Theo số bàn max ${y}: thẻ "${card(y)}" prompt "${b?.[1]}"`);
  }
});
if (fails.length) { console.log(`FAIL ${fails.length} ca giá trong prompt chat khác thẻ, vd ${fails.slice(0, 3).join(" | ")}`); process.exit(1); }
console.log(`PASS ${PRICES.length} giá, prompt chat = thẻ (${FRONT ? "fmtTr front thật" : "công thức T-187"})`);
