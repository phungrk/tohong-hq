// T-273 tiêu chí 1: giá có số lẻ (triệu) trong dòng "Giá:" của prompt chat giữ đúng một chữ số thập phân, dấu phẩy, cho MỌI hạng mục.
// Ca: khung makeup mới 1,5-5 (T-271), giá legacy lẻ 1,7 và 16,6, lẻ ở cận trên, số thập phân thứ hai làm tròn tới 1 chữ số (4,26 -> 4,3; 4,24 -> 4,2), và mốc 0,05 làm tròn lên.
import { block, giaLine, done } from "./lib273.mjs";
const CATS = ["makeup", "photo", "venue", "mc", "bridal", "decor", "band", "flowers", "vendor"];
const CASES = [
  [[1.5, 5], "1,5-5tr"], [[1.7, 3], "1,7-3tr"], [[3, 16.6], "3-16,6tr"], [[1.7, 16.6], "1,7-16,6tr"],
  [[2.5, 7.5], "2,5-7,5tr"], [[4.26, 9.04], "4,3-9tr"], [[4.24, 8.96], "4,2-9tr"],
  // mốc 0,05 (nửa lên, khớp thẻ front fmtTr T-187): 4,35->4,4; 7,85->7,9; 3,55->3,6; 2,95->3,0 in "3"; 1,15->1,2; 0,05->0,1; 0,04->"0"
  [[4.35, 7.85], "4,4-7,9tr"], [[3.55, 9.62], "3,6-9,6tr"], [[2.95, 3.65], "3-3,7tr"], [[1.15, 16.65], "1,2-16,7tr"], [[0.05, 5], "0,1-5tr"], [[0.04, 5], "0-5tr"],
];
const fails = [];
for (const cat of CATS) for (const [p, want] of CASES) {
  const venue = cat === "venue";   // venue có nguồn giá: hậu tố "/bàn"
  const got = giaLine(block(cat, p, venue ? { basis: "verified" } : {}));
  const expect = venue ? want + "/bàn" : want;
  if (got !== expect) fails.push(`${cat} ${p.join("-")}: muốn "${expect}" nhận "${got}"`);
}
done(fails);
