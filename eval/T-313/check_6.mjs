// Tiêu chí 6: hệ thống không làm dính hay mất chữ: chữ hiện/lưu = (câu báo, nếu có) + đúng từng ký tự lời AI, với mọi cách cắt đoạn.
import { chat, check, done, UAT, PLAIN, N_AREA } from "./lib.mjs";
const AI = "Bên em có các concept Hàn Quốc nhẹ nhàng.\nAnh chị xem các  concept này nhé, các concept ngoại cảnh ạ.";
const split = (s, n) => { const o = []; for (let i = 0; i < s.length; i += n) o.push(s.slice(i, i + n)); return o; };
const CUTS = { "nguyên khối": [AI], "từng ký tự": split(AI, 1), "đoạn 3": split(AI, 3), "tách từng từ, khoảng trắng riêng": AI.split(/(\s)/).filter(Boolean) };
for (const [kind, message, prefix] of [["lượt có câu báo", UAT, `${N_AREA}\n\n`], ["lượt không câu báo", PLAIN, ""]]) {
  for (const [name, parts] of Object.entries(CUTS)) {
    const r = await chat({ message, parts });
    check(r.visible === prefix + AI && r.stored === prefix + AI, `${kind}, ${name}: đúng từng ký tự (thấy ${JSON.stringify(r.visible.slice(0, 80))})`);
  }
}
done();
