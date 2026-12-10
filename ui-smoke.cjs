/* DOM-handler smoke tests. These do not replace a real-browser layout test. */
'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert/strict');
const html = fs.readFileSync(__dirname + '/frontline-duel.html', 'utf8');
class Classes {
  constructor(value) { this.values = new Set(value.split(/\s+/).filter(Boolean)); }
  add(v) { this.values.add(v); }
  remove(v) { this.values.delete(v); }
  contains(v) { return this.values.has(v); }
  toggle(v, force) { if (force === undefined) force = !this.values.has(v); force ? this.add(v) : this.remove(v); return force; }
}
function environment(enable3D=false) {
  const nodes = new Map(), timeouts = new Map(); let id = 0;
  const graphics={draws:0,vertices:0,uploads:0,artDraws:0,textureUploads:0,useArt:false,callbacks:[]};
  const fakeGL=new Proxy({}, {get(target,key){if(/^[A-Z_]+$/.test(key))return 1;if(key==='getShaderParameter'||key==='getProgramParameter')return ()=>true;if(key==='getAttribLocation')return (_,name)=>['aPosition','aNormal','aColor','aGlow'].indexOf(name);if(key==='getUniformLocation')return (_,name)=>name;if(key==='uniform1f')return (name,value)=>{if(name==='uUseArt')graphics.useArt=value===1};if(key==='texImage2D')return ()=>{graphics.textureUploads++};if(key==='bufferData')return (_,vertices)=>{graphics.vertices+=vertices.length/10;graphics.uploads++};if(key==='drawArrays')return ()=>{graphics.draws++;if(graphics.useArt)graphics.artDraws++};return ()=>({})}});
  const fakeHUD=new Proxy({}, {get(){return ()=>{}},set(){return true}});
  function parse(s) {
    const tags = s.match(/<[a-z][^>]*>/gi) || [];
    for (const tag of tags) {
      const key = (tag.match(/\bid="([^"]+)"/) || [])[1];
      if (key) { const n = new Node(key); n.classList = new Classes((tag.match(/\bclass="([^"]+)"/) || [,''])[1]); n.value = (tag.match(/\bvalue="([^"]*)"/) || [,''])[1]; nodes.set(key, n); }
    }
  }
  class Node {
    constructor(key) { this.id = key; this.classList = new Classes(''); this.style = {}; this.textContent = ''; this.value = ''; this.disabled = false; this._html = ''; }
    set innerHTML(s) { this._html = s; parse(s); }
    get innerHTML() { return this._html; }
    querySelector() { return { focus() {} }; }
    appendChild(child) { this.children = this.children || []; this.children.push(child); }
    getContext(type) { return enable3D?(type==='2d'?fakeHUD:fakeGL):null; }
    getBoundingClientRect() { return {left:0,top:0,width:800,height:600}; }
    addEventListener(name,handler) { this.listeners=this.listeners||{};this.listeners[name]=handler; }
    remove() {}
    focus() {} select() {} click() { if (this.onclick) this.onclick(); }
  }
  parse(html);
  const document = { getElementById: key => nodes.get(key) || null, addEventListener() {}, createElement: () => new Node('new'), execCommand: () => true };
  const ctx = { document, location: { protocol: 'file:', origin: 'null' }, console, Date, Blob, URL, sessionStorage: { getItem() { return null; }, setItem() {} }, setTimeout(fn, delay) { const key = ++id; timeouts.set(key, { fn, delay }); return key; }, clearTimeout(key) { timeouts.delete(key); }, setInterval() {}, btoa: s => Buffer.from(s).toString('base64'), atob: s => Buffer.from(s, 'base64').toString() };
  if(enable3D)ctx.Image=class {constructor(){this.width=1024;this.height=1024}set src(v){if(this.onload)this.onload()}};
  if(enable3D)ctx.requestAnimationFrame=fn=>{graphics.callbacks.push(fn);return graphics.callbacks.length};
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(html.match(/<script id="rules">([\s\S]*?)<\/script>/)[1], ctx);
  vm.runInContext(html.match(/<script id="scene">([\s\S]*?)<\/script>/)[1], ctx);
  vm.runInContext(html.match(/<script id="client">([\s\S]*?)<\/script>/)[1], ctx);
  return { ctx, nodes, timers: timeouts, graphics, get: key => nodes.get(key) };
}
function clickCell(env, x, y) { env.get('board').onclick({ target: { closest(selector) { return selector === '[data-x]' ? { getAttribute(k) { return k === 'data-x' ? String(x) : String(y); } } : null; } } }); }
function clickUnit(env, id) { env.get('board').onclick({ target: { closest(selector) { return selector === '[data-unit]' ? { getAttribute() { return id; } } : null; } } }); }
function clickAction(env, id) { env.get('actions').onclick({ target: { closest() { return { disabled: false, getAttribute() { return id; } }; } } }); }
async function main() {
  const a = environment();
  assert(a.get('modalContent').innerHTML.includes('AI 상대 연습'));
  assert.equal((a.get('board').innerHTML.match(/class="cell"/g) || []).length, 120);
  a.get('practice').click(); a.get('deployReady').click(); assert(a.get('overlay').classList.contains('hidden')); assert.equal(a.get('connection').textContent, 'TRAINING / AI');
  clickUnit(a, '1-groza'); assert(a.get('hero-name') === undefined); assert(a.get('portrait').innerHTML.includes('GROZA')); assert(a.get('guardButton').disabled);
  clickUnit(a, '0-groza'); clickCell(a, 2, 1); assert(a.get('turnSub').textContent.includes('이동 완료')); assert(a.get('turnText').textContent.includes('BLUE'));
  a.get('guardButton').click(); assert(a.get('turnText').textContent.includes('RED'));
  for (let i = 0; i < 4 && a.get('turnText').textContent.includes('RED'); i++) { const entry = [...a.timers].find(([,t]) => t.delay === 600); assert(entry); a.timers.delete(entry[0]); entry[1].fn(); }
  assert(a.get('turnText').textContent.includes('BLUE'));
  a.get('helpButton').click(); assert(a.get('modalContent').innerHTML.includes('조사 내용'));
  a.get('backMenu').click(); a.get('hotseat').click(); a.get('deployReady').click(); a.get('deployReady').click();
  clickAction(a, 'skill1'); assert(!a.get('confirm').classList.contains('hidden')); a.get('commitButton').click(); assert(a.get('turnText').textContent.includes('RED'));
  a.get('menuButton').click(); a.get('p2p').click(); assert(a.get('offer')); assert(a.get('answer')); assert(a.get('applyAnswer')); a.get('menuButton').click(); a.get('relay').click(); assert(a.get('createRoom')); assert(a.get('joinRoom')); assert(a.get('resumeRoom'));
  console.log('PASS HTML initialization, 120-cell board, menu, practice, inspection, movement, activation, AI, skill confirmation, multiplayer menus');
  const host = environment(), guest = environment();
  let hostPC, guestPC;
  class Peer {
    constructor() { this.iceGatheringState = 'complete'; this.connectionState = 'new'; this.localDescription = null; }
    createDataChannel() { this.ch = { readyState: 'connecting', send(s) { guestPC.ch.onmessage({ data: s }); }, close() {} }; return this.ch; }
    async createOffer() { hostPC = this; return { type: 'offer', sdp: 'test-offer' }; }
    async createAnswer() { guestPC = this; this.ch = { readyState: 'connecting', send(s) { hostPC.ch.onmessage({ data: s }); }, close() {} }; this.ondatachannel({ channel: this.ch }); return { type: 'answer', sdp: 'test-answer' }; }
    async setLocalDescription(d) { this.localDescription = d; }
    async setRemoteDescription(d) { if (d.type === 'answer') { this.ch.readyState = 'open'; guestPC.ch.readyState = 'open'; this.ch.onopen(); guestPC.ch.onopen(); } }
    addEventListener() {} removeEventListener() {} close() {}
  }
  host.ctx.RTCPeerConnection = Peer; guest.ctx.RTCPeerConnection = Peer;
  host.get('p2p').click(); guest.get('p2p').click(); host.get('ice').value='[]'; guest.get('ice').value='[]';
  host.get('offer').click();
  for (let n = 0; n < 8; n++) await Promise.resolve();
  const offer = host.get('outgoing').value; assert(offer.startsWith('FD1.'));
  guest.get('incoming').value = offer; guest.get('answer').click();
  for (let n = 0; n < 10; n++) await Promise.resolve();
  const answer = guest.get('outgoing').value; assert(answer.startsWith('FD1.'));
  host.get('incoming').value = answer; host.get('applyAnswer').click();
  for (let n = 0; n < 8; n++) await Promise.resolve();
  assert.equal(host.get('connection').textContent, 'P2P / CONNECTED'); assert.equal(guest.get('connection').textContent, 'P2P / CONNECTED');
  assert(host.get('overlay').classList.contains('hidden')); assert(guest.get('overlay').classList.contains('hidden'));
  host.get('deployRoster').onclick({target:{closest(){return {getAttribute(){return 'nemesis'}}}}});
  guest.get('deployRoster').onclick({target:{closest(){return {getAttribute(){return 'colphne'}}}}});
  assert(host.get('redRoster').innerHTML.includes('콜펜')); assert(guest.get('blueRoster').innerHTML.includes('네메시스'));
  host.get('deployReady').click(); guest.get('deployReady').click();
  host.get('guardButton').click(); assert(guest.get('turnText').textContent.includes('RED')); guest.get('guardButton').click(); assert(host.get('turnText').textContent.includes('BLUE'));
  host.get('helpButton').click(); host.get('surrender').click();
  for (const env of [host, guest]) { const task = [...env.timers].find(([,t]) => t.delay === 1600); assert(task); task[1].fn(); }
  host.get('rematch').click(); guest.get('rematch').click(); host.get('deployReady').click(); guest.get('deployReady').click();
  assert(host.get('turnText').textContent.includes('BLUE')); assert(guest.get('turnText').textContent.includes('BLUE')); assert(host.get('overlay').classList.contains('hidden')); assert(guest.get('overlay').classList.contains('hidden'));
  console.log('PASS two simulated clients: offer/answer UI, host validation, guest command, state sync, two-party rematch (transport mocked; not a real ICE connection)');
  const lesson=environment();lesson.get('tutorialStart').click();assert(lesson.get('timer').innerHTML.includes('∞'));lesson.get('tutorialNext').click();
  clickUnit(lesson,'0-groza');clickCell(lesson,3,4);assert(lesson.get('tutorialTitle').textContent.includes('일반 사격'));
  clickAction(lesson,'attack');clickUnit(lesson,'1-groza');lesson.get('commitButton').click();
  clickUnit(lesson,'0-qiongjiu');clickAction(lesson,'skill0');clickUnit(lesson,'1-groza');lesson.get('commitButton').click();
  assert(lesson.get('damageRecap').innerHTML.includes('안정 붕괴'));
  clickUnit(lesson,'0-suomi');clickAction(lesson,'skill1');clickUnit(lesson,'0-groza');lesson.get('commitButton').click();
  clickUnit(lesson,'0-groza');clickAction(lesson,'skill2');clickCell(lesson,7,3);lesson.get('commitButton').click();
  clickUnit(lesson,'0-tololo');clickCell(lesson,5,5);lesson.get('guardButton').click();
  const finished=[...lesson.timers].find(([,t])=>t.delay===1600);assert(finished);finished[1].fn();assert(lesson.get('modalContent').innerHTML.includes('첫 작전 준비 완료'));
  console.log('PASS complete tutorial UI: selection, move, attack confirmation, break, shield, area attack, capture, completion');
  const three=environment(true);
  assert(!three.get('view3D').disabled);assert(!three.get('boardWrap').classList.contains('view-2d'));
  assert(three.graphics.callbacks.length);three.graphics.callbacks.shift()();assert(three.graphics.draws>0);assert(three.graphics.vertices>10000);assert.equal(three.graphics.artDraws,8);assert.equal(three.graphics.textureUploads,2,'one placeholder and one atlas upload');
  const uploads=three.graphics.uploads;three.get('rotateLeft').click();three.graphics.callbacks.shift()();assert.equal(three.graphics.uploads,uploads,'camera rotation must reuse GPU geometry');assert.equal(three.graphics.textureUploads,2,'rotation must not reupload textures');
  three.get('practice').click();three.get('deployReady').click();clickAction(three,'skill1');assert(three.get('rangeText').textContent.includes('아군 버프'));assert(three.get('confirm').innerHTML.includes('완벽한 엄호'));
  three.get('view2D').click();assert(three.get('boardWrap').classList.contains('view-2d'));assert(!three.get('floatLayer').classList.contains('hidden'));three.get('view3D').click();assert(!three.get('boardWrap').classList.contains('view-2d'));
  three.get('commitButton').click();assert(three.get('damageRecap').innerHTML.includes('완벽한 엄호'));
  console.log('PASS 3D initialization/render callback, buff range, forecast, feedback, and 2D/3D switching (WebGL calls mocked)');
}
module.exports={environment,clickCell,clickUnit,clickAction};
if(require.main===module)main().catch(e => { console.error(e); process.exitCode = 1; });
