// T-314 tiêu chí 3: lượt có thêm khoản kết thúc bằng đúng một dòng số lấy từ tab Ngân sách (dù AI tự nói số sai); lượt khác không có dòng đó.
import { world, actionBlock, addItem, tabLine, done } from "./lib314.mjs";
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const count = (s) => s.split("Tab Ngân sách:").length - 1;
const last = (s) => s.trim().split("\n").pop().trim();
const WRONG = "Em đã thêm, tổng giờ là 566tr, vượt 166tr. ";
const setSum = (target) => (W) => W.putBudget((cats) => { const s = cats.reduce((x, c) => x + c.allocated_tr, 0); cats.find((c) => c.id === "venue").allocated_tr += target - s; });
const cases = [
  ["vượt (ca UAT 541/400)", {}, setSum(541), "Vượt 141tr"],
  ["còn", {}, setSum(382), "Còn 18tr"],
  ["cân đối", {}, setSum(400), "Cân đối"],
  ["chưa từng lưu", { noBudget: true }, null, "Cân đối"],
  ["chưa đặt mục tiêu", { budget: null }, null, "Chưa đặt mục tiêu"],
];
for (const [label, opts, setup, st] of cases) {
  const W = await world(opts);
  if (setup) await setup(W);
  const r = await W.chat("Thêm gói chụp 25 triệu", WRONG + actionBlock(addItem("Chụp ảnh", "Gói chụp", 25)));
  const line = tabLine(await W.getBudget());
  ok(line.includes(st), `${label}: dựng ca hỏng (${line})`);
  ok(count(r.text) === 1 && last(r.text) === line, `${label}: chữ nhận phải kết bằng "${line}", thấy "${last(r.text)}"`);
  ok(count(r.saved) === 1 && last(r.saved) === line, `${label}: chữ lưu trong hội thoại thiếu dòng số`);
}
{ // hai khoản trong một lượt: một dòng
  const W = await world();
  const r = await W.chat("Thêm hai khoản", "Dạ. " + actionBlock(addItem("Chụp ảnh", "Một", 5)) + actionBlock(addItem("Makeup", "Hai", 6)));
  ok(count(r.text) === 1 && last(r.text) === tabLine(await W.getBudget()), "hai khoản một lượt: phải đúng một dòng số ở cuối");
}
{ // không thêm khoản / thêm hỏng / luồng đứt: không có dòng
  const W = await world();
  let r = await W.chat("Ngân sách thế nào?", "Dạ đang ổn.");
  ok(count(r.text) === 0, "lượt hỏi thường không được có dòng số");
  r = await W.chat("Thêm khách Lan", "Dạ. " + actionBlock({ type: "add_guest", name: "Lan", side: "trai" }));
  ok(count(r.text) === 0, "lượt thêm khách không được có dòng số");
  r = await W.chat("Thêm gói chụp 25 triệu", "Dạ em thêm. " + actionBlock(addItem("Chụp ảnh", "Đứt", 25)), { cut: true });
  ok(r.events.some((e) => e.ev === "error"), "ca luồng đứt: không thấy sự kiện lỗi (dựng ca hỏng)");
  ok(count(r.text) === 0, "lượt kết thúc bằng lỗi không được có dòng số");
  await W.rawBudget({ total_tr: 400, categories: {} });
  r = await W.chat("Thêm gói chụp 25 triệu", "Dạ. " + actionBlock(addItem("Chụp ảnh", "Hỏng", 25)));
  ok(!r.events.some((e) => e.ev === "action" && e.data?.success === true), "ca thêm hỏng: action lại thành công (dựng ca hỏng)");
  ok(count(r.text) === 0, "thêm khoản không thành công thì không có dòng số");
}
done(fails);
