#!/usr/bin/env node
// T-295 eval tầng 1. Dùng: node eval/T-295/check.cjs --repo <tohong-front> --back <tohong-back> --only <1..3>   (in PASS hoặc FAIL <lý do>; thoát 0/1; 2 = không chạy được)
// Dùng lại thế giới của T-285 (eval/T-285/lib.cjs): vite dev của front + Chromium + code THẬT của back (worker.fetch + R2 giả), đồng hồ cố định. Không mạng ngoài.
// Spec: products/T-295-xoa-hang-muc-mau-khong-bi-tao-lai.md. Chỉ đo chữ người dùng thấy, thân HTTP và JSON của GET /budget, GET /summary; không đọc mã.
// 1 = hạng mục mẫu (Dự phòng + 10 hạng mục có vendor, kể cả đã đổi tên) không có nút "Xoá hạng mục"; hạng mục tự đặt (kể cả mang tên "Dự phòng phát sinh") có;
// 2 = hạng mục tự đặt xoá xong thì mất bền: tab Ngân sách và Trang chủ sau tải lại đều không còn, GET /budget không tạo lại;
// 3 = mọi trạng thái dữ liệu: a thiếu Dự phòng, b chưa từng lưu, c tổng đã lưu lệch hồ sơ (ghi thẳng budget.json), d a+c, và một ca phụ chốt chặn qua PATCH: GET /summary budget.spent_tr = tổng allocated_tr của GET /budget, và ô Ngân sách Trang chủ cùng trạng thái (Cân đối/Còn/Vượt) với tab. v2: mở rộng theo defect T-295-D1.
// Bản chụp cố định của eval/T-295/check.cjs (spec v3, qua Spec Gate 2026-12-18) cho bất biến T-295; không sửa cho khớp code.
const L = require('./lib.cjs');
const a = process.argv.slice(2), arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const REPO = arg('--repo') || process.env.TOHONG_FRONT_REPO || process.cwd(), BACK = arg('--back') || process.env.TOHONG_BACK_REPO || '/home/user/tohong-back', ONLY = Number(arg('--only'));
const fails = []; const bad = (m) => fails.push(m);
const MAU = ['reserve', 'venue', 'ceremony', 'photography', 'jewelry', 'attire', 'decor', 'makeup', 'transport', 'stationery', 'honeymoon'];
const CUSTOM = { id: 'c1700000000000', name: 'Hạng mục mới', pct: 0, priority: null, allocated_tr: 5, items: [] };
const DELETE = /Xoá hạng mục/i;
// Màn chào của onboarding phủ lên app trong thế giới giả; bấm bằng DOM để không bị nó chặn.
const domClick = (page, re) => page.evaluate((src) => { const r = new RegExp(src); const b = [...document.querySelectorAll('button')].find(x => r.test(x.innerText || '')); if (b) { b.click(); return true; } return false; }, re.source);
const sum = (cats) => cats.reduce((s, c) => s + (Number(c.allocated_tr) || 0), 0);
// Dòng "ĐÃ PHÂN BỔ  <T>tr / <M>tr  <trạng thái>" đầu tab Ngân sách
const tabHeader = (t) => { const m = /ĐÃ PHÂN BỔ\s*\n?\s*([\d.,]+)tr\s*\/\s*([\d.,]+)tr\s*\n?\s*(Cân đối|Còn [^\n]+|Vượt [^\n]+)/i.exec(t || ''); return m ? { alloc: m[1], total: m[2], status: m[3].trim() } : null; };
const STATUS = /(Cân đối|Còn [\d.,]+tr|Vượt [\d.,]+tr)/;
async function poll(fn, ms = 4000) { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v && v.ok) return v; await new Promise(r => setTimeout(r, 120)); } return v || { ok: false }; }

(async () => {
  if (!(ONLY >= 1 && ONLY <= 3)) { console.log('FAIL thiếu --only 1..3'); process.exit(2); }
  await L.run(REPO, async (browser, base) => {
    const C = (W) => `/api/couples/${W.cid}`;
    if (ONLY === 1) {
      const W = await L.world(BACK, { guests: [{ side: 'trai', status: 'yes', count: 10 }] });
      await W.putBudget((cats) => { for (const c of cats) if (c.id === 'reserve') c.name = 'Quỹ dự phòng'; else if (c.id === 'decor') c.name = 'Hoa cưới'; cats.push({ ...CUSTOM }, { ...CUSTOM, id: 'c1700000000001', name: 'Dự phòng phát sinh' }); });   // đổi tên mẫu; tự đặt mang tên mẫu
      const h = await L.open(browser, base, W);
      try {
        if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
        for (const id of [...MAU, CUSTOM.id, 'c1700000000001']) {
          await L.goto(h.page, 'ngan-sach/' + id);
          const t = await L.waitText(h.page, /Mục con/i);
          if (!t) { bad(`mở hạng mục ${id}: không thấy mục "Mục con"`); continue; }
          const has = DELETE.test(t);
          const tuDat = id.startsWith('c17');
          if (tuDat && !has) bad(`hạng mục tự đặt ${id} (kể cả mang tên "Dự phòng phát sinh") phải có nút "Xoá hạng mục"`);
          if (!tuDat && has) bad(`hạng mục mẫu ${id} (kể cả đã đổi tên) còn nút "Xoá hạng mục" (xoá xong bị tạo lại khi tải lại)`);
        }
      } finally { await h.ctx.close(); }
    }
    if (ONLY === 2) {
      const W = await L.world(BACK, { guests: [{ side: 'trai', status: 'yes', count: 10 }] });
      await W.putBudget((cats) => cats.push({ ...CUSTOM }));
      const h = await L.open(browser, base, W);
      try {
        if (!(await L.waitText(h.page, /ngày nữa/))) { bad('Trang chủ không hiện'); return; }
        await L.goto(h.page, 'ngan-sach/' + CUSTOM.id);
        if (!(await L.waitText(h.page, /Mục con/i))) { bad('không mở được hạng mục tự đặt'); return; }
        if (!(await domClick(h.page, DELETE))) { bad('hạng mục tự đặt không có nút "Xoá hạng mục"'); return; }
        const gone = await poll(async () => ({ ok: !(await W.getBudget()).categories.some(c => c.id === CUSTOM.id) }), 6000);
        if (!gone.ok) { bad('xoá hạng mục tự đặt: server vẫn còn hạng mục sau 6 giây'); return; }
        await h.page.reload(); await L.waitText(h.page, /ngày nữa/);
        const b = await W.getBudget();
        if (b.categories.some(c => c.id === CUSTOM.id)) bad('GET /budget tạo lại hạng mục tự đặt đã xoá');
        await L.goto(h.page, 'ngan-sach'); const t = await L.waitText(h.page, /ĐÃ PHÂN BỔ/);
        if (!t) bad('tab Ngân sách không hiện sau tải lại');
        else { if (/Hạng mục mới/.test(t)) bad('tab Ngân sách sau tải lại vẫn hiện hạng mục tự đặt đã xoá'); const hd = tabHeader(t); if (!hd) bad('không đọc được dòng "Đã phân bổ" của tab'); }
        const s = (await W.call('GET', `${C(W)}/summary`)).json;
        if (s.budget.spent_tr !== sum(b.categories)) bad(`GET /summary budget.spent_tr=${s.budget.spent_tr}, tab (GET /budget) tổng ${sum(b.categories)}`);
      } finally { await h.ctx.close(); }
    }
    if (ONLY === 3) { // "cùng một sự thật": mọi trạng thái dữ liệu, spent_tr và trạng thái ô Ngân sách bằng cái GET /budget đưa cho tab
      // Dựng lệch THẬT bằng W.bucket: PATCH hồ sơ co budget.json cùng lúc nên không tạo được lệch; ở đây ghi budget.json với tổng cũ (300, hạng mục co về 300) khi hồ sơ giữ tổng mới (500).
      const skew = async (W, dropReserve) => {
        const key = `data/couples/${W.cid}/budget.json`; const doc = JSON.parse(W.bucket.data.get(key));
        const k = 300 / (Number(doc.total_tr) || 300);
        doc.categories = doc.categories.filter(c => !(dropReserve && c.id === 'reserve')).map(c => ({ ...c, allocated_tr: Math.round((Number(c.allocated_tr) || 0) * k) }));
        doc.total_tr = 300; W.bucket.data.set(key, JSON.stringify(doc));
      };
      const GUESTS = [{ side: 'trai', status: 'yes', count: 10 }];
      const cases = [
        ['a: ngân sách đã lưu thiếu Dự phòng (dữ liệu cũ)', {}, async (W) => { await W.putBudget((cats) => { const i = cats.findIndex(c => c.id === 'reserve'); if (i >= 0) cats.splice(i, 1); }); }],
        ['b: chưa từng lưu ngân sách (như sau onboarding)', { noBudget: true }, async () => {}],
        ['c: tổng đã lưu 300 lệch tổng hồ sơ 500 (dựng bằng ghi thẳng budget.json)', { budget: 500 }, async (W) => { await skew(W, false); }],
        ['d: thiếu Dự phòng và tổng đã lưu 300 lệch hồ sơ 500 (ghi thẳng budget.json)', { budget: 500 }, async (W) => { await skew(W, true); }],
        ['phụ (chốt chặn): hồ sơ đổi 300 -> 500 qua PATCH, đường ghi chung co cả hai cùng lúc', {}, async (W) => { await W.call('PATCH', `/api/couples/${W.cid}`, { budget: 500 }); }],
      ];
      for (const [label, wo, setup] of cases) {
        const W = await L.world(BACK, { guests: GUESTS, ...wo });
        await setup(W);
        const h = await L.open(browser, base, W);
        try {
          if (!(await L.waitText(h.page, /ngày nữa/))) { bad(`${label}: Trang chủ không hiện`); continue; }
          const b = await W.getBudget(), s = (await W.call('GET', `${C(W)}/summary`)).json;
          if (s.budget.spent_tr !== sum(b.categories)) bad(`${label}: GET /summary budget.spent_tr=${s.budget.spent_tr}, GET /budget (cái tab hiện) tổng ${sum(b.categories)}`);
          await L.goto(h.page, 'ngan-sach'); const t = await L.waitText(h.page, /ĐÃ PHÂN BỔ/); const hd = tabHeader(t);
          if (!hd) { bad(`${label}: không đọc được dòng "Đã phân bổ" của tab`); continue; }
          await L.goto(h.page, 'trang-chu');
          const r = await poll(async () => { const tx = (await L.tiles(h.page))['Ngân sách'] || ''; const st = STATUS.exec(tx); return { ok: !!st && st[1] === hd.status, tx }; });
          if (!r.ok) bad(`${label}: ô Ngân sách Trang chủ ghi ${JSON.stringify(r.tx)}, tab ghi "${hd.alloc}tr / ${hd.total}tr ${hd.status}"; phải cùng trạng thái`);
        } finally { await h.ctx.close(); }
      }
    }
  });
  if (fails.length) { console.log('FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS'); process.exit(0);
})().catch(e => { console.log('FAIL (không chạy được) ' + e.message); process.exit(2); });
