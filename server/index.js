// 은총의 언덕 — 웹 페이지와 실시간 접속 서버를 한 프로그램으로 띄웁니다.
const http = require('http');
const path = require('path');
const express = require('express');
const { Server, matchMaker } = require('@colyseus/core');
const { WebSocketTransport } = require('@colyseus/ws-transport');
const { PilgrimRoom } = require('./room');
const sec = require('./security');

const PORT = Number(process.env.PORT || 2567);
const ADMIN_KEY = process.env.ADMIN_KEY || '';
if (ADMIN_KEY && ADMIN_KEY.length < 16) console.warn('[보안] ADMIN_KEY 가 16자보다 짧아 관리 기능을 껐습니다.');
const ADMIN_ON = ADMIN_KEY.length >= 16;

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', false);

// ---- 보안 헤더: 이 사이트 파일과 구글 글꼴만 불러오게 하고, 다른 사이트 안에 끼워 넣지 못하게 ----
app.use((req, res, next) => {
  const host = String(req.headers.host || '').replace(/[^A-Za-z0-9.:-]/g, '');
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    `connect-src 'self' wss://${host} ws://${host}`,
    "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"
  ].join('; '));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (req.headers['x-forwarded-proto'] === 'https') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  next();
});

app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'], dotfiles: 'ignore', index: 'index.html' }));
app.get('/health', (req, res) => res.json({ ok: true }));

// ---- 관리 (신부님·봉사자용): 헤더로만 비밀번호를 받고, 틀리면 15분에 5번까지 ----
const adminFails = new Map();   // ip -> { n, t }  틀린 횟수
const LOCK_MS = 15 * 60000;
const adminRouter = express.Router();
adminRouter.use(express.json({ limit: '2kb' }));
adminRouter.use((req, res, next) => {
  if (!ADMIN_ON) return res.status(404).end();
  const ip = sec.clientIp(req), now = Date.now();
  let f = adminFails.get(ip);
  if (f && now - f.t > LOCK_MS) { adminFails.delete(ip); f = null; }
  if (f && f.n >= 5) return res.status(429).json({ error: '너무 많이 틀렸습니다. 15분 뒤 다시 시도하세요' });
  if (sec.keyMatches(req.get('x-admin-key'), ADMIN_KEY)) return next();
  adminFails.set(ip, { n: (f ? f.n : 0) + 1, t: f ? f.t : now });
  console.warn('[보안] 관리자 비밀번호 틀림', new Date().toISOString(), ip);
  res.status(403).json({ error: '관리자 키가 맞지 않습니다' });
});
// 서버가 내 IP 를 어떻게 보는지 확인: GET /admin/whoami  (배포 후 한 번 확인용)
adminRouter.get('/whoami', (req, res) => {
  res.json({ seenAs: sec.clientIp(req), xForwardedFor: req.headers['x-forwarded-for'] || null,
    cfConnectingIp: req.headers['cf-connecting-ip'] || null, trueClientIp: req.headers['true-client-ip'] || null });
});
// 조별 접속자 목록: GET /admin/rooms
adminRouter.get('/rooms', async (req, res) => {
  const rooms = await matchMaker.query({ name: 'pilgrim' });
  const out = [];
  for (const r of rooms) {
    let players = [];
    try { players = await matchMaker.remoteRoomCall(r.roomId, 'listPlayers', []); } catch (e) {}
    out.push({ roomId: r.roomId, group: r.metadata && r.metadata.n, clients: r.clients, players });
  }
  res.json(out);
});
// 내보내기(+ 정해진 시간 재입장 금지): POST /admin/kick  { roomId, id }
adminRouter.post('/kick', async (req, res) => {
  const roomId = String((req.body && req.body.roomId) || '');
  const id = String((req.body && req.body.id) || '');
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(roomId) || !/^[A-Za-z0-9_-]{1,32}$/.test(id)) return res.status(400).json({ error: '형식이 맞지 않습니다' });
  try { res.json({ ok: await matchMaker.remoteRoomCall(roomId, 'kick', [id]) }); }
  catch (e) { res.status(404).json({ error: '방이나 사람을 찾지 못했습니다' }); }
});
app.use('/admin', adminRouter);

app.use((req, res) => res.status(404).send('찾을 수 없습니다'));
app.use((err, req, res, next) => { res.status(400).json({ error: '잘못된 요청입니다' }); });

const server = http.createServer(app);
server.headersTimeout = 15000;
server.requestTimeout = 15000;
const gameServer = new Server({
  greet: false,
  transport: new WebSocketTransport({ server, maxPayload: 4 * 1024, pingInterval: 15000, pingMaxRetries: 2 })
});
gameServer.define('pilgrim', PilgrimRoom);

// 입장 요청(/matchmake) 횟수 제한: IP당 1분에 60번. Colyseus 가 붙인 처리기 앞에 끼워 넣습니다.
const matchLimit = sec.limiter(60, 60000);
function guardMatchmake() {
  const listeners = server.listeners('request').slice(0);
  server.removeAllListeners('request');
  server.on('request', (req, res) => {
    if (req.url && req.url.indexOf('/matchmake') !== -1 && req.method !== 'OPTIONS') {
      const ip = sec.clientIp(req);
      if (sec.isBanned(ip) || !matchLimit(ip)) { res.writeHead(429, { 'Content-Type': 'application/json' }); return res.end('{"error":"잠시 후 다시 시도하세요"}'); }
    }
    for (const l of listeners) l.call(server, req, res);
  });
}

guardMatchmake();
gameServer.listen(PORT).then(() => {
  console.log(`은총의 언덕 서버가 포트 ${PORT} 에서 열렸습니다. 관리 기능: ${ADMIN_ON ? '켜짐' : '꺼짐'}`);
});
