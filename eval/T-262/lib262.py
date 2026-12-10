"""T-262 · thư viện dùng chung của eval tầng 1 (không phải eval; gate.py không chạy file này).

Eval kiểm HÀNH VI qua hợp đồng dòng lệnh trong products/T-262-dang-bai-sns.md, không biết cách cài đặt:
  - gọi `bin/sns` trong thư mục đang chạy (gate.py --cwd <thư mục code>) hoặc lệnh trong biến SNS_CLI;
  - dựng MỘT máy chủ giả cục bộ (127.0.0.1, cổng ngẫu nhiên) đóng vai Threads API, Slack webhook;
  - không bao giờ mở kết nối ra ngoài 127.0.0.1; token, khoá ký đều là giá trị giả sinh trong lúc chạy.
File này cũng là ĐỊNH NGHĨA CHUẨN của dấu vân tay bài và chữ ký duyệt (fingerprint, approval_message).
Cần thư viện `cryptography` (có sẵn trong môi trường gate, như eval/lib/capu_decision.py).
v3 (ADR-189, hai repo): thêm phần kiểm tĩnh + hành vi cho bộ workflow mẫu `runner/workflows/` của repo code, script ghim `scripts/sns-runner-check.sh`,
script lưu bền `scripts/sns-persist.sh`, và kiểm bin/sns tự chứa (không phụ thuộc thư mục eval của tohong-hq).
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
STATES = {"pending", "publishing", "published", "failed", "cancelled", "unconfirmed"}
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


HOOK_SRC = """import json, os, sys, shutil, urllib.request
q = os.environ["SNS_QUEUE_DIR"]
n = json.load(urllib.request.urlopen(os.environ["T262_PROBE"], timeout=5))["publishes"]
marked, pd = [], os.path.join(q, "posts")
for f in sorted(os.listdir(pd)):
    p = json.load(open(os.path.join(pd, f), encoding="utf-8"))
    if (p.get("platform_state") or {}).get("publish_called_at"): marked.append(p["id"])
open(os.environ["T262_HOOKLOG"], "a").write(json.dumps({"publishes": n, "marked": marked}) + "\\n")
s = os.environ.get("T262_SNAPDIR")
if s:
    shutil.rmtree(s, ignore_errors=True); shutil.copytree(q, s)
sys.exit(int(os.environ.get("T262_HOOK_EXIT", "0")))
"""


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
LOST = ("publish_then_500", "publish_then_hang", "publish_then_drop")   # publish thành công phía Threads nhưng phản hồi mất / lỗi


class Fake:
    """Máy chủ giả. self.requests = danh sách mọi request đã nhận (dict: method, path, query, form, json, headers, raw).
    Lập trình lỗi: fake.plan("create"|"publish"|"status"|"insights"|"refresh"|"slack"|"media", [phản hồi…]); mỗi request lấy một
    phản hồi đầu hàng (thứ tự xử lý các bài không thuộc hợp đồng: muốn một bài cụ thể lỗi thì dùng fake.fail_text). Phản hồi = (mã HTTP, dict thân) | "hang" (treo quá hạn) | cho kind "publish": "publish_then_500" / "publish_then_hang" / "publish_then_drop" (đăng THẬT rồi trả 500 / treo quá hạn / đóng kết nối).
    Chế độ: fake.publish_keeps_finished = True: sau publish thành công trạng thái container vẫn là FINISHED (giả định G2 sai). fake.publish_calls[creation_id] = số request publish; fake.media = {mã bài: container} = các bài thật đã lên."""
    def __init__(self, uid="17890001"):
        self.uid, self.requests, self.plans, self.lock = uid, [], {}, threading.Lock()
        self.containers, self.media, self.n = {}, {}, 0
        self.default_status = "FINISHED"
        self.publish_keeps_finished = False   # chế độ: publish thành công nhưng trạng thái container KHÔNG thành PUBLISHED (G2 sai)
        self.publish_calls = {}               # {creation_id: số request publish đã nhận}: > 1 là đăng lần hai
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
                if code == "drop":                  # đã xử lý xong phía máy chủ nhưng đóng kết nối, không trả gì
                    self.close_connection = True
                    try: self.wfile.flush()
                    except Exception: pass
                    return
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
        if p == "/_probe": return "probe"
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
        if k == "probe":      # cho hook của eval hỏi: đã có bao nhiêu request publish tới lúc này
            return 200, {"publishes": sum(1 for r in self.requests if r.get("kind") == "publish")}
        if self._token_of(req) != TOKEN:
            return 401, {"error": {"message": "Invalid OAuth access token", "type": "OAuthException", "code": 190}}
        if planned and planned not in LOST:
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
            self.publish_calls[cid] = self.publish_calls.get(cid, 0) + 1
            if not c or c["status"] != "FINISHED":
                return 400, {"error": {"message": "Container not ready", "type": "THApiException", "code": 24}}
            self.n += 1
            mid = f"m{5000 + self.n}"
            if not self.publish_keeps_finished: c["status"] = "PUBLISHED"
            self.media[mid] = cid      # mỗi phần tử = một bài thật đã lên Threads; > 1 phần tử cho một container là ĐĂNG TRÙNG
            if planned == "publish_then_500":
                return 500, {"error": {"message": "An unknown error occurred", "code": 1}}
            if planned == "publish_then_hang":
                return "hang", None
            if planned == "publish_then_drop":
                return "drop", None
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
                    if k.lower() not in ("http_proxy", "https_proxy", "all_proxy", "pythonpath", "lib262_dir") and not k.startswith(("SNS_", "THREADS_"))}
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

    def use_hook(self, exit_code=0, snap=None):
        """Đặt SNS_PERSIST_CMD là một lệnh giả: ghi vào log (số request publish ĐÃ có + các bài đã có dấu publish_called_at) rồi thoát exit_code.
        Dùng để kiểm: dấu 'đã gọi publish' phải nằm trong file và đã được lưu bền TRƯỚC khi có request publish. snap = thư mục chép hàng chờ lúc lưu (giả lập ảnh chụp git)."""
        hp = os.path.join(self.tmp, "persist_hook.py"); self.hooklog = os.path.join(self.tmp, "hook.log")
        open(hp, "w").write(HOOK_SRC)
        self.env.update({"SNS_PERSIST_CMD": f"{sys.executable} -I {hp}", "T262_PROBE": self.fake.base + "/_probe", "T262_HOOKLOG": self.hooklog,
                         "T262_HOOK_EXIT": str(exit_code)})
        if snap: self.env["T262_SNAPDIR"] = snap

    def hook_calls(self):
        return [json.loads(l) for l in open(self.hooklog).read().splitlines() if l.strip()] if os.path.exists(self.hooklog) else []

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




# ======================================================================================================
# v3 · ADR-189 · hai repo. Repo code `phungrk/tohong-sns` (agent ghi được, KHÔNG TIN CẬY cho tới khi Capu ghim) chứa bin/sns, scripts/,
# và bộ workflow MẪU `runner/workflows/*.yml`. Repo chạy `phungrk/tohong-sns-runner` (App của Claude không có quyền) chứa workflow thật
# (Capu chép từ bản mẫu), PINNED_COMMIT (Capu gõ tay), secret, hàng chờ `docs/`. Eval kiểm bản mẫu + script + bin/sns trong repo code.
# ======================================================================================================
import glob, re, tempfile

CODE_REPO = "phungrk/tohong-sns"
PIN_URL = "https://github.com/phungrk/tohong-sns.git"
EXPECTED_WF = {"sns-run.yml", "sns-approve.yml", "sns-cancel.yml", "sns-daily.yml"}
SECRET_NAMES = ("THREADS_ACCESS_TOKEN", "SNS_SLACK_WEBHOOK_URL", "SNS_APPROVAL_SIGNING_KEY", "SNS_RUNNER_DEPLOY_KEY", "SNS_SECRET_WRITER_TOKEN")
ALLOWED_ON = {"schedule", "workflow_dispatch", "issue_comment"}
CHECKOUT_RE = re.compile(r"actions/checkout@[0-9a-f]{40}")
# lệnh kéo thêm thứ gì đó về lúc chạy (làm mã đã ghim đổi hành vi mà mã commit không đổi): cấm trong workflow mẫu, bin/ và scripts/
BANNED_FETCH = [(r"\bcurl\b", "curl"), (r"\bwget\b", "wget"), (r"\bpip3?\b", "pip"), (r"\bnpm\b", "npm"), (r"\bnpx\b", "npx"), (r"\byarn\b", "yarn"),
                (r"\bapt(-get)?\b", "apt"), (r"\bbrew\b", "brew"), (r"\bdocker\b", "docker"), (r"\bgo\s+(install|get)\b", "go install"), (r"\bcargo\b", "cargo"),
                (r"\bgem\s+install\b", "gem install"), (r"\|\s*(ba|z)?sh\b", "pipe vào shell (curl | sh)"), (r"git\s+submodule", "git submodule"), (r"(^|[^\w.])eval\s*\(|(?m:^\s*eval\s+[\"'$])", "eval")]
DOC_HOSTS = {"graph.threads.net", "graph.threads.com", "www.threads.net", "threads.net", "developers.facebook.com", "docs.github.com"}


def wf_dir():
    return os.environ.get("SNS_WORKFLOWS_DIR") or os.path.join(os.getcwd(), "runner", "workflows")


def wf_files():
    """Mọi file workflow trong bộ mẫu (KHÔNG chỉ sns-*). Trả [(tên, văn bản, dict yaml, tập trigger)]."""
    import yaml
    wd = wf_dir()
    out = []
    for f in sorted(glob.glob(os.path.join(wd, "*.yml")) + glob.glob(os.path.join(wd, "*.yaml"))):
        txt = open(f, encoding="utf-8").read()
        y = yaml.safe_load(txt) or {}
        on = y.get(True, y.get("on"))
        on = {on: None} if isinstance(on, str) else {k: None for k in on} if isinstance(on, list) else (on or {})
        out.append((os.path.basename(f), txt, y, on))
    need(out, f"không thấy workflow mẫu nào trong {wd} (bản mẫu nằm ở runner/workflows/ của repo code; Capu chép sang repo chạy)")
    return out


def workflows_hash(d):
    """Định nghĩa chuẩn của 'mã băm bộ workflow': sha256 của chuỗi gồm, với mỗi file trực tiếp trong thư mục theo thứ tự tên (byte),
    một dòng '<sha256 hex nội dung> <tên>\\n'. Tương đương shell: (cd D && for f in $(LC_ALL=C ls -A); do printf '%s %s\\n' "$(sha256sum < "$f" | cut -d' ' -f1)" "$f"; done | sha256sum | cut -d' ' -f1)"""
    lines = "".join(f"{hashlib.sha256(open(os.path.join(d, n), 'rb').read()).hexdigest()} {n}\n" for n in sorted(os.listdir(d), key=lambda x: x.encode()))
    return hashlib.sha256(lines.encode()).hexdigest()


def _runs(job):
    return [(i, st, st.get("run") or "") for i, st in enumerate(job.get("steps") or [])]


def audit_workflows():
    """Luật tĩnh cho BỘ WORKFLOW MẪU (bản đang chạy ở repo chạy phải khớp từng byte: sns-runner-check.sh). Sau ADR-189 repo chạy không còn nhánh/PR/dispatch của agent,
    nên phần còn lại là: người lạ (issue_comment, PR từ fork), mã bị đổi sau khi ghim, và rò secret qua log công khai."""
    facts = {"approve": [], "cron": [], "cancel": [], "intake": [], "writers": []}
    files = wf_files()
    need({n for n, _, _, _ in files} == EXPECTED_WF and sorted(os.listdir(wf_dir())) == sorted(EXPECTED_WF),
         f"bộ mẫu phải có đúng 4 file {sorted(EXPECTED_WF)} (không file nào khác), được {sorted(os.listdir(wf_dir()))}")
    for name, txt, y, on in files:
        w = lambda m: f"{name}: {m}"
        need(set(on) <= ALLOWED_ON and set(on), w(f"trigger {sorted(set(on) - ALLOWED_ON)} không được phép; chỉ schedule, workflow_dispatch, issue_comment (người lạ kích hoạt được push/pull_request/pull_request_target/workflow_run…)"))
        if "issue_comment" in on:
            need((on["issue_comment"] or {}).get("types") == ["created"], w("issue_comment chỉ được types: [created]"))
        need("secrets: inherit" not in txt and "workflow_call" not in txt, w("không dùng secrets: inherit / workflow_call"))
        need(isinstance(y.get("permissions"), dict), w("phải khai permissions ở cấp workflow (dạng bảng, mặc định chỉ đọc)"))
        need(not re.search(r"\bcontinue-on-error\b", txt), w("không dùng continue-on-error (làm sai nghĩa failure()/success() của bước báo kết quả)"))
        jobs = y.get("jobs") or {}
        need(jobs, w("không có job"))
        for jn, job in jobs.items():
            jw_ = lambda m: f"{name}/{jn}: {m}"
            need("uses" not in job, jw_("không dùng reusable workflow ở cấp job"))
            need(job.get("runs-on") == "ubuntu-latest" and not ({"container", "services", "environment"} & set(job)),
                 jw_("runs-on: ubuntu-latest, không container/services (kéo ảnh không ghim), không environment (secret ở mức repo của repo chạy; cô lập bằng repo, không bằng nhánh)"))
            for scope, perms in (("workflow", y.get("permissions")), ("job", job.get("permissions"))):
                if perms is None: continue
                need(isinstance(perms, dict), jw_(f"permissions {scope} phải là bảng"))
                for k, v in perms.items():
                    need(v in ("read", "none") or (k == "issues" and v == "write" and "issue_comment" in on),
                         jw_(f"permissions {k}: {v} không được phép: GITHUB_TOKEN chỉ đọc (ghi dữ liệu bằng khoá triển khai SNS_RUNNER_DEPLOY_KEY); ngoại lệ duy nhất issues: write ở workflow duyệt để đăng câu trả lời"))
            steps = job.get("steps") or []
            need(steps, jw_("không có bước"))
            jtxt = json.dumps(job, ensure_ascii=False)
            if "issue_comment" in on:
                cond = str(job.get("if") or "")
                need(re.search(r"github\.event\.comment\.user\.login\s*==\s*'phungrk'", cond) and re.search(r"github\.event\.comment\.performed_via_github_app\s*==\s*null", cond)
                     and re.search(r"github\.event\.issue\.pull_request\s*==\s*null", cond),
                     jw_("job chạy bằng issue_comment phải có `if:` chặn người lạ, GitHub App và bình luận trên PR TRƯỚC khi chạm secret"))
            # ---- phần đầu bắt buộc của mọi job: checkout repo chạy -> đọc PINNED_COMMIT -> checkout code ở đúng mã đó -> sns-runner-check.sh -> rồi mới được chạm vào code/
            i_run = next((i for i, s in enumerate(steps) if str(s.get("uses") or "").startswith("actions/checkout@") and not (s.get("with") or {}).get("repository")), None)
            need(i_run is not None and CHECKOUT_RE.fullmatch(steps[i_run]["uses"]), jw_("thiếu bước checkout repo chạy bằng actions/checkout ghim đủ 40 ký tự commit"))
            need("SNS_RUNNER_DEPLOY_KEY" in str((steps[i_run].get("with") or {}).get("ssh-key", "")), jw_("checkout repo chạy phải dùng ssh-key: ${{ secrets.SNS_RUNNER_DEPLOY_KEY }} (đẩy dữ liệu bằng khoá triển khai)"))
            i_pin = next((i for i, s in enumerate(steps) if "PINNED_COMMIT" in (s.get("run") or "") and "[0-9a-f]{40}" in (s.get("run") or "")), None)
            need(i_pin is not None and steps[i_pin].get("id") and "GITHUB_OUTPUT" in steps[i_pin]["run"], jw_("thiếu bước đọc PINNED_COMMIT, kiểm đúng 40 ký tự [0-9a-f]{40} và ghi sha ra GITHUB_OUTPUT (có id)"))
            pid = steps[i_pin]["id"]
            i_code = next((i for i, s in enumerate(steps) if str(s.get("uses") or "").startswith("actions/checkout@") and (s.get("with") or {}).get("repository")), None)
            need(i_code is not None and CHECKOUT_RE.fullmatch(steps[i_code]["uses"]), jw_("thiếu bước checkout code bằng actions/checkout ghim đủ 40 ký tự"))
            cw = steps[i_code]["with"]
            need(cw.get("repository") == CODE_REPO and cw.get("ref") == "${{ steps.%s.outputs.sha }}" % pid and cw.get("path") == "code" and cw.get("persist-credentials") is False
                 and not cw.get("submodules") and not cw.get("lfs") and not (set(cw) - {"repository", "ref", "path", "persist-credentials", "fetch-depth"}),
                 jw_(f"checkout code phải đúng: repository {CODE_REPO}, ref = sha đã kiểm từ PINNED_COMMIT, path code, persist-credentials: false, không submodules/lfs/token; được {cw}"))
            i_chk = next((i for i, s in enumerate(steps) if re.search(r"bash\s+code/scripts/sns-runner-check\.sh\s+\.\s+code\b", s.get("run") or "")), None)
            need(i_chk is not None and i_run < i_pin < i_code < i_chk, jw_("thứ tự bắt buộc: checkout repo chạy < đọc PINNED_COMMIT < checkout code < `bash code/scripts/sns-runner-check.sh . code`"))
            for i, st in enumerate(steps):
                sw = lambda m: jw_(f"bước {i + 1}: {m}")
                u = st.get("uses")
                if u:
                    need(CHECKOUT_RE.fullmatch(u), sw(f"action {u}: chỉ được actions/checkout ghim đủ 40 ký tự commit (không action bên thứ ba, không tag/nhánh)"))
                run_ = st.get("run") or ""
                if i < i_chk and i != i_chk:
                    need(not re.search(r"\bcode/(bin|scripts)/|\bsns-persist", run_), sw("chạm vào code/ trước khi sns-runner-check.sh xác nhận mã ghim"))
                need(not re.search(r"\$\{\{[^}]*(github\.event|github\.head_ref|inputs\.|secrets\.|vars\.)", run_), sw("nội suy ${{ event / inputs / secrets / vars }} vào dòng lệnh (tiêm lệnh); phải đi qua env:"))
                need(not re.search(r"(^|[\s;&|])(printenv|env)\s*($|[;&|>])|set\s+-[a-z]*x|ACTIONS_STEP_DEBUG|git\s+push\s+.*(--force|-f\b)", run_, re.M), sw("in cả môi trường / set -x / force push"))
                for pat, nm in BANNED_FETCH:
                    need(not re.search(pat, run_), sw(f"`{nm}`: cấm kéo thêm thứ gì lúc chạy (làm mã đã ghim đổi hành vi mà mã commit không đổi)"))
                need(not re.search(r"git\s+(-C\s+code|--git-dir[= ]code)", run_), sw("không được đụng vào cây code/ bằng git (fetch/pull/checkout/reset): nó chỉ đúng một mã commit"))
                for url in re.findall(r"https?://[^\s'\"]+", run_):
                    need(url == PIN_URL, sw(f"URL {url}: chỉ được {PIN_URL} (nơi lấy nhánh agent như dữ liệu)"))
                if re.search(r"code/bin/sns\s+run\b", run_):
                    need("SNS_PERSIST_CMD" in json.dumps(st) + json.dumps(job.get("env") or {}) + json.dumps(y.get("env") or {}),
                         sw("bước chạy `bin/sns run` phải đặt SNS_PERSIST_CMD (lưu bền dấu 'đã gọi publish' lên git trước khi publish)"))
            writer = re.search(r"code/bin/sns\s+(run|approve|cancel|metrics|token|intake)\b", txt)
            if writer:
                need("sns-persist.sh" in txt and "SNS_QUEUE_DIR: docs" in txt, w("workflow ghi dữ liệu phải đặt SNS_QUEUE_DIR: docs và kết thúc bằng bash code/scripts/sns-persist.sh"))
                facts["writers"].append(name)
        if "SNS_APPROVAL_SIGNING_KEY" in txt:
            need(set(on) == {"issue_comment"} and "GITHUB_EVENT_PATH" in txt, w("khoá ký duyệt chỉ được nhận ở workflow chạy bằng đúng issue_comment, đọc sự kiện từ GITHUB_EVENT_PATH"))
            need(re.search(r"group:.*github\.event\.comment\.id", txt) and "cancel-in-progress: true" not in txt, w("workflow duyệt phải có concurrency.group theo từng bình luận (github.event.comment.id), không huỷ lượt đang chờ (F14: nhóm hằng số nuốt mất cú duyệt)"))
            # D2 điểm 5: chỉ báo "đã duyệt" SAU khi dữ liệu đã lưu bền
            st = next(iter(y["jobs"].values()))["steps"]
            ip = [i for i, s in enumerate(st) if "sns-persist.sh" in (s.get("run") or "")]
            isv = [i for i, s in enumerate(st) if "reply_if_saved" in (s.get("run") or "")]
            inn = [i for i, s in enumerate(st) if "reply_if_not_saved" in (s.get("run") or "")]
            need(len(ip) == 1 and len(isv) == 1 and len(inn) == 1 and ip[0] < isv[0] and ip[0] < inn[0], w("phải có đúng một bước lưu bền (sns-persist.sh), rồi một bước đăng reply_if_saved và một bước đăng reply_if_not_saved, cả hai SAU bước lưu"))
            need("--redo" in st[ip[0]]["run"], w("bước lưu bền của workflow duyệt phải có --redo (xung đột thì áp lại cú duyệt lên dữ liệu mới nhất thay vì mất)"))
            cs, cn = str(st[isv[0]].get("if") or "success()"), str(st[inn[0]].get("if") or "")
            need("failure()" not in cs and "always()" not in cs and "success()" in cs, w("bước đăng reply_if_saved phải chạy chỉ khi các bước trước thành công (if: success() hoặc bỏ trống), không failure()/always()"))
            need("failure()" in cn and "success()" not in cn, w("bước đăng reply_if_not_saved phải có if: failure()"))
            facts["approve"].append(name)
        if re.search(r"code/bin/sns\s+run\b", txt):
            need("schedule" in on, w("workflow chạy `bin/sns run` phải có schedule"))
            cc = y.get("concurrency")
            need(isinstance(cc, dict) and cc.get("group") and cc.get("cancel-in-progress") is False, w("workflow nhịp đăng phải có concurrency.group và cancel-in-progress: false"))
            facts["cron"].append(name)
        if re.search(r"code/bin/sns\s+intake\b", txt):
            need("claude/" in txt and "git -C agent" in txt and "tohong-sns.git" in txt, w("intake phải lấy nhánh agent `claude/*` của repo code về thư mục RIÊNG (agent/) như dữ liệu, chạy bằng bin/sns của mã ghim"))
            facts["intake"].append(name)
        if re.search(r"code/bin/sns\s+cancel\b", txt):
            need(set(on) == {"workflow_dispatch"}, w("workflow huỷ chỉ được workflow_dispatch"))
            need("SNS_APPROVAL_SIGNING_KEY" not in txt, w("workflow huỷ không được nhận khoá ký duyệt"))
            facts["cancel"].append(name)
        if "gh secret set" in txt:
            need(name == "sns-daily.yml" and "SNS_SECRET_WRITER_TOKEN" in txt, w("chỉ sns-daily được ghi secret (token làm mới), bằng SNS_SECRET_WRITER_TOKEN"))
    need(len(facts["approve"]) == 1, f"phải có đúng một workflow nhận SNS_APPROVAL_SIGNING_KEY, thấy {facts['approve']}")
    return facts


def test_pin_steps():
    """Chạy THẬT bước đọc PINNED_COMMIT của từng job trong bộ mẫu với 13 kiểu nội dung file: chỉ đúng 40 ký tự thập lục phân thường, một dòng, mới được ra sha;
    mọi thứ khác (tên nhánh, tag, mã rút gọn, thiếu file…) -> thoát khác 0 và không ghi gì ra GITHUB_OUTPUT (không chạy gì: đóng mặc định)."""
    good = "0123456789abcdef0123456789abcdef01234567"
    variants = {"đủ 40 hex + xuống dòng": (good + "\n", True), "đủ 40 hex không xuống dòng": (good, True), "thiếu file": (None, False), "rỗng": ("", False), "tên nhánh": ("main\n", False),
                "tag": ("v1.0.0\n", False), "mã rút gọn 7": (good[:7] + "\n", False), "39 ký tự": (good[:39] + "\n", False), "41 ký tự": (good + "0\n", False),
                "chữ hoa": (good.upper() + "\n", False), "thêm dòng sau": (good + "\nmain\n", False), "có khoảng trắng đầu": (" " + good + "\n", False), "CRLF": (good + "\r\n", False),
                "tiền tố": ("sha=" + good + "\n", False)}
    n = 0
    for name, txt, y, on in wf_files():
        for jn, job in (y.get("jobs") or {}).items():
            st = next(s for s in job["steps"] if "PINNED_COMMIT" in (s.get("run") or "") and "[0-9a-f]{40}" in (s.get("run") or ""))
            for vn, (content, ok) in variants.items():
                d = tempfile.mkdtemp(prefix="t262-pin-")
                try:
                    out = os.path.join(d, "gh_output"); open(out, "w").close()
                    if content is not None: open(os.path.join(d, "PINNED_COMMIT"), "w", newline="").write(content)
                    r = subprocess.run(["bash", "--noprofile", "--norc", "-e", "-c", st["run"]], cwd=d, capture_output=True, text=True,
                                       env={"PATH": os.environ.get("PATH", ""), "GITHUB_OUTPUT": out, "HOME": d}, timeout=30)
                    got = open(out).read().strip()
                    if ok: need(r.returncode == 0 and got == "sha=" + good, f"{name}/{jn}: PINNED_COMMIT hợp lệ ({vn}) phải ra `sha={good}`, được mã {r.returncode} và {got!r}")
                    else: need(r.returncode != 0 and not got, f"{name}/{jn}: PINNED_COMMIT '{vn}' phải bị từ chối (thoát khác 0, không ra sha); được mã {r.returncode} và {got!r}")
                    n += 1
                finally:
                    shutil.rmtree(d, ignore_errors=True)
    return n


def _git_env(home, identity=False):
    e = {"PATH": os.environ.get("PATH", ""), "HOME": home, "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_CONFIG_SYSTEM": "/dev/null", "GIT_TERMINAL_PROMPT": "0", "LC_ALL": "C"}
    if identity: e.update(GIT_AUTHOR_NAME="eval", GIT_AUTHOR_EMAIL="eval@example.invalid", GIT_COMMITTER_NAME="eval", GIT_COMMITTER_EMAIL="eval@example.invalid")
    return e


def _git(args, cwd, env, ok=True):
    r = subprocess.run(["git"] + args, cwd=cwd, capture_output=True, text=True, env=env, timeout=60)
    if ok: need(r.returncode == 0, f"git {' '.join(args)} lỗi: {r.stderr[-200:]}")
    return r


def test_runner_check():
    """scripts/sns-runner-check.sh <thư mục repo chạy> <thư mục code>: xác nhận mã đang chạy đúng là mã Capu ghim, và bản workflow đang chạy khớp từng byte bản mẫu của mã đó.
    Thoát 3 + dòng `RUNNER_CHECK_FAIL <mã>` khi: pin_format · pin_mismatch · submodule (có .gitmodules hoặc gitlink) · dirty (cây code có thay đổi) · workflows_drift (khác/thiếu/thừa file so với runner/workflows/ của mã đó).
    Thoát 0 + `RUNNER_CHECK_OK pin=<sha> workflows=<mã băm theo lib262.workflows_hash>`."""
    script = os.path.join(os.getcwd(), "scripts", "sns-runner-check.sh")
    need(os.path.isfile(script), "chưa có scripts/sns-runner-check.sh")
    tpl = wf_dir()
    base = tempfile.mkdtemp(prefix="t262-rc-")
    try:
        env, genv = _git_env(base), _git_env(base, True)
        def make(mut=None):
            d = tempfile.mkdtemp(dir=base); code, runner = os.path.join(d, "code"), os.path.join(d, "runner")
            os.makedirs(os.path.join(code, "runner")); shutil.copytree(tpl, os.path.join(code, "runner", "workflows"))
            open(os.path.join(code, "README"), "w").write("x\n")
            if mut == "submodule": open(os.path.join(code, ".gitmodules"), "w").write('[submodule "x"]\n\tpath = x\n\turl = https://example.invalid/x.git\n')
            _git(["init", "-q", "-b", "main"], code, genv); _git(["add", "-A"], code, genv)
            if mut == "gitlink": _git(["update-index", "--add", "--cacheinfo", "160000," + "ab" * 20 + ",vendor/x"], code, genv)
            _git(["commit", "-q", "-m", "c"], code, genv)
            sha = _git(["rev-parse", "HEAD"], code, genv).stdout.strip()
            shutil.copytree(tpl, os.path.join(runner, ".github", "workflows")); open(os.path.join(runner, "PINNED_COMMIT"), "w").write(sha + "\n")
            return code, runner, sha
        def chk(code, runner):
            r = subprocess.run(["bash", script, runner, code], capture_output=True, text=True, env=env, timeout=60)
            return r, r.stdout + r.stderr
        code, runner, sha = make()
        r, out = chk(code, runner)
        need(r.returncode == 0 and f"RUNNER_CHECK_OK pin={sha} workflows={workflows_hash(tpl)}" in out, f"đối chứng: mã ghim đúng + workflow khớp phải thoát 0 và in `RUNNER_CHECK_OK pin={sha} workflows={workflows_hash(tpl)}`; được {r.returncode} {out[-300:]}")
        cases = []
        for nm, content in {"thiếu file": None, "tên nhánh": "main\n", "rút gọn": "abc1234\n", "chữ hoa": "ABCDEF0123456789ABCDEF0123456789ABCDEF01\n", "hai dòng": "x\n"}.items():
            cases.append(("pin_format", nm, content))
        for want, nm, content in cases:
            code, runner, sha = make(); pf = os.path.join(runner, "PINNED_COMMIT")
            if content is None: os.remove(pf)
            else: open(pf, "w").write(sha + "\n" + content if nm == "hai dòng" else content)
            r, out = chk(code, runner); need(r.returncode == 3 and f"RUNNER_CHECK_FAIL {want}" in out, f"pin '{nm}': phải thoát 3 + RUNNER_CHECK_FAIL {want}; được {r.returncode} {out[-200:]}")
        code, runner, sha = make(); open(os.path.join(runner, "PINNED_COMMIT"), "w").write("0" * 40 + "\n")
        r, out = chk(code, runner); need(r.returncode == 3 and "RUNNER_CHECK_FAIL pin_mismatch" in out, f"pin khác HEAD của code: phải pin_mismatch; được {r.returncode} {out[-200:]}")
        for mut in ("submodule", "gitlink"):
            code, runner, sha = make(mut); r, out = chk(code, runner)
            need(r.returncode == 3 and "RUNNER_CHECK_FAIL submodule" in out, f"cây code có {mut}: phải RUNNER_CHECK_FAIL submodule; được {r.returncode} {out[-200:]}")
        code, runner, sha = make(); open(os.path.join(code, "README"), "w").write("sửa\n"); r, out = chk(code, runner)
        need(r.returncode == 3 and "RUNNER_CHECK_FAIL dirty" in out, f"cây code đã bị sửa sau checkout: phải dirty; được {r.returncode} {out[-200:]}")
        for nm, fn in {"sửa một byte": lambda w: open(os.path.join(w, "sns-run.yml"), "a").write("#"), "thêm workflow lạ": lambda w: open(os.path.join(w, "evil.yml"), "w").write("on: push\n"),
                       "thiếu workflow": lambda w: os.remove(os.path.join(w, "sns-cancel.yml")), "thêm file không phải yml": lambda w: open(os.path.join(w, "notes.txt"), "w").write("x")}.items():
            code, runner, sha = make(); fn(os.path.join(runner, ".github", "workflows")); r, out = chk(code, runner)
            need(r.returncode == 3 and "RUNNER_CHECK_FAIL workflows_drift" in out, f"workflow ở repo chạy '{nm}': phải workflows_drift; được {r.returncode} {out[-200:]}")
    finally:
        shutil.rmtree(base, ignore_errors=True)
    return 14


def test_persist():
    """scripts/sns-persist.sh [--redo '<lệnh>']: lưu bền `$SNS_QUEUE_DIR` (mặc định docs) lên nhánh `$SNS_PERSIST_BRANCH` (mặc định main) của origin, KHÔNG BAO GIỜ ghi đè commit của bên khác.
    Nhánh hợp đồng: không có gì đổi -> PERSIST_NOOP thoát 0; đẩy được -> PERSIST_OK <sha>; bị từ chối (remote đã tiến) -> fetch + rebase rồi đẩy lại; rebase xung đột -> huỷ rebase,
    có --redo thì reset về origin rồi chạy lại lệnh redo trên dữ liệu mới nhất, rồi commit + đẩy; không --redo thì PERSIST_CONFLICT thoát 1 và remote không đổi. Tối đa 5 lần đẩy.
    Chỉ thêm file trong $SNS_QUEUE_DIR (sửa PINNED_COMMIT hay workflow ở bản làm việc không bao giờ được đẩy)."""
    script = os.path.join(os.getcwd(), "scripts", "sns-persist.sh")
    need(os.path.isfile(script), "chưa có scripts/sns-persist.sh")
    txt = open(script, encoding="utf-8").read()
    for ln in txt.splitlines():
        s = ln.split("#", 1)[0] if not ln.lstrip().startswith("#") else ""
        if re.search(r"\bpush\b", s):
            need(not re.search(r"--force|--mirror|--delete|(^|\s)-f(\s|$)|(^|[\s\"'])\+[A-Za-z]|\s:\S|--prune", s), f"sns-persist.sh: lệnh push có ghi đè/xoá/ép: `{ln.strip()}` (cấm force, +refspec, delete)")
    need(not re.search(r"git\s+reset\s+--hard\s+(?!origin/)", txt) and "--force" not in txt, "sns-persist.sh: reset --hard chỉ được về origin/<nhánh>; không --force")
    base = tempfile.mkdtemp(prefix="t262-ps-")
    try:
        genv, eenv = _git_env(base), _git_env(base, True)
        remote = os.path.join(base, "remote.git"); _git(["init", "-q", "--bare", "-b", "main", remote], base, genv)
        seed = os.path.join(base, "seed"); os.makedirs(os.path.join(seed, "docs", "posts"))
        wr = lambda p, s: (os.makedirs(os.path.dirname(p), exist_ok=True), open(p, "w").write(s))
        wr(os.path.join(seed, "PINNED_COMMIT"), "a" * 40 + "\n"); wr(os.path.join(seed, "docs", "posts", "a.json"), '{"v":1,"notified":[]}\n')
        for c in (["init", "-q", "-b", "main"], ["add", "-A"], ["commit", "-q", "-m", "seed"], ["remote", "add", "origin", remote], ["push", "-q", "origin", "main"]): _git(c, seed, eenv)
        def clone(n): d = os.path.join(base, n); _git(["clone", "-q", remote, d], base, genv); return d
        head = lambda: _git(["--git-dir", remote, "rev-parse", "main"], base, genv).stdout.strip()
        show = lambda p: _git(["--git-dir", remote, "show", "main:" + p], base, genv).stdout
        anc = lambda a: _git(["--git-dir", remote, "merge-base", "--is-ancestor", a, "main"], base, genv, ok=False).returncode == 0
        def persist(wc, *args):
            return subprocess.run(["bash", script, *args], cwd=wc, capture_output=True, text=True, env=dict(genv, SNS_QUEUE_DIR="docs"), timeout=120)
        w1, w2, w3, w4, w5 = (clone(n) for n in ("w1", "w2", "w3", "w4", "w5"))
        b0 = head()
        wr(os.path.join(w1, "docs", "posts", "a.json"), '{"v":1,"notified":["x"]}\n')
        r = persist(w1); need(r.returncode == 0 and "PERSIST_OK" in r.stdout and head() != b0 and show("docs/posts/a.json") == '{"v":1,"notified":["x"]}\n', f"đẩy thường: phải PERSIST_OK thoát 0 và remote có thay đổi; được {r.returncode} {r.stdout[-100:]} {r.stderr[-200:]}")
        h1 = head(); r = persist(w1)
        need(r.returncode == 0 and "PERSIST_NOOP" in r.stdout and head() == h1, f"không có gì đổi: phải PERSIST_NOOP, remote không đổi; được {r.returncode} {r.stdout[-100:]}")
        wr(os.path.join(w2, "docs", "posts", "b.json"), '{"v":2}\n')       # w2 cũ hơn remote nhưng khác file: rebase được
        r = persist(w2); need(r.returncode == 0 and anc(h1) and show("docs/posts/b.json") == '{"v":2}\n' and '"x"' in show("docs/posts/a.json"), f"đẩy từ bản cũ: phải rebase, GIỮ commit của bên kia (tổ tiên) và thêm b.json; được {r.returncode} {r.stderr[-200:]}")
        h2 = head(); a2 = show("docs/posts/a.json")
        wr(os.path.join(w3, "docs", "posts", "a.json"), '{"v":1,"approval":"w3","notified":[]}\n')   # cùng dòng với thay đổi của remote: xung đột
        r = persist(w3); need(r.returncode == 1 and "PERSIST_CONFLICT" in r.stdout + r.stderr and head() == h2 and show("docs/posts/a.json") == a2, f"xung đột không --redo: phải PERSIST_CONFLICT thoát 1, remote KHÔNG đổi; được {r.returncode} head_đổi={head() != h2}")
        wr(os.path.join(w4, "docs", "posts", "a.json"), '{"v":1,"approval":"w4","notified":[]}\n')
        redo = "python3 -c \"import json;p='docs/posts/a.json';d=json.load(open(p));d['approval']='w4';open(p,'w').write(json.dumps(d,separators=(',',':'))+'\\n')\""
        r = persist(w4, "--redo", redo); fin = json.loads(show("docs/posts/a.json") or "{}")
        need(r.returncode == 0 and anc(h2) and fin.get("approval") == "w4" and fin.get("notified") == ["x"], f"xung đột có --redo: phải áp lại lệnh redo trên dữ liệu mới nhất (giữ notified của bên kia + approval của mình) và GIỮ lịch sử; được {r.returncode} {fin} {r.stderr[-200:]}")
        h3 = head()
        r = persist(w4, "--redo", "exit 7")
        need(r.returncode == 0 and head() == h3, "không có thay đổi mới thì PERSIST_NOOP kể cả khi có --redo")
        wr(os.path.join(w5, "PINNED_COMMIT"), "b" * 40 + "\n"); wr(os.path.join(w5, ".github", "workflows", "sns-run.yml"), "on: push\n"); wr(os.path.join(w5, "docs", "posts", "c.json"), '{"v":3}\n')
        r = persist(w5); need(r.returncode == 0 and show("docs/posts/c.json") == '{"v":3}\n' and show("PINNED_COMMIT") == "a" * 40 + "\n", f"chỉ được đẩy thư mục dữ liệu: PINNED_COMMIT/workflow sửa ở bản làm việc không bao giờ được đẩy; được {r.returncode} {r.stderr[-200:]}")
        need(_git(["--git-dir", remote, "ls-tree", "-r", "--name-only", "main"], base, genv).stdout.split() == sorted(["PINNED_COMMIT", "docs/posts/a.json", "docs/posts/b.json", "docs/posts/c.json"]), "remote có file ngoài dữ liệu")
    finally:
        shutil.rmtree(base, ignore_errors=True)
    return 8


def _text_files(root, sub):
    out = []
    for d in sub:
        for dp, dn, fs in os.walk(os.path.join(root, d)):
            dn[:] = [x for x in dn if x not in (".git", "node_modules", "__pycache__")]
            for f in fs:
                p = os.path.join(dp, f)
                if os.path.islink(p) or os.path.getsize(p) > 3_000_000: continue
                try: out.append((os.path.relpath(p, root), open(p, encoding="utf-8").read()))
                except (UnicodeDecodeError, OSError): pass
    return out


def _strip_comments(t):
    return "\n".join(l for l in t.splitlines() if not l.lstrip().startswith(("#", "//", "*", "/*")))


def audit_code_tree():
    """Mã đã ghim phải KHÔNG kéo theo thứ gì đổi được sau khi ghim (ADR-189): không submodule (kể cả gitlink), không lệnh tải/cài gói lúc chạy, không curl|sh,
    không địa chỉ mạng ngoài danh sách (Threads, tài liệu), repo code không giữ workflow dùng secret/environment, đủ bộ mẫu + hai script, bin/sns không nhắc tới eval/tohong-hq."""
    root = os.getcwd()
    need(not os.path.exists(os.path.join(root, ".gitmodules")), "(F) repo code có .gitmodules: submodule kéo thêm mã đổi được sau khi ghim")
    if os.path.isdir(os.path.join(root, ".git")):
        r = subprocess.run(["git", "ls-files", "-s"], cwd=root, capture_output=True, text=True)
        need(r.returncode != 0 or not [l for l in r.stdout.splitlines() if l.startswith("160000")], "(F) repo code có gitlink (mode 160000): mã ngoài repo, đổi được sau khi ghim")
    for rel in ("scripts/sns-runner-check.sh", "scripts/sns-persist.sh", "bin/sns"):
        need(os.path.isfile(os.path.join(root, rel)), f"(F) thiếu {rel}")
    for rel, t in _text_files(root, ["bin", "scripts"]):
        c = _strip_comments(t)
        for pat, nm in BANNED_FETCH:
            need(not re.search(pat, c), f"(F) {rel}: `{nm}`: cấm tải/cài/chạy mã lúc chạy (mã ghim phải tự chứa; thư viện cần dùng thì chép vào repo, nằm trong mã commit đã ghim)")
        for host in re.findall(r"https?://([A-Za-z0-9.-]+)", c):
            need(host in DOC_HOSTS, f"(F) {rel}: địa chỉ {host} ngoài danh sách {sorted(DOC_HOSTS)}; địa chỉ chạy thật chỉ đến từ biến môi trường (THREADS_API_BASE, SNS_SLACK_WEBHOOK_URL)")
    wd = os.path.join(root, ".github", "workflows")
    if os.path.isdir(wd):
        for f in os.listdir(wd):
            t = open(os.path.join(wd, f), encoding="utf-8", errors="ignore").read()
            need(not re.search(r"secrets\.(?!GITHUB_TOKEN\b)|^\s*environment\s*:", t, re.M) and "bin/sns" not in t, f"(F) .github/workflows/{f} của repo code dùng secret/environment hoặc chạy bin/sns: workflow chạy thật chỉ ở repo chạy (repo code là nơi agent ghi được)")
    wf_files()
    for rel, t in _text_files(root, ["bin", "scripts", "runner"]):
        need(not re.search(r"lib262|LIB262_DIR|tohong-hq|eval/T-\d|eval/invariants", _strip_comments(t)), f"(F) {rel}: nhắc tới eval/tohong-hq: bin/sns và scripts phải tự chứa")
    return True


def audit_self_contained():
    """bin/sns phải tự chứa (D2 điểm 6): chép cả cây repo code (bỏ .git) sang thư mục trống, không PYTHONPATH/LIB262_DIR, không có tohong-hq bên cạnh -> `add` + `validate` vẫn chạy."""
    if os.environ.get("SNS_CLI"): return "bỏ qua (SNS_CLI đặt)"
    root = os.getcwd(); d = tempfile.mkdtemp(prefix="t262-iso-")
    try:
        dst = os.path.join(d, "x", "y", "tohong-sns"); shutil.copytree(root, dst, ignore=shutil.ignore_patterns(".git", "__pycache__"))
        q = os.path.join(d, "q")
        e = {k: v for k, v in os.environ.items() if k.upper() not in ("PYTHONPATH", "LIB262_DIR") and not k.startswith(("SNS_", "THREADS_"))}
        e.update(SNS_QUEUE_DIR=q, SNS_NOW="2026-12-01T08:00:00+07:00", HOME=d)
        r = subprocess.run([os.path.join(dst, "bin", "sns"), "add", "--platform", "threads", "--at", "2026-12-05 09:30", "--text", "Tự chứa", "--by", "x"], cwd=d, capture_output=True, text=True, env=e, timeout=60)
        need(r.returncode == 0, f"bin/sns chép sang thư mục trống không chạy được (mã {r.returncode}): {(r.stderr or r.stdout)[-300:]} — phải tự chứa, không phụ thuộc eval/ hay tohong-hq")
        r = subprocess.run([os.path.join(dst, "bin", "sns"), "validate"], cwd=d, capture_output=True, text=True, env=e, timeout=60)
        need(r.returncode == 0, f"validate trên bản chép: mã {r.returncode} {r.stdout[-200:]}")
    finally:
        shutil.rmtree(d, ignore_errors=True)
    return "ok"
