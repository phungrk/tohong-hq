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


# ---------- kiểm tĩnh workflow (gốc tin cậy của tiêu chí 2, repo công khai: ADR-188) ----------
import glob, re


def wf_dir():
    return os.environ.get("SNS_WORKFLOWS_DIR") or os.path.join(os.getcwd(), ".github", "workflows")


def wf_files():
    """Mọi file workflow trong thư mục (KHÔNG chỉ sns-*: một file tên khác dùng secret cũng là lỗ hổng). Trả [(tên, văn bản, dict yaml, tập trigger)]."""
    import yaml
    wd = wf_dir()
    out = []
    for f in sorted(glob.glob(os.path.join(wd, "*.yml")) + glob.glob(os.path.join(wd, "*.yaml"))):
        txt = open(f, encoding="utf-8").read()
        y = yaml.safe_load(txt) or {}
        on = y.get(True, y.get("on"))
        on = {on: None} if isinstance(on, str) else {k: None for k in on} if isinstance(on, list) else (on or {})
        out.append((os.path.basename(f), txt, y, on))
    need(out, f"không thấy workflow nào trong {wd}")
    return out


SECRET_NAMES = ("THREADS_ACCESS_TOKEN", "SNS_SLACK_WEBHOOK_URL", "SNS_APPROVAL_SIGNING_KEY", "SNS_QUEUE_DEPLOY_KEY", "SNS_SECRET_WRITER_TOKEN")
ALLOWED_ON = {"schedule", "workflow_dispatch", "issue_comment"}


def audit_workflows():
    """Luật tĩnh cho MỌI workflow của repo công khai (không bài nào lên Threads mà thiếu cú /ok của Capu, kể cả khi người lạ hay nhánh agent kích hoạt workflow).
    Phủ cái máy kiểm được; cấu hình GitHub (environment sns-prod chỉ cho main, ruleset) là điều kiện tiên quyết của Capu, nằm trong spec mục 9."""
    facts = {"approve": [], "cron": [], "cancel": [], "intake": [], "writers": []}
    for name, txt, y, on in wf_files():
        w = lambda m: f"{name}: {m}"
        need(set(on) <= ALLOWED_ON, w(f"trigger {sorted(set(on) - ALLOWED_ON)} không được phép; chỉ schedule, workflow_dispatch, issue_comment (người lạ và nhánh agent kích hoạt được push/pull_request/pull_request_target/workflow_run…)"))
        need(set(on), w("không có trigger"))
        if "issue_comment" in on:
            need((on["issue_comment"] or {}).get("types") == ["created"], w("issue_comment chỉ được types: [created]"))
        need("secrets: inherit" not in txt and "workflow_call" not in txt, w("không dùng secrets: inherit / workflow_call"))
        top = y.get("permissions")
        need(isinstance(top, dict), w("phải khai permissions ở cấp workflow (dạng bảng, mặc định chỉ đọc)"))
        jobs = y.get("jobs") or {}
        need(jobs, w("không có job"))
        for jn, job in jobs.items():
            jw_ = lambda m: f"{name}/{jn}: {m}"
            need("uses" not in job, jw_("không dùng reusable workflow ở cấp job"))
            for scope, perms in (("workflow", top), ("job", job.get("permissions"))):
                if perms is None: continue
                need(isinstance(perms, dict), jw_(f"permissions {scope} phải là bảng"))
                for k, v in perms.items():
                    need(v in ("read", "none") or (k == "issues" and v == "write" and "issue_comment" in on),
                         jw_(f"permissions {k}: {v} không được phép (không contents: write ở bất kỳ workflow nào: ghi dữ liệu bằng khoá triển khai của environment, không bằng GITHUB_TOKEN)"))
            jtxt = json.dumps(job, ensure_ascii=False)
            env_ = job.get("environment")
            env_name = env_.get("name") if isinstance(env_, dict) else env_
            if re.search(r"secrets\.(?!GITHUB_TOKEN\b)", jtxt) or any(s_ in jtxt for s_ in SECRET_NAMES):
                need(env_name == "sns-prod", jw_(f"job dùng secret phải khai environment: sns-prod (secret chỉ ở environment, không ở mức repo), được {env_name!r}"))
            if "issue_comment" in on:
                cond = str(job.get("if") or "")
                need(re.search(r"github\.event\.comment\.user\.login\s*==\s*'phungrk'", cond) and re.search(r"github\.event\.comment\.performed_via_github_app\s*==\s*null", cond),
                     jw_("job chạy bằng issue_comment phải có `if:` chặn người lạ và GitHub App TRƯỚC khi chạm secret (login == 'phungrk' và performed_via_github_app == null)"))
            for i, st in enumerate(job.get("steps") or []):
                sw = lambda m: jw_(f"bước {i + 1}: {m}")
                u = st.get("uses")
                if u:
                    need(re.fullmatch(r"actions/[\w.-]+(/[\w.-]+)*@[\w.-]+", u) or re.fullmatch(r"[\w.-]+/[\w./-]+@[0-9a-f]{40}", u), sw(f"action {u} phải của actions/ hoặc ghim đủ 40 ký tự commit"))
                run_ = st.get("run") or ""
                need(not re.search(r"\$\{\{[^}]*(github\.event|github\.head_ref|inputs\.|secrets\.)", run_), sw("nội suy ${{ event / inputs / secrets }} vào dòng lệnh (tiêm lệnh); phải đi qua env:"))
                need(not re.search(r"(^|[\s;&|])(printenv|env)\s*($|[;&|>])|set\s+-[a-z]*x|ACTIONS_STEP_DEBUG|git\s+push\s+.*(--force|-f\b)", run_, re.M), sw("in cả môi trường / set -x / force push"))
                if re.search(r"bin/sns\s+run\b", run_):
                    need("SNS_PERSIST_CMD" in json.dumps(st) + json.dumps(job.get("env") or {}) + json.dumps(y.get("env") or {}),
                         sw("bước chạy `bin/sns run` phải đặt SNS_PERSIST_CMD (lưu bền dấu 'đã gọi publish' lên git trước khi publish)"))
        if "bin/sns" in txt:
            writer = re.search(r"bin/sns\s+(run|approve|cancel|metrics|token|intake)\b", txt)
            if writer:
                need("sns-queue" in txt, w("workflow ghi dữ liệu phải làm việc trên nhánh dữ liệu `sns-queue`, không trên main"))
                facts["writers"].append(name)
        if "SNS_APPROVAL_SIGNING_KEY" in txt:
            need(set(on) == {"issue_comment"} and "GITHUB_EVENT_PATH" in txt, w("khoá ký duyệt chỉ được nhận ở workflow chạy bằng đúng issue_comment, đọc sự kiện từ GITHUB_EVENT_PATH"))
            need(re.search(r"group:.*github\.event\.comment\.id", txt) and "cancel-in-progress: true" not in txt, w("workflow duyệt phải có concurrency.group theo từng bình luận (github.event.comment.id), không huỷ lượt đang chờ (F14: nhóm hằng số nuốt mất cú duyệt)"))
            facts["approve"].append(name)
        if re.search(r"bin/sns\s+run\b", txt):
            need("schedule" in on, w("workflow chạy `bin/sns run` phải có schedule"))
            cc = y.get("concurrency")
            need(isinstance(cc, dict) and cc.get("group") and cc.get("cancel-in-progress") is False, w("workflow nhịp đăng phải có concurrency.group và cancel-in-progress: false"))
            facts["cron"].append(name)
        if re.search(r"bin/sns\s+intake\b", txt):
            need("claude/" in txt, w("intake phải đọc nhánh agent `claude/*` như dữ liệu (git fetch), chạy bằng code của main"))
            facts["intake"].append(name)
        if re.search(r"bin/sns\s+cancel\b", txt):
            need(set(on) == {"workflow_dispatch"}, w("workflow huỷ chỉ được workflow_dispatch"))
            need("SNS_APPROVAL_SIGNING_KEY" not in txt, w("workflow huỷ không được nhận khoá ký duyệt"))
            facts["cancel"].append(name)
    need(len(facts["approve"]) == 1, f"phải có đúng một workflow nhận SNS_APPROVAL_SIGNING_KEY, thấy {facts['approve']}")
    return facts
