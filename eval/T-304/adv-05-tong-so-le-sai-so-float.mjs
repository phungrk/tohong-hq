// T-304 eval đối kháng (tầng 3), điều 2 spec T-299: "đã phân bổ = tổng → Cân đối".
// Input phá: các hạng mục số lẻ cộng lại đúng bằng tổng về toán nhưng sai số dấu phẩy động (0,1 + 0,2 ...). Mong đợi: "Cân đối", không có dòng Lưu ý.
// Chạy: node eval/T-304/adv-05-tong-so-le-sai-so-float.mjs [--back <tohong-back>]. In PASS / FAIL.
import { world, budgetBlock, done } from "../T-299/lib299.mjs";
const fails = [];
const W = await world({ budget: 300 });
await W.putBudget((cats) => { const rest = 300 - 0.3; cats.forEach((c, i) => { c.allocated_tr = i === 0 ? rest : 0; c.items = []; }); cats[1].allocated_tr = 0.1; cats[2].allocated_tr = 0.2; });
const k = budgetBlock((await W.chat("Ngân sách ổn không?")).system);
if (!k) fails.push("không có khối");
else {
  if (k.status !== "Cân đối") fails.push(`Trạng thái "${k.status}" (mong Cân đối)`);
  if (k.note) fails.push(`có dòng Lưu ý khi cân đối: ${k.note}`);
}
done(fails, "cân đối với số lẻ");
