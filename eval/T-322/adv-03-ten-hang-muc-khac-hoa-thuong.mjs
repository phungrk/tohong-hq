// T-322 adv-03 (tầng 3): hạng mục mới do chat tạo, lần sau AI gửi cùng tên khác hoa/thường -> vào cùng hạng mục, không tạo hạng mục thứ hai;
// hạng mục mới phân bổ 0; tổng và Đã phân bổ không đổi qua cả hai lần (điều 2).
import { world, actionBlock, addItem, itemsNamed, sumAlloc, done } from "../T-314/lib314.mjs";
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
for (const opts of [{}, { noBudget: true }]) {
  const W = await world(opts);
  const a = await W.getBudget();
  await W.chat("Thêm lì xì", actionBlock(addItem("Tiền lì xì", "Lần một", 2)));
  await W.chat("Thêm lì xì nữa", actionBlock(addItem("TIỀN LÌ XÌ", "Lần hai", 3)));
  const b = await W.getBudget();
  const x = itemsNamed(b, "Lần một")[0], y = itemsNamed(b, "Lần hai")[0];
  const tag = opts.noBudget ? "chưa lưu bảng" : "đã lưu bảng";
  ok(x && y && x.cat === y.cat, `${tag}: khác hoa/thường tạo hạng mục thứ hai (${x?.cat}, ${y?.cat})`);
  ok(b.categories.length === a.categories.length + 1, `${tag}: số hạng mục ${a.categories.length} -> ${b.categories.length}`);
  ok(a.total_tr === b.total_tr && sumAlloc(a) === sumAlloc(b), `${tag}: tổng/Đã phân bổ đổi ${a.total_tr}/${sumAlloc(a)} -> ${b.total_tr}/${sumAlloc(b)}`);
}
done(fails);
