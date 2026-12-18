// Adversary T-305 adv-04 (theo ADR-202). Luồng kết thúc BÌNH THƯỜNG: dòng cuối thiếu "\n" là dòng hoàn chỉnh, xét R1-R3 như mọi dòng.
// Input: câu trả lời kết thúc bằng dòng mở đầu bằng mã inline (`Gói B` ...), và bằng dòng có nhãn agent (R1 vẫn phải bỏ).
// Mong đợi: ca 1 giống từng byte; ca 2 bỏ đúng dòng cuối có nhãn agent. Đối chứng ADR-202: khi luồng ĐỨT, dòng cuối dở mở bằng ` bị bỏ.
import { chat, split, check, done } from "./lib-adv.mjs";
const fails = [];
const A = "Anh chị chọn gói nào cũng được, mình gợi ý:\n`Gói B` hợp ngân sách nhất.";
const B = "Phần tiệc nên chiếm 45%.\nbudget-agent đề xuất vậy";
for (const n of [0, 1, 3]) {
  const p = (s) => (n ? split(s, n) : [s]);
  const a = await chat({ parts: p(A) });
  check(fails, a.visible === A && a.stored === A, `mã inline ở dòng cuối, đoạn ${n}: giữ nguyên (${JSON.stringify(a.visible.slice(-40))})`);
  const b = await chat({ parts: p(B) });
  check(fails, b.visible === "Phần tiệc nên chiếm 45%.\n" && b.stored === b.visible, `dòng cuối có nhãn agent, đoạn ${n}: bỏ đúng dòng (${JSON.stringify(b.visible)})`);
}
const c = await chat({ parts: ["Mình gợi ý:\n", "`Gói"], cut: true });
check(fails, c.visible === "Mình gợi ý:\n", `luồng đứt, dòng cuối dở mở bằng \`: bỏ (R4) (${JSON.stringify(c.visible)})`);
done(fails);
