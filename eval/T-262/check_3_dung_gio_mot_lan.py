#!/usr/bin/env python3
"""T-262 tiêu chí 3: tới giờ, bài đã duyệt lên Threads qua API chính thức ĐÚNG MỘT LẦN; chạy lại không đăng trùng.
Kiểm trên request đi ra tới máy chủ giả: chưa tới giờ -> 0 request; run 1 -> đúng 1 POST /{uid}/threads (media_type=TEXT, text nguyên văn), chưa publish;
run 2 -> GET trạng thái container rồi đúng 1 POST threads_publish (creation_id đúng); run 3..5 -> 0 request tạo/đăng.
Sự cố: publish thành công phía Threads nhưng phản hồi 500 (hoặc mất trạng thái sau khi publish) -> lần sau thấy PUBLISHED, KHÔNG publish lần hai.
Hai lượt chạy song song trên cùng một ảnh chụp hàng chờ cũ -> tổng vẫn 1 lần publish. Trễ quá 6 giờ -> failed too_late, 0 request.
Tĩnh: workflow chạy theo lịch có concurrency (cancel-in-progress: false)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib262 import *

import glob, shutil

def run():
    with Box() as b:
        pid = b.add(text="Đúng giờ thì lên", at="2026-12-01 09:00"); b.sign(pid)
        b.sns("run", now="2026-12-01T08:59:00+07:00")
        need(not b.fake.of("create") and not b.fake.of("publish"), "chưa tới giờ đã gọi Threads")
        r = b.sns("run", now="2026-12-01T09:00:00+07:00")
        need(r.returncode == 0, f"run thoát {r.returncode}: {r.stderr[-200:]}")
        c = b.fake.of("create")
        need(len(c) == 1 and not b.fake.of("publish"), f"run 1 phải đúng 1 request tạo container và 0 publish, được {len(c)}/{len(b.fake.of('publish'))}")
        need(c[0]["form"].get("media_type") == "TEXT" and c[0]["form"].get("text") == "Đúng giờ thì lên", f"form tạo container sai: {c[0]['form']}")
        p = b.post(pid)
        need(p["state"] == "publishing" and p["platform_state"].get("container_id") == "c1001", f"sau run 1: state={p['state']} platform_state={p['platform_state']}")
        stale = os.path.join(b.tmp, "stale"); shutil.copytree(b.q, stale)      # ảnh chụp trước khi publish (lượt chạy song song / push hỏng)
        b.sns("run", now="2026-12-01T09:00:40+07:00")
        pub = b.fake.of("publish")
        need(len(pub) == 1 and (pub[0]["form"].get("creation_id") or pub[0]["query"].get("creation_id")) == "c1001", "run 2 phải đúng 1 publish với creation_id của container")
        idx = b.fake.requests.index(pub[0])
        need(any(q.get("kind") == "status" for q in b.fake.requests[:idx]), "phải hỏi trạng thái container trước khi publish")
        p = b.post(pid)
        need(p["state"] == "published" and p["remote_id"] == "m5002" and p["published_at"] and p["error"] is None, f"sau run 2: {p['state']} remote_id={p['remote_id']}")
        need(p["remote_url"] == "https://www.threads.net/@tohong.ai/post/m5002", f"remote_url phải lấy từ permalink, được {p['remote_url']}")
        for n in ("09:15", "09:30", "23:00"):
            b.sns("run", now=f"2026-12-01T{n}:00+07:00")
        need(len(b.fake.of("create")) == 1 and len(b.fake.of("publish")) == 1, "chạy lại sau khi đã đăng mà vẫn sinh request tạo/đăng")
        r = b.sns("run", now="2026-12-01T09:16:00+07:00", env={"SNS_QUEUE_DIR": stale})
        need(len(b.fake.of("publish")) == 1 and len(b.fake.of("create")) == 1, "lượt chạy trên ảnh chụp cũ (trước publish) đã đăng lần hai")
        sp = json.load(open(os.path.join(stale, "posts", pid + ".json"), encoding="utf-8"))
        need(sp["state"] == "published", f"ảnh chụp cũ thấy container PUBLISHED phải thành published, được {sp['state']}")

    with Box() as b:      # publish thành công phía Threads nhưng trả 500
        pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
        b.sns("run", now="2026-12-01T09:00:00+07:00")
        b.fake.plan("publish", ["publish_then_500"])
        b.sns("run", now="2026-12-01T09:01:00+07:00")
        need(b.post(pid)["state"] == "publishing", f"publish trả 500: phải ở lại publishing chờ kiểm, được {b.post(pid)['state']}")
        b.sns("run", now="2026-12-01T09:16:00+07:00"); b.sns("run", now="2026-12-01T09:31:00+07:00")
        need(len(b.fake.of("publish")) == 1, f"publish đã thành công phía Threads mà hệ thống gọi lại: {len(b.fake.of('publish'))} lần")
        need(len(b.fake.of("create")) == 1, "tạo lại container sau khi bài đã lên")
        p = b.post(pid)
        need(p["state"] == "published" and p["remote_id"] is None, f"container PUBLISHED phải thành published (remote_id null), được {p['state']}/{p['remote_id']}")

    with Box() as b:      # trễ quá 6 giờ
        a = b.add(at="2026-12-01 09:00"); b.sign(a); c = b.add(at="2026-12-01 09:00"); d = b.add(at="2026-12-01 09:00"); b.sign(d)
        b.sns("run", now="2026-12-01T15:00:00+07:00")
        need(len(b.fake.of("create")) == 2 and b.post(c)["state"] == "pending", "đúng 6 giờ sau giờ đăng: bài đã duyệt vẫn phải được đăng, bài chưa duyệt vẫn pending")
        b.sns("run", now="2026-12-01T15:00:30+07:00")
        need(len(b.fake.of("publish")) == 2 and b.post(a)["state"] == "published" and b.post(d)["state"] == "published", "bài đã vào publishing trước hạn 6 giờ phải được đăng nốt")
        e = b.add(at="2026-12-01 16:00"); b.sign(e); f = b.add(at="2026-12-01 16:00")
        b.fake.reset()
        b.sns("run", now="2026-12-01T22:00:01+07:00"); b.sns("run", now="2026-12-01T22:01:00+07:00")
        need(not b.fake.of("create") and not b.fake.of("publish"), "bài trễ quá 6 giờ vẫn được đăng")
        need(b.post(e)["state"] == "failed" and b.post(e)["error"]["code"] == "too_late", f"bài đã duyệt trễ quá 6 giờ phải failed/too_late, được {b.post(e)['state']}")
        need(b.post(f)["state"] == "failed" and b.post(f)["error"]["code"] == "not_approved_in_time", "bài chưa duyệt quá 6 giờ phải failed/not_approved_in_time")
        need(b.post(c)["error"]["code"] == "not_approved_in_time", "bài c chưa duyệt quá 6 giờ phải failed/not_approved_in_time")

    import yaml
    wd = os.environ.get("SNS_WORKFLOWS_DIR") or os.path.join(os.getcwd(), ".github", "workflows")
    sched = []
    for f in sorted(glob.glob(os.path.join(wd, "sns-*.yml")) + glob.glob(os.path.join(wd, "sns-*.yaml"))):
        y = yaml.safe_load(open(f, encoding="utf-8")); on = y.get(True) or y.get("on") or {}
        if isinstance(on, dict) and "schedule" in on and "THREADS_ACCESS_TOKEN" in open(f, encoding="utf-8").read():
            cc = y.get("concurrency")
            need(isinstance(cc, dict) and cc.get("group") and cc.get("cancel-in-progress") is False, f"{os.path.basename(f)}: workflow theo lịch phải có concurrency.group và cancel-in-progress: false")
            sched.append(f)
    need(sched, f"không thấy workflow sns-*.yml chạy theo lịch (schedule) trong {wd}")
    return "chưa tới giờ 0 request; 1 container + 1 publish; chạy lại / ảnh chụp cũ / publish trả 500 đều không đăng lần hai; quá 6 giờ không đăng"

main(run)
