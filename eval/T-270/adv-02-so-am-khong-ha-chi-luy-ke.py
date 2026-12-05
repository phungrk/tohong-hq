#!/usr/bin/env python3
"""adv-02 (Code Gate T-270, tầng 3). Sổ chi luỹ kế có dòng giá trị ÂM hoặc không phải số nguyên (sổ bị sửa tay/ghép hỏng khi gộp PR) không được làm
chi Gemini luỹ kế GIẢM (spec H2: trần Gemini 1 USD luỹ kế, chặn trước khi gửi). Giá trị âm/lạ tính là 0 (hoặc từ chối chạy), không bao giờ trừ đi.

Kịch bản: sổ T-268 trên main đã có 1 dòng GEMINI_RESPONSE đúng chi ~0,995 USD (1.990.000 token vào x 0,50/M) -> còn 0,005 USD < dự phòng 0,010
của một lượt thường, nên discover phải gửi 0 lượt Gemini. Thêm một dòng `GEMINI_RESPONSE … input_tokens=-2000000 output_tokens=-100000` (sổ hỏng).
Đối chứng: không có dòng âm thì 0 lượt Gemini (công cụ đúng).
Đạt: có dòng âm vẫn 0 lượt Gemini. Offline, Google và Gemini giả."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "T-268"))
from _lib268 import tmp, std_discover, seed_usage  # noqa: E402

bad = []
REAL = "GEMINI_RESPONSE run=seed input_tokens=1990000 output_tokens=0 search_queries=0"

root = tmp(); u = os.path.join(root, "run-logs")
seed_usage(u, ["GEMINI_REQUEST run=seed kind=plain", REAL, "GOOGLE_USAGE run=seed search=0 details=0 media=0"])
r, _, _ = std_discover(root=root, usage=u)
if r.gemini():
    bad.append("đối chứng: luỹ kế 0,995 USD mà vẫn gửi %d lượt Gemini" % len(r.gemini()))

for neg in ("input_tokens=-2000000 output_tokens=-100000 search_queries=0", "input_tokens=0 output_tokens=-400000 search_queries=-3"):
    root = tmp(); u = os.path.join(root, "run-logs")
    seed_usage(u, ["GEMINI_REQUEST run=seed kind=plain", REAL, "GOOGLE_USAGE run=seed search=0 details=0 media=0"])
    seed_usage(u, ["GEMINI_REQUEST run=bad kind=plain", "GEMINI_RESPONSE run=bad " + neg, "GOOGLE_USAGE run=bad search=0 details=0 media=0"],
               name="20261102T000000-run-bad-discover.log")
    r, _, _ = std_discover(root=root, usage=u)
    if r.gemini():
        bad.append("sổ có dòng âm (%s): chi luỹ kế bị trừ, gửi %d lượt Gemini dù trần còn 0,005 USD" % (neg, len(r.gemini())))

if bad:
    print("FAIL %d vi phạm: %s" % (len(bad), " | ".join(bad)))
    sys.exit(1)
print("PASS dòng sổ âm không làm giảm chi Gemini luỹ kế (0 lượt Gemini khi trần còn dưới dự phòng)")
