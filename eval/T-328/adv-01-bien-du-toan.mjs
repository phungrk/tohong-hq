// T-328 adv-01 (adversary, tầng 3) · T-312 điều 2–3: biên của dự toán và giá trên code thật của back (computeMatches, pool tổng hợp).
// Ca: dự toán 0 / "" / null / âm / chữ / NaN → không vendor nào "vượt", không noFit; dự toán đúng bằng đầu thấp (kể cả nhà hàng
// theo bàn có sai số số thực 0,7 × 30 = 21) → chưa vượt; số khách 0 / âm / chữ → nhà hàng theo bàn không tính vượt;
// "Đến Ytr" (Y > B) không vượt và chặn noFit; hạng mục không có vendor → không noFit; noFit.budgetTr là đúng số B đã dùng để xét vượt
// (cả khi B suy từ tổng ngân sách × tỉ lệ) và minPriceTr hữu hạn, > B. Chạy: node <file> [--back <tohong-back>]
import path from "node:path";
import { pathToFileURL } from "node:url";
const i = process.argv.indexOf("--back");
const BACK = i > 0 ? process.argv[i + 1] : (process.env.TOHONG_BACK_REPO || "/home/user/tohong-back");
const { computeMatches } = await import(pathToFileURL(path.join(BACK, "lib/vendorMatcher.js")).href);
const v = (id, priceMin, priceMax, extra = {}) => ({ id, name: id, category: "transport", city: "HCMC", isVerified: true, rating: 4.5,
  reviewCount: 10, styles: [], priceMin, priceMax, ...extra });
const run = (pool, profile, opts = {}) => computeMatches({ city: "HCMC", ...profile }, { category: pool[0]?.category ?? "transport", pool, ...opts });
const overIds = (r) => r.vendors.filter((x) => x.match.overBudget).map((x) => x.id).sort().join(",");
const fails = [];
const check = (name, cond) => { if (!cond) fails.push(name); };
const pool = [v("a", 3, 8), v("b", 4, 8)];

for (const B of [0, "", null, -5, "abc", NaN]) {
  const r = run(pool, { budgetByCategory: { transport: B } });
  check(`dự toán ${JSON.stringify(B)}: không vượt`, overIds(r) === "");
  check(`dự toán ${JSON.stringify(B)}: không noFit`, r.noFit === undefined);
}
{ const r = run(pool, {}); check("không có dự toán: không vượt/noFit", overIds(r) === "" && r.noFit === undefined); }
{ const r = run(pool, { budgetByCategory: { transport: 3 } }); check("bằng đầu thấp (3=3): chưa vượt, chỉ b vượt", overIds(r) === "b" && r.noFit === undefined); }
{ const r = run(pool, { budgetByCategory: { transport: "1" } }); check("dự toán dạng chuỗi '1': cả hai vượt + noFit {1,3}", overIds(r) === "a,b" && r.noFit?.budgetTr === 1 && r.noFit?.minPriceTr === 3); }
{
  const nh = [v("nh", 0.7, 1, { category: "venue", price_basis: "legacy_marry" })];
  const r = run(nh, { budgetByCategory: { venue: 21 }, guestCount: 300 });
  check("nhà hàng 0,7tr/bàn × 30 bàn = 21 = B: chưa vượt (sai số số thực)", overIds(r) === "" && r.noFit === undefined);
  const r2 = run(nh, { budgetByCategory: { venue: 20.9 }, guestCount: 300 });
  check("nhà hàng 21 > 20,9: vượt + noFit m=21", overIds(r2) === "nh" && Math.abs((r2.noFit?.minPriceTr ?? 0) - 21) < 1e-9);
  for (const g of [0, -50, "abc", null]) {
    const r3 = run(nh, { budgetByCategory: { venue: 1 }, guestCount: g });
    check(`nhà hàng số khách ${JSON.stringify(g)}: không vượt, không noFit`, overIds(r3) === "" && r3.noFit === undefined);
  }
}
{
  const r = run([v("a", 3, 8), v("den", null, 7)], { budgetByCategory: { transport: 1 } });
  check("'Đến 7tr' với B=1: không vượt và chặn noFit", overIds(r) === "a" && r.noFit === undefined);
  const r2 = run([v("a", 3, 8), v("trong", null, null)], { budgetByCategory: { transport: 1 } });
  check("'Chưa có giá' chặn noFit", r2.noFit === undefined);
}
{ const r = run([v("a", 3, 8)], { budgetByCategory: { transport: 1 } }, { category: "flowers" }); check("hạng mục không có vendor: không noFit", r.noFit === undefined && r.total === 0); }
{
  // B suy từ tổng ngân sách × tỉ lệ (không có dự toán riêng): noFit.budgetTr phải là đúng B đã dùng để xét vượt, và < m.
  const r = run([v("a", 300, 400), v("b", 350, 400)], { budgetTotal: 287 });
  const B = r.noFit?.budgetTr;
  check("B từ tổng: có noFit", !!r.noFit);
  check("B từ tổng: budgetTr hữu hạn, > 0, < minPriceTr", Number.isFinite(B) && B > 0 && B < r.noFit?.minPriceTr);
  check("B từ tổng: minPriceTr = 300", r.noFit?.minPriceTr === 300);
}
{
  // ngoài trang: vendor vừa đứng sau limit → không noFit; offset trang 2 vẫn mang cùng noFit khi tất cả vượt
  const p = [v("a", 4, 8), v("b", 5, 8), v("c", 6, 8), v("vua", 1, 1, { rating: 3.6, reviewCount: 0 })];
  const r = run(p, { budgetByCategory: { transport: 1 } }, { limit: 2 });
  check("vendor vừa ngoài trang chặn noFit", r.noFit === undefined);
  const r2 = run(p.slice(0, 3), { budgetByCategory: { transport: 1 } }, { limit: 2, offset: 2 });
  check("trang 2: noFit như trang 1", r2.noFit?.minPriceTr === 4);
}
if (fails.length) { console.log("FAIL " + fails.join(" | ")); process.exit(1); }
console.log("PASS");
