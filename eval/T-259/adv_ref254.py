"""Khung chung eval đối kháng T-259 (không phải eval): bản hiện thực ĐỘC LẬP của spec T-254 v2 mục 3-4 (viết từ chữ của spec, không chép code PR),
cùng bộ địa chỉ phá. Hàm chuẩn (_fold, parse_address, province_key, HCM_NAMES) lấy từ enrichment/address_match.py của TOHONG_REPO, đúng như spec cho phép."""
import os, re, sys

sys.dont_write_bytecode = True


def load_std(repo):
    sys.path.insert(0, os.path.join(repo, "tools", "scraper"))
    import enrichment.address_match as A  # noqa: E402
    import enrichment.place_match as P  # noqa: E402
    return A, P


NAME = r"(\S.*)"
WARD = [re.compile(r"^(?:phuong|xa|thi tran) " + NAME + "$"), re.compile(r"^[px]\.? ?([0-9]+)$"), re.compile(r"^[px](?:\. ?| +)" + NAME + "$")]
DIST_A = [re.compile(r"^(?:quan|huyen|thi xa) " + NAME + "$"), re.compile(r"^[qh]\.? ?([0-9]+)$"), re.compile(r"^(?:q|h|tx)(?:\. ?| +)" + NAME + "$")]
DIST_B = [re.compile(r"^(?:thanh pho|tp)(?:\. ?| +)" + NAME + "$")]


def _m(seg, pats):
    for p in pats:
        m = p.match(seg)
        if m:
            return m.group(1)
    return None


def name_value(s):
    v = re.sub(r"[^a-z0-9]+", "_", s).strip("_")
    if v and re.fullmatch(r"[0-9]+", v):
        v = v.lstrip("0") or "0"
    return v or "-"


def segments(A, addr):
    segs = [x.strip() for x in A._fold(addr).split(",") if x.strip()]
    if segs and re.sub(r"[^a-z]", "", segs[-1]) in ("vietnam", "vn"):
        segs = segs[:-1]
    return segs


def norm(A, addr):
    o = dict(house="-", street="-", ward="-", district="-", province="-")
    p = A.parse_address(addr)
    if p:
        o["house"], o["street"] = "|".join(sorted(p[0])), p[1]
    s = segments(A, addr); n = len(s); prov = None
    if n >= 2 and _m(s[-1], WARD) is None and _m(s[-1], DIST_A) is None:
        prov = n - 1
        k = A.province_key(addr)
        o["province"] = "hochiminh" if k in A.HCM_NAMES else (k or "-")
    di = None
    for i in range(1, n):
        if i != prov and (_m(s[i], DIST_A) is not None or _m(s[i], DIST_B) is not None):
            di = i; o["district"] = name_value(_m(s[i], DIST_A) if _m(s[i], DIST_A) is not None else _m(s[i], DIST_B)); break
    wi = None
    for i in range(1, n):
        if i != prov and _m(s[i], WARD) is not None:
            wi = i; o["ward"] = name_value(_m(s[i], WARD)); break
    if wi is None:
        c = di - 1 if di is not None else (prov - 1 if prov is not None else None)
        if c is not None and c >= 1 and not s[c][:1].isdigit() and all(_m(s[c], P) is None for P in (WARD, DIST_A, DIST_B)):
            o["ward"] = name_value(s[c])
    return o


def diag(A, q, g):
    a, b = norm(A, q), norm(A, g)
    gs = segments(A, g)
    gd = "1" if gs and re.search(r"[0-9]", gs[0]) else "0"
    pq, pg = A.parse_address(q), A.parse_address(g)
    diff = []
    if not (pq and pg and pq[0] & pg[0]): diff.append("house")
    if not (pq and pg and pq[1] == pg[1]): diff.append("street")
    diff += [k for k in ("ward", "district", "province") if a[k] != b[k]]
    K = ("house", "street", "ward", "district", "province")
    return [f"q_{k}={a[k]}" for k in K] + [f"g_{k}={b[k]}" for k in K] + [f"g_digit={gd}", "addr_diff=" + (",".join(diff) or "none")]


HN = "Thành phố Hồ Chí Minh"
# (mã, địa chỉ tra, địa chỉ Google) — các dạng phá theo yêu cầu Code Gate T-259
PAIRS = [
    ("phone_tail", "309B Lê Văn Sỹ, Phường 13, Quận 3, TP.HCM - 0909 123 456", f"309B Lê Văn Sỹ, Phường Nhiêu Lộc, {HN}"),
    ("url_tail", "12/3A Trần Hưng Đạo, P.7, Q.5, TP.HCM www.abc.vn", f"12/3A Trần Hưng Đạo, Phường 7, {HN}"),
    ("lo_kdc", "Lô A1, KDC Him Lam, Phường Tân Hưng, Quận 7, TP.HCM", f"Lô A1 Khu dân cư Him Lam, Phường Tân Hưng, {HN}"),
    ("tang_toa", "Tầng 3, 12 Lê Lợi, Phường Bến Nghé, Quận 1, TP.HCM", f"Tầng 3 Vincom Center, 12 Lê Lợi, Phường Sài Gòn, {HN}, Việt Nam"),
    ("province_only", "Thành phố Hồ Chí Minh", "Hồ Chí Minh, Việt Nam"),
    ("dashes_slash", "45 Lê Văn Việt – Phường Hiệp Phú — Quận 9 / TP.HCM", f"45 Lê Văn Việt (gần chợ Tăng Nhơn Phú), Phường Tăng Nhơn Phú, {HN}"),
    ("paren_ward", "12 Nguyễn Huệ, Phường (cũ) Bến Nghé, Quận 1, TP.HCM", "12 Nguyễn Huệ, Phường Sài Gòn (Bến Nghé cũ), Hồ Chí Minh 700000, Việt Nam"),
    ("nfd_vs_nfc", "NFD:45 Lê Văn Việt, Phường Hiệp Phú, Quận 9, " + HN, "45 Lê Văn Việt, Phường Tăng Nhơn Phú, " + HN),
    ("nfc_vs_nfd", "7 Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, " + HN, "NFD:7 Nguyễn Thị Minh Khai, Bến Thành, Hồ Chí Minh"),
    ("newline_g", "64 Pasteur, Phường Bến Nghé, Quận 1, " + HN, "64 Pasteur,\nPhường Sài Gòn,\r\nThành phố Hồ Chí Minh"),
    ("g_empty", "9 Pasteur, Phường Bến Nghé, Quận 1, " + HN, ""),
    ("g_vietnam_only", "9 Pasteur, Phường Bến Nghé, Quận 1, " + HN, "Việt Nam"),
    ("comma_in_street", "100 Đường 3 Tháng 2, P.12, Q.10, TP.HCM", f"100 Đường 3, Tháng 2, Phường Hòa Hưng, {HN}"),
    ("so_prefix_hem", "Số 137/027A Nguyễn Trãi, Phường 2, Quận 5, TP.HCM", f"137/27A Nguyễn Trãi, Phường Chợ Quán, {HN}"),
    ("tp_district_tail", "15 Đại lộ Bình Dương, P. Phú Hòa, TP. Thủ Dầu Một", "15 Đại lộ Bình Dương, Phú Lợi, Thủ Dầu Một, Bình Dương, Việt Nam"),
    ("ward_last", "21 Lê Thánh Tôn, Quận 1, Phường Bến Nghé", f"21 Lê Thánh Tôn, Phường Sài Gòn, {HN}"),
    ("tx_district", "5 Trần Hưng Đạo, X. Tân Đông Hiệp, TX. Dĩ An, Bình Dương", f"5 Trần Hưng Đạo, Phường Tân Đông Hiệp, {HN}"),
    ("zeros", "12 Nguyễn Huệ, Phường 00, Quận 000, TP.HCM", "12 Nguyễn Huệ, P.007, Hồ Chí Minh"),
    ("hyphen_house", "12 - 14 Lê Lợi, Phường Bến Nghé, Quận 1, TP.HCM", f"12-14A Lê Lợi, Bến Nghé, Quận 1, {HN}"),
]


def text(s):
    import unicodedata
    if s is not None and s.startswith("NFD:"):
        return unicodedata.normalize("NFD", s[4:])
    return s
