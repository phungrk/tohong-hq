#!/usr/bin/env node
/* T-275 BẢN THAY (ADR-182): bản sao nguyên văn eval/T-189/adv-03-ngan-sach-ten-dai.cjs; chỉ khác HQ dò ngược và khung T-156 nay là eval/T-275/thay-the/T-156/lib/ (dựng ca bằng twin/ảnh mẫu). */
/* T-189 adv-03 (adversary): tờ chi tiết vendor ở màn Ngân sách (bề mặt 6) với vendor THẬT tên dài nhất pool, ảnh Google có tác giả.
 * Mong đợi (T-156 tiêu chí 4 / inv-006): tên tác giả hiện cạnh ảnh (<= 32px) ở 390px. inv-006 chỉ thử tên ngắn.
 * Chạy: node adv-03-ngan-sach-ten-dai.cjs --repo <tohong-front> */
const path = require('path');
let HQ = __dirname; while (!require('fs').existsSync(path.join(HQ, 'scripts', 'gate.py')) && path.dirname(HQ) !== HQ) HQ = path.dirname(HQ); // T-275: dò ngược (ADR-070)
const L = require(path.join(HQ, 'eval/T-275/thay-the/T-156/lib/f156.cjs')), F = require(path.join(HQ, 'eval/T-275/thay-the/T-156/lib/flows156.cjs')); // T-275: khung bản thay
const { REPO, chromium } = L.repoArgs(process.argv.slice(2));
const R = L.reporter();
let A;
(async () => {
  const pool = L.loadPool();
  const okG = (v) => v.photos && v.photos[0] && L.isG(v.photos[0]) && L.hasAttr(v.photos[0]) && !v.name.toLowerCase().includes(v.photos[0].attribution.trim().toLowerCase());
  const longest = L.fillLongest(pool.filter(okG).sort((a, b) => b.name.length - a.name.length || (a.id < b.id ? -1 : 1)).slice(0, 2), 2); // T-275: twin khi pool thiếu
  A = await L.startApp(REPO, chromium);
  await F.savedFlow(A, { vendors: longest, blocked: [], lookup: 'ok', budgetOf: longest, forbid: [] }, (m) => { if (!/hàng Vendors/.test(m)) R.bad(m); }); // hàng Vendors đo ở adv-01
})().catch((e) => R.bad('lỗi khung chạy: ' + String(e.message).split('\n')[0])).finally(async () => { try { A && await A.stop(); } catch (e) { /* */ } R.finish(); });
