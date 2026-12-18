// Adversary T-305 adv-06. R3 với chuỗi JSON có escape: \" và \\ trước dấu nháy đóng, kèm ngoặc trong chuỗi.
// Mong đợi: khối { } bỏ trọn tới } tương ứng; lời trước và sau khối giữ nguyên.
import { chat, split, check, done } from "./lib-adv.mjs";
const fails = [];
const PRE = "Chào anh chị.\n", POST = "Phần tiệc nên chiếm khoảng 45% ngân sách.\n";
const CASES = {
  "\\\" rồi }": "{\n  \"note\": \"cô dâu nói \\\"}\\\" vui\",\n  \"budget\": 300000000,\n  \"guest_count\": 200\n}\n",
  "\\\\ trước nháy đóng rồi {": "{\n  \"path\": \"C:\\\\\",\n  \"note\": \"{\",\n  \"budget\": 300000000\n}\n",
  "lồng nhau": "{\n  \"couple\": {\n    \"bride_name\": \"Lan {út}\"\n  },\n  \"budget\": 300000000\n}\n",
};
for (const [name, block] of Object.entries(CASES)) {
  for (const n of [0, 2]) {
    const text = PRE + block + POST;
    const r = await chat({ parts: n ? split(text, n) : [text] });
    check(fails, r.visible === PRE + POST && r.stored === PRE + POST, `${name}, đoạn ${n}: bỏ đúng khối (${JSON.stringify(r.visible.slice(0, 80))})`);
  }
}
done(fails);
