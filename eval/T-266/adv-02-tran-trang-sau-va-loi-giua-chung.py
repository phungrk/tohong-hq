#!/usr/bin/env python3
"""Đối kháng T-266 (spec T-265 Hành vi 2, 7): trần chặn TRƯỚC khi gửi ở trang 2–3; lỗi mạng giữa chừng (http_0) và phản hồi 200 hỏng.
 1. --max-requests 7: đúng 7 lượt (6 trang 1 + trang 2 của truy vấn đầu còn token), P265_STOP requests, stopped_by=requests, thoát 0.
 2. --max-usd 0.399: floor -> 9 lượt (9*0.04=0.36 <= 0.399, 10*0.04=0.40 > 0.399), stopped_by=usd; usd_estimated=0.36; mọi lượt <= trần.
 3. --max-requests 18 trên thế giới 3 trang/truy vấn có token ở trang 3: đúng 18 lượt, không lượt trang 4.
 4. Lỗi mạng (ConnectionError, thông điệp chứa khoá) ở lượt 8: không thử lại, requests=8, stopped_by=http_0, thoát 1, report.json vẫn ghi, khoá + thông điệp không lên stdout/file.
 5. Lượt 3 trả 200 với thân HTML (trang proxy): công cụ không chết mất báo cáo (report.json có, requests khớp số lượt đã gửi), không lộ khoá.
Offline (Google giả T-265 + bọc eval/T-266/lib)."""
import os, sys, json
ADV = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ADV, "..", "T-265"))
from _lib265 import *  # noqa: F401,F403

bad = []
LIB = os.path.join(ADV, "lib")
KEY = "AIzaSyT266ADVKEY00000000000000000000000"[:39]


def blob(r):
    b = r.out
    for dp, _, fs in os.walk(r.outdir):
        for f in fs:
            b += open(os.path.join(dp, f), encoding="utf-8", errors="ignore").read()
    return b


def full_fake():
    # mọi truy vấn có 4 trang (để luôn còn token sau trang 3), mỗi trang 1 kết quả riêng
    qs = {}
    for qi, q in enumerate(QUERIES):
        qs[q] = [[place("PX_%d_%d" % (qi, pg), "Tiệm %d %d" % (qi, pg), ADDR3 % ("%d Võ Văn Tần" % (qi * 10 + pg + 1)))] for pg in range(4)]
    return {"queries": qs}


base, pool = write_world()
env = {"PYTHONPATH": LIB, "GOOGLE_MAPS_API_KEY": KEY}

# 1
r = run_tool(["--max-requests", "7"], fake=world_fake(), base=base, pool=pool, env_extra=env)
rep = r.public()
pages = [(q["body"].get("textQuery"), "pageToken" in q["body"]) for q in r.log]
if len(r.log) != 7 or r.rc != 0 or not rep or rep["stopped_by"] != "requests" or rep["requests"] != 7 or "P265_STOP requests" not in r.out:
    bad.append("1: max-requests 7 -> %d lượt rc=%s stopped=%s" % (len(r.log), r.rc, rep and rep.get("stopped_by")))
elif sum(1 for _, t in pages if t) != 1 or any(t for _, t in pages[:6]):
    bad.append("1: lượt 7 phải là trang 2 sau đủ 6 trang 1")
# 2
r = run_tool(["--max-usd", "0.399"], fake=full_fake(), base=base, pool=pool, env_extra=env)
rep = r.public()
if len(r.log) != 9 or not rep or rep["stopped_by"] != "usd" or abs(rep["usd_estimated"] - 0.36) > 1e-9 or r.rc != 0:
    bad.append("2: max-usd 0.399 -> %d lượt (kỳ vọng 9) stopped=%s usd=%s" % (len(r.log), rep and rep.get("stopped_by"), rep and rep.get("usd_estimated")))
# 3
r = run_tool(["--max-requests", "24"], fake=full_fake(), base=base, pool=pool, env_extra=env)
rep = r.public()
toks = [q["body"].get("pageToken") for q in r.log]
if len(r.log) != 18 or any(t not in (None, "tok:1", "tok:2") for t in toks) or not rep or rep["requests"] != 18 or rep["stopped_by"] is not None:
    bad.append("3: 4 trang/truy vấn, trần 24 -> %d lượt, token=%s, stopped=%s" % (len(r.log), sorted(set(map(str, toks))), rep and rep.get("stopped_by")))
# 4
e = dict(env, T266_RAISE_AT="8", T266_RAISE_MSG="SENTINEL-NET-%s https://places.googleapis.com/v1/places:searchText?key=%s" % (KEY, KEY))
r = run_tool([], fake=full_fake(), base=base, pool=pool, env_extra=e)
rep = r.public()
if len(r.log) != 8 or r.rc != 1 or not rep or rep["requests"] != 8 or rep["stopped_by"] != "http_0":
    bad.append("4: http_0 ở lượt 8 -> lượt=%d rc=%s report=%s stopped=%s" % (len(r.log), r.rc, bool(rep), rep and rep.get("stopped_by")))
b = blob(r)
if KEY in b or "SENTINEL-NET" in b:
    bad.append("4: khoá hoặc thông điệp lỗi mạng lọt ra stdout/file")
# 5
e = dict(env, T266_BADJSON_AT="3")
r = run_tool([], fake=full_fake(), base=base, pool=pool, env_extra=e)
rep = r.public()
if not rep or rep["requests"] != len(r.log):
    bad.append("5: 200 với thân HTML -> rc=%s, report=%s, lượt đã gửi=%d (tiền đã tiêu mà mất báo cáo)" % (r.rc, bool(rep), len(r.log)))
if KEY in blob(r):
    bad.append("5: khoá lộ")
done(bad, "trần chặn trước khi gửi ở trang 2–3 (7 lượt, 0,399 USD -> 9, tối đa 18), http_0 giữa chừng ghi báo cáo + thoát 1 không lộ khoá, thân 200 HTML không mất báo cáo")
