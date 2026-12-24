// T-342 eval đối kháng (tầng 3, adversary): dùng lại thế giới và các bước người dùng của eval/T-336/check.cjs (spec v1) mà không sửa file đó.
// Nạp mã nguồn check.cjs, bỏ khối chạy chính ở cuối, xuất các hàm dùng chung. Không đọc mã nguồn front; chỉ chữ người dùng thấy, hộp hỏi của trình duyệt, GET/PUT /budget.
const path = require('path'), fs = require('fs'), Module = require('module');
const SRC = path.join(__dirname, '..', 'T-336', 'check.cjs');
const raw = fs.readFileSync(SRC, 'utf8');
const cut = raw.indexOf('\n(async () => {\n  const fn = {');
if (cut < 0) { console.log('FAIL eval/T-336/check.cjs đã đổi dạng, lib-adv không nạp được'); process.exit(2); }
const body = raw.slice(0, cut).replace(/^#!.*\n/, '') + `
module.exports = { L, boot, reload, until, openCat, openTab, subItems, daChot, catOf, sig, vendorsOn, card, btn, OK, isChot, chotFail, NOTSAVED,
  expectBanner, expectState, markClose, has, lostAll, savedAll, chot, bo, leave, scene, leaveAsks, amtBox, typeAmt, chotNothing,
  A, B, C, D, M, J, fails, bad, REPO, BACK };
`;
const m = new Module(SRC, module);
m.filename = SRC;
m.paths = Module._nodeModulePaths(path.dirname(SRC));
m._compile(body, SRC);
const X = m.exports;

/** Mở lại app ở một trang MỚI cùng máy (cùng localStorage), như lần mở app kế tiếp. Trang cũ phải đã chết hoặc đóng. */
X.reopen = async (s, base, hash = 'ngan-sach/photography') => {
  const page = await s.ctx.newPage(); page.setDefaultTimeout(8000);
  if (process.env.ADV_DBG) await page.addInitScript(() => { window.__ls0 = Object.keys(localStorage).filter((k) => /presses/.test(k)).map((k) => localStorage.getItem(k)).join(); });
  const W = s.W;
  await page.route('**/*', (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.pathname.startsWith('/api/') && u.origin !== base) {
      if (/\/budget(\?.*)?$/.test(u.pathname)) {
        if (req.method() === 'PUT') s.net.puts++;
        if (req.method() === 'GET' && s.net.getFail) return route.fulfill({ status: 500, headers: X.J, body: '{"error":"eval"}' });
      }
      return W.handle(route);
    }
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  page.on('dialog', (d) => { s.net.dialogs.push(d.type()); d.accept().catch(() => {}); });
  await page.goto(`${base}/__t285-authed.html#/${hash}`);
  s.page = page;
  return page;
};

/** Chạy các ca, in PASS/FAIL như check.cjs. */
X.main = (fn) => {
  X.L.run(X.REPO, async (browser, base) => {
    const w = await X.boot(browser, base);
    try { for (const h of ['ngan-sach', 'ngan-sach/photography', 'trang-chu']) { await X.L.goto(w.page, h); await w.page.waitForTimeout(800); } } catch { } finally { await w.ctx.close(); }
    await fn(browser, base);
  }).then(() => {
    if (X.fails.length) { console.log('FAIL ' + X.fails.join(' | ')); process.exit(1); }
    console.log('PASS'); process.exit(0);
  }).catch((e) => { console.log('FAIL eval không chạy được: ' + e.message); process.exit(2); });
};
module.exports = X;
