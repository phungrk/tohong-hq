#!/usr/bin/env python3
"""Nguồn: T-276 (spec products/T-276-lam-moi-anh-google-theo-tuoi.md, Hành vi 6 và "Bất biến đề xuất" INV-A).
Nằm ở eval/T-276/bat-bien-cho-merge/ cho tới khi PR code T-276 merge và bất biến xanh trên main (ADR-028); Chief of Staff đưa vào eval/invariants/planner/vendor/images/ và đặt số sau khi Spec critic rút.
INV-??? · Mọi ảnh Google trong pool vendor của tohong-back có `fetchedAt` hợp lệ và tuổi của nó tại ngày sinh pool (`VENDOR_PHOTOS_AS_OF`) nằm trong (-1, 25) ngày (v2: 25 = hạn giả định 28 - biên 3; đổi theo bảng 'Ngưỡng theo hạn H' của spec).
Lý do: photoUri Google hết hạn sau khoảng 30 ngày (quan sát: lấy 07/11 lỗi 08/12; lấy 06/12 còn chạy; giả định hạn thật >= 28). Đây là LƯỚI PHỤ ở dữ liệu pool (mọi lối sinh); lớp chính là ẩn theo đồng hồ lúc phục vụ (check_7). Tuổi tính tới 00:00 UTC ngày mốc nên có thể thấp hơn tuổi thật tới 1 ngày; ảnh còn trong pool ở tuổi < 25
lúc sinh thì hiện tối đa < 25 ngày, cách hạn giả định >= 3 ngày. Đây là điều kiện về DỮ LIỆU, đo được không cần đồng hồ; phần "ẩn theo đồng hồ lúc phục vụ" do check_7 đo.
Cách đo: đọc lib/vendorPool.generated.js; giải mã JSON sau mọi `export const <TÊN> =`; yêu cầu VENDOR_PHOTOS_AS_OF là chuỗi YYYY-MM-DD hợp lệ; duyệt mọi phần tử có source google (hoặc url *.googleusercontent.com):
  fetchedAt phải là ISO 8601 parse được, trước 00:00 UTC NGÀY SAU mốc (ảnh lấy trong chính ngày mốc, vd cron 19:17 UTC rồi sinh pool ngay, có tuổi âm tới -1),
  và mốc ngày - fetchedAt < 25 ngày. In số ảnh đã kiểm và tuổi lớn nhất.
Spec-critic sửa bản nháp của product tại Spec Gate lần 2 (2026-12-08): cận dưới [0 thành (-1 (bản nháp đỏ với MỌI pool production vì workflow làm mới chạy 19:17 UTC
  rồi kích sync-vendor-pool cùng ngày, mốc = hôm nay UTC), và sửa chữ "< 18" cũ của v1 trong docstring.
Repo tohong-back: TOHONG_BACK_REPO, rồi cwd, rồi ../tohong-back. Không thấy pool: PASS "chưa áp dụng". Pool có ảnh Google mà thiếu mốc: FAIL.
Chạy không tham số (gate.py: python3 -I). Mã thoát 0 = đạt."""
import json, os, re, sys
from datetime import datetime, timezone
from urllib.parse import urlsplit

POOL_FILE = os.path.join("lib", "vendorPool.generated.js")
HIDE_DAYS = 25
cands = [os.environ.get("TOHONG_BACK_REPO"), os.getcwd(), os.path.join(os.getcwd(), "..", "tohong-back")]
repo = next((os.path.abspath(c) for c in cands if c and os.path.isfile(os.path.join(c, POOL_FILE))), None)
if not repo:
    print("PASS chưa áp dụng (không tìm thấy tohong-back/%s)" % POOL_FILE); sys.exit(0)
text = open(os.path.join(repo, POOL_FILE), encoding="utf-8").read()
dec, exports = json.JSONDecoder(), {}
for m in re.finditer(r"export\s+const\s+(\w+)\s*=\s*", text):
    try:
        exports[m.group(1)], _ = dec.raw_decode(text, m.end())
    except ValueError as e:
        print("FAIL không giải mã được export %s: %s" % (m.group(1), e)); sys.exit(1)
pool = exports.get("GENERATED_VENDOR_POOL")
if pool is None:
    print("FAIL thiếu export GENERATED_VENDOR_POOL dạng JSON"); sys.exit(1)


def is_google(o):
    src, url = o.get("source"), o.get("url")
    if isinstance(src, str) and src.strip().lower() == "google":
        return True
    try:
        h = (urlsplit(url.strip()).hostname or "").lower() if isinstance(url, str) else ""
    except ValueError:
        return False
    return h == "googleusercontent.com" or h.endswith(".googleusercontent.com")


photos = []
def walk(o, vid):
    if isinstance(o, list):
        for x in o: walk(x, vid)
    elif isinstance(o, dict):
        vid = o["id"] if isinstance(o.get("id"), str) else vid
        if "url" in o and is_google(o): photos.append((vid, o))
        for v in o.values():
            if isinstance(v, (list, dict)): walk(v, vid)
walk(pool, "?")
if not photos:
    print("PASS 0 ảnh Google trong pool (không có gì hết hạn)"); sys.exit(0)
asof_raw = exports.get("VENDOR_PHOTOS_AS_OF")
try:
    asof = datetime.strptime(asof_raw, "%Y-%m-%d").replace(tzinfo=timezone.utc)
except (TypeError, ValueError):
    print("FAIL pool có %d ảnh Google nhưng thiếu `export const VENDOR_PHOTOS_AS_OF = \"YYYY-MM-DD\"` (giá trị: %r)" % (len(photos), asof_raw)); sys.exit(1)
bad, oldest = [], 0.0
for vid, p in photos:
    f = p.get("fetchedAt")
    try:
        d = datetime.fromisoformat(f.replace("Z", "+00:00"))
        if d.tzinfo is None: d = d.replace(tzinfo=timezone.utc)
    except (AttributeError, ValueError):
        bad.append("%s: fetchedAt thiếu/không hợp lệ (%r)" % (vid, f)); continue
    age = (asof - d).total_seconds() / 86400
    oldest = max(oldest, age)
    if age <= -1 or age >= HIDE_DAYS:
        bad.append("%s: tuổi %.1f ngày tại %s ngoài (-1, %d)" % (vid, age, asof_raw, HIDE_DAYS))
if bad:
    print("FAIL %d/%d ảnh Google vi phạm, vd: %s" % (len(bad), len(photos), "; ".join(bad[:5]))); sys.exit(1)
print("PASS %d ảnh Google, tuổi lớn nhất %.1f ngày < %d tại %s" % (len(photos), oldest, HIDE_DAYS, asof_raw)); sys.exit(0)
