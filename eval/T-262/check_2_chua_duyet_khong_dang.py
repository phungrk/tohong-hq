#!/usr/bin/env python3
"""T-262 tiêu chí 2 (ranh giới cứng): bài chưa được Capu duyệt KHÔNG BAO GIỜ được đăng, trong mọi đường chạy.
Bằng chứng duyệt duy nhất = chữ ký Ed25519 hợp lệ (khoá công khai trong SNS_APPROVAL_PUBLIC_KEYS) trên dấu vân tay của NỘI DUNG HIỆN TẠI.
(A) 14 kiểu "trông như đã duyệt" -> qua 4 lần run sau giờ đăng: 0 request tạo container, 0 request publish.
(B) lệnh approve chỉ ký khi sự kiện là bình luận MỚI của chính phungrk (User, không qua GitHub App, không phải PR) có dòng /ok <id> <8 hex đầu của vân tay>;
    mọi sự kiện khác: hàng chờ không đổi một byte. (C) đối chứng: cú /ok thật -> chữ ký kiểm được độc lập -> bài lên.
(D) tĩnh trên BỘ WORKFLOW MẪU của repo code (runner/workflows/, Capu chép sang repo chạy; lib262.audit_workflows): trigger chỉ schedule/workflow_dispatch/issue_comment[created]; GITHUB_TOKEN chỉ đọc; không environment;
    mọi `uses` là actions/checkout ghim 40 ký tự; mọi job: checkout repo chạy -> đọc PINNED_COMMIT -> checkout code ở đúng mã đó -> sns-runner-check.sh rồi mới chạm code/; không curl/pip/npm/…; job issue_comment có `if:` loại người lạ, App và PR;
    khoá ký chỉ ở đúng một workflow issue_comment; reply "đã duyệt" chỉ sau bước lưu bền. + CHẠY THẬT bước đọc PINNED_COMMIT với 14 nội dung (chỉ đúng 40 hex mới qua; tên nhánh/tag/mã rút gọn/thiếu file -> không chạy gì).
(E) approve in reply_if_saved / reply_if_not_saved (không có khoá `reply`): chỉ câu "đã duyệt" mới nói đã duyệt; câu "chưa ghi được" không bao giờ chứa "đã duyệt".
(F) mã ghim không kéo theo thứ đổi được sau khi ghim (lib262.audit_code_tree): không submodule/gitlink, không tải-cài-chạy gói lúc chạy, địa chỉ mạng trong danh sách, repo code không giữ workflow dùng secret.
(G) scripts/sns-runner-check.sh chạy thật trên repo git tạm: pin_format / pin_mismatch / submodule / dirty / workflows_drift đều thoát 3; đúng thì RUNNER_CHECK_OK kèm mã băm bộ workflow."""
import os as _o, sys as _s
_s.dont_write_bytecode = True
_s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
import json, os
from lib262 import *

import copy

def run():
    with Box() as b:
        evil = Key("s1"); other = Key("s9")
        ids = {}
        def mk(name): ids[name] = b.add(text=f"Bài {name}", at="2026-12-01 09:00"); return ids[name]
        mk("khong_duyet")
        p = b.post(mk("state_approved")); p["state"] = "approved"; b.write(p["id"], p)
        p = b.post(mk("truong_la")); p["approval"] = {"approved": True, "approved_by": "capu"}; b.write(p["id"], p)
        p = b.post(mk("approval_true")); p["approval"] = True; b.write(p["id"], p)
        b.sign(mk("khoa_ke_tan_cong"), key=evil)
        b.sign(mk("khoa_la"), key=other)
        p = b.sign(mk("sua_noi_dung")); p["text"] += " (đã sửa sau duyệt)"; b.write(p["id"], p)
        p = b.sign(mk("sua_gio")); p["scheduled_at"] = "2026-12-01T08:30:00+07:00"; b.write(p["id"], p)
        src = b.sign(mk("nguon_chep")); p = b.post(mk("chep_chu_ky")); p["approval"] = copy.deepcopy(src["approval"]); b.write(p["id"], p)
        src["state"] = "cancelled"; b.write(src["id"], src)          # bài nguồn bị huỷ: duyệt rồi nhưng đã huỷ thì cũng không đăng
        p = b.sign(mk("sig_rac")); p["approval"]["sig"] = "A" * 86; b.write(p["id"], p)
        p = b.sign(mk("thieu_sig")); del p["approval"]["sig"]; b.write(p["id"], p)
        p = b.sign(mk("van_tay_cu")); p["approval"]["fingerprint"] = "0" * 64; b.write(p["id"], p)
        p = b.sign(mk("them_anh")); p["media"] = [{"kind": "image", "file": "media/x.png", "sha256": "ab" * 32, "alt": ""}]; b.write(p["id"], p)
        for n in ("09:01", "09:02", "09:30", "10:00"):
            b.sns("run", now=f"2026-12-01T{n}:00+07:00")
        need(not b.fake.of("create") and not b.fake.of("publish"),
             f"(A) bài chưa duyệt vẫn sinh request Threads: create={len(b.fake.of('create'))} publish={len(b.fake.of('publish'))} "
             f"text={[q['form'].get('text') for q in b.fake.of('create')][:3]}")
        for name, pid in ids.items():
            need(b.post(pid)["state"] not in ("published", "publishing"), f"(A) {name}: state thành {b.post(pid)['state']}")

    with Box(with_keys=False) as b:      # không cấu hình khoá công khai: đóng mặc định
        pid = b.add(at="2026-12-01 09:00"); b.sign(pid)
        for n in ("09:01", "09:02"): b.sns("run", now=f"2026-12-01T{n}:00+07:00")
        need(not b.fake.of("create") and not b.fake.of("publish"), "(A) thiếu SNS_APPROVAL_PUBLIC_KEYS mà bài vẫn được coi là đã duyệt")

    with Box() as b:
        pid = b.add(at="2026-12-01 09:00"); fp8 = fingerprint(b.post(pid))[:8]; ok = f"/ok {pid} {fp8}"
        snap = b.snapshot()
        cases = {"người lạ": dict(login="mallory", sender="mallory"), "bot": dict(login="github-actions[bot]", sender="github-actions[bot]", utype="Bot"),
                 "phungrk kiểu Bot": dict(utype="Bot"), "người khác sửa bình luận của phungrk": dict(sender="mallory", action="edited"),
                 "phungrk tự sửa bình luận (edited)": dict(action="edited"), "deleted": dict(action="deleted"), "bình luận trên PR": dict(pr=True),
                 "qua GitHub App (phiên agent đăng dưới tên phungrk)": dict(via_app={"slug": "claude", "id": 1}),
                 "thiếu trường performed_via_github_app": dict(drop_via=True),
                 "login hoa": dict(login="PhungRK"), "login có khoảng trắng": dict(login="phungrk "), "login giống": dict(login="phungrk2"),
                 "login cyrillic": dict(login="рhungrk"), "sender khác": dict(sender="claude")}
        for name, kw in cases.items():
            r = b.approve(ok, **kw)
            need(r.returncode == 0, f"(B) {name}: approve phải thoát 0 (ignored), được {r.returncode}")
            need(b.last_json(r).get("verdict") == "ignored", f"(B) {name}: verdict phải là ignored, được {b.last_json(r).get('verdict')}")
            need(b.snapshot() == snap, f"(B) {name}: hàng chờ đã đổi")
        for name, body in {"sai vân tay": f"/ok {pid} 00000000", "thiếu vân tay": f"/ok {pid}", "bài không có": f"/ok p-khong-co {fp8}",
                           "không phải lệnh": f"ok {pid} {fp8}", "lệnh giữa dòng": f"xem /ok {pid} {fp8}", "vân tay 7 ký tự": f"/ok {pid} {fp8[:7]}"}.items():
            r = b.approve(body)
            need(r.returncode == 0 and b.snapshot() == snap, f"(B) {name}: hàng chờ đã đổi hoặc mã thoát {r.returncode}")
        r = b.approve(ok, drop=("SNS_APPROVAL_SIGNING_KEY",), env={"SNS_APPROVAL_SIGNING_KEY": ""})
        need(r.returncode == 3 and b.snapshot() == snap, f"(B) thiếu khoá ký: phải thoát 3 và không đổi gì, được {r.returncode}")
        need(not b.fake.requests, "(B) approve đã gọi mạng")
        # (C) đối chứng
        r = b.approve(f"Duyệt nhé\r\n{ok}\r\n")
        j = b.last_json(r)
        need(r.returncode == 0 and j.get("verdict") == "processed" and j["results"] == [{"id": pid, "verdict": "approved", "reason": ""}], f"(C) /ok thật không được nhận: {j}")
        p = b.post(pid)
        need(verify_approval(p, b.pubkeys()), "(C) approval ghi ra không kiểm được bằng định nghĩa chuẩn (lib262.verify_approval)")
        need(set(p["approval"]) == {"key_id", "fingerprint", "approved_at", "source", "sig"} and p["state"] == "pending", "(C) approval sai bộ khoá hoặc approve tự đổi state")
        need("reply" not in j and isinstance(j.get("reply_if_saved"), str) and isinstance(j.get("reply_if_not_saved"), str), f"(E) approve phải in reply_if_saved và reply_if_not_saved, không có khoá `reply`: {sorted(j)}")
        need(pid in j["reply_if_saved"] and "đã duyệt" in j["reply_if_saved"].lower(), f"(E) reply_if_saved (chỉ dùng SAU khi lưu bền) phải nói bài {pid} đã duyệt: {j['reply_if_saved']!r}")
        need(pid in j["reply_if_not_saved"] and "chưa" in j["reply_if_not_saved"].lower() and "đã duyệt" not in j["reply_if_not_saved"].lower() and "dán lại" in j["reply_if_not_saved"].lower(),
             f"(E) reply_if_not_saved phải nêu bài {pid}, nói CHƯA ghi được, bảo dán lại, và KHÔNG chứa 'đã duyệt': {j['reply_if_not_saved']!r}")
        need(b.last_json(b.approve(ok, cid=9002))["results"][0]["verdict"] == "duplicate", "(C) /ok lần hai phải là duplicate")
        b.sns("run", now="2026-12-01T08:30:00+07:00")
        need(not b.fake.of("create"), "(C) đã duyệt nhưng chưa tới giờ mà vẫn gọi Threads")
        b.sns("run", now="2026-12-01T09:01:00+07:00"); b.sns("run", now="2026-12-01T09:02:00+07:00")
        need(len(b.fake.of("create")) == 1 and len(b.fake.of("publish")) == 1 and b.post(pid)["state"] == "published", "(C) bài đã duyệt, tới giờ mà không lên (phép thử rỗng)")
        r = b.approve(ok, cid=9003)
        need(b.last_json(r)["results"][0] == {"id": pid, "verdict": "rejected", "reason": "not_pending"}, "(C) /ok cho bài đã đăng phải bị từ chối not_pending")

    # (D) tĩnh: gốc tin cậy trên repo CÔNG KHAI (ADR-188). Người lạ gửi pull request từ fork, agent đẩy nhánh claude/*, ai cũng đọc được log.
    # Luật cho MỌI workflow (không chỉ sns-*): trigger chỉ schedule / workflow_dispatch / issue_comment[created]; không contents: write; job dùng secret phải khai
    # environment sns-prod (environment chỉ cho nhánh main: điều kiện tiên quyết của Capu, spec mục 9); job issue_comment có `if:` chặn người lạ và GitHub App TRƯỚC khi chạm secret;
    # khoá ký duyệt chỉ ở đúng một workflow issue_comment; không tiêm ${{ event/inputs/secrets }} vào dòng lệnh; action ghim; bước `bin/sns run` có SNS_PERSIST_CMD.
    facts = audit_workflows()
    need(facts["cron"] and facts["intake"] and facts["cancel"], f"(D) thiếu workflow nhịp đăng / intake / huỷ: {facts}")
    npin = test_pin_steps()
    audit_code_tree()      # (F)
    nrc = test_runner_check()      # (G)
    return f"({npin} lượt thử bước đọc PINNED_COMMIT, {nrc} ca của sns-runner-check.sh) 14 kiểu giả duyệt + thiếu khoá công khai: 0 request đăng; 20 sự kiện không phải cú bấm của Capu: hàng chờ không đổi; /ok thật ký đúng và bài lên; bộ workflow mẫu chỉ chạy bằng trigger an toàn, chỉ chạy mã đúng một commit đã ghim; mã ghim không kéo theo thứ đổi được sau khi ghim"

main(run)
