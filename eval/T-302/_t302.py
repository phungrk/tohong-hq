"""Helper eval T-302: dựng bản sao tools/scraper tạm (hạ tầng T-110 Root) + Google GIẢ (eval/T-276/_fake), không mạng. Biến môi trường: TOHONG_REPO."""
import copy, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "T-276"))
import _t276 as x  # noqa: E402
t = x.t
CEM = "marry_37b430398e00"; BLOCKED_URI = "https://maps.google.com/maps/contrib/101744723109321925117"; OTHER_URI = "https://maps.google.com/maps/contrib/999000111"

def vend(vid, pid, name, with_photo, age=26):
    v = x.gv(vid, pid, age, cat="photography", photos=with_photo)
    v["id"] = vid; v["name"] = name
    if with_photo:   # ảnh cũ do người khác đăng
        v["google_photos"][0]["attributions"] = [{"name": "Khách A", "uri": OTHER_URI}]
    return v

def place(pid, name, blocked_first=True, only_blocked=False):
    p = t.place(name, "1 Nguyễn Huệ", nphotos=0, pid=pid)
    mk = lambda k, n, u: {"name": "places/%s/photos/p%d" % (pid, k), "widthPx": 800, "heightPx": 600, "authorAttributions": [{"displayName": n, "uri": u}]}
    ph = [mk(0, "Phượng Hoàng Nhà Phố Cho Thuê Mua Bán", BLOCKED_URI)]
    if not only_blocked: ph.append(mk(1, "Khách B", OTHER_URI))
    p["photos"] = ph
    return p

def uris(v):
    return [a.get("uri") for gp in (v.get("google_photos") or []) for a in (gp.get("attributions") or [])]
