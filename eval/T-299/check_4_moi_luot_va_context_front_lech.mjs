// T-299 eval tầng 1, tiêu chí 4: khối ngân sách có ở MỌI lượt chat (tin không nhắc ngân sách, không có context, context của màn khác, context ngân sách), và số ngân sách do front gửi
// (total_tr, categories[].amt, allocated_tr, mung_tr) không bao giờ vào prompt, nên không thể lệch với GET /budget. Dựng khối ngân sách không ghi dữ liệu (R2 giữ nguyên).
// Chạy: node eval/T-299/check_4_moi_luot_va_context_front_lech.mjs [--back <tohong-back>]. In PASS hoặc FAIL <lý do>.
import { world, budgetBlock, expectFromTab, done } from "./lib299.mjs";
const fails = [];
const W = await world({ budget: 300 });
await W.putBudget((cats) => cats.push({ id: "c1700000000001", name: "Hạng mục thêm", pct: 0, priority: null, allocated_tr: 97, items: [] }));
const e = expectFromTab(await W.getBudget());
// số "lạ" front gửi, không trùng số thật nào (tổng 300, đã phân bổ 397, vượt 97)
const FAKE = { module: "budget", data_status: "available", total_tr: 913.7, mung_tr: 641.9, guests: 200,
  categories: [{ name: "Chụp ảnh", amt: 771.3, allocated_tr: 552.6, locked: false, committed_items: [{ name: "Studio Mây", amt: 20, vendor_status: "confirmed" }] }] };
const luot = [
  ["tin không nhắc ngân sách, không context", "Chào em, mình cưới tháng ba.", undefined],
  ["tin về khách, context khách mời", "Mời thêm họ hàng được không?", { module: "guests", data_status: "empty", capacity: null, summary: {}, pending_guests: [] }],
  ["tin về ngân sách, context ngân sách lệch số", "Ngân sách đang phân bổ ra sao?", FAKE],
  ["tin về vendor, context ngân sách lệch số", "Chụp ảnh nên chọn gói nào?", FAKE],
];
const putsTruoc = JSON.stringify([...W.bucket.data.entries()]);
for (const [ten, msg, ctx] of luot) {
  const r = await W.chat(msg, ctx);
  const k = budgetBlock(r.system);
  if (!k) { fails.push(`${ten}: prompt không có khối "## Ngân sách hiện tại"`); continue; }
  if (k.total !== e.total || k.allocated !== e.allocated || k.status !== e.status) fails.push(`${ten}: khối ngân sách "${k.total} / ${k.allocated} / ${k.status}" khác tab "${e.total} / ${e.allocated} / ${e.status}"`);
  for (const s of ["913,7", "913.7", "641,9", "641.9", "771,3", "771.3", "552,6", "552.6"]) if (r.system.includes(s)) fails.push(`${ten}: số do front gửi (${s}) lọt vào prompt, có thể lệch với tab`);
}
// R2 chỉ có thể đổi do chính lượt chat ghi hội thoại/ghi nhớ; budget.json (và hồ sơ) không được đổi
const key = `data/couples/${W.cid}/budget.json`;
const bAfter = W.bucket.data.get(key);
const bBefore = new Map(JSON.parse(putsTruoc)).get(key);
if (bAfter !== bBefore) fails.push("lượt chat làm đổi budget.json (dựng khối ngân sách phải chỉ đọc)");
const pKey = `data/couples/${W.cid}/profile.yaml`;
if (W.bucket.data.get(pKey) !== new Map(JSON.parse(putsTruoc)).get(pKey)) fails.push("lượt chat làm đổi hồ sơ (dựng khối ngân sách phải chỉ đọc)");
done(fails, "khối ngân sách có ở mọi lượt, số front lệch không vào prompt, không ghi dữ liệu");
