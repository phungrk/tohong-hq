// Tiêu chí 2: lượt ghép có nêu quận/huyện -> câu trả lời mở đầu bằng đúng một câu báo, dù LLM nói gì. Không nêu -> không có câu báo.
import { chat, check, done, N_AREA } from "./lib.mjs";
const AI = "Calla Wedding ở quận 7 nhé anh chị.";
const q = (where) => `Gợi ý studio chụp ảnh ${where} dưới 20 triệu`;
const YES = ["ở Q7", "ở q.7", "ở Q 12", "ở quận 7", "ở Quận Bảy", "quan 7", "ở quận Phú Nhuận", "ở huyện Nhà Bè", "gần Thủ Đức", "ở Gò Vấp", "khu Bình Thạnh", "ở Phú Nhuận", "ở Tân Bình", "ở Tân Phú", "ở Bình Tân", "ở Bình Chánh", "ở Hóc Môn", "ở Củ Chi", "ở Cần Giờ", "ở Nhà Bè"];
const NO = ["", "ở TP.HCM", "ở Sài Gòn", "gói Q13", "có Q&A", "gồm quần áo"];
for (const w of YES) {
  const r = await chat({ message: q(w), parts: [AI] });
  const want = `${N_AREA}\n\n${AI}`;
  check(r.visible === want && r.stored === want, `"${w}": chữ hiện và chữ lưu = câu báo + lời AI (${JSON.stringify(r.visible.slice(0, 60))})`);
}
for (const w of NO) {
  const r = await chat({ message: q(w), parts: [AI] });
  check(r.visible === AI && r.stored === AI, `"${w || "(không nêu nơi)"}": không thêm câu báo`);
}
{ // không phải lượt ghép: không thêm
  const r = await chat({ message: "Ngân sách cho tiệc ở quận 7 ra sao?", parts: [AI] });
  check(r.visible === AI, "lượt không tìm vendor: không thêm câu báo");
}
{ // luồng đứt trước khi AI có chữ: không câu báo, không tính lượt
  const r = await chat({ message: q("ở Q7"), parts: [], cut: true, trial: true });
  check(r.visible === "" && !r.stored.includes(N_AREA) && r.trialUsed === 1, `đứt trước chữ AI: không câu báo, không tính lượt (used=${r.trialUsed})`);
  check(r.events.some((e) => e.name === "error"), "đứt trước chữ AI: có sự kiện error");
}
{ // đứt sau khi AI đã có chữ: câu báo đã đứng trước chữ đó
  const r = await chat({ message: q("ở Q7"), parts: ["Chào anh chị.\n"], cut: true });
  check(r.visible === `${N_AREA}\n\nChào anh chị.\n`, "đứt sau chữ AI: câu báo đứng trước chữ đã hiện");
}
// Lượt vừa tìm vendor theo quận vừa thêm khoản. Dòng số là của T-314: có (khi T-314 đã vào code) hoặc chưa có đều đạt.
const action = `<<<ACTION_START>>>\n${JSON.stringify({ type: "add_budget_item", category_name: "Chụp ảnh", name: "Gói chụp", amount_tr: 25 })}\n<<<ACTION_END>>>`;
const gop = async (text) => {
  const r = await chat({ message: "Đặt gói chụp ảnh ở Q7 25 triệu", parts: [text + action] });
  check(r.events.some((e) => e.name === "action" && e.data?.success === true), "tiền đề: lượt gộp có thêm khoản thành công");
  return r;
};
const TAB = "(Tab Ngân sách: [^\\n]*)?";
{
  const text = "Dạ em thêm khoản này. ";
  const r = await gop(text);
  for (const [w, s] of [["hiện", r.visible], ["lưu", r.stored]]) {
    const head = `${N_AREA}\n\n${text}`;
    check(s.startsWith(head) && new RegExp(`^\\s*${TAB}\\s*$`).test(s.slice(head.length)), `lượt gộp, chữ ${w}: câu báo, lời AI, dòng số (nếu có) ở cuối (${JSON.stringify(s)})`);
  }
}
{ // AI chỉ trả khối action, không có chữ: không câu báo; nhiều nhất là dòng số của T-314
  const r = await gop("");
  for (const [w, s] of [["hiện", r.visible], ["lưu", r.stored]]) check(new RegExp(`^\\s*${TAB}\\s*$`).test(s), `chỉ có action, chữ ${w}: không câu báo (${JSON.stringify(s)})`);
}
done();
