"""T-259 đối kháng 03 (tầng 3), đầu-cuối: cờ address_mismatch với ghi chú AI Mode "nay ở …" PHÁ (số điện thoại dính sau Q.1 bằng dash dài, xuống dòng
trong ghi chú, hẻm 309B / 27/5B, NFD, ngoặc). Spec T-254 mục 2: q_* tính trên ĐỊA CHỈ TRA (chuỗi sau "nay ở" mà find_place_ids rút ra), không phải địa chỉ gốc.
Đo trên mỗi dòng kết quả có chi tiết Google:
  (a) 12 khoá mới = bản độc lập của spec (adv_ref254.diag) với địa chỉ tra viết tay (đúng luật cắt "nay ở" cũ của new_address: ';', '(', '. ', xuống dòng —
      nên "P. Bến Thành" / "TP. Thủ Dầu Một" bị cắt ở ". ", và ghi chú NFD không khớp "nay ở": đó là hành vi cũ, không thuộc T-254; Google NFD vẫn đo);
  (b) nhất quán với khoá cũ cùng dòng: parse_q=1 <=> q_house != '-'; parse_g=1 <=> g_house != '-'; address_match=1 <=> house, street vắng trong addr_diff
      (dòng MATCHED không có khoá cũ: chỉ (a)); q_* KHÔNG bằng dạng chuẩn hoá của địa chỉ gốc khi hai địa chỉ khác nhau.
Chạy: TOHONG_REPO=<clone nhánh> TOHONG_BACK_REPO=<back> python3 -I eval/T-259/adv-03-co-address-mismatch-ghi-chu-pha.py"""
import os as _o, sys as _s
_s.dont_write_bytecode = True
HERE = _o.path.dirname(_o.path.abspath(__file__))
_s.path.insert(0, _o.path.join(_o.path.dirname(HERE), "T-254"))
_s.path.insert(1, HERE)
import unicodedata
import lib254
from lib254 import _c, outcome_lines, kv, find, Fail, run
from adv_ref254 import diag, load_std, norm

HN = "Thành phố Hồ Chí Minh"
NAMES = [c["name"] for c in lib254.CASES]
# (mã, địa chỉ gốc, ghi chú, địa chỉ tra kỳ vọng, địa chỉ Google)
RAW = [
    ("phone_dash", f"300 Hai Bà Trưng, Phường 8, Quận 3, {HN}",
     "Google AI Mode: địa chỉ cũ lệch; nay ở 27/5B Lý Tự Trọng, P. Bến Thành, Q.1 – ĐT 0909 123 456. Ghim Maps.",
     "27/5B Lý Tự Trọng, P", f"27/5B Lý Tự Trọng, Phường Sài Gòn, {HN}"),
    ("newline_note", f"12 Nguyễn Đình Chiểu, Phường Đa Kao, Quận 1, {HN}",
     "Google AI Mode: đã chuyển, nay ở 309B Võ Văn Tần, Phường Võ Thị Sáu, Quận 3\nĐiện thoại 028 3930 0000",
     "309B Võ Văn Tần, Phường Võ Thị Sáu, Quận 3", f"309B Võ Văn Tần, Phường Xuân Hòa, {HN}"),
    ("nfd_paren", f"5 Pasteur, Phường Bến Nghé, Quận 1, {HN}",
     "Google AI Mode: địa chỉ cũ lệch; nay ở 88 Đường Số 17, Phường Tân Phong, Quận 7 (gần Lotte), có ghim Maps.",
     "88 Đường Số 17, Phường Tân Phong, Quận 7", unicodedata.normalize("NFD", "88 Đường số 17, Phường Tân Mỹ, Hồ Chí Minh 700000, Việt Nam")),
    ("tp_tail", "15 Đại lộ Bình Dương, P. Phú Hòa, TP. Thủ Dầu Một, Bình Dương",
     "Google AI Mode: địa chỉ cũ lệch; nay ở 17 Đại lộ Bình Dương, Phú Lợi, TP. Thủ Dầu Một; số cũ đã đóng.",
     "17 Đại lộ Bình Dương, Phú Lợi, TP", "17 Đại lộ Bình Dương, Phường Phú Lợi, Thành phố Hồ Chí Minh"),
]
lib254.CASES[:] = [_c(code, NAMES[i], src, g, None, None, None, None, flag="address_mismatch", note=note, qaddr=qa, gd="0")
                   for i, (code, src, note, qa, g) in enumerate(RAW)]


def main():
    A, _ = load_std(_o.environ["TOHONG_REPO"])
    fx, by = lib254.start()
    try:
        code, out, err = find(fx, "--limit", "1000")
        res = outcome_lines(out); bad = []; seen = 0
        for vid, c in by.items():
            toks = res.get(vid)
            if not toks:
                bad.append(f"{c['code']}: không có dòng kết quả (ứng viên address_mismatch không được tra?)"); continue
            if toks[0] == "T241_NO_MATCH" and (toks[1] == "no_result" or toks[1].startswith("details_http_")):
                bad.append(f"{c['code']}: {toks[1]}"); continue
            seen += 1
            new = [t for t in toks if t.split("=", 1)[0] in lib254.NEW_KEYS]
            want = diag(A, c["qaddr"], c["gaddr"])
            if new != want:
                bad.append(f"{c['code']}: {[(x, y) for x, y in zip(new, want) if x != y][:3]}")
            d = kv(toks[2:])
            if norm(A, c["qaddr"]) != norm(A, c["src"]) and [d.get(f"q_{k}") for k in ("house", "street")] == [norm(A, c["src"])[k] for k in ("house", "street")]:
                bad.append(f"{c['code']}: q_* là địa chỉ gốc, không phải địa chỉ tra")
            if toks[0] == "T241_NO_MATCH":
                diff = d.get("addr_diff", "").split(",")
                if (d.get("parse_q") == "1") != (d.get("q_house") != "-"): bad.append(f"{c['code']}: parse_q trái q_house")
                if (d.get("parse_g") == "1") != (d.get("g_house") != "-"): bad.append(f"{c['code']}: parse_g trái g_house")
                if (d.get("address_match") == "1") != ("house" not in diff and "street" not in diff): bad.append(f"{c['code']}: address_match trái addr_diff")
        if bad:
            raise Fail("; ".join(bad)[:1200])
        return f"{seen} ca address_mismatch với ghi chú phá: q_* là địa chỉ tra, khớp bản độc lập của spec, nhất quán parse_q/parse_g/address_match"
    finally:
        fx.close()


run(main)
