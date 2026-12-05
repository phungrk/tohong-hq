# Eval T-268: chặn socket thật; thay HTTP của `requests` bằng Google Places GIẢ (Text Search, Place Details ảnh, Photo media) và Gemini GIẢ.
# Bảng giả trong $T268_FAKE (json), mọi request ghi vào $T268_REQLOG (jsonl). time.sleep thành no-op (retry không làm eval chậm; số lần ngủ ghi ở $T268_SLEEPLOG).
# Google giả CHỈ trả trường có trong X-Goog-FieldMask (như Google thật). Mọi tên, địa chỉ, SĐT trong fixture là BỊA.
import json, os, re, socket, time


def _b(*a, **k):
    raise OSError("T-268 eval: mạng bị chặn")


socket.socket.connect = _b; socket.socket.connect_ex = _b; socket.create_connection = _b; socket.getaddrinfo = _b
_sl = os.environ.get("T268_SLEEPLOG")


def _sleep(s):
    if _sl:
        with open(_sl, "a") as f:
            f.write("%s\n" % s)


time.sleep = _sleep
try:
    import requests
    from requests.models import Response
except Exception:  # noqa: BLE001
    requests = None

if requests is not None and os.environ.get("T268_FAKE"):
    FAKE = json.load(open(os.environ["T268_FAKE"], encoding="utf-8"))
    LOG = os.environ.get("T268_REQLOG")
    N = [0]
    ATT = {}

    def _resp(code, obj):
        r = Response(); r.status_code = code; r._content = json.dumps(obj).encode(); r.headers["Content-Type"] = "application/json"; r.encoding = "utf-8"
        return r

    def _gemini(url, headers, body):
        txt = (((body.get("contents") or [{}])[0].get("parts") or [{}])[0]).get("text", "")
        kind = "grounded" if body.get("tools") else "plain"
        m = re.search(r'tên="(.*?)", địa chỉ="', txt, re.S)
        name = m.group(1) if m else ""
        g = FAKE.get("gemini", {})
        ent = (g.get(kind) or {}).get(name, g.get("default", {"label": "yes", "reason": "ok", "evidence": "tên"}))
        key = (kind, name)
        ATT[key] = ATT.get(key, 0) + 1
        seq = ent.get("http")
        if seq:
            code = seq[min(ATT[key] - 1, len(seq) - 1)]
            if code != 200:
                return _resp(code, {"error": {"code": code, "message": "SENTINEL-GEMINI-HTTP-BODY"}})
        usage = ent.get("usage") or (FAKE.get("gemini_usage") or {}).get(kind) or {"in": 300, "out": 40, "q": 2 if kind == "grounded" else 0}
        text = ent["raw"] if "raw" in ent else json.dumps({k: ent[k] for k in ("label", "reason", "evidence") if k in ent}, ensure_ascii=False)
        out = {"candidates": [{"content": {"parts": [{"text": text}]}}], "modelVersion": FAKE.get("model_version", "gemini-fake-1.0"),
               "usageMetadata": {"promptTokenCount": usage["in"], "candidatesTokenCount": usage["out"], "thoughtsTokenCount": usage.get("think", 0),
                                 "toolUsePromptTokenCount": usage.get("tool", 0)}}
        if kind == "grounded":
            out["candidates"][0]["groundingMetadata"] = {"webSearchQueries": ["q%d" % i for i in range(usage.get("q", 0))]}
        return _resp(200, out)

    def _fake(method, url, headers=None, body=None, params=None):
        headers = dict(headers or {}); body = body or {}
        N[0] += 1
        if LOG:
            with open(LOG, "a", encoding="utf-8") as f:
                f.write(json.dumps({"n": N[0], "method": method.upper(), "url": url, "mask": headers.get("X-Goog-FieldMask"),
                                    "key": headers.get("X-Goog-Api-Key") or headers.get("x-goog-api-key"), "body": body, "params": params}, ensure_ascii=False) + "\n")
        err = FAKE.get("http_error")
        if err and (N[0] == err["at"] or (err.get("persist") and N[0] >= err["at"])):
            return _resp(err["code"], {"error": {"code": err["code"], "message": "SENTINEL-HTTP-BODY-T268"}})
        if "generativelanguage.googleapis.com" in url:
            return _gemini(url, headers, body)
        if url.endswith("/places:searchText"):
            pages = FAKE.get("queries", {}).get(body.get("textQuery", ""), [])
            tok = body.get("pageToken")
            idx = int(tok.rsplit(":", 1)[1]) if tok else 0
            if idx >= len(pages):
                return _resp(200, {})
            mask = {x.strip() for x in (headers.get("X-Goog-FieldMask") or "").split(",") if x.strip()}
            out = {"places": [{k: v for k, v in p.items() if "places." + k in mask} for p in pages[idx]]}
            if idx + 1 < len(pages) and "nextPageToken" in mask:
                out["nextPageToken"] = "tok:%d" % (idx + 1)
            return _resp(200, out)
        m = re.match(r"https://places\.googleapis\.com/v1/(places/[^/]+)(/photos/[^/]+/media)?$", url)
        if m and method.upper() == "GET":
            if m.group(2):
                r = FAKE.get("media", {}).get(m.group(1) + m.group(2)[:-len("/media")], {"photoUri": "https://lh3.googleusercontent.com/fake-" + m.group(1).split("/")[1]})
                if isinstance(r, int):
                    return _resp(r, {})
                return _resp(200, r)
            pid = m.group(1).split("/")[1]
            d = FAKE.get("details", {})
            if pid in d:
                if isinstance(d[pid], int):
                    return _resp(d[pid], {"error": {"code": d[pid]}})
                return _resp(200, d[pid])
            if FAKE.get("details_default", True):
                nm = "places/%s/photos/P1" % pid
                return _resp(200, {"photos": [{"name": nm, "widthPx": 800, "heightPx": 600, "authorAttributions": [{"displayName": "Tac Gia %s" % pid, "uri": "https://maps.google.com/maps/contrib/1"}]}]})
            return _resp(200, {})
        return _resp(404, {})

    def _body(kw):
        b = kw.get("json")
        if b is None and kw.get("data") is not None:
            d = kw["data"]
            try:
                b = json.loads(d.decode("utf-8") if isinstance(d, (bytes, bytearray)) else d)
            except Exception:  # noqa: BLE001
                b = {}
        return b

    def post(url, **kw): return _fake("POST", url, kw.get("headers"), _body(kw), kw.get("params"))
    def get(url, **kw): return _fake("GET", url, kw.get("headers"), _body(kw), kw.get("params"))
    def _sreq(self, method, url, **kw): return _fake(method, url, kw.get("headers"), _body(kw), kw.get("params"))
    requests.post = post; requests.get = get; requests.sessions.Session.request = _sreq
