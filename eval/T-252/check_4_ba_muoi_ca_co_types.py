"""T-252 tiêu chí 4: 30 ca giả của T-248 (lib248.cases), mỗi vendor đặt vào thư mục nguồn hợp tên, Google giả trả primaryType/types "thật sự" (tiệm áo cưới
clothing_store, makeup beauty_salon, trang sức jewelry_store, hoa florist, thiệp store, studio chỉ point_of_interest hoặc loại hình ngoài bảng; vài ca Google không trả
trường). Mong đợi: khớp đúng 12 ca (exact 2, core_name 8, street_suffix 2) — tăng so với 10/30 của spec T-248 v4 nhờ "Thiệp cưới Phú Mỹ Hưng" / "Phú Mỹ Hưng Wedding
Cards" (lõi vendor nằm trong lõi Google, phần dư gồm cụm cho phép) và "Hoa cưới Hồng Nhung Florist" / "Hồng Nhung Florist - Chi nhánh Quận 1" (đoạn chi nhánh + quận số);
quy tắc ở T241_MATCHED đúng; 8 ca R0 có T241_SKIP; 0 khớp nhầm (ca "đơn vị khác" Nha Khoa có dental_clinic: lý do type_veto hoặc name, không khớp)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib252 import build, cases30, install30, fake30, find, lines, Fail, run


def main():
    cs = cases30(); st = {}
    fx = build(lambda fx: st.update(by=install30(fx, cs)))
    try:
        fake30(fx, cs)
        code, out, err = find(fx, "--limit", "1000")
        by = st["by"]
        matched = {l[1]: (l[3].split("=", 1)[1] if len(l) > 3 else "") for l in lines(out, "T241_MATCHED")}
        exp = {vid: c["expect"] for vid, c in by.items() if c["expect"]}
        bad = []
        wrong = sorted(set(matched) - set(exp))
        if wrong: bad.append(f"khớp nhầm {[by[v]['code'] + ':' + by[v]['name'] for v in wrong]}")
        miss = sorted(set(exp) - set(matched))
        if miss: bad.append(f"không khớp {[by[v]['code'] + ':' + by[v]['name'] for v in miss]}")
        bad += [f"{by[v]['name']}: rule={matched[v]} cần {exp[v]}" for v in set(matched) & set(exp) if matched[v] != exp[v]]
        skips = {l[1] for l in lines(out, "T241_SKIP")}
        if skips != {v for v, c in by.items() if c["code"] == "r0"}: bad.append(f"T241_SKIP {len(skips)} id, cần đúng 8 ca R0")
        if code != 0: bad.append(f"thoát {code}")
        if bad:
            raise Fail("; ".join(bad)[:600] + f" | {err[-150:]}")
        return f"khớp {len(matched)}/30 (exact 2, core_name 8, street_suffix 2) > 10/30 của T-248 v4, 8 ca R0 bỏ trước khi tra, 0 khớp nhầm"
    finally:
        fx.close()


run(main)
