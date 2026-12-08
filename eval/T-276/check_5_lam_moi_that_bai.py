#!/usr/bin/env python3
"""T-276 tiêu chí 5 (làm mới thất bại không để URL hết hạn nằm mãi; spec "Hành vi 5"). OFFLINE (Google giả có mã lỗi theo place). Fixture venue, mọi vendor có ảnh tuổi 26 ngày (>= ngưỡng 15 và >= SHOW=25 ẩn lúc hiển thị):
  f1: Photo media trả 400 (name hết hạn); f2: Place Details trả 403; f3: Place Details trả 200 nhưng KHÔNG còn ảnh; f4: bình thường.
Chạy `refresh_photos.py --all --max-photos 1 --now <T>` (cờ mặc định). Mong đợi:
  A. f4: ảnh mới (fetched_at = --now). f3 (Google không còn ảnh): google_photos = [] (URL cũ không nằm lại), tính vào no_photos chứ không phải lỗi.
  B. f1, f2 (lỗi): giữ nguyên bản ghi cũ (không xoá mù), mỗi vendor lỗi chỉ bị thử MỘT lượt trong lần chạy (f1: 1 details + 1 media; f2: 1 details), thoát 1 (lỗi phải làm run đỏ).
  C. Dòng `PHOTO_STALE ids=f1,f2` (vendor sau lần chạy vẫn có ảnh tuổi >= SHOW ngày, theo id tăng dần) và `PHOTO_AGE vendors=<n> max_days=<x> over_hide=2 hide_days=<SHOW>` (n = vendor còn ảnh sau lần chạy = 3).
  D. Chạy lại ngay (cùng --now): f4 (vừa mới) và f3 (hết ảnh, không còn google_photos) KHÔNG bị gọi Google nữa; chỉ f1, f2 được thử lại (lần chạy tuần sau của workflow là lần thử lại; không vòng thử trong cùng lần).
  E. `PHOTO_STALE` rỗng thì không in dòng đó, và `over_hide=0`: chạy sau khi sửa lỗi (fixture không còn mã lỗi) => f1, f2 có ảnh mới, thoát 0, không PHOTO_STALE.
In PASS hoặc FAIL <lý do>; thoát 0/1."""
import copy, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _t276 as x
t = x.t

vs = [x.gv("f%d" % i, "Q%d" % i, x.SHOW_DAYS + 1) for i in (1, 2, 3, 4)]
ex = {"Q1": {"media_status": 400}, "Q2": {"details_status": 403}, "Q3": {"nphotos": 0}}
bad = []
r = t.Root({"venue": copy.deepcopy(vs)})
b = {v["id"]: copy.deepcopy(v) for v in r.vendors()}
rc, out, calls = x.refresh(r, x.fx(x.places_for(vs, **ex)))
a = {v["id"]: v for v in r.vendors()}
# A
if (a["f4"].get("google_photos") or [{}])[0].get("fetched_at") != x.iso(x.NOW):
    bad.append("A: f4 không có ảnh mới")
if a["f3"].get("google_photos") != []:
    bad.append("A: f3 (Google không còn ảnh) phải có google_photos = [], có %r" % (a["f3"].get("google_photos"),))
# B
if a["f1"] != b["f1"] or a["f2"] != b["f2"]:
    bad.append("B: vendor lỗi bị đổi bản ghi")
per = {}
for cl in calls:
    per.setdefault(x.pid_of_call(cl), []).append(cl["kind"])
if per.get("Q1") != ["details", "media"] or per.get("Q2") != ["details"]:
    bad.append("B: số lượt thử trong một lần chạy: Q1=%s (cần details,media) Q2=%s (cần details)" % (per.get("Q1"), per.get("Q2")))
if rc != 1:
    bad.append("B: có lỗi mà thoát %d (cần 1)" % rc)
# C
st = x.kv(out, "PHOTO_STALE")
if not st or st[-1].get("ids") != "f1,f2":
    bad.append("C: PHOTO_STALE = %s, cần ids=f1,f2" % st)
pa = x.kv(out, "PHOTO_AGE")
if not pa or pa[-1].get("over_hide") != "2" or pa[-1].get("hide_days") != str(x.SHOW_DAYS) or pa[-1].get("vendors") != "3":
    bad.append("C: PHOTO_AGE = %s, cần vendors=3 over_hide=2 hide_days=<SHOW>" % pa)
# D
rc2, out2, calls2 = x.refresh(r, x.fx(x.places_for(vs, **ex)))
if sorted({x.pid_of_call(cl) for cl in calls2}) != ["Q1", "Q2"]:
    bad.append("D: lần chạy lại gọi %s, cần chỉ Q1, Q2" % sorted({x.pid_of_call(cl) for cl in calls2}))
# E
rc3, out3, calls3 = x.refresh(r, x.fx(x.places_for(vs)))
a3 = {v["id"]: v for v in r.vendors()}
if rc3 != 0 or any((a3[k].get("google_photos") or [{}])[0].get("fetched_at") != x.iso(x.NOW) for k in ("f1", "f2")) or x.kv(out3, "PHOTO_STALE"):
    bad.append("E: sau khi hết lỗi: rc=%d, f1/f2 chưa có ảnh mới hoặc còn PHOTO_STALE" % rc3)
pa3 = x.kv(out3, "PHOTO_AGE")
if not pa3 or pa3[-1].get("over_hide") != "0":
    bad.append("E: PHOTO_AGE over_hide phải = 0 (có %s)" % pa3)
t.done(bad, "lỗi giữ nguyên + một lượt thử + PHOTO_STALE/PHOTO_AGE; hết ảnh thì xoá URL cũ; thử lại ở lần chạy sau")
