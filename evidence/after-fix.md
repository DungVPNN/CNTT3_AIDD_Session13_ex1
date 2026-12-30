| STT | Đường gọi | Dữ liệu gửi | Máy chủ trả | Còn chạy? |
|---|---|---|---|---|
| 1 | POST /api/bookings (đặt lịch) | `{bad` | 400 Dữ liệu JSON không hợp lệ | Có |
| 2 | POST /api/bookings (đặt lịch) | `(để trống)` | 400 Dữ liệu gửi lên không được để trống | Có |
| 3 | POST /api/bookings (đặt lịch) | `null` | 400 Dữ liệu gửi lên phải là một đối tượng JSON | Có |
| 4 | POST /api/bookings (đặt lịch) | `{"roomId":1,"owner":"Nam","date":"2030-05-06","startTime":"09:00","endTime":"10:00"}` | 400 Thông tin chưa hợp lệ | Có |
| 5 | POST /api/bookings (đặt lịch) | `[1,2,3]` | 400 Dữ liệu gửi lên phải là một đối tượng JSON | Có |
| 6 | PATCH /api/bookings/1/cancel (hủy lịch) | `{bad` | 400 Dữ liệu JSON không hợp lệ | Có |
| 7 | PATCH /api/bookings/1/cancel (hủy lịch) | `(để trống)` | 400 Dữ liệu gửi lên không được để trống | Có |
| 8 | PATCH /api/bookings/1/cancel (hủy lịch) | `null` | 400 Dữ liệu gửi lên phải là một đối tượng JSON | Có |
| 9 | PATCH /api/bookings/1/cancel (hủy lịch) | `{}` | 400 Phạm vi hủy lịch không hợp lệ, chỉ nhận single hoặc following | Có |
| 10 | PATCH /api/bookings/1/cancel (hủy lịch) | `{"scope":"abc"}` | 400 Phạm vi hủy lịch không hợp lệ, chỉ nhận single hoặc following | Có |
| 11 | PATCH /api/bookings/1/reschedule (đổi giờ) | `{bad` | 400 Dữ liệu JSON không hợp lệ | Có |
| 12 | PATCH /api/bookings/1/reschedule (đổi giờ) | `(để trống)` | 400 Dữ liệu gửi lên không được để trống | Có |
| 13 | PATCH /api/bookings/1/reschedule (đổi giờ) | `null` | 400 Dữ liệu gửi lên phải là một đối tượng JSON | Có |
| 14 | PATCH /api/bookings/1/reschedule (đổi giờ) | `{"startTime":"09:00"}` | 400 Vui lòng nhập đầy đủ giờ bắt đầu và giờ kết thúc | Có |
