"""T-242 tiêu chí 1: chạy bước 6 (Sync, đường production) trên dữ liệu tohong hiện hành và pool nền của TOHONG_BACK_REPO (back main 427e1eb mang khung
ước tính cũ sau khi gỡ vendor) thì pool ra thoả INV-A (planner/vendor/inv-001): mỗi hạng mục có >= 10 mẫu legacy_marry mang khung P25..P75 tính lại từ pool,
hạng mục dưới 10 mẫu (không có vendor verified) mang estimate_default; Sync không cần bước sinh giá riêng."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib242 import build, inv_a, Fail, run


def main():
    fx = build()
    try:
        fx.regen()
        code, line = inv_a(fx)
        if code != 0:
            raise Fail("sau Sync, INV-A đỏ: " + line)
        return "sau Sync, INV-A xanh: " + line
    finally:
        fx.close()


run(main)
