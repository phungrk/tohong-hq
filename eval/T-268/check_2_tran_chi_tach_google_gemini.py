#!/usr/bin/env python3
"""Tiêu chí 2: trần chi TÁCH. Google (Text Search 0,040, Place Details ảnh 0,007, Photo media 0,007; tính gộp, không trừ hạn mức miễn phí) <= 10,00 USD LUỸ KẾ cả việc; Gemini (token vào 0,50/M, token ra 3,00/M,
vào = promptTokenCount + toolUsePromptTokenCount, ra = candidatesTokenCount + thoughtsTokenCount) <= 1,00 USD LUỸ KẾ cả việc. Hai trần độc lập. Cờ sai thì thoát 2 trước mọi request. Trần chặn TRƯỚC khi gửi
(dự phòng 0,010 USD cho một lượt Gemini thường, 0,100 USD cho lượt tra web). Mỗi request ghi một dòng sổ trong <usage-root>/T-268/*.log. Offline. Thoát 0 = đạt."""
import sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []

base, pool = write_world()
for flag, val, code in (("--max-usd-google", "10.01", "P268_CAP_TOO_HIGH max_usd_google"), ("--max-usd-gemini", "1.01", "P268_CAP_TOO_HIGH max_usd_gemini"),
                        ("--max-usd-google", "abc", "P268_CAP_INVALID max_usd_google"), ("--max-usd-gemini", "-1", "P268_CAP_INVALID max_usd_gemini"),
                        ("--max-usd-google", "nan", "P268_CAP_INVALID max_usd_google"), ("--max-usd-gemini", "inf", "P268_CAP_INVALID max_usd_gemini")):
    r = run_tool("discover", [flag, val], fake=world_fake(), base=base, pool=pool)
    if r.rc != 2 or code not in r.out or r.log: bad.append("%s %s: cần thoát 2 + %r + 0 request (rc=%s, %d request)" % (flag, val, code, r.rc, len(r.log)))
r = run_tool("discover", ["--max-usd-google", "10", "--max-usd-gemini", "1"], fake=world_fake(), base=base, pool=pool)
if r.rc != 0: bad.append("trần đúng bằng mức tối đa (10, 1) phải được nhận: rc=%s" % r.rc)

# trần Google chặn tìm, không chặn Gemini; mỗi lượt có một dòng sổ
r, _, _ = std_discover(["--max-usd-google", "0.40"])
n = len(r.search())
if n != 10: bad.append("--max-usd-google 0.40 phải dừng ở đúng 10 lượt tìm, có %d" % n)
if "P268_STOP usd_google" not in r.out: bad.append("thiếu dòng P268_STOP usd_google")
rep = r.public() or {}
if (rep.get("stopped_by") or {}).get("search") != "usd_google": bad.append("report.stopped_by.search phải 'usd_google': %s" % rep.get("stopped_by"))
if not r.gemini(): bad.append("Google hết trần không được chặn Gemini (kết quả đã có vẫn phải chấm)")
usd, cnt = google_usd(r.usage_lines())
if cnt["search"] != n: bad.append("sổ có %d dòng GOOGLE_REQUEST kind=search nhưng đã gửi %d lượt" % (cnt["search"], n))
gl = r.usage_lines("GEMINI_REQUEST")
if len(gl) != len(r.gemini()): bad.append("sổ có %d dòng GEMINI_REQUEST nhưng đã gửi %d lượt Gemini (kể cả retry)" % (len(gl), len(r.gemini())))

# trần Google LUỸ KẾ: sổ có sẵn 240 lượt tìm (9,60 USD) thì chỉ còn 10 lượt
root = tmp(); usage = os.path.join(root, "run-logs")
seed_usage(usage, ["GOOGLE_REQUEST run=seed kind=search"] * 240)
r, _, _ = std_discover([], root=root, usage=usage)
if len(r.search()) != 10: bad.append("sổ có sẵn 9,60 USD: còn đúng 10 lượt tìm, có %d" % len(r.search()))

# trần Gemini LUỸ KẾ và độc lập với Google: sổ có sẵn 0,995 USD Gemini thì không gửi lượt Gemini nào, Google tìm đủ
root = tmp(); usage = os.path.join(root, "run-logs")
seed_usage(usage, ["GEMINI_RESPONSE run=seed input_tokens=1990000 output_tokens=0 search_queries=0"])
r, _, _ = std_discover([], root=root, usage=usage)
if len(r.gemini()) != 0: bad.append("Gemini đã dùng 0,995 + dự phòng 0,010 > 1,00: không được gửi lượt nào, có %d" % len(r.gemini()))
if len(r.search()) != WORLD_SEARCH_REQ: bad.append("hết trần Gemini không được làm giảm Google: %d lượt tìm" % len(r.search()))
rep = r.public() or {}
if (rep.get("stopped_by") or {}).get("gemini") != "usd_gemini": bad.append("report.stopped_by.gemini phải 'usd_gemini': %s" % rep.get("stopped_by"))
if (rep.get("classes") or {}).get("chua_cham") != WORLD_GEMINI_CAND: bad.append("ứng viên chưa chấm phải vào lớp chua_cham (%d), có %s" % (WORLD_GEMINI_CAND, (rep.get("classes") or {}).get("chua_cham")))
if "P268_STOP usd_gemini" not in r.out: bad.append("thiếu dòng P268_STOP usd_gemini")

# trần Gemini chặn trước khi gửi: mỗi lượt thường tốn đúng 0,010 USD (20000 token vào); trần 0,05
f = world_fake(); f["gemini_usage"] = {"plain": {"in": 20000, "out": 0, "q": 0}, "grounded": {"in": 20000, "out": 0, "q": 1}}
r, _, _ = std_discover(["--max-usd-gemini", "0.05"], fake=f)
spent = gem_usd(r.usage_lines())
if spent > 0.05 + 1e-9: bad.append("chi Gemini ghi trong sổ %.4f vượt trần 0.05" % spent)
if not (3 <= len(r.gemini()) <= 5): bad.append("trần 0,05 với lượt 0,010: phải gửi 3 đến 5 lượt, có %d" % len(r.gemini()))
if (r.public() or {}).get("usd_gemini") is None or abs((r.public() or {}).get("usd_gemini") - spent) > 1e-6: bad.append("report.usd_gemini phải bằng chi trong sổ (%.6f)" % spent)

# tra web quá hạn mức miễn phí tháng (5000 truy vấn/tháng, biên 50, 0,014/truy vấn) tính vào Gemini
root = tmp(); usage = os.path.join(root, "run-logs")
seed_usage(usage, ["GEMINI_RESPONSE run=other input_tokens=0 output_tokens=0 search_queries=5000"], name="%s01T000000-run-other-x.log" % __import__("time").strftime("%Y%m"), batch="T-219")
f = world_fake(); f["gemini_usage"] = {"plain": {"in": 300, "out": 40, "q": 0}, "grounded": {"in": 300, "out": 40, "q": 2}}
r, _, _ = std_discover(["--max-usd-gemini", "0.30"], fake=f, root=root, usage=usage)
rep = r.public() or {}
g = (rep.get("gemini_calls") or {}).get("grounded")
if g is None or g > 3: bad.append("gemini_calls.grounded sai: %s" % rep.get("gemini_calls"))
if (rep.get("usd_gemini") or 0) < 0.014 * 2 * (g or 0) - 1e-6: bad.append("truy vấn tra web quá hạn mức miễn phí phải tính 0,014 mỗi truy vấn vào usd_gemini: %s" % rep.get("usd_gemini"))
done(bad, "cờ trần sai thoát 2 trước mọi request; Google 10 USD và Gemini 1 USD luỹ kế, tách bạch, chặn trước khi gửi; mỗi request có dòng sổ")
