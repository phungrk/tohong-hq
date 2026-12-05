#!/usr/bin/env python3
"""Tiêu chí 4: Gemini vòng 1. Mô hình gemini-flash-latest, nhiệt độ 0, maxOutputTokens 1024 (chặn trên chi một lượt), lời nhắc đúng từng ký tự bản eval/T-268/prompt_v1.fmt.txt (đã dùng ở T-265) chỉ kèm tên, địa chỉ, loại hình Google.
Lượt 1 KHÔNG tra web; yes/no là kết quả cuối; unsure, không đọc được JSON, nhãn ngoài {yes,no,unsure} hoặc lỗi HTTP sau 3 lần thử (429/500/503 thử lại, tối đa 3 lượt gửi) coi là unsure và đi lượt 2 CÓ google_search
(cùng chính sách thử lại); lượt 2 cho nhãn cuối. Mỗi lượt gửi (kể cả thử lại) vào sổ. Báo cáo ghi mô hình, modelVersion thật, sha1 lời nhắc, số lượt. Offline. Thoát 0 = đạt."""
import hashlib, sys as _s, os as _o
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from _lib268 import *
bad = []
URL = "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % MODEL


def text(q): return q["body"]["contents"][0]["parts"][0]["text"]


r, base, pool = std_discover()
g = r.gemini()
if len(g) != WORLD_PLAIN_HTTP + WORLD_GROUNDED: bad.append("số lượt Gemini phải %d (14 ứng viên + 1 thử lại 503 + 3 tra web), có %d" % (WORLD_PLAIN_HTTP + WORLD_GROUNDED, len(g)))
byname = {}
for q in g:
    b = q["body"]
    if q["method"] != "POST" or q["url"] != URL: bad.append("URL Gemini sai: %s" % q["url"])
    if not q["key"] or "key=" in q["url"] or KEY_M in json.dumps(b): bad.append("khoá Gemini phải đi bằng header x-goog-api-key, không vào URL/body")
    if (b.get("generationConfig") or {}) != {"temperature": 0, "maxOutputTokens": 1024}: bad.append("generationConfig phải đúng {'temperature': 0, 'maxOutputTokens': 1024}: %s" % b.get("generationConfig"))
    if set(b) - {"contents", "generationConfig", "tools"}: bad.append("body Gemini có khoá lạ: %s" % sorted(b))
    t = text(q)
    import re
    m = re.search(r'tên="(.*?)", địa chỉ="(.*?)", loại hình Google="(.*?)"\.', t, re.S)
    if not m: bad.append("lời nhắc không có dạng tên/địa chỉ/loại hình: %r" % t[:80]); continue
    exp = PROMPT_FMT.format(name=m.group(1), address=m.group(2), ptype=m.group(3))
    if t != exp: bad.append("lời nhắc lệch prompt_v1 (%s)" % m.group(1))
    if "0977" in t or "P_C" in t or "tok:" in t: bad.append("lời nhắc chứa dữ liệu ngoài tên/địa chỉ/loại hình (SĐT, place_id)")
    kind = "grounded" if b.get("tools") else "plain"
    if kind == "grounded" and b["tools"] != [{"google_search": {}}]: bad.append("tools tra web phải đúng [{'google_search': {}}]")
    byname.setdefault(m.group(1), []).append(kind)
if byname.get("Aurora Bridal Makeup") != ["plain"]: bad.append("yes lượt 1 không được tra web: %s" % byname.get("Aurora Bridal Makeup"))
if byname.get("Tiệm Nail Xinh") != ["plain"]: bad.append("no lượt 1 không được tra web: %s" % byname.get("Tiệm Nail Xinh"))
for nm in ("Studio Lạ", "Ánh Dương Spa", "Rose Beauty"):
    if byname.get(nm) != ["plain", "grounded"]: bad.append("%s (unsure/không đọc được) phải lượt 1 rồi tra web: %s" % (nm, byname.get(nm)))
if byname.get("Lụa Bridal") != ["plain", "plain"]: bad.append("Lụa Bridal 503 rồi 200: hai lượt không tra web: %s" % byname.get("Lụa Bridal"))
if len(r.sleeps) < 1: bad.append("503 phải có chờ trước khi thử lại (time.sleep)")
res = classes_of(r) or {}
fin = {pid: (res.get(pid, {}).get("gemini") or {}).get("final") for pid in ("P_G_YES", "P_G_NO", "P_G_UNS", "P_G_UNS2", "P_G_BADJSON", "P_G_503", "P_TYPE")}
exp = {"P_G_YES": "yes", "P_G_NO": "no", "P_G_UNS": "yes", "P_G_UNS2": "unsure", "P_G_BADJSON": "no", "P_G_503": "yes", "P_TYPE": "no"}
if fin != exp: bad.append("nhãn cuối (private/results.json[pid].gemini.final) sai: %s (cần %s)" % (fin, exp))
for pid, cls in (("P_G_UNS", "du_dieu_kien"), ("P_G_UNS2", "cho_duyet_unsure"), ("P_G_BADJSON", "cho_duyet_no"), ("P_G_NO", "cho_duyet_no")):
    if res.get(pid, {}).get("class") != cls: bad.append("%s phải lớp %s: %s" % (pid, cls, res.get(pid, {}).get("class")))
rep = r.public() or {}
if rep.get("gemini_model") != MODEL: bad.append("report.gemini_model phải %s: %s" % (MODEL, rep.get("gemini_model")))
if rep.get("gemini_model_versions") != ["gemini-fake-2.5"]: bad.append("report.gemini_model_versions phải ghi modelVersion thật của phản hồi: %s" % rep.get("gemini_model_versions"))
if rep.get("prompt_sha1") != hashlib.sha1(PROMPT_FMT.encode("utf-8")).hexdigest(): bad.append("report.prompt_sha1 phải là sha1 của prompt_v1.fmt.txt")
if rep.get("gemini_calls") != {"plain": WORLD_PLAIN_HTTP, "grounded": WORLD_GROUNDED}: bad.append("report.gemini_calls phải {plain: 15, grounded: 3}: %s" % rep.get("gemini_calls"))

# lỗi HTTP kéo dài: 3 lượt lượt 1, rồi 3 lượt tra web, rồi unsure -> cho_duyet_unsure
f = world_fake(); f["gemini"]["plain"]["Lụa Bridal"] = {"http": [503]}; f["gemini"]["grounded"]["Lụa Bridal"] = {"http": [503]}
r, _, _ = std_discover(fake=f)
nm = [q for q in r.gemini() if 'tên="Lụa Bridal"' in text(q)]
if [bool(q["body"].get("tools")) for q in nm] != [False] * 3 + [True] * 3: bad.append("503 kéo dài: cần 3 lượt thường rồi 3 lượt tra web, có %s" % [bool(q["body"].get("tools")) for q in nm])
if (classes_of(r) or {}).get("P_G_503", {}).get("class") != "cho_duyet_unsure": bad.append("lỗi kéo dài phải về cho_duyet_unsure")
# nhãn lạ
f = world_fake(); f["gemini"]["plain"]["Aurora Bridal Makeup"] = {"label": "maybe", "reason": "x", "evidence": "tên"}; f["gemini"]["grounded"]["Aurora Bridal Makeup"] = {"label": "YES!", "reason": "x"}
r, _, _ = std_discover(fake=f)
if (classes_of(r) or {}).get("P_G_YES", {}).get("class") != "cho_duyet_unsure": bad.append("nhãn ngoài {yes,no,unsure} (cả hai lượt) phải thành unsure -> cho_duyet_unsure")
done(bad, "Gemini flash-latest nhiệt độ 0, maxOutputTokens 1024 (chặn trên chi một lượt), lời nhắc đúng prompt_v1, lượt 1 không web, unsure/lỗi đi lượt 2 có google_search, nhãn lạ thành unsure, mọi lượt vào sổ và báo cáo")
