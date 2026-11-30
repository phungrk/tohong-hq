"""T-259 đối kháng 01 (tầng 3): so `addr_diag_text` của code PR với một bản hiện thực ĐỘC LẬP của spec T-254 v2 mục 3-4 (adv_ref254.py) trên bộ địa chỉ phá:
số điện thoại / URL dính đoạn cuối, dash dài, '/', ngoặc, số nhà 309B, 12/3A, 137/027A, 'Số', 'Lô', 'Tầng', địa chỉ chỉ có tỉnh, formattedAddress rỗng / chỉ 'Việt Nam' / None,
NFD vs NFC, xuống dòng và U+2028 trong địa chỉ Google, dấu phẩy trong tên đường, 'TX.', phường đứng cuối, số 0, dải số nhà có cách.
Cũng đo: mọi giá trị đúng dạng (`-` hoặc [a-z0-9_/|]+), không có ký tự xuống dòng; address_match chuẩn đúng <=> house, street vắng trong addr_diff; NFD và NFC cho cùng kết quả.
Chạy: TOHONG_REPO=<clone nhánh> python3 -I eval/T-259/adv-01-doi-chieu-ban-doc-lap.py"""
import os, re, sys, unicodedata
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from adv_ref254 import load_std, diag, PAIRS, text  # noqa: E402

FMT = re.compile(r"-|[a-z0-9_/|]+")


def main():
    repo = os.environ.get("TOHONG_REPO")
    if not repo:
        print("ERROR: thiếu TOHONG_REPO"); return 2
    A, P = load_std(repo)
    if not hasattr(P, "addr_diag_text"):
        print("FAIL: place_match không có addr_diag_text"); return 1
    bad = []
    for code, q, g in PAIRS:
        q, g = text(q), text(g)
        got = P.addr_diag_text(q, g)
        if any(ch in got for ch in "\n\r  \x85\x0b\x0c"):
            bad.append(f"{code}: ký tự xuống dòng trong giá trị")
        toks = got.split(" ")
        want = diag(A, q, g)
        if toks != want:
            dif = [(x, y) for x, y in zip(toks, want) if x != y]
            bad.append(f"{code}: lệch spec {dif[:3]}")
        kv = dict(t.split("=", 1) for t in toks if "=" in t)
        for k, v in kv.items():
            if k in ("g_digit", "addr_diff"):
                continue
            if not FMT.fullmatch(v):
                bad.append(f"{code}: {k}={v!r} sai dạng")
        am = A.address_match(q, g)
        d = kv.get("addr_diff", "").split(",")
        if am != ("house" not in d and "street" not in d):
            bad.append(f"{code}: addr_diff {kv.get('addr_diff')} trái address_match={int(am)}")
        nq, ng = (unicodedata.normalize("NFD", x) if x else x for x in (q, g))
        cq, cg = (unicodedata.normalize("NFC", x) if x else x for x in (q, g))
        if P.addr_diag_text(nq, ng) != P.addr_diag_text(cq, cg):
            bad.append(f"{code}: NFD khác NFC")
    if P.addr_diag_text(None, None) != " ".join(diag(A, None, None)):
        bad.append("None/None lệch spec")
    if bad:
        print("FAIL: " + "; ".join(bad)[:1500]); return 1
    print(f"PASS: {len(PAIRS)} cặp địa chỉ phá + None: khớp bản độc lập của spec, đúng dạng, không xuống dòng, NFD=NFC, addr_diff nhất quán address_match")
    return 0


try:
    sys.exit(main())
except SystemExit:
    raise
except Exception as e:  # code PR ném lỗi trên input phá = đỏ, không phải ERROR của eval
    print(f"FAIL: ngoại lệ {type(e).__name__}: {e}"[:600]); sys.exit(1)
