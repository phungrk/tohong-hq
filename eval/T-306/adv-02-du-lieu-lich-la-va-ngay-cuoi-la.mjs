// T-306 adv-02 (adversary, tầng 3): định nghĩa "có lịch thật" (spec T-300, mục Hành vi) với dữ liệu lạ, và ngày cưới dạng lạ.
// (A) availabilitySource có nhưng availability rỗng/sai kiểu/không tháng hợp lệ -> "unconfirmed", dateAvailable false, không chip lịch,
//     scoreBreakdown.availability null, điểm = điểm của chính vendor đó khi hồ sơ chưa có ngày cưới (A = 0,5).
// (B) availabilitySource không phải chuỗi (số, true, mảng, object) hoặc chỉ khoảng trắng (NBSP, tab) -> chưa xác nhận.
// (C) vendor chưa xác nhận + ngày cưới dạng lạ ("", "abc", "20/03/2029", "2029-13-40", số) -> không chip lịch, status unconfirmed, A = 0,5.
// (D) đối chứng: nguồn hợp lệ + tháng hợp lệ lẫn rác -> confirmed, chip "Còn lịch" đúng tháng cưới.
// Không mạng, không ghi repo. Chạy: node eval/T-306/adv-02-du-lieu-lich-la-va-ngay-cuoi-la.mjs (TOHONG_BACK_REPO)
import path from "node:path"; import { pathToFileURL } from "node:url";
const BACK = path.resolve(process.env.TOHONG_BACK_REPO || "../tohong-back");
const { computeMatches } = await import(pathToFileURL(path.join(BACK, "lib/vendorMatcher.js")).href);
const fails = []; const bad = (m) => fails.push(m);
const base = { category: "photography", city: "HCMC", isVerified: true, styles: [], tags: [], priceMin: 5, priceMax: 10,
  rating: 4.5, reviewCount: 40, photos: [{ url: "https://a.vn/1.jpg" }] };
const prof = (wd) => ({ city: "HCMC", ...(wd === undefined ? {} : { weddingDate: wd }), guestCount: 100, budgetByCategory: { photography: 20 } });
const run = (v, wd) => computeMatches(prof(wd), { category: "photography", pool: [{ ...base, id: "x", name: "x", ...v }] }).vendors.find((r) => r.id === "x")?.match;
const LICH = /lịch|trống|còn chỗ|slot/i;
function unconfirmed(tag, v, wd = "2029-03-20") {
  const m = run(v, wd), ref = run(v, undefined);
  if (!m) { bad(`${tag}: vendor biến mất khỏi kết quả`); return; }
  if (m.availabilityStatus !== "unconfirmed") bad(`${tag}: availabilityStatus=${JSON.stringify(m.availabilityStatus)}, mong "unconfirmed"`);
  if (m.dateAvailable) bad(`${tag}: dateAvailable true`);
  if (m.scoreBreakdown?.availability != null) bad(`${tag}: scoreBreakdown.availability=${m.scoreBreakdown.availability}, mong null`);
  const chips = (m.reasons || []).map((r) => r.label || r).filter((l) => LICH.test(l)); if (chips.length) bad(`${tag}: chip lịch ${JSON.stringify(chips)}`);
  if (LICH.test(m.whyThisVendor || "") && !/chưa xác nhận lịch/.test(m.whyThisVendor)) bad(`${tag}: câu mẫu khẳng định lịch "${m.whyThisVendor}"`);
  if (ref && m.totalScore !== ref.totalScore) bad(`${tag}: điểm ${m.totalScore} khác điểm khi chưa có ngày cưới ${ref.totalScore} (A phải 0,5)`);
}
const S = "vendor_confirmed";
// (A)
for (const [k, a] of Object.entries({ rong: [], chuoi: ["3", "4"], ngoaiKhoang: [0, 13, -1], thapPhan: [3.5], nan: [NaN, Infinity], nullMang: [null],
  chuoiTron: "1,2,3", soDon: 3, obj: { 3: true }, nul: null, thieu: undefined, set: new Set([3]) }))
  unconfirmed(`(A) nguồn có, availability ${k}`, { availabilitySource: S, availability: a });
// (B)
for (const [k, s] of Object.entries({ so: 1, tru: true, mang: ["x"], obj: { a: 1 }, rong: "", space: "   ", nbsp: "\u00a0", tab: "\t\n" }))
  unconfirmed(`(B) nguồn ${k}`, { availabilitySource: s, availability: [3] });
// (C)
for (const wd of ["", "abc", "20/03/2029", "2029-13-40", 20290320, "  ", "2029-03"])
  unconfirmed(`(C) ngày cưới ${JSON.stringify(wd)}`, { availability: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }, wd);
// (D)
{ const m = run({ availabilitySource: S, availability: ["3", 0, 3, 13] }, "2029-03-20");
  if (m?.availabilityStatus !== "confirmed" || !m.dateAvailable) bad(`(D) lịch thật [3] lẫn rác không ra confirmed/dateAvailable: ${m?.availabilityStatus}`);
  if (!(m?.reasons || []).some((r) => /Còn lịch 20\.3/.test(r.label || r))) bad("(D) lịch thật thiếu chip Còn lịch 20.3"); }
if (fails.length) { console.log(fails.map((f) => "  - " + f).join("\n")); console.log(`FAIL ${fails[0]} (+${fails.length - 1})`); process.exit(1); }
console.log("PASS");
