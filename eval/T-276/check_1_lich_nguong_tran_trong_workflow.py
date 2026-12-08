#!/usr/bin/env python3
"""T-276 tiêu chí 1 (lịch + ngưỡng + trần trong workflow; spec products/T-276-lam-moi-anh-google-theo-tuoi.md, mục "Số liệu thiết kế" và "Hành vi 1"). TĨNH, không mạng.
Đọc tohong/.github/workflows/refresh-vendor-photos.yml và kiểm số học tuổi ảnh:
  p = chu kỳ lớn nhất giữa hai lần cron (ngày); a = ngưỡng --min-age-days hiệu lực khi chạy theo lịch; L = 3 (trễ merge + sinh pool); G = 7 (chu kỳ sinh pool tối đa); H_ASSUMED = 28, BIÊN = 3.
  (1) có cron, mọi lần cron cách nhau <= 7 ngày (lịch tháng hoặc "ngày 1" => FAIL);
  (2) a + p + L <= SHOW (SHOW, a lấy từ params.json qua bảng "Ngưỡng theo hạn H": H=28 => a=15, SHOW=25) và a bằng đúng giá trị của bảng; ở H>=28 còn a >= 2p + 1 (biên 1 ngày cho giờ chạy lệch);
  (3) mọi lệnh refresh_photos.py trong workflow: --max-photos ra 1, KHÔNG đặt --min-age-days cứng khác a, --max-requests <= 240, --monthly-cap (nếu có) <= 950, không có --cap-usd;
  (4) có bước tên bắt đầu "Cổng: PR làm mới đang mở" đứng TRƯỚC bước có GOOGLE_MAPS_API_KEY (không chạy Google khi PR làm mới tuần trước chưa merge, vì sổ hạn mức chỉ thấy log sau merge); bước này in `PHOTO_SKIPPED_OPEN_PR` khi bỏ qua (ồn, Capu/Chief thấy) và chỉ chặn bước Google, không chặn bước kích hoạt pool;
  (5) bước "Kích hoạt pool ở tohong-back" vẫn gắn với PR làm mới (SHA + nhánh của PR, cổng sync-vendor-pool.yml cần SHA 40 ký tự và nhánh refresh-photos/…). KHÔNG còn yêu cầu sinh pool hằng tuần (v2: ẩn ảnh theo tuổi làm ở tohong-back lúc phục vụ, check_7).
In PASS hoặc FAIL <lý do>; thoát 0/1."""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import yaml
except ImportError:
    print("FAIL thiếu PyYAML"); sys.exit(1)
import _t276 as x

repo = x.c.tohong()
p = os.path.join(repo, ".github", "workflows", "refresh-vendor-photos.yml")
if not os.path.isfile(p):
    x.fail("không thấy %s" % p)
w = yaml.safe_load(open(p, encoding="utf-8"))
on = w.get("on") or w.get(True) or {}
bad = []


def fld(spec, lo, hi):
    out = set()
    for part in spec.split(","):
        step = 1
        if "/" in part:
            part, s = part.split("/"); step = int(s)
        if part == "*":
            a, b = lo, hi
        elif "-" in part:
            a, b = map(int, part.split("-"))
        else:
            a = b = int(part)
            if "/" in spec and part.isdigit(): b = hi
        out.update(range(a, b + 1, step))
    return out


def max_gap(cron):
    f = cron.split()
    if len(f) != 5:
        return None
    mi, hr, dom, mon, dow = f
    if mon != "*":
        return 999
    if dom != "*":
        return 31 if dow == "*" else 999   # lịch theo ngày trong tháng: >= 28 ngày
    days = sorted({d % 7 for d in fld(dow, 0, 7)}) if dow != "*" else list(range(7))
    gaps = [(days[(i + 1) % len(days)] - d) % 7 or 7 for i, d in enumerate(days)]
    return max(gaps)


crons = [s.get("cron") for s in (on.get("schedule") or []) if isinstance(s, dict)]
if not crons:
    bad.append("workflow không có lịch cron (chỉ chạy tay thì ảnh hết hạn mà không ai nhớ)")
pp = max([max_gap(cr) or 999 for cr in crons] or [999])
if crons and pp > 7:
    bad.append("cron %s cách nhau tối đa %s ngày (>7)" % (crons, pp))

inp = (on.get("workflow_dispatch") or {}).get("inputs") or {}
a_in = str((inp.get("min_age_days") or {}).get("default", ""))
steps = [s for j in (w.get("jobs") or {}).values() for s in (j.get("steps") or [])]
cmds = [(s, l) for s in steps for l in str(s.get("run") or "").splitlines() if re.search(r"python3?\s+refresh_photos\.py", l) and "--dry-run" not in l]
if not cmds:
    bad.append("không có lệnh refresh_photos.py (chạy thật)")
a = None
for s, l in cmds:
    m = re.search(r"--min-age-days\s+(\$\{\{[^}]*\}\}|\S+)", l)
    if m:
        v = m.group(1)
        if re.fullmatch(r"[\d.]+", v):
            a = float(v)
        elif re.fullmatch(r"\$\{\{\s*github\.event\.inputs\.min_age_days\s*\|\|\s*'([\d.]+)'\s*\}\}", v):
            a = float(re.search(r"'([\d.]+)'", v).group(1))
            if a_in and float(a_in) != a:
                bad.append("min_age_days mặc định của input (%s) khác giá trị khi chạy theo lịch (%s)" % (a_in, a))
        else:
            bad.append("--min-age-days %s: không phải số cố định hay biểu thức inputs || 'số'" % v)
    elif a_in:
        a = float(a_in)  # không truyền cờ: dùng mặc định của công cụ, kiểm riêng ở check_2
    mp = re.findall(r"--max-photos\s+(\$\{\{[^}]*\}\}|\S+)", l)
    if not mp or any(not (z == "1" or re.fullmatch(r"\$\{\{\s*github\.event\.inputs\.max_photos\s*\|\|\s*'1'\s*\}\}", z)) for z in mp):
        bad.append("--max-photos không ra 1 khi chạy theo lịch: %s" % mp)
    mr = re.findall(r"--max-requests\s+(\d+)", l)
    if not mr or any(int(z) > 240 for z in mr):
        bad.append("--max-requests %s (cần số <= 240 mỗi lần chạy)" % mr)
    mc = re.findall(r"--monthly-cap\s+(\d+)", l)
    if any(int(z) > 950 for z in mc):
        bad.append("--monthly-cap %s > 950 (chạm tiền: phải có quyết định của Capu, rồi sửa spec)" % mc)
    if "--cap-usd" in l:
        bad.append("lệnh theo lịch dùng --cap-usd (đường trần USD là của việc chạy tay có Capu duyệt)")
if a is None:
    bad.append("không xác định được ngưỡng tuổi khi chạy theo lịch (đặt --min-age-days hoặc input min_age_days mặc định)")
elif crons and pp <= 7:
    if a + pp + x.L_DAYS > x.SHOW_DAYS:
        bad.append("a + p + L = %g + %d + %d = %g > %d: ảnh có thể được thay quá tuổi ẩn" % (a, pp, x.L_DAYS, a + pp + x.L_DAYS, x.SHOW_DAYS))
    if a != x.MIN_AGE_DAYS:
        bad.append("a = %g khác ngưỡng của bảng cho H=%s (%d)" % (a, x.H_REAL, x.MIN_AGE_DAYS))
    if x.H_REAL >= 28 and a < 2 * pp + 1:
        bad.append("a = %g < 2p + 1 = %d: làm mới dày hơn cần, tốn request vô ích" % (a, 2 * pp + 1))

qi = next((i for i, s in enumerate(steps) if str(s.get("name", "")).startswith("Cổng: PR làm mới đang mở")), None)
ki = next((i for i, s in enumerate(steps) if "GOOGLE_MAPS_API_KEY" in str(s.get("env", ""))), None)
if qi is None:
    bad.append("thiếu bước 'Cổng: PR làm mới đang mở…'")
elif ki is not None and qi > ki:
    bad.append("bước 'Cổng: PR làm mới đang mở' đứng sau bước có khoá Google")
if qi is not None:
    gt = str(steps[qi].get("run", ""))
    if "PHOTO_SKIPPED_OPEN_PR" not in gt:
        bad.append("bước 'Cổng: PR làm mới đang mở' không in PHOTO_SKIPPED_OPEN_PR khi bỏ qua (chặn phải ồn)")
trig = next((s for s in steps if "tohong-back" in str(s.get("name", "")) and "pool" in str(s.get("name", "")).lower()), None)
if trig is None:
    bad.append("thiếu bước kích hoạt pool ở tohong-back")
elif "pull-request-head-sha" not in str(trig.get("if", "")) or "sync-vendor-pool.yml" not in str(trig.get("run", "")):
    bad.append("bước kích hoạt pool phải gắn với PR làm mới (head sha + nhánh) và gọi sync-vendor-pool.yml")
if bad:
    print("FAIL " + "; ".join(bad)); sys.exit(1)
print("PASS cron cách nhau <= %d ngày, ngưỡng %g ngày (a+p+L=%g <= SHOW), trần/lần <= 240, hạn mức tháng <= 950, cổng PR mở ồn" % (pp, a, a + pp + x.L_DAYS))
