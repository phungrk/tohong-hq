#!/usr/bin/env python3
"""T-262 tiêu chí 1: agent thêm một bài vào hàng chờ bằng MỘT lệnh (nội dung, giờ Asia/Saigon, nền tảng, ảnh tuỳ chọn ở check_5).
Kiểm: file posts/<id>.json đúng bộ khoá, giờ lưu +07:00, state pending, approval null; dòng cuối stdout là JSON có id + fingerprint đúng định nghĩa chuẩn;
đầu vào sai -> mã thoát 2, hàng chờ không đổi; biên 500/501 ký tự; add không gọi mạng; validate xanh.
Đường vào hàng chờ chính (intake --from <thư mục hàng chờ trên nhánh claude/* của agent, mặc định sns-data/>; code của intake là của main, nhánh agent chỉ là dữ liệu; chạy bằng schedule/dispatch, không bao giờ push): chỉ nhận file MỚI ở dạng mới tinh (pending, chưa duyệt, chưa có dấu vết đăng), không sửa/xoá file đã có.
(F) v3 (D2 điểm 6): bin/sns TỰ CHỨA — chép cả cây repo code sang thư mục trống (không PYTHONPATH, không LIB262_DIR, không tohong-hq bên cạnh) thì add + validate vẫn chạy.
Nguồn của intake là nhánh claude/* của repo code (tohong-sns), do workflow ở repo chạy (tohong-sns-runner) lấy về thư mục riêng như dữ liệu không tin cậy; bài nhận vào chỉ là bài chưa duyệt.
Chạy: python3 scripts/gate.py T-262 --cwd <thư mục code> (eval gọi bin/sns trong thư mục đó)."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os, re
from lib262 import *


def run():
    with Box() as b:
        r = b.sns("add", "--platform", "threads", "--at", "2026-12-05 09:30", "--text", "Chào buổi sáng, cô dâu chú rể 💍", "--by", "bien-tap")
        need(r.returncode == 0, f"add hợp lệ thoát {r.returncode}: {r.stderr[-200:]}")
        j = b.last_json(r); pid = j["id"]
        need(os.path.isfile(b.path(pid)), "không có file posts/<id>.json")
        p = b.post(pid)
        need(set(p) == POST_KEYS, f"bộ khoá của bài lệch hợp đồng: thừa {sorted(set(p) - POST_KEYS)}, thiếu {sorted(POST_KEYS - set(p))}")
        need(p["id"] == pid and p["platform"] == "threads" and p["text"] == "Chào buổi sáng, cô dâu chú rể 💍", "id/platform/text sai")
        need(p["scheduled_at"] == "2026-12-05T09:30:00+07:00", f"scheduled_at phải là giờ Asia/Saigon +07:00, được {p['scheduled_at']}")
        need(p["state"] == "pending" and p["approval"] is None and p["attempts"] == 0 and p["media"] == [] and p["remote_id"] is None
             and p["series_id"] is None and p["notified"] == [] and p["created_by"] == "bien-tap" and p["schema_version"] == 1, "giá trị ban đầu sai")
        need(j.get("fingerprint") == fingerprint(p), "fingerprint in ra khác định nghĩa chuẩn (lib262.fingerprint)")
        need(j.get("scheduled_at") == p["scheduled_at"], "stdout thiếu scheduled_at")
        tf = os.path.join(b.tmp, "bai.txt"); open(tf, "w", encoding="utf-8").write("Dòng 1\nDòng 2")
        r = b.sns("add", "--platform", "threads", "--at", "2026-12-05 09:30", "--text-file", tf, "--by", "bien-tap")
        need(r.returncode == 0 and b.post(b.last_json(r)["id"])["text"] == "Dòng 1\nDòng 2", "--text-file không giữ nguyên nội dung nhiều dòng")
        need(b.last_json(r)["id"] != pid, "hai bài cùng giờ trùng id")
        r = b.sns("add", "--platform", "threads", "--at", "2026-12-06 10:00", "--text", "a" * 500, "--by", "x")
        need(r.returncode == 0, "bài đúng 500 ký tự bị từ chối")
        snap = b.snapshot()
        bad = {"unsupported_platform": ["--platform", "facebook_page", "--at", "2026-12-06 10:00", "--text", "x"],
               "bad_time": ["--platform", "threads", "--at", "2026-12-06T10:00", "--text", "x"],
               "bad_time ": ["--platform", "threads", "--at", "2026-02-30 10:00", "--text", "x"],
               "at_in_past": ["--platform", "threads", "--at", "2026-12-01 07:59", "--text", "x"],
               "text_missing": ["--platform", "threads", "--at", "2026-12-06 10:00", "--text", "  \n "],
               "text_missing ": ["--platform", "threads", "--at", "2026-12-06 10:00"],
               "text_missing  ": ["--platform", "threads", "--at", "2026-12-06 10:00", "--text", "x", "--text-file", tf],
               "text_too_long": ["--platform", "threads", "--at", "2026-12-06 10:00", "--text", "a" * 501],
               "text_too_long ": ["--platform", "threads", "--at", "2026-12-06 10:00", "--text", "a" * 400 + "💍" * 26]}
        for code, args in bad.items():
            r = b.sns("add", *args, "--by", "x")
            need(r.returncode == 2, f"{code.strip()}: mã thoát phải là 2, được {r.returncode}")
            need(("ERROR " + code.strip()) in r.stderr, f"{code.strip()}: stderr thiếu 'ERROR {code.strip()}'")
            need(b.snapshot() == snap, f"{code.strip()}: đầu vào sai mà hàng chờ vẫn đổi")
        need(not b.fake.requests, f"add đã gọi mạng: {[q['url'] for q in b.fake.requests][:3]}")
        r = b.sns("validate")
        need(r.returncode == 0, f"validate đỏ trên hàng chờ do chính add tạo: {r.stdout[-200:]}")
    with Box() as b:      # đường vào hàng chờ chính: intake chỉ nhận FILE MỚI ở dạng mới tinh, không bao giờ sửa/xoá file đã có
        import shutil
        cand = os.path.join(b.tmp, "nhanh-agent"); ce = {"SNS_QUEUE_DIR": cand}
        old_id = b.add(text="Bài có sẵn trên main", at="2026-12-03 09:00"); b.sign(old_id)
        shutil.copytree(b.q, cand)
        j = b.last_json(b.sns("add", "--platform", "threads", "--at", "2026-12-04 09:00", "--text", "Bài mới của agent", "--image", b.image(), "--by", "x", env=ce))
        new_id = j["id"]
        p = json.load(open(os.path.join(cand, "posts", old_id + ".json"), encoding="utf-8")); p["text"] = "Agent sửa bài đã duyệt"; p["state"] = "cancelled"
        json.dump(p, open(os.path.join(cand, "posts", old_id + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
        base = json.load(open(os.path.join(cand, "posts", new_id + ".json"), encoding="utf-8")); base_media = base["media"][0]
        shutil.copyfile(os.path.join(cand, base_media["file"]), os.path.join(cand, "media", "anh.png"))      # ảnh có thật và đúng sha256: chỉ riêng cái TÊN/ĐƯỜNG DẪN lạ mới bị từ chối
        tricks = {"da-dang": {"state": "published", "remote_id": "m1"}, "dang-do": {"state": "publishing", "platform_state": {"container_id": "c1001"}},
                  "tu-duyet": {"approval": b.key.sign_approval(dict(p, id="p-20261204-0900-tu-duyet", text="x"))}, "da-bao": {"notified": ["pending_approval:00000000"]},
                  "qua-khu": {"scheduled_at": "2026-11-30T09:00:00+07:00"}, "nen-tang-la": {"platform": "x"}, "thua-khoa": {"approved_by": "capu"},
                  "anh-khong-co": {"media": [{"kind": "image", "file": "media/" + "ab" * 32 + ".png", "sha256": "ab" * 32, "alt": ""}]},
                  "anh-sai-ten": {"media": [dict(base_media, file="media/anh.png")]}, "duong-dan": {"media": [dict(base_media, file="media/../" + base_media["file"])]}}
        for name, patch in tricks.items():
            q = dict(base, id="p-20261204-0900-" + name, media=[]); q.update(patch)
            json.dump(q, open(os.path.join(cand, "posts", q["id"] + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
        # file gài ngoài hợp đồng: liên kết tượng trưng, id lệch tên file, và thứ không phải bài/chuỗi/ảnh (workflow, mã, sổ token) nằm trong thư mục của nhánh agent
        outside = os.path.join(b.tmp, "ngoai.json"); json.dump(dict(base, id="p-20261204-0900-lien-ket"), open(outside, "w", encoding="utf-8"), ensure_ascii=False)
        os.symlink(outside, os.path.join(cand, "posts", "p-20261204-0900-lien-ket.json"))
        json.dump(dict(base, id="p-20261204-0900-khac-id"), open(os.path.join(cand, "posts", "p-20261204-0900-id-lech.json"), "w", encoding="utf-8"), ensure_ascii=False)
        for rel in ("state/tokens.json", ".github/workflows/sns-evil.yml", "bin/sns", "posts/ghi-chu.txt"):
            os.makedirs(os.path.dirname(os.path.join(cand, rel)), exist_ok=True); open(os.path.join(cand, rel), "w").write("{}")
        before = b.snapshot()
        r = b.sns("intake", "--from", cand)
        after = b.snapshot()
        need(r.returncode == 1, f"intake có file bị từ chối phải thoát 1, được {r.returncode}: {r.stderr[-200:]}")
        need(all(after[k] == v for k, v in before.items()), "intake đã sửa hoặc xoá file có sẵn trong hàng chờ chính")
        added = sorted(set(after) - set(before))
        need(added == sorted([f"posts/{new_id}.json", base["media"][0]["file"]]), f"intake chỉ được thêm bài mới tinh và ảnh của nó, đã thêm: {added}")
        need(after[f"posts/{new_id}.json"] == open(os.path.join(cand, "posts", new_id + ".json"), "rb").read(), "bài mới phải vào nguyên từng byte")
        for name in list(tricks) + ["lien-ket", "id-lech"]:
            need(f"REJECTED posts/p-20261204-0900-{name}.json" in r.stdout, f"intake phải in REJECTED cho file '{name}'")
        need(f"ADDED posts/{new_id}.json" in r.stdout and f"SKIP_EXISTING posts/{old_id}.json" in r.stdout, "intake phải in ADDED / SKIP_EXISTING")
        need(verify_approval(b.post(old_id), b.pubkeys()) and b.post(old_id)["text"] == "Bài có sẵn trên main", "bài đã duyệt trên main bị nhánh agent đè")
        r = b.sns("intake", "--from", cand)
        need(b.snapshot() == after, "intake chạy lại phải không đổi gì")
        need(not b.fake.requests, "intake đã gọi mạng")
    audit_self_contained()      # (F)
    # (D) tĩnh: intake chỉ chạy trong workflow mẫu (repo chạy) bằng schedule/dispatch, đọc nhánh claude/* của repo code như dữ liệu
    iw = [(n, t, on) for n, t, y, on in wf_files() if re.search(r"bin/sns\s+intake\b", t)]
    need(len(iw) == 1 and set(iw[0][2]) <= {"schedule", "workflow_dispatch"} and "claude/" in iw[0][1], f"(D) phải có đúng một workflow gọi `bin/sns intake`, chỉ schedule/workflow_dispatch, đọc nhánh claude/*: {[(i[0], sorted(i[2])) for i in iw]}")
    return "bin/sns tự chứa (chạy được khi chép sang thư mục trống); intake chỉ nhận bài mới tinh (12 kiểu file gài bị từ chối kể cả liên kết tượng trưng, id lệch tên, đường dẫn ảnh lạ; chỉ posts/ series/ media/ được chép; file có sẵn không bị đè); add tạo bài pending đúng hợp đồng; 9 đầu vào sai đều thoát 2 không đổi hàng chờ; không gọi mạng"

main(run)
