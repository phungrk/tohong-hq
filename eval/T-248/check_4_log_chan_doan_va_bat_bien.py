"""T-248 tiêu chí 4: chạy 30 ca giả; mỗi dòng `T241_NO_MATCH <id> <lý do> ...` có lý do khác no_result/details_http_* mang ĐÚNG các khoá chẩn đoán
raw, core (số 0..1, 3 chữ số), contain, in_province, digits, digits_full, address_match, street_suffix, parse_q, parse_g (0/1), status (enum Google: OPERATIONAL,
CLOSED_TEMPORARILY, CLOSED_PERMANENTLY hoặc NONE), reviews (số nguyên); toàn bộ đầu ra (stdout, stderr) KHÔNG chứa tên hay địa chỉ Google (chuỗi displayName/
formattedAddress của máy chủ giả, trừ tên Google nằm trọn trong tên pool). Bất biến nhận khớp vùng images inv-015, 016, 017, 025, 029: sau lần chạy không tệ hơn
ngay trước lần chạy (cùng dữ liệu giả; đổi địa chỉ giả của 30 vendor làm vài dòng audit cũ lệch sẵn, không do lần chạy)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import re
from lib248 import build, cases, install, fake, find, lines, run_inv, Fail, run

KEYS = ["raw", "core", "contain", "in_province", "digits", "digits_full", "address_match", "street_suffix", "parse_q", "parse_g", "status", "reviews"]


def main():
    cs = cases(); st = {}
    fx = build(lambda fx: st.update(by=install(fx, cs)))
    try:
        fake(fx, cs)
        INVS = ("inv-015-nhan-khop-google-co-cong.py", "inv-016-khong-ung-vien-ngoai-tinh.py", "inv-017-mot-place-id-mot-dia-chi-goc.py",
                "inv-025-nhan-khop-theo-ten-dia-chi-google.py", "inv-029-nhan-khop-google-du-danh-gia.py")
        base = {inv: run_inv(fx, "planner/vendor/images/" + inv) for inv in INVS}
        code, out, err = find(fx, "--limit", "1000")
        by = st["by"]; bad = []
        nm = [l for l in lines(out, "T241_NO_MATCH") if l[1] in by and l[2] != "no_result" and not l[2].startswith("details_http")]
        if len(nm) < 10: bad.append(f"chỉ {len(nm)} dòng không khớp có chẩn đoán")
        for l in nm:
            kv = dict(x.split("=", 1) for x in l[3:] if "=" in x)
            if list(kv) != KEYS:
                bad.append(f"{by[l[1]]['code']}: khoá {list(kv)}"); break
            if not all(re.fullmatch(r"(0(\.\d{1,3})?|1(\.0{1,3})?)", kv[k]) for k in ("raw", "core"))                     or not all(kv[k] in ("0", "1") for k in KEYS[2:10])                     or kv["status"] not in ("OPERATIONAL", "CLOSED_TEMPORARILY", "CLOSED_PERMANENTLY", "NONE") or not kv["reviews"].isdigit():
                bad.append(f"{by[l[1]]['code']}: giá trị chẩn đoán sai dạng {kv}"); break
        txt = out + err
        for c in cs:
            if c["gname"] not in c["name"] and c["gname"] in txt: bad.append(f"lộ tên Google {c['gname']!r}")
            if c["gaddr"] in txt: bad.append(f"lộ địa chỉ Google {c['gaddr']!r}")
        nbad = lambda c, l: 0 if c == 0 else int((re.search(r"FAIL (\d+)", l) or [None, 10 ** 9])[1])
        for inv in INVS:
            c2, line = run_inv(fx, "planner/vendor/images/" + inv)
            if nbad(c2, line) > nbad(*base[inv]) or (c2 != 0 and any(by_id in line for by_id in by if by[by_id]["expect"])):
                bad.append(f"{inv} tệ hơn trước lần chạy: {line[:150]} (trước: {base[inv][1][:80]})")
        if bad:
            raise Fail("; ".join(bad)[:700])
        return f"{len(nm)} dòng chẩn đoán đủ khoá, không lộ nội dung Google; images inv-015/016/017/025/029 không tệ hơn"
    finally:
        fx.close()


run(main)
