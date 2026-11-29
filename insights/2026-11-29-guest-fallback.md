# T-257 · Có ai dùng token guest_fallback chưa (phần PostHog)

Ngày: 2026-11-29 · Nguồn: PostHog project 469478 qua MCP, chỉ số tổng hợp · Người làm: insight

## Kết luận ngắn

- PostHog KHÔNG thể trả lời câu hỏi này. Token khách không bao giờ được gửi sang PostHog (đọc code, tự tin cao). Đếm được 0 sự kiện gắn `guest_fallback` (tự tin cao rằng 0 là do thiết kế, không phải do chưa ai dính lỗi).
- Phần server (có couple nào của userId `guest_fallback` không): CHƯA KIỂM. Không gọi API production bằng token này.

## Đọc code (tohong-front, origin/main)

- `src/analytics.js:33`: `distinct_id` = `th_anon_id` (UUID ngẫu nhiên trong localStorage, hoặc UUID mới mỗi lần nếu localStorage lỗi, dòng 17-24), sau `identify(user.id)` (AuthGate.jsx:86) mới đổi sang Clerk user id. Không dùng `th_guest_token`.
- `$identify` chỉ gửi `$anon_distinct_id` = UUID anon; không có token.
- `buildCommonProps` (journey.js:45) chỉ gửi nhóm: couple_id, months_to_wedding, budget_bucket, guests_bucket, platform, app_version. Không có field nào mang token.
- `src/api.js:20` trả `guest_fallback` khi localStorage lỗi; token chỉ đi trong header Authorization tới backend, không qua analytics. Hệ quả: người dính lỗi này có distinct_id PostHog là UUID ngẫu nhiên, không phân biệt được với người khác.
- Capture gọi thẳng `/capture/` (không posthog-js), nên không có `$device_id`, `$session_id` (xác nhận: 0/4120 sự kiện có hai thuộc tính này). Không đếm được thiết bị/phiên theo cách yêu cầu.

## Số liệu (365 ngày, chưa lọc test account vì kết quả đều 0)

| Phép đếm | Kết quả |
| --- | --- |
| Tổng sự kiện | 4120 (2026-06-21 đến 2026-11-29) |
| distinct_id = 'guest_fallback' | 0 |
| distinct_id bắt đầu bằng 'guest_' | 0 |
| Sự kiện có chuỗi 'guest_fallback' trong properties | 0 |
| `$identify` có `$anon_distinct_id` = 'guest_fallback' | 0 / 108 |
| Sự kiện có `$device_id` / `$session_id` | 0 / 0 |
| Số distinct_id | 223 |

Lưu ý: kiểm `ILIKE '%guest_%'` cho 1501 vì `_` là ký tự đại diện, khớp "guests_bucket"; kiểm chuỗi nguyên văn (`position`) chỉ ra 2 sự kiện `guest_status_changed`, không liên quan token (tên sự kiện về danh sách khách). Số thiết bị/phiên gắn guest_fallback: 0 sự kiện nên không có gì để đếm; khoảng thời gian: không áp dụng.

<details><summary>Truy vấn HogQL đã chạy</summary>

```sql
SELECT count(), countIf(distinct_id='guest_fallback'), countIf(toString(properties) ILIKE '%guest_fallback%'),
 countIf(toString(properties) ILIKE '%guest_%'), count(DISTINCT distinct_id),
 countIf(properties.$device_id IS NOT NULL), countIf(properties.$session_id IS NOT NULL),
 min(timestamp), max(timestamp) FROM events WHERE timestamp > now() - INTERVAL 365 DAY

SELECT count(), countIf(properties.$anon_distinct_id='guest_fallback'), countIf(toString(properties.$set) ILIKE '%guest%')
FROM events WHERE event='$identify' AND timestamp > now() - INTERVAL 365 DAY

SELECT countIf(position(toString(properties),'guest_')>0), countIf(position(toString(properties),'guest_fallback')>0),
 countIf(position(distinct_id,'guest_')=1) FROM events WHERE timestamp > now() - INTERVAL 365 DAY

SELECT event, count() FROM events WHERE timestamp > now() - INTERVAL 365 DAY
 AND position(toString(properties),'guest_')>0 GROUP BY event
```
Lưu ý skill: tổng hợp đơn giản nên chạy bằng SQL thô, chưa đối chiếu bằng query-trends; vì mọi số đều 0 nên lọc test account không đổi kết luận.
</details>

## Chưa kiểm và cách kiểm an toàn (Capu quyết)

Câu hỏi thật là: trên server có dữ liệu (couple, ngân sách, danh sách khách...) nào gắn userId `guest_fallback` không, và gồm bao nhiêu bản ghi. Phải kiểm ở kho dữ liệu, không qua API:

1. Capu (hoặc người có quyền admin) chạy truy vấn chỉ đếm trực tiếp trên kho (D1/KV), ví dụ `SELECT count(*) FROM <bảng couple/profile> WHERE user_id = 'guest_fallback'`, và tương tự cho các bảng khác theo userId; xuất con số, không xuất nội dung.
2. Không gọi endpoint production với Bearer `guest_fallback` (backend chấp nhận mọi token `guest_*`, nên gọi sẽ đọc/ghi dữ liệu của mọi người dùng dính lỗi).
3. Nếu có số > 0: dữ liệu đã trộn giữa nhiều người, chưa thể tách theo người từ phía server; việc xử lý (tách, xoá, liên hệ) là mức "Hỏi trước".

## Đề xuất đo thêm

Thêm cờ boolean `guest_token_fallback` (không gửi token) vào `app_loaded` khi `getGuestToken` rơi vào nhánh catch, để đo tần suất về sau. Mức tự tin về kết luận PostHog: cao; về tần suất lỗi trên thực tế: chưa đo được.
