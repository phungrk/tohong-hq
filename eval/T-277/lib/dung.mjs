// Dựng vendor/hồ sơ mẫu cho eval T-277. Không đọc pool thật, không mạng, không ghi repo sản phẩm (ADR-182).
// Repo back: $TOHONG_BACK_REPO, rồi cwd, rồi ../tohong-back (cùng cấp tohong-hq). Không thấy repo thì PASS "chưa áp dụng".
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const here = path.dirname(new URL(import.meta.url).pathname);
const cands = [process.env.TOHONG_BACK_REPO, process.cwd(), path.resolve(here, "..", "..", "..", "..", "tohong-back")];
export const REPO = cands.find((c) => c && fs.existsSync(path.join(c, "lib", "vendorMatcher.js")));
export const bail = () => { if (!REPO) { console.log("PASS chưa áp dụng (không thấy tohong-back)"); process.exit(0); } };
bail();
export const VM = await import(pathToFileURL(path.join(REPO, "lib/vendorMatcher.js")).href);
export const CM = await import(pathToFileURL(path.join(REPO, "lib/chatMatcher.js")).href);
export const { computeMatches } = VM;

export const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const GPHOTO = (n = "Truc Pham") => ({ url: "https://lh3.googleusercontent.com/grass-cs/x=s4800-w800", source: "google", attribution: n });
export function mk(id, over = {}) {
  const v = {
    id, name: "Vendor " + id, category: "makeup", catLabel: "Làm đẹp", catIcon: "sparkles", description: "",
    styles: [], tags: [], priceMin: 1.5, priceMax: 5, city: "HCMC", rating: 4.6, reviewCount: 30,
    photos: [], availability: ALL_MONTHS, isVerified: true, ...over,
  };
  if (over.styles && !over.tags) v.tags = over.styles;
  return v;
}
// Hồ sơ ca Capu: trang điểm, dự toán 10tr, 200 khách, gu Hàn Quốc.
export const PROFILE = { city: "HCMC", weddingDate: "2027-06-15", guestCount: 200, preferredStyles: ["korean"], budgetByCategory: { makeup: 10 } };
export const MP = { category: "makeup", city: "HCMC", guest_count: 200, style_preferences: ["korean"], budget_for_category: 10_000_000, wedding_date: "2027-06-15", dealbreakers: [] };
export const list = (pool, profile = PROFILE, category = "makeup") => computeMatches(profile, { pool, category, limit: 1000 }).vendors;
export const byId = (vs, id) => vs.find((v) => v.id === id);
export const fails = [];
export const expect = (ok, msg) => { if (!ok) fails.push(msg); };
export function done(okMsg) {
  if (fails.length) { console.log(`FAIL ${fails.length} vi phạm; ` + fails.slice(0, 3).join(" | ")); process.exit(1); }
  console.log("PASS " + okMsg); process.exit(0);
}
// Ca chụp màn hình: 3 vendor kiểu marry (khớp gu, không ảnh), 1 vendor khớp gu có ảnh, 6 vendor kiểu Google (có ảnh, không nhãn style).
export function caCapu() {
  return [
    mk("m_ngoisao", { styles: ["luxury", "soft", "korean", "natural"], rating: 4.6, reviewCount: 11, photos: [GPHOTO()] }),
    mk("m_thungo", { styles: ["soft", "simple"], rating: 4.6, reviewCount: 11 }),
    mk("m_agnes", { styles: ["korean"], rating: 4.6, reviewCount: 11 }),
    mk("m_vu", { styles: ["soft", "modern"], rating: 4.6, reviewCount: 11 }),
    ...[1, 2, 3, 4, 5, 6].map((i) => mk("g_" + i, { styles: [], rating: 4.9, reviewCount: 500 + i, photos: [GPHOTO("Tác giả " + i)], priceSource: "estimate_default" })),
  ];
}
