// T-315 eval tầng 1. Mount <App/> bằng vite dev, giả /api/* (cả chat SSE và 402 hết lượt). Không dữ liệu thật, không mạng ngoài.
// Đo qua chữ / vai trò trợ năng / hình học; không khoá testid. Chạy: node eval/T-315/check.cjs --only N [--repo <front>]
const path = require('path'), { createRequire } = require('module');
const { startViteDev } = require('../_lib/vite_dev.cjs');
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
class Fail extends Error {}
const must = (c, m) => { if (!c) throw new Fail(m); };

function history(tag) {
  const out = [];
  for (let i = 1; i <= 8; i++) out.push({ id: `${tag}u${i}`, role: 'user', content: `${tag} hỏi cũ số ${i}` }, { id: `${tag}a${i}`, role: 'assistant', content: `${tag} trả lời cũ số ${i}` });
  return out;
}

async function open(browser, base, opts = {}) {
  const S = { exhausted: true, extended: !!opts.extended, fail: null, seq: 0,
    convs: [{ id: 'conv-old', title: OLD }, { id: 'conv-two', title: OTHER }], msgs: { 'conv-old': history('A'), 'conv-two': history('B') } };
  const log = { chats: [], trials: 0, bodies: [] };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
  const page = await ctx.newPage(); page.setDefaultTimeout(6000);
  await ctx.addInitScript(() => { try { localStorage.setItem('th_user', JSON.stringify({ brideName: 'A', groomName: 'B' })); } catch (e) {} });
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const json = (r, status, body) => r.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  await page.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method(), p = u.pathname;
    if (u.origin !== base && req.postData()) log.bodies.push({ p, m, data: req.postData() });
    if (p.startsWith('/api/') && u.origin !== base) {
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (p === '/api/me') return json(route, 200, { couples: [{ couple_id: 'c1', role: opts.role || 'owner' }] });
      if (p === '/api/couples/c1/summary') return json(route, 200, { profile: { bride_name: 'An', groom_name: 'Bình', wedding_date: null, city: 'TP.HCM' }, days_left: null, total_days: 365, done_days: 0,
        budget: { total_tr: 0, spent_tr: 0 }, guests: { capacity: 0, total: 0, yes: 0, pending: 0, no: 0 }, timeline: { total: 0, done: 0 }, vendors: { confirmed: 0, shortlisted: 0, empty: 0 } });
      if (p === '/api/couples/c1/subscription' && m === 'GET') return json(route, 200, { subscription: { plan: null, status: 'trial', expires_at: null, trial_messages_total: 3, trial_messages_used: S.extended && S.exhausted ? 6 : 3, trial_extended: S.extended } });
      if (p === '/api/couples/c1/subscription/trial' && m === 'POST') { log.trials++; S.extended = true; S.exhausted = false; return json(route, 200, { subscription: {} }); }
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
  await page.goto(`${base}/__t315.html`);
  return { ctx, page, log, S };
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
};

(async () => {
  const n = arg('--only', null);
  if (!CASES[n]) { console.log('FAIL cần --only 1..6'); process.exit(2); }
  const dev = await startViteDev({ repo: REPO, files: { '__t315.html': HTML, '__t315.jsx': JSX } }).catch((e) => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await pw().chromium.launch();
  let rc = 0; const made = [];
  try {
    await CASES[n](async (o) => { const h = await open(browser, dev.url, o); made.push(h); return h; });
    console.log('PASS c' + n);
  } catch (e) { rc = 1; console.log(`FAIL c${n} ` + (e instanceof Fail ? e.message : 'lỗi khi thao tác: ' + String(e.message).split('\n').slice(0, 3).join(' '))); }
  finally { await browser.close(); await dev.stop(); }
  process.exit(rc);
})();
