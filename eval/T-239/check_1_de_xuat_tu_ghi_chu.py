"""T-239 tiêu chí 1: `python3 category_moves.py propose` (tools/scraper) in JSON {"schema_version": 1, "moves": [...]}: đúng một mục cho mỗi bản ghi nguồn
mang ai_mode_result == "wrong_category" (không mục nào cho bản ghi khác), mỗi mục có id, name, from (thư mục hiện tại), to, quote, confidence, reason, decision="pending".
Đề xuất chỉ từ câu tường minh "chuyển sang ..." / "nên thuộc ..." trong verification_notes hoặc changes.verification_notes của dòng google_ai_mode; không đoán:
không có câu như vậy, hoặc câu không nêu được đúng một hạng mục (theo bảng từ trong spec), hoặc nêu đúng thư mục hiện tại -> to=null, confidence=null, reason không rỗng.
confidence "thấp" khi mệnh đề có "hoặc", "nếu" hoặc "có thể"; còn lại "cao". quote chứa câu căn cứ."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json
from lib239 import build, single_ids, wrong, flag, moves, Fail, run

CASES = [("Là nhà hàng tiệc cưới. Nên chuyển sang nhóm venue; không đặt verified.", None, "venue", "cao", "chuyển sang nhóm venue"),
         ("Studio ảnh. Nên chuyển sang photography hoặc loại.", None, "photography", "thấp", "chuyển sang photography"),
         ("cần người duyệt chuyển sang nhóm makeup (nếu đúng đơn vị) hoặc gỡ khỏi nhóm thiệp/quà.", None, "makeup", "thấp", "chuyển sang nhóm makeup"),
         ("Là phòng khám nha khoa, không phải dịch vụ cưới. Không gán liên hệ.", None, None, None, None),
         ("Cơ sở đã chuyển sang Lô O, KDC Phú Mỹ; sai nhóm dịch vụ.", None, None, None, None),
         ("Bán hoa cầm tay. Nên chuyển sang hạng mục hoa (flower); không đặt verified.", None, "flower", "cao", "chuyển sang hạng mục hoa"),
         ("Sai nhóm.", "Google AI Mode: cho thuê váy cưới, nên thuộc wedding_attire; không verified.", "wedding_attire", "cao", "nên thuộc wedding_attire"),
         ("Nên chuyển sang nhóm thiệp cưới.", None, None, None, None),
         ("Nên chuyển sang nhóm decor.", None, None, None, None)]


def main():
    st = {}

    def prep(fx):
        ids = single_ids(fx, "invitation", len(CASES) + 1)
        st["ids"] = ids
        for vid, (note, lognote, *_r) in zip(ids, CASES):
            wrong(fx, "invitation", vid, note, lognote)
        flag(fx, "invitation", ids[-1], "found")
        from lib239 import edit, rec
        edit(fx, "invitation", lambda vs: rec(vs, ids[-1]).__setitem__("verification_notes", "Nên chuyển sang nhóm venue."))
    fx = build(prep)
    try:
        n_wrong = sum(1 for f in fx.source_files() for v in (lambda d: d["vendors"] if isinstance(d, dict) else d)(json.load(open(f, encoding="utf-8")))
                      if v.get("ai_mode_result") == "wrong_category")
        code, out, err = moves(fx, "propose", "--state", "HCMC", "--output-dir", "output")
        if code != 0:
            raise Fail(f"propose thoát {code}: {(err or out)[-200:]}")
        try:
            doc = json.loads(out)
        except ValueError:
            raise Fail("propose không in JSON: " + out[:200])
        ms = doc.get("moves") or []
        if doc.get("schema_version") != 1 or len(ms) != n_wrong:
            raise Fail(f"schema_version={doc.get('schema_version')}, {len(ms)} mục, cần {n_wrong} (số bản ghi wrong_category)")
        keys = {"id", "name", "from", "to", "quote", "confidence", "reason", "decision"}
        if any(not keys <= set(m) or m["decision"] != "pending" for m in ms):
            raise Fail("có mục thiếu khoá hoặc decision khác pending")
        by = {(m["id"], m["from"]): m for m in ms}
        if (st["ids"][-1], "invitation") in by:
            raise Fail("bản ghi không mang wrong_category vẫn có mục đề xuất")
        bad = []
        for vid, (note, _l, to, conf, q) in zip(st["ids"], CASES):
            m = by.get((vid, "invitation"))
            if not m:
                bad.append(f"thiếu mục cho {vid}"); continue
            if m["to"] != to or m["confidence"] != conf:
                bad.append(f"{note[:40]!r}: to={m['to']!r} conf={m['confidence']!r}, cần {to!r}/{conf!r}")
            elif to and (not isinstance(m["quote"], str) or q not in m["quote"]):
                bad.append(f"{note[:40]!r}: quote {m['quote']!r} không chứa {q!r}")
            elif not to and not (isinstance(m["reason"], str) and m["reason"].strip()):
                bad.append(f"{note[:40]!r}: to=null mà reason rỗng")
        if bad:
            raise Fail("; ".join(bad))
        return f"{len(ms)} mục; {len(CASES)} ca đề xuất/để trống đúng"
    finally:
        fx.close()


run(main)
