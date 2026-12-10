'use strict';
const assert=require('assert/strict'),fs=require('fs'),vm=require('vm');
const ctx={};vm.createContext(ctx);['engine.js','preview.js','scene.js'].forEach(f=>vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),ctx));
const E=ctx.Tactics,P=ctx.DuelPreview,S=ctx.DuelScene;
let count=0;
function test(name,fn){fn();count++;console.log('PASS',name)}
function fresh(){const s=E.create(1000);s.map.forEach(row=>row.fill(0));return s}
test('attack overlay matches legal targets and excludes wall-blocked sight',()=>{
 const s=fresh(),u=E.unit(s,'0-qiongjiu'),a=E.unit(s,'1-groza'),b=E.unit(s,'1-tololo');u.x=3;u.y=3;a.x=5;a.y=3;b.x=3;b.y=6;s.map[4][3]=2;
 const p=P.range(s,u.id,'skill0');assert(p.targets.includes(a.id));assert(!p.targets.includes(b.id));assert(p.tiles.some(t=>t.x===5&&t.y===3));
 for(const v of s.units.filter(v=>v.team!==0&&E.alive(v)))assert.equal(p.targets.includes(v.id),!E.validAction(s,0,{kind:'skill0',unit:u.id,target:v.id},0));
});
test('local buff, self buff, and map-wide buff previews match actual affected allies',()=>{
 const s=fresh(),suomi=E.unit(s,'0-suomi'),groza=E.unit(s,'0-groza'),q=E.unit(s,'0-qiongjiu');suomi.x=2;suomi.y=2;groza.x=3;groza.y=2;q.x=9;q.y=9;suomi.energy=6;
 const targeted=P.range(s,suomi.id,'skill1',{target:groza.id});assert(targeted.targets.includes(groza.id));assert(!targeted.targets.includes(suomi.id));assert(!targeted.targets.includes(q.id));assert.deepEqual(Array.from(targeted.affected),[groza.id]);
 const global=P.range(s,suomi.id,'skill2');assert.equal(global.affected.length,4);assert.equal(global.tiles.length,120);
 const self=P.range(s,q.id,'skill2');assert.equal(self.kind,'self');assert.deepEqual(Array.from(self.targets),[q.id]);
 const cover=P.range(s,groza.id,'skill1');const f=P.forecast(s,0,{kind:'skill1',unit:groza.id});assert(f.ok);assert.deepEqual([...cover.affected].sort(),Array.from(f.effects.filter(e=>e.buff).map(e=>e.b)).sort());
});
test('hovered artillery area uses exactly the real 3×3 target set',()=>{
 const s=fresh(),g=E.unit(s,'0-groza'),a=E.unit(s,'1-groza'),b=E.unit(s,'1-suomi');g.x=3;g.y=3;g.energy=6;a.x=5;a.y=3;b.x=6;b.y=4;
 const p=P.range(s,g.id,'skill2',{x:5,y:3});assert.equal(p.area.length,9);assert(p.affected.includes(a.id)&&p.affected.includes(b.id));
 const f=P.forecast(s,0,{kind:'skill2',unit:g.id,x:5,y:3});assert(f.ok);assert.deepEqual([...p.affected].sort(),Array.from(f.effects.filter(e=>!e.buff).map(e=>e.b)).sort());
 assert.equal(P.range(s,g.id,'skill2',{x:11,y:9}).area.length,0);
});
test('forecast is non-mutating and matches applied HP, shield, stability, support and counter events',()=>{
 const s=fresh(),a=E.unit(s,'0-tololo'),b=E.unit(s,'1-suomi'),q=E.unit(s,'0-qiongjiu'),g=E.unit(s,'1-groza');a.x=3;a.y=3;b.x=5;b.y=3;b.shield=10;q.x=2;q.y=3;g.x=4;g.y=4;
 const before=JSON.stringify(s),c={kind:'skill0',unit:a.id,target:b.id},f=P.forecast(s,0,c);assert(f.ok);assert.equal(JSON.stringify(s),before);assert(f.effects.some(e=>e.kind==='지원 사격'));assert(f.effects.some(e=>e.kind==='반격'));
 E.apply(s,0,c,2000);assert.equal(JSON.stringify(s.effects),JSON.stringify(f.effects));
 for(const e of s.effects.filter(e=>!e.buff)){assert(e.hp>=0);assert(e.shield>=0);assert(e.stability>=0);assert(e.hp<=e.damage)}
});
test('lethal damage shows actual HP lost and full shields show zero HP loss',()=>{
 const s=fresh(),a=E.unit(s,'0-qiongjiu'),b=E.unit(s,'1-suomi');a.x=3;a.y=3;b.x=5;b.y=3;b.hp=1;
 const lethal=P.forecast(s,0,{kind:'skill0',unit:a.id,target:b.id});const hit=lethal.effects.find(e=>e.b===b.id);assert.equal(hit.hp,1);assert(hit.dead);
 b.hp=130;b.shield=1000;const shield=P.forecast(s,0,{kind:'skill0',unit:a.id,target:b.id});const absorbed=shield.effects.find(e=>e.b===b.id);assert.equal(absorbed.hp,0);assert(absorbed.shield>0);assert(absorbed.stability>0);
});
test('3D camera projection and floor picking round-trip across sizes and rotations',()=>{
 for(const size of [[1100,780],[440,455],[1600,650]])for(const yaw of [0,.7,2.4,-1.2]){
  const cam=S.camera(size[0],size[1],yaw,.94,1);
  for(const point of [[-5.5,0,-4.5],[0,0,0],[5.5,0,4.5]]){const p=S.project(cam,point,...size),g=S.ground(cam,p.x,p.y,...size);assert(Math.abs(g.x-point[0])<1e-5);assert(Math.abs(g.z-point[2])<1e-5)}
 }
});
test('3D mesh is finite, bounded in size, and responds to attack and buff overlays',()=>{
 const s=fresh();for(const [id,action] of [['0-groza','move'],['0-qiongjiu','attack'],['0-suomi','skill2']]){
  const data=S.build({state:s,selected:id,preview:P.range(s,id,action),positions:{}},1000);assert.equal(data.length%30,0);assert(data.length>10000&&data.length<1000000);assert([...data].every(Number.isFinite));
 }
});
test('3D movement animation routes around obstacles using adjacent legal cells',()=>{
 const s=fresh(),a={x:1,y:1},b={x:4,y:1};s.map[1][2]=2;s.map[1][3]=1;
 const path=S.route(s,a,b,0);assert.equal(path[0].x,1);assert.equal(path[path.length-1].x,4);assert(path.length>4);
 for(let i=1;i<path.length;i++){assert.equal(s.map[path[i].y][path[i].x],0);assert.equal(E.dist(path[i-1],path[i]),1)}
});
test('visual telemetry preserves existing combat outcomes through complete battles',()=>{
 const old={};vm.createContext(old);vm.runInContext(fs.readFileSync(__dirname+'/baseline-engine.js','utf8'),old);let seed=78;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 function simplify(s){return JSON.stringify({round:s.round,turn:s.turn,score:s.score,winner:s.winner,units:s.units.map(u=>{const copy={...u};delete copy.burnSource;return copy})})}
 for(let match=0;match<6;match++){const a=old.Tactics.create(1000),b=E.create(1000);let n=0;while(a.winner===null&&n<1000){const options=old.Tactics.commands(a,a.turn),c=match<2?old.Tactics.ai(a,a.turn):options[Math.floor(rand()*options.length)];assert(old.Tactics.apply(a,a.turn,c,1000+n*100).ok);assert(E.apply(b,b.turn,JSON.parse(JSON.stringify(c)),1000+n*100).ok);assert.equal(simplify(a),simplify(b));n++}assert(a.winner!==null)}
});
console.log('\n'+count+' visual and regression suites passed.');
