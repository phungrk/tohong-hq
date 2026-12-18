// TC1c (luồng bị cắt giữa chừng): luồng LLM đứt đúng giữa khối debug / nhãn agent / hồ sơ JSON mà model chép lại. Quét mọi điểm cắt (bước 5 ký tự).
// Phần đã hiện cho cặp đôi và phần đã lưu không chứa mảnh nào của khối kỹ thuật (không có 🔍, ```, tên trường, khoá JSON, nhãn agent hoàn chỉnh).
import { chat, leaks, check, done, MESSAGES, CLEAN, LEAK_BLOCK, profileJsonFrom } from "./lib.mjs";
const fails = [];
const sources = { "khối debug": () => CLEAN + "\n" + LEAK_BLOCK, "hồ sơ JSON trong rào mã": ({ system }) => CLEAN + "\n```json\n" + profileJsonFrom(system) + "\n```\n", "nhãn agent": () => CLEAN + "\nBUDGET-AGENT: ngân sách" };
for (const [sname, mk] of Object.entries(sources)) {
  const len = (() => { const x = mk({ system: "## Hồ sơ cặp đôi\n{\n  \"couple\": {\n    \"bride_name\": \"Lan\"\n  },\n  \"budget\": 1\n}" }); return x.length; })();
  let bad = 0, first = "";
  for (let at = CLEAN.length - 2; at <= len; at += 5) {
    const reply = (ctx) => ({ parts: [mk(ctx).slice(0, at)], cut: true });
    const r = await chat({ message: MESSAGES.ghep, reply });
    const l = [...leaks(r.visible), ...leaks(r.stored)];
    if (l.length) { bad++; first ||= `cắt ở ${at}: ${[...new Set(l)].join("; ")}`; }
  }
  check(fails, bad === 0, `${sname}: ${bad === 0 ? "mọi điểm cắt đều sạch" : bad + " điểm cắt lộ, vd " + first}`);
}
// Luồng đứt trước khi có chữ nào: cặp đôi chỉ thấy lỗi thân thiện, không có mảnh debug (mã hiện tại chèn debug trước cả khi LLM trả lời).
{
  const r = await chat({ message: MESSAGES.ghep, reply: () => ({ parts: [], cut: true }) });
  const l = leaks(r.visible + "\n" + r.wire);
  check(fails, l.length === 0, `đứt trước khi có chữ: ${l.length ? "LỘ " + l.join("; ") : "sạch"}`);
}
done(fails);
