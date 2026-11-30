#!/usr/bin/env python3
"""T-262 tiêu chí 9: Slack báo khi có bài chờ duyệt, khi đã đăng, khi thất bại. POST JSON {"text": …} tới SNS_SLACK_WEBHOOK_URL, mỗi sự kiện của mỗi bài đúng một tin:
"[SNS] Chờ duyệt: <id>" (kèm nguyên văn bài, giờ Asia/Saigon và dòng sẵn dán "/ok <id> <8 hex>"), "[SNS] Đã đăng: <id>", "[SNS] Thất bại: <id>" (kèm mã lý do).
Chỉ coi là đã báo khi Slack trả 2xx (lần sau gửi lại); Slack hỏng không chặn việc đăng; nội dung đổi sau khi báo thì báo lại với vân tay mới."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib262 import *


def run():
    with Box() as b:
        a = b.add(text="Bài A\nhai dòng", at="2026-12-01 09:00"); c = b.add(text="Bài C", at="2026-12-01 09:00")
        fa = fingerprint(b.post(a))[:8]
        b.sns("run", now="2026-12-01T08:10:00+07:00"); b.sns("run", now="2026-12-01T08:20:00+07:00")
        t = b.fake.slack_texts()
        need(len(t) == 2, f"2 bài chờ duyệt, 2 lần run: phải đúng 2 tin (mỗi bài một tin), được {len(t)}")
        ta = [x for x in t if x.startswith(f"[SNS] Chờ duyệt: {a}")]
        need(len(ta) == 1, "thiếu tin '[SNS] Chờ duyệt: <id>' cho bài A")
        need("Bài A\nhai dòng" in ta[0] and "2026-12-01 09:00" in ta[0] and f"/ok {a} {fa}" in ta[0].split("\n") and "https://github.com/example/repo/issues/1" in ta[0],
             f"tin chờ duyệt thiếu nguyên văn, giờ Asia/Saigon, link nơi duyệt hoặc dòng '/ok <id> <vân tay>' đứng riêng: {ta[0]!r}")
        need(all(q["method"] == "POST" and isinstance(q["json"], dict) and "json" in q["headers"].get("content-type", "") for q in b.fake.of("slack")), "Slack phải nhận POST application/json có khoá text")
        need(b.post(a)["notified"] == [f"pending_approval:{fa}"], f"notified phải ghi 'pending_approval:<8 hex>', được {b.post(a)['notified']}")
        # dòng /ok trong tin dùng được nguyên văn
        need(b.last_json(b.approve([l for l in ta[0].split("\n") if l.startswith("/ok ")][0]))["results"][0]["verdict"] == "approved", "dòng /ok trong tin Slack không duyệt được bài")
        # nội dung bài C đổi sau khi báo -> báo lại
        p = b.post(c); p["text"] = "Bài C sửa"; b.write(c, p)
        b.sns("run", now="2026-12-01T08:30:00+07:00")
        t = b.fake.slack_texts()
        need(len(t) == 3 and f"/ok {c} {fingerprint(b.post(c))[:8]}" in t[-1].split("\n") and "Bài C sửa" in t[-1], "nội dung đổi sau khi báo phải báo lại với vân tay mới")
        # Slack hỏng: không chặn đăng, gửi lại lần sau
        b.sign(c); b.fake.fail_text["Bài C sửa"] = (400, {"error": {"message": "Từ chối", "code": 100}})
        b.fake.plan("slack", [(500, b"err")] * 3)      # 09:00: tin Thất bại; 09:01: tin Thất bại (gửi lại) + tin Đã đăng
        b.sns("run", now="2026-12-01T09:00:00+07:00")
        r = b.sns("run", now="2026-12-01T09:01:00+07:00")
        st = sorted(x["state"] for x in b.posts().values())
        need(st == ["failed", "published"], f"Slack trả 500 không được chặn việc đăng: {st}")
        need(all(x["notified"] and not any(n in ("published", "failed") for n in x["notified"]) for x in b.posts().values()), "Slack trả 500 mà sự kiện vẫn bị ghi là đã báo")
        n0 = len(b.fake.slack_texts())
        b.sns("run", now="2026-12-01T09:15:00+07:00"); b.sns("run", now="2026-12-01T09:30:00+07:00")
        t = b.fake.slack_texts()[n0:]
        pub = [x for x in t if x.startswith("[SNS] Đã đăng: ")]; fl = [x for x in t if x.startswith("[SNS] Thất bại: ")]
        need(len(t) == 2 and len(pub) == 1 and len(fl) == 1, f"sau khi Slack sống lại phải gửi đúng 1 tin Đã đăng + 1 tin Thất bại, được {t}")
        need("https://www.threads.net/" in pub[0], "tin Đã đăng phải có link bài")
        need("rejected_by_platform" in fl[0] and "Từ chối" in fl[0], f"tin Thất bại phải có mã lý do và thông điệp: {fl[0]!r}")
        need(all(TOKEN not in x for x in b.fake.slack_texts()), "tin Slack lộ token")
    with Box(with_slack=False) as b:      # chưa cấu hình webhook: vẫn chạy, không ghi là đã báo
        a = b.add(at="2026-12-01 09:00")
        r = b.sns("run", now="2026-12-01T08:10:00+07:00")
        need(r.returncode == 0 and b.post(a)["notified"] == [] and not b.fake.of("slack"), "thiếu SNS_SLACK_WEBHOOK_URL: run phải thoát 0, không ghi notified")
        b.sns("run", now="2026-12-01T08:20:00+07:00", env={"SNS_SLACK_WEBHOOK_URL": b.fake.slack_url})
        need(len(b.fake.slack_texts()) == 1, "có webhook rồi thì phải báo bù")
    with Box() as b:      # bài quá hạn chưa duyệt cũng là thất bại phải báo
        a = b.add(at="2026-12-01 09:00"); b.sns("run", now="2026-12-01T15:00:01+07:00")
        need(any(x.startswith(f"[SNS] Thất bại: {a}") and "not_approved_in_time" in x for x in b.fake.slack_texts()), "bài quá hạn chưa duyệt phải có tin Thất bại")
        need(not any(x.startswith("[SNS] Chờ duyệt") for x in b.fake.slack_texts()), "bài đã failed không còn báo chờ duyệt")
    return "Slack: chờ duyệt (kèm dòng /ok dán được), đã đăng (kèm link), thất bại (kèm lý do), mỗi sự kiện một tin, chỉ khoá khi 2xx, không chặn đăng"

main(run)
