#!/usr/bin/env node
// T-344: kiểm tiền đề "danh sách dưới 5 nơi vẫn ghi 5 lựa chọn". Dùng: node eval/T-344/check.cjs [--repo <front>] [--back <back>] [--doi-chung]
// Danh sách ngắn được tạo bằng cơ chế thật: admin Ẩn vendor (overlay trong R2 giả), code back thật trả cả hàng lẫn đoạn tóm tắt; trang không bị sửa JSON.
// --doi-chung: dựng lại cách đo của eval T-343 ca A (back trả 5 nơi, chỉ cắt `vendors` còn 3 ở giữa đường, giữ nguyên đoạn tóm tắt).
// Chỉ đo chữ người dùng thấy. PASS/FAIL; thoát 0/1; 2 = không chạy được.
const path = require('path');
const { pathToFileURL } = require('url');
const { L, domClick } = require('../T-301/lib.cjs');
const a = process.argv.slice(2), arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = path.resolve(arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
const BACK = path.resolve(arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back');
const CONTROL = a.includes('--doi-chung');
const HINT = 'Chạm card để xem chi tiết', EMPTY = 'Chưa tìm thấy vendor phù hợp cho danh mục này.';
// Số "nơi của cả danh sách" mà chữ ghi ra (không tính "m nơi vượt", "k nơi còn lại")
const COUNT = /(?:đây là|lọc ra|chọn ra|gợi ý|Trong) (\d+) (?:lựa chọn|nơi)/gi;
const fails = [], seen = [];
const stop = (m) => { throw new Error(m); };

async function one(browser, base, { keep, B }) {
  const where = `nhẫn cưới ${B}tr, ${keep} nơi`;
  const W = await L.world(BACK, { guests: [{ side: 'trai', status: 'yes', count: 10 }] });
  await W.putBudget((cats) => { cats.find((c) => c.id === 'jewelry').allocated_tr = B; });
  const ov = await import(pathToFileURL(path.join(BACK, 'lib/vendorOverlay.js')).href);
  const match = async (limit) => (await W.call('GET', `/api/vendors/match?coupleId=${W.cid}&category=jewelry&limit=${limit}`)).json;
  if (!CONTROL) {
    ov.resetOverlayCache();
    const first = (await match(50)).vendors.slice(0, keep).map((v) => v.id);
    const { VENDOR_POOL } = await import(pathToFileURL(path.join(BACK, 'lib/vendorMatcher.js')).href);
    const vendors = Object.fromEntries(VENDOR_POOL.filter((v) => v.category === 'jewelry' && !first.includes(v.id)).map((v) => [v.id, { hidden: true }]));
    await W.bucket.put(ov.OVERLAY_KEY, JSON.stringify({ seq: 1, vendors, history: {} }));
    ov.resetOverlayCache();
  }
  const h = await L.open(browser, base, W);
  try {
    if (CONTROL) await h.page.route(/\/api\/vendors\/match/, async (route) => {
      const req = route.request(), u = new URL(req.url());
      if (req.method() === 'OPTIONS') return route.fallback();
      const r = await W.call(req.method(), u.pathname + u.search);
      r.json.vendors = r.json.vendors.slice(0, keep); r.json.total = keep;
      return route.fulfill({ status: r.status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(r.json) });
    });
    if (!(await L.waitText(h.page, /ngày nữa/))) stop('Trang chủ không hiện');
    await L.goto(h.page, 'ngan-sach/jewelry'); if (!(await L.waitText(h.page, /Mục con/i))) stop('không mở được hạng mục');
    if (!(await domClick(h.page, /^Tìm /, 'button'))) stop('không thấy nút "Tìm"');
    if (!(await L.waitText(h.page, new RegExp(keep ? HINT : EMPTY.replace('.', '\\.')), 9000))) stop(`${where}: danh sách không hiện`);
    await h.page.waitForTimeout(6000);   // chữ gõ từng chữ
    const lines = (await L.text(h.page)).split('\n').map((s) => s.trim()).filter(Boolean);
    let i = -1; lines.forEach((s, k) => { if (s.startsWith('Theo dự toán ')) i = k; });
    if (i < 0) stop(`${where}: không thấy thẻ danh sách`);
    const end = lines.findIndex((s, k) => k > i && /^CHÀO MỪNG/i.test(s));
    const c = lines.slice(i, end < 0 ? undefined : end);
    const rows = c.filter((s) => /^#\d+$/.test(s)).length;
    if (rows !== keep) stop(`${where}: thẻ có ${rows} hàng`);
    const hint = c.indexOf(HINT), tail = hint < 0 ? c.slice(1).join(' ') : c.slice(hint + 1).join(' ');
    const nums = [...tail.matchAll(COUNT)].map((m) => Number(m[1]));
    seen.push(`${where}: "${tail}"`);
    if (keep && !nums.length) fails.push(`${where}: không đọc được số nơi trong đoạn tóm tắt`);
    for (const n of nums) if (n !== rows) fails.push(`${where}: đoạn tóm tắt ghi ${n}, danh sách có ${rows} hàng`);
  } finally { await h.ctx.close(); ov.resetOverlayCache(); }
}

(async () => {
  const cases = CONTROL ? [{ keep: 3, B: 30 }] : [{ keep: 3, B: 30 }, { keep: 2, B: 30 }, { keep: 1, B: 30 }, { keep: 3, B: 4 }, { keep: 0, B: 30 }];
  await L.run(REPO, async (browser, base) => {
    for (const k of cases) for (let turn = 1; ; turn++) {   // vite dev có thể tự nạp lại ở lần đầu
      const nf = fails.length, ns = seen.length;
      try { await one(browser, base, k); break; } catch (e) { fails.length = nf; seen.length = ns; if (turn >= 3) throw e; }
    }
  });
  for (const s of seen) console.log('# ' + s);
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
