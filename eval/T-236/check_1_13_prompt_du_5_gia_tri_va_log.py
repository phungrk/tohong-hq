"""T-236 tiêu chí 1: mỗi prompt trong 13 file google-ai-mode-enrich*.prompt.md có MỘT dòng nhắc `ai_mode_result` mà trong chính dòng đó:
đủ 5 giá trị (mỗi giá trị trong dấu `...` kèm định nghĩa trong ngoặc ngay sau: found, not_found, closed, address_mismatch, wrong_category);
nhắc `enrichment_log.changes`; nói ca chưa rõ để trống ("trống"); định nghĩa `closed` nói đóng cửa vĩnh viễn hoặc ngừng hoạt động và loại trừ tạm đóng ("tạm").
Không đo câu chữ khác. Chạy: TOHONG_REPO=<repo> python3 -I <file>."""
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib236 import prompts, flag_lines, paren_after, VALUES, fail

bad = []
for f in prompts():
    name = os.path.basename(f)
    lines = flag_lines(open(f, encoding="utf-8").read())
    if len(lines) != 1:
        bad.append(f"{name}: {len(lines)} dòng nhắc ai_mode_result (cần 1)"); continue
    l = lines[0]
    miss = [v for v in VALUES if not paren_after(l, v)]
    if miss:
        bad.append(f"{name}: thiếu giá trị/định nghĩa {miss}"); continue
    if "enrichment_log.changes" not in l:
        bad.append(f"{name}: dòng cờ không nhắc enrichment_log.changes"); continue
    if "trống" not in l:
        bad.append(f"{name}: không nói ca chưa rõ để trống"); continue
    c = paren_after(l, "closed").lower()
    if not (("vĩnh viễn" in c or "ngừng hoạt động" in c) and "tạm" in c):
        bad.append(f"{name}: định nghĩa closed không nói vĩnh viễn/ngừng hoạt động và loại trừ tạm đóng ({c!r})")
if bad:
    fail("; ".join(bad))
print("PASS 13 prompt đủ 5 giá trị, nhắc enrichment_log.changes, để trống ca chưa rõ, closed loại trừ tạm đóng")
