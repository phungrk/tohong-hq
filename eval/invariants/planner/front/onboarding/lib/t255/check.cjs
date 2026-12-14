// Bản chụp cố định của eval/T-255/check.cjs (spec T-255 v3, qua Spec Gate 2026-11-29). Không sửa cho khớp code; đổi phải qua Chief of Staff + decisions/.
// T-255 eval tầng 1 (hành vi): onboarding không để người dùng kẹt ở tab rỗng khi có th_user mà server chưa có couple.
// Chạy: node eval/T-255/check.cjs --repo <tohong-front> --only N   (N = 1..7, mỗi số một tiêu chí; mặc định chạy hết)  -> in PASS hoặc FAIL <lý do>, mã thoát 0/1 (2 = lỗi chạy)
// API giả có trạng thái (lib.cjs). Chỉ đo thứ người dùng thấy + yêu cầu HTTP tới API (không đổi API back). Gu rỗng là hợp lệ: PATCH phải mang style_tags rỗng.
const fs = require('fs'), path = require('path');
const { L, mockApi, open, seen, waitSeen, onboardingShown, clickTop, toGrid, backFromGrid, likePhotos, goTab, TAB, check, fails, sleep, STEP } = require('./lib.cjs');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const REPO = arg('--repo') && path.resolve(arg('--repo'));
const ONLY = (arg('--only') || '1,2,3,4,5,6,7,8,9').split(',').map(Number);
if (!REPO || !fs.existsSync(path.join(REPO, 'package.json'))) { console.log('FAIL cần --repo <tohong-front>'); process.exit(2); }

const USER_OK = { userRole: 'bride', brideName: 'An', groomName: 'Bình', weddingD: 20, weddingM: 8, weddingY: 2027, city: 'TP.HCM', guests: 200, budget: 300 };
const GRID = /^BƯỚC 3 \/ 3/, WELCOME = /^Bắt đầu$/, SAVEFAIL = /Chưa lưu được hồ sơ/, RETRY = /^Thử lại/;
const hiddenNow = async (page, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (!(await onboardingShown(page))) return true; await page.waitForTimeout(100); } return false; };
const neverShown = async (page, ms, step = 150) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await onboardingShown(page)) return false; await page.waitForTimeout(step); } return true; };
const tabHas = async (page, tab, re) => { await goTab(page, TAB[tab].hash); return waitSeen(page, re, 5000); };
const inputsValues = async (page) => [await page.getByPlaceholder(/Tên cô dâu/).inputValue(), await page.getByPlaceholder(/Tên chú rể/).inputValue()];

const S = {};
// 1. Có th_user, server chưa có couple: mở lại onboarding ở màn gu, giữ dữ liệu đã nhập; th_user không dùng được thì bắt đầu từ màn chào.
S[1] = async (br, base) => {
  { const A = mockApi(); const { page } = await open(br, base, A);
    await toGrid(page, { budget: '300 tr' }); await page.reload();
    check('1a: reload ở màn gu (chưa có couple trên server) -> onboarding mở lại ở màn "BƯỚC 3 / 3"', await waitSeen(page, GRID), 'không thấy màn chọn gu');
    check('1a: mở lại không tự tạo couple', A.posts().length === 0, A.posts().length + ' POST');
    const okBack = await backFromGrid(page); check('1b: bấm được nút quay lại ở màn gu (sheet đã đứng yên)', okBack, 'không thấy nút');
    if (okBack) { const to2 = await waitSeen(page, /^BƯỚC 2 \/ 3/); check('1b: quay lại tới "BƯỚC 2 / 3"', to2);
      if (to2) { await page.waitForTimeout(700); const c = await clickTop(page, /^Quay lại bước 1/); const to1 = c && (await waitSeen(page, /^BƯỚC 1 \/ 3/)); check('1b: quay lại tới "BƯỚC 1 / 3"', to1);
        if (to1) { await page.waitForTimeout(500); const v = await inputsValues(page).catch(() => []); check('1b: bước 1 thấy tên đã nhập (An, Bình)', v.includes('An') && v.includes('Bình'), JSON.stringify(v)); } } } }
  { const A = mockApi(); const { page } = await open(br, base, A); await toGrid(page);
    const liked = await likePhotos(page, 4); check('1f: tích 4 ảnh và sang màn kết quả gu', liked && (await waitSeen(page, /^Vào Tơ Hồng/)), 'không tới màn kết quả');
    await page.reload(); check('1f: reload ở màn kết quả gu -> onboarding mở lại ở màn gu (không phải màn kết quả)', (await waitSeen(page, GRID)) && !(await seen(page, /^Vào Tơ Hồng/))); }
  for (const [tag, seed, want] of [['1c: th_user thiếu tên cô dâu/chú rể', { bride: 'An', groom: 'Bình' }, WELCOME], ['1d: th_user không phải JSON', 'khong-phai-json', WELCOME], ['1e: th_user có tên, thiếu các trường khác', { brideName: 'Lan', groomName: 'Minh' }, GRID]]) {
    const A = mockApi(); const { page } = await open(br, base, A, { seedUser: seed });
    check(`${tag} + chưa có couple -> mở onboarding ở ${want === GRID ? 'màn gu' : 'màn chào'}`, await waitSeen(page, want), 'không thấy'); }
};
// 2. Hoàn tất ("Bỏ qua", gu rỗng) sau reload: một couple, một lần ghi hồ sơ đúng dữ liệu, tab Ngân sách và Kế hoạch có dữ liệu mà không reload.
S[2] = async (br, base) => {
  const A = mockApi(); const { page } = await open(br, base, A);
  await toGrid(page, { budget: '300 tr' }); await page.reload(); await waitSeen(page, GRID);
  await page.evaluate(() => { window.__noReload = 1; });
  check('2: bấm "Bỏ qua" ở màn gu sau reload -> onboarding đóng', (await clickTop(page, /^Bỏ qua/)) && (await hiddenNow(page)), 'onboarding vẫn mở');
  await page.waitForTimeout(500);
  check('2: đúng 1 couple được tạo', A.posts().length === 1, A.posts().length + ' POST /api/couples');
  const pa = A.patches(); const b = pa[0] && pa[0].body || {};
  check('2: đúng 1 lần ghi hồ sơ, mang ngân sách 300, tên An/Bình, gu rỗng', pa.length === 1 && b.budget === 300 && b.couple && b.couple.bride_name === 'An' && b.couple.groom_name === 'Bình' && b.preferences && Array.isArray(b.preferences.style_tags) && b.preferences.style_tags.length === 0, JSON.stringify(b).slice(0, 160));
  check('2: trang không bị tải lại', await page.evaluate(() => window.__noReload === 1));
  check('2: tab Ngân sách có hạng mục từ hồ sơ vừa lưu (không reload)', await tabHas(page, 'budget', /Hạng mục NS300/));
  check('2: tab Kế hoạch có việc (không rỗng)', await tabHas(page, 'plan', TAB.plan.at));
};
// 3. /api/me lỗi (HTTP 500 hoặc mạng): có th_user thì KHÔNG bật onboarding, không tạo couple; có nút thử lại; thử lại xong theo kết quả thật.
S[3] = async (br, base) => {
  for (const mode of ['http500', 'abort']) {
    { const A = mockApi({ me: mode }); const { page } = await open(br, base, A, { seedUser: USER_OK, hash: 'ngan-sach' });
      check(`3(${mode}): /api/me lỗi, có th_user -> onboarding không hiện trong 2,5 giây`, await neverShown(page, 2500));
      check(`3(${mode}): có nút "Thử lại" nhìn thấy`, await waitSeen(page, RETRY, 4000));
      check(`3(${mode}): không gọi tạo couple hay ghi hồ sơ`, A.posts().length === 0 && A.patches().length === 0);
      A.me = 'ok'; A.couples = [{ id: 'c-old', profile: { budget: 300, guest_count: 200 } }]; await clickTop(page, RETRY);
      check(`3(${mode}): thử lại ra có couple -> thấy ngân sách, onboarding vẫn không hiện`, (await waitSeen(page, /Hạng mục NS300/)) && (await neverShown(page, 800))); }
    { const A = mockApi({ me: mode }); const { page } = await open(br, base, A, { seedUser: USER_OK, hash: 'ngan-sach' });
      await waitSeen(page, RETRY, 4000); A.me = 'ok'; await clickTop(page, RETRY);
      check(`3(${mode}): thử lại ra "chưa có couple" -> onboarding mở ở màn gu`, await waitSeen(page, GRID)); }
  }
};
// 4. Người dùng đã có couple không bao giờ thấy onboarding (kể cả thoáng qua), dù có th_user, không có th_user hay th_user hỏng.
S[4] = async (br, base) => {
  for (const [tag, seed] of [['có th_user', USER_OK], ['không có th_user', null], ['th_user hỏng', 'khong-phai-json']]) {
    const A = mockApi({ couples: [{ id: 'c-old', profile: { budget: 500, guest_count: 200 } }], meDelay: 700 });
    const { page } = await open(br, base, A, { seedUser: seed, hash: 'ngan-sach' });
    check(`4: đã có couple, ${tag} -> onboarding không hiện lúc nào trong 2,5 giây (kể cả lúc chờ /api/me)`, await neverShown(page, 2500, 60));
    check(`4: đã có couple, ${tag} -> thấy dữ liệu ngân sách của couple`, await waitSeen(page, /Hạng mục NS500/));
    check(`4: đã có couple, ${tag} -> không gọi tạo couple`, A.posts().length === 0); }
};
// 5. Lưu hồ sơ thất bại: onboarding còn mở, thông báo "Chưa lưu được hồ sơ" + nút "Thử lại", dữ liệu giữ, thử lại không tạo couple thứ hai, bấm đôi chỉ lưu một lần, reload sau lỗi vẫn có đường đi.
S[5] = async (br, base) => {
  { const A = mockApi({ failPatch: 1 }); const { page } = await open(br, base, A); await toGrid(page); await clickTop(page, /^Bỏ qua/);
    check('5a: tạo couple được nhưng ghi hồ sơ lỗi -> thấy "Chưa lưu được hồ sơ" và onboarding vẫn mở', (await waitSeen(page, SAVEFAIL)) && (await onboardingShown(page)));
    check('5a: bấm "Thử lại" -> lưu xong, onboarding đóng', (await clickTop(page, RETRY)) && (await hiddenNow(page)));
    await page.waitForTimeout(400);
    check('5a: thử lại dùng lại couple đã tạo (tổng 1 POST /api/couples, 2 lần ghi hồ sơ, lần cuối mang ngân sách 300)', A.posts().length === 1 && A.patches().length === 2 && (A.patches()[1].body || {}).budget === 300, `${A.posts().length} POST, ${A.patches().length} PATCH`);
    check('5a: tab Ngân sách có dữ liệu sau khi thử lại thành công', await tabHas(page, 'budget', /Hạng mục NS300/)); }
  { const A = mockApi({ failPost: 1 }); const { page } = await open(br, base, A); await toGrid(page); await clickTop(page, /^Bỏ qua/);
    check('5b: tạo couple lỗi -> thấy "Chưa lưu được hồ sơ", onboarding vẫn mở', (await waitSeen(page, SAVEFAIL)) && (await onboardingShown(page)));
    check('5b: "Thử lại" tạo couple và lưu xong, trên server đúng 1 couple', (await clickTop(page, RETRY)) && (await hiddenNow(page)) && A.couples.length === 1 && A.patches().length === 1, `${A.couples.length} couple`); }
  { const A = mockApi({ delaySave: 700 }); const { page } = await open(br, base, A); await toGrid(page);
    const pt = await page.evaluate(() => { for (const b of document.querySelectorAll('button')) if (/^Bỏ qua/.test(b.textContent.trim())) { const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; } });
    await page.mouse.click(pt.x, pt.y); await page.mouse.click(pt.x, pt.y); check('5c: lúc đang lưu thấy chữ "Đang lưu" và onboarding còn mở', (await waitSeen(page, /Đang lưu/, 1500)) && (await onboardingShown(page))); await page.waitForTimeout(2500);
    check('5c: bấm đôi liên tiếp -> chỉ tạo 1 couple và ghi hồ sơ 1 lần', A.posts().length === 1 && A.patches().length === 1, `${A.posts().length} POST, ${A.patches().length} PATCH`); }
  { const A = mockApi({ failPost: 99 }); const { page } = await open(br, base, A); await toGrid(page); await clickTop(page, /^Bỏ qua/); await waitSeen(page, SAVEFAIL); A.failPost = 0; await page.reload();
    check('5d: lỗi lưu rồi reload (server vẫn chưa có couple) -> onboarding mở lại ở màn gu', await waitSeen(page, GRID)); }
};
// 6. Không tạo couple mù, không ghi đè (ADR-171 §2): không có th_user, /api/me lỗi lúc vào app -> onboarding mở; lúc hoàn tất /api/me còn lỗi -> báo lỗi, 0 POST; /api/me hồi phục trả couple có sẵn -> KHÔNG PATCH, đóng onboarding, hiện couple đó.
S[6] = async (br, base) => {
  const A = mockApi({ me: 'http500' }); const { page } = await open(br, base, A);
  check('6: không có th_user, /api/me lỗi -> onboarding mở ở màn chào', await waitSeen(page, WELCOME, 8000));
  await toGrid(page); await clickTop(page, /^Bỏ qua/);
  check('6: lưu khi /api/me còn lỗi -> thấy "Chưa lưu được hồ sơ", onboarding còn mở, chưa tạo couple', (await waitSeen(page, SAVEFAIL)) && (await onboardingShown(page)) && A.posts().length === 0, `${A.posts().length} POST`);
  A.me = 'ok'; A.couples = [{ id: 'c-old', profile: { budget: 700, guest_count: 150 } }];
  check('6: /api/me hồi phục (trả couple có sẵn) + "Thử lại" -> onboarding đóng', (await clickTop(page, RETRY)) && (await hiddenNow(page)));
  await page.waitForTimeout(500);
  check('6: không tạo couple mới và KHÔNG ghi hồ sơ đè lên couple có sẵn (0 POST, 0 PATCH)', A.posts().length === 0 && A.patches().length === 0, `${A.posts().length} POST, ${A.patches().length} PATCH`);
  check('6: màn Ngân sách hiện hồ sơ có sẵn (700), không phải dữ liệu vừa nhập (300)', (await tabHas(page, 'budget', /Hạng mục NS700/)) && !(await seen(page, /Hạng mục NS300/)));
};
// 7. Chạy lại onboarding (?ob=1) khi đã có couple: lưu xong các tab hiện dữ liệu mới không cần reload; không tạo couple mới.
S[7] = async (br, base) => {
  const A = mockApi({ couples: [{ id: 'c-old', profile: { budget: 500, guest_count: 150 } }] });
  const { page } = await open(br, base, A, { seedUser: USER_OK, query: '/?ob=1', hash: 'ngan-sach' });
  check('7: có sẵn ngân sách 500 trên màn Ngân sách', await waitSeen(page, /Hạng mục NS500/));
  check('7: Trang chủ đang hiện 500tr, Khách mời đang hiện sức chứa 150', (await tabHas(page, 'home', /^500tr$/)) && (await tabHas(page, 'guests', /Sức chứa 150 khách/))); await goTab(page, TAB.budget.hash);
  check('7: ?ob=1 -> onboarding mở ở màn chào (hành vi cũ giữ nguyên)', await waitSeen(page, WELCOME));
  await toGrid(page, { budget: '300 tr' }); await page.evaluate(() => { window.__noReload = 1; }); await clickTop(page, /^Bỏ qua/);
  check('7: lưu xong onboarding đóng', await hiddenNow(page));
  check('7: không tạo couple mới, ghi hồ sơ vào couple có sẵn', A.posts().length === 0 && A.patches().length === 1 && /\/c-old$/.test(A.patches()[0].key));
  check('7: màn Ngân sách thấy dữ liệu mới (300), không còn 500, trang không reload', (await waitSeen(page, /Hạng mục NS300/)) && !(await seen(page, /Hạng mục NS500/)) && (await page.evaluate(() => window.__noReload === 1)));
  check('7: Trang chủ đổi sang 300tr và Khách mời đổi sang sức chứa 200 (không reload)', (await tabHas(page, 'home', /^300tr$/)) && (await tabHas(page, 'guests', /Sức chứa 200 khách/)));
};
// 8. Lưới an toàn cho khách đăng nhập (claim chạy sau /api/me đầu): /api/me lần đầu trả rỗng, lần sau trả couple đã gộp. Hoàn tất onboarding không được tạo couple thứ hai và không ghi đè (cùng quy tắc mục 6).
S[8] = async (br, base) => {
  const A = mockApi({ lateCouples: [{ id: 'c-claimed', profile: { budget: 700, guest_count: 150 } }] });
  const { page } = await open(br, base, A, { seedUser: USER_OK, hash: 'ngan-sach' });
  check('8: /api/me đầu trả rỗng + th_user dùng được -> onboarding mở ở màn gu', await waitSeen(page, GRID));
  await clickTop(page, /^Bỏ qua/); const hid = await hiddenNow(page); await page.waitForTimeout(500);
  check('8: hoàn tất khi /api/me lúc đó đã trả couple đã gộp -> onboarding đóng, 0 POST /api/couples, 0 PATCH', hid && A.posts().length === 0 && A.patches().length === 0, `${A.posts().length} POST, ${A.patches().length} PATCH`);
  check('8: thấy hồ sơ của couple đã gộp (700), không phải dữ liệu vừa nhập', (await waitSeen(page, /Hạng mục NS700/)) && !(await seen(page, /Hạng mục NS300/)));
};
// 9. /api/me treo (không bao giờ trả lời): không có th_user hay có th_user, onboarding không hiện, không tạo couple, vẫn là trạng thái chờ của T-061 (không chữ rỗng giả).
S[9] = async (br, base) => {
  for (const [tag, seed] of [['không có th_user', null], ['có th_user', USER_OK]]) {
    const A = mockApi({ me: 'hang' }); const { page } = await open(br, base, A, { seedUser: seed, hash: 'ngan-sach' });
    check(`9: /api/me treo, ${tag} -> onboarding không hiện trong 3 giây`, await neverShown(page, 3000));
    check(`9: /api/me treo, ${tag} -> không gọi tạo couple/ghi hồ sơ và không có chữ rỗng giả "Chưa có hạng mục"`, A.posts().length === 0 && A.patches().length === 0 && !(await seen(page, /Chưa có hạng mục/)));
  }
};

(async () => {
  const { chromium } = L.loadPlaywright(REPO);
  const dist = await L.buildDist(REPO); const srv = await L.serve(dist); const browser = await chromium.launch();
  try { for (const n of ONLY) { console.log(`# tiêu chí ${n}`); try { await S[n](browser, srv.base); } catch (e) { check(`tiêu chí ${n}: chạy được kịch bản`, false, e.message); } } }
  finally { await browser.close(); if (srv.close) srv.close(); }
  if (fails.length) { console.log('FAIL ' + fails.slice(0, 4).join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.log('FAIL không chạy được: ' + e.message); process.exit(2); });
