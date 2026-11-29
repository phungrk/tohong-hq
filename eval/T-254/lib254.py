"""Khung chung eval T-254 (không phải eval). Dựa trên eval/T-252/lib252.py (Google giả: Place Details chỉ trả trường có trong field mask).
19 ca giả, mọi ca ở thư mục wedding_attire, địa chỉ viết tay theo kiểu cũ / mới sau sáp nhập 2025. Không gọi Google thật.
`CASES` ghi cả kỳ vọng của trường chuẩn hoá (theo spec T-254) lẫn kết quả gán mong đợi."""
import json, os, re, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "T-252"))
import lib252 as M  # noqa: E402
import lib241 as L1  # noqa: E402
from lib252 import Fail, build, by_folder, setup, others_off, drop_audit, det, set_fake, records, reqs, run, run_inv, find, lines, POI  # noqa: E402,F401

PRIMARY, TYPES = "clothing_store", ["clothing_store", "store"] + POI
NEW_KEYS = ["q_house", "q_street", "q_ward", "q_district", "q_province", "g_house", "g_street", "g_ward", "g_district", "g_province", "g_digit", "addr_diff"]
OLD_KEYS = ["raw", "core", "contain", "in_province", "digits", "digits_full", "address_match", "street_suffix", "parse_q", "parse_g", "status", "reviews"]
HN = "Thành phố Hồ Chí Minh"


def _c(code, name, src, gaddr, q, g, diff, outcome, flag="found", note="Google AI Mode: khớp.", status="OPERATIONAL", reviews=30, qaddr=None, gd=None):
    """q, g: (số nhà, tên đường, phường, quận/huyện, tỉnh) kỳ vọng; diff: danh sách lệch kỳ vọng ('none' nếu rỗng);
    g_digit kỳ vọng gd (mặc định 1 khi g có số nhà, 0 khi không; ca đặc biệt truyền tay);
    outcome: 'MATCHED exact' | 'NO_MATCH <lý do>'; qaddr: địa chỉ tra (mặc định là src; cờ address_mismatch: địa chỉ sau "nay ở")."""
    return dict(gd=gd or ("1" if g[0] != "-" else "0"), qaddr=qaddr or src, code=code, name=name, src=src, gaddr=gaddr, q=q, g=g, diff=diff, outcome=outcome, flag=flag, note=note, status=status, reviews=reviews)


CASES = [
    # cặp cũ / mới sau sáp nhập 2025: bỏ cấp quận, đổi tên phường
    _c("merge_ward", "Hoàng Lan Bridal", f"45 Lê Văn Việt, Phường Hiệp Phú, Quận 9, {HN}", f"45 Lê Văn Việt, Phường Tăng Nhơn Phú, {HN}",
       ("45", "levanviet", "hiep_phu", "9", "hochiminh"), ("45", "levanviet", "tang_nhon_phu", "-", "hochiminh"), "ward,district", "MATCHED exact"),
    # cặp cũ / mới: Bình Dương cũ nhập TP.HCM
    _c("merge_province", "Kim Ngân Bridal", "88 Đại lộ Bình Dương, Phường Phú Hòa, Thành phố Thủ Dầu Một, Tỉnh Bình Dương", f"88 Đại lộ Bình Dương, Phường Phú Lợi, {HN}",
       ("88", "binhduong", "phu_hoa", "thu_dau_mot", "binhduong"), ("88", "binhduong", "phu_loi", "-", "hochiminh"), "ward,district,province", "MATCHED exact"),
    # viết tắt P.4, Q.5, TP.HCM; số nhà lệch
    _c("abbr_old", "Thanh Hà Bridal", "56 Nguyễn Văn Cừ, P.4, Q.5, TP.HCM", f"58 Nguyễn Văn Cừ, Phường Chợ Quán, {HN}",
       ("56", "nguyenvancu", "4", "5", "hochiminh"), ("58", "nguyenvancu", "cho_quan", "-", "hochiminh"), "house,ward,district", "NO_MATCH address"),
    # đổi tên đường; có Thành phố Thủ Đức ở giữa
    _c("street_renamed", "Ánh Nguyệt Bridal", f"10 Đường Nguyễn Thị Nhung, Phường Hiệp Bình Chánh, Thành phố Thủ Đức, {HN}", f"10 Đường Số 38, Phường Hiệp Bình, {HN}",
       ("10", "nguyenthinhung", "hiep_binh_chanh", "thu_duc", "hochiminh"), ("10", "so38", "hiep_binh", "-", "hochiminh"), "street,ward,district", "NO_MATCH address"),
    # địa chỉ Google không có số nhà: parse_address rỗng
    _c("no_number_google", "Mỹ Hạnh Bridal", f"123 Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, {HN}", f"Nguyễn Thị Minh Khai, Phường Bến Thành, {HN}",
       ("123", "nguyenthiminhkhai", "ben_thanh", "1", "hochiminh"), ("-", "-", "ben_thanh", "-", "hochiminh"), "house,street,district", "NO_MATCH address"),
    # phường không có tiền tố, tỉnh không có "Thành phố"
    _c("unprefixed_ward", "Diễm Quyên Bridal", f"7 Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, {HN}", "7 Nguyễn Thị Minh Khai, Bến Thành, Hồ Chí Minh",
       ("7", "nguyenthiminhkhai", "ben_thanh", "1", "hochiminh"), ("7", "nguyenthiminhkhai", "ben_thanh", "-", "hochiminh"), "district", "MATCHED exact"),
    # hẻm, số 0 đầu của phường và quận
    _c("hem_leading_zero", "Phước Lộc Bridal", f"12/3A Trần Hưng Đạo, Phường 07, Quận 05, {HN}", f"12/3A Trần Hưng Đạo, Phường 7, {HN}",
       ("12/3a", "tranhungdao", "7", "5", "hochiminh"), ("12/3a", "tranhungdao", "7", "-", "hochiminh"), "district", "MATCHED exact"),
    # dải số nhà 12-14
    _c("multi_house", "Bảo Châu Bridal", f"12-14 Lê Lợi, Phường Bến Nghé, Quận 1, {HN}", f"14 Lê Lợi, Phường Sài Gòn, {HN}",
       ("12|14", "leloi", "ben_nghe", "1", "hochiminh"), ("14", "leloi", "sai_gon", "-", "hochiminh"), "ward,district", "MATCHED exact"),
    # Google không trả formattedAddress
    _c("google_no_address", "Thúy Vy Bridal", f"9 Pasteur, Phường Bến Nghé, Quận 1, {HN}", None,
       ("9", "pasteur", "ben_nghe", "1", "hochiminh"), ("-", "-", "-", "-", "-"), "house,street,ward,district,province", "NO_MATCH province"),
    # hai địa chỉ giống nhau (Google thêm ", Việt Nam")
    _c("same_old_style", "Hồng Hạnh Bridal", f"100 Lý Tự Trọng, Phường Bến Thành, Quận 1, {HN}", f"100 Lý Tự Trọng, Phường Bến Thành, Quận 1, {HN}, Việt Nam",
       ("100", "lytutrong", "ben_thanh", "1", "hochiminh"), ("100", "lytutrong", "ben_thanh", "1", "hochiminh"), "none", "MATCHED exact"),
    # cờ address_mismatch: địa chỉ tra là địa chỉ "nay ở" trong ghi chú, không có tỉnh
    _c("address_mismatch_flag", "Gia Bảo Bridal", f"300 Hai Bà Trưng, Phường 8, Quận 3, {HN}", f"27 Lý Tự Trọng, Phường Sài Gòn, {HN}",
       ("27", "lytutrong", "-", "1", "-"), ("27", "lytutrong", "sai_gon", "-", "hochiminh"), "ward,district,province", "MATCHED exact", flag="address_mismatch",
       note="Google AI Mode: địa chỉ cũ lệch; nay ở 27 Lý Tự Trọng, Q.1 (có ghim Maps).", qaddr="27 Lý Tự Trọng, Q.1"),
    # lý do không phải địa chỉ: trường vẫn có
    _c("closed_old_new", "Thu Hà Bridal", f"31 Lê Văn Việt, Phường Hiệp Phú, Quận 9, {HN}", f"31 Lê Văn Việt, Phường Tăng Nhơn Phú, {HN}",
       ("31", "levanviet", "hiep_phu", "9", "hochiminh"), ("31", "levanviet", "tang_nhon_phu", "-", "hochiminh"), "ward,district", "NO_MATCH business_status", status="CLOSED_PERMANENTLY"),
    _c("few_reviews", "Bích Liên Bridal", f"64 Pasteur, Phường Bến Nghé, Quận 1, {HN}", f"64 Pasteur, Phường Sài Gòn, {HN}",
       ("64", "pasteur", "ben_nghe", "1", "hochiminh"), ("64", "pasteur", "sai_gon", "-", "hochiminh"), "ward,district", "NO_MATCH few_reviews", reviews=1),
    # g_digit=1 mà không rút được số nhà/đường: "3/2" quá ngắn sau khi cắt (khoá tên đường < 4 ký tự), khác Google không có số nhà
    _c("digit_unparsed", "Lệ Quyên Bridal", f"12 Đường 3 Tháng 2, Phường 12, Quận 10, {HN}", f"12 Đường 3/2, Phường 12, Quận 10, {HN}",
       ("12", "3thang2", "12", "10", "hochiminh"), ("-", "-", "12", "10", "hochiminh"), "house,street", "NO_MATCH address", gd="1"),
    # "P.Tên" (không dấu cách sau dấu chấm) và "Q.1"
    _c("abbr_nospace_dot", "Ngọc Lan Bridal", f"21 Nguyễn Trãi, P.Phạm Ngũ Lão, Q.1, TP.HCM", f"21 Nguyễn Trãi, Phường Bến Thành, {HN}",
       ("21", "nguyentrai", "pham_ngu_lao", "1", "hochiminh"), ("21", "nguyentrai", "ben_thanh", "-", "hochiminh"), "ward,district", "MATCHED exact"),
    # "P. Tên" (dấu cách sau dấu chấm) và "Q. Tên"
    _c("abbr_dot_space", "Mai Anh Bridal", f"8 Hoàng Văn Thụ, P. Tân Định, Q. Phú Nhuận, TP.HCM", f"8 Hoàng Văn Thụ, Phường Tân Định, {HN}",
       ("8", "hoangvanthu", "tan_dinh", "phu_nhuan", "hochiminh"), ("8", "hoangvanthu", "tan_dinh", "-", "hochiminh"), "district", "MATCHED exact"),
    # "P Tên" (chỉ dấu cách) và "H.Tên"; Google dùng "Xã"
    _c("abbr_space_only", "Thu Thảo Bridal", f"3 Tỉnh Lộ 8, P Tân Thông Hội, H.Củ Chi, TP.HCM", f"3 Tỉnh Lộ 8, Xã Tân Thông Hội, {HN}",
       ("3", "tinhlo8", "tan_thong_hoi", "cu_chi", "hochiminh"), ("3", "tinhlo8", "tan_thong_hoi", "-", "hochiminh"), "district", "MATCHED exact"),
    # đoạn loại B đứng trước đoạn loại A: quận/huyện chọn theo vị trí (đoạn đầu tiên khớp), không ưu tiên A
    _c("b_before_a", "Kim Chi Bridal", f"5 Lê Văn Việt, Phường Hiệp Phú, Thành phố Thủ Đức, Quận 9, {HN}", f"5 Lê Văn Việt, Phường Tăng Nhơn Phú, {HN}",
       ("5", "levanviet", "hiep_phu", "thu_duc", "hochiminh"), ("5", "levanviet", "tang_nhon_phu", "-", "hochiminh"), "ward,district", "MATCHED exact"),
    # đoạn 0 không bao giờ là phường/quận: "Xa Lộ Hà Nội" khớp mẫu "xa" + tên nhưng là đoạn đường
    _c("no_house_xa_lo", "Hà My Bridal", f"77 Xa Lộ Hà Nội, Phường Thảo Điền, Thành phố Thủ Đức, {HN}", f"Xa Lộ Hà Nội, Phường Thảo Điền, {HN}",
       ("77", "xalohanoi", "thao_dien", "thu_duc", "hochiminh"), ("-", "-", "thao_dien", "-", "hochiminh"), "house,street,district", "NO_MATCH address"),
]


def install(fx):
    """Đặt 19 vendor thư mục wedding_attire (một bản ghi, chưa place_id) thành 19 ca; trả {id: ca}."""
    fb = by_folder(fx).get("wedding_attire", [])
    if len(fb) < len(CASES):
        raise Fail("không đủ vendor wedding_attire để dựng ca")
    by = {}
    for vid, c in zip(fb, CASES):
        setup(fx, vid, c["name"], c["src"], c["flag"], c["note"])
        c = dict(c, id=vid); by[vid] = c
    drop_audit(fx, list(by)); others_off(fx, set(by))
    return by


def fake(fx, by):
    search, details = {}, {}
    for k, c in enumerate(by.values()):
        pid = f"PID54_{k}"
        search[c["name"]] = pid
        d = det(pid, c["name"], c["gaddr"], PRIMARY, TYPES, c["status"], c["reviews"])
        if c["gaddr"] is None:
            del d["formattedAddress"]
        details[pid] = d
    set_fake(fx, search, details)


def start():
    st = {}
    fx = build(lambda fx: st.update(by=install(fx)))
    fake(fx, st["by"])
    return fx, st["by"]


def kv(tokens):
    """Danh sách token 'k=v' của một dòng log thành dict giữ thứ tự khoá (tách ở dấu '=' đầu tiên)."""
    return dict(t.split("=", 1) for t in tokens if "=" in t)


def outcome_lines(out):
    """{id: token dòng} cho T241_NO_MATCH / T241_MATCHED (mỗi vendor đúng một dòng; nhiều hơn là lỗi)."""
    res = {}
    for tag in ("T241_NO_MATCH", "T241_MATCHED"):
        for l in lines(out, tag):
            if l[1] in res:
                raise Fail(f"vendor {l[1]} có hơn một dòng kết quả")
            res[l[1]] = [tag] + l[2:]
    return res


def norm_requests(fx):
    rs = reqs(fx)
    return [{k: r.get(k) for k in sorted(r) if k not in ("ts", "time", "timestamp")} for r in rs]


GOLDEN = os.path.join(HERE, "golden-baseline.json")


TS = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z?")
BASELINE_COMMIT = "2240b26"   # tohong main trước T-254 (đã gồm T-253): cây code đối chứng của check_4


def strip_new(tokens):
    """Bỏ các token khoá mới (NEW_KEYS) khỏi một danh sách token."""
    return [t for t in tokens if t.split("=", 1)[0] not in NEW_KEYS]


def norm_stdout(out, by, drop_new=True):
    """stdout theo từng dòng: id vendor -> mã ca, bỏ token run=…, net_usd… (đổi theo lần chạy), bỏ token khoá mới khi drop_new."""
    res = []
    for l in out.splitlines():
        for vid, c in by.items():
            l = l.replace(vid, c["code"])
        toks = [t for t in l.split(" ") if not t.startswith("run=") and "net_usd" not in t]
        if drop_new:
            toks = strip_new(toks)
        res.append(" ".join(toks))
    return res


def baseline_tree(fx):
    """Bản sao fx.tohong (dữ liệu y hệt, chưa chạy gì) mà code tools/scraper được thay bằng code của BASELINE_COMMIT lấy từ `git archive` của TOHONG_REPO
    (chỉ thay file code, không đụng output/ và run-logs/). Commit không có trong clone: Fail rõ ràng (không PASS)."""
    import shutil, subprocess, tarfile, io
    repo = L1.R.repos(need_back=False)[0]
    ok = subprocess.run(["git", "-C", repo, "cat-file", "-e", BASELINE_COMMIT + "^{commit}"], capture_output=True)
    if ok.returncode != 0:
        raise Fail(f"clone tohong ({repo}) không có commit {BASELINE_COMMIT}: không dựng được code đối chứng (git fetch rồi chạy lại)")
    ar = subprocess.run(["git", "-C", repo, "archive", BASELINE_COMMIT, "tools/scraper"], capture_output=True)
    if ar.returncode != 0:
        raise Fail(f"git archive {BASELINE_COMMIT} lỗi: {ar.stderr.decode()[-120:]}")
    dst = os.path.join(fx.tmp, "baseline-tohong")
    shutil.copytree(fx.tohong, dst, symlinks=True)
    with tarfile.open(fileobj=io.BytesIO(ar.stdout)) as t:
        for m in t.getmembers():
            rel = m.name[len("tools/scraper/"):] if m.name.startswith("tools/scraper/") else ""
            if not m.isfile() or not rel or rel.split("/")[0] in ("output", "run-logs") or "__pycache__" in rel:
                continue
            target = os.path.join(dst, "tools", "scraper", rel)
            os.makedirs(os.path.dirname(target), exist_ok=True)
            open(target, "wb").write(t.extractfile(m).read())
    return dst


def find_in(fx, tree, *args):
    """Như find(fx, …) nhưng chạy find_place_ids.py của cây `tree`; xoá sổ request trước khi chạy. Trả (mã thoát, stdout, stderr, request chuẩn hoá)."""
    import subprocess
    if os.path.exists(fx.reqlog):
        os.remove(fx.reqlog)
    p = subprocess.run([sys.executable, "find_place_ids.py", "run", "--pool", fx.pool_file(), "--state", "HCMC", "--output-dir", "output",
                        "--usage-root", "run-logs", "--batch", "T-241", *args], cwd=os.path.join(tree, "tools", "scraper"), env=fx.env, capture_output=True, text=True, timeout=900)
    return p.returncode, p.stdout, p.stderr, norm_requests(fx)


def source_text(tree):
    """{đường dẫn tương đối: nội dung vendors.json với mốc thời gian thay bằng 'T'} của mọi thư mục hạng mục HCMC trong cây."""
    import glob
    base = os.path.join(tree, "tools", "scraper", "output", "HCMC")
    return {os.path.relpath(f, base): TS.sub("T", open(f, encoding="utf-8").read()) for f in sorted(glob.glob(os.path.join(base, "*", "vendors.json")))}
