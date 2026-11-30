"""T-259 đối kháng 02 (tầng 3), chạy đầu-cuối find_place_ids.py với Google giả (khung eval/T-254/lib254.py) trên 19 cặp địa chỉ PHÁ của adv_ref254.PAIRS
(cặp có địa chỉ tra không rút được, vốn không là ứng viên theo luật cũ, được đổi: địa chỉ phá thành địa chỉ Google, địa chỉ tra là FIX_Q)
(thay 19 ca của lib254, cùng tên vendor giả, cùng thư mục wedding_attire). Đo:
  (a) mỗi vendor đúng một dòng T241_NO_MATCH/T241_MATCHED vật lý, 12 khoá mới ở cuối, giá trị = bản độc lập của spec (adv_ref254.diag) với địa chỉ tra là địa chỉ gốc;
  (b) không chép địa chỉ Google: nguyên văn, dạng bỏ dấu, từng đoạn (không có trong địa chỉ tra), và không chuỗi con >= 12 ký tự có dấu cách của dạng bỏ dấu
      (ngoài dòng T241_CANDIDATE); không ký tự xuống dòng lạ (mọi dòng stdout bắt đầu bằng thẻ);
  (c) so với code baseline 2240b26 trên dữ liệu y hệt: mã thoát, stderr, stdout cũ (bỏ khoá mới), request Google, vendors.json không đổi.
Chạy: TOHONG_REPO=<clone nhánh> TOHONG_BACK_REPO=<back> python3 -I eval/T-259/adv-02-dau-cuoi-dia-chi-pha.py"""
import os as _o, sys as _s
_s.dont_write_bytecode = True
HERE = _o.path.dirname(_o.path.abspath(__file__))
_s.path.insert(0, _o.path.join(_o.path.dirname(HERE), "T-254"))
_s.path.insert(1, HERE)
import json, re, unicodedata
import lib254
from lib254 import _c, outcome_lines, kv, find, lines, baseline_tree, find_in, norm_stdout, source_text, NEW_KEYS, Fail, run
from adv_ref254 import PAIRS, text, diag, load_std

NAMES = [c["name"] for c in lib254.CASES]
_A0, _ = load_std(_o.environ.get("TOHONG_REPO", "."))
FIX_Q = "1 Lê Lợi, Phường Bến Nghé, Quận 1, TP.HCM"   # địa chỉ tra không rút được thì vendor không là ứng viên (luật cũ): đưa dạng phá sang phía Google


def _pair(q, g):
    q, g = text(q), text(g)
    return (q, g) if _A0.parse_address(q) else (FIX_Q, q)


lib254.CASES[:] = [_c(code, NAMES[i], *_pair(q, g), None, None, None, None, gd="0") for i, (code, q, g) in enumerate(PAIRS)]


def fold(s):
    s = unicodedata.normalize("NFD", s.replace("đ", "d").replace("Đ", "D"))
    return re.sub(r"\s+", " ", "".join(ch for ch in s if unicodedata.category(ch) != "Mn").lower())


def main():
    A, _ = load_std(_o.environ["TOHONG_REPO"])
    fx, by = lib254.start()
    try:
        bad = []
        base = baseline_tree(fx)
        c1, o1, e1, r1 = find_in(fx, base, "--limit", "1000")
        c2, o2, e2, r2 = find_in(fx, fx.tohong, "--limit", "1000")
        # (c) không đổi so với baseline
        if c1 != c2: bad.append(f"mã thoát {c2} (đối chứng {c1}); stderr {e2[-200:]!r}")
        if e1.strip() != e2.strip(): bad.append(f"stderr đổi: {e2.strip()[-200:]!r}")
        a, b = norm_stdout(o1, by), norm_stdout(o2, by)
        if a != b:
            d = next(((x, y) for x, y in zip(a, b) if x != y), (len(a), len(b)))
            bad.append(f"stdout cũ đổi: {d!r}"[:300])
        if r1 != r2: bad.append(f"request đổi ({len(r2)} vs đối chứng {len(r1)})")
        if source_text(base) != source_text(fx.tohong): bad.append("vendors.json khác đối chứng")
        # (a) một dòng, giá trị đúng spec
        res = outcome_lines(o2)
        phys = o2.splitlines()
        stray = [l for l in phys if l and not re.match(r"(T241_|BUDGET_STOP|DRY RUN)", l)]
        if stray: bad.append(f"dòng lạ: {stray[0][:80]!r}")
        for vid, c in by.items():
            hits = [l for l in phys if re.match(r"T241_(NO_MATCH|MATCHED) ", l) and f" {vid} " in l + " "]
            if len(hits) != 1:
                bad.append(f"{c['code']}: {len(hits)} dòng kết quả"); continue
            toks = res[vid]
            if toks[0] == "T241_NO_MATCH" and toks[1] in ("no_result",) or toks[1].startswith("details_http_"):
                continue
            new = [t for t in toks if t.split("=", 1)[0] in NEW_KEYS]
            if toks[-12:] != new or len(new) != 12:
                bad.append(f"{c['code']}: 12 khoá mới không ở cuối dòng"); continue
            want = diag(A, c["qaddr"], c["gaddr"])
            if new != want:
                bad.append(f"{c['code']}: {[(x, y) for x, y in zip(new, want) if x != y][:3]}")
        # (b) không chép địa chỉ Google
        txt = "\n".join(l for l in phys if not l.startswith("T241_CANDIDATE ")) + "\n" + e2
        low = fold(txt)
        for vid, c in by.items():
            g = c["gaddr"]
            if not g:
                continue
            if g in txt or fold(g) in low: bad.append(f"{c['code']}: chép cả địa chỉ Google")
            fq = fold(c["qaddr"] or "")
            for seg in (x.strip() for x in g.split(",")):
                if seg and fold(seg) not in fq and (seg in txt or fold(seg) in low):
                    bad.append(f"{c['code']}: chép đoạn {seg!r}")
            fg = fold(g)
            for i in range(len(fg) - 11):
                sub = fg[i:i + 12]
                if " " in sub.strip() and sub not in fq and sub in low:
                    bad.append(f"{c['code']}: chép chuỗi con {sub!r}"); break
        if bad:
            raise Fail("; ".join(bad)[:1500])
        return f"{len(by)} cặp địa chỉ phá đầu-cuối: một dòng/vendor, giá trị đúng bản độc lập của spec, không chép địa chỉ Google, y hệt baseline (stdout cũ, {len(r1)} request, dữ liệu)"
    finally:
        fx.close()


run(main)
