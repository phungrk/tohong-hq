// Adversary T-305 adv-02. Spec T-298 R3: "bỏ khối bắt đầu từ một dòng chỉ có `{` đến dòng chỉ có `}` TƯƠNG ỨNG, khi có từ 2 dòng khoá"; Hành vi 2:
// "đơn vị R1-R3 mất trọn ... mọi dòng khác còn đủ và đúng thứ tự".
// Input phá: hồ sơ JSON trần mà một GIÁ TRỊ chuỗi chứa dấu ngoặc nhọn (ghi chú của cặp đôi, vd "note": "mâm quả {5 hay 7}" hay "x}").
// (a) chuỗi có "}" lẻ: bộ lọc đếm ngoặc trong chuỗi, đóng khối sớm → phần sau của hồ sơ (dòng khoá, "}") lộ.
// (b) chuỗi có "{" lẻ: khối không bao giờ đóng → lời tư vấn SAU hồ sơ bị nuốt tới hết luồng.
import { chat, split, check, done } from "./lib-adv.mjs";
const fails = [];
const ADVICE = "Phần tiệc nên chiếm khoảng 45% ngân sách.\n";
const KEYLINE = /^[ \t]*"[^"\n]*"[ \t]*:/m;
const CASES = {
  "chuỗi có } lẻ": "{\n  \"bride_name\": \"Lan\",\n  \"note\": \"mặt cười :}\",\n  \"budget\": 300000000,\n  \"guest_count\": 200\n}\n",
  "chuỗi có { lẻ": "{\n  \"bride_name\": \"Lan\",\n  \"note\": \"mặt buồn :{\",\n  \"budget\": 300000000\n}\n",
};
for (const [name, block] of Object.entries(CASES)) {
  const text = "Chào anh chị.\n" + block + ADVICE;
  for (const n of [0, 3]) {
    const r = await chat({ parts: n ? split(text, n) : [text] });
    for (const [where, s] of [["hiện", r.visible], ["lưu", r.stored]]) {
      check(fails, !KEYLINE.test(s), `${name}, đoạn ${n}, chữ ${where}: không còn dòng khoá JSON của hồ sơ (${JSON.stringify(s.slice(0, 80))})`);
      check(fails, s === "Chào anh chị.\n" + ADVICE, `${name}, đoạn ${n}, chữ ${where}: đúng bằng lời tư vấn trước + sau khối`);
    }
  }
}
done(fails);
