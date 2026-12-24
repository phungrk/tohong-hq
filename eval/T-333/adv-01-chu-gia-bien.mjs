#!/usr/bin/env node
// T-333 tầng 3 (adversary): chữ giá ở biên, đo trên hàm thật của front (src/ui/priceText.js) mà mọi bề mặt dùng.
// Spec products/T-312-gia-uoc-tinh-va-vuot-du-toan.md điều 1 (định nghĩa giá đoán, "Chưa có giá" không kèm, 1.6–1.8 loại giá lúc lưu / hiện tại).
// Dùng: node eval/T-333/adv-01-chu-gia-bien.mjs --repo <tohong-front>   (PASS / FAIL <lý do>; 2 = không chạy được)
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const a = process.argv.slice(2); const i = a.indexOf('--repo');
const REPO = (i >= 0 ? a[i + 1] : null) || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
let m; try { m = await import(pathToFileURL(path.join(REPO, 'src/ui/priceText.js')).href); } catch (e) { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); }
const { vendorPriceText: T, savedPriceBasis: S } = m;
if (typeof T !== 'function' || typeof S !== 'function') { console.log('FAIL (không chạy được) thiếu vendorPriceText/savedPriceBasis'); process.exit(2); }
const fails = []; const eq = (got, want, what) => { if (got !== want) fails.push(`${what}: được "${got}", phải "${want}"`); };
const E = ' (ước tính)';
// 1. Mọi khuôn của G(v) x hai loại giá đoán
for (const b of ['estimate_category', 'estimate_default']) {
  eq(T({ priceShown: 4, priceMax: 4, priceBasis: b }), '4tr' + E, `${b} hai đầu bằng nhau`);
  eq(T({ priceShown: 4.04, priceMax: 3.96, priceBasis: b }), '4tr' + E, `${b} hai đầu cùng chữ sau làm tròn`);
  eq(T({ priceShown: 3.2, priceMax: 7.3, priceBasis: b }, true), '3,2tr–7,3tr/bàn' + E, `${b} nhà hàng theo bàn`);
  eq(T({ priceShown: null, priceMax: 7, priceBasis: b }, true), 'Đến 7tr/bàn' + E, `${b} chỉ đầu trên, theo bàn`);
  eq(T({ priceShown: '', priceMax: '', priceBasis: b }), 'Chưa có giá', `${b} giá rỗng chuỗi`);
  eq(T({ priceShown: 'abc', priceMax: null, priceBasis: b }), 'Chưa có giá', `${b} giá không phải số`);
  eq(T({ priceShown: 0, priceMax: 5, priceBasis: b }), '0tr–5tr' + E, `${b} đầu dưới 0 (0 là giá thật, vẫn là giá đoán)`);
  // vendor lưu từ trước (không có trường priceShown/priceBasis): theo loại giá hiện tại của back
  eq(T({ priceTotal: 5, priceMax: 16.2 }, false, S({ priceTotal: 5, priceMax: 16.2 }, { price_basis: b })), '5tr–16,2tr' + E, `${b} vendor lưu từ trước, back trả giá đoán`);
}
// 2. Không phải giá đoán: không có chữ "ước tính" (kể cả giá trị lạ, viết hoa, có dấu cách)
for (const b of ['legacy_marry', 'source_verified', 'verified', 'admin', 'admin_verified', null, undefined, '', 'estimate', 'ESTIMATE_CATEGORY', ' estimate_default', 'estimate_category ']) {
  eq(T({ priceShown: 5, priceMax: 16.2, priceBasis: b }), '5tr–16,2tr', `loại giá ${JSON.stringify(b)}`);
  eq(T({ priceShown: null, priceMax: 7, priceBasis: b }), 'Đến 7tr', `loại giá ${JSON.stringify(b)} chỉ đầu trên`);
}
// 3. Loại giá đi theo lúc lưu (1.6, 1.7), chỉ bản ghi từ trước mới theo hiện tại
eq(T({ priceShown: 5, priceMax: 8, priceBasis: null }, false, S({ priceShown: 5, priceMax: 8, priceBasis: null }, { price_basis: 'estimate_category' })), '5tr–8tr', 'lúc lưu không phải giá đoán, nay back trả giá đoán');
eq(T({ priceShown: 5, priceMax: 8, priceBasis: 'estimate_category' }, false, S({ priceShown: 5, priceMax: 8, priceBasis: 'estimate_category' }, { price_basis: 'admin_verified' })), '5tr–8tr' + E, 'lúc lưu là giá đoán, nay back trả giá đã xác minh');
eq(T({ priceTotal: 5, priceMax: 8 }, false, S({ priceTotal: 5, priceMax: 8 }, null)), '5tr–8tr', 'lưu từ trước, back không còn vendor (null)');
eq(T({ priceTotal: 5, priceMax: 8 }, false, S({ priceTotal: 5, priceMax: 8 }, undefined)), '5tr–8tr', 'lưu từ trước, back chưa trả / lỗi mạng');
eq(T({ priceTotal: 0, priceMax: null }, false, S({ priceTotal: 0, priceMax: null }, { price_basis: 'estimate_default' })), 'Từ 0tr' + E, 'lưu từ trước, priceTotal 0, không đầu trên (G(v) của T-301 + hậu tố)');
if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
console.log('PASS'); process.exit(0);
