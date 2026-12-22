// T-324 adv-02 (adversary): biên luồng chữ quanh câu báo (H4, H5, H6) mà eval tầng 1 chưa chạm.
// Khoảng trắng trước chữ đầu tiên rồi đứt; khoảng trắng đầu lời AI phải giữ nguyên; chỉ khoảng trắng + action;
// action đến trước chữ; hai câu báo rồi đứt sau chữ. Dòng số T-314 có hay chưa có đều đạt (như check_2).
import { chat, check, done, N_AREA, nStyle } from "../T-313/lib.mjs";
const Q7 = "Gợi ý studio chụp ảnh ở Q7 dưới 20 triệu";
const TAB = /^Tab Ngân sách: [^\n]*$/;
{ // đứt khi AI mới gửi khoảng trắng: coi như lỗi trước chữ đầu tiên
  const r = await chat({ message: Q7, parts: ["\n", "  "], cut: true, trial: true });
  check(!r.visible.includes("Lưu ý:") && !r.stored.includes("Lưu ý:"), `chỉ khoảng trắng rồi đứt: không câu báo (${JSON.stringify(r.visible)})`);
  check(r.trialUsed === 1, `chỉ khoảng trắng rồi đứt: không tính lượt (used=${r.trialUsed})`);
  check(r.events.some((e) => e.name === "error"), "chỉ khoảng trắng rồi đứt: có sự kiện error");
}
{ // khoảng trắng đầu lời AI giữ đúng từng ký tự, câu báo vẫn đứng đầu
  const r = await chat({ message: Q7, parts: ["\n", " ", "Dạ em", " gợi ý."] });
  const want = `${N_AREA}\n\n\n Dạ em gợi ý.`;
  check(r.visible === want && r.stored === want, `khoảng trắng đầu lời AI: ${JSON.stringify(r.visible.slice(-30))}`);
}
const action = `<<<ACTION_START>>>\n${JSON.stringify({ type: "add_budget_item", category_name: "Chụp ảnh", name: "Gói chụp", amount_tr: 25 })}\n<<<ACTION_END>>>`;
const GOP = "Đặt gói chụp ảnh ở Q7 25 triệu";
for (const [name, parts] of [["chỉ action", [action]], ["khoảng trắng + action", ["  \n", action, "\n"]]]) {
  const r = await chat({ message: GOP, parts });
  check(r.events.some((e) => e.name === "action" && e.data?.success === true), `${name}: tiền đề thêm khoản thành công`);
  for (const [w, s] of [["hiện", r.visible], ["lưu", r.stored]])
    check(!s.includes("Lưu ý:") && (s.trim() === "" || TAB.test(s.trim())), `${name}, chữ ${w}: không câu báo, chỉ có thể có dòng số (${JSON.stringify(s)})`);
}
{ // action đến trước chữ AI: câu báo vẫn đứng trước lời AI, dòng số (nếu có) ở cuối
  const text = "Dạ em đã thêm khoản này.";
  const r = await chat({ message: GOP, parts: [action, "\n", text] });
  check(r.events.some((e) => e.name === "action" && e.data?.success === true), "action trước chữ: tiền đề thêm khoản thành công");
  for (const [w, s] of [["hiện", r.visible], ["lưu", r.stored]]) {
    const m = s.startsWith(`${N_AREA}\n\n`) ? s.slice(N_AREA.length + 2) : null;
    const ok = m !== null && m.startsWith(`\n${text}`) && (m === `\n${text}` || TAB.test(m.slice(`\n${text}`.length).replace(/^\n+/, "")));
    check(ok && s.split("Lưu ý:").length === 2, `action trước chữ, chữ ${w}: câu báo, lời AI, dòng số (${JSON.stringify(s)})`);
  }
}
{ // hai câu báo, đứt sau chữ AI: cả hai đứng trước chữ đã hiện, đúng thứ tự
  const r = await chat({ message: "Gợi ý studio chụp ảnh phong cách tạp chí ở quận 7 dưới 20 triệu", parts: ["Chào anh chị.\n"], cut: true });
  const want = `${N_AREA}\n\n${nStyle("tạp chí")}\n\nChào anh chị.\n`;
  check(r.visible === want, `hai câu báo rồi đứt: ${JSON.stringify(r.visible)}`);
  check(r.events.some((e) => e.name === "error"), "hai câu báo rồi đứt: có sự kiện error");
}
done();
