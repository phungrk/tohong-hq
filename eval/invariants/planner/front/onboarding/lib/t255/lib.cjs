// T-255: khung đo hành vi onboarding. Build front bằng vite (harness T-061 đã có), API giả CÓ TRẠNG THÁI qua page.route (http://api.test), Chromium 390x844.
// Chỉ đo cái người dùng thấy và các yêu cầu HTTP tới API (hợp đồng API không đổi): không đọc mã nguồn, không bám class/DOM, không gọi hàm nội bộ.
// Phần tử tìm theo chữ/nhãn: nút "Bắt đầu", "Tiếp theo", "Bỏ qua", "Thử lại", chữ "BƯỚC n / 3", "Chưa lưu được hồ sơ".
const path = require('path');
// Bản chụp cố định của eval/T-255/lib.cjs cho bất biến planner/front/onboarding (spec-critic, Spec Gate T-255 v3, 2026-11-29).
// Tìm gốc tohong-hq bằng cách dò ngược tới scripts/gate.py (ADR-070), không đếm cấp: chạy được ở bat-bien-cho-merge/ lẫn trong bể.
const HQ = (() => { const fs = require('fs'); let d = __dirname; while (d !== path.dirname(d)) { if (fs.existsSync(path.join(d, 'scripts', 'gate.py'))) return d; d = path.dirname(d); } throw new Error('không tìm thấy gốc tohong-hq'); })();
const L = require(path.join(HQ, 'eval', 'invariants', 'planner', 'front', 'loading', 'lib', 't061', 'lib.cjs'));

const BASE_API = 'http://api.test';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

/** Máy chủ giả có trạng thái. opts:
 *  couples: [{id, profile?}] couple đã có trên server (me trả về); me: 'ok' | 'http500' | 'abort' (đổi được lúc chạy qua S.api.me)
 *  failPost / failPatch: số lần đầu tiên bị trả 500; delaySave: ms trễ của POST/PATCH hồ sơ */
function mockApi(opts = {}) {
  const A = { me: opts.me || 'ok', couples: (opts.couples || []).map((c) => ({ ...c })), failPost: opts.failPost || 0, failPatch: opts.failPatch || 0, delaySave: opts.delaySave || 0, meDelay: opts.meDelay || 0, lateCouples: opts.lateCouples || null, reqs: [], created: 0 };
  A.count = (re) => A.reqs.filter((k) => re.test(k.key)).length;
  A.posts = () => A.reqs.filter((k) => k.key === 'POST /api/couples');
  A.patches = () => A.reqs.filter((k) => /^PATCH \/api\/couples\/[^/]+$/.test(k.key));
  A.handle = async (route) => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
    const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: CORS, body: JSON.stringify(o) });
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    let body = null; try { body = req.postDataJSON(); } catch { /* không có thân */ }
    A.reqs.push({ t: Date.now(), key: `${m} ${p}`, body });
    if (p === '/api/me') {
      if (A.meDelay) await new Promise((r) => setTimeout(r, A.meDelay));
      if (A.me === 'hang') return new Promise(() => {});
      if (A.lateCouples && A.count(/^GET \/api\/me$/) >= 2) { for (const c of A.lateCouples) if (!A.couples.find((x) => x.id === c.id)) A.couples.push({ ...c }); }
      if (A.me === 'abort') return route.abort('connectionrefused');
      if (A.me === 'http500') return json({ error: 'boom' }, 500);
      return json({ couples: A.couples.map((c) => ({ couple_id: c.id, role: 'owner' })) });
    }
    if (p === '/api/couples' && m === 'POST') {
      if (A.delaySave) await new Promise((r) => setTimeout(r, A.delaySave));
      if (A.failPost > 0) { A.failPost--; return json({ error: 'boom' }, 500); }
      const id = 'c-new-' + (++A.created); A.couples.push({ id, profile: null }); return json({ couple: { couple_id: id, role: 'owner' } });
    }
    const mm = /^\/api\/couples\/([^/]+)(?:\/(\w+))?$/.exec(p);
    if (mm) {
      const c = A.couples.find((x) => x.id === mm[1]); const sub = mm[2];
      if (!sub && m === 'PATCH') {
        if (A.delaySave) await new Promise((r) => setTimeout(r, A.delaySave));
        if (A.failPatch > 0) { A.failPatch--; return json({ error: 'boom' }, 500); }
        if (!c) return json({ error: 'not_found' }, 404);
        c.profile = { ...(c.profile || {}), ...body }; return json({ ok: true });
      }
      if (!c) return json({ error: 'not_found' }, 404);
      const pr = c.profile; const bud = pr && pr.budget;
      if (sub === 'summary') return json({ profile: { bride_name: 'An', groom_name: 'Bình', wedding_date: pr ? '2027-08-20' : null, city: 'TP.HCM' }, days_left: pr ? 200 : null, total_days: 300, done_days: 100,
        budget: { total_tr: bud || 0, spent_tr: 0 }, guests: { capacity: (pr && pr.guest_count) || 0, total: 0, yes: 0, pending: 0, no: 0 }, timeline: { total: 0, done: 0 }, vendors: { confirmed: 0, shortlisted: 0, empty: 0 } });
      if (sub === 'budget' && m === 'GET') return bud ? json({ total_tr: bud, guests: pr.guest_count || 0, mung_tr: 0, total_estimated_tr: 0, total_variance_tr: bud, budget_used_pct: 0, categories: [
        { id: 'venue', name: `Hạng mục NS${bud}`, pct: 40, priority: 'high', allocated_tr: bud * 0.4, estimated_tr: 0, variance_tr: bud * 0.4, state: 'chua_phan_bo', items: [] }] }) : json({ error: 'none' }, 404);
      if (sub === 'timeline') return m === 'GET' ? json({ updated_at: null }) : json({ ok: true });
      if (sub === 'guests') return json({ guests: [], capacity: (pr && pr.guest_count) || 0 });
      if (sub === 'conversations') return json({ conversations: [] });
      return json({});
    }
    if (p === '/api/vendors/status') return json({ vendors: {} });
    return json({});
  };
  return A;
}

/** Mở trang với API giả. opts: seedUser (object|string|null) đặt th_user MỘT lần (không đè khi reload); hash; query ('?ob=1'). Trả {page, A}. */
async function open(browser, base, A, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(base)) return route.continue();
    if (url.startsWith(BASE_API)) return A.handle(route);
    return route.abort();
  });
  if (opts.seedUser !== undefined && opts.seedUser !== null) {
    await page.addInitScript((v) => { try { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem('th_user', v); sessionStorage.setItem('__seeded', '1'); } } catch { /* */ } }, typeof opts.seedUser === 'string' ? opts.seedUser : JSON.stringify(opts.seedUser));
  }
  await page.goto(base + (opts.query || '/') + (opts.hash ? '#/' + opts.hash : ''));
  return { page, ctx, errors };
}

/** Chữ khớp regex đang NẰM TRONG vùng nhìn thấy (lớp onboarding đóng thì trượt xuống dưới đáy khung nên không tính). */
const seen = (page, re) => page.evaluate(([s, f]) => { const r = new RegExp(s, f); for (const e of document.querySelectorAll('body *')) {
  const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(); if (!own || !r.test(own)) continue;
  const b = e.getBoundingClientRect(); if (b.width < 4 || b.height < 4 || b.top >= innerHeight - 2 || b.bottom <= 0) continue;
  const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
  let o = 1; for (let a = e; a && a.nodeType === 1; a = a.parentElement) o *= parseFloat(getComputedStyle(a).opacity); if (o < 0.05) continue; return true; } return false; }, [re.source, re.flags]);
const waitSeen = async (page, re, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await seen(page, re)) return true; await page.waitForTimeout(100); } return false; };
const STEP = /^BƯỚC \d \/ 3/;
const onboardingShown = async (page) => (await seen(page, STEP)) || (await seen(page, /^Bắt đầu$/));
/** Bấm nút có chữ khớp, chọn nút nằm trên cùng tại tâm (bỏ qua nút cùng tên bị lớp onboarding phủ). */
async function clickTop(page, re, ms = 6000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const pt = await page.evaluate(([s, f]) => { const r = new RegExp(s, f); for (const b of document.querySelectorAll('button')) { if (!r.test(b.textContent.trim())) continue;
      const q = b.getBoundingClientRect(); if (q.width < 4 || q.height < 4 || q.top >= innerHeight || q.bottom <= 0) continue; const x = q.left + q.width / 2, y = q.top + q.height / 2; const t = document.elementFromPoint(x, y); if (t && (t === b || b.contains(t))) return { x, y }; } return null; }, [re.source, re.flags]);
    if (pt) { await page.mouse.click(pt.x, pt.y); return true; }
    await page.waitForTimeout(100);
  }
  return false;
}
/** Đi từ màn chào tới màn chọn gu: tên An / Bình, ngân sách chọn theo nhãn (vd '300 tr'). */
async function toGrid(page, { budget = '300 tr' } = {}) {
  await waitSeen(page, /^Bắt đầu$/); await page.waitForTimeout(600);
  if (!(await clickTop(page, /^Bắt đầu$/))) throw new Error('không thấy nút Bắt đầu');
  if (!(await waitSeen(page, /^BƯỚC 1 \/ 3/))) throw new Error('không tới bước 1');
  await page.waitForTimeout(600);
  await page.getByPlaceholder(/Tên cô dâu/).fill('An'); await page.getByPlaceholder(/Tên chú rể/).fill('Bình');
  if (!(await clickTop(page, /^Tiếp theo/))) throw new Error('không bấm được Tiếp theo (bước 1)');
  if (!(await waitSeen(page, /^BƯỚC 2 \/ 3/))) throw new Error('không tới bước 2');
  await page.waitForTimeout(600);
  if (budget) await clickTop(page, new RegExp('^' + budget.replace(/[.+*?]/g, '\\$&') + '$'));
  if (!(await clickTop(page, /^Tiếp theo/))) throw new Error('không bấm được Tiếp theo (bước 2)');
  if (!(await waitSeen(page, /^BƯỚC 3 \/ 3/))) throw new Error('không tới bước 3 (chọn gu)');
}
/** Bấm nút quay lại không có chữ ở màn gu: nút nằm bên trái và cùng hàng với chữ "BƯỚC 3 / 3". */
async function backFromGrid(page) {
  const lab = () => page.evaluate(() => { const e = [...document.querySelectorAll('*')].find((x) => x.children.length === 0 && /^BƯỚC 3 \/ 3/.test(x.textContent.trim())); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)].join(','); });
  // chờ sheet đứng yên: vị trí nhãn giống nhau qua 3 lần đo cách 120 ms (sheet trượt .32s lúc mở)
  let prev = null, same = 0; for (let i = 0; i < 40 && same < 3; i++) { const p = await lab(); same = p && p === prev ? same + 1 : 0; prev = p; await page.waitForTimeout(120); }
  if (same < 3) return false;
  const pt = await page.evaluate(() => { const lab = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && /^BƯỚC 3 \/ 3/.test(e.textContent.trim()));
    const l = lab.getBoundingClientRect(); let best = null;
    for (const b of document.querySelectorAll('button')) { const q = b.getBoundingClientRect(); if (q.width <= 0 || q.right > l.left + 4 || Math.abs((q.top + q.bottom) / 2 - (l.top + l.bottom) / 2) >= 80) continue;
      const x = q.left + q.width / 2, y = q.top + q.height / 2, t = document.elementFromPoint(x, y); if (!(t && (t === b || b.contains(t)))) continue;
      const d = Math.hypot(l.left - q.right, (q.top + q.bottom) / 2 - (l.top + l.bottom) / 2); if (!best || d < best.d) best = { x, y, d }; } return best; });
  if (!pt) return false; await page.mouse.click(pt.x, pt.y); return true;
}
/** Tích n ảnh ở màn gu theo thứ người dùng thấy: các ảnh nhìn thấy nằm dưới nhãn "BƯỚC 3 / 3", từ trên xuống, trái sang phải; rồi bấm "Xem Gu của tôi". */
async function likePhotos(page, n = 4) {
  const pts = await page.evaluate((n) => { const lab = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && /^BƯỚC 3 \/ 3/.test(e.textContent.trim())); if (!lab) return [];
    const lb = lab.getBoundingClientRect(); const out = [];
    for (const im of document.querySelectorAll('img')) { const r = im.getBoundingClientRect(); if (r.width < 60 || r.height < 40 || r.top < lb.bottom || r.bottom > innerHeight - 100 || r.left < 0) continue; out.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, top: Math.round(r.top), left: r.left }); }
    return out.sort((a, b) => a.top - b.top || a.left - b.left).slice(0, n); }, n);
  if (pts.length < n) return false;
  for (const q of pts) await page.mouse.click(q.x, q.y);
  return clickTop(page, /^Xem Gu/);
}
const goTab = async (page, hash) => { await page.evaluate((h) => { location.hash = '#/' + h; }, hash); await page.waitForTimeout(300); };
const TAB = { home: { hash: 'trang-chu' }, guests: { hash: 'khach-moi' }, budget: { hash: 'ngan-sach', at: /Đã phân bổ/i }, plan: { hash: 'ke-hoach', at: /trong giai đoạn hiện tại/ } };

const fails = [];
const check = (name, ok, extra) => { console.log(`  ${ok ? 'ok' : 'XX'}  ${name}${!ok && extra ? '  :: ' + String(extra).slice(0, 200) : ''}`); if (!ok) fails.push(name + (extra ? ' [' + String(extra).slice(0, 140) + ']' : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = { L, mockApi, open, seen, waitSeen, onboardingShown, clickTop, toGrid, backFromGrid, likePhotos, goTab, TAB, check, fails, sleep, STEP };
