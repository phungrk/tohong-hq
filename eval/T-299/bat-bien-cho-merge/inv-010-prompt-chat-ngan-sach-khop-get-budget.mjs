// Nguồn: T-299 (spec products/T-299-ai-doc-dung-so-trang-thai-ngan-sach.md, tiêu chí 1-3). Đề xuất bởi product; spec-critic rút vào bể khi spec qua Spec Gate.
// Vùng: planner/back/chat. Chờ merge PR T-299 (tohong-back); trên main hiện tại nó đỏ. Chief of Staff đưa file này và lib/ vào eval/invariants/planner/back/chat/ sau merge.
// Bất biến INV-F: ở MỌI trạng thái dữ liệu ngân sách, khối "## Ngân sách hiện tại" trong system prompt chat (thứ gửi provider LLM) có tổng, đã phân bổ, trạng thái (Cân đối / Còn Xtr / Vượt Xtr / Chưa đặt mục tiêu),
// từng hạng mục và từng mục con bằng đúng GET /budget cùng lúc (khuôn fmtTr); khi vượt có dòng "Lưu ý:" nêu số vượt. Offline, repo back: --back, TOHONG_BACK_REPO, ../tohong-back.
import { world, budgetBlock, expectFromTab, fmtTr, done } from "./lib/lib299.mjs";
const fails = [];
const tr = (x) => `${fmtTr(x)}tr`;
async function so(ten, W) {
  const b = await W.getBudget();
  const e = expectFromTab(b);
  const r = await W.chat("Chụp ảnh mình đang để bao nhiêu?");
  const k = budgetBlock(r.system);
  if (!k) { fails.push(`${ten}: prompt không có khối "## Ngân sách hiện tại"`); return; }
  if (k.total !== e.total) fails.push(`${ten}: Tổng "${k.total}" khác tab "${e.total}"`);
  if (k.allocated !== e.allocated) fails.push(`${ten}: Đã phân bổ "${k.allocated}" khác tab "${e.allocated}"`);
  if (k.status !== e.status) fails.push(`${ten}: Trạng thái "${k.status}" khác tab "${e.status}"`);
  if (k.cats.length !== b.categories.length) fails.push(`${ten}: ${k.cats.length} hạng mục trong prompt, tab có ${b.categories.length}`);
  b.categories.forEach((c, i) => {
    const p = k.cats[i];
    if (!p) return;
    if (p.name !== c.name || p.amt !== tr(c.allocated_tr)) fails.push(`${ten}: hạng mục #${i + 1} prompt "${p.name}: ${p.amt}" tab "${c.name}: ${tr(c.allocated_tr)}"`);
    const items = c.items || [];
    if (p.items.length !== items.length) fails.push(`${ten}: "${c.name}" ${p.items.length} mục con trong prompt, tab có ${items.length}`);
    items.forEach((it, j) => { const q = p.items[j]; if (q && (q.name !== it.name || q.amt !== tr(it.amt))) fails.push(`${ten}: mục con "${c.name}" #${j + 1} prompt "${q.name}: ${q.amt}" tab "${it.name}: ${tr(it.amt)}"`); });
  });
}
// (a) đã lưu bình thường
await so("đã lưu bình thường", await world({ budget: 300 }));
// (b) chưa từng lưu: tab hiện bảng mặc định theo tổng hồ sơ
await so("chưa từng lưu", await world({ budget: 300, noBudget: true }));
// (c) thiếu Dự phòng trong bản lưu (tab bù lại)
{ const W = await world({ budget: 300 }); const d = await W.getBudget(); await W.rawBudget({ ...d, categories: d.categories.filter((c) => c.id !== "reserve").map(({ estimated_tr, variance_tr, state, ...c }) => c) }); await so("thiếu Dự phòng", W); }
// (d) tổng lưu 300, hồ sơ 500: tab co theo hồ sơ
{ const W = await world({ budget: 300 }); const d = await W.getBudget(); await W.rawBudget({ ...d, categories: d.categories.map(({ estimated_tr, variance_tr, state, ...c }) => c) }); await W.call("PATCH", `/api/couples/${W.cid}`, { budget: 500 }); await W.rawBudget({ ...d, total_tr: 300, categories: d.categories.map(({ estimated_tr, variance_tr, state, ...c }) => c) }); await so("tổng lưu lệch hồ sơ", W); }
// (e) hạng mục tự đặt, mục con số lẻ, mục con đã chốt vendor, hạng mục phân bổ 0
{
  const W = await world({ budget: 300 });
  await W.putBudget((cats) => {
    const ph = cats.find((c) => c.id === "photography");
    ph.items.push({ id: "i1", name: "Gói chụp", amt: 10.5 }, { id: "i2", name: "Studio Mây", amt: 20, status: "confirmed", vendor: true });
    cats.push({ id: "c1700000000001", name: "Hoa tay cô dâu", pct: 0, priority: null, allocated_tr: 3.4, items: [{ id: "i3", name: "Hoa cầm tay", amt: 1.15 }] },
      { id: "c1700000000002", name: "Quà cảm ơn", pct: 0, priority: null, allocated_tr: 0, items: [] });
  });
  await so("hạng mục tự đặt + mục con số lẻ", W);
}
done(fails, "số trong prompt = GET /budget ở 5 trạng thái dữ liệu");
