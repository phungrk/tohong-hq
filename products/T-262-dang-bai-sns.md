# Spec T-262: dang-bai-sns

> v1 · Spec Writer (product) · 2026-11-30 · bậc C · vùng `hq/sns` · đợt đầu chỉ Threads · repo chứa code **chưa chốt** (Chief of Staff đang hỏi Capu): spec định nghĩa một hợp đồng dòng lệnh, eval chạy bằng `python3 scripts/gate.py T-262 --cwd <thư mục code>` ở bất kỳ repo nào.

## Ý định
Capu (29–30/11/2026, phiên claude.ai Project Tohong; `board/T-262.md`): Tơ Hồng có hệ thống của riêng mình để agent đưa bài vào hàng chờ và bài **đã được Capu duyệt** tự lên Threads đúng giờ, thay cho Postiz; chạy bằng GitHub Actions, không máy chủ.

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
| F13 | GitHub: secret của một environment chỉ tới được job khai environment đó; environment giới hạn được nhánh nào được chạy; **gói Free chỉ có environment secret ở repo công khai** | https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments |
| F14 | GitHub: mỗi nhóm `concurrency` chỉ một lượt chạy; lượt đang chờ cũ bị huỷ và thay bằng lượt mới | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency |
| F15 | GitHub: `issue_comment` chỉ kích hoạt workflow có trên nhánh mặc định | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows |
| F16 | **Phiên agent bình luận lên GitHub dưới tên `phungrk`.** Đo 2026-11-30: `gh api user` trong phiên cloud trả `phungrk User`; 18 bình luận gần nhất do agent viết trên `phungrk/tohong-hq` đều có `user.login = phungrk` và `performed_via_github_app.slug = claude`; bình luận `/ok` Capu tự gõ có `performed_via_github_app = null` | `gh api repos/phungrk/tohong-hq/issues/comments` (đo trực tiếp) |

Giả định (chưa kiểm được từ tài liệu):
- G1 · Container `TEXT` cũng trả trạng thái qua `GET /{container-id}` như container ảnh. Tự tin ~85%.
- G2 · Sau khi publish thành công phía Threads, trạng thái container là `PUBLISHED` ngay ở lần hỏi kế (cách nhau ≥ 30 giây). Tự tin ~80%. Nếu sai: có thể đăng trùng trong đúng ca "publish thành công nhưng mất phản hồi".
- G3 · `GET /{threads-media-id}?fields=id,permalink` trả `permalink` cho bài vừa đăng. Tự tin ~85%. Nếu sai: bài vẫn lên, chỉ thiếu link.
- G4 · Token hết hạn hoặc bị thu hồi trả HTTP 401 hoặc `error.code = 190`. Tự tin ~85% (quy ước chung của Graph API).
- G5 · Giá trị metric nằm ở `values[0].value` (một số metric có thể ở `total_value.value`). Tự tin ~85%; spec đọc cả hai.
- G6 · Token làm mới có thể là chuỗi mới (tài liệu không nói). Spec xử lý như chuỗi mới.
- G7 · Tài khoản Threads của chính Tơ Hồng đăng được khi app chưa qua App Review **nếu tài khoản đó được thêm làm Threads tester và nhận lời** (F11 chỉ nói về tester; brief ghi "tài khoản của chính mình" — hôm nay không tìm được câu xác nhận riêng). Tự tin ~80%.
- G8 · Sự kiện `issue_comment` của GitHub mang trường `comment.performed_via_github_app` giống REST API (F16 đo qua REST). Tự tin ~90%. Spec đóng mặc định: thiếu trường này thì không duyệt.
- G9 · Việt Nam không có giờ mùa hè: Asia/Saigon luôn là UTC+07:00. Tự tin ~99%.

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

- **Không lệnh nào gọi địa chỉ nào khác** ngoài `THREADS_API_BASE` và `SNS_SLACK_WEBHOOK_URL`. `add`, `intake`, `approve`, `cancel`, `calendar`, `validate` không gọi mạng.
- **Token** đi trong header `Authorization: Bearer`, thân form hoặc query của request tới Threads (Engineering chọn); không bao giờ xuất hiện ở stdout, stderr, file hàng chờ, trang lịch hay tin Slack, **kể cả khi phản hồi lỗi của nền tảng chép lại token** (thay bằng `[REDACTED]`).

### 1. Định dạng hàng chờ (không gắn vào Threads)
Hàng chờ là **file JSON trong git** (lý do và cách tránh đè nhau: mục 9). Bố cục `SNS_QUEUE_DIR`: `posts/<id>.json` (mỗi bài một file), `series/<id>.json` (chuỗi bài lặp), `media/<sha256>.<jpg|png>` (ảnh), `state/tokens.json`, `state/alerts.json`.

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

- `id` khớp `^[a-z0-9][a-z0-9-]{2,63}$`, bằng tên file, không trùng. `platform` là chuỗi; **mọi thứ riêng của một nền tảng chỉ nằm trong `platform_state`** (Threads: `container_id`, `container_created_at`). `remote_id`, `remote_url` là mã và link bài trên nền tảng, dùng chung cho mọi nền tảng.
- `state` ∈ `pending` · `publishing` · `published` · `failed` · `cancelled`. **Không có state "đã duyệt"**: duyệt là bằng chứng ở `approval` (mục 3), không phải trạng thái.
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
- **Đường vào hàng chờ chính:** agent chạy `add` trong bản sao của mình rồi đẩy nhánh `claude/…`. Workflow đồng bộ gọi
  `bin/sns intake --from <thư mục hàng chờ của nhánh agent>`: với mỗi file `posts/*.json`, `series/*.json` **chưa có** trong `SNS_QUEUE_DIR`, chép nguyên byte (và ảnh của nó) nếu file ở dạng mới tinh, in `ADDED <đường dẫn>`; file đã có thì in `SKIP_EXISTING <đường dẫn>` và **không bao giờ sửa hay xoá**, dù bản của nhánh agent khác; file không mới tinh thì in `REJECTED <đường dẫn> <lý do>`, không chép. Thoát 1 nếu có `REJECTED`, ngược lại 0. Chạy lại không đổi gì.
  Bài **mới tinh** = đúng định dạng mục 1, `platform` được hỗ trợ, `state: pending`, `approval: null`, `attempts: 0`, `platform_state: {}`, `notified: []`, `remote_id`/`remote_url`/`published_at`/`error`/`metrics` đều `null`, giờ đăng > bây giờ, độ dài hợp lệ, mọi ảnh nó trỏ tới có mặt và đúng sha256. Chuỗi mới tinh = đúng bộ khoá mục 7, `state: active`.
  Hệ quả: trên nhánh chính, file hàng chờ chỉ do các lệnh `intake`, `approve`, `cancel`, `run`, `metrics`, `token refresh` của workflow ghi; agent không sửa được bài đã có (không đặt lại `published` về `pending`, không tự chèn `approval`).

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
- **Giới hạn nói thẳng:** (a) ai đọc được secret `SNS_APPROVAL_SIGNING_KEY` thì ký được: phải đặt nó ở environment của GitHub chỉ cho nhánh chính (mục 9); (b) workflow duyệt chỉ được kích hoạt bằng `issue_comment` — có `workflow_dispatch` thì agent bấm chạy được dưới tên `phungrk`; (c) luật này chứng minh "bình luận do tài khoản `phungrk` gõ trực tiếp, không qua App", không chứng minh người gõ là Capu; (d) agent có quyền ghi thẳng nhánh chính của repo code thì đặt lại được một bài đã duyệt về `pending` để đăng lại **đúng nội dung đã duyệt**, trong 6 giờ sau giờ hẹn (mục 4); `intake` chặn đường qua nhánh agent, không chặn được quyền ghi thẳng.

### 4. Đăng đúng giờ, đúng một lần (tiêu chí 3)
`bin/sns run` là một nhịp của bộ đăng. Mỗi lần chạy, theo thứ tự:
1. Sinh các lần đăng của chuỗi (mục 7).
2. **Quá hạn:** bài `pending` có bây giờ > giờ đăng + 6 giờ → `failed`, `error.code` = `too_late` nếu đã duyệt, `not_approved_in_time` nếu chưa. (6 giờ là phỏng đoán: đủ rộng cho lịch GitHub Actions trễ và Capu duyệt muộn trong ngày, đủ hẹp để bài "chào buổi sáng" không lên lúc nửa đêm.)
3. **Mỗi bài tiến tối đa một bước mỗi lần chạy:**
   - Bài `publishing`: `GET <base>/v1.0/<container_id>?fields=status,error_message`. `FINISHED` → `POST <base>/v1.0/<THREADS_USER_ID>/threads_publish` với `creation_id`; thành công → `published`, `remote_id` = mã trả về, `published_at` = bây giờ, rồi `GET <base>/v1.0/<remote_id>?fields=id,permalink` để ghi `remote_url` (lỗi ở bước này bỏ qua, `remote_url` để `null`). `PUBLISHED` → `published` với `remote_id: null` (**không bao giờ gọi publish lần hai cho container đã `PUBLISHED`**). `IN_PROGRESS` → lỗi tạm thời (mục 5). `ERROR` → `failed`/`container_error` (`message` = `error_message`). `EXPIRED` → `failed`/`container_expired`.
   - Bài `pending`, đã duyệt (mục 3), giờ đăng ≤ bây giờ: `POST <base>/v1.0/<THREADS_USER_ID>/threads` với `media_type=TEXT`, `text` nguyên văn (bài ảnh: mục 6); thành công → `publishing`, `platform_state` = `{"container_id", "container_created_at"}`. **Không gọi publish trong cùng lần chạy.**
4. Gửi tin Slack còn nợ (mục 8).
- Bài chưa tới giờ, chưa duyệt, `published`, `failed`, `cancelled`: không sinh request nào tới Threads.
- Vì sao hai bước ở hai lần chạy: trạng thái `publishing` + `container_id` phải nằm trong git **trước** khi gọi publish; nếu lượt chạy chết sau khi publish, lượt sau thấy container `PUBLISHED` và không đăng lại. Workflow gọi `run`, đẩy lên git, chờ 30 giây (F6), gọi `run` lần nữa, đẩy lên git.
- Mã thoát của `run`: 0 kể cả khi có bài `failed` (đã ghi vào file); 1 nếu có file hàng chờ hỏng (in `SKIP_INVALID <file>`, các bài khác vẫn xử lý); 3 theo mục 10.

### 5. Thử lại và thất bại (tiêu chí 4)
- **Lỗi tạm thời:** không kết nối được, quá hạn chờ, HTTP 5xx, HTTP 429, container `IN_PROGRESS`. Mỗi lần: `attempts` + 1, bài giữ nguyên `state`, lần `run` sau thử lại. Khi `attempts` đạt **5**: `failed`, `error.code` = `retries_exhausted`, kèm `http_status` và `message` của lỗi cuối.
- **Lỗi hẳn:** HTTP 4xx khác 429 (trừ ca token ở mục 10) → `failed` ngay, `error` = `{"code":"rejected_by_platform","http_status",…,"message": <error.message của nền tảng, tối đa 300 ký tự>}`; container `ERROR`/`EXPIRED` như mục 4; ảnh lệch (`media_mismatch`, mục 6).
- Bài `failed` không bao giờ tự chạy lại; muốn đăng lại thì thêm bài mới (và duyệt lại). Lỗi của một bài không chặn bài khác trong cùng lần chạy.

### 6. Ảnh (tiêu chí 5)
- `add --image <file>`: nhận JPEG hoặc PNG (theo byte đầu file, không theo đuôi tên), ≤ 8 MB, **tối đa một ảnh mỗi bài** ở đợt đầu. Ảnh được chép nguyên byte vào `media/<sha256>.<jpg|png>`; `media` của bài ghi `{"kind":"image","file","sha256","alt"}` (`alt` là chuỗi, rỗng nếu không có `--alt`).
- Từ chối (thoát 2): `image_not_found` · `image_bad_format` · `image_too_large` · `too_many_images` · `alt_without_image` · `alt_too_long` (> 1.000 ký tự) · `media_base_url_missing` (có ảnh mà chưa đặt `SNS_MEDIA_BASE_URL`).
- Khi đăng: container gửi `media_type=IMAGE`, `image_url` = `SNS_MEDIA_BASE_URL` (bỏ `/` cuối) + `/` + tên file ảnh, `alt_text` (nếu `alt` không rỗng), `text`. Trước khi gửi, sha256 của file `media/…` phải bằng `sha256` đã duyệt; lệch hoặc thiếu file → `failed`/`media_mismatch`, không request nào tới Threads.
- Ảnh thuộc dấu vân tay, nên Capu duyệt đúng tấm ảnh đó. Tin Slack chờ duyệt in link ảnh.
- Nơi ảnh công khai (GitHub Pages hay nơi khác) do Engineering nối theo repo được chốt; hợp đồng chỉ là `SNS_MEDIA_BASE_URL`.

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
- Ba loại, **mỗi sự kiện của mỗi bài đúng một tin**:
  - Bài `pending` chưa duyệt (báo ngay lần `run` đầu tiên thấy nó): dòng đầu `[SNS] Chờ duyệt: <id>`; có nền tảng, giờ đăng `YYYY-MM-DD HH:MM` (Asia/Saigon), nguyên văn bài, link ảnh nếu có, `SNS_APPROVAL_ISSUE_URL` nếu có, và **một dòng riêng đúng bằng `/ok <id> <8 hex>`** để Capu dán.
  - Bài `published`: dòng đầu `[SNS] Đã đăng: <id>`, kèm `remote_url` nếu có.
  - Bài `failed`: dòng đầu `[SNS] Thất bại: <id>`, kèm `error.code` và `error.message`.
- Sau khi Slack trả 2xx mới ghi vào `notified` của bài: `pending_approval:<8 hex>`, `published`, `failed`. Không 2xx (hoặc chưa đặt webhook): không ghi, lần `run` sau gửi lại. Nội dung bài đổi (8 hex đổi) thì báo chờ duyệt lại.
- Slack hỏng không làm đổi việc đăng và không đổi mã thoát.

### 9. Chạy ở đâu, lưu ở đâu, tránh đè nhau
- **Hàng chờ là file trong git, mỗi bài một file.** Lý do: đọc được, có lịch sử, không cần dịch vụ ngoài, khớp "sổ cái là sự thật"; mỗi bài một file nên hai lượt ghi khác bài không đụng nhau. Đã loại: GitHub Issues làm hàng chờ (trạng thái khó kiểm offline, agent sửa được dưới tên `phungrk`), kho ngoài (thêm bí mật và điểm hỏng).
- **Ba workflow** (tên file bắt đầu bằng `sns-`, trong `.github/workflows/` của repo code; eval tìm ở đó hoặc ở `SNS_WORKFLOWS_DIR`):
  1. *Nhịp đăng* — `schedule` (đề xuất mỗi 15 phút) + `workflow_dispatch`: `run` → đẩy git → chờ 30 giây → `run` → đẩy git → `calendar` và đưa trang lịch + `media/` lên nơi công khai. Có `concurrency` với `cancel-in-progress: false`.
  2. *Duyệt* — **chỉ** `issue_comment` loại `created`, đọc sự kiện từ `$GITHUB_EVENT_PATH`: `approve` → đẩy git → đăng `reply` lên issue. Đây là workflow **duy nhất** được nhận `SNS_APPROVAL_SIGNING_KEY`. Nhóm `concurrency` theo từng bình luận (không dùng nhóm hằng số: F14, lượt chờ cũ bị huỷ sẽ nuốt mất cú duyệt).
  3. *Hằng ngày* — `metrics`, `token refresh` (mục 10), và `intake` cho nhánh agent (hoặc workflow riêng khi nhánh `claude/**` được đẩy).
- **Tránh hai lần chạy đè nhau:** mọi lần ghi git của workflow là: lấy nhánh chính mới nhất → chạy lệnh → một commit → đẩy thường (không force). Bị từ chối vì nhánh chính đã đổi thì **bỏ kết quả, lấy lại nhánh chính, chạy lại lệnh**, tối đa 5 lần (cách của `scripts/ok_issue.py`, T-082). Chạy lại luôn an toàn vì mục 4: lượt thua cuộc hoặc đã tạo container mồ côi (tự hết hạn sau 24 giờ, F7), hoặc gặp container `PUBLISHED` và chỉ ghi nhận.
- **Bí mật** (`THREADS_ACCESS_TOKEN`, `SNS_SLACK_WEBHOOK_URL`, `SNS_APPROVAL_SIGNING_KEY`, token ghi secret ở mục 10) chỉ đi vào bước `run:` qua `env:`, không nội suy `${{ secrets.… }}` vào dòng lệnh, không `set -x`, không in cả môi trường.
- **Việc của Capu khi dựng (spec chỉ đặt tên, không đặt giá trị):** tạo app Meta + token dài hạn; tạo webhook Slack; sinh cặp khoá Ed25519 và đưa khoá công khai cho Chief of Staff ghi ADR (`decided_by: capu`); đặt các secret trên vào một **environment** của GitHub chỉ cho nhánh chính (F13 — nếu repo riêng tư trên gói Free thì không có environment secret: khi đó secret ở mức repo đọc được từ workflow của mọi nhánh, kể cả nhánh agent đẩy lên; đây là lý do nên chốt repo công khai hoặc gói có environment); đặt biến `SNS_APPROVAL_PUBLIC_KEYS`, `THREADS_USER_ID`, `SNS_MEDIA_BASE_URL`, `SNS_APPROVAL_ISSUE_URL`; mở một issue "Duyệt bài SNS".

### 10. Token (tiêu chí 10)
- Token không nằm trong repo, log, file hàng chờ, trang lịch, tin Slack (mục 0).
- `bin/sns token refresh --out <file>`: đọc `state/tokens.json` (`{"threads": {"expires_at", "refreshed_at"}}`).
  - Có ghi hạn và hạn − bây giờ **> 30 ngày**: không gọi mạng, in `TOKEN_FRESH`, không ghi `<file>`, thoát 0.
  - Ngược lại (còn ≤ 30 ngày, hoặc chưa có sổ): `GET <base>/refresh_access_token` với `grant_type=th_refresh_token` và token hiện tại. Thành công: ghi token mới **chỉ** vào `<file>` (quyền 600), cập nhật `state/tokens.json` (`expires_at` = bây giờ + `expires_in`, `refreshed_at` = bây giờ), in `TOKEN_REFRESHED expires_at=<giờ>`, thoát 0. Thất bại: gửi Slack một tin dòng đầu `[SNS] Thất bại: làm mới token …`, không ghi `<file>`, không đổi `state/`, thoát 1.
  - Workflow hằng ngày gọi lệnh này; có `<file>` thì ghi token mới vào đúng nơi giữ secret rồi xoá file. Ngưỡng 30 ngày cho 30 lần thử trước khi token 60 ngày hết hạn (F10).
- **Nền tảng từ chối token** (HTTP 401 hoặc `error.code` = 190, G4) trong `run`/`metrics`: dừng mọi request Threads của lần chạy, **bài không đổi, không tính `attempts`**, thoát 3; `run` gửi Slack một tin dòng đầu `[SNS] Thất bại: … token …`, tối đa một tin mỗi 24 giờ (mốc lưu ở `state/alerts.json`).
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

- Bài `failed` hiện `error.code` (và `message`); bài `published` có link `remote_url` (chỉ khi bắt đầu bằng `https://`) và các số liệu đã lưu (tên metric + giá trị).

## Ràng buộc (vòi)
- Repo: **chưa chốt** (ứng viên: repo mới `phungrk/tohong-sns`; không phải `tohong-hq` — hiến pháp cấm code sản phẩm ở đây) · Nhánh: `t-262-dang-bai-sns` · Vùng: `hq/sns`.
- Bất biến đã đọc: `eval/invariants/_shared/` (INV-001…004) và `eval/invariants/hq/` (inv-001, inv-002). Spec không vi phạm: không secret trong repo (`_shared` INV-001; token/khoá giả của eval sinh lúc chạy, không khớp mẫu secret); không chạm sổ cái (INV-002, `hq` inv-001); workflow mới theo đúng luật context của `hq` inv-002 (secrets không nằm trong `if`, không in môi trường) dù nằm ở repo khác. Vùng `hq/sns` chưa có bất biến riêng.
- Cơ chế tái dùng: ADR-027 (`/ok` của `phungrk` trên issue), ADR-066/072 (chữ ký Ed25519, khoá công khai trong ADR `decided_by: capu`), T-082 (đẩy git không force, thua thì chạy lại). **Khác ADR-027 ở hai điểm, có chủ ý** (F16): chỉ nhận `created`, và đòi `performed_via_github_app = null`.
- Kiến trúc: không máy chủ, không cơ sở dữ liệu; ba workflow GitHub Actions + lệnh `bin/sns`; không phụ thuộc Postiz hay dịch vụ trả phí (API Threads miễn phí theo brief).
- Không chạm: payment, auth của planner, schema DB, dữ liệu người dùng, sổ cái `tohong-hq`.
- Bậc lưới lọc đề xuất: **C** — đăng bài ra ngoài (ranh giới cứng "không gửi bài đăng ra bên ngoài khi Capu chưa duyệt"), thêm khoá ký và token; Capu đọc diff hành vi và tự merge.
- Chia việc gợi ý cho Engineering (thứ tự): (1) định dạng + `add`/`intake`/`validate`/`cancel`; (2) `approve` + kiểm chữ ký; (3) `run` cho bài chữ + Slack; (4) ảnh; (5) chuỗi lặp; (6) `metrics`, `token refresh`; (7) `calendar`; (8) ba workflow. Mỗi phần có eval riêng nên làm được từng PR.

## Tiêu chí chấp nhận và eval
Chạy: `python3 scripts/gate.py T-262 --cwd <thư mục code>`. Mỗi eval tự dựng máy chủ giả ở `127.0.0.1` (Threads + Slack), hàng chờ tạm, khoá và token giả; không gọi mạng ngoài. Chưa có code thì cả 11 đỏ (`FAIL chưa có bin/sns`). Định nghĩa chuẩn và máy chủ giả: `eval/T-262/lib262.py`.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Một lệnh `add` (nội dung, giờ Asia/Saigon, nền tảng) tạo bài `pending` đúng định dạng mục 1; 9 đầu vào sai thoát 2 không đổi gì; biên 500/501; không gọi mạng; `intake` chỉ đưa bài mới tinh vào hàng chờ chính, không sửa/xoá file đã có (8 kiểu file gài bị từ chối) | `eval/T-262/check_1_them_bai.py` |
| 2 | Bài chưa có chữ ký duyệt hợp lệ của Capu trên nội dung hiện tại không sinh request tạo/đăng nào, qua 14 kiểu giả duyệt và khi thiếu khoá công khai; `approve` chỉ ký cho bình luận mới của `phungrk` gõ trực tiếp (20 sự kiện khác không đổi một byte); `/ok` thật thì chữ ký kiểm được độc lập và bài lên; workflow duyệt chỉ có trigger `issue_comment`/`created` | `eval/T-262/check_2_chua_duyet_khong_dang.py` |
| 3 | Tới giờ, bài đã duyệt sinh đúng 1 request tạo container và đúng 1 request publish (ở lần chạy sau, sau khi hỏi trạng thái); chưa tới giờ 0 request; chạy lại, chạy trên ảnh chụp cũ, publish thành công nhưng trả 500 đều không đăng lần hai; quá 6 giờ không đăng; workflow theo lịch có `concurrency` không huỷ lượt đang chạy | `eval/T-262/check_3_dung_gio_mot_lan.py` |
| 4 | 5xx / 429 / quá hạn chờ / `IN_PROGRESS` được thử lại, tối đa 5 lần rồi `failed`/`retries_exhausted`; 4xx và container `ERROR`/`EXPIRED` thành `failed` ngay kèm mã và thông điệp; bài hỏng không chặn bài lành | `eval/T-262/check_4_thu_lai_va_that_bai.py` |
| 5 | Bài kèm một ảnh PNG/JPEG lên với `media_type=IMAGE`, `image_url` công khai đúng, `alt_text`; 5 đầu vào ảnh sai thoát 2; đổi byte ảnh sau khi duyệt thì không đăng (`media_mismatch`) | `eval/T-262/check_5_anh.py` |
| 6 | Chuỗi lặp sinh đúng các lần trong 7 ngày tới (không bù, không quá `until`, không trùng, không sinh lại lần đã huỷ); mỗi lần là bài chưa duyệt có tin Slack riêng; duyệt một lần không làm lần khác lên; huỷ chuỗi thì dừng | `eval/T-262/check_6_bai_lap.py` |
| 7 | `metrics` gọi đúng endpoint insights cho bài đã đăng, lưu `values` + `fetched_at`, không bịa metric vắng, lỗi không đổi bài, dừng sau 14 ngày, không đụng bài chưa đăng | `eval/T-262/check_7_so_lieu.py` |
| 8 | Trang lịch tĩnh: mỗi tuần 7 ngày, mỗi bài đúng một lần ở đúng ngày/giờ Asia/Saigon với 1 trong 6 trạng thái và nhãn tiếng Việt, nội dung đã escape, bài lỗi có lý do, bài đã đăng có link + số liệu, không tài nguyên ngoài, không token | `eval/T-262/check_8_trang_lich.py` |
| 9 | Slack nhận đúng một tin cho mỗi sự kiện chờ duyệt (kèm dòng `/ok` dán được) / đã đăng (kèm link) / thất bại (kèm lý do); chỉ ghi "đã báo" khi 2xx; Slack hỏng không chặn đăng; nội dung đổi thì báo lại | `eval/T-262/check_9_slack.py` |
| 10 | Token và khoá ký không xuất hiện ở stdout, stderr, file hàng chờ, trang lịch, tin Slack, kể cả khi Threads chép lại token trong lỗi; `token refresh` chỉ gọi khi còn ≤ 30 ngày, token mới chỉ vào file quyền 600; 401/190 thì thoát 3, bài không đổi, một tin Slack mỗi 24 giờ; workflow không nội suy secret vào dòng lệnh | `eval/T-262/check_10_token.py` |
| 11 | Bài `facebook_page` / `x` viết theo định dạng hiện tại: `validate` xanh, duyệt được, hiện trên lịch, không bị gửi sang Threads, file nguyên từng byte; khoá chung không mang tên riêng của Threads (phần riêng nằm trong `platform_state`); `add` nền tảng chưa hỗ trợ thoát 2 | `eval/T-262/check_11_nen_tang_khac.py` |

Đã chứng minh eval chạy được và phân biệt được: một bản tham chiếu tạm (ngoài repo, đã xoá) làm cả 11 xanh ba lượt liên tiếp; 13 đột biến của bản đó (bỏ kiểm chữ ký, nhận `edited`, bỏ kiểm `performed_via_github_app`, bỏ so dấu vân tay, publish lại container `PUBLISHED`, bỏ trần thử lại, không che token, sinh lần lặp ở dạng đã vào hàng đăng, bỏ hạn 6 giờ, ghi "đã báo" khi Slack lỗi, bỏ kiểm sha256 ảnh, coi 401 là thành công, `intake` nhận file không mới tinh) đều làm đúng eval tương ứng đỏ.

Phần eval không phủ (nói thẳng): chạy thật trên GitHub Actions và Threads thật; việc đẩy git "thua thì chạy lại" (mục 9) chỉ được phủ gián tiếp qua ca "ảnh chụp cũ" của eval 3; cấu hình environment/secret trên GitHub (việc của Capu); G1–G8.

## Bất biến đề xuất (tầng 2)
Cho vùng `hq/sns` (Spec critic rút vào bể khi spec qua cổng; bản chạy được nằm sẵn trong eval tương ứng):
1. **Không bài nào lên nền tảng khi `approval` không phải chữ ký Ed25519 hợp lệ, bằng khoá trong `SNS_APPROVAL_PUBLIC_KEYS`, trên dấu vân tay của nội dung hiện tại.** Nguồn chạy được: phần (A) của `check_2`.
2. **`approve` chỉ ký cho sự kiện `issue_comment`/`created` của `phungrk` (User) có `performed_via_github_app = null`, không phải PR.** Nguồn: phần (B) của `check_2`. Đề nghị Chief of Staff xét áp cùng luật cho `scripts/ok_issue.py` (vùng `hq/ledger`): xem Câu hỏi mở.
3. **Một container đã `PUBLISHED` không bao giờ nhận request publish thứ hai; một bài không bao giờ có hai request publish thành công.** Nguồn: `check_3`.
4. **Token và khoá ký không xuất hiện ở stdout, stderr, file hàng chờ, trang lịch, tin Slack.** Nguồn: phần (A) của `check_10`.
5. **`intake` không sửa, không xoá file đã có trong hàng chờ chính và chỉ nhận bài mới tinh.** Nguồn: phần `intake` của `check_1`.
6. **Mọi khoá trong `SNS_APPROVAL_PUBLIC_KEYS` phải có trong dòng `capu_sns_approval_keys:` ở frontmatter một file `decisions/` có `decided_by: capu`** (theo mẫu ADR-072; dòng riêng, không dùng chung `capu_signing_keys` để khoá SNS không ký được mục enrich). Chưa có bản chạy được: cần biết repo code và nơi đặt biến; viết khi repo chốt.

## Không làm
Đúng như brief: agent viết bài (Biên tập viên); cổng soát nội dung của Adversary cho bài viết; Facebook Page và X; video; trả lời bình luận; tự đăng không cần Capu duyệt (kể cả duyệt một lần cho cả chuỗi lặp: cần ADR riêng); tạo tài khoản, app Meta hay đặt secret thay Capu.
Thêm cho rõ ranh giới: nhiều ảnh một bài (carousel), sửa bài đã vào hàng chờ (huỷ rồi thêm bài mới), tự kiểm trần 250 bài/ngày (F8; lượng bài của Tơ Hồng thấp hơn nhiều bậc — phỏng đoán; vượt trần thì Threads trả lỗi và bài thành `failed`), lịch sử số liệu theo thời gian (chỉ lưu bản mới nhất), lặp theo tháng.

## Câu hỏi mở
Một câu, cho Chief of Staff đưa lên Capu nếu cần: **F16 cho thấy phiên agent bình luận được dưới tên `phungrk`; cơ chế `/ok` hiện có của sổ cái (ADR-027, `scripts/ok_issue.py`) chưa kiểm `performed_via_github_app` và còn nhận `edited`, nên về nguyên tắc một agent tự `/ok` được việc chờ Capu quyết. Có mở một việc riêng để áp hai điều kiện của mục 3 cho `ok_issue.py` không?** (Spec này đã tự chặn cho SNS; không chặn việc T-262.)
