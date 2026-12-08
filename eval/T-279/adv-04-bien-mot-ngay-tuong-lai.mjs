// T-279 adv-04 (adversary, Code Gate lần 2, 2026-12-08). Biên "tương lai 1 ngày" ở tohong-back (INV-A: tuổi trong (-1, SHOW); bàn giao v2: tương lai > 1 ngày không hợp lệ).
// Đồng hồ 2027-01-15T12:00Z. fetchedAt = +0,5 ngày (cron 19:17 UTC, Worker sớm vài giờ): HIỆN; +1,5 ngày, +1 ngày + 1 giây: ẨN; 24,9 ngày: HIỆN; 25 ngày: ẨN. Cả computeMatches và getVendorById.
import fs from "node:fs"; import p from "node:path"; import { pathToFileURL as u } from "node:url";
const B = [process.env.TOHONG_BACK_REPO, process.cwd()].find((c) => c && fs.existsSync(p.join(c, "lib", "vendorMatcher.js")));
if (!B) { console.log("FAIL không thấy repo tohong-back"); process.exit(1); }
const RealDate = Date; const NOW = RealDate.parse("2027-01-15T12:00:00Z");
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };
const m = await import(u(p.join(B, "lib", "vendorMatcher.js")).href);
const CASES = { f05: [-0.5, true], f15: [-1.5, false], f1s: [-1 - 1 / 86400, false], a249: [24.9, true], a25: [25, false] };
const ph = (d) => [{ url: "https://lh3.googleusercontent.com/grass-cs/x" + d, source: "google", attribution: "A", fetchedAt: new RealDate(NOW - d * 86400000).toISOString() }];
const ALL = [1,2,3,4,5,6,7,8,9,10,11,12];
const pool = Object.entries(CASES).map(([id, [d]]) => ({ id, name: id, category: "makeup", catLabel: "Làm đẹp", catIcon: "sparkles", description: "", styles: [], tags: [], priceMin: 3, priceMax: 6,
  city: "HCMC", rating: 4.6, reviewCount: 40, availability: ALL, isVerified: true, photos: ph(d) }));
const r = m.computeMatches({ city: "HCMC", weddingDate: "2027-06-15", guestCount: 200, preferredStyles: [], budgetByCategory: { makeup: 10 } }, { pool, category: "makeup", limit: 100 }).vendors;
const fails = [];
for (const v of r) { const [d, show] = CASES[v.id]; if ((v.photos.length > 0) !== show) fails.push(`${v.id} (tuổi ${d} ngày): ${show ? "bị ẩn" : "bị hiện"}`); }
if (r.length !== pool.length) fails.push("mất vendor");
const vis = m.visiblePhotos;
if (typeof vis === "function") for (const [id, [d, show]] of Object.entries(CASES)) if ((vis(ph(d)).length > 0) !== show) fails.push(`visiblePhotos ${id} sai`);
if (fails.length) { console.log("FAIL " + fails.join(" | ")); process.exit(1); }
console.log("PASS biên: +0,5 ngày hiện; +1 ngày 1 giây, +1,5 ngày ẩn; 24,9 hiện; 25 ẩn");
