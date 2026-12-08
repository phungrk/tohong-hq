#!/usr/bin/env python3
"""T-276 tiêu chí 4 (chứng minh request/tháng <= hạn mức ở số vendor hiện tại và gấp đôi; spec "Số liệu thiết kế" và "Hành vi 4"). OFFLINE, mô phỏng 14 tuần chạy hằng tuần
bằng ĐÚNG lệnh CLI mặc định (`refresh_photos.py --all --max-photos 1 --now <T>`, KHÔNG truyền cờ trần/ngưỡng: mặc định của công cụ chính là thiết kế), Google giả, đồng hồ --now.
Kịch bản: ngày 2026-12-08 12:00 UTC mọi ảnh vừa được lấy (tuổi 0–2 ngày, như sau lần chạy tay của ADR-183); tháng 12 đã dùng 416 request ảnh (số thật của sổ HQ);
lần chạy đầu 2026-12-11 19:17 UTC, rồi mỗi 7 ngày; sau mỗi lần chạy stdout được lưu thành log trong run-logs (như bước tee của workflow) nên sổ tháng tích luỹ.
Đo, với N = 410 (hiện tại) và N = 820 (gấp đôi):
  A. Mỗi THÁNG LỊCH (UTC): tổng request ảnh (log đã có + mọi lần chạy mô phỏng) <= 950.   (bằng chứng "không vượt hạn mức", không phụ thuộc N)
  B. Không lần làm mới nào xảy ra khi ảnh trẻ hơn 15 ngày (không tốn request vô ích); mỗi lần chạy <= 240 request.
  C. Độ phủ = tỉ lệ vendor có ảnh tuổi < 18 ngày tại thời điểm sinh pool (3 ngày sau mỗi lần chạy), từ tuần thứ 6: N=410: trung bình >= 0,65 và thấp nhất >= 0,45;
     N=820: trung bình >= 0,30 và thấp nhất >= 0,20. (Sàn lấy từ mô phỏng thiết kế trừ biên; xuống dưới sàn nghĩa là chọn lô/cổng kém hơn thiết kế.)
  D. Không ảnh nào của vendor "hiện ra" (tuổi < 18 tại lúc sinh pool) quá 24,99 ngày tại lúc sinh pool kế tiếp (7 ngày sau): suy ra từ C, kiểm trực tiếp bằng số liệu.
In PASS hoặc FAIL <lý do> kèm số đo; thoát 0/1. Chạy khoảng 1–3 phút."""
import copy, os, random, sys
from datetime import datetime, timedelta, timezone
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _t276 as x
t = x.t

HIDE, WEEKS, REGEN_LAG = 18, 14, 3
T0 = datetime(2026, 12, 8, 12, 0, tzinfo=timezone.utc)
FIRST = datetime(2026, 12, 11, 19, 17, tzinfo=timezone.utc)
FLOORS = {410: (0.65, 0.45), 820: (0.30, 0.20)}
bad, notes = [], []


def age_days(fetched, at):
    return (at - datetime.fromisoformat(fetched.replace("Z", "+00:00"))).total_seconds() / 86400


def simulate(N):
    rnd = random.Random(276)
    vs = [x.gv("v%04d" % i, "P%04d" % i, 0, now=T0 - timedelta(seconds=rnd.random() * 2 * 86400)) for i in range(N)]
    r = t.Root({"venue": copy.deepcopy(vs)})
    F = x.fx(x.places_for(vs))
    x.write_log(r, T0, 205, 211, name="20261208-120000-run-1-refresh.log")        # 416 đã dùng tháng 12
    month_used = {"2026-12": 416}
    cov, refreshed_young, max_run = [], 0, 0
    prev = {v["id"]: v["google_photos"][0]["fetched_at"] for v in r.vendors()}
    for k in range(WEEKS):
        now = FIRST + timedelta(days=7 * k)
        rc, out, calls = x.refresh(r, F, now=now)
        if rc not in (0, 1):
            x.fail("N=%d tuần %d: thoát %d: %s" % (N, k, rc, out[-200:]))
        n = len(calls)
        max_run = max(max_run, n)
        mk = now.strftime("%Y-%m")
        month_used[mk] = month_used.get(mk, 0) + n
        x.write_log(r, now, 0, 0, name="%s-run-%d-refresh.log" % (now.strftime("%Y%m%d-%H%M%S"), 100 + k), text=out)
        cur = {v["id"]: v["google_photos"][0]["fetched_at"] if v.get("google_photos") else None for v in r.vendors()}
        for vid, f in cur.items():
            if f and f != prev[vid] and age_days(prev[vid], now) < x.MIN_AGE_DAYS - 1e-6:
                refreshed_young += 1
        prev = {k2: (v2 or prev[k2]) for k2, v2 in cur.items()}
        g = now + timedelta(days=REGEN_LAG)
        ages = [age_days(f, g) for f in cur.values() if f]
        shown = [a for a in ages if a < HIDE]
        cov.append((len(shown) / N, max(shown) if shown else 0))
    return month_used, cov, refreshed_young, max_run


for N in (410, 820):
    mu, cov, young, mx = simulate(N)
    over = {m: v for m, v in mu.items() if v > x.CAP_FREE}
    if over:
        bad.append("N=%d: tháng vượt 950: %s" % (N, over))
    if young:
        bad.append("N=%d: %d lần làm mới ảnh trẻ hơn 15 ngày" % (N, young))
    if mx > 240:
        bad.append("N=%d: một lần chạy tốn %d request > 240" % (N, mx))
    tail = [c[0] for c in cov[6:]]
    mean, low = sum(tail) / len(tail), min(tail)
    fm, fl = FLOORS[N]
    if mean < fm or low < fl:
        bad.append("N=%d: độ phủ trung bình %.2f (sàn %.2f), thấp nhất %.2f (sàn %.2f)" % (N, mean, fm, low, fl))
    worst = max(c[1] for c in cov) + 7
    if worst >= 25:
        bad.append("N=%d: ảnh hiện ra tới %.1f ngày trước lần sinh pool kế (cần < 25)" % (N, worst))
    notes.append("N=%d: tháng %s; phủ TB %.2f, thấp nhất %.2f; tuổi hiện tối đa %.1f" % (N, ",".join("%s=%d" % kv for kv in sorted(mu.items()) if kv[1]), mean, low, worst))
t.done(bad, " | ".join(notes))
