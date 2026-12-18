#!/usr/bin/env python3
"""T-302 tiêu chí 3 (hành vi): chạy ĐÚNG lệnh CLI `refresh_photos.py` trên bản sao tạm của tools/scraper (có photo_blocklist.json THẬT của repo) với Google GIẢ (eval/T-276/_fake), không mạng.
Place của CEM (vendor_id marry_37b430398e00, đang `blocked`) trả 2 ảnh: p0 của người đăng bị chặn (.../101744723109321925117), p1 của người khác. Vendor đối chứng `ctl` (id KHÁC, cùng ảnh p0) không bị chặn.
Kỳ vọng ở MỌI đường: A `--all` (vendor đang có ảnh cũ, làm mới thay TOÀN BỘ google_photos), B `--all --include-no-photos` (vendor chưa có ảnh), C `--all --ids-file --min-age-days 0`, D `--max-photos 2`:
  - CEM: google_photos không có ảnh của người đăng bị chặn, và CÒN ảnh p1 (lọc TRƯỚC khi cắt --max-photos, nên max-photos 1 vẫn ra p1);
  - `ctl` vẫn nhận ảnh p0 (không chặn lây sang vendor khác); CEM không tốn thêm request: số lượt media của CEM <= max-photos (lọc dựa trên authorAttributions của Place Details, miễn phí);
  E place CHỈ có ảnh bị chặn: CEM google_photos == [] (URL cũ không nằm lại), thoát 0, `ctl` vẫn có ảnh.
In PASS hoặc FAIL <lý do>."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _t302 as y
x, t = y.x, y.t
bad = []

def scenario(tag, with_photo, extra, base, only_blocked=False, maxp=1):
    vs = [y.vend(y.CEM, "PC", "CEM Bridal Studio", with_photo), y.vend("ctl", "PL", "Studio Đối Chứng", with_photo)]
    r = t.Root({"photography": vs})
    if not os.path.isfile(os.path.join(r.path, "photo_blocklist.json")): t.fail("chưa có tools/scraper/photo_blocklist.json (CLI refresh phải đọc nó)")
    if "--ids-file" in extra:
        open(os.path.join(r.path, "ids.txt"), "w").write("%s\nctl\n" % y.CEM)
    pl = {"PC": y.place("PC", "CEM Bridal Studio", only_blocked=only_blocked), "PL": y.place("PL", "Studio Đối Chứng")}
    rc, out, calls = x.refresh(r, t.fixture(pl), *extra, base=base)
    cem, ctl = r.vendor(y.CEM, "photography"), r.vendor("ctl", "photography")
    if cem is None or ctl is None: bad.append("%s: mất vendor" % tag); return
    if y.BLOCKED_URI in y.uris(cem): bad.append("%s: ảnh bị chặn quay lại CEM" % tag)
    if only_blocked:
        if cem.get("google_photos") != []: bad.append("%s: Google chỉ còn ảnh bị chặn mà CEM google_photos = %r (cần [])" % (tag, cem.get("google_photos")))
    elif y.OTHER_URI not in y.uris(cem): bad.append("%s: CEM mất cả ảnh hợp lệ p1 (lọc phải xảy ra trước khi cắt --max-photos)" % tag)
    if y.BLOCKED_URI not in y.uris(ctl): bad.append("%s: vendor khác bị chặn lây (cần vẫn nhận ảnh p0)" % tag)
    nm = sum(1 for c in calls if c["kind"] == "media" and "/PC/" in c["url"])
    if nm > maxp: bad.append("%s: CEM tốn %d request media > max-photos %d" % (tag, nm, maxp))
    if rc != 0: bad.append("%s: thoát %d (cần 0)\n%s" % (tag, rc, out[-200:]))

B1 = ("--all", "--max-photos", "1")
scenario("A --all", True, (), B1)
scenario("B --include-no-photos", False, ("--include-no-photos",), B1)
scenario("C --ids-file", True, ("--ids-file", "ids.txt", "--min-age-days", "0"), B1)
scenario("D max-photos 2", True, (), ("--all", "--max-photos", "2"), maxp=2)
scenario("E chỉ còn ảnh bị chặn", True, (), B1, only_blocked=True)
if bad: print("FAIL " + " | ".join(bad[:3]) + (" (+%d)" % (len(bad) - 3) if len(bad) > 3 else "")); sys.exit(1)
print("PASS refresh_photos.py không đưa ảnh bị chặn quay lại ở 5 đường; không chặn lây; không tốn thêm request")
