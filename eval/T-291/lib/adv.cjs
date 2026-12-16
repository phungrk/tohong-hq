#!/usr/bin/env node
// T-291 eval đối kháng (tầng 3, adversary). Dùng: node eval/T-291/lib/adv.cjs --repo <tohong-front> --case <1..7>
// In PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được. Dựng như eval/T-286 (vite dev + Chromium, /api giả có trạng thái, không mạng ngoài).
// Khác T-286: có thêm trang mount <App isGuest> (chế độ khách) và đo nội dung localStorage.
const path = require('path'), { createRequire } = require('module');
const L = require('../../T-286/lib.cjs');
const { startViteDev } = require('../../_lib/vite_dev.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd(), CASE = Number(arg('--case'));
const fails = []; const bad = (m) => fails.push(m); const SKIP = new Error('skip');
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const page = (guest) => `import { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport '/src/index.css';\nimport App from '/src/App.jsx';\ncreateRoot(document.getElementById('root')).render(<StrictMode><App isGuest={${guest}} /></StrictMode>);\n`;
const html = (n) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t291-${n}.jsx"></script></body></html>`;
const FILES = { '__t291-authed.html': html('authed'), '__t291-authed.jsx': page(false), '__t291-guest.html': html('guest'), '__t291-guest.jsx': page(true) };
function loadPlaywright() {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
// Một "máy" = một ngữ cảnh trình duyệt; seed đặt MỘT lần. mode: 'authed' | 'guest' (đổi được giữa các lần goto để mô phỏng đăng nhập/đăng xuất).
async function machine(browser, base, S, seed = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(8000);
  await ctx.addInitScript((ex) => { try { if (!localStorage.getItem('__seeded')) { localStorage.setItem('__seeded', '1'); for (const [k, v] of Object.entries(ex)) localStorage.setItem(k, v); } } catch (e) {} }, seed);
  await pg.route('**/*', (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.pathname.startsWith('/api/') && u.origin !== base) return (S.cur || S).handle(route);
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  const go = (mode = 'authed') => pg.goto(`${base}/__t291-${mode}.html`);
  const ls = () => pg.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  return { ctx, page: pg, go, ls };
}
const names1 = async (pg) => { await L.clickBtn(pg, /^Bắt đầu/); await pg.waitForTimeout(400); return { bride: await pg.getByPlaceholder('Tên cô dâu').inputValue(), groom: await pg.getByPlaceholder('Tên chú rể').inputValue() }; };
async function skipFinish(pg, S, n) { await L.clickBtn(pg, /^Bỏ qua/); const t0 = Date.now(); while (S.posts.length < n && Date.now() - t0 < 5000) await wait(50); await wait(800); }
const DRAFT = JSON.stringify(L.OLD_DRAFT);

(async () => {
  if (!(CASE >= 1 && CASE <= 7)) { console.log('FAIL thiếu --case 1..7'); process.exit(2); }
  const dev = await startViteDev({ repo: REPO, files: FILES }).catch(e => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await loadPlaywright().chromium.launch(); const base = dev.url;
  try {
    if (CASE === 1) { // Chế độ khách: spec T-286 chỉ áp cho "đã đăng nhập"; "Không làm: dọn th_user của khách hay đổi quy tắc khách".
      // Máy có dấu vết couple (th_vendors_<id> + th_had_couple), khách đang làm dở (th_user dùng được), /api/me (token khách) không có couple:
      // quy tắc khách giữ như trước T-286 (T-255): mở màn gu với nháp, th_user còn nguyên.
      const S = L.mockServer([]); const m = await machine(browser, base, S, { th_user: DRAFT, th_vendors_c_acc: '{}', th_had_couple: '1' });
      try {
        await m.go('guest'); const s = await L.waitAnyStep(m.page);
        const st = await m.ls();
        if (st.th_user !== DRAFT) bad(`khách: th_user (nháp của khách) bị xoá/đổi khi máy có dấu vết couple; th_user=${JSON.stringify(st.th_user)}`);
        if (s !== 'grid') bad(`khách có th_user dùng được, /api/me không có couple: phải mở màn gu như quy tắc khách cũ (T-255), đang ở ${s}`);
      } finally { await m.ctx.close(); }
    }
    if (CASE === 2) { // Lần làm lại sạch không mang thành phố/ngày/vai trò của nháp cũ: so với một máy hoàn toàn mới làm cùng thao tác.
      const run = async (seed, wasCouple) => {
        const S = L.mockServer(wasCouple ? [{ id: 'c_old' }] : []); const m = await machine(browser, base, S, seed);
        try {
          await m.go(); if (wasCouple) { await wait(1500); S.couples = []; await m.page.reload(); }
          const s = await L.waitAnyStep(m.page); if (s !== 'welcome') { bad(`${wasCouple ? 'máy từng có couple' : 'máy mới'}: không mở màn chào (${s})`); return null; }
          await L.toGrid(m.page, 'Mai', 'Tuấn'); await skipFinish(m.page, S, 1);
          return { post: S.posts[0], patch: S.patches[S.patches.length - 1] };
        } finally { await m.ctx.close(); }
      };
      const fresh = await run({}, false), redo = await run({ th_user: DRAFT, th_style: JSON.stringify([{ key: 'luxury', pct: 100 }]) }, true);
      if (fresh && redo) {
        if (JSON.stringify(fresh.post) !== JSON.stringify(redo.post)) bad(`POST /api/couples của lần làm lại sạch khác máy mới (nháp cũ lọt vào): ${JSON.stringify(redo.post)} vs ${JSON.stringify(fresh.post)}`);
        if (JSON.stringify(fresh.patch) !== JSON.stringify(redo.patch)) bad(`PATCH hồ sơ của lần làm lại sạch khác máy mới (nháp cũ lọt vào): ${JSON.stringify(redo.patch)} vs ${JSON.stringify(fresh.patch)}`);
      }
    }
    if (CASE === 3) { // Người dùng mới thật trên máy lạ không bị coi là "đã từng có couple": làm dở, tải lại nhiều lần, lưu lỗi (POST 500) rồi tải lại -> vẫn màn gu với tên của mình.
      const S = L.mockServer([]); const orig = S.handle; let failPost = false;
      S.handle = async (route) => { const r = route.request(); if (failPost && r.method() === 'POST' && new URL(r.url()).pathname === '/api/couples') return route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{}' }); return orig(route); };
      const m = await machine(browser, base, S, { th_anon_id: 'anon-x', th_install_hint_off: '1' });
      try {
        await m.go(); if ((await L.waitAnyStep(m.page)) !== 'welcome') { bad('máy mới: không mở màn chào'); throw SKIP; }
        await L.toGrid(m.page, 'Lan', 'Minh');
        for (let i = 1; i <= 2; i++) { await m.page.reload(); const s = await L.waitAnyStep(m.page); if (s !== 'grid') { bad(`máy mới, tải lại lần ${i} ở màn gu: phải về màn gu (T-255 INV-A), đang ở ${s}`); throw SKIP; } }
        failPost = true; await L.clickBtn(m.page, /^Bỏ qua/); await m.page.getByText('Chưa lưu được hồ sơ của bạn.').first().waitFor().catch(() => bad('lưu lỗi không hiện "Chưa lưu được"'));
        const st = await m.ls(); if ('th_had_couple' in st) bad('lưu lỗi (chưa có couple) mà đã ghi dấu th_had_couple');
        failPost = false; await m.page.reload(); const s = await L.waitAnyStep(m.page);
        if (s !== 'grid') bad(`máy mới, lưu lỗi rồi tải lại: phải về màn gu (T-255 inv-004 5d), đang ở ${s}`);
        else { await skipFinish(m.page, S, 1); const b = S.posts[0] || {}; if (b.bride_name !== 'Lan' || b.groom_name !== 'Minh') bad(`couple tạo sau khi tải lại phải mang Lan/Minh, đo được ${JSON.stringify(b)}`); }
      } catch (e) { if (e !== SKIP) throw e; } finally { await m.ctx.close(); }
    }
    if (CASE === 4) { // Máy dùng chung, tài khoản thứ hai: A có couple (để lại th_user của A, th_vendors_c_A); B mới (không couple) đăng nhập.
      const v = { id: 'v9', name: 'Studio v9', price: 5, priceTotal: 5 }; const VA = JSON.stringify({ decor: { shortlisted: [v], confirmed: null } });
      const A = L.mockServer([{ id: 'c_A' }]), B = L.mockServer([]); const S = { cur: A, handle: (r) => S.cur.handle(r) };
      const m = await machine(browser, base, S, { th_user: JSON.stringify({ ...L.OLD_DRAFT, brideName: 'Cô A', groomName: 'Chú A' }), th_vendors_c_A: VA });
      try {
        await m.go(); await wait(1500); if (await L.stepNow(m.page)) bad('A có couple mà onboarding hiện');
        S.cur = B; await m.page.reload(); const s = await L.waitAnyStep(m.page);
        if (s !== 'welcome') { bad(`B (không couple) trên máy A từng dùng: phải màn chào sạch, đang ở ${s}`); throw SKIP; }
        const n = await names1(m.page); if (n.bride || n.groom) bad(`B thấy tên của A ở bước 1: ${JSON.stringify(n)}`);
        await m.page.reload(); await L.waitAnyStep(m.page); await L.toGrid(m.page, 'Bé B', 'Anh B'); await m.page.reload();
        const g = await L.waitAnyStep(m.page); if (g !== 'grid') bad(`B tới màn gu rồi tải lại: phải về màn gu (T-255), đang ở ${g}`);
        if ((await m.ls()).th_vendors_c_A !== VA) bad('th_vendors_c_A của A bị đổi khi B onboarding');
        S.cur = A; await m.page.reload(); await wait(1500); await m.page.evaluate(() => { window.location.hash = '#/ngan-sach'; }); await wait(800);
        if (!/Đang xem 1 vendor/.test(await L.bodyText(m.page))) bad('A quay lại: mất "Đang xem 1 vendor"');
      } catch (e) { if (e !== SKIP) throw e; } finally { await m.ctx.close(); }
    }
    if (CASE === 5) { // Bắt đầu sạch chỉ bỏ th_user, th_style, th_had_couple; mọi khoá khác (token khách, analytics, khoá thiết bị, cờ sự kiện, vendor) giữ nguyên từng byte.
      const keep = { th_guest_token: 'guest_3f2b8c1e-9a4d-4c7e-8b2a-1d5e6f7a8b9c', th_anon_id: 'anon-123', th_install_hint_off: '1', th_connect_contact: JSON.stringify({ phone: '0900000000' }),
        th_evt_plan_generated_c_old_budget: '1', th_evt_profile_completed_c_old: '1', th_vendors_c_old: JSON.stringify({ decor: { shortlisted: [], confirmed: null } }), th_vendors_c_other: '{"x":1}', enrich_w: '420' };
      const S = L.mockServer([]); const m = await machine(browser, base, S, { ...keep, th_user: DRAFT, th_style: '[]', th_had_couple: '1' });
      try {
        await m.go(); const s = await L.waitAnyStep(m.page); if (s !== 'welcome') bad(`máy từng có couple: phải màn chào sạch, đang ở ${s}`);
        await wait(800); const st = await m.ls();
        for (const [k, v] of Object.entries(keep)) if (st[k] !== v) bad(`bắt đầu sạch làm đổi/xoá ${k}: ${JSON.stringify(st[k])}`);
        for (const k of ['th_user', 'th_style']) if (k in st) bad(`bắt đầu sạch còn để ${k}`);
      } finally { await m.ctx.close(); }
    }
    if (CASE === 6) { // /api/me lỗi trên máy từng có couple, có th_user: không mở onboarding, không xoá nháp, không gọi /api/me lặp; server hồi (không couple) -> màn chào sạch.
      const S = L.mockServer([]); const orig = S.handle; let down = true;
      S.handle = async (route) => { if (down && new URL(route.request().url()).pathname === '/api/me') { S.meCalls++; return route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{}' }); } return orig(route); };
      const m = await machine(browser, base, S, { th_user: DRAFT, th_vendors_c_old: '{}' });
      try {
        await m.go(); await wait(4000);
        if (await L.stepNow(m.page)) bad('/api/me lỗi, máy có th_user: onboarding vẫn mở (T-255 inv-002)');
        if (S.meCalls > 4) bad(`/api/me lỗi: gọi lặp ${S.meCalls} lần trong 4 giây`);
        if ((await m.ls()).th_user !== DRAFT) bad('/api/me lỗi mà nháp th_user đã bị xoá (chưa biết server không còn couple)');
        if (S.posts.length) bad('/api/me lỗi mà vẫn tạo couple');
        down = false; await m.page.reload(); const s = await L.waitAnyStep(m.page);
        if (s !== 'welcome') bad(`server hồi, không còn couple, máy từng có couple: phải màn chào sạch, đang ở ${s}`);
        else { const n = await names1(m.page); if (n.bride || n.groom) bad(`nháp cũ lọt vào bước 1: ${JSON.stringify(n)}`); }
      } finally { await m.ctx.close(); }
    }
    if (CASE === 7) { // Khách không "tiêu" dấu vết: máy có dấu vết couple, phiên khách (giữ nháp, màn gu) không ghi th_ob_fresh_used/không xoá dấu; sau đó đăng nhập tài khoản không còn couple -> vẫn màn chào sạch (spec T-286 điều 1 cho người đã đăng nhập).
      const S = L.mockServer([]); const m = await machine(browser, base, S, { th_user: DRAFT, th_vendors_c_acc: '{}', th_had_couple: '1' });
      try {
        await m.go('guest'); const g = await L.waitAnyStep(m.page); if (g !== 'grid') bad(`khách: phải màn gu, đang ở ${g}`);
        const st = await m.ls(); if (st.th_had_couple !== '1' || st.th_vendors_c_acc !== '{}') bad('phiên khách đã xoá dấu vết couple của máy');
        await m.go('authed'); const s = await L.waitAnyStep(m.page);
        if (s !== 'welcome') bad(`đăng nhập sau phiên khách, server không couple, máy từng có couple: phải màn chào sạch, đang ở ${s}`);
        else { const n = await names1(m.page); if (n.bride || n.groom) bad(`nháp cũ lọt vào bước 1 sau phiên khách: ${JSON.stringify(n)}`); }
      } finally { await m.ctx.close(); }
    }
  } finally { await browser.close(); await dev.stop(); }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
