"""T-239 tiêu chí 3: vendor đã có bản ghi ở hạng mục đích: apply KHÔNG tạo bản ghi thứ hai. Bản ghi nguồn (from) bị bỏ, bản ghi có sẵn ở to giữ mọi trường
trừ enrichment_log được thêm đúng một dòng source "category_move" (from, to, approved_by "capu"); tổng số bản ghi của id giảm đúng 1."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from lib239 import build, multi_ids, wrong, moves, decisions, approve, snapshot, Fail, run


def main():
    st = {}

    def prep(fx):
        (vid, cats), = multi_ids(fx, 1)
        st.update(vid=vid, src=cats[0], dst=cats[1])
        wrong(fx, cats[0], vid, f"Nên chuyển sang nhóm {cats[1]}.")
    fx = build(prep)
    try:
        s0 = snapshot(fx); vid, src, dst = st["vid"], st["src"], st["dst"]
        n0 = sum(1 for c in s0.values() for v in c if v["id"] == vid)
        old = next(v for v in s0[dst] if v["id"] == vid)
        code, out, err = moves(fx, "apply", "--decisions", decisions(fx, [approve(vid, src, dst)]), "--state", "HCMC", "--output-dir", "output")
        if code != 0:
            raise Fail(f"apply thoát {code}: {(err or out)[-200:]}")
        s1 = snapshot(fx)
        n1 = sum(1 for c in s1.values() for v in c if v["id"] == vid)
        here = [v for v in s1[dst] if v["id"] == vid]
        if n1 != n0 - 1 or len(here) != 1 or any(v["id"] == vid for v in s1[src]):
            raise Fail(f"số bản ghi {n0}->{n1}, ở đích {len(here)}, còn ở nguồn {any(v['id'] == vid for v in s1[src])}")
        h = here[0]
        if {k: v for k, v in h.items() if k != "enrichment_log"} != {k: v for k, v in old.items() if k != "enrichment_log"}:
            raise Fail("bản ghi có sẵn ở đích bị đổi trường ngoài enrichment_log")
        lo, ln = old.get("enrichment_log") or [], h.get("enrichment_log") or []
        if ln[:-1] != lo or len(ln) != len(lo) + 1 or ln[-1].get("source") != "category_move" or ln[-1].get("from") != src or ln[-1].get("to") != dst:
            raise Fail("đích không có đúng một dòng category_move thêm vào")
        return f"{vid}: {src} -> {dst} gộp vào bản ghi có sẵn, không trùng"
    finally:
        fx.close()


run(main)
