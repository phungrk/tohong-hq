// T-273 tiêu chí 3: dòng "Theo số bàn: ≈ <giá tối đa>tr/bàn × <n> bàn" (venue có nguồn giá, biết số khách) dùng cùng định dạng: một chữ số thập phân, dấu phẩy, số nguyên không ",0".
// 200 khách = 20 bàn (GUESTS_PER_TABLE hiện hành); số bàn không phải đối tượng kiểm, chỉ kiểm phần giá.
import { block, banLine, done } from "./lib273.mjs";
const fails = [];
for (const [max, want] of [[12.5, "12,5"], [3.9, "3,9"], [4, "4"], [16.6, "16,6"], [7.85, "7,9"], [3.55, "3,6"], [20, "20"]]) {
  const l = banLine(block("venue", [2, max], { basis: "verified" }));
  const m = l.match(/^   Theo số bàn: ≈ (\S+)tr\/bàn × \d+ bàn$/);
  if (!m) fails.push(`max ${max}: không thấy dòng 'Theo số bàn' đúng khuôn: "${l}"`);
  else if (m[1] !== want) fails.push(`max ${max}: muốn "${want}tr/bàn" nhận "${m[1]}tr/bàn"`);
}
done(fails);
