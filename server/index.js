// 은총의 언덕 — 웹 페이지와 실시간 접속 서버를 한 프로그램으로 띄웁니다.
const http = require('http');
const path = require('path');
const express = require('express');
const { Server, matchMaker } = require('colyseus');
const { WebSocketTransport } = require('@colyseus/ws-transport');
const { PilgrimRoom } = require('./room');

const PORT = Number(process.env.PORT || 2567);
const ADMIN_KEY = process.env.ADMIN_KEY || '';   // 비워 두면 관리 기능이 꺼집니다

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));
app.get('/health', (req, res) => res.json({ ok: true }));

// ---- 관리 (신부님·봉사자용) ----
function admin(req, res) {
  const key = req.get('x-admin-key') || req.query.key || (req.body && req.body.key);
  if (!ADMIN_KEY || key !== ADMIN_KEY) { res.status(403).json({ error: '관리자 키가 맞지 않습니다' }); return false; }
  return true;
}
// 방(조)별 접속자 목록: GET /admin/rooms  (헤더 x-admin-key)
app.get('/admin/rooms', async (req, res) => {
  if (!admin(req, res)) return;
  const rooms = await matchMaker.query({ name: 'pilgrim' });
  const out = [];
  for (const r of rooms) {
    let players = [];
    try { players = await matchMaker.remoteRoomCall(r.roomId, 'listPlayers', []); } catch (e) {}
    out.push({ roomId: r.roomId, group: r.metadata && r.metadata.n, clients: r.clients, players });
  }
  res.json(out);
});
// 내보내기: POST /admin/kick  { roomId, id }  (헤더 x-admin-key)
app.post('/admin/kick', async (req, res) => {
  if (!admin(req, res)) return;
  try {
    const ok = await matchMaker.remoteRoomCall(String(req.body.roomId), 'kick', [String(req.body.id)]);
    res.json({ ok });
  } catch (e) { res.status(404).json({ error: '방이나 사람을 찾지 못했습니다' }); }
});

const server = http.createServer(app);
const gameServer = new Server({ transport: new WebSocketTransport({ server }) });
gameServer.define('pilgrim', PilgrimRoom);

gameServer.listen(PORT).then(() => {
  console.log(`은총의 언덕 서버가 http://localhost:${PORT} 에서 열렸습니다`);
});
