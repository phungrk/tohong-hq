// T-279 adv-03 (adversary, Code Gate lần 2, 2026-12-08). Nguồn: spec T-276 v2 Hành vi 7 ("MỌI nơi tohong-back trả vendor cho cặp đôi ... chỉ trả ảnh Google có fetchedAt hợp lệ và tuổi < SHOW").
// v2 cho đường chat dùng computeMatches(..., rawPhotos: true) (ảnh CHƯA lọc). Eval khoá rằng không gì của đường chat (systemPrompt gửi AI, matchMetadata trả front, matchDebugInfo)
// mang URL ảnh Google quá tuổi/không fetchedAt/tương lai. Input: pool 6 vendor, ảnh Google 30 ngày, không fetchedAt, +5 ngày; đồng hồ cố định.
// Chạy: TOHONG_BACK_REPO=<back> node <file>. Thoát 0 = PASS.
import fs from "node:fs"; import os from "node:os"; import p from "node:path"; import { pathToFileURL as u } from "node:url";
const B = [process.env.TOHONG_BACK_REPO, process.cwd()].find((c) => c && fs.existsSync(p.join(c, "lib", "chatMatcher.js")));
if (!B) { console.log("FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)"); process.exit(1); }
const RealDate = Date; const NOW = RealDate.parse("2027-01-15T12:00:00Z");
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };
const iso = (d) => new RealDate(NOW - d * 86400000).toISOString();
const ALL = [1,2,3,4,5,6,7,8,9,10,11,12];
const G = (id, age) => [{ url: `https://lh3.googleusercontent.com/grass-cs/BAD${id}=s4800-w800`, source: "google", attribution: "Tác giả", ...(age === null ? {} : { fetchedAt: iso(age) }) }];
const mk = (id, photos, o = {}) => ({ id, name: "V " + id, category: "makeup", catLabel: "Làm đẹp", catIcon: "sparkles", description: "", styles: ["korean"], tags: ["korean"],
  priceMin: 1.5, priceMax: 5, city: "HCMC", rating: 4.6, reviewCount: 30, photos, availability: ALL, isVerified: true, ...o });
const pool = [mk("o1", G("o1", 30)), mk("o2", G("o2", null)), mk("o3", G("o3", -5)), mk("o4", G("o4", 40)), mk("o5", G("o5", 26)), mk("o6", G("o6", 100))];
const t = fs.mkdtempSync(p.join(os.tmpdir(), "t279adv03-"));
let blob, n = 0;
try {
  for (const d of ["lib", "providers"]) if (fs.existsSync(p.join(B, d))) fs.cpSync(p.join(B, d), p.join(t, d), { recursive: true });
  fs.cpSync(p.join(B, "test", "helpers"), p.join(t, "test", "helpers"), { recursive: true });
  fs.cpSync(p.join(B, "package.json"), p.join(t, "package.json"));
  if (fs.existsSync(p.join(B, "node_modules"))) fs.symlinkSync(fs.realpathSync(p.join(B, "node_modules")), p.join(t, "node_modules"));
  fs.writeFileSync(p.join(t, "lib", "vendorPool.generated.js"), `export const VENDOR_PHOTOS_AS_OF = "2027-01-15";\nexport const GENERATED_VENDOR_POOL = ` + JSON.stringify(pool) + ";\n");
  const imp = (x) => import(u(p.join(t, x)).href);
  const [cc, mb, vo] = await Promise.all([imp("lib/contextBuilder.js"), imp("test/helpers/memoryBucket.js"), imp("lib/vendorOverlay.js")]);
  const bucket = new mb.MemoryBucket();
  bucket.data.set("data/couples/c1/profile.yaml", JSON.stringify({ couple: { city: "HCMC", wedding_date: "2027-06-15" }, preferences: { style_tags: ["korean"] }, guest_count: 200 }));
  vo.resetOverlayCache();
  const of = globalThis.fetch, ow = console.warn; globalThis.fetch = async (x) => { throw new Error("không được gọi mạng: " + x); }; console.warn = () => {};
  try { const r = await cc.buildChatContext({ CHAT_DATA: bucket }, "c1", null, "Gợi ý makeup cô dâu 10tr", null, "u1", { debug: true }); n = (r?.matchMetadata?.matches || []).length; blob = JSON.stringify(r); }
  finally { globalThis.fetch = of; console.warn = ow; }
} finally { fs.rmSync(t, { recursive: true, force: true }); }
if (n === 0) { console.log("FAIL fixture: chat không trả vendor nào (không đo được)"); process.exit(1); }
const leak = (blob.match(/googleusercontent\.com\/grass-cs\/BAD\w+/g) || []);
if (leak.length) { console.log("FAIL đường chat lộ URL ảnh Google không được hiện: " + [...new Set(leak)].slice(0, 4).join(", ")); process.exit(1); }
console.log(`PASS chat trả ${n} vendor, không URL ảnh Google quá tuổi/không fetchedAt/tương lai nào trong systemPrompt, matchMetadata, debug`);
