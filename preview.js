/* Pure presentation helpers: share exactly the battle engine's range and validation. */
(function(root){
'use strict';
var E=root.Tactics;
function range(s,id,kind,aim){
 var u=E.unit(s,id),out={kind:'none',tiles:[],targets:[],affected:[],area:[],range:0,source:id,action:kind};
 if(!u||!E.alive(u))return out;
 var k=E.kit(u),spec=E.attackSpec(u,kind),healing=u.key==='colphne'&&(kind==='skill0'||kind==='skill2'),global=u.key==='suomi'&&kind==='skill2',self=u.key==='qiongjiu'&&kind==='skill2',buff=(u.key==='groza'&&kind==='skill1')||(u.key==='suomi'&&kind==='skill1')||global||self||healing;
 if(kind==='move'){out.kind='move';out.range=Math.max(1,k.move-u.slow);if(!u.moved)out.tiles=E.reachable(s,u).map(function(p){return {x:p.x,y:p.y,valid:true}});return out}
 if(!spec&&!buff)return out;
 out.kind=global?'global':self?'self':buff?'buff':spec.aoe?'blast':'attack';out.range=global?99:self?0:healing?(kind==='skill2'?8:6):buff?4:k.range;
 for(var y=0;y<E.H;y++)for(var x=0;x<E.W;x++){
  var p={x:x,y:y},distance=E.dist(u,p),spatial=(global||distance<=out.range)&&(!spec||E.los(s,u,p));
  if(spatial&&(!s.map[y][x]||(spec&&spec.aoe))){var c={kind:kind,unit:id,x:x,y:y};out.tiles.push({x:x,y:y,valid:spec&&spec.aoe?!E.validAction(s,s.turn,c,0):true})}
 }
 s.units.forEach(function(v){
  if(!E.alive(v))return;
  if(buff){if(v.team!==u.team||(self&&v.id!==id)||(!global&&!self&&E.dist(u,v)>out.range)||(u.key==='suomi'&&kind==='skill1'&&v.id===id))return;out.targets.push(v.id);if(global||self||u.key==='groza'||(aim&&aim.target===v.id))out.affected.push(v.id)}
  else if(v.team!==u.team&&E.dist(u,v)<=k.range&&E.los(s,u,v)){out.targets.push(v.id);if(!spec.aoe&&aim&&aim.target===v.id)out.affected.push(v.id)}
 });
 if(spec&&spec.aoe&&aim&&Number.isInteger(aim.x)&&Number.isInteger(aim.y)&&aim.x>=0&&aim.y>=0&&aim.x<E.W&&aim.y<E.H&&E.dist(u,aim)<=k.range&&E.los(s,u,aim)){
  for(var ay=Math.max(0,aim.y-1);ay<=Math.min(E.H-1,aim.y+1);ay++)for(var ax=Math.max(0,aim.x-1);ax<=Math.min(E.W-1,aim.x+1);ax++)out.area.push({x:ax,y:ay});
  out.affected=s.units.filter(function(v){return E.alive(v)&&v.team!==u.team&&Math.abs(v.x-aim.x)<=1&&Math.abs(v.y-aim.y)<=1}).map(function(v){return v.id});
 }
 return out;
}
function forecast(s,team,command){
 var error=E.validAction(s,team,command,0);if(error)return {ok:false,error:error,effects:[]};
 var copy=JSON.parse(JSON.stringify(s)),result=E.apply(copy,team,command,0);
 return {ok:result.ok,effects:copy.effects,state:copy};
}
root.DuelPreview={range:range,forecast:forecast};
})(typeof globalThis!=='undefined'?globalThis:this);
