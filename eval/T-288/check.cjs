#!/usr/bin/env node
// T-288 eval tầng 1. Dùng: node eval/T-288/check.cjs --repo <tohong-front> --only <1..7>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// "Hôm nay" luôn là ngày lịch Asia/Ho_Chi_Minh của đồng hồ cố định; mỗi ca chạy ở hai múi giờ máy (xem lib.cjs).
const { open, openPaywall, readPaywall, run, TZS, PRICES, PLAN_DAYS } = require('./lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || '/home/user/tohong-front', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const NOON = '2026-12-15T12:00:00+07:00';
// Ngưỡng mặc định (câu hỏi mở cho Capu): còn <=30 ngày -> 1 tháng; 31..90 -> 3; 91..180 -> 6; >=181 -> 12.
const recFor = (d) => (d <= 30 ? 1 : d <= 90 ? 3 : d <= 180 ? 6 : 12);
// Chờ dòng "Đám cưới ..." xuất hiện (tối đa 5 giây) rồi đọc.
async function readWhenLine(page) { for (let i = 0; i < 50; i++) { const r = await readPaywall(page); if (r && r.line) return r; await page.waitForTimeout(100); } return readPaywall(page); }

(async () => {
  if (!(ONLY >= 1 && ONLY <= 7)) { console.log('FAIL thiếu --only 1..7'); process.exit(2); }
  await run(REPO, async (browser, base) => {
    const probe = async (c, tag, fn) => { const h = await open(browser, base, c); try { if (!(await openPaywall(h))) { bad(`${tag}: không mở được màn gói (tiêu đề "Mở khóa Tơ Hồng AI" không hiện)`); return; } await fn(h); } finally { await h.ctx.close(); } };

    if (ONLY === 1) { // số ngày còn lại đúng theo lịch Asia/Ho_Chi_Minh, ở mọi múi giờ máy, không ghi cứng
      const cases = [
        { now: NOON, wedding: '2026-12-16', days: 1 }, { now: NOON, wedding: '2027-02-02', days: 49 }, { now: NOON, wedding: '2028-01-19T00:00:00.000Z', days: 400 },
        { now: '2026-12-16T00:30:00+07:00', wedding: '2026-12-16', days: 0 },   // 17:30 UTC ngày 15 nhưng đã là ngày 16 ở VN
        { now: '2026-12-16T03:00:00+07:00', wedding: '2026-12-20', days: 4 },   // back cũ ceil(UTC) sẽ ra 5
        { now: '2026-12-15T23:59:00+07:00', wedding: '2026-12-20', days: 5 },
        { now: NOON, wedding: '2026-12-15', days: 0 },
      ];
      for (const tz of TZS) for (const c of cases) {
        const tag = `[${tz}, bây giờ ${c.now}, ngày cưới ${c.wedding}]`;
        await probe({ tz, now: c.now, wedding: c.wedding }, tag, async (h) => {
          const r = await readWhenLine(h.page);
          if (c.days === 0) { if (!r.line || !/^Đám cưới diễn ra hôm nay/.test(r.line)) bad(`${tag}: ngày cưới là hôm nay, mong dòng "Đám cưới diễn ra hôm nay…", thấy ${JSON.stringify(r.line)}`); if (/còn \d+ ngày/.test(r.text)) bad(`${tag}: ngày cưới là hôm nay mà vẫn có câu "còn N ngày"`); return; }
          const m = r.line && /^Đám cưới còn (\d+) ngày/.exec(r.line);
          if (!m) bad(`${tag}: mong "Đám cưới còn ${c.days} ngày", thấy ${JSON.stringify(r.line)}`);
          else if (Number(m[1]) !== c.days) bad(`${tag}: mong còn ${c.days} ngày, thấy ${m[1]}`);
          if (c.days !== 48 && /(^|\D)48 ngày/.test(r.text)) bad(`${tag}: màn gói vẫn còn số 48 ngày ghi cứng`);
        });
      }
    }

    if (ONLY === 2) { // gói gợi ý theo số ngày: đúng một dòng "Hợp với bạn", được chọn sẵn, nêu trong câu; biên 30/31, 90/91, 180/181
      const D = { 30: '2027-01-14', 31: '2027-01-15', 90: '2027-03-15', 91: '2027-03-16', 180: '2027-06-13', 181: '2027-06-14' };
      for (const [d, wd] of Object.entries(D)) {
        const days = Number(d), want = recFor(days), tag = `[còn ${days} ngày]`;
        await probe({ tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: wd }, tag, async (h) => {
          const r = await readWhenLine(h.page);
          const tagged = r.rows.filter(x => x.tag);
          if (r.rows.length !== 4) bad(`${tag}: màn gói phải có đúng 4 gói, thấy ${r.rows.length}`);
          if (tagged.length !== 1) bad(`${tag}: phải có đúng 1 gói mang nhãn "Hợp với bạn", thấy ${tagged.length}`);
          else if (tagged[0].months !== want) bad(`${tag}: gói "Hợp với bạn" là ${tagged[0].months} tháng, mong ${want} tháng`);
          if (!r.cta || !r.cta.startsWith(`Chọn gói ${want} tháng · ${PRICES[want]}`)) bad(`${tag}: gói chọn sẵn phải là ${want} tháng (nút: ${JSON.stringify(r.cta)})`);
          const g = r.line && /gói (\d+) tháng/.exec(r.line);
          if (!g || Number(g[1]) !== want) bad(`${tag}: câu "Đám cưới còn…" phải nêu "gói ${want} tháng", thấy ${JSON.stringify(r.line)}`);
        });
      }
    }

    if (ONLY === 3) { // không biết ngày cưới (thiếu, đã qua, hỏng, lỗi tải, đang tải): không nêu số ngày, không gợi ý, chọn sẵn 3 tháng như cũ
      const cases = [
        { name: 'wedding_date null', wedding: null }, { name: 'ngày cưới đã qua', wedding: '2026-12-10' }, { name: 'ngày hỏng "abc"', wedding: 'abc' },
        { name: 'ngày không tồn tại 2027-02-30', wedding: '2027-02-30' }, { name: 'summary HTTP 500', wedding: '2027-03-15', summary: '500' }, { name: 'summary ngắt mạng', wedding: '2027-03-15', summary: 'abort' },
      ];
      for (const c of cases) {
        const tag = `[${c.name}]`;
        await probe({ tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: c.wedding, summary: c.summary || 'ok' }, tag, async (h) => {
          await h.page.waitForTimeout(2500); const r = await readPaywall(h.page);
          if (r.line) bad(`${tag}: không biết ngày cưới mà vẫn hiện dòng ${JSON.stringify(r.line)}`);
          if (/(^|\D)\d+ ngày/.test(r.text)) bad(`${tag}: không biết ngày cưới mà màn gói vẫn có số ngày`);
          if (r.rows.some(x => x.tag)) bad(`${tag}: không biết ngày cưới mà vẫn gắn nhãn "Hợp với bạn"`);
          if (!r.cta || !r.cta.startsWith(`Chọn gói 3 tháng · ${PRICES[3]}`)) bad(`${tag}: không biết ngày cưới thì chọn sẵn gói 3 tháng như cũ (nút: ${JSON.stringify(r.cta)})`);
        });
      }
      // đang tải: trong lúc summary chưa về không được hiện số ngày nào (kể cả 48), về rồi thì đúng
      const h = await open(browser, base, { tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: '2027-03-16', summaryDelay: 2500 });
      try {
        if (!(await openPaywall(h))) bad('[summary chậm]: không mở được màn gói');
        else {
          const seen = []; let waitCta = null, waitTag = false;
          for (let i = 0; i < 12; i++) { const r = await readPaywall(h.page); if (r && (r.line || /(^|\D)\d+ ngày/.test(r.text))) seen.push(r.line || r.text.slice(0, 60)); if (r && !r.line) { waitCta = r.cta; waitTag = waitTag || r.rows.some(x => x.tag); } await h.page.waitForTimeout(100); }
          if (!waitCta || !waitCta.startsWith(`Chọn gói 3 tháng · ${PRICES[3]}`)) bad(`[summary chậm]: lúc chờ dữ liệu phải chọn sẵn 3 tháng (nút: ${JSON.stringify(waitCta)})`);
          if (waitTag) bad('[summary chậm]: lúc chờ dữ liệu không được gắn nhãn "Hợp với bạn"');
          if (seen.length) bad(`[summary chậm]: lúc dữ liệu chưa về vẫn hiện số ngày (${JSON.stringify(seen[0])})`);
          const r = await readWhenLine(h.page);
          if (!r.line || !/^Đám cưới còn 91 ngày/.test(r.line)) bad(`[summary chậm]: khi dữ liệu về phải hiện "Đám cưới còn 91 ngày", thấy ${JSON.stringify(r.line)}`);
          if (!r.cta || !r.cta.startsWith(`Chọn gói 6 tháng · ${PRICES[6]}`)) bad(`[summary chậm]: người dùng chưa chọn gì, khi dữ liệu về phải chọn sẵn gói gợi ý 6 tháng (nút: ${JSON.stringify(r.cta)})`);
        }
      } finally { await h.ctx.close(); }
    }

    if (ONLY === 4) { // giá và luồng chọn gói không đổi, chọn sẵn gói gợi ý và gửi đúng nó; chọn tay vẫn được; thử thêm lượt vẫn một lần
      const h = await open(browser, base, { tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: '2027-04-14' }); // còn 120 ngày -> gợi ý 6 tháng
      try {
        if (!(await openPaywall(h))) { bad('không mở được màn gói'); return; }
        const r = await readWhenLine(h.page);
        for (const x of r.rows) if (!x.text.includes(PRICES[x.months])) bad(`gói ${x.months} tháng phải giữ giá ${PRICES[x.months]}, thấy ${JSON.stringify(x.text)}`);
        if (!/Thử thêm 3 lượt/.test(r.text)) bad('mất dòng "Thử thêm 3 lượt · miễn phí"');
        if (!r.cta || !r.cta.startsWith(`Chọn gói 6 tháng · ${PRICES[6]}`)) bad(`còn 120 ngày: phải chọn sẵn gói 6 tháng (nút: ${JSON.stringify(r.cta)})`);
        const tagged = r.rows.filter(x => x.tag); if (tagged.length !== 1 || tagged[0].months !== 6) bad('còn 120 ngày: nhãn "Hợp với bạn" phải ở gói 6 tháng');
        // chọn tay gói 12 tháng: nút đổi, nhãn gợi ý không chạy theo lựa chọn
        await h.page.getByRole('button', { name: /^12 tháng/ }).first().click(); await h.page.waitForTimeout(300);
        const r2 = await readPaywall(h.page);
        if (!r2.cta || !r2.cta.startsWith(`Chọn gói 12 tháng · ${PRICES[12]}`)) bad(`chọn tay 12 tháng mà nút là ${JSON.stringify(r2.cta)}`);
        const t2 = r2.rows.filter(x => x.tag); if (t2.length !== 1 || t2[0].months !== 6) bad('sau khi chọn tay, nhãn "Hợp với bạn" phải vẫn ở gói 6 tháng');
        // quay về gói gợi ý và gửi: đúng một POST upgrade-request mang plan m6
        await h.page.getByRole('button', { name: /^6 tháng/ }).first().click(); await h.page.waitForTimeout(200);
        await h.page.getByRole('button', { name: /^Chọn gói 6 tháng/ }).click(); await h.page.waitForTimeout(1500);
        if (h.log.upgradePosts.length !== 1) bad(`gửi yêu cầu phải gọi POST upgrade-request đúng 1 lần, đo được ${h.log.upgradePosts.length}`);
        else { const b = h.log.upgradePosts[0]; if (b.plan !== 'm6') bad(`POST upgrade-request mang plan ${JSON.stringify(b.plan)}, mong "m6"`); const extra = Object.keys(b).filter(k => !['plan', 'contact'].includes(k)); if (extra.length) bad(`POST upgrade-request thêm trường lạ: ${extra.join(',')}`); }
        const pend = await h.page.getByTestId('upgrade-pending-title').count(); if (!pend) bad('sau khi gửi không thấy màn "Chờ Tơ Hồng hướng dẫn thanh toán"');
        else if (!(await h.page.getByText(`Gói 6 tháng · ${PRICES[6]}`).count())) bad(`màn chờ phải ghi "Gói 6 tháng · ${PRICES[6]}"`);
      } finally { await h.ctx.close(); }
      const t = await open(browser, base, { tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: '2027-04-14' });
      try {
        if (!(await openPaywall(t))) bad('không mở được màn gói (ca thử thêm lượt)');
        else { await t.page.getByText('Thử thêm 3 lượt', { exact: false }).first().click(); await t.page.waitForTimeout(1200); if (t.log.trialPosts !== 1) bad(`"Thử thêm 3 lượt" phải gọi POST subscription/trial đúng 1 lần, đo được ${t.log.trialPosts}`); }
      } finally { await t.ctx.close(); }
    }

    if (ONLY === 5) { // lựa chọn của người dùng luôn thắng gợi ý: dữ liệu về muộn, hoặc "Chọn lại gói khác" từ màn chờ
      const D120 = '2027-04-14'; // còn 120 ngày -> gợi ý 6 tháng
      { // 5a: bấm 12 tháng trước khi summary về
        const h = await open(browser, base, { tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: D120, summaryDelay: 2500 });
        try {
          if (!(await openPaywall(h))) bad('5a: không mở được màn gói');
          else {
            const r0 = await readPaywall(h.page); if (r0.line) bad('5a: tiền đề sai, dữ liệu đã về trước khi bấm');
            await h.page.getByRole('button', { name: /^12 tháng/ }).first().click();
            const r = await readWhenLine(h.page);
            if (!r.line) bad('5a: dữ liệu không về');
            if (!r.cta || !r.cta.startsWith(`Chọn gói 12 tháng · ${PRICES[12]}`)) bad(`5a: người dùng đã bấm 12 tháng, dữ liệu về muộn không được đổi lựa chọn (nút: ${JSON.stringify(r.cta)})`);
            const tg = r.rows.filter(x => x.tag); if (tg.length !== 1 || tg[0].months !== 6) bad('5a: nhãn "Hợp với bạn" phải ở 6 tháng khi dữ liệu về');
          }
        } finally { await h.ctx.close(); }
      }
      for (const [name, delay] of [['5b "Chọn lại gói khác", dữ liệu về trước', 0], ['5c "Chọn lại gói khác", dữ liệu về sau khi bấm', 2500]]) {
        const h = await open(browser, base, { tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: D120, summaryDelay: delay, pendingPlan: 'm1' });
        try {
          await h.page.getByRole('button', { name: /^AI$/ }).first().waitFor({ state: 'visible' }); await h.page.waitForTimeout(400); await h.page.getByRole('button', { name: /^AI$/ }).first().click();
          try { await h.page.getByTestId('upgrade-pending-title').waitFor({ state: 'visible', timeout: 6000 }); } catch { bad(`${name}: không thấy màn chờ của yêu cầu nâng cấp đang chờ`); continue; }
          if (!delay) await h.page.waitForTimeout(1500);
          await h.page.getByRole('button', { name: /^Chọn lại gói khác/ }).click();
          const r = await readWhenLine(h.page);
          if (!r.line) { bad(`${name}: dữ liệu không về`); continue; }
          if (!r.cta || !r.cta.startsWith(`Chọn gói 1 tháng · ${PRICES[1]}`)) bad(`${name}: "Chọn lại gói khác" phải mở danh sách với gói đang chờ (1 tháng) được chọn, không bị gợi ý 6 tháng đè (nút: ${JSON.stringify(r.cta)})`);
          const tg = r.rows.filter(x => x.tag); if (tg.length !== 1 || tg[0].months !== 6) bad(`${name}: nhãn "Hợp với bạn" phải ở 6 tháng`);
        } finally { await h.ctx.close(); }
      }
    }

    if (ONLY === 6) { // chữ trong màn gói không nói sai so với số ngày thật: gói ngắn hơn số ngày còn lại không được nói "đủ"/"tới ngày cưới"/"cận ngày"/"cần gấp"
      const BAN = /đủ|ngày cưới|cận ngày|cần gấp/i;
      const cases = [{ n: 20, wd: '2027-01-04' }, { n: 120, wd: '2027-04-14' }, { n: 277, wd: '2027-09-18' }, { n: 400, wd: '2028-01-19' }, { n: 0, wd: '2026-12-15' }, { n: null, wd: null }];
      for (const c of cases) {
        const tag = `[${c.n == null ? 'không biết ngày cưới' : 'còn ' + c.n + ' ngày'}]`;
        await probe({ tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: c.wd }, tag, async (h) => {
          if (c.n != null) await readWhenLine(h.page); else await h.page.waitForTimeout(2000);
          const r = await readPaywall(h.page);
          for (const x of r.rows) {
            const covers = c.n != null && PLAN_DAYS[x.months] >= c.n;
            const body = x.text.replace(/Hợp với bạn|Tiết kiệm nhất/g, '');
            if (!covers && BAN.test(body)) bad(`${tag}: gói ${x.months} tháng (${PLAN_DAYS[x.months]} ngày) không phủ tới ngày cưới nhưng chữ dưới gói nói ${JSON.stringify(body.match(BAN)[0])} (${JSON.stringify(x.text)})`);
          }
          if (c.n != null && c.n > 365 && r.line && /đủ/i.test(r.line)) bad(`${tag}: còn ${c.n} ngày, gói dài nhất 365 ngày, mà dòng đầu vẫn nói "đủ" (${JSON.stringify(r.line)})`);
        });
      }
    }

    if (ONLY === 7) { // chế độ chỉ xem: thấy số ngày thật và gợi ý như người quản lý, nhưng không có nút chọn gói và không gửi được yêu cầu
      const h = await open(browser, base, { tz: 'Asia/Ho_Chi_Minh', now: NOON, wedding: '2027-04-14', role: 'viewer' });
      try {
        if (!(await openPaywall(h))) { bad('không mở được màn gói ở chế độ chỉ xem'); return; }
        const r = await readWhenLine(h.page);
        if (!r.line || !/^Đám cưới còn 120 ngày/.test(r.line)) bad(`viewer: phải thấy "Đám cưới còn 120 ngày", thấy ${JSON.stringify(r.line)}`);
        const tg = r.rows.filter(x => x.tag); if (tg.length !== 1 || tg[0].months !== 6) bad('viewer: nhãn "Hợp với bạn" phải ở gói 6 tháng');
        if (r.cta) bad(`viewer: không được có nút chọn gói (thấy ${JSON.stringify(r.cta)})`);
        if (!/chế độ chỉ xem/.test(r.text)) bad('viewer: mất thông báo "chế độ chỉ xem"');
        for (const x of r.rows) if (!x.text.includes(PRICES[x.months])) bad(`viewer: gói ${x.months} tháng mất giá ${PRICES[x.months]}`);
        await h.page.getByRole('button', { name: /^3 tháng/ }).first().click().catch(() => {}); await h.page.waitForTimeout(800);
        if (h.log.upgradePosts.length) bad('viewer: có gọi POST upgrade-request');
      } finally { await h.ctx.close(); }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
