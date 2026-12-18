// TC5 (ACTION còn nguyên): khối <<<ACTION_START>>>{json}<<<ACTION_END>>> model trả vẫn thành đúng MỘT sự kiện `action` (thực thi thật: thêm khách), chữ hiện không còn marker,
// kể cả băm phần chữ trước hành động 1/3/7 ký tự (khối ACTION giữ nguyên một đoạn: marker ACTION_END bị băm đôi giữa hai đoạn là lỗi có sẵn của makeActionFilter, ngoài phạm vi T-298), kể cả khi cùng câu trả lời có khối kỹ thuật (rào ```json) đứng trước. Bộ lọc chữ kỹ thuật không được làm hỏng JSON của hành động.
import { chat, leaks, norm, check, done, MESSAGES, split, JSON_PROFILE } from "./lib.mjs";
const fails = [];
const ACT = '<<<ACTION_START>>>\n{"type":"add_guest","name":"Khách T298","side":"trai","count":2}\n<<<ACTION_END>>>';
const TXT = "Mình đã thêm khách rồi nhé!";
for (const [vname, pre] of [["chỉ hành động", ""], ["sau khối ```json kỹ thuật", "```json\n" + JSON_PROFILE + "\n```\n"]]) {
  for (const n of [0, 1, 3, 7]) {
    const input = `${pre}${TXT}\n${ACT}`;
    const r = await chat({ message: "Thêm khách Khách T298 bên nhà trai 2 suất", reply: () => (n ? [...split(`${pre}${TXT}\n`, n), ACT] : [input]), env: { DEBUG_MATCHING: undefined } });
    const acts = r.events.filter((e) => e.name === "action");
    const okAct = acts.length === 1 && JSON.stringify(acts[0].data).includes("Khách T298");
    check(fails, okAct, `${vname}, đoạn ${n || "nguyên"}: ${acts.length} sự kiện action${okAct ? ", đúng payload" : ": " + JSON.stringify(acts.map((a) => a.data)).slice(0, 100)}`);
    check(fails, norm(r.visible) === TXT && !/ACTION_(START|END)/.test(r.raw.replace(/event: action[\s\S]*?\n\n/g, "")) && leaks(r.visible).length === 0, `${vname}, đoạn ${n || "nguyên"}: chữ hiện = "${norm(r.visible).slice(0, 50)}"`);
  }
}
done(fails);
