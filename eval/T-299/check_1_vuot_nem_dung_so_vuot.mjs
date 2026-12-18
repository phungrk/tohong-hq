// T-299 eval tầng 1, tiêu chí 1: khi ngân sách vượt, system prompt gửi provider nêu đúng số vượt và có dòng "Lưu ý:" về vượt; bất kể nội dung tin nhắn hay context front.
// Ca UAT NL-29: tổng 300tr, đã phân bổ 397tr -> "Vượt 97tr". Cộng ca vượt 1,5tr (số lẻ) để bắt làm tròn nguyên.
// Chạy: node eval/T-299/check_1_vuot_nem_dung_so_vuot.mjs [--back <tohong-back>]. In PASS hoặc FAIL <lý do>.
import { world, budgetBlock, done } from "./lib299.mjs";
const fails = [];
const cases = [
  { ten: "vượt 97tr (UAT)", extra: 97, want: "Vượt 97tr", msgs: ["Ngân sách của mình đang thế nào?", "Chụp ảnh nên chọn gói nào?", "chào em"] },
  { ten: "vượt 1,5tr", extra: 1.5, want: "Vượt 1,5tr", msgs: ["Ngân sách của mình đang thế nào?"] },
];
for (const c of cases) {
  const W = await world({ budget: 300 });
  // đẩy tổng đã phân bổ lên 300 + extra bằng cách tăng hạng mục tự đặt (đường PUT như màn Ngân sách)
  const d0 = await W.getBudget();
  const base = d0.categories.reduce((s, x) => s + (Number(x.allocated_tr) || 0), 0);
  await W.putBudget((cats) => cats.push({ id: "c1700000000001", name: "Hạng mục thêm", pct: 0, priority: null, allocated_tr: 300 + c.extra - base, items: [] }));
  const b = await W.getBudget();
  const sum = b.categories.reduce((s, x) => s + (Number(x.allocated_tr) || 0), 0);
  if (Math.abs(sum - (300 + c.extra)) > 1e-9 || Number(b.total_tr) !== 300) { fails.push(`${c.ten}: dựng sai thế giới (tổng ${b.total_tr}, đã phân bổ ${sum})`); continue; }
  for (const m of c.msgs) {
    const r = await W.chat(m);
    const k = budgetBlock(r.system);
    if (!k) { fails.push(`${c.ten}, tin "${m}": prompt không có khối "## Ngân sách hiện tại"`); continue; }
    if (k.status !== c.want) fails.push(`${c.ten}, tin "${m}": Trạng thái "${k.status}", cần "${c.want}"`);
    if (!k.note || !/vượt/i.test(k.note)) fails.push(`${c.ten}, tin "${m}": thiếu dòng "Lưu ý:" nhắc ngân sách đang vượt`);
    else if (!k.note.includes(c.want.replace("Vượt ", ""))) fails.push(`${c.ten}, tin "${m}": dòng Lưu ý không nêu số vượt ${c.want.replace("Vượt ", "")}`);
  }
}
done(fails, "ngân sách vượt: prompt nêu đúng số vượt + dòng Lưu ý");
