// Nguồn: T-313 (spec products/T-313-ai-khong-bia-vi-tri-phong-cach-vendor.md v2, H5, "Bất biến đề xuất" INV-C). Rút bởi spec-critic khi spec qua Spec Gate v2, 2026-12-22.
// Vùng: planner/back/chat. XANH trên tohong-back main 4db308a (chưa có câu báo nào), giữ ở đây để Chief đặt số cùng lúc với T-314
// (cùng vùng); chép ../lib.mjs thành eval/invariants/planner/back/chat/lib/t313_harness.mjs, sửa import, đặt số inv-0xx.
// Bất biến: luồng chat kết thúc bằng lỗi trước chữ đầu tiên của AI (đứt ngay, hoặc chỉ toàn khoảng trắng rồi đứt) thì cặp đôi không thấy và hội thoại
// không lưu câu báo nào của T-313 (quận/huyện, phong cách không có, không có bên nào), ở mọi lượt lẽ ra có câu báo; có sự kiện error; lượt dùng thử
// không tăng (như inv-002). Chỉ nói về ba câu báo T-313 trong ca lỗi đó; không nói gì về dòng số "Tab Ngân sách" của T-314.
// Offline, LLM giả. Repo back: TOHONG_BACK_REPO, mặc định /home/user/tohong-back. Thoát 0 = đạt, 1 = vi phạm.
import { chat, check, done } from "../lib.mjs";
const NOTICE = /Lưu ý: Tơ Hồng chưa (lọc được theo quận\/huyện|tìm thấy bên nào)/;
const MSG = ["Gợi ý 3 studio chụp ảnh phong cách Hàn ở Q7 dưới 20 triệu", "Gợi ý studio chụp ảnh phong cách tạp chí dưới 20 triệu", "Gợi ý studio chụp ảnh dưới 0,5 triệu", "Tìm makeup cô dâu ở quận Tân Bình 10 triệu"];
for (const message of MSG) for (const [name, parts] of [["đứt ngay", []], ["chỉ khoảng trắng rồi đứt", [" ", "\n"]]]) {
  const r = await chat({ message, parts, cut: true, trial: true });
  check(!NOTICE.test(r.visible) && !NOTICE.test(r.stored), `"${message}", ${name}: không câu báo (hiện ${JSON.stringify(r.visible.slice(0, 80))})`);
  check(r.events.some((e) => e.name === "error"), `"${message}", ${name}: có sự kiện error`);
  check(r.trialUsed === 1, `"${message}", ${name}: không tính lượt dùng thử (used=${r.trialUsed})`);
}
done();
