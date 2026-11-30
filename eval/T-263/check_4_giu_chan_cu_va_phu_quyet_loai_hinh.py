"""T-263 tiêu chí 4 (giữ chặn cũ; quyết định phủ quyết loại hình): với tên đúng dạng ca dương và house + street chính xác, luật mới KHÔNG vượt qua business_status (đóng cửa vĩnh viễn),
sàn đánh giá >= 2 (INV-029: 1 đánh giá và 0 đánh giá đều few_reviews; đây chính là hình dạng 3 ca tên-giống của run 7, mỗi ca 1 đánh giá), phủ quyết loại hình (Google ghi restaurant
cho vendor áo cưới -> type_veto).
Quyết định T-263: GIỮ phủ quyết ngay cả khi tên trùng tuyệt đối và house + street khớp chính xác: "Mộc Lan Garden" (áo cưới) / "Mộc Lan Garden" (restaurant) cùng nhà -> type_veto,
với dòng log có raw=1.000, address_match=1, addr_diff không có house/street (chứng minh ca đúng là ca đang bàn). Đối chứng: cùng tên trùng + loại hình chung chung (store) vẫn khớp exact."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib263 import run_kinds, diag, floors_ok, Fail, run


def main():
    fx, by, out, bad = run_kinds({"keep"})
    try:
        d = diag(out, by)["keep_veto_identical"]
        diff = set() if d.get("addr_diff") == "none" else set(d.get("addr_diff", "").split(","))
        if d.get("raw") != "1.000" or d.get("address_match") != "1" or diff & {"house", "street"}:
            bad.append(f"keep_veto_identical không đúng thiết kế: raw={d.get('raw')} address_match={d.get('address_match')} addr_diff={d.get('addr_diff')}")
        for c in by.values():
            if c["kind"] == "keep" and c["code"].startswith(("keep_few", "keep_zero", "keep_closed", "keep_veto_sim")) and not floors_ok(c):
                bad.append(f"{c['code']}: fixture sai, tên dưới sàn (chặn phải là lý do khác tên)")
        if bad:
            raise Fail("; ".join(bad)[:900])
        return "đóng cửa, 1 và 0 đánh giá, phủ quyết loại hình (tên giống và tên trùng tuyệt đối + địa chỉ khớp chính xác) vẫn chặn; đối chứng loại hình chung vẫn exact"
    finally:
        fx.close()


run(main)
