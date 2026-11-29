"""Khung chung eval T-239 (không phải eval). Dùng lại eval/T-232/lib232.py (-> T-230/lib230.py -> eval/lib/regen_fixture.py): bản sao tạm tohong (+ back), chặn mạng.
Công cụ được kiểm: tools/scraper/category_moves.py (propose | apply --decisions F | revert --id ID --from CAT), chạy ở tools/scraper."""
import json, os, subprocess, sys
sys.dont_write_bytecode = True
_here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(_here), "T-232"))
from lib232 import build, counts, report, Fail, run, R, single_ids, multi_ids, edit, rec, ai_log, flag, tool, violations, files_by_cat  # noqa: E402,F401

BUDGET = {"photography": "photography", "venue": "venue", "makeup": "makeup", "ceremony": "ceremony", "wedding_ring": "jewelry",
          "wedding_car": "transport", "wedding_attire": "attire", "flower": "decor", "wedding_interior": "decor", "invitation": "stationery",
          "wedding_gift": "stationery", "honeymoon": "honeymoon", "wedding_planner": "wedding_planner", "other": "other"}


def moves(fx, *args):
    sc = os.path.join(fx.tohong, "tools", "scraper")
    if not os.path.isfile(os.path.join(sc, "category_moves.py")):
        raise Fail("không có tools/scraper/category_moves.py")
    p = subprocess.run([sys.executable, "category_moves.py", *args], cwd=sc, env=fx.env, capture_output=True, text=True, timeout=300)
    return p.returncode, p.stdout, p.stderr


def wrong(fx, cat, vid, note, log_note=None):
    """Đặt cờ wrong_category (kèm dòng log google_ai_mode khớp, để không vi phạm no_log) và ghi chú."""
    flag(fx, cat, vid, "wrong_category")
    def fn(vs):
        v = rec(vs, vid); v["verification_notes"] = note
        if log_note is not None:
            v["enrichment_log"][-1]["changes"]["verification_notes"] = log_note
    edit(fx, cat, fn)


def decisions(fx, entries, name="decisions.json"):
    p = os.path.join(fx.tmp, name)
    json.dump({"schema_version": 1, "moves": entries}, open(p, "w"), ensure_ascii=False)
    return p


def approve(vid, frm, to, by="capu", decision="approve", day="2026-11-29"):
    return {"id": vid, "from": frm, "to": to, "decision": decision, "approved_by": by, "approved_on": day}


def snapshot(fx):
    """{hạng mục: [bản ghi]} của mọi vendors.json (giữ thứ tự)."""
    out = {}
    for f in fx.source_files():
        d = json.load(open(f, encoding="utf-8"))
        out[f.replace("\\", "/").split("/")[-2]] = d["vendors"] if isinstance(d, dict) else d
    return out


def raw_bytes(fx):
    return {f: open(f, "rb").read() for f in fx.source_files()}


def in_pool_singles(fx, cat, n):
    pool = fx.pool()
    ids = [i for i in single_ids(fx, cat, 80) if i in pool][:n]
    if len(ids) < n:
        raise Fail(f"không đủ {n} vendor một bản ghi trong pool ở {cat}")
    return ids
