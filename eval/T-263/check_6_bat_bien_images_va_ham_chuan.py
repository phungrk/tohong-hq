"""T-263 tiêu chí 6: sau lần chạy fixture T-263 (ca dương khớp bằng address_name), bất biến vùng planner/vendor/images (inv-015 sàn confidence, inv-016, inv-017, inv-025 địa chỉ
hiển thị và đường tên, inv-029 >= 2 đánh giá) không tệ hơn ngay trước lần chạy; inv-049 (addr_diff nhất quán, tự dựng fixture riêng nên đo trên cây chưa chạy) PASS; inv-018 (hàm chuẩn) và vendor inv-015 (field mask) PASS; và hai file
hàm chuẩn enrichment/address_match.py, enrichment/name_match.py GIỐNG TỪNG BYTE commit đối chứng (T-263 không được sửa hàm chuẩn). Dòng gán address_name có confidence >= 0,75 > 0,6 nên
inv-015 (i) thoả không cần address_match; address_match=true nên inv-025 (b) không cần accepted_by."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import os, re, subprocess, sys
from lib263 import start, find, run_inv, BASELINE_COMMIT, Fail, run
import lib241 as L1

INVS = ["planner/vendor/images/" + x for x in ("inv-015-nhan-khop-google-co-cong.py", "inv-016-khong-ung-vien-ngoai-tinh.py", "inv-017-mot-place-id-mot-dia-chi-goc.py",
                                               "inv-025-nhan-khop-theo-ten-dia-chi-google.py", "inv-029-nhan-khop-google-du-danh-gia.py")]
FIXTURE_INV = "planner/vendor/images/inv-049-addr-diff-nhat-quan-address-match.py"   # tự dựng fixture riêng từ pool: chỉ chạy được trên cây CHƯA chạy, nên đo trước lần chạy
CANON = "planner/vendor/images/inv-018-cong-code-bang-ham-chuan.py"
MASK = "planner/vendor/inv-015-tim-place-id-khong-xin-truong-dat-hon.py"
STD = ("enrichment/address_match.py", "enrichment/name_match.py")
nbad = lambda c, l: 0 if c == 0 else int((re.search(r"FAIL (\d+)", l) or [None, 10 ** 9])[1])


def main():
    fx, by = start()
    try:
        bad = []
        repo = L1.R.repos(need_back=False)[0]
        for f in STD:
            old = subprocess.run(["git", "-C", repo, "show", f"{BASELINE_COMMIT}:tools/scraper/{f}"], capture_output=True)
            if old.returncode != 0:
                raise Fail(f"clone tohong ({repo}) không có {BASELINE_COMMIT}:{f} (git fetch rồi chạy lại)")
            if open(os.path.join(fx.tohong, "tools", "scraper", f), "rb").read() != old.stdout:
                bad.append(f"{f} khác commit {BASELINE_COMMIT}: hàm chuẩn bị sửa")
        c9, l9 = run_inv(fx, FIXTURE_INV)
        if c9 != 0: bad.append(f"inv-049 (trước lần chạy): {l9[:150]}")
        base = {i: run_inv(fx, i) for i in INVS}
        code, out, err = find(fx, "--limit", "1000")
        if code != 0:
            raise Fail(f"thoát {code}: {err[-150:]}")
        for i in INVS:
            c2, line = run_inv(fx, i)
            if nbad(c2, line) > nbad(*base[i]):
                bad.append(f"{i.split('/')[-1]} tệ hơn trước lần chạy: {line[:130]} (trước: {base[i][1][:70]})")
        c4, l4 = run_inv(fx, CANON)
        if c4 != 0: bad.append(f"inv-018 hàm chuẩn: {l4[:150]}")
        p = subprocess.run([sys.executable, "-I", os.path.join(L1.HQ, "eval", "invariants", MASK)], env=dict(os.environ), capture_output=True, text=True, timeout=900)
        if p.returncode != 0: bad.append(f"vendor/inv-015 mask: {(p.stdout.strip().splitlines() or [''])[-1][:150]}")
        if bad:
            raise Fail("; ".join(bad)[:900])
        return "images inv-015/016/017/025/029 không tệ hơn; inv-049; inv-018 và vendor inv-015 PASS; address_match.py và name_match.py y hệt commit đối chứng"
    finally:
        fx.close()


run(main)
