'use strict';
/* T-358: khung đo cho thẻ vendor trong chat. Front thật (vite dev), API giả, ảnh PNG giả, không mạng ngoài.
 * Tên vendor và tên tác giả lấy từ POOL THẬT của tohong-back. Thẻ được đặt trong khung RỘNG NHƯ CHAT THẬT
 * (khung app .app-frame tối đa 768px; AppChat: lề 16px hai bên, avatar 30px + khoảng cách 9px), nên ở 320px thẻ rộng 249px, ở 390px rộng 319px.
 * Đo chữ và hình học trên màn hình; không đọc tên class hay tên hàm nội bộ. Cầu nối duy nhất: các export VendorProvider, ChatActionsCtx, VMatchChatCard.
 * Biến: TOHONG_FRONT_REPO, TOHONG_BACK_REPO, PLAYWRIGHT_PATH; T358_ALL=1 in đủ lỗi. */
const path = require('path');
/* Bản chụp cố định cho bất biến (spec-critic, T-358 Spec Gate vòng 2): dò ngược tới scripts/gate.py, không đếm cấp (INV-004 _shared). */
const fs = require('fs');
const HQ = (() => { let d = __dirname; while (d !== path.dirname(d) && !fs.existsSync(path.join(d, 'scripts', 'gate.py'))) d = path.dirname(d); return d; })();
const F = require(path.join(HQ, 'eval/T-275/thay-the/T-156/lib/f156.cjs')); // chỉ dùng loadPool, PNG, CORS
const { startViteDev } = require(path.join(HQ, 'eval/_lib/vite_dev.cjs'));

const REPO = path.resolve(process.env.TOHONG_FRONT_REPO || path.join(HQ, '..', 'tohong-front'));
const { chromium } = F.repoArgs(['--repo', REPO]);
const WIDTHS = [320, 390];

/* ---------- dữ liệu từ pool thật ---------- */
const pool = F.loadPool();
const byLen = (l) => [...l].sort((a, b) => b.name.length - a.name.length || (a.id < b.id ? -1 : 1));
const hasG = (v) => v.photos?.[0] && F.isG(v.photos[0]) && F.hasAttr(v.photos[0]);
/* bản ghi pool theo tên nguyên văn; pool đổi mà mất tên đó thì dựng bản ghi mang đúng tên đó */
const named = (name, i) => pool.find((v) => v.name === name) || { id: `t358_${i}`, name, category: 'venue', city: 'HCMC', priceMin: 10, priceMax: 20, rating: 0, reviewCount: 0, styles: [], tags: [], photos: [] };
const TRIO = ['Trung Tâm Hội Nghị Yến Tiệc Đại Hỷ Garden', 'Trung Tâm Hội Nghị Yến Tiệc Đại Hỷ Palace', 'Trung Tâm Hội Nghị Tiệc Cưới Eden Plaza Quận 12'].map(named);
const LONGEST = byLen(pool)[0];                                  // tên dài nhất pool (2027-01-01: 118 ký tự, makeup)
const LONG2 = byLen(pool)[1];
const LONG_VENUE = byLen(pool.filter((v) => v.category === 'venue'))[0];
const LONG_CREDIT = [...pool].filter(hasG).sort((a, b) => b.photos[0].attribution.length - a.photos[0].attribution.length || (a.id < b.id ? -1 : 1))[0];
const SHORT = [...pool].filter((v) => v.name.length >= 4).sort((a, b) => a.name.length - b.name.length || (a.id < b.id ? -1 : 1))[0];
const MID = [...pool].filter((v) => v.name.length >= 20 && v.name.length <= 22 && v.name === v.name.normalize('NFC')).sort((a, b) => (a.id < b.id ? -1 : 1))[0];
const SHORT_CREDIT = [...pool].filter((v) => hasG(v) && v.photos[0].attribution.length <= 10 && !v.name.includes(v.photos[0].attribution)).sort((a, b) => (a.id < b.id ? -1 : 1))[0];
const withG = (v, i) => (hasG(v) ? v : { ...v, photos: [{ url: `https://lh3.googleusercontent.com/t358/anh-${i}=s800-w800`, source: 'google', attribution: `Tac Gia ${i}` }] });
/* bản ghi gửi cho app: ghi đè điểm phù hợp và đánh giá theo ca thử */
const rec = (v, score, rating) => { const o = { ...v, _score: score }; if (rating !== undefined) { if (rating === null) { delete o.rating; delete o.reviewCount; } else { o.rating = rating; o.reviewCount = rating ? 12 : 0; } } return o; };

/* ---------- vite + trang ---------- */
const HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}</style></head><body><div id="root"></div><script type="module" src="/__t358.jsx"></script></body></html>`;
const JSX = `
import '/src/index.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { VendorProvider } from '/src/screens/VendorCtx.jsx';
import { ChatActionsCtx, VMatchChatCard } from '/src/screens/chat/VendorChatCards.jsx';
const cat = new URLSearchParams(location.search).get('cat') || 'venue';
function App() {
  const [cards, setCards] = React.useState([{ k: 0, C: VMatchChatCard, p: { catId: cat } }]);
  const push = (C, p) => setCards(c => [...c, { k: c.length, C, p }]);
  return <VendorProvider coupleId="t358"><ChatActionsCtx.Provider value={{ pushUser: () => {}, pushAI: push }}>
    <div className="app-page"><div className="app-frame"><div style={{ padding: '16px 16px 120px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {cards.map(c => <div key={c.k} style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
        <div style={{ width: 30, height: 30, flexShrink: 0 }} />
        <div data-card={c.k} style={{ flex: 1, minWidth: 0 }}><c.C {...c.p} /></div>
      </div>)}
    </div></div></div>
  </ChatActionsCtx.Provider></VendorProvider>;
}
createRoot(document.getElementById('root')).render(<App />);
`;

const fails = [];
const bad = (m) => { if (!fails.includes(m)) fails.push(m); };

async function start() {
  const dev = await startViteDev({ repo: REPO, files: { '__t358.jsx': JSX, '__t358.html': HTML } });
  const br = await chromium.launch();
  const open = async (width, vendors, cat = 'venue') => {
    const ctx = await br.newContext({ viewport: { width, height: 844 } });
    const pg = await ctx.newPage(); pg.setDefaultTimeout(8000);
    await pg.route(/^https:\/\/(lh3\.googleusercontent\.com|www\.marry\.vn)\//, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: F.PNG }));
    const strip = ({ _score, ...v }) => v;
    const match = (v) => ({ totalScore: v._score, scoreBreakdown: {}, reasons: [], whyThisVendor: 'x' });
    await pg.route('http://localhost:8787/**', async (r) => {
      const m = r.request().method(), u = new URL(r.request().url());
      if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: F.CORS });
      const j = (o, status = 200) => r.fulfill({ status, headers: F.CORS, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.pathname === '/api/vendors/match') {
        const ids = u.searchParams.get('ids');
        const list = ids ? vendors.filter((v) => ids.split(',').includes(v.id)) : vendors;
        return j({ vendors: list.map((v) => ({ ...strip(v), match: match(v) })), total: list.length, offset: 0, whyThoseVendors: null });
      }
      const x = u.pathname.match(/^\/api\/vendors\/([^/]+)$/);
      if (x && m === 'GET') { const v = vendors.find((q) => q.id === x[1]); if (v) return j({ vendor: strip(v), match: match(v) }); }
      return j({}, 404);
    });
    await pg.goto(`http://127.0.0.1:${dev.port}/__t358.html?cat=${cat}`, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction((n) => document.querySelectorAll('[data-card="0"] a').length >= n, vendors.length, { timeout: 30000 });
    await pg.waitForTimeout(900);
    await pg.addScriptTag({ content: IN_PAGE });
    return pg;
  };
  return { open, async stop() { try { await br.close(); } catch (e) { /* */ } try { await dev.stop(); } catch (e) { /* */ } } };
}

/* ---------- luồng ---------- */
const openDetail = async (pg) => {
  await pg.locator('[data-card="0"] a').nth(0).click();
  await pg.waitForSelector('[data-card="1"] button', { timeout: 8000 }); await pg.waitForTimeout(900);
};
/* danh sách -> chi tiết vendor đầu -> chọn mọi vendor còn lại -> bảng so sánh (data-card="3") */
const openCompare = async (pg, vendors) => {
  await openDetail(pg);
  await pg.locator('[data-card="1"]').getByRole('button', { name: /So sánh/ }).first().click();
  await pg.waitForFunction((n) => n.every((x) => (document.querySelector('[data-card="2"]')?.textContent || '').includes(x)), vendors.slice(1).map((v) => v.name), { timeout: 15000 });
  for (const v of vendors.slice(1)) await pg.locator('[data-card="2"] button').filter({ hasText: v.name }).first().click();
  await pg.getByRole('button', { name: `So sánh ${vendors.length} vendor` }).click();
  await pg.waitForSelector('[data-card="3"]', { timeout: 8000 }); await pg.waitForTimeout(1500);
};

/* ---------- đo trong trang ---------- */
const IN_PAGE = `
window.T = (() => {
  const norm = (s) => String(s).replace(/\\s+/g, ' ').trim();
  const all = (root) => [root, ...root.querySelectorAll('*')].filter((e) => !(e instanceof SVGElement));
  /* phần tử sâu nhất có textContent chứa s */
  /* bỏ qua dòng ghi công "Ảnh: …": tên tác giả hay trùng tên vendor, nhưng đó không phải tên vendor */
  const hit = (e, s) => { const t = norm(e.textContent); return t.includes(norm(s)) && (norm(s).startsWith('Ảnh:') || !t.startsWith('Ảnh:')); };
  const deepest = (root, s) => { const h = all(root).filter((e) => hit(e, s)); return h.filter((e) => !h.some((o) => o !== e && e.contains(o))); };
  /* hình chữ nhật từng ký tự (bỏ khoảng trắng) của một phần tử; clipped = bị khung hidden/clip che */
  const glyphs = (el) => {
    const out = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      for (let i = 0; i < n.length; i++) {
        if (!n.data[i].trim()) continue;
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
        const b = r.getBoundingClientRect(); if (b.width < 0.5) continue;
        let clipped = false, scrollsX = false; // trong khung vuốt ngang được thì chữ ngoài mép không phải là mất
        const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        for (let a = n.parentElement; a && a !== document.body; a = a.parentElement) {
          const c = getComputedStyle(a); const q = a.getBoundingClientRect();
          if (!scrollsX && ['hidden', 'clip'].includes(c.overflowX) && (cx < q.left || cx > q.right)) clipped = true;
          if (['auto', 'scroll'].includes(c.overflowX) && a.scrollWidth > a.clientWidth) scrollsX = true;
          if (['hidden', 'clip'].includes(c.overflowY) && (cy < q.top || cy > q.bottom)) clipped = true;
        }
        out.push({ l: b.left, r: b.right, t: b.top, b: b.bottom, clipped });
      }
    }
    return out;
  };
  const lineCount = (gs) => { const tops = []; for (const g of [...gs].sort((a, b) => a.t - b.t)) if (!tops.length || g.t - tops[tops.length - 1] > 6) tops.push(g.t); return tops.length; };
  const clampOf = (el) => { for (let a = el; a && a !== document.body; a = a.parentElement) { const v = getComputedStyle(a).webkitLineClamp; if (v && v !== 'none') return { n: Number(v), el: a }; } return null; };
  const hidden = (el) => { for (let a = el; a && a !== document.documentElement; a = a.parentElement) { const c = getComputedStyle(a); if (c.display === 'none' || c.visibility === 'hidden' || parseFloat(c.opacity) < 0.5) return true; } return false; };
  /* màu ngả xanh lá (kênh G trội hơn R) và không trong suốt */
  const greenish = (s) => { const m = String(s).match(/[\\d.]+/g); if (!m) return false; const [r, g, , a] = m.map(Number); return (a === undefined || a > 0.01) && g > r + 4; };
  return { norm, all, deepest, glyphs, lineCount, clampOf, hidden, greenish };
})();`;

/* chạy một ca, gom lỗi; hết thì in PASS/FAIL */
async function run(body) {
  let A;
  try { A = await start(); await body(A); }
  catch (e) { bad('lỗi khung chạy: ' + String(e.message).split('\n')[0]); }
  finally { try { A && await A.stop(); } catch (e) { /* */ } }
  if (fails.length) { console.log('FAIL ' + fails[0] + (fails.length > 1 ? ` (+${fails.length - 1} lỗi nữa)` : '')); if (process.env.T358_ALL) console.log(fails.map((f) => '  - ' + f).join('\n')); process.exit(1); }
  console.log('PASS'); process.exit(0);
}
/* một ca trong một trang; lỗi chạy của ca này không làm mất các ca khác */
async function inPage(A, label, width, vendors, cat, fn) {
  let pg;
  try { pg = await A.open(width, vendors, cat); await fn(pg); const over = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 1) bad(`${label} @${width}: trang tràn ngang ${over}px`); }
  catch (e) { bad(`${label} @${width}: lỗi chạy ` + String(e.message).split('\n')[0]); }
  finally { if (pg) await pg.context().close(); }
}

module.exports = { run, inPage, bad, openDetail, openCompare, rec, withG, WIDTHS, TRIO, LONGEST, LONG2, LONG_VENUE, LONG_CREDIT, SHORT, MID, SHORT_CREDIT, pool };
