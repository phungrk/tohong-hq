// T-314 tiêu chí 2: thêm khoản qua chat không đổi tổng, phân bổ từng hạng mục, Đã phân bổ: ở mọi trạng thái dữ liệu. Đo bằng GET /budget (nguồn của tab).
import { world, actionBlock, addItem, sumAlloc, itemsNamed, done } from "./lib314.mjs";
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const raw = (total_tr, cats) => ({ total_tr, guests: 200, mung_tr: 0, updated_at: null, categories: cats });
const cat = (id, name, allocated_tr, items = []) => ({ id, name, pct: 0, priority: null, allocated_tr, items });
const cases = [
  ["chưa từng lưu ngân sách", { noBudget: true }, "Chụp ảnh", null],
  ["đã lưu", {}, "Chụp ảnh", (W) => W.putBudget((c) => { c.find((x) => x.id === "decor").allocated_tr += 141; })],
  ["bảng lưu thiếu hạng mục mẫu", { noBudget: true }, "Chụp ảnh", (W) => W.rawBudget(raw(400, [cat("venue", "Tiệc cưới", 200, [{ id: "vendor_a", name: "Sảnh A", amt: 180, status: "confirmed", vendor: true }]), cat("reserve", "Dự phòng phát sinh", 24)]))],
  ["tổng lưu lệch hồ sơ", { noBudget: true }, "Chụp ảnh", (W) => W.rawBudget(raw(500, [cat("venue", "Tiệc cưới", 333), cat("photography", "Chụp ảnh + quay phim", 77, [{ id: "i1", name: "Album", amt: 3 }])]))],
  ["hạng mục mới do chat tạo", {}, "Tiền lì xì", null],
  ["chưa từng lưu, hạng mục mới", { noBudget: true }, "Tiền lì xì", null],
  ["hồ sơ chưa có tổng", { budget: null, noBudget: true }, "Chụp ảnh", null],
];
for (const [label, opts, catName, setup] of cases) {
  const W = await world(opts);
  if (setup) await setup(W);
  const a = await W.getBudget();
  const NAME = "Khoản thử T314";
  await W.chat("Thêm khoản 25 triệu", actionBlock(addItem(catName, NAME, 25)));
  const b = await W.getBudget();
  ok(a.total_tr === b.total_tr, `${label}: tổng ${a.total_tr} -> ${b.total_tr}`);
  ok(sumAlloc(a) === sumAlloc(b), `${label}: Đã phân bổ ${sumAlloc(a)} -> ${sumAlloc(b)}`);
  for (const c of a.categories) {
    const d = b.categories.find((x) => x.id === c.id);
    ok(d && d.allocated_tr === c.allocated_tr, `${label}: hạng mục ${c.id} ${c.allocated_tr} -> ${d?.allocated_tr}`);
    for (const it of c.items || []) ok((d?.items || []).some((x) => x.id === it.id && x.amt === it.amt && x.status === it.status), `${label}: khoản cũ ${it.id} bị đổi/mất`);
  }
  for (const d of b.categories) if (!a.categories.some((c) => c.id === d.id)) ok(Number(d.allocated_tr || 0) === 0, `${label}: hạng mục mới ${d.name} có phân bổ ${d.allocated_tr}`);
  const f = itemsNamed(b, NAME);
  ok(f.length === 1 && f[0].amt === 25, `${label}: khoản mới phải có đúng một, 25tr (${f.length})`);
}
done(fails);
