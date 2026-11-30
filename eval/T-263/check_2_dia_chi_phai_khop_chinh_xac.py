"""T-263 tiêu chí 2 (cổng địa chỉ): ngưỡng tên mới CHỈ áp khi address_match chuẩn đúng VÀ q_house == g_house VÀ q_street == g_street (bằng nhau từng giá trị chuẩn hoá,
không phải chỉ giao nhau) VÀ cờ không phải address_mismatch VÀ vendor không có bản ghi venue. Năm bẫy cùng một tên đúng dạng ca dương (Google thêm "Shop"):
dải số nhà 12-14 so với 14 (address_match đúng nhưng house '12|14' != '14'), cùng số nhà khác đường, cùng đường khác số nhà, cờ address_mismatch (luồng "nay ở" chỉ đi exact),
vendor venue. Không ca nào khớp, bản ghi giữ nguyên từng byte. Kiểm cả nhật ký: ba trường addr_diff của dòng log khớp thiết kế bẫy."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib263 import run_kinds, diag, floors_ok, sim, Fail, run


def main():
    fx, by, out, bad = run_kinds({"addr"})
    try:
        d = diag(out, by)
        for c in by.values():
            if c["kind"] == "addr" and not floors_ok(c):
                bad.append(f"{c['code']}: fixture sai, tên dưới sàn")
        rng, st, hs = d["addr_house_range"], d["addr_other_street"], d["addr_other_house"]
        if "|" not in rng.get("q_house", "") or rng.get("g_house", "|") != str(int(rng["q_house"].split("|")[1])) or rng.get("address_match") != "1":
            bad.append(f"addr_house_range: không đúng thiết kế (q_house={rng.get('q_house')} g_house={rng.get('g_house')} address_match={rng.get('address_match')})")
        if st.get("address_match") != "0" or "street" not in st.get("addr_diff", ""):
            bad.append(f"addr_other_street: addr_diff={st.get('addr_diff')} address_match={st.get('address_match')}")
        if hs.get("address_match") != "0" or "house" not in hs.get("addr_diff", ""):
            bad.append(f"addr_other_house: addr_diff={hs.get('addr_diff')} address_match={hs.get('address_match')}")
        if bad:
            raise Fail("; ".join(bad)[:900])
        return "5 bẫy địa chỉ (dải số nhà, khác đường, khác số nhà, address_mismatch, venue) cùng tên đúng dạng ca dương: không ca nào khớp, bản ghi giữ nguyên"
    finally:
        fx.close()


run(main)
