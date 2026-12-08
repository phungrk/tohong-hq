#!/usr/bin/env node
// Nguồn: T-279 adv-01 (adversary, Code Gate 2026-12-08), tổng quát hoá INV-018 sang ĐƯỜNG CHAT. Spec T-276 v2 mục "Ảnh hưởng xếp hạng (T-277)": "có ảnh" đọc BẢN GHI POOL,
// không đọc ảnh sau lọc đồng hồ của Hành vi 7; "xếp hạng chỉ đổi khi pool đổi, không đổi theo từng giờ"; T-277 v2 P5b; INV-011 (2) planner/vendor/matching.
// INV-019 (planner/vendor) · Top 5 chat (buildChatContext -> chatMatch -> MMR) không đổi theo đồng hồ lúc phục vụ: cùng pool (ảnh Google CÓ fetchedAt như pool thật),
// đồng hồ +1 ngày và +26 ngày sau fetchedAt cho cùng id, thứ tự, điểm; và không vendor không ảnh (theo bản ghi pool) đứng trên vendor có ảnh điểm cao hơn.
// Đặt ở vùng cha planner/vendor/ vì nối images (ẩn ảnh theo đồng hồ) và matching (MMR theo nhóm ảnh). Xanh trên back main 60ad41d; đỏ trên PR back #104 (T-279).
// Muốn đổi luật thì qua Chief of Staff và ghi decisions/, không sửa bất biến cho khớp code. Chạy: node <file>. Repo back: TOHONG_BACK_REPO, rồi cwd, rồi <gốc HQ>/../tohong-back.
import fs from "node:fs"; import os from "node:os"; import p from "node:path"; import { fileURLToPath as f, pathToFileURL as u } from "node:url";
let hq = p.dirname(f(import.meta.url)); while (!fs.existsSync(p.join(hq, "scripts", "gate.py")) && p.dirname(hq) !== hq) hq = p.dirname(hq);   // ADR-070
const B = [process.env.TOHONG_BACK_REPO, process.cwd(), p.join(hq, "..", "tohong-back")].find((c) => c && fs.existsSync(p.join(c, "lib", "chatMatcher.js")));
if (!B) { console.log("FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)"); process.exit(1); }
const RealDate = Date; const F = RealDate.parse("2027-01-10T00:00:00Z"); let NOW = F + 86400000;
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };
const ALL = [1,2,3,4,5,6,7,8,9,10,11,12];
const PH = (i) => [{ url: `https://lh3.googleusercontent.com/grass-cs/p${i}=s4800-w800`, source: "google", attribution: "Tác giả", fetchedAt: new RealDate(F).toISOString() }];
const mk = (id, o = {}) => ({ id, name: "V " + id, category: "makeup", catLabel: "Làm đẹp", catIcon: "sparkles", description: "", styles: [], tags: [], priceMin: 1.5, priceMax: 5,
  city: "HCMC", rating: 4.6, reviewCount: 30, photos: [], availability: ALL, isVerified: true, ...o, ...(o.styles ? { tags: o.styles } : {}) });
const pool = [...[1,2,3,4,5,6].map((i) => mk("p" + i, { photos: PH(i) })), ...["editorial","rustic","luxury"].map((s, i) => mk("n" + i, { styles: [s] }))];
const hasP = Object.fromEntries(pool.map((v) => [v.id, v.photos.length > 0]));
const t = fs.mkdtempSync(p.join(os.tmpdir(), "inv019-"));
let out;
try {
  for (const d of ["lib", "providers"]) if (fs.existsSync(p.join(B, d))) fs.cpSync(p.join(B, d), p.join(t, d), { recursive: true });
  fs.cpSync(p.join(B, "test", "helpers"), p.join(t, "test", "helpers"), { recursive: true });
  fs.cpSync(p.join(B, "package.json"), p.join(t, "package.json"));
  if (fs.existsSync(p.join(B, "node_modules"))) fs.symlinkSync(fs.realpathSync(p.join(B, "node_modules")), p.join(t, "node_modules"));
  fs.writeFileSync(p.join(t, "lib", "vendorPool.generated.js"), `export const VENDOR_PHOTOS_AS_OF = "2027-01-10";\nexport const GENERATED_VENDOR_POOL = ` + JSON.stringify(pool) + ";\n");
  const imp = (x) => import(u(p.join(t, x)).href);
  const [cc, mb, vo] = await Promise.all([imp("lib/contextBuilder.js"), imp("test/helpers/memoryBucket.js"), imp("lib/vendorOverlay.js")]);
  const run = async () => {
    const bucket = new mb.MemoryBucket();
    bucket.data.set("data/couples/c1/profile.yaml", JSON.stringify({ couple: { city: "HCMC", wedding_date: "2027-06-15" }, preferences: { style_tags: ["korean"] }, guest_count: 200 }));
    vo.resetOverlayCache();
    const of = globalThis.fetch, ow = console.warn; globalThis.fetch = async (x) => { throw new Error("không được gọi mạng: " + x); }; console.warn = () => {};
    try { const r = await cc.buildChatContext({ CHAT_DATA: bucket }, "c1", null, "Gợi ý makeup cô dâu 10tr", null, "u1"); return (r?.matchMetadata?.matches || []).map((m) => [m.vendor_id, m.final_score]); }
    finally { globalThis.fetch = of; console.warn = ow; }
  };
  NOW = F + 1 * 86400000; const a = await run();
  NOW = F + 26 * 86400000; const b = await run();
  out = [a, b];
} finally { fs.rmSync(t, { recursive: true, force: true }); }
const [a, b] = out; const s = (r) => r.map(([id, sc]) => `${id}${hasP[id] ? "+" : "-"}:${sc}`).join(" ");
const fails = [];
if (JSON.stringify(a) !== JSON.stringify(b)) fails.push(`top 5 chat đổi theo đồng hồ: +1 ngày [${s(a)}] -> +26 ngày [${s(b)}]`);
for (const [tag, r] of [["+1d", a], ["+26d", b]]) for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++)
  if (hasP[r[i][0]] !== hasP[r[j][0]] && r[i][1] < r[j][1]) { fails.push(`${tag}: ${r[i][0]}:${r[i][1]} đứng trên ${r[j][0]}:${r[j][1]} khác nhóm ảnh bản ghi pool [${s(r)}]`); break; }
if (a.length !== 5) fails.push(`chat trả ${a.length} vendor, cần 5`);
if (fails.length) { console.log("FAIL " + fails.slice(0, 3).join(" | ")); process.exit(1); }
console.log(`PASS top 5 chat không đổi theo đồng hồ (+1 / +26 ngày) với ảnh có fetchedAt: [${s(a)}]`);
