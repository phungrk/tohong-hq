// T-273 tiêu chí 5: đi trọn đường chat (chatMatch -> formatMatchBlock) trên pool fixture có vendor makeup estimate_default khung 1,5-5 và một vendor giá lẻ legacy 1,7-16,6:
// dòng "Giá:" của từng vendor trong top phải đúng giá pool tới 1 chữ số thập phân, dấu phẩy. Không cần TOHONG_REPO, không phụ thuộc PR tohong #167.
// Fixture = bản sao tạm của tohong-back với lib/vendorPool.generated.js thay bằng 6 vendor makeup HCMC nhân từ một vendor makeup HCMC có thật trong pool (chỉ đổi id, tên, giá, nguồn giá).
// FAIL (không PASS) nếu top chat không có vendor giá lẻ nào (điều kiện tiên quyết).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL, fileURLToPath } from "node:url";
let HQ = path.dirname(fileURLToPath(import.meta.url));
while (HQ !== path.dirname(HQ) && !fs.existsSync(path.join(HQ, "scripts", "gate.py"))) HQ = path.dirname(HQ);
const BACK = [process.env.TOHONG_BACK_REPO, path.join(HQ, "..", "tohong-back")].filter(Boolean).map((p) => path.resolve(p)).find((p) => fs.existsSync(path.join(p, "lib", "chatMatcher.js")));
if (!BACK) { console.log("FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)"); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "t273-"));
const fail = (m) => { fs.rmSync(tmp, { recursive: true, force: true }); console.log("FAIL " + m); process.exit(1); };
fs.cpSync(path.join(BACK, "lib"), path.join(tmp, "lib"), { recursive: true });
for (const f of ["package.json"]) if (fs.existsSync(path.join(BACK, f))) fs.copyFileSync(path.join(BACK, f), path.join(tmp, f));
if (fs.existsSync(path.join(BACK, "node_modules"))) fs.symlinkSync(path.join(BACK, "node_modules"), path.join(tmp, "node_modules"));
const real = (await import(pathToFileURL(path.join(BACK, "lib", "vendorPool.generated.js")).href)).GENERATED_VENDOR_POOL;
const tpl = real.find((v) => v.category === "makeup" && v.city === "HCMC" && !v.hidden);
if (!tpl) fail("pool back không có vendor makeup HCMC làm khuôn cho fixture");
const SPEC = [[1.5, 5, "estimate_default"], [1.5, 5, "estimate_default"], [1.5, 5, "estimate_default"], [1.7, 16.6, "legacy_marry"], [2.95, 3.65, "legacy_marry"], [4.35, 7.85, "legacy_marry"]];
const pool = SPEC.map(([a, b, src], i) => ({ ...tpl, id: `t273_fx${i}`, name: `Fixture Makeup ${i}`, priceMin: a, priceMax: b, priceSource: src, priceAsOf: "2026-06", rating: 4.5, reviewCount: 10 + i }));
fs.writeFileSync(path.join(tmp, "lib", "vendorPool.generated.js"), `export const GENERATED_VENDOR_POOL = ${JSON.stringify(pool)};\n`);
const js = `
import { chatMatch } from './lib/chatMatcher.js';
import { formatMatchBlock } from './lib/matchFormatter.js';
const mp = { category: 'makeup', city: 'Hồ Chí Minh', guest_count: 200, style_preferences: [], dealbreakers: [], wedding_date: '2027-10-10', budget_for_category: 20_000_000 };
const res = chatMatch(mp);
console.log(JSON.stringify({ block: formatMatchBlock(res, mp), ids: res.matches.map((m) => m.vendor_id) }));`;
fs.writeFileSync(path.join(tmp, "run.mjs"), js);
const p = spawnSync(process.execPath, ["run.mjs"], { cwd: tmp, encoding: "utf8", timeout: 120_000 });
if (p.status !== 0) fail("node thoát " + p.status + ": " + (p.stderr || "").slice(-300));
const out = JSON.parse(p.stdout.trim().split("\n").pop());
fs.rmSync(tmp, { recursive: true, force: true });
const lines = out.block.split("\n").map((l) => l.trim());
const vi = (x) => String(Math.round(x * 10) / 10).replace(".", ",");
const bad = []; let le = 0;
for (const id of out.ids) {
  const v = pool.find((x) => x.id === id);
  const i = lines.findIndex((l) => /^\d+\. /.test(l) && l.endsWith(v.name));
  if (i < 0) { bad.push(`${id} không có trong prompt`); continue; }
  const want = `Giá: ${vi(v.priceMin)}-${vi(v.priceMax)}tr`;
  if (!Number.isInteger(v.priceMin) || !Number.isInteger(v.priceMax)) le++;
  if (lines[i + 1] !== want) bad.push(`${id} pool ${v.priceMin}-${v.priceMax}: muốn "${want}" nhận "${lines[i + 1]}"`);
}
if (le === 0) fail("top chat không có vendor giá lẻ nào (phép thử không áp dụng): " + out.ids.join(","));
if (bad.length) fail(bad.slice(0, 3).join(" | "));
console.log("PASS");
