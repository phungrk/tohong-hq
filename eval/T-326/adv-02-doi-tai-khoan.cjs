// adv-02: đổi người không qua tải lại: A đang giữ câu -> B đăng nhập thẳng (không qua bước chưa đăng nhập), và A hết hạn -> B đăng nhập tại chỗ.
const L = require('./adv-lib.cjs');
L.run('adv-02', async (nh) => {
  for (const via of ['thẳng', 'qua hết hạn']) {
    const h = await nh({ auth: { startUser: 'user_A', mode: 'spa' } }), tag = `A sang B (${via})`;
    await L.holdTwo(h);
    const since = h.log.bodies.length;
    if (via === 'qua hết hạn') { await h.page.evaluate(() => window.__fakeClerk.expire()); await L.wait(h, 800); }
    await h.page.evaluate(() => window.__fakeClerk.signIn('user_B')); await L.wait(h, 2000);
    await L.expectGone(h, tag, since);
    await h.page.reload(); await L.wait(h, 1500);
    await L.expectGone(h, tag + ', B tải lại', since);
    L.must(h.log.chats.length === 2, `${tag}: ${h.log.chats.length} yêu cầu chat, người dùng bấm 2 lần`);
  }
});
