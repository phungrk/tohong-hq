// T-274 adv-01: lời AI = thẻ trên dải rộng hơn check_6: giá 3 chữ số thập phân (bước 0,001 tr, đọc từ chuỗi như pool) từ 0,001 tới 3000 tr,
// venue có nguồn giá (hậu tố /bàn) và dòng "Theo số bàn"; đổi sang đồng đúng như lib/chatMatcher.js (× 1_000_000). So với fmtTr front thật.
import { block, gia, ban, fmtTr, done } from "./_adv274.mjs";
const fails = []; let n = 0;
for (let k = 1; k <= 3_000_000; k++) {
  const x = Number(String(k / 1000));
  if (k % 3 === 0) { // khoảng min-max trên venue
    const y = x + 0.25;
    const want = `${fmtTr(x)}-${fmtTr(y)}tr/bàn`, got = gia(block("venue", { min_vnd: x * 1_000_000, max_vnd: y * 1_000_000 }, { basis: "verified" }));
    if (got !== want) fails.push(`venue ${x}-${y}: thẻ "${want}" prompt "${got}"`);
    const b = ban(block("venue", { min_vnd: 1_000_000, max_vnd: x * 1_000_000 }, { basis: "verified" }));
    const bw = `   Theo số bàn: ≈ ${fmtTr(x)}tr/bàn × 20 bàn`;
    if (b !== bw) fails.push(`Theo số bàn max ${x}: mong "${bw}" prompt "${b}"`);
  } else {
    const got = gia(block("photo", { min_vnd: x * 1_000_000, max_vnd: 3001 * 1_000_000 })).split("-")[0];
    if (got !== fmtTr(x)) fails.push(`photo min ${x}: thẻ "${fmtTr(x)}" prompt "${got}"`);
  }
  n++;
}
done(fails, `${n} giá 0,001..3000 tr khớp fmtTr front (gồm ≥ 1000 tr, /bàn, Theo số bàn)`);
