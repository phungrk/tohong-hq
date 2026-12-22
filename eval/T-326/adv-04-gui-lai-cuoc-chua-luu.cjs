// adv-04: "Gửi lại" ở cuộc chưa lưu (c5 chỉ đo cuộc cũ). Mong đợi: một yêu cầu, không kèm mã cuộc cũ; được nhận thì hết dấu,
// câu hiện một lần; cuộc vừa tạo mở lại sau tải lại vẫn một lần, không dấu.
const L = require('./lib-adv.cjs');
L.run('adv-04', async (nh) => {
  const h = await nh(); await L.openChat(h); await L.dismiss(h);
  await L.send(h, L.QN); await L.dismiss(h); await L.expectUnanswered(h, [L.QN], 'cuộc chưa lưu');
  h.S.exhausted = false; const n = h.log.chats.length;
  await L.doubleTap(h, L.reBtn(h)); await L.wait(h, 1500);
  L.must(h.log.chats.length === n + 1, `chạm đúp gửi lại ra ${h.log.chats.length - n} yêu cầu`);
  const last = h.log.chats.at(-1);
  L.must(last.message === L.QN && !last.conversationId, `gửi lại sai: ${JSON.stringify([last.message, last.conversationId])}`);
  const one = async (where) => {
    const t = await L.thread(h);
    L.must(t.un.length === 0 && t.re.length === 0, `${where}: còn "${L.UN}"/"${L.RE}"`);
    L.must(t.items.filter((i) => i.t === L.QN).length === 1, `${where}: câu hiện ${t.items.filter((i) => i.t === L.QN).length} lần`);
    L.must(t.all.includes('Trả lời mới số'), `${where}: không thấy câu trả lời`);
  };
  await one('ngay sau khi được nhận');
  await L.closeChat(h); await L.openChat(h); await L.dismiss(h); await one('đóng/mở khung chat');
  await h.page.reload(); await L.wait(h, 1500); await L.openChat(h); await L.dismiss(h); await L.closeChat(h); await L.openConv(h, L.QN); await L.dismiss(h);
  await one('mở lại cuộc vừa lưu sau tải lại');
  L.must(h.log.chats.length === 2, `${h.log.chats.length} yêu cầu chat, người dùng bấm 2 lần`);
});
