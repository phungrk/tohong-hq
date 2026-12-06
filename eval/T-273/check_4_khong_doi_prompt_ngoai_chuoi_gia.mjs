// T-273 tiêu chí 4: ngoài chuỗi giá, prompt chat không đổi một ký tự. So khối prompt (che hai dòng "   Giá: …" và "   Theo số bàn: …") với bản chụp golden-ngoai-gia.json
// chụp trên tohong-back main trước T-273. Bốn ca: makeup ước tính (có cờ ngân sách), venue có nguồn giá (có dòng Theo số bàn), photo giá lẻ, mc số nguyên. Khối nới lỏng, khối không vendor và khối mọi vendor ngoài pool không nằm trong bản chụp.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { block, done } from "./lib273.mjs";
const mask = (b) => b.split("\n").map((l) => (/^   (Giá|Theo số bàn): /.test(l) ? l.replace(/:.*/, ": <GIÁ>") : l)).join("\n");
const cases = {
  makeup_uoc_tinh: mask(block("makeup", [1.5, 5], { basis: "estimate_default" })),
  venue_nguon_gia: mask(block("venue", [3.9, 4.3], { basis: "verified" })),
  photo_le: mask(block("photo", [1.7, 16.6])),
  nguyen: mask(block("mc", [6, 8])),
};
const gp = path.join(path.dirname(fileURLToPath(import.meta.url)), "golden-ngoai-gia.json");
if (process.argv[2] === "--chup") { fs.writeFileSync(gp, JSON.stringify(cases, null, 2)); console.log("đã chụp"); process.exit(0); }
const golden = JSON.parse(fs.readFileSync(gp, "utf8"));
const fails = [];
for (const k of Object.keys(golden)) if (cases[k] !== golden[k]) fails.push(`ca ${k}: prompt ngoài chuỗi giá đã đổi`);
done(fails);
