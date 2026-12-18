// Nguồn: adversary Code Gate T-305 v2 (eval gốc eval/T-305/adv-05-dut-giua-marker-action.mjs). Vùng planner/back/chat; xanh trên tohong-back main 74e7a2e.
// Bất biến: luồng chat đứt khi đang in marker ACTION (tiền tố hoặc khối chưa đóng) thì không mảnh marker/payload nào vào chữ hiện hay chữ lưu.
// Chi tiết: Spec T-298 Hành vi 6: "chữ hiện không còn marker"; Hành vi 3: luồng đứt, lời tư vấn trước đó giữ.
// Input phá: luồng ĐỨT ngay khi model đang in marker hành động (tiền tố "<<<ACTION_ST" chưa đủ) hoặc giữa khối ACTION chưa đóng.
// makeActionFilter giữ tiền tố marker trong bộ đệm; khi luồng đứt, bộ đệm đó không được thành chữ hiện / chữ lưu.
// Mong đợi: chữ hiện và chữ lưu = đúng lời tư vấn trước marker; không mảnh "<<<" nào; không có sự kiện action.
import { chat, split, check, done } from "./lib/t305_harness.mjs";
const fails = [];
const ADVICE = "Mình thêm khách cho anh chị nhé.\n";
const CASES = {
  "đứt giữa tiền tố marker": ADVICE + "<<<ACTION_ST",
  "đứt giữa khối ACTION chưa đóng": ADVICE + "<<<ACTION_START>>>{\"type\":\"add_guest\",\"name\":\"Cô Ba\"",
};
for (const [name, text] of Object.entries(CASES)) {
  for (const n of [0, 3]) {
    const r = await chat({ parts: n ? split(text, n) : [text], cut: true });
    for (const [w, s] of [["hiện", r.visible], ["lưu", r.stored]]) check(fails, s === ADVICE, `${name}, đoạn ${n}, chữ ${w}: đúng lời tư vấn, không mảnh marker (${JSON.stringify(s)})`);
    check(fails, !r.events.some((e) => e.name === "action"), `${name}, đoạn ${n}: không có sự kiện action`);
  }
}
done(fails);
