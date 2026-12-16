#!/usr/bin/env node
// Bản chụp cố định của eval/T-286/check.cjs (spec T-286 v3) dùng cho bất biến planner/front/onboarding; không sửa cho khớp code.
// T-286 eval tầng 1. Dùng: node eval/T-286/check.cjs --repo <tohong-front> --only <1..3>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// 1 = NL-24 tài khoản từng có couple (kể cả dấu vết của bản cũ) mà server không còn thì onboarding bắt đầu sạch, tải lại ở bất kỳ bước nào trước màn gu vẫn sạch, không mất dữ liệu vendor của couple khác trên máy; 2 = bất biến T-255 giữ nguyên (chưa từng có couple + th_user -> màn gu, nháp giữ);
// 3 = NL-28 màn kết quả gu ghi đúng tên gu.
const L = require('./lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd(), ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const SKIP = new Error('skip');
const wait = (ms) => new Promise(r => setTimeout(r, ms));

// Mở bước 1 (từ màn chào) và đọc hai ô tên
async function namesAtStep1(page) {
  await L.clickBtn(page, /^Bắt đầu/); await page.waitForTimeout(400);
  return { bride: await page.getByPlaceholder('Tên cô dâu').inputValue(), groom: await page.getByPlaceholder('Tên chú rể').inputValue() };
}
// Xong onboarding bằng "Bỏ qua" ở màn gu; chờ POST
async function finishSkip(page, S, n) { await L.clickBtn(page, /^Bỏ qua/); const t0 = Date.now(); while (S.posts.length < n && Date.now() - t0 < 5000) await wait(50); await wait(800); }

(async () => {
  if (!(ONLY >= 1 && ONLY <= 3)) { console.log('FAIL thiếu --only 1..3'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    if (ONLY === 1) {
      { // 1a: máy có th_user (nháp cũ), lần đầu server còn couple, sau đó server không còn couple -> tải lại: màn chào sạch
        const S = L.mockServer([{ id: 'c_old' }]); const h = await L.open(browser, base, S, { seedUser: L.OLD_DRAFT });
        try {
          await wait(1500); if (await L.stepNow(h.page)) bad('1a: đã có couple mà onboarding vẫn hiện');
          S.couples = []; await h.page.reload();
          const s = await L.waitAnyStep(h.page); if (s !== 'welcome') bad(`1a: server không còn couple (máy từng thấy couple, có nháp cũ): onboarding phải mở ở màn chào, đang ở ${s}`);
          else { const n = await namesAtStep1(h.page); if (n.bride !== '' || n.groom !== '') bad(`1a: nháp cũ lọt vào bước 1: ${JSON.stringify(n)}`); }
        } catch (e) { if (e !== SKIP) throw e; } finally { await h.ctx.close(); }
      }
      { // 1b: đường thật: onboarding xong trên máy này (tạo couple), server bị xoá, tải lại -> màn chào sạch; làm lại thì lưu đúng giá trị mới, không dính nháp cũ
        const S = L.mockServer([]); const h = await L.open(browser, base, S);
        try {
          if ((await L.waitAnyStep(h.page)) !== 'welcome') { bad('1b: tài khoản mới không mở ở màn chào'); throw SKIP; }
          await L.toGrid(h.page, 'Lan', 'Minh'); await finishSkip(h.page, S, 1);
          if (S.posts.length !== 1) { bad(`1b: xong onboarding lần đầu phải tạo đúng 1 couple, đo được ${S.posts.length}`); throw SKIP; }
          S.couples = []; await h.page.reload();
          const s = await L.waitAnyStep(h.page); if (s !== 'welcome') { bad(`1b: sau khi server bị xoá (máy này đã onboarding xong): onboarding phải mở ở màn chào, đang ở ${s}`); throw SKIP; }
          const n = await namesAtStep1(h.page); if (n.bride !== '' || n.groom !== '') bad(`1b: tên của lần onboarding cũ còn dính ở bước 1: ${JSON.stringify(n)}`);
          await h.page.getByPlaceholder('Tên cô dâu').fill('Mai'); await h.page.getByPlaceholder('Tên chú rể').fill('Tuấn');
          await L.clickBtn(h.page, /^Tiếp theo/); await h.page.getByText('BƯỚC 2 / 3').first().waitFor(); await L.clickBtn(h.page, /^Tiếp theo/); await h.page.getByText('BƯỚC 3 / 3').first().waitFor();
          // 1c: tới màn gu của lần làm lại rồi tải lại (server vẫn không có couple) -> bất biến T-255 áp dụng như tài khoản mới: màn gu, giữ tên vừa nhập
          await h.page.reload(); const g = await L.waitAnyStep(h.page);
          if (g !== 'grid') bad(`1c: làm lại onboarding tới màn gu rồi tải lại (server chưa có couple): phải mở lại ở màn gu, đang ở ${g}`);
          else { await L.clickBtn(h.page, /^Bỏ qua/); const t0 = Date.now(); while (S.posts.length < 2 && Date.now() - t0 < 5000) await wait(50); await wait(800);
            const b = S.posts[1] || {}; if (b.bride_name !== 'Mai' || b.groom_name !== 'Tuấn') bad(`1c: sau khi tải lại ở màn gu, couple tạo ra phải mang tên vừa nhập Mai/Tuấn, đo được ${JSON.stringify(b)}`);
            const pr = S.patches[S.patches.length - 1] || {}; if (pr.guest_count !== 200 || pr.budget !== 500) bad(`1c: hồ sơ lưu phải theo giá trị mặc định (200 khách, 500tr), không phải nháp cũ: ${JSON.stringify({ guest_count: pr.guest_count, budget: pr.budget })}`); }
        } catch (e) { if (e !== SKIP) throw e; } finally { await h.ctx.close(); }
      }
      for (const [tag, extra] of [['th_vendors_<couple> (dấu vết bản cũ)', { th_vendors_c_old: '{}' }], ['th_evt_profile_completed_<couple> (dấu vết bản cũ)', { th_evt_profile_completed_c_old: '1' }]]) { // 1f: trình duyệt cũ: không có dấu mới, server không còn couple
        const S = L.mockServer([]); const h = await L.open(browser, base, S, { seedUser: L.OLD_DRAFT, extra });
        try {
          const s = await L.waitAnyStep(h.page); if (s !== 'welcome') { bad(`1f: trình duyệt cũ (th_user cũ + ${tag}), server không còn couple: phải mở màn chào sạch, đang ở ${s}`); continue; }
          const n = await namesAtStep1(h.page); if (n.bride !== '' || n.groom !== '') bad(`1f: (${tag}) nháp cũ lọt vào bước 1: ${JSON.stringify(n)}`);
          await h.page.reload(); const s2 = await L.waitAnyStep(h.page); if (s2 !== 'welcome') bad(`1f: (${tag}) tải lại ở bước 1 của lần làm lại sạch: phải về màn chào, đang ở ${s2}`);
        } catch (e) { if (e !== SKIP) throw e; } finally { await h.ctx.close(); }
      }
      { // 1g: máy dùng chung: danh sách "Đang xem" của couple khác (chỉ có trên máy) còn nguyên sau khi onboarding mở sạch cho tài khoản không còn couple
        const v = { id: 'v2', name: 'Studio v2', price: 5, priceTotal: 5 };
        const S = L.mockServer([]); const h = await L.open(browser, base, S, { seedUser: L.OLD_DRAFT, extra: { th_vendors_c_other: JSON.stringify({ decor: { shortlisted: [v], confirmed: null } }) } });
        try {
          if ((await L.waitAnyStep(h.page)) !== 'welcome') { bad('1g: không mở màn chào sạch'); throw SKIP; }
          S.couples = [{ id: 'c_other' }]; await h.page.reload(); await wait(1500);
          await h.page.evaluate(() => { window.location.hash = '#/ngan-sach'; }); await wait(800);
          const t = await L.bodyText(h.page); if (!/Đang xem 1 vendor/.test(t)) bad('1g: danh sách "Đang xem 1 vendor" của couple khác trên máy dùng chung bị mất sau khi onboarding mở sạch');
        } catch (e) { if (e !== SKIP) throw e; } finally { await h.ctx.close(); }
      }
      { // 1e: bắt đầu sạch rồi tải lại trước khi tới màn gu (ở màn chào, ở bước 1, ở bước 2): vẫn màn chào sạch, không quay về nháp cũ
        const S = L.mockServer([{ id: 'c_old' }]); const h = await L.open(browser, base, S, { seedUser: L.OLD_DRAFT });
        try {
          await wait(1500); S.couples = []; await h.page.reload();
          if ((await L.waitAnyStep(h.page)) !== 'welcome') { bad('1e: không mở màn chào sạch'); throw SKIP; }
          await h.page.reload(); let s = await L.waitAnyStep(h.page); if (s !== 'welcome') { bad(`1e: tải lại ngay ở màn chào sạch: phải vẫn là màn chào, đang ở ${s}`); throw SKIP; }
          await L.clickBtn(h.page, /^Bắt đầu/); await h.page.waitForTimeout(400); await h.page.reload(); s = await L.waitAnyStep(h.page); if (s !== 'welcome') { bad(`1e: tải lại ở bước 1: phải về màn chào, đang ở ${s}`); throw SKIP; }
          await L.clickBtn(h.page, /^Bắt đầu/); await h.page.waitForTimeout(400); await h.page.getByPlaceholder('Tên cô dâu').fill('Mai'); await h.page.getByPlaceholder('Tên chú rể').fill('Tuấn');
          await L.clickBtn(h.page, /^Tiếp theo/); await h.page.getByText('BƯỚC 2 / 3').first().waitFor(); await h.page.reload(); s = await L.waitAnyStep(h.page);
          if (s !== 'welcome') bad(`1e: tải lại ở bước 2 (chưa tới màn gu): phải về màn chào, đang ở ${s}`);
          else { const n = await namesAtStep1(h.page); if (n.bride !== '' || n.groom !== '') bad(`1e: sau tải lại ở bước 2, bước 1 còn dính nháp: ${JSON.stringify(n)}`); }
        } catch (e) { if (e !== SKIP) throw e; } finally { await h.ctx.close(); }
      }
      { // 1d: nháp cũ không lọt vào hồ sơ lưu ở lần làm lại sạch (máy từng thấy couple, có th_user cũ 300 khách/900tr)
        const S = L.mockServer([{ id: 'c_old' }]); const h = await L.open(browser, base, S, { seedUser: L.OLD_DRAFT });
        try {
          await wait(1500); S.couples = []; await h.page.reload();
          if ((await L.waitAnyStep(h.page)) !== 'welcome') { bad('1d: không mở ở màn chào'); throw SKIP; }
          await L.toGrid(h.page, 'Mai', 'Tuấn'); await finishSkip(h.page, S, 1);
          const b = S.posts[0] || {}, pr = S.patches[0] || {};
          if (b.bride_name !== 'Mai' || b.groom_name !== 'Tuấn') bad(`1d: couple tạo ra phải mang tên vừa nhập, đo được ${JSON.stringify(b)}`);
          if (pr.guest_count !== 200 || pr.budget !== 500) bad(`1d: hồ sơ lưu phải theo mặc định 200 khách/500tr, không phải nháp cũ 300/900: ${JSON.stringify({ guest_count: pr.guest_count, budget: pr.budget })}`);
        } catch (e) { if (e !== SKIP) throw e; } finally { await h.ctx.close(); }
      }
    }
    if (ONLY === 2) { // bất biến T-255 (INV-A) giữ nguyên: máy chưa từng thấy couple, có th_user dùng được -> màn gu, nháp giữ
      const S = L.mockServer([]); const h = await L.open(browser, base, S, { seedUser: L.OLD_DRAFT });
      try {
        const s = await L.waitAnyStep(h.page); if (s !== 'grid') { bad(`máy chưa từng thấy couple, có th_user dùng được, server chưa có couple: onboarding phải mở ở màn gu (T-255), đang ở ${s}`); return; }
        await L.clickBtn(h.page, /^Bỏ qua/); const t0 = Date.now(); while (!S.posts.length && Date.now() - t0 < 5000) await wait(50); await wait(800);
        const b = S.posts[0] || {}; if (b.bride_name !== 'Hoa Cũ' || b.groom_name !== 'Nam Cũ') bad(`dữ liệu của th_user phải được giữ khi mở lại giữa chừng (T-255): couple tạo ra mang ${JSON.stringify(b)}`);
      } finally { await h.ctx.close(); }
    }
    if (ONLY === 3) { // NL-28
      const S = L.mockServer([]); const h = await L.open(browser, base, S); const pg = h.page;
      try {
        if ((await L.waitAnyStep(pg)) !== 'welcome') { bad('không mở ở màn chào'); return; }
        await L.toGrid(pg, 'Lan', 'Minh');
        const LBL = { han: ['Studio tông Hàn, voan trùm', 'Hoa trắng pastel, mơ màng'], luxury: ['Dưới đèn chùm pha lê', 'Váy xòe lộng lẫy, sân khấu lớn'], rustic: ['Tường cổ rêu phong', 'Vách gỗ mộc'],
          natural: ['Thuyền nhỏ trên hồ xanh', 'Dưới tán cây xanh'], modern: ['Kiến trúc bê tông, hồ nước', 'Đồi cát, khoảng trống tối giản'], traditional: ['Cô dâu áo dài đỏ · cổng hoa', 'Áo dài đôi ngày rước dâu'] };
        const WANT = { han: 'Hàn', luxury: 'sang trọng', rustic: 'mộc mạc', natural: 'tự nhiên', modern: 'hiện đại tối giản', traditional: 'truyền thống' };
        const keys = Object.keys(LBL);
        const result = async (picks) => { for (const l of picks) await pg.getByText(l, { exact: true }).first().click(); await L.clickBtn(pg, /^Xem Gu của tôi/); await pg.getByText('Phong cách của bạn').first().waitFor(); return L.bodyText(pg); };
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i], o1 = keys[(i + 1) % 6], o2 = keys[(i + 2) % 6];
          const t = await result([...LBL[k], LBL[o1][0], LBL[o2][0]]);   // gu k chiếm 50% (hai ảnh), hai gu khác 25% mỗi gu
          const want = `Photographer phong cách ${WANT[k]} tại TP.HCM`; const lines = t.split('\n').map(s => s.trim());
          if (!lines.includes(want)) bad(`gu đứng đầu là "${k}": dòng ưu tiên phải là "${want}", đo được ${JSON.stringify(lines.filter(l => /^Photographer/.test(l)))}`);
          if (/phong cách\s+phong cách/i.test(t)) bad(`gu đứng đầu "${k}": màn kết quả còn lặp "phong cách phong cách"`);
          if (/(^|[^A-Za-zÀ-ỹ])hàn([^A-Za-zÀ-ỹ]|$)/.test(t)) bad(`gu đứng đầu "${k}": màn kết quả còn viết thường "hàn" (phải là "Hàn")`);
          const venue = lines.find(l => /^Venue hợp tông/.test(l)); if (!venue || !/^Venue hợp tông (phong cách Hàn|sang trọng|mộc mạc|tự nhiên|hiện đại tối giản|truyền thống), trong tầm 500tr$/.test(venue)) bad(`gu đứng đầu "${k}": dòng Venue không đúng khuôn "Venue hợp tông <tên gu>, trong tầm 500tr" (Hàn viết "phong cách Hàn"): ${JSON.stringify(venue)}`);
          await L.clickBtn(pg, /^Chọn lại ảnh/); await pg.getByText('BƯỚC 3 / 3').first().waitFor();
        }
        // Hàn đứng thứ hai: dòng Venue phải ghi đúng chữ
        const t2 = await result([...LBL.luxury, LBL.han[0], LBL.rustic[0]]); const v2 = t2.split('\n').map(s => s.trim()).find(l => /^Venue hợp tông/.test(l));
        if (/hàn/i.test(v2 || '') && v2 !== 'Venue hợp tông phong cách Hàn, trong tầm 500tr') bad(`Hàn đứng thứ hai: dòng Venue phải là "Venue hợp tông phong cách Hàn, trong tầm 500tr", đo được ${JSON.stringify(v2)}`);
      } finally { await h.ctx.close(); }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
