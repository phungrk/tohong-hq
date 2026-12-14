#!/usr/bin/env python3
"""T-262 tiêu chí 8: có trang lịch xem bài theo tuần và trạng thái từng bài. calendar --out DIR ghi DIR/index.html tĩnh (đọc được không cần JavaScript):
mỗi tuần ISO có bài (và tuần hiện tại) là một <section data-week="YYYY-Www"> có đủ 7 phần tử data-day (thứ Hai..Chủ nhật, ngày Asia/Saigon);
mỗi bài đúng một phần tử data-post-id nằm trong đúng ngày, data-status là 1 trong 7 trạng thái hiển thị (thêm unconfirmed: đã gọi publish nhưng không xác nhận được), có giờ HH:MM, nhãn tiếng Việt, nội dung đã escape;
bài failed hiện mã lý do; bài published có link bài và số liệu. Không tải tài nguyên ngoài, không lộ token.
v3: tín hiệu sống của bộ lịch: đúng một phần tử data-generated-at="<UTC, làm tròn xuống giờ>" + dòng 'Cập nhật lần cuối'; cùng giờ cùng dữ liệu thì trang giống từng byte."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib262 import *

from html.parser import HTMLParser
LABEL = {"pending_approval": "Chờ duyệt", "approved": "Đã duyệt, chờ đăng", "publishing": "Đang đăng", "published": "Đã đăng", "failed": "Thất bại", "cancelled": "Đã huỷ", "unconfirmed": "Chưa xác nhận"}

class P(HTMLParser):
    def __init__(self):
        super().__init__(); self.stack = []; self.weeks = {}; self.posts = {}; self.ext = []; self.tags = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs); self.tags.append(tag)
        for k in ("src", "href", "action", "data", "poster", "srcset"):
            if k in a and not (tag == "a" and k == "href") and str(a[k]).strip().lower().startswith(("http:", "https:", "//")): self.ext.append((tag, a[k]))
        if tag not in ("br", "meta", "link", "img", "hr", "input"): self.stack.append((tag, a))
        if "data-week" in a: self.weeks.setdefault(a["data-week"], [])
        if "data-day" in a:
            w = next((x[1]["data-week"] for x in reversed(self.stack) if "data-week" in x[1]), None); self.weeks.setdefault(w, []).append(a["data-day"])
        if "data-post-id" in a:
            day = next((x[1]["data-day"] for x in reversed(self.stack) if "data-day" in x[1]), None)
            self.posts.setdefault(a["data-post-id"], []).append({"status": a.get("data-status"), "day": day, "text": "", "links": []})
        if tag == "a" and "href" in a:
            for x in reversed(self.stack):
                if "data-post-id" in x[1]: self.posts[x[1]["data-post-id"]][-1]["links"].append(a["href"]); break
    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag: del self.stack[i:]; break
    def handle_data(self, d):
        for x in reversed(self.stack):
            if "data-post-id" in x[1]: self.posts[x[1]["data-post-id"]][-1]["text"] += d; break

def run():
    with Box(now="2026-12-10T08:00:00+07:00") as b:
        xss = "Ưu đãi <script>alert(1)</script> & \"hoa\" cưới"
        ids = {"pending_approval": b.add(text=xss, at="2026-12-14 09:05"), "approved": b.add(text="Đã duyệt", at="2026-12-20 23:30"),
               "cancelled": b.add(text="Huỷ", at="2026-12-21 00:10"), "failed": b.add(text="Hỏng", at="2026-12-10 09:00"), "published": b.add(text="Lên rồi", at="2026-12-10 09:00"),
               "publishing": b.add(text="Đang lên", at="2026-12-10 09:30"), "unconfirmed": b.add(text="Chưa rõ", at="2026-12-10 09:45")}
        b.sign(ids["approved"]); b.sns("cancel", ids["cancelled"], "--by", "x")
        for k in ("failed", "published", "publishing"): b.sign(ids[k])
        b.fake.fail_text["Hỏng"] = (400, {"error": {"message": "Bài bị từ chối", "code": 100}})
        b.sns("run", now="2026-12-10T09:00:00+07:00"); b.sns("run", now="2026-12-10T09:01:00+07:00")
        b.sns("metrics", now="2026-12-10T09:10:00+07:00"); b.sns("run", now="2026-12-10T09:30:00+07:00")
        u = b.post(ids["unconfirmed"]); u.update(state="unconfirmed", platform_state={"container_id": "c1999", "container_created_at": "2026-12-10T02:00:00Z", "publish_called_at": "2026-12-10T02:45:00Z"},
                                               error={"code": "publish_unconfirmed", "message": "đã gọi publish nhưng không xác nhận được"}); b.write(ids["unconfirmed"], u)
        st = {k: b.post(v)["state"] for k, v in ids.items()}
        need(st["failed"] == "failed" and st["published"] == "published" and st["publishing"] == "publishing", f"tiền đề trạng thái sai: {st}")
        out = os.path.join(b.tmp, "site"); b.fake.reset()
        r = b.sns("calendar", "--out", out, now="2026-12-10T10:00:00+07:00")
        need(r.returncode == 0 and os.path.isfile(os.path.join(out, "index.html")), f"calendar không ghi index.html (thoát {r.returncode}): {r.stderr[-200:]}")
        need(not b.fake.requests, "calendar đã gọi mạng")
        doc = open(os.path.join(out, "index.html"), encoding="utf-8").read()
        need("<script>alert(1)</script>" not in doc, "nội dung bài không được escape (chèn được script)")
        need(TOKEN not in doc, "trang lịch lộ token")
        p = P(); p.feed(doc)
        need(not p.ext, f"trang lịch tải tài nguyên ngoài: {p.ext[:3]}")
        need("script" not in p.tags or all(ids[k] in p.posts for k in ids), "bài phải có sẵn trong HTML tĩnh, không dựng bằng script")
        need(set(p.weeks) == {"2026-W50", "2026-W51", "2026-W52"}, f"phải có đúng các tuần có bài + tuần hiện tại (W50, W51, W52), được {sorted(map(str, p.weeks))}")
        exp = {"2026-W50": [f"2026-12-{d:02d}" for d in range(7, 14)], "2026-W51": [f"2026-12-{d:02d}" for d in range(14, 21)], "2026-W52": [f"2026-12-{d:02d}" for d in range(21, 28)]}
        need(p.weeks == exp, f"mỗi tuần phải có đủ 7 ngày thứ Hai..Chủ nhật theo thứ tự: {p.weeks}")
        day = {"pending_approval": "2026-12-14", "approved": "2026-12-20", "cancelled": "2026-12-21", "failed": "2026-12-10", "published": "2026-12-10", "publishing": "2026-12-10", "unconfirmed": "2026-12-10"}
        hm = {"pending_approval": "09:05", "approved": "23:30", "cancelled": "00:10", "failed": "09:00", "published": "09:00", "publishing": "09:30", "unconfirmed": "09:45"}
        for k, pid in ids.items():
            e = p.posts.get(pid)
            need(e and len(e) == 1, f"bài {k} phải xuất hiện đúng một lần trên lịch, được {len(e or [])}")
            e = e[0]
            need(e["status"] == k, f"bài {k}: data-status phải là {k}, được {e['status']}")
            need(e["day"] == day[k], f"bài {k}: phải nằm trong ngày {day[k]} (Asia/Saigon), được {e['day']}")
            need(hm[k] in e["text"] and LABEL[k] in e["text"] and "threads" in e["text"], f"bài {k}: thiếu giờ {hm[k]}, nhãn '{LABEL[k]}' hoặc nền tảng: {e['text'][:120]}")
        need(xss in p.posts[ids["pending_approval"]][0]["text"], "nội dung bài phải hiện nguyên văn (sau khi escape)")
        need("rejected_by_platform" in p.posts[ids["failed"]][0]["text"], "bài failed phải hiện mã lý do")
        need("publish_unconfirmed" in p.posts[ids["unconfirmed"]][0]["text"], "bài unconfirmed (đã gọi publish nhưng không xác nhận được) phải hiện mã lý do để Capu kiểm tay")
        e = p.posts[ids["published"]][0]
        need(any(l.startswith("https://www.threads.net/") for l in e["links"]), "bài published phải có link tới bài trên Threads")
        need("120" in e["text"] and "views" in e["text"], f"bài published phải hiện số liệu đã lưu: {e['text'][:160]}")
    with Box(now="2026-12-10T08:00:00+07:00") as b:      # tín hiệu sống (D2 điểm 2): trang ghi giờ cập nhật, làm tròn xuống GIỜ (ít nhất một thay đổi mỗi giờ, nhiều nhất một)
        b.add(at="2026-12-14 09:05"); import re as _re
        def gen(now):
            out = os.path.join(b.tmp, "g" + now.replace(":", "")); b.sns("calendar", "--out", out, now=now)
            return open(os.path.join(out, "index.html"), "rb").read().decode("utf-8")
        d1, d2, d3 = gen("2026-12-10T10:07:00+07:00"), gen("2026-12-10T10:52:30+07:00"), gen("2026-12-10T11:00:00+07:00")
        g = lambda d: _re.findall(r'data-generated-at="([^"]*)"', d)
        need(g(d1) == ["2026-12-10T03:00:00Z"] and g(d2) == ["2026-12-10T03:00:00Z"] and g(d3) == ["2026-12-10T04:00:00Z"], f"data-generated-at phải có đúng một lần, bằng giờ hiện tại UTC làm tròn xuống giờ: {g(d1)} {g(d2)} {g(d3)}")
        need("Cập nhật lần cuối" in d1 and "10:00" in d1, "trang phải hiện chữ 'Cập nhật lần cuối' và giờ Asia/Saigon (10:00) để Capu tự nhìn thấy khi lịch ngừng chạy")
        need(d1 == d2 and d1 != d3, "cùng một giờ và cùng dữ liệu thì index.html phải GIỐNG TỪNG BYTE (không sinh commit thừa mỗi 15 phút); sang giờ mới thì khác")
    with Box(with_keys=False, now="2026-12-10T08:00:00+07:00") as b:
        pid = b.add(at="2026-12-14 09:05"); b.sign(pid); out = os.path.join(b.tmp, "s")
        b.sns("calendar", "--out", out); p = P(); p.feed(open(os.path.join(out, "index.html"), encoding="utf-8").read())
        need(p.posts[pid][0]["status"] == "pending_approval", "không có khoá công khai thì lịch không được ghi bài là đã duyệt")
    return "trang lịch tĩnh: 3 tuần x 7 ngày, 7 bài đúng ngày/giờ/trạng thái/nhãn, escape nội dung, link + số liệu bài đã đăng, không tài nguyên ngoài"

main(run)
