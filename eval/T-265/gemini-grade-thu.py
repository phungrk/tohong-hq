import csv, json, re, sys, time, requests
SRC, OUT = sys.argv[1], sys.argv[2]
MODEL = "gemini-flash-latest"
URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
s = requests.Session(); s.verify = "/root/.ccr/ca-bundle.crt"
PROMPT = """Bạn phân loại doanh nghiệp trên Google Maps ở TP.HCM cho một app tìm nhà cung cấp dịch vụ cưới.
Câu hỏi: doanh nghiệp này CÓ cung cấp dịch vụ trang điểm cô dâu / trang điểm cưới không?
- yes: có bằng chứng rõ (tên, loại hình, hoặc thông tin tra được) là làm trang điểm cô dâu/cưới, kể cả studio áo cưới trọn gói có makeup cô dâu.
- no: rõ ràng không (vd chỉ nail, spa, cắt tóc, bán mỹ phẩm, chỉ dạy học không nhận khách, ngành khác).
- unsure: không đủ bằng chứng. KHÔNG đoán.
Dữ liệu: tên="{name}", địa chỉ="{address}", loại hình Google="{ptype}".
Chỉ trả về đúng một dòng JSON: {{"label":"yes|no|unsure","reason":"<=25 từ tiếng Việt","evidence":"tên|loại hình|web"}}"""
calls = {"plain": 0, "search": 0}
def ask(row, search):
    body = {"contents": [{"parts": [{"text": PROMPT.format(name=row["name"], address=row["address"], ptype=row["primary_type"])}]}],
            "generationConfig": {"temperature": 0}}
    if search: body["tools"] = [{"google_search": {}}]
    for attempt in range(3):
        r = s.post(URL, headers={"x-goog-api-key": "proxy-injects", "Content-Type": "application/json"}, json=body, timeout=90)
        calls["search" if search else "plain"] += 1
        if r.status_code == 200: break
        if r.status_code in (429, 500, 503): time.sleep(5 * (attempt + 1)); continue
        return {"label": "error", "reason": f"HTTP {r.status_code}", "evidence": ""}
    else:
        return {"label": "error", "reason": f"HTTP {r.status_code}", "evidence": ""}
    txt = "".join(p.get("text", "") for p in (r.json().get("candidates") or [{}])[0].get("content", {}).get("parts", []))
    m = re.search(r"\{.*\}", txt, re.S)
    try: return json.loads(m.group(0))
    except Exception: return {"label": "unsure", "reason": "không đọc được trả lời", "evidence": ""}
rows = list(csv.DictReader(open(SRC, encoding="utf-8-sig")))
out = []
for row in rows:
    a = ask(row, False); b = None
    if a.get("label") != "yes" and a.get("label") != "no":
        b = ask(row, True)
    final = b or a
    out.append({"place_id": row["place_id"], "name": row["name"], "primary_type": row["primary_type"],
                "plain": a.get("label"), "search": (b or {}).get("label", ""), "label": final.get("label"),
                "reason": final.get("reason", ""), "evidence": final.get("evidence", "")})
    print(row["name"][:40].ljust(40), a.get("label"), "->", (b or {}).get("label", "-"), flush=True)
with open(OUT, "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(out[0])); w.writeheader(); w.writerows(out)
print("calls", calls)
