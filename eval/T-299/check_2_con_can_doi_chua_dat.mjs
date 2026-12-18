// T-299 eval tầng 1, tiêu chí 2: ba trạng thái còn lại. Còn Xtr / Cân đối / Chưa đặt mục tiêu đúng chữ tab; không có dòng "Lưu ý:" (không nói vượt khi không vượt).
// Chạy: node eval/T-299/check_2_con_can_doi_chua_dat.mjs [--back <tohong-back>]. In PASS hoặc FAIL <lý do>.
import { world, budgetBlock, done } from "./lib299.mjs";
const fails = [];
const tong = async (W) => (await W.getBudget()).categories.reduce((s, x) => s + (Number(x.allocated_tr) || 0), 0);
const cases = [
  { ten: "còn 18tr", budget: 300, adj: async (W) => { await W.putBudget((cats) => { const r = cats.find((c) => c.id === "reserve"); r.allocated_tr -= 18; }); }, want: "Còn 18tr", total: "300tr", alloc: "282tr" },
  { ten: "cân đối", budget: 300, adj: async () => {}, want: "Cân đối", total: "300tr", alloc: "300tr" },
  { ten: "chưa đặt tổng", budget: null, noBudget: true, adj: async () => {}, want: "Chưa đặt mục tiêu", total: "chưa đặt", alloc: "0tr" },
];
for (const c of cases) {
  const W = await world({ budget: c.budget, noBudget: c.noBudget });
  await c.adj(W);
  if (c.want === "Cân đối" && (await tong(W)) !== 300) { fails.push(`${c.ten}: dựng sai thế giới (đã phân bổ ${await tong(W)})`); continue; }
  const r = await W.chat("Ngân sách của mình đang thế nào?");
  const k = budgetBlock(r.system);
  if (!k) { fails.push(`${c.ten}: prompt không có khối "## Ngân sách hiện tại"`); continue; }
  if (k.status !== c.want) fails.push(`${c.ten}: Trạng thái "${k.status}", cần "${c.want}"`);
  if (k.total !== c.total) fails.push(`${c.ten}: Tổng ngân sách "${k.total}", cần "${c.total}"`);
  if (k.allocated !== c.alloc) fails.push(`${c.ten}: Đã phân bổ "${k.allocated}", cần "${c.alloc}"`);
  if (k.note) fails.push(`${c.ten}: có dòng "Lưu ý:" dù không vượt ("${k.note}")`);
}
done(fails, "còn / cân đối / chưa đặt: đúng chữ tab, không Lưu ý");
