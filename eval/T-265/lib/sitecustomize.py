# Eval T-265: chặn socket thật, thay HTTP của `requests` bằng Google Places Text Search GIẢ (bảng trong $T265_FAKE), ghi mọi request vào $T265_REQLOG (jsonl).
# Google giả CHỈ trả các trường có trong X-Goog-FieldMask (như Google thật), nên công cụ không xin trường nào thì không thấy trường đó.
import json, os, socket
def _b(*a, **k):
    raise OSError("T-265 eval: mạng bị chặn")
socket.socket.connect = _b; socket.socket.connect_ex = _b; socket.create_connection = _b; socket.getaddrinfo = _b
try:
    import requests
    from requests.models import Response
except Exception:  # noqa: BLE001
    requests = None
if requests is not None and os.environ.get("T265_FAKE"):
    FAKE = json.load(open(os.environ["T265_FAKE"], encoding="utf-8"))
    LOG = os.environ.get("T265_REQLOG")
    N = [0]

    def _resp(code, obj):
        r = Response(); r.status_code = code; r._content = json.dumps(obj).encode(); r.headers["Content-Type"] = "application/json"; r.encoding = "utf-8"
        return r

    def _fake(method, url, headers=None, body=None, params=None):
        headers = dict(headers or {}); body = body or {}
        N[0] += 1
        if LOG:
            with open(LOG, "a", encoding="utf-8") as f:
                f.write(json.dumps({"n": N[0], "method": method.upper(), "url": url, "mask": headers.get("X-Goog-FieldMask"), "key": headers.get("X-Goog-Api-Key"),
                                    "body": body, "params": params}, ensure_ascii=False) + "\n")
        err = FAKE.get("http_error")
        if err and N[0] == err["at"]:
            return _resp(err["code"], {"error": {"code": err["code"], "message": "SENTINEL-HTTP-BODY-T265"}})
        if not url.endswith("/places:searchText"):
            return _resp(404, {})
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

    def _body(kw):
        b = kw.get("json")
        if b is None and kw.get("data") is not None:      # công cụ gửi data=json.dumps(...) cũng được: cùng hành vi gửi đi
            d = kw["data"]
            try: b = json.loads(d.decode("utf-8") if isinstance(d, (bytes, bytearray)) else d)
            except Exception: b = {}
        return b

    def post(url, **kw): return _fake("POST", url, kw.get("headers"), _body(kw), kw.get("params"))
    def get(url, **kw): return _fake("GET", url, kw.get("headers"), _body(kw), kw.get("params"))
    def _sreq(self, method, url, **kw): return _fake(method, url, kw.get("headers"), _body(kw), kw.get("params"))
    requests.post = post; requests.get = get; requests.sessions.Session.request = _sreq
