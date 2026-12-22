// T-322 adv-05 (tầng 3): cặp đôi nhắn "đã đặt cọc", AI gửi "Nhà hàng" + status/vendor, tên khoản trùng tên vendor, thêm hai lần liên tiếp cùng khoản
// -> hai mục con dự kiến ở venue (không status/vendor), Trang chủ không tăng hạng mục đã chốt, phân bổ venue và tổng không đổi, mỗi lượt đúng một dòng số khớp tab.
import { world, actionBlock, addItem, itemsNamed, tabLine, sumAlloc, done } from "../T-314/lib314.mjs";
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const W = await world();
const a = await W.getBudget(); const s0 = (await W.getSummary()).vendors.confirmed;
for (let k = 0; k < 2; k++) {
  const r = await W.chat("Bên em đã đặt cọc nhà hàng Riverside 30 triệu rồi, thêm vào nhé",
    "Dạ em đã ghi là đã chốt. " + actionBlock(addItem("Nhà hàng", "Riverside Palace", 30, { status: "confirmed", vendor: true, vendor_status: "confirmed", id: "vendor_riverside" })));
  const line = tabLine(await W.getBudget());
  ok(r.text.split("Tab Ngân sách:").length === 2 && r.text.trim().endsWith(line), `lượt ${k + 1}: dòng số sai/thiếu`);
}
const b = await W.getBudget();
const f = itemsNamed(b, "Riverside Palace");
ok(f.length === 2 && f.every((i) => i.cat === "venue" && i.amt === 30 && !i.status && !i.vendor && !String(i.id).startsWith("vendor_")), `khoản venue: ${JSON.stringify(f)}`);
ok(f.length === 2 && f[0].id !== f[1].id, "hai lần thêm trùng id");
ok((await W.getSummary()).vendors.confirmed === s0, "Trang chủ tăng số hạng mục đã chốt");
ok(a.total_tr === b.total_tr && sumAlloc(a) === sumAlloc(b) && a.categories.find((c) => c.id === "venue").allocated_tr === b.categories.find((c) => c.id === "venue").allocated_tr, "tổng / phân bổ venue đổi");
done(fails);
