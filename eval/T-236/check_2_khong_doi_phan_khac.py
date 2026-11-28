"""T-236 tiêu chí 2: so với nền (T236_BASE, mặc định eed652c) mỗi prompt chỉ đổi ở dòng nhắc `ai_mode_result`: bỏ các dòng `ai_mode_result` thì nội dung
còn lại giống hệt nền (không thêm, bớt, sửa dòng nào khác). Với 10 prompt đã có cờ ở nền, định nghĩa `wrong_category` (chữ trong ngoặc) giữ nguyên;
với 3 prompt chưa có cờ (ceremony, flower, chung), định nghĩa `wrong_category` khác nhau giữa ceremony và flower (riêng theo nhóm dịch vụ)."""
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib236 import prompts, base_text, flag_lines, paren_after, fail

bad, new_defs = [], {}
for f in prompts():
    name = os.path.basename(f)
    cur, old = open(f, encoding="utf-8").read(), base_text(f)
    strip = lambda t: [l for l in t.splitlines() if "ai_mode_result" not in l]
    if strip(cur) != strip(old):
        bad.append(f"{name}: đổi dòng ngoài dòng ai_mode_result"); continue
    o, n = flag_lines(old), flag_lines(cur)
    if o:
        if not n or paren_after(o[0], "wrong_category") != paren_after(n[0], "wrong_category"):
            bad.append(f"{name}: định nghĩa wrong_category đổi so với nền"); continue
    elif n:
        new_defs[name] = paren_after(n[0], "wrong_category")
cf = [new_defs.get(f"google-ai-mode-enrich-{c}.prompt.md") for c in ("ceremony", "flower")]
if not bad and (None in cf or cf[0] == cf[1]):
    bad.append(f"ceremony/flower: định nghĩa wrong_category thiếu hoặc trùng nhau ({cf})")
if bad:
    fail("; ".join(bad))
print("PASS chỉ dòng ai_mode_result đổi; wrong_category giữ theo nhóm dịch vụ của từng prompt")
