// Tiêu chí 4: gu nêu trong câu hỏi chỉ THAY gu hồ sơ cho lượt đó. Danh sách ứng viên (tên, thứ tự, mọi dòng) giống hệt
// lượt không nêu gu của cặp đôi có hồ sơ đúng gu đó; không chia nhóm, không xếp lại kiểu khác; hồ sơ không bị ghi.
import { chat, candidates, check, done, UAT, PLAIN } from "./lib.mjs";
const list = (r) => JSON.stringify(candidates(r.system).map((c) => [c.name, c.lines]));
const CASES = [
  // [câu hỏi nêu gu, gu hồ sơ đang có, gu mong đợi]
  [UAT, "rustic", ["korean"]],
  ["Gợi ý studio chụp ảnh phong cách Hàn Quốc dưới 20 triệu", "luxury", ["korean"]],
  ["Gợi ý studio chụp ảnh mộc mạc kiểu đó, dưới 20 triệu", "luxury", ["rustic"]],
  ["Gợi ý studio chụp ảnh phong cách nhẹ nhàng hoặc tối giản dưới 20 triệu", "luxury", ["soft", "minimalist"]],
  ["Gợi ý studio chụp ảnh style korean, tối giản dưới 20 triệu", "rustic", ["korean", "minimalist"]],
];
let changed = 0;
for (const [message, had, want] of CASES) {
  const got = await chat({ message, style: had });
  const ref = list(await chat({ message: PLAIN, style: want }));
  const old = list(await chat({ message: PLAIN, style: had }));
  if (ref !== old) changed++;
  check(candidates(got.system).length === 5, `"${message}": đủ 5 ứng viên`);
  check(list(got) === ref, `"${message}" (hồ sơ ${had}): danh sách giống hệt hồ sơ gu ${want.join("+")}`);
  check(got.profileUnchanged, `"${message}": hồ sơ không bị ghi`);
}
check(changed >= 3, `tiền đề: đổi gu làm danh sách đổi ở ít nhất 3 ca (${changed})`);
done();
