#!/usr/bin/env python3
"""T-346 tầng 3 (adversary). Huỷ ở các thời điểm khó.
Input:
  a) bài đã duyệt bị huỷ đúng giờ đăng, trước lượt run -> 0 request Threads, lịch hiện "Đã huỷ";
  b) bài đang `publishing` (đã có container) -> cancel thoát 2 not_cancellable, file không đổi một byte, bài vẫn lên đúng một lần;
  c) chuỗi lặp bị huỷ khi lần đầu đang `publishing` và lần hai đã sinh, đã duyệt -> lần hai cancelled, không sinh thêm,
     lần đầu vẫn lên đúng một lần, lần hai 0 request;
  d) lượt run bị giết sau khi tạo container mà chưa lưu (hàng chờ trở về ảnh chụp trước lượt) -> lượt sau lên đúng một bài thật.
Mong đợi theo spec mục 4, 7."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.join(_o.path.dirname(_o.path.dirname(_o.path.abspath(__file__))), "T-262"))
import os, shutil
from lib262 import *


def restore(b, snap):
    shutil.rmtree(b.q); os.makedirs(b.q)
    for k, v in snap.items():
        p = os.path.join(b.q, k); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "wb").write(v)


def run():
    with Box() as b:
        # a)
        a = b.add(text="Huỷ đúng giờ", at="2026-12-01 09:00"); b.sign(a)
        r = b.sns("cancel", a, "--by", "eval", now="2026-12-01T09:00:00+07:00")
        need(r.returncode == 0 and b.post(a)["state"] == "cancelled", f"a) huỷ bài đã duyệt chưa đăng phải được (thoát {r.returncode})")
        b.sns("run", now="2026-12-01T09:00:30+07:00"); b.sns("run", now="2026-12-01T09:01:30+07:00")
        need(not [q for q in b.fake.of("create") if q["form"].get("text") == "Huỷ đúng giờ"], "a) bài đã huỷ vẫn được tạo container")
        b.sns("calendar", "--out", b.q, now="2026-12-01T09:02:00+07:00")
        html = open(os.path.join(b.q, "index.html"), encoding="utf-8").read()
        need(f'data-post-id="{a}" data-status="cancelled"' in html, "a) lịch không hiện bài đã huỷ là cancelled")
    with Box() as b:
        # b)
        p = b.add(text="Đang đăng", at="2026-12-01 09:00"); b.sign(p)
        b.sns("run", now="2026-12-01T09:00:00+07:00")
        need(b.post(p)["state"] == "publishing", "b) tiền đề: bài phải publishing")
        snap = b.snapshot()
        r = b.sns("cancel", p, "--by", "eval", now="2026-12-01T09:00:20+07:00")
        need(r.returncode == 2 and "not_cancellable" in r.stderr and b.snapshot() == snap, f"b) huỷ bài đang đăng: phải thoát 2 not_cancellable, không đổi gì (thoát {r.returncode})")
        b.sns("run", now="2026-12-01T09:01:00+07:00"); b.sns("run", now="2026-12-01T09:02:00+07:00")
        need(b.post(p)["state"] == "published" and len(b.fake.of("publish")) == 1, "b) bài đang đăng phải lên đúng một lần")
    with Box(now="2026-11-30T08:00:00+07:00") as b:
        # c)
        r = b.sns("add", "--platform", "threads", "--at", "2026-12-01 09:00", "--text", "Chuỗi", "--by", "eval", "--repeat-every-days", "1")
        j = b.last_json(r); first, sid = j["id"], j["series_id"]
        b.sign(first)
        b.sns("run", now="2026-12-01T09:00:00+07:00")
        need(b.post(first)["state"] == "publishing", f"c) tiền đề: lần đầu phải publishing, đang {b.post(first)['state']}")
        second = sid + "-20261202"
        need(second in b.posts(), "c) tiền đề: lần hai phải đã sinh")
        b.sign(second)
        r = b.sns("cancel", sid, "--by", "eval", now="2026-12-01T09:00:30+07:00")
        need(r.returncode == 0, f"c) huỷ chuỗi phải thoát 0 (thoát {r.returncode})")
        need(b.post(second)["state"] == "cancelled" and b.post(first)["state"] == "publishing", "c) huỷ chuỗi: lần hai cancelled, lần đầu giữ publishing")
        n_posts = len(b.posts())
        for t in ("2026-12-01T09:01:00", "2026-12-01T09:02:00", "2026-12-02T09:00:00", "2026-12-02T09:01:00", "2026-12-05T09:00:00"):
            b.sns("run", now=t + "+07:00")
        need(len(b.posts()) == n_posts, f"c) chuỗi đã huỷ vẫn sinh bài mới ({n_posts} -> {len(b.posts())})")
        need(b.post(first)["state"] == "published" and len(b.fake.of("publish")) == 1 and len(b.fake.of("create")) == 1,
             f"c) chỉ lần đầu được lên, đúng một lần (create={len(b.fake.of('create'))}, publish={len(b.fake.of('publish'))})")
    with Box() as b:
        # d)
        p = b.add(text="Runner chết", at="2026-12-01 09:00"); b.sign(p)
        snap = b.snapshot()
        b.sns("run", now="2026-12-01T09:00:00+07:00")
        restore(b, snap)
        for t in ("09:15", "09:16", "09:17", "09:30"):
            b.sns("run", now="2026-12-01T%s:00+07:00" % t)
        need(b.post(p)["state"] == "published" and len(b.fake.media) == 1, f"d) container mồ côi: phải lên đúng một bài thật (bài thật={len(b.fake.media)}, state={b.post(p)['state']})")
        return "huỷ đúng giờ, huỷ bài đang đăng, huỷ chuỗi giữa lượt, runner chết sau khi tạo container: không bài huỷ nào lên, không đăng trùng"


main(run)
