// T-322 adv-01 (tầng 3): hai khoản thêm trong cùng một lượt (cùng hạng mục, và hai hạng mục mới) phải có id riêng,
// để sửa/xoá một khoản trên tab (front sửa/xoá theo id) không đụng khoản kia (spec T-314 điều 1 "sửa được như mục con tự thêm", điều 2 "mục con cũ giữ nguyên").
import { world, actionBlock, addItem, itemsNamed, done } from "../T-314/lib314.mjs";
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
{
  const W = await world();
  await W.chat("Thêm hai khoản chụp", "Dạ. " + actionBlock(addItem("Chụp ảnh", "Một", 5)) + actionBlock(addItem("Chụp ảnh", "Hai", 6)));
  const b = await W.getBudget();
  const a1 = itemsNamed(b, "Một"), a2 = itemsNamed(b, "Hai");
  ok(a1.length === 1 && a2.length === 1, `cùng hạng mục: phải có đúng mỗi khoản một (${a1.length}, ${a2.length})`);
  if (a1[0] && a2[0]) {
    ok(a1[0].id !== a2[0].id, `cùng hạng mục: hai khoản trùng id ${a1[0].id}`);
    await W.putBudget((cats) => { const c = cats.find((x) => x.id === a1[0].cat); c.items = c.items.map((it) => (it.id === a1[0].id ? { ...it, amt: 9 } : it)); });
    const b2 = await W.getBudget();
    ok(itemsNamed(b2, "Hai")[0]?.amt === 6, `sửa khoản "Một" theo id làm khoản "Hai" thành ${itemsNamed(b2, "Hai")[0]?.amt}`);
  }
}
{
  const W = await world();
  await W.chat("Thêm hai hạng mục mới", "Dạ. " + actionBlock(addItem("Tiền lì xì", "Lì xì", 2)) + actionBlock(addItem("Quà cảm ơn khách", "Quà", 3)));
  const b = await W.getBudget();
  const ids = b.categories.map((c) => c.id);
  ok(new Set(ids).size === ids.length, `hạng mục trùng id: ${ids.filter((x, i) => ids.indexOf(x) !== i).join(",")}`);
  const x = itemsNamed(b, "Lì xì")[0], y = itemsNamed(b, "Quà")[0];
  ok(x && y && x.cat !== y.cat, `hai hạng mục mới phải là hai hạng mục khác nhau (${x?.cat}, ${y?.cat})`);
}
done(fails);
