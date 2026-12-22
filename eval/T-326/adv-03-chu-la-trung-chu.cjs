// adv-03: chữ lạ (HTML/markdown/emoji, dài), gửi trùng chữ hai lần, chỉ dấu cách.
// Mong đợi: hai câu riêng (spec "Gõ gửi hai lần là hai câu, kể cả trùng chữ"), hiện nguyên văn không chạy HTML,
// gửi lại một câu thì câu kia vẫn giữ dấu; chỉ dấu cách thì không gửi, không giữ.
const L = require('./adv-lib.cjs');
const X = 'Tráp <img src=x onerror="window.__xss=1"> **đậm** 💍 ' + 'dài '.repeat(60).trim();
L.run('adv-03', async (nh) => {
  const h = await nh(); await L.startOld(h);
  const n0 = h.log.chats.length;
  const box = h.page.getByRole('textbox', { name: 'Nhắn cho Tơ Hồng' });
  await box.fill('    '); await box.press('Enter'); await L.wait(h, 800);
  L.must(h.log.chats.length === n0, 'chỉ dấu cách mà vẫn gửi yêu cầu');
  L.must((await L.thread(h)).un.length === 0, 'chỉ dấu cách mà có câu chưa trả lời');
  await L.send(h, X); await L.dismiss(h); await L.send(h, X); await L.dismiss(h);
  await L.expectUnanswered(h, [X, X], 'gửi trùng hai lần');
  L.must(!(await h.page.evaluate(() => window.__xss)), 'HTML trong câu bị chạy');
  await h.page.reload(); await L.wait(h, 1500); await L.openChat(h); await L.dismiss(h); await L.closeChat(h); await L.openConv(h, L.OLD); await L.dismiss(h);
  await L.expectUnanswered(h, [X, X], 'gửi trùng, sau tải lại');
  L.must(!(await h.page.evaluate(() => window.__xss)), 'HTML trong câu bị chạy sau tải lại');
  h.S.exhausted = false; const n1 = h.log.chats.length;
  await L.reBtn(h).first().click(); await L.wait(h, 1500);
  L.must(h.log.chats.length === n1 + 1 && h.log.chats.at(-1).message === X, 'gửi lại không ra đúng một yêu cầu đúng chữ');
  const check = async (where) => {
    const t = await L.thread(h);
    L.must(t.un.length === 1 && t.re.length === 1, `${where}: cần còn đúng 1 câu chưa trả lời, thấy ${t.un.length}/${t.re.length}`);
    L.must(t.items.filter((i) => i.t === X).length === 2, `${where}: câu trùng chữ phải hiện 2 lần (1 đã trả lời, 1 chưa), thấy ${t.items.filter((i) => i.t === X).length}`);
  };
  await check('sau khi gửi lại một câu');
  await h.page.reload(); await L.wait(h, 1500); await L.openChat(h); await L.dismiss(h); await L.closeChat(h); await L.openConv(h, L.OLD); await L.dismiss(h);
  await check('gửi lại một câu, sau tải lại');
  L.must(h.log.chats.length === n0 + 3, `${h.log.chats.length - n0} yêu cầu chat, người dùng bấm 3 lần`);
});
