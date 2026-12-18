// Nguồn: adversary Code Gate T-305 (spec T-298 Hành vi 3; T-225 định nghĩa "đã trả nội dung"). Eval gốc: eval/T-305/adv-01-dut-giua-dong-khong-hoan-luot.mjs.
// Vùng: planner/back/chat. Xanh trên tohong-back main 74e7a2e.
// Bất biến: khi luồng LLM đứt giữa chừng sau khi đã có chữ tư vấn (kể cả chữ chưa xuống dòng), mọi sự kiện `chunk` mang chữ đó tới cặp đôi
// TRƯỚC sự kiện `error` (front thay bong bóng bằng lời báo lỗi khi nhận error; chunk sau error bị nối vào lời báo lỗi),
// và lượt dùng thử KHÔNG được hoàn (đã trả nội dung). Bộ đệm nào giữ chữ trong luồng chat cũng phải xả trước khi gửi error / quyết hoàn lượt.
// Offline: fetch giả, khoá giả, kho R2 giả. Repo back: TOHONG_BACK_REPO, rồi ../tohong-back cạnh gốc HQ. Thoát 0 = đạt, 1 = vi phạm.
import { chat, check, done } from "./lib/t305_harness.mjs";
const fails = [];
const CASES = {
  "một dòng chưa xuống dòng": ["Chào anh chị, ngân sách 300 triệu ", "cho 200 khách thì phần tiệc nên"],
  "dòng đủ + dòng dở": ["Chào anh chị.\n", "Phần tiệc nên chiếm khoảng"],
};
for (const [name, parts] of Object.entries(CASES)) {
  const r = await chat({ parts, cut: true, trial: true });
  const iErr = r.events.findIndex((e) => e.name === "error");
  const lastChunk = r.events.map((e) => e.name).lastIndexOf("chunk");
  check(fails, r.visible.includes(parts.at(-1)), `${name}: chữ tư vấn đến trước khi đứt có hiện`);
  check(fails, iErr !== -1 && lastChunk < iErr, `${name}: mọi chunk chữ đến TRƯỚC sự kiện error (chunk cuối #${lastChunk}, error #${iErr})`);
  check(fails, r.trialUsed === 2, `${name}: đã trả nội dung nên không hoàn lượt (trial_messages_used = ${r.trialUsed}, mong đợi 2)`);
}
done(fails);
