"""T-248 tiêu chí 1: 30 ca giả dựng theo đúng các kiểu lỗi của insights/2026-11-29-place-match-1-tren-30.md (Google giả, không dữ liệu Google thật):
1 tên khớp sẵn; 7 tên có tiền tố hạng mục/pháp lý/hậu tố chi nhánh (R1); 2 tên đường thiếu họ (R2); 1 truy vấn chỉ tìm được bằng tên lõi (R3); 3 ít đánh giá (R4 chưa làm);
8 ghi chú AI Mode báo đã chuyển/không ghim/nghi ngừng (R0); 1 đơn vị khác; 1 đã đóng; 1 bẫy nhiều thương hiệu cùng địa chỉ; 1 bẫy thương hiệu nhiều cơ sở; 1 ghim ở địa chỉ khác;
3 ca address_mismatch (luồng "nay ở"): tên trùng (exact), tên lõi khớp nhưng tên thô < 0,95, tên trùng nhưng địa chỉ chỉ khớp đuôi tên đường.
Mong đợi (v4, ADR-166): khớp đúng 10 ca (exact 2, core_name 6, street_suffix 2; "Thiệp cưới Phú Mỹ Hưng" / "Phú Mỹ Hưng Wedding Cards" không khớp vì phần dư 2 từ (v3);
"Hoa cưới Hồng Nhung Florist" / "Hồng Nhung Florist - Chi nhánh Quận 1" không khớp vì phần dư "chi nhánh quận 1" ngoài danh sách cho phép (v4)), quy tắc in ở dòng T241_MATCHED đúng; 8 ca R0 có dòng T241_SKIP và không tốn request nào; 0 khớp nhầm
(hai ca address_mismatch qua tên lõi / đuôi tên đường KHÔNG được gán)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib248 import build, cases, install, fake, find, reqs, lines, Fail, run


def main():
    cs = cases(); st = {}
    fx = build(lambda fx: st.update(by=install(fx, cs)))
    try:
        fake(fx, cs)
        code, out, err = find(fx, "--limit", "1000")
        by = st["by"]
        matched = {l[1]: (l[3].split("=", 1)[1] if len(l) > 3 else "") for l in lines(out, "T241_MATCHED")}
        exp = {vid: c["expect"] for vid, c in by.items() if c["expect"]}
        bad = []
        wrong = sorted(set(matched) - set(exp))
        if wrong: bad.append(f"khớp nhầm {[by[v]['code'] + ':' + by[v]['name'] for v in wrong]}")
        miss = sorted(set(exp) - set(matched))
        if miss: bad.append(f"không khớp {[by[v]['code'] + ':' + by[v]['name'] for v in miss]}")
        rule_bad = [f"{by[v]['name']}: rule={matched[v]} cần {exp[v]}" for v in set(matched) & set(exp) if matched[v] != exp[v]]
        bad += rule_bad
        skips = {l[1] for l in lines(out, "T241_SKIP")}
        r0 = {vid for vid, c in by.items() if c["code"] == "r0"}
        if skips != r0: bad.append(f"T241_SKIP {len(skips)} id, cần đúng 8 ca R0")
        qs = [r for r in reqs(fx) if r["url"].endswith("/places:searchText")]
        if any(by[v]["name"] in (r["body"] or {}).get("textQuery", "") for r in qs for v in r0):
            bad.append("ca R0 vẫn tốn Text Search")
        if bad:
            raise Fail("; ".join(bad)[:600] + f" | {err[-150:]}")
        return f"khớp {len([v for v in matched if v in by])}/30 (exact 2, core_name 6, street_suffix 2), 8 ca R0 bỏ trước khi tra, 0 khớp nhầm"
    finally:
        fx.close()


run(main)
