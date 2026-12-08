#!/usr/bin/env node
// Nguồn: T-276 (spec products/T-276-lam-moi-anh-google-theo-tuoi.md v2, mục "Ảnh hưởng xếp hạng (T-277)": "có ảnh" đọc bản ghi pool, không đọc ảnh sau lọc đồng hồ của Hành vi 7;
// "xếp hạng chỉ đổi khi pool đổi, không đổi theo từng giờ"), nhất quán với T-277 v2 P2 ("Có ảnh" không xét tuổi ảnh). Rút bởi spec-critic khi T-276 qua Spec Gate lần 2, 2026-12-08.
// Đặt ở vùng cha planner/vendor/ (không ở images/) vì luật nối hai vùng: images (T-276 ẩn ảnh theo đồng hồ lúc phục vụ) và matching (T-277/T-278 điểm "có ảnh"); việc chạm vùng nào cũng phải chạy nó.
// Xanh trên back main f5daa18 (chưa có tín hiệu ảnh trong điểm, chưa có lọc tuổi). Đã thử trên bản cài tham chiếu ở scratchpad: lọc tuổi trên ẢNH TRẢ VỀ + trừ 20 điểm "không ảnh" theo bản ghi: PASS;
// lọc tuổi TRƯỚC khi chấm (điểm "có ảnh" đọc ảnh sau lọc đồng hồ): FAIL.
// INV-018 (planner/vendor) · Điểm và thứ tự ghép vendor KHÔNG phụ thuộc tuổi ảnh Google hay đồng hồ lúc phục vụ:
//   (1) Ba vendor giống hệt nhau trừ ảnh Google (một ảnh lấy 1 ngày trước, một ảnh lấy 40 ngày trước, một ảnh không có fetchedAt; cùng url-dạng, cùng tên tác giả):
//       ở mọi đồng hồ đo, `computeMatches` cho cả ba cùng `match.totalScore` và cùng `match.scoreBreakdown`.
//   (2) Đổi đồng hồ (T0 = 2027-01-15T12:00Z, T0 + 30 ngày, 2100-01-01) trong CÙNG tiến trình: mỗi vendor giữ nguyên totalScore, và thứ tự id trả về không đổi.
// Ảnh nào HIỆN cho cặp đôi (ẩn theo tuổi) là việc của T-276 Hành vi 7 (eval/T-276/check_7), không đo ở đây. Bất biến này chỉ cấm điểm/thứ tự đi theo đồng hồ.
// Muốn đổi luật (vd tính "có ảnh" theo ảnh đang hiện) thì phải qua Chief of Staff và ghi decisions/, không sửa bất biến cho khớp code.
// Đo hộp đen qua giao diện công khai `computeMatches(profile, {pool, category, limit})` của lib/vendorMatcher.js; Date bị thay TRƯỚC khi nạp mã. Không mạng, không ghi repo.
// Repo back: TOHONG_BACK_REPO, rồi cwd, rồi <gốc HQ>/../tohong-back; không thấy: FAIL. Chạy: node <file>. Thoát 0 = đạt, 1 = vi phạm.
import fs from "node:fs"; import p from "node:path"; import { fileURLToPath as f, pathToFileURL as u } from "node:url";
let hq = p.dirname(f(import.meta.url)); while (!fs.existsSync(p.join(hq, "scripts", "gate.py")) && p.dirname(hq) !== hq) hq = p.dirname(hq);   // ADR-070
const B = [process.env.TOHONG_BACK_REPO, process.cwd(), p.join(hq, "..", "tohong-back")].find((c) => c && fs.existsSync(p.join(c, "lib", "vendorMatcher.js")));
if (!B) { console.log("FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)"); process.exit(1); }

const RealDate = Date;
const T0 = RealDate.parse("2027-01-15T12:00:00Z");
let NOW = T0;
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(NOW); }
  static now() { return NOW; }
};
const { computeMatches } = await import(u(p.join(B, "lib", "vendorMatcher.js")).href);

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const iso = (days) => new RealDate(T0 - days * 86400000).toISOString();
const G = (id, age) => [{ url: "https://lh3.googleusercontent.com/grass-cs/" + id + "=s4800-w800", source: "google", attribution: "Tác giả", ...(age === null ? {} : { fetchedAt: iso(age) }) }];
const mk = (id, photos, o = {}) => ({ id, name: "V " + id, category: "makeup", catLabel: "Làm đẹp", catIcon: "sparkles", description: "", styles: ["korean"], tags: ["korean"],
  priceMin: 3, priceMax: 6, city: "HCMC", rating: 4.6, reviewCount: 40, photos, availability: ALL, isVerified: true, ...o });
const TRIO = ["fresh", "old", "nostamp"];
const pool = [
  mk("fresh", G("fresh", 1)), mk("old", G("old", 40)), mk("nostamp", G("nostamp", null)),
  mk("marry", [{ url: "https://tohong-img.pages.dev/v/m.webp", source: "marry" }]), mk("none", []),
  mk("other_old", G("oo", 30), { styles: [], tags: [], rating: 4.9, reviewCount: 300 }), mk("other_fresh", G("of", 2), { styles: ["modern"], tags: ["modern"] }),
];
const profile = { city: "HCMC", weddingDate: "2027-06-15", guestCount: 200, preferredStyles: ["korean"], budgetByCategory: { makeup: 10 } };
const fails = []; const bad = (m) => { if (fails.length < 8) fails.push(m); };
const clocks = [["T0", T0], ["T0+30d", T0 + 30 * 86400000], ["2100", RealDate.parse("2100-01-01T00:00:00Z")]];
const snaps = [];
for (const [name, t] of clocks) {
  NOW = t;
  let r;
  try { r = computeMatches(profile, { pool, category: "makeup", limit: 100 }).vendors; } catch (e) { console.log("FAIL computeMatches ném ở đồng hồ " + name + ": " + e.message); process.exit(1); }
  const by = Object.fromEntries(r.map((v) => [v.id, v]));
  for (const id of pool.map((v) => v.id)) if (!by[id]) bad(`${name}: vendor ${id} mất khỏi kết quả`);
  const sc = TRIO.map((id) => by[id]?.match?.totalScore);
  if (new Set(sc).size !== 1) bad(`(1) ${name}: totalScore khác nhau chỉ vì tuổi ảnh Google: fresh=${sc[0]} old=${sc[1]} nostamp=${sc[2]}`);
  const br = TRIO.map((id) => JSON.stringify(by[id]?.match?.scoreBreakdown ?? null));
  if (new Set(br).size !== 1) bad(`(1) ${name}: scoreBreakdown khác nhau chỉ vì tuổi ảnh Google: ${br.join(" | ")}`);
  snaps.push([name, r.map((v) => v.id), Object.fromEntries(r.map((v) => [v.id, v.match.totalScore]))]);
}
const [n0, order0, score0] = snaps[0];
for (const [n, order, score] of snaps.slice(1)) {
  for (const id of Object.keys(score0)) if (score[id] !== score0[id]) bad(`(2) ${id}: totalScore ${score0[id]} ở ${n0} thành ${score[id]} ở ${n} (điểm đi theo đồng hồ)`);
  if (order.join(",") !== order0.join(",")) bad(`(2) thứ tự đổi theo đồng hồ: ${n0} [${order0.join(",")}] → ${n} [${order.join(",")}]`);
}
if (fails.length) { console.log("FAIL " + fails.join(" | ")); process.exit(1); }
console.log(`PASS ${pool.length} vendor x ${clocks.length} đồng hồ: điểm/thứ tự không đổi theo tuổi ảnh Google hay đồng hồ lúc phục vụ`);
