// Nguồn: T-314 (spec products/T-314-khoan-them-qua-chat-la-du-kien.md v1, Hành vi 1; UAT3 TC-AI-06). Rút bởi spec-critic khi spec qua Spec Gate 2026-12-22.
// Vùng: planner/back/chat. Chờ merge PR T-314 (tohong-back, ADR-028): trên main hiện tại nó ĐỎ. Chief of Staff đưa file này cùng lib/t314_harness.mjs, lib/t314_ui.cjs
// vào eval/invariants/planner/back/chat/ (số tạm inv-T314-h, Chief đặt số thật) sau merge, khi nó xanh trên main.
// Bất biến INV-H: không hành động nào cặp đôi nhờ AI làm trong chat (thêm khoản ngân sách — kể cả khi AI gửi kèm status/vendor/vendor_status, kể cả câu "đã đặt cọc rồi",
// kể cả tên khoản là tên vendor, ở hạng mục thường lẫn Nhà hàng —, thêm khách, thêm việc, cập nhật trạng thái khách) làm tăng "Đã chốt vendor" trên tab Ngân sách
// hay số hạng mục đã chốt ở Trang chủ, và không khoản nào do chat thêm mang nhãn "đang xem"/"Đã chốt". Chỉ nút chốt vendor tạo khoản đã chốt.
// Offline: back thật (worker.fetch + R2 giả), AI giả theo kịch bản, màn Ngân sách thật (vite + playwright). Repo: --back/TOHONG_BACK_REPO, --front/TOHONG_FRONT_REPO.
import { createRequire } from "node:module";
import { world, FRONT, actionBlock, addItem, itemsNamed, done } from "./lib/t314_harness.mjs";
const UI = createRequire(import.meta.url)("./lib/t314_ui.cjs");
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const daChot = (t) => { const m = /Đã chốt(?: vendor)?\s*\n?\s*([\d,]+)\s*tr/i.exec(t); return m ? m[1] : null; };
const muc = (t) => (/Mục con\n([\s\S]*?)Thêm mục con/i.exec(t) || [])[1] ?? "(không thấy khối Mục con)";

const TURNS = [
  ["Thêm gói chụp pre-wedding 25 triệu", addItem("Chụp ảnh", "Gói chụp pre-wedding", 25), "photography"],
  ["Thêm Studio Calla 18 triệu, đã đặt cọc rồi", addItem("Chụp ảnh", "Studio Calla", 18, { status: "confirmed", vendor: true, vendor_status: "confirmed" }), "photography"],
  ["Thêm phụ phí rượu 12 triệu vào tiệc", addItem("Tiệc cưới", "Phụ phí rượu", 12, { status: "confirmed", vendor: true }), "venue"],
  ["Thêm áo dài 9 triệu, chốt luôn", addItem("Trang phục", "Áo dài", 9, { vendor_status: "confirmed" }), null],
  ["Thêm khách Lan", { type: "add_guest", name: "Lan INV-H", side: "trai", count: 1 }, null],
  ["Lan đi nhé", { type: "update_guest_status", name: "Lan INV-H", status: "yes" }, null],
  ["Thêm việc đặt xe hoa", { type: "add_checklist_task", text: "Đặt xe hoa", phase: "Chuẩn bị" }, null],
];

await UI.run(FRONT(), async (browser, base) => {
  const see = async (W, hash, wait) => {
    const h = await UI.open(browser, base, W, { hash });
    const t = await UI.waitText(h.page, wait, 9000);
    if (t) await h.page.waitForTimeout(1500);
    const text = t ? await UI.text(h.page) : "";
    await h.ctx.close();
    return text;
  };
  for (const [label, preset] of [["đã chốt 68tr ở trang trí", 68], ["chưa chốt gì", 0]]) {
    const W = await world();
    if (preset) await W.putBudget((cats) => cats.find((c) => c.id === "decor").items.push({ id: "vendor_v1", name: "Hoa Lá", amt: preset, status: "confirmed", vendor: true }));
    const want = preset ? String(preset) : null;
    ok(daChot(await see(W, "ngan-sach", /Đã phân bổ/i)) === want, `${label}: trước khi chat, Đã chốt khác ${want} (dựng ca hỏng)`);
    const s0 = (await W.getSummary()).vendors.confirmed;
    let prev = s0;
    for (const [msg, act] of TURNS) {
      await W.chat(msg, "Dạ em làm rồi ạ. " + actionBlock(act));
      if (act.type === "add_budget_item") ok(itemsNamed(await W.getBudget(), act.name).length === 1, `${label}: "${msg}" phải thêm đúng một khoản (dựng ca hỏng)`);
      const now = (await W.getSummary()).vendors.confirmed;
      ok(now === prev, `${label}: lượt "${msg}" làm Trang chủ đổi số hạng mục đã chốt ${prev} -> ${now}`);
      prev = now;
    }
    ok(prev === s0, `${label}: sau các lượt chat, Trang chủ ${s0} -> ${prev} hạng mục đã chốt`);
    const tab = await see(W, "ngan-sach", /Đã phân bổ/i);
    ok(daChot(tab) === want, `${label}: sau các lượt chat, Đã chốt vendor = ${daChot(tab)}, phải ${want ?? "không có"}`);
    for (const id of ["photography", "venue"]) {
      const page = await see(W, `ngan-sach/${id}`, /Mục con/i);
      ok(!/đang xem|đã chốt|tính theo số bàn/i.test(muc(page)), `${label}: khoản chat ở ${id} mang nhãn vendor`);
    }
  }
});
done(fails);
