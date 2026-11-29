"""T-254 tiêu chí 6: sau lần chạy 19 ca giả, bất biến vùng planner/vendor/images (inv-015, 016, 017, 025, 029) không tệ hơn ngay trước lần chạy
(inv-018 phải PASS: khoá hàm chuẩn address_match/province_key bám bản chuẩn: sửa hàm chuẩn là đỏ), và bất biến vùng planner/vendor inv-015 (Place Details không xin trường nào
ngoài tập đã duyệt, Text Search chỉ places.id) vẫn PASS. Không đổi field mask hay SKU."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import os, re, subprocess, sys
from lib254 import start, find, run_inv, Fail, run
import lib241 as L1

INVS = ["planner/vendor/images/" + x for x in ("inv-015-nhan-khop-google-co-cong.py", "inv-016-khong-ung-vien-ngoai-tinh.py", "inv-017-mot-place-id-mot-dia-chi-goc.py",
                                               "inv-025-nhan-khop-theo-ten-dia-chi-google.py", "inv-029-nhan-khop-google-du-danh-gia.py")]
CANON = "planner/vendor/images/inv-018-cong-code-bang-ham-chuan.py"   # chậm (~2 phút), chỉ chạy sau lần chạy, phải PASS
MASK = "planner/vendor/inv-015-tim-place-id-khong-xin-truong-dat-hon.py"
nbad = lambda c, l: 0 if c == 0 else int((re.search(r"FAIL (\d+)", l) or [None, 10 ** 9])[1])


def main():
    fx, by = start()
    try:
        base = {i: run_inv(fx, i) for i in INVS}
        code, out, err = find(fx, "--limit", "1000")
        if code != 0:
            raise Fail(f"thoát {code}: {err[-150:]}")
        bad = []
        for i in INVS:
            c2, line = run_inv(fx, i)
            if nbad(c2, line) > nbad(*base[i]):
                bad.append(f"{i.split('/')[-1]} tệ hơn trước lần chạy: {line[:130]} (trước: {base[i][1][:70]})")
        c4, l4 = run_inv(fx, CANON)
        if c4 != 0: bad.append(f"inv-018 hàm chuẩn: {l4[:150]}")
        p = subprocess.run([sys.executable, "-I", os.path.join(L1.HQ, "eval", "invariants", MASK)], env=dict(os.environ), capture_output=True, text=True, timeout=900)   # dựng ca riêng trên cây gốc, không dùng cây đã chạy 19 ca
        if p.returncode != 0: bad.append(f"vendor/inv-015 mask: {(p.stdout.strip().splitlines() or [''])[-1][:150]}")
        if bad:
            raise Fail("; ".join(bad)[:900])
        return "images inv-015/016/017/025/029 không tệ hơn; inv-018 (hàm chuẩn) và vendor inv-015 (mask) PASS"
    finally:
        fx.close()


run(main)
