// T-304 eval đối kháng (tầng 3), điều 5 spec T-299: "không thêm lần đọc budget.json ngoài lần readBudgetDoc đã có ở mỗi lượt".
// Đếm số lần R2 get/head key budget.json trong MỘT lượt chat (tin ngân sách, tin vendor có ghép, tin có context module budget). Mong đợi: đúng 1.
// Chạy: node eval/T-304/adv-02-so-lan-doc-budget-json.mjs [--back <tohong-back>]. In PASS / FAIL.
import { world, done } from "../T-299/lib299.mjs";
const fails = [];
const W = await world({ budget: 300 });
const key = `data/couples/${W.cid}/budget.json`;
const ctx = { module: "budget", data_status: "available", total_tr: 913.7, guests: 200, mung_tr: 0, categories: [{ name: "Nhà hàng", amt: 641.9, locked: false, committed_items: [] }] };
for (const [ten, msg, c] of [["tin ngân sách", "Ngân sách còn bao nhiêu?", undefined], ["tin vendor", "Tìm giúp nhà hàng 200 khách ở TP.HCM", undefined], ["context budget", "Tóm tắt giúp mình", ctx]]) {
  const i = W.bucket.reads.length;
  const r = await W.chat(msg, c);
  if (r.status !== 200) { fails.push(`${ten}: HTTP ${r.status}`); continue; }
  const n = W.bucket.reads.slice(i).filter((k) => k === key).length;
  if (n !== 1) fails.push(`${ten}: ${n} lần đọc budget.json trong một lượt (mong 1)`);
}
done(fails, "mỗi lượt chat đọc budget.json đúng 1 lần");
