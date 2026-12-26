/* Replication helpers. They know nothing about the game: it hands in plain numbers and gets plain numbers back.
 *   PlayerState / ShipState / FoeState   pack(plain object) -> short row of whole numbers, unpack(row) -> plain object
 *   Track        a short history of rows for one thing; sample(t) gives a smooth in-between state (interpolate, then coast a little, then hold)
 *   EntitySync   foot enemies or NPC ships: whoever owns one simulates it, everyone else shows it and sends damage to the owner
 *   Once         facts the whole room shares: chests opened, islands owned, bosses beaten. claim() is first come, first served
 *   Acts         swings, shots and casts, so others see the fight */
const R=Math.round,ok=Number.isFinite,TAU=Math.PI*2,cl=(x,a,b)=>x<a?a:x>b?b:x,n0=x=>ok(+x)?+x:0,wrap=a=>a-TAU*R(a/TAU);
export const POSES=['free','helm','sails','cannon','swim','climb','carry','sit','dead','captive','block','aim','crouch','dodge','air','dance','talk','dig','repair','drink','kneel','row',
  'sitDrink','lean','bar','cards','haul','capstan','gunner','lookout','play:fiddle','play:squeeze','play:drum','play:flute','harpoon','sleep','read','hang','play:guitar'];   // only ever add at the end
export const FLAGS={weapon:1,block:2,crouch:4,swim:8,carry:16,air:32,sprint:64,lantern:128,pvp:256,dead:512,ghost:1024,mad:2048,stun:4096,yield:8192,boss:16384,glass:32768};
export const SHIPF={angry:1,struck:2,visible:4,captured:8,rich:16,looted:32,sinking:64,burning:128,anchor:256,moored:512,grappled:1024,mast0:2048,mast1:4096,mast2:8192};
const STATION={helm:1,sails:2,cannon:3},YAW=1024/TAU,HD=4096/TAU,POSM=1/50;
/* `on` = what someone stands on: 0 land, 's<player number>' a player's ship, 'n<index>' an NPC ship. Positions are in that ship's own space. */
const names=[],codeOf=id=>{if(/^p?\d{1,3}$/.test(id))return +String(id).replace('p','');let i=names.indexOf(id);if(i<0)i=names.push(id)-1;return 400+i};   // tab ids are words, so they get a local number
const idOf=c=>c<400?'p'+c:names[c-400]??'?';
export const onCode=on=>!on?0:on[0]=='n'?1000+(+on.slice(1)|0):codeOf(on.slice(1)),onRef=c=>!c?0:c>=1000?'n'+(c-1000):'s'+idOf(c);
const body=(o,w)=>[R(n0(w?.[0]??o.p[0])/4),R(n0(w?.[1]??o.p[2])/4),onCode(o.on),R(n0(o.p[0])*50),R(n0(o.p[1])*50),R(n0(o.p[2])*50),R(wrap(n0(o.b))*YAW),R(cl(n0(o.r),-40,40)*10)];
export const PlayerState={
  /** o: p [x,y,z], b yaw, r speed, on, pose name, flags number, h hp %, ly/lp where he looks. w = [x,z] in the world when p is ship space */
  pack(o,w){const c=body(o,w),i=typeof o.pose=='string'?POSES.indexOf(o.pose):o.a?STATION[o.a]:0;return[...c,Math.max(0,i|0),(o.flags|0)|(o.w?1:0),R(cl(n0(o.h),0,100)),R(cl(n0(o.ly),-3.2,3.2)*50),R(cl(n0(o.lp),-1.6,1.6)*50)]},
  unpack(r,o={}){o.on=onRef(r[2]);const p=o.p??=[0,0,0];p[0]=r[3]*POSM;p[1]=r[4]*POSM;p[2]=r[5]*POSM;o.b=r[6]/YAW;o.r=r[7]/10;o.pose=POSES[r[8]|0]||'free';o.flags=r[9]|0;o.h=r[10];o.ly=(r[11]||0)/50;o.lp=(r[12]||0)/50;o.w=o.flags&1;o.o=o.on?1:0;o.a=o.pose in STATION?o.pose:0;return o},
  /** what changes rarely, as {two letter key: object}. Only changed ones are sent */
  blobs(o){const b={id:{n:String(o.n||'Captain').slice(0,24),l:o.l|0,...(o.il?.length?{il:o.il}:{})},sh:{c:o.c||null,...(o.fit?{fit:o.fit}:{}),...(o.cl?{cl:o.cl}:{}),...(o.mt?{mt:o.mt}:{})}};b.mu=o.mu||null;b.hm=o.hm||null;if(o.ar)b.ar=o.ar;if(o.lk)b.lk=o.lk;if(o.of)b.of=o.of;return b}};
export const FoeState={pack(o,w){return[...body(o,w),Math.max(0,o.pose?POSES.indexOf(o.pose):0),o.flags|0,R(cl(n0(o.h),0,1e6))]},unpack:PlayerState.unpack};
export const ShipState={
  /** o: x,z,h heading,v speed,sail 0..1,dmg (0..1, or hull points for NPC ships: pass hull),wheel,flags,rig 0..1 */
  pack(o){return[R(n0(o.x)*20),R(n0(o.z)*20),R(wrap(n0(o.h))*HD),R(n0(o.v)*10),R(n0(o.sail)*50),o.hull!=null?R(n0(o.hull)):R(cl(n0(o.dmg),0,1)*100),R(cl(n0(o.wheel),-4,4)*25),o.flags|0,R(cl(n0(o.rig??1),0,1)*50)]},
  unpack(r,o={}){o.x=r[0]/20;o.z=r[1]/20;o.h=r[2]/HD;o.v=r[3]/10;o.sail=r[4]/50;o.hull=r[5];o.dmg=cl(r[5]/100,0,1);o.wheel=(r[6]||0)/25;o.flags=r[7]|0;o.rig=(r[8]??50)/50;return o}};
export const KINDS={p:PlayerState,s:ShipState,n:ShipState,f:FoeState};
/* which numbers glide (1), which turn (their full circle), the rest just switch */
const GL={p:[0,0,0,1,1,1,1024,1,0,0,0,1,1],f:[0,0,0,1,1,1,1024,1,0,0,0],s:[1,1,4096,1,1,0,1,0,1],n:[1,1,4096,1,1,0,1,0,1]},JUMP={p:20*50,f:20*50,s:60*20,n:60*20};
const DELAY=120,COAST=250;
export class Track{
  constructor(kind){this.k=kind;this.g=GL[kind];this.q=[];this.gap=70;this.out=[];this.d=DELAY;this.lat=0}
  /* how old news is on arrival: jumps up at once, forgets slowly. The delay must cover it or we would always be guessing */
  heard(age){this.lat=age>this.lat?this.lat+(age-this.lat)*.5:this.lat+(age-this.lat)*.02}
  /** t in server ms; hold = he stood still until then */
  push(row,t,hold){const q=this.q,l=q[q.length-1];if(l){if(t<=l.t)t=l.t+1;const g=t-(hold&&hold>l.t?hold:l.t);if(hold&&hold>l.t+5&&hold<t)q.push({t:hold,r:l.r});else if(hold===undefined&&g>this.gap*3+400)q.push({t:t-this.gap,r:l.r});if(g<1500)this.gap+=(cl(g,30,1200)-this.gap)*.25}q.push({t,r:row});while(q.length>14)q.shift();this.last=row;this.at=t}
  /** the smooth row for server time `now` (the delay is taken off here). dt only eases the delay when the update rate changes */
  sample(now,dt=.016){const q=this.q,n=q.length;if(!n)return null;const want=Math.min(1600,Math.max(DELAY,this.gap*1.5+20,this.lat+this.gap*.8));this.d+=(want-this.d)*Math.min(1,dt*1.5);const t=now-this.d,g=this.g,o=this.out;let i=n-1;while(i>0&&q[i].t>t)i--;
    const a=q[i],b=q[i+1];if(!b||t<a.t){const p=q[i-1],co=b?0:Math.min(COAST,t-a.t);let k=0;if(p&&!b&&co>0&&a.t-p.t<1500&&this._near(p.r,a.r))k=co*(1-co/COAST*.5)/(a.t-p.t);this._mix(p?.r||a.r,a.r,1+k,a.r);return o}
    this._mix(a.r,b.r,this._near(a.r,b.r)?(t-a.t)/(b.t-a.t):0,a.r);return o}
  _near(a,b){const s=this.k=='s'||this.k=='n',x=s?0:3,z=s?1:5;return(s||a[2]===b[2])&&Math.abs(a[x]-b[x])+Math.abs(a[z]-b[z])<JUMP[this.k]}
  _mix(a,b,k,c){const g=this.g,o=this.out;o.length=b.length;for(let i=0;i<b.length;i++){const m=g[i];if(!m||k==0)o[i]=c[i];else{let d=b[i]-a[i];if(m>1)d-=m*R(d/m);o[i]=a[i]+d*k}}}}

/** One group of things ('f' foot enemies, 'n' NPC ships). Hooks, all optional but make and apply:
 *   make(key,meta,state) -> your object   apply(obj,state,dt,key)   remove(obj,key,info)   hit(obj,damage,info,fromId) I own it, take the damage
 *   own(obj,key,state,meta) -> it is mine now, simulate it (return your object)   lose(obj,key) somebody else simulates it now   die(obj,key,info) */
export class EntitySync{
  constructor(net,kind,hooks){Object.assign(this,{net,kind,hooks,rate:kind=='n'?10:10,it:new Map(),pend:new Set(),t:0,seq:0,dead:new Map()});net.syncs.set(kind,this)}
  /** I create one. Returns its key, to keep on your object. NPC ships use a fixed index, the host only */
  spawn(obj,meta,index){let k;if(index!=null)k=this.kind+index;else do{k=this.kind+((this.net.pid%900)*1000+this.seq++%1000)}while(this.it.has(k));this.it.set(k,{obj,meta,mine:true,own:this.net.id,st:{}});this.net.blob(k,meta||null);return k}
  isMine(k){const e=this.it.get(k);return !e||e.mine}  get(k){return this.it.get(k)?.obj}  owner(k){return this.it.get(k)?.own}
  /** new state of one I own, every frame is fine: it goes out `rate` times a second. w = [x,z] in the world when it stands on a ship */
  set(k,state,w){const e=this.it.get(k);if(e?.mine)e.row=KINDS[this.kind].pack(state,w)}
  /** damage from me, whoever owns it. True when applied here and now */
  hit(k,dmg,info){const e=this.it.get(k);if(!e||e.mine){e&&this.hooks.hit?.(e.obj,dmg,info||{},this.net.id);return true}this.net.event('dmg',[k,R(dmg*10)/10,info||0],{to:e.own});return false}
  /** mine is dead: everybody hears it, reliably, then it is gone */
  kill(k,info){const e=this.it.get(k);if(!e?.mine)return;this.net.event('die',[k,info||0]);this.pend.add(k);this.it.delete(k)}
  /** mine is gone without a fuss (I left the area) */
  drop(k){if(this.it.get(k)?.mine){this.pend.add(k);this.it.delete(k)}}
  update(dt,now){if((this.t-=dt)<=0){this.t=Math.max(0,this.t+1/this.rate);const rows=[];for(const[k,e]of this.it)if(e.mine&&e.row)rows.push([k,...e.row]);const gone=[...this.pend];this.pend.clear();if(rows.length||gone.length)this.net.rows(rows,gone)}
    for(const[k,e]of this.it)if(!e.mine&&e.tr){const r=e.tr.sample(now,dt);if(!r)continue;KINDS[this.kind].unpack(r,e.st);if(!e.obj){if(this.kind=='f'&&e.meta===undefined&&(e.wait=(e.wait||0)+dt)<1)continue;try{e.obj=this.hooks.make?.(k,e.meta||{},e.st)}catch(x){console.error('net make',x);e.obj={}}if(!e.obj)continue}this.hooks.apply?.(e.obj,e.st,dt,k)}}
  /* from the wire */
  _row(k,row,t,hold){if(this.dead.has(k)&&t-this.dead.get(k)<3000)return;let e=this.it.get(k);if(!e)this.it.set(k,e={mine:false,own:this.net.owners.get(k)||this.net.hostId,meta:this.net.blobs.get(k),st:{}});e.tr??=new Track(this.kind);e.tr.heard(cl(this.net.clockMs()-t,0,1200));e.tr.push(row,t,hold)}
  _meta(k,m){const e=this.it.get(k);if(e)e.meta=m||{}}
  _gone(k,info,dead){const e=this.it.get(k);if(dead)this.dead.set(k,this.net.clockMs());if(this.dead.size>200)this.dead.delete(this.dead.keys().next().value);if(!e||e.mine)return;this.it.delete(k);if(e.obj){if(dead)this.hooks.die?.(e.obj,k,info);else this.hooks.remove?.(e.obj,k,info)}}
  _own(k,id){let e=this.it.get(k);const mine=id==this.net.id;if(!e){if(!mine)return;e={mine:false,own:id,meta:this.net.blobs.get(k),st:{}};this.it.set(k,e)}e.own=id;if(mine==e.mine)return;e.mine=mine;
    if(mine){const r=e.tr?.last;if(r){KINDS[this.kind].unpack(r,e.st);e.row=r.slice()}e.tr=null;e.obj=this.hooks.own?.(e.obj,k,e.st,e.meta||{})??e.obj}else{e.row=null;e.tr=null;this.hooks.lose?.(e.obj,k)}}
  _hit(k,d,info,from){const e=this.it.get(k);if(e?.mine&&ok(+d))this.hooks.hit?.(e.obj,cl(+d,0,1000),info||{},from)}
  /** the connection is gone for good: what others simulated leaves (or becomes mine with keep) */
  clear(keep){for(const[k,e]of[...this.it]){if(e.mine)continue;if(keep)this._own(k,this.net.id);else{this.it.delete(k);e.obj&&this.hooks.remove?.(e.obj,k,null)}}}}

/** facts of the room. Works alone too: then every claim is yours */
export class Once{
  constructor(net){this.net=net;this.m=new Map();this.w=new Map();this.f=[]}
  has(k){return this.m.has(k)}  get(k){return this.m.get(k)?.v}  by(k){return this.m.get(k)?.by}
  /** first come, first served: resolves true for exactly one player. seconds = when it may be claimed again (0 = never) */
  claim(k,v=1,seconds=0){if(!this.net.live){if(this.m.has(k))return Promise.resolve(false);this._set(k,v,this.net.id,1);if(seconds)setTimeout(()=>this._set(k,null,0),seconds*1e3);this.net.t&&!this.net.linked&&this.net.event('_o',[k,v]);return Promise.resolve(true)}
    if(this.m.has(k))return Promise.resolve(false);return new Promise(r=>{const o=this.w.get(k)||[];o.push(r);this.w.set(k,o);this.net.fact(k,v,1,seconds);setTimeout(()=>{const i=o.indexOf(r);if(i>=0){o.splice(i,1);r(false)}},4000)})}
  /** last writer wins; null removes it */
  set(k,v,seconds=0){if(this.net.linked)this.net.fact(k,v,0,seconds);else this.net.t&&this.net.event('_o',[k,v]);this._set(k,v,this.net.id)}
  /** f(key,value,byId,isNew) for every key that starts with prefix, also for what is already known */
  on(prefix,f){this.f.push([prefix,f]);for(const[k,q]of this.m)if(k.startsWith(prefix))f(k,q.v,q.by,false)}
  _set(k,v,by,mine){const o=this.w.get(k);if(o){this.w.delete(k);const me=v!=null&&by==this.net.id;o.forEach((r,i)=>r(me&&i==0))}const was=this.m.get(k);if(v==null)this.m.delete(k);else this.m.set(k,{v,by});if(was&&v!=null&&was.by===by&&JSON.stringify(was.v)===JSON.stringify(v))return;for(const[p,f]of this.f)if(k.startsWith(p))try{f(k,v,by,true)}catch(e){console.error('once',e)}}
  _all(L){const now=new Set(L.map(q=>q[0]));for(const k of[...this.m.keys()])if(!now.has(k))this._set(k,null,0);for(const[k,v,by]of L)this._set(k,v,by)}}

/** Moments of a fight. Send: acts.swing(style,step) .gun(armId,from,to) .cast(armId,power,from,to) .act(name) .ball(kind,p,v) .hurt(id,dmg,info)
 *  Hear: acts.on({swing(id,style,step),gun(id,arm,from,to),cast(id,arm,power,from,to),act(id,name),ball(id,kind,p,v),hurt(dmg,info,id)}) */
const q1=v=>v?[R(n0(v.x??v[0])*10)/10,R(n0(v.y??v[1])*10)/10,R(n0(v.z??v[2])*10)/10]:0,v3=v=>Array.isArray(v)&&v.length==3&&v.every(ok)?v:null,word=s=>typeof s=='string'&&/^[\w\-]{1,24}$/.test(s)?s:'';
export class Acts{
  constructor(net){this.net=net;this.h={}}  on(h){Object.assign(this.h,h);return this}
  swing(style,step=0){this.net.event('sw',[style,step],{near:220})}  act(name){this.net.event('ac',[name],{near:220})}
  gun(arm,from,to){this.net.event('gn',[arm,q1(from),q1(to)],{near:320})}  cast(arm,power,from,to){this.net.event('cs',[arm,power||0,q1(from),q1(to)],{near:320})}
  ball(kind,p,v){this.net.event('bl',[kind|0,q1(p),q1(v)],{near:900})}  hurt(id,dmg,info){this.net.event('hu',[R(dmg*10)/10,info||0],{to:id})}
  _fire(t,d,id){const h=this.h;if(!Array.isArray(d))return false;if(t=='sw'){word(d[0])&&h.swing?.(id,d[0],typeof d[1]=='string'?word(d[1]):d[1]|0)}else if(t=='ac'){word(d[0])&&h.act?.(id,d[0])}else if(t=='gn'){word(d[0])&&v3(d[1])&&h.gun?.(id,d[0],d[1],v3(d[2]))}else if(t=='cs'){word(d[0])&&h.cast?.(id,d[0],word(d[1]),v3(d[2]),v3(d[3]))}else if(t=='bl'){v3(d[1])&&v3(d[2])&&h.ball?.(id,cl(d[0]|0,0,9),d[1],d[2])}else if(t=='hu'){ok(+d[0])&&h.hurt?.(cl(+d[0],0,200),d[1]||{},id)}else return false;return true}}
