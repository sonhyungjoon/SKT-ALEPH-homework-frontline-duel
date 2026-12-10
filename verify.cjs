'use strict';
const assert = require('assert/strict');
const fs = require('fs');
const vm = require('vm');
const { spawn } = require('child_process');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'frontline-duel.html'), 'utf8');
const context = {};
vm.runInNewContext(html.match(/<script id="rules">([\s\S]*?)<\/script>/)[1], context);
const E = context.Tactics;
let checks = 0;
function test(name, fn) { fn(); checks++; console.log('PASS', name); }
function fresh() { return E.create(1000); }
function plain(s) { s.map.forEach(r => r.fill(0)); return s; }
function invariant(s) {
  const occupied = new Set();
  for (const u of s.units) {
    const k = E.kit(u);
    assert(u.hp >= 0 && u.hp <= k.hp, 'HP bounds');
    assert(u.sta >= 0 && u.sta <= k.sta, 'stability bounds');
    assert(u.energy >= 0 && u.energy <= 6, 'energy bounds');
    assert(u.shield >= 0, 'shield bounds');
    if (E.alive(u)) { const pos = u.x + ',' + u.y; assert(!occupied.has(pos), 'tile collision'); occupied.add(pos); assert.equal(s.map[u.y][u.x], 0); }
  }
  if (s.active) { const u = E.unit(s, s.active); assert(u && E.alive(u) && !u.used && u.team === s.turn, 'valid active unit'); }
  if (s.winner === null) assert(E.commands(s, s.turn).length > 0, 'available command');
}
test('spawn symmetry and legal initial board', () => {
  const s = fresh(); invariant(s);
  for (const key of E.ORDER) { const a = E.unit(s, '0-' + key), b = E.unit(s, '1-' + key); assert.equal(a.x + b.x, 11); assert.equal(a.y + b.y, 9); }
  for (let y = 0; y < E.H; y++) for (let x = 0; x < E.W; x++) assert.equal(s.map[y][x], s.map[E.H - y - 1][E.W - x - 1]);
});
test('illegal commands do not mutate state or reset the clock', () => {
  const s = fresh(), before = JSON.stringify(s);
  for (const [team, c] of [[1, { kind: 'guard', unit: '1-groza' }], [0, { kind: 'move', unit: '0-groza', x: 999, y: 0 }], [0, { kind: 'attack', unit: '0-groza', target: '1-groza' }], [0, { kind: 'hack', unit: '0-groza' }], [0, null]]) { assert(!E.apply(s, team, c, 2000).ok); assert.equal(JSON.stringify(s), before); }
});
test('move locks the unit, resets 180 seconds, and cannot be repeated', () => {
  const s = fresh(), u = E.unit(s, '0-groza'), p = E.reachable(s, u)[0];
  assert(E.apply(s, 0, { kind: 'move', unit: u.id, x: p.x, y: p.y }, 5000).ok);
  assert.equal(s.turn, 0); assert.equal(s.active, u.id); assert.equal(s.deadline, 185000);
  assert(!E.apply(s, 0, { kind: 'guard', unit: '0-suomi' }, 6000).ok);
  assert(!E.apply(s, 0, { kind: 'move', unit: u.id, x: 1, y: 1 }, 6000).ok);
  assert(E.apply(s, 0, { kind: 'guard', unit: u.id }, 6000).ok); assert.equal(s.turn, 1); assert.equal(s.active, null); assert(u.used);
});
test('timeout auto-guards and advances exactly once per deadline', () => {
  const s = fresh(); assert(!E.expire(s, 180999)); assert(E.expire(s, 181000)); assert.equal(s.turn, 1); assert(s.units[0].used); assert(s.units[0].guard); assert.equal(s.rev, 1); assert(!E.expire(s, 181001));
});
test('walls block sight; low obstacles give directional cover only', () => {
  const s = plain(fresh()), a = s.units[0], b = s.units[4]; a.x = 1; a.y = 1; b.x = 4; b.y = 1;
  s.map[1][3] = 1; assert(E.los(s, a, b)); assert(E.covered(s, a, b));
  const reduced = E.stats(s, a, b, 1, 2, 'physical', false).damage;
  s.map[1][3] = 0; assert(!E.covered(s, a, b)); assert(reduced < E.stats(s, a, b, 1, 2, 'physical', false).damage);
  s.map[1][3] = 2; assert(!E.los(s, a, b));
});
test('weakness breaks stability before damage; shield does not absorb stability', () => {
  const s = plain(fresh()), a = E.unit(s, '0-qiongjiu'), b = E.unit(s, '1-groza'); a.x = 1; a.y = 1; b.x = 4; b.y = 1; s.map[1][3] = 1; b.sta = 3; b.shield = 100;
  const weak = E.stats(s, a, b, 1.5, 3, 'burn', false), normal = E.stats(s, a, b, 1.5, 3, 'physical', false);
  assert(weak.damage > normal.damage); assert.equal(weak.hp, 0); assert.equal(weak.stability, 3);
  const hp = b.hp; assert(E.apply(s, 0, { kind: 'skill0', unit: a.id, target: b.id }, 2000).ok); assert.equal(b.hp, hp); assert.equal(b.sta, 0); assert(b.shield < 100);
});
test('Qiongjiu support triggers, is bounded, and does not chain', () => {
  const s = plain(fresh()), a = E.unit(s, '0-tololo'), q = E.unit(s, '0-qiongjiu'), b = E.unit(s, '1-suomi');
  a.x = 3; a.y = 3; q.x = 2; q.y = 3; b.x = 5; b.y = 3; b.shield = 1000;
  assert(E.apply(s, 0, { kind: 'attack', unit: a.id, target: b.id }, 2000).ok); assert.equal(q.support, 1); assert.equal(s.effects.filter(e => e.kind === '지원 사격').length, 1);
  assert(E.apply(s, 0, { kind: 'attack', unit: a.id, target: b.id }, 3000).ok); assert.equal(q.support, 2);
  s.turn = 0; const g = E.unit(s, '0-groza'); g.x = 3; g.y = 2;
  assert(E.apply(s, 0, { kind: 'attack', unit: g.id, target: b.id }, 4000).ok); assert.equal(q.support, 2); assert.equal(s.effects.filter(e => e.kind === '지원 사격').length, 0);
});
test('Tololo gains one extra action and cannot gain a dead-unit extra action', () => {
  const s = plain(fresh()), a = E.unit(s, '0-tololo'), b = E.unit(s, '1-suomi'); a.x = 3; a.y = 3; b.x = 5; b.y = 3; b.shield = 1000;
  assert(E.apply(s, 0, { kind: 'attack', unit: a.id, target: b.id }, 2000).ok); assert.equal(s.turn, 0); assert.equal(s.active, a.id); assert.equal(a.energy, 0); assert(a.extraUsed);
  assert(E.apply(s, 0, { kind: 'attack', unit: a.id, target: b.id }, 3000).ok); assert.equal(s.turn, 1); assert(a.used);
  const z = plain(fresh()), t = E.unit(z, '0-tololo'), enemy = E.unit(z, '1-suomi'), g = E.unit(z, '1-groza'); t.x = 3; t.y = 3; t.hp = 1; enemy.x = 5; enemy.y = 3; g.x = 4; g.y = 4;
  assert(E.apply(z, 0, { kind: 'attack', unit: t.id, target: enemy.id }, 2000).ok); assert.equal(t.hp, 0); assert.equal(z.active, null);
});
test('Suomi restores stability, protects allies, and prevents self-target misuse', () => {
  const s = plain(fresh()), a = E.unit(s, '0-suomi'), b = E.unit(s, '0-groza'); a.x = 2; a.y = 2; b.x = 3; b.y = 2; b.sta = 1;
  assert(!E.apply(s, 0, { kind: 'skill1', unit: a.id, target: a.id }, 2000).ok);
  assert(E.apply(s, 0, { kind: 'skill1', unit: a.id, target: b.id }, 2000).ok); assert.equal(b.shield, 24); assert.equal(b.sta, 3);
});
test('round alternation, capture scoring, cooldown, and 20-round draw', () => {
  const s = plain(fresh()); s.units[0].x = 5; s.units[0].y = 4;
  for (let i = 0; i < 8; i++) { const c = E.commands(s, s.turn).find(a => a.kind === 'guard'); assert(E.apply(s, s.turn, c, 2000 + i).ok); }
  assert.equal(s.round, 2); assert.equal(s.turn, 1); assert.equal(s.score[0], 1); assert(s.units.every(u => !u.used));
  s.round = 20; s.score = [0, 0]; s.units[0].x = 1; s.units[0].y = 1;
  for (let i = 0; i < 8; i++) { const c = E.commands(s, s.turn).find(a => a.kind === 'guard'); assert(E.apply(s, s.turn, c, 3000 + i).ok); }
  assert.equal(s.winner, 2);
});
test('capture wins at six, contested center gives no points, and shield expires', () => {
  function guardRound(s, now) { const round = s.round; while (s.winner === null && s.round === round) { const c = E.commands(s, s.turn).find(a => a.kind === 'guard'); assert(E.apply(s, s.turn, c, now++).ok); } }
  const s = plain(fresh()); s.units[0].x = 5; s.units[0].y = 4; s.units[4].x = 6; s.units[4].y = 5;
  guardRound(s, 2000); assert.equal(s.score[0], 0); assert.equal(s.score[1], 0);
  s.units[4].x = 10; s.units[4].y = 8; s.units[0].shield = 24; s.units[0].shieldUntil = s.round + 1;
  guardRound(s, 3000); assert.equal(s.units[0].shield, 24); guardRound(s, 4000); assert.equal(s.units[0].shield, 0);
  while (s.winner === null) guardRound(s, 5000 + s.round * 50);
  assert.equal(s.winner, 0); assert.equal(s.score[0], 6); assert.equal(s.reason, '중앙 점령 6점');
});
test('skill cooldown prevents immediate reuse and clears after the advertised skipped round', () => {
  const s = plain(fresh()), a = E.unit(s, '0-qiongjiu'), b = E.unit(s, '1-suomi'); a.x = 3; a.y = 3; b.x = 5; b.y = 3; b.shield = 1000;
  assert(E.apply(s, 0, { kind: 'skill0', unit: a.id, target: b.id }, 2000).ok); assert.equal(a.cd[0], 2);
  while (s.round < 2) { const c = E.commands(s, s.turn).find(a => a.kind === 'guard'); assert(E.apply(s, s.turn, c, 3000).ok); }
  assert.equal(a.cd[0], 1); assert(E.validAction(s, 0, { kind: 'skill0', unit: a.id, target: b.id }, 0));
  while (s.round < 3) { const c = E.commands(s, s.turn).find(a => a.kind === 'guard'); assert(E.apply(s, s.turn, c, 4000).ok); }
  assert.equal(a.cd[0], 0); assert.equal(E.validAction(s, 0, { kind: 'skill0', unit: a.id, target: b.id }, 0), '');
});
test('complete AI and seeded random games preserve invariants and terminate', () => {
  let seed = 371;
  function random() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  for (let game = 0; game < 8; game++) {
    const s = fresh(); let count = 0;
    while (s.winner === null && count < 1000) {
      const choices = E.commands(s, s.turn);
      const c = game < 2 ? E.ai(s, s.turn) : choices[Math.floor(random() * choices.length)];
      assert(c, 'a legal action exists'); const r = E.apply(s, s.turn, c, 1000 + count * 100); assert(r.ok, r.error); count++; invariant(s);
    }
    assert(s.winner !== null, 'game must terminate'); assert(count < 1000);
  }
});

async function networkTests() {
  const port = 18787;
  const child = spawn(process.execPath, [path.join(__dirname, 'server.cjs')], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = ''; child.stderr.on('data', d => { stderr += d; });
  try {
    await new Promise((resolve, reject) => { child.stdout.once('data', resolve); child.once('exit', code => reject(Error('Server exited: ' + code + ' ' + stderr))); setTimeout(() => reject(Error('server startup timeout')), 3000).unref(); });
    const base = 'http://127.0.0.1:' + port;
    async function post(p, data) { const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); return { status: r.status, value: await r.json() }; }
    const page = await fetch(base + '/'); assert.equal(await page.text(), html);
    const host = (await post('/api/create', { name: '테스트 A' })).value;
    assert.equal(host.side, 0); assert(!host.ready);
    const early = await post('/api/action', { code: host.code, token: host.token, revision: 2, command: { kind: 'guard', unit: '0-groza' } }); assert.equal(early.status, 409);
    const guest = (await post('/api/join', { code: host.code, name: '테스트 B' })).value; assert.equal(guest.side, 1); assert(guest.ready);
    assert.equal((await post('/api/join', { code: host.code })).status, 409);
    assert.equal((await post('/api/action', { code: host.code, token: 'wrong' })).status, 403);
    const abort = new AbortController();
    const stream = await fetch(base + '/api/events?code=' + host.code + '&token=' + guest.token, { signal: abort.signal });
    assert.equal(stream.status, 200); const reader = stream.body.getReader(); let buffered = '';
    async function eventAt(rev) {
      const end = Date.now() + 3000;
      while (Date.now() < end) {
        let i;
        while ((i = buffered.indexOf('\n\n')) >= 0) { const line = buffered.slice(0, i); buffered = buffered.slice(i + 2); const p = line.match(/data: (.*)/); if (p) { const ev = JSON.parse(p[1]); if (ev.state.rev >= rev) return ev; } }
        const timeout = new Promise((_, reject) => setTimeout(() => reject(Error('SSE timeout')), 3100).unref());
        const next = await Promise.race([reader.read(), timeout]); if (next.done) throw Error('SSE closed unexpectedly'); buffered += new TextDecoder().decode(next.value);
      }
      throw Error('event not delivered');
    }
    await eventAt(0);
    assert.equal(host.state.phase, 'deployment');
    const locked = await post('/api/action', { code: host.code, token: host.token, revision: 0, command: {kind:'guard',unit:'0-groza'} }); assert.equal(locked.status,400);
    await post('/api/action', {code:host.code,token:host.token,revision:0,command:{kind:'ready'}});
    await post('/api/action', {code:host.code,token:guest.token,revision:1,command:{kind:'ready'}});
    await eventAt(2);
    const illegal = await post('/api/action', { code: host.code, token: guest.token, revision: 2, command: { kind: 'guard', unit: '1-groza' } }); assert.equal(illegal.status, 400);
    const moved = await post('/api/action', { code: host.code, token: host.token, revision: 2, command: { kind: 'move', unit: '0-groza', x: 2, y: 1 } }); assert.equal(moved.status, 200); assert.equal(moved.value.state.rev, 3);
    const received = await eventAt(3); assert.deepEqual(received.state, moved.value.state);
    assert.equal((await post('/api/action', { code: host.code, token: host.token, revision: 2, command: { kind: 'guard', unit: '0-groza' } })).status, 409);
    const end = await post('/api/action', { code: host.code, token: host.token, revision: 3, command: { kind: 'guard', unit: '0-groza' } }); assert.equal(end.value.state.turn, 1); await eventAt(4);
    const guestPlay = await post('/api/action', { code: host.code, token: guest.token, revision: 4, command: { kind: 'guard', unit: '1-groza' } }); assert.equal(guestPlay.status, 200); assert.equal(guestPlay.value.state.turn, 0); await eventAt(5);
    const surrender = await post('/api/action', { code: host.code, token: host.token, revision: 5, command: { kind: 'surrender' } }); assert.equal(surrender.value.state.winner, 1);
    await post('/api/rematch', { code: host.code, token: host.token });
    const rematch = await post('/api/rematch', { code: host.code, token: guest.token }); assert.equal(rematch.value.state.winner, null); assert.equal(rematch.value.state.round, 1); assert(rematch.value.state.rev > 6); assert.equal(rematch.value.state.phase, 'deployment');
    const afterRematch = await eventAt(rematch.value.state.rev); assert.deepEqual(afterRematch.state, rematch.value.state);
    abort.abort(); await reader.cancel().catch(() => {});
    checks++; console.log('PASS two-client room API + immediate SSE synchronization + authentication + stale revision + rematch');
  } finally { child.kill('SIGTERM'); await new Promise(resolve => child.once('exit', resolve)); }
}
networkTests().then(() => console.log('\n' + checks + ' suites passed.')).catch(e => { console.error(e); process.exitCode = 1; });
