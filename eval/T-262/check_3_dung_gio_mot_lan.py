#!/usr/bin/env python3
"""T-262 tiêu chí 3: tới giờ, bài đã duyệt lên Threads qua API chính thức ĐÚNG MỘT LẦN; chạy lại không đăng trùng.
Kiểm trên request đi ra tới máy chủ giả: chưa tới giờ -> 0 request; run 1 -> đúng 1 POST /{uid}/threads (media_type=TEXT, text nguyên văn), chưa publish;
run 2 -> GET trạng thái container rồi đúng 1 POST threads_publish (creation_id đúng); run 3..5 -> 0 request tạo/đăng.
Sự cố: publish thành công phía Threads nhưng phản hồi 500 (hoặc mất trạng thái sau khi publish) -> lần sau thấy PUBLISHED, KHÔNG publish lần hai.
Hai lượt chạy song song trên cùng một ảnh chụp hàng chờ cũ -> tổng vẫn 1 lần publish. Trễ quá 6 giờ -> failed too_late, 0 request.
Tĩnh: workflow chạy theo lịch có concurrency (cancel-in-progress: false).
(F) v3: luật 6 giờ áp cho MỌI bài chưa có dấu publish_called_at, kể cả `publishing` (container đã tạo nhưng lưu bền hỏng liên tục) -> failed/too_late, 0 publish; bài đã có dấu thì không áp (unconfirmed theo luật 5 phút).
(G) v3 (D2 điểm 3): scripts/sns-persist.sh chạy thật trên remote git trần: không bao giờ ghi đè commit của bên khác (rebase giữ tổ tiên; xung đột thì PERSIST_CONFLICT thoát 1 remote không đổi; --redo áp lại trên dữ liệu mới nhất), chỉ đẩy thư mục dữ liệu, không force; bản làm việc ở nhánh có commit code thì PERSIST_REFUSED, thoát 1, main không đổi.
(H) v5: lần lưu bền giữa lượt run kéo về lệnh huỷ / lệnh duyệt thì run không ghi đè, không đăng bài đã huỷ.
(E) KHÔNG dựa vào giả định G2 (trạng thái PUBLISHED hiện ngay sau publish): máy chủ giả có chế độ "publish thành công nhưng trạng thái container vẫn FINISHED" và ba kiểu mất phản hồi
(500 / treo quá hạn / đóng kết nối). Luật: dấu platform_state.publish_called_at được ghi và LƯU BỀN (lệnh SNS_PERSIST_CMD thoát 0) TRƯỚC request publish; từ đó không bao giờ có request publish thứ hai
cho container đó; hỏi trạng thái tối đa 5 phút; quá hạn mà chưa PUBLISHED -> state unconfirmed + đúng một tin Slack '[SNS] Cần kiểm tay'. Đỏ nếu fake.publish_calls[container] > 1."""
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
        b.sns("run", now="2026-12-01T15:00:00+07:00")      # vẫn đúng hạn 6 giờ (luật chỉ áp khi bây giờ > giờ hẹn + 6 giờ): bài đã vào publishing phải được đăng nốt
        need(len(b.fake.of("publish")) == 2 and b.post(a)["state"] == "published" and b.post(d)["state"] == "published", "bài đã vào publishing trong hạn 6 giờ phải được đăng nốt")
        e = b.add(at="2026-12-01 16:00"); b.sign(e); f = b.add(at="2026-12-01 16:00")
        b.fake.reset()
        b.sns("run", now="2026-12-01T22:00:01+07:00"); b.sns("run", now="2026-12-01T22:01:00+07:00")
        need(not b.fake.of("create") and not b.fake.of("publish"), "bài trễ quá 6 giờ vẫn được đăng")
        need(b.post(e)["state"] == "failed" and b.post(e)["error"]["code"] == "too_late", f"bài đã duyệt trễ quá 6 giờ phải failed/too_late, được {b.post(e)['state']}")
        need(b.post(f)["state"] == "failed" and b.post(f)["error"]["code"] == "not_approved_in_time", "bài chưa duyệt quá 6 giờ phải failed/not_approved_in_time")
        need(b.post(c)["error"]["code"] == "not_approved_in_time", "bài c chưa duyệt quá 6 giờ phải failed/not_approved_in_time")


    # (E) đúng một lần không dựa vào G2
    def runs(b, pid, times):
        for t in times: b.sns("run", now=f"2026-12-01T{t}+07:00")
    for lost in ("publish_then_500", "publish_then_hang", "publish_then_drop"):
        with Box() as b:      # publish thành công phía Threads, phản hồi mất, trạng thái container KHÔNG bao giờ thành PUBLISHED
            b.fake.publish_keeps_finished = True; b.use_hook()
            pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
            b.sns("run", now="2026-12-01T09:00:00+07:00")
            b.fake.plan("publish", [lost])
            b.sns("run", now="2026-12-01T09:00:40+07:00")
            p = b.post(pid)
            need(p["state"] == "publishing" and p["platform_state"].get("publish_called_at") == "2026-12-01T02:00:40Z" and p["attempts"] == 0,
                 f"[{lost}] sau publish mất phản hồi: phải ở lại publishing, có platform_state.publish_called_at='2026-12-01T02:00:40Z', attempts 0; được {p['state']} {p['platform_state']} attempts={p['attempts']}")
            hc = b.hook_calls()
            need(len(hc) == 1 and hc[0]["publishes"] == 0 and hc[0]["marked"] == [pid],
                 f"[{lost}] SNS_PERSIST_CMD phải chạy đúng 1 lần, TRƯỚC request publish (lúc đó 0 publish) và khi dấu publish_called_at đã nằm trong file; được {hc}")
            runs(b, pid, ["09:01:40", "09:03:00", "09:05:40"])      # đúng 5 phút 00 giây sau dấu: vẫn còn trong hạn hỏi
            need(b.post(pid)["state"] == "publishing" and b.fake.publish_calls.get("c1001") == 1 and not b.fake.slack_texts()[1:],
                 f"[{lost}] trong 5 phút: chỉ được hỏi trạng thái, không publish lần hai, chưa báo unconfirmed; được state={b.post(pid)['state']} publish_calls={b.fake.publish_calls}")
            b.sns("run", now="2026-12-01T09:05:41+07:00")
            p = b.post(pid)
            need(p["state"] == "unconfirmed" and p["error"] and p["error"]["code"] == "publish_unconfirmed",
                 f"[{lost}] quá 5 phút mà container chưa PUBLISHED: phải unconfirmed/publish_unconfirmed, được {p['state']} {p['error']}")
            runs(b, pid, ["09:20:00", "10:00:00", "23:00:00"])
            ask = [t for t in b.fake.slack_texts() if t.startswith(f"[SNS] Cần kiểm tay: {pid}")]
            need(len(ask) == 1 and "unconfirmed" in b.post(pid)["notified"], f"[{lost}] phải đúng 1 tin '[SNS] Cần kiểm tay: <id>' cho Capu xử lý tay, được {len(ask)}")
            need(b.fake.publish_calls == {"c1001": 1} and len(b.fake.media) == 1 and len(b.fake.of("create")) == 1,
                 f"[{lost}] ĐĂNG TRÙNG hoặc tạo lại container: publish_calls={b.fake.publish_calls} bài thật={len(b.fake.media)} create={len(b.fake.of('create'))}")
            need(b.post(pid)["state"] == "unconfirmed", "unconfirmed là trạng thái cuối: không tự đổi")
    with Box() as b:      # đối chứng: trạng thái PUBLISHED hiện ra thì bài thành published, vẫn đúng một publish
        b.use_hook(); pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
        b.sns("run", now="2026-12-01T09:00:00+07:00"); b.fake.plan("publish", ["publish_then_drop"])
        b.sns("run", now="2026-12-01T09:00:40+07:00"); runs(b, pid, ["09:01:40", "09:20:00"])
        p = b.post(pid)
        need(p["state"] == "published" and p["remote_id"] is None and b.fake.publish_calls == {"c1001": 1} and len(b.fake.media) == 1 and p["error"] is None,
             f"mất phản hồi publish rồi container PUBLISHED: phải published (remote_id null), 1 publish; được {p['state']} {b.fake.publish_calls}")
    with Box() as b:      # lưu bền thất bại -> không publish (không lưu được dấu thì không được gọi)
        b.use_hook(exit_code=1); pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
        b.sns("run", now="2026-12-01T09:00:00+07:00"); before = open(b.path(pid), "rb").read()
        b.sns("run", now="2026-12-01T09:00:40+07:00"); b.sns("run", now="2026-12-01T09:01:40+07:00")
        need(not b.fake.of("publish"), "lệnh lưu bền (SNS_PERSIST_CMD) thoát khác 0 mà vẫn gọi publish")
        need(open(b.path(pid), "rb").read() == before, "lưu bền thất bại: file bài phải về nguyên trạng (không để lại dấu publish_called_at chưa được lưu)")
        b.env["T262_HOOK_EXIT"] = "0"; b.sns("run", now="2026-12-01T09:02:40+07:00")
        need(len(b.fake.of("publish")) == 1 and b.post(pid)["state"] == "published", "lưu bền được trở lại thì bài phải lên đúng một lần")
    for keeps in (True, False):
        with Box() as b:      # runner chết sau khi publish, trước khi đẩy kết quả: lượt sau chạy trên ảnh chụp lúc LƯU DẤU
            snap = os.path.join(b.tmp, "snap"); b.use_hook(snap=snap); b.fake.publish_keeps_finished = keeps
            pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
            b.sns("run", now="2026-12-01T09:00:00+07:00"); b.sns("run", now="2026-12-01T09:00:40+07:00")
            need(b.fake.publish_calls == {"c1001": 1} and os.path.isdir(snap), "tiền đề: một publish và một ảnh chụp lúc lưu dấu")
            sp = json.load(open(os.path.join(snap, "posts", pid + ".json"), encoding="utf-8"))
            need(sp["state"] == "publishing" and sp["platform_state"].get("publish_called_at"), "ảnh chụp lúc lưu dấu phải có state publishing + publish_called_at")
            for t in ("09:01:00", "09:02:00", "09:06:00", "09:30:00"):
                b.sns("run", now=f"2026-12-01T{t}+07:00", env={"SNS_QUEUE_DIR": snap})
            need(b.fake.publish_calls == {"c1001": 1} and len(b.fake.media) == 1, f"chạy lại trên ảnh chụp có dấu (keeps_finished={keeps}) đã publish lần hai: {b.fake.publish_calls}")
            st = json.load(open(os.path.join(snap, "posts", pid + ".json"), encoding="utf-8"))["state"]
            need(st == ("unconfirmed" if keeps else "published"), f"ảnh chụp có dấu, keeps_finished={keeps}: phải {'unconfirmed' if keeps else 'published'}, được {st}")
    with Box() as b:      # (F) 6 giờ cho bài publishing chưa có dấu
        b.use_hook(exit_code=1); pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
        b.sns("run", now="2026-12-01T09:00:00+07:00")
        for t in ("09:00:40", "12:00:00", "15:00:00"): b.sns("run", now=f"2026-12-01T{t}+07:00")
        p = b.post(pid)
        need(p["state"] == "publishing" and not p["platform_state"].get("publish_called_at") and p["attempts"] == 0 and not b.fake.of("publish"), f"(F) đúng 6 giờ, lưu bền hỏng: vẫn publishing, không dấu, 0 publish; được {p['state']} {p['platform_state']}")
        b.sns("run", now="2026-12-01T15:00:01+07:00"); b.sns("run", now="2026-12-01T15:30:00+07:00")
        p = b.post(pid)
        need(p["state"] == "failed" and p["error"]["code"] == "too_late" and not b.fake.of("publish"), f"(F) publishing chưa có dấu quá 6 giờ sau giờ hẹn: phải failed/too_late, 0 publish; được {p['state']} {p['error']}")
        b.env["T262_HOOK_EXIT"] = "0"; b.sns("run", now="2026-12-01T16:00:00+07:00")
        need(not b.fake.of("publish") and len([t for t in b.fake.slack_texts() if t.startswith(f"[SNS] Thất bại: {pid}")]) == 1, "(F) lưu bền hoạt động lại cũng không đăng bài quá hạn; đúng 1 tin Thất bại")
    with Box() as b:      # (F) bài ĐÃ có dấu thì không bị luật 6 giờ: đi theo luật 5 phút
        b.fake.publish_keeps_finished = True; b.use_hook(); pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
        b.sns("run", now="2026-12-01T09:00:00+07:00"); b.fake.plan("publish", ["publish_then_drop"]); b.sns("run", now="2026-12-01T09:00:40+07:00")
        b.sns("run", now="2026-12-01T18:00:00+07:00")
        need(b.post(pid)["state"] == "unconfirmed" and b.fake.publish_calls == {"c1001": 1}, f"(F) bài đã có dấu publish_called_at quá 6 giờ: phải unconfirmed (không failed/too_late, không publish lại); được {b.post(pid)['state']}")
    nps = test_persist()      # (G)
    test_run_race()      # (H)
    sched = []
    for n_, t_, y, on in wf_files():
        if "schedule" in on and "THREADS_ACCESS_TOKEN" in t_:
            cc = y.get("concurrency")
            need(isinstance(cc, dict) and cc.get("group") and cc.get("cancel-in-progress") is False, f"{n_}: workflow theo lịch phải có concurrency.group và cancel-in-progress: false")
            sched.append(n_)
    need(sched, f"không thấy workflow chạy theo lịch (schedule) trong {wf_dir()}")
    return "chưa tới giờ 0 request; 1 container + 1 publish; chạy lại / ảnh chụp cũ / mất phản hồi publish (500, treo, đóng kết nối) kể cả khi trạng thái không bao giờ PUBLISHED đều không publish lần hai (unconfirmed + Slack sau 5 phút); dấu lưu bền trước publish; quá 6 giờ không đăng (kể cả bài publishing chưa có dấu); sns-persist.sh không bao giờ ghi đè commit của bên khác"

main(run)
