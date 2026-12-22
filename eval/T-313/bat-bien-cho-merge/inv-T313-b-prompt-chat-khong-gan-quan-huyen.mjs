// Nguồn: T-313 (spec products/T-313-ai-khong-bia-vi-tri-phong-cach-vendor.md v2, H1, "Bất biến đề xuất" INV-B; UAT3 TC-AI-03). Rút bởi spec-critic khi spec qua Spec Gate v2, 2026-12-22.
// Vùng: planner/back/chat. Chờ merge PR T-313 (ADR-028: ĐỎ trên tohong-back main 4db308a vì prompt chưa có dòng quy tắc vị trí).
// Sau merge: Chief of Staff chép ../lib.mjs thành eval/invariants/planner/back/chat/lib/t313_harness.mjs, sửa import, đặt số inv-0xx, chuyển vào bể nếu PASS.
// Bất biến: Tơ Hồng chỉ có thành phố của vendor, nên (1) mọi lượt chat (tìm vendor hay không, có nêu quận hay không) system prompt có đúng một dòng
// "- Vị trí vendor:" nói rõ chỉ có thành phố và không nói vendor ở quận/huyện nào; (2) không dòng dữ liệu nào của ứng viên vendor nêu quận/huyện,
// kể cả quận/huyện cặp đôi vừa hỏi. (Phần "lịch, giá" của INV-B đã có ở inv-009, vendor/inv-020; phần phong cách ở inv-T313-a.)
// Offline, LLM giả. Repo back: TOHONG_BACK_REPO, mặc định /home/user/tohong-back. Thoát 0 = đạt, 1 = vi phạm.
import { chat, candidates, hasRule, RULE_AREA, check, done } from "../lib.mjs";
const DISTRICT = /\bq\.?\s?(1[0-2]|[1-9])\b|quận|huyện|thủ đức|bình thạnh|gò vấp|phú nhuận|tân bình|tân phú|bình tân|nhà bè|bình chánh|hóc môn|củ chi|cần giờ/i;
const MSG = ["xin chào", "Ngân sách đang phân bổ ra sao?", "Gợi ý studio chụp ảnh dưới 20 triệu", "Gợi ý 3 studio chụp ảnh phong cách Hàn ở Q7 dưới 20 triệu",
  "Tìm makeup cô dâu ở quận Tân Bình 10 triệu", "Gợi ý nhà hàng tiệc cưới ở Thủ Đức", "Tìm studio chụp ảnh gần Phú Nhuận dưới 30 triệu", "Studio nào ở quận 7?"];
let anyCand = 0;
for (const message of MSG) {
  const r = await chat({ message });
  check(hasRule(r.system, RULE_AREA), `"${message}": prompt có đúng một dòng quy tắc vị trí`);
  const c = candidates(r.system); anyCand += c.length;
  for (const x of c) for (const l of x.lines) if (DISTRICT.test(l)) check(false, `"${message}": ứng viên "${x.name}" có dòng nêu quận/huyện: "${l.slice(0, 80)}"`);
}
check(anyCand > 0, "tiền đề: có lượt có ứng viên");
done();
