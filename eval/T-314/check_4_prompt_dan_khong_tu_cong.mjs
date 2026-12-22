// T-314 tiêu chí 4: mọi lượt chat, prompt dặn AI khoản thêm là dự kiến, không làm đổi số tổng, không tự cộng.
import { world, done } from "./lib314.mjs";
const fails = [];
const W = await world();
for (const [msg, context] of [["Thêm gói chụp pre-wedding 25 triệu", undefined], ["Xin chào", undefined], ["Tình hình ngân sách?", { module: "budget", data_status: "available", categories: [] }]]) {
  const r = await W.chat(msg, "Dạ.", { context });
  const lines = r.system.split("\n").filter((l) => l.startsWith("- Thêm khoản ngân sách:"));
  if (lines.length !== 1) { fails.push(`"${msg}": cần đúng một dòng "- Thêm khoản ngân sách:", thấy ${lines.length}`); continue; }
  const l = lines[0].toLowerCase();
  for (const w of ["dự kiến", "đã chốt", "đã phân bổ", "không đổi", "không tự cộng"]) if (!l.includes(w)) fails.push(`"${msg}": dòng dặn thiếu "${w}"`);
}
done(fails);
