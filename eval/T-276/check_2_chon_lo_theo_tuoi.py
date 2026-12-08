#!/usr/bin/env python3
"""T-276 tiêu chí 2 (chọn lô theo tuổi; spec "Hành vi 2"). OFFLINE (Google giả, đồng hồ --now). Chạy ĐÚNG lệnh CLI `refresh_photos.py --all --max-photos 1 --now <T>` KHÔNG truyền --min-age-days
(kiểm mặc định 15 ngày của công cụ). Fixture venue (tuổi ảnh tính tới --now): a=1, b=5, c=14.5, d=15.5, e=18, f=24, g=27, h=31, i1/i2 (cùng tuổi 20, id khác nhau), u = có ảnh nhưng KHÔNG có fetched_at,
n = không có google_photos. Mong đợi:
  A. Ngưỡng mặc định 15: chỉ làm mới vendor có tuổi >= 15 hoặc tuổi không rõ (u, d, e, f, g, h, i1, i2); a, b, c, n KHÔNG bị gọi Google và nguyên byte.
  B. Thứ tự: tuổi không rõ trước, rồi tuổi giảm dần, bằng tuổi thì id tăng dần: u, h, g, f, i1, i2, e, d. Mỗi vendor đúng 1 Place Details rồi 1 media (1 ảnh).
  C. Ảnh mới: fetched_at đúng bằng --now (ISO UTC), uri khác uri cũ.
  D. Lô bị cắt: `--max-requests 5` (lẻ) làm đúng 2 vendor đầu (u, h) = 4 request (details=2, media=2), KHÔNG để vendor nào dở dang (có details mà không media); thoát 0 (cắt theo trần không phải lỗi);
     in `PHOTO_BACKLOG eligible_left=6`; vendor còn lại nguyên byte.
In PASS hoặc FAIL <lý do>; thoát 0/1."""
import copy, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _t276 as x
t = x.t

AGES = [("a", 1), ("b", 5), ("c", 14.5), ("d", 15.5), ("e", 18), ("f", 24), ("g", 27), ("h", 31), ("i2", 20), ("i1", 20)]
vs = [x.gv("v_" + k, "P_" + k, a) for k, a in AGES]
vs.append(x.gv("v_u", "P_u", 0, stamp=False))
vs.append(x.gv("v_n", "P_n", 0, photos=False))
vs[-1]["enrichment_log"] = [{"source": "google_maps", "place_id": "P_n"}]
EXPECT = ["v_u", "v_h", "v_g", "v_f", "v_i1", "v_i2", "v_e", "v_d"]
NOT = ["v_a", "v_b", "v_c", "v_n"]
bad = []


def snap(r):
    return {v["id"]: copy.deepcopy(v) for v in r.vendors()}


def fresh():
    r = t.Root({"venue": copy.deepcopy(vs)})
    return r, x.fx(x.places_for(vs))


r, F = fresh(); before = snap(r)
rc, out, calls = x.refresh(r, F, "--max-requests", "200")
order = []
for cl in calls:
    if cl["kind"] == "details":
        order.append("v_" + x.pid_of_call(cl)[2:])
if rc != 0:
    bad.append("A: thoát %d (cần 0): %s" % (rc, out[-200:]))
if order != EXPECT:
    bad.append("A/B: thứ tự/tập vendor gọi Google = %s, cần %s" % (order, EXPECT))
if t.n_kind(calls, "media") != len(EXPECT) or t.n_kind(calls, "details") != len(EXPECT) or len(calls) != 2 * len(EXPECT):
    bad.append("B: số lượt gọi %d (details=%d, media=%d), cần %d + %d" % (len(calls), t.n_kind(calls, "details"), t.n_kind(calls, "media"), len(EXPECT), len(EXPECT)))
after = snap(r)
for k in NOT:
    if after[k] != before[k]:
        bad.append("A: %s không thuộc diện làm mới nhưng bị đổi" % k)
for k in EXPECT:
    ph = (after[k].get("google_photos") or [{}])[0]
    if ph.get("fetched_at") != x.iso(x.NOW):
        bad.append("C: %s fetched_at = %r, cần %s" % (k, ph.get("fetched_at"), x.iso(x.NOW)))
    if ph.get("uri") == (before[k].get("google_photos") or [{}])[0].get("uri"):
        bad.append("C: %s uri không đổi" % k)

r2, F2 = fresh(); b2 = snap(r2)
rc2, out2, calls2 = x.refresh(r2, F2, "--max-requests", "5")
if rc2 != 0:
    bad.append("D: --max-requests 5 thoát %d (cắt theo trần không phải lỗi, cần 0): %s" % (rc2, out2[-200:]))
if len(calls2) != 4 or t.n_kind(calls2, "details") != 2 or t.n_kind(calls2, "media") != 2:
    bad.append("D: với trần 5 có %d request (details=%d, media=%d), cần 4 (2+2), không vendor dở dang" % (len(calls2), t.n_kind(calls2, "details"), t.n_kind(calls2, "media")))
if [x.pid_of_call(cl) for cl in calls2 if cl["kind"] == "details"] != ["P_u", "P_h"]:
    bad.append("D: hai vendor đầu lô phải là u rồi h")
bl = x.kv(out2, "PHOTO_BACKLOG")
if not bl or bl[-1].get("eligible_left") != "6":
    bad.append("D: thiếu dòng `PHOTO_BACKLOG eligible_left=6` (có: %s)" % bl)
a2 = snap(r2)
for k in ["v_g", "v_f", "v_i1", "v_i2", "v_e", "v_d"] + NOT:
    if a2[k] != b2[k]:
        bad.append("D: %s ở ngoài lô nhưng bị đổi" % k)
t.done(bad, "ngưỡng mặc định 15, thứ tự (không rõ → tuổi giảm → id), 1 details + 1 media mỗi vendor, không dở dang khi cắt trần, PHOTO_BACKLOG")
