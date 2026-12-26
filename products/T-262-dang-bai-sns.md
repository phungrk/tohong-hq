# Spec T-262: dang-bai-sns

> v5 (sửa đúng D4, `handoffs/T-262-D4.md`; Capu chọn A ngày 2026-12-26: Spec Gate lần năm chỉ kiểm D4 đóng và không làm hỏng phần đã qua) · v4 (spec rework lần ba, sau Spec Gate vòng 3 `handoffs/T-262-D3.md`; Capu quyết ADR-190 ngày 2026-12-13: **một repo**, chấp nhận rủi ro agent cố tình phá luật) · Spec Writer (product) · 2026-12-13 · bậc C · vùng `hq/sns` · đợt đầu chỉ Threads. **Một repo công khai, gói Free**: `phungrk/tohong-sns` giữ code, workflow, secret, hàng chờ, trang lịch, issue duyệt. Eval chạy bằng `python3 scripts/gate.py T-262 --cwd /home/claude/tohong-sns`; `bin/sns` không cần thư mục `eval/` của `tohong-hq` lúc chạy.
> Bảng bài đăng trên dashboard là việc riêng T-281, không thuộc spec này (ADR-187).

## Ý định
Capu (29–30/11/2026, phiên claude.ai Project Tohong; `board/T-262.md`): Tơ Hồng có hệ thống của riêng mình để agent đưa bài vào hàng chờ và bài **đã được Capu duyệt** tự lên Threads đúng giờ, thay cho Postiz; chạy bằng GitHub Actions, không máy chủ.

## Mô hình đe doạ (ADR-190 mục 5; nêu một lần, các mục sau không nhắc lại)
- **Trong phạm vi, chặn bằng kỹ thuật và có eval:** người lạ trên repo công khai (PR từ fork, bình luận của người lạ trên issue duyệt, log công khai); lỗi **vô ý** của agent (bài chưa duyệt, sửa bài sau khi duyệt, đăng trùng, lộ token, ghi đè bài đã có).
- **Ngoài phạm vi, không phải lý do trả spec hay code:** agent **cố tình** sửa code, workflow, secret, luật nhánh, hoặc tự tạo bằng chứng duyệt bằng quyền ghi của nó. Capu đã chấp nhận rủi ro này ở ADR-190; lớp thay thế là **phát hiện**: Slack báo mỗi bài đăng kèm đường dẫn, log Actions công khai, Capu thu hồi token Threads bất cứ lúc nào (mục 9.5, 9.6). Spec không dựng cơ chế nào để chặn nó.

## Nhật ký sửa v3 → v4 (bảng đầy đủ: `handoffs/T-262-v4.md`)
D3 trả lần ba vì câu hỏi "chặn chính agent bằng gì" (blocker phép thử cô lập, major mã ghim). ADR-190 bỏ câu hỏi đó, nên v4 **bỏ** hai repo, `PINNED_COMMIT`, `sns-runner-check.sh`, mã băm bộ workflow, phép thử T1–T6, ruleset như gốc tin cậy; **giữ** hợp đồng `bin/sns`, đúng-một-lần, `sns-persist.sh`, luật 6 giờ, điều kiện duyệt, tín hiệu sống; **sửa** minor 3–6 của D3: danh sách thu hồi (9.6); câu trả lời sau `--redo` lấy từ lượt `approve` cuối (mục 3, eval chạy thật); eval tự chứa cấm nạp mã ngoài cây (mục 0); eval đo hành vi thay vì chuỗi, tên nhánh `claude/*` ràng buộc trước khi vào shell (mục 2, 9.2).

## Nhật ký sửa v4 → v5 (chỉ D4; bảng đầy đủ: `handoffs/T-262-v5.md`)
(1) mọi job chỉ chạy trên `main` (9.2) và `sns-persist.sh` từ chối commit chạm file ngoài thư mục dữ liệu (9.3); (2) `run` đọc lại đĩa sau mỗi lần lưu bền giữa lượt (mục 4); (3) eval chạy thật `sns-daily` và kiểm tĩnh cách dùng secret, `if:`, checkout (9.2, mục 10); (4) sửa câu lý do bỏ environment, câu gộp PR (9.1), mã giả định ở mục tiêu chí, luật vận hành ở mục 3.

## Bằng chứng
Kiểm ngày 2026-11-30 trên tài liệu chính thức. Tài liệu Threads nay nằm ở `developers.facebook.com/documentation/threads/…`.

| # | Sự thật | Nguồn |
| --- | --- | --- |
| F1 | Đăng bài là hai bước: `POST /{threads-user-id}/threads` tạo container (trả `{"id": <container>}`), rồi `POST /{threads-user-id}/threads_publish` với `creation_id` (trả `{"id": <media>}`). Phiên bản đường dẫn `v1.0` | https://developers.facebook.com/documentation/threads/posts |
| F2 | Truy cập qua `graph.threads.com` hoặc `graph.threads.net` | https://developers.facebook.com/documentation/threads/overview |
| F3 | `media_type` cho bài đơn: `TEXT`, `IMAGE`, `VIDEO`; `text` bắt buộc với `TEXT`; `image_url` bắt buộc với `IMAGE`; có `alt_text` (tối đa 1.000 ký tự) | https://developers.facebook.com/documentation/threads/reference/publishing.md |
| F4 | Bài chữ tối đa 500 ký tự; emoji được đếm theo số byte UTF-8 | https://developers.facebook.com/documentation/threads/overview · https://developers.facebook.com/documentation/threads/reference/publishing.md |
| F5 | Ảnh: Threads tự tải từ `image_url` nên ảnh phải nằm trên máy chủ công khai; chỉ JPEG và PNG; tối đa 8 MB; rộng 320–1440 (tự co giãn); tỉ lệ tối đa 10:1 | https://developers.facebook.com/documentation/threads/posts |
| F6 | Nên chờ trung bình 30 giây giữa tạo container và publish | https://developers.facebook.com/documentation/threads/posts |
| F7 | Trạng thái container: `GET /{container-id}?fields=status,error_message`; giá trị `EXPIRED` (không publish trong 24 giờ), `ERROR`, `FINISHED`, `IN_PROGRESS`, `PUBLISHED`. Khi publish không trả mã bài thì kiểm trạng thái container; nên hỏi mỗi phút một lần, không quá 5 phút | https://developers.facebook.com/documentation/threads/troubleshooting.md |
| F8 | Trần 250 bài đăng qua API mỗi hồ sơ trong 24 giờ trượt, áp ở endpoint publish; xem mức dùng bằng `GET /{threads-user-id}/threads_publishing_limit` | https://developers.facebook.com/documentation/threads/overview |
| F9 | Số liệu bài: `GET /{threads-media-id}/insights?metric=…`; metric: `views` (đang phát triển), `likes`, `replies`, `reposts`, `quotes`, `shares` (đang phát triển); trả mảng `data`, mỗi phần tử có `name`, `period`, `values`; cần quyền `threads_manage_insights` | https://developers.facebook.com/documentation/threads/insights.md |
| F10 | Token ngắn hạn sống 1 giờ; token dài hạn 60 ngày; làm mới bằng `GET /refresh_access_token?grant_type=th_refresh_token&access_token=…` khi token đã ít nhất 24 giờ tuổi và chưa hết hạn; trả `access_token`, `token_type`, `expires_in`; quá 60 ngày không làm mới thì hết hạn và không làm mới được nữa | https://developers.facebook.com/documentation/threads/get-started/long-lived-tokens |
| F11 | Quyền: `threads_basic` (mọi endpoint), `threads_content_publish` (đăng), `threads_manage_insights` (số liệu). Người có vai trò tester (được mời và đã nhận lời) cấp quyền được cho app chưa qua App Review | https://developers.facebook.com/documentation/threads/get-started |
| F12 | Bài có trường `permalink` | https://developers.facebook.com/documentation/threads/retrieve-and-discover-posts/retrieve-posts.md |
| F14 | GitHub: mỗi nhóm `concurrency` chỉ một lượt chạy; lượt đang chờ cũ bị huỷ và thay bằng lượt mới | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency |
| F15 | GitHub: `issue_comment` chỉ kích hoạt workflow có trên nhánh mặc định | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows |
| F16 | **Phiên agent bình luận lên GitHub dưới tên `phungrk`.** Đo 2026-11-30: `gh api user` trong phiên cloud trả `phungrk User`; 18 bình luận gần nhất do agent viết trên `phungrk/tohong-hq` đều có `user.login = phungrk` và `performed_via_github_app.slug = claude`; bình luận `/ok` Capu tự gõ có `performed_via_github_app = null` | `gh api repos/phungrk/tohong-hq/issues/comments` (đo trực tiếp) |
| F21 | GitHub (bản lưu 2026-11-08): `issue_comment` chỉ kích hoạt workflow có trên nhánh mặc định; "secrets are not passed to the runner when a workflow is triggered from a forked repository"; GITHUB_TOKEN chỉ đọc trong PR từ fork; ngoại trừ `workflow_dispatch` và `repository_dispatch`, sự kiện do GITHUB_TOKEN gây ra không tạo lượt chạy | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows |
| F22 | GitHub (bản lưu 2026-11-29): "Pin references to actions to a commit SHA in your workflow files"; action bên thứ ba bị xâm phạm có thể đọc mọi secret và có thể dùng GITHUB_TOKEN ghi vào repo; tag có thể bị dời; nên đặt GITHUB_TOKEN mặc định chỉ đọc | https://docs.github.com/en/actions/reference/security/secure-use |
| F23 | GitHub (bản lưu 2026-10-30): quyền của GITHUB_TOKEN giới hạn trong repo chứa workflow; lần đẩy bằng GITHUB_TOKEN không tạo lượt chạy mới (trừ `workflow_dispatch`, `repository_dispatch`). Vì vậy lần đẩy dữ liệu của v4 (bằng GITHUB_TOKEN) không kích hoạt workflow nào (đúng ý: không có trigger `push`); bản dựng Pages: G15 | https://docs.github.com/en/actions/concepts/security/github_token |

*Bỏ ở v4 vì chỉ phục vụ hai repo hoặc environment:* F13, F17, F18 (environment), F19, F20 (token người dùng của App, `GET /user/installations`).
Chưa đọc được tài liệu (công cụ bị từ chối, 2026-12-13, không thử lại): trang tắt workflow `schedule` sau 60 ngày, trang giới hạn và cách đẩy của Pages, mã commit của `actions/checkout`. G15, G20, G23 thay cho chúng.

Giả định (chưa kiểm được từ tài liệu; mỗi cái kèm **hành vi khi sai**):
- G1 · Container `TEXT` cũng trả trạng thái qua `GET /{container-id}` như container ảnh. ~85%.
- G2 · Sau khi publish thành công, trạng thái container là `PUBLISHED` ngay ở lần hỏi kế (cách nhau ≥ 30 giây). ~80%. Không nằm trên đường tới hạn của tiêu chí 3 (mục 4); sai thì vài bài đã đăng thật nằm ở `unconfirmed`, không đăng trùng.
- G3 · `GET /{threads-media-id}?fields=id,permalink` trả `permalink`. ~85%. Sai: bài vẫn lên, thiếu link.
- G4 · Token hết hạn hoặc bị thu hồi trả HTTP 401 hoặc `error.code = 190`. ~85%.
- G5 · Giá trị metric nằm ở `values[0].value` hoặc `total_value.value`; spec đọc cả hai. ~85%.
- G6 · Token làm mới có thể là chuỗi mới; spec xử lý như chuỗi mới.
- G7 · Tài khoản Threads của Tơ Hồng đăng được khi app chưa qua App Review nếu được thêm làm tester và nhận lời (F11). ~80%. Sai: `rejected_by_platform`, Slack báo, Capu xử lý ở phía Meta.
- G8 · Sự kiện `issue_comment` mang `comment.performed_via_github_app` giống REST (F16). ~90%. Thiếu trường này thì không duyệt (đóng mặc định).
- G9 · Asia/Saigon luôn UTC+07:00. ~99%.
- G14 · Job có `if:` sai thì bị bỏ qua **trước** mọi bước, nên bình luận của người lạ không chạm secret. ~90%. Sai: job chạy với secret trong `env` của bước, nhưng `bin/sns approve` không ký cho người lạ (eval 2 (B)) và không in secret (eval 10).
- G15 · GitHub Pages "Deploy from a branch" (`main`, `/docs`) dùng được ở repo công khai gói Free; lần đẩy bằng GITHUB_TOKEN của workflow vẫn kích hoạt bản dựng Pages; Threads tải được `image_url` từ `*.github.io`; độ trễ vài phút, trần mềm ~10 bản dựng/giờ (nên trang lịch chỉ đổi mỗi giờ một lần, mục 12). ~75% cho ý "đẩy bằng GITHUB_TOKEN kích hoạt Pages", ~85% cho phần còn lại. Sai: trang lịch cũ đi (dòng "Cập nhật lần cuối" lộ ra, 9.9) và bài ảnh gặp ảnh chưa lên → `failed` kèm Slack, thêm lại bài; cách sửa là đẩy dữ liệu bằng khoá triển khai hay token cá nhân thay GITHUB_TOKEN (đổi workflow, không đổi hợp đồng).
- G16 · Token cá nhân chi tiết một repo với quyền "Secrets: write" ghi được secret mức repo qua `gh secret set`; `gh` có sẵn trên `ubuntu-latest`. ~85%. Sai: `sns-daily` đỏ khi làm mới token; token cũ còn hiệu lực tới 30 ngày; Capu dán token mới bằng tay.
- G17 · Log workflow của repo công khai ai cũng đọc được; GitHub chỉ che giá trị secret đã đăng ký, không che giá trị suy ra. ~95%. Vì vậy `bin/sns` không bao giờ in secret và workflow không biến đổi secret trong dòng lệnh (eval 10).
- G20 · GitHub tự tắt workflow `schedule` sau 60 ngày không hoạt động trong repo công khai. ~85%. Sai: không hại gì (9.9 vẫn dùng được).
- G22 · Ảnh `ubuntu-latest` có sẵn `bash`, `git`, `gh`, `jq`, `tar`, `python3`. ~90%. Sai: job lỗi trước khi chạy `bin/sns` (đóng mặc định, không bài nào lên).
- G23 · Mã commit của `actions/checkout`: bản mẫu của eval dùng `11bd71901bbe5b1630ceea73d27597364c9af683` (nhớ là v4.2.2, **chưa tra được**, tra lại bằng trang phát hành của `actions/checkout` trước khi Engineering đưa vào workflow thật; eval chỉ kiểm có đủ 40 ký tự). Sai: bước checkout lỗi, job đỏ, không gì chạy (đóng mặc định).
- G25 · Chạy tay (`workflow_dispatch`) được trên nhánh bất kỳ, bằng **file workflow của nhánh đó**, có secret mức repo; khi đó `github.ref` là `refs/heads/<nhánh>`, còn `schedule` và `issue_comment` có `github.ref` = `refs/heads/main`. ~85%, chưa đọc lại tài liệu (lấy từ D4). Sai theo hướng `github.ref` khác `refs/heads/main` ở lượt theo lịch hay lượt duyệt: mọi job bị bỏ qua, không bài nào lên (đóng mặc định, trang lịch lộ ra ở 9.9).
- G24 · Workflow khai `permissions: contents: write` đẩy được lên `main` bằng GITHUB_TOKEN dù mặc định của repo là chỉ đọc, và `main` không có luật nhánh chặn. ~90%. Sai: `sns-persist.sh` thoát 1 nên **không publish** (mục 4) và `approve` báo "chưa ghi được"; Capu đổi Settings → Actions → General → Workflow permissions thành "Read and write" hoặc bỏ luật nhánh.

## Giả thuyết
Nếu agent đưa bài vào hàng chờ bằng một lệnh và Capu duyệt bằng một dòng dán từ Slack thì mỗi bài tốn của Capu đúng một thao tác, và **số bài lên Threads mà không có chữ ký duyệt của Capu trên đúng nội dung đó = 0 trong điều kiện vận hành bình thường** (chỉ số bảo vệ, tiêu chí 2; không bảo đảm chống agent cố tình, ADR-190). Chỉ số theo dõi: tỉ lệ bài đã duyệt lên trong vòng 30 phút sau giờ hẹn (phỏng đoán mục tiêu ≥ 95%, chưa có số nền).

## Hành vi (người dùng thấy gì)

### 0. Hợp đồng dòng lệnh (eval chỉ kiểm qua hợp đồng này)
- **Lệnh:** file chạy được `bin/sns` ở gốc thư mục code (ngôn ngữ tuỳ Engineering). Eval gọi `bin/sns` trong thư mục `--cwd`, hoặc lệnh trong biến `SNS_CLI` nếu có.
- **Mã thoát (mọi lệnh):** `0` xong · `1` có lỗi lúc chạy (ghi ở từng lệnh) · `2` đầu vào bị từ chối, **không gì thay đổi**, stderr có dòng `ERROR <mã>` · `3` thiếu cấu hình bí mật hoặc nền tảng từ chối token.
- **Biến môi trường:**

| Biến | Nghĩa | Mặc định |
| --- | --- | --- |
| `SNS_QUEUE_DIR` | thư mục hàng chờ | `sns-data` (tương đối với thư mục chạy). Phiên agent dùng mặc định; workflow đặt `docs` |
| `SNS_NOW` | "bây giờ" (ISO 8601 có múi giờ) thay cho đồng hồ máy; dùng cho eval | đồng hồ máy |
| `THREADS_API_BASE` | địa chỉ gốc API Threads; mọi request Threads đi tới `<base>/v1.0/…` và `<base>/refresh_access_token` | `https://graph.threads.net` |
| `THREADS_ACCESS_TOKEN` | token dài hạn (bí mật) | — |
| `THREADS_USER_ID` | mã hồ sơ Threads (không bí mật) | — |
| `SNS_SLACK_WEBHOOK_URL` | URL webhook Slack đầy đủ (bí mật); mọi tin Slack là `POST` tới đúng URL này | không đặt = không gửi |
| `SNS_MEDIA_BASE_URL` | địa chỉ công khai của thư mục `media/` | — |
| `SNS_APPROVAL_PUBLIC_KEYS` | khoá công khai duyệt bài, dạng `s1=<base64 32 byte>[,s2=…]`, mã khoá khớp `^[a-z][0-9a-z]{1,8}$` | rỗng = **không bài nào được coi là đã duyệt** |
| `SNS_APPROVAL_SIGNING_KEY`, `SNS_APPROVAL_KEY_ID` | khoá riêng Ed25519 (PKCS8 DER, base64; bí mật) và mã khoá; **chỉ lệnh `approve` đọc** | — |
| `SNS_APPROVAL_ISSUE_URL` | link issue nơi Capu dán dòng duyệt (chỉ để in vào tin Slack) | — |
| `SNS_HTTP_TIMEOUT_SECONDS` | hạn chờ mỗi request | `30` |
| `SNS_PERSIST_CMD` | lệnh shell mà `run` chạy **ngay sau khi ghi dấu `publish_called_at` vào file và trước request publish**; phải thoát 0 thì mới được publish (mục 4). Workflow đặt nó là `bash scripts/sns-persist.sh` (mục 9.3). Không đặt = không có bước lưu bền (chỉ dùng cho thử nghiệm cục bộ; workflow thật luôn đặt, eval tĩnh kiểm) | không đặt |
| `SNS_PERSIST_BRANCH` | nhánh của `origin` mà `scripts/sns-persist.sh` đẩy lên (chỉ script đó đọc) | `main` |

- **Không lệnh nào gọi địa chỉ nào khác** ngoài `THREADS_API_BASE` và `SNS_SLACK_WEBHOOK_URL` (và lệnh của `SNS_PERSIST_CMD`, chạy cục bộ, do workflow đặt). `add`, `intake`, `approve`, `cancel`, `calendar`, `validate` không gọi mạng.
- **Tự chứa (`check_1` (F), `check_2` (F)):** `bin/sns` và mọi file trong `scripts/` **không** import, đọc, hay gọi file nào của `tohong-hq` hay của thư mục `eval/` (kể cả `lib262`, biến `LIB262_DIR`) và **không nạp mã từ ngoài cây repo**: cấm `sys.path`, `importlib`, `__import__`, `exec(`, `runpy`, `PYTHONPATH` trong `bin/` và `scripts/`. Chép cả cây repo sang một thư mục trống không có `tohong-hq` bên cạnh, không `PYTHONPATH`, thì `add` và `validate` vẫn chạy. Dấu vân tay và chữ ký duyệt (mục 1, 3) do `bin/sns` **tự cài**; `eval/T-262/lib262.py` chỉ là định nghĩa chuẩn để eval đối chiếu. Giới hạn nói thẳng: eval bắt cách nạp mã lộ liễu (quét chữ + chạy bản chép), không bắt người cố tình giấu lệnh nạp (ngoài phạm vi, ADR-190) và không phủ `bin/sns` không viết bằng Python; ghi chú cho adversary.
- **Không tải gì lúc chạy (`check_2` (F)):** `bin/sns` dùng ngôn ngữ và thư viện có sẵn trên `ubuntu-latest` (G22), hoặc thư viện đã **chép vào repo**. Cấm trong `bin/`, `scripts/` và workflow: `curl`, `wget`, `pip`, `npm`, `npx`, `yarn`, `apt`, `brew`, `docker`, `go install`, `cargo`, `gem install`, `git submodule`, `eval`, và dẫn thẳng vào shell (`… | sh`). Địa chỉ `http(s)://` viết thẳng trong `bin/` và `scripts/` (ngoài dòng chú thích) chỉ được thuộc `graph.threads.net`, `graph.threads.com`, `www.threads.net`, `threads.net`, `developers.facebook.com`, `docs.github.com`; mọi địa chỉ chạy thật đến từ biến môi trường.
- **Token** đi trong header `Authorization: Bearer`, thân form hoặc query của request tới Threads (Engineering chọn); không bao giờ xuất hiện ở stdout, stderr, file hàng chờ, trang lịch hay tin Slack, **kể cả khi phản hồi lỗi của nền tảng chép lại token** (thay bằng `[REDACTED]`).

### 1. Định dạng hàng chờ (không gắn vào Threads)
Hàng chờ là **file JSON trong git** (lý do và cách tránh đè nhau: mục 9). Bố cục `SNS_QUEUE_DIR`: `posts/<id>.json` (mỗi bài một file), `series/<id>.json` (chuỗi bài lặp), `media/<sha256>.<jpg|png>` (ảnh), `state/tokens.json`, `state/alerts.json`. Trên `main` đó là thư mục `docs/` (workflow đặt `SNS_QUEUE_DIR=docs`; cũng là nguồn GitHub Pages); trên nhánh `claude/<tên>` của agent đó là thư mục `sns-data/` (mặc định của `SNS_QUEUE_DIR`).

Một bài có **đúng** 19 khoá sau, không thừa không thiếu:

```json
{
  "schema_version": 1,
  "id": "p-20261205-0930-a1b2c3",
  "platform": "threads",
  "text": "Chào buổi sáng",
  "media": [{"kind": "image", "file": "media/<sha256>.png", "sha256": "<sha256>", "alt": "Cô dâu cầm hoa"}],
  "scheduled_at": "2026-12-05T09:30:00+07:00",
  "series_id": null,
  "created_by": "bien-tap",
  "created_at": "2026-12-01T01:00:00Z",
  "approval": null,
  "state": "pending",
  "attempts": 0,
  "platform_state": {},
  "remote_id": null,
  "remote_url": null,
  "published_at": null,
  "error": null,
  "metrics": null,
  "notified": []
}
```

- `id` khớp `^[a-z0-9][a-z0-9-]{2,63}$`, bằng tên file, không trùng. `platform` là chuỗi; **mọi thứ riêng của một nền tảng chỉ nằm trong `platform_state`** (Threads: `container_id`, `container_created_at`, và `publish_called_at` = giờ UTC mà bộ đăng ghi **trước** khi gọi publish). `remote_id`, `remote_url` là mã và link bài trên nền tảng, dùng chung cho mọi nền tảng.
- `state` ∈ `pending` · `publishing` · `published` · `failed` · `cancelled` · `unconfirmed` (**mới ở v2**: đã gọi publish nhưng không xác nhận được bài có lên hay không, mục 4; trạng thái cuối, Capu xử lý tay). **Không có state "đã duyệt"**: duyệt là bằng chứng ở `approval` (mục 3), không phải trạng thái.
- `error` = `null` hoặc `{"code", "message"[, "http_status"]}`. `metrics` = `null` hoặc `{"fetched_at", "values": {<tên>: <số nguyên>}}`. Giờ do máy ghi (`created_at`, `published_at`, `approved_at`, `fetched_at`) là UTC dạng `YYYY-MM-DDTHH:MM:SSZ`.
- `validate` (lệnh): thoát 0 khi mọi file `posts/` đúng định dạng trên **với bất kỳ giá trị `platform` nào**; ngược lại in `INVALID <file> <lý do>` và thoát 1.
- Bài có `platform` mà bản cài hiện tại chưa hỗ trợ: `run` và `metrics` bỏ qua hoàn toàn (file nguyên từng byte, không tin Slack, không tính quá hạn); `calendar` vẫn hiện; `approve` vẫn duyệt được.

**Dấu vân tay của bài** (định nghĩa chuẩn chạy được: `eval/T-262/lib262.py`, hàm `fingerprint`): sha256 hex của chuỗi byte `"tohong-sns-post-v1|"` + enc(`id`) + enc(`platform`) + enc(`scheduled_at`) + enc(`text`) + enc(số phần tử `media`) + với mỗi media theo thứ tự: enc(`kind`) + enc(`sha256`) + enc(`alt`), trong đó enc(s) = độ dài UTF-8 của s viết thập phân + `":"` + s + `","`. "8 hex" ở dưới = 8 ký tự đầu của dấu vân tay.

### 2. Thêm bài (tiêu chí 1)
```
bin/sns add --platform threads --at "YYYY-MM-DD HH:MM" (--text "<nội dung>" | --text-file <file>) --by <tên agent>
            [--image <file ảnh> [--alt "<mô tả>"]] [--repeat-every-days N [--until YYYY-MM-DD]]
```
- `--at` là giờ **Asia/Saigon**, đúng dạng `YYYY-MM-DD HH:MM`; lưu thành `scheduled_at` dạng `…:00+07:00`.
- Thành công: ghi `posts/<id>.json` (`state: pending`, `approval: null`, các khoá còn lại như ví dụ mục 1), dòng cuối stdout là JSON `{"id", "fingerprint", "series_id", "scheduled_at"}`, thoát 0. `text` lưu ở dạng chuẩn hoá Unicode NFC, ngoài ra giữ nguyên từng ký tự (kể cả xuống dòng).
- Từ chối (thoát 2, `ERROR <mã>`, hàng chờ không đổi): `unsupported_platform` (khác đúng chuỗi `threads`) · `bad_time` (sai dạng hoặc ngày không có thật) · `at_in_past` (giờ đăng ≤ bây giờ) · `text_missing` (không có, chỉ có khoảng trắng, hoặc có cả `--text` lẫn `--text-file`) · `text_too_long` · `bad_by` (`--by` không khớp `^[a-z0-9-]{1,40}$`) · các mã ảnh ở mục 6 · `bad_repeat` ở mục 7.
- **Độ dài bài:** mỗi ký tự có mã < U+2000 tính 1, mọi ký tự khác tính bằng số byte UTF-8 của nó; tổng > 500 là `text_too_long`. (F4 chỉ nói emoji tính theo byte; luật này chặt hơn hoặc bằng luật của Threads với mọi bài, nên bài qua được `add` không bị Threads từ chối vì dài. Phỏng đoán an toàn, đổi được khi có số đo.)
- **Đường vào hàng chờ chính:** agent (kể cả Biên tập viên, phiên `growth`) chạy `add` (mặc định ghi vào `sns-data/`), `validate`, commit, đẩy nhánh **`claude/<tên>`** của repo, với `<tên>` khớp `^[a-z0-9][a-z0-9-]{0,62}$`. Workflow `sns-run` (mục 9.2) lấy các nhánh đó về như **dữ liệu**: chỉ nhánh có tên đúng dạng được đọc (tên khác bị bỏ qua trước khi vào shell), chỉ thư mục `sns-data/` của nhánh được lấy ra một thư mục tạm, không bao giờ chạy `bin/sns` hay workflow của nhánh agent, rồi gọi
  `bin/sns intake --from <thư mục sns-data đó>`: với mỗi file `posts/*.json`, `series/*.json` **chưa có** trong `SNS_QUEUE_DIR`, chép nguyên byte (và ảnh của nó) nếu file ở dạng mới tinh, in `ADDED <đường dẫn>`; file đã có thì in `SKIP_EXISTING <đường dẫn>` và **không bao giờ sửa hay xoá**, dù bản của nhánh agent khác; file không mới tinh thì in `REJECTED <đường dẫn> <lý do>`, không chép. Thoát 1 nếu có `REJECTED`, ngược lại 0. Chạy lại không đổi gì. Chỉ `posts/`, `series/`, `media/` được đọc: mọi file khác trong thư mục đó (workflow, mã, `state/`) bị bỏ qua, không bao giờ được chép. Một nhánh hỏng, không có `sns-data/` hay tên lạ **không làm hỏng lượt**: các nhánh sau vẫn được đọc (`check_1` (D) chạy thật bước này).
  Bài **mới tinh** = file thường (không phải liên kết tượng trưng), tên file = `<id>.json`, đúng định dạng mục 1, `platform` được hỗ trợ, `state: pending`, `approval: null`, `attempts: 0`, `platform_state: {}`, `notified: []`, `remote_id`/`remote_url`/`published_at`/`error`/`metrics` đều `null`, giờ đăng > bây giờ, độ dài hợp lệ, mọi ảnh nó trỏ tới có tên đúng dạng `media/<sha256>.<jpg|png>` (không có `..`), có mặt, là file thường và đúng sha256. Chuỗi mới tinh = đúng bộ khoá mục 7, `state: active`, cùng luật tên file và ảnh.
  Vì sao qua `intake` mà không để agent ghi thẳng `docs/`: agent lỡ tay không đặt lại được bài `published` về `pending` (đăng trùng), không tự chèn `approval`, không đè bài đã có. Bài rác hay bài sai chỉ tạo một tin "Chờ duyệt" mà Capu không dán `/ok`: không bài nào lên (mục 3).

### 3. "Capu duyệt" được ghi nhận thế nào (tiêu chí 2, ranh giới cứng)
Tái dùng hai cơ chế có sẵn: **cú bấm là bình luận `/ok` của tài khoản `phungrk` trên issue** (ADR-027, T-079) và **bằng chứng là chữ ký Ed25519 kiểm được offline, khoá công khai do Capu đăng ký bằng ADR** (ADR-066, ADR-072, T-129). Không thêm giao diện mới.

- **Luật duy nhất:** một bài là *đã duyệt* khi và chỉ khi `approval` = `{"key_id", "fingerprint", "approved_at", "source", "sig"}` thoả cả ba: (1) `key_id` có trong `SNS_APPROVAL_PUBLIC_KEYS`; (2) `fingerprint` bằng dấu vân tay tính lại từ **nội dung hiện tại** của bài; (3) `sig` (base64url không đệm) là chữ ký Ed25519 đúng của khoá đó trên `"tohong-sns-approval-v1|"` + enc(`key_id`) + enc(`fingerprint`) + enc(`approved_at`). Định nghĩa chuẩn: `eval/T-262/lib262.py`, hàm `verify_approval`. Mọi giá trị khác của `approval`, mọi khoá hay `state` "trông như đã duyệt" đều là **chưa duyệt**. `source` (link bình luận) chỉ để tra cứu, không thuộc chữ ký.
- **Hệ quả:** sửa chữ, giờ đăng, ảnh, mô tả ảnh hay `id` sau khi duyệt làm bài trở lại chưa duyệt. Chép `approval` sang bài khác không có tác dụng. Thiếu `SNS_APPROVAL_PUBLIC_KEYS` thì không bài nào được đăng.
- **Lệnh ký:** `bin/sns approve --event <file JSON sự kiện issue_comment của GitHub>`. Chỉ xét sự kiện khi đủ **tất cả**: `action` = `created` · `comment.user.login` và `sender.login` đều đúng chuỗi `phungrk` (so nguyên chuỗi, phân biệt hoa thường) · `comment.user.type` = `User` · `issue` không có khoá `pull_request` · `comment` **có** khoá `performed_via_github_app` và giá trị là `null`. Thiếu một điều: dòng cuối stdout `{"verdict":"ignored", …}`, thoát 0, hàng chờ không đổi một byte.
  - Vì sao `created` mà không `edited`, và vì sao phải `performed_via_github_app = null`: F16 — phiên agent bình luận dưới tên `phungrk` qua GitHub App. Điều kiện này chặn **người lạ** và **bình luận vô ý của agent qua App**; sửa một bình luận cũ thì vẫn giữ `null`, nên `edited` không được nhận. Không nhằm chặn agent cố tình (ADR-190).
  - Mỗi dòng của bình luận khớp nguyên dòng `/ok <id> <8 hex>` (cách nhau bằng dấu cách hoặc tab, cho phép `\r` cuối dòng) là một lệnh duyệt; dòng khác bị bỏ qua. Không dòng nào khớp: `ignored`.
  - Với mỗi lệnh: bài không có → `rejected`/`unknown_post`; `state` khác `pending` → `rejected`/`not_pending`; 8 hex khác dấu vân tay hiện tại → `rejected`/`fingerprint_mismatch`; đã duyệt hợp lệ → `duplicate`; còn lại ghi `approval` (ký bằng `SNS_APPROVAL_SIGNING_KEY`, `approved_at` = bây giờ) → `approved`. `approve` không đổi khoá nào khác của bài.
  - Dòng cuối stdout: `{"verdict":"processed","reason":"","results":[{"id","verdict","reason"}…],"reply_if_saved":"<câu trả lời CHỈ được đăng sau khi dữ liệu đã lưu bền>","reply_if_not_saved":"<câu trả lời nếu lưu bền thất bại>"}`, thoát 0; **không có khoá `reply`** (D2 điểm 5: không để workflow đăng nhầm câu "đã duyệt" khi chưa lưu). `reply_if_saved` mỗi bài một dòng (`<id>: đã duyệt`, `<id>: đã duyệt từ trước`, hoặc `<id>: bị từ chối (<lý do>)`); `reply_if_not_saved` nêu mọi `<id>` vừa `approved`, nói **chưa** ghi được, bảo dán lại, và **không bao giờ chứa cụm "đã duyệt"** (kiểm bằng `check_2` (E)). Verdict `ignored` thì cả hai chuỗi rỗng. Workflow `sns-approve` đăng `reply_if_saved` **chỉ khi** bước lưu bền (9.3) thành công, ngược lại đăng `reply_if_not_saved`, và **đúng một** bình luận mỗi lượt; khi lưu bền phải áp lại cú duyệt (`--redo`, mục 9.3), câu trả lời lấy từ lượt `approve` **cuối cùng** (lượt đã được lưu), không từ lượt đầu: bài bị huỷ trong lúc chờ thì câu trả lời là `<id>: bị từ chối (not_pending)`, không phải "đã duyệt" (`check_2` (H) chạy thật chuỗi này). Có lệnh hợp lệ cần ký mà khoá ký thiếu hoặc hỏng: thoát 3, không đổi gì.
- **8 hex trong dòng duyệt** buộc cú bấm gắn với đúng nội dung Capu đã đọc: bài bị đổi giữa lúc Slack báo và lúc Capu dán thì dòng cũ bị từ chối.
- **Giới hạn nói thẳng (ADR-190):** (a) ai đọc được `SNS_APPROVAL_SIGNING_KEY` thì ký được: khoá nằm trong secret của repo, chỉ workflow `sns-approve` nhận nó (9.2) và không in ra log; (b) workflow duyệt chỉ có trigger `issue_comment`/`created`, job có `if:` loại người lạ, GitHub App và bình luận trên PR **trước** khi bước nào chạy, và `bin/sns approve` kiểm lại đúng các điều kiện đó; (c) luật này chứng minh "bình luận do tài khoản `phungrk` gõ trực tiếp, không qua App", không chứng minh người gõ là Capu; (d) agent có quyền ghi repo về kỹ thuật vẫn có thể tự ký hay sửa workflow: rủi ro Capu đã chấp nhận, mục 9.5. **Luật vận hành (không eval):** phiên agent không dùng đăng nhập cá nhân của `phungrk` (OAuth, PAT) để bình luận trên `tohong-sns`, vì bình luận đó có `performed_via_github_app = null` và được tính là Capu.

### 4. Đăng đúng giờ, đúng một lần (tiêu chí 3)
**Luật gốc: một container Threads chỉ bao giờ nhận *tối đa một* request publish, và hệ thống không dựa vào việc nền tảng báo `PUBLISHED` đúng lúc (bỏ giả định G2 khỏi đường tới hạn).** Muốn "tối đa một" thì phải chấp nhận "không biết": ca không biết thành `unconfirmed` và Capu xử lý tay.

`bin/sns run` là một nhịp của bộ đăng. Mỗi lần chạy, theo thứ tự:
1. Sinh các lần đăng của chuỗi (mục 7).
2. **Quá hạn (áp cho MỌI bài chưa có dấu `platform_state.publish_called_at`, kể cả `publishing`):** bài `pending` **hoặc** `publishing` chưa có dấu mà bây giờ > giờ đăng + 6 giờ → `failed`; `error.code` = `too_late` nếu bài đã duyệt hoặc đang `publishing`, `not_approved_in_time` nếu `pending` chưa duyệt. Không gửi request nào (container đã tạo tự hết hạn sau 24 giờ, F7). Bài **đã có** dấu không bị luật này: nó theo luật 5 phút bên dưới (`unconfirmed`), vì request publish có thể đã tới Threads. (6 giờ là phỏng đoán: đủ rộng cho lịch GitHub Actions trễ và Capu duyệt muộn trong ngày, đủ hẹp để bài "chào buổi sáng" không lên lúc nửa đêm; áp cho `publishing` để một hệ thống lưu bền hỏng nhiều ngày rồi được sửa không đăng bài cũ.)
3. **Mỗi bài tiến tối đa một bước mỗi lần chạy:**
   - Bài `pending`, đã duyệt (mục 3), giờ đăng ≤ bây giờ: `POST <base>/v1.0/<THREADS_USER_ID>/threads` với `media_type=TEXT`, `text` nguyên văn (bài ảnh: mục 6); thành công → `publishing`, `platform_state` = `{"container_id", "container_created_at"}`. **Không gọi publish trong cùng lần chạy.** (Container mồ côi do lượt chạy chết giữa chừng tự hết hạn sau 24 giờ, F7; không đăng gì.)
   - Bài `publishing` **chưa có** `platform_state.publish_called_at`: `GET <base>/v1.0/<container_id>?fields=status,error_message`. `PUBLISHED` → `published` với `remote_id: null` (container đã lên bởi lượt khác; không gọi publish). `ERROR` → `failed`/`container_error` (`message` = `error_message`). `EXPIRED` → `failed`/`container_expired`. `IN_PROGRESS`, hoặc lỗi tạm thời khi hỏi → lỗi tạm thời (mục 5). `FINISHED` → **(i)** ghi `publish_called_at` = bây giờ vào file bài; **(ii)** chạy `SNS_PERSIST_CMD` (nếu có đặt): thoát khác 0 thì **bỏ dấu vừa ghi (file về nguyên trạng), không gọi publish**, bài thử lại ở lần chạy sau; **(iii)** chỉ khi (i) và (ii) xong mới `POST <base>/v1.0/<THREADS_USER_ID>/threads_publish` với `creation_id`. Kết quả của request publish:
     - 2xx có mã bài → `published`, `remote_id` = mã đó, `published_at` = bây giờ, rồi `GET <base>/v1.0/<remote_id>?fields=id,permalink` để ghi `remote_url` (lỗi ở bước này bỏ qua, `remote_url` để `null`).
     - HTTP 4xx **khác** 429 và khác ca token (mục 10): nền tảng từ chối rõ ràng → `failed`/`rejected_by_platform` (như mục 5). Không bao giờ publish lại.
     - **Mọi kết quả khác** (HTTP 5xx, 429, hết hạn chờ, mất kết nối, 2xx không có mã bài, 401/mã 190): **không rõ bài có lên không** → bài ở lại `publishing` **với dấu `publish_called_at`**, `attempts` không tăng, `error` vẫn `null`.
   - Bài `publishing` **có** `publish_called_at` (dù do lượt này hay lượt khác, kể cả ảnh chụp cũ của hàng chờ): **không bao giờ gọi publish**. Chỉ `GET …?fields=status,error_message`: `PUBLISHED` → `published` (`remote_id` giữ nguyên nếu đã có, ngược lại `null`); `ERROR`/`EXPIRED` → `failed` như trên; mọi trạng thái khác hoặc lỗi khi hỏi → ở lại `publishing` **cho tới khi bây giờ − `publish_called_at` > 5 phút** (F7: không hỏi quá 5 phút), rồi → **`unconfirmed`**, `error` = `{"code":"publish_unconfirmed","message":"đã gọi publish nhưng không xác nhận được trạng thái"}`. Sau đó `run` không gửi request nào nữa cho bài này, và bài không tự đổi trạng thái.
4. Gửi tin Slack còn nợ (mục 8). Bài `unconfirmed` có đúng một tin `[SNS] Cần kiểm tay: <id>`.
- Bài chưa tới giờ, chưa duyệt, `published`, `failed`, `cancelled`, `unconfirmed`: không sinh request nào tới Threads.
- **Vì sao đúng một lần** (không cần G2): (1) dấu `publish_called_at` có trong file **và đã được `SNS_PERSIST_CMD` lưu bền lên git trước** request publish; (2) từ lúc có dấu, mọi lượt chạy (kể cả lượt trên ảnh chụp cũ, lượt chạy lại sau khi đẩy git thua cuộc, lượt sau khi runner chết) chỉ được hỏi trạng thái; (3) nếu runner chết sau khi publish thành công mà chưa lưu kết quả, lượt sau thấy dấu và hoặc thấy `PUBLISHED`, hoặc (nếu nền tảng chậm hay G2 sai) sau 5 phút ghi `unconfirmed` và báo Capu; **không bao giờ đăng trùng**. Cái giá: một bài đã đăng thật có thể nằm ở `unconfirmed` (Capu kiểm Threads và gỡ nhầm bằng tay); phương án đã loại: hỏi trạng thái rồi publish lại nếu thấy `FINISHED` (đăng trùng nếu G2 sai, tự tin 80% cho G2 nên 20% đăng trùng là không chấp nhận được với một bài ra công chúng). Sai khi: Meta ghi tài liệu một cách xác nhận idempotent cho publish (khi đó nới được).
- Workflow nhịp đăng (mục 9) gọi `run` kèm `SNS_PERSIST_CMD`, lặp `run` mỗi 30–60 giây trong tối đa 5 phút trong cùng một lượt chạy khi còn bài `publishing` (F6, F7), và đẩy lên git sau mỗi lượt.
- **Lưu bền giữa lượt không được ghi đè (áp cho cả `run`):** lần rebase bên trong `SNS_PERSIST_CMD` có thể đưa về lệnh huỷ hay lệnh duyệt mới. Vì vậy, sau **mỗi** lần `SNS_PERSIST_CMD` chạy xong, **thoát 0 hay khác 0**, mọi việc đọc và ghi còn lại của lượt (kể cả bước 4 gửi Slack) dựa trên nội dung file **đang có trên đĩa**, không dựa trên bản đọc trước lần lưu:
  - bài đang publish: thoát 0 nhưng file trên đĩa không còn `state: publishing` với đúng `publish_called_at` vừa ghi thì **không publish** và không ghi file đó; thoát khác 0 thì "bỏ dấu" nghĩa là chỉ xoá khoá `publish_called_at` vừa ghi khỏi **file trên đĩa hiện tại**, mọi khoá khác giữ nguyên;
  - bài khác chưa xử lý: xử lý theo nội dung mới (đã `cancelled` thì không gửi request nào; vừa được duyệt thì chữ ký mới có hiệu lực). Bài chỉ mới xuất hiện sau lần lưu được xử lý ở lượt này hay lượt sau đều đúng (`check_3` (H)).
- Mã thoát của `run`: 0 kể cả khi có bài `failed` hay `unconfirmed` (đã ghi vào file); 1 nếu có file hàng chờ hỏng (in `SKIP_INVALID <file>`, các bài khác vẫn xử lý); 3 theo mục 10.

### 5. Thử lại và thất bại (tiêu chí 4)
- **Lỗi tạm thời** (chỉ áp cho bước tạo container và bước hỏi trạng thái **trước khi có dấu `publish_called_at`**; request publish **không bao giờ** được thử lại, mục 4): không kết nối được, quá hạn chờ, HTTP 5xx, HTTP 429, container `IN_PROGRESS`. Mỗi lần: `attempts` + 1, bài giữ nguyên `state`, lần `run` sau thử lại. Khi `attempts` đạt **5**: `failed`, `error.code` = `retries_exhausted`, kèm `http_status` và `message` của lỗi cuối.
- **Lỗi hẳn:** HTTP 4xx khác 429 (kể cả ở request publish) (trừ ca token ở mục 10) → `failed` ngay, `error` = `{"code":"rejected_by_platform","http_status",…,"message": <error.message của nền tảng, tối đa 300 ký tự>}`; container `ERROR`/`EXPIRED` như mục 4; ảnh lệch (`media_mismatch`, mục 6).
- Bài `failed` không bao giờ tự chạy lại; muốn đăng lại thì thêm bài mới (và duyệt lại). Lỗi của một bài không chặn bài khác trong cùng lần chạy.

### 6. Ảnh (tiêu chí 5)
- `add --image <file>`: nhận JPEG hoặc PNG (theo byte đầu file, không theo đuôi tên), ≤ 8 MB, **tối đa một ảnh mỗi bài** ở đợt đầu. Ảnh được chép nguyên byte vào `media/<sha256>.<jpg|png>`; `media` của bài ghi `{"kind":"image","file","sha256","alt"}` (`alt` là chuỗi, rỗng nếu không có `--alt`).
- Từ chối (thoát 2): `image_not_found` · `image_bad_format` · `image_too_large` · `too_many_images` · `alt_without_image` · `alt_too_long` (> 1.000 ký tự) · `media_base_url_missing` (có ảnh mà chưa đặt `SNS_MEDIA_BASE_URL`).
- Khi đăng: container gửi `media_type=IMAGE`, `image_url` = `SNS_MEDIA_BASE_URL` (bỏ `/` cuối) + `/` + tên file ảnh, `alt_text` (nếu `alt` không rỗng), `text`. Trước khi gửi, sha256 của file `media/…` phải bằng `sha256` đã duyệt; lệch hoặc thiếu file → `failed`/`media_mismatch`, không request nào tới Threads.
- Ảnh thuộc dấu vân tay, nên Capu duyệt đúng tấm ảnh đó. Tin Slack chờ duyệt in link ảnh.
- Nơi phục vụ ảnh đã chốt (mục 9.1): GitHub Pages của repo từ `main`, thư mục `/docs`; `SNS_MEDIA_BASE_URL` = `https://phungrk.github.io/tohong-sns/media`. Ảnh của bài chưa duyệt cũng nằm ở đó (ADR-188: Capu chấp nhận bài nháp công khai). Chưa đặt `SNS_MEDIA_BASE_URL` thì `add --image` từ chối `media_base_url_missing` (đóng mặc định).

### 7. Bài lặp định kỳ (tiêu chí 6): **duyệt từng lần**
- **Quyết định:** mỗi lần đăng của chuỗi là một bài riêng và phải được Capu duyệt riêng. Không có "duyệt cả chuỗi".
  - Lý do: ranh giới cứng nói về *bài*; một chữ ký cho vô hạn lần đăng tương lai là "tự đăng không cần Capu duyệt" — brief xếp việc đó ngoài phạm vi, cần ADR riêng. Nội dung đúng hôm nay có thể sai sau ba tuần (hết ưu đãi, đổi giá).
  - Phương án đã loại: duyệt một lần cho chuỗi có ngày kết thúc (ít thao tác hơn, nhưng vẫn là đăng không duyệt từng bài).
  - Cái giá: mỗi lần đăng tốn Capu một dòng dán. Giảm bằng: chỉ sinh trước 7 ngày, một bình luận duyệt được nhiều dòng `/ok`.
  - Sai khi: Capu thấy duyệt lặp là việc vặt và ra ADR cho phép duyệt cả chuỗi; lúc đó chỉ cần thêm một loại chữ ký, định dạng bài không đổi.
- `add … --repeat-every-days N [--until YYYY-MM-DD]`: N nguyên 1–365; `--until` là ngày cuối (tính cả ngày đó, Asia/Saigon), không sớm hơn ngày đầu. Sai: `bad_repeat` (kể cả `--until` không kèm `--repeat-every-days`). Tạo `series/<sid>.json` với đúng các khoá `schema_version`, `id`, `platform`, `text`, `media`, `first_at`, `every_days`, `until` (ngày hoặc `null`), `created_by`, `created_at`, `state` (`active` | `cancelled`), và **lần đầu** là bài `posts/<sid>-<YYYYMMDD>.json` có `series_id`. Stdout trả `id` của lần đầu và `series_id`.
- Lần thứ k đăng lúc `first_at` + k × N ngày, cùng giờ Asia/Saigon; id = `<sid>-<YYYYMMDD>` (ngày Asia/Saigon).
- Mỗi lần `run`, với chuỗi `active`: sinh bài cho mọi lần có giờ đăng **> bây giờ và ≤ bây giờ + 7 ngày**, không quá `until`, mà file chưa tồn tại. Bài sinh ra là bài `pending` chưa duyệt bình thường (chép `text`, `media` của chuỗi lúc sinh). Lần đã qua giờ thì không sinh bù. File đã tồn tại (kể cả đã `cancelled`, `failed`) thì không sinh lại.
- `bin/sns cancel <id> --by <tên>`: `<id>` là bài `pending` → `cancelled`; là chuỗi → chuỗi `cancelled` và mọi bài `pending` của chuỗi → `cancelled`, không sinh thêm. Bài không `pending` → thoát 2 `not_cancellable`; không có → thoát 2 `unknown_id`.

### 8. Slack (tiêu chí 9)
- Mỗi tin là `POST` `Content-Type: application/json`, thân `{"text": "<nội dung>"}` tới `SNS_SLACK_WEBHOOK_URL`.
- Bốn loại, **mỗi sự kiện của mỗi bài đúng một tin**:
  - Bài `pending` chưa duyệt (báo ngay lần `run` đầu tiên thấy nó): dòng đầu `[SNS] Chờ duyệt: <id>`; có nền tảng, giờ đăng `YYYY-MM-DD HH:MM` (Asia/Saigon), nguyên văn bài, link ảnh nếu có, `SNS_APPROVAL_ISSUE_URL` nếu có, và **một dòng riêng đúng bằng `/ok <id> <8 hex>`** để Capu dán.
  - Bài `published`: dòng đầu `[SNS] Đã đăng: <id>`, kèm `remote_url` nếu có.
  - Bài `failed`: dòng đầu `[SNS] Thất bại: <id>`, kèm `error.code` và `error.message`.
  - Bài `unconfirmed`: dòng đầu `[SNS] Cần kiểm tay: <id>`, kèm giờ `publish_called_at`, mã container, và một câu hướng dẫn: kiểm trên Threads xem bài đã lên chưa; chưa lên thì thêm bài mới và duyệt lại; lên rồi thì không làm gì.
- Sau khi Slack trả 2xx mới ghi vào `notified` của bài: `pending_approval:<8 hex>`, `published`, `failed`, `unconfirmed`. Không 2xx (hoặc chưa đặt webhook): không ghi, lần `run` sau gửi lại. Nội dung bài đổi (8 hex đổi) thì báo chờ duyệt lại.
- Slack hỏng không làm đổi việc đăng và không đổi mã thoát.
- **Giới hạn nói thẳng:** nếu lượt `sns-run` gửi Slack xong mà lưu bền cuối lượt thua xung đột (9.3), mốc `notified` mất và lượt sau gửi lại: tin Slack có thể **lặp**, không bao giờ **thiếu**; việc đăng không bị ảnh hưởng (dấu `publish_called_at` có đường lưu riêng ở mục 4). Không có eval cho ca lặp này.

### 9. Một repo: bố cục, ai chạy gì, lưu ở đâu (ADR-190)
**9.1 Bố cục (một cách duy nhất).** Repo `phungrk/tohong-sns`, công khai, gói Free (ADR-187, ADR-188, ADR-190):
| Đường dẫn | Chứa gì |
| --- | --- |
| `bin/sns`, `scripts/sns-persist.sh` | code (mục 0, 9.3) |
| `.github/workflows/sns-run.yml`, `sns-approve.yml`, `sns-cancel.yml`, `sns-daily.yml` | bốn workflow thật (9.2); không workflow nào khác |
| `docs/` trên `main` | hàng chờ (`posts/ series/ media/ state/`), `index.html`, `.nojekyll`; cũng là nguồn GitHub Pages ("Deploy from a branch", `main`, `/docs`): trang ở `https://phungrk.github.io/tohong-sns/`, ảnh ở `…/media/<sha256>.<jpg|png>`, `SNS_MEDIA_BASE_URL` = `https://phungrk.github.io/tohong-sns/media` |
| `sns-data/` trên nhánh `claude/<tên>` | bài agent đề xuất (mục 2) |
| issue "Duyệt bài SNS" (ghim) | nơi Capu dán `/ok`; `SNS_APPROVAL_ISSUE_URL` trỏ tới nó |
| secret và variable **mức repo** | secret: `THREADS_ACCESS_TOKEN`, `SNS_SLACK_WEBHOOK_URL`, `SNS_APPROVAL_SIGNING_KEY`, `SNS_SECRET_WRITER_TOKEN`; variable: `SNS_APPROVAL_PUBLIC_KEYS`, `SNS_APPROVAL_KEY_ID`, `THREADS_USER_ID`, `SNS_MEDIA_BASE_URL`, `SNS_APPROVAL_ISSUE_URL` |
Đã loại: environment (nó **có** chặn được lượt chạy tay trên nhánh khác bằng "deployment branches: main", nhưng Capu phải cấu hình và chuyển secret; hai luật ở 9.2 (chỉ chạy trên `main`) và 9.3 (persist từ chối file ngoài dữ liệu) chặn lỗi vô ý đó mà không thêm bước nào cho Capu; `environment:` bị cấm trong workflow cho gọn); luật nhánh/ruleset (Capu không phải cấu hình; không dùng làm gốc tin cậy); khoá triển khai (thêm một secret và một bước; GITHUB_TOKEN đủ, G24); repo thứ hai (ADR-189, chỉ quay lại khi ADR-190 sai). Hàng chờ ở `docs/` công khai: bài nháp chưa duyệt đọc được công khai (ADR-188). **Vẫn cấm:** secret, token, khoá, dữ liệu cá nhân trong hàng chờ, trang lịch, log, tin Slack (eval 8, 10).
**Mã chạy là `main` của `tohong-sns`.** Bậc C: Capu là người merge PR của Engineering vào `main` sau Code Gate; bàn giao của Engineering ghi mã commit 40 ký tự đã chạy `gate.py` GREEN; trước khi chuyển Capu, Chief of Staff kiểm đầu nhánh của PR bằng đúng mã đó (`gh pr view <số> --repo phungrk/tohong-sns --json headRefOid`), khác thì chạy lại gate.

**9.2 Bốn workflow.** Mọi workflow: trigger chỉ **`schedule`, `workflow_dispatch`, `issue_comment` loại `created`** (không `push`, `pull_request`, `pull_request_target`, `workflow_run`, `issues`…); `runs-on: ubuntu-latest`; quyền GITHUB_TOKEN chỉ `contents: write` (đẩy dữ liệu bằng `sns-persist.sh`) và `issues: write` ở workflow duyệt; bước đầu là `actions/checkout` ghim đủ 40 ký tự commit (F22), không action nào khác; không `environment`, `container`, `services`, `secrets: inherit`, `continue-on-error`; không nội suy `${{ github.event… }}`, `${{ inputs… }}`, `${{ secrets… }}`, `${{ vars… }}` vào dòng lệnh (qua `env:`); không URL, không tải/cài gì trong dòng lệnh.
**Chỉ chạy trên `main`:** **mọi job** của mọi workflow có `if:` chứa vế nguyên văn `github.ref == 'refs/heads/main'`, nối bằng `&&` với các vế khác; `if:` của job không có `||` hay `!`. Lượt chạy tay trên nhánh khác bị bỏ qua trước bước đầu tiên (G25). Checkout không có `with.ref` hay `with.repository`. Giới hạn: điều kiện nằm trong file workflow của chính nhánh được chạy, nên nhánh đã sửa hay gỡ nó thì không còn được chặn bằng điều kiện này (sửa workflow: ngoài phạm vi theo ADR-190; lớp thứ hai cho việc đẩy code lên `main` là 9.3).
**Secret trong workflow:** giá trị `secrets.X` chỉ được gán nguyên vẹn vào biến `env:` cùng tên `X` (riêng `SNS_SECRET_WRITER_TOKEN` và token GitHub được gán vào `GH_TOKEN`). Tên bốn secret ở 9.1 không xuất hiện trong `run:`, trừ đúng dạng `GH_TOKEN="$SNS_SECRET_WRITER_TOKEN" gh secret set THREADS_ACCESS_TOKEN` (`check_10` (D)).
| File | Trigger | Làm gì |
| --- | --- | --- |
| `sns-run.yml` | `schedule` (đề xuất 15 phút) + `workflow_dispatch` | lấy nhánh `claude/*` về làm dữ liệu rồi `intake` (mục 2; chỉ nhánh có tên khớp `^claude/[a-z0-9][a-z0-9-]{0,62}$`, kiểm bằng regex **trước** khi tên vào bất kỳ lệnh nào); `run` lặp mỗi 30–60 giây tối đa 5 phút khi còn bài `publishing`, đặt `SNS_PERSIST_CMD`; `calendar --out docs`; `sns-persist.sh`. `concurrency` có `cancel-in-progress: false`; `SNS_QUEUE_DIR` = `docs` |
| `sns-approve.yml` | **chỉ** `issue_comment`, `types: [created]` | job có `if: github.ref == 'refs/heads/main' && github.event.comment.user.login == 'phungrk' && github.event.comment.performed_via_github_app == null && github.event.issue.pull_request == null`; `approve --event "$GITHUB_EVENT_PATH" > out.json`; `sns-persist.sh --redo '<lệnh approve ghi lại out.json>'`; rồi đúng một bình luận: `reply_if_saved` nếu lưu bền xong, `reply_if_not_saved` nếu không (mục 3). Workflow **duy nhất** nhận `SNS_APPROVAL_SIGNING_KEY`. `concurrency` theo `github.event.comment.id` (F14) |
| `sns-cancel.yml` | **chỉ** `workflow_dispatch`, input `id` | `cancel "$CANCEL_ID" --by workflow` (id qua `env:`); `sns-persist.sh --redo`; không nhận khoá ký |
| `sns-daily.yml` | `schedule` mỗi ngày + `workflow_dispatch` | `metrics`; `token refresh --out` với `<file>` nằm ngoài bản clone (`$RUNNER_TEMP`); có token mới thì `gh secret set THREADS_ACCESS_TOKEN` (mục 10) **trước**, rồi `sns-persist.sh` (không ghi được secret thì lượt đỏ và `state/tokens.json` không được lưu: lượt sau thử lại) |
Eval không kiểm cú pháp cụ thể (`cd` hay `git -C`, `"docs"` hay `docs`): kiểm **hành vi** bằng cách chạy thật các bước `run:` trong một git tạm (`check_1` (D) cho `intake`, `check_2` (H) cho chuỗi duyệt) và kiểm tĩnh các luật ở trên bằng YAML đã phân tích.

**9.3 Ghi dữ liệu, không bao giờ đè nhau (hợp đồng của `scripts/sns-persist.sh`).** Hàng chờ là file JSON trong git, mỗi bài một file (đọc được, có lịch sử, không dịch vụ ngoài; đã loại: GitHub Issues làm hàng chờ, kho ngoài). Dữ liệu lên `main` **chỉ** qua `bash scripts/sns-persist.sh [--redo '<lệnh>']`, chạy ở gốc bản clone, đọc `SNS_QUEUE_DIR` (mặc định `docs`) và `SNS_PERSIST_BRANCH` (mặc định `main`):
  1. `git add -A -- <thư mục dữ liệu>`; không có gì đổi → in `PERSIST_NOOP`, thoát 0. **Chỉ thư mục dữ liệu được commit** (file chưa commit ở chỗ khác trong bản làm việc, vd `out.json`, không bao giờ được đẩy).
  2. Commit. **Trước mỗi lần đẩy** (lần đầu, sau mỗi rebase, sau `--redo`): cập nhật `origin/<nhánh>` bằng fetch rồi lấy `git diff --no-renames --name-only origin/<nhánh>...HEAD`. Có bất kỳ file nào ngoài thư mục dữ liệu (kể cả file bị xoá hay đổi tên đi) → in `PERSIST_REFUSED <file>`, thoát 1, **không đẩy**. Không so được (vd bản clone nông của nhánh khác) → `PERSIST_REFUSED ?`, thoát 1. Nhờ vậy bản làm việc đang ở một nhánh có commit code không bao giờ đưa code đó lên `main`.
     Sau đó `git push origin HEAD:<nhánh>` **không bao giờ force**: không `--force`, `--force-with-lease`, `+refspec`, `--mirror`, `--delete`. Thành công → `PERSIST_OK <sha>`, thoát 0.
  3. Bị từ chối (nhánh đã tiến): `git fetch` + `git rebase --autostash origin/<nhánh>` rồi đẩy lại; commit của bên kia luôn còn trong lịch sử.
  4. Rebase xung đột: huỷ rebase. **Không có `--redo`** → `PERSIST_CONFLICT`, thoát 1, remote không đổi một byte. **Có `--redo '<lệnh>'`** → `reset --hard origin/<nhánh>`, chạy `<lệnh>` trên dữ liệu mới nhất, commit, đẩy lại (lệnh thoát khác 0 → `PERSIST_REDO_FAILED`, thoát 1). Tối đa 5 lần đẩy; hết lần → `PERSIST_GIVEUP`, thoát 1.
  5. Thoát 1 ở `SNS_PERSIST_CMD` (giữa lượt `run`) nghĩa là **không publish** (mục 4): an toàn mọi trường hợp.
`--redo` áp lại lệnh vốn idempotent lên dữ liệu mới nhất; **kết quả của lệnh redo thay kết quả lượt đầu** (workflow duyệt: `out.json` ghi lại, mục 3). `sns-approve` và `sns-cancel` dùng `--redo`; `sns-run` và `sns-daily` không (lượt sau tự chạy lại). Đã loại: gộp xung đột `notified` bằng cách trộn JSON. Eval `check_3` (G): remote git trần, các bản clone (kể cả nhánh có commit code và bản clone nông), quét tĩnh lệnh `push`.

**9.4 Người lạ và lỗi vô ý: chặn bằng gì (đều có eval).**
| Mối nguy | Chặn bằng | Eval |
| --- | --- | --- |
| PR từ fork của người lạ chạy workflow có secret | không workflow nào có trigger `pull_request*`/`push`; fork không nhận secret (F21) | `check_2` (D) |
| Bình luận của người lạ (hay bình luận qua GitHub App) trên issue duyệt | `if:` của job + `bin/sns approve` kiểm lại: chỉ `created`, `phungrk`, `performed_via_github_app == null`, không phải PR | `check_2` (B), (D) |
| Đọc log công khai lấy secret | không in secret/môi trường, không `set -x`, không nội suy secret vào dòng lệnh, che token trong lỗi nền tảng; cây code và lịch sử git không chứa khoá | `check_10` |
| Bài chưa duyệt lên Threads; sửa bài sau khi duyệt | chữ ký Ed25519 trên dấu vân tay của nội dung hiện tại; thiếu khoá công khai thì không bài nào được duyệt | `check_2` (A), (C) |
| Đăng trùng; báo "đã duyệt" khi chưa lưu | `publish_called_at` lưu bền trước publish, không bao giờ publish lần hai; câu "đã duyệt" chỉ sau lưu bền, từ lượt approve cuối | `check_3` (E), `check_2` (H) |
| Agent lỡ tay đè hay đặt lại bài đã có; tên nhánh lạ đi vào shell | `intake` chỉ nhận file mới tinh, không sửa/xoá; tên nhánh kiểm regex trước khi vào lệnh; nhánh agent không bao giờ được chạy | `check_1` (D) |
| Lưu bền đè commit của bên khác | `sns-persist.sh` không force, rebase, `--redo` | `check_3` (G) |
| Chạy tay workflow trên nhánh `claude/*` (agent thử nhánh, Capu chọn nhầm ref): code chưa review chạy với secret rồi lên `main` | mọi job chỉ chạy trên `main` (9.2); `sns-persist.sh` từ chối commit chạm file ngoài thư mục dữ liệu (9.3) | `check_2` (D), `check_3` (G) |
| `run` đè lệnh huỷ hay duyệt mà lần lưu giữa lượt kéo về | đọc lại đĩa sau mỗi lần lưu bền (mục 4) | `check_3` (H) |
| Token bị ghi vào repo hay in ra log bởi workflow | `--out` ở `$RUNNER_TEMP`; luật secret trong `run:` (9.2) | `check_10` (D), (F) |
| Bài kẹt vì bộ lịch ngừng | tín hiệu sống ở trang lịch (9.9); luật 6 giờ (mục 4) | `check_8`, `check_3` (F) |

**9.5 Rủi ro đã chấp nhận (ADR-190, nêu một lần).** Agent có quyền ghi repo về kỹ thuật có thể sửa code hoặc workflow, đặt luật nhánh, hoặc tự tạo bằng chứng duyệt, rồi đăng bài chưa duyệt. Ranh giới cứng "không bài nào ra ngoài khi Capu chưa duyệt" ở hệ thống này dựa vào việc agent tuân hiến pháp, không còn là bảo đảm kỹ thuật. Capu đã chấp nhận; lớp thay thế là phát hiện: **Slack báo mỗi bài đăng kèm đường dẫn** (mục 8), **log Actions công khai**, và **thu hồi token Threads** (9.6). Điều kiện khiến quyết định sai: tài khoản Threads gắn thêm quyền có hậu quả không xoá được (quảng cáo trả tiền, tin nhắn tới người thật); có sự cố agent đăng bài chưa duyệt → chuyển sang ADR-189 (hai repo; định dạng hàng chờ và hợp đồng `bin/sns` không đổi).

**9.6 Khi có bài lạ trên Threads: thu hồi gì, theo thứ tự (Capu làm; không có eval).** Thứ tự đi từ chặn đăng thêm sang dọn:
1. Thu hồi token Threads ở phía Meta (gỡ quyền của app hoặc đổi mã bí mật app): không bài nào lên nữa, bất kể workflow nói gì.
2. Tắt workflow: Actions → từng workflow `sns-*` → Disable workflow.
3. Xoá bài lạ trên Threads; ghi lại đường dẫn Slack của nó.
4. Xem ai đổi gì: `git log --format='%h %an %ad %s' -- . ':!docs'` (mọi thay đổi ngoài dữ liệu), tab Actions (lượt nào đăng), `git log -- docs` (bài và `approval`). Dựng lại `.github/workflows/`, `bin/`, `scripts/` từ commit tốt cuối bằng `git revert`; không viết lại lịch sử.
5. Đổi cặp khoá duyệt: sinh cặp mới, đặt lại `SNS_APPROVAL_SIGNING_KEY` và `SNS_APPROVAL_PUBLIC_KEYS`/`SNS_APPROVAL_KEY_ID`, ghi ADR khoá mới (bất biến đề xuất 6).
6. Đổi webhook Slack; thu hồi và tạo lại `SNS_SECRET_WRITER_TOKEN`.
7. Tạo token Threads mới, đặt `THREADS_ACCESS_TOKEN`, bật lại workflow, mở Decision Request về ADR-189.

**9.7 Việc của Capu trên GitHub** (lệnh dán được ở `handoffs/T-262-v4.md`): **trước khi có code** (làm song song, không phụ thuộc code): (1) kiểm repo `phungrk/tohong-sns` đang công khai; (2) app Meta + token Threads dài hạn (lead time dài nhất); (3) webhook Slack; (4) sinh cặp khoá Ed25519, đưa khoá công khai cho Chief of Staff ghi ADR `decided_by: capu`. **Sau khi Capu merge PR của Engineering vào `main`**: (5) đặt 4 secret + 5 variable; (6) bật Pages `main` + `/docs`; (7) mở và ghim issue "Duyệt bài SNS", rồi đặt `SNS_APPROVAL_ISSUE_URL`; (8) chạy tay `sns-run` một lần và xem trang lịch.

**9.8 Đóng mặc định.**
| Thiếu / sai | Hành vi (eval) |
| --- | --- |
| `SNS_APPROVAL_PUBLIC_KEYS` trống | không bài nào được coi là đã duyệt (eval 2) |
| Thiếu `THREADS_ACCESS_TOKEN` / `THREADS_USER_ID` | `run` thoát 3, bài không đổi (eval 10) |
| Thiếu khoá ký | `approve` thoát 3, không đổi gì (eval 2) |
| Thiếu `SNS_MEDIA_BASE_URL` | `add --image` từ chối (eval 5) |
| Đẩy git hỏng / xung đột / GITHUB_TOKEN không đủ quyền (G24) | `SNS_PERSIST_CMD` thoát khác 0 nên không publish (eval 3); `approve` báo "chưa ghi được" (eval 2 (H)) |
| Thiếu webhook Slack | vẫn chạy, không ghi "đã báo" (eval 9) |
| `actions/checkout` hay ảnh runner lỗi (G22, G23) | job đỏ trước khi chạy `bin/sns`, không bài nào lên (không có eval) |

**9.9 Tín hiệu sống: bộ lịch ngừng chạy mà không ai được báo.**
- **Vấn đề:** mọi cảnh báo (`Thất bại`, `too_late`, `Cần kiểm tay`, token sắp hết hạn) do chính `sns-run`/`sns-daily` sinh; GitHub có thể tắt workflow `schedule` sau 60 ngày không hoạt động (G20) hoặc Actions lỗi. Khi đó bài đã duyệt không lên mà không ai được báo.
- **Tín hiệu (không thêm dịch vụ, không thêm secret):** (1) trang lịch `https://phungrk.github.io/tohong-sns/`: `data-generated-at` và dòng "Cập nhật lần cuối" (mục 12, `check_8`), làm tròn xuống giờ; (2) bản ghi công khai của GitHub: `https://api.github.com/repos/phungrk/tohong-sns/actions/workflows/sns-run.yml/runs?status=success&per_page=1` (`workflow_runs[0].run_started_at`) và `…/actions/workflows/sns-run.yml` (`state`; `active` là bình thường); tên trường nhớ từ trí nhớ (~80%). **Ngưỡng:** quá 3 giờ không có lượt `sns-run` thành công, hoặc `state` khác `active` (phỏng đoán).
- **Bên báo tự động KHÔNG nằm trong T-262** (cần một bộ lịch khác GitHub Actions): việc mới cho Chief of Staff (câu hỏi mở). Cho tới khi có, Capu tự xem mỗi ngày: dòng "Cập nhật lần cuối" cũ hơn 3 giờ, hoặc tab Actions → `sns-run` có banner "disabled"/chấm đỏ. Bật lại: Actions → `sns-run` → Enable workflow. Slack im lặng không có nghĩa là ổn.

### 10. Token (tiêu chí 10)
- Token không nằm trong repo, log, file hàng chờ, trang lịch, tin Slack (mục 0).
- `bin/sns token refresh --out <file>`: đọc `state/tokens.json` (`{"threads": {"expires_at", "refreshed_at"}}`).
  - Có ghi hạn và hạn − bây giờ **> 30 ngày**: không gọi mạng, in `TOKEN_FRESH`, không ghi `<file>`, thoát 0.
  - Ngược lại (còn ≤ 30 ngày, hoặc chưa có sổ): `GET <base>/refresh_access_token` với `grant_type=th_refresh_token` và token hiện tại. Thành công: ghi token mới **chỉ** vào `<file>` (quyền 600), cập nhật `state/tokens.json` (`expires_at` = bây giờ + `expires_in`, `refreshed_at` = bây giờ), in `TOKEN_REFRESHED expires_at=<giờ>`, thoát 0. Thất bại: gửi Slack một tin dòng đầu `[SNS] Thất bại: làm mới token …`, không ghi `<file>`, không đổi `state/`, thoát 1.
  - Workflow `sns-daily` gọi lệnh này với `<file>` nằm ngoài bản clone (`$RUNNER_TEMP`), giá trị token đưa cho `gh secret set` qua stdin hoặc `--body`; không bước nào in token mới hay cũ ra log (`check_10` (F) chạy thật các bước này); có `<file>` thì ghi token mới vào secret `THREADS_ACCESS_TOKEN` **của repo** bằng `gh secret set` (G16) với `GH_TOKEN` = secret `SNS_SECRET_WRITER_TOKEN`, rồi xoá `<file>`, **rồi mới** `sns-persist.sh` (nếu lưu `state/tokens.json` trước mà ghi secret hỏng thì sổ hạn nói token mới còn token thật vẫn cũ). Không ghi được secret thì lượt đỏ, `state/tokens.json` không được lưu, lượt sau thử lại; token cũ còn hiệu lực tới 30 ngày, đủ cho 30 lần thử (F10). Lượt đỏ chỉ lộ ra ở mục 9.9 (không có tin Slack riêng).
  - **Quyền tối thiểu của `SNS_SECRET_WRITER_TOKEN`:** token cá nhân chi tiết (fine-grained), chỉ một repo **`tohong-sns`**, một quyền duy nhất "Secrets: write" (cộng Metadata: read tự có); không Variables, Administration, Contents, Actions, Workflows. Nó nằm trong secret của repo nên chỉ job của repo đó đọc được; nó không ghi được variable `SNS_APPROVAL_PUBLIC_KEYS`. Hạn token 1 năm, Capu tạo lại khi hết.
- **Nền tảng từ chối token** (HTTP 401 hoặc `error.code` = 190, G4) trong `run`/`metrics`: dừng mọi request Threads của lần chạy, **bài không đổi, không tính `attempts`**, thoát 3; (ngoại lệ duy nhất: nếu 401 đến ở chính request publish thì dấu `publish_called_at` đã có từ trước request đó và **không bị bỏ**, mục 4: bài ở lại `publishing`, không bao giờ publish lại); `run` gửi Slack một tin dòng đầu `[SNS] Thất bại: … token …`, tối đa một tin mỗi 24 giờ (mốc lưu ở `state/alerts.json`).
- Thiếu `THREADS_ACCESS_TOKEN` hoặc `THREADS_USER_ID` khi có bài cần gọi Threads: không request, bài không đổi, thoát 3; các bước không cần Threads vẫn chạy.

### 11. Số liệu (tiêu chí 7)
`bin/sns metrics`: với mỗi bài `published` có `remote_id`, trong 14 ngày kể từ `published_at` (14 là phỏng đoán: sau đó số gần như đứng yên): `GET <base>/v1.0/<remote_id>/insights?metric=views,likes,replies,reposts,quotes,shares`; ghi đè `metrics` = `{"fetched_at": bây giờ, "values": {…}}`, chỉ gồm metric nền tảng trả về có giá trị nguyên (đọc `values[0].value`, không có thì `total_value.value`); metric vắng thì không có khoá, không bịa số 0. Lỗi khi lấy: in `METRICS_FAILED <id>`, bài không đổi, vẫn thoát 0 (trừ ca token, mục 10). Không đổi `state`. Bài `remote_id: null` không lấy được số liệu (giới hạn đã biết của ca phục hồi ở mục 4).

### 12. Trang lịch (tiêu chí 8)
`bin/sns calendar --out <thư mục>` ghi `<thư mục>/index.html`: một trang tĩnh, đọc được không cần JavaScript, không tải tài nguyên từ địa chỉ ngoài (chỉ thẻ `<a>` được trỏ ra ngoài), không gọi mạng khi sinh.
- **Tín hiệu sống:** đúng một phần tử `data-generated-at="<UTC dạng YYYY-MM-DDTHH:00:00Z>"` = giờ "bây giờ" làm tròn xuống giờ, kèm dòng "Cập nhật lần cuối: HH:MM DD/MM/YYYY (Asia/Saigon)" (cùng giờ làm tròn). Cùng một giờ và cùng dữ liệu thì `index.html` **giống từng byte**.
- Mỗi tuần ISO có ít nhất một bài, và tuần chứa "bây giờ", là một phần tử có `data-week="YYYY-Www"`; bên trong có đúng 7 phần tử `data-day="YYYY-MM-DD"` từ thứ Hai tới Chủ nhật (ngày Asia/Saigon).
- Mỗi bài là **đúng một** phần tử `data-post-id="<id>"` nằm trong ngày của giờ đăng (Asia/Saigon), có `data-status` và hiện: giờ `HH:MM`, nền tảng, nhãn trạng thái, nguyên văn bài (đã escape HTML).

| `data-status` | Khi | Nhãn |
| --- | --- | --- |
| `pending_approval` | `pending`, chưa duyệt theo mục 3 | Chờ duyệt |
| `approved` | `pending`, đã duyệt theo mục 3 | Đã duyệt, chờ đăng |
| `publishing` | `publishing` | Đang đăng |
| `published` | `published` | Đã đăng |
| `failed` | `failed` | Thất bại |
| `cancelled` | `cancelled` | Đã huỷ |
| `unconfirmed` | `unconfirmed` | Chưa xác nhận |

- Bài `failed` và `unconfirmed` hiện `error.code` (và `message`); bài `published` có link `remote_url` (chỉ khi bắt đầu bằng `https://`) và các số liệu đã lưu (tên metric + giá trị).

## Ràng buộc (vòi)
- Repo: **một repo công khai, gói Free** `phungrk/tohong-sns` (ADR-187, ADR-188, ADR-190); hiến pháp cấm code sản phẩm ở `tohong-hq` · Nhánh làm việc của Engineering: `claude/…`; PR vào `main` do Capu merge (bậc C) · Vùng: `hq/sns`.
- Bất biến đã đọc: `eval/invariants/_shared/` (INV-001…004) và `eval/invariants/hq/` (inv-001, inv-002). Spec không mâu thuẫn với chúng. **`gate.py` chạy tầng 2 trên `tohong-hq`, không trên thư mục `--cwd`**: quét secret của repo (cây + lịch sử git) nằm trong eval 10 (E); luật workflow nằm trong eval 2 (D). Token và khoá giả của eval sinh lúc chạy, không viết nguyên văn thành chuỗi trong cây code.
- Cơ chế tái dùng: ADR-027 (`/ok` của `phungrk` trên issue), ADR-066/072 (chữ ký Ed25519, khoá công khai trong ADR `decided_by: capu`), T-082 (đẩy git không force). **Khác ADR-027 ở hai điểm, có chủ ý** (F16): chỉ nhận `created`, và đòi `performed_via_github_app = null`.
- Kiến trúc: không máy chủ, không cơ sở dữ liệu; một repo; bốn workflow + `bin/sns` + `scripts/sns-persist.sh`; không phụ thuộc Postiz hay dịch vụ trả phí (API Threads miễn phí theo brief; GitHub Free).
- Không chạm: payment, auth của planner, schema DB, dữ liệu người dùng, sổ cái `tohong-hq`.
- Bậc lưới lọc: **C** — đăng bài ra ngoài, khoá ký, token, repo công khai; Capu đọc diff hành vi và tự merge.
- Chia việc gợi ý cho Engineering (thứ tự): (1) định dạng + `add`/`intake`/`validate`/`cancel`; (2) `approve` + kiểm chữ ký + `reply_if_saved`/`reply_if_not_saved`; (3) `run` cho bài chữ + `publish_called_at` + `SNS_PERSIST_CMD` + luật 6 giờ + Slack; (4) ảnh; (5) chuỗi lặp; (6) `metrics`, `token refresh`; (7) `calendar`; (8) `scripts/sns-persist.sh` + bốn workflow. Việc đặt secret (9.7 bước 5) chỉ làm sau khi PR (8) đã merge.

## Tiêu chí chấp nhận và eval
Chạy: `python3 scripts/gate.py T-262 --cwd <thư mục repo>`. Mỗi eval tự dựng máy chủ giả ở `127.0.0.1` (Threads + Slack), hàng chờ tạm, git tạm, `gh` giả, khoá và token giả; không gọi mạng ngoài. Chưa có code thì cả 11 đỏ (`FAIL chưa có bin/sns`). Định nghĩa chuẩn và máy chủ giả: `eval/T-262/lib262.py`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Một lệnh `add` tạo bài `pending` đúng định dạng mục 1; 9 đầu vào sai thoát 2 không đổi gì; biên 500/501; không gọi mạng; `intake` chỉ đưa bài mới tinh vào hàng chờ chính, không sửa/xoá file đã có (12 kiểu file gài bị từ chối); **(D) chạy thật bước `intake` của workflow trong git tạm: tên nhánh lạ (`$()`, backtick, `;`, chữ hoa, nhiều cấp) không chạm shell, mã trong nhánh agent không chạy, nhánh hỏng không chặn nhánh sau; (F) tự chứa: chép cả cây repo sang thư mục trống thì `add` + `validate` vẫn chạy, `bin/` và `scripts/` không nạp mã ngoài cây, không tải gì lúc chạy** | `eval/T-262/check_1_them_bai.py` |
| 2 | Bài chưa có chữ ký duyệt hợp lệ trên nội dung hiện tại không sinh request tạo/đăng nào, qua 14 kiểu giả duyệt và khi thiếu khoá công khai; `approve` chỉ ký cho bình luận mới của `phungrk` gõ trực tiếp (20 sự kiện khác không đổi một byte); `/ok` thật thì chữ ký kiểm được độc lập và bài lên; (E) `approve` in `reply_if_saved`/`reply_if_not_saved`, không khoá `reply`; **(D) tĩnh trên workflow thật: trigger, quyền, `uses`, `if:` chặn người lạ/App/PR, mọi job chỉ chạy trên `main` và `if:` chỉ nối bằng `&&`, checkout không `with.ref`, khoá ký ở đúng một workflow, `SNS_PERSIST_CMD` ở `bin/sns run`, không nội suy, không tải/cài; (H) chạy thật chuỗi duyệt → lưu bền → báo với `gh` giả: đúng một bình luận; bình thường "đã duyệt"; bài bị huỷ trong lúc lưu (áp lại cú duyệt) thì câu trả lời lấy từ lượt cuối và không nói đã duyệt; lưu hỏng thì chỉ "chưa ghi được"** | `eval/T-262/check_2_chua_duyet_khong_dang.py` |
| 3 | Tới giờ, bài đã duyệt sinh đúng 1 request tạo container và đúng 1 request publish (ở lần chạy sau); chưa tới giờ 0 request; chạy lại, ảnh chụp cũ không đăng lần hai; quá 6 giờ không đăng; workflow theo lịch có `concurrency` không huỷ lượt đang chạy; (E) không dựa vào G2: publish mất phản hồi (500/treo/đóng) → vẫn 1 publish, dấu `publish_called_at` đã qua `SNS_PERSIST_CMD` trước publish, lưu hỏng thì không publish, quá 5 phút → `unconfirmed` + 1 tin Slack; (F) luật 6 giờ áp cả cho `publishing` chưa có dấu; (G) `scripts/sns-persist.sh` chạy thật trên remote git trần: không ghi đè commit bên khác, xung đột → `PERSIST_CONFLICT` hoặc `--redo`, chỉ đẩy thư mục dữ liệu, không force, bản làm việc ở nhánh có commit code thì `PERSIST_REFUSED` và `main` không đổi; (H) lệnh huỷ / duyệt mà lần lưu bền giữa lượt kéo về không bị `run` ghi đè, bài đã huỷ không đăng | `eval/T-262/check_3_dung_gio_mot_lan.py` |
| 4 | 5xx / 429 / quá hạn chờ / `IN_PROGRESS` thử lại tối đa 5 lần rồi `failed`/`retries_exhausted`; 4xx và container `ERROR`/`EXPIRED` thành `failed` ngay kèm mã và thông điệp; bài hỏng không chặn bài lành | `eval/T-262/check_4_thu_lai_va_that_bai.py` |
| 5 | Bài kèm một ảnh PNG/JPEG lên với `media_type=IMAGE`, `image_url` công khai đúng, `alt_text`; 5 đầu vào ảnh sai thoát 2; đổi byte ảnh sau khi duyệt thì không đăng (`media_mismatch`) | `eval/T-262/check_5_anh.py` |
| 6 | Chuỗi lặp sinh đúng các lần trong 7 ngày tới (không bù, không quá `until`, không trùng, không sinh lại lần đã huỷ); mỗi lần là bài chưa duyệt có tin Slack riêng; duyệt một lần không làm lần khác lên; huỷ chuỗi thì dừng; tĩnh: `bin/sns cancel` có đường chạy (đúng một workflow, chỉ `workflow_dispatch` với input `id`, id qua `env:`, `SNS_QUEUE_DIR` = `docs`, qua `sns-persist.sh`, không nhận khoá ký) | `eval/T-262/check_6_bai_lap.py` |
| 7 | `metrics` gọi đúng endpoint insights cho bài đã đăng, lưu `values` + `fetched_at`, không bịa metric vắng, lỗi không đổi bài, dừng sau 14 ngày, không đụng bài chưa đăng | `eval/T-262/check_7_so_lieu.py` |
| 8 | Trang lịch tĩnh: mỗi tuần 7 ngày, mỗi bài đúng một lần ở đúng ngày/giờ Asia/Saigon với 1 trong 7 trạng thái và nhãn tiếng Việt, nội dung đã escape, bài lỗi có lý do, bài đã đăng có link + số liệu, không tài nguyên ngoài, không token; đúng một `data-generated-at` = giờ làm tròn xuống giờ + dòng "Cập nhật lần cuối"; cùng giờ cùng dữ liệu thì trang giống từng byte | `eval/T-262/check_8_trang_lich.py` |
| 9 | Slack nhận đúng một tin cho mỗi sự kiện chờ duyệt (kèm dòng `/ok` dán được) / đã đăng (kèm link) / thất bại (kèm lý do); chỉ ghi "đã báo" khi 2xx; Slack hỏng không chặn đăng; nội dung đổi thì báo lại | `eval/T-262/check_9_slack.py` |
| 10 | Token và khoá ký không xuất hiện ở stdout, stderr, file hàng chờ, trang lịch, tin Slack, kể cả khi Threads chép lại token trong lỗi; `token refresh` chỉ gọi khi còn ≤ 30 ngày, token mới chỉ vào file quyền 600; 401/190 thì thoát 3, bài không đổi, một tin Slack mỗi 24 giờ; (D) workflow không nội suy secret vào dòng lệnh, không `set -x`, tên biến secret không xuất hiện trong `run:` (trừ dạng ghi token mới); (F) chạy thật `sns-daily`: token cũ và mới không vào commit, không ra log, không nằm trong bản clone; (E) cây code và lịch sử git của repo công khai không chứa khoá riêng, webhook Slack, token GitHub/Threads | `eval/T-262/check_10_token.py` |
| 11 | Bài `facebook_page` / `x` viết theo định dạng hiện tại: `validate` xanh, duyệt được, hiện trên lịch, không bị gửi sang Threads, file nguyên từng byte; khoá chung không mang tên riêng của Threads; `add` nền tảng chưa hỗ trợ thoát 2 | `eval/T-262/check_11_nen_tang_khac.py` |

v5: bản tham chiếu dựng lại (bản của v4 không còn) và 16 đột biến của D4 nằm trong `handoffs/T-262-v5.md`. Bằng chứng của v4 (`handoffs/T-262-v4.md`, "Bằng chứng chạy"): bản tham chiếu tạm `/tmp/ref262` (Python, tự chứa, `bin/sns` + `scripts/sns-persist.sh` + bốn workflow ở `.github/workflows/`) làm cả 11 eval xanh với `env -u LIB262_DIR -u PYTHONPATH`; 54 đột biến làm đúng eval tương ứng đỏ, mỗi eval ít nhất một, gồm hai ca D3 từng lọt (`--redo` ghi kết quả ra `/dev/null`; `bin/sns` nạp `lib262` qua `importlib` + chuỗi ghép) và các ca người lạ/vô ý (thêm `pull_request`/`push`/`pull_request_target`, thiếu `if:` loại App/PR, tên nhánh vào shell, chạy `bin/sns` của nhánh agent, câu "chưa ghi được" luôn đăng, `curl | sh`, `environment`, quyền `pull-requests: write`, nội suy secret, `set -x`); bản biến thể cú pháp (`"docs"`, `|` cuối dòng) vẫn xanh.

Phần eval không phủ (nói thẳng): chạy thật trên GitHub Actions và Threads thật; **cấu hình GitHub của Capu** (Pages, secret, variable, quyền workflow: G24); việc workflow lặp `run` trong 5 phút; Pages dựng kịp trước bài ảnh (G15); tin Slack lặp khi lưu bền thua (mục 8); tín hiệu sống chỉ có phần trang lịch (9.9); agent cố tình phá luật (ngoài phạm vi, 9.5); G1–G9, G14–G17, G20, G22–G25 (gồm G25: hành vi thật của `github.ref` trên GitHub; eval chỉ kiểm tĩnh `if:`).

## Bất biến đề xuất (tầng 2)
Cho vùng `hq/sns` (Spec critic rút vào bể khi spec qua cổng; bản chạy được nằm sẵn trong eval tương ứng):
1. **Không bài nào lên nền tảng khi `approval` không phải chữ ký Ed25519 hợp lệ, bằng khoá trong `SNS_APPROVAL_PUBLIC_KEYS`, trên dấu vân tay của nội dung hiện tại.** Nguồn: `check_2` (A).
2. **`approve` chỉ ký cho sự kiện `issue_comment`/`created` của `phungrk` (User) có `performed_via_github_app = null`, không phải PR.** Nguồn: `check_2` (B). Đề nghị Chief of Staff xét mở việc riêng áp cùng luật cho `scripts/ok_issue.py` (vùng `hq/ledger`): F16 cho thấy ADR-027 chưa kiểm `performed_via_github_app` và còn nhận `edited`.
3. **Một container đã có dấu `publish_called_at` hoặc đã `PUBLISHED` không bao giờ nhận request publish thứ hai; ca không xác nhận được thành `unconfirmed`.** Nguồn: `check_3` (E).
4. **Token và khoá ký không xuất hiện ở stdout, stderr, file hàng chờ, trang lịch, tin Slack.** Nguồn: `check_10` (A).
5. **`intake` không sửa, không xoá file đã có và chỉ nhận bài mới tinh; tên nhánh agent kiểm regex trước khi vào shell.** Nguồn: `check_1`.
6. **Mọi khoá trong `SNS_APPROVAL_PUBLIC_KEYS` phải có trong dòng `capu_sns_approval_keys:` ở frontmatter một file `decisions/` có `decided_by: capu`** (theo mẫu ADR-072; dòng riêng). Chưa có bản chạy được: viết khi Capu đăng ký khoá.
7. **Workflow của hệ thống đăng bài: chỉ trigger `schedule`/`workflow_dispatch`/`issue_comment[created]`; quyền GITHUB_TOKEN chỉ `contents` và (ở workflow duyệt) `issues: write`; không `environment`; chỉ `actions/checkout` ghim 40 ký tự; job `issue_comment` có `if:` loại người lạ, GitHub App và PR; mọi job chỉ chạy trên `refs/heads/main`.** Nguồn: `check_2` (D). Bất biến này ở repo `tohong-sns` (gate tầng 2 chạy trên `tohong-hq`): Chief of Staff quyết có chép vào bể hay không.
8. **Cây code và lịch sử git của repo công khai không chứa khoá riêng, webhook Slack, token GitHub/Threads.** Nguồn: `check_10` (E).
9. **`scripts/sns-persist.sh` không bao giờ ghi đè commit của bên khác (không force) và không bao giờ đẩy commit chạm file ngoài thư mục dữ liệu.** Nguồn: `check_3` (G).
10. **`bin/sns` và `scripts/` tự chứa: không phụ thuộc `eval/` hay `tohong-hq`, không nạp mã ngoài cây, không tải gì lúc chạy.** Nguồn: `check_1` (F), `check_2` (F).
11. **Câu "đã duyệt" trên issue chỉ được đăng sau khi dữ liệu đã lưu bền và lấy từ lượt `approve` cuối cùng.** Nguồn: `check_2` (H).

## Không làm
Đúng như brief: agent viết bài (Biên tập viên); cổng soát nội dung của Adversary cho bài viết; Facebook Page và X; video; trả lời bình luận; tự đăng không cần Capu duyệt (kể cả duyệt một lần cho cả chuỗi lặp: cần ADR riêng); tạo tài khoản, app Meta hay đặt secret thay Capu; đổi cài đặt GitHub thay Capu.
Thêm cho rõ ranh giới: **mọi cơ chế chặn agent cố tình phá luật** (gốc tin cậy, ghim mã, ruleset, tách repo: ADR-190); nhiều ảnh một bài, sửa bài đã vào hàng chờ (huỷ rồi thêm bài mới), tự kiểm trần 250 bài/ngày (F8), lịch sử số liệu theo thời gian, lặp theo tháng, **báo tự động khi bộ lịch GitHub ngừng chạy** (9.9: việc mới), gộp xung đột `notified` bằng cách trộn JSON.

## Câu hỏi mở
Một câu, cho Chief of Staff: **mở việc mới cho "bên báo khi bộ lịch của repo ngừng" (một routine của `tohong-hq` hoặc T-281 đọc hai địa chỉ công khai ở mục 9.9 và báo digest/Slack khi quá 3 giờ) không?** Spec này nêu tín hiệu và ngưỡng nhưng bên báo cần một bộ lịch khác GitHub Actions nên nằm ngoài T-262; cho tới khi có, Capu tự xem trang lịch và tab Actions mỗi ngày (9.9).
