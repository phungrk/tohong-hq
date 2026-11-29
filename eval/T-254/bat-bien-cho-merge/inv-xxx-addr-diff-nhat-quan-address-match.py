#!/usr/bin/env python3
"""Nguồn: T-254 (spec products/T-254-log-chuan-hoa-dia-chi.md v2, Hành vi 1, 2, 4; defect handoffs/T-254-D1.md), qua Spec Gate lần 2 2026-11-29 (spec-critic).
Nằm ở eval/T-254/bat-bien-cho-merge/ cho tới khi PR code T-254 merge và bất biến xanh trên main; Chief of Staff đưa vào eval/invariants/planner/vendor/images/ (đánh số lúc đó).
Bất biến (planner/vendor/images) · Log chẩn đoán địa chỉ của find_place_ids không bao giờ nói ngược với luật so địa chỉ:
  với MỌI dòng T241_NO_MATCH có chi tiết Google (lý do khác no_result, details_http_*) và MỌI dòng T241_MATCHED:
  (a) dòng mang addr_diff= cùng q_house/q_street/g_house/g_street (một dòng vật lý, mỗi vendor một dòng);
  (b) 'house' và 'street' đều vắng trong addr_diff KHI VÀ CHỈ KHI address_match(địa chỉ tra, formattedAddress) của hàm chuẩn là đúng
      (tính độc lập trên chuỗi địa chỉ của ca, bằng hàm chuẩn của cây đang đo: inv-018 đã khoá hàm này bám bản chuẩn);
  (c) với dòng NO_MATCH, khoá cũ address_match= bằng đúng kết quả (b).
Đo trên fixture offline 19 ca của eval/T-254/lib254.py (Google giả qua eval/T-252/lib/sitecustomize.py; không mạng, không khoá thật), không phụ thuộc kết quả gán từng ca,
nên luật nhận khớp có đổi về sau thì bất biến vẫn đúng nghĩa. Phụ thuộc eval/T-254/lib254.py, eval/T-252/lib252.py, eval/T-241/lib241.py.
Đỏ trên tohong main 2240b26 (chưa có T-254: thiếu addr_diff); xanh với code theo spec T-254 v2. ~40 giây.
Repo: TOHONG_REPO, TOHONG_BACK_REPO (mặc định ../tohong, ../tohong-back cạnh tohong-hq). Chạy không tham số (python3 -I). In PASS hoặc FAIL <lý do>. Thoát 0/1."""
import os, sys
sys.dont_write_bytecode = True
_d = os.path.dirname(os.path.abspath(__file__))
while _d != os.path.dirname(_d) and not os.path.isfile(os.path.join(_d, "scripts", "gate.py")):
    _d = os.path.dirname(_d)
sys.path.insert(0, os.path.join(_d, "eval", "T-254"))
from lib254 import start, find, outcome_lines, kv, Fail, run  # noqa: E402
import lib241 as L1  # noqa: E402


def main():
    fx, by = start()
    try:
        A = L1.addr_mod(fx)
        code, out, err = find(fx, "--limit", "1000")
        if code != 0:
            raise Fail(f"find_place_ids thoát {code}: {err[-150:]}")
        res = outcome_lines(out); bad = []; n = 0
        for vid, c in by.items():
            toks = res.get(vid)
            if not toks:
                bad.append(f"{c['code']}: không có dòng kết quả"); continue
            if toks[0] == "T241_NO_MATCH" and (toks[1] == "no_result" or toks[1].startswith("details_http_")):
                continue
            d = kv(toks[2:])
            if any(k not in d for k in ("addr_diff", "q_house", "q_street", "g_house", "g_street")):
                bad.append(f"{c['code']}: dòng {toks[0]} thiếu addr_diff/q_*/g_*"); continue
            n += 1
            diff = set() if d["addr_diff"] == "none" else set(d["addr_diff"].split(","))
            am = bool(A.address_match(c["qaddr"], c["gaddr"]))
            if (("house" not in diff) and ("street" not in diff)) != am:
                bad.append(f"{c['code']}: address_match={am} nhưng addr_diff={d['addr_diff']}")
            if toks[0] == "T241_NO_MATCH" and d.get("address_match") != ("1" if am else "0"):
                bad.append(f"{c['code']}: address_match={d.get('address_match')} trên dòng khác hàm chuẩn ({am})")
        if bad:
            raise Fail("; ".join(bad)[:800])
        return f"{n} dòng chẩn đoán: addr_diff (house, street) nhất quán với address_match chuẩn"
    finally:
        fx.close()


run(main)
