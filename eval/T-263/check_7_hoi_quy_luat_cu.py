"""T-263 tiêu chí 7 (hồi quy luật cũ): luật address_name chỉ THÊM ca khớp ở chỗ hai luật cũ không nhận; các eval của luật cũ vẫn xanh trên code đang đo:
- T-252 check_3: phủ quyết loại hình (8 bẫy không khớp, 7 đối chứng khớp);
- T-252 check_4: 30 ca giả của T-248, đúng 12 khớp (exact 2, core_name 8, street_suffix 2), 0 khớp nhầm;
- T-254 check_1 và check_2: dạng và giá trị 12 khoá chẩn đoán địa chỉ không đổi;
- T-249 adv-02 (tự dư hạng mục) và adv-03 (phần dư khác loại hình): bẫy adversary vẫn không khớp.
Mỗi eval chạy trong tiến trình riêng (python3 -I); đỏ một cái là FAIL."""
import os, subprocess, sys
sys.dont_write_bytecode = True
HQ = os.path.dirname(os.path.abspath(__file__))
while HQ != "/" and not os.path.isfile(os.path.join(HQ, "scripts", "gate.py")):
    HQ = os.path.dirname(HQ)
EVALS = ["T-252/check_3_phu_quyet_loai_hinh.py", "T-252/check_4_ba_muoi_ca_co_types.py", "T-254/check_1_truong_moi_co_mat_dung_dang.py",
         "T-254/check_2_gia_tri_chuan_hoa_dung.py", "T-249/adv-02-tu-du-hang-muc.py", "T-249/adv-03-phan-du-khac-loai-hinh.py"]


def main():
    bad = []
    for e in EVALS:
        p = subprocess.run([sys.executable, "-I", os.path.join(HQ, "eval", e)], capture_output=True, text=True, timeout=900, env=dict(os.environ))
        last = (p.stdout.strip().splitlines() or [""])[-1]
        if p.returncode != 0 or not last.startswith("PASS"):
            bad.append(f"{e}: {last[:140] or p.stderr[-140:]}")
    if bad:
        print("FAIL " + "; ".join(bad)[:900]); return 1
    print(f"PASS {len(EVALS)} eval luật cũ (T-252 check_3/4, T-254 check_1/2, T-249 adv-02/03) xanh"); return 0


sys.exit(main())
