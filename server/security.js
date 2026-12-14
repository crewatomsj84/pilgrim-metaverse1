// 공격 막기: 접속자 IP 확인, IP별 접속 수 제한, 차단(밴), 요청 횟수 제한, 관리자 비밀번호 비교.
const crypto = require('crypto');

const MAX_PER_IP = Number(process.env.MAX_PER_IP || 20);        // 한 IP(성당 와이파이 등)에서 동시에 들어올 수 있는 수
const MAX_TOTAL = Number(process.env.MAX_TOTAL || 500);         // 서버 전체 동시 접속 상한
const BAN_MINUTES = Number(process.env.BAN_MINUTES || 60);      // 관리자가 내보낸 사람의 재입장 금지 시간
const PROXY_HOPS = Number(process.env.PROXY_HOPS || 1);         // Render·Fly 처럼 앞에 프록시가 하나 있으면 1

// 프록시가 붙여 준 X-Forwarded-For 의 오른쪽에서 PROXY_HOPS 번째 값을 씁니다.
// (왼쪽 값은 접속자가 마음대로 적어 보낼 수 있어서 믿지 않습니다.)
// IP_HEADER 를 정하면(예: cf-connecting-ip) 그 헤더를 씁니다. 프록시가 덮어써 주는 헤더일 때만 쓰세요.
const IP_HEADER = String(process.env.IP_HEADER || '').toLowerCase();
function clientIp(req) {
  const sock = (req.socket && req.socket.remoteAddress) || '';
  if (IP_HEADER) { const v = String((req.headers && req.headers[IP_HEADER]) || '').split(',')[0].trim(); if (v) return v; }
  if (!PROXY_HOPS) return sock;
  const xff = String((req.headers && req.headers['x-forwarded-for']) || '').split(',').map(s => s.trim()).filter(Boolean);
  return xff.length >= PROXY_HOPS ? xff[xff.length - PROXY_HOPS] : sock;
}

const perIp = new Map();      // ip -> 지금 접속 수
let total = 0;
const bans = new Map();       // ip -> 풀리는 시각

function isBanned(ip) {
  const until = bans.get(ip);
  if (!until) return false;
  if (Date.now() > until) { bans.delete(ip); return false; }
  return true;
}
function ban(ip) { if (ip) bans.set(ip, Date.now() + BAN_MINUTES * 60000); }

// 입장 허락 여부. 허락하면 자리 하나를 잡습니다 (나갈 때 release).
function admit(ip) {
  if (isBanned(ip)) return '잠시 입장이 제한되었습니다';
  if (total >= MAX_TOTAL) return '지금은 순례자가 너무 많습니다. 잠시 후 다시 와 주세요';
  if ((perIp.get(ip) || 0) >= MAX_PER_IP) return '같은 곳에서 접속한 사람이 너무 많습니다';
  perIp.set(ip, (perIp.get(ip) || 0) + 1);
  total++;
  return null;
}
function release(ip) {
  const n = (perIp.get(ip) || 0) - 1;
  if (n > 0) perIp.set(ip, n); else perIp.delete(ip);
  total = Math.max(0, total - 1);
}

// 간단한 요청 횟수 제한기: windowMs 동안 max 번까지
function limiter(max, windowMs) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); hits.forEach((v, k) => { if (now - v.t > windowMs) hits.delete(k); }); }, windowMs).unref();
  return function allow(key) {
    const now = Date.now();
    let h = hits.get(key);
    if (!h || now - h.t > windowMs) { h = { t: now, n: 0 }; hits.set(key, h); }
    h.n++;
    return h.n <= max;
  };
}

// 관리자 비밀번호: 길이가 다르거나 짧으면 거부, 같은 길이는 시간 차가 나지 않게 비교
function keyMatches(given, real) {
  if (!real || real.length < 16 || typeof given !== 'string') return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(real).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = { clientIp, admit, release, ban, isBanned, limiter, keyMatches, MAX_PER_IP, MAX_TOTAL };
