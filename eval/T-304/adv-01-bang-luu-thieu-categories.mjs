// T-304 eval đối kháng (tầng 3), điều 1 spec T-299: "Danh sách hạng mục, tổng... trong khối bằng đúng GET /budget ... ở mọi trạng thái dữ liệu".
// Input phá: budget.json đã lưu nhưng thiếu khoá `categories` (bảng hỏng / bản cũ), hồ sơ có và không có `budget`.
// GET /budget vẫn trả bảng (bù hạng mục mẫu theo total_tr đã lưu); khối chat phải nói đúng cùng số đó.
// Chạy: node eval/T-304/adv-01-bang-luu-thieu-categories.mjs [--back <tohong-back>]. In PASS / FAIL.
import { world, budgetBlock, expectFromTab, fmtTr, done } from "../T-299/lib299.mjs";
const fails = [];
async function so(ten, W) {
  const b = await W.getBudget();
  if (!b || !Array.isArray(b.categories)) { fails.push(`${ten}: GET /budget không trả bảng (${JSON.stringify(b)?.slice(0, 80)})`); return; }
  const e = expectFromTab(b);
  const k = budgetBlock((await W.chat("Ngân sách tụi mình còn bao nhiêu?")).system);
  if (!k) { fails.push(`${ten}: không có khối`); return; }
  if (k.total !== e.total) fails.push(`${ten}: Tổng "${k.total}" khác tab "${e.total}"`);
  if (k.allocated !== e.allocated) fails.push(`${ten}: Đã phân bổ "${k.allocated}" khác tab "${e.allocated}"`);
  if (k.status !== e.status) fails.push(`${ten}: Trạng thái "${k.status}" khác tab "${e.status}"`);
  const a = k.cats.map((c) => `${c.name}:${c.amt}`).join("|"), t = b.categories.map((c) => `${c.name}:${fmtTr(c.allocated_tr)}tr`).join("|");
  if (a !== t) fails.push(`${ten}: hạng mục prompt [${a.slice(0, 60)}…] khác tab [${t.slice(0, 60)}…]`);
}
// (a) hồ sơ không có budget, bảng lưu {total_tr: 400} không có categories
{ const W = await world({ budget: null, noBudget: true }); await W.rawBudget({ total_tr: 400, guests: 150, mung_tr: 0 }); await so("hồ sơ rỗng + bảng thiếu categories", W); }
// (b) hồ sơ 300, bảng lưu {total_tr: 400} không có categories
{ const W = await world({ budget: 300, noBudget: true }); await W.rawBudget({ total_tr: 400, guests: 150, mung_tr: 0 }); await so("hồ sơ 300 + bảng thiếu categories", W); }
// (c) hồ sơ không có budget, categories: null
{ const W = await world({ budget: null, noBudget: true }); await W.rawBudget({ total_tr: 250, categories: null }); await so("hồ sơ rỗng + categories null", W); }
done(fails, "bảng lưu thiếu categories: khối chat = GET /budget");
