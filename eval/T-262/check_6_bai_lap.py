#!/usr/bin/env python3
"""T-262 tiêu chí 6: bài lặp định kỳ sinh các lần đăng theo chu kỳ; MỖI LẦN là một bài riêng phải được Capu duyệt riêng (duyệt từng lần, không duyệt cả chuỗi).
add --repeat-every-days N [--until YYYY-MM-DD] tạo series/<sid>.json + lần đầu; mỗi lần run sinh các lần có giờ đăng trong 7 ngày tới (id = <sid>-<YYYYMMDD>),
không sinh lần đã qua, không sinh quá until, không sinh lại lần đã huỷ, chạy lại không sinh trùng. Duyệt lần 1 không làm lần 2 lên. Huỷ chuỗi thì dừng."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib262 import *

D = lambda d, hm="09:00": f"2026-12-{d:02d}T{hm}:00+07:00"

def run():
    with Box() as b:
        r = b.sns("add", "--platform", "threads", "--at", "2026-12-02 09:00", "--text", "Mẹo cưới thứ Tư", "--repeat-every-days", "7", "--until", "2026-12-23", "--by", "x")
        need(r.returncode == 0, f"add bài lặp thoát {r.returncode}: {r.stderr[-200:]}")
        j = b.last_json(r); sid = j.get("series_id")
        need(isinstance(sid, str) and j["id"] == sid + "-20261202", f"id lần đầu phải là <series_id>-20261202, được {j}")
        s = json.load(open(os.path.join(b.q, "series", sid + ".json"), encoding="utf-8"))
        need(set(s) == {"schema_version", "id", "platform", "text", "media", "first_at", "every_days", "until", "created_by", "created_at", "state"}, f"bộ khoá series lệch hợp đồng: {sorted(s)}")
        need(s["every_days"] == 7 and s["until"] == "2026-12-23" and s["first_at"] == D(2) and s["state"] == "active", f"series sai: {s}")
        need(list(b.posts()) == [sid + "-20261202"] and b.post(j["id"])["series_id"] == sid, "lần đầu phải có ngay sau add, mang series_id")
        b.sns("run", now=D(1, "08:00")); b.sns("run", now=D(1, "08:10"))
        need(sorted(b.posts()) == [sid + "-20261202"], f"1/12: lần 9/12 còn ngoài 7 ngày, chưa được sinh: {sorted(b.posts())}")
        b.sns("run", now=D(2, "09:00")); b.sns("run", now=D(2, "09:00"))
        need(sorted(b.posts()) == [sid + "-20261202", sid + "-20261209"], f"2/12 09:00: phải có thêm đúng lần 9/12: {sorted(b.posts())}")
        p2 = b.post(sid + "-20261209")
        need(p2["state"] == "pending" and p2["approval"] is None and p2["scheduled_at"] == D(9) and p2["text"] == "Mẹo cưới thứ Tư" and p2["series_id"] == sid and set(p2) == POST_KEYS, "lần sinh ra phải là bài pending chưa duyệt, cùng nội dung, đúng giờ")
        need(not b.fake.of("create"), "lần đầu chưa duyệt mà đã gọi Threads")
        texts = b.fake.slack_texts()
        need(sum(t.startswith("[SNS] Chờ duyệt: " + sid + "-20261209") for t in texts) == 1, "mỗi lần sinh ra phải có đúng một tin Slack chờ duyệt")
        # duyệt lần 9/12, KHÔNG duyệt lần 16/12
        need(b.last_json(b.approve(f"/ok {sid}-20261209 {fingerprint(p2)[:8]}"))["results"][0]["verdict"] == "approved", "không duyệt được một lần đăng của chuỗi")
        b.sns("run", now=D(9, "09:00")); b.sns("run", now=D(9, "09:01"))
        need(b.post(sid + "-20261209")["state"] == "published" and len(b.fake.of("publish")) == 1, "lần đã duyệt phải lên")
        need(sid + "-20261216" in b.posts(), "9/12: phải sinh lần 16/12")
        b.sns("run", now=D(16, "09:00")); b.sns("run", now=D(16, "09:01")); b.sns("run", now=D(16, "12:00"))
        need(len(b.fake.of("create")) == 1 and len(b.fake.of("publish")) == 1, "duyệt lần 9/12 mà lần 16/12 (chưa duyệt) cũng được đăng: duyệt không được lan cả chuỗi")
        need(b.post(sid + "-20261216")["state"] == "pending" and b.post(sid + "-20261202")["state"] == "failed", "lần 16/12 chưa duyệt phải còn pending; lần 2/12 quá hạn phải failed")
        # huỷ một lần -> không sinh lại; until -> không có lần 30/12
        need(b.sns("cancel", sid + "-20261223", "--by", "x").returncode == 0 and b.post(sid + "-20261223")["state"] == "cancelled", "không huỷ được lần 23/12")
        b.sns("run", now=D(17, "08:00")); b.sns("run", now=D(24, "08:00")); b.sns("run", now=D(29, "08:00"))
        need(b.post(sid + "-20261223")["state"] == "cancelled", "lần đã huỷ bị sinh lại / đổi trạng thái")
        need(sorted(b.posts()) == [sid + f"-202612{d:02d}" for d in (2, 9, 16, 23)], f"không được có lần sau until (23/12) hay lần trùng: {sorted(b.posts())}")
    with Box() as b:      # không until; huỷ chuỗi; bỏ qua lần đã qua khi workflow nghỉ
        r = b.sns("add", "--platform", "threads", "--at", "2026-12-02 09:00", "--text", "Hằng ngày", "--repeat-every-days", "1", "--by", "x")
        sid = b.last_json(r)["series_id"]
        b.sns("run", now=D(5, "10:00"))
        got = sorted(b.posts())
        need(got == [sid + f"-202612{d:02d}" for d in (2, 6, 7, 8, 9, 10, 11, 12)], f"5/12 10:00: chỉ sinh lần chưa tới giờ trong 7 ngày tới (6..12/12), không sinh bù lần đã qua: {got}")
        need(b.sns("cancel", sid, "--by", "x").returncode == 0, "không huỷ được chuỗi")
        st = {k: v["state"] for k, v in b.posts().items()}
        need(all(v == "cancelled" for k, v in st.items() if k != sid + "-20261202") and json.load(open(os.path.join(b.q, "series", sid + ".json")))["state"] == "cancelled", f"huỷ chuỗi phải huỷ mọi lần đang pending: {st}")
        b.sns("run", now=D(8, "10:00"))
        need(len(b.posts()) == 8, "chuỗi đã huỷ vẫn sinh lần mới")
        for args in (["--repeat-every-days", "0"], ["--repeat-every-days", "366"], ["--until", "2026-12-20"], ["--repeat-every-days", "7", "--until", "2026-12-01"]):
            r = b.sns("add", "--platform", "threads", "--at", "2026-12-06 09:00", "--text", "x", "--by", "x", *args)
            need(r.returncode == 2 and "ERROR bad_repeat" in r.stderr, f"{args}: phải thoát 2 bad_repeat, được {r.returncode}")
    # (D) tĩnh: huỷ có đường chạy trong workflow thật: workflow_dispatch với một ô nhập id, chạy bin/sns cancel, id đi qua env (không tiêm vào dòng lệnh)
    import re
    cw = [(n, t, y) for n, t, y, on in wf_files() if re.search(r"bin/sns\s+cancel\b", t)]
    need(len(cw) == 1, f"(D) phải có đúng một workflow gọi `bin/sns cancel`, thấy {[c[0] for c in cw]}")
    n, t, y = cw[0]
    on = y.get(True, y.get("on"))
    need(set(on) == {"workflow_dispatch"} and "id" in ((on["workflow_dispatch"] or {}).get("inputs") or {}), f"(D) {n}: phải workflow_dispatch có input `id`")
    need(re.search(r"\bcancel\s+\"?\$\{?[A-Z_]+\}?\"?", t) and not re.search(r"cancel[^\n]*\$\{\{", t), f"(D) {n}: id huỷ phải đi qua biến môi trường, không nội suy ${{{{ }}}} vào dòng lệnh")
    jb = next(iter(y["jobs"].values())); st = next(s_ for s_ in jb["steps"] if re.search(r"bin/sns\s+cancel\b", s_.get("run") or ""))
    need("sns-persist.sh" in t and wf_env(y, jb, st).get("SNS_QUEUE_DIR") == "docs" and "SNS_APPROVAL_SIGNING_KEY" not in t, f"(D) {n}: huỷ ghi vào thư mục dữ liệu docs/ qua sns-persist.sh và không nhận khoá ký")
    return "chuỗi sinh đúng lần trong 7 ngày tới, không bù, không quá until, không sinh lại lần đã huỷ; duyệt từng lần: lần chưa duyệt không lên"

main(run)
