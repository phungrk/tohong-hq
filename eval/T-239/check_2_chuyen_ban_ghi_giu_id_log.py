"""T-239 tiêu chí 2: `category_moves.py apply --decisions F` chuyển bản ghi đã duyệt (decision "approve", approved_by "capu", approved_on YYYY-MM-DD) từ thư mục from sang to:
bản ghi rời from/vendors.json và có đúng một bản ghi cùng id ở to/vendors.json; mọi trường giữ nguyên trừ: categories = [budget id của to theo category_map],
ai_mode_result = null, enrichment_log = log cũ + đúng một dòng {source "category_move", from, to, approved_by "capu", approved_on, changes có categories và ai_mode_result null};
verification_status giữ nguyên; bản ghi mới đọc được bằng schema Vendor. Mục "pending", "reject" hoặc approved_by khác "capu" không làm gì."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os, sys
from lib239 import build, in_pool_singles, wrong, moves, decisions, approve, snapshot, BUDGET, Fail, run


def main():
    st = {}

    def prep(fx):
        a, b, c, d = in_pool_singles(fx, "invitation", 4)
        st.update(a=a, b=b, c=c, d=d)
        for x in (a, b, c, d):
            wrong(fx, "invitation", x, "Nên chuyển sang nhóm chụp ảnh.")
    fx = build(prep)
    try:
        s0 = snapshot(fx)
        orig = next(v for v in s0["invitation"] if v["id"] == st["a"])
        dec = decisions(fx, [approve(st["a"], "invitation", "photography"), approve(st["b"], "invitation", "photography", decision="pending"),
                             approve(st["c"], "invitation", "photography", decision="reject"), approve(st["d"], "invitation", "photography", by="chief")])
        code, out, err = moves(fx, "apply", "--decisions", dec, "--state", "HCMC", "--output-dir", "output")
        if code != 0:
            raise Fail(f"apply thoát {code}: {(err or out)[-200:]}")
        s1 = snapshot(fx)
        if any(v["id"] == st["a"] for v in s1["invitation"]):
            raise Fail("bản ghi vẫn còn ở invitation")
        got = [v for v in s1["photography"] if v["id"] == st["a"]]
        if len(got) != 1:
            raise Fail(f"{len(got)} bản ghi {st['a']} ở photography (cần 1)")
        g = got[0]
        exp = dict(orig, categories=[BUDGET["photography"]], ai_mode_result=None)
        log = g.get("enrichment_log") or []
        for k in set(exp) | set(g):
            if k == "enrichment_log":
                continue
            if g.get(k, "<vắng>") != exp.get(k, "<vắng>"):
                raise Fail(f"trường {k}: {g.get(k, '<vắng>')!r} khác {exp.get(k, '<vắng>')!r}")
        if log[:-1] != (orig.get("enrichment_log") or []) or len(log) != len(orig.get("enrichment_log") or []) + 1:
            raise Fail("enrichment_log không phải log cũ + đúng một dòng")
        L = log[-1]
        if not (L.get("source") == "category_move" and L.get("from") == "invitation" and L.get("to") == "photography" and L.get("approved_by") == "capu"
                and L.get("approved_on") == "2026-11-29" and (L.get("changes") or {}).get("categories") == ["photography"]
                and "ai_mode_result" in (L.get("changes") or {}) and L["changes"]["ai_mode_result"] is None):
            raise Fail(f"dòng log chuyển sai: {L}")
        for k in ("b", "c", "d"):
            if not any(v["id"] == st[k] for v in s1["invitation"]) or any(v["id"] == st[k] for v in s1["photography"]):
                raise Fail(f"mục không được duyệt ({k}) vẫn bị chuyển")
        sys.path.insert(0, os.path.join(fx.tohong, "tools", "scraper"))
        from schema import Vendor
        Vendor.model_validate(g)
        return "chuyển đúng: id, trường, categories, cờ null, một dòng log; mục chưa duyệt không đổi"
    finally:
        fx.close()


run(main)
