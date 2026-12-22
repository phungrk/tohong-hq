// adv-01: khách gộp lỗi rồi đăng nhập, token khách còn trên máy. Câu của TÀI KHOẢN phải còn sau tải lại; câu của khách bỏ.
const L = require('./lib-adv.cjs');
L.run('adv-01', async (nh) => {
  const h = await nh({ auth: { startUser: null, mode: 'spa' }, claim: 500 });
  await h.ctx.addInitScript(() => { try { if (!localStorage.getItem('th_guest_token')) localStorage.setItem('th_guest_token', 'gtok-adv01'); } catch (e) {} });
  await L.holdTwo(h);
  const since = h.log.bodies.length;
  await h.page.evaluate(() => window.__fakeClerk.signIn('user_A')); await L.wait(h, 2500);
  L.must(await h.page.evaluate(() => window.__fakeClerk.signedIn), 'tiền đề: chưa đăng nhập');
  await L.expectGone(h, 'khách đăng nhập (gộp lỗi)', since);
  // Là tài khoản: hỏi ở cuộc cũ, bị từ chối
  await L.closeChat(h); await L.openConv(h, L.OLD); await L.dismiss(h); await L.send(h, L.Q2); await L.dismiss(h);
  await L.expectUnanswered(h, [L.Q2], 'tài khoản, trước tải lại');
  const tok = await h.page.evaluate(() => localStorage.getItem('th_guest_token'));
  for (let i = 0; i < 2; i++) {
    await h.page.reload(); await L.wait(h, 1500);
    await L.openChat(h); await L.dismiss(h); await L.closeChat(h); await L.openConv(h, L.OLD); await L.dismiss(h);
    await L.expectUnanswered(h, [L.Q2], `tài khoản, sau tải lại lần ${i + 1} (token khách ${tok ? 'còn' : 'không còn'})`);
  }
  L.must(h.log.chats.length === 3, `có ${h.log.chats.length} yêu cầu chat, người dùng bấm 3 lần`);
});
