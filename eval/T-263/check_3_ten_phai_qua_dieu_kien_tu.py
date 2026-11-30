"""T-263 tiêu chí 3 (cổng tên): cùng house + street chính xác, tên giống TRÊN sàn (raw >= 0,75 và core >= 0,80) vẫn KHÔNG đủ: hai cửa hàng cùng toà nhà mang tên người lệch một
âm tiết ("Kim Ngân"/"Kim Ngọc", "Minh Anh"/"Minh Khoa") có độ giống 0,84-0,87, CAO HƠN ca dương 0,80-0,87 nên ngưỡng chỉ-độ-giống không tách được. Tên chỉ qua khi tập từ của
hai tên lõi bằng nhau hoặc khác nhau đúng một từ và từ đó thuộc danh sách đệm (shop, store, house, boutique, collection). Bẫy: anh em một âm tiết, khác một từ, từ dư là tên
người, từ dư ngoài danh sách (spa, center), hai từ dư, tiền tố hạng mục khác nhóm (Áo cưới vs Studio), chữ số lệch; và một ca dưới sàn (core 0,783). Không ca nào khớp,
bản ghi giữ nguyên, lý do đúng (name hoặc digits)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib263 import run_kinds, floors_ok, sim, CASES, Fail, run


def main():
    fx, by, out, bad = run_kinds({"name"})
    try:
        pos = min(sim(c["name"], c["gname"]) for c in CASES if c["kind"] == "new")
        for c in by.values():
            if c["kind"] != "name":
                continue
            if c["code"] == "below_core_floor":
                if sim(c["cv"], c["cg"]) >= 0.80: bad.append("below_core_floor: fixture sai, core >= 0,80")
            elif not floors_ok(c):
                bad.append(f"{c['code']}: fixture sai, tên dưới sàn (không đo được điều kiện từ)")
        for code in ("sib_one_syllable", "sib_other_word"):
            c = next(c for c in by.values() if c["code"] == code)
            if sim(c["name"], c["gname"]) <= pos: bad.append(f"{code}: fixture sai, raw không cao hơn ca dương thấp nhất {pos}")
        if bad:
            raise Fail("; ".join(bad)[:900])
        n = sum(1 for c in by.values() if c["kind"] == "name")
        return f"{n} bẫy tên (2 ca anh em cao hơn ca dương thấp nhất {pos}) không khớp, bản ghi giữ nguyên"
    finally:
        fx.close()


run(main)
