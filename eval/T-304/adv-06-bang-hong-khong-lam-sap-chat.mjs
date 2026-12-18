// T-304 eval đối kháng (tầng 3), spec T-299 "Hành vi": MỌI lượt chat có đúng một khối "## Ngân sách hiện tại"; điều 5-6: chỉ thêm khối, không đổi luồng chat.
// Input phá: budget.json hỏng dạng — `categories` là object, chuỗi, hoặc mảng có phần tử null. Trên main, chat vẫn trả lời (bảng hỏng = như không có bảng, T-169 H2.5).
// Mong đợi: lượt chat HTTP 200, provider được gọi, system prompt có đúng một khối "## Ngân sách hiện tại". (Không ép số trong khối: GET /budget lỗi ở các ca này, spec không định số.)
// Chạy: node eval/T-304/adv-06-bang-hong-khong-lam-sap-chat.mjs [--back <tohong-back>]. In PASS / FAIL.
import { world, done } from "../T-299/lib299.mjs";
const fails = [];
for (const [ten, doc] of [["categories là object", { total_tr: 300, categories: {} }], ["categories là chuỗi", { total_tr: 300, categories: "abc" }], ["categories có phần tử null", { total_tr: 300, categories: [null] }]]) {
  const W = await world({ budget: 300, noBudget: true });
  await W.rawBudget(doc);
  const r = await W.chat("Ngân sách tụi mình sao rồi?");
  if (r.status !== 200) { fails.push(`${ten}: chat HTTP ${r.status}`); continue; }
  if (!r.bodies.length) { fails.push(`${ten}: không gọi provider`); continue; }
  const n = (r.system.match(/(^|\n)## Ngân sách hiện tại\n/g) || []).length;
  if (n !== 1) fails.push(`${ten}: ${n} khối "## Ngân sách hiện tại"`);
}
done(fails, "bảng lưu hỏng dạng không làm sập lượt chat");
