"""T-272 đối kháng 05 (adversary): Sync chạy lại trên pool đã mang khung 1,5-5 (đúng tình huống sau merge: Sync lần 2, lần 3...) không đổi một byte nào.
Đầu vào: TOHONG_REPO; Sync (--styles-only --prune) hai lần liên tiếp trên cùng bản sao tạm. Mong đợi: file pool lần 2 giống hệt lần 1 (không trôi số lẻ 1.5 -> 1.50/2, không đổi thứ tự)."""
import os, sys
sys.dont_write_bytecode = True
_d = os.path.dirname(os.path.abspath(__file__))
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
sys.path.insert(0, os.path.join(_d, "eval", "T-271"))
from lib271 import build, makeup, Fail, run  # noqa: E402


def main():
    fx = build()
    try:
        fx.regen(); s1 = open(fx.pool_file(), encoding="utf-8").read()
        fx.regen(); s2 = open(fx.pool_file(), encoding="utf-8").read()
        if s1 != s2:
            i = next(k for k in range(min(len(s1), len(s2))) if s1[k] != s2[k]) if s1[:min(len(s1), len(s2))] != s2[:min(len(s1), len(s2))] else min(len(s1), len(s2))
            raise Fail(f"Sync lần 2 đổi pool tại ký tự {i}: ...{s1[max(0,i-60):i+40]!r} -> ...{s2[max(0,i-60):i+40]!r}")
        n = sum(1 for v in makeup(fx.pool()) if v.get("priceSource") == "estimate_default")
        return f"Sync lần 2 giống từng byte ({n} vendor makeup 1,5-5)"
    finally:
        fx.close()


run(main)
