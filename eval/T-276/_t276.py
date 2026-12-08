"""Helper dùng chung cho eval T-276 (làm mới ảnh Google theo tuổi, cổng hạn mức tháng, ẩn ảnh quá tuổi). KHÔNG eval nào gọi Google thật hay workflow thật:
mọi lệnh CLI chạy trong bản sao tools/scraper của repo `tohong` (hạ tầng T-110: Root), Google GIẢ qua PYTHONPATH (eval/T-276/_fake). Đồng hồ do cờ `--now` của refresh_photos.py
(giao diện mà spec T-276 định nghĩa), nên eval không phụ thuộc ngày chạy. Biến môi trường: TOHONG_REPO. Mỗi eval in PASS hoặc FAIL <lý do>; thoát 0/1."""
import json, os, re, sys
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
HQ = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(HQ, "eval", "T-110"))
sys.path.insert(0, os.path.join(HQ, "eval", "T-106"))
import _t110 as t  # noqa: E402
import _common as c  # noqa: E402

t.FAKE = os.path.join(HERE, "_fake")
fail, done = t.fail, t.done
# Hằng số của spec (mục "Số liệu thiết kế"): đổi ở spec thì đổi ở đây, không nơi khác.
CAP_FREE = 950          # 1.000 miễn phí - biên 50 của usage.py
P_DAYS, L_DAYS, BIEN = 7, 3, 3   # chu kỳ cron; trễ tối đa từ lúc làm mới xong tới lúc pool mới chạy ở production; biên an toàn dưới hạn H


def plan(H):
    """Bảng 'Ngưỡng theo hạn H' của spec v2. Trả (a, show, cycle) hoặc None nếu hạn quá ngắn để giữ trong miễn phí (phải hỏi Capu).
    a = --min-age-days mặc định; show = tuổi (ngày) từ đó ảnh Google KHÔNG được hiện cho cặp đôi; cycle = chu kỳ làm mới ở trạng thái ổn định.
    Ràng buộc chung: a + P + L <= show (ảnh được thay trước khi tới tuổi ẩn) và show <= H - BIEN (biên với hạn thật)."""
    if H >= 28:
        return 15, 25, 21
    if H >= 21:
        return H - 13, H - BIEN, 14
    if H >= 19:
        return 6, H - BIEN, 7
    return None


PARAMS = json.load(open(os.path.join(HERE, "params.json"), encoding="utf-8"))
H_REAL = PARAMS["H"]
_pl = plan(H_REAL)
if _pl is None:
    fail("H=%s < 19 ngày: không có lịch nào giữ ảnh trong hạn miễn phí; spec phải được sửa (Capu quyết) trước khi eval chạy" % H_REAL)
MIN_AGE_DAYS, SHOW_DAYS, CYCLE_DAYS = _pl
assert MIN_AGE_DAYS + P_DAYS + L_DAYS <= SHOW_DAYS and SHOW_DAYS <= H_REAL - BIEN or H_REAL >= 28, "bảng plan(H) tự mâu thuẫn"
NOW = datetime(2027, 1, 15, 12, 0, 0, tzinfo=timezone.utc)


def iso(d):
    return d.replace(microsecond=0).astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def gv(i, pid, age_days, now=NOW, cat="venue", photos=True, stamp=True):
    """Vendor có place_id `pid` và (nếu photos) một ảnh Google lấy cách `now` đúng age_days ngày. stamp=False: ảnh không có fetched_at (tuổi không rõ)."""
    v = t.vendor(i, "Dịch vụ %s Sao" % i, "%s Nguyễn Huệ, Quận 1, TP.HCM" % 7, (cat,))
    v["enrichment_log"] = [{"source": "google_maps", "place_id": pid}]
    if photos:
        p = {"uri": "https://lh3.googleusercontent.com/old/%s" % i, "width": 800, "height": 600, "attributions": [{"name": "Tác giả", "uri": "https://maps.google.com/contrib/1"}]}
        if stamp:
            p["fetched_at"] = iso(now - timedelta(days=age_days))
        v["google_photos"] = [p]
    return v


def places_for(vs, **extra):
    """Fixture Google: mỗi vendor có place_id trong enrichment_log nhận một place 1 ảnh. extra[pid] = dict ghi đè (nphotos, details_status, media_status)."""
    pl = {}
    for v in vs:
        pid = v["enrichment_log"][0]["place_id"]
        o = extra.get(pid, {})
        p = t.place(v["name"], "1 Nguyễn Huệ", nphotos=o.get("nphotos", 1), pid=pid)
        for k in ("details_status", "media_status"):
            if o.get(k):
                p[k] = o[k]
        pl[pid] = p
    return pl


def fx(places):
    return t.fixture(places)


def pid_of_call(call):
    m = re.search(r"/v1/places/([^/?:]+)", call["url"])
    return m.group(1) if m else None


def refresh(root, fixture, *extra, now=NOW, base=("--all", "--max-photos", "1")):
    argv = ["refresh_photos.py", *base, "--now", iso(now), *extra]
    return root.run(argv, fixture)


def write_log(root, when, details, media, name=None, text=None):
    """Ghi log hạn mức giống workflow tee: run-logs/T-111/<YYYYMMDD>-<HHMMSS>-run-<n>-refresh.log có dòng GOOGLE_USAGE."""
    d = os.path.join(root.path, "run-logs", "T-111")
    os.makedirs(d, exist_ok=True)
    nm = name or "%s-run-%d-refresh.log" % (when.strftime("%Y%m%d-%H%M%S"), 1000 + len(os.listdir(d)))
    open(os.path.join(d, nm), "w", encoding="utf-8").write(text if text is not None else "noise\nGOOGLE_USAGE text_search=0 photo_details=%d photo_media=%d\n" % (details, media))
    return nm


def kv(out, tag):
    rows = []
    for l in out.splitlines():
        if l.startswith(tag + " ") or l == tag:
            rows.append(dict(re.findall(r"(\w+)=(\S+)", l)))
    return rows


def gphotos(root, vid, cat="venue"):
    v = root.vendor(vid, cat)
    return None if v is None else v.get("google_photos")


def usage_of(out):
    u = t.usage(out)
    return None if u is None else u.get("photo_details", 0) + u.get("photo_media", 0)
