"""T-239 tiêu chí 6: `category_moves.py revert --id ID --from CAT` đảo ngược một lần chuyển đã áp: sau apply hai mục (một tạo bản ghi mới, một gộp vào bản ghi có sẵn)
rồi revert cả hai, mọi vendors.json bằng đúng trước apply (cùng bản ghi, cùng thứ tự); chạy lại bước 6 thì vendor quay về hạng mục cũ trong pool."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib239 import build, in_pool_singles, multi_ids, wrong, moves, decisions, approve, snapshot, Fail, run


def main():
    st = {}

    def prep(fx):
        a, = in_pool_singles(fx, "invitation", 1)
        (m, cs), = multi_ids(fx, 1)
        st.update(a=a, m=m, ms=cs[0], md=cs[1])
        wrong(fx, "invitation", a, "x"); wrong(fx, cs[0], m, "x")
    fx = build(prep)
    try:
        s0 = snapshot(fx)
        code, out, err = moves(fx, "apply", "--decisions", decisions(fx, [approve(st["a"], "invitation", "photography"), approve(st["m"], st["ms"], st["md"])]),
                               "--state", "HCMC", "--output-dir", "output")
        if code != 0:
            raise Fail(f"apply thoát {code}: {(err or out)[-200:]}")
        fx.regen()
        for vid, frm in ((st["a"], "invitation"), (st["m"], st["ms"])):
            code, out, err = moves(fx, "revert", "--id", vid, "--from", frm, "--state", "HCMC", "--output-dir", "output")
            if code != 0:
                raise Fail(f"revert {vid} thoát {code}: {(err or out)[-200:]}")
        s2 = snapshot(fx)
        diff = [c for c in set(s0) | set(s2) if s0.get(c) != s2.get(c)]
        if diff:
            raise Fail(f"vendors.json khác trước apply ở {diff}")
        fx.regen()
        if fx.pool().get(st["a"], {}).get("category") != "stationery":
            raise Fail(f"sau revert + bước 6, {st['a']} không về stationery")
        return "revert trả nguồn y hệt (cả gộp lẫn tạo mới); pool về hạng mục cũ"
    finally:
        fx.close()


run(main)
