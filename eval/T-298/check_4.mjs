// TC4 (đối chứng âm): lời tư vấn ĐÚNG khung OUTPUT FORMAT của lib/prompts.js (bảng GFM, chữ đậm, danh sách, rào ```markdown chứa bảng, mẫu tin nhắn mời trong rào trống,
// câu có dấu ngoặc kép và dấu hai chấm, ví dụ JSON một dòng) đi qua NGUYÊN VẸN từng byte, băm 1/3/7/nguyên, mọi DEBUG_MATCHING. Chữ lưu = chữ hiện = chữ vào.
// Và khi luồng đứt giữa chừng, phần hiện là tiền tố của lời đó (không bị biến dạng). Tôn trọng mục BotMarkdown/remark-gfm của /home/user/tohong/CLAUDE.md.
import { chat, leaks, check, done, MESSAGES, split } from "./lib.mjs";
const fails = [];
const GOOD = [
  "Chào anh chị, em gợi ý phân bổ ngân sách như sau:\n\n",
  "## Phân bổ đề xuất\n\n",
  "| Hạng mục | Tỷ lệ | Số tiền |\n|---|---|---|\n| Nhà hàng | 40% | 120tr |\n| Chụp ảnh | 8% | 24tr |\n\n",
  "**Lưu ý:** gói \"Basic\": 15 triệu, phong cách \"Rustic\": gỗ, hoa khô.\n\n",
  "- Chốt nhà hàng trước\n- Hỏi hai họ về ngày\n1. Đặt lịch xem\n\n",
  "```markdown\n# Phân bổ ngân sách\n| Hạng mục | Số tiền |\n|---|---|\n| Venue | 120tr |\n```\n\n",
  "Mẫu tin nhắn mời để anh chị chép gửi:\n```\nAnh/chị ơi, tụi em cưới ngày 20/03, mong anh chị đến chung vui ạ.\nEm cảm ơn nhiều!\"\n```\n\n",
  "Ví dụ cấu hình một dòng {\"mode\": \"basic\"} cũng không sao. Anh chị muốn mình soạn tiếp không ạ?",
].join("");
for (const dbg of ["true", undefined]) for (const n of [0, 1, 3, 7]) {
  const r = await chat({ message: MESSAGES.ngansach, reply: () => (n ? split(GOOD, n) : [GOOD]), env: { DEBUG_MATCHING: dbg } });
  check(fails, r.visible === GOOD, `DEBUG_MATCHING=${dbg}, đoạn ${n || "nguyên"}: chữ hiện ${r.visible === GOOD ? "giống từng byte" : "KHÁC (" + r.visible.length + " vs " + GOOD.length + ")"}`);
  check(fails, r.stored === GOOD, `DEBUG_MATCHING=${dbg}, đoạn ${n || "nguyên"}: chữ lưu ${r.stored === GOOD ? "giống từng byte" : "KHÁC"}`);
  check(fails, leaks(GOOD).length === 0, `lời đối chứng không bị chính leaks() coi là kỹ thuật`);
}
let bad = 0, first = "";
for (let at = 10; at < GOOD.length; at += 11) {
  const r = await chat({ message: MESSAGES.ngansach, reply: () => ({ parts: [GOOD.slice(0, at)], cut: true }), env: { DEBUG_MATCHING: undefined } });
  if (!GOOD.startsWith(r.visible)) { bad++; first ||= `cắt ở ${at}`; }
}
check(fails, bad === 0, `luồng đứt: chữ hiện luôn là tiền tố của lời AI ${bad ? "(sai " + bad + ", vd " + first + ")" : ""}`);
done(fails);
