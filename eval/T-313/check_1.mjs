// Tiêu chí 1: mọi lượt chat, prompt cấm gán quận/huyện cho vendor; danh sách ứng viên không tự mang quận người hỏi.
import { chat, candidates, check, done, UAT, PLAIN, RULE_AREA } from "./lib.mjs";
for (const m of [UAT, PLAIN, "Ngân sách đang phân bổ ra sao?", "Studio nào ở quận 7?", "xin chào"]) {
  const r = await chat({ message: m });
  check(r.system.split("\n").includes(RULE_AREA), `"${m}": prompt có dòng quy tắc vị trí`);
}
const c = candidates((await chat({ message: UAT })).system);
check(c.length > 0, "câu UAT có ứng viên (tiền đề)");
const lines = c.flatMap((x) => x.lines);
check(!lines.some((l) => /q\.?\s?7|quận|huyện/i.test(l)), "dòng dữ liệu của ứng viên không nêu quận/huyện nào");
done();
