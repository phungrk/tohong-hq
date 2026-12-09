# Spec T-262: dang-bai-sns

> v2 (spec rework sau Spec Gate vòng 1, `handoffs/T-262-D1.md`) · Spec Writer (product) · 2026-12-10 · bậc C · vùng `hq/sns` · đợt đầu chỉ Threads · code ở repo **công khai** `phungrk/tohong-sns` (ADR-187 chốt repo, ADR-188 chốt công khai + gói Free). Eval chạy bằng `python3 scripts/gate.py T-262 --cwd /home/claude/tohong-sns` (hoặc bản sao của repo đó ở nơi khác).
> Bảng bài đăng trên dashboard là việc riêng T-281, không thuộc spec này (ADR-187).

## Ý định
Capu (29–30/11/2026, phiên claude.ai Project Tohong; `board/T-262.md`): Tơ Hồng có hệ thống của riêng mình để agent đưa bài vào hàng chờ và bài **đã được Capu duyệt** tự lên Threads đúng giờ, thay cho Postiz; chạy bằng GitHub Actions, không máy chủ.

## Nhật ký sửa v1 → v2 (câu nào, vì sao)
Capu chọn repo công khai (ADR-188), nên "gốc tin cậy" đổi từ "tin GitHub Pro" sang "tin một môi trường GitHub chỉ cho nhánh `main`". Bảng này là danh sách defect của `handoffs/T-262-D1.md`; cột phải là chỗ trong spec này đã đổi.

| Defect | Lỗi của câu nào ở v1 | Sửa ở đâu trong v2 |
| --- | --- | --- |
| 1 (blocker) gốc tin cậy | §9 "environment … chỉ cho nhánh chính (hoặc …)" + §3(d) + §9.3 "intake … (hoặc workflow riêng khi nhánh `claude/**` được đẩy)": ba cách cài đặt thoả câu chữ, hành vi khác nhau | §9 viết lại: **một** kiến trúc (hai nhánh `main`/`sns-queue`, một environment `sns-prod`, bốn workflow, ba trigger được phép), bảng đóng mặc định, §3 giới hạn (a)-(d) viết lại, §10 quyền tối thiểu của token ghi secret |
| 2 (blocker) đúng một lần | §4 "lỗi tạm thời … HTTP 5xx, quá hạn chờ" áp cả cho publish + §9 "chạy lại lệnh" + giả định G2 | §4 viết lại: dấu `publish_called_at` lưu bền trước publish, không bao giờ publish lần hai, trạng thái `unconfirmed` + Slack; G2 bỏ khỏi đường tới hạn; §5, §8, §12 theo |
| 3 trang lịch/ảnh lộ bài chưa duyệt | §9.1 "đưa trang lịch + media/ lên nơi công khai", §6 "do Engineering nối" | ADR-188 chấp nhận bài nháp công khai; §9.4 chốt GitHub Pages từ nhánh `sns-queue`, nêu cách đã loại; vẫn cấm lộ secret (eval 8, 10) |
| 4 đường vào của Biên tập viên | §2 "agent chạy `add` trong bản sao của mình rồi đẩy nhánh `claude/…`" không nêu repo | §2: clone `tohong-sns`, `add` ghi vào `sns-data/` của nhánh `claude/…`, `intake` của workflow `sns-run` đọc nhánh đó như dữ liệu |
| 5 `cancel` không có đường chạy | §7 có lệnh, §9 không có workflow | §9.2: workflow `sns-cancel` (`workflow_dispatch`, input `id`) |
| 6 issue duyệt ở repo nào; tầng 2 không phủ repo code | §9 "mở một issue" không nêu repo; §Ràng buộc nói INV-001 phủ | §9.2: issue ở `tohong-sns`; §Ràng buộc nói rõ tầng 2 không phủ repo code, eval 10 (E) quét cây + lịch sử |

## Bằng chứng
Kiểm ngày 2026-11-30 trên tài liệu chính thức. Tài liệu Threads nay nằm ở `developers.facebook.com/documentation/threads/…` (đường `docs/threads` cũ trỏ sang đó).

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
| F13 | GitHub (đã kiểm lại 2026-12-10, bản lưu 2026-12-03): environment, environment secret và **deployment branch restriction có ở repo công khai trên mọi gói hiện hành**; repo riêng tư cần Pro/Team/Enterprise; "required reviewers"/wait timer chỉ ở repo công khai trên Free. "A job that references an environment must follow any protection rules for the environment before running or accessing the environment's secrets." | https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments |
| F17 | GitHub (cùng trang F13): **"Running a workflow that references an environment that does not exist will create an environment with the referenced name"**, không có protection rule và không có secret. ⇒ thiếu environment thì job chạy mà không có secret: hệ thống **đóng mặc định** (thoát 3, không bài nào lên) | cùng URL F13 |
| F18 | GitHub (cùng trang F13): "Anyone that can edit workflows in the repository can create environments via a workflow file, but only repository admins can configure the environment." ⇒ ai là admin của `tohong-sns` quyết định luật environment có đứng được không; phiên agent đang là admin (spec-critic đo 2026-12-09, `handoffs/T-262-D1.md`): **điều kiện tiên quyết 1 của Capu** | cùng URL F13; `handoffs/T-262-D1.md` |
| F14 | GitHub: mỗi nhóm `concurrency` chỉ một lượt chạy; lượt đang chờ cũ bị huỷ và thay bằng lượt mới | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency |
| F15 | GitHub: `issue_comment` chỉ kích hoạt workflow có trên nhánh mặc định | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows |
| F16 | **Phiên agent bình luận lên GitHub dưới tên `phungrk`.** Đo 2026-11-30: `gh api user` trong phiên cloud trả `phungrk User`; 18 bình luận gần nhất do agent viết trên `phungrk/tohong-hq` đều có `user.login = phungrk` và `performed_via_github_app.slug = claude`; bình luận `/ok` Capu tự gõ có `performed_via_github_app = null` | `gh api repos/phungrk/tohong-hq/issues/comments` (đo trực tiếp) |

Giả định (chưa kiểm được từ tài liệu):
- G1 · Container `TEXT` cũng trả trạng thái qua `GET /{container-id}` như container ảnh. Tự tin ~85%.
- G2 · Sau khi publish thành công phía Threads, trạng thái container là `PUBLISHED` ngay ở lần hỏi kế (cách nhau ≥ 30 giây). Tự tin ~80%. Nếu sai: có thể đăng trùng trong đúng ca "publish thành công nhưng mất phản hồi". **v2: G2 không còn nằm trên đường tới hạn** của tiêu chí 3 (mục 4): sai thì chỉ làm vài bài đã đăng thật nằm ở `unconfirmed`, không đăng trùng.
- G3 · `GET /{threads-media-id}?fields=id,permalink` trả `permalink` cho bài vừa đăng. Tự tin ~85%. Nếu sai: bài vẫn lên, chỉ thiếu link.
- G4 · Token hết hạn hoặc bị thu hồi trả HTTP 401 hoặc `error.code = 190`. Tự tin ~85% (quy ước chung của Graph API).
- G5 · Giá trị metric nằm ở `values[0].value` (một số metric có thể ở `total_value.value`). Tự tin ~85%; spec đọc cả hai.
- G6 · Token làm mới có thể là chuỗi mới (tài liệu không nói). Spec xử lý như chuỗi mới.
- G7 · Tài khoản Threads của chính Tơ Hồng đăng được khi app chưa qua App Review **nếu tài khoản đó được thêm làm Threads tester và nhận lời** (F11 chỉ nói về tester; brief ghi "tài khoản của chính mình" — hôm nay không tìm được câu xác nhận riêng). Tự tin ~80%.
- G8 · Sự kiện `issue_comment` của GitHub mang trường `comment.performed_via_github_app` giống REST API (F16 đo qua REST). Tự tin ~90%. Spec đóng mặc định: thiếu trường này thì không duyệt.
- G9 · Việt Nam không có giờ mùa hè: Asia/Saigon luôn là UTC+07:00. Tự tin ~99%.

Giả định mới của v2 (**chưa kiểm được**: ba trang tài liệu GitHub — rulesets `…/managing-rulesets/about-rulesets`, bảo mật workflow `…/actions/reference/security/secure-use`, giới hạn Pages `…/pages/getting-started-with-github-pages/github-pages-limits` — bị chặn bởi quyền công cụ của phiên này ngày 2026-12-10; Engineering hoặc Capu kiểm lại trước khi dựng):
- G10 · Ruleset (hoặc bảo vệ nhánh) dùng được ở repo công khai trên gói Free, gồm: bắt buộc PR, cấm force-push, cấm xoá nhánh, "restrict updates". Tự tin ~90% (kiến thức chung; ADR-188 cũng nêu "bảo vệ nhánh dùng được miễn phí").
- G11 · Danh sách bypass của ruleset nhận **deploy key** làm bên được qua. Tự tin ~65%. Nếu sai: nhánh dữ liệu `sns-queue` không khoá được; hệ quả đã tính ở §9.7 (không phải gốc tin cậy của tiêu chí 2).
- G12 · Job khai `environment: sns-prod` chạy trên ref không nằm trong "deployment branches" bị chặn **trước** khi đọc secret (F13 chỉ nói "phải theo protection rule trước khi chạy hay chạm secret"; câu về nhánh bị chặn không có nguyên văn). Tự tin ~90%. Kiểm bằng bước thử của Capu (§9.6 bước 8).
- G13 · Workflow chạy từ pull request của fork không nhận secret và chỉ có GITHUB_TOKEN chỉ đọc. Tự tin ~95%. Không đường tới hạn: không workflow nào có trigger `pull_request*`.
- G14 · Job có `if:` sai thì bị bỏ qua **trước** khi gắn environment, nên người lạ bình luận không chạm được secret. Tự tin ~90%. Dù sao `bin/sns approve` tự kiểm lại cùng điều kiện (mục 3).
- G15 · GitHub Pages từ một nhánh dùng được ở repo công khai trên gói Free, và Threads tải được `image_url` từ `*.github.io`; đẩy bằng khoá triển khai kích hoạt bản dựng Pages. Tự tin ~85%. Độ trễ vài phút: bài ảnh có thể gặp ảnh chưa lên và `failed` (thấy ngay trên Slack, thêm lại bài).
- G16 · Token cá nhân chi tiết (fine-grained) với quyền kho "Secrets: write" ghi được environment secret qua REST. Tự tin ~85%.
- G17 · Log workflow của repo công khai ai cũng đọc được; GitHub chỉ che giá trị secret đã đăng ký, **không** che giá trị suy ra (base64, cắt). Tự tin ~95%. Vì vậy `bin/sns` không bao giờ in secret và workflow không biến đổi secret trong dòng lệnh (eval 10).
- G18 · Với `issue_comment`, `GITHUB_REF` là nhánh mặc định `main`, nên environment `sns-prod` cho phép (F15 chỉ nói workflow lấy từ nhánh mặc định). Tự tin ~85%.

## Giả thuyết
Nếu agent đưa bài vào hàng chờ bằng một lệnh và Capu duyệt bằng một dòng dán từ Slack thì mỗi bài tốn của Capu đúng một thao tác, và **số bài lên Threads mà không có chữ ký duyệt của Capu trên đúng nội dung đó = 0** (chỉ số bảo vệ, tiêu chí 2). Chỉ số theo dõi: tỉ lệ bài đã duyệt lên trong vòng 30 phút sau giờ hẹn (phỏng đoán mục tiêu ≥ 95%, chưa có số nền).

## Hành vi (người dùng thấy gì)

### 0. Hợp đồng dòng lệnh (eval chỉ kiểm qua hợp đồng này)
- **Lệnh:** file chạy được `bin/sns` ở gốc thư mục code (ngôn ngữ tuỳ Engineering). Eval gọi `bin/sns` trong thư mục `--cwd`, hoặc lệnh trong biến `SNS_CLI` nếu có.
- **Mã thoát (mọi lệnh):** `0` xong · `1` có lỗi lúc chạy (ghi ở từng lệnh) · `2` đầu vào bị từ chối, **không gì thay đổi**, stderr có dòng `ERROR <mã>` · `3` thiếu cấu hình bí mật hoặc nền tảng từ chối token.
- **Biến môi trường:**

| Biến | Nghĩa | Mặc định |
| --- | --- | --- |
| `SNS_QUEUE_DIR` | thư mục hàng chờ | `sns-data` (tương đối với thư mục chạy) |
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
| `SNS_PERSIST_CMD` | lệnh shell mà `run` chạy **ngay sau khi ghi dấu `publish_called_at` vào file và trước request publish**; phải thoát 0 thì mới được publish (mục 4). Workflow đặt nó là script commit + đẩy nhánh dữ liệu (mục 9.3). Không đặt = không có bước lưu bền (chỉ dùng cho thử nghiệm cục bộ; workflow thật luôn đặt, eval tĩnh kiểm) | không đặt |

- **Không lệnh nào gọi địa chỉ nào khác** ngoài `THREADS_API_BASE` và `SNS_SLACK_WEBHOOK_URL` (và lệnh của `SNS_PERSIST_CMD`, chạy cục bộ, do workflow đặt). `add`, `intake`, `approve`, `cancel`, `calendar`, `validate` không gọi mạng.
- **Token** đi trong header `Authorization: Bearer`, thân form hoặc query của request tới Threads (Engineering chọn); không bao giờ xuất hiện ở stdout, stderr, file hàng chờ, trang lịch hay tin Slack, **kể cả khi phản hồi lỗi của nền tảng chép lại token** (thay bằng `[REDACTED]`).

### 1. Định dạng hàng chờ (không gắn vào Threads)
Hàng chờ là **file JSON trong git** (lý do và cách tránh đè nhau: mục 9). Bố cục `SNS_QUEUE_DIR`: `posts/<id>.json` (mỗi bài một file), `series/<id>.json` (chuỗi bài lặp), `media/<sha256>.<jpg|png>` (ảnh), `state/tokens.json`, `state/alerts.json`. Trên nhánh dữ liệu `sns-queue` (mục 9) đó là gốc của nhánh; trên nhánh `claude/…` của agent đó là thư mục `sns-data/` (mặc định của `SNS_QUEUE_DIR`).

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
- **Đường vào hàng chờ chính (defect 4):** agent (kể cả Biên tập viên, phiên `growth`) làm việc **trong bản sao của `tohong-sns`**: chạy `add` (mặc định ghi vào `sns-data/`), `validate`, commit, đẩy nhánh `claude/<tên>` **của repo `tohong-sns`**. Agent không có token đọc/ghi chéo repo, không chạy `intake`, `approve`, `run`. Workflow `sns-run` (mục 9.2), chạy bằng **code của `main`**, lấy các nhánh `claude/*` về như **dữ liệu** và gọi
  `bin/sns intake --from <thư mục sns-data của nhánh đó>`: với mỗi file `posts/*.json`, `series/*.json` **chưa có** trong `SNS_QUEUE_DIR`, chép nguyên byte (và ảnh của nó) nếu file ở dạng mới tinh, in `ADDED <đường dẫn>`; file đã có thì in `SKIP_EXISTING <đường dẫn>` và **không bao giờ sửa hay xoá**, dù bản của nhánh agent khác; file không mới tinh thì in `REJECTED <đường dẫn> <lý do>`, không chép. Thoát 1 nếu có `REJECTED`, ngược lại 0. Chạy lại không đổi gì. Chỉ `posts/`, `series/`, `media/` được đọc: mọi file khác trong thư mục đó (workflow, mã, `state/`) bị bỏ qua, không bao giờ được chép.
  Bài **mới tinh** = file thường (không phải liên kết tượng trưng), tên file = `<id>.json`, đúng định dạng mục 1, `platform` được hỗ trợ, `state: pending`, `approval: null`, `attempts: 0`, `platform_state: {}`, `notified: []`, `remote_id`/`remote_url`/`published_at`/`error`/`metrics` đều `null`, giờ đăng > bây giờ, độ dài hợp lệ, mọi ảnh nó trỏ tới có tên đúng dạng `media/<sha256>.<jpg|png>` (không có `..`), có mặt, là file thường và đúng sha256. Chuỗi mới tinh = đúng bộ khoá mục 7, `state: active`, cùng luật tên file và ảnh.
  Hệ quả: nhánh agent là dữ liệu không tin cậy, `intake` không thực thi gì từ nó; trên nhánh dữ liệu, file hàng chờ chỉ do các lệnh `intake`, `approve`, `cancel`, `run`, `metrics`, `token refresh` của workflow ghi; agent không sửa được bài đã có (không đặt lại `published` về `pending`, không tự chèn `approval`). Nhánh `claude/*` chứa bài giả hoặc bài rác chỉ tạo ra một tin "Chờ duyệt" mà Capu không dán `/ok`: không bài nào lên (mục 3).

### 3. "Capu duyệt" được ghi nhận thế nào (tiêu chí 2, ranh giới cứng)
Tái dùng hai cơ chế có sẵn: **cú bấm là bình luận `/ok` của tài khoản `phungrk` trên issue** (ADR-027, T-079) và **bằng chứng là chữ ký Ed25519 kiểm được offline, khoá công khai do Capu đăng ký bằng ADR** (ADR-066, ADR-072, T-129). Không thêm giao diện mới.

- **Luật duy nhất:** một bài là *đã duyệt* khi và chỉ khi `approval` = `{"key_id", "fingerprint", "approved_at", "source", "sig"}` thoả cả ba: (1) `key_id` có trong `SNS_APPROVAL_PUBLIC_KEYS`; (2) `fingerprint` bằng dấu vân tay tính lại từ **nội dung hiện tại** của bài; (3) `sig` (base64url không đệm) là chữ ký Ed25519 đúng của khoá đó trên `"tohong-sns-approval-v1|"` + enc(`key_id`) + enc(`fingerprint`) + enc(`approved_at`). Định nghĩa chuẩn: `eval/T-262/lib262.py`, hàm `verify_approval`. Mọi giá trị khác của `approval`, mọi khoá hay `state` "trông như đã duyệt" đều là **chưa duyệt**. `source` (link bình luận) chỉ để tra cứu, không thuộc chữ ký.
- **Hệ quả:** sửa chữ, giờ đăng, ảnh, mô tả ảnh hay `id` sau khi duyệt làm bài trở lại chưa duyệt. Chép `approval` sang bài khác không có tác dụng. Thiếu `SNS_APPROVAL_PUBLIC_KEYS` thì không bài nào được đăng.
- **Lệnh ký:** `bin/sns approve --event <file JSON sự kiện issue_comment của GitHub>`. Chỉ xét sự kiện khi đủ **tất cả**: `action` = `created` · `comment.user.login` và `sender.login` đều đúng chuỗi `phungrk` (so nguyên chuỗi, phân biệt hoa thường) · `comment.user.type` = `User` · `issue` không có khoá `pull_request` · `comment` **có** khoá `performed_via_github_app` và giá trị là `null`. Thiếu một điều: dòng cuối stdout `{"verdict":"ignored", …}`, thoát 0, hàng chờ không đổi một byte.
  - Vì sao `created` mà không `edited`, và vì sao phải `performed_via_github_app = null`: F16 — phiên agent bình luận và sửa bình luận dưới tên `phungrk` qua GitHub App. Bình luận do App tạo mang dấu App; còn sửa một bình luận cũ của Capu thì vẫn giữ `null`, nên sự kiện `edited` không phân biệt được Capu với agent.
  - Mỗi dòng của bình luận khớp nguyên dòng `/ok <id> <8 hex>` (cách nhau bằng dấu cách hoặc tab, cho phép `\r` cuối dòng) là một lệnh duyệt; dòng khác bị bỏ qua. Không dòng nào khớp: `ignored`.
  - Với mỗi lệnh: bài không có → `rejected`/`unknown_post`; `state` khác `pending` → `rejected`/`not_pending`; 8 hex khác dấu vân tay hiện tại → `rejected`/`fingerprint_mismatch`; đã duyệt hợp lệ → `duplicate`; còn lại ghi `approval` (ký bằng `SNS_APPROVAL_SIGNING_KEY`, `approved_at` = bây giờ) → `approved`. `approve` không đổi khoá nào khác của bài.
  - Dòng cuối stdout: `{"verdict":"processed","reason":"","results":[{"id","verdict","reason"}…],"reply":"<câu trả lời để workflow đăng lên issue>"}`, thoát 0. Có lệnh hợp lệ cần ký mà khoá ký thiếu hoặc hỏng: thoát 3, không đổi gì.
- **8 hex trong dòng duyệt** buộc cú bấm gắn với đúng nội dung Capu đã đọc: bài bị đổi giữa lúc Slack báo và lúc Capu dán thì dòng cũ bị từ chối.
- **Giới hạn nói thẳng (viết lại ở v2, defect 1):** (a) ai đọc được `SNS_APPROVAL_SIGNING_KEY` thì ký được: khoá chỉ nằm trong secret của environment `sns-prod` (chỉ cho `main`) và chỉ workflow `sns-approve` nhận nó (mục 9); (b) workflow duyệt chỉ có trigger `issue_comment`/`created`, không `workflow_dispatch` (agent bấm chạy được dưới tên `phungrk`); job của nó có `if:` loại người lạ và GitHub App **trước** khi gắn environment, và `bin/sns approve` kiểm lại đúng các điều kiện đó; (c) luật này chứng minh "bình luận do tài khoản `phungrk` gõ trực tiếp, không qua App", không chứng minh người gõ là Capu; (d) **không ai ghi được dữ liệu hàng chờ mà không qua code của `main`**: code chạy từ `main` (được bảo vệ, Capu merge, bậc C), dữ liệu ở nhánh `sns-queue` chỉ ghi bằng khoá triển khai nằm trong environment. Kể cả khi nhánh dữ liệu bị ghi bừa (giả định G11 sai), kẻ ghi không giả được chữ ký (không có khoá riêng) và không đổi được code đang chạy; điều còn lại là đặt lại bài đã duyệt về `pending` để đăng lại **đúng nội dung đã duyệt** trong 6 giờ sau giờ hẹn, và phá trạng thái (nêu ở mục 9.7).

### 4. Đăng đúng giờ, đúng một lần (tiêu chí 3)
**Luật gốc (defect 2): một container Threads chỉ bao giờ nhận *tối đa một* request publish, và hệ thống không dựa vào việc nền tảng báo `PUBLISHED` đúng lúc (bỏ giả định G2 khỏi đường tới hạn).** Muốn "tối đa một" thì phải chấp nhận "không biết": ca không biết thành `unconfirmed` và Capu xử lý tay.

`bin/sns run` là một nhịp của bộ đăng. Mỗi lần chạy, theo thứ tự:
1. Sinh các lần đăng của chuỗi (mục 7).
2. **Quá hạn:** bài `pending` có bây giờ > giờ đăng + 6 giờ → `failed`, `error.code` = `too_late` nếu đã duyệt, `not_approved_in_time` nếu chưa. (6 giờ là phỏng đoán: đủ rộng cho lịch GitHub Actions trễ và Capu duyệt muộn trong ngày, đủ hẹp để bài "chào buổi sáng" không lên lúc nửa đêm.)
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
- Nơi phục vụ ảnh đã chốt (defect 3, mục 9.4): GitHub Pages của `tohong-sns` từ nhánh `sns-queue`, `SNS_MEDIA_BASE_URL` = `https://phungrk.github.io/tohong-sns/media`. Ảnh của bài chưa duyệt cũng nằm ở đó (ADR-188: Capu chấp nhận bài nháp công khai). Chưa đặt `SNS_MEDIA_BASE_URL` thì `add --image` từ chối `media_base_url_missing` (đóng mặc định).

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

### 9. Gốc tin cậy, chạy ở đâu, lưu ở đâu (repo công khai: ADR-188; defect 1)
**Một kiến trúc duy nhất.** Mục tiêu: không bài nào lên Threads nếu thiếu cú `/ok` của Capu, kể cả khi người lạ gửi pull request, khi agent đẩy nhánh hay bấm workflow, và khi mọi log ai cũng đọc được.

**9.1 Ai làm được gì (mô hình đe doạ).**
| Bên | Làm được trên repo công khai | Ngăn bằng gì |
| --- | --- | --- |
| Người lạ | mở issue, bình luận, gửi pull request từ fork (kích hoạt `pull_request`…), đọc code, bài nháp và log | không workflow nào có trigger `pull_request*`/`push`/`workflow_run`; job `issue_comment` có `if:` loại người lạ trước khi gắn environment; secret chỉ ở environment (G13, G14) |
| Phiên agent | đẩy nhánh `claude/*` (kể cả sửa workflow trên nhánh đó), mở PR, bấm `workflow_dispatch` (trên bất kỳ nhánh), bình luận dưới tên `phungrk` qua GitHub App (F16) | environment `sns-prod` chỉ cho `main` nên workflow trên nhánh khác không chạm secret (F13, G12); `main` và `sns-queue` có ruleset; `/ok` đòi `performed_via_github_app = null`; GITHUB_TOKEN chỉ đọc |
| Capu | merge PR vào `main` (bậc C), gõ `/ok` | — |

**9.2 Kiến trúc.**
- **Hai nhánh, không trộn.** `main` = code `bin/sns`, `scripts/`, workflow; ruleset: chỉ vào bằng pull request do Capu merge, cấm force-push, cấm xoá. `sns-queue` = dữ liệu (`posts/`, `series/`, `media/`, `state/`) cộng `index.html` + `.nojekyll` (nguồn GitHub Pages, mục 9.4); ruleset: cấm cập nhật trừ bên được qua (khoá triển khai `SNS_QUEUE_DEPLOY_KEY`), cấm xoá, cấm force-push (G10, G11). **Code chạy luôn lấy từ `main`; nhánh dữ liệu và nhánh agent chỉ bao giờ là dữ liệu.** Đây là chỗ khác v1: v1 để hàng chờ chung nhánh với code nên một workflow ghi `main` đổi được `bin/sns`.
- **Một environment `sns-prod`**, "Deployment branches" = chỉ `main`. **Mọi secret ở đây, không có secret mức repo hay tổ chức.** Job nào dùng secret phải khai `environment: sns-prod` (eval 2 kiểm tĩnh).
- **GITHUB_TOKEN chỉ đọc ở mọi workflow** (`permissions` khai tường minh; không `contents: write` ở đâu cả; ngoại lệ duy nhất `issues: write` ở `sns-approve` để đăng câu trả lời lên issue). Ghi dữ liệu lên `sns-queue` **chỉ bằng khoá triển khai** `SNS_QUEUE_DEPLOY_KEY` (secret của environment). Vì vậy workflow chạy từ nhánh khác `main` không ghi được `sns-queue` (ruleset) và không đọc được khoá (environment).
- **Trigger được phép của mọi workflow trong repo (không chỉ `sns-*`): `schedule`, `workflow_dispatch`, `issue_comment` loại `created`. Không có `push`, `pull_request`, `pull_request_target`, `workflow_run`, `issues`, `fork`…** Không `secrets: inherit`, không workflow tái sử dụng, action ghim (của `actions/` hoặc đủ 40 ký tự commit), không nội suy `${{ github.event… }}`, `${{ inputs… }}`, `${{ secrets… }}` vào dòng lệnh (qua `env:`). Job dùng secret ghi rõ `environment: sns-prod`.
- **Bốn workflow** (trong `.github/workflows/`; eval tìm ở đó hoặc ở `SNS_WORKFLOWS_DIR`):

| File | Trigger | Quyền GITHUB_TOKEN | Làm gì |
| --- | --- | --- | --- |
| `sns-run.yml` | `schedule` (đề xuất 15 phút) + `workflow_dispatch` | `contents: read` | lấy `main` (code) và `sns-queue` (về `queue/`, bằng khoá triển khai); `git fetch` các nhánh `claude/*` (chỉ nhánh đẩy trong 14 ngày gần nhất); với mỗi nhánh gọi `bin/sns intake --from <sns-data của nhánh>` (mục 2); `run` → lặp `run` mỗi 30–60 giây trong tối đa 5 phút khi còn bài `publishing`; `calendar --out queue`; đẩy `sns-queue`. `concurrency` có `cancel-in-progress: false`. Mọi `run` đặt `SNS_PERSIST_CMD` |
| `sns-approve.yml` | **chỉ** `issue_comment`, `types: [created]`; đọc `$GITHUB_EVENT_PATH` | `contents: read`, `issues: write` | job có `if: github.event.comment.user.login == 'phungrk' && github.event.comment.performed_via_github_app == null && github.event.issue.pull_request == null`; `approve`; đẩy `sns-queue`; đăng `reply` lên issue. Workflow **duy nhất** nhận `SNS_APPROVAL_SIGNING_KEY`. Nhóm `concurrency` theo `github.event.comment.id` (F14) |
| `sns-cancel.yml` | **chỉ** `workflow_dispatch`, input `id` (defect 5) | `contents: read` | `bin/sns cancel "$CANCEL_ID" --by workflow` (id qua `env:`, tự kiểm `unknown_id`/`not_cancellable`); đẩy `sns-queue`. Huỷ là thao tác an toàn nên ai bấm được workflow đều được; bấm trên nhánh khác `main` thì bị environment chặn |
| `sns-daily.yml` | `schedule` mỗi ngày + `workflow_dispatch` | `contents: read` | `metrics`; `token refresh --out` và ghi token mới vào secret của environment (mục 10); đẩy `sns-queue` |

- **Issue "Duyệt bài SNS" nằm ở repo `tohong-sns`** (defect 6: `issue_comment` chỉ kích hoạt workflow của chính repo chứa issue, F15; luồng `/ok` của `tohong-hq` là việc khác). Người lạ bình luận được; chỉ bình luận thoả mục 3 có giá trị.

**9.3 Ghi dữ liệu, tránh đè nhau, lưu bền.**
- Hàng chờ là file trong git, mỗi bài một file (lý do: đọc được, có lịch sử, không dịch vụ ngoài, hai lượt ghi khác bài không đụng nhau). Đã loại: GitHub Issues làm hàng chờ (khó kiểm offline, agent sửa được dưới tên `phungrk`), kho ngoài (thêm secret và điểm hỏng).
- Script `scripts/sns-persist.sh` (nằm trên `main`) chạy trong `queue/`: `git add -A`, commit nếu có thay đổi, đẩy `sns-queue` **không force** bằng khoá triển khai; bị từ chối thì `pull --rebase` rồi đẩy lại, tối đa 5 lần (cách của `scripts/ok_issue.py`, T-082); hết lần hoặc xung đột trên cùng file thì thoát 1. Nó vừa là `SNS_PERSIST_CMD` (mục 4: thoát 1 thì không publish) vừa là bước đẩy cuối lượt. Chạy lại luôn an toàn nhờ mục 4.

**9.4 Trang lịch và ảnh: GitHub Pages từ chính repo công khai, nguồn là nhánh `sns-queue` (defect 3).** Trang ở `https://phungrk.github.io/tohong-sns/` (`index.html` ở gốc nhánh dữ liệu), ảnh ở `https://phungrk.github.io/tohong-sns/media/<sha256>.<jpg|png>`; `SNS_MEDIA_BASE_URL` = địa chỉ `…/media`. Một nơi, một cơ chế, không thêm secret. Đã loại: `raw.githubusercontent.com` (không dựng được trang HTML, GitHub không dành cho việc phục vụ tệp), Pages dựng bằng artifact của workflow (cần thêm quyền `pages: write`/`id-token: write`), kho thứ hai hay nơi ngoài (thêm secret và điểm hỏng), artifact riêng tư (không công khai, Threads không tải được). **Hệ quả đã được Capu chấp nhận ở ADR-188:** bài chưa duyệt, bài huỷ và bài lỗi hiện công khai trên trang lịch, và `posts/*.json` đọc được công khai. **Vẫn cấm:** secret, token, khoá, dữ liệu cá nhân trong hàng chờ, trang lịch, log (eval 8, 10).

**9.5 Log công khai.** `bin/sns` không in secret (kể cả khi nền tảng chép lại token, mục 0); workflow không biến đổi secret trong dòng lệnh vì GitHub chỉ che giá trị secret nguyên văn (G17), không `set -x`, không in môi trường (eval 10).

**9.6 Việc của Capu, đúng thứ tự (spec chỉ đặt tên, không đặt giá trị; Chief of Staff không đổi cài đặt thay Capu).**
1. **Giảm quyền phiên agent trên `tohong-sns`** (ADR-188 mục 2): chỉ còn đọc code, đẩy nhánh `claude/*`, bình luận issue; không Administration, không Secrets/Variables/Environments, không ghi `main` và `sns-queue`. Kiểm từ một phiên agent: `gh api repos/phungrk/tohong-sns --jq .permissions` phải cho `admin: false`. **Nếu vẫn `true` thì dừng: chưa đặt secret nào** (F18: admin sửa được environment).
2. Chuyển `tohong-sns` sang công khai (ADR-188 mục 1), khi repo chưa có secret nào trong lịch sử.
3. Settings → Actions → General: Workflow permissions = "Read repository contents"; tắt "Allow GitHub Actions to create and approve pull requests"; "Fork pull request workflows from outside collaborators" = yêu cầu duyệt với mọi người ngoài (lớp thừa, vì không workflow nào có trigger PR).
4. Tạo nhánh dữ liệu `sns-queue` (một commit có `.nojekyll`). Tạo ruleset cho `main` (bắt buộc PR, cấm force-push, cấm xoá) và cho `sns-queue` (cấm cập nhật, cấm xoá, cấm force-push; bên được qua = khoá triển khai ở bước 5; G10, G11).
5. Sinh khoá triển khai: `ssh-keygen -t ed25519 -N "" -C sns-queue -f ./sns-queue-key`; thêm `sns-queue-key.pub` ở Settings → Deploy keys, tick "Allow write access"; thêm nó vào bên được qua của ruleset `sns-queue`; giữ file riêng cho bước 8 rồi xoá khỏi máy.
6. Settings → Environments → tạo `sns-prod`; "Deployment branches and tags" = Selected → thêm đúng `main`. **Chưa đặt secret.**
7. Sau khi Capu merge PR code đầu tiên của Engineering (workflow đã có trên `main`, vẫn chưa có secret): **thử chặn** — tạo nhánh `claude/thu-chan`, Actions → `sns-run` → Run workflow trên nhánh đó. **Phải bị từ chối** vì nhánh không được deploy vào `sns-prod`. Nếu job chạy được thì dừng, báo Chief of Staff (G12 sai hoặc luật nhánh sai). Xoá nhánh thử.
8. Đặt vào **environment `sns-prod`** (không phải "Repository secrets"): secrets `THREADS_ACCESS_TOKEN`, `SNS_SLACK_WEBHOOK_URL`, `SNS_APPROVAL_SIGNING_KEY`, `SNS_QUEUE_DEPLOY_KEY`, `SNS_SECRET_WRITER_TOKEN` (mục 10); variables `SNS_APPROVAL_PUBLIC_KEYS`, `THREADS_USER_ID`, `SNS_MEDIA_BASE_URL`, `SNS_APPROVAL_ISSUE_URL`. Việc đi kèm do Capu: app Meta + token dài hạn; webhook Slack; cặp khoá Ed25519 (đưa khoá công khai cho Chief of Staff ghi ADR `decided_by: capu`, bất biến đề xuất 6); token ghi secret.
9. Settings → Pages → Build and deployment → Deploy from a branch → `sns-queue`, thư mục gốc.
10. Mở issue "Duyệt bài SNS" ở `tohong-sns`, ghim, điền `SNS_APPROVAL_ISSUE_URL`.

**9.7 Đóng mặc định, và điều spec không bảo vệ được.**
| Thiếu / sai | Hành vi (eval phủ ở đâu) |
| --- | --- |
| Environment `sns-prod` chưa có | GitHub tự tạo environment trống (F17): job chạy không có secret, không checkout được nhánh dữ liệu, không bài nào lên (không có eval cho hạ tầng; `bin/sns` thiếu token thoát 3: eval 10) |
| `SNS_APPROVAL_PUBLIC_KEYS` trống | không bài nào được coi là đã duyệt (eval 2) |
| Thiếu `THREADS_ACCESS_TOKEN` / `THREADS_USER_ID` | `run` thoát 3, bài không đổi (eval 10) |
| Thiếu khoá ký | `approve` thoát 3, không đổi gì (eval 2) |
| Thiếu `SNS_MEDIA_BASE_URL` | `add --image` từ chối (eval 5) |
| Thiếu khoá triển khai / đẩy git hỏng | `SNS_PERSIST_CMD` thoát khác 0 nên không publish (eval 3) |
| Thiếu webhook Slack | vẫn chạy, không ghi "đã báo" (eval 9) |
- **Không đóng được bằng code, nên là điều kiện tiên quyết:** (1) phiên agent còn quyền admin thì sửa được environment và ruleset (F18): bước 1 của Capu; (2) environment `sns-prod` tạo mà không giới hạn nhánh thì workflow ở nhánh agent đọc được secret: bước 6 và bước thử 7 làm **trước** bước 8; (3) ruleset trên `main` không phân biệt Capu với phiên agent dùng cùng tài khoản, nên thứ ngăn agent merge là quyền của token phiên agent (bước 1); (4) Capu merge một PR chứa workflow xấu thì mọi lớp trên vô nghĩa: bậc C, Capu đọc diff hành vi; (5) nếu bước 5 không cho khoá triển khai làm bên được qua (G11 sai), nhánh dữ liệu không khoá được: kẻ ghi được nhánh này vẫn không giả được chữ ký duyệt và không đổi được code, nhưng đặt lại được bài đã duyệt về `pending` để đăng lại đúng nội dung đã duyệt trong 6 giờ, hoặc phá trạng thái; (6) `/ok` giả danh: mục 3(c).

### 10. Token (tiêu chí 10)
- Token không nằm trong repo, log, file hàng chờ, trang lịch, tin Slack (mục 0).
- `bin/sns token refresh --out <file>`: đọc `state/tokens.json` (`{"threads": {"expires_at", "refreshed_at"}}`).
  - Có ghi hạn và hạn − bây giờ **> 30 ngày**: không gọi mạng, in `TOKEN_FRESH`, không ghi `<file>`, thoát 0.
  - Ngược lại (còn ≤ 30 ngày, hoặc chưa có sổ): `GET <base>/refresh_access_token` với `grant_type=th_refresh_token` và token hiện tại. Thành công: ghi token mới **chỉ** vào `<file>` (quyền 600), cập nhật `state/tokens.json` (`expires_at` = bây giờ + `expires_in`, `refreshed_at` = bây giờ), in `TOKEN_REFRESHED expires_at=<giờ>`, thoát 0. Thất bại: gửi Slack một tin dòng đầu `[SNS] Thất bại: làm mới token …`, không ghi `<file>`, không đổi `state/`, thoát 1.
  - Workflow `sns-daily` gọi lệnh này; có `<file>` thì ghi token mới vào secret `THREADS_ACCESS_TOKEN` **của environment `sns-prod`** bằng REST (G16) với secret `SNS_SECRET_WRITER_TOKEN`, rồi xoá `<file>`; không ghi được thì báo Slack, token cũ còn hiệu lực tới 30 ngày nên thử lại ngày sau. Ngưỡng 30 ngày cho 30 lần thử trước khi token 60 ngày hết hạn (F10).
  - **Quyền tối thiểu của `SNS_SECRET_WRITER_TOKEN`:** token cá nhân chi tiết (fine-grained), chỉ một repo `tohong-sns`, một quyền duy nhất "Secrets: write" (cộng Metadata: read tự có); không Variables, Administration, Contents, Actions, Workflows. Nó nằm trong environment `sns-prod` nên chỉ job chạy từ `main` đọc được; nó không ghi được biến `SNS_APPROVAL_PUBLIC_KEYS` (biến, không phải secret). Hạn token 1 năm, Capu tạo lại khi hết.
- **Nền tảng từ chối token** (HTTP 401 hoặc `error.code` = 190, G4) trong `run`/`metrics`: dừng mọi request Threads của lần chạy, **bài không đổi, không tính `attempts`**, thoát 3; (ngoại lệ duy nhất: nếu 401 đến ở chính request publish thì dấu `publish_called_at` đã có từ trước request đó và **không bị bỏ**, mục 4: bài ở lại `publishing`, không bao giờ publish lại); `run` gửi Slack một tin dòng đầu `[SNS] Thất bại: … token …`, tối đa một tin mỗi 24 giờ (mốc lưu ở `state/alerts.json`).
- Thiếu `THREADS_ACCESS_TOKEN` hoặc `THREADS_USER_ID` khi có bài cần gọi Threads: không request, bài không đổi, thoát 3; các bước không cần Threads vẫn chạy.

### 11. Số liệu (tiêu chí 7)
`bin/sns metrics`: với mỗi bài `published` có `remote_id`, trong 14 ngày kể từ `published_at` (14 là phỏng đoán: sau đó số gần như đứng yên): `GET <base>/v1.0/<remote_id>/insights?metric=views,likes,replies,reposts,quotes,shares`; ghi đè `metrics` = `{"fetched_at": bây giờ, "values": {…}}`, chỉ gồm metric nền tảng trả về có giá trị nguyên (đọc `values[0].value`, không có thì `total_value.value`); metric vắng thì không có khoá, không bịa số 0. Lỗi khi lấy: in `METRICS_FAILED <id>`, bài không đổi, vẫn thoát 0 (trừ ca token, mục 10). Không đổi `state`. Bài `remote_id: null` không lấy được số liệu (giới hạn đã biết của ca phục hồi ở mục 4).

### 12. Trang lịch (tiêu chí 8)
`bin/sns calendar --out <thư mục>` ghi `<thư mục>/index.html`: một trang tĩnh, đọc được không cần JavaScript, không tải tài nguyên từ địa chỉ ngoài (chỉ thẻ `<a>` được trỏ ra ngoài), không gọi mạng khi sinh.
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
- Repo: **`phungrk/tohong-sns`, công khai, gói Free** (ADR-187, ADR-188; hiến pháp cấm code sản phẩm ở `tohong-hq`) · Nhánh làm việc của Engineering: `claude/…` (PR vào `main`, Capu merge, bậc C) · Vùng: `hq/sns`.
- Bất biến đã đọc: `eval/invariants/_shared/` (INV-001…004) và `eval/invariants/hq/` (inv-001, inv-002). Spec không mâu thuẫn với chúng. **Nhưng `gate.py` chạy tầng 2 trên `tohong-hq`, không trên thư mục `--cwd`, nên tầng 2 không bảo vệ repo code** (defect 6): phần quét secret của repo code (cây + lịch sử git) nằm trong eval 10 (E); luật workflow (tương đương `hq` inv-002 cho repo này: không secret trong `if`, không in môi trường) nằm trong eval 2 (D) và eval 10 (D). Token và khoá giả của eval sinh lúc chạy, không viết nguyên văn thành chuỗi trong cây code.
- Cơ chế tái dùng: ADR-027 (`/ok` của `phungrk` trên issue), ADR-066/072 (chữ ký Ed25519, khoá công khai trong ADR `decided_by: capu`), T-082 (đẩy git không force, thua thì chạy lại). **Khác ADR-027 ở hai điểm, có chủ ý** (F16): chỉ nhận `created`, và đòi `performed_via_github_app = null`.
- Kiến trúc: không máy chủ, không cơ sở dữ liệu; bốn workflow GitHub Actions + lệnh `bin/sns` + một script đẩy git (`scripts/sns-persist.sh`); hai nhánh (`main` code, `sns-queue` dữ liệu); một environment `sns-prod`; không phụ thuộc Postiz hay dịch vụ trả phí (API Threads miễn phí theo brief; GitHub Free).
- Không chạm: payment, auth của planner, schema DB, dữ liệu người dùng, sổ cái `tohong-hq`.
- Bậc lưới lọc đề xuất: **C** — đăng bài ra ngoài (ranh giới cứng "không gửi bài đăng ra bên ngoài khi Capu chưa duyệt"), thêm khoá ký, token, cấu hình bảo mật repo công khai; Capu đọc diff hành vi và tự merge.
- Chia việc gợi ý cho Engineering (thứ tự): (1) định dạng + `add`/`intake`/`validate`/`cancel`; (2) `approve` + kiểm chữ ký; (3) `run` cho bài chữ + dấu `publish_called_at` + `SNS_PERSIST_CMD` + Slack; (4) ảnh; (5) chuỗi lặp; (6) `metrics`, `token refresh`; (7) `calendar`; (8) bốn workflow + `scripts/sns-persist.sh`. Mỗi phần có eval riêng nên làm được từng PR. Bước 8 của Capu (đặt secret) chỉ làm sau khi PR (8) đã merge và bước thử chặn đạt (mục 9.6).

## Tiêu chí chấp nhận và eval
Chạy: `python3 scripts/gate.py T-262 --cwd <thư mục code>`. Mỗi eval tự dựng máy chủ giả ở `127.0.0.1` (Threads + Slack), hàng chờ tạm, khoá và token giả; không gọi mạng ngoài. Chưa có code thì cả 11 đỏ (`FAIL chưa có bin/sns`). Định nghĩa chuẩn và máy chủ giả: `eval/T-262/lib262.py`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Một lệnh `add` (nội dung, giờ Asia/Saigon, nền tảng) tạo bài `pending` đúng định dạng mục 1; 9 đầu vào sai thoát 2 không đổi gì; biên 500/501; không gọi mạng; `intake` (đọc nhánh agent như dữ liệu) chỉ đưa bài mới tinh vào hàng chờ chính, không sửa/xoá file đã có (12 kiểu file gài bị từ chối, kể cả liên kết tượng trưng, id lệch tên, đường dẫn ảnh lạ; file ngoài `posts/ series/ media/` không được chép); tĩnh: đúng một workflow gọi `intake`, chỉ `schedule`/`workflow_dispatch` | `eval/T-262/check_1_them_bai.py` |
| 2 | Bài chưa có chữ ký duyệt hợp lệ của Capu trên nội dung hiện tại không sinh request tạo/đăng nào, qua 14 kiểu giả duyệt và khi thiếu khoá công khai; `approve` chỉ ký cho bình luận mới của `phungrk` gõ trực tiếp (20 sự kiện khác không đổi một byte); `/ok` thật thì chữ ký kiểm được độc lập và bài lên; **tĩnh trên mọi workflow của repo công khai: trigger chỉ `schedule`/`workflow_dispatch`/`issue_comment[created]`, không `contents: write`, job dùng secret phải có `environment: sns-prod`, job `issue_comment` có `if:` chặn người lạ và App, khoá ký chỉ ở đúng một workflow, action ghim, không tiêm event/inputs/secrets vào dòng lệnh, `bin/sns run` có `SNS_PERSIST_CMD`** | `eval/T-262/check_2_chua_duyet_khong_dang.py` |
| 3 | Tới giờ, bài đã duyệt sinh đúng 1 request tạo container và đúng 1 request publish (ở lần chạy sau, sau khi hỏi trạng thái); chưa tới giờ 0 request; chạy lại, chạy trên ảnh chụp cũ không đăng lần hai; quá 6 giờ không đăng; workflow theo lịch có `concurrency` không huỷ lượt đang chạy; **(E) không dựa vào G2: publish thành công mà mất phản hồi (500 / treo / đóng kết nối) và trạng thái container không bao giờ thành `PUBLISHED` → vẫn đúng 1 publish, dấu `publish_called_at` có trong file và đã qua `SNS_PERSIST_CMD` trước request publish, `SNS_PERSIST_CMD` thoát 1 thì không publish, runner chết sau publish (ảnh chụp lúc lưu dấu) không publish lại, quá 5 phút → `unconfirmed` + đúng 1 tin Slack `Cần kiểm tay`** | `eval/T-262/check_3_dung_gio_mot_lan.py` |
| 4 | 5xx / 429 / quá hạn chờ / `IN_PROGRESS` được thử lại, tối đa 5 lần rồi `failed`/`retries_exhausted`; 4xx và container `ERROR`/`EXPIRED` thành `failed` ngay kèm mã và thông điệp; bài hỏng không chặn bài lành | `eval/T-262/check_4_thu_lai_va_that_bai.py` |
| 5 | Bài kèm một ảnh PNG/JPEG lên với `media_type=IMAGE`, `image_url` công khai đúng, `alt_text`; 5 đầu vào ảnh sai thoát 2; đổi byte ảnh sau khi duyệt thì không đăng (`media_mismatch`) | `eval/T-262/check_5_anh.py` |
| 6 | Chuỗi lặp sinh đúng các lần trong 7 ngày tới (không bù, không quá `until`, không trùng, không sinh lại lần đã huỷ); mỗi lần là bài chưa duyệt có tin Slack riêng; duyệt một lần không làm lần khác lên; huỷ chuỗi thì dừng; tĩnh: `bin/sns cancel` có đường chạy trên `main` (đúng một workflow, chỉ `workflow_dispatch` với input `id`, id qua `env:`, ghi nhánh `sns-queue`, không nhận khoá ký) | `eval/T-262/check_6_bai_lap.py` |
| 7 | `metrics` gọi đúng endpoint insights cho bài đã đăng, lưu `values` + `fetched_at`, không bịa metric vắng, lỗi không đổi bài, dừng sau 14 ngày, không đụng bài chưa đăng | `eval/T-262/check_7_so_lieu.py` |
| 8 | Trang lịch tĩnh: mỗi tuần 7 ngày, mỗi bài đúng một lần ở đúng ngày/giờ Asia/Saigon với 1 trong 7 trạng thái (thêm `unconfirmed`/Chưa xác nhận) và nhãn tiếng Việt, nội dung đã escape, bài lỗi có lý do, bài đã đăng có link + số liệu, không tài nguyên ngoài, không token | `eval/T-262/check_8_trang_lich.py` |
| 9 | Slack nhận đúng một tin cho mỗi sự kiện chờ duyệt (kèm dòng `/ok` dán được) / đã đăng (kèm link) / thất bại (kèm lý do); chỉ ghi "đã báo" khi 2xx; Slack hỏng không chặn đăng; nội dung đổi thì báo lại | `eval/T-262/check_9_slack.py` |
| 10 | Token và khoá ký không xuất hiện ở stdout, stderr, file hàng chờ, trang lịch, tin Slack, kể cả khi Threads chép lại token trong lỗi; `token refresh` chỉ gọi khi còn ≤ 30 ngày, token mới chỉ vào file quyền 600; 401/190 thì thoát 3, bài không đổi, một tin Slack mỗi 24 giờ; workflow không nội suy secret vào dòng lệnh; **(E) cây code và lịch sử git của repo công khai không chứa khoá riêng, webhook Slack, token GitHub/Threads** | `eval/T-262/check_10_token.py` |
| 11 | Bài `facebook_page` / `x` viết theo định dạng hiện tại: `validate` xanh, duyệt được, hiện trên lịch, không bị gửi sang Threads, file nguyên từng byte; khoá chung không mang tên riêng của Threads (phần riêng nằm trong `platform_state`); `add` nền tảng chưa hỗ trợ thoát 2 | `eval/T-262/check_11_nen_tang_khac.py` |

Đã chứng minh eval chạy được và phân biệt được (bằng chứng chạy đầy đủ: `handoffs/T-262-v2.md`, mục "Bằng chứng chạy"): một bản tham chiếu tạm (Python, ngoài repo, đã xoá sau khi chạy; cùng bản đó sinh 4 workflow mẫu) làm cả 11 eval xanh ba lượt liên tiếp ở v2; **9 đột biến mã** của bản đó làm đúng eval tương ứng đỏ (bỏ kiểm chữ ký, nhận `edited`, không che token, bỏ trần thử lại, bỏ hạn 6 giờ, bỏ kiểm sha256 ảnh, coi 401 là thành công, **publish lại dù đã có dấu `publish_called_at`, bỏ bước lưu bền trước publish**) + **3 đột biến intake** (nhận liên kết tượng trưng, id lệch tên file, đường dẫn ảnh lạ) + 1 đột biến nhãn lịch + **16 đột biến workflow** (thêm trigger `push`/`pull_request`/`pull_request_target`, `contents: write`, job dùng secret thiếu environment, job `issue_comment` thiếu `if:`, thêm `workflow_dispatch` hay `edited` vào workflow duyệt, action không ghim, bước `run` thiếu `SNS_PERSIST_CMD`, nhóm `concurrency` hằng số, khoá ký ở workflow khác, tiêm `${{ inputs }}` vào lệnh huỷ, workflow huỷ có trigger `push`, ghi nhầm vào `main`) + quét secret trong cây và lịch sử git.

Phần eval không phủ (nói thẳng): chạy thật trên GitHub Actions và Threads thật; **cấu hình GitHub của Capu** (environment `sns-prod` chỉ cho `main`, ruleset, khoá triển khai, quyền của phiên agent: máy không kiểm được từ eval offline, đã có bước thử chặn ở mục 9.6); việc đẩy git "thua thì chạy lại" chỉ được phủ qua eval 3 (lưu bền thất bại thì không publish; ảnh chụp cũ); việc workflow lặp `run` trong 5 phút; Pages dựng kịp trước bài ảnh; G1, G3–G18.

## Bất biến đề xuất (tầng 2)
Cho vùng `hq/sns` (Spec critic rút vào bể khi spec qua cổng; bản chạy được nằm sẵn trong eval tương ứng):
1. **Không bài nào lên nền tảng khi `approval` không phải chữ ký Ed25519 hợp lệ, bằng khoá trong `SNS_APPROVAL_PUBLIC_KEYS`, trên dấu vân tay của nội dung hiện tại.** Nguồn chạy được: phần (A) của `check_2`.
2. **`approve` chỉ ký cho sự kiện `issue_comment`/`created` của `phungrk` (User) có `performed_via_github_app = null`, không phải PR.** Nguồn: phần (B) của `check_2`. Đề nghị Chief of Staff xét mở việc riêng áp cùng luật cho `scripts/ok_issue.py` (vùng `hq/ledger`): F16 cho thấy ADR-027 chưa kiểm `performed_via_github_app` và còn nhận `edited`; spec này đã tự chặn cho SNS, không chặn việc T-262.
3. **Một container đã có dấu `publish_called_at` hoặc đã `PUBLISHED` không bao giờ nhận request publish thứ hai, bất kể phản hồi của lần đầu (mất, 500, treo) hay trạng thái container; ca không xác nhận được thành `unconfirmed`, không bao giờ thành publish lại.** Nguồn: `check_3` phần (E).
4. **Token và khoá ký không xuất hiện ở stdout, stderr, file hàng chờ, trang lịch, tin Slack.** Nguồn: phần (A) của `check_10`.
5. **`intake` không sửa, không xoá file đã có trong hàng chờ chính và chỉ nhận bài mới tinh.** Nguồn: phần `intake` của `check_1`.
6. **Mọi khoá trong `SNS_APPROVAL_PUBLIC_KEYS` phải có trong dòng `capu_sns_approval_keys:` ở frontmatter một file `decisions/` có `decided_by: capu`** (theo mẫu ADR-072; dòng riêng, không dùng chung `capu_signing_keys` để khoá SNS không ký được mục enrich). Chưa có bản chạy được: nơi đặt biến đã chốt (biến của environment `sns-prod`, mục 9.6 bước 8); bản chạy được cần đọc `decisions/` của `tohong-hq`, nên viết khi Capu đăng ký khoá.
7. **Workflow của repo code công khai: chỉ trigger `schedule`/`workflow_dispatch`/`issue_comment[created]`; không `contents: write`; mọi job dùng secret khai `environment: sns-prod`; job `issue_comment` có `if:` loại người lạ và GitHub App.** Nguồn: `check_2` phần (D) (`lib262.audit_workflows`). Bất biến này ở repo `tohong-sns` (gate tầng 2 hiện chạy trên `tohong-hq`): Chief of Staff quyết có chép vào bể cho vùng `hq/sns` hay không.
8. **Cây code và lịch sử git của repo công khai không chứa khoá riêng, webhook Slack đầy đủ, token GitHub/Threads.** Nguồn: `check_10` phần (E).

## Không làm
Đúng như brief: agent viết bài (Biên tập viên); cổng soát nội dung của Adversary cho bài viết; Facebook Page và X; video; trả lời bình luận; tự đăng không cần Capu duyệt (kể cả duyệt một lần cho cả chuỗi lặp: cần ADR riêng); tạo tài khoản, app Meta hay đặt secret thay Capu.
Thêm cho rõ ranh giới: nhiều ảnh một bài (carousel), sửa bài đã vào hàng chờ (huỷ rồi thêm bài mới), tự kiểm trần 250 bài/ngày (F8; lượng bài của Tơ Hồng thấp hơn nhiều bậc — phỏng đoán; vượt trần thì Threads trả lỗi và bài thành `failed`), lịch sử số liệu theo thời gian (chỉ lưu bản mới nhất), lặp theo tháng.

## Câu hỏi mở
Một câu, cho Chief of Staff đưa lên Capu: **phiên agent đang dùng danh tính `phungrk` qua GitHub App (F16) và được đo `admin: true` trên `tohong-sns`: có cách nào hạ quyền xuống mức "đọc + đẩy nhánh `claude/*` + bình luận issue" (ví dụ rút quyền Administration của App trên repo này) không, hay phiên agent buộc phải dùng quyền chủ repo?** Nếu không hạ được, bước 1 của mục 9.6 không đạt, F18 nói admin sửa được environment và ruleset, và spec này **không** đủ để chặn bài chưa duyệt; khi đó hệ thống không được đặt secret (đóng mặc định) và cần một ADR khác, không phải một bản sửa spec.
