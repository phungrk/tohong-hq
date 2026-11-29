"""T-254 tiêu chí 3: addr_diff nhất quán trên 13 ca với CHÍNH các giá trị đã ghi và với hàm chuẩn address_match:
(a) 'house' và 'street' đều KHÔNG nằm trong addr_diff khi và chỉ khi address_match(địa chỉ tra, địa chỉ Google) của hàm chuẩn là đúng (tính độc lập trên chuỗi địa chỉ của ca);
(b) 'ward', 'district', 'province' nằm trong addr_diff khi và chỉ khi giá trị hai bên khác nhau (kể cả một bên là '-');
(c) 'house' lệch khi hai tập số nhà không giao nhau (dải 12|14 so với 14: không lệch); 'street' lệch khi khoá tên đường khác nhau; một bên '-' thì lệch;
(d) với dòng NO_MATCH, address_match= (khoá cũ) bằng kết quả của (a)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib254 import start, find, outcome_lines, kv, Fail, run
import lib241 as L1


def main():
    fx, by = start()
    try:
        A = L1.addr_mod(fx)   # hàm chuẩn của cây đang đo, chỉ dùng làm thước đo
        code, out, err = find(fx, "--limit", "1000")
        res = outcome_lines(out); bad = []
        for vid, c in by.items():
            toks = res.get(vid)
            if not toks:
                bad.append(f"{c['code']}: không có dòng"); continue
            d = kv(toks[2:])
            if any(k not in d for k in ("addr_diff", "q_house", "g_house", "q_street", "g_street", "q_ward", "g_ward", "q_district", "g_district", "q_province", "g_province")):
                bad.append(f"{c['code']}: thiếu trường mới"); continue
            diff = set() if d["addr_diff"] == "none" else set(d["addr_diff"].split(","))
            am = A.address_match(c["qaddr"], c["gaddr"])
            if (("house" not in diff) and ("street" not in diff)) != am:
                bad.append(f"{c['code']}: address_match={am} mà addr_diff={d['addr_diff']}")
            if toks[0] == "T241_NO_MATCH" and d.get("address_match") != ("1" if am else "0"):
                bad.append(f"{c['code']}: address_match= {d.get('address_match')} khác hàm chuẩn {am}")
            for p in ("ward", "district", "province"):
                if (p in diff) != (d[f"q_{p}"] != d[f"g_{p}"]):
                    bad.append(f"{c['code']}: {p} trong addr_diff={p in diff} nhưng q={d[f'q_{p}']} g={d[f'g_{p}']}")
            qh, gh = d["q_house"], d["g_house"]
            hs = qh != "-" and gh != "-" and bool(set(qh.split("|")) & set(gh.split("|")))
            if ("house" not in diff) != hs:
                bad.append(f"{c['code']}: house lệch={'house' in diff} mà q={qh} g={gh}")
            ss = d["q_street"] != "-" and d["q_street"] == d["g_street"]
            if ("street" not in diff) != ss:
                bad.append(f"{c['code']}: street lệch={'street' in diff} mà q={d['q_street']} g={d['g_street']}")
        if bad:
            raise Fail("; ".join(bad)[:900])
        return f"{len(by)} ca: addr_diff khớp address_match chuẩn (house+street) và so sánh giá trị (ward, district, province)"
    finally:
        fx.close()


run(main)
