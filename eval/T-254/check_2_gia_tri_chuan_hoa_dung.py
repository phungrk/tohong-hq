"""T-254 tiêu chí 2: giá trị chuẩn hoá ĐÚNG trên 19 ca giả (bảng CASES của lib254.py, mỗi ca một cặp địa chỉ tra / địa chỉ Google), gồm cặp cũ/mới sau sáp nhập 2025
(merge_ward: bỏ cấp quận + đổi tên phường; merge_province: Bình Dương cũ thành TP.HCM), viết tắt P.4/Q.5/TP.HCM, số 0 đầu, hẻm, dải số nhà, phường không tiền tố,
Google không có số nhà, Google không có formattedAddress, cờ address_mismatch, `P.Tên`/`P. Tên`/`P Tên`/`H.Tên`/`Q. Tên`, đoạn loại B trước loại A, đoạn 0 dạng "Xa Lộ …", g_digit (Google có chữ số mà không rút được số nhà) (địa chỉ tra = địa chỉ "nay ở"). Với mỗi ca: 5 giá trị của địa chỉ tra, 5 giá trị của địa chỉ Google,
addr_diff, và kết quả (MATCHED exact | NO_MATCH <lý do>) đúng bảng; trường mới có ở cả lý do không phải địa chỉ (business_status, few_reviews, province)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib254 import start, find, outcome_lines, kv, Fail, run

PARTS = ["house", "street", "ward", "district", "province"]


def main():
    fx, by = start()
    try:
        code, out, err = find(fx, "--limit", "1000")
        res = outcome_lines(out); bad = []
        for vid, c in by.items():
            toks = res.get(vid)
            if not toks:
                bad.append(f"{c['code']}: không có dòng kết quả"); continue
            d = kv(toks[2:])
            got_out = ("MATCHED " + d.get("rule", "?")) if toks[0] == "T241_MATCHED" else ("NO_MATCH " + toks[1])
            if got_out != c["outcome"]:
                bad.append(f"{c['code']}: kết quả {got_out!r}, cần {c['outcome']!r}")
            for side, want in (("q", c["q"]), ("g", c["g"])):
                got = tuple(d.get(f"{side}_{p}") for p in PARTS)
                if got != want:
                    bad.append(f"{c['code']}: {side}={got} cần {want}")
            if d.get("g_digit") != c["gd"]:
                bad.append(f"{c['code']}: g_digit={d.get('g_digit')!r} cần {c['gd']!r}")
            if d.get("addr_diff") != c["diff"]:
                bad.append(f"{c['code']}: addr_diff={d.get('addr_diff')!r} cần {c['diff']!r}")
        if bad:
            raise Fail("; ".join(bad)[:900])
        return f"{len(by)} ca đúng 10 giá trị chuẩn hoá + addr_diff + kết quả (gồm 2 cặp cũ/mới sau sáp nhập 2025, các dạng viết tắt, g_digit)"
    finally:
        fx.close()


run(main)
