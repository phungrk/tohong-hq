// Nguồn: T-314 (spec products/T-314-khoan-them-qua-chat-la-du-kien.md v1, Hành vi 2). Rút bởi spec-critic khi spec qua Spec Gate 2026-12-22.
// Vùng: planner/back/chat. Chờ merge PR T-314 (tohong-back, ADR-028): trên main hiện tại nó ĐỎ. Chief of Staff đưa file này cùng lib/t314_harness.mjs
// vào eval/invariants/planner/back/chat/ (số tạm inv-T314-i, Chief đặt số thật) sau merge, khi nó xanh trên main.
// Bất biến INV-I: thêm khoản ngân sách từ chat (một hay nhiều lượt liên tiếp) không đổi tổng, phân bổ từng hạng mục, "Đã phân bổ" và các mục con cũ theo GET /budget,
// ở mọi trạng thái dữ liệu (chưa từng lưu, đã lưu, thiếu hạng mục mẫu, tổng lưu lệch hồ sơ, hồ sơ chưa có tổng); hạng mục mới do chat tạo có phân bổ 0; mỗi lượt thêm đúng một mục con.
// Offline: back thật (worker.fetch + R2 giả), AI giả. Repo back: --back/TOHONG_BACK_REPO, rồi ../tohong-back. Thoát 0 = đạt, 1 = vi phạm.
import { world, actionBlock, addItem, sumAlloc, itemsNamed, done } from "./lib/t314_harness.mjs";
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const raw = (total_tr, cats) => ({ total_tr, guests: 200, mung_tr: 0, updated_at: null, categories: cats });
const cat = (id, name, allocated_tr, items = []) => ({ id, name, pct: 0, priority: null, allocated_tr, items });
const STATES = [
  ["chưa từng lưu", { noBudget: true }, null],
  ["đã lưu, đang vượt", {}, (W) => W.putBudget((c) => { c.find((x) => x.id === "decor").allocated_tr += 141; })],
  ["thiếu hạng mục mẫu", { noBudget: true }, (W) => W.rawBudget(raw(400, [cat("venue", "Tiệc cưới", 200, [{ id: "vendor_a", name: "Sảnh A", amt: 180, status: "confirmed", vendor: true }]), cat("reserve", "Dự phòng phát sinh", 24)]))],
  ["tổng lưu lệch hồ sơ", { noBudget: true }, (W) => W.rawBudget(raw(500, [cat("venue", "Tiệc cưới", 333), cat("photography", "Chụp ảnh + quay phim", 77, [{ id: "i1", name: "Album", amt: 3 }])]))],
  ["hồ sơ chưa có tổng", { budget: null, noBudget: true }, null],
];
// Chuỗi lượt: hạng mục mẫu, hạng mục mẫu khác, hạng mục mới, rồi thêm lần nữa vào hạng mục mới đó.
const ADDS = [["Chụp ảnh", "INV-I một", 25], ["Tiệc cưới", "INV-I hai", 7.5], ["Tiền lì xì", "INV-I ba", 4], ["Tiền lì xì", "INV-I bốn", 2]];
for (const [label, opts, setup] of STATES) {
  const W = await world(opts);
  if (setup) await setup(W);
  const a0 = await W.getBudget();
  let a = a0;
  for (const [catName, name, amt] of ADDS) {
    await W.chat(`Thêm ${name} ${amt} triệu`, actionBlock(addItem(catName, name, amt)));
    const b = await W.getBudget();
    ok(a.total_tr === b.total_tr, `${label}, ${name}: tổng ${a.total_tr} -> ${b.total_tr}`);
    ok(sumAlloc(a) === sumAlloc(b), `${label}, ${name}: Đã phân bổ ${sumAlloc(a)} -> ${sumAlloc(b)}`);
    for (const c of a.categories) {
      const d = b.categories.find((x) => x.id === c.id);
      ok(d && d.allocated_tr === c.allocated_tr, `${label}, ${name}: hạng mục ${c.id} ${c.allocated_tr} -> ${d?.allocated_tr}`);
      for (const it of c.items || []) ok((d?.items || []).some((x) => x.id === it.id && x.amt === it.amt && x.status === it.status), `${label}, ${name}: khoản cũ ${it.id} bị đổi/mất`);
    }
    for (const d of b.categories) if (!a.categories.some((c) => c.id === d.id)) ok(Number(d.allocated_tr || 0) === 0, `${label}, ${name}: hạng mục mới ${d.name} có phân bổ ${d.allocated_tr}`);
    const f = itemsNamed(b, name);
    ok(f.length === 1 && f[0].amt === amt, `${label}, ${name}: phải có đúng một khoản ${amt}tr (thấy ${f.length})`);
    a = b;
  }
  ok(a0.total_tr === a.total_tr && sumAlloc(a0) === sumAlloc(a), `${label}: sau ${ADDS.length} lượt, tổng/Đã phân bổ trôi`);
}
done(fails);
