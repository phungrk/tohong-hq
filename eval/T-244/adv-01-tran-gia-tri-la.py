"""T-244 đối kháng 01 (adversary). Spec T-241 mục 4: trần USD luỹ kế <= 2. Google giả (eval/T-241/lib), không mạng.
Chạy THẬT (không --dry-run) find_place_ids.py với --cap-usd lạ: nan, inf, -1, 2.0000001, 1e1 -> 0 request Google
(từ chối, hoặc BUDGET_STOP trước request đầu). --cap-usd 0: không lỗi văng.
Chạy: TOHONG_REPO=<clone nhánh> TOHONG_BACK_REPO=<back> python3 -I eval/T-244/adv-01-tran-gia-tri-la.py"""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.join(_o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))), "T-241"))
from lib241 import build, find, reqs, Fail, run


def main():
    fx = build()
    bad = []
    try:
        for cap in ("nan", "inf", "-1", "2.0000001", "1e1"):
            code, out, err = find(fx, "--cap-usd", cap, "--limit", "3")
            n = len(reqs(fx))
            if n:
                bad.append(f"--cap-usd {cap}: {n} request Google (thoát {code})")
            if "Traceback" in (out or "") + (err or ""):
                bad.append(f"--cap-usd {cap}: lỗi văng")
        code, out, err = find(fx, "--cap-usd", "0", "--limit", "3")
        if "Traceback" in (out or "") + (err or ""):
            bad.append("--cap-usd 0: lỗi văng")
        if bad:
            raise Fail("; ".join(bad))
        return "nan, inf, -1, 2.0000001, 1e1: 0 request Google; cap 0 không lỗi văng"
    finally:
        fx.close()


run(main)
