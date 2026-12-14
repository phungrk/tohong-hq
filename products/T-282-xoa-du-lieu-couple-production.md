# Spec T-282: xoá toàn bộ dữ liệu couple trên production, giữ tài khoản Clerk

## Ý định
Capu (14/12): "anh muốn xóa toàn bộ tài khoản couple có trong tohong", chọn phương án 2: chỉ xoá dữ liệu couple, giữ tài khoản Clerk. Mọi người dùng cũ đăng nhập lại thì vào onboarding mới, như người mới. Bậc C, mức Hỏi trước: không đảo ngược được sau khi chạy.

## Bằng chứng
Danh sách khoá dưới đây dựng từ đọc code (repo `tohong-back`, `tohong-front`), không từ dữ liệu production (Chief không có khoá). Tự tin ~90% là đủ cho mọi khoá mà code hiện tại ghi; phần còn lại (khoá cũ do phiên bản code trước ghi) được xử lý bằng nhóm "chưa phân loại: giữ và báo" ở mục Hành vi.

Kho ghi: R2 binding `CHAT_DATA`, bucket `wedding-planner-chat-data` (`tohong-back/wrangler.toml:45-47`); KV `RATE_LIMIT` (`wrangler.toml:49-51`). Mọi ghi R2 đi qua `lib/fileStore.js` (`listPrefix` :42, `deleteKey` :60).

### A. Bị XOÁ (4 tiền tố, xoá theo tiền tố, không theo danh sách tệp)
| Nhóm | Tiền tố | Chứa gì | Bằng chứng |
| --- | --- | --- | --- |
| `couples` | `data/couples/` (mọi khoá dưới) | `<id>/profile.yaml`, `memory.yaml`, `members.json` (có email thành viên), `invites.json` (email người được mời), `conversations/index.json` | `lib/coupleStore.js:11-12,18-32` |
| | | `<id>/budget.json`, `timeline.json`, `guests.json` (tên, điện thoại khách) | `api/budget.js:10`, `api/timeline.js:8`, `lib/guestStore.js:7` |
| | | `<id>/subscription.json` (gói đã mua, hạn dùng) | `lib/subscriptionStore.js:4` |
| | | `<id>/connect_requests.json` (chỉ mục yêu cầu kết nối của couple) | `lib/adminStore.js:5,39` |
| | | `<id>/conversations/<cid>/meta.yaml`, `messages/<ulid>_<id>.json`, `summary.md` | `lib/conversationStore.js:9-12`, `lib/summarizer.js:51-52` |
| | | cache của couple: `briefing/today.json`, `budget_proposal_cache.json`, `timeline_suggestions_cache.json`, `vendor_why_cache.json` | `api/briefing.js:10`, `api/budget.js:11`, `api/timeline.js:9`, `api/vendors.js:46` |
| `users` | `data/users/` (mọi khoá, gồm `<clerkUserId>.json` và `guest_<uuid>.json`) | bản ghi user→couple: `user_id`, `email`, `couples[]`, thời điểm | tạo `lib/coupleStore.js:35-46`; sửa `lib/coupleStore.js:108-115`; đọc `api/me.js:6-11`; di trú khách `api/claim.js:36,57` |
| `admin_connect` | `data/admin/connect/` | yêu cầu kết nối: `contact` (điện thoại/email), `note`, `couple_id`, `created_by` | `lib/adminStore.js:4,16,38,261` |
| `admin_upgrade` | `data/admin/upgrade/` | yêu cầu nâng cấp gói của couple, có `contact` | `lib/adminStore.js:6,17,40`; `api/admin.js:419` |

Tại sao XOÁ `data/users/` chứ không "gỡ liên kết" (đặt `couples: []`): bản ghi này chỉ là cache user→couple (`lib/coupleStore.js:34`, comment "user record (cache)") và chứa email, không chứa gì Clerk không có. `GET /api/me` đọc nó và khi không có thì trả `200 {couples: []}` (`api/me.js:7-11`, `||[]`). Nếu để nguyên liên kết trỏ couple đã xoá, `/api/me` vẫn trả couple cũ, front nạp `couples[0]` (`tohong-front/src/App.jsx:232-235`) và mọi route sau đó trả 404 "couple not found" (`lib/auth.js:105-108`), tức app hỏng thay vì vào onboarding. Xoá là cách duy nhất vừa sạch dữ liệu cá nhân vừa không để lại liên kết mồ côi. `guest_<uuid>.json` cũng nằm dưới tiền tố này nên bị xoá cùng (couple của khách cũng nằm trong `data/couples/`, xem câu hỏi mở).

### B. Được GIỮ
| Khoá / kho | Lý do giữ | Bằng chứng |
| --- | --- | --- |
| `data/admin/vendor_overrides.json` | giá/ẩn/liên hệ vendor do admin chỉnh; Capu yêu cầu không đụng overlay | `lib/vendorOverlay.js:5,21` |
| `data/admin/vendor_enrich_reviews.json` | duyệt làm giàu vendor của admin | `lib/vendorEnrichReviews.js:4-5,11` |
| `data/admin/audit/` | nhật ký admin chỉ-thêm, không có liên hệ cá nhân (before/after chỉ trạng thái, gói, giá; `target_id` là id couple/yêu cầu, sau xoá thành id mồ côi vô hại) | `lib/adminStore.js:7,18,101-123`; `api/admin.js:360-370` (comment "không có liên hệ") |
| KV `RATE_LIMIT` (`rl:<bucket>:<userId|coupleId>`, `hs:*`) | không phải R2; mọi `put` có TTL (tối đa 3600 giây) nên tự hết hạn, không chứa dữ liệu cá nhân ngoài id | `lib/rateLimit.js:14`, `api/connectRequests.js:25,29`, `lib/chatHealth.js:7` |
| Mọi khoá khác trong bucket (ngoài bốn tiền tố ở A) | không thuộc dữ liệu couple theo code hiện tại; script KHÔNG tự xoá thứ nó không biết | xem "chưa phân loại" |
| Tài khoản Clerk (dịch vụ ngoài) | Capu chọn phương án 2; script không có đường gọi Clerk | `wrangler.toml:19-20` |

### C. Bộ nhớ trong worker (không phải khoá R2, tự hết)
`lib/memberList.js:16` và `lib/memberStats.js:16`: cache 5 phút danh sách/tổng quan thành viên admin (`CACHE_TTL_MS`). Sau xoá, trang admin thành viên có thể hiện số cũ tối đa 5 phút. Không cần làm gì, ghi vào hướng dẫn chạy.

### D. Phía front
- `tohong-front/src/App.jsx:142-143`: `obOpen = !localStorage.th_user`. `th_user` do `Onboarding.jsx:729` ghi. Người dùng cũ ở trình duyệt đã từng onboarding CÒN `th_user`, nên sau xoá app KHÔNG mở onboarding; `/api/me` trả `couples: []` (`App.jsx:245`, nhánh không có couple) và app ở trạng thái trống, không có chỗ nào khác tạo couple (chỉ `handleObDone`, `App.jsx:283-289`). Vậy chỉ xoá phía back chưa đủ cho "đăng nhập lại thì vào onboarding mới" trên trình duyệt cũ. Cần việc front riêng (đề xuất T-283, `planner/front`, bậc A/B): khi `/api/me` trả 200 và `couples` rỗng thì mở onboarding bất kể `th_user`.
- localStorage còn lại ở máy người dùng, không xoá được từ server, vô hại sau khi front sửa: `th_user`, `th_style` (`Onboarding.jsx:729,742`), `th_vendors_<coupleId>` (`VendorCtx.jsx:26`, khoá theo id cũ nên không bao giờ nạp lại), `th_evt_*` (`journey.js:206-207`), `th_connect_contact` (`connectContext.js:20`, liên hệ tự điền, nằm ở máy chính người đó), `th_guest_token` (`api.js:10`; `claimGuest` sau xoá trả `claimed: 0`, `claim.js:39`). Chế độ khách trong trình duyệt ngoài phạm vi theo brief.

## Giả thuyết
Không phải việc đo chỉ số. Mục tiêu là trạng thái: sau khi chạy, không còn dữ liệu couple nào trên production, mọi người dùng cũ vào onboarding mới không lỗi. Chỉ số bảo vệ: không 5xx trên `/api/*` do dữ liệu thiếu; dữ liệu admin/vendor overlay nguyên vẹn.

## Hành vi (người dùng thấy gì)

### Hợp đồng script
Một lần, Capu tự chạy trên máy có khoá R2. Tệp: `tohong-back/scripts/wipe-couple-data.mjs` (Node, cùng stack với repo back; không thêm phụ thuộc vào `dependencies` của worker). Tên cờ và đầu ra dưới đây là hợp đồng, eval kiểm đúng chúng.

Khai báo xuất cho eval offline: `export async function main(argv, { storage, env, stdout, stderr })` trả về mã thoát (số). `storage = { list(prefix) -> Promise<string[]>, get(key) -> Promise<Uint8Array|null>, delete(key) -> Promise<void> }`. Chạy trực tiếp bằng `node scripts/wipe-couple-data.mjs ...` thì tự dựng `storage` thật cho R2 (qua API S3 tương thích của R2) từ biến môi trường; việc chọn thư viện là của Engineering. `wrangler` không có lệnh liệt kê khoá nên không dùng được cho bước liệt kê.

Cờ: `--env <tên>` (bắt buộc; chỉ chấp nhận `production`, ứng với bucket `wedding-planner-chat-data`), `--execute`, `--confirm-env <tên>`, `--backup-dir <thư mục>`, `--verbose`. Khoá R2 chỉ đọc từ biến môi trường `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`.

1. **Mặc định là dry-run.** Không có `--execute` thì script chỉ liệt kê R2, không xoá, không ghi, không tạo thư mục, không gọi gì khác. In theo nhóm: `users`, `couples`, `admin_connect`, `admin_upgrade` (số khoá tìm thấy `found`, và tổng byte), các nhóm giữ (`admin_vendor_overrides`, `admin_vendor_enrich_reviews`, `admin_audit`, `other`), rồi dòng cuối stdout là một đối tượng JSON: `{"mode":"dry-run","env":"production","groups":{"<nhóm>":{"found":n,"deleted":0,"failed":0}},"kept":{"admin_vendor_overrides":n,"admin_vendor_enrich_reviews":n,"admin_audit":n,"other":n},"remaining":null,"backup_dir":null,"ok":true}`. Nhóm `other` = mọi khoá không thuộc A và không thuộc ba nhóm giữ tên rõ (kể cả khoá lạ dưới `data/` hay ngoài `data/`): được giữ và đếm, không bao giờ bị xoá.
2. **Không in dữ liệu cá nhân.** Mặc định chỉ in số lượng theo nhóm, không in khoá cụ thể (id user Clerk, id couple). `--verbose` in thêm danh sách khoá (không bao giờ in nội dung tệp). Không bao giờ in email, điện thoại, tên.
3. **Xoá thật chỉ khi đủ hai điều kiện**: có `--execute` VÀ `--confirm-env` có giá trị bằng đúng (phân biệt hoa thường) giá trị `--env`. Thiếu một trong hai, hoặc `--confirm-env` sai, hoặc `--env` thiếu/lạ, hoặc `R2_BUCKET` không phải bucket của môi trường đó: thoát mã 2, không xoá gì, không tạo sao lưu. `--confirm-env` mà không có `--execute` vẫn chỉ là dry-run (mã 0). Chạy trực tiếp thiếu biến môi trường khoá: thoát mã 2 ngay, ghi tên biến thiếu (không ghi giá trị) ra stderr, không mở kết nối mạng.
4. **Sao lưu trước khi xoá, bắt buộc.** Với `--execute`, trước khi xoá khoá nào, script tải về MỌI khoá sẽ xoá vào `<backup-dir>/objects/<khoá>` (giữ cấu trúc thư mục), ghi `<backup-dir>/manifest.json` là mảng `{key, bytes, sha256}`, và đối chiếu sha256 từng tệp vừa ghi với nội dung tải về. Chỉ khi toàn bộ sao lưu đủ và khớp mới được xoá. Một khoá tải lỗi hay lệch sha256: thoát mã khác 0, xoá KHÔNG khoá nào. Chỉ khoá bị xoá mới vào sao lưu (không sao lưu nhóm giữ). Không đưa `--backup-dir` thì mặc định `~/tohong-wipe-backup/<env>-<UTC yyyymmddThhmmss>/`. Thư mục sao lưu phải nằm ngoài mọi repo: nếu thư mục đích hoặc bất kỳ tổ tiên nào có `.git`, hoặc nằm trong chính repo `tohong-back`, thoát mã 2, không xoá. Thư mục tạo với quyền chỉ chủ sở hữu (700), vì sao lưu chứa email, số điện thoại, tên khách. Sao lưu KHÔNG commit, KHÔNG gửi đi đâu.
5. **Thứ tự xoá**: `users`, rồi `admin_connect`, `admin_upgrade`, rồi `couples`. Lý do: gián đoạn ở giữa không bao giờ để lại liên kết user trỏ couple đã mất (trạng thái hỏng); user mất liên kết mà couple còn lại chỉ là dữ liệu mồ côi, chạy lại sẽ dọn.
6. **Idempotent.** Chạy lại sau khi đã xoá xong: thoát 0, mỗi nhóm `found=0 deleted=0 failed=0`, `remaining=0`, `ok=true`, không đổi R2, không ghi đè sao lưu cũ (không có gì để sao lưu thì không tạo thư mục/manifest mới đè lên). Khoá biến mất giữa lúc liệt kê và tải/xoá (do lần chạy khác) không phải lỗi. Bị gián đoạn giữa chừng (mất mạng, một khoá xoá lỗi): thoát mã 1, `ok=false`, `failed>=1` hoặc `remaining>=1`; chạy lại cùng lệnh thì hoàn tất và R2 cuối cùng giống hệt một lần chạy sạch. Mỗi lần chạy lại có sao lưu riêng (thư mục mới theo thời gian) cho phần còn lại.
7. **Báo cáo sau xoá.** Sau khi xoá, script liệt kê lại bốn tiền tố và in dòng JSON cuối: `mode:"execute"`, từng nhóm `found/deleted/failed`, `kept`, `remaining` (số khoá còn dưới bốn tiền tố, phải 0), `backup_dir`, `ok` (true khi `remaining=0` và không `failed`). Cùng nội dung ghi vào `<backup-dir>/report.json`. Mã thoát: 0 khi `ok`, 1 khi còn sót hoặc lỗi, 2 khi vi phạm chốt chặn. Script chỉ xoá, không `put` gì vào R2.

### Sau xoá: người dùng thấy gì
8. User Clerk cũ đăng nhập lại: `GET /api/me` trả 200 với `couples: []` (không 5xx, không couple cũ). Mọi route theo id couple cũ (`/api/couples/<id>`, `/members`, `/budget`, `/guests`, `/timeline`, `/summary`, `/conversations`, `/connect-requests`, `/subscription`, `/briefing`) trả đúng 404, không 5xx, không 403, không 200.
9. User đó tạo couple mới qua `POST /api/couples`: 201, id mới khác id cũ, vai trò owner; `/api/me` có đúng một couple; hồ sơ chỉ có dữ liệu vừa nhập (không dính tên/ngày cũ); gói là dùng thử (không thừa kế gói đã mua); khách mời, ngân sách, yêu cầu kết nối trống; không 5xx.
10. Trang admin: thành viên (`members-summary`, `members-list`) không 5xx; overlay vendor còn đúng nội dung.
11. Front (việc riêng T-283, ngoài phạm vi code của T-282 nhưng nằm trong tiêu chí kiểm sau xoá): user cũ ở trình duyệt còn `th_user` đăng nhập lại cũng thấy onboarding. Không có việc này, tiêu chí đầu-cuối chỉ đạt trên trình duyệt sạch hoặc thiết bị khác.

## Rủi ro không đảo ngược và cách khôi phục
- **Không đảo ngược trên production** sau `--execute`: R2 không có thùng rác, không bật versioning theo `wrangler.toml` (chưa thấy cấu hình nào; giả định, tự tin ~70%, Capu kiểm trong dashboard Cloudflare trước khi chạy). Bản sao lưu trên máy Capu là cách khôi phục duy nhất. Mất máy/xoá thư mục sao lưu trước khi chắc chắn là mất vĩnh viễn.
- Sao lưu chứa dữ liệu cá nhân (email, điện thoại, tên khách mời, nội dung chat). Giữ trên máy mã hoá đĩa, không gửi đi, không commit; xoá khi hết nhu cầu khôi phục (quyết định riêng của Capu, ngoài script).
- Gói đã mua: `subscription.json` bị xoá nghĩa là gói trả phí còn hạn của ai đó cũng mất. Kiểm trước khi chạy (xem câu hỏi mở và dry-run: có thể đếm gói active nếu cần, ngoài phạm vi hợp đồng). Người dùng sẽ về dùng thử.
- Yêu cầu kết nối đang xử lý dở (admin đã nhắn vendor cho couple) mất liên hệ; admin cần biết trước.
- Ghi đồng thời: người dùng tạo couple đúng lúc đang xoá có thể để lại khoá sót. Báo cáo sẽ thấy `remaining>0` và thoát 1; chạy lại. Khuyến nghị chạy ngoài giờ cao điểm và chạy dry-run + `--execute` liền nhau.
- **Khôi phục từ bản sao lưu** (thủ công, ngoài script): với mỗi dòng trong `manifest.json`, đẩy `<backup-dir>/objects/<key>` về đúng `<key>` trong bucket bằng `wrangler r2 object put wedding-planner-chat-data/<key> --file <tệp> --remote` (hoặc công cụ S3 tương đương); kiểm sha256 trước khi đẩy. Khôi phục theo thứ tự ngược xoá: `couples` trước, rồi `admin_*`, `users` sau cùng. Khôi phục không phục hồi KV (không cần) hay cache 5 phút của admin. Việc viết sẵn script khôi phục không nằm trong T-282; nếu Capu muốn, tách việc riêng.

## Ràng buộc (vòi)
- Repo: `tohong-back` (script `scripts/wipe-couple-data.mjs`, test của nó nếu Engineering thêm) · Nhánh: `t-282-xoa-du-lieu-couple` · Vùng (`area`): `planner/back`
- Bất biến đã đọc: `eval/invariants/_shared/` (INV-001 không secret trong repo áp dụng trực tiếp: eval 7), `eval/invariants/planner/back/chat/` (không liên quan, spec không chạm chat). Spec không vi phạm bất biến nào; không cần đổi bất biến.
- Kiến trúc: Node ESM như repo back; không sửa `worker.js`, `lib/`, `api/` (script chỉ ngoài đường chạy production). Chạy bằng khoá R2 S3 do Capu tạo, không đặt vào repo.
- Không chạm: Clerk, KV, dữ liệu vendor/admin overlay, chế độ khách trong trình duyệt, code runtime của worker.
- Bậc đề xuất: **C** (dữ liệu người dùng, không đảo ngược). Capu đọc diff hành vi và tự merge; riêng việc CHẠY script là Capu tự chạy, ngoài merge.

## Tiêu chí chấp nhận và eval
Chạy từ gốc HQ; `--repo` là đường dẫn `tohong-back` (cần `npm ci` ở đó). Eval 1-7 chạy offline, R2 giả, mạng bị chặn.

| # | Tiêu chí (có/không) | Eval |
| --- | --- | --- |
| 1 | Không có `--execute`: dry-run, in đúng số khoá theo nhóm xoá/giữ (khoá lạ vào `other`), không đổi/ghi R2, không tạo thư mục sao lưu, không lộ email/điện thoại/tên/id mặc định | `cd /home/user/tohong-hq && node eval/T-282/wipe_check.mjs --repo /home/user/tohong-back --only 1` |
| 2 | Xoá thật chỉ khi `--execute` + `--confirm-env` gõ lại đúng tên; mọi trường hợp thiếu/sai/bucket lệch thoát 2 không xoá; CLI thiếu khoá thoát 2 không mạng | `cd /home/user/tohong-hq && node eval/T-282/wipe_check.mjs --repo /home/user/tohong-back --only 2` |
| 3 | Sao lưu đủ và khớp sha256 trước khi xoá; sao lưu lỗi thì không xoá; thư mục sao lưu trong repo/`.git` bị từ chối; mặc định ngoài repo, quyền 700 | `cd /home/user/tohong-hq && node eval/T-282/wipe_check.mjs --repo /home/user/tohong-back --only 3` |
| 4 | Xoá đúng bốn tiền tố, giữ nguyên từng byte phần còn lại; báo cáo đủ found/deleted/failed/remaining/ok/backup_dir; xoá lỗi một phần thoát 1; không ghi R2; không lộ dữ liệu | `cd /home/user/tohong-hq && node eval/T-282/wipe_check.mjs --repo /home/user/tohong-back --only 4` |
| 5 | Idempotent: chạy lại không hỏng, không đè sao lưu; gián đoạn rồi chạy lại ra kết quả như chạy sạch; khoá biến mất giữa chừng không lỗi | `cd /home/user/tohong-hq && node eval/T-282/wipe_check.mjs --repo /home/user/tohong-back --only 5` |
| 6 | Sau xoá, qua worker thật: user cũ `/api/me` 200 couples rỗng; route couple cũ đúng 404; tạo couple mới sạch (id mới, dùng thử, trống); admin không 5xx; overlay còn | `cd /home/user/tohong-hq && node eval/T-282/wipe_check.mjs --repo /home/user/tohong-back --only 6` |
| 7 | Không khoá/email/số điện thoại thật trong script và spec; khoá chỉ từ biến môi trường | `cd /home/user/tohong-hq && node eval/T-282/wipe_check.mjs --repo /home/user/tohong-back --only 7` |
| 8 | User Clerk cũ đăng nhập production thấy onboarding mới, không 500, trên trình duyệt sạch VÀ trình duyệt còn `th_user` (cần T-283) | `eval/T-282/checklist-8.md` (checklist: cần Clerk thật; ghi vì sao trong tệp) |

## Bất biến đề xuất (tầng 2)
Đề xuất cho `planner/back` (Spec critic rút nếu đồng ý), viết được thành eval chạy được trên R2 giả:
1. **Bản ghi user→couple không được trỏ tới couple không tồn tại mà API vẫn trả**: với mọi bản ghi `data/users/<id>.json` mà `GET /api/me` trả `couples[]`, mỗi `couple_id` đó phải có `data/couples/<id>/members.json`; ngược lại `/api/me` không được trả nó. (Sau T-282, trạng thái "xoá couple nhưng giữ liên kết" bị bắt.)
2. **Tiền tố dữ liệu couple là đóng**: mọi khoá R2 mà code runtime ghi cho một couple nằm dưới `data/couples/<id>/`, trừ danh sách cố định `data/users/`, `data/admin/connect/`, `data/admin/upgrade/`; thêm tiền tố mới phải cập nhật script xoá và danh sách trong spec này (eval: seed một luồng đầy đủ qua API, liệt kê khoá, so với bốn tiền tố + danh sách giữ). Bất biến này giữ cho "xoá theo tiền tố" luôn đủ.
Không đề xuất bất biến về script (một lần, bỏ đi).

## Không làm
Xoá/sửa tài khoản Clerk; chạm KV; xoá `data/admin/vendor_overrides.json`, `vendor_enrich_reviews.json`, `audit/`; xoá dữ liệu chế độ khách trong trình duyệt (localStorage); sửa `worker.js`/`lib/`/`api/`; script khôi phục; gửi thông báo cho người dùng; chạy script trên production (Capu tự chạy, Chief không có khoá); sửa front (việc T-283 riêng).

## Hướng dẫn chạy cho Capu (không phải spec hành vi)
1. Dashboard Cloudflare: kiểm bucket có bật versioning/lifecycle gì không (R2 mặc định không có thùng rác). Tạo khoá API R2 S3 chỉ cho bucket này, đặt `R2_*` trong shell, không lưu vào tệp trong repo.
2. Dry-run: `node scripts/wipe-couple-data.mjs --env production` rồi đối chiếu số lượng (đặc biệt `couples` và số gói đang trả phí nếu cần).
3. Xoá thật: `node scripts/wipe-couple-data.mjs --env production --execute --confirm-env production --backup-dir <thư mục ngoài repo>`. Đọc dòng JSON cuối: `ok:true`, `remaining:0`.
4. Chạy lại dry-run: mọi nhóm `found=0`. Kiểm tiêu chí 8 theo checklist.
5. Thu hồi khoá R2 sau khi xong.

## Câu hỏi mở
Một câu cho Capu: có xoá luôn dữ liệu của người dùng ở chế độ khách (couple do `guest_<uuid>` tạo trên server, nằm chung `data/couples/` và `data/users/guest_*.json`) không? Mặc định trong spec: CÓ xoá (Capu nói "không giữ couple nào"; tách riêng khách ra cần một danh sách loại trừ mà hiện không có). Nếu Capu muốn giữ khách, báo để Spec Writer thêm quy tắc loại trừ `guest_` trước khi chạy.
