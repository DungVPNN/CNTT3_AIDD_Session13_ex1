# S13 Bài 02 - Một yêu cầu hỏng làm cả web tắt

## 1. Tóm tắt

- Nguyên nhân: `server/index.js` gọi `JSON.parse(raw)` trần trong `POST /api/bookings` và `PATCH/POST /api/bookings/:id/cancel`. Khi body sai dạng, lỗi `SyntaxError` bay ra khỏi handler `async` không có `try/catch`, làm tiến trình Node thoát (unhandled rejection) nên web tắt hẳn. Body `null` còn gây `TypeError` khi destructure.
- Cách sửa: thêm `readJsonObject()` dùng chung cho mọi đường đọc body, ném lỗi 400 có thông báo tiếng Việt; bọc toàn bộ `handleRequest` trong `.catch()` để mọi lỗi bất ngờ trả 500 và máy chủ vẫn sống; kiểm tra `scope` hủy lịch chặt chẽ; thêm `server.on('clientError')`.
- Kiểm chứng: 14 dữ liệu sai ở bảng dưới đây trước khi sửa làm sập máy chủ 4 lần và có 4 ca hủy lịch sai vẫn trả 200; sau khi sửa cả 14 ca đều trả 400 kèm tiếng Việt và máy chủ còn chạy. Bộ test tăng từ 26 lên 43 test, tất cả đều qua.

## 2. Tái hiện trước khi sửa

Chạy `npm run server` (script `scripts/repro-bad-payloads.mjs` spawn đúng lệnh này với DB tạm), gửi từng yêu cầu rồi gọi `GET /api/health` để kiểm máy chủ còn chạy không. Kết quả đầy đủ ở `evidence/before-fix.md`, log máy chủ ở `evidence/server-before-fix.log`.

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

Dòng lỗi nguyên văn lấy từ `evidence/server-before-fix.log`:

```text
SyntaxError: Expected property name or '}' in JSON at position 1 (line 1 column 2)
    at JSON.parse (<anonymous>)
    at Server.<anonymous> (file:///C:/Users/bk1/Downloads/homework-session-13-bank/ex02/app/server/index.js:110:23)
    at process.processTicksAndRejections (node:internal/process/task_queues:105:5)

Node.js v22.20.0
```

```text
TypeError: Cannot destructure property 'roomId' of 'body' as it is null.
    at Server.<anonymous> (file:///C:/Users/bk1/Downloads/homework-session-13-bank/ex02/app/server/index.js:112:7)
```

```text
SyntaxError: Expected property name or '}' in JSON at position 1 (line 1 column 2)
    at JSON.parse (<anonymous>)
    at Server.<anonymous> (file:///C:/Users/bk1/Downloads/homework-session-13-bank/ex02/app/server/index.js:201:27)
```

## 3. Nguyên nhân

1. `POST /api/bookings` (dòng 110 cũ) và nhánh hủy lịch `PATCH/POST /api/bookings/:id/cancel` (dòng 201 cũ) gọi `JSON.parse(raw)` mà không bắt lỗi. Body `{bad` hoặc rỗng ném `SyntaxError`.
2. Callback của `createServer` là hàm `async` nhưng không có `try/catch` hay `.catch()` ở ngoài. Promise bị reject không ai xử lý nên Node 22 in lỗi rồi thoát tiến trình: máy chủ tắt, request không có phản hồi.
3. Body `null` là JSON hợp lệ nên `JSON.parse` không lỗi, nhưng dòng `const {roomId, ...} = body` ném `TypeError` vì không destructure được `null`. Đây là lỗi cùng họ nhưng nếu chỉ bọc `JSON.parse` sẽ bỏ sót.
4. Nhánh hủy lịch còn nhận mọi body không phải `following` làm `single`, nên body để trống, `null`, `{}`, `{"scope":"abc"}` đều trả 200 và hủy lịch: trái quy tắc "dữ liệu gửi lên sai dạng thì trả 400".

## 4. Các đường cùng kiểu lỗi và cách sửa

| Vị trí | Lỗi trước khi sửa | Sau khi sửa |
|---|---|---|
| `POST /api/bookings` | `JSON.parse` trần; body `null` gây `TypeError` khi destructure; body mảng/chuỗi chỉ bị coi là thiếu trường | `await readJsonObject(request)` trả 400 tiếng Việt cho JSON lỗi, body rỗng, `null`, mảng, kiểu nguyên thủy |
| `PATCH` và `POST /api/bookings/:id/cancel` | `JSON.parse` trần làm sập máy chủ; body trống/`null`/`{}`/scope lạ bị coi là `single` và trả 200 | `await readJsonObject(request)` + bắt buộc `scope` là `single` hoặc `following`, sai thì 400 |
| `PATCH /api/bookings/:id/reschedule` | Đã có `try/catch` riêng nên không sập, nhưng thông báo chung chung | Dùng chung `readJsonObject`; thiếu giờ báo `Vui lòng nhập đầy đủ giờ bắt đầu và giờ kết thúc`, giờ sai báo `Giờ kết thúc phải sau giờ bắt đầu` |
| Toàn bộ handler `handleRequest` | Không có lưới an toàn; mọi exception trong handler đều có thể giết tiến trình | `handleRequest(...).catch(...)`: `HttpError` trả đúng status + lỗi tiếng Việt; lỗi ngoài dự kiến ghi log, trả 500 tiếng Việt, tiến trình không thoát |
| Tầng HTTP | Không có xử lý `clientError` | `server.on('clientError', ...)` trả `400 Bad Request` và đóng socket, không làm sập máy chủ |
| URL hỏng | `new URL(...)` có thể ném lỗi | Bọc trong `try/catch`, trả 400 `Đường dẫn không hợp lệ` |

Phần sửa chính nằm ở `server/index.js`:

- `class HttpError` giữ status và message tiếng Việt.
- `readJsonObject(request)` đọc body, từ chối body rỗng, JSON sai dạng, `null`, mảng, chuỗi/số; trả object hợp lệ cho route.
- `handleRequest` được bọc bởi `.catch()` khi tạo server.

## 5. Kiểm chứng sau khi sửa

Gửi lại đúng 14 dữ liệu ở bảng mục 2 vào máy chủ đã sửa (`evidence/after-fix.md`; log máy chủ sau khi sửa rỗng vì không có exception nào, `evidence/server-after-fix.log`):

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

## 6. Test

- Viết test trượt trước: `tests/malformed-body.api.test.js` (17 test) gửi JSON lỗi, body rỗng, `null`, mảng/chuỗi/số, thiếu trường tới cả 3 đường đặt lịch, hủy lịch (`PATCH` và `POST`), đổi giờ; sau mỗi yêu cầu kiểm `GET /api/health` vẫn 200 và thông báo lỗi có dấu tiếng Việt.
- Trước khi sửa: `npm test` ra **26 pass / 17 fail** (`evidence/tests-before-fix.txt`) — test mới trượt vì máy chủ sập.
- Sau khi sửa: `npm test` ra **43 pass / 0 fail** (`evidence/tests-after-fix.txt`), toàn bộ 26 test cũ vẫn qua.
- Chạy lại bảng dữ liệu sai: `npm run repro` — cả 14 ca đều 400 và máy chủ còn sống.

## 7. Cách chạy lại

```bash
npm install
npm test
npm run repro
npm run server   # API ở http://localhost:5191
```

`npm run repro` chạy `node scripts/repro-bad-payloads.mjs` (có thể truyền `--md <tệp-bảng>` và `--log <tệp-log-máy-chủ>`).

## 8. Lưu ý thay đổi hành vi

- Hủy lịch nay bắt buộc body JSON có `scope` là `single` hoặc `following`. Trước đây body trống/`null`/`{}` được ngầm hiểu là `single`. Giao diện hiện tại luôn gửi `{scope}`, nên luồng web không đổi.
- Đổi giờ khi thiếu trường giờ có thông báo riêng thay vì dùng chung thông báo "Giờ kết thúc phải sau giờ bắt đầu".
- Các API hợp lệ (đặt lịch, lặp tuần, hủy, đổi giờ, phòng, health) giữ nguyên mã trạng thái và dữ liệu trả về.

## 9. Tệp đã thay đổi / bổ sung

- `server/index.js` — sửa lỗi.
- `tests/malformed-body.api.test.js` — test hồi quy viết trước khi sửa.
- `scripts/repro-bad-payloads.mjs` — script tái hiện và kiểm tra máy chủ còn sống.
- `evidence/before-fix.md`, `evidence/server-before-fix.log` — bảng và log trước khi sửa.
- `evidence/after-fix.md`, `evidence/server-after-fix.log` — bảng và log sau khi sửa.
- `evidence/tests-before-fix.txt`, `evidence/tests-after-fix.txt` — kết quả `npm test` trước/sau khi sửa.
- `ai-log.md` — nhật ký giao việc.
- `answers.md` — tài liệu này.
