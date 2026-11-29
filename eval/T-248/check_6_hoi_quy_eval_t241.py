"""T-248 tiêu chí 6 (hồi quy): các eval tầng 1 của T-241 vẫn xanh trên cùng repo, TRỪ các eval mà luật được nới có chủ ý (liệt kê trong spec T-248, mục Hồi quy):
check_2 (đòi textQuery chứa tên đầy đủ; nay R3 gửi tên lõi), check_4 (vendor thử address_mismatch có audit mới nhất bị từ chối, nay bị R0b loại, phụ lục ADR-165), check_3, check_6, check_8, check_10 (máy chủ giả của chúng khoá Text Search theo tên đầy đủ, nên vendor
có tiền tố hạng mục không còn được tìm thấy; check_8 vì thế đếm thiếu một Place Details). Trần luỹ kế vẫn được đo bởi T-241 check_5 và check_9 (trong danh sách phải xanh). Phần hành vi của bốn eval đó được T-248 check_3 (truy vấn, mask), check_1/check_5 (luật khớp, bẫy) và T-241 check_10 tương đương
trong check_1 (place_id duy nhất) đo lại."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import glob, os, subprocess, sys
from lib248 import Fail, run

ALLOWED = {"check_2_chi_xin_places_id.py", "check_3_chot_khop_ten_dia_chi.py", "check_4_address_mismatch_dia_chi_moi.py", "check_6_anh_google_va_pool_khong_marry.py", "check_8_tran_luy_ke_qua_hai_thang.py",
           "check_10_trung_place_id_cung_lan_chay.py"}


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    t241 = sorted(glob.glob(os.path.join(os.path.dirname(here), "T-241", "check_*.py")))
    if len(t241) != 11:
        raise Fail(f"cần 11 eval T-241, thấy {len(t241)}")
    red = []
    for f in t241:
        if os.path.basename(f) in ALLOWED:
            continue
        p = subprocess.run([sys.executable, "-I", f], capture_output=True, text=True, timeout=1500)
        last = [l for l in p.stdout.splitlines() if l.startswith(("PASS", "FAIL"))]
        if p.returncode != 0:
            red.append(f"{os.path.basename(f)}: {(last or ['?'])[-1][:150]}")
    if red:
        raise Fail("; ".join(red))
    return f"{len(t241) - len(ALLOWED)} eval T-241 ngoài danh sách nới có chủ ý vẫn xanh"


run(main)
