# Eval đối kháng T-266: nạp Google giả của T-265 (eval/T-265/lib/sitecustomize.py, socket bị chặn) rồi bọc thêm hai kiểu hỏng:
#   T266_RAISE_AT=<n>  lượt thứ n ném requests.ConnectionError (thông điệp chứa T266_RAISE_MSG) -> mô phỏng http_0 giữa chừng
#   T266_BADJSON_AT=<n> lượt thứ n trả 200 với thân T266_BADJSON_BODY (mặc định trang HTML của proxy)
import os, runpy
_here = os.path.dirname(os.path.abspath(__file__))
_t265 = os.path.join(_here, "..", "..", "T-265", "lib", "sitecustomize.py")
_g = runpy.run_path(_t265)
try:
    import requests
    from requests.models import Response
except Exception:  # noqa: BLE001
    requests = None
if requests is not None and os.environ.get("T265_FAKE"):
    _inner_post = requests.post
    _n = [0]

    def post(url, **kw):
        _n[0] += 1
        if os.environ.get("T266_RAISE_AT") and _n[0] == int(os.environ["T266_RAISE_AT"]):
            log = os.environ.get("T265_REQLOG")
            if log:
                import json
                with open(log, "a", encoding="utf-8") as f:
                    f.write(json.dumps({"n": _n[0], "method": "POST", "url": url, "mask": None, "key": (kw.get("headers") or {}).get("X-Goog-Api-Key"), "body": kw.get("json"), "params": None, "raised": True}) + "\n")
            raise requests.ConnectionError(os.environ.get("T266_RAISE_MSG", "boom"))
        if os.environ.get("T266_BADJSON_AT") and _n[0] == int(os.environ["T266_BADJSON_AT"]):
            _inner_post(url, **kw)  # ghi log như một lượt thật
            r = Response(); r.status_code = 200; r._content = os.environ.get("T266_BADJSON_BODY", "<html>proxy</html>").encode(); r.headers["Content-Type"] = "text/html"; r.encoding = "utf-8"
            return r
        return _inner_post(url, **kw)
    requests.post = post
