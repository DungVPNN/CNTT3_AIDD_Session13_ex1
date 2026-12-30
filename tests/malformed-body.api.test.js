import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {startServer} from './server-helper.js';

// Regression tests for the Session 13 incident: a bad request body made the
// whole server exit with SyntaxError/TypeError. Every route that reads a JSON
// body must answer 400 with a Vietnamese message and keep the server alive.

const VIETNAMESE = /[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/i;

const validBooking = {
  roomId: 1,
  owner: 'Nam',
  title: 'Họp thử',
  date: '2030-05-06',
  startTime: '09:00',
  endTime: '10:00',
};

const missingTitle = {...validBooking};
delete missingTitle.title;

describe('API không được sập khi body sai', () => {
  let server;
  before(async () => {
    server = await startServer();
  });
  after(async () => {
    await server.stop();
  });

  const send = (path, method, body) => server.api(path, {method, body});

  const expectBadRequest = async (path, method, body) => {
    const res = await send(path, method, body);
    assert.equal(res.status, 400, `expected 400 for ${method} ${path} body=${JSON.stringify(body)}, got ${res.status} ${JSON.stringify(res.body)}`);
    assert.equal(typeof res.body.error, 'string');
    assert.match(res.body.error, VIETNAMESE, `error message must be Vietnamese, got: ${res.body.error}`);
    const health = await server.api('/api/health');
    assert.equal(health.status, 200, 'server must still be running after a bad request');
    assert.equal(health.body.ok, true);
  };

  describe('POST /api/bookings', () => {
    it('trả 400 khi JSON sai dạng và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings', 'POST', '{bad');
    });

    it('trả 400 khi body để trống và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings', 'POST', '');
    });

    it('trả 400 khi body là null và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings', 'POST', 'null');
    });

    it('trả 400 khi body là mảng hoặc chuỗi JSON và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings', 'POST', '[1,2,3]');
      await expectBadRequest('/api/bookings', 'POST', '"abc"');
      await expectBadRequest('/api/bookings', 'POST', '123');
    });

    it('trả 400 khi thiếu trường bắt buộc và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings', 'POST', JSON.stringify(missingTitle));
    });
  });

  describe('PATCH /api/bookings/:id/cancel', () => {
    it('trả 400 khi JSON sai dạng và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings/1/cancel', 'PATCH', '{bad');
    });

    it('trả 400 khi body để trống và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings/1/cancel', 'PATCH', '');
    });

    it('trả 400 khi body là null và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings/1/cancel', 'PATCH', 'null');
    });

    it('trả 400 khi thiếu trường scope và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings/1/cancel', 'PATCH', '{}');
    });

    it('trả 400 khi scope sai và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings/1/cancel', 'PATCH', '{"scope":"abc"}');
    });

    it('POST cancel cũng trả 400 khi JSON sai dạng và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings/1/cancel', 'POST', '{bad');
    });

    it('lịch 1 vẫn ở trạng thái đã đặt sau các yêu cầu hủy sai', async () => {
      const list = (await server.api('/api/bookings?owner=Nam')).body;
      const booking = list.find((item) => item.id === 1);
      assert.ok(booking);
      assert.equal(booking.status, 'booked');
    });
  });

  describe('PATCH /api/bookings/:id/reschedule', () => {
    it('trả 400 khi JSON sai dạng và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings/1/reschedule', 'PATCH', '{bad');
    });

    it('trả 400 khi body để trống và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings/1/reschedule', 'PATCH', '');
    });

    it('trả 400 khi body là null và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings/1/reschedule', 'PATCH', 'null');
    });

    it('trả 400 khi thiếu trường và máy chủ vẫn chạy', async () => {
      await expectBadRequest('/api/bookings/1/reschedule', 'PATCH', '{"startTime":"09:00"}');
    });
  });

  describe('yêu cầu hợp lệ vẫn hoạt động bình thường', () => {
    it('hủy lịch hợp lệ trả 200', async () => {
      const res = await send('/api/bookings/1/cancel', 'PATCH', JSON.stringify({scope: 'single'}));
      assert.equal(res.status, 200);
      assert.equal(res.body.status, 'cancelled');
    });
  });
});
