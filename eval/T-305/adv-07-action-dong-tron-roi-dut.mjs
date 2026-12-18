// Adversary T-305 adv-07. Spec T-298 Hành vi 6 (ACTION vẫn phát đúng một sự kiện `action`) + Hành vi 3 (luồng đứt: lời trước đó giữ).
// Input: khối ACTION ĐÃ ĐÓNG TRỌN rồi luồng mới đứt (đứt ngay sau ACTION_END; đứt giữa dòng chữ sau ACTION; đứt khi đang in khối ACTION thứ hai).
// Kiểm bản v3 bỏ actionFilter.flush() khi đứt không làm mất hành động đã hoàn chỉnh: đúng 1 sự kiện action (payload đúng), đến TRƯỚC error,
// chữ hiện/lưu = lời tư vấn (không marker), giống hành vi main 74e7a2e.
import { chat, split, check, done } from "./lib-adv.mjs";
const fails = [];
const ACT = '<<<ACTION_START>>>\n{"type":"add_guest","name":"Khách T305","side":"trai","count":2}\n<<<ACTION_END>>>';
const PRE = "Mình thêm khách cho anh chị nhé.\n";
// Khối ACTION luôn nằm trọn trong MỘT đoạn (lỗi ACTION_END chia đôi giữa hai đoạn là ngoài phạm vi T-298, có cả trên main).
const CASES = {
  "đứt ngay sau ACTION_END": { pre: PRE, post: "", vis: PRE },
  "đứt giữa dòng chữ sau ACTION": { pre: PRE, post: "\nAnh chị xem lại danh sách", vis: PRE + "\nAnh chị xem lại danh sách" },
  "đứt khi đang in ACTION thứ hai": { pre: PRE, post: "\n<<<ACTION_START>>>{\"type\":\"add_gu", vis: PRE + "\n" },
};
for (const [name, { pre, post, vis }] of Object.entries(CASES)) {
  for (const n of [0, 3]) {
    const parts = n ? [...split(pre, n), ACT, ...split(post, n)] : [pre + ACT + post];
    const r = await chat({ parts, cut: true });
    const acts = r.events.map((e, i) => [e, i]).filter(([e]) => e.name === "action");
    const iErr = r.events.findIndex((e) => e.name === "error");
    check(fails, acts.length === 1 && JSON.stringify(acts[0][0].data).includes("Khách T305"), `${name}, đoạn ${n}: đúng 1 sự kiện action đúng payload (${acts.length})`);
    check(fails, acts.length === 1 && iErr !== -1 && acts[0][1] < iErr, `${name}, đoạn ${n}: action đến trước error`);
    check(fails, r.visible === vis && r.stored === vis, `${name}, đoạn ${n}: chữ hiện/lưu = lời tư vấn (${JSON.stringify(r.visible)})`);
  }
}
done(fails);
