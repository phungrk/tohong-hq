// Bản chụp cố định của eval/T-315/check.cjs (v2, qua Spec Gate 2026-12-22) cho bất biến inv-T315-*; không sửa cho khớp code.
// T-315 eval tầng 1. Mount <App/> bằng vite dev, giả /api/* (cả chat SSE và 402 hết lượt). Không dữ liệu thật, không mạng ngoài.
// Đo qua chữ / vai trò trợ năng / hình học; không khoá testid. Chạy: node eval/T-315/check.cjs --only N [--repo <front>]
const path = require('path'), { createRequire } = require('module');
const HQ = (() => { let d = __dirname; while (d !== path.dirname(d) && !require('fs').existsSync(path.join(d, 'scripts/gate.py'))) d = path.dirname(d); return d; })();
const { startViteDev } = require(path.join(HQ, 'eval/_lib/vite_dev.cjs'));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const REPO = arg('--repo', process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front');
function pw() {
  for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } }
  console.log('FAIL không tìm thấy playwright'); process.exit(2);
}
const HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/__t315.jsx"></script></body></html>`;
const JSX = `import { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport '/src/index.css';\nimport App from '/src/App.jsx';\ncreateRoot(document.getElementById('root')).render(<StrictMode><App isGuest={false} /></StrictMode>);\n`;

const Q = 'Tráp ăn hỏi miền Bắc gồm những gì', Q2 = 'Nên đặt tiệc trước bao lâu', QN = 'Hỏi thử ở cuộc chưa lưu';
const PAY = 'Mở khóa Tơ Hồng AI', UN = 'Chưa được trả lời', RE = 'Gửi lại';
const OLD = 'Chuyện tráp cũ', OTHER = 'Chuyện khách mời';
const AUTH_JSX = `import React, { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nwindow.__React = React;\nimport '/src/index.css';\nconst { AuthGate } = await import('/src/AuthGate.jsx');\ncreateRoot(document.getElementById('root')).render(<StrictMode><AuthGate /></StrictMode>);\n`;
const AUTH_HTML = HTML.replace('/__t315.jsx', '/__t315a.jsx');
const FAKE_CLERK = require('./fake_clerk.cjs');
class Fail extends Error {}
const must = (c, m) => { if (!c) throw new Fail(m); };

function history(tag) {
  const out = [];
  for (let i = 1; i <= 8; i++) out.push({ id: `${tag}u${i}`, role: 'user', content: `${tag} hỏi cũ số ${i}` }, { id: `${tag}a${i}`, role: 'assistant', content: `${tag} trả lời cũ số ${i}` });
  return out;
}

async function open(browser, base, opts = {}) {
  const S = { exhausted: true, extended: !!opts.extended, fail: null, seq: 0, claim: opts.claim || 200, task: 'ZQviec cu',
    convs: [{ id: 'conv-old', title: OLD }, { id: 'conv-two', title: OTHER }], msgs: { 'conv-old': history('A'), 'conv-two': history('B') } };
  const log = { chats: [], trials: 0, bodies: [] };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
  const page = await ctx.newPage(); page.setDefaultTimeout(6000);
  await ctx.addInitScript((cfg) => { if (cfg) window.__fcCfg = cfg; try { localStorage.setItem('th_user', JSON.stringify({ brideName: 'A', groomName: 'B' })); } catch (e) {} }, opts.auth || null);
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const json = (r, status, body) => r.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  await ctx.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method(), p = u.pathname;
    if (/clerk_clerk-react|@clerk\/clerk-react/.test(u.pathname)) return route.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store' }, body: FAKE_CLERK });
    if (u.origin !== base && req.postData()) log.bodies.push({ p, m, data: req.postData() });
    if (p.startsWith('/api/') && u.origin !== base) {
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (p === '/api/me') return json(route, 200, { couples: [{ couple_id: 'c1', role: opts.role || 'owner' }] });
      if (p === '/api/couples/c1/summary') return json(route, 200, { profile: { bride_name: 'An', groom_name: 'Bình', wedding_date: null, city: 'TP.HCM' }, days_left: null, total_days: 365, done_days: 0,
        budget: { total_tr: 0, spent_tr: 0 }, guests: { capacity: 0, total: 0, yes: 0, pending: 0, no: 0 }, timeline: { total: 0, done: 0 }, vendors: { confirmed: 0, shortlisted: 0, empty: 0 } });
      if (p === '/api/couples/c1/subscription' && m === 'GET') return json(route, 200, { subscription: { plan: null, status: 'trial', expires_at: null, trial_messages_total: 3, trial_messages_used: S.extended && S.exhausted ? 6 : 3, trial_extended: S.extended } });
      if (p === '/api/couples/c1/subscription/trial' && m === 'POST') { log.trials++; S.extended = true; S.exhausted = false; return json(route, 200, { subscription: {} }); }
      if (p === '/api/claim') return S.claim === 200 ? json(route, 200, { claimed: 1 }) : json(route, S.claim, { error: 'boom' });
      if (p === '/api/couples/c1/timeline') return json(route, 200, { phases: [{ id: 'p1', label: 'Chuẩn bị', status: 'active', tasks: [{ id: 't1', text: S.task, done: false }] }], rundown: [] });
      if (p === '/api/couples/c1/guests') return json(route, 200, { guests: [{ id: 'g1', name: 'ZQkhach', side: 'bride', role: 'Bạn', count: 1, status: 'pending' }], capacity: null, summary: { total: 1, yes: 0, pending: 1, no: 0 } });
      if (p === '/api/couples/c1/upgrade-request') return json(route, 200, { upgrade: null });
      if (p === '/api/couples/c1/conversations') return json(route, 200, { conversations: S.convs });
      const mm = /^\/api\/couples\/c1\/conversations\/([^/]+)\/messages$/.exec(p);
      if (mm) return json(route, 200, { conversation: { id: mm[1] }, messages: S.msgs[mm[1]] || [], next_cursor: null });
      if (p === '/api/couples/c1/chat' && m === 'POST') {
        const body = JSON.parse(req.postData() || '{}'); log.chats.push(body);
        if (S.delay) await new Promise((r) => setTimeout(r, S.delay));
        if (S.fail) return json(route, S.fail, { error: 'boom' });
        if (S.exhausted) return json(route, 402, { error: 'trial_exhausted' });
        let id = body.conversationId, ev = '';
        if (!id) { id = `conv-new${++S.seq}`; const c = { id, title: body.message.slice(0, 30) }; S.convs.unshift(c); S.msgs[id] = []; ev += `event: conversation\ndata: ${JSON.stringify(c)}\n\n`; }
        const n = ++S.seq, reply = `Trả lời mới số ${log.chats.length}`;
        (S.msgs[id] = S.msgs[id] || []).push({ id: `s${n}u`, role: 'user', content: body.message }, { id: `s${n}a`, role: 'assistant', content: reply });
        ev += `event: chunk\ndata: ${JSON.stringify({ text: reply })}\n\nevent: done\ndata: {}\n\n`;
        return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: ev });
      }
      return json(route, m === 'GET' ? 404 : 200, m === 'GET' ? { error: 'not_found' } : {});
    }
    return (u.origin === base || /^(data|blob):/.test(req.url())) ? route.continue() : route.abort();
  });
  const url = `${base}/${opts.auth ? '__t315a.html' : '__t315.html'}`;
  await page.goto(url);
  const h = { ctx, page, log, S };
  h.addTab = async () => { const p = await ctx.newPage(); p.setDefaultTimeout(6000); await p.goto(url); return { ctx, page: p, log, S }; };
  return h;
}

const wait = (h, ms = 700) => h.page.waitForTimeout(ms);
const paywall = (h) => h.page.getByText(PAY, { exact: true }).isVisible();
const closeBtn = (h) => h.page.getByRole('button', { name: 'Đóng màn gói', exact: true });

async function openChat(h) {
  const ai = h.page.getByRole('button', { name: /^AI$/ }).first();
  await ai.waitFor({ state: 'visible' }); await wait(h, 400); await ai.click(); await wait(h);
}
async function closeChat(h) { await h.page.getByRole('button', { name: 'Đóng', exact: true }).click(); await wait(h); }
async function openConv(h, title) {
  await h.page.getByRole('button', { name: 'Mở menu' }).first().click(); await wait(h, 400);
  await h.page.getByRole('button', { name: title, exact: true }).click(); await wait(h, 900);
}
async function newConv(h) {
  await h.page.getByRole('button', { name: 'Mở menu' }).first().click(); await wait(h, 400);
  await h.page.getByRole('button', { name: 'Cuộc trò chuyện mới' }).click(); await wait(h, 900);
}
const goHash = async (h, hash) => { await h.page.evaluate((x) => { location.hash = x; }, hash); await wait(h, 900); };
const chatShown = (h) => h.page.evaluate(() => { const i = document.querySelector('input[aria-label="Nhắn cho Tơ Hồng"]'); if (!i) return false; const r = i.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 && r.width > 0; });
const reBtn = (h) => h.page.getByRole('button', { name: RE, exact: true });
// Chạm đúp đúng vị trí nút (kể cả khi nút đã khoá): hai lần chạm thật cách nhau 40ms.
async function doubleTap(h, loc) {
  await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await h.page.mouse.click(x, y); await wait(h, 40); await h.page.mouse.click(x, y); await wait(h, 300);
}
// Mọi chỗ lưu của trình duyệt (trừ kho riêng của Clerk giả) có chứa một trong các chuỗi.
const stored = (h, words) => h.page.evaluate((words) => {
  const out = [];
  for (const s of [localStorage, sessionStorage]) for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k === '__fc') continue; if (words.some((w) => (k + (s.getItem(k) || '')).includes(w))) out.push(k); }
  return out;
}, words);
// Sau khi đăng xuất / khách đăng nhập: không còn câu ở bộ nhớ trình duyệt, ở cuộc mới, ở cuộc cũ, ở mạng.
async function expectGone(h, where, since) {
  const k = await stored(h, [Q, QN]);
  must(!k.length, `${where}: chữ câu còn trong bộ nhớ trình duyệt (${k.join(',')})`);
  await wait(h, 600);
  if (!(await chatShown(h))) await openChat(h);
  await dismiss(h);
  const none = async (w) => { const t = await thread(h); must(!t.all.includes(Q) && !t.all.includes(QN) && !t.un.length && !t.re.length, `${w}: còn câu chưa trả lời trên màn hình`); };
  await none(`${where}, cuộc đang mở`);
  await closeChat(h); await openConv(h, OLD); await dismiss(h); await none(`${where}, mở cuộc cũ`);
  await closeChat(h); await newConv(h); await dismiss(h); await none(`${where}, cuộc mới`);
  const leak = h.log.bodies.slice(since).filter((b) => b.data.includes(Q) || b.data.includes(QN));
  must(!leak.length, `${where}: chữ câu bị gửi tới ${leak.map((b) => b.p).join(',')}`);
}
// Hai câu chưa trả lời: một ở cuộc đã lưu, một ở cuộc chưa lưu (đang mở).
async function holdTwo(h) {
  await startOld(h); await send(h, Q); await dismiss(h); await expectUnanswered(h, [Q], 'trước khi đổi đăng nhập (cuộc cũ)');
  await closeChat(h); await newConv(h); await dismiss(h); await send(h, QN); await dismiss(h); await expectUnanswered(h, [QN], 'trước khi đổi đăng nhập (cuộc mới)');
}
async function uiLogout(h) {
  if (await chatShown(h)) await closeChat(h);
  await h.page.getByRole('button', { name: 'Mở menu' }).first().click(); await wait(h, 400);
  await h.page.getByRole('button', { name: /^Đăng xuất$/ }).click();
  await h.page.getByRole('button', { name: /^Xác nhận đăng xuất$/ }).click(); await wait(h, 2500);
  must(await h.page.evaluate(() => !window.__fakeClerk.signedIn), 'tiền đề: chưa đăng xuất được');
}
// Đóng màn gói để chuẩn bị ca (c1 kiểm riêng nút X). Chưa có nút X thì dùng Back để eval còn đo được tiêu chí của chính nó.
async function dismiss(h) {
  if (!(await paywall(h))) return;
  if (await closeBtn(h).count()) await closeBtn(h).click(); else await h.page.goBack();
  await wait(h);
  must(!(await paywall(h)), 'không đóng được màn gói');
}
async function send(h, text) {
  const box = h.page.getByRole('textbox', { name: 'Nhắn cho Tơ Hồng' });
  await box.fill(text); await box.press('Enter'); await wait(h, 1100);
}
// Bắt đầu: tải app hết lượt, mở chat, đóng màn gói, mở cuộc cũ.
async function startOld(h) { await openChat(h); await dismiss(h); await closeChat(h); await openConv(h, OLD); await dismiss(h); }

// Ảnh chụp luồng tin trong khung chat (vùng cuộn nằm cạnh ô nhập).
function thread(h) {
  return h.page.evaluate(([UN, RE]) => {
    const input = document.querySelector('input[aria-label="Nhắn cho Tơ Hồng"]');
    let root = input, sc = null;
    while (root && !sc) { root = root.parentElement; sc = root && [...root.querySelectorAll('div')].find((d) => getComputedStyle(d).overflowY === 'auto' && !d.contains(input)); }
    const items = [];
    const walk = (el) => {
      const t = (el.textContent || '').trim();
      const own = el.tagName === 'BUTTON' || el.children.length === 0 || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own) { const r = el.getBoundingClientRect(); if (t && r.width && r.height) items.push({ t, btn: el.tagName === 'BUTTON', y: r.top, b: r.bottom }); return; }
      [...el.children].forEach(walk);
    };
    [...sc.children].forEach(walk);
    return { items, all: sc.innerText || '', draft: input.value, un: items.filter((i) => i.t === UN), re: items.filter((i) => i.btn && i.t === RE) };
  }, [UN, RE]);
}
// Đúng các câu chưa trả lời này, theo thứ tự, mỗi câu một lần, dấu + nút ngay dưới nó, nằm sau mọi tin đã nhận.
async function expectUnanswered(h, list, where) {
  const t = await thread(h);
  must(t.un.length === list.length, `${where}: cần ${list.length} dòng "${UN}", thấy ${t.un.length}`);
  must(t.re.length === list.length, `${where}: cần ${list.length} nút "${RE}", thấy ${t.re.length}`);
  const pos = [];
  for (const q of [...new Set(list)]) {
    const f = t.items.filter((i) => i.t === q);
    must(f.length === list.filter((x) => x === q).length, `${where}: câu "${q}" hiện ${f.length} lần`);
    pos.push(...f.map((i) => ({ q, y: i.y, b: i.b })));
  }
  pos.sort((a, b) => a.y - b.y);
  must(pos.map((p) => p.q).join('|') === list.join('|'), `${where}: sai thứ tự câu chưa trả lời`);
  pos.forEach((p, k) => {
    const next = pos[k + 1] ? pos[k + 1].y : Infinity;
    for (const [name, arr] of [[UN, t.un], [RE, t.re]]) must(arr[k].y >= p.b - 2 && arr[k].y < next, `${where}: "${name}" không nằm ngay dưới câu "${p.q}"`);
  });
  if (list.length) for (const i of t.items) if (/(hỏi cũ số|trả lời cũ số|Trả lời mới số)/.test(i.t)) must(i.y < pos[0].y, `${where}: tin đã nhận "${i.t}" nằm sau câu chưa trả lời`);
  return t;
}
// Phần tử chữ này nhìn thấy được (không bị gì che) sau khi cuộn tới.
async function uncovered(h, text) {
  const l = h.page.getByText(text, { exact: true });
  if (!(await l.count())) return false;
  await l.first().scrollIntoViewIfNeeded(); await wait(h, 150);
  return l.first().evaluate((e) => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!top && (e === top || e.contains(top)); });
}
async function clickClose(h, where) {
  must(await closeBtn(h).count() === 1, `${where}: không có đúng một nút "Đóng màn gói"`);
  const bb = await closeBtn(h).boundingBox();
  must(bb && bb.width >= 44 && bb.height >= 44, `${where}: vùng bấm nút đóng ${bb && Math.round(bb.width)}x${bb && Math.round(bb.height)} < 44x44`);
  await closeBtn(h).click(); await wait(h);
  must(!(await paywall(h)), `${where}: bấm nút đóng mà màn gói còn`);
}

const CASES = {
  async 1(nh) {
    for (const v of [{}, { extended: true }, { role: 'viewer' }]) {
      const h = await nh(v), tag = JSON.stringify(v);
      await openChat(h); must(await paywall(h), `${tag}: hết lượt mà không thấy màn gói`);
      await clickClose(h, tag);
      must(await h.page.getByRole('button', { name: 'Đóng', exact: true }).isVisible(), `${tag}: khung chat bị đóng theo`);
      await closeChat(h); await openConv(h, OLD);
      must(!(await paywall(h)), `${tag}: màn gói tự bật lại khi mở cuộc cũ`);
      must(await uncovered(h, 'A hỏi cũ số 1'), `${tag}: không đọc được tin đầu`);
      must(await uncovered(h, 'A trả lời cũ số 8'), `${tag}: không đọc được tin cuối`);
      // Đóng lần nữa sau khi bị từ chối
      await send(h, Q); must(await paywall(h), `${tag}: gửi khi hết lượt mà không ra màn gói`);
      await clickClose(h, tag + ' lần hai');
      must(await uncovered(h, 'A trả lời cũ số 8'), `${tag}: sau lần đóng hai không đọc được`);
    }
    // X đúng bằng Back một bước: Trang chủ → Kế hoạch → chat (+ màn gói). Sau X: Back đóng chat, Back nữa về Trang chủ.
    for (const again of [false, true]) {
      const h = await nh(), tag = again ? 'màn gói hiện lại sau khi bị từ chối' : 'màn gói lúc mở chat';
      await goHash(h, '#/ke-hoach'); await openChat(h); must(await paywall(h), `${tag}: không thấy màn gói`);
      await clickClose(h, tag);
      if (again) { await send(h, Q); must(await paywall(h), `${tag}: không thấy màn gói`); await clickClose(h, tag); }
      must(await chatShown(h), `${tag}: sau X không còn ở khung chat`);
      await h.page.goBack(); await wait(h);
      must(!(await chatShown(h)), `${tag}: Back sau X không đóng chat (bước chết)`);
      must(!(await paywall(h)) && h.page.url().endsWith('#/ke-hoach'), `${tag}: Back sau X đi quá một bước hoặc màn gói quay lại (${h.page.url()})`);
      await h.page.goBack(); await wait(h);
      must(h.page.url().endsWith('#/trang-chu'), `${tag}: Back lần hai không về Trang chủ (${h.page.url()})`);
    }
  },
  async 2(nh) {
    const h = await nh(); await startOld(h); await send(h, Q);
    must(await paywall(h), 'gửi khi hết lượt mà không ra màn gói'); await dismiss(h);
    await expectUnanswered(h, [Q], 'sau khi đóng màn gói');
    await closeChat(h); await openChat(h); await dismiss(h);
    await expectUnanswered(h, [Q], 'sau khi đóng/mở khung chat');
    // cuộc chưa lưu
    await closeChat(h); await newConv(h); await dismiss(h); await send(h, QN); await dismiss(h);
    await expectUnanswered(h, [QN], 'cuộc chưa lưu');
    await closeChat(h); await openChat(h); await dismiss(h);
    await expectUnanswered(h, [QN], 'cuộc chưa lưu sau đóng/mở khung chat');
  },
  async 3(nh) {
    const h = await nh(); await startOld(h);
    await send(h, Q); await dismiss(h); await send(h, Q2); await dismiss(h);
    await expectUnanswered(h, [Q, Q2], 'ngay sau khi gửi');
    await closeChat(h); await openConv(h, OTHER); await dismiss(h);
    await expectUnanswered(h, [], 'cuộc khác');
    must(!(await thread(h)).all.includes(Q), 'câu lọt sang cuộc khác');
    await closeChat(h); await openConv(h, OLD); await dismiss(h);
    await expectUnanswered(h, [Q, Q2], 'mở lại cuộc cũ');
    await h.page.reload(); await wait(h, 900); await openChat(h); await dismiss(h); await closeChat(h); await openConv(h, OLD); await dismiss(h);
    await expectUnanswered(h, [Q, Q2], 'sau khi tải lại app');
    must(h.log.chats.length === 2, `có ${h.log.chats.length} yêu cầu chat, chỉ được 2 (hai lần người dùng gửi)`);
    const leak = h.log.bodies.filter((b) => !b.p.endsWith('/chat') && (b.data.includes(Q) || b.data.includes(Q2)));
    must(!leak.length, 'chữ câu chưa trả lời bị gửi tới ' + leak.map((b) => b.p).join(','));
    const st = await h.page.evaluate(async (q) => {
      const hits = [];
      for (const [kind, s] of [['local', localStorage], ['session', sessionStorage]]) for (let i = 0; i < s.length; i++) {
        const k = s.key(i), v = s.getItem(k) || '';
        if ((k + v).includes(q) || (k + v).includes(JSON.stringify(q).slice(1, -1))) hits.push({ kind, k });
      }
      return { hits, idb: indexedDB.databases ? (await indexedDB.databases()).length : 0, cookie: document.cookie };
    }, Q);
    must(st.hits.length > 0, 'không thấy câu trong localStorage/sessionStorage (spec: giữ ở đó để đăng xuất xoá được)');
    const bad = st.hits.filter((x) => !x.k.startsWith('th_') || ['th_guest_token', 'th_anon_id', 'th_install_hint_off'].includes(x.k));
    must(!bad.length, 'câu nằm ở khoá đăng xuất không xoá: ' + bad.map((x) => x.k).join(','));
    must(st.idb === 0 && !st.cookie, 'không được dùng IndexedDB/cookie');
    // Rời cuộc trước khi server kịp từ chối: câu vẫn còn
    const h2 = await nh(); await startOld(h2);
    h2.S.delay = 6000; await send(h2, Q); await closeChat(h2); await openConv(h2, OTHER); await dismiss(h2); await wait(h2, 6500); await dismiss(h2);
    await expectUnanswered(h2, [], 'cuộc khác sau khi bị từ chối muộn');
    await closeChat(h2); await openConv(h2, OLD); await dismiss(h2);
    await expectUnanswered(h2, [Q], 'rời cuộc trước khi bị từ chối rồi quay lại');
  },
  async 4(nh) {
    const h = await nh(); await startOld(h); await send(h, Q); await dismiss(h);
    const clean = async (where, banned) => {
      const t = await thread(h);
      must(t.all.includes('Chào hai bạn'), `${where}: không thấy lời chào`);
      for (const s of banned) must(!t.all.includes(s), `${where}: cuộc mới còn "${s}"`);
      must(t.un.length === 0 && t.re.length === 0, `${where}: cuộc mới còn "${UN}"/"${RE}"`);
      must(t.draft === '', `${where}: ô nhập không trống`);
      must(!(await paywall(h)), `${where}: màn gói tự bật lại`);
    };
    await closeChat(h); await newConv(h); await clean('sau cuộc cũ', [Q, 'hỏi cũ số']);
    await send(h, QN); await dismiss(h); await expectUnanswered(h, [QN], 'cuộc chưa lưu');
    await closeChat(h); await newConv(h); await clean('cuộc mới lần hai', [Q, QN, 'hỏi cũ số']);
    await closeChat(h); await openConv(h, OLD); await dismiss(h);
    await expectUnanswered(h, [Q], 'quay lại cuộc cũ');
  },
  async 5(nh) {
    let h = await nh(); await startOld(h); await send(h, Q); await dismiss(h);
    const re = () => h.page.getByRole('button', { name: RE, exact: true });
    must(await re().count() === 1, `không có nút "${RE}"`);
    await re().click(); await wait(h, 1100);
    must(await paywall(h), 'gửi lại khi còn hết lượt mà không ra màn gói'); await dismiss(h);
    await expectUnanswered(h, [Q], 'gửi lại bị từ chối');
    for (const code of [500, 429]) {
      h.S.fail = code; await re().click(); await wait(h, 1100); await dismiss(h);
      await expectUnanswered(h, [Q], `gửi lại gặp ${code}`);
    }
    h.S.fail = null; h.S.exhausted = false;
    const before = h.log.chats.length;
    await re().click(); await wait(h, 1300);
    must(h.log.chats.length === before + 1, 'một lần bấm phải đúng một yêu cầu chat');
    const last = h.log.chats.at(-1);
    must(last.message === Q && last.conversationId === 'conv-old', `gửi sai: ${JSON.stringify([last.message, last.conversationId])}`);
    const done = async (where) => {
      const t = await expectUnanswered(h, [], where);
      must(t.items.filter((i) => i.t === Q).length === 1, `${where}: câu không hiện đúng một lần`);
      must(t.all.includes(`Trả lời mới số ${before + 1}`), `${where}: không thấy câu trả lời`);
    };
    await done('gửi lại được nhận');
    await h.page.reload(); await wait(h, 900); await openChat(h); await dismiss(h); await closeChat(h); await openConv(h, OLD); await dismiss(h);
    await done('sau tải lại');
    // Gửi lại rồi rời cuộc trước khi server trả lời: được nhận thì không còn dấu, không nhân bản
    const h3 = await nh(); await startOld(h3); await send(h3, Q); await dismiss(h3);
    h3.S.exhausted = false; h3.S.delay = 5000;
    await h3.page.getByRole('button', { name: RE, exact: true }).click(); await wait(h3, 500); await closeChat(h3); await openConv(h3, OTHER); await dismiss(h3); await wait(h3, 5500);
    h3.S.delay = 0; await closeChat(h3); await openConv(h3, OLD); await dismiss(h3);
    const t3 = await expectUnanswered(h3, [], 'rời cuộc khi đang gửi lại');
    must(t3.items.filter((i) => i.t === Q).length === 1, `rời cuộc khi đang gửi lại: câu hiện ${t3.items.filter((i) => i.t === Q).length} lần`);
    // Chạm đúp: đúng một yêu cầu; nút khoá tới khi có kết quả, kể cả rời cuộc rồi quay lại
    for (const accepted of [false, true]) {
      const d = await nh(), tag = accepted ? 'chạm đúp (được nhận)' : 'chạm đúp (bị từ chối)';
      await startOld(d); await send(d, Q); await dismiss(d);
      d.S.exhausted = !accepted; d.S.delay = 7000;
      const n0 = d.log.chats.length;
      await doubleTap(d, reBtn(d));
      must(d.log.chats.length === n0 + 1, `${tag}: ${d.log.chats.length - n0} yêu cầu, cần đúng 1`);
      must(await reBtn(d).count() === 1 && await reBtn(d).isDisabled(), `${tag}: ngay sau khi bấm nút "${RE}" phải còn đó và bị vô hiệu`);
      await closeChat(d); await openConv(d, OTHER); await dismiss(d); await closeChat(d); await openConv(d, OLD); await dismiss(d);
      if (await reBtn(d).count()) { must(await reBtn(d).last().isDisabled(), `${tag}: rời cuộc rồi quay lại, nút "${RE}" bấm được khi yêu cầu cũ chưa xong`); await doubleTap(d, reBtn(d).last()); }
      must(d.log.chats.length === n0 + 1, `${tag}: rời rồi quay lại gửi thêm được yêu cầu`);
      await wait(d, 7000); await dismiss(d);
      if (accepted) must(await reBtn(d).count() === 0 && (await thread(d)).un.length === 0, `${tag}: được nhận rồi mà màn đang mở vẫn còn "${UN}"/"${RE}"`);
      if (accepted) { d.S.delay = 0; await closeChat(d); await openConv(d, OLD); await dismiss(d); const t = await expectUnanswered(d, [], tag); must(t.items.filter((i) => i.t === Q).length === 1, `${tag}: câu không hiện đúng một lần`); }
      else { await expectUnanswered(d, [Q], tag); must(await reBtn(d).isEnabled(), `${tag}: bị từ chối xong nút "${RE}" vẫn khoá`); }
    }
    // Đang có câu trả lời khác chạy: nút vô hiệu, bấm không gửi
    const b = await nh(); await startOld(b); await send(b, Q); await dismiss(b);
    b.S.exhausted = false; b.S.delay = 5000;
    await send(b, Q2);
    must(await reBtn(b).count() === 1 && await reBtn(b).isDisabled(), `đang có câu trả lời khác chạy mà nút "${RE}" không bị vô hiệu`);
    const m0 = b.log.chats.length; await doubleTap(b, reBtn(b));
    must(b.log.chats.length === m0, 'bấm nút bị khoá vẫn gửi yêu cầu');
    await wait(b, 5000); must(await reBtn(b).isEnabled(), `câu kia xong mà nút "${RE}" vẫn khoá`);
    // cuộc chưa lưu được lưu nhờ một câu sau: câu chưa trả lời đi theo
    h = await nh(); await openChat(h); await dismiss(h); await send(h, QN); await dismiss(h);
    await expectUnanswered(h, [QN], 'cuộc chưa lưu');
    h.S.exhausted = false; await send(h, Q2);
    await expectUnanswered(h, [QN], 'cuộc vừa được lưu');
    await h.page.reload(); await wait(h, 900); await openChat(h); await dismiss(h); await closeChat(h); await openConv(h, Q2); await dismiss(h);
    await expectUnanswered(h, [QN], 'mở lại cuộc vừa lưu');
  },
  async 6(nh) {
    const h = await nh(); await openChat(h); must(await paywall(h), 'không thấy màn gói'); await clickClose(h, 'lần đầu');
    await closeChat(h); await openConv(h, OLD);
    await send(h, Q); must(await paywall(h), 'gửi khi hết lượt mà không ra màn gói'); await clickClose(h, 'sau khi bị từ chối');
    await closeChat(h); await openChat(h); await h.page.reload(); await wait(h, 900);
    await openChat(h); await dismiss(h); await closeChat(h); await openConv(h, OLD); await dismiss(h);
    must(h.log.chats.length === 1 && h.log.trials === 0, `đóng/đọc/tải lại đã gửi thêm: chat=${h.log.chats.length} (cần 1), gia hạn=${h.log.trials} (cần 0)`);
    await send(h, Q2);
    must(await paywall(h), 'gửi tiếp khi hết lượt mà không ra màn gói');
    must(h.log.chats.length === 2 && h.log.trials === 0, 'sai số yêu cầu sau lần gửi thứ hai');
    await h.page.getByText('Thử thêm 3 lượt · miễn phí', { exact: true }).click(); await wait(h, 1500);
    must(h.log.trials === 1, `gia hạn thử gọi ${h.log.trials} lần`);
    must(h.log.chats.length === 2, 'có thêm lượt thì câu bị tự gửi');
    await expectUnanswered(h, [Q, Q2], 'sau khi thử thêm lượt');
  },
  async 7(nh) {
    const signed = { auth: { startUser: 'user_A', mode: 'spa' } };
    // Cùng tab, hai kiểu đăng xuất của Clerk
    for (const mode of ['spa', 'clerk5']) {
      const h = await nh({ auth: { startUser: 'user_A', mode } }), tag = `đăng xuất cùng tab (${mode})`;
      await holdTwo(h);
      await h.page.reload(); await wait(h, 900); await openChat(h); await dismiss(h); await closeChat(h); await openConv(h, OLD); await dismiss(h);
      await expectUnanswered(h, [Q], 'đang đăng nhập, tải lại app');
      await closeChat(h); await newConv(h); await dismiss(h); await send(h, QN); await dismiss(h);
      const since = h.log.bodies.length;
      await uiLogout(h); await expectGone(h, tag, since);
    }
    { // Tab khác: tab 2 đang giữ câu trong bộ nhớ app, không tải lại
      const h = await nh(signed), tag = 'đăng xuất ở tab khác';
      await wait(h, 600); const t2 = await h.addTab(); await holdTwo(t2);
      const since = h.log.bodies.length;
      await uiLogout(h);
      must(await t2.page.evaluate(() => !window.__fakeClerk.signedIn), 'tiền đề: tab 2 không nhận đăng xuất');
      await expectGone(t2, tag, since);
    }
    { // Phiên hết hạn khi chat đang mở; và lời từ chối về muộn không được ghi lại
      const h = await nh(signed), tag = 'phiên hết hạn';
      await holdTwo(h);
      h.S.delay = 6000; await closeChat(h); await openConv(h, OLD); await dismiss(h); await send(h, Q);
      const since = h.log.bodies.length;
      await h.page.evaluate(() => window.__fakeClerk.expire()); await wait(h, 800);
      const k = await stored(h, [Q, QN]); must(!k.length, `${tag}: ngay khi hết hạn chữ câu vẫn còn (${k.join(',')})`);
      await wait(h, 6500); h.S.delay = 0;
      await expectGone(h, tag + ', sau lời từ chối muộn', since);
    }
  },
  async 8(nh) {
    const guest = { auth: { startUser: null, mode: 'spa' } };
    // Khách: đóng được màn gói, câu được giữ qua tải lại, dưới khoá xoá được
    const h = await nh(guest); await openChat(h); must(await paywall(h), 'khách: không thấy màn gói'); await clickClose(h, 'khách');
    await closeChat(h); await openConv(h, OLD); await send(h, Q); await dismiss(h);
    await h.page.reload(); await wait(h, 900); await openChat(h); await dismiss(h); await closeChat(h); await openConv(h, OLD); await dismiss(h);
    await expectUnanswered(h, [Q], 'khách, sau tải lại');
    const k = await stored(h, [Q]);
    must(k.length && k.every((x) => x.startsWith('th_') && !['th_guest_token', 'th_anon_id', 'th_install_hint_off'].includes(x)), `khách: câu phải nằm ở khoá th_ không phải khoá thiết bị (thấy ${k.join(',') || 'không có'})`);
    // Khách đăng nhập: tại chỗ (gộp được / gộp lỗi) và qua trang đăng nhập rồi quay về (tải lại)
    for (const [way, claim] of [['tại chỗ', 200], ['tại chỗ', 500], ['quay về sau tải lại', 200], ['quay về sau tải lại', 500]]) {
      const g = await nh({ ...guest, claim }), tag = `khách đăng nhập ${way}, gộp ${claim === 200 ? 'được' : 'lỗi'}`;
      await holdTwo(g);
      const since = g.log.bodies.length;
      if (way === 'tại chỗ') await g.page.evaluate(() => window.__fakeClerk.signIn('user_A'));
      else { await g.page.evaluate(() => sessionStorage.setItem('__fc', JSON.stringify({ signedIn: true, userId: 'user_A', signOutCalls: 0 }))); await g.page.reload(); }
      await wait(g, 2500);
      must(await g.page.evaluate(() => window.__fakeClerk.signedIn), 'tiền đề: chưa đăng nhập được');
      await expectGone(g, tag, since);
    }
  },
  async 9(nh) {
    const h = await nh();
    // Mở chat từ một màn (đặt ngữ cảnh theo màn) rồi mở cuộc cũ.
    const openOldFrom = async (hash) => { await goHash(h, hash); await openChat(h); await dismiss(h); await closeChat(h); await openConv(h, OLD); await dismiss(h); };
    const reloadTo = async (hash) => { await h.page.reload(); await wait(h, 900); await openOldFrom(hash); };
    const KW = 'Danh sách khách mời còn thiếu ai';
    // [câu, màn lúc hỏi, màn lúc gửi lại, chủ đề lúc đầu (null = không kèm)]
    const rows = [[Q, '#/ke-hoach', '#/khach-moi', 'timeline'], [Q2, '#/trang-chu', '#/ke-hoach', null], [KW, '#/trang-chu', '#/ke-hoach', 'guests']];
    let first = true;
    for (const [text, from, to, mod] of rows) {
      h.S.exhausted = true; h.S.task = 'ZQviec cu';
      if (first) { await openOldFrom(from); first = false; } else await reloadTo(from);
      await send(h, text); must(await paywall(h), `"${text}": không bị từ chối`); await dismiss(h);
      const orig = h.log.chats.at(-1);
      must((orig.context?.module ?? null) === mod, `tiền đề: "${text}" lúc đầu kèm ${orig.context?.module}`);
      const t = await thread(h);
      must(t.re.length === 1, `"${text}": cần đúng một nút "${RE}", thấy ${t.re.length}`);
      const after = t.items.filter((i) => i.y > t.items.find((x) => x.t === text).b - 2).map((i) => i.t);
      must(after.join('|') === `${UN}|${RE}`, `"${text}": dưới câu bị từ chối còn thứ khác (${after.join(', ')})`);
      const kept = await stored(h, ['ZQviec', 'ZQkhach']);
      must(!kept.length, `"${text}": dữ liệu ngữ cảnh bị lưu trên máy (${kept.join(',')})`);
      h.S.task = 'ZQviec moi';
      await reloadTo(to);
      h.S.exhausted = false; const n = h.log.chats.length;
      await reBtn(h).click(); await wait(h, 1300);
      must(h.log.chats.length === n + 1, `"${text}": gửi lại không ra đúng một yêu cầu`);
      const again = h.log.chats.at(-1);
      must(again.message === text && again.conversationId === 'conv-old', `"${text}": gửi lại sai câu hoặc sai cuộc`);
      must((again.context?.module ?? null) === mod, `"${text}": gửi lại từ ${to} kèm chủ đề ${again.context?.module ?? 'không'}, lúc đầu ${mod ?? 'không'}`);
      if (mod === 'timeline') must(JSON.stringify(again.context).includes('ZQviec moi'), `"${text}": dữ liệu kèm theo không phải dữ liệu hiện tại`);
      await closeChat(h);
    }
  },
};

(async () => {
  const n = arg('--only', null);
  if (!CASES[n]) { console.log('FAIL cần --only 1..9'); process.exit(2); }
  const dev = await startViteDev({ repo: REPO, files: { '__t315.html': HTML, '__t315.jsx': JSX, '__t315a.html': AUTH_HTML, '__t315a.jsx': AUTH_JSX } }).catch((e) => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await pw().chromium.launch();
  let rc = 0; const made = [];
  try {
    await CASES[n](async (o) => { const h = await open(browser, dev.url, o); made.push(h); return h; });
    console.log('PASS c' + n);
  } catch (e) { rc = 1; console.log(`FAIL c${n} ` + (e instanceof Fail ? e.message : 'lỗi khi thao tác: ' + String(e.message).split('\n').slice(0, 3).join(' '))); }
  finally { await browser.close(); await dev.stop(); }
  process.exit(rc);
})();
