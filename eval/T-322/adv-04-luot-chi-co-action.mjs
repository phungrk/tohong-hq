// T-322 adv-04 (tầng 3): lượt AI chỉ gửi khối action, không chữ -> chữ nhận và chữ lưu đúng bằng dòng số (không dòng trống thừa ở đầu);
// AI kết chữ bằng xuống dòng -> có dòng trống trước dòng số (không viết lại chữ AI đã gửi, nên không đòi cắt "\n" thừa của AI);
// lượt sau cùng hội thoại: lịch sử gửi LLM không mang dòng số cũ, vẫn mang chữ AI cũ.
import { world, actionBlock, addItem, tabLine, done } from "../T-314/lib314.mjs";
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const W = await world();
let r = await W.chat("Thêm gói chụp 25 triệu", actionBlock(addItem("Chụp ảnh", "Chỉ action", 25)));
let line = tabLine(await W.getBudget());
ok(r.text === line, `chỉ action: chữ nhận ${JSON.stringify(r.text)} khác ${JSON.stringify(line)}`);
ok(r.saved.trim() === line, `chỉ action: chữ lưu ${JSON.stringify(r.saved)}`);
for (const tail of ["", "\n", "\n\n", "\n\n\n"]) {
  r = await W.chat("Thêm makeup 6 triệu", "Dạ em thêm rồi." + tail + actionBlock(addItem("Makeup", "Đuôi" + tail.length, 6)));
  line = tabLine(await W.getBudget());
  ok(r.text.endsWith("\n\n" + line) && r.text.startsWith("Dạ em thêm rồi."), `đuôi ${tail.length} xuống dòng: ${JSON.stringify(r.text.slice(0, 40))}`);
}
const convId = r.events.find((e) => e.ev === "conversation")?.data?.id;
ok(!!convId, "không thấy id hội thoại (dựng ca hỏng)");
const n = W.sent.length;
const res = await W.call("POST", `/api/couples/${W.cid}/chat`, { message: "Cảm ơn em", conversationId: convId });
await res.res.text();
const body = (() => { try { return JSON.parse(W.sent[n] || "{}"); } catch { return {}; } })();
const hist = JSON.stringify(body.contents ?? []);
ok(hist.includes("Dạ em thêm rồi."), "lịch sử gửi LLM mất chữ AI cũ (dựng ca hỏng)");
ok(!hist.includes("Tab Ngân sách: Đã phân bổ"), "lịch sử gửi LLM còn dòng số của server");
done(fails);
