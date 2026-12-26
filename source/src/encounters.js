// EncounterRegistry and the work on foot. Small scenes with people in them that you come across: they are set up where nobody looks, act by themselves, and want something from you.
// One at a time, 6 to 12 minutes apart, never in a fight, the tutorial, a raid, a boss or a boarding. They live only in your own game: nothing is sent, other captains do not see them.
// The camera is never touched. The scenes stand in enc_scenes.js, the quests on foot in foot_quests.js.
import * as THREE from 'three';
import { prop } from './human_props.js';
import { PROG, setProgram } from './human_npc.js';
import { WC } from './worldclock.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),{sin,cos,hypot,atan2,PI,max,min,abs}=Math,R=Math.random;
const ad=(a,b)=>{let d=(b-a)%(2*PI);return d>PI?d-2*PI:d<-PI?d+2*PI:d},pickOf=L=>L[R()*L.length|0];
/* ================= the registry =================
registerEncounter({
  id, title,                          title stands over the talk window
  where:['beach','town','plain','sea','island'], weight:1, cooldown:60,      minutes until this one may come again
  cast:[{ id, role, name, at:[x,z], face:'mid'|'me'|radians, prog, pose, scale, arm, seed, on }],   metres from the middle; prog = a program of human_folk.js (PROG), pose = a pose of the body
  props:[{ id, kind, at:[x,z], y, rot }],                                                            kind = PROPKIND (enc_scenes.js) or a prop of human_props.js
  call:[who,line],                    said once when you come within 32 m
  lines:[[who,line],...],             said in turn while you stand near
  prompt:'Talk to them', talker:castId,
  offer:{ text:[..], accept, decline, more:[[key,label],..] },          buttons: accept, decline and any more
  on:{ accept:OUT, decline:OUT, key:OUT },
  steps:[{ type, t, .. }], reward:{ gold, xp, goods, crate },           the job after accept (an OUT may carry its own)
  start(E), tick(E,dt), end(E) })
OUT = { say:[[who,line],..], cost, gold, xp, goods:{rum:1}, crate:'rum', steps, reward, fight:[castIds], leave:'walk'|'run'|'stay', again:1 (the talk is not over), f(E) } or a function of E that returns one.
step types: go{at,r} dig{at,value} talk{who,out | ask:{text,accept,decline,more},on} fight{who} do{at?,tick(E,dt)->done, prompt,key(E)}     at = [x,z] from the middle, or f(E)->{x,y,z} */
export const ENCOUNTERS=[],PROPKIND={},WHERE=['beach','town','plain','sea','island'],STEPS=['go','dig','talk','fight','do'];
export function registerEncounter(d){const bad=m=>{throw new Error('encounter '+(d.id||'?')+': '+m)};if(!d.id||!d.title)bad('id and title are needed');if(ENCOUNTERS.some(e=>e.id==d.id))bad('this id exists already');
  d={weight:1,cooldown:60,cast:[],props:[],lines:[],on:{},...d};if(!d.where?.length||d.where.some(w=>!WHERE.includes(w)))bad('where must be some of '+WHERE);const ids=new Set(d.cast.map(c=>c.id)),who=w=>{if(!ids.has(w))bad('nobody is called '+w)};
  for(const c of d.cast){if(c.prog&&!PROG[c.prog])bad('no program '+c.prog)}for(const p of d.props)if(!p.kind)bad('a prop without kind');if(d.call)who(d.call[0]);for(const l of d.lines)who(l[0]);if(d.talker)who(d.talker);
  const steps=L=>{for(const s of L||[]){if(!STEPS.includes(s.type)||!s.t)bad('step '+s.type+' needs a known type and a text');if(s.type=='talk')who(s.who)}};steps(d.steps);
  if(d.offer){if(!d.offer.text||!d.offer.accept||!d.offer.decline)bad('offer needs text, accept and decline');for(const k of['accept','decline',...(d.offer.more||[]).map(m=>m[0])]){const o=d.on[k];if(!o)bad('no outcome for '+k);if(typeof o=='object')steps(o.steps)}}
  ENCOUNTERS.push(d);return d}
/* ================= the stage ================= */
let C=null,W=null,E=null,next=150,look=0,jobs=null;const _v=V(),_w=V();
export const now=()=>E;
export function init(c){C=c;W=c.world;return{tick,prompts,goal,track,qAt,qText:null,get E(){return E},force,stop:()=>drop(),marks,due:s=>{next=s},pick:choose,/** why nothing comes right now, for tests */why:()=>[C.busy()&&'busy',!C.may()&&'something bigger',!quiet()&&'not quiet',!C.P.isl&&'no island',!site(ENCOUNTERS.find(d=>d.where.includes('plain')))&&'no place'].filter(Boolean).join(', ')||'ready in '+next,board:()=>[next,Object.keys(S_().n||{})]}}
const S_=()=>{const s=C.S;return s.enc??={n:{},at:{}}};
/** free and quiet: nobody fights, nothing bigger is going on */
const quiet=()=>{const{P,S,foes}=C;if(C.busy()||S.hp<=0||S.wanted||S.place!='main'||P.fin||P.leap||P.zip||P.captive)return false;for(const f of foes)if(f.mad&&f.hp>0&&!f.ally&&f.pos.distanceTo(P.pos)<60&&f.on==P.on)return false;return true};
const flat=(x,z,y,r)=>{for(let i=0;i<8;i++){const a=i*.785,h=C.foot(W,x+sin(a)*r,z+cos(a)*r,y,.5,.6,.2);if(h==null)return false}return true};
const town=(x,z)=>{for(const q of W.folkSpots||[])if(abs(q.x-x)<26&&abs(q.z-z)<26)return true;return false};
/** what kind of ground this is: beach, town, plain or null */
export function ground(x,z){const y=W.groundAt(x,z);if(!(y>.38)||y>26||abs(W.heightAt(x,z)-y)>.22||W.indoor?.(x,y+1.4,z)>.2||W.solidD?.(x,y+1,z)<.7)return null;if(!flat(x,z,y,1.8))return null;let sea=false;for(let i=0;i<8&&!sea;i++){const a=i*.785;if(W.groundAt(x+sin(a)*9,z+cos(a)*9)<.05)sea=true}
  return{y,k:town(x,z)?'town':sea&&y<2.4?'beach':'plain'}}
/** a place for this scene: near the captain, better ahead of him, and where nobody can see it being set up */
function site(d){const{P}=C,yaw=P.yaw;let best=null,bs=1e9;for(let i=0;i<70;i++){const a=yaw+(R()-.5)*(i<45?2.4:6.28),r=36+R()*42,x=P.pos.x+sin(a)*r,z=P.pos.z+cos(a)*r,g=ground(x,z);if(!g||!d.where.includes(g.k)&&!d.where.includes('island')||abs(g.y-P.pos.y)>9)continue;
    if((W.camps||[]).some(c=>hypot(c.x-x,c.z-z)<34)||C.folk.some(f=>hypot(f.n.x-x,f.n.z-z)<6)||(W.raids||[]).some(q=>hypot(q.x-x,q.z-z)<34))continue;_v.set(x,g.y,z);if(!C.land().unseen(_v,2.1,28))continue;const s=abs(ad(yaw,a))*14+r*.3+R()*9;if(s<bs){bs=s;best={x,y:g.y,z,kind:g.k}}}return best}
const seaSite=()=>{if(!C.hosts())return null;const o=C.SH.pos;for(const e of C.ships)if(e.style=='merchant'&&!e.dead&&!e.sink&&!e.struck&&!e.captured&&!e.angry&&!e.zone&&!e.lnd&&!e.sale&&e.ship.group.visible!==false){const r=hypot(e.pos.x-o.x,e.pos.z-o.z);if(r>95&&r<330)return{x:e.pos.x,y:0,z:e.pos.z,ship:e,kind:'sea'}}return null};
const mins=()=>Date.now()/6e4;
function choose(kind){const s=S_(),L=ENCOUNTERS.filter(d=>(kind=='sea')==d.where.includes('sea')&&!(mins()-(s.at[d.id]??-1e9)<d.cooldown));/* what he has seen least comes first */let w=0;for(const d of L)w+=d._w=d.weight/(1+2*(s.n[d.id]||0));let r=R()*w;for(const d of L)if((r-=d._w)<=0)return d;return L[0]||null}
/** for tests: this one, here. Returns why not */
function force(id,at){drop();const d=ENCOUNTERS.find(e=>e.id==id);if(!d)return'no '+id;const s=at||(d.where.includes('sea')?seaSite():site(d));if(!s)return'no place';return set(d,s)?'':'did not build'}
function set(d,s){E={d,x:s.x,y:s.y,z:s.z,rot:s.rot??atan2(C.P.pos.x-s.x,C.P.pos.z-s.z),ship:s.ship||null,A:{},O:{},st:'act',t:0,li:0,lt:2,seen:false,G:new THREE.Group(),job:null,v:{},kind:s.kind};try{
    for(const p of d.props){const o=thing(p.kind);place(E,o,p.at||[0,0],p.y||0,p.rot||0);E.O[p.id||p.kind]=o}for(const c of d.cast)E.A[c.id]=person(E,c);C.scene.add(E.G);d.start?.(E)}catch(e){if(e.message!='no room for it here')console.error('encounter '+d.id,e);drop();return false}return true}
/** a thing by its kind. Same material as every tool and weapon, so no new shader */
export function thing(k){const f=PROPKIND[k];return f?f():prop(k)}
/** metres from the middle -> the world. +z of the scene looks to where the captain came from */
export function spot(E,p,o=V()){const c=cos(E.rot),s=sin(E.rot);o.x=E.x+p[0]*c+p[1]*s;o.z=E.z-p[0]*s+p[1]*c;o.y=C.foot(W,o.x,o.z,E.y,1.2,1.5,.05)??W.groundAt(o.x,o.z);return o}
function place(E,o,p,y,rot){spot(E,p,_v);o.position.set(_v.x,_v.y+y,_v.z);o.rotation.y=E.rot+rot;E.G.add(o)}
function person(E,c){const h=C.makeHuman({role:c.role||'townsman',seed:c.seed??C.look(c.role||'townsman')}),p=E.ship?V(c.at[0],0,c.at[1]):spot(E,c.at);if(E.ship){p.y=C.deckY(E.ship,p.x,p.z)}else{const q=C.land().stand(p,2.4);p.copy(q)}
  const a={id:c.id,c,h,pos:p,yaw:0,v:0,hp:1,on:'land',home:p.clone(),stun:0,scr:null,prog:c.prog||null,pose:c.pose||'free',name:c.name||'Stranger',t:R()*5,free:false};a.yaw=E.ship?(c.face||0):faceOf(E,a,c.face);if(c.scale)h.group.scale.setScalar(c.scale);if(c.arm){h.setArm?.(C.makeArm(c.arm));h.setStance?.(C.ARMS[c.arm]?.stance||'sword')}
  h.job=c.role;(E.ship?E.ship.ship.group:C.scene).add(h.group);h.group.position.copy(p);h.group.rotation.y=a.yaw;return a}
const faceOf=(E,a,f)=>typeof f=='number'?E.rot+f:f=='me'?atan2(C.P.pos.x-a.pos.x,C.P.pos.z-a.pos.z):hypot(E.x-a.pos.x,E.z-a.pos.z)>.3?atan2(E.x-a.pos.x,E.z-a.pos.z):E.rot;
/** what a scene may do with its people */
export const api={
  get C(){return C},E:()=>E,spot,
  /** said by somebody of the scene, or by a name */
  say(E,who,t){const a=E.A[who];if(a)a.tk=1.2+t.length*.045;C.UI.say(a?a.name:who,t)},
  /** he walks there along a real way */
  walk(E,a,p,v=1.5,end){a=typeof a=='string'?E.A[a]:a;if(!a||a.gone)return;const q=Array.isArray(p)?spot(E,p):p;a.scr=null;C.land().send(a,{x:q.x,y:q.y??W.groundAt(q.x,q.z),z:q.z},{v,stop:.5,end:(f,ok)=>end?.(a,ok)})},
  /** straight at something that moves. true when he is there */
  chase(a,x,z,v,dt,near=.7){const dx=x-a.pos.x,dz=z-a.pos.z,d=hypot(dx,dz);if(d<near){a.v+=(0-a.v)*(1-Math.exp(-9*dt));a.moved=1;return true}a.yaw+=ad(a.yaw,atan2(dx,dz))*(1-Math.exp(-9*dt));a.v+=(v-a.v)*(1-Math.exp(-6*dt));const y=C.stepOn('land',a.pos,sin(a.yaw)*a.v*dt,cos(a.yaw)*a.v*dt);a.pos.y+=(y-a.pos.y)*(1-Math.exp(-14*dt));a.moved=1;return false},
  prog(a,p,pose){a.prog=p||null;a.pose=pose||'free'},
  sound:(n,p,o={})=>C.au.play(n,{vol:.5,...o,dist:p?C.camera.position.distanceTo(_w.set(p.x,p.y??0,p.z)):0}),
  /** a prop leaves the stage */
  take(E,id){const o=E.O[id];if(o){o.removeFromParent();delete E.O[id]}},
  thing,
  /** he turns against you: from here on he is an ordinary enemy */
  foe(E,a,o={}){if(a.gone)return null;a.gone=1;a.scr=null;if(a.prog)try{setProgram(a.h,null)}catch(e){}const f=C.addFoe('land',a.pos.clone(),a.c.role=='townswoman'?'townswoman':'pirate',true,{h:a.h,name:a.name,gun:false,seed:1,yaw:a.yaw,...o});f.hp=f.max=o.hp||f.max*.7;f.enc=1;(E.foes??=[]).push(f);return f},
  pay(E,r){if(!r)return;if(r.gold)C.gainRaw(Math.round(r.gold),r.why||'');if(r.xp)C.xp(r.xp);for(const g in r.goods||{})C.S.goods[g]=(C.S.goods[g]||0)+r.goods[g];if(r.goods&&!r.gold)C.UI.toast(Object.entries(r.goods).map(([g,n])=>n+' '+g).join(', ')+' brought to your ship','gold');if(r.crate){const t=C.newCrate(r.crate),q=C.land().stand(_v.set(C.P.pos.x+sin(C.P.body)*1.1,C.P.pos.y,C.P.pos.z+cos(C.P.body)*1.1),2);t.g.position.copy(q);C.scene.add(t.g);C.items.push(t)}C.save()},
  drop:()=>drop()};
const need=o=>typeof o=='function'?o(E):o;
/** what an answer does */
function outcome(o){const e=E;o=need(o)||{};if(E!==e)return;let t=0;if(o.cost){C.S.gold-=o.cost;C.au.play('coin',{vol:.5})}(o.say||[]).forEach((l,i)=>{if(i==0)api.say(e,l[0],l[1]);else C.after(t,()=>{if(E===e)api.say(e,l[0],l[1])});t+=1.6+l[1].length*.04});api.pay(e,o);if(e.jt)e.jt=null;o.f?.(e);
  if(o.again){e.st='act';e.lt=6;return}
  if(o.fight){const L=o.fight;C.after(.9,()=>{if(E!==e)return;for(const id of L)api.foe(e,e.A[id]);e.job={L:[{type:'fight',who:L,t:o.t||'Win the fight'}],i:0,r:o.reward||e.d.reward};e.st='job'});e.st='wait';return}
  const L=o.steps||(o.job?e.d.steps:null);if(L){e.job={L,i:0,r:o.reward||e.d.reward};e.st='job';C.au.play('questNew',{vol:.4});C.UI.toast(L[0].t,'gold');return}
  finish(e,o.leave,t)}
function finish(e,how='walk',wait=0){e.st='done';e.t1=0;e.job=null;const s=S_();s.n[e.d.id]=(s.n[e.d.id]||0)+1;s.at[e.d.id]=mins();next=360+R()*360;C.save();if(how=='stay'||e.ship)return;C.after(max(1.4,wait*.7),()=>{if(E!==e)return;for(const id in e.A){const a=e.A[id];if(a.gone||a.still)continue;a.prog=null;a.pose='free';let q=null;for(let i=0;i<24&&!q;i++){const g=atan2(a.pos.x-C.P.pos.x,a.pos.z-C.P.pos.z)+(R()-.5)*(1.2+i*.2),r=22+R()*16,x=a.pos.x+sin(g)*r,z=a.pos.z+cos(g)*r,h=W.groundAt(x,z);if(h>.4&&abs(h-a.pos.y)<6&&ground(x,z))q={x,y:h,z}}if(q)api.walk(e,a,q,how=='run'?4.2:1.5)}})}
function stepDone(){const j=E.job,s=j.L[j.i];const e=E;if(s.done)s.done(e);if(E!==e)return;if(s.out){e.job=null;outcome(s.out);return}j.i++;if(j.i<j.L.length){C.UI.toast(j.L[j.i].t,'gold');C.au.play('levelup',{vol:.3,rate:1.15});return}api.pay(e,j.r);C.au.play('questDone',{vol:.5});const o=j.r?.say;if(o)api.say(e,o[0],o[1]);finish(e,j.r?.leave)}
const atOf=s=>!s?null:s.type=='talk'?E.A[s.who].pos:s.type=='fight'?E.foes?.find(f=>f.hp>0)?.pos||E:!s.at?null:Array.isArray(s.at)?spot(E,s.at,E.jt??=V()):s.at(E);
/** what is going on in it, for the tracker, the compass and the chart */
export const goal=()=>{const j=E?.st=='job'&&E.job,s=j&&j.L[j.i],p=s&&atOf(s);return p?{t:s.t,s:E.d.title,at:()=>{const q=E?.job&&atOf(E.job.L[E.job.i]);return q||p},k:'enc',q:'enc'}:null};
export const track=()=>{const j=E?.st=='job'&&E.job;return j?{t:E.d.title,L:j.L.map((s,i)=>[s.t,i<j.i?'d':i==j.i?'now':'']),at:atOf(j.L[j.i])}:null};
function drop(){if(!E)return;const e=E;E=null;try{e.d.end?.(e)}catch(x){console.error(x)}for(const id in e.A)if(!e.A[id].gone){e.A[id].h.group.removeFromParent()}e.G.removeFromParent();for(const k in e.v)if(e.v[k]?.stop)e.v[k].stop();if(next<60)next=60}
const lp={x:0,z:0};
export function tick(dt){marksTick(dt);const{P,S,UI}=C;if(!E){if(C.busy()||P.station=='seat')return;if((next-=dt)>0)return;next=4;if(!C.may()||!quiet())return;const sea=P.on=='ship'&&!C.SH.moored&&C.SH.v>1;if(!sea&&(P.on!='land'||P.swim||P.cl||!P.isl))return;const d=choose(sea?'sea':'land');if(!d)return;const s=d.where.includes('sea')?seaSite():site(d);if(s)set(d,s);return}
  const e=E,d=e.d;e.t+=dt;if(e.ship){e.x=e.ship.pos.x;e.z=e.ship.pos.z;if(e.ship.dead||e.ship.sink){drop();return}/* they stay aboard when he comes alongside and when he steps over; when it comes to blows they are her crew like the others */if(e.ship.angry&&!e.turned){e.turned=1;e.st='done';for(const id in e.A){const a=e.A[id];if(a.gone)continue;a.gone=1;a.scr=null;try{setProgram(a.h,null)}catch(x){}const f=C.addFoe(e.ship,a.pos.clone(),'pirate',true,{h:a.h,name:a.name,gun:false,seed:1,yaw:a.yaw});if(f){f.hp=f.max=f.max*.7}}}}
  const o=e.ship&&C.P.on!==e.ship?C.SH.pos:e.ship?e.ship.pos:P.pos,D=hypot(o.x-e.x,o.z-e.z);e.D=D;
  /* gone again when he is far away and nobody looks */if(D>(e.st=='job'?230:e.ship?420:e.st=='done'?46:125)&&(e.look=(e.look||0)-dt)<0){e.look=.5;let ok=true;for(const id in e.A)if(!e.A[id].gone&&!e.ship&&!C.land().unseen(e.A[id].pos,1.9,30))ok=false;if(ok){const s=e.seen;drop();if(!s)next=min(next,90);else if(e.st!='done')next=max(next,300);return}}
  const calm=!C.fight();if(!e.seen&&D<(e.ship?120:32)&&calm){e.seen=true;if(d.call)api.say(e,d.call[0],d.call[1])}
  if(e.st=='act'&&e.seen&&d.lines.length&&D<(e.ship?75:15)&&calm&&!C.busy()&&(e.lt-=dt)<0){const l=d.lines[e.li++%d.lines.length];api.say(e,l[0],l[1]);e.lt=4.5+l[1].length*.05+R()*2.5}
  const j=e.st=='job'&&e.job,s=j&&j.L[j.i];if(s&&!C.busy()){let ok=false;if(s.type=='go'){const p=atOf(s);ok=P.on=='land'&&hypot(p.x-P.pos.x,p.z-P.pos.z)<(s.r||3)}else if(s.type=='fight')ok=(e.foes||[]).every(f=>f.hp<=0||f.out||!C.foes.includes(f));else if(s.type=='do')ok=s.tick?.(e,dt)===true||e.did===s;if(ok){e.did=null;stepDone();if(E!==e)return}}
  d.tick?.(e,dt);if(E!==e)return;
  for(const id in e.A){const a=e.A[id];if(a.gone)continue;a.t+=dt;if(a.tk>0)a.tk-=dt;const dist=a.h.group.getWorldPosition(_w).distanceTo(C.camera.position);a.h.group.visible=dist<170;if(a.own){a.own(a,dt);continue}if(a.scr&&C.land().step(a,dt))continue;
    if(!a.moved){a.v+=(0-a.v)*(1-Math.exp(-9*dt));if(a.look){const p=a.look===1?P.pos:a.look;a.yaw+=ad(a.yaw,atan2(p.x-a.pos.x,p.z-a.pos.z))*(1-Math.exp(-5*dt))}}a.moved=0;a.h.group.position.copy(a.pos);a.h.group.rotation.y=a.yaw;act(a,dt,dist)}
  if(e.st=='act'&&D<4.2)for(const id in e.A)if(e.A[id].c.greet)e.A[id].look=1}
const O_={speed:0,grounded:true,pose:'free',lookYaw:0,lookPitch:0,ready:false,block:false};
/** his body for this frame: the program he is given stays on, whatever human_folk.js would like to do */
function act(a,dt,dist){const n=a.h.npc;/* beyond 35 m human_folk.js drops every program by itself */if(n&&dist<35){n.hi=1;const q=a.v<.25&&(a.tk>0&&!a.keep?(PROG[a.prog]?.keep?a.prog:'talk'):a.prog);if(q){if(n.pg!==q)setProgram(a.h,q);n.pd=1e9}else if(n.pg&&a.pose!='free')setProgram(a.h,null)}O_.speed=abs(a.v);O_.pose=a.pose;O_.ready=!!a.ready;O_.block=!!a.block;if(dist>48&&(a.fr=(a.fr||0)+1)%2)return;a.h.update(dist>48?dt*2:dt,O_)}
/** the talk window, in the same dress as the others */
function talk(f=E.d.offer,on=E.d.on){const e=E,d=e.d,tx=typeof f.text=='function'?f.text(e):f.text;for(const id in e.A)if(!e.A[id].gone&&!e.A[id].busy&&e.A[id].c.greet!==0&&!e.ship)e.A[id].look=1;const B=[['accept',f.accept],...(f.more||[]),['decline',f.decline]];C.au.play('ui',{vol:.4});
  C.openPanel(`<div class="talk"><div><h2>${d.talker?e.A[d.talker].name:d.head||d.title}</h2><h3>${d.title}</h3>${tx.map(l=>`<p>${l}</p>`).join('')}<div class="acts">${B.map(([k,t],i)=>`<button ${i?'':'class="main" '}data-k="${k}">${t}</button>`).join('')}</div></div></div>`,p=>{p.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const o=need(on[b.dataset.k]);if(o?.cost>C.S.gold){C.toast('You have only '+C.S.gold+' gold','bad');return}C.UI.closePanel();if(E===e)outcome(o)})})}
/** E: what the scene offers at this moment. a: the keys, p: the list on the screen */
export function prompts(p,a){const{P}=C;if(C.busy()||C.fight())return;const put=(k,l,f)=>{for(let i=p.length;i--;)if(p[i][0]==k||p[i][0]=='Hold '+k)p.splice(i,1);if(k=='E')a.hold=null;p.unshift([k,l]);a[k.toLowerCase()]=f};
  if(P.on=='land'&&!P.swim&&!P.carry&&!P.station&&!P.cl)markPrompt(p,a);const e=E;if(!e)return;if(e.ship){if(e.st=='act'&&(P.on=='ship'||P.on===e.ship&&!e.ship.angry)&&!P.crewAim&&(!P.station||P.station=='helm')&&e.D<62)put('E',e.d.prompt||'Hail them',()=>talk());return}if(P.on!='land'||P.swim||P.carry||P.station||P.cl)return;
  const near=(q,r)=>q&&hypot(q.x-P.pos.x,q.z-P.pos.z)<r&&abs((q.y??P.pos.y)-P.pos.y)<2;
  if(e.st=='act'&&e.d.offer){let hit=e.d.touch?near(e.d.touch(e),1.9):false;if(!e.d.touch)for(const id in e.A)if(!e.A[id].gone&&e.A[id].c.greet!==0&&near(e.A[id].pos,2.7))hit=true;if(hit)put('E',e.d.prompt||'Talk to '+(e.d.talker?e.A[e.d.talker].name:'them'),()=>talk());return}
  const s=e.st=='job'&&e.job.L[e.job.i];if(!s)return;const q=atOf(s);if(s.type=='dig'&&near(q,2.4)){const x=q.x,z=q.z;for(let i=p.length;i--;)if(/E$/.test(p[i][0]))p.splice(i,1);p.unshift(['Hold E','Dig here']);a.e=null;a.hold={t:6.8,label:'Digging',pose:'dig',dig:{x,z},f:()=>{const t=C.addItem('land',V(x,W.groundAt(x,z)-.08,z),s.value||160,s.name||'buried chest');C.au.play('chest',{vol:.8});C.fx.dust?.(V(x,W.groundAt(x,z)+.3,z));stepDone()}}}
  else if(s.type=='talk'&&near(q,2.7))put('E',s.prompt||'Talk to '+e.A[s.who].name,()=>{C.faceTo(q);e.A[s.who].look=1;if(s.ask)talk(s.ask,s.on);else stepDone()});
  else if(s.type=='do'&&s.key&&near(q,s.r||2))put('E',s.prompt,()=>{C.faceTo(q);if(s.key(e)!==false)e.did=s})}
/* ================= work on foot: where the steps of quests.js happen, and what stands there ================= */
const BIG=['Port Haven','Saint Orlane','The Tangle'],MK=new Map(),live=new Map();let mt=0;
const FREE={overlook:[7,30],cliff:[7,30],watchtower:[4,24],camp:[1.6,14],clearing:[1.4,12],brazier:[.9,7]};
/** a landmark of this kind on that island, or free ground that suits it. The same place for everybody and every time */
export function marks(m,n=0){const k=m.kind+'|'+m.isl+'|'+((m.i||0)+n);let q=MK.get(k);if(q)return q;const L=(W.landmarks||[]).filter(l=>l.kind==m.kind&&l.isl==m.isl),l=L[(m.i||0)+n];if(l){q={x:l.x,y:l.y??W.groundAt(l.x,l.z),z:l.z,r:l.r||8,name:l.name,real:1};MK.set(k,q);return q}
  const I=(W.neutral||[]).find(i=>i.name==m.isl)||W.islands.find(i=>i.name==m.isl);if(!I)return null;const r=WC.dice('mark',k),[lo,hi]=FREE[m.kind]||FREE.clearing,others=[...MK.entries()].filter(e=>e[0].split('|')[1]==m.isl).map(e=>e[1]);let b=null,bs=-1e9;
  for(let i=0;i<260;i++){const a=r()*6.283,d=I.r*(.25+.75*Math.sqrt(r())),x=I.x+sin(a)*d,z=I.z+cos(a)*d,g=ground(x,z);if(!g||g.k=='town'||g.y<lo||g.y>hi)continue;if(others.some(o=>hypot(o.x-x,o.z-z)<26))continue;let s=r()*4;if(m.kind=='overlook'||m.kind=='cliff'||m.kind=='watchtower')s+=g.y*1.2;if(m.kind=='brazier')s-=g.y;if(m.kind=='clearing'||m.kind=='camp')s+=flat(x,z,g.y,4)?5:0;if(s>bs){bs=s;b={x,y:g.y,z,r:8}}}
  if(!b)for(let i=0;i<260&&!b;i++){const a=r()*6.283,d=I.r*Math.sqrt(r())*.95,x=I.x+sin(a)*d,z=I.z+cos(a)*d,g=ground(x,z);if(g)b={x,y:g.y,z,r:8}}if(b)MK.set(k,b);return b}
const FT={go:1,search:1,light:1,den:1,hunt:1};
/** main.js asks where a step happens: the compass, the tracker and the chart all use this */
export function qAt(s){if(!s||!FT[s.type])return null;if(s.type=='light'){const l=lit(s);let b=null,bd=1e9;for(let i=0;i<s.n;i++){if(l.includes(i))continue;const m=marks(s.mark,i);if(!m)continue;const d=hypot(m.x-C.P.pos.x,m.z-C.P.pos.z);if(d<bd){bd=d;b=m}}return b||marks(s.mark)}return marks(s.mark)}
const lit=s=>{const st=C.S.enc?.lit;return st?.[s.id]||[]};
const chestAt=(s,m)=>{const r=WC.dice('chest',s.id);for(let i=0;i<40;i++){const a=r()*6.283,d=(s.r||12)*(.45+.5*r()),x=m.x+sin(a)*d,z=m.z+cos(a)*d,g=ground(x,z);if(g&&abs(g.y-m.y)<3)return{x,y:g.y,z}}return m};
function mark(s){let L=live.get(s.id);if(!L){L={s,t:0,o:[],f:[],n:0};live.set(s.id,L)}return L}
function unmark(L){for(const o of L.o)o.removeFromParent();for(const i in L.f)L.f[i]?.stop?.();for(const f of L.men||[])if(f.hp>0&&C.foes.includes(f)&&!f.mad)C.gone(f)}
const put=(L,k,x,y,z,rot=0)=>{const o=thing(k);o.position.set(x,y,z);o.rotation.y=rot;C.scene.add(o);L.o.push(o);return o};
let mkL=[];function marksTick(dt){if((mt-=dt)<0){mt=.4;mkL=C.S.place=='main'?C.onSteps().filter(s=>FT[s.type]):[];for(const[id,L]of live)if(!mkL.includes(L.s)){if(L.s.type=='light'&&!L.end){L.end=1;L.till=C.S.t+300}if(L.till>C.S.t)continue;unmark(L);live.delete(id)}}
  const{P}=C;if(P.on!='land')return;for(const s of mkL){const m=marks(s.mark);if(!m)continue;const D=hypot(m.x-P.pos.x,m.z-P.pos.z);if(s.type!='light'&&D>150){const L=live.get(s.id);if(L&&s.type=='den'&&D>190&&L.men?.length){unmark(L);live.delete(s.id)}continue}const L=mark(s);L.t-=dt;
    if(s.type=='go'){if(s.prop&&!L.o.length)put(L,s.prop,m.x,m.y,m.z,1);if(D<(s.r||(m.real?max(7,min(14,m.r)):6))&&abs(P.pos.y-m.y)<8&&!C.busy()){if(s.see)C.UI.say('You',s.see);C.qEvent('go',{id:s.id})}}
    else if(s.type=='light'){for(let i=0;i<s.n;i++){const q=marks(s.mark,i);if(!q||hypot(q.x-P.pos.x,q.z-P.pos.z)>200)continue;if(!q.real&&!L.f['b'+i])L.f['b'+i]={o:put(L,'brazier',q.x,q.y,q.z)};if(lit(s).includes(i)&&!L.f[i])L.f[i]=C.fx.fire(V(q.x,q.y+(q.real?.15:1.12),q.z),.8)}}
    else if(s.type=='search'){const c=L.c??=chestAt(s,m);if(!L.box){L.box=C.chest('merchant');L.box.position.set(c.x,c.y-.05,c.z);L.box.rotation.y=2;C.scene.add(L.box);L.o.push(L.box)}const d=hypot(c.x-P.pos.x,c.z-P.pos.z);if(L.t<0&&D<(s.r||12)+6&&!C.fight()){L.t=9;const h=s.hint||[];if(h.length){C.UI.say('You',d<4?h[2]:d<8?h[1]:h[0]);if(d<9)api.sound('creak',c,{vol:.3})}}}
    else if(s.type=='den'){if(!L.men){if(D<95&&L.t<0){L.t=.8;L.men=[];L.n=0;for(let i=0;i<s.n;i++){const a=i/s.n*6.283+.5,r=m.real?min(7,m.r*.7):3.4;C.after(i*.12,()=>C.land().arrive({x:m.x+sin(a)*r,y:m.y,z:m.z+cos(a)*r},q=>{const f=C.addFoe('land',q,s.role||'pirate',false,{gun:!!s.gun&&i==0,name:s.name});f.home.set(m.x,m.y,m.z);L.men.push(f);L.n++;return f},{near:26,tries:200,ok:()=>live.get(s.id)===L}))}}}
      else if(L.n>=s.n&&L.t<0){L.t=.5;if(L.men.every(f=>f.hp<=0||f.out||!C.foes.includes(f)))C.qEvent('den',{id:s.id})}}
    else if(s.type=='hunt'&&!W.wildlife&&!L.o.length){/* no wild animals in this world: the beast sleeps off its hat */const q=chestAt(s,m);L.boar=put(L,'boar',q.x,q.y,q.z,R()*6)}
    if(L.boar){const k=sin(C.S.t*2.1);L.boar.scale.set(1+.012*k,1+.03*k,1);if(L.t<0&&D<28){L.t=6;api.sound('creak',L.boar.position,{vol:.35,rate:.55})}}}}
function markPrompt(p,a){const{P}=C,near=(q,r)=>q&&hypot(q.x-P.pos.x,q.z-P.pos.z)<r&&abs(q.y-P.pos.y)<2.4,hold=(l,t,f,o={})=>{for(let i=p.length;i--;)if(/E$/.test(p[i][0]))p.splice(i,1);p.unshift(['Hold E',l]);a.e=null;a.hold={t,label:l,...o,f}};
  for(const s of mkL){const L=live.get(s.id);if(!L)continue;if(s.type=='light'){const l=lit(s);for(let i=0;i<s.n;i++){const m=marks(s.mark,i);if(l.includes(i)||!near(m,2.6))continue;hold('Light the signal fire',1.8,()=>{const e=S_();((e.lit??={})[s.id]??=[]).push(i);C.au.play('fuse',{vol:.5});C.qEvent('light',{id:s.id});C.save()},{pose:'rope'});return}}
    else if(s.type=='search'&&near(L.c,2.1)){hold('Open the chest',1.6,()=>{C.au.play('chest',{vol:.8});C.fx.coins(V(L.c.x,L.c.y+.6,L.c.z));C.UI.say('You','A chest full of maps, and a note: Gone home by the other road. Tell nobody.');C.qEvent('search',{id:s.id})});return}
    else if(L.boar&&near(L.boar.position,2.4)){hold('Tie up the boar',2.4,()=>{C.UI.say('You','It did not wake up. It smells of candles and hat.');C.qEvent('hunt',{id:'boar'})},{pose:'rope'});return}}}
