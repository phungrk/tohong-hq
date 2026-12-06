// T-273 tiêu chí 2: giá số nguyên giữ nguyên dạng cũ, không thêm ",0" hay ".0"; không dùng dấu chấm thập phân; hậu tố "/bàn" của venue có nguồn giá giữ nguyên.
import { block, giaLine, done } from "./lib273.mjs";
const CATS = ["makeup", "photo", "venue", "mc", "bridal"];
const CASES = [[[6, 8], "6-8tr"], [[20, 25], "20-25tr"], [[4, 15], "4-15tr"], [[1, 5], "1-5tr"], [[10, 10], "10-10tr"], [[100, 120], "100-120tr"]];
const fails = [];
for (const cat of CATS) for (const [p, want] of CASES) {
  const got = giaLine(block(cat, p));
  if (got !== want) fails.push(`${cat} ${p.join("-")}: muốn "${want}" nhận "${got}"`);
  if (/[.,]0\b/.test(got) || /\d\.\d/.test(got)) fails.push(`${cat} ${p.join("-")}: có ',0' hoặc dấu chấm thập phân: "${got}"`);
}
for (const [p, want] of [[[3, 4], "3-4tr/bàn"], [[10, 12], "10-12tr/bàn"]]) {
  const got = giaLine(block("venue", p, { basis: "verified" }));
  if (got !== want) fails.push(`venue có nguồn giá ${p.join("-")}: muốn "${want}" nhận "${got}"`);
}
done(fails);
