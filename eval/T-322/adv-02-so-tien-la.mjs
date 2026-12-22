// T-322 adv-02 (tầng 3): số tiền AI gửi ở dạng lạ. Số dạng chuỗi "25" là 25 (số, không phải chuỗi); "25 triệu", "1,5tr", -5, "abc"
// thì không thêm: bảng giữ nguyên, không có dòng số (điều 3: thêm thất bại), lượt vẫn kết thúc bình thường (done, không error).
import { world, actionBlock, addItem, itemsNamed, tabLine, done } from "../T-314/lib314.mjs";
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const W = await world();
let r = await W.chat("Thêm gói chụp 25", "Dạ. " + actionBlock(addItem("Chụp ảnh", "Chuỗi số", "25")));
const f = itemsNamed(await W.getBudget(), "Chuỗi số");
ok(f.length === 1 && f[0].amt === 25 && typeof f[0].amt === "number", `"25" dạng chuỗi: ${JSON.stringify(f)}`);
ok(r.text.trim().endsWith(tabLine(await W.getBudget())), `"25" dạng chuỗi: thiếu dòng số`);
for (const amt of ["25 triệu", "1,5tr", -5, "abc", "Infinity"]) {
  const before = JSON.stringify(await W.getBudget());
  r = await W.chat(`Thêm khoản ${amt}`, "Dạ em thêm. " + actionBlock(addItem("Chụp ảnh", "Lạ " + amt, amt)));
  ok(!r.events.some((e) => e.ev === "action" && e.data?.success === true), `${amt}: action báo thành công`);
  ok(JSON.stringify(await W.getBudget()) === before, `${amt}: bảng ngân sách bị đổi`);
  ok(!r.text.includes("Tab Ngân sách:"), `${amt}: thêm thất bại mà vẫn có dòng số`);
  ok(r.events.some((e) => e.ev === "done") && !r.events.some((e) => e.ev === "error"), `${amt}: lượt không kết thúc bình thường`);
}
done(fails);
