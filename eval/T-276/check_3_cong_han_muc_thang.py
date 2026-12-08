#!/usr/bin/env python3
"""T-276 tiêu chí 3 (cổng hạn mức tháng nằm TRONG công cụ; spec "Hành vi 3"). OFFLINE. `refresh_photos.py --all --max-photos 1 --now 2027-01-15T12:00:00Z` đọc sổ run-logs của THÁNG của --now
(cùng bộ đếm usage.read_usage: photo_details + photo_media của mọi log trong tháng, kể cả workflow khác) và tự tính
  allowed = max(0, --monthly-cap (mặc định 950) - đã_dùng - --reserve-other (mặc định 50));   trần hiệu lực = min(--max-requests, allowed).
In dòng `PHOTO_QUOTA month=2027-01 cap=950 used=<n> reserve=50 allowed=<n> run_max=<n>`. Fixture: 6 vendor đủ điều kiện làm mới (tuổi 20..25), mỗi vendor 2 request.
  A. Đã dùng 940: allowed=0 => 0 lượt Google, thoát 1, in `PHOTO_QUOTA_BLOCKED`, vendor nguyên byte (chặn thì phải ồn: run đỏ, Capu thấy).
  B. Đã dùng 890: allowed=10 => đúng 10 request (details=5, media=5), 5 vendor (cũ nhất trước), thoát 0, `PHOTO_BACKLOG eligible_left=1`; dòng GOOGLE_USAGE cuối khớp (photo_details=5 photo_media=5).
  C. Cờ: `--monthly-cap 9 --reserve-other 0` (đã dùng 0, --max-requests 1000): allowed=9 => 8 request (4 vendor), KHÔNG làm dở vendor thứ 5.
  D. Log THÁNG TRƯỚC (20261231-…, 960 request) không tính: allowed đầy đủ => cả 6 vendor (12 request) với cờ mặc định.
  E. Log hỏng (tên có `-run-<số>-`, không có GOOGLE_REQUEST lẫn GOOGLE_USAGE) trong tháng: allowed=0, 0 lượt Google, thoát 1, in USAGE_LOG_UNREADABLE (như plan_batch.py/inv-036: không đếm được thì đóng cổng).
  F. `--dry-run` khi đã dùng 940: 0 lượt, thoát 0, vẫn in PHOTO_QUOTA allowed=0 (xem trước không đỏ).
  H. Không đếm đôi: stdout của một lần chạy thật (5 vendor, 10 request, có cả dòng GOOGLE_REQUEST lẫn GOOGLE_USAGE) lưu làm log như bước tee của workflow thì lần chạy kế đọc `used=10`, không 20
     (dòng GOOGLE_USAGE của refresh_photos.py mang `run=` cùng giá trị với GOOGLE_REQUEST của lần chạy đó; hiện usage.count_log đếm cả hai nên sổ tháng đang phình gấp đôi cho log làm mới ảnh).
  G. `--cap-usd` (đường việc có trần USD của Capu, vd T-241) KHÔNG chịu cổng tháng này: đã dùng 940 vẫn chạy theo trần USD (không in PHOTO_QUOTA_BLOCKED).
In PASS hoặc FAIL <lý do>; thoát 0/1."""
import copy, os, sys
from datetime import timedelta
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _t276 as x
t = x.t

vs = [x.gv("v%d" % i, "P%d" % i, 20 + i) for i in range(6)]      # tuổi 20..25: v5 cũ nhất
bad = []


def fresh(used=None, name=None, text=None, when=None, **kw):
    r = t.Root({"venue": copy.deepcopy(vs)})
    if used is not None:
        x.write_log(r, when or (x.NOW - timedelta(days=3)), used // 2, used - used // 2, name=name)
    if text is not None:
        x.write_log(r, x.NOW - timedelta(days=2), 0, 0, name="20270113-000000-run-77-refresh.log", text=text)
    return r, x.fx(x.places_for(vs))


def quota(out):
    q = x.kv(out, "PHOTO_QUOTA")
    return q[-1] if q else {}


# A
r, F = fresh(940); b = r.vendors()
rc, out, calls = x.refresh(r, F, "--max-requests", "240")
q = quota(out)
if calls or rc != 1 or "PHOTO_QUOTA_BLOCKED" not in out or q.get("allowed") != "0" or q.get("used") != "940" or q.get("cap") != "950" or q.get("reserve") != "50" or q.get("month") != "2027-01":
    bad.append("A: used=940 phải chặn: calls=%d rc=%d quota=%s blocked=%s" % (len(calls), rc, q, "PHOTO_QUOTA_BLOCKED" in out))
if r.vendors() != b:
    bad.append("A: bị chặn mà vendors.json đổi")
# B
r, F = fresh(890)
rc, out, calls = x.refresh(r, F, "--max-requests", "240")
q = quota(out)
if len(calls) != 10 or t.n_kind(calls, "details") != 5 or t.n_kind(calls, "media") != 5 or rc != 0 or q.get("allowed") != "10" or q.get("run_max") != "10":
    bad.append("B: used=890: calls=%d (d=%d m=%d) rc=%d quota=%s, cần 10 (5+5), rc 0, allowed=10 run_max=10" % (len(calls), t.n_kind(calls, "details"), t.n_kind(calls, "media"), rc, q))
if [x.pid_of_call(c) for c in calls if c["kind"] == "details"] != ["P5", "P4", "P3", "P2", "P1"]:
    bad.append("B: thứ tự phải cũ nhất trước (P5..P1)")
bl = x.kv(out, "PHOTO_BACKLOG")
if not bl or bl[-1].get("eligible_left") != "1":
    bad.append("B: thiếu PHOTO_BACKLOG eligible_left=1")
u = t.usage(out)
if not u or u.get("photo_details") != 5 or u.get("photo_media") != 5:
    bad.append("B: GOOGLE_USAGE cuối = %s, cần photo_details=5 photo_media=5" % u)
# C
r, F = fresh()
rc, out, calls = x.refresh(r, F, "--monthly-cap", "9", "--reserve-other", "0", "--max-requests", "1000")
if len(calls) != 8 or t.n_kind(calls, "details") != 4 or t.n_kind(calls, "media") != 4 or quota(out).get("allowed") != "9":
    bad.append("C: cap 9: calls=%d (d=%d m=%d) allowed=%s, cần 8 (4+4) và allowed=9" % (len(calls), t.n_kind(calls, "details"), t.n_kind(calls, "media"), quota(out).get("allowed")))
# D
r, F = fresh(960, name="20261231-120000-run-5-refresh.log", when=x.NOW - timedelta(days=15))
rc, out, calls = x.refresh(r, F)
if len(calls) != 12 or rc != 0 or quota(out).get("used") != "0":
    bad.append("D: log tháng trước bị tính: calls=%d rc=%d quota=%s, cần 12, rc 0, used=0" % (len(calls), rc, quota(out)))
# E
r, F = fresh(text="chạy bị huỷ giữa chừng, không có dòng usage\n"); b = r.vendors()
rc, out, calls = x.refresh(r, F)
if calls or rc != 1 or "USAGE_LOG_UNREADABLE" not in out or r.vendors() != b:
    bad.append("E: log hỏng: calls=%d rc=%d unreadable=%s (cần 0 lượt, rc 1, USAGE_LOG_UNREADABLE)" % (len(calls), rc, "USAGE_LOG_UNREADABLE" in out))
# F
r, F = fresh(940); b = r.vendors()
rc, out, calls = x.refresh(r, F, "--dry-run")
if calls or rc != 0 or quota(out).get("allowed") != "0" or r.vendors() != b:
    bad.append("F: dry-run khi hết hạn mức: calls=%d rc=%d quota=%s, cần 0 lượt, rc 0, allowed=0" % (len(calls), rc, quota(out)))
# G
r, F = fresh(940)
rc, out, calls = x.refresh(r, F, "--cap-usd", "2", "--batch", "T-276", "--usage-root", "run-logs", "--max-requests", "4")
if not calls or "PHOTO_QUOTA_BLOCKED" in out:
    bad.append("G: đường --cap-usd bị cổng tháng chặn (calls=%d): nó có trần USD riêng của Capu" % len(calls))
# H
r, F = fresh()
rc, out, calls = x.refresh(r, F)
x.write_log(r, x.NOW - timedelta(days=1), 0, 0, name="20270114-120000-run-4242-refresh.log", text=out)
rc, out2, _ = x.refresh(r, x.fx(x.places_for(vs)), "--dry-run")
if len(calls) != 12 or quota(out2).get("used") != "12":
    bad.append("H: lần chạy 6 vendor (12 request) rồi lưu log: used=%s (cần 12; 24 nghĩa là đếm đôi REQUEST + USAGE), calls=%d" % (quota(out2).get("used"), len(calls)))
t.done(bad, "cổng tháng: chặn khi hết (rc 1, ồn), cắt đúng allowed không dở dang, tháng trước không tính, log hỏng đóng cổng, dry-run êm, --cap-usd không bị chặn, không đếm đôi log")
