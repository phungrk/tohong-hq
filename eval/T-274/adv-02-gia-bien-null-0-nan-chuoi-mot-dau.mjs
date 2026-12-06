// T-274 adv-02: input biên ở dòng "Giá:" (spec T-273 mục 1, 2, "Ngoài phạm vi"): không giá / null / 0 / NaN / chuỗi số / chuỗi rác / chỉ min / chỉ max /
// giá < 0,05 tr / khoá min,max cũ. Mong đợi: giữ hành vi cũ ở chỗ không in đầu nào, chỉ đổi định dạng số; không lọt "NaN", ",0", dấu chấm thập phân.
import { block, gia, ban, done } from "./_adv274.mjs";
const L = "Liên hệ để hỏi báo giá";
const cases = [
  [null, L], [undefined, L], [{}, L], [{ min_vnd: 0, max_vnd: 0 }, L], [{ min_vnd: null, max_vnd: null }, L], [{ min_vnd: NaN, max_vnd: NaN }, L],
  [{ min_vnd: "", max_vnd: "" }, L], [{ min_vnd: "abc", max_vnd: "xyz" }, L],
  [{ min_vnd: "1500000", max_vnd: "5000000" }, "1,5-5tr"], [{ min_vnd: "abc", max_vnd: 5_000_000 }, "5tr"],
  [{ min_vnd: 1_500_000 }, "1,5-"], [{ max_vnd: 5_000_000 }, "5tr"], [{ min_vnd: 0, max_vnd: 16_650_000 }, "16,7tr"],
  [{ min_vnd: 40_000, max_vnd: 5_000_000 }, "0-5tr"], [{ min_vnd: 50_000, max_vnd: 2_950_000 }, "0,1-3tr"],
  [{ min: 1_500_000, max: 4_350_000 }, "1,5-4,4tr"], [{ min_vnd: 1_000_000_000, max_vnd: 1_234_550_000 }, "1000-1234,6tr"],
];
const fails = [];
for (const [pr, want] of cases) {
  const g = gia(block("makeup", pr));
  if (g !== want) fails.push(`makeup ${JSON.stringify(pr)}: mong "${want}" prompt "${g}"`);
  if (/NaN|undefined|,0tr|,0-|\d\.\d/.test(g)) fails.push(`makeup ${JSON.stringify(pr)}: chuỗi lạ "${g}"`);
}
// venue: hậu tố /bàn chỉ khi có nguồn giá; vendor ước tính không có dòng Theo số bàn; không có số khách thì không có dòng Theo số bàn.
const v = (basis, guests) => block("venue", { min_vnd: 3_000_000, max_vnd: 4_350_000 }, { basis, guests });
if (gia(v("verified", 200)) !== "3-4,4tr/bàn") fails.push(`venue verified: "${gia(v("verified", 200))}"`);
if (ban(v("verified", 200)) !== "   Theo số bàn: ≈ 4,4tr/bàn × 20 bàn") fails.push(`venue Theo số bàn: "${ban(v("verified", 200))}"`);
if (ban(v("estimate_default", 200)) !== null) fails.push(`venue ước tính có dòng Theo số bàn: "${ban(v("estimate_default", 200))}"`);
if (ban(v("verified", 0)) !== null) fails.push(`venue 0 khách có dòng Theo số bàn: "${ban(v("verified", 0))}"`);
done(fails, `${cases.length} ca biên + 4 ca venue`);
