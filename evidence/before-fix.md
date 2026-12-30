| STT | Đường gọi | Dữ liệu gửi | Máy chủ trả | Còn chạy? |
|---|---|---|---|---|
| 1 | POST /api/bookings (đặt lịch) | `{bad` | Không trả lời (ECONNRESET) | Không (SyntaxError: Expected property name or '}' in JSON at position 1 (line 1 column 2)) |
| 2 | POST /api/bookings (đặt lịch) | `(để trống)` | Không trả lời (ECONNRESET) | Không (SyntaxError: Unexpected end of JSON input) |
| 3 | POST /api/bookings (đặt lịch) | `null` | Không trả lời (ECONNRESET) | Không (TypeError: Cannot destructure property 'roomId' of 'body' as it is null.) |
| 4 | POST /api/bookings (đặt lịch) | `{"roomId":1,"owner":"Nam","date":"2030-05-06","startTime":"09:00","endTime":"10:00"}` | 400 Thông tin chưa hợp lệ | Có |
| 5 | POST /api/bookings (đặt lịch) | `[1,2,3]` | 400 Thông tin chưa hợp lệ | Có |
| 6 | PATCH /api/bookings/1/cancel (hủy lịch) | `{bad` | Không trả lời (ECONNRESET) | Không (SyntaxError: Expected property name or '}' in JSON at position 1 (line 1 column 2)) |
| 7 | PATCH /api/bookings/1/cancel (hủy lịch) | `(để trống)` | 200 {"ok":true,"id":1,"status":"cancelled","cancelledIds":[1]} | Có |
| 8 | PATCH /api/bookings/1/cancel (hủy lịch) | `null` | 200 {"ok":true,"id":1,"status":"cancelled","cancelledIds":[]} | Có |
| 9 | PATCH /api/bookings/1/cancel (hủy lịch) | `{}` | 200 {"ok":true,"id":1,"status":"cancelled","cancelledIds":[]} | Có |
| 10 | PATCH /api/bookings/1/cancel (hủy lịch) | `{"scope":"abc"}` | 200 {"ok":true,"id":1,"status":"cancelled","cancelledIds":[]} | Có |
| 11 | PATCH /api/bookings/1/reschedule (đổi giờ) | `{bad` | 400 Dữ liệu không hợp lệ | Có |
| 12 | PATCH /api/bookings/1/reschedule (đổi giờ) | `(để trống)` | 400 Giờ kết thúc phải sau giờ bắt đầu | Có |
| 13 | PATCH /api/bookings/1/reschedule (đổi giờ) | `null` | 400 Giờ kết thúc phải sau giờ bắt đầu | Có |
| 14 | PATCH /api/bookings/1/reschedule (đổi giờ) | `{"startTime":"09:00"}` | 400 Giờ kết thúc phải sau giờ bắt đầu | Có |
