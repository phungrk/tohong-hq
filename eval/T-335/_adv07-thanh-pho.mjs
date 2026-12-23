#!/usr/bin/env node
// T-335 tầng 3 (adversary, Code Gate lần 2, 23/12/2026). Spec products/T-316-sua-ngan-sach-uat3.md v3 H5:
// "Mức theo thành phố, cùng bộ nhận với tab Vendor và chat (tohong-back lib/vendorMatcher.js normaliseCity)".
// So khác biệt: với mỗi cách viết, mức 1tr của front (giftEstimate của src/budget/budgetRules.js) phải trùng
// normaliseCity(back) ∈ {HCMC, HANOI}. Ngoại lệ có chủ ý duy nhất (spec): hồ sơ không có thành phố → 0,5tr (back coi là TP.HCM).
// Mỗi cách viết chạy cả bản NFC, NFD, chữ hoa, khoảng trắng lạ (NBSP, tab), dấu chấm, kèm quận/tỉnh.
// Dùng: bash eval/T-335/adv-07-thanh-pho-front-khop-normalisecity-back.sh   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
import { pathToFileURL } from 'url';
import path from 'path';
const FRONT = process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
const BACK = process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
let giftEstimate, normaliseCity;
try {
  ({ giftEstimate } = await import(pathToFileURL(path.join(FRONT, 'src/budget/budgetRules.js')).href));
  ({ normaliseCity } = await import(pathToFileURL(path.join(BACK, 'lib/vendorMatcher.js')).href));
} catch (e) { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); }
if (typeof giftEstimate !== 'function' || typeof normaliseCity !== 'function') { console.log('FAIL (không chạy được) thiếu giftEstimate/normaliseCity'); process.exit(2); }

const base = [
  'HCMC', 'HN', 'hcm', 'sg', 'SG', 'Han', 'HAN', 'TPHCM', 'TP.HCM', 'Tp. Hcm', 'tp hcm', 'T.P H.C.M', 'TP. Hồ Chí Minh', 'Thành phố Hồ Chí Minh',
  'Hồ Chí Minh', 'HỒ CHÍ MINH', 'Ho Chi Minh', 'Ho Chi Minh City', 'HoChiMinh', 'Quận 1, TP.HCM', 'Q.7, Hồ Chí Minh', 'Sài Gòn', 'SÀI GÒN',
  'Sai Gon', 'Saigon', 'Hà Nội', 'HÀ NỘI', 'Ha Noi', 'Hanoi', 'HANOI', 'TP Hà Nội', 'Cầu Giấy, Hà Nội', 'Hà-Nội', 'Ha-Noi', 'H.N', 'H N',
  'Đà Nẵng', 'Da Nang', 'DN', 'dan', 'Huế', 'Hải Phòng', 'Cần Thơ', 'Bình Dương', 'Biên Hòa', 'Hà Nam', 'Hà Tĩnh', 'Nội Bài',
  'hnn', 'hcmcc', 'sgn', 'hn1', 'Vũng Tàu', 'Hội An', 'Long An', 'Thủ Đức', 'hànội', 'hồchíminh', 'Ho Chi Minh, Viet Nam',
  'Đà Nẵng (gần Hà Nội)', 'Sài Gòn - Đà Nẵng', 'hà nội', 'Hà\u00a0Nội', 'Hồ\tChí\tMinh', '  HCMC  ', 'h c m c', 'TP.\u00a0HCM',
];
const variants = (s) => [...new Set([s, s.normalize('NFC'), s.normalize('NFD'), s.toUpperCase(), s.toLowerCase(), s.normalize('NFD').toUpperCase(), ' ' + s + ' '])];
const fails = [];
let n = 0;
for (const b of base) for (const v of variants(b)) {
  n++;
  const backBig = ['HCMC', 'HANOI'].includes(normaliseCity(v));
  // 4 khách: 1tr → 3tr, 0,5tr → 2tr (1,5 làm tròn lên)
  const g = giftEstimate(4, v);
  const frontBig = g === 3;
  if (g !== 3 && g !== 2) fails.push(`${JSON.stringify(v)}: 4 khách ra ${g}tr (phải 3 hoặc 2)`);
  else if (frontBig !== backBig) fails.push(`${JSON.stringify(v)} (${v === v.normalize('NFC') ? 'NFC' : 'NFD'}): front ${frontBig ? '1tr' : '0,5tr'}, back normaliseCity=${normaliseCity(v)}`);
}
// Ngoại lệ có chủ ý: không có thành phố → 0,5tr
for (const v of ['', null, undefined]) { n++; if (giftEstimate(4, v) !== 2) fails.push(`${JSON.stringify(v)}: hồ sơ không có thành phố phải 0,5tr`); }
if (fails.length) { console.log(`FAIL ${fails.length}/${n} cách viết lệch: ` + fails.slice(0, 12).join(' | ')); process.exit(1); }
console.log(`PASS (${n} cách viết)`); process.exit(0);
