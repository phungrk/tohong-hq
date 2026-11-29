# Eval T-252 (bản của eval/T-248/lib, thêm: Place Details chỉ trả các trường có trong X-Goog-FieldMask, như Google thật; bảng giả có primaryType/types).
# Eval T-241: chặn socket thật và thay HTTP của `requests` bằng máy chủ Google giả (bảng trong $T241_FAKE); ghi mọi request vào $T241_REQLOG (jsonl).
import json, os, socket
def _b(*a, **k):
    raise OSError("T-252 eval: mạng bị chặn")
socket.socket.connect = _b; socket.socket.connect_ex = _b; socket.create_connection = _b; socket.getaddrinfo = _b
try:
    import requests
    from requests.models import Response
except Exception:  # noqa: BLE001
    requests = None
if requests is not None and os.environ.get("T241_FAKE"):
    FAKE = json.load(open(os.environ["T241_FAKE"], encoding="utf-8"))
    LOG = os.environ.get("T241_REQLOG")

    def _resp(code, obj):
        r = Response(); r.status_code = code; r._content = json.dumps(obj).encode(); r.headers["Content-Type"] = "application/json"; r.encoding = "utf-8"
        return r

    def _fake(method, url, headers=None, json_body=None, params=None):
        headers = dict(headers or {})
        if LOG:
            with open(LOG, "a", encoding="utf-8") as f:
                f.write(json.dumps({"method": method.upper(), "url": url, "mask": headers.get("X-Goog-FieldMask"), "body": json_body, "params": params}, ensure_ascii=False) + "\n")
        if url.endswith("/places:searchText"):
            q = (json_body or {}).get("textQuery", "")
            pid = None
            for k, v in FAKE.get("search", {}).items():
                if isinstance(v, dict):
                    if k in q and not any(u in q for u in v.get("unless", [])):
                        pid = v["pid"]; extra = v.get("then", [])
                        return _resp(200, {"places": [{"id": pid}] + [{"id": x} for x in extra]})
                elif k in q:
                    return _resp(200, {"places": [{"id": v}]})
            return _resp(200, {})
        if "/places/" in url and "/media" not in url:
            pid = url.rsplit("/places/", 1)[1].split("?")[0]
            mask = headers.get("X-Goog-FieldMask") or ""
            d = FAKE.get("details", {}).get(pid)
            if d is None:
                return _resp(404, {"error": {"code": 404}})
            if mask.strip() == "photos":
                return _resp(200, {"photos": [{"name": f"places/{pid}/photos/p{i}", "authorAttributions": [{"displayName": "Tác giả giả"}]} for i in range(2)]})
            want = {x.strip() for x in mask.split(",") if x.strip()}
            return _resp(200, {k: v for k, v in d.items() if k in want or "*" in want})
        if "/media" in url:
            name = url.split("/v1/", 1)[1].rsplit("/media", 1)[0]
            return _resp(200, {"name": name, "photoUri": "https://lh3.googleusercontent.com/places/fake-" + name.replace("/", "-")})
        return _resp(404, {})

    def post(url, **kw): return _fake("POST", url, kw.get("headers"), kw.get("json"), kw.get("params"))
    def get(url, **kw): return _fake("GET", url, kw.get("headers"), kw.get("json"), kw.get("params"))
    def _sreq(self, method, url, **kw): return _fake(method, url, kw.get("headers"), kw.get("json"), kw.get("params"))
    requests.post = post; requests.get = get; requests.sessions.Session.request = _sreq
