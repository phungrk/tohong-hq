#!/usr/bin/env python3
"""Đối kháng T-266 (spec T-265 Hành vi 2, 7): khi Google trả place thiếu trường (không địa chỉ, không tên, không loại hình, SĐT quốc gia hỏng
-> lấy quốc tế) và khi lỗi 403 / lỗi mạng: công cụ không chết, tổng classes = unique_results, và stdout + public/ không mang tên, địa chỉ, SĐT,
loại hình, URL Maps của Google; khoá (GOOGLE_MAPS_API_KEY) không có ở stdout và mọi file dưới --out (kể cả private/). Offline, Google giả."""
import os, sys
ADV = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ADV, "..", "T-265"))
from _lib265 import *  # noqa: F401,F403

KEY = "AIzaSyLEAKPROBE0000000000000000000000000"[:39]
LIB = os.path.join(ADV, "lib")
SECRET = ["Nội Dung Bí Mật", "9 Bí Mật", "0909 999 888", "+84 909", "beauty_salon", "google.com/maps"]
bad = []
base, pool = write_world()


def mk(pid, **kw):
    p = {"id": pid, "displayName": {"text": "Nội Dung Bí Mật"}, "formattedAddress": "9 Bí Mật, Phường 5, Quận 3" + HCM, "businessStatus": "OPERATIONAL",
         "userRatingCount": 5, "types": ["beauty_salon"], "primaryType": "beauty_salon", "nationalPhoneNumber": "0909 999 888"}
    for k, v in kw.items():
        if v is None:
            p.pop(k, None)
        else:
            p[k] = v
    return p


def scan(r, tag):
    pubd = os.path.join(r.outdir, "public")
    pub = "".join(open(os.path.join(pubd, x), encoding="utf-8").read() for x in os.listdir(pubd)) if os.path.isdir(pubd) else ""
    allf = ""
    for dp, _, fs in os.walk(r.outdir):
        for f in fs:
            allf += open(os.path.join(dp, f), encoding="utf-8", errors="ignore").read()
    leak = [s for s in SECRET if s in r.out or s in pub]
    if leak:
        bad.append("%s: nội dung Google lên stdout/public: %s" % (tag, leak))
    if KEY in r.out or KEY in allf:
        bad.append("%s: khoá lộ" % tag)


places = [mk("Q1", formattedAddress=None), mk("Q2", displayName=None), mk("Q3", types=None, primaryType=None),
          mk("Q4", nationalPhoneNumber="(028) 1", internationalPhoneNumber="+84 909 999 888")]
fake = {"queries": {q: [[p for p in places]] for q in QUERIES}}
r = run_tool([], fake=fake, base=base, pool=pool, env_extra={"GOOGLE_MAPS_API_KEY": KEY})
rep = r.public()
if r.rc != 0 or not rep or rep["unique_results"] != 4 or sum(rep["classes"].values()) != 4:
    bad.append("place thiếu trường: rc=%s report=%s" % (r.rc, rep and rep.get("classes")))
scan(r, "place thiếu trường")
f = world_fake(); f["http_error"] = {"at": 2, "code": 403}
r = run_tool([], fake=f, base=base, pool=pool, env_extra={"GOOGLE_MAPS_API_KEY": KEY})
if r.rc != 1 or not r.public() or r.public()["stopped_by"] != "http_403":
    bad.append("403: rc=%s" % r.rc)
scan(r, "403")
r = run_tool([], fake=fake, base=base, pool=pool, env_extra={"GOOGLE_MAPS_API_KEY": KEY, "PYTHONPATH": LIB, "T266_RAISE_AT": "3", "T266_RAISE_MSG": "conn %s Nội Dung Bí Mật" % KEY})
if r.rc != 1 or not r.public() or r.public()["stopped_by"] != "http_0":
    bad.append("http_0: rc=%s" % r.rc)
scan(r, "http_0")
done(bad, "place thiếu trường không làm chết công cụ; 403/http_0 không lộ khoá; stdout + public/ không mang nội dung Google (3 kịch bản)")
