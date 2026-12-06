// T-272 đối kháng 04 (adversary): phía cặp đôi (tohong-front) hiện khung makeup mới có số lẻ đúng định dạng T-187.
// Đầu vào: priceMin 1.5, priceMax 5 (khung estimate_default makeup mới) qua src/ui/priceText.js và src/journey.js của TOHONG_FRONT_REPO (mặc định ../tohong-front cạnh tohong-hq).
// Mong đợi: fmtTr(1.5) = "1,5"; priceText(1.5, 5) = "1,5tr–5tr"; priceText(1.5, 5, false, true) = "1,5tr–5tr"; rangeTr(1.5, 5) = "1,5–5tr";
// priceBand makeup với ngân sách 1,5 / 3 / 6 tr lần lượt within / within / below (không lỗi làm tròn ở biên); confirmedAmount = 3,25 (không làm tròn ở bước này).
import { existsSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
let d = dirname(fileURLToPath(import.meta.url));
while (d !== dirname(d) && !existsSync(join(d, 'scripts', 'gate.py'))) d = dirname(d);
const F = [process.env.TOHONG_FRONT_REPO, join(d, '..', 'tohong-front')].find((p) => p && existsSync(join(p, 'src', 'ui', 'priceText.js')));
if (!F) { console.log('FAIL không thấy tohong-front (đặt TOHONG_FRONT_REPO)'); process.exit(1); }
const pt = await import(pathToFileURL(resolve(F, 'src/ui/priceText.js')).href);
const bad = [];
const eq = (name, got, exp) => { if (got !== exp) bad.push(`${name}: ${JSON.stringify(got)} != ${JSON.stringify(exp)}`); };
eq('fmtTr(1.5)', pt.fmtTr(1.5), '1,5');
eq('priceText(1.5,5)', pt.priceText(1.5, 5), '1,5tr–5tr');
eq('priceText(1.5,5,range)', pt.priceText(1.5, 5, false, true), '1,5tr–5tr');
eq('rangeTr(1.5,5)', pt.rangeTr(1.5, 5), '1,5–5tr');
let j = null;
try { j = await import(pathToFileURL(resolve(F, 'src/journey.js')).href); } catch (e) { bad.push('import journey.js lỗi: ' + e.message); }
if (j) {
  const v = { priceTotal: 1.5, price: 1.5, priceMax: 5 };
  eq('priceBand 1.5', j.priceBand({ catId: 'makeup', vendor: v, allocatedTr: 1.5 }), 'within');
  eq('priceBand 3', j.priceBand({ catId: 'makeup', vendor: v, allocatedTr: 3 }), 'within');
  eq('priceBand 6', j.priceBand({ catId: 'makeup', vendor: v, allocatedTr: 6 }), 'below');
  eq('confirmedAmount', j.confirmedAmount('makeup', v, 200), 3.25);
}
if (bad.length) { console.log('FAIL ' + bad.join('; ')); process.exit(1); }
console.log('PASS front hiện 1,5–5 đúng định dạng, nhóm giá đúng ở biên');
