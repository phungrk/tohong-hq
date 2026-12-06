// T-273 tiêu chí 1: giá có số lẻ (triệu) trong dòng "Giá:" của prompt chat giữ đúng một chữ số thập phân, dấu phẩy, cho MỌI hạng mục.
// Ca: khung makeup mới 1,5-5 (T-271), giá legacy lẻ 1,7 và 16,6, lẻ ở cận trên, số thập phân thứ hai làm tròn tới 1 chữ số (4,26 -> 4,3; 4,24 -> 4,2).
import { block, giaLine, done } from "./lib273.mjs";
const CATS = ["makeup", "photo", "venue", "mc", "bridal", "decor", "band", "flowers", "vendor"];
const CASES = [
  [[1.5, 5], "1,5-5tr"], [[1.7, 3], "1,7-3tr"], [[3, 16.6], "3-16,6tr"], [[1.7, 16.6], "1,7-16,6tr"],
  [[2.5, 7.5], "2,5-7,5tr"], [[4.26, 9.04], "4,3-9tr"], [[4.24, 8.96], "4,2-9tr"],
];
const fails = [];
for (const cat of CATS) for (const [p, want] of CASES) {
  const venue = cat === "venue";   // venue có nguồn giá: hậu tố "/bàn"
  const got = giaLine(block(cat, p, venue ? { basis: "verified" } : {}));
  const expect = venue ? want + "/bàn" : want;
  if (got !== expect) fails.push(`${cat} ${p.join("-")}: muốn "${expect}" nhận "${got}"`);
}
done(fails);
