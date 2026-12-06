"""T-271 tiêu chí 3: pool sau Sync thoả INV-A phiên bản đề xuất (eval/T-271/inv-proposed-001-v3-makeup-default.py: giống planner/vendor/inv-001 hiện hành, chỉ bảng DEFAULTS makeup 3-8 -> 13,5-20).
(Bản inv-001 hiện hành sẽ ĐỎ trên pool này: đó là lý do đề nghị đổi bất biến, xem spec.)"""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import subprocess, sys
from lib271 import build, INV_A_PROPOSED, Fail, run


def main():
    fx = build()
    try:
        fx.regen()
        p = subprocess.run([sys.executable, "-I", INV_A_PROPOSED], env=dict(_o.environ, TOHONG_BACK_REPO=fx.back), capture_output=True, text=True, timeout=120)
        last = (p.stdout.strip().splitlines() or [""])[-1]
        if p.returncode != 0 or not last.startswith("PASS") or "chưa áp dụng" in last:
            raise Fail(f"INV-A đề xuất không PASS: {last or p.stderr[-200:]}")
        return last
    finally:
        fx.close()


run(main)
