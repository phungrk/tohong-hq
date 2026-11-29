"""T-239 tiêu chí 7: sau apply, `ai_mode_flags.py check` và `check --base HEAD` không có vi phạm (cờ về null, trạng thái xác minh không đổi);
báo cáo enrich sinh lại: dòng của vendor chuyển có ai_mode_result null và category (hạng mục app) mới."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib239 import build, in_pool_singles, wrong, moves, decisions, approve, tool, violations, report, Fail, run


def main():
    st = {}

    def prep(fx):
        a, = in_pool_singles(fx, "invitation", 1)
        st["a"] = a
        wrong(fx, "invitation", a, "x")
    fx = build(prep)
    try:
        code, out, err = moves(fx, "apply", "--decisions", decisions(fx, [approve(st["a"], "invitation", "photography")]), "--state", "HCMC", "--output-dir", "output")
        if code != 0:
            raise Fail(f"apply thoát {code}: {(err or out)[-200:]}")
        for args in (("check",), ("check", "--base", "HEAD")):
            c, o, e = tool(fx, *args, "--state", "HCMC", "--output-dir", "output")
            v = violations(o)
            if c != 0 or v:
                raise Fail(f"ai_mode_flags {' '.join(args)}: thoát {c}, vi phạm {v[:5]} {e[-120:]}")
        _, r = report(fx)
        row = next((x for x in r["vendors"] if x["id"] == st["a"]), None)
        if not row or row.get("ai_mode_result") is not None or row.get("category") != "photography":
            raise Fail(f"dòng báo cáo sai: {row and {k: row.get(k) for k in ('ai_mode_result', 'category')}}")
        return "check sạch (có và không --base); báo cáo: cờ null, hạng mục photography"
    finally:
        fx.close()


run(main)
