"""Khung chung eval T-268 (không phải eval). Spec: products/T-268-trang-diem-toan-thanh-pho.md (v1).
Chạy ĐÚNG CLI `tools/scraper/discover_category.py` của repo `tohong` (TOHONG_REPO, hoặc ../tohong cạnh tohong-hq) trên dữ liệu viết tay, Google và Gemini GIẢ
(eval/T-268/lib/sitecustomize.py: socket bị chặn, mọi HTTP giả, time.sleep no-op). Không eval nào gọi mạng, không cần khoá thật.
Mọi tên, địa chỉ, SĐT trong fixture là BỊA. Số kỳ vọng viết tay ở đây, KHÔNG import code của repo sản phẩm. Mỗi eval in PASS hoặc FAIL <lý do>; thoát 0/1.
Hợp đồng (CLI, tên cờ, dòng in, tên file ra, khoá JSON) nằm ở mục "Hành vi" của spec."""
import csv, hashlib, json, os, shutil, subprocess, sys, tempfile

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
d = HERE
while d != os.path.dirname(d) and not os.path.isfile(os.path.join(d, "scripts", "gate.py")):
    d = os.path.dirname(d)
HQ = d
TOOL_REL = os.path.join("tools", "scraper", "discover_category.py")
SUFFIX = ", Thành phố Hồ Chí Minh"
KW = ["trang điểm cô dâu", "makeup cô dâu"]
UNITS = ["Quận 1", "Quận 2", "Quận 3", "Quận 4", "Quận 5", "Quận 6", "Quận 7", "Quận 8", "Quận 9", "Quận 10", "Quận 11", "Quận 12",
         "Bình Tân", "Bình Thạnh", "Gò Vấp", "Phú Nhuận", "Tân Bình", "Tân Phú", "Thủ Đức",
         "Huyện Bình Chánh", "Huyện Cần Giờ", "Huyện Củ Chi", "Huyện Hóc Môn", "Huyện Nhà Bè"]
QUERIES = ["%s %s%s" % (k, u, SUFFIX) for k in KW for u in UNITS]       # từ khoá ngoài, đơn vị trong: 48 truy vấn
Q = {(k, u): "%s %s%s" % (k, u, SUFFIX) for k in KW for u in UNITS}
GOOGLE_SEARCH_USD, GOOGLE_PHOTO_USD = 0.040, 0.007
IN_USD_PER_M, OUT_USD_PER_M = 0.50, 3.00
MODEL = "gemini-flash-latest"
HCM = ", Thành phố Hồ Chí Minh"
KEY_G, KEY_M = "KEY-SENTINEL-GOOGLE-T268", "KEY-SENTINEL-GEMINI-T268"
CLASSES = ["ngoai_pham_vi", "trang_thai", "it_danh_gia", "trung_vendor_cu", "nghi_trung_vendor_cu", "gop_trung_moi", "nghi_trung_moi",
           "du_dieu_kien", "chi_nhanh_du", "cho_duyet_no", "cho_duyet_unsure", "chua_cham"]
PROMPT_FMT = open(os.path.join(HERE, "prompt_v1.fmt.txt"), encoding="utf-8", newline="").read()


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
    p = tempfile.mkdtemp(prefix="t268-")
    _TMP.append(p)
    return p


import atexit  # noqa: E402
atexit.register(lambda: [shutil.rmtree(p, ignore_errors=True) for p in _TMP])


def pid_hash(pid):
    return hashlib.sha1(pid.encode("utf-8")).hexdigest()[:12]


def vid(pid):
    return "google_places_" + pid_hash(pid)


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


def vend(vid_, name, addr=None, phone=None, pid=None, notes=None, desc=None):
    v = {"id": vid_, "name": name, "contact": {}, "enrichment_log": [], "categories": []}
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


OLD = [   # (thư mục, bản ghi, hạng mục pool)
    ("makeup", vend("old_1", "Lan Anh Makeup", "7 Nguyễn Đình Chiểu, Phường 6, Quận 3" + HCM, pid="PID_A"), "makeup"),
    ("makeup", vend("old_2", "Hồng Nhung Bridal", "12 Nguyễn Văn Đậu, Phường 5, Quận Bình Thạnh" + HCM, phone="0901234567"), "makeup"),
    ("makeup", vend("old_3", "Kim Ngọc Make Up", "449/3 Lý Thái Tổ, Phường 9, Quận 10" + HCM), "makeup"),
    ("makeup", vend("old_4", "Mai Phương Makeup", "1 Lê Văn Sỹ, Phường 13, Quận 3" + HCM, phone="0933 222 111"), "makeup"),
    ("ceremony", vend("old_5", "Mai Phương Studio", "2 Lê Văn Sỹ, Phường 13, Quận 3" + HCM, desc="Hotline: 0933222111"), "ceremony"),
    ("ceremony", vend("old_6", "Bảo Anh Wedding", "30 Phan Đăng Lưu, Phường 3, Quận Phú Nhuận" + HCM, notes="Liên hệ 0912.000.111 (Bảo Anh)"), "ceremony"),
    ("makeup", vend("old_7", "Diễm Quyên Makeup", "15 Điện Biên Phủ, Phường 7, Quận 3" + HCM, phone="0944555666", pid="PID_Z"), "makeup"),
    ("makeup", vend("old_8", "Minh Châu Makeup", "9 Hoàng Hoa Thám, Phường 6, Quận Bình Thạnh" + HCM), "makeup"),
]
A = lambda s, q="Phường 5, Quận 3": "%s, %s%s" % (s, q, HCM)

# (place, lớp kỳ vọng, nhãn Gemini giả {kind: entry} hoặc None khi không tới Gemini)
P = place
CHAIN_PHONE = "0977 000 111"


def world():
    W = []
    add = lambda p, cls, g=None, **kw: W.append(dict(p=p, cls=cls, g=g, **kw))
    add(P("P_HN", "Hà Nội Makeup", "5 Phố Huế, Hai Bà Trưng, Hà Nội"), "ngoai_pham_vi")
    add(P("P_BD", "Dĩ An Makeup", "12 Đường Số 1, Dĩ An, Bình Dương"), "ngoai_pham_vi")
    add(P("P_MULTI", "Đa Lỗi Makeup", "8 Phố Cũ, Đống Đa, Hà Nội", status="CLOSED_PERMANENTLY", reviews=0), "ngoai_pham_vi")
    add(P("P_CLOSED", "Rose Makeup", A("1 Nam Kỳ Khởi Nghĩa", "Phường 6, Quận 1"), status="CLOSED_TEMPORARILY"), "trang_thai")
    add(P("P_NOSTATUS", "Pearl Makeup", A("2 Nam Kỳ Khởi Nghĩa", "Phường 6, Quận 1"), status=None), "trang_thai")
    add(P("P_LOW1", "Coral Makeup", A("3 Nam Kỳ Khởi Nghĩa", "Phường 6, Quận 1"), reviews=1), "it_danh_gia")
    add(P("P_LOW0", "Opal Makeup", A("4 Nam Kỳ Khởi Nghĩa", "Phường 6, Quận 1"), reviews=None), "it_danh_gia")
    add(P("P_TYPE", "Bếp Và Makeup", A("6 Ba Tháng Hai", "Phường 9, Quận 10"), primary="restaurant", types=["restaurant", "food"], reviews=20), "cho_duyet_no",
         g={"plain": {"label": "no", "reason": "nhà hàng", "evidence": "loại hình"}})
    add(P("PID_A", "Lan Anh Makeup Artist", "7 Nguyễn Đình Chiểu, Phường Võ Thị Sáu, Quận 3" + HCM, "makeup_artist", reviews=120), "trung_vendor_cu", ev="place_id", old="old_1")
    add(P("P_D2", "Hồng Nhung Bridal Makeup", A("99 Đường Khác", "Phường 1, Quận 10"), nat="0901 234 567"), "trung_vendor_cu", ev="phone", old="old_2", relink=True)
    add(P("P_D3", "Kim Ngọc Makeup", "Lý Thái Tổ/449/3 Hẻm 449, Phường 9, Quận 10" + HCM), "trung_vendor_cu", ev="address_name", old="old_3", relink=True)
    add(P("P_D4", "Tiệm Sửa Xe Hai Bánh", A("20 Đường Lạ", "Phường 4, Quận 10"), intl="+84 912 000 111"), "nghi_trung_vendor_cu", ev="phone_only", old="old_6")
    add(P("P_D5", "Hoa Hồng Makeup", A("21 Đường Lạ", "Phường 4, Quận 10"), nat="0933 222 111"), "nghi_trung_vendor_cu", ev="phone_ambiguous")
    add(P("P_D6", "Minh Châu Bridal Makeup", A("77 Đường Mới", "Phường 2, Quận 5")), "nghi_trung_vendor_cu", ev="name_only", old="old_8")
    add(P("PID_Z2", "Diễm Quyên Makeup", A("60 Đường Khác", "Phường 8, Quận 3"), nat="0944 555 666"), "trung_vendor_cu", ev="phone", old="old_7")
    add(P("P_M1a", "Trâm Huỳnh Wedding", A("491 Lạc Long Quân", "Phường 5, Quận 11"), nat="0988 111 222", reviews=40), "du_dieu_kien")
    add(P("P_M1b", "Trâm Makeup", A("491 Lạc Long Quân", "Phường 5, Quận 11"), nat="0988111222", reviews=25), "gop_trung_moi", into="P_M1a")
    add(P("P_M2a", "Hoa Mai Makeup", A("10 Nguyễn Trãi", "Phường 2, Quận 5"), reviews=12), "nghi_trung_moi")
    add(P("P_M2b", "Cô Hoa Bridal", A("10 Nguyễn Trãi", "Phường 2, Quận 5"), reviews=9), "nghi_trung_moi")
    add(P("P_M3a", "Sen Makeup Studio", A("55 Cao Thắng", "Phường 3, Quận 3"), reviews=10), "du_dieu_kien")
    add(P("P_M3b", "Sen Make Up", A("55 Cao Thắng", "Phường 3, Quận 3"), reviews=10), "gop_trung_moi", into="P_M3a")
    add(P("P_G_YES", "Aurora Bridal Makeup", A("11 Võ Văn Tần"), reviews=56), "du_dieu_kien")
    add(P("P_G_NO", "Tiệm Nail Xinh", A("12 Võ Văn Tần"), reviews=18), "cho_duyet_no", g={"plain": {"label": "no", "reason": "chỉ nail", "evidence": "tên"}})
    add(P("P_G_UNS", "Studio Lạ", A("13 Võ Văn Tần"), reviews=15), "du_dieu_kien",
         g={"plain": {"label": "unsure", "reason": "thiếu tin", "evidence": "tên"}, "grounded": {"label": "yes", "reason": "có trang cô dâu", "evidence": "web"}})
    add(P("P_G_UNS2", "Ánh Dương Spa", A("14 Võ Văn Tần"), reviews=14), "cho_duyet_unsure",
         g={"plain": {"label": "unsure", "reason": "spa?", "evidence": "tên"}, "grounded": {"label": "unsure", "reason": "không rõ", "evidence": "web"}})
    add(P("P_G_BADJSON", "Rose Beauty", A("15 Võ Văn Tần"), reviews=13), "cho_duyet_no",
         g={"plain": {"raw": "xin lỗi, tôi không chắc"}, "grounded": {"label": "no", "reason": "chỉ nail", "evidence": "web"}})
    add(P("P_G_503", "Lụa Bridal", A("16 Võ Văn Tần"), reviews=2), "du_dieu_kien", g={"plain": {"http": [503, 200], "label": "yes", "reason": "ok", "evidence": "tên"}})
    for i, rv in enumerate([50, 40, 30, 20, 10], 1):
        add(P("P_C%d" % i, "Trang Beauty Nail, Nối Mi, Gội Đầu, Makeup", A("%d Đường Chuỗi" % (100 + i), "Phường %d, Thủ Đức" % i), nat=CHAIN_PHONE, reviews=rv),
            "du_dieu_kien" if i <= 3 else "chi_nhanh_du")
    return W


def world_fake(gemini_extra=None):
    R = {w["p"]["id"]: w["p"] for w in world()}
    g = lambda *ids: [R[i] for i in ids]
    k1, k2 = KW
    gem = {"plain": {}, "grounded": {}, "default": {"label": "yes", "reason": "ok", "evidence": "tên"}}
    for w in world():
        for kind, ent in (w["g"] or {}).items():
            gem[kind][w["p"]["displayName"]["text"]] = ent
    gem.update(gemini_extra or {})
    return {"queries": {
        Q[(k1, "Quận 1")]: [g("P_HN", "P_BD", "P_CLOSED", "P_NOSTATUS", "P_LOW1", "P_LOW0", "P_MULTI", "P_TYPE"), g("PID_A", "P_D2", "P_D3")],
        Q[(k1, "Quận 3")]: [g("P_D4", "P_D5", "P_D6", "PID_Z2", "P_M1a", "P_M1b"), g("P_M2a", "P_M2b", "P_M3a", "P_M3b"), g("P_G_YES", "PID_A")],
        Q[(k2, "Quận 3")]: [g("P_G_NO", "P_G_UNS", "P_G_UNS2", "P_G_BADJSON", "P_G_503", "P_G_YES")],
        Q[(k1, "Thủ Đức")]: [g("P_C1", "P_C2", "P_C3", "P_C4", "P_C5")],
    }, "gemini": gem, "model_version": "gemini-fake-2.5"}


WORLD_SEARCH_REQ = 51     # 48 trang 1 + trang 2 của (k1,Quận 1) và (k1,Quận 3) + trang 3 của (k1,Quận 3)
WORLD_UNIQUE = 32
WORLD_GEMINI_CAND = 14    # ứng viên tới Gemini: P_TYPE, P_M1a, P_M3a, 6 P_G_*, 5 P_C*
WORLD_PLAIN_HTTP = 15     # 14 lượt không tra web + 1 lượt retry (P_G_503 trả 503 rồi 200)
WORLD_GROUNDED = 3        # P_G_UNS, P_G_UNS2, P_G_BADJSON
WORLD_CLASSES = {c: 0 for c in CLASSES}
for _w in world():
    WORLD_CLASSES[_w["cls"]] += 1


def write_world(root=None, old=None):
    """base/<thư mục>/vendors.json + pool.js dưới root. Trả (base, pool)."""
    root = root or tmp()
    base = os.path.join(root, "base")
    by = {}
    for folder, rec, cat in (old or OLD):
        r = json.loads(json.dumps(rec)); r["categories"] = [cat]
        by.setdefault(folder, []).append(r)
    for folder, recs in by.items():
        os.makedirs(os.path.join(base, folder), exist_ok=True)
        with open(os.path.join(base, folder, "vendors.json"), "w", encoding="utf-8") as f:
            json.dump({"schema_version": 1, "stats": {"total": len(recs)}, "vendors": recs}, f, ensure_ascii=False, indent=1)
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


def load_vendors(base, folder="makeup"):
    p = os.path.join(base, folder, "vendors.json")
    return json.load(open(p, encoding="utf-8"))["vendors"] if os.path.isfile(p) else []


_SEQ = 0


class Run:
    def __init__(self, rc, out, log, outdir, usage, root, sleeps):
        self.rc, self.out, self.log, self.outdir, self.usage, self.root, self.sleeps = rc, out, log, outdir, usage, root, sleeps

    def public(self, name="report.json"):
        p = os.path.join(self.outdir, "public", name)
        return json.load(open(p, encoding="utf-8")) if os.path.isfile(p) else None

    def private(self, name):
        return os.path.join(self.outdir, "private", name)

    def google(self):
        return [q for q in self.log if "googleapis.com" in q["url"] and "generativelanguage" not in q["url"]]

    def search(self):
        return [q for q in self.log if q["url"].endswith("/places:searchText")]

    def gemini(self):
        return [q for q in self.log if "generativelanguage.googleapis.com" in q["url"]]

    def usage_lines(self, prefix=None):
        out = []
        t = os.path.join(self.usage, "T-268")
        if os.path.isdir(t):
            for f in sorted(os.listdir(t)):
                if f.endswith(".log"):
                    out += [l.rstrip("\n") for l in open(os.path.join(t, f), encoding="utf-8") if not prefix or l.startswith(prefix)]
        return out


def run_tool(stage, args, fake=None, base=None, pool=None, outdir=None, usage=None, env_extra=None, io=True, timeout=180, root=None, cwd=None):
    r = repo()
    root = root or tmp()
    outdir = outdir or os.path.join(root, "out")
    usage = usage or os.path.join(root, "run-logs")
    env = dict(os.environ)
    for k in ("GOOGLE_MAPS_API_KEY", "GEMINI_API_KEY"):
        env.pop(k, None)
    env.update({"PYTHONPATH": os.path.join(HERE, "lib"), "PYTHONDONTWRITEBYTECODE": "1", "PYTHONIOENCODING": "utf-8",
                "GOOGLE_MAPS_API_KEY": KEY_G, "GEMINI_API_KEY": KEY_M})
    global _SEQ
    _SEQ += 1
    log, slog = os.path.join(root, "req%d.jsonl" % _SEQ), os.path.join(root, "sleep%d.log" % _SEQ)
    ff = os.path.join(root, "fake%d.json" % _SEQ)
    json.dump(fake if fake is not None else {"queries": {}}, open(ff, "w", encoding="utf-8"), ensure_ascii=False)
    env.update({"T268_FAKE": ff, "T268_REQLOG": log, "T268_SLEEPLOG": slog})
    env.update(env_extra or {})
    cmd = [sys.executable, os.path.join(r, TOOL_REL), stage, "--category", "makeup"]
    if io:
        cmd += ["--base", base, "--pool", pool, "--usage-root", usage]
        cmd += ["--out", outdir] if stage == "discover" else ["--run-dir", outdir]
    cmd += list(args)
    try:
        p = subprocess.run(cmd, cwd=cwd or root, env=env, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        fail("quá %ds" % timeout)
    reqs = [json.loads(x) for x in open(log, encoding="utf-8")] if os.path.isfile(log) else []
    sleeps = [x for x in open(slog).read().split()] if os.path.isfile(slog) else []
    return Run(p.returncode, p.stdout + p.stderr, reqs, outdir, usage, root, sleeps)


def std_discover(extra=(), fake=None, base=None, pool=None, root=None, **kw):
    root = root or tmp()
    if base is None:
        base, pool = write_world(os.path.join(root, "w"))
    return run_tool("discover", list(extra), fake=fake if fake is not None else world_fake(), base=base, pool=pool, root=root, **kw), base, pool


def write_csv(path, header, rows):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n"); w.writerow(header); w.writerows(rows)


SENTINELS = ["Aurora Bridal Makeup", "Hà Nội Makeup", "0901 234 567", "0988 111 222", "+84 912 000 111", "Phố Huế", "Võ Văn Tần", "Lạc Long Quân",
             "chỉ nail", "có trang cô dâu", "SENTINEL-GEMINI-HTTP-BODY", "SENTINEL-HTTP-BODY-T268", KEY_G, KEY_M]


# ---------- sổ chi (định dạng hợp đồng: spec mục 3) ----------
import re  # noqa: E402


def gem_usd(lines):
    """Chi Gemini ghi trong sổ: token vào x 0,50/M + token ra x 3,00/M (+ truy vấn tra web vượt hạn mức miễn phí: eval không dùng tới mức này, trừ khi nói rõ)."""
    tin = tout = 0
    for l in lines:
        if l.startswith("GEMINI_RESPONSE"):
            m = dict(re.findall(r"(\w+)=(\d+)", l))
            tin += int(m.get("input_tokens", 0)); tout += int(m.get("output_tokens", 0))
    return tin * IN_USD_PER_M / 1e6 + tout * OUT_USD_PER_M / 1e6


def google_usd(lines):
    n = {"search": 0, "details": 0, "media": 0}
    for l in lines:
        if l.startswith("GOOGLE_REQUEST"):
            k = re.search(r"kind=(\w+)", l)
            if k and k.group(1) in n:
                n[k.group(1)] += 1
    return n["search"] * GOOGLE_SEARCH_USD + (n["details"] + n["media"]) * GOOGLE_PHOTO_USD, n


def seed_usage(usage, lines, name="20261101T000000-run-seed-discover.log", batch="T-268"):
    d = os.path.join(usage, batch)
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, name), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def classes_of(run):
    p = run.private("results.json")
    if not os.path.isfile(p):
        return None
    return {pid: r for pid, r in json.load(open(p, encoding="utf-8")).items()}


def std_add(extra=(), approve=None, fake=None, discover_extra=(), **kw):
    """discover trên thế giới chuẩn rồi add. Trả (discover_run, add_run, base, pool, root)."""
    root = tmp()
    dr, base, pool = std_discover(discover_extra, fake=fake, root=root)
    args = list(extra)
    if approve is not None:
        ap = os.path.join(root, "approve.csv")
        write_csv(ap, ["place_id", "decision", "via"], approve)
        args += ["--approve", ap]
    ar = run_tool("add", args, fake=fake if fake is not None else world_fake(), base=base, pool=pool, outdir=dr.outdir, usage=dr.usage, root=root, **kw)
    return dr, ar, base, pool, root
