"""T-254 tiêu chí 4: trên 13 ca giả, KẾT QUẢ GÁN, LÝ DO KHÔNG KHỚP, MỌI DÒNG LOG CŨ, SỐ REQUEST GOOGLE và bản ghi vendor KHÔNG ĐỔI so với trước T-254.
So với eval/T-254/golden-baseline.json (chụp từ tohong main 2240b26 trước T-254, bằng _tao_golden_tu_baseline.py):
  - mã thoát, stderr;
  - toàn bộ stdout sau khi bỏ id vendor (đổi sang mã ca), token run=/net_usd và 11 token khoá mới: từng dòng, từng token, đúng thứ tự cũ (không dòng thêm, không dòng mất);
  - danh sách request tới Google: số lượng, phương thức, URL, field mask (Text Search places.id; Place Details 8 trường), nội dung truy vấn;
  - phần bản ghi mà công cụ được phép đổi (contact.address, address_source, dòng enrichment_log google_maps gồm match_rule, confidence, accepted_by) của 13 vendor."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib254 import start, snapshot_all, GOLDEN, Fail, run


def main():
    if not _o.path.isfile(GOLDEN):
        raise Fail("thiếu golden-baseline.json")
    g = json.load(open(GOLDEN, encoding="utf-8"))
    fx, by = start()
    try:
        now = snapshot_all(fx, by); bad = []
        if now["code"] != g["code"]: bad.append(f"mã thoát {now['code']} (baseline {g['code']})")
        if now["stderr"] != g["stderr"]: bad.append(f"stderr đổi: {now['stderr'][:100]!r}")
        a, b = g["stdout"], now["stdout"]
        if len(a) != len(b): bad.append(f"stdout {len(b)} dòng, baseline {len(a)}")
        for x, y in zip(a, b):
            if x != y:
                bad.append(f"dòng đổi: {y[:110]!r} (baseline {x[:110]!r})"); break
        if len(now["requests"]) != len(g["requests"]): bad.append(f"{len(now['requests'])} request, baseline {len(g['requests'])}")
        for x, y in zip(g["requests"], now["requests"]):
            if x != y:
                bad.append(f"request đổi: {json.dumps(y, ensure_ascii=False)[:150]} (baseline {json.dumps(x, ensure_ascii=False)[:150]})"); break
        for k in g["records"]:
            if g["records"][k] != now["records"].get(k):
                bad.append(f"bản ghi {k} đổi"); break
        if bad:
            raise Fail("; ".join(bad)[:900])
        return f"stdout (không kể khoá mới) {len(a)} dòng, {len(g['requests'])} request, 13 bản ghi: y hệt baseline trước T-254"
    finally:
        fx.close()


run(main)
