/* FRONTLINE DUEL 1.1 — zero-dependency, authoritative room server. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const os = require('os');
const html = fs.readFileSync(path.join(__dirname, 'frontline-duel.html'), 'utf8');
const match = html.match(/<script id="rules">([\s\S]*?)<\/script>/);
if (!match) throw new Error('HTML 파일의 규칙 엔진을 찾을 수 없습니다.');
const sandbox = {};
vm.runInNewContext(match[1], sandbox, { timeout: 1000 });
const E = sandbox.Tactics;
const rooms = new Map();
const rates = new Map();
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const TTL = 2 * 60 * 60 * 1000;
function name(s) { return String(s || '지휘관').replace(/[\x00-\x1f\x7f]/g, '').slice(0, 20); }
function token() { return crypto.randomBytes(24).toString('hex'); }
function makeCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = Array.from(crypto.randomBytes(6), b => letters[b % letters.length]).join(''); } while (rooms.has(c));
  return c;
}
function payload(r) { return { code: r.code, state: r.state, names: r.names, ready: r.ready, online: r.streams.map(Boolean), rematch: r.votes, serverTime: Date.now() }; }
function broadcast(r) { const data = 'data: ' + JSON.stringify(payload(r)) + '\n\n'; r.streams.forEach(s => { if (s && !s.destroyed) s.write(data); }); }
function respond(res, status, body) { if (!res.writableEnded) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); } }
function auth(code, key) {
  const r = rooms.get(String(code || '').toUpperCase());
  if (!r) return { error: '방이 없거나 만료되었습니다.', status: 404 };
  const side = r.tokens.indexOf(key);
  if (side < 0 || !key) return { error: '올바른 참가 정보가 필요합니다.', status: 403 };
  r.touched = Date.now();
  return { r, side };
}
async function body(req) {
  let text = '';
  for await (const chunk of req) { text += chunk; if (text.length > 16384) throw new Error('요청이 너무 큽니다.'); }
  const data = JSON.parse(text || '{}');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('JSON 객체가 필요합니다.');
  return data;
}
function limit(req) {
  const ip = req.socket.remoteAddress, time = Date.now();
  let r = rates.get(ip);
  if (!r || time - r.start > 60000) { r = { start: time, n: 0 }; rates.set(ip, r); }
  return ++r.n <= 100;
}
const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch (_) { return respond(res, 400, { error: '잘못된 주소입니다.' }); }
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/frontline-duel.html' || url.pathname === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return res.end(html);
  }
  if (url.pathname === '/health') return respond(res, 200, { ok: true, version: E.VERSION });
  if (req.method === 'GET' && url.pathname === '/api/events') {
    const a = auth(url.searchParams.get('code'), url.searchParams.get('token'));
    if (a.error) return respond(res, a.status, { error: a.error });
    const { r, side } = a;
    if (r.streams[side]) r.streams[side].end();
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 1500\n\n');
    r.streams[side] = res;
    broadcast(r);
    req.on('close', () => { if (r.streams[side] === res) { r.streams[side] = null; broadcast(r); } });
    return;
  }
  if (req.method !== 'POST' || !url.pathname.startsWith('/api/')) return respond(res, 404, { error: '요청 경로를 찾을 수 없습니다.' });
  if (!limit(req)) return respond(res, 429, { error: '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' });
  try {
    const d = await body(req);
    if (url.pathname === '/api/create') {
      if (rooms.size >= 500) return respond(res, 503, { error: '서버의 방이 가득 찼습니다.' });
      const code = makeCode(), key = token();
      const r = { code, tokens: [key, null], names: [name(d.name), ''], streams: [null, null], ready: false, state: E.create(Date.now(), {deployment:true}), touched: Date.now(), votes: [false, false] };
      rooms.set(code, r); return respond(res, 200, { ...payload(r), token: key, side: 0 });
    }
    if (url.pathname === '/api/join') {
      const r = rooms.get(String(d.code || '').trim().toUpperCase());
      if (!r) return respond(res, 404, { error: '방 코드를 확인하세요.' });
      if (r.tokens[1]) return respond(res, 409, { error: '이미 두 명이 참가한 방입니다. 기존 참가자는 연결 복구를 사용하세요.' });
      const key = token(); r.tokens[1] = key; r.names[1] = name(d.name); r.ready = true; r.touched = Date.now(); if(r.state.phase!=='deployment')r.state.deadline = Date.now() + E.LIMIT; broadcast(r);
      return respond(res, 200, { ...payload(r), token: key, side: 1 });
    }
    const a = auth(d.code, d.token);
    if (a.error) return respond(res, a.status, { error: a.error });
    const { r, side } = a;
    if (url.pathname === '/api/action') {
      if (!r.ready) return respond(res, 409, { error: '상대가 입장한 뒤 시작합니다.' });
      if (E.expire(r.state, Date.now())) broadcast(r);
      if (d.revision !== r.state.rev) return respond(res, 409, { error: '전투 상태가 갱신되었습니다. 최신 상태에서 다시 명령하세요.' });
      const result = E.apply(r.state, side, d.command, Date.now());
      if (!result.ok) return respond(res, 400, { error: result.error });
      broadcast(r); return respond(res, 200, payload(r));
    }
    if (url.pathname === '/api/rematch') {
      if (r.state.winner === null) return respond(res, 409, { error: '현재 전투가 끝나야 재대결할 수 있습니다.' });
      r.votes[side] = true;
      if (r.votes.every(Boolean)) { const rev = r.state.rev + 1; r.state = E.create(Date.now(), {deployment:true}); r.state.rev = rev; r.votes = [false, false]; }
      broadcast(r); return respond(res, 200, payload(r));
    }
    return respond(res, 404, { error: '알 수 없는 명령입니다.' });
  } catch (e) { return respond(res, 400, { error: '요청을 처리할 수 없습니다. JSON과 명령을 확인하세요.' }); }
});
const timer = setInterval(() => {
  const time = Date.now();
  for (const [code, r] of rooms) {
    if (r.ready && E.expire(r.state, time)) broadcast(r);
    r.streams.forEach(s => { if (s && !s.destroyed) s.write(': heartbeat\n\n'); });
    if (time - r.touched > TTL && !r.streams.some(Boolean)) rooms.delete(code);
  }
  for (const [ip, value] of rates) if (time - value.start > 120000) rates.delete(ip);
}, 500);
server.listen(PORT, HOST, () => {
  console.log('\nFRONTLINE DUEL — 방 코드 서버');
  console.log('이 기기: http://localhost:' + PORT);
  try { Object.values(os.networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal).forEach(a => console.log('같은 Wi-Fi 상대: http://' + a.address + ':' + PORT)); }
  catch (_) { console.log('같은 Wi-Fi 상대: 이 컴퓨터의 LAN IP 주소와 포트 ' + PORT + '를 사용하세요.'); }
  console.log('두 기기에서 같은 주소로 접속 → 방 코드 대전 → 새 방 / 참가');
  console.log('종료: Ctrl+C. 서버를 재시작하면 모든 방이 초기화됩니다.\n');
});
server.on('error', error => { console.error('서버를 시작할 수 없습니다:', error.message); clearInterval(timer); process.exitCode = 1; });
function stop() { clearInterval(timer); for (const r of rooms.values()) r.streams.forEach(s => { if (s) s.end(); }); server.close(() => process.exit(0)); }
process.on('SIGINT', stop); process.on('SIGTERM', stop);
