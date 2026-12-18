#!/usr/bin/env python3
"""T-307 adv-02 (Code Gate, tầng 3). Spec T-302 v3 Hành vi 2: ảnh bị gắn cờ khi ghi công "chứa ít nhất một cụm" lạc chủ đề và không chứa cụm đúng ngành.
Input phá: cùng một ghi công nhưng ở dạng Unicode khác hay khoảng trắng khác, như Google thật trả về. Dữ liệu nguồn hiện có 5 ghi công
KHÔNG ở dạng NFC (vd "Hope Studio - Chụp hình cưới đẹp Chất HCM", "NGỌC HÒA PHOTO - HÀ ANH BRIDAL"), nên tên doanh nghiệp lạc ngành dạng
tổ hợp (NFD) là input thật. So chuỗi thô làm "Nhà Phố" dạng NFD, "nhà\\u00a0phố", "nhà  phố" lọt công cụ phát hiện.
Kỳ vọng (chạy `python3 -I flag_suspect_photos.py --json` trên bản sao tạm có 6 vendor thử, không mạng):
  - gắn cờ: NFD "Phượng Hoàng Nhà Phố Cho Thuê Mua Bán", "BẤT ĐỘNG SẢN" (chữ hoa), "Nhà\\u00a0Phố Cho Thuê", "Đóng  la  phông - Trần vách thạch cao" (2 dấu cách);
  - KHÔNG gắn cờ: NFD "Nhà hàng tiệc cưới Phố Xinh - mua bán" (có cụm đúng ngành dạng NFD), "Khách Hàng A".
In PASS hoặc FAIL <lý do>."""
import json, os, shutil, subprocess, sys, tempfile, unicodedata

def _first(*c):
    return next((os.path.abspath(x) for x in c if x and os.path.isdir(x)), None)
repo = _first(os.environ.get("TOHONG_REPO"), "/home/user/tohong")
if not repo: print("PASS chưa áp dụng (không thấy tohong)"); sys.exit(0)
src = os.path.join(repo, "tools", "scraper")
if not os.path.isfile(os.path.join(src, "flag_suspect_photos.py")): print("FAIL chưa có tools/scraper/flag_suspect_photos.py"); sys.exit(1)
NFD = lambda s: unicodedata.normalize("NFD", s)
MUST = {"adv_nfd": NFD("Phượng Hoàng Nhà Phố Cho Thuê Mua Bán"), "adv_upper": "CÔNG TY BẤT ĐỘNG SẢN SÀI GÒN",
        "adv_nbsp": "Nhà\u00a0Phố Cho Thuê", "adv_dbl": "Đóng  la  phông - Trần vách thạch cao"}
MUST_NOT = {"adv_ok_nfd": NFD("Nhà hàng tiệc cưới Phố Xinh - mua bán"), "adv_guest": "Khách Hàng A"}
tmp = tempfile.mkdtemp(prefix="t307adv02-")
try:
    d = os.path.join(tmp, "scraper"); os.makedirs(os.path.join(d, "output", "HCMC", "photography"))
    for f in os.listdir(src):
        if f.endswith(".py") or f == "photo_blocklist.json": shutil.copy(os.path.join(src, f), d)
    if os.path.isdir(os.path.join(src, "enrichment")): shutil.copytree(os.path.join(src, "enrichment"), os.path.join(d, "enrichment"), ignore=shutil.ignore_patterns("__pycache__"))
    vs = [{"id": vid, "name": "Studio Thử %d" % i, "categories": ["photography"],
           "google_photos": [{"uri": "https://lh3.googleusercontent.com/fx/%s" % vid, "width": 800, "height": 600, "fetched_at": "2026-12-08T00:00:00Z",
                              "attributions": [{"name": nm, "uri": "https://maps.google.com/maps/contrib/9%08d" % i}]}]}
          for i, (vid, nm) in enumerate(list(MUST.items()) + list(MUST_NOT.items()))]
    json.dump({"vendors": vs}, open(os.path.join(d, "output", "HCMC", "photography", "vendors.json"), "w", encoding="utf-8"), ensure_ascii=False)
    env = {k: v for k, v in os.environ.items() if k not in ("GOOGLE_MAPS_API_KEY", "PYTHONPATH")}
    p = subprocess.run([sys.executable, "-I", os.path.join(d, "flag_suspect_photos.py"), "--json"], cwd=d, env=env, capture_output=True, text=True, timeout=60)
    if p.returncode != 0: print("FAIL công cụ thoát %d: %s" % (p.returncode, (p.stderr or p.stdout)[-200:])); sys.exit(1)
    try: rows = json.loads(p.stdout)
    except ValueError: print("FAIL --json không ra JSON"); sys.exit(1)
    got = {r.get("vendor_id") for r in rows if str(r.get("vendor_id", "")).startswith("adv_")}
    miss = sorted(set(MUST) - got); fp = sorted(got & set(MUST_NOT))
    bad = []
    if miss: bad.append("không gắn cờ biến thể của cụm lạc chủ đề: " + ", ".join("%s=%r" % (k, MUST[k]) for k in miss))
    if fp: bad.append("gắn cờ nhầm ghi công đúng ngành dạng NFD: " + ", ".join(fp))
    if bad: print("FAIL " + "; ".join(bad)); sys.exit(1)
    print("PASS công cụ phát hiện bắt được biến thể NFD/NBSP/khoảng trắng/chữ hoa, không gắn cờ nhầm"); sys.exit(0)
finally:
    shutil.rmtree(tmp, ignore_errors=True)
