#!/usr/bin/env node
// T-308 eval đối kháng (tầng 3), adversary. Dùng: node eval/T-308/lib/adv.cjs --repo <tohong-front> --back <tohong-back> --case <1..4>
// In PASS / FAIL <lý do>; thoát 0/1; 2 = không chạy được. Cùng thế giới với eval/T-303/check.cjs (vite dev + Chromium + code THẬT của back, R2 giả). Không mạng ngoài.
// Spec: products/T-303-ngan-sach-ban-dau-theo-ty-le-template.md (điều 2: "Ban đầu" và Reset = phân bổ mẫu của tổng HIỆN HÀNH T, độc lập với số đã lưu; điều 4: tổng các hạng mục = T).
// case 1 = đổi tổng SAU khi đã lưu bảng (300 -> 500, 333 -> 500; có và không sửa Tiệc cưới): "Ban đầu" theo tổng mới, không theo số chụp lúc onboarding; Reset về số mẫu của tổng mới và lưu.
// case 2 = biên của T (API): 1, 7, 9999 và hồ sơ không có ngân sách (0): tổng hạng mục = T, mỗi hạng mục = phân bổ mẫu; summary.spent_tr = tổng tab; T = 0 không có số âm/NaN.
// case 3 = hạng mục tự thêm + back cũ không trả template_pct: hạng mục mẫu vẫn "Ban đầu" = phân bổ mẫu; hạng mục tự thêm không làm lệch; màn không lỗi.
// case 5 = tổng không nguyên (hồ sơ nhận số bất kỳ > 0, vd 333.5 qua chat/PATCH): cặp đôi mới chưa sửa gì -> tổng hạng mục = tổng hồ sơ, summary không báo vượt,
//   mỗi hạng mục mẫu lệch < 1tr so với T x tỷ lệ; màn: "Ban đầu" = Dự toán, Reset tắt (spec điều 2, 4 và chỉ số bảo vệ "tổng các hạng mục luôn bằng tổng ngân sách đã chọn").
// case 4 = tĩnh: front không giữ bảng tỷ lệ riêng; thành phần bảo vệ (BotMarkdown, react-markdown, remark-gfm, .md CSS) còn; không file tạm __* trong git front/back.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const HQ = path.resolve(__dirname, '../../..');
const L = require(path.join(HQ, 'eval/T-285/lib.cjs'));
const { startViteDev } = require(path.join(HQ, 'eval/_lib/vite_dev.cjs'));
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front';
const BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back';
const CASE = Number(arg('--case'));
const fails = []; const bad = (m) => { if (fails.length < 12) fails.push(m); };

const TEMPLATE = [['venue', 48], ['ceremony', 11], ['photography', 10], ['jewelry', 8], ['attire', 7], ['decor', 5], ['makeup', 2], ['transport', 2], ['stationery', 1], ['honeymoon', 0], ['reserve', 6]];
// Phân bổ mẫu theo spec (phần dư lớn nhất), số nguyên học: tránh sai số dấu phẩy động.
function expected(T) {
  const rows = TEMPLATE.map(([id, p], i) => ({ id, i, fl: Math.floor(T * p / 100), fr: (T * p) % 100 }));
  let rest = T - rows.reduce((s, r) => s + r.fl, 0);
  for (const r of [...rows].sort((x, y) => (y.fr - x.fr) || (x.i - y.i))) { if (rest <= 0) break; r.fl += 1; rest -= 1; }
  return Object.fromEntries(rows.map(r => [r.id, r.fl]));
}
const num = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
const FILES = {
  '__t308adv.html': '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t308adv.jsx"></script></body></html>',
  '__t308adv.jsx': "import { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport '/src/index.css';\nimport App from '/src/App.jsx';\ncreateRoot(document.getElementById('root')).render(<StrictMode><App isGuest={true} /></StrictMode>);\n",
};
const C = (W) => `/api/couples/${W.cid}`;

// stripPct: giả back cũ (GET /budget không có template_pct)
async function openPage(browser, base, W, { stripPct = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Ho_Chi_Minh', locale: 'vi-VN' });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await ctx.addInitScript((fixed) => { const Real = Date, off = fixed - Real.now(); class FDate extends Real { constructor(...x) { if (x.length === 0) super(Real.now() + off); else super(...x); } static now() { return Real.now() + off; } } window.Date = FDate; }, L.CLOCK_VN_0200);
  await page.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.pathname.startsWith('/api/') && u.origin !== base) {
      if (stripPct && req.method() === 'GET' && /\/budget$/.test(u.pathname)) {
        const r = await W.call('GET', u.pathname + u.search);
        const j = r.json || {}; delete j.template_pct;
        return route.fulfill({ status: r.status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(j) });
      }
      return W.handle(route);
    }
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  await page.goto(`${base}/__t308adv.html`);
  if (!(await L.waitText(page, /ngày nữa/))) bad('Trang chủ không hiện');
  return { ctx, page, errors };
}
async function readCat(page, id) {
  await L.goto(page, 'ngan-sach/' + id);
  const t = await L.waitText(page, /Mục con/i);
  if (!t) return null;
  const al = /Dự toán\s*\n?\s*([\d.,]+)\s*tr/i.exec(t), ba = /Ban đầu\s*\n?\s*([\d.,]+)\s*tr/.exec(t);
  const diffs = t.split('\n').map(x => x.trim()).filter(x => /^[+−\-–]\s*[\d.,]+\s*tr$/.test(x));
  const resetDisabled = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Reset/.test(x.innerText || '')); return b ? b.disabled : null; });
  return { alloc: al ? num(al[1]) : null, base: ba ? num(ba[1]) : null, diffs, resetDisabled };
}
async function newCouple(budget, guests = 150) {
  const W = await L.world(BACK, { noBudget: true, budget, guests: [] });
  await W.call('PATCH', C(W), { couple: { city: 'TP.HCM' }, budget, guest_count: guests, preferences: { guest_count: guests } });
  return W;
}
async function clickReset(page) {
  return page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Reset/.test(x.innerText || '') && !x.disabled); if (b) { b.click(); return true; } return false; });
}
async function waitServer(W, id, v) {
  const t0 = Date.now();
  while (Date.now() - t0 < 6000) { const c = (await W.getBudget()).categories.find(x => x.id === id); if (c && c.allocated_tr === v) return true; await new Promise(r => setTimeout(r, 200)); }
  return false;
}

// ---- case 1: đổi tổng sau khi đã lưu
async function case1(browser, base) {
  for (const [T0, T1, edit] of [[300, 500, false], [300, 500, true], [333, 500, false], [500, 350, true]]) {
    const label = `lưu ở ${T0}${edit ? ' (sửa Tiệc cưới +10)' : ''} rồi đổi tổng ${T1}`;
    const W = await newCouple(T0);
    const e0 = expected(T0);
    await W.putBudget((cats) => { if (edit) cats.find(c => c.id === 'venue').allocated_tr = e0.venue + 10; });   // đã lưu bảng ở T0
    await W.call('PATCH', C(W), { budget: T1 });                                                                 // hồ sơ đổi tổng (vd qua chat)
    const b = await W.getBudget();
    if (Number(b.total_tr) !== T1) { bad(`${label}: GET /budget total_tr ${b.total_tr}, phải ${T1}`); continue; }
    const e1 = expected(T1);
    const h = await openPage(browser, base, W);
    try {
      const ids = edit ? ['venue', 'photography'] : ['venue', 'ceremony', 'reserve', 'honeymoon'];
      for (const id of ids) {
        const r = await readCat(h.page, id);
        if (!r) { bad(`${label}: không mở được ${id}`); continue; }
        if (r.base !== e1[id]) bad(`${label}: ${id} "Ban đầu ${r.base}tr", phải phân bổ mẫu của tổng hiện hành ${T1} = ${e1[id]}tr (số mẫu của ${T0} là ${e0[id]}tr)`);
        const served = b.categories.find(c => c.id === id).allocated_tr;
        if (r.alloc !== served) bad(`${label}: ${id} màn Dự toán ${r.alloc}tr khác GET /budget ${served}tr`);
        const shouldReset = served !== e1[id];
        if (r.resetDisabled !== !shouldReset) bad(`${label}: ${id} Dự toán ${served} / Ban đầu ${e1[id]} mà Reset ${r.resetDisabled ? 'tắt' : 'bật'}`);
      }
      if (edit) {
        await readCat(h.page, 'venue');
        if (await clickReset(h.page)) {
          if (!(await waitServer(W, 'venue', e1.venue))) bad(`${label}: bấm Reset Tiệc cưới, server không lưu ${e1.venue}tr (phân bổ mẫu của ${T1})`);
          const r = await readCat(h.page, 'venue');
          if (!r || r.alloc !== e1.venue || r.resetDisabled !== true || r.diffs.length) bad(`${label}: sau Reset Tiệc cưới phải ${e1.venue}tr, Reset tắt, không chữ ± (thấy ${JSON.stringify(r)})`);
        } else bad(`${label}: Tiệc cưới đã sửa mà không bấm được Reset`);
      }
      if (h.errors.length) bad(`${label}: lỗi trang ${h.errors[0]}`);
    } finally { await h.ctx.close(); }
  }
}

// ---- case 2: biên của T (API, không cần trình duyệt)
async function case2() {
  for (const T of [1, 7, 101, 9999]) {
    const W = await newCouple(T);
    const b = await W.getBudget(), e = expected(T);
    const got = Object.fromEntries(b.categories.map(c => [c.id, c.allocated_tr]));
    const sum = Object.values(got).reduce((x, y) => x + y, 0);
    if (sum !== T) bad(`T=${T}: tổng hạng mục ${sum}`);
    for (const [id] of TEMPLATE) if (got[id] !== e[id]) bad(`T=${T}: ${id} ${got[id]}, phân bổ mẫu ${e[id]}`);
    const s = (await W.call('GET', `${C(W)}/summary`)).json;
    const spent = s?.budget?.spent_tr;
    if (spent !== undefined && Number(spent) !== sum) bad(`T=${T}: summary.spent_tr ${spent} khác tổng tab ${sum}`);
    if (!b.template_pct || TEMPLATE.some(([id, p]) => b.template_pct[id] !== p)) bad(`T=${T}: template_pct ${JSON.stringify(b.template_pct)} khác template spec`);
  }
  // hồ sơ không có ngân sách: không số âm/NaN
  const W = await L.world(BACK, { noBudget: true, budget: 0, guests: [] });
  const b = await W.getBudget();
  if (!b || !Array.isArray(b.categories)) bad(`không ngân sách: GET /budget không có categories (${JSON.stringify(b).slice(0, 120)})`);
  else for (const c of b.categories) if (!Number.isFinite(c.allocated_tr) || c.allocated_tr < 0 || c.allocated_tr > 0) bad(`không ngân sách: ${c.id} = ${c.allocated_tr}`);
}

// ---- case 3: hạng mục tự thêm; back cũ không trả template_pct
async function case3(browser, base) {
  for (const T of [333, 300]) {
    const W = await newCouple(T);
    const e = expected(T);
    // cặp đôi tự thêm hạng mục "Quà cưới" như màn tạo (không có pct, 15tr) và lưu bảng
    await W.putBudget((cats) => {
      cats.push({ id: 'custom_qua', name: 'Quà cưới', allocated_tr: 15, items: [] });
      cats.push({ id: 'custom_chat', name: 'Lễ nhà thờ', pct: 5, priority: 'low', allocated_tr: 10, items: [] });   // hạng mục do chat tạo có pct: nhánh dự phòng không được gom (v2)
    });
    for (const stripPct of [false, true]) {
      const label = `T=${T}, có hạng mục tự thêm${stripPct ? ', back cũ không trả template_pct' : ''}`;
      const h = await openPage(browser, base, W, { stripPct });
      try {
        for (const id of ['venue', 'ceremony', 'decor', 'stationery', 'reserve']) {
          const r = await readCat(h.page, id);
          if (!r) { bad(`${label}: không mở được ${id}`); continue; }
          if (r.base !== e[id]) bad(`${label}: ${id} "Ban đầu ${r.base}tr", phân bổ mẫu ${e[id]}tr`);
          if (r.alloc === e[id] && (r.resetDisabled !== true || r.diffs.length)) bad(`${label}: ${id} chưa sửa mà Reset bật hoặc có chữ ±`);
        }
        const r = await readCat(h.page, 'custom_qua');
        if (r && r.base !== null && !Number.isFinite(r.base)) bad(`${label}: hạng mục tự thêm "Ban đầu" không phải số`);
        if (h.errors.length) bad(`${label}: lỗi trang ${h.errors[0]}`);
      } finally { await h.ctx.close(); }
    }
  }
}

// ---- case 5: tổng không nguyên
async function case5(browser, base) {
  for (const T of [333.5, 250.25]) {
    const W = await newCouple(T);
    const b = await W.getBudget();
    const sum = b.categories.reduce((x, c) => x + (Number(c.allocated_tr) || 0), 0);
    if (Math.abs(sum - T) > 1e-6) bad(`T=${T}: cặp đôi mới chưa sửa gì mà tổng hạng mục (GET /budget) = ${sum}, tổng hồ sơ = ${T}`);
    for (const [id, p] of TEMPLATE) { const c = b.categories.find(x => x.id === id); if (!c || Math.abs(c.allocated_tr - T * p / 100) >= 1) bad(`T=${T}: ${id} ${c && c.allocated_tr} lệch >= 1tr so với ${T * p / 100}`); }
    const s = (await W.call('GET', `${C(W)}/summary`)).json?.budget || {};
    if (s.over) bad(`T=${T}: Trang chủ (summary) báo vượt ngân sách cho cặp đôi mới chưa sửa gì (spent_tr ${s.spent_tr} / total_tr ${s.total_tr})`);
    const h = await openPage(browser, base, W);
    try {
      for (const [id] of TEMPLATE) {
        const r = await readCat(h.page, id);
        if (!r) { bad(`T=${T}: không mở được ${id}`); continue; }
        if (r.base !== r.alloc || r.diffs.length || r.resetDisabled !== true) bad(`T=${T}: ${id} chưa sửa gì mà Ban đầu ${r.base} / Dự toán ${r.alloc}, chữ ${JSON.stringify(r.diffs)}, Reset ${r.resetDisabled ? 'tắt' : 'bật'}`);
      }
    } finally { await h.ctx.close(); }
  }
}

// ---- case 4: tĩnh
function case4() {
  const src = path.join(REPO, 'src');
  const files = execSync(`git -C "${REPO}" ls-files src`, { encoding: 'utf8' }).split('\n').filter(f => /\.(jsx?|mjs|ts|tsx)$/.test(f));
  for (const f of files) {
    const t = fs.readFileSync(path.join(REPO, f), 'utf8');
    if (/DEFAULT_CATEGORY_PCT/.test(t)) bad(`${f}: còn DEFAULT_CATEGORY_PCT`);
    // bảng tỷ lệ riêng: một object có >= 5 khoá id hạng mục mẫu gán số
    const hits = TEMPLATE.filter(([id]) => new RegExp(`\\b${id}\\s*:\\s*\\d+(\\.\\d+)?\\s*[,}]`).test(t)).length;
    if (hits >= 5 && /venue\s*:\s*(48|40)\b/.test(t)) bad(`${f}: có vẻ giữ bảng tỷ lệ riêng (${hits} hạng mục gán số)`);
  }
  const chat = fs.readFileSync(path.join(src, 'screens/chat/AppChat.jsx'), 'utf8');
  if (!/function BotMarkdown|const BotMarkdown/.test(chat)) bad('AppChat.jsx mất BotMarkdown');
  if (!/import Markdown from ['"]react-markdown['"]/.test(chat)) bad('AppChat.jsx mất import react-markdown');
  if (!/import remarkGfm from ['"]remark-gfm['"]/.test(chat)) bad('AppChat.jsx mất import remark-gfm');
  if (!/^\.md[\s>{.:]/m.test(fs.readFileSync(path.join(src, 'index.css'), 'utf8'))) bad('index.css mất khối .md');
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')).dependencies || {};
  for (const d of ['react-markdown', 'remark-gfm']) if (!pkg[d]) bad(`package.json mất ${d}`);
  for (const r of [REPO, BACK]) {
    const tracked = execSync(`git -C "${r}" ls-files`, { encoding: 'utf8' }).split('\n').filter(f => /(^|\/)__/.test(f) && !/__tests__|__mocks__|__init__\.py$|__pycache__/.test(f));
    const untracked = execSync(`git -C "${r}" status --porcelain`, { encoding: 'utf8' }).split('\n').filter(l => /(^|\/)__t/.test(l));
    if (tracked.length) bad(`${r}: file tạm trong git ${tracked.slice(0, 3).join(',')}`);
    if (untracked.length) bad(`${r}: file tạm còn trong cây ${untracked.slice(0, 3).join(',')}`);
  }
}

(async () => {
  if (!(CASE >= 1 && CASE <= 5)) { console.log('FAIL thiếu --case 1..5'); process.exit(2); }
  if (CASE === 4) { case4(); }
  else if (CASE === 2) { await case2(); }
  else {
    const dev = await startViteDev({ repo: REPO, files: FILES }).catch(e => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
    let pw = null;
    for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { pw = require('module').createRequire(path.join(REPO, 'x.js'))(t); break; } catch { /* tiếp */ } }
    if (!pw) { await dev.stop(); console.log('FAIL không tìm thấy playwright'); process.exit(2); }
    const browser = await pw.chromium.launch();
    try { if (CASE === 1) await case1(browser, dev.url); else if (CASE === 3) await case3(browser, dev.url); else await case5(browser, dev.url); }
    finally { await browser.close(); await dev.stop(); }
  }
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
