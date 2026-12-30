# S13 Bài 02 - Một yêu cầu hỏng làm cả web tắt

Bài làm nằm trong thư mục `ex02/app` của gói bài tập.

- `answers.md` — báo cáo: bảng tái hiện trước/sau khi sửa, nguyên nhân, các đường cùng kiểu lỗi, cách sửa, cách chạy lại.
- `ai-log.md` — nhật ký giao việc cho agent.
- `evidence/` — bảng kết quả, log máy chủ và kết quả `npm test` trước/sau khi sửa.
- `server/index.js` — mã đã sửa.
- `tests/malformed-body.api.test.js` — test hồi quy viết trước khi sửa.
- `scripts/repro-bad-payloads.mjs` — script chạy `npm run server`, gửi 14 dữ liệu sai và kiểm tra máy chủ còn sống.

Chạy nhanh:

```bash
npm install
npm test
npm run repro
npm run server
```
