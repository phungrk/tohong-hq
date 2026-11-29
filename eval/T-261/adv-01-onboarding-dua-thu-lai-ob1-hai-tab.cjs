// T-261 eval tầng 3 (đối kháng). Adversary viết lúc Code Gate. Cùng cách đo với eval/T-255/check.cjs (API giả có trạng thái, Chromium 390x844, chỉ chữ nhìn thấy + yêu cầu HTTP).
// Phủ chỗ tầng 1 không chạm (spec products/T-255-onboarding-reload-mat-ho-so.md v3):
//   A. "Thử lại" ở tab đúng lúc /api/me vừa hồi phục nhưng còn chậm (1,2 s), server chưa có couple: lúc chờ không thấy onboarding, rồi mở màn gu; hoàn tất -> 1 POST + 1 PATCH (mục 4, 3, 5).
//   B. Bấm đôi "Thử lại" của dòng lỗi lưu khi mạng chậm (PATCH trễ 800 ms, lần đầu lỗi): tổng 1 POST, 2 PATCH (mục 5 "bấm đôi", mục 6).
//   C. ?ob=1 khi /api/me lỗi (có th_user): mở màn chào; hoàn tất lúc /api/me còn lỗi -> báo lỗi, 0 POST; hồi phục ra couple có sẵn -> ghi vào couple đó, 0 POST (mục 8 + mục 6 (i));
//      hồi phục ra rỗng -> 1 POST + 1 PATCH.
//   D. Reload giữa POST và PATCH: lần mở sau /api/me có couple (hồ sơ trống) -> không onboarding, không POST thêm (mục 7, mục 2).
//   E. Hai tab cùng trình duyệt, cả hai ở màn gu, server chưa có couple: tab 1 hoàn tất, tab 2 hoàn tất sau -> tab 2 không tạo couple, không ghi đè (mục 6 "tab khác vừa tạo").
//   F. th_user tên chỉ có dấu cách -> màn chào; th_user có tên, budget là chuỗi "300" -> màn gu, hoàn tất ghi budget kiểu số (mục 3 "sai kiểu thì mặc định").
//   G. [quan sát, không làm đỏ] POST tạo couple thành công trên server nhưng phản hồi mất (mạng rớt): "Thử lại" đi nhánh (ii) hay ghi hồ sơ?
// Chạy: node eval/T-261/adv-01-onboarding-dua-thu-lai-ob1-hai-tab.cjs --repo <tohong-front>  -> PASS | FAIL <lý do>
const fs = require('fs'), path = require('path');
const { L, mockApi, open, seen, waitSeen, onboardingShown, clickTop, toGrid, goTab, TAB, check, fails } = require(path.join(__dirname, '..', 'T-255', 'lib.cjs'));
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const REPO = path.resolve(arg('--repo') || process.env.TOHONG_FRONT_REPO || (fs.existsSync(path.join(process.cwd(), 'package.json')) ? process.cwd() : '/home/user/tohong-front'));
if (!fs.existsSync(path.join(REPO, 'package.json'))) { console.log('FAIL cần --repo <tohong-front>'); process.exit(2); }

const USER_OK = { userRole: 'bride', brideName: 'An', groomName: 'Bình', weddingD: 20, weddingM: 8, weddingY: 2027, city: 'TP.HCM', guests: 200, budget: 300 };
const GRID = /^BƯỚC 3 \/ 3/, WELCOME = /^Bắt đầu$/, SAVEFAIL = /Chưa lưu được hồ sơ/, RETRY = /^Thử lại/;
const hiddenNow = async (page, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (!(await onboardingShown(page))) return true; await page.waitForTimeout(100); } return false; };
const neverShown = async (page, ms, step = 100) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await onboardingShown(page)) return false; await page.waitForTimeout(step); } return true; };
const centerOf = (page, re) => page.evaluate(([s, f]) => { const r = new RegExp(s, f); for (const b of document.querySelectorAll('button')) { if (!r.test(b.textContent.trim())) continue; const q = b.getBoundingClientRect(); if (q.width < 4) continue; const x = q.left + q.width / 2, y = q.top + q.height / 2; const t = document.elementFromPoint(x, y); if (t && (t === b || b.contains(t))) return { x, y }; } return null; }, [re.source, re.flags]);

const S = {};
S.A = async (br, base) => {
  const A = mockApi({ me: 'http500' }); const { page } = await open(br, base, A, { seedUser: USER_OK, hash: 'ngan-sach' });
  await waitSeen(page, RETRY, 5000);
  A.me = 'ok'; A.meDelay = 1200;
  await clickTop(page, RETRY);
  check('A: bấm "Thử lại" lúc /api/me vừa hồi phục (chậm 1,2 s) -> lúc chờ không thấy onboarding', await neverShown(page, 900));
  check('A: /api/me trả rỗng -> onboarding mở ở màn gu', await waitSeen(page, GRID, 5000));
  A.meDelay = 0; await page.waitForTimeout(500);
  await clickTop(page, /^Bỏ qua/); const hid = await hiddenNow(page); await page.waitForTimeout(500);
  check('A: hoàn tất -> đóng, đúng 1 POST + 1 PATCH', hid && A.posts().length === 1 && A.patches().length === 1, `${A.posts().length} POST, ${A.patches().length} PATCH`);
};
S.B = async (br, base) => {
  const A = mockApi({ failPatch: 1 }); const { page } = await open(br, base, A); await toGrid(page);
  await clickTop(page, /^Bỏ qua/); const err = await waitSeen(page, SAVEFAIL);
  check('B: ghi hồ sơ lỗi -> thấy "Chưa lưu được hồ sơ"', err);
  A.delaySave = 800; const pt = await centerOf(page, RETRY);
  if (pt) { await page.mouse.click(pt.x, pt.y); await page.mouse.click(pt.x, pt.y); await page.mouse.click(pt.x, pt.y); }
  await page.waitForTimeout(2500);
  check('B: bấm ba lần "Thử lại" khi mạng chậm -> tổng 1 POST, 2 PATCH, onboarding đóng', !!pt && A.posts().length === 1 && A.patches().length === 2 && !(await onboardingShown(page)), `${A.posts().length} POST, ${A.patches().length} PATCH`);
};
S.C = async (br, base) => {
  for (const [tag, couples, wantPost, wantKey] of [['couple có sẵn', [{ id: 'c-old', profile: { budget: 500, guest_count: 150 } }], 0, /\/c-old$/], ['rỗng', [], 1, /\/c-new-1$/]]) {
    const A = mockApi({ me: 'http500' }); const { page } = await open(br, base, A, { seedUser: USER_OK, query: '/?ob=1', hash: 'ngan-sach' });
    check(`C(${tag}): ?ob=1 + /api/me lỗi -> mở màn chào`, await waitSeen(page, WELCOME, 6000));
    await toGrid(page); await clickTop(page, /^Bỏ qua/);
    check(`C(${tag}): hoàn tất khi /api/me còn lỗi -> "Chưa lưu được hồ sơ", 0 POST, 0 PATCH`, (await waitSeen(page, SAVEFAIL)) && A.posts().length === 0 && A.patches().length === 0, `${A.posts().length} POST, ${A.patches().length} PATCH`);
    A.me = 'ok'; A.couples = couples.map((c) => ({ ...c }));
    await clickTop(page, RETRY); const hid = await hiddenNow(page); await page.waitForTimeout(500);
    check(`C(${tag}): hồi phục + "Thử lại" -> đóng, ${wantPost} POST, 1 PATCH vào ${wantKey}`, hid && A.posts().length === wantPost && A.patches().length === 1 && wantKey.test(A.patches()[0].key), `${A.posts().length} POST, ${A.patches().map((p) => p.key).join(',')}`);
    check(`C(${tag}): màn Ngân sách thấy 300 không cần reload`, (await goTab(page, TAB.budget.hash), await waitSeen(page, /Hạng mục NS300/)));
  }
};
S.D = async (br, base) => {
  const A = mockApi(); const { page } = await open(br, base, A); await toGrid(page);
  const inner = A.handle; let patchSeen = 0;
  A.handle = async (route) => { const r = route.request(); if (r.method() === 'PATCH' && /\/api\/couples\/[^/]+$/.test(new URL(r.url()).pathname) && patchSeen++ === 0) { A.reqs.push({ t: Date.now(), key: 'PATCH(dropped) ' + new URL(r.url()).pathname }); return new Promise(() => {}); } return inner(route); };
  await clickTop(page, /^Bỏ qua/);
  const t0 = Date.now(); while (Date.now() - t0 < 5000 && !patchSeen) await page.waitForTimeout(50);
  check('D: đã POST tạo couple và PATCH đang treo', A.posts().length === 1 && patchSeen === 1);
  await page.reload();
  check('D: reload giữa POST và PATCH -> /api/me có couple (hồ sơ trống) -> không thấy onboarding trong 2,5 s', await neverShown(page, 2500));
  check('D: không POST thêm (1 couple)', A.posts().length === 1 && A.couples.length === 1, `${A.posts().length} POST, ${A.couples.length} couple`);
};
S.E = async (br, base) => {
  const A = mockApi(); const { page, ctx } = await open(br, base, A, { seedUser: USER_OK, hash: 'ngan-sach' });
  check('E: tab 1 mở ở màn gu', await waitSeen(page, GRID));
  const p2 = await ctx.newPage(); p2.setDefaultTimeout(8000);
  await p2.route('**/*', (route) => { const u = route.request().url(); if (u.startsWith(base)) return route.continue(); if (u.startsWith('http://api.test')) return A.handle(route); return route.abort(); });
  await p2.goto(base + '/#/ngan-sach');
  check('E: tab 2 mở ở màn gu (cùng localStorage)', await waitSeen(p2, GRID));
  await page.waitForTimeout(500); await clickTop(page, /^Bỏ qua/); await hiddenNow(page); await page.waitForTimeout(500);
  check('E: tab 1 hoàn tất -> 1 POST, 1 PATCH', A.posts().length === 1 && A.patches().length === 1);
  await p2.waitForTimeout(300); await clickTop(p2, /^Bỏ qua/); const hid2 = await hiddenNow(p2); await p2.waitForTimeout(600);
  check('E: tab 2 hoàn tất sau -> không tạo couple thứ hai, không ghi đè (vẫn 1 POST, 1 PATCH), onboarding đóng', hid2 && A.posts().length === 1 && A.patches().length === 1 && A.couples.length === 1, `${A.posts().length} POST, ${A.patches().length} PATCH`);
  check('E: tab 2 thấy hồ sơ tab 1 vừa lưu (300)', (await goTab(p2, TAB.budget.hash), await waitSeen(p2, /Hạng mục NS300/)));
};
S.F = async (br, base) => {
  { const A = mockApi(); const { page } = await open(br, base, A, { seedUser: { ...USER_OK, brideName: '   ', groomName: '\t' } });
    check('F: th_user tên chỉ có khoảng trắng -> màn chào', (await waitSeen(page, WELCOME)) && !(await seen(page, GRID))); }
  { const A = mockApi(); const { page } = await open(br, base, A, { seedUser: { brideName: 'Lan', groomName: 'Minh', budget: '300', guests: -5, weddingY: 'x' } });
    check('F: th_user có tên, budget là chuỗi -> màn gu', await waitSeen(page, GRID));
    await page.waitForTimeout(500); await clickTop(page, /^Bỏ qua/); await hiddenNow(page); await page.waitForTimeout(500);
    const b = (A.patches()[0] || {}).body || {};
    check('F: hoàn tất ghi budget kiểu số (không phải chuỗi "300"), ngày cưới dạng YYYY-MM-DD', A.patches().length === 1 && typeof b.budget === 'number' && /^\d{4}-\d{2}-\d{2}$/.test(String(b.wedding_date || (b.couple || {}).wedding_date || '')), JSON.stringify(b).slice(0, 200)); }
};
S.G = async (br, base) => {
  const A = mockApi(); const { page } = await open(br, base, A); await toGrid(page);
  const inner = A.handle; let dropped = 0;
  A.handle = async (route) => { const r = route.request(); if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/couples' && !dropped) { dropped = 1; const id = 'c-lost'; A.reqs.push({ t: Date.now(), key: 'POST /api/couples', body: null }); A.couples.push({ id, profile: null }); return route.abort('connectionreset'); } return inner(route); };
  await clickTop(page, /^Bỏ qua/); await waitSeen(page, SAVEFAIL); await clickTop(page, RETRY); await hiddenNow(page); await page.waitForTimeout(500);
  console.log(`  ..  G [quan sát]: POST thành công trên server nhưng phản hồi mất -> sau "Thử lại": ${A.posts().length} POST, ${A.patches().length} PATCH, couple c-lost hồ sơ ${JSON.stringify(A.couples[0].profile)}`);
};

(async () => {
  const { chromium } = L.loadPlaywright(REPO);
  const dist = await L.buildDist(REPO); const srv = await L.serve(dist); const browser = await chromium.launch();
  const only = (arg('--only') || 'A,B,C,D,E,F,G').split(',');
  try { for (const n of only) { console.log(`# ca ${n}`); try { await S[n](browser, srv.base); } catch (e) { check(`ca ${n}: chạy được kịch bản`, false, e.message); } } }
  finally { await browser.close(); if (srv.close) srv.close(); }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 4).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + e.message); process.exit(2); });
