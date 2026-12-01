# T-264: lấy link Google Maps bằng Google AI Mode cho 10 vendor

Việc của Capu: với mỗi vendor dưới đây, hỏi Google AI Mode theo câu mẫu, rồi dán link Google Maps (và tên + địa chỉ AI Mode đưa ra) vào bảng. Không chắc thì ghi "không chắc". AI Mode không đưa link thì ghi "không có".

Đây là 10 vendor của run 7 mà Google Maps trả về **một nơi khác** (khác cả số nhà lẫn đường). Insight sẽ so link AI Mode với kết quả mình đang lấy.

## Câu hỏi mẫu cho AI Mode

> Tìm trên Google Maps doanh nghiệp "<tên>" (dịch vụ <hạng mục>) ở "<địa chỉ>", TP.HCM. Cho tôi đúng link Google Maps của doanh nghiệp đó, tên và địa chỉ đang hiển thị trên Google Maps, và doanh nghiệp còn hoạt động không. Nếu không tìm thấy hoặc không chắc, nói rõ.

## Bảng điền

| # | id | Tên | Hạng mục | Địa chỉ trong dữ liệu | Link Google Maps (AI Mode) | Tên + địa chỉ AI Mode đưa | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | marry_02105b9b1c6a | Make up Thư Ngô | trang điểm | 463B/53D/19A Cách Mạng Tháng 8, P.13, Quận 10 | | | |
| 2 | marry_1428e94d76ce | In Thiệp Cưới Giá Rẻ - Quang Minh | thiệp cưới | 8B Nguyễn Hữu Tiến, P. Tây Thạnh, Tân Phú | | | |
| 3 | marry_278d1172a122 | WEDDINGBOOK Saigon | áo cưới | 583 Sư Vạn Hạnh, P.13, Quận 10 | | | |
| 4 | marry_39c9df30ce25 | Cho thuê xe Thành Nhân | xe cưới | 107B Trần Hưng Đạo, P.6, Quận 5 | | | |
| 5 | marry_63b238fca544 | Studio Nguyên Hồng | trang điểm / áo cưới | 351 Lê Quang Định, P.5, Bình Thạnh | | | |
| 6 | marry_72a8f0da4bdc | Thiệp cưới Loan Phụng | thiệp cưới | 244A2 Nguyễn Văn Đậu, P.11, Bình Thạnh | | | |
| 7 | marry_893b821db892 | Công ty TNHH KPrint | thiệp cưới | 449/3 Sư Vạn Hạnh, P.12, Quận 10 | | | |
| 8 | marry_ad3973d42e4a | Thiệp cưới The Simple | thiệp cưới | 193/9R Điện Biên Phủ, P.15 (nay P. Gia Định), Bình Thạnh | | | |
| 9 | marry_ae0f1462abce | D'art chocolate | quà cưới | 55/4 Lê Thị Hồng Gấm (nay P. Bến Thành), Q.1 | | | |
| 10 | marry_df2047b7e3e9 | Rocketto Dessert | quà cưới | 210/2A Cách Mạng Tháng 8, P.10, Quận 3 | | | |

Xong thì dán bảng vào chat (hoặc sửa file này) và báo Chief of Staff; Chief giao Insight so sánh (T-264).
