// T-273 tiêu chí 6: lời AI = thẻ. Với mọi giá từ 0 tới 400 tr bước 0,05 tr (gồm mọi mốc nửa), số trong dòng "Giá:" và dòng "Theo số bàn" của prompt chat
// bằng đúng chuỗi fmtTr của thẻ front (tohong-front src/ui/priceText.js, T-187). Nguồn so: file front thật nếu thấy (TOHONG_FRONT_REPO, rồi ../tohong-front); không thấy thì
// dùng bản sao công thức fmtTr (làm tròn Math.round(|x|*10)/10 trên số triệu, dấu phẩy, bỏ ",0", 0 thì "0") và in kèm ghi chú.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { block, giaLine, banLine, done } from "./lib273.mjs";
let HQ = path.dirname(fileURLToPath(import.meta.url));
while (HQ !== path.dirname(HQ) && !fs.existsSync(path.join(HQ, "scripts", "gate.py"))) HQ = path.dirname(HQ);
const fp = [process.env.TOHONG_FRONT_REPO, path.join(HQ, "..", "tohong-front")].filter(Boolean).map((p) => path.join(path.resolve(p), "src", "ui", "priceText.js")).find((p) => fs.existsSync(p));
let fmtTr, src;
if (fp) { fmtTr = (await import(pathToFileURL(fp).href)).fmtTr; src = "hàm front thật"; }
else { fmtTr = (x) => { const r = Math.round(Math.abs(Number(x)) * 10) / 10; return r === 0 ? "0" : String(r).replace(".", ","); }; src = "bản sao công thức (không thấy tohong-front)"; }
const fails = []; let n = 0;
for (let k = 1; k <= 8000; k++) {
  const x = k / 20;   // 0,05 .. 400
  const want = fmtTr(x);
  const g = giaLine(block("makeup", [x, x + 1]));
  const gm = g.match(/^(\S+)-(\S+)tr$/);
  if (!gm || gm[1] !== want || gm[2] !== fmtTr(x + 1)) fails.push(`Giá ${x}-${x + 1}: thẻ "${want}-${fmtTr(x + 1)}tr" prompt "${g}"`);
  if (k % 7 === 0) {
    const b = banLine(block("venue", [1, x], { basis: "verified" })).match(/≈ (\S+)tr\/bàn/);
    if (!b || b[1] !== want) fails.push(`Theo số bàn max ${x}: thẻ "${want}" prompt "${b?.[1]}"`);
  }
  n++;
}
if (fails.length) { fails.push("(so với " + src + ")"); }
else console.log(`(${n} giá, so với ${src})`);
done(fails);
