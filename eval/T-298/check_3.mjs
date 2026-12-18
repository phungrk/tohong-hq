// TC3 (luồng bị cắt giữa chừng): luồng LLM đứt (lỗi mạng giữa luồng) ở MỌI điểm (bước 5 ký tự) bên trong khối kỹ thuật dở dang.
// Phần cặp đôi thấy và phần lưu: không chứa mảnh kỹ thuật nào theo leaks(), và với khối rào/JSON dở thì đúng bằng lời tư vấn trước đó (khối dở bỏ trọn, R4).
// Kèm: đứt trước khi có chữ nào. Thông báo lỗi thân thiện do T-223/T-225 giữ nguyên (không soi ở đây ngoài việc không có chữ kỹ thuật).
import { chat, leaks, norm, check, done, MESSAGES, CLEAN, LEAK_BLOCK, JSON_PROFILE } from "./lib.mjs";
const fails = [];
const sources = {
  "khối debug rào trống": { text: CLEAN + "\n" + LEAK_BLOCK, exact: true },
  "rào ```json hồ sơ": { text: CLEAN + "\n```json\n" + JSON_PROFILE + "\n```\n", exact: true },
  "hồ sơ JSON trần": { text: CLEAN + "\n" + JSON_PROFILE + "\n", exact: true },
  "dòng nhãn agent": { text: CLEAN + "\nBUDGET-AGENT: ngân sách\n", exact: false },
};
for (const [sname, { text, exact }] of Object.entries(sources)) {
  let bad = 0, first = "", n = 0;
  for (let at = CLEAN.length + 1; at <= text.length; at += 5) {
    n++;
    const r = await chat({ message: MESSAGES.ghep, reply: () => ({ parts: [text.slice(0, at)], cut: true }) });
    const l = [...leaks(r.visible), ...leaks(r.stored)];
    const v = norm(r.visible), s = norm(r.stored);
    const okShape = exact ? v === norm(CLEAN) && (s === "" || s === norm(CLEAN)) : v.startsWith(norm(CLEAN));
    if (l.length || !okShape) { bad++; first ||= `cắt ở ${at}: ${l.length ? [...new Set(l)].join("; ") : `chữ hiện "${v.slice(0, 70)}"`}`; }
  }
  check(fails, bad === 0, `${sname}: ${bad === 0 ? `${n} điểm cắt đều sạch` : bad + "/" + n + " điểm cắt sai, vd " + first}`);
}
{
  const r = await chat({ message: MESSAGES.ghep, reply: () => ({ parts: [], cut: true }) });
  const l = leaks(r.visible + "\n" + r.wire);
  check(fails, l.length === 0, `đứt trước khi có chữ: ${l.length ? "LỘ " + l.join("; ") : "sạch"}`);
}
done(fails);
