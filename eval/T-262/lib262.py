"""T-262 · thư viện dùng chung của eval tầng 1 (không phải eval; gate.py không chạy file này).

Eval kiểm HÀNH VI qua hợp đồng dòng lệnh trong products/T-262-dang-bai-sns.md, không biết cách cài đặt:
  - gọi `bin/sns` trong thư mục đang chạy (gate.py --cwd <thư mục code>) hoặc lệnh trong biến SNS_CLI;
  - dựng MỘT máy chủ giả cục bộ (127.0.0.1, cổng ngẫu nhiên) đóng vai Threads API, Slack webhook;
  - không bao giờ mở kết nối ra ngoài 127.0.0.1; token, khoá ký đều là giá trị giả sinh trong lúc chạy.
File này cũng là ĐỊNH NGHĨA CHUẨN của dấu vân tay bài và chữ ký duyệt (fingerprint, approval_message).
Cần thư viện `cryptography` (có sẵn trong môi trường gate, như eval/lib/capu_decision.py).
"""
import base64, hashlib, json, os, shlex, shutil, subprocess, sys, tempfile, threading, urllib.parse
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.dont_write_bytecode = True
TZ = timezone(timedelta(hours=7))          # Asia/Saigon, không có giờ mùa hè
TOKEN = "THQAfake" + "Zz9" * 20 + "tok262"   # token giả, đủ dài và không giống chuỗi nào khác
NEW_TOKEN = "THQAnew" + "Yy8" * 20 + "tok262"
POST_DOMAIN = b"tohong-sns-post-v1|"
APPROVAL_DOMAIN = b"tohong-sns-approval-v1|"
POST_KEYS = {"schema_version", "id", "platform", "text", "media", "scheduled_at", "series_id", "created_by", "created_at",
             "approval", "state", "attempts", "platform_state", "remote_id", "remote_url", "published_at", "error",
             "metrics", "notified"}
STATES = {"pending", "publishing", "published", "failed", "cancelled"}
PNG = (b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89"
       b"\x00\x00\x00\rIDATx\x9cc\xf8\xcf\xc0\xf0\x1f\x00\x05\x00\x01\xff\x89\x99=\x1d\x00\x00\x00\x00IEND\xaeB`\x82")


class Fail(Exception):
    pass


def need(cond, msg):
    if not cond:
        raise Fail(msg)


# ---------- định nghĩa chuẩn: dấu vân tay và chữ ký ----------
def _enc(s):
    b = s.encode("utf-8")
    return str(len(b)).encode() + b":" + b + b","


def fingerprint(post):
    """sha256 hex trên: POST_DOMAIN + enc(id) + enc(platform) + enc(scheduled_at) + enc(text) + enc(số media)
    + với mỗi media theo thứ tự: enc(kind) + enc(sha256) + enc(alt hoặc ""). enc(s) = <độ dài UTF-8>":"<UTF-8>","."""
    out = POST_DOMAIN + _enc(post["id"]) + _enc(post["platform"]) + _enc(post["scheduled_at"]) + _enc(post["text"])
    media = post.get("media") or []
    out += _enc(str(len(media)))
    for m in media:
        out += _enc(m["kind"]) + _enc(m["sha256"]) + _enc(m.get("alt") or "")
    return hashlib.sha256(out).hexdigest()


def approval_message(key_id, fp, approved_at):
    return APPROVAL_DOMAIN + _enc(key_id) + _enc(fp) + _enc(approved_at)


def b64u(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


class Key:
    """Cặp khoá Ed25519 giả cho eval. private_b64 = PKCS8 DER base64 (dạng của SNS_APPROVAL_SIGNING_KEY); public_b64 = 32 byte base64."""
    def __init__(self, key_id="s1"):
        from cryptography.hazmat.primitives import serialization as S
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
        self.key_id = key_id
        self._k = Ed25519PrivateKey.generate()
        self.private_b64 = base64.b64encode(self._k.private_bytes(S.Encoding.DER, S.PrivateFormat.PKCS8, S.NoEncryption())).decode()
        self.public_b64 = base64.b64encode(self._k.public_key().public_bytes(S.Encoding.Raw, S.PublicFormat.Raw)).decode()

    def sign_approval(self, post, approved_at="2026-12-01T01:00:00Z", fp=None):
        fp = fp or fingerprint(post)
        return {"key_id": self.key_id, "fingerprint": fp, "approved_at": approved_at, "source": "eval",
                "sig": b64u(self._k.sign(approval_message(self.key_id, fp, approved_at)))}


def verify_approval(post, pub_keys):
    """True khi post['approval'] là bằng chứng duyệt hợp lệ cho NỘI DUNG HIỆN TẠI của bài, theo đúng spec."""
    from cryptography.exceptions import InvalidSignature
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
    a = post.get("approval")
    if not isinstance(a, dict) or a.get("key_id") not in pub_keys or a.get("fingerprint") != fingerprint(post):
        return False
    try:
        sig = base64.urlsafe_b64decode(a["sig"] + "=" * (-len(a["sig"]) % 4))
        Ed25519PublicKey.from_public_bytes(base64.b64decode(pub_keys[a["key_id"]])).verify(
            sig, approval_message(a["key_id"], a["fingerprint"], a["approved_at"]))
        return True
    except (InvalidSignature, ValueError, KeyError, TypeError):
        return False


# ---------- máy chủ giả: Threads + Slack ----------
class Fake:
    """Máy chủ giả. self.requests = danh sách mọi request đã nhận (dict: method, path, query, form, json, headers, raw).
    Lập trình lỗi: fake.plan("create"|"publish"|"status"|"insights"|"refresh"|"slack"|"media", [phản hồi…]); mỗi request lấy một
    phản hồi đầu hàng (thứ tự xử lý các bài không thuộc hợp đồng: muốn một bài cụ thể lỗi thì dùng fake.fail_text). Phản hồi = (mã HTTP, dict thân) | "hang" (treo quá hạn) | "publish_then_500" (đăng thật rồi trả 500)."""
    def __init__(self, uid="17890001"):
        self.uid, self.requests, self.plans, self.lock = uid, [], {}, threading.Lock()
        self.containers, self.media, self.n = {}, {}, 0
        self.default_status = "FINISHED"
        self.insights = {"views": 120, "likes": 7, "replies": 2, "reposts": 1, "quotes": 0, "shares": 3}
        self.refresh_expires_in = 5184000
        self.fail_text = {}        # {chuỗi con của text: phản hồi}: request tạo container có text chứa chuỗi đó luôn nhận phản hồi này
        fake = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _handle(self, method):
                u = urllib.parse.urlsplit(self.path)
                raw = self.rfile.read(int(self.headers.get("Content-Length") or 0)) if method == "POST" else b""
                ctype = (self.headers.get("Content-Type") or "").lower()
                form, js = {}, None
                if "json" in ctype:
                    try: js = json.loads(raw.decode("utf-8"))
                    except Exception: js = None
                elif raw:
                    form = {k: v[0] for k, v in urllib.parse.parse_qs(raw.decode("utf-8", "replace"), keep_blank_values=True).items()}
                req = {"method": method, "path": u.path, "query": {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()},
                       "form": form, "json": js, "headers": {k.lower(): v for k, v in self.headers.items()},
                       "raw": raw.decode("utf-8", "replace"), "url": self.path}
                with fake.lock:
                    fake.requests.append(req)
                    code, body = fake.route(req)
                if code == "hang":
                    import time; time.sleep(8); code, body = 504, {"error": {"message": "timeout"}}
                data = body if isinstance(body, bytes) else json.dumps(body).encode()
                try:
                    self.send_response(code); self.send_header("Content-Type", "application/json")
                    self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)
                except (BrokenPipeError, ConnectionResetError):
                    pass

            def do_GET(self): self._handle("GET")
            def do_POST(self): self._handle("POST")
            def do_HEAD(self): self._handle("HEAD")

        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
        self.srv.daemon_threads = True
        self.base = f"http://127.0.0.1:{self.srv.server_address[1]}"
        self.threads_base = self.base + "/threads-api"
        self.slack_url = self.base + "/slack/T000/B000/hook262"
        self.media_base = self.base + "/media"
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def close(self):
        self.srv.shutdown(); self.srv.server_close()

    def plan(self, kind, responses):
        self.plans.setdefault(kind, []).extend(responses)

    def _token_of(self, req):
        h = req["headers"].get("authorization", "")
        return (h[7:] if h.lower().startswith("bearer ") else None) or req["form"].get("access_token") or req["query"].get("access_token")

    def kind(self, req):
        p = req["path"]
        if p.startswith("/slack/"): return "slack"
        if p.startswith("/media/"): return "media"
        if not p.startswith("/threads-api/"): return "other"
        p = p[len("/threads-api"):]
        if p == "/refresh_access_token": return "refresh"
        if req["method"] == "POST" and p == f"/v1.0/{self.uid}/threads": return "create"
        if req["method"] == "POST" and p == f"/v1.0/{self.uid}/threads_publish": return "publish"
        if req["method"] == "GET" and p.startswith("/v1.0/") and p.endswith("/insights"): return "insights"
        if req["method"] == "GET" and p.startswith("/v1.0/") and p.count("/") == 2:
            return "status" if p.split("/")[2] in self.containers else "media_get"
        return "other"

    def route(self, req):
        k = self.kind(req)
        req["kind"] = k
        planned = self.plans.get(k) and self.plans[k].pop(0)
        if planned == "hang":
            return "hang", None
        if k == "slack":
            return planned or (200, b"ok")
        if k == "media":
            return planned or (200, PNG)
        if k == "other":
            return 404, {"error": {"message": "Unknown path", "code": 803}}
        if self._token_of(req) != TOKEN:
            return 401, {"error": {"message": "Invalid OAuth access token", "type": "OAuthException", "code": 190}}
        if planned and planned not in ("publish_then_500",):
            return planned
        p = req["path"][len("/threads-api"):]
        if k == "create":
            for sub, resp in self.fail_text.items():
                if sub in (req["form"].get("text") or ""):
                    return resp
            self.n += 1
            cid = f"c{1000 + self.n}"
            self.containers[cid] = {"status": self.default_status, "form": req["form"]}
            return 200, {"id": cid}
        if k == "status":
            c = self.containers[p.split("/")[2]]
            body = {"id": p.split("/")[2], "status": c["status"]}
            if c["status"] == "ERROR": body["error_message"] = c.get("error_message", "UNKNOWN")
            return 200, body
        if k == "publish":
            cid = req["form"].get("creation_id") or req["query"].get("creation_id")
            c = self.containers.get(cid)
            if not c or c["status"] != "FINISHED":
                return 400, {"error": {"message": "Container not ready", "type": "THApiException", "code": 24}}
            self.n += 1
            mid = f"m{5000 + self.n}"
            c["status"] = "PUBLISHED"; self.media[mid] = cid
            if planned == "publish_then_500":
                return 500, {"error": {"message": "An unknown error occurred", "code": 1}}
            return 200, {"id": mid}
        if k == "media_get":
            mid = p.split("/")[2]
            if mid not in self.media: return 400, {"error": {"message": "Unknown object", "code": 100}}
            return 200, {"id": mid, "permalink": f"https://www.threads.net/@tohong.ai/post/{mid}"}
        if k == "insights":
            names = (req["query"].get("metric") or "").split(",")
            return 200, {"data": [{"name": n, "period": "lifetime", "values": [{"value": self.insights[n]}], "title": n,
                                   "description": n, "id": f"x/insights/{n}/lifetime"} for n in names if n in self.insights]}
        if k == "refresh":
            return 200, {"access_token": NEW_TOKEN, "token_type": "bearer", "expires_in": self.refresh_expires_in}
        return 404, {}

    def of(self, kind):
        return [r for r in self.requests if r.get("kind") == kind]

    def slack_texts(self):
        return [(r["json"] or {}).get("text", "") if isinstance(r["json"], dict) else r["raw"] for r in self.of("slack")]

    def reset(self):
        with self.lock:
            self.requests.clear()


# ---------- sandbox ----------
def cli():
    c = os.environ.get("SNS_CLI")
    if c:
        return shlex.split(c)
    p = os.path.join(os.getcwd(), "bin", "sns")
    if not os.path.isfile(p):
        print(f"FAIL chưa có bin/sns trong {os.getcwd()} (chạy: python3 scripts/gate.py T-262 --cwd <thư mục code>, hoặc đặt SNS_CLI)")
        sys.exit(1)
    return [p]


class Box:
    def __init__(self, now="2026-12-01T08:00:00+07:00", with_keys=True, with_slack=True):
        self.cmd = cli()
        self.tmp = tempfile.mkdtemp(prefix="t262-")
        self.q = os.path.join(self.tmp, "queue")
        os.makedirs(self.q)
        self.fake = Fake()
        self.key = Key("s1")
        self.now = now
        self.outputs = []
        self.env = {k: v for k, v in os.environ.items()
                    if k.lower() not in ("http_proxy", "https_proxy", "all_proxy") and not k.startswith(("SNS_", "THREADS_"))}
        self.env.update({"NO_PROXY": "127.0.0.1,localhost", "no_proxy": "127.0.0.1,localhost",
                         "SNS_QUEUE_DIR": self.q, "THREADS_API_BASE": self.fake.threads_base, "THREADS_ACCESS_TOKEN": TOKEN,
                         "THREADS_USER_ID": self.fake.uid, "SNS_MEDIA_BASE_URL": self.fake.media_base, "SNS_HTTP_TIMEOUT_SECONDS": "3",
                         "SNS_APPROVAL_ISSUE_URL": "https://github.com/example/repo/issues/1"})
        if with_slack:
            self.env["SNS_SLACK_WEBHOOK_URL"] = self.fake.slack_url
        if with_keys:
            self.env["SNS_APPROVAL_PUBLIC_KEYS"] = f"{self.key.key_id}={self.key.public_b64}"

    def close(self):
        self.fake.close(); shutil.rmtree(self.tmp, ignore_errors=True)

    def __enter__(self): return self
    def __exit__(self, *a): self.close()

    def sns(self, *args, now=None, env=None, drop=()):
        e = dict(self.env, SNS_NOW=now or self.now)
        e.update(env or {})
        for k in drop: e.pop(k, None)
        r = subprocess.run(self.cmd + list(args), capture_output=True, text=True, env=e, timeout=120)
        self.outputs.append(r.stdout + "\n" + r.stderr)
        return r

    def last_json(self, r):
        lines = [l for l in r.stdout.strip().splitlines() if l.strip()]
        need(lines, f"lệnh không in gì ra stdout (mã thoát {r.returncode}): {r.stderr[-300:]}")
        try:
            return json.loads(lines[-1])
        except ValueError:
            raise Fail(f"dòng cuối stdout không phải JSON: {lines[-1][:200]}")

    def add(self, text="Xin chào từ Tơ Hồng", at="2026-12-01 09:00", extra=(), platform="threads", by="eval"):
        r = self.sns("add", "--platform", platform, "--at", at, "--text", text, "--by", by, *extra)
        need(r.returncode == 0, f"add thoát {r.returncode}: {(r.stderr or r.stdout)[-300:]}")
        j = self.last_json(r)
        need(isinstance(j.get("id"), str), f"add không trả id: {j}")
        return j["id"]

    def path(self, pid): return os.path.join(self.q, "posts", pid + ".json")

    def post(self, pid):
        with open(self.path(pid), encoding="utf-8") as f:
            return json.load(f)

    def write(self, pid, post):
        os.makedirs(os.path.dirname(self.path(pid)), exist_ok=True)
        with open(self.path(pid), "w", encoding="utf-8") as f:
            json.dump(post, f, ensure_ascii=False, indent=2); f.write("\n")

    def posts(self):
        d = os.path.join(self.q, "posts")
        return {n[:-5]: self.post(n[:-5]) for n in sorted(os.listdir(d)) if n.endswith(".json")} if os.path.isdir(d) else {}

    def sign(self, pid, key=None):
        """Đặt bằng chứng duyệt hợp lệ thẳng vào file (thay cho cú bấm của Capu) để eval không phụ thuộc lệnh approve."""
        p = self.post(pid); p["approval"] = (key or self.key).sign_approval(p); self.write(pid, p); return p

    def event(self, body, login="phungrk", sender="phungrk", utype="User", action="created", pr=False, via_app=None, cid=9001, drop_via=False):
        c = {"id": cid, "body": body, "html_url": f"https://github.com/example/repo/issues/1#issuecomment-{cid}",
             "user": {"login": login, "type": utype}, "performed_via_github_app": via_app}
        if drop_via: c.pop("performed_via_github_app")
        issue = {"number": 1, "title": "Duyệt bài SNS"}
        if pr: issue["pull_request"] = {"url": "https://api.github.com/repos/example/repo/pulls/1"}
        p = os.path.join(self.tmp, f"event-{len(os.listdir(self.tmp))}.json")
        with open(p, "w", encoding="utf-8") as f:
            json.dump({"action": action, "issue": issue, "comment": c, "sender": {"login": sender, "type": utype}}, f, ensure_ascii=False)
        return p

    def approve(self, body, env=None, drop=(), **kw):
        e = {"SNS_APPROVAL_SIGNING_KEY": self.key.private_b64, "SNS_APPROVAL_KEY_ID": self.key.key_id}
        e.update(env or {})
        return self.sns("approve", "--event", self.event(body, **kw), env=e, drop=drop)

    def pubkeys(self): return {self.key.key_id: self.key.public_b64}

    def snapshot(self):
        out = {}
        for d, _, fs in os.walk(self.q):
            for f in fs:
                p = os.path.join(d, f)
                out[os.path.relpath(p, self.q)] = open(p, "rb").read()
        return out

    def image(self, name="anh.png", data=PNG):
        p = os.path.join(self.tmp, name)
        open(p, "wb").write(data); return p


def at(s):
    """'2026-12-01 09:00' (giờ Asia/Saigon) -> '2026-12-01T09:00:00+07:00'."""
    return datetime.strptime(s, "%Y-%m-%d %H:%M").replace(tzinfo=TZ).isoformat()


def main(fn):
    try:
        msg = fn()
    except Fail as e:
        print(f"FAIL {e}"); sys.exit(1)
    except subprocess.TimeoutExpired as e:
        print(f"FAIL lệnh treo quá 120 giây: {e.cmd}"); sys.exit(1)
    print(f"PASS {msg}"); sys.exit(0)
