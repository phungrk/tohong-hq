#!/usr/bin/env python3
"""T-302 tiêu chí 3 (dữ liệu): tools/scraper/photo_blocklist.json (tohong) = {"blocked":[...], "kept":[...]}; mỗi mục {vendor_id, contributor_uri, attribution, reason, decided_by}
(khoá so là vendor_id + contributor_uri vì URL ảnh đổi mỗi lần làm mới; `attribution` là tên người đăng, để hiện trong danh sách và để so với pool vì pool không lưu contributor_uri).
`blocked` = đã quyết gỡ; `kept` = đã xem, giữ (da_xem_giu). Mặc định Chief (Capu chưa trả lời): CEM, Tài Nguyễn Makeup Academy, An Lee Wedding trong `blocked`; Bình Quới 2 ở ngoài cả hai (status moi).
Nếu Capu trả lời "giữ" ca nào, chuyển mục đó từ blocked sang kept với decided_by "capu" (eval đúng với cả hai câu trả lời; Engineering không được tự đưa vào kept). Đạt khi:
 (a) CEM nằm trong `blocked`; Tài Nguyễn và An Lee mỗi ca nằm trong `blocked`; chỉ chấp nhận ở `kept` khi decided_by là Capu (chứa "capu", không phân biệt hoa thường; Hành vi 4); không mục nào ở cả hai mảng; mọi mục có reason, decided_by, attribution, contributor_uri;
 (b) NGUỒN vendors.json: không vendor nào còn ảnh có contributor khớp một mục `blocked` (đúng vendor_id);
 (c) POOL: không ảnh nào có (vendor_id, attribution) của mục `blocked` (quên sinh lại pool thì đỏ); và MỌI ảnh trong pool mà _lib.sus() gắn cờ phải có (vendor_id, attribution) trong `kept`. Chỉ đọc."""
import glob, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *
r = tohong_repo()
if not r: print("PASS chưa áp dụng (không thấy tohong)"); sys.exit(0)
f = os.path.join(r, "tools", "scraper", "photo_blocklist.json")
if not os.path.isfile(f): print("FAIL chưa có tools/scraper/photo_blocklist.json"); sys.exit(1)
try: doc = json.load(open(f, encoding="utf-8")); B, K = doc["blocked"], doc["kept"]
except Exception as e: print("FAIL photo_blocklist.json sai khuôn (cần blocked và kept): %s" % e); sys.exit(1)
bad = []
for nm, arr in (("blocked", B), ("kept", K)):
    for e in arr:
        for k in ("vendor_id", "contributor_uri", "attribution", "reason", "decided_by"):
            if not str(e.get(k, "")).strip(): bad.append("%s: mục %s thiếu %s" % (nm, e.get("vendor_id"), k))
kb = {(e.get("vendor_id"), e.get("contributor_uri")) for e in B}; kk = {(e.get("vendor_id"), e.get("contributor_uri")) for e in K}
if kb & kk: bad.append("mục nằm ở cả blocked và kept: %s" % sorted(kb & kk)[0][0])
for vid, (name, _p, uri) in KNOWN_BAD.items():
    if vid == "marry_37b430398e00" and (vid, uri) not in kb: bad.append("CEM phải ở blocked")
    if (vid, uri) in kb: continue
    ke = [e for e in K if (e.get("vendor_id"), e.get("contributor_uri")) == (vid, uri)]
    if not ke: bad.append("%s chưa được quyết (phải ở blocked)" % name)
    elif not any("capu" in str(e.get("decided_by", "")).lower() for e in ke): bad.append("%s nằm ở kept nhưng decided_by không phải Capu (Engineering không được tự giữ)" % name)
for g in glob.glob(os.path.join(r, "tools", "scraper", "output", "HCMC", "*", "vendors.json")):
    d = json.load(open(g, encoding="utf-8")); vs = d if isinstance(d, list) else d.get("vendors", [])
    for v in vs:
        for gp in v.get("google_photos") or []:
            for a in gp.get("attributions") or []:
                if (v.get("id"), a.get("uri")) in kb: bad.append("nguồn %s còn ảnh bị chặn (%s)" % (v.get("id"), a.get("name")))
nb = {(e["vendor_id"], e["attribution"]) for e in B if "attribution" in e}; nk = {(e["vendor_id"], e["attribution"]) for e in K if "attribution" in e}
for v in load_pool():
    for p in google_photos(v):
        key = (v.get("id"), p.get("attribution"))
        if key in nb: bad.append("pool %s còn ảnh bị chặn (%s)" % (v.get("id"), key[1]))
        elif sus(p.get("attribution")) and key not in nk: bad.append("pool %s có ảnh bị gắn cờ mà không nằm trong kept (%s)" % (v.get("id"), key[1]))
if bad: print("FAIL " + "; ".join(bad[:3]) + (" (+%d)" % (len(bad) - 3) if len(bad) > 3 else "")); sys.exit(1)
print("PASS blocklist hợp lệ (%d blocked, %d kept); nguồn và pool khớp" % (len(B), len(K)))
