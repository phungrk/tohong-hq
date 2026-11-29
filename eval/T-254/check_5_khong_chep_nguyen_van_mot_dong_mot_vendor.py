"""T-254 tiêu chí 5: log (stdout + stderr) KHÔNG chép nguyên văn địa chỉ Google, và mỗi vendor đúng MỘT dòng kết quả để grep được.
(a) formattedAddress của Google (13 ca) không xuất hiện nguyên văn; dạng bỏ dấu viết thường của nó cũng không xuất hiện; từng đoạn (ngăn bằng dấu phẩy) của địa chỉ Google (xét ngoài các dòng T241_CANDIDATE, vì các dòng đó in địa chỉ tra, tức địa chỉ gốc)
    mà địa chỉ tra không có, cả dạng có dấu lẫn dạng bỏ dấu viết thường, cũng không xuất hiện (chỉ dạng chuẩn hoá có dấu gạch dưới mới được ghi);
(b) mỗi id vendor có đúng một dòng T241_NO_MATCH hoặc T241_MATCHED; mỗi dòng đó là một dòng vật lý bắt đầu bằng thẻ (không dòng nối tiếp), `grep "<id>"` trên nhãn kết quả ra một dòng;
(c) --dry-run: 0 request Google, không dòng nào mang khoá mới (dry-run không có địa chỉ Google), T241_CANDIDATE như cũ."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import re, unicodedata
from lib254 import start, find, reqs, lines, NEW_KEYS, Fail, run


def fold(s):
    s = unicodedata.normalize("NFD", s.replace("đ", "d").replace("Đ", "D"))
    return "".join(ch for ch in s if unicodedata.category(ch) != "Mn").lower()


def main():
    fx, by = start()
    try:
        bad = []
        code, out, err = find(fx, "--dry-run", "--limit", "1000")
        if reqs(fx): bad.append(f"dry-run gửi {len(reqs(fx))} request")
        if any(k + "=" in out for k in NEW_KEYS): bad.append("dry-run mang khoá mới")
        if len(lines(out, "T241_CANDIDATE")) != len(by): bad.append(f"dry-run {len(lines(out, 'T241_CANDIDATE'))} ứng viên")
        code, out, err = find(fx, "--limit", "1000")
        txt = "\n".join(l for l in out.splitlines() if not l.startswith("T241_CANDIDATE ")) + "\n" + err; low = txt.lower()   # dòng ứng viên in địa chỉ tra (địa chỉ gốc), không phải địa chỉ Google
        for vid, c in by.items():
            g = c["gaddr"]
            if not g:
                continue
            if g in txt: bad.append(f"{c['code']}: chép nguyên văn địa chỉ Google")
            if fold(g) in low: bad.append(f"{c['code']}: chép dạng bỏ dấu của cả địa chỉ Google")
            for seg in (x.strip() for x in g.split(",")):
                if seg and seg not in c["qaddr"] and (seg in txt or fold(seg) in low):
                    bad.append(f"{c['code']}: chép đoạn địa chỉ Google {seg!r}")
        phys = out.splitlines()
        for vid, c in by.items():
            hits = [l for l in phys if re.match(r"T241_(NO_MATCH|MATCHED) ", l) and f" {vid} " in l + " "]
            if len(hits) != 1: bad.append(f"{c['code']}: {len(hits)} dòng kết quả")
            elif any(k not in hits[0] for k in ("q_house=", "addr_diff=")): bad.append(f"{c['code']}: dòng kết quả thiếu trường mới ở CÙNG dòng")
        stray = [l for l in phys if l and not re.match(r"(T241_|BUDGET_STOP|DRY RUN)", l)]
        if stray: bad.append(f"dòng lạ không bắt đầu bằng thẻ: {stray[0][:80]!r}")
        if bad:
            raise Fail("; ".join(bad)[:900])
        return f"{len(by)} ca: không chép nguyên văn/đoạn địa chỉ Google, mỗi vendor một dòng có đủ trường mới, dry-run 0 request"
    finally:
        fx.close()


run(main)
