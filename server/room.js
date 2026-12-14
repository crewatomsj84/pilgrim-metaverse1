// 순례 방 하나 = 최대 50명. 가득 차면 Colyseus 가 자동으로 다음 방(다음 조)을 엽니다.
const { Room } = require('colyseus');
const { clean, mask } = require('./filter');

const MAX = Number(process.env.MAX_PER_ROOM || 50);
const usedNumbers = new Set();   // 지금 열려 있는 조 번호
function nextNumber() { let n = 1; while (usedNumbers.has(n)) n++; usedNumbers.add(n); return n; }

function num(v, lo, hi, d) {
  v = Number(v);
  return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
}

class PilgrimRoom extends Room {
  onCreate() {
    this.maxClients = MAX;
    this.setSeatReservationTime(60);   // 느린 휴대폰도 자리를 잃지 않도록
    this.n = nextNumber();
    this.setMetadata({ n: this.n });
    this.setPatchRate(null);           // 상태 동기화는 쓰지 않고 메시지로만 주고받습니다
    this.players = new Map();          // sessionId -> { p, dirty, last, lastMsg }

    // 위치·동작·이름·대화: 클라이언트가 보내는 "내 상태"
    this.onMessage('p', (client, obj) => {
      const pl = this.players.get(client.sessionId);
      if (!pl || !obj || typeof obj !== 'object') return;
      const now = Date.now();
      if (now - pl.last < 50) return;  // 초당 20번 넘게 보내면 무시
      pl.last = now;
      pl.p = this.sanitize(obj, pl, now);
      pl.dirty = true;
    });

    // 신고: 지금은 서버 로그에 남깁니다 (관리자가 확인)
    this.onMessage('report', (client, obj) => {
      const target = obj && this.players.get(String(obj.id));
      console.log('[신고]', new Date().toISOString(), '방', this.n, '신고자', client.sessionId,
        '대상', obj && obj.id, target ? JSON.stringify({ n: target.p.n, m: target.p.m }) : '');
    });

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

  sanitize(o, pl, now) {
    const prev = pl.p || {};
    const p = {
      x: num(o.x, -70, 70, 0), z: num(o.z, -70, 70, 48), y: num(o.y, -5, 15, 0),
      r: num(o.r, -1e3, 1e3, 0), v: num(o.v, 0, 8, 0),
      s: o.s ? 1 : 0, p: o.p ? 1 : 0, c: o.c === 1 ? 1 : 0, o: Math.round(num(o.o, 0, 3, 0)),
      b: Math.round(num(o.b, 0, 1e6, 0)),
      n: mask(clean(o.n, 12)),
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

  sendAll(client) {
    const list = [];
    this.players.forEach((v, id) => list.push({ id, p: v.p }));
    if (client) client.send('all', list); else this.broadcast('all', list);
  }

  onJoin(client) {
    this.players.set(client.sessionId, { p: {}, dirty: false, last: 0, lastMsg: 0 });
    client.send('meta', { n: this.n, max: this.maxClients, me: client.sessionId });
    this.sendAll();
  }

  onDispose() { usedNumbers.delete(this.n); }

  onLeave(client) {
    this.players.delete(client.sessionId);
    this.sendAll();
  }

  // 관리자용 (server/index.js 의 /admin 에서 부릅니다)
  listPlayers() {
    const out = [];
    this.players.forEach((v, id) => out.push({ id, name: v.p.n || '', lastMessage: v.p.m || '' }));
    return out;
  }
  kick(id) {
    const c = this.clients.find(c => c.sessionId === id);
    if (c) { c.leave(4001); return true; }
    return false;
  }
}

module.exports = { PilgrimRoom };
