"""Khung chung eval T-265 (không phải eval). Spec: products/T-265-thu-tim-vendor-theo-hang-muc.md.
Chạy ĐÚNG CLI `tools/scraper/probe_category.py` của repo `tohong` (TOHONG_REPO, hoặc ../tohong cạnh tohong-hq) trên dữ liệu viết tay và Google giả
(eval/T-265/lib/sitecustomize.py: socket bị chặn, Text Search giả chỉ trả trường có trong field mask). Không eval nào gọi mạng, không cần khoá.
Mọi tên, địa chỉ, SĐT trong fixture là BỊA, không phải nội dung Google thật. Mỗi eval in PASS hoặc FAIL <lý do>; thoát 0/1.
Hợp đồng (CLI, tên cờ, tên dòng in, tên file ra, khoá JSON) nằm ở mục "Hành vi" của spec; mọi số kỳ vọng ở đây viết tay, KHÔNG import code của repo sản phẩm."""
import hashlib, json, os, shutil, subprocess, sys, tempfile

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
d = HERE
while d != os.path.dirname(d) and not os.path.isfile(os.path.join(d, "scripts", "gate.py")):
    d = os.path.dirname(d)
HQ = d
TOOL_REL = os.path.join("tools", "scraper", "probe_category.py")
SUFFIX = ", Thành phố Hồ Chí Minh"
KW = ["trang điểm cô dâu", "makeup cô dâu"]
DIST = ["Quận 3", "Quận 10", "Phú Nhuận"]
QUERIES = ["%s %s%s" % (k, q, SUFFIX) for k in KW for q in DIST]      # thứ tự spec: từ khoá ngoài, quận trong
Q = {(k, q): "%s %s%s" % (k, q, SUFFIX) for k in KW for q in DIST}
UNIT = 0.040
FILL = "xx"


def fail(msg):
    print("FAIL " + msg)
    sys.exit(1)


def done(bad, ok_msg):
    if bad:
        print("FAIL %d vi phạm, vd: %s" % (len(bad), " | ".join(str(b) for b in bad[:4])))
        sys.exit(1)
    print("PASS " + ok_msg)
    sys.exit(0)


def repo():
    for c in (os.environ.get("TOHONG_REPO"), os.path.join(HQ, "..", "tohong")):
        if c and os.path.isdir(os.path.join(c, "tools", "scraper")):
            r = os.path.abspath(c)
            if not os.path.isfile(os.path.join(r, TOOL_REL)):
                fail("chưa có %s trong repo tohong (việc chưa cài đặt)" % TOOL_REL.replace(os.sep, "/"))
            return r
    fail("không thấy repo tohong (đặt TOHONG_REPO hoặc để ../tohong cạnh tohong-hq)")


_TMP = []


def tmp():
    p = tempfile.mkdtemp(prefix="t265-")
    _TMP.append(p)
    return p


def cleanup():
    for p in _TMP:
        shutil.rmtree(p, ignore_errors=True)


import atexit  # noqa: E402
atexit.register(cleanup)


# ---------- fixture ----------
def place(pid, name, addr, primary="beauty_salon", types=None, status="OPERATIONAL", reviews=30, nat=None, intl=None, rating=4.6):
    p = {"id": pid, "displayName": {"text": name}, "formattedAddress": addr}
    if status is not None:
        p["businessStatus"] = status
    if primary is not None:
        p["primaryType"] = primary
    p["types"] = types if types is not None else ([primary] if primary else []) + ["point_of_interest", "establishment"]
    if reviews is not None:
        p["userRatingCount"] = reviews
    if rating is not None:
        p["rating"] = rating
    if nat:
        p["nationalPhoneNumber"] = nat
    if intl:
        p["internationalPhoneNumber"] = intl
    return p


def vend(vid, name, addr=None, phone=None, pid=None, notes=None, desc=None):
    v = {"id": vid, "name": name, "contact": {}, "enrichment_log": []}
    if addr:
        v["contact"]["address"] = addr
    if phone:
        v["contact"]["phone"] = phone
    if notes:
        v["verification_notes"] = notes
    if desc:
        v["description"] = desc
    if pid:
        v["enrichment_log"].append({"source": "google_maps", "place_id": pid})
    return v


HCM = ", Thành phố Hồ Chí Minh"
# vendor cũ: (thư mục, bản ghi, hạng mục pool)
OLD = [
    ("makeup", vend("old_v1", "Lan Anh Makeup", "7 Nguyễn Đình Chiểu, Phường 6, Quận 3" + HCM, pid="PID_A"), "makeup"),
    ("makeup", vend("old_v2", "Hồng Nhung Bridal", "12 Nguyễn Văn Đậu, Phường 5, Quận Bình Thạnh" + HCM, phone="0901234567"), "makeup"),
    ("makeup", vend("old_v3", "Kim Ngọc Make Up", "449/3 Lý Thái Tổ, Phường 9, Quận 10" + HCM), "makeup"),
    ("makeup", vend("old_v4", "Thu Hà Studio", "210/2A Cách Mạng Tháng Tám, Phường 10, Quận 3" + HCM), "makeup"),
    ("ceremony", vend("old_v5", "Bảo Anh Wedding", "30 Phan Đăng Lưu, Phường 3, Quận Phú Nhuận" + HCM, notes="Liên hệ 0912.000.111 (Bảo Anh)"), "ceremony"),
    ("makeup", vend("old_v6", "Mai Phương Make Up", "1 Lê Văn Sỹ, Phường 13, Quận 3" + HCM, phone="0933 222 111"), "makeup"),
    ("ceremony", vend("old_v7", "Mai Phương Studio", "2 Lê Văn Sỹ, Phường 13, Quận 3" + HCM, desc="Hotline: 0933222111"), "ceremony"),
    ("makeup", vend("old_v8", "Minh Châu Makeup", "9 Hoàng Hoa Thám, Phường 6, Quận Bình Thạnh" + HCM, phone="0977000222"), "makeup"),
    ("makeup", vend("old_v9", "Diễm Quyên Makeup", "15 Điện Biên Phủ, Phường 7, Quận 3" + HCM, phone="0944555666", pid="PID_Z"), "makeup"),
    ("makeup", vend("old_v10", "Ngọc Trâm Bridal", "88 Hoàng Văn Thụ, Phường 9, Quận Phú Nhuận" + HCM), "makeup"),
    ("makeup", vend("old_v11", "Hạ Vy Studio", "5 Trần Quang Diệu, Phường 14, Quận 3" + HCM), "makeup"),
    ("makeup", vend("old_v12", "Yến Nhi Makeup", "40 Nguyễn Thị Minh Khai, Phường 6, Quận 3" + HCM, pid="PID_B"), "makeup"),
    ("makeup", vend("old_v13", "Thanh Tâm Makeup", "3 Cao Thắng, Phường 2, Quận 3" + HCM, pid="PID_C"), "makeup"),
]
# Phạm vi đo của fixture (tương ứng 11 vendor chưa ảnh + 6 vendor mẫu kiểm của spec); old_v10, old_v11 (không place_id) và old_v13 (có place_id) CỐ Ý nằm ngoài phạm vi.
SCOPE = {"in_scope_without_place_id": ["old_v2", "old_v3", "old_v4", "old_v6", "old_v8"], "control": ["old_v1", "old_v9", "old_v12"]}
ADDR3 = "%s, Phường 5, Quận 3" + HCM
ADDR10 = "%s, Phường 9, Quận 10" + HCM


def world_results():
    """Kết quả Google giả của thế giới chuẩn: (place, lớp kỳ vọng, lý do nhiễu | bằng chứng | None). 23 place_id khác nhau."""
    P = place
    return [
        (P("PID_A", "Lan Anh Makeup Artist", "7 Nguyễn Đình Chiểu, Phường Võ Thị Sáu, Quận 3" + HCM, "makeup_artist", reviews=120), "cu_co_place_id", "place_id"),
        (P("P_V2", "Hồng Nhung Bridal Makeup", "99 Đường Khác, Phường 1, Quận 10" + HCM, nat="0901 234 567"), "cu_chua_place_id", "phone"),
        (P("P_V3", "Kim Ngọc Makeup", "Lý Thái Tổ/449/3 Hẻm 449, Phường 9, Quận 10" + HCM), "cu_chua_place_id", "address_name"),
        (P("P_V4", "Thu Hà Studio Makeup", "2A Hẻm 210 Cách Mạng Tháng Tám, Phường 10, Quận 3" + HCM), "cu_chua_place_id", "address_name"),
        (P("P_V4X", "Thu Hà Studio", "2A Hẻm 211 Cách Mạng Tháng Tám, Phường 10, Quận 3" + HCM), "moi", None),
        (P("P_V5", "Bảo Anh Wedding & Makeup", "5 Đường Mới, Phường 2, Quận Phú Nhuận" + HCM, intl="+84 912 000 111"), "cu_chua_place_id", "phone"),
        (P("P_V6", "Mai Phương Makeup", "3 Lê Văn Sỹ, Phường 13, Quận 3" + HCM, nat="0933 222 111"), "moi", None),
        (P("P_V8", "Tiệm Sửa Xe Hai Bánh", "20 Đường Lạ, Phường 4, Quận 10" + HCM, nat="0977 000 222"), "cu_sdt_ten_khac", "phone"),
        (P("PID_Z2", "Diễm Quyên Makeup", "60 Đường Khác, Phường 8, Quận 3" + HCM, nat="0944 555 666"), "cu_co_place_id", "phone"),
        (P("P_V10", "Ngọc Trâm Bridal", "90 Hoàng Văn Thụ, Phường 9, Quận Phú Nhuận" + HCM), "moi", None),
        (P("P_V11", "Hạ Vy Makeup Studio", "5 Trần Quang Diệu, Phường 14, Quận 3" + HCM), "cu_chua_place_id", "address_name"),
        (P("P_NEW1", "Aurora Bridal Makeup", ADDR3 % "11 Võ Văn Tần", reviews=56), "moi", None),
        (P("P_NEW2", "Sunrise Makeup Academy", ADDR10 % "22 Ba Tháng Hai", reviews=2), "moi", None),
        (P("P_NEW3", "Bông Hồng Trắng", ADDR10 % "33 Sư Vạn Hạnh", primary=None, types=["point_of_interest", "establishment"]), "moi", None),
        (P("P_N1", "Rose Makeup", ADDR3 % "1 Nam Kỳ Khởi Nghĩa", status="CLOSED_TEMPORARILY"), "nhieu", "trang_thai"),
        (P("P_N2", "Pearl Makeup", ADDR3 % "2 Nam Kỳ Khởi Nghĩa", status=None), "nhieu", "trang_thai"),
        (P("P_N3", "Coral Makeup", ADDR3 % "3 Nam Kỳ Khởi Nghĩa", reviews=1), "nhieu", "it_danh_gia"),
        (P("P_N4", "Hanoi Makeup", "5 Phố Huế, Hai Bà Trưng, Hà Nội", status="OPERATIONAL"), "nhieu", "khong_hcm"),
        (P("P_N5", "Night Bar", ADDR10 % "6 Ba Tháng Hai", primary="bar", types=["bar", "point_of_interest"]), "nhieu", "loai_hinh"),
        (P("P_N6", "Bếp Và Makeup", ADDR10 % "7 Ba Tháng Hai", primary="beauty_salon", types=["beauty_salon", "restaurant"]), "nhieu", "loai_hinh"),
        (P("PID_C", "Thanh Tâm Makeup", "3 Cao Thắng, Phường 2, Quận 3" + HCM), "cu_co_place_id", "place_id"),
        (P("PID_B", "Yến Nhi Makeup", "40 Nguyễn Thị Minh Khai, Phường 6, Quận 3" + HCM, status="CLOSED_PERMANENTLY"), "nhieu", "trang_thai"),
        (P("P_N7", "Closed Hanoi Makeup", "8 Phố Cũ, Đống Đa, Hà Nội", status="CLOSED_PERMANENTLY"), "nhieu", "khong_hcm"),
    ]


def world_fake():
    """Trang theo truy vấn: kw1-Q10 3 trang, kw1-Q3 2 trang, kw2-Q10 2 trang, còn lại 1 trang => 10 lượt. Có place trùng giữa truy vấn (PID_A, P_NEW1)."""
    R = {r[0]["id"]: r[0] for r in world_results()}
    g = lambda *ids: [R[i] for i in ids]
    k1, k2 = KW
    return {"queries": {
        Q[(k1, "Quận 3")]: [g("PID_A", "P_V4", "P_V4X", "P_NEW1", "P_N1", "P_N3"), g("P_V11", "PID_B", "P_N2")],
        Q[(k1, "Quận 10")]: [g("P_V3", "P_V2", "P_NEW2", "P_N5"), g("P_V6", "P_V8", "P_N6"), g("P_NEW3", "P_N4")],
        Q[(k1, "Phú Nhuận")]: [g("P_V5", "P_V10", "P_NEW1")],
        Q[(k2, "Quận 3")]: [g("PID_Z2", "P_V4", "P_N7", "PID_C")],
        Q[(k2, "Quận 10")]: [g("PID_A", "P_NEW1"), g("P_V2")],
        Q[(k2, "Phú Nhuận")]: [g("P_V10")],
    }}


WORLD_REQ = 10


def write_world(root=None, old=None, scope=None):
    """base/<thư mục>/vendors.json + pool.js dưới root. Trả (base, pool)."""
    root = root or tmp()
    base = os.path.join(root, "base")
    by = {}
    for folder, rec, _ in (old or OLD):
        by.setdefault(folder, []).append(rec)
    for folder, recs in by.items():
        os.makedirs(os.path.join(base, folder), exist_ok=True)
        with open(os.path.join(base, folder, "vendors.json"), "w", encoding="utf-8") as f:
            json.dump({"vendors": recs}, f, ensure_ascii=False, indent=1)
    with open(os.path.join(root, "scope.json"), "w", encoding="utf-8") as f:
        json.dump(SCOPE if scope is None else scope, f)
    pool = os.path.join(root, "pool.js")
    items = [{"id": r["id"], "name": r["name"], "category": cat, "photos": []} for _, r, cat in (old or OLD)]
    with open(pool, "w", encoding="utf-8") as f:
        f.write("// AUTO-GENERATED\nexport const GENERATED_VENDOR_POOL = " + json.dumps(items, ensure_ascii=False) + ";\n")
    return base, pool


def tree_hash(*paths):
    h = hashlib.sha1()
    for p in paths:
        if os.path.isfile(p):
            h.update(open(p, "rb").read()); continue
        for dp, dn, fs in os.walk(p):
            dn.sort()
            for f in sorted(fs):
                fp = os.path.join(dp, f)
                h.update(fp.encode()); h.update(open(fp, "rb").read())
    return h.hexdigest()


class Run:
    def __init__(self, rc, out, log, outdir):
        self.rc, self.out, self.log, self.outdir = rc, out, log, outdir

    def public(self, name="report.json"):
        p = os.path.join(self.outdir, "public", name)
        if not os.path.isfile(p):
            return None
        return json.load(open(p, encoding="utf-8"))

    def private(self, name):
        return os.path.join(self.outdir, "private", name)


def run_tool(args, fake=None, base=None, pool=None, outdir=None, env_extra=None, with_io=True, timeout=120):
    r = repo()
    root = tmp()
    outdir = outdir or os.path.join(root, "out")
    env = dict(os.environ)
    env.pop("GOOGLE_MAPS_API_KEY", None)
    env.update({"PYTHONPATH": os.path.join(HERE, "lib"), "PYTHONDONTWRITEBYTECODE": "1", "PYTHONIOENCODING": "utf-8"})
    log = os.path.join(root, "req.jsonl")
    if fake is not None:
        ff = os.path.join(root, "fake.json")
        json.dump(fake, open(ff, "w", encoding="utf-8"), ensure_ascii=False)
        env["T265_FAKE"] = ff
    else:
        ff = os.path.join(root, "fake.json")
        json.dump({"queries": {}}, open(ff, "w"))
        env["T265_FAKE"] = ff
    env["T265_REQLOG"] = log
    env.update(env_extra or {})
    cmd = [sys.executable, os.path.join(r, TOOL_REL), "--category", "makeup"]
    if with_io:
        cmd += ["--base", base, "--pool", pool, "--out", outdir, "--scope", os.path.join(os.path.dirname(base), "scope.json")]
    cmd += list(args)
    try:
        p = subprocess.run(cmd, cwd=root, env=env, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        fail("quá %ds" % timeout)
    reqs = [json.loads(x) for x in open(log, encoding="utf-8")] if os.path.isfile(log) else []
    return Run(p.returncode, p.stdout + p.stderr, reqs, outdir)


def std_run(extra=(), fake=None, env_extra=None):
    base, pool = write_world()
    return run_tool(list(extra), fake=fake if fake is not None else world_fake(), base=base, pool=pool, env_extra=env_extra), base, pool


EMPTY_SCOPE = {"in_scope_without_place_id": [], "control": []}
SENTINELS = ["Lan Anh Makeup Artist", "Aurora Bridal Makeup", "0901 234 567", "0933 222 111", "+84 912 000 111", "Phố Huế", "Sư Vạn Hạnh", "Nguyễn Đình Chiểu"]
