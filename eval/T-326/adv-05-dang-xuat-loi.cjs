// adv-05: đăng xuất lỗi (Clerk ném lỗi) đúng lúc một câu đang chờ server; sau đó đăng xuất lại thành công.
// Mong đợi: không lộ chữ câu sau lần đăng xuất thành công (kể cả câu bị từ chối muộn), số yêu cầu chat không vượt số lần bấm.
const L = require('./lib-adv.cjs');
L.run('adv-05', async (nh) => {
  const h = await nh({ auth: { startUser: 'user_A', mode: 'spa', failOnce: true } });
  await L.holdTwo(h);
  await L.closeChat(h); await L.openConv(h, L.OLD); await L.dismiss(h);
  h.S.delay = 4000; await L.send(h, L.Q2);
  await L.closeChat(h);
  await h.page.getByRole('button', { name: 'Mở menu' }).first().click(); await L.wait(h, 400);
  await h.page.getByRole('button', { name: /^Đăng xuất$/ }).click();
  await h.page.getByRole('button', { name: /^Xác nhận đăng xuất$/ }).click(); await L.wait(h, 1500);
  L.must(await h.page.evaluate(() => window.__fakeClerk.signedIn), 'tiền đề: đăng xuất lỗi mà đã ra ngoài');
  await L.wait(h, 4000); h.S.delay = 0;
  await h.page.keyboard.press('Escape').catch(() => {});
  const close = h.page.getByRole('button', { name: /Đóng|Đã hiểu|OK/ });
  if (await h.page.getByText(/không đăng xuất được|chưa đăng xuất/i).count()) { try { await close.first().click(); } catch (e) {} }
  await L.wait(h, 500);
  const since = h.log.bodies.length;
  await L.uiLogout(h);
  const k = await L.stored(h, [L.Q2]); L.must(!k.length, `sau đăng xuất thành công còn chữ câu chờ (${k.join(',')})`);
  await L.expectGone(h, 'đăng xuất lại sau lần lỗi', since);
  L.must(!(await L.thread(h)).all.includes(L.Q2), 'câu chờ lúc đăng xuất lỗi lộ ra sau đăng xuất');
  L.must(h.log.chats.length === 3, `${h.log.chats.length} yêu cầu chat, người dùng bấm 3 lần`);
});
