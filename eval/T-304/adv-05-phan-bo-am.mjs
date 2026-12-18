// T-304 eval đối kháng (tầng 3), điều 1 spec T-299: số ghi theo khuôn fmtTr của thẻ (T-187: số âm giữ dấu "-").
// Input phá: hạng mục / mục con có số âm (PUT /budget nhận nguyên). Mong đợi: dòng trong khối giữ dấu như tab, đã phân bổ = tổng có dấu.
// Chạy: node eval/T-304/adv-05-phan-bo-am.mjs [--back <tohong-back>]. In PASS / FAIL.
import { world, budgetBlock, done } from "../T-299/lib299.mjs";
const fmtTab = (x) => { const n = Number(x); const r = Math.round(Math.abs(n) * 10) / 10; if (r === 0) return "0"; const s = String(r).replace(".", ","); return n < 0 ? "-" + s : s; }; // = front src/ui/priceText.js fmtTr
const fails = [];
const W = await world({ budget: 300 });
await W.putBudget((cats) => { cats[0].allocated_tr = -5; cats[0].items = [{ id: "n1", name: "Hoàn cọc", amt: -2.5 }]; });
const b = await W.getBudget();
const k = budgetBlock((await W.chat("Ngân sách ổn không?")).system);
if (!k) fails.push("không có khối");
else {
  const c0 = b.categories[0];
  if (k.cats[0]?.amt !== `${fmtTab(c0.allocated_tr)}tr`) fails.push(`hạng mục "${c0.name}" prompt ${k.cats[0]?.amt}, tab ${fmtTab(c0.allocated_tr)}tr`);
  if (k.cats[0]?.items[0]?.amt !== "-2,5tr") fails.push(`mục con âm prompt ${k.cats[0]?.items[0]?.amt}, tab -2,5tr`);
}
done(fails, "số âm giữ dấu như thẻ");
