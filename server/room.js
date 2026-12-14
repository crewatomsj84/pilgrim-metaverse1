// 순례 방 하나 = 최대 50명. 가득 차면 Colyseus 가 자동으로 다음 방(다음 조)을 엽니다.
const { Room } = require('@colyseus/core');
const { clean, mask, safeName } = require('./filter');
const sec = require('./security');

const MAX = Math.max(2, Math.min(100, Number(process.env.MAX_PER_ROOM || 50)));
const usedNumbers = new Set();   // 지금 열려 있는 조 번호
function nextNumber() { let n = 1; while (usedNumbers.has(n)) n++; usedNumbers.add(n); return n; }

function num(v, lo, hi, d) {
  v = Number(v);
  return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
}

class PilgrimRoom extends Room {
  onCreate() {
    this.maxClients = MAX;
    this.setSeatReservationTime(30);   // 느린 휴대폰도 자리를 잃지 않도록, 그러나 너무 길지 않게
    this.n = nextNumber();
    this.setMetadata({ n: this.n });
    this.setPatchRate(null);           // 상태 동기화는 쓰지 않고 메시지로만 주고받습니다
    this.players = new Map();          // sessionId -> { p, dirty, last, lastMsg, lastReport }
    this.pending = new Map();          // 검사는 통과했지만 아직 들어오지 않은 사람 (끊기면 자리 반납)
    this.clock.setInterval(() => {
      const now = Date.now();
      this.pending.forEach((v, sid) => { if (now - v.t > 20000) { this.pending.delete(sid); this.free(v.client); } });
    }, 10000);

    // 위치·동작·이름·대화: 클라이언트가 보내는 "내 상태"
    this.onMessage('p', (client, obj) => {
      const pl = this.players.get(client.sessionId);
      if (!pl || !obj || typeof obj !== 'object' || Array.isArray(obj)) return;
      const now = Date.now();
      if (now - pl.last < 50) return;  // 초당 20번 넘게 보내면 무시
      pl.last = now;
      pl.p = this.sanitize(obj, pl, now);
      pl.dirty = true;
    });

    // 신고: 서버 로그에 남깁니다 (관리자가 확인). 10초에 한 번까지.
    this.onMessage('report', (client, obj) => {
      const pl = this.players.get(client.sessionId);
      if (!pl || Date.now() - pl.lastReport < 10000) return;
      pl.lastReport = Date.now();
      const id = obj && typeof obj.id === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(obj.id) ? obj.id : '';
      const target = id && this.players.get(id);
      console.log('[신고]', new Date().toISOString(), '조', this.n, '신고자', client.sessionId, '대상', id || '-',
        target ? JSON.stringify({ n: target.p.n, m: target.p.m }) : '');
    });

    // 모르는 종류의 메시지는 조용히 버립니다 (로그 도배 방지)
    this.onMessage('*', () => {});

    // 바뀐 사람만 초당 10번, 전체 명단은 2초마다
    let tick = 0;
    this.setSimulationInterval(() => {
      tick++;
      if (tick % 20 === 0) return this.sendAll();
      const upd = [];
      this.players.forEach((v, id) => { if (v.dirty) { upd.push({ id, p: v.p }); v.dirty = false; } });
      if (upd.length) this.broadcast('upd', upd);
    }, 100);
  }

  // 들어오기 전 검사: 차단된 IP, IP별·전체 접속 수
  onAuth(client, options, req) {
    const ip = sec.clientIp(req || {});
    const why = sec.admit(ip);
    if (why) throw new Error(why);
    client.userData = { ip, held: true };
    this.pending.set(client.sessionId, { client, t: Date.now() });
    return true;
  }

  sanitize(o, pl, now) {
    const prev = pl.p || {};
    const p = {
      x: num(o.x, -70, 70, 0), z: num(o.z, -70, 70, 48), y: num(o.y, -5, 15, 0),
      r: num(o.r, -1e3, 1e3, 0), v: num(o.v, 0, 8, 0),
      s: o.s ? 1 : 0, p: o.p ? 1 : 0, c: o.c === 1 ? 1 : 0, o: Math.round(num(o.o, 0, 3, 0)),
      b: Math.round(num(o.b, 0, 1e6, 0)),
      n: safeName(o.n),
      m: prev.m || '', mi: prev.mi || 0
    };
    // 새 대화는 1.2초에 한 번까지, 80자, 욕설 가리기
    const mi = Math.round(num(o.mi, 0, 1e9, 0));
    if (mi !== (prev.mi || 0) && now - pl.lastMsg > 1200) {
      const m = mask(clean(o.m, 80));
      if (m) { p.m = m; p.mi = mi; pl.lastMsg = now; }
    }
    return p;
  }

  sendAll() {
    const list = [];
    this.players.forEach((v, id) => list.push({ id, p: v.p }));
    this.broadcast('all', list);
  }

  free(client) {
    if (client.userData && client.userData.held) { client.userData.held = false; sec.release(client.userData.ip); }
  }

  onJoin(client) {
    this.pending.delete(client.sessionId);
    this.players.set(client.sessionId, { p: {}, dirty: false, last: 0, lastMsg: 0, lastReport: 0 });
    client.send('meta', { n: this.n, max: this.maxClients, me: client.sessionId });
    this.sendAll();
  }

  onLeave(client) {
    this.pending.delete(client.sessionId);
    this.free(client);
    this.players.delete(client.sessionId);
    this.sendAll();
  }

  onDispose() { usedNumbers.delete(this.n); }

  // 관리자용 (server/index.js 의 /admin 에서 부릅니다)
  listPlayers() {
    const out = [];
    this.players.forEach((v, id) => out.push({ id, name: v.p.n || '', lastMessage: v.p.m || '' }));
    return out;
  }
  kick(id) {
    const c = this.clients.find(c => c.sessionId === id);
    if (!c) return false;
    if (c.userData) sec.ban(c.userData.ip);   // 정해진 시간 동안 다시 못 들어옵니다
    c.leave(4001);
    return true;
  }
}

module.exports = { PilgrimRoom };
