// Nguồn: T-277 (spec products/T-277-xep-hang-vendor-co-anh.md v2, P3, P4, P5b, P6 và "Bất biến đề xuất"), rút bởi spec-critic khi spec qua Spec Gate lần 2, 2026-12-08.
// Nằm ở eval/T-277/bat-bien-cho-merge/ tới khi PR back T-277 merge (ADR-028: ĐỎ trên back main f5daa18 vì vendor không ảnh chưa bị trừ điểm và MMR còn đảo nhóm ảnh);
// Chief of Staff chuyển vào eval/invariants/planner/vendor/matching/ sau merge, nếu PASS trên main mới.
// INV-011 (planner/vendor/matching) · Ảnh không thua chỉ vì style, và độ đa dạng không đảo nhóm ảnh ở chat.
//   (1) Danh sách: hai vendor giống hệt nhau trừ ảnh và style (một khớp gu không ảnh, một lệch hoặc không tag có ảnh): vendor có ảnh đứng trên;
//       trong nhóm không ảnh, khớp gu vẫn trên không tag (inv-002 không bị ảnh làm hỏng). Đo ở 4 hạng mục x 2 gu.
//   (2) Chat top 5 (hai chiều): với Y trong top 5 và X khác nhóm ảnh với Y, nếu X có điểm hiển thị cao hơn Y thì X có mặt và đứng trên Y.
//       Tức độ đa dạng (tag giống nhau, tag rỗng) không bao giờ đưa vendor không ảnh lên trên/thay chỗ vendor có ảnh điểm cao hơn, VÀ ngược lại.
//   (3) Không ẩn: danh sách đủ mọi vendor; chat trả đủ min(5, số vendor qua lọc); mọi điểm >= 0.
// Không nói ảnh là trần tuyệt đối: vendor không ảnh điểm cao hơn vẫn đứng trên (P4). Đo hộp đen: danh sách qua computeMatches (hàm danh sách công khai, như inv-002),
//   chat qua buildChatContext trên bản chép repo ở thư mục tạm với pool dựng (như images/inv-039); không pool thật, không mạng, không ghi repo back.
// Chạy: node <file> (không tham số). Repo back: TOHONG_BACK_REPO, rồi cwd, rồi <gốc HQ>/../tohong-back; không thấy thì FAIL. Mã thoát 0 = đạt.
import fs from "node:fs"; import os from "node:os"; import p from "node:path"; import { fileURLToPath as f, pathToFileURL as u } from "node:url";
let hq = p.dirname(f(import.meta.url)); while (!fs.existsSync(p.join(hq, "scripts", "gate.py")) && p.dirname(hq) !== hq) hq = p.dirname(hq);   // ADR-070
const B = [process.env.TOHONG_BACK_REPO, process.cwd(), p.join(hq, "..", "tohong-back")].find((c) => c && fs.existsSync(p.join(c, "lib", "vendorMatcher.js")) && fs.existsSync(p.join(c, "lib", "contextBuilder.js")));
if (!B) { console.log("FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)"); process.exit(1); }
const fails = []; const bad = (m) => { if (fails.length < 10) fails.push(m); };
const { computeMatches } = await import(u(p.join(B, "lib", "vendorMatcher.js")).href);

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const PHOTO = () => [{ url: "https://lh3.googleusercontent.com/grass-cs/x=s4800-w800", source: "google", attribution: "Tác giả" }];
const mk = (id, o = {}) => { const v = { id, name: "V " + id, category: "makeup", catLabel: "Làm đẹp", catIcon: "sparkles", description: "", styles: [], tags: [], priceMin: 1.5, priceMax: 5,
  city: "HCMC", rating: 4.6, reviewCount: 30, photos: [], availability: ALL, isVerified: true, ...o }; if (o.styles && !o.tags) v.tags = o.styles; return v; };
const hasP = (v) => v.photos.length > 0;
const prof = (cat, gu, budget = 10) => ({ city: "HCMC", weddingDate: "2027-06-15", guestCount: 200, preferredStyles: gu, budgetByCategory: { [cat]: budget } });
const list = (pool, profile, cat) => computeMatches(profile, { pool, category: cat, limit: 1000 }).vendors;

// (1) Danh sách, cặp sinh đôi.
const CAT = { makeup: [1.5, 5, 10], decor: [10, 30, 100], venue: [50, 100, 500], photography: [10, 20, 50] };
for (const [cat, [lo, hi, bud]] of Object.entries(CAT)) for (const g of ["korean", "rustic"]) {
  const lech = g === "korean" ? "editorial" : "modern";
  const m = (id, o) => mk(id, { category: cat, priceMin: lo, priceMax: hi, ...o });
  const pool = [m("K0", { styles: [g] }), m("L1", { styles: [lech], photos: PHOTO() }), m("N1", { photos: PHOTO() }), m("N0", {}), m("L0", { styles: [lech] })];
  const r = list(pool, prof(cat, [g], bud), cat); const pos = Object.fromEntries(r.map((v, i) => [v.id, i])); const tag = `${cat}/${g}`;
  if (r.length !== pool.length) bad(`${tag}: danh sách ${r.length}/${pool.length} vendor (ẩn vendor)`);
  if (!(pos.L1 < pos.K0 && pos.N1 < pos.K0)) bad(`${tag}: vendor khớp gu không ảnh đứng trên vendor có ảnh thiếu nhãn: ${r.map((v) => v.id + ":" + v.match.totalScore)}`);
  if (!(pos.K0 < pos.N0 && pos.K0 < pos.L0)) bad(`${tag}: trong nhóm không ảnh, khớp gu không đứng trên không tag/lệch: ${r.map((v) => v.id + ":" + v.match.totalScore)}`);
  for (const v of r) if (!(v.match.totalScore >= 0)) bad(`${tag}: điểm ${v.id} = ${v.match.totalScore} < 0`);
}

// (2)(3) Chat, hộp đen: chép repo sang thư mục tạm, ghi pool dựng, gọi buildChatContext như production.
async function chat(pool, gu, message) {
  const t = fs.mkdtempSync(p.join(os.tmpdir(), "inv011-"));
  try {
    for (const d of ["lib", "providers"]) if (fs.existsSync(p.join(B, d))) fs.cpSync(p.join(B, d), p.join(t, d), { recursive: true });
    fs.cpSync(p.join(B, "test", "helpers"), p.join(t, "test", "helpers"), { recursive: true });
    fs.cpSync(p.join(B, "package.json"), p.join(t, "package.json"));
    if (fs.existsSync(p.join(B, "node_modules"))) fs.symlinkSync(fs.realpathSync(p.join(B, "node_modules")), p.join(t, "node_modules"));
    fs.writeFileSync(p.join(t, "lib", "vendorPool.generated.js"), "export const GENERATED_VENDOR_POOL = " + JSON.stringify(pool) + ";\n");
    const imp = (x) => import(u(p.join(t, x)).href);
    const [cc, mb, vo] = await Promise.all([imp("lib/contextBuilder.js"), imp("test/helpers/memoryBucket.js"), imp("lib/vendorOverlay.js")]);
    const bucket = new mb.MemoryBucket();
    bucket.data.set("data/couples/c1/profile.yaml", JSON.stringify({ couple: { city: "HCMC", wedding_date: "2027-06-15" }, preferences: { style_tags: gu }, guest_count: 200 }));
    vo.resetOverlayCache();
    const of = globalThis.fetch, ow = console.warn;
    globalThis.fetch = async (x) => { throw new Error("không được gọi mạng: " + x); }; console.warn = () => {};
    try { const r = await cc.buildChatContext({ CHAT_DATA: bucket }, "c1", null, message, null, "u1"); return (r?.matchMetadata?.matches || []).map((m) => ({ id: m.vendor_id, s: m.final_score })); }
    finally { globalThis.fetch = of; console.warn = ow; }
  } finally { fs.rmSync(t, { recursive: true, force: true }); }
}
const MSG = { makeup: ["Gợi ý makeup cô dâu 10tr", 10], decor: ["Kiếm hoa cưới cầm tay 100tr", 100] };
async function checkChat(tag, pool, gu, cat) {
  const r = await chat(pool, gu, MSG[cat][0]);
  const score = Object.fromEntries(list(pool, prof(cat, gu, MSG[cat][1]), cat).map((v) => [v.id, v.match.totalScore]));
  const byId = Object.fromEntries(pool.map((v) => [v.id, v])); const inR = new Set(r.map((m) => m.id)); const show = r.map((m) => m.id + (hasP(byId[m.id]) ? "+" : "-") + ":" + m.s).join(" ");
  if (r.length !== Math.min(5, pool.length)) { bad(`${tag}: chat trả ${r.length} vendor, cần ${Math.min(5, pool.length)} (${show})`); return; }
  for (const m of r) { if (m.s !== score[m.id]) { bad(`${tag}: điểm chat ${m.id}=${m.s} khác điểm danh sách ${score[m.id]}`); return; } if (!(m.s >= 0)) bad(`${tag}: điểm âm ${m.id}`); }
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++)
    if (hasP(byId[r[i].id]) !== hasP(byId[r[j].id]) && r[i].s < r[j].s) bad(`${tag}: ${r[i].id}:${r[i].s} đứng trên ${r[j].id}:${r[j].s} khác nhóm ảnh (${show})`);
  for (const y of r) for (const x of pool) if (!inR.has(x.id) && hasP(x) !== hasP(byId[y.id]) && score[x.id] > y.s)
    bad(`${tag}: ${x.id}${hasP(x) ? "+" : "-"}:${score[x.id]} bị bỏ khỏi top 5 trong khi ${y.id} khác nhóm ảnh điểm thấp hơn (${y.s}) có mặt (${show})`);
}
const dc = (id, o) => mk(id, { category: "decor", catLabel: "Hoa cưới", priceMin: 10, priceMax: 30, ...o });
// Ca cố định: (a) có ảnh không tag cạnh không ảnh tag lệch, cùng nhóm gu; (b) ca giống decor thật; (c) chiều ngược: vendor có ảnh tag khác (điểm thấp hơn) không được thay chỗ vendor không ảnh điểm cao hơn;
// (d) khớp gu không ảnh cạnh có ảnh không tag (R8 + ảnh cùng áp dụng).
await checkChat("a", [...[1, 2, 3, 4, 5, 6].map((i) => mk("p" + i, { photos: PHOTO() })), ...["editorial", "rustic", "luxury"].map((s, i) => mk("n" + i, { styles: [s] }))], ["korean"], "makeup");
await checkChat("b", [dc("p1", { photos: PHOTO() }), dc("p2", { photos: PHOTO() }), ...["rustic", "modern", "luxury"].map((s, i) => dc("q" + i, { photos: PHOTO(), styles: [s] })), dc("n1", { styles: ["classic"] })], [], "decor");
await checkChat("c", [dc("P0", { photos: PHOTO() }), dc("N", {}), ...["rustic", "modern", "luxury", "classic", "boho"].map((s, i) => dc("Q" + i, { photos: PHOTO(), styles: [s], availability: [1, 2] }))], [], "decor");
await checkChat("d", [...[1, 2, 3, 4, 5, 6].map((i) => mk("g" + i, { photos: PHOTO(), rating: 4.9, reviewCount: 500 })), ...["korean", "korean", "korean"].map((s, i) => mk("k" + i, { styles: [s, ["soft", "modern", "simple"][i]] }))], ["korean"], "makeup");
// Fuzz có hạt cố định: 40 pool 6..12 vendor, ảnh/tag/lịch/rating ngẫu nhiên, gu korean hoặc không gu.
let seed = 277; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); const pick = (a) => a[Math.floor(rnd() * a.length)];
const TAGS = [[], [], ["korean"], ["korean", "soft"], ["editorial"], ["rustic"], ["soft"], ["luxury", "modern"]];
for (let k = 0; k < 40; k++) {
  const n = 6 + Math.floor(rnd() * 7); const gu = k % 2 ? ["korean"] : [];
  const pool = Array.from({ length: n }, (_, i) => mk("f" + i, { styles: pick(TAGS), photos: rnd() < 0.5 ? PHOTO() : [], availability: pick([ALL, [6], [1, 2]]),
    rating: pick([3.6, 4.2, 4.6, 4.9, 5]), reviewCount: pick([5, 30, 200]) }));
  await checkChat(`fuzz${k}`, pool, gu, "makeup");
}
if (fails.length) { console.log(`FAIL ${fails.length}+ vi phạm; ` + fails.slice(0, 4).join(" | ")); process.exit(1); }
console.log("PASS danh sách: có ảnh thiếu nhãn trên khớp gu không ảnh (4 hạng mục x 2 gu), inv-002 giữ trong nhóm không ảnh; chat: không đảo/thay chỗ khác nhóm ảnh ngược điểm (4 ca + 40 pool fuzz), đủ 5, điểm >= 0");
