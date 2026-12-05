#!/usr/bin/env python3
"""Tiêu chí 8: ảnh. Mỗi vendor mới đúng 1 lượt Place Details (mask `photos`) + 1 lượt Photo media (maxWidthPx=800, skipHttpRedirect=true) qua đúng bộ lấy ảnh của T-241 (photoUri lh3, ghi công, không lưu byte ảnh); mỗi lượt
0,007 USD vào trần Google luỹ kế; chỉ bắt đầu một vendor khi còn đủ 0,014 USD cho cả hai lượt. Không lấy được ảnh (404 place không tồn tại, không có ảnh, photoUri ngoài allowlist) thì vendor KHÔNG được ghi (P268_SKIPPED place_id=<pid>
reason=invalid_place|no_photo). Hết trần thì dừng (P268_STOP usd_google), vendor chưa làm không ghi (reason=stopped). Mặc định --limit 30. Lỗi HTTP 5xx kéo dài dừng có ghi phần đã xong (exit 1). Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []
dr, ar, base, pool, root = std_add()
reqs = [q for q in ar.log if "places.googleapis.com" in q["url"]]
det = [q for q in reqs if q["url"].count("/") == 5 and q["method"] == "GET"]
med = [q for q in reqs if q["url"].endswith("/media")]
if len(reqs) != 16 or len(det) != 8 or len(med) != 8: bad.append("8 vendor: cần 8 details + 8 media = 16 request Google, có %d (%d details, %d media)" % (len(reqs), len(det), len(med)))
if any(q["mask"] != "photos" for q in det): bad.append("mask Place Details phải đúng 'photos'")
if any((q["params"] or {}).get("maxWidthPx") != 800 or str((q["params"] or {}).get("skipHttpRedirect")).lower() != "true" for q in med): bad.append("media phải maxWidthPx=800, skipHttpRedirect=true: %s" % [q["params"] for q in med][:1])
if any(not q["key"] for q in reqs): bad.append("thiếu header khoá")
want = {"https://places.googleapis.com/v1/places/%s" % x for x in ["P_M1a", "P_M3a", "P_G_YES", "P_G_UNS", "P_G_503", "P_C1", "P_C2", "P_C3"]}
if {q["url"] for q in det} != want: bad.append("details chỉ cho đúng 8 vendor được thêm: %s" % sorted({q["url"] for q in det} ^ want))
if ar.gemini() or ar.search(): bad.append("add không được gọi lại tìm kiếm hay Gemini")
usd, cnt = google_usd(ar.usage_lines())
if cnt["details"] != 8 or cnt["media"] != 8 or cnt["search"] != WORLD_SEARCH_REQ: bad.append("sổ phải có search=%d details=8 media=8: %s" % (WORLD_SEARCH_REQ, cnt))

# thất bại ảnh
f = world_fake()
f["details"] = {"P_G_YES": 404, "P_C1": {}, "P_C2": {"photos": [{"name": "places/P_C2/photos/P1", "widthPx": 1, "heightPx": 1, "authorAttributions": [{"displayName": "A"}]}]}}
f["media"] = {"places/P_C2/photos/P1": {"photoUri": "https://places.googleapis.com/v1/places/P_C2/photos/P1/media?key=SECRET"}}
dr, ar, base, pool, root = std_add(fake=f)
got = {v["id"] for v in load_vendors(base) if v["id"].startswith("google_places_")}
if got != {vid(x) for x in ["P_M1a", "P_M3a", "P_G_UNS", "P_G_503", "P_C3"]}: bad.append("404 / không có ảnh / photoUri billable: vendor đó không được ghi; còn lại 5: %s" % sorted(got))
for pid, why in (("P_G_YES", "invalid_place"), ("P_C1", "no_photo"), ("P_C2", "no_photo")):
    if "P268_SKIPPED place_id=%s reason=%s" % (pid, why) not in ar.out: bad.append("thiếu dòng P268_SKIPPED place_id=%s reason=%s" % (pid, why))
if "SECRET" in json.dumps(load_vendors(base)): bad.append("photoUri billable lọt vào dữ liệu")

# trần luỹ kế: sổ có 248 lượt tìm (51 của discover + 197 có sẵn) = 9,92 USD -> còn 0,08 = đúng 5 vendor (10 lượt), vendor thứ 6 không bắt đầu
root = tmp(); usage = os.path.join(root, "run-logs")
dr, base, pool = std_discover(root=root, usage=usage)
seed_usage(usage, ["GOOGLE_REQUEST run=seed2 kind=search"] * 197, name="20261102T000000-run-seed2-discover.log")
ar = run_tool("add", [], fake=world_fake(), base=base, pool=pool, outdir=dr.outdir, usage=usage, root=root)
reqs = [q for q in ar.log if "places.googleapis.com" in q["url"]]
n = len([v for v in load_vendors(base) if v["id"].startswith("google_places_")])
if len(reqs) != 10 or n != 5: bad.append("trần còn 0,08 USD: cần 10 request ảnh và 5 vendor, có %d request, %d vendor" % (len(reqs), n))
if "P268_STOP usd_google" not in ar.out or ar.out.count("reason=stopped") != 3: bad.append("thiếu P268_STOP usd_google hoặc 3 dòng reason=stopped (có %d)" % ar.out.count("reason=stopped"))
tot, _ = google_usd(ar.usage_lines())
if tot > 10.0 + 1e-9: bad.append("chi Google luỹ kế trong sổ %.3f vượt 10,00" % tot)

# --limit mặc định 30
fk = {"queries": {Q[(KW[0], "Quận 7")]: [[place("L%02d" % i, "Tiệm Lẻ %02d Makeup" % i, "%d Đường Lẻ, Phường 1, Quận 7%s" % (i + 1, HCM), reviews=100 - i) for i in range(20)],
                                          [place("L%02d" % i, "Tiệm Lẻ %02d Makeup" % i, "%d Đường Lẻ, Phường 1, Quận 7%s" % (i + 1, HCM), reviews=100 - i) for i in range(20, 40)]]},
      "gemini": {"default": {"label": "yes", "reason": "ok", "evidence": "tên"}}}
dr, ar, base, pool, root = std_add(fake=fk)
if len([v for v in load_vendors(base) if v["id"].startswith("google_places_")]) != 30: bad.append("--limit mặc định phải 30")
# lỗi 5xx kéo dài ở lượt ảnh thứ 5 (details của vendor thứ 3): bộ lấy ảnh thử lại tối đa 4 lượt gửi, rồi CẢ LẦN CHẠY dừng; 2 vendor đã xong được ghi, không lượt nào nữa
root = tmp()
dr, base, pool = std_discover(root=root)
f = world_fake(); f["http_error"] = {"at": 5, "code": 500, "persist": True}
ar = run_tool("add", [], fake=f, base=base, pool=pool, outdir=dr.outdir, usage=dr.usage, root=root)
if ar.rc != 1 or "P268_STOP http_500" not in ar.out: bad.append("lỗi 500 kéo dài phải thoát 1 + P268_STOP http_500 (rc=%s)" % ar.rc)
if len(ar.log) != 8: bad.append("lỗi 500 từ lượt 5: vendor thứ 3 thử đủ 4 lượt rồi dừng, tổng 8 request, có %d" % len(ar.log))
if len([v for v in load_vendors(base) if v["id"].startswith("google_places_")]) != 2: bad.append("2 vendor đã xong phải được ghi, vendor lỗi và phần còn lại không")
if "SENTINEL-HTTP-BODY" in ar.out: bad.append("thân lỗi HTTP không được in")
done(bad, "mỗi vendor đúng 1 details + 1 media đường T-241, 0,014 USD vào trần luỹ kế, không ảnh thì không ghi, hết trần dừng sạch, --limit 30")
