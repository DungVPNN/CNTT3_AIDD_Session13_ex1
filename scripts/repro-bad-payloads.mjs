// Starts the real server with `npm run server` (throwaway database) and sends
// malformed payloads to every API route that reads a JSON body. After each
// request it checks /api/health to see whether the server is still alive.
//
// Usage:
//   node scripts/repro-bad-payloads.mjs [--log <server-log-file>] [--md <table-file>]
//   npm run repro

import {spawn, spawnSync} from 'node:child_process';
import {createWriteStream, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const isWindows = process.platform === 'win32';

const args = process.argv.slice(2);
const readOption = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const logFile = readOption('--log');
const mdFile = readOption('--md');

const VALID_BOOKING = {roomId: 1, owner: 'Nam', title: 'Họp thử', date: '2030-05-06', startTime: '09:00', endTime: '10:00'};
const missingTitle = {...VALID_BOOKING};
delete missingTitle.title;

const CASES = [
  {route: 'POST /api/bookings (đặt lịch)', kind: 'sai dạng', method: 'POST', path: '/api/bookings', body: '{bad'},
  {route: 'POST /api/bookings (đặt lịch)', kind: 'để trống', method: 'POST', path: '/api/bookings', body: ''},
  {route: 'POST /api/bookings (đặt lịch)', kind: 'null', method: 'POST', path: '/api/bookings', body: 'null'},
  {route: 'POST /api/bookings (đặt lịch)', kind: 'thiếu trường title', method: 'POST', path: '/api/bookings', body: JSON.stringify(missingTitle)},
  {route: 'POST /api/bookings (đặt lịch)', kind: 'sai kiểu (mảng)', method: 'POST', path: '/api/bookings', body: '[1,2,3]'},
  {route: 'PATCH /api/bookings/1/cancel (hủy lịch)', kind: 'sai dạng', method: 'PATCH', path: '/api/bookings/1/cancel', body: '{bad'},
  {route: 'PATCH /api/bookings/1/cancel (hủy lịch)', kind: 'để trống', method: 'PATCH', path: '/api/bookings/1/cancel', body: ''},
  {route: 'PATCH /api/bookings/1/cancel (hủy lịch)', kind: 'null', method: 'PATCH', path: '/api/bookings/1/cancel', body: 'null'},
  {route: 'PATCH /api/bookings/1/cancel (hủy lịch)', kind: 'thiếu trường scope', method: 'PATCH', path: '/api/bookings/1/cancel', body: '{}'},
  {route: 'PATCH /api/bookings/1/cancel (hủy lịch)', kind: 'scope sai', method: 'PATCH', path: '/api/bookings/1/cancel', body: '{"scope":"abc"}'},
  {route: 'PATCH /api/bookings/1/reschedule (đổi giờ)', kind: 'sai dạng', method: 'PATCH', path: '/api/bookings/1/reschedule', body: '{bad'},
  {route: 'PATCH /api/bookings/1/reschedule (đổi giờ)', kind: 'để trống', method: 'PATCH', path: '/api/bookings/1/reschedule', body: ''},
  {route: 'PATCH /api/bookings/1/reschedule (đổi giờ)', kind: 'null', method: 'PATCH', path: '/api/bookings/1/reschedule', body: 'null'},
  {route: 'PATCH /api/bookings/1/reschedule (đổi giờ)', kind: 'thiếu trường endTime', method: 'PATCH', path: '/api/bookings/1/reschedule', body: '{"startTime":"09:00"}'},
];

const getFreePort = () =>
  new Promise((resolve) => {
    const probe = createServer();
    probe.listen(0, '127.0.0.1', () => {
      const {port} = probe.address();
      probe.close(() => resolve(port));
    });
  });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForHealth(port, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`, {signal: AbortSignal.timeout(500)});
      if (response.ok) return true;
    } catch {
      // server not ready yet
    }
    await sleep(50);
  }
  return false;
}

function stopTree(child) {
  if (!child || child.exitCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => resolve();
    child.once('exit', done);
    if (isWindows) {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {stdio: 'ignore'});
    } else {
      child.kill('SIGTERM');
    }
    setTimeout(done, 2000);
  });
}

async function main() {
  const tempDir = mkdtempSync(join(tmpdir(), 'booking-repro-'));
  const dbPath = join(tempDir, 'repro.db');
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const logStream = logFile ? createWriteStream(logFile, {flags: 'w'}) : null;
  let server = null;
  let logs = [];

  const startServer = async () => {
    logs = [];
    const child = spawn(isWindows ? 'npm.cmd' : 'npm', ['run', 'server'], {
      cwd: projectRoot,
      env: {...process.env, PORT: String(port), DB_PATH: dbPath},
      shell: isWindows,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    child.stdout.on('data', (chunk) => logs.push(chunk.toString()));
    child.stderr.on('data', (chunk) => logs.push(chunk.toString()));
    const ready = await waitForHealth(port);
    if (!ready) throw new Error(`Server did not start on port ${port}:\n${logs.join('')}`);
    return child;
  };

  const rows = [];
  try {
    server = await startServer();
    for (const [index, testCase] of CASES.entries()) {
      let statusText = 'Không trả lời';
      let bodyText = '';
      try {
        const response = await fetch(`${baseUrl}${testCase.path}`, {
          method: testCase.method,
          headers: {'content-type': 'application/json'},
          body: testCase.body,
          signal: AbortSignal.timeout(3000),
        });
        bodyText = await response.text();
        let parsed = bodyText;
        try {
          const json = JSON.parse(bodyText);
          parsed = json?.error ? json.error : bodyText;
        } catch {
          // keep raw text
        }
        statusText = `${response.status} ${parsed}`;
      } catch (error) {
        statusText = `Không trả lời (${error.cause?.code || error.name})`;
      }

      await sleep(250);
      const alive = await waitForHealth(port, 1000);
      let exitInfo = '';
      if (!alive) {
        const exitCode = server.exitCode;
        await sleep(100);
        const serverLog = logs.join('');
        const errorLine = serverLog.split(/\r?\n/).find((line) => /SyntaxError|TypeError/.test(line))?.trim();
        exitInfo = errorLine || 'server đã dừng';
        if (logStream) {
          logStream.write(`\n===== Lần ${index + 1}: ${testCase.method} ${testCase.path} body=${JSON.stringify(testCase.body)} =====\n`);
          logStream.write(serverLog);
        }
        await stopTree(server);
        server = await startServer();
      }

      rows.push({
        no: index + 1,
        route: testCase.route,
        kind: testCase.kind,
        payload: testCase.body === '' ? '(để trống)' : testCase.body,
        response: statusText,
        alive,
        exitInfo,
      });
      console.log(
        `[${index + 1}/${CASES.length}] ${testCase.route} | ${testCase.kind} | ${JSON.stringify(testCase.body)} -> ${statusText} | còn chạy: ${alive ? 'Có' : `Không (${exitInfo})`}`,
      );
    }
  } finally {
    await stopTree(server);
    logStream?.end();
    rmSync(tempDir, {recursive: true, force: true});
  }

  const escapeCell = (value) => String(value).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  const markdown = [
    '| STT | Đường gọi | Dữ liệu gửi | Máy chủ trả | Còn chạy? |',
    '|---|---|---|---|---|',
    ...rows.map(
      (row) =>
        `| ${row.no} | ${escapeCell(row.route)} | \`${escapeCell(row.payload)}\` | ${escapeCell(row.response)} | ${row.alive ? 'Có' : `Không (${escapeCell(row.exitInfo)})`} |`,
    ),
  ].join('\n');
  console.log('\n' + markdown + '\n');
  if (mdFile) writeFileSync(mdFile, markdown + '\n', 'utf8');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
