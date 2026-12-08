#!/usr/bin/env node
// Nguồn: T-276 (spec products/T-276-lam-moi-anh-google-theo-tuoi.md v2, Hành vi 7 và "Bất biến đề xuất" INV-C), rút bởi spec-critic khi spec qua Spec Gate lần 2, 2026-12-08 (từ phần A–D của eval/T-276/check_7, viết tự chứa).
// Nằm ở eval/T-276/bat-bien-cho-merge/ cho tới khi PR tohong-back của T-276 merge (ADR-028): ĐỎ trên back main f5daa18 (chưa lọc ảnh theo tuổi). Chief of Staff đưa vào eval/invariants/planner/vendor/images/ và đặt số
// sau merge, nếu PASS trên main mới. Đã thử: PASS trên bản cài tham chiếu ở scratchpad (lọc trên ảnh trả về của computeMatches và getVendorById theo Date.now() lúc gọi).
// INV-??? (planner/vendor/images) · Cặp đôi không bao giờ nhận ảnh Google có thể đã hết hạn: mọi đường tohong-back trả vendor (computeMatches: danh sách/chat; getVendorById: chi tiết/đã lưu)
//   chỉ trả ảnh Google (source "google") có `fetchedAt` hợp lệ và tuổi < SHOW ngày TÍNH TỚI LÚC GỌI (SHOW = 25 ở hạn giả định H = 28; đổi theo bảng "Ngưỡng theo hạn H" của spec, qua Chief).
//   (A) ảnh 10 ngày và 24,9 ngày còn; ảnh 25,1 ngày, 40 ngày, không fetchedAt bị bỏ; vendor vẫn có mặt (chỉ mất ảnh).
//   (B) ảnh không phải Google không bị đụng.
//   (C) cùng tiến trình, đồng hồ +1 ngày (không nạp lại mã): ảnh 24,9 ngày (nay 25,9) bị bỏ; tuổi không đóng băng lúc nạp module hay lúc sinh pool.
//   (D) pool thật ở đồng hồ năm 2100: getVendorById của mọi vendor không trả ảnh Google nào.
// Đo hộp đen qua computeMatches(profile, {pool, category, limit}) và getVendorById(id); Date bị thay TRƯỚC khi nạp mã. Không mạng, không ghi repo.
// Repo back: TOHONG_BACK_REPO, rồi cwd, rồi <gốc HQ>/../tohong-back; không thấy: FAIL. Chạy: node <file>. Thoát 0 = đạt, 1 = vi phạm.
import fs from "node:fs"; import p from "node:path"; import { fileURLToPath as f, pathToFileURL as u } from "node:url";
let hq = p.dirname(f(import.meta.url)); while (!fs.existsSync(p.join(hq, "scripts", "gate.py")) && p.dirname(hq) !== hq) hq = p.dirname(hq);   // ADR-070
const B = [process.env.TOHONG_BACK_REPO, process.cwd(), p.join(hq, "..", "tohong-back")].find((c) => c && fs.existsSync(p.join(c, "lib", "vendorMatcher.js")));
if (!B) { console.log("FAIL không thấy repo tohong-back (đặt TOHONG_BACK_REPO)"); process.exit(1); }
const SHOW = 25;
const RealDate = Date;
const T0 = RealDate.parse("2027-01-15T12:00:00Z");
let NOW = T0;
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(NOW); }
  static now() { return NOW; }
};
const m = await import(u(p.join(B, "lib", "vendorMatcher.js")).href);
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const iso = (d) => new RealDate(T0 - d * 86400000).toISOString();
const g = (id, age) => ({ url: "https://lh3.googleusercontent.com/f/" + id, source: "google", attribution: "Tác giả", ...(age === null ? {} : { fetchedAt: iso(age) }) });
const mk = (id, photos) => ({ id, name: "V " + id, category: "makeup", catLabel: "Làm đẹp", catIcon: "sparkles", description: "", styles: [], tags: [],
  priceMin: 3, priceMax: 6, city: "HCMC", rating: 4.6, reviewCount: 40, photos, availability: ALL, isVerified: true });
const pool = [mk("fresh", [g("fresh", 10)]), mk("edge_ok", [g("ok", SHOW - 0.1)]), mk("edge_hide", [g("hide", SHOW + 0.1)]), mk("old", [g("old", 40)]), mk("nostamp", [g("ns", null)]),
  mk("mixed", [{ url: "https://tohong-img.pages.dev/v/x.webp", source: "marry" }, g("mx", 40)])];
const run = () => {
  const r = m.computeMatches({ city: "HCMC", guestCount: 200 }, { pool, category: "makeup", limit: 50 });
  return Object.fromEntries(r.vendors.map((v) => [v.id, (v.photos || []).map((x) => (String(x.source).toLowerCase() === "google" ? "G:" : "O:") + String(x.url).split("/").pop())]));
};
const fails = []; const bad = (s) => { if (fails.length < 10) fails.push(s); };
const hasG = (o, k) => (o[k] || []).some((s) => s.startsWith("G:"));
const t0 = run();
for (const v of pool) if (!(v.id in t0)) bad(`A: vendor ${v.id} biến mất (chỉ được mất ảnh)`);
for (const k of ["fresh", "edge_ok"]) if (k in t0 && !hasG(t0, k)) bad(`A: ${k} (tuổi < ${SHOW}) mất ảnh Google`);
for (const k of ["edge_hide", "old", "nostamp", "mixed"]) if (hasG(t0, k)) bad(`A: ${k} còn ảnh Google quá tuổi/không rõ tuổi: ${t0[k]}`);
if ("mixed" in t0 && !(t0.mixed || []).includes("O:x.webp")) bad(`B: ảnh không phải Google của mixed bị mất: ${t0.mixed}`);
NOW = T0 + 86400000;
const t1 = run();
if (hasG(t1, "edge_ok")) bad("C: sau +1 ngày ảnh 25,9 ngày vẫn hiện (tuổi tính lúc nạp module, không phải lúc gọi)");
if ("fresh" in t1 && !hasG(t1, "fresh")) bad("C: ảnh 11 ngày mất sau +1 ngày");
NOW = RealDate.parse("2100-01-01T00:00:00Z");
let far = 0;
for (const v of m.VENDOR_POOL) { const r = m.getVendorById(v.id); if (r && (r.photos || []).some((x) => String(x.source).toLowerCase() === "google")) far++; }
if (far) bad(`D: ${far} vendor của pool thật vẫn trả ảnh Google qua getVendorById ở đồng hồ năm 2100`);
if (fails.length) { console.log("FAIL " + fails.join(" | ")); process.exit(1); }
console.log(`PASS ảnh Google chỉ trả khi có fetchedAt và tuổi < ${SHOW} ngày tính tới lúc gọi (danh sách và chi tiết); ảnh khác và vendor không bị đụng`);
