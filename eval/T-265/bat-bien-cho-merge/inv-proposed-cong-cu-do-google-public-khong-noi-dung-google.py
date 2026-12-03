#!/usr/bin/env python3
"""Nguồn: T-265 (spec products/T-265-thu-tim-vendor-theo-hang-muc.md v2, Hành vi 7; ADR-175 góp ý 4), rút bởi spec-critic tại Spec Gate vòng 2, 2026-12-03.
Nằm ở eval/T-265/bat-bien-cho-merge/ tới khi PR tohong T-265 merge (ADR-028); Chief of Staff đưa vào eval/invariants/planner/vendor/ và đặt số.
BẤT BIẾN ĐỀ XUẤT (planner/vendor) · Phần được phép đưa vào git của công cụ đo trên Google (tools/scraper/probe_category.py) không mang nội dung Google:
 sau một lần chạy đầy đủ (Google giả, thế giới chuẩn của eval/T-265), thư mục `<--out>/public/` chỉ có report.json (và precision.json sau stage report),
 và cả public/ lẫn stdout+stderr KHÔNG chứa tên, địa chỉ, SĐT (mọi dạng 0xxxxxxxxx), loại hình, trạng thái, URL Maps của bất kỳ kết quả Google nào.
 Chỉ số đếm, place_id và vendor_id (dữ liệu của ta) được phép. Lý do: chỉ public/ được người đưa vào repo; nội dung Google chi tiết bị ràng buộc điều khoản lưu
 (ADR-175 góp ý 4), nên mọi thay đổi về sau của báo cáo (thêm khoá, thêm dòng in) không được làm lộ nội dung đó.
 Không đo tên khoá hay số đếm cụ thể của báo cáo (đó là eval hành vi check_7), chỉ đo tính chất "không lộ".
Offline (eval/T-265/lib/sitecustomize.py chặn socket). Repo: $TOHONG_REPO hoặc ../tohong cạnh tohong-hq. Chưa có công cụ: PASS 'chưa áp dụng'.
Chạy: python3 -I <file>. Thoát 0 = đạt."""
import os, re, sys
sys.dont_write_bytecode = True
hq = os.path.dirname(os.path.abspath(__file__))
while hq != os.path.dirname(hq) and not os.path.isfile(os.path.join(hq, "scripts", "gate.py")):
    hq = os.path.dirname(hq)
repo = next((c for c in (os.environ.get("TOHONG_REPO"), os.path.join(hq, "..", "tohong")) if c and os.path.isdir(os.path.join(c, "tools", "scraper"))), None)
if not repo or not os.path.isfile(os.path.join(repo, "tools", "scraper", "probe_category.py")):
    print("PASS chưa áp dụng (chưa có tools/scraper/probe_category.py)"); sys.exit(0)
sys.path.insert(0, os.path.join(hq, "eval", "T-265"))
try:
    import _lib265 as L
except Exception as e:  # khung eval vắng: báo rõ, không im lặng
    print("FAIL không nạp được khung eval/T-265 (%s)" % e); sys.exit(1)

r, _, _ = L.std_run()
if r.public() is None:
    print("FAIL lần chạy chuẩn không ghi public/report.json (rc=%s)" % r.rc); sys.exit(1)
bad = []
pub = os.path.join(r.outdir, "public")
extra = sorted(set(os.listdir(pub)) - {"report.json", "precision.json"})
if extra:
    bad.append("public/ có file ngoài danh sách cho phép: %s" % extra)
blob = r.out
for f in os.listdir(pub):
    blob += "\n" + open(os.path.join(pub, f), encoding="utf-8", errors="ignore").read()
needles = set(L.SENTINELS) | {"maps.google", "google.com/maps", "OPERATIONAL", "CLOSED_"}
for p, _, _ in L.world_results():
    needles.add(p["displayName"]["text"])
    needles.add(p["formattedAddress"].split(",")[0])
    for k in ("nationalPhoneNumber", "internationalPhoneNumber"):
        if p.get(k):
            needles.add(p[k])
    for t in [p.get("primaryType")] + list(p.get("types") or []):
        if t and len(t) >= 5 and t not in ("point_of_interest", "establishment"):  # bỏ loại hình quá ngắn ("bar") để không đỏ giả
            needles.add(t)
hits = sorted(n for n in needles if n and n in blob)
if hits:
    bad.append("public/ hoặc stdout lộ nội dung Google: %s" % hits[:5])
if re.search(r"(?<!\d)(?:\+?84|0)(?:[\s.\-]?\d){8,10}(?!\d)", blob):
    bad.append("public/ hoặc stdout có dạng SĐT")
if bad:
    print("FAIL " + "; ".join(bad)); sys.exit(1)
print("PASS public/ chỉ có report/precision, public/ và stdout không mang tên, địa chỉ, SĐT, loại hình, URL Google")
sys.exit(0)
