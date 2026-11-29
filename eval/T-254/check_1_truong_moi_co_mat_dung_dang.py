"""T-254 tiêu chí 1: trên 19 ca giả (Google giả, không mạng), mọi dòng kết quả có chi tiết Google mang ĐỦ và ĐÚNG THỨ TỰ 12 trường chuẩn hoá mới.
  T241_NO_MATCH <id> <lý do> <12 khoá chẩn đoán cũ> q_house q_street q_ward q_district q_province g_house g_street g_ward g_district g_province g_digit addr_diff
  T241_MATCHED <id> <place_id> rule=<quy tắc> q_house … addr_diff
Giá trị: g_digit là 0 hoặc 1; còn lại '-' hoặc chuỗi [a-z0-9_/|]+ (đã bỏ dấu, chữ thường, không dấu cách); addr_diff = 'none' hoặc danh sách house,street,ward,district,province
(đúng thứ tự này, không lặp, ngăn bằng dấu phẩy). Mỗi vendor đúng MỘT dòng kết quả. Chỉ kiểm có mặt/dạng/thứ tự; giá trị đúng ở check_2."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import re
from lib254 import start, find, outcome_lines, kv, NEW_KEYS, OLD_KEYS, Fail, run

VAL = re.compile(r"-|[a-z0-9_/|]+")
COMP = ["house", "street", "ward", "district", "province"]


def main():
    fx, by = start()
    try:
        code, out, err = find(fx, "--limit", "1000")
        if code != 0:
            raise Fail(f"thoát {code}: {err[-150:]}")
        res = outcome_lines(out); bad = []
        if set(res) != set(by):
            raise Fail(f"{len(res)}/{len(by)} vendor có dòng kết quả")
        for vid, toks in res.items():
            code_ = by[vid]["code"]
            if toks[0] == "T241_NO_MATCH":
                rest = toks[2:]
                want = OLD_KEYS + NEW_KEYS
            else:
                rest = toks[2:]
                want = ["rule"] + NEW_KEYS
            d = kv(rest)
            if list(d) != want:
                bad.append(f"{code_}: khoá {list(d)} thay vì {want}"); continue
            if d.get("g_digit") not in ("0", "1"):
                bad.append(f"{code_}: g_digit={d.get('g_digit')!r} không phải 0/1")
            for k in [x for x in NEW_KEYS[:-1] if x != "g_digit"]:
                if not VAL.fullmatch(d[k]):
                    bad.append(f"{code_}: {k}={d[k]!r} sai dạng")
            df = d["addr_diff"]
            if df != "none":
                parts = df.split(",")
                if any(p not in COMP for p in parts) or parts != sorted(set(parts), key=COMP.index):
                    bad.append(f"{code_}: addr_diff={df!r} sai dạng/thứ tự")
        if bad:
            raise Fail("; ".join(bad)[:800])
        return f"{len(res)} dòng (NO_MATCH {sum(1 for t in res.values() if t[0] == 'T241_NO_MATCH')}, MATCHED {sum(1 for t in res.values() if t[0] == 'T241_MATCHED')}) đủ 12 trường mới đúng thứ tự, đúng dạng"
    finally:
        fx.close()


run(main)
