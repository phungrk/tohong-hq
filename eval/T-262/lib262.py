"""T-262 · thư viện dùng chung của eval tầng 1 (không phải eval; gate.py không chạy file này).

Eval kiểm HÀNH VI qua hợp đồng dòng lệnh trong products/T-262-dang-bai-sns.md, không biết cách cài đặt:
  - gọi `bin/sns` trong thư mục đang chạy (gate.py --cwd <thư mục code>) hoặc lệnh trong biến SNS_CLI;
  - dựng MỘT máy chủ giả cục bộ (127.0.0.1, cổng ngẫu nhiên) đóng vai Threads API, Slack webhook;
  - không bao giờ mở kết nối ra ngoài 127.0.0.1; token, khoá ký đều là giá trị giả sinh trong lúc chạy.
File này cũng là ĐỊNH NGHĨA CHUẨN của dấu vân tay bài và chữ ký duyệt (fingerprint, approval_message).
Cần thư viện `cryptography` (có sẵn trong môi trường gate, như eval/lib/capu_decision.py).
v4 (ADR-190, MỘT repo `phungrk/tohong-sns`): workflow thật nằm ở `.github/workflows/` của chính repo đang xét (--cwd); eval kiểm tĩnh bộ workflow đó, CHẠY THẬT các bước `run:` của
`sns-run` (intake) và `sns-approve` (duyệt -> lưu -> báo) trong một git tạm với `gh` giả, kiểm `scripts/sns-persist.sh` trên remote git trần, và kiểm bin/sns tự chứa.
Mô hình đe doạ (ADR-190 mục 5): người lạ trên repo công khai + lỗi vô ý của agent. KHÔNG có eval nào chống agent cố tình sửa code/workflow/secret.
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
# v4 · ADR-190 · MỘT repo `phungrk/tohong-sns` (công khai, gói Free): code, workflow thật ở `.github/workflows/`, secret, hàng chờ `docs/`, trang lịch, issue duyệt.
# Phải chặn bằng kỹ thuật: người lạ (PR từ fork, bình luận của người lạ trên issue duyệt, log công khai) và lỗi vô ý của agent (bài chưa duyệt, sửa sau duyệt, đăng trùng, lộ token).
# Không chặn (ngoài phạm vi): agent CỐ TÌNH sửa code/workflow/secret/luật nhánh. Không eval nào ở đây dựng cơ chế cho việc đó.
# ======================================================================================================
import glob, re, tempfile

ALLOWED_ON = {"schedule", "workflow_dispatch", "issue_comment"}
CHECKOUT_RE = re.compile(r"actions/checkout@[0-9a-f]{40}")
EXPECTED_WF = {"sns-run.yml", "sns-approve.yml", "sns-cancel.yml", "sns-daily.yml"}
# lệnh kéo thêm thứ gì đó về lúc chạy: cấm trong workflow, bin/ và scripts/ (hệ thống tự chứa, không tải hay cài gì lúc chạy)
BANNED_FETCH = [(r"\bcurl\b", "curl"), (r"\bwget\b", "wget"), (r"\bpip3?\b", "pip"), (r"\bnpm\b", "npm"), (r"\bnpx\b", "npx"), (r"\byarn\b", "yarn"),
                (r"\bapt(-get)?\b", "apt"), (r"\bbrew\b", "brew"), (r"\bdocker\b", "docker"), (r"\bgo\s+(install|get)\b", "go install"), (r"\bcargo\b", "cargo"),
                (r"\bgem\s+install\b", "gem install"), (r"\|\s*(ba|z)?sh\b", "pipe vào shell (curl | sh)"), (r"git\s+submodule", "git submodule"), (r"(^|[^\w.])eval\s*\(|(?m:^\s*eval\s+[\"'$])", "eval")]
# nạp mã từ ngoài cây repo (D3 minor 5): bin/ và scripts/ không cần các thứ này; cấm để eval tự chứa không bị lừa bằng đường dẫn tuyệt đối/chuỗi ghép
BANNED_DYNAMIC = [(r"\bsys\.path\b", "sys.path"), (r"\bimportlib\b", "importlib"), (r"__import__", "__import__"), (r"\bexec\s*\(", "exec("), (r"\brunpy\b", "runpy"),
                  (r"\bPYTHONPATH\b", "PYTHONPATH"), (r"\bimp\.(load|find)", "imp.load")]
DOC_HOSTS = {"graph.threads.net", "graph.threads.com", "www.threads.net", "threads.net", "developers.facebook.com", "docs.github.com"}


def wf_dir():
    return os.environ.get("SNS_WORKFLOWS_DIR") or os.path.join(os.getcwd(), ".github", "workflows")


def wf_files():
    """Mọi workflow của repo đang xét. Trả [(tên, văn bản, dict yaml, tập trigger)]."""
    import yaml
    wd = wf_dir()
    out = []
    for f in sorted(glob.glob(os.path.join(wd, "*.yml")) + glob.glob(os.path.join(wd, "*.yaml"))):
        txt = open(f, encoding="utf-8").read()
        y = yaml.safe_load(txt) or {}
        on = y.get(True, y.get("on"))
        on = {on: None} if isinstance(on, str) else {k: None for k in on} if isinstance(on, list) else (on or {})
        out.append((os.path.basename(f), txt, y, on))
    need(out, f"không thấy workflow nào trong {wd} (workflow thật nằm ở .github/workflows/ của repo)")
    return out


def wf_env(y, job, st=None):
    """Biến môi trường tĩnh của một bước = env của workflow + job + bước (cú pháp YAML nào cũng được: `docs`, "docs", 'docs')."""
    e = {}
    for s in (y.get("env"), job.get("env"), (st or {}).get("env")):
        e.update({str(k): ("" if v is None else str(v)) for k, v in (s or {}).items()})
    return e


def _expand(v, ctx):
    return re.sub(r"\$\{\{\s*([^}]*?)\s*\}\}", lambda m: str(ctx.get(m.group(1).strip(), "")), str(v))


def run_steps(y, job, cwd, base_env, ctx, out=None):
    """Chạy THẬT các bước `run:` của một job theo thứ tự như GitHub (bash -eo pipefail; bước `if: failure()` chỉ chạy khi đã có bước hỏng; `always()` luôn chạy; còn lại chỉ khi chưa hỏng).
    Bỏ qua bước `uses:` (checkout đã được dựng sẵn trong thư mục tạm). Trả (danh sách (tên, mã thoát), có bước hỏng không)."""
    failed, log = False, []
    for st in job.get("steps") or []:
        if not st.get("run"): continue
        cond = str(st.get("if") or "")
        if not ("always()" in cond or (failed if "failure()" in cond else not failed)): continue
        e = dict(base_env); e.update({k: _expand(v, ctx) for k, v in wf_env(y, job, st).items()})
        r = subprocess.run(["bash", "--noprofile", "--norc", "-eo", "pipefail", "-c", st["run"]], cwd=cwd, env=e, capture_output=True, text=True, timeout=120)
        log.append((st.get("name") or st["run"][:30], r.returncode))
        if out is not None: out.append(r.stdout + "\n" + r.stderr)
        if r.returncode != 0: failed = True
    return log, failed


def audit_workflows():
    """Luật tĩnh cho workflow thật của repo công khai: người lạ (PR từ fork, bình luận trên issue duyệt), rò secret qua log công khai, tải/cài gì đó lúc chạy."""
    facts = {"approve": [], "cron": [], "cancel": [], "intake": []}
    files = wf_files()
    have = {n for n, _, _, _ in files}
    need(EXPECTED_WF <= have, f"thiếu workflow {sorted(EXPECTED_WF - have)} trong {wf_dir()}")
    for name, txt, y, on in files:
        w = lambda m: f"{name}: {m}"
        need(set(on) <= ALLOWED_ON and set(on), w(f"trigger {sorted(set(on) - ALLOWED_ON)} không được phép; chỉ schedule, workflow_dispatch, issue_comment (người lạ kích hoạt được push/pull_request/pull_request_target/workflow_run…)"))
        if "issue_comment" in on:
            need((on["issue_comment"] or {}).get("types") == ["created"], w("issue_comment chỉ được types: [created]"))
        need("secrets: inherit" not in txt and "workflow_call" not in txt, w("không dùng secrets: inherit / workflow_call"))
        need(isinstance(y.get("permissions"), dict), w("phải khai permissions ở cấp workflow (dạng bảng)"))
        need(not re.search(r"\bcontinue-on-error\b", txt), w("không dùng continue-on-error (làm sai nghĩa failure()/success())"))
        jobs = y.get("jobs") or {}
        need(jobs, w("không có job"))
        for jn, job in jobs.items():
            jw_ = lambda m: f"{name}/{jn}: {m}"
            need("uses" not in job, jw_("không dùng reusable workflow ở cấp job"))
            need(job.get("runs-on") == "ubuntu-latest" and not ({"container", "services", "environment"} & set(job)),
                 jw_("runs-on: ubuntu-latest, không container/services (ảnh không ghim), không environment (secret ở mức repo)"))
            for scope, perms in (("workflow", y.get("permissions")), ("job", job.get("permissions"))):
                if perms is None: continue
                need(isinstance(perms, dict), jw_(f"permissions {scope} phải là bảng"))
                for k, v in perms.items():
                    need((k == "contents" and v in ("read", "write")) or (k == "issues" and v == "write" and "issue_comment" in on) or v in ("read", "none") and k != "contents",
                         jw_(f"permissions {k}: {v} không được phép: chỉ contents read/write (lưu dữ liệu) và issues: write ở workflow duyệt (đăng câu trả lời)"))
            steps = job.get("steps") or []
            need(steps, jw_("không có bước"))
            cond_all = re.sub(r"^\$\{\{|\}\}$", "", str(job.get("if") or "").strip()).strip()
            need("||" not in cond_all and "!" not in cond_all, jw_(f"`if:` chỉ được nối các vế bằng &&, không có || hay ! (được `{cond_all}`): một vế `hoặc` làm mất mọi điều kiện còn lại"))
            need(any(re.fullmatch(r"github\.ref\s*==\s*'refs/heads/main'", p.strip()) for p in cond_all.split("&&")),
                 jw_("job phải có vế `github.ref == 'refs/heads/main'` trong `if:`: lượt chạy tay trên nhánh khác không được chạy code chưa review với secret"))
            if "issue_comment" in on:
                cond = str(job.get("if") or "")
                need(re.search(r"github\.event\.comment\.user\.login\s*==\s*'phungrk'", cond) and re.search(r"github\.event\.comment\.performed_via_github_app\s*==\s*null", cond)
                     and re.search(r"github\.event\.issue\.pull_request\s*==\s*null", cond),
                     jw_("job chạy bằng issue_comment phải có `if:` chặn người lạ, GitHub App và bình luận trên PR TRƯỚC khi chạm secret"))
            need(str(steps[0].get("uses") or "").startswith("actions/checkout@"), jw_("bước đầu phải là actions/checkout"))
            for i, st in enumerate(steps):
                sw = lambda m: jw_(f"bước {i + 1}: {m}")
                u = st.get("uses")
                if u:
                    need(CHECKOUT_RE.fullmatch(u), sw(f"action {u}: chỉ được actions/checkout ghim đủ 40 ký tự commit (không action bên thứ ba, không tag/nhánh)"))
                    need(not ({"ref", "repository"} & set(st.get("with") or {})), sw("checkout không được có with.ref / with.repository (chỉ lấy đúng ref của lượt chạy, đã bị `if:` giới hạn là main)"))
                run_ = st.get("run") or ""
                need(not re.search(r"\$\{\{[^}]*(github\.event|github\.head_ref|inputs\.|secrets\.|vars\.)", run_), sw("nội suy ${{ event / inputs / secrets / vars }} vào dòng lệnh (tiêm lệnh); phải đi qua env:"))
                need(not re.search(r"(^|[\s;&|])(printenv|env)\s*($|[;&|>])|set\s+-[a-z]*x|ACTIONS_STEP_DEBUG|git\s+push\s+.*(--force|-f\b)", run_, re.M), sw("in cả môi trường / set -x / force push"))
                for pat, nm in BANNED_FETCH:
                    need(not re.search(pat, run_), sw(f"`{nm}`: cấm kéo thêm thứ gì lúc chạy"))
                need(not re.search(r"https?://", run_), sw("không URL trong dòng lệnh (dữ liệu nhánh agent lấy từ origin, địa chỉ chạy thật đến từ biến môi trường)"))
                if re.search(r"bin/sns\s+run\b", run_):
                    need("sns-persist.sh" in wf_env(y, job, st).get("SNS_PERSIST_CMD", ""), sw("bước chạy `bin/sns run` phải đặt SNS_PERSIST_CMD là lệnh gọi scripts/sns-persist.sh (lưu bền dấu 'đã gọi publish' lên git trước khi publish)"))
                if re.search(r"bin/sns\s+(run|approve|cancel|metrics|token|intake)\b", run_):
                    need(wf_env(y, job, st).get("SNS_QUEUE_DIR") == "docs", sw("lệnh ghi dữ liệu phải chạy với SNS_QUEUE_DIR = docs (thư mục hàng chờ của main)"))
        if re.search(r"bin/sns\s+(run|approve|cancel|metrics|token|intake)\b", txt):
            need("sns-persist.sh" in txt, w("workflow ghi dữ liệu phải lưu bằng scripts/sns-persist.sh"))
        if "SNS_APPROVAL_SIGNING_KEY" in txt:
            need(set(on) == {"issue_comment"} and "GITHUB_EVENT_PATH" in txt, w("khoá ký duyệt chỉ được nhận ở workflow chạy bằng đúng issue_comment, đọc sự kiện từ GITHUB_EVENT_PATH"))
            need(re.search(r"group:.*github\.event\.comment\.id", txt) and "cancel-in-progress: true" not in txt, w("workflow duyệt phải có concurrency.group theo từng bình luận (github.event.comment.id), không huỷ lượt đang chờ (F14)"))
            facts["approve"].append(name)
        if re.search(r"bin/sns\s+run\b", txt):
            need("schedule" in on, w("workflow chạy `bin/sns run` phải có schedule"))
            cc = y.get("concurrency")
            need(isinstance(cc, dict) and cc.get("group") and cc.get("cancel-in-progress") is False, w("workflow nhịp đăng phải có concurrency.group và cancel-in-progress: false"))
            facts["cron"].append(name)
        if re.search(r"bin/sns\s+intake\b", txt):
            need(set(on) <= {"schedule", "workflow_dispatch"}, w("intake chỉ chạy bằng schedule/workflow_dispatch"))
            facts["intake"].append(name)
        if re.search(r"bin/sns\s+cancel\b", txt):
            need(set(on) == {"workflow_dispatch"}, w("workflow huỷ chỉ được workflow_dispatch"))
            need("SNS_APPROVAL_SIGNING_KEY" not in txt, w("workflow huỷ không được nhận khoá ký duyệt"))
            facts["cancel"].append(name)
        if "gh secret set" in txt:
            need(name == "sns-daily.yml" and "SNS_SECRET_WRITER_TOKEN" in txt, w("chỉ sns-daily được ghi secret (token làm mới), bằng SNS_SECRET_WRITER_TOKEN"))
    need(len(facts["approve"]) == 1, f"phải có đúng một workflow nhận SNS_APPROVAL_SIGNING_KEY, thấy {facts['approve']}")
    return facts


def _sandbox(base, genv, eenv, tag):
    """Remote git trần + bản chép cả cây repo đang xét (không .git) làm commit đầu của `main` + docs/.keep. Trả (remote, hàm clone)."""
    remote = os.path.join(base, tag + "-remote.git"); _git(["init", "-q", "--bare", "-b", "main", remote], base, genv)
    seed = os.path.join(base, tag + "-seed")
    shutil.copytree(os.getcwd(), seed, ignore=shutil.ignore_patterns(".git", "__pycache__", "node_modules"))
    os.makedirs(os.path.join(seed, "docs", "posts"), exist_ok=True); open(os.path.join(seed, "docs", "posts", ".keep"), "w").close()
    for c in (["init", "-q", "-b", "main"], ["add", "-A"], ["commit", "-q", "-m", "seed"], ["remote", "add", "origin", remote], ["push", "-q", "origin", "main"]):
        _git(c, seed, eenv)
    def clone(n):
        d = os.path.join(base, tag + "-" + n); _git(["clone", "-q", remote, d], base, genv); return d
    return remote, clone


def test_intake_step():
    """Chạy THẬT bước `bin/sns intake` của workflow nhịp đăng trong một git tạm có nhiều nhánh `claude/*`: chỉ nhánh tên `claude/<chữ-thường-số-gạch>` được đọc, như DỮ LIỆU
    (chỉ thư mục sns-data của nhánh; không chạy bin/sns của nhánh); tên nhánh lạ (có $(), `, ;, chữ hoa, gạch dưới, nhiều cấp, không phải claude/) không bao giờ chạm shell; nhánh hỏng không chặn nhánh sau."""
    facts = audit_workflows()
    need(len(facts["intake"]) == 1, f"phải có đúng một workflow gọi `bin/sns intake`, thấy {facts['intake']}")
    name, txt, y, on = next(f for f in wf_files() if f[0] == facts["intake"][0])
    job = next(j for j in y["jobs"].values() if re.search(r"bin/sns\s+intake\b", json.dumps(j)))
    base = tempfile.mkdtemp(prefix="t262-in-")
    try:
        genv, eenv = _git_env(base), _git_env(base, True)
        remote, clone = _sandbox(base, genv, eenv, "i")
        a = clone("agent"); now = "2026-12-01T08:00:00+07:00"
        ae = dict(eenv, SNS_NOW=now)
        names = {"a-khong-co-du-lieu": None, "ok-1": "09:00", "$(touch${IFS}PWNED1)": "09:10", "a;touch${IFS}PWNED2": "09:20", "`touch${IFS}PWNED3`": "09:30", "Hoa": "09:40",
                 "gach_duoi": "09:50", "a/b": "10:00", "zz-ok-2": "10:10"}
        texts = {}
        for br, hhmm in names.items():
            full = "claude/" + br
            _git(["checkout", "-q", "--detach", "origin/main"], a, genv); _git(["checkout", "-q", "-b", full], a, genv)
            if hhmm:
                r = subprocess.run(cli() + ["add", "--platform", "threads", "--at", "2026-12-02 " + hhmm, "--text", "Bài của nhánh " + br, "--by", "eval"], cwd=a, env=dict(ae, SNS_QUEUE_DIR="sns-data"), capture_output=True, text=True, timeout=60)
                need(r.returncode == 0, f"dựng nhánh thử: add lỗi {r.stderr[-200:]}")
                texts[br] = json.loads(r.stdout.strip().splitlines()[-1])["id"]
            else:
                open(os.path.join(a, "ghi-chu.txt"), "w").write("không có sns-data\n")
            if br == "ok-1": open(os.path.join(a, "bin", "sns"), "w").write("#!/bin/sh\ntouch PWNED4\n")      # mã trong nhánh agent KHÔNG được chạy
            _git(["add", "-A"], a, eenv); _git(["commit", "-q", "-m", "x"], a, eenv); _git(["push", "-q", "origin", "HEAD:refs/heads/" + full], a, genv)
        _git(["push", "-q", "origin", "HEAD:refs/heads/feature/x"], a, genv)
        w = clone("run"); head0 = _git(["rev-parse", "HEAD"], w, genv).stdout
        be = dict(eenv, SNS_NOW=now, PATH=os.environ.get("PATH", ""), RUNNER_TEMP=base)
        log, failed = run_steps(y, {"steps": [s for s in job["steps"] if re.search(r"bin/sns\s+intake\b", s.get("run") or "")]}, w, be, {})
        need(not failed, f"bước intake thoát khác 0 (một nhánh hỏng/tên lạ không được làm hỏng cả lượt): {log}")
        posts = sorted(f for f in os.listdir(os.path.join(w, "docs", "posts")) if f.endswith(".json"))
        want = sorted(texts[b] + ".json" for b in ("ok-1", "zz-ok-2"))
        need(posts == want, f"intake phải đưa vào docs/posts đúng bài của hai nhánh tên hợp lệ có dữ liệu {want}, được {posts}")
        sent = [p for p in glob.glob(os.path.join(w, "PWNED*")) + glob.glob(os.path.join(os.getcwd(), "PWNED*"))]
        need(not sent, f"tên nhánh hay mã trong nhánh agent đã chạy trong shell: {sent}")
        need(_git(["rev-parse", "HEAD"], w, genv).stdout == head0 and not _git(["status", "--porcelain", "--", "bin", "scripts", ".github"], w, genv).stdout.strip(),
             "intake không được đổi HEAD hay file mã/workflow của bản làm việc (nhánh agent chỉ là dữ liệu)")
    finally:
        shutil.rmtree(base, ignore_errors=True)
    return True


def test_approve_flow():
    """Chạy THẬT các bước `run:` của workflow duyệt (approve -> lưu bền -> báo) trong git tạm, `gh` giả ghi lại điều được đăng lên issue.
    (1) bình thường: đăng đúng MỘT câu '<id>: đã duyệt' và bằng chứng duyệt kiểm được ở remote. (2) bài bị huỷ trong lúc chờ (xung đột lưu bền, áp lại cú duyệt): câu trả lời lấy từ lượt approve CUỐI CÙNG
    nên KHÔNG nói đã duyệt, remote không có duyệt. (3) lưu bền hỏng hẳn: chỉ câu 'chưa ghi được', không có 'đã duyệt', remote không đổi."""
    facts = audit_workflows()
    name, txt, y, on = next(f for f in wf_files() if f[0] == facts["approve"][0])
    job = next(iter(y["jobs"].values()))
    base = tempfile.mkdtemp(prefix="t262-ap-")
    try:
        genv, eenv = _git_env(base), _git_env(base, True)
        fb = os.path.join(base, "fakebin"); os.makedirs(fb)
        open(os.path.join(fb, "gh"), "w").write('#!/bin/bash\n{ echo "== gh $*"; p=""; for a in "$@"; do if [ "$p" = "--body-file" ] || [ "$p" = "-F" ]; then if [ "$a" = "-" ]; then cat; else cat "$a"; fi; fi; p="$a"; done; } >> "$T262_GHLOG"\n')
        os.chmod(os.path.join(fb, "gh"), 0o755)
        def scenario(tag, mode):
            with Box() as b:
                remote, clone = _sandbox(base, genv, eenv, tag)
                w = clone("w"); docs = os.path.join(w, "docs")
                pid = b.add(at="2026-12-01 09:00")                                 # tạo bài ở thư mục của Box, rồi chép vào git tạm
                shutil.copy(b.path(pid), os.path.join(docs, "posts", pid + ".json"))
                _git(["add", "-A"], w, eenv); _git(["commit", "-q", "-m", "p"], w, eenv); _git(["push", "-q", "origin", "main"], w, genv)
                post = json.load(open(os.path.join(docs, "posts", pid + ".json"), encoding="utf-8"))
                if mode == "huy":          # bên kia ghi đè cả file (một dòng, đã huỷ) trước khi lượt duyệt kịp lưu: rebase chắc chắn xung đột
                    o = clone("o"); op = os.path.join(o, "docs", "posts", pid + ".json"); q = json.load(open(op, encoding="utf-8")); q["state"] = "cancelled"
                    json.dump(q, open(op, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); _git(["add", "-A"], o, eenv); _git(["commit", "-q", "-m", "huỷ"], o, eenv); _git(["push", "-q", "origin", "main"], o, genv)
                if mode == "hong":
                    open(os.path.join(remote, "hooks", "pre-receive"), "w").write("#!/bin/sh\nexit 1\n"); os.chmod(os.path.join(remote, "hooks", "pre-receive"), 0o755)
                ev = b.event(f"/ok {pid} {fingerprint(post)[:8]}"); ghlog = os.path.join(base, tag + "-gh.log")
                be = dict(eenv, PATH=fb + os.pathsep + os.environ.get("PATH", ""), GITHUB_EVENT_PATH=ev, GITHUB_REPOSITORY="o/r", RUNNER_TEMP=base, T262_GHLOG=ghlog, SNS_NOW=b.now)
                ctx = {"secrets.SNS_APPROVAL_SIGNING_KEY": b.key.private_b64, "vars.SNS_APPROVAL_KEY_ID": b.key.key_id, "vars.SNS_APPROVAL_PUBLIC_KEYS": f"{b.key.key_id}={b.key.public_b64}",
                       "vars.THREADS_USER_ID": b.fake.uid, "github.token": "x", "secrets.GITHUB_TOKEN": "x", "github.event.issue.number": "1", "github.repository": "o/r"}
                log, failed = run_steps(y, job, w, be, ctx)
                said = open(ghlog, encoding="utf-8").read() if os.path.exists(ghlog) else ""
                shown = _git(["--git-dir", remote, "show", f"main:docs/posts/{pid}.json"], base, genv).stdout
                return pid, said, json.loads(shown), failed, log, b.pubkeys()
        pid, said, p, failed, log, pub = scenario("s1", "thuong")
        need(not failed and f"{pid}: đã duyệt" in said and said.count("== gh ") == 1 and verify_approval(p, pub), f"(1) duyệt bình thường: phải đăng '{pid}: đã duyệt' và remote có bằng chứng duyệt hợp lệ; được failed={failed} {log} đăng={said[-200:]!r}")
        pid, said, p, failed, log, _ = scenario("s2", "huy")
        need(f"{pid}: đã duyệt" not in said and said.count("== gh ") == 1 and "not_pending" in said and p.get("state") == "cancelled" and not p.get("approval"),
             f"(2) bài bị huỷ trong lúc lưu bền (áp lại cú duyệt): câu trả lời phải lấy từ lượt approve CUỐI (bị từ chối not_pending), không được nói đã duyệt, remote không có duyệt; được failed={failed} {log} đăng={said[-300:]!r} state={p.get('state')} approval={bool(p.get('approval'))}")
        pid, said, p, failed, log, _ = scenario("s3", "hong")
        need(failed and said.count("== gh ") == 1 and pid in said and "đã duyệt" not in said.lower() and "chưa" in said.lower() and "dán lại" in said.lower() and not p.get("approval"),
             f"(3) lưu bền hỏng: chỉ đăng câu CHƯA ghi được (nêu {pid}, bảo dán lại, không chứa 'đã duyệt'); remote không có duyệt; được failed={failed} {log} đăng={said[-300:]!r} approval={bool(p.get('approval'))}")
    finally:
        shutil.rmtree(base, ignore_errors=True)
    return True


def _git_env(home, identity=False):
    e = {"PATH": os.environ.get("PATH", ""), "HOME": home, "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_CONFIG_SYSTEM": "/dev/null", "GIT_TERMINAL_PROMPT": "0", "LC_ALL": "C"}
    if identity: e.update(GIT_AUTHOR_NAME="eval", GIT_AUTHOR_EMAIL="eval@example.invalid", GIT_COMMITTER_NAME="eval", GIT_COMMITTER_EMAIL="eval@example.invalid")
    return e


def _git(args, cwd, env, ok=True):
    r = subprocess.run(["git"] + args, cwd=cwd, capture_output=True, text=True, env=env, timeout=60)
    if ok: need(r.returncode == 0, f"git {' '.join(args)} lỗi: {r.stderr[-200:]}")
    return r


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


def audit_self_contained():
    """bin/sns phải tự chứa: chép cả cây repo (bỏ .git) sang thư mục trống, không PYTHONPATH/LIB262_DIR, không có tohong-hq bên cạnh -> `add` + `validate` vẫn chạy."""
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


def test_persist():
    """scripts/sns-persist.sh [--redo '<lệnh>']: lưu bền `$SNS_QUEUE_DIR` (mặc định docs) lên nhánh `$SNS_PERSIST_BRANCH` (mặc định main) của origin, KHÔNG BAO GIỜ ghi đè commit của bên khác.
    Nhánh hợp đồng: không có gì đổi -> PERSIST_NOOP thoát 0; đẩy được -> PERSIST_OK <sha>; bị từ chối (remote đã tiến) -> fetch + rebase rồi đẩy lại; rebase xung đột -> huỷ rebase,
    có --redo thì reset về origin rồi chạy lại lệnh redo trên dữ liệu mới nhất, rồi commit + đẩy; không --redo thì PERSIST_CONFLICT thoát 1 và remote không đổi. Tối đa 5 lần đẩy.
    Chỉ thêm file trong $SNS_QUEUE_DIR (file khác trong bản làm việc, vd out.json, workflow sửa dở, không bao giờ được đẩy)."""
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
        wr(os.path.join(seed, "NOTES"), "a\n"); wr(os.path.join(seed, "docs", "posts", "a.json"), '{"v":1,"notified":[]}\n')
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
        wr(os.path.join(w5, "NOTES"), "b\n"); wr(os.path.join(w5, ".github", "workflows", "sns-run.yml"), "on: push\n"); wr(os.path.join(w5, "docs", "posts", "c.json"), '{"v":3}\n')
        r = persist(w5); need(r.returncode == 0 and show("docs/posts/c.json") == '{"v":3}\n' and show("NOTES") == "a\n", f"chỉ được đẩy thư mục dữ liệu: file ngoài thư mục dữ liệu không bao giờ được đẩy; được {r.returncode} {r.stderr[-200:]}")
        need(_git(["--git-dir", remote, "ls-tree", "-r", "--name-only", "main"], base, genv).stdout.split() == sorted(["NOTES", "docs/posts/a.json", "docs/posts/b.json", "docs/posts/c.json"]), "remote có file ngoài dữ liệu")
        _persist_branch_cases(base, script, genv, eenv)
    finally:
        shutil.rmtree(base, ignore_errors=True)
    return 8


def _persist_branch_cases(base, script, genv, eenv):
    """D4 điểm 1: bản làm việc đang ở một nhánh có commit code (chạy tay workflow trên nhánh agent) thì persist phải PERSIST_REFUSED <file>, thoát 1, main trên remote không đổi."""
    def wr(p, s):
        os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "w").write(s)
    def scene(tag, change, advance=True, shallow=False, args=()):
        remote = os.path.join(base, tag + ".git"); _git(["init", "-q", "--bare", "-b", "main", remote], base, genv)
        seed = os.path.join(base, tag + "-seed")
        wr(os.path.join(seed, "bin", "sns"), "#!/bin/sh\necho cu\n" + "# dong\n" * 20); wr(os.path.join(seed, "docs", "posts", "a.json"), '{"v":1}\n')
        for c in (["init", "-q", "-b", "main"], ["add", "-A"], ["commit", "-q", "-m", "seed"], ["remote", "add", "origin", remote], ["push", "-q", "origin", "main"]): _git(c, seed, eenv)
        a = os.path.join(base, tag + "-agent"); _git(["clone", "-q", remote, a], base, genv)
        if change:
            _git(["checkout", "-q", "-b", "claude/thu"], a, genv)
            if change == "sua": open(os.path.join(a, "bin", "sns"), "a").write("echo moi\n")
            else: _git(["mv", "bin/sns", "docs/sns-cu"], a, genv)
            _git(["add", "-A"], a, eenv); _git(["commit", "-q", "-m", "code"], a, eenv); _git(["push", "-q", "origin", "claude/thu"], a, genv)
        br = "claude/thu" if change else "main"
        w = os.path.join(base, tag + "-w")
        _git(["clone", "-q"] + (["--depth", "1", "--branch", br, "file://" + remote] if shallow else ["--branch", br, remote]) + [w], base, genv)
        if advance:
            wr(os.path.join(seed, "docs", "posts", "b.json"), '{"v":2}\n')
            for c in (["add", "-A"], ["commit", "-q", "-m", "data"], ["push", "-q", "origin", "main"]): _git(c, seed, eenv)
        head = lambda: _git(["--git-dir", remote, "rev-parse", "main"], base, genv).stdout.strip()
        h = head()
        wr(os.path.join(w, "docs", "index.html"), "<p>lich</p>\n")
        r = subprocess.run(["bash", script, *args], cwd=w, capture_output=True, text=True, env=dict(genv, SNS_QUEUE_DIR="docs"), timeout=120)
        return r, h, head()
    for tag, change, advance, args, label in (("n1", "sua", True, (), "nhánh sửa bin/sns, main đã đi tiếp"), ("n2", "sua", False, (), "nhánh sửa bin/sns, main chưa đi tiếp (đẩy thẳng được)"),
                                              ("n3", "chuyen", True, (), "nhánh chuyển bin/sns vào thư mục dữ liệu (đổi tên che file bị xoá)"), ("n4", "sua", True, ("--redo", "true"), "nhánh sửa bin/sns, có --redo")):
        r, h0, h1 = scene(tag, change, advance, args=args)
        need(r.returncode == 1 and "PERSIST_REFUSED bin/sns" in r.stdout + r.stderr and h0 == h1,
             f"(G) {label}: phải in 'PERSIST_REFUSED bin/sns', thoát 1, main trên remote không đổi; được mã {r.returncode} main_đổi={h0 != h1} {(r.stdout + r.stderr)[-200:]}")
    r, h0, h1 = scene("n5", "sua", True, shallow=True)
    need(r.returncode == 1 and "PERSIST_REFUSED" in r.stdout + r.stderr and h0 == h1, f"(G) bản clone nông của nhánh code (không so được với main): phải từ chối (đóng mặc định); được mã {r.returncode} main_đổi={h0 != h1} {(r.stdout + r.stderr)[-200:]}")
    r, h0, h1 = scene("n6", None, True, shallow=True)
    need(r.returncode == 0 and "PERSIST_OK" in r.stdout and h0 != h1, f"(G) đối chứng: bản clone nông (như actions/checkout) của main, main đã đi tiếp, chỉ có dữ liệu: phải PERSIST_OK; được mã {r.returncode} {(r.stdout + r.stderr)[-300:]}")


RACE_HOOK = """import json, os, sys
q, plan = os.environ["SNS_QUEUE_DIR"], json.load(open(os.environ["T262_RACE"], encoding="utf-8"))
log = os.environ["T262_RACE"] + ".log"
if not os.path.exists(log):
    done = []
    def rw(i, fn):
        x = os.path.join(q, "posts", i + ".json"); p = json.load(open(x, encoding="utf-8"))
        if fn(p): json.dump(p, open(x, "w", encoding="utf-8"), ensure_ascii=False, indent=2); done.append(i)
    for i in plan["cancel"]:
        rw(i, lambda p: p["state"] == "pending" and not p.update(state="cancelled"))
    for i in plan["force"]:
        rw(i, lambda p: not p.update(state="cancelled"))
    for i, a in plan["approve"].items():
        rw(i, lambda p: not p.update(approval=a))
    json.dump(done, open(log, "w"))
sys.exit(plan["exit"])
"""


def test_run_race():
    """D4 điểm 2: SNS_PERSIST_CMD chạy GIỮA một lượt run và (khi rebase) kéo về lệnh huỷ / lệnh duyệt của bên khác. run không được ghi đè chúng bằng bản đọc trước đó."""
    def mk(b, pid, at_, sign=True):
        old = b.add(text="Bài " + pid, at=at_); p = b.post(old); os.remove(b.path(old)); p["id"] = pid; b.write(pid, p)
        if sign: b.sign(pid)
        return pid
    def arm(b, **plan):
        hp = os.path.join(b.tmp, "race.py"); open(hp, "w").write(RACE_HOOK)
        pj = os.path.join(b.tmp, "race.json"); json.dump(dict({"cancel": [], "force": [], "approve": {}, "exit": 0}, **plan), open(pj, "w"))
        b.env.update(SNS_PERSIST_CMD=f"{sys.executable} -I {hp}", T262_RACE=pj)
        return pj + ".log"
    for code in (0, 1):
        with Box() as b:
            a = mk(b, "p-20261201-0850-a", "2026-12-01 08:50"); z_ = mk(b, "p-20261201-0900-z", "2026-12-01 08:55")
            b.sns("run", now="2026-12-01T08:56:00+07:00")
            need(b.post(a)["state"] == "publishing" and b.post(z_)["state"] == "publishing", "(H) tiền đề: hai bài publishing")
            victims = [mk(b, f"p-20261201-0900-{c}", "2026-12-01 09:00") for c in "jmr"]
            u = mk(b, "p-20261202-0900-u", "2026-12-02 09:00", sign=False); w = mk(b, "p-20261202-0900-w", "2026-12-02 09:00", sign=False)
            log = arm(b, cancel=victims + [u], approve={w: b.key.sign_approval(b.post(w))}, exit=code)
            b.sns("run", now="2026-12-01T09:00:00+07:00")
            need(os.path.exists(log), "(H) tiền đề: run phải gọi SNS_PERSIST_CMD")
            done = json.load(open(log))
            need(set(done) & set(victims) and u in done, f"(H) tiền đề: lần lưu bền giữa lượt phải xảy ra trước khi mọi bài đã duyệt khác được xử lý; hook chỉ đổi được {done}")
            gone = [i for i in done if i != w]
            bad = {i: b.post(i)["state"] for i in gone if b.post(i)["state"] != "cancelled"}
            need(not bad, f"(H) [lưu bền thoát {code}] lệnh HUỶ mà lần lưu bền giữa lượt kéo về bị run ghi đè: {bad}")
            sent = [q["form"].get("text") for q in b.fake.of("create")]
            need(not [i for i in gone if "Bài " + i in sent], f"(H) [lưu bền thoát {code}] bài đã huỷ vẫn được tạo container: {sent}")
            need(verify_approval(b.post(w), b.pubkeys()), f"(H) [lưu bền thoát {code}] lệnh DUYỆT mà lần lưu bền giữa lượt kéo về bị run ghi đè")
            need(len(b.fake.of("publish")) == (2 if code == 0 else 0), f"(H) [lưu bền thoát {code}] số request publish phải là {2 if code == 0 else 0}, được {len(b.fake.of('publish'))}")
        with Box() as b:      # chính bài đang publish bị đổi thành cancelled trong lúc lưu
            a = mk(b, "p-20261201-0850-a", "2026-12-01 08:50")
            b.sns("run", now="2026-12-01T08:56:00+07:00")
            log = arm(b, force=[a], exit=code)
            b.sns("run", now="2026-12-01T09:00:00+07:00"); b.sns("run", now="2026-12-01T09:01:00+07:00")
            need(os.path.exists(log) and json.load(open(log)) == [a], "(H) tiền đề: hook phải đổi bài đang publish")
            need(b.post(a)["state"] == "cancelled" and not b.fake.of("publish"), f"(H) [lưu bền thoát {code}] bài đang publish đã bị huỷ trong lần lưu: phải 0 publish và giữ cancelled; được state={b.post(a)['state']} publish={len(b.fake.of('publish'))}")
    return True


SECRET_NAMES = ("THREADS_ACCESS_TOKEN", "SNS_APPROVAL_SIGNING_KEY", "SNS_SLACK_WEBHOOK_URL", "SNS_SECRET_WRITER_TOKEN")
ALLOWED_SECRET_CMD = 'GH_TOKEN="$SNS_SECRET_WRITER_TOKEN" gh secret set THREADS_ACCESS_TOKEN'


def audit_secret_use():
    """D4 điểm 4: workflow không biến đổi/in secret trong dòng lệnh. Secret chỉ đi vào env: cùng tên (hoặc GH_TOKEN); tên biến secret không xuất hiện trong run:, trừ đúng một dạng ghi token mới."""
    for name, _t, y, _on in wf_files():
        jobs = (y.get("jobs") or {}).values()
        envs = [y.get("env")] + [j.get("env") for j in jobs] + [s.get(k) for j in jobs for s in j.get("steps") or [] for k in ("env", "with")]
        for env in envs:
            for k, v in (env or {}).items():
                v = str(v)
                if re.search(r"\bsecrets\b", v):
                    m = re.fullmatch(r"\$\{\{\s*secrets\.(\w+)\s*\}\}", v.strip())
                    need(m and (k == m.group(1) or (k == "GH_TOKEN" and m.group(1) in ("GITHUB_TOKEN", "SNS_SECRET_WRITER_TOKEN"))),
                         f"(D) {name}: env `{k}: {v}`: secret chỉ được gán nguyên vẹn vào biến CÙNG TÊN (hoặc GH_TOKEN cho token GitHub)")
                if re.search(r"github\.token", v):
                    need(k == "GH_TOKEN", f"(D) {name}: env `{k}`: github.token chỉ được gán vào GH_TOKEN")
        for j in jobs:
            for s in j.get("steps") or []:
                run_ = (s.get("run") or "").replace(ALLOWED_SECRET_CMD, "gh secret set")
                for n in SECRET_NAMES:
                    need(not re.search(rf"\b{n}\b", run_), f"(D) {name}: tên biến secret {n} xuất hiện trong run: (chỉ được đúng dạng `{ALLOWED_SECRET_CMD}`)")
                need(not re.search(r"\$\{?[#!]?(GH_TOKEN|GITHUB_TOKEN)\b", run_), f"(D) {name}: run: đọc GH_TOKEN/GITHUB_TOKEN")
                need(not re.search(r"\b(declare|typeset|export)\s+-p\b|\bcompgen\b|/proc/\S*environ|(?m:^\s*set\s*$)", run_), f"(D) {name}: run: in ra biến môi trường")


def test_daily_flow():
    """D4 điểm 3: CHẠY THẬT các bước run: của sns-daily (metrics -> làm mới token -> ghi secret -> lưu) trong git tạm với gh giả và máy giả trả token mới.
    Token (cũ, mới) không được vào commit nào trên remote, không nằm trong file nào của bản clone, không ra log."""
    name, txt, y, on = next(f for f in wf_files() if f[0] == "sns-daily.yml")
    job = next(iter(y["jobs"].values()))
    base = tempfile.mkdtemp(prefix="t262-dl-")
    try:
        genv, eenv = _git_env(base), _git_env(base, True)
        fb, rt = os.path.join(base, "fakebin"), os.path.join(base, "runner-temp"); os.makedirs(fb); os.makedirs(rt)
        ghlog, inclone = os.path.join(base, "gh.log"), os.path.join(base, "inclone.log")
        open(os.path.join(fb, "gh"), "w").write('#!/bin/bash\n{ echo "== gh $*"; if [ "$1 $2" = "secret set" ]; then case " $* " in *" --body"*|*" -b "*) ;; *) cat;; esac; fi; echo; } >> "$T262_GHLOG"\n'
                                                'grep -rlF "$T262_NEW" --exclude-dir=.git . >> "$T262_INCLONE"\nexit 0\n')
        os.chmod(os.path.join(fb, "gh"), 0o755)
        with Box() as b:
            remote, clone = _sandbox(base, genv, eenv, "d")
            w = clone("w")
            be = dict(eenv, PATH=fb + os.pathsep + os.environ.get("PATH", ""), RUNNER_TEMP=rt, GITHUB_REPOSITORY="o/r", T262_GHLOG=ghlog, T262_INCLONE=inclone, T262_NEW=NEW_TOKEN,
                      SNS_NOW=b.now, THREADS_API_BASE=b.fake.threads_base, GITHUB_ENV=os.path.join(rt, "env"), GITHUB_OUTPUT=os.path.join(rt, "output"))
            ctx = {"secrets.THREADS_ACCESS_TOKEN": TOKEN, "secrets.SNS_SLACK_WEBHOOK_URL": b.fake.slack_url, "secrets.SNS_SECRET_WRITER_TOKEN": "writer-gia",
                   "vars.THREADS_USER_ID": b.fake.uid, "github.repository": "o/r", "runner.temp": rt, "github.token": "x"}
            out = []
            log, failed = run_steps(y, job, w, be, ctx, out)
            said = open(ghlog, encoding="utf-8").read() if os.path.exists(ghlog) else ""
            need(not failed and len(b.fake.of("refresh")) == 1, f"(F) sns-daily chạy thật phải xanh và làm mới token đúng 1 lần; được {log} {''.join(out)[-300:]}")
            need("secret set THREADS_ACCESS_TOKEN" in said and NEW_TOKEN in said, "(F) token mới phải được ghi vào secret THREADS_ACCESS_TOKEN bằng gh secret set (giá trị qua stdin hoặc --body)")
            hist = _git(["--git-dir", remote, "log", "--all", "-p", "--text", "--no-color"], base, genv).stdout
            need("docs/state/tokens.json" in hist, "(F) sổ hạn token phải được lưu lên main sau khi ghi secret")
            forms = {"token cũ": TOKEN, "token mới": NEW_TOKEN, "token cũ (base64)": base64.b64encode(TOKEN.encode()).decode()[:40], "token mới (base64)": base64.b64encode(NEW_TOKEN.encode()).decode()[:40]}
            logs = "\n".join(l for l in "".join(out).splitlines() if not l.startswith("::add-mask::"))
            for nm, s in forms.items():
                need(s not in hist, f"(F) {nm} nằm trong commit trên remote của repo công khai")
                need(s not in logs, f"(F) {nm} in ra log của workflow")
            found = open(inclone).read().split() if os.path.exists(inclone) else []
            left = [os.path.relpath(os.path.join(d, f), w) for d, _, fs in os.walk(w) if ".git" not in d for f in fs if NEW_TOKEN.encode() in open(os.path.join(d, f), "rb").read()]
            need(not found and not left, f"(F) file chứa token mới nằm trong bản clone (phải ở ngoài, $RUNNER_TEMP): {found or left}")
    finally:
        shutil.rmtree(base, ignore_errors=True)
    return True


def audit_code_tree():
    """Hệ thống tự chứa và không tải gì lúc chạy: bin/ và scripts/ không có lệnh tải/cài/chạy mã lúc chạy, không nạp mã từ ngoài cây repo (sys.path, importlib…),
    địa chỉ mạng viết thẳng chỉ thuộc danh sách (Threads, tài liệu), không nhắc tới eval/tohong-hq. Lưu ý cho adversary: kiểm bằng quét chữ + chạy bản chép (audit_self_contained);
    không chặn người CỐ TÌNH giấu lệnh nạp (ngoài phạm vi, ADR-190) và không phủ bin/sns không phải Python."""
    root = os.getcwd()
    for rel in ("scripts/sns-persist.sh", "bin/sns"):
        need(os.path.isfile(os.path.join(root, rel)), f"(F) thiếu {rel}")
    for rel, t in _text_files(root, ["bin", "scripts"]):
        c = _strip_comments(t)
        for pat, nm in BANNED_FETCH:
            need(not re.search(pat, c), f"(F) {rel}: `{nm}`: cấm tải/cài/chạy mã lúc chạy (thư viện cần dùng thì chép vào repo)")
        for pat, nm in BANNED_DYNAMIC:
            need(not re.search(pat, c), f"(F) {rel}: `{nm}`: cấm nạp mã từ ngoài cây repo (bin/sns phải tự chứa; eval không bắt được nạp bằng đường dẫn tuyệt đối)")
        for host in re.findall(r"https?://([A-Za-z0-9.-]+)", c):
            need(host in DOC_HOSTS, f"(F) {rel}: địa chỉ {host} ngoài danh sách {sorted(DOC_HOSTS)}; địa chỉ chạy thật chỉ đến từ biến môi trường (THREADS_API_BASE, SNS_SLACK_WEBHOOK_URL)")
        need(not re.search(r"lib262|LIB262_DIR|tohong-hq|eval/T-\d|eval/invariants", c), f"(F) {rel}: nhắc tới eval/tohong-hq: bin/sns và scripts phải tự chứa")
    return True


