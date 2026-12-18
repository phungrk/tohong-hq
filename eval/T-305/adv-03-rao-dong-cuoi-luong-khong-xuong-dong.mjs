// Adversary T-305 adv-03. Spec T-298 mục Bộ lọc: "Mọi chữ không thuộc R1-R4 đi qua NGUYÊN VẸN từng byte, kể cả ... rào ```markdown hay rào trống
// có thân là chữ thường (mẫu tin nhắn, kế hoạch)"; Hành vi 5 (đối chứng): lời đúng khung OUTPUT FORMAT đi qua nguyên vẹn từng byte.
// Input phá: luồng KẾT THÚC BÌNH THƯỜNG (finishReason STOP) mà câu trả lời kết thúc ngay bằng rào đóng "```" không có "\n" sau cùng
// (model thường không in xuống dòng cuối). Khối rào đã ĐÓNG, không dở, nên R4 không áp dụng.
// Mong đợi: chữ hiện và chữ lưu đúng bằng lời LLM. (Không gồm ca dòng cuối mở bằng mã inline `...`: R4 "dòng cuối dở" có hai cách đọc, báo riêng.)
import { chat, split, check, done } from "./adv-lib.mjs";
const fails = [];
const CASES = {
  "mẫu tin mời trong rào trống ở cuối": "Anh chị có thể gửi mẫu này cho khách nhé:\n```\nChào cô chú, con là Lan. Tụi con cưới ngày 20/3, mong cô chú đến chung vui. Em cảm ơn nhiều!\n```",
  "bảng phân bổ trong ```markdown ở cuối": "Đây là bảng phân bổ:\n```markdown\n| Hạng mục | Tỷ lệ |\n| --- | --- |\n| Tiệc | 45% |\n```",
};
for (const [name, text] of Object.entries(CASES)) {
  for (const n of [0, 3]) {
    const r = await chat({ parts: n ? split(text, n) : [text] });
    check(fails, r.visible === text, `${name}, đoạn ${n}: chữ hiện giống từng byte (${JSON.stringify(r.visible.slice(-50))})`);
    check(fails, r.stored === text, `${name}, đoạn ${n}: chữ lưu giống từng byte`);
  }
}
done(fails);
