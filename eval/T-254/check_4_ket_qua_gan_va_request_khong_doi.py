"""T-254 tiêu chí 4: trên 19 ca giả, KẾT QUẢ GÁN, LÝ DO KHÔNG KHỚP, MỌI DÒNG LOG CŨ, REQUEST GOOGLE và dữ liệu vendor KHÔNG ĐỔI so với code trước T-254.
Không có golden: trong CÙNG lần chạy, dựng fixture một lần, nhân thành hai bản dữ liệu giống hệt nhau; chạy find_place_ids.py của commit tohong 2240b26 (main trước T-254,
lấy bằng git archive từ TOHONG_REPO; thiếu commit thì FAIL rõ ràng) trên bản 1 và code đang đo trên bản 2; so:
  - mã thoát, stderr;
  - stdout từng dòng, từng token, sau khi bỏ id vendor (đổi sang mã ca), run=, net_usd và 12 token khoá mới (bản 2); bản đối chứng không được có khoá mới;
  - request tới Google: số lượng, phương thức, URL, field mask, nội dung truy vấn, theo thứ tự;
  - mọi tệp vendors.json của mọi thư mục hạng mục HCMC sau lần chạy (mốc thời gian thay bằng 'T').
Chỉ đỏ khi code đổi hành vi; dữ liệu pool/tohong đổi không làm đỏ."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib254 import start, baseline_tree, find_in, norm_stdout, source_text, NEW_KEYS, BASELINE_COMMIT, Fail, run


def main():
    fx, by = start()
    try:
        base = baseline_tree(fx)
        c1, o1, e1, r1 = find_in(fx, base, "--limit", "1000")
        c2, o2, e2, r2 = find_in(fx, fx.tohong, "--limit", "1000")
        if any(k + "=" in o1 for k in NEW_KEYS):
            raise Fail(f"code đối chứng {BASELINE_COMMIT} đã có khoá mới: không phải baseline")
        if "T241_MATCHED" not in o1 or "T241_NO_MATCH" not in o1:
            raise Fail(f"code đối chứng không chạy ra ca nào (stderr: {e1[-150:]})")
        bad = []
        if c1 != c2: bad.append(f"mã thoát {c2} (đối chứng {c1})")
        if e1.strip() != e2.strip(): bad.append(f"stderr đổi: {e2.strip()[:100]!r}")
        a, b = norm_stdout(o1, by), norm_stdout(o2, by)
        if len(a) != len(b): bad.append(f"stdout {len(b)} dòng, đối chứng {len(a)}")
        for x, y in zip(a, b):
            if x != y:
                bad.append(f"dòng đổi: {y[:110]!r} (đối chứng {x[:110]!r})"); break
        if len(r1) != len(r2): bad.append(f"{len(r2)} request, đối chứng {len(r1)}")
        for x, y in zip(r1, r2):
            if x != y:
                bad.append(f"request đổi: {json.dumps(y, ensure_ascii=False)[:150]} (đối chứng {json.dumps(x, ensure_ascii=False)[:150]})"); break
        s1, s2 = source_text(base), source_text(fx.tohong)
        for k in sorted(set(s1) | set(s2)):
            if s1.get(k) != s2.get(k):
                bad.append(f"dữ liệu {k} khác đối chứng"); break
        if bad:
            raise Fail("; ".join(bad)[:900])
        return f"so với code {BASELINE_COMMIT} trên cùng dữ liệu: stdout cũ {len(a)} dòng, {len(r1)} request, {len(s1)} tệp vendors.json y hệt"
    finally:
        fx.close()


run(main)
