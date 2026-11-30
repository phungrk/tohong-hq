"""T-263 tiêu chí 5: không thêm request Google; không đổi gì ngoài các ca luật mới chạm tới. Trong CÙNG lần chạy, dựng fixture một lần, nhân thành hai bản dữ liệu giống hệt;
chạy find_place_ids.py của commit tohong bf33cac (main trước T-263, lấy bằng git archive từ TOHONG_REPO; thiếu commit thì FAIL rõ ràng) trên bản 1 và code đang đo trên bản 2.
So: mã thoát, stderr; request tới Google (số lượng, phương thức, URL, field mask, nội dung truy vấn, theo thứ tự) y hệt; mọi dòng stdout y hệt sau khi đổi id vendor thành mã ca,
TRỪ các ca mà luật mới đổi kết quả (4 ca dương: NO_MATCH name -> MATCHED address_name; 2 ca <= 1 đánh giá: name -> few_reviews, vì giờ qua được cổng tên) và với các ca đó
12 khoá chẩn đoán địa chỉ (q_* g_* g_digit addr_diff) vẫn y hệt, 12 khoá cũ y hệt khi vẫn là NO_MATCH; dữ liệu mọi vendor khác y hệt; T241_ESTIMATE, dry-run y hệt."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib263 import start, baseline_tree, find_in, vendors_by_id, BASELINE_COMMIT, CASES, Fail, run
from lib254 import norm_stdout, NEW_KEYS, OLD_KEYS

CHANGED = {c["code"] for c in CASES if c["kind"] == "new"} | {"keep_few_reviews", "keep_zero_reviews"}


def main():
    fx, by = start()
    try:
        base = baseline_tree(fx)
        d1 = find_in(fx, base, "--dry-run", "--limit", "1000"); d2 = find_in(fx, fx.tohong, "--dry-run", "--limit", "1000")
        c1, o1, e1, r1 = find_in(fx, base, "--limit", "1000")
        c2, o2, e2, r2 = find_in(fx, fx.tohong, "--limit", "1000")
        bad = []
        if "address_name" in o1: bad.append(f"code đối chứng {BASELINE_COMMIT} đã có address_name: không phải baseline")
        if "T241_MATCHED" not in o1 or "T241_NO_MATCH" not in o1: bad.append(f"code đối chứng không chạy ra ca nào (stderr: {e1[-150:]})")
        if c1 != c2: bad.append(f"mã thoát {c2} (đối chứng {c1})")
        if e1.strip() != e2.strip(): bad.append(f"stderr đổi: {e2.strip()[:100]!r}")
        if norm_stdout(d1[1], by, False) != norm_stdout(d2[1], by, False) or d1[3] != d2[3]: bad.append("--dry-run đổi (stdout hoặc request)")
        if len(r1) != len(r2): bad.append(f"{len(r2)} request, đối chứng {len(r1)}")
        for x, y in zip(r1, r2):
            if x != y:
                bad.append(f"request đổi: {json.dumps(y, ensure_ascii=False)[:150]} (đối chứng {json.dumps(x, ensure_ascii=False)[:150]})"); break
        a, b = norm_stdout(o1, by, False), norm_stdout(o2, by, False)
        if len(a) != len(b): bad.append(f"stdout {len(b)} dòng, đối chứng {len(a)}")
        code_of = {c["code"] for c in by.values()}
        seen = 0
        for x, y in zip(a, b):
            if x == y:
                continue
            tag = next((c for c in code_of if f" {c} " in x + " "), None)
            if x.startswith("T241_RESULT"):
                continue   # tổng đếm đổi theo kết quả các ca trên
            if tag not in CHANGED:
                bad.append(f"dòng ngoài ca đổi: {y[:110]!r} (đối chứng {x[:110]!r})"); break
            seen += 1
            kx = dict(t.split("=", 1) for t in x.split() if "=" in t); ky = dict(t.split("=", 1) for t in y.split() if "=" in t)
            if [k for k in NEW_KEYS if kx.get(k) != ky.get(k)]: bad.append(f"{tag}: khoá địa chỉ đổi")
            if y.startswith("T241_NO_MATCH") and [k for k in OLD_KEYS if kx.get(k) != ky.get(k)]: bad.append(f"{tag}: khoá chẩn đoán cũ đổi")
        if seen != len(CHANGED): bad.append(f"{seen} dòng đổi, cần đúng {len(CHANGED)} ca")
        v1, v2 = vendors_by_id(base), vendors_by_id(fx.tohong)
        ids_changed = {v for v, c in by.items() if c["code"] in CHANGED}
        for k in sorted(set(v1) | set(v2), key=str):
            if k[1] not in ids_changed and v1.get(k) != v2.get(k):
                bad.append(f"dữ liệu vendor {k[1]} khác đối chứng"); break
        if bad:
            raise Fail("; ".join(bad)[:900])
        return f"so với code {BASELINE_COMMIT}: {len(r1)} request y hệt, --dry-run y hệt, chỉ {len(CHANGED)} ca đổi kết quả (đúng danh sách), khoá chẩn đoán y hệt, dữ liệu vendor khác y hệt"
    finally:
        fx.close()


run(main)
