// Adversary T-305 adv-01. Spec T-298 Hành vi 3: "Khi luồng đứt giữa chừng ... lời tư vấn đến trước đó giữ; thông báo lỗi thân thiện
// và việc hoàn lượt giữ như T-223/T-225" (T-225: "đã trả nội dung" = có chữ AI không phải khoảng trắng → KHÔNG hoàn lượt).
// Input phá: luồng đứt giữa một DÒNG tư vấn (chưa có "\n"), trường hợp thường gặp nhất với Gemini.
// Mong đợi: chữ tư vấn đã đến hiện ra, được lưu, TRƯỚC sự kiện error; lượt dùng thử KHÔNG được hoàn (giống trước T-298).
import { chat, check, done } from "./lib-adv.mjs";
const fails = [];
const CASES = {
  "một dòng chưa xuống dòng": ["Chào anh chị, ngân sách 300 triệu ", "cho 200 khách thì phần tiệc nên"],
  "dòng đủ + dòng dở": ["Chào anh chị.\n", "Phần tiệc nên chiếm khoảng"],
};
for (const [name, parts] of Object.entries(CASES)) {
  const r = await chat({ parts, cut: true, trial: true });
  const iErr = r.events.findIndex((e) => e.name === "error");
  const lastChunk = r.events.map((e) => e.name).lastIndexOf("chunk");
  check(fails, r.visible.includes(parts.at(-1)), `${name}: chữ tư vấn đến trước khi đứt có hiện (${JSON.stringify(r.visible.slice(0, 60))})`);
  check(fails, iErr !== -1 && lastChunk < iErr, `${name}: mọi chunk chữ đến TRƯỚC sự kiện error (chunk cuối #${lastChunk}, error #${iErr})`);
  check(fails, r.trialUsed === 2, `${name}: đã trả nội dung nên không hoàn lượt (trial_messages_used = ${r.trialUsed}, mong đợi 2)`);
}
done(fails);
