// Tiêu chí 4 (UI): gửi lần lượt 5 chủ đề (Khách mời, Timeline, Checklist, Ngân sách, Vendor, gõ tên chủ đề rồi Enter như người dùng thật) trong màn Chat AI của tohong-front (vite dev + Playwright, API giả bằng page.route, SSE giả).
// Chữ cặp đôi thấy (innerText của vùng chat) không được chứa nhãn <từ>-agent (không phân biệt hoa thường, kể cả chữ hoa do CSS) ở 3 thời điểm:
// (1) lúc đang stream (yêu cầu chat đang treo, thẻ chủ đề đã hiện), (2) sau khi stream xong, (3) mở lại cuộc trò chuyện từ lịch sử.
// Repo front: TOHONG_FRONT_REPO, rồi ../tohong-front cạnh gốc HQ. Offline. Thoát 0 = đạt, 1 = FAIL, 2 = không dựng được.
const fs = require('fs'), path = require('path'), { createRequire } = require('module');
const { startViteDev } = require('../_lib/vite_dev.cjs');
let HQ = __dirname; while (HQ !== path.dirname(HQ) && !fs.existsSync(path.join(HQ, 'scripts', 'gate.py'))) HQ = path.dirname(HQ);
const REPO = [process.env.TOHONG_FRONT_REPO, path.join(HQ, '..', 'tohong-front')].filter(Boolean).map((p) => path.resolve(p)).find((p) => fs.existsSync(path.join(p, 'src', 'screens', 'chat', 'AppChat.jsx')));
if (!REPO) { console.log('FAIL không thấy repo tohong-front (đặt TOHONG_FRONT_REPO)'); process.exit(2); }
function pw() { for (const t of [process.env.PLAYWRIGHT_PATH, path.join(REPO, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright', 'playwright'].filter(Boolean)) { try { return createRequire(path.join(REPO, 'x.js'))(t); } catch { /* tiếp */ } } console.log('FAIL không tìm thấy playwright'); process.exit(2); }
const FILES = {
  '__t298.html': '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root" style="height:100vh"></div><script type="module" src="/__t298.jsx"></script></body></html>',
  '__t298.jsx': "import { StrictMode } from 'react';\nimport { createRoot } from 'react-dom/client';\nimport '/src/index.css';\nimport AppChat from '/src/screens/chat/AppChat.jsx';\n" +
    "const q = new URLSearchParams(location.search);\nconst hist = q.get('hist') ? { conversationId: 'conv1', messages: JSON.parse(q.get('hist')) } : null;\n" +
    "createRoot(document.getElementById('root')).render(<StrictMode><AppChat coupleId=\"c-t298\" chatSession={hist} onMenuOpen={() => {}} onPaywall={() => {}} /></StrictMode>);\n",
};
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const REPLY = 'Ngân sách của anh chị đang phân bổ khá cân đối. **Nhà hàng** chiếm phần lớn.';
const sse = (evs) => evs.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('');
const AGENT = /[\p{L}]+-agent/iu;
const fails = []; const ck = (ok, m) => { console.log((ok ? '  ok ' : '  XX ') + m); if (!ok) fails.push(m); };

async function openPage(browser, base, { hist } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'vi-VN' });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const S = { release: null, chatCalls: 0 };
  await page.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.pathname.startsWith('/api/')) {
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      if (/\/chat$/.test(u.pathname)) {
        S.chatCalls++;
        await new Promise((r) => { S.release = r; });          // treo: giữ trạng thái "đang stream" cho tới khi eval nhả
        return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' },
          body: sse([['conversation', { id: 'conv1' }], ['chunk', { text: REPLY }], ['done', {}]]) });
      }
      return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: '{}' });
    }
    return (u.origin === base || req.url().startsWith('data:') || req.url().startsWith('blob:')) ? route.continue() : route.abort();
  });
  const q = hist ? '?hist=' + encodeURIComponent(JSON.stringify(hist)) : '';
  await page.goto(`${base}/__t298.html${q}`);
  return { ctx, page, S };
}
const body = (page) => page.evaluate(() => document.body.innerText);

(async () => {
  const dev = await startViteDev({ repo: REPO, files: FILES }).catch((e) => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await pw().chromium.launch();
  try {
    for (const chip of ['Khách mời', 'Timeline', 'Checklist', 'Ngân sách', 'Vendor']) {
      const { ctx, page, S } = await openPage(browser, dev.url);
      // màn Chat AI nhận chủ đề khi cặp đôi gõ chữ chủ đề (chip = tên chủ đề) rồi gửi
      const input = page.getByLabel('Nhắn cho Tơ Hồng');
      await input.fill(chip + ' của mình thế nào?');
      await input.press('Enter');
      for (let i = 0; i < 40 && !S.release; i++) await page.waitForTimeout(100);
      const during = await body(page);
      ck(S.chatCalls === 1 && !AGENT.test(during), `chip "${chip}", lúc đang stream: ${AGENT.test(during) ? 'LỘ nhãn ' + AGENT.exec(during)[0] : 'không có nhãn agent'}`);
      S.release && S.release();
      await page.waitForFunction((t) => document.body.innerText.includes(t), 'phân bổ khá cân đối').catch(() => {});
      const after = await body(page);
      ck(after.includes('phân bổ khá cân đối') && !AGENT.test(after), `chip "${chip}", sau khi xong: ${AGENT.test(after) ? 'LỘ nhãn ' + AGENT.exec(after)[0] : 'không có nhãn agent'}; lời AI hiện: ${after.includes('phân bổ khá cân đối')}`);
      await ctx.close();
    }
    // (3) mở lại từ lịch sử: tin AI đã lưu
    const { ctx, page } = await openPage(browser, dev.url, { hist: [{ id: 'm1', role: 'user', content: 'Ngân sách đang phân bổ ra sao?' }, { id: 'm2', role: 'assistant', content: REPLY }] });
    await page.waitForFunction((t) => document.body.innerText.includes(t), 'phân bổ khá cân đối').catch(() => {});
    const hist = await body(page);
    ck(hist.includes('phân bổ khá cân đối') && !AGENT.test(hist), `mở lại từ lịch sử: ${AGENT.test(hist) ? 'LỘ nhãn ' + AGENT.exec(hist)[0] : 'không có nhãn agent'}; lời AI hiện`);
    await ctx.close();
  } finally { await browser.close(); await dev.stop(); }
  if (fails.length) { console.log('FAIL ' + fails.length + ' vi phạm, đầu tiên: ' + fails[0]); process.exit(1); }
  console.log('PASS');
})().catch((e) => { console.log('FAIL lỗi chạy: ' + String(e.message).split('\n')[0]); process.exit(2); });
