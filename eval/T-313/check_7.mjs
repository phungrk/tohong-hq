// Tiêu chí 7: gu nêu trong câu hỏi không phá luật xếp hạng đã chốt (planner/vendor/matching INV-011 (2)(3), INV-001 (ii); ADR-026, ADR-183).
// Gate vùng planner/back/chat không chạy planner/vendor/**, nên việc này: (a) chạy nguyên hai bất biến đó; (b) đo lại chúng ở đường chat JS với câu nhắn CÓ nêu gu.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withPool, computeMatches, BACK_DIR, check, done } from "./lib.mjs";

const HQ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
for (const [cmd, args, file] of [["python3", ["-I"], "inv-001-gu-khong-day-vendor-vuot-ngan-sach-o-chat.py"], [process.execPath, [], "inv-011-anh-khong-thua-chi-vi-style.mjs"]]) {
  const full = path.join(HQ, "eval", "invariants", "planner", "vendor", "matching", file);
  const r = fs.existsSync(full) ? spawnSync(cmd, [...args, full], { cwd: HQ, env: { ...process.env, TOHONG_BACK_REPO: BACK_DIR }, encoding: "utf8", timeout: 600000 }) : null;
  check(r?.status === 0, `bất biến ${file} xanh${r?.status === 0 ? "" : " (" + (r ? (r.stdout || r.stderr).trim().slice(-200) : "không thấy file") + ")"}`);
}

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const PHOTO = () => [{ url: "https://lh3.googleusercontent.com/grass-cs/x=s4800-w800", source: "google", attribution: "Tác giả" }];
const mk = (id, o = {}) => { const v = { id, name: "V " + id, category: "makeup", catLabel: "Làm đẹp", catIcon: "sparkles", description: "", styles: [], tags: [], priceMin: 1.5, priceMax: 5,
  city: "HCMC", rating: 4.6, reviewCount: 30, photos: [], availability: ALL, isVerified: true, ...o }; if (o.styles && !o.tags) v.tags = o.styles; return v; };
const hasP = (v) => v.photos.length > 0;
const list = (pool, cat, gu, budget) => computeMatches({ city: "HCMC", weddingDate: "2027-06-15", guestCount: 200, preferredStyles: gu, budgetByCategory: { [cat]: budget } }, { pool, category: cat, limit: 1000 }).vendors;
const MSG = {
  makeup: ["Gợi ý makeup cô dâu phong cách Hàn 10tr", 10, ["korean"], ["editorial"]],
  decor: ["Kiếm hoa cưới cầm tay phong cách mộc mạc 100tr", 100, ["rustic"], ["korean"]],
};

// (b1) INV-011 (2)(3): hồ sơ mang gu KHÁC gu nêu trong câu; điểm mong đợi tính theo gu nêu trong câu.
async function checkChat(tag, pool, cat) {
  const [message, budget, asked, had] = MSG[cat];
  const r = (await withPool(pool, { message, style: had })).matches;
  const score = Object.fromEntries(list(pool, cat, asked, budget).map((v) => [v.id, v.match.totalScore]));
  const byId = Object.fromEntries(pool.map((v) => [v.id, v])); const inR = new Set(r.map((m) => m.id)); const show = r.map((m) => m.id + (hasP(byId[m.id]) ? "+" : "-") + ":" + m.s).join(" ");
  const bad = [];
  if (r.length !== Math.min(5, pool.length)) bad.push(`trả ${r.length} vendor`);
  for (const m of r) if (m.s !== score[m.id]) { bad.push(`điểm ${m.id}=${m.s}, theo gu nêu là ${score[m.id]}`); break; }
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++)
    if (hasP(byId[r[i].id]) !== hasP(byId[r[j].id]) && r[i].s < r[j].s) bad.push(`${r[i].id} đứng trên ${r[j].id} khác nhóm ảnh, điểm thấp hơn`);
  for (const y of r) for (const x of pool) if (!inR.has(x.id) && hasP(x) !== hasP(byId[y.id]) && score[x.id] > y.s) bad.push(`${x.id} bị bỏ, ${y.id} khác nhóm ảnh điểm thấp hơn có mặt`);
  return bad.length ? `${tag}: ${bad[0]} (${show})` : null;
}
const bad = [];
const add = (x) => { if (x) bad.push(x); };
const dc = (id, o) => mk(id, { category: "decor", catLabel: "Hoa cưới", priceMin: 10, priceMax: 30, ...o });
add(await checkChat("a", [...[1, 2, 3, 4, 5, 6].map((i) => mk("p" + i, { photos: PHOTO() })), ...["editorial", "rustic", "luxury"].map((s, i) => mk("n" + i, { styles: [s] }))], "makeup"));
add(await checkChat("c", [dc("P0", { photos: PHOTO() }), dc("N", {}), ...["rustic", "modern", "luxury", "classic", "boho"].map((s, i) => dc("Q" + i, { photos: PHOTO(), styles: [s], availability: [1, 2] }))], "decor"));
add(await checkChat("d", [...[1, 2, 3, 4, 5, 6].map((i) => mk("g" + i, { photos: PHOTO(), rating: 4.9, reviewCount: 500 })), ...["korean", "korean", "korean"].map((s, i) => mk("k" + i, { styles: [s, ["soft", "modern", "simple"][i]] }))], "makeup"));
let seed = 277; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); const pick = (a) => a[Math.floor(rnd() * a.length)];
const TAGS = [[], [], ["korean"], ["korean", "soft"], ["editorial"], ["rustic"], ["soft"], ["luxury", "modern"]];
for (let k = 0; k < 40; k++) {
  const n = 6 + Math.floor(rnd() * 7);
  const pool = Array.from({ length: n }, (_, i) => mk("f" + i, { styles: pick(TAGS), photos: rnd() < 0.5 ? PHOTO() : [], availability: pick([ALL, [6], [1, 2]]), rating: pick([3.6, 4.2, 4.6, 4.9, 5]), reviewCount: pick([5, 30, 200]) }));
  add(await checkChat(`fuzz${k}`, pool, "makeup"));
}
check(bad.length === 0, `chat có nêu gu: điểm theo gu nêu, không đảo nhóm ảnh, đủ 5 (${bad.length} vi phạm${bad.length ? ": " + bad.slice(0, 2).join(" | ") : ""})`);

// (b2) INV-001 (ii): vendor khớp gu nhưng vượt ngân sách không chiếm top 5, khi gu nêu trong câu.
const ph = (id, o) => mk(id, { category: "photography", catLabel: "Chụp ảnh", ...o });
const pool = [...[0, 1, 2, 3, 4, 5].map((i) => ph("m" + i, { styles: ["korean"], priceMin: 30, priceMax: 90, rating: 3.6, reviewCount: 10 })),
  ...[18, 19, 19.5, 20, 20.5, 21].map((p, i) => ph("u" + i, { styles: [["editorial"], [], ["luxury"], ["rustic"], ["natural"], ["simple"]][i], priceMin: p, priceMax: p, rating: 4.9, reviewCount: 300 }))];
const top = (await withPool(pool, { message: "Gợi ý studio chụp ảnh phong cách Hàn 30 triệu" })).matches.map((m) => m.id);
check(top.length === 5 && !top.some((i) => i.startsWith("m")), `top 5 không có vendor khớp gu vượt ngân sách (${top.join(" ")})`);
done();
