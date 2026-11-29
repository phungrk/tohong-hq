"""T-239 tiêu chí 5: sau apply và bước 6 (regen, đường production), vendor đang trong pool chuyển sang hạng mục app khác có `category` mới trong pool
(photography); vendor chuyển sang thư mục không thuộc app (other) vắng pool; mọi vendor khác giống từng byte lần regen không chuyển."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib239 import build, in_pool_singles, wrong, moves, decisions, approve, Fail, run


def main():
    st = {}

    def prep(fx):
        a, b = in_pool_singles(fx, "invitation", 2)
        st.update(a=a, b=b)
        wrong(fx, "invitation", a, "x"); wrong(fx, "invitation", b, "x")
    fx = build(prep)
    try:
        fx.regen(); p0 = fx.pool()
        if p0[st["a"]]["category"] != "stationery":
            raise Fail("phép thử không hợp lệ: vendor gốc không ở stationery")
        code, out, err = moves(fx, "apply", "--decisions", decisions(fx, [approve(st["a"], "invitation", "photography"), approve(st["b"], "invitation", "other")]),
                               "--state", "HCMC", "--output-dir", "output")
        if code != 0:
            raise Fail(f"apply thoát {code}: {(err or out)[-200:]}")
        fx.regen(); p1 = fx.pool()
        if st["a"] not in p1 or p1[st["a"]]["category"] != "photography":
            raise Fail(f"{st['a']}: pool category = {p1.get(st['a'], {}).get('category')!r}, cần 'photography'")
        if st["b"] in p1:
            raise Fail(f"{st['b']} chuyển sang other vẫn trong pool")
        diff = [i for i in set(p0) | set(p1) if i not in (st["a"], st["b"]) and json.dumps(p0.get(i), sort_keys=True) != json.dumps(p1.get(i), sort_keys=True)]
        if diff:
            raise Fail(f"{len(diff)} vendor khác bị đổi, vd {sorted(diff)[:3]}")
        return "pool đổi hạng mục đúng vendor chuyển; other vắng pool; vendor khác không đổi"
    finally:
        fx.close()


run(main)
