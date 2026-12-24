#!/usr/bin/env node
// T-333 tầng 3 (adversary): điều 1.9 ở biên, đo trên code thật của back (computeMatches, trường noFit.minPriceEstimated mà front dùng).
// "(ước tính)" sau {m}tr khi MỌI vendor có đầu thấp bằng m đều là giá đoán; m xét MỌI vendor back có thể trả (không chỉ trang đang trả).
// Dùng: node eval/T-333/adv-02-gia-thap-nhat-bien.mjs --back <tohong-back>   (PASS / FAIL <lý do>; 2 = không chạy được)
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const a = process.argv.slice(2); const i = a.indexOf('--back');
const BACK = (i >= 0 ? a[i + 1] : null) || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
let computeMatches; try { ({ computeMatches } = await import(pathToFileURL(path.join(BACK, 'lib/vendorMatcher.js')).href)); } catch (e) { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); }
const fails = [];
const v = (id, priceMin, priceMax, extra = {}) => ({ id, name: id, category: 'transport', city: 'HCMC', isVerified: true, rating: 4.5, reviewCount: 10, styles: [], priceMin, priceMax, ...extra });
const EST = { price_basis: 'estimate_category' }, DEF = { price_basis: 'estimate_default' }, SOLID = { price_basis: 'source_verified' };
const run = (pool, budget, opts = {}, profile = {}) => computeMatches({ city: 'HCMC', budgetByCategory: { [pool[0].category]: budget }, ...profile }, { category: pool[0].category, pool, ...opts });
function want(name, res, est, m) {
  const nf = res.noFit; if (!nf) { fails.push(`${name}: phải có noFit`); return; }
  if (m != null && Math.round(nf.minPriceTr * 1e6) !== Math.round(m * 1e6)) fails.push(`${name}: minPriceTr ${nf.minPriceTr}, phải ${m}`);
  if (nf.minPriceEstimated !== est) fails.push(`${name}: minPriceEstimated ${nf.minPriceEstimated}, phải ${est}`);
}
// a) bằng nhau chỉ do sai số số thực: 0.1+0.2 (giá đoán) và 0.3 (có nguồn) là CÙNG đầu thấp -> không phải mọi nơi bằng m đều là giá đoán
want('bằng nhau do sai số', run([v('e', 0.1 + 0.2, 5, EST), v('s', 0.3, 6, SOLID)], 0.1), false, 0.3);
// b) rẻ nhất là giá đoán, nơi có nguồn đắt hơn, nằm NGOÀI trang đang trả (limit 1, xếp sau)
want('rẻ nhất giá đoán, trang 1 nơi khác', run([v('s', 4, 8, { ...SOLID, rating: 5, reviewCount: 500 }), v('e', 3, 8, EST)], 1, { limit: 1 }), true, 3);
// c) ngược lại: rẻ nhất có nguồn nằm ngoài trang, trang đang trả chỉ có giá đoán
want('rẻ nhất có nguồn ngoài trang', run([v('e', 4, 8, { ...EST, rating: 5, reviewCount: 500 }), v('s', 3, 8, SOLID)], 1, { limit: 1 }), false, 3);
// d) hai loại giá đoán trộn nhau cùng m
want('hai loại giá đoán cùng m', run([v('e', 3, 8, EST), v('d', 3, 4, DEF), v('s', 3.5, 9, SOLID)], 1), true, 3);
// e) không có price_basis (pool cũ) cùng m với giá đoán -> không phải giá đoán
want('không có loại giá cùng m', run([v('e', 3, 8, EST), v('o', 3, 4)], 1), false, 3);
// f) nhà hàng: đầu thấp theo bàn nhân số bàn; giá đoán 2,2/bàn x 20 = 44 ; có nguồn 2,3/bàn x 20 = 46
want('nhà hàng theo bàn', run([v('e', 2.2, 3, { ...EST, category: 'venue' }), v('s', 2.3, 3, { ...SOLID, category: 'venue' })], 40, {}, { guestCount: 200 }), true, 44);
// g) vendor giá đoán rẻ nhất ở thành phố khác / chưa xác minh / điểm sao thấp: back không trả cho cặp đôi -> không tính
want('giá đoán rẻ nhất bị lọc', run([v('e1', 2, 8, { ...EST, city: 'HANOI' }), v('e2', 2, 8, { ...EST, isVerified: false }), v('e3', 2, 8, { ...EST, rating: 3 }), v('s', 3, 8, SOLID)], 1), false, 3);
if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
console.log('PASS'); process.exit(0);
