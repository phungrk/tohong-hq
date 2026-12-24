#!/usr/bin/env node
// T-340 adv-01: danh sách ít hơn 5 hàng (spec: "ít hơn 5 hàng thì mọi hàng"), hạng mục không ở noFit.
// Pool thật không có ca này, nên back thật được gọi rồi cắt phản hồi /vendors/match còn 3 hàng (total 3, noFit null).
//  (a) 3 hàng đều "Vượt dự toán" → "Để tham khảo", không đoạn tóm tắt, không chữ thay thế.
//  (b) 3 hàng, hàng 3 vừa dự toán → giữ "Gợi ý phù hợp" và đoạn tóm tắt.
//  (c) 1 hàng duy nhất, vượt → "Để tham khảo", không đoạn tóm tắt.
const T = require('./lib/adv.cjs');
const cut = (n, fitAt) => async (h, W) => {
  await h.page.route(/\/api\/vendors\/match/, async (route) => {
    const req = route.request(), u = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fallback();
    const r = await W.call('GET', u.pathname + u.search);
    const j = r.json || {};
    if (Array.isArray(j.vendors)) {
      j.vendors = Number(u.searchParams.get('offset') || 0) > 0 ? [] : j.vendors.slice(0, n);
      j.vendors.forEach((v, i) => { if (v.match) v.match.overBudget = i !== fitAt; });
      j.total = n; j.noFit = null;
    }
    return route.fulfill({ status: r.status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(j) });
  });
};
T.main(async (browser, base) => {
  for (const [n, fitAt, label] of [[3, -1, 'a'], [3, 2, 'b'], [1, -1, 'c']]) {
    const where = `(${label}) trang điểm 1tr, ${n} hàng${fitAt >= 0 ? `, hàng ${fitAt + 1} vừa` : ', đều vượt'}`;
    const s = await T.scene(browser, base, 'makeup', 1, { beforeOpen: cut(n, fitAt) });
    try {
      if (!/sát nhu cầu|phù hợp|hợp với bạn/.test(s.first.whyThoseVendors || '')) T.stop(`${where}: back không còn câu tóm tắt để đối chứng`);
      const c = await T.card(s.h);
      if (c.rows.length !== n) T.stop(`${where}: thẻ cần đúng ${n} hàng (đọc ${c.rows.length})`);
      const overs = c.rows.map((r) => T.OVER.test(r.text));
      if (overs.some((o, i) => o !== (i !== fitAt))) T.stop(`${where}: huy hiệu không như ca thử (${overs.join()})`);
      if (fitAt < 0) T.expectRef(c, 1, where); else T.expectNormal(c, where);
    } finally { await s.h.ctx.close(); }
  }
});
