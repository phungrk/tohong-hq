# T-257 · Có ai dùng token guest_fallback chưa (phần PostHog)

Ngày: 2026-11-29 · Nguồn: PostHog project 469478 qua MCP, chỉ số tổng hợp · Người làm: insight

## Kết luận ngắn (bản v2, sửa sau adversary reject)

- Token `guest_fallback` không vào PostHog trực tiếp (0 sự kiện chứa chuỗi này), NHƯNG có đường gián tiếp qua `couple_id` (xem dưới). Câu "PostHog không thể nhận diện" ở v1 là sai và đã bỏ.
- Đo đường gián tiếp: 31 couple_id trong toàn bộ dữ liệu, mọi couple_id chỉ có đúng 1 distinct_id (không couple nào có >= 2). Số couple ứng viên guest_fallback (nhiều distinct_id, 0 identify) = 0. Dấu hiệu "dính guest_fallback" không xuất hiện trong dữ liệu hiện có. Tự tin: trung bình (xem hạn chế).
- Phần server (có couple của userId guest_fallback không): vẫn CHƯA KIỂM. Không gọi API production.

## Đọc code (tohong-front, origin/main)

- Trực tiếp: `analytics.js:33` distinct_id là `th_anon_id` (UUID trong localStorage), sau `identify(user.id)` (AuthGate.jsx:86) thành Clerk id. `$identify` chỉ mang `$anon_distinct_id`. Token không nằm trong properties. `api.js:20` chỉ dùng cho header Authorization.
- Gián tiếp (adversary chỉ ra): `App.jsx:230-236` lấy `couples[0].couple_id` từ `/api/me`, `setJourneyContext({coupleId})`, `journey.js:47` gắn `couple_id` vào mọi sự kiện. Mọi người dính `guest_fallback` dùng chung userId nên (nếu userId đó có couple) cùng một couple_id.
- localStorage hỏng thì `analytics.js:21-23` sinh distinct_id UUID mới mỗi lần tải trang và không có `$identify` cho UUID đó. Dấu hiệu đo được: một couple_id có nhiều distinct_id chưa từng identify (couple khách bình thường: 1).
- Capture tự viết, không có `$device_id`, `$session_id` (0/4120), nên thiết bị/phiên chỉ xấp xỉ bằng distinct_id.

## Kết quả đường gián tiếp (toàn bộ dữ liệu, 2026-06-21 đến 2026-11-29)

| Phép đếm | Kết quả |
| --- | --- |
| Tổng sự kiện / distinct_id | 4120 / 223 |
| Sự kiện có couple_id / không có | 837 / 3283 |
| Số couple_id khác nhau | 31 |
| Phân bố distinct_id mỗi couple_id | 1 distinct_id: 31 couple; >= 2: 0 couple |
| Couple có distinct_id chưa identify (không phải `user_*`, không nằm trong `$anon_distinct_id`) | 26 couple, 187 sự kiện, đều 1 distinct_id/couple |
| Couple ứng viên (>= 2 distinct_id chưa identify) | 0 |
| `$anon_distinct_id` khác nhau trong `$identify` | 6 (trên 108 sự kiện `$identify`) |

Chỉ ghi số đếm, không chép couple_id.

## Hạn chế (vì sao tự tin chỉ trung bình)

- Dữ liệu nhỏ: 31 couple; 3283/4120 sự kiện không có couple_id (chưa tải xong `/api/me`, hoặc chưa có couple). Người dính lỗi mà userId `guest_fallback` chưa có couple thì không có couple_id, nên không thấy được.
- Người dính lỗi mà localStorage hỏng cũng có thể chặn `th_anon_id`; mỗi lần tải sinh UUID mới, nhưng các UUID đó nếu chưa kịp có couple_id thì chỉ tăng số distinct_id không couple (không đo được là ai).
- 0 ứng viên nghĩa là không có bằng chứng; không chứng minh server sạch.

## Số liệu đường trực tiếp (365 ngày, chưa lọc test account vì kết quả đều 0)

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

-- Đường gián tiếp (v2): phân bố distinct_id chưa identify trên mỗi couple_id
SELECT d, count() AS couples, sum(n) AS events, min(first_ts), max(last_ts) FROM (
 SELECT properties.couple_id AS c, count(DISTINCT distinct_id) AS d, count() AS n, min(timestamp) AS first_ts, max(timestamp) AS last_ts
 FROM events WHERE properties.couple_id IS NOT NULL
 AND distinct_id NOT IN (SELECT properties.$anon_distinct_id FROM events WHERE event='$identify')
 AND position(distinct_id,'user_')!=1 GROUP BY c) GROUP BY d ORDER BY d
-- Cùng cấu trúc, không lọc identify: 31 couple, tất cả d=1.
-- Tổng: count(), count(DISTINCT distinct_id), count(DISTINCT properties.couple_id), countIf(properties.couple_id IS NULL),
--   count(DISTINCT properties.$anon_distinct_id) trên $identify  -> 4120, 223, 31, 3283, 6
```
Lưu ý skill: tổng hợp đơn giản nên chạy bằng SQL thô, chưa đối chiếu bằng query-trends; vì mọi số đều 0 nên lọc test account không đổi kết luận.
</details>

## Chưa kiểm và cách kiểm an toàn (Capu quyết)

Câu hỏi thật là: trên server có dữ liệu (couple, ngân sách, danh sách khách...) nào gắn userId `guest_fallback` không, và gồm bao nhiêu bản ghi. Phải kiểm ở kho dữ liệu, không qua API:

1. Capu (hoặc người có quyền admin) chạy truy vấn chỉ đếm trực tiếp trên kho (D1/KV), ví dụ `SELECT count(*) FROM <bảng couple/profile> WHERE user_id = 'guest_fallback'`, và tương tự cho các bảng khác theo userId; xuất con số, không xuất nội dung.
2. Không gọi endpoint production với Bearer `guest_fallback` (backend chấp nhận mọi token `guest_*`, nên gọi sẽ đọc/ghi dữ liệu của mọi người dùng dính lỗi).
3. Nếu có số > 0: dữ liệu đã trộn giữa nhiều người, chưa thể tách theo người từ phía server; việc xử lý (tách, xoá, liên hệ) là mức "Hỏi trước".

## Đề xuất đo thêm

Thêm cờ boolean `guest_token_fallback` (không gửi token) vào `app_loaded` khi `getGuestToken` rơi vào nhánh catch, để đo tần suất về sau. Mức tự tin: đường trực tiếp cao; đường gián tiếp trung bình (dữ liệu nhỏ, 31 couple); tần suất lỗi thực tế và phía server: chưa đo được.
