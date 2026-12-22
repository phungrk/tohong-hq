// T-314 tiêu chí 1: khoản thêm qua chat là dự kiến, không vào "Đã chốt" ở đâu cả (màn Ngân sách thật + số Trang chủ).
import { createRequire } from "node:module";
import { world, FRONT, actionBlock, addItem, itemsNamed, done } from "./lib314.mjs";
const UI = createRequire(import.meta.url)("./ui.cjs");
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const daChot = (t) => { const m = /Đã chốt(?: vendor)?\s*\n?\s*([\d,]+)\s*tr/i.exec(t); return m ? m[1] : null; };

// Chỉ đọc khối Mục con (khung chat AI vẫn nằm trong DOM và có chữ 'Đang xem')
const muc = (t) => (/Mục con\n([\s\S]*?)Thêm mục con/i.exec(t) || [])[1] ?? "(không thấy khối Mục con)";

await UI.run(FRONT(), async (browser, base) => {
  const see = async (W, hash, wait) => {
    const h = await UI.open(browser, base, W, { hash });
    const t = await UI.waitText(h.page, wait, 9000);
    if (t) await h.page.waitForTimeout(1500); // chờ mọi lần tự lưu/đồng bộ
    const text = t ? await UI.text(h.page) : "";
    const inputs = t ? await h.page.evaluate(() => [...document.querySelectorAll("input")].map((i) => i.value)) : [];
    await h.ctx.close();
    return { text, inputs };
  };
  // Ca A (UAT): đã chốt 68tr ở trang trí; nhờ AI thêm gói chụp 25tr.
  {
    const W = await world();
    await W.putBudget((cats) => cats.find((c) => c.id === "decor").items.push({ id: "vendor_v1", name: "Hoa Lá", amt: 68, status: "confirmed", vendor: true }));
    const before = await see(W, "ngan-sach", /Đã phân bổ/i);
    ok(daChot(before.text) === "68", `A trước khi thêm: Đã chốt = ${daChot(before.text)} (dựng ca hỏng)`);
    const s0 = (await W.getSummary()).vendors.confirmed;
    const NAME = "Gói chụp pre-wedding";
    await W.chat("Thêm gói chụp pre-wedding 25 triệu", "Em thêm rồi nhé. " + actionBlock(addItem("Chụp ảnh", NAME, 25)));
    const found = itemsNamed(await W.getBudget(), NAME);
    ok(found.length === 1 && found[0].cat === "photography" && found[0].amt === 25, `A khoản phải có đúng một, ở photography, 25tr: ${JSON.stringify(found)}`);
    const after = await see(W, "ngan-sach", /Đã phân bổ/i);
    ok(daChot(after.text) === "68", `A Đã chốt vendor sau khi thêm = ${daChot(after.text)}, phải giữ 68`);
    const s1 = (await W.getSummary()).vendors.confirmed;
    ok(s0 === s1, `A Trang chủ: số hạng mục đã chốt ${s0} -> ${s1}`);
    const page = await see(W, "ngan-sach/photography", /Mục con/i);
    ok(page.inputs.includes("25") && (muc(page.text).includes(NAME) || page.inputs.includes(NAME)), "A trang hạng mục không hiện khoản 25tr");
    ok(!/đang xem|đã chốt/i.test(muc(page.text)), "A khoản dự kiến không được gắn nhãn 'đang xem' / 'Đã chốt'");
    // sửa tay số tiền rồi tải lại: vẫn không vào Đã chốt
    await W.putBudget((cats) => { const it = cats.find((c) => c.id === "photography").items.find((i) => i.name === NAME); if (it) it.amt = 30; });
    const edited = await see(W, "ngan-sach", /Đã phân bổ/i);
    ok(daChot(edited.text) === "68", `A sau khi sửa số khoản: Đã chốt = ${daChot(edited.text)}, phải giữ 68`);
  }
  // Ca B: chưa chốt gì; AI (lỡ) gửi kèm status/vendor; khoản vào Nhà hàng.
  {
    const W = await world();
    const s0 = (await W.getSummary()).vendors.confirmed;
    const NAME = "Phụ phí rượu";
    await W.chat("Thêm phụ phí rượu 25 triệu vào tiệc, đã đặt cọc rồi", actionBlock(addItem("Tiệc cưới", NAME, 25, { status: "confirmed", vendor: true, vendor_status: "confirmed" })));
    ok(itemsNamed(await W.getBudget(), NAME).length === 1, "B khoản phải được thêm đúng một lần");
    const tab = await see(W, "ngan-sach", /Đã phân bổ/i);
    ok(daChot(tab.text) === null, `B chưa chốt vendor nào mà tab hiện Đã chốt ${daChot(tab.text)}`);
    ok((await W.getSummary()).vendors.confirmed === s0, "B Trang chủ đếm thêm hạng mục đã chốt");
    const page = await see(W, "ngan-sach/venue", /Mục con/i);
    ok(page.inputs.includes("25"), "B số 25tr phải là ô sửa được (như mục con tự thêm)");
    ok(!/tính theo số bàn|đang xem/i.test(muc(page.text)), "B khoản chat không được coi là khoản vendor nhà hàng");
  }
});
done(fails);
