/* The people on the decks of other ships: one of them steers, everybody can be shot, and whoever is left takes over.
   main.js makes one of these with its own helpers (o) and calls it from the few places named below. Everything is in ship space: a man stands on her deck wherever she sails.
   e.crew  share of her people still alive, 0..1 (guns and sails answer slower the fewer there are)
   e.nohelm  1: nobody holds the wheel. e.capDead: her captain is gone. e.hm: {f who holds or claims the wheel, st 'man'|'run'|'gap', t} */
const {abs,min,max,hypot,atan2,exp,sin,cos,PI}=Math,clamp=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{a%=2*PI;return a>PI?a-2*PI:a<-PI?a+2*PI:a};
export const HELM={run:4.7,wait:[.7,1.5],least:3,most:8};
const CAPN={merchant:['Master','Skipper'],navy:['Captain','Commander'],hunter:['Captain','Corsair captain'],ghost:['Drowned captain','Dead captain']};
const maps=new WeakMap();
/** the ways to the wheel from everywhere on a deck: spreads out from the wheel over every plank a man can stand on, a millisecond a frame, once per class. way() then only follows it back */
export class WheelMap{
  constructor(L,w){this.L=L;this.C=new Map();this.Q=[{x:w[0],y:w[1],z:w[2],d:0,p:null}];this.C.set(this.key(w[0],w[1],w[2]),this.Q[0]);this.i=0;this.ok=false}
  key(x,y,z){return Math.round(x/.42)*4096+Math.round(z/.42)*8+(Math.round(y/1.7)&7)}
  /** true when all of it is there */
  run(ms=1){if(this.ok)return true;const L=this.L,Q=this.Q,t=performance.now();while(this.i<Q.length){const c=Q[this.i++];for(let k=0;k<8;k++){const a=k*PI/4,x=c.x+Math.round(sin(a))*.42,z=c.z+Math.round(cos(a))*.42,h=L.deckHeight(x,z,c.y);if(h==null||abs(h-c.y)>.5)continue;const K=this.key(x,h,z),d=c.d+(k&1?.594:.42),o=this.C.get(K);if(o){if(o!==c.p&&d<o.d-.01&&abs(o.y-h)<.5){o.d=d;o.p=c}continue}if(!L.clear(x,z,h,.19))continue;const n={x,y:h,z,d,p:c};this.C.set(K,n);Q.push(n)}if((this.i&7)===0&&performance.now()-t>ms)return false}this.Q=[];return this.ok=true}
  at(p){let b=null,bd=1e9;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const e of[0,1,-1]){const c=this.C.get(this.key(p.x+i*.42,p.y+e*.5,p.z+j*.42));if(c&&abs(c.y-p.y)<.6){const d=hypot(c.x-p.x,c.z-p.z);if(d<bd){bd=d;b=c}}}return b}
  /** metres to walk, or null: there is no way */
  far(p){const c=this.at(p);return c?c.d+hypot(c.x-p.x,c.z-p.z):null}
  see(a,b){const L=this.L,l=hypot(b.x-a.x,b.z-a.z),n=Math.ceil(l/.24);let y=a.y;for(let i=1;i<n;i++){const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,h=L.deckHeight(x,z,y);if(h==null||abs(h-y)>.45||!L.clear(x,z,h,.2))return false;y=h}return abs(y-b.y)<.6}
  /** corners of the way, the wheel last */
  way(p){const P=[];for(let c=this.at(p);c;c=c.p)P.push(c);if(!P.length)return null;const O=[];let a={x:p.x,y:p.y,z:p.z},i=0;while(i<P.length-1){let k=min(P.length-1,i+14);while(k>i&&!this.see(a,P[k]))k=(k+i)>>1;if(k<=i)k=i+1;a=P[k];i=k;O.push([a.x,a.y,a.z])}if(!O.length)O.push([P[0].x,P[0].y,P[0].z]);return O}}
export function mapOf(ship){const L=ship.layout,w=ship.wheel?.pos;if(!L||!w)return null;let m=maps.get(L);if(!m)maps.set(L,m=new WheelMap(L,w));return m}
/** ship-local point: 1 it is in wood, 0 open air. The ship's own inside() counts the whole space up to the rail; people stand there */
export function solidAt(s,l,r){if(r!==1||!s.deckHeight||!s.wall)return r;const L=s.layout,top=L?L.deckHeight(l.x,l.z):null;if(top==null||l.y<top+.04)return 1;const w=s.wall(top,l.z);if(abs(l.x)>w+.02)return 1;if(l.z<(s.bounds?.stern??-99)+.45)return 1;for(const m of L.masts)if(l.y<m.truck&&hypot(l.x,l.z-m.z)<(m.r||.3))return 1;return 0}
export class DeckCrew{
  /** o: {foes,R,addFoe,hitFoe,launch,worldOf,hOf,stepOn,player()->{on,pos(world),lpos,aim(dir),gun range},own(e),say(e,text),send(e),toast,V} */
  constructor(o){Object.assign(this,o);this._a=o.V();this._b=o.V();this._c=o.V();this._d=o.V()}
  men(e){let n=0;for(const f of this.foes)if(f.on===e&&!f.ally&&f.hp>0)n++;return n}
  /** how far she is for waking her people: from the ship, from the man on the shore, and nearer still for the one he takes aim at */
  dist(e,d){const p=this.player();d=min(d,hypot(e.pos.x-p.pos.x,e.pos.z-p.pos.z));if(p.far>90&&d<260){const x=e.pos.x-p.pos.x,z=e.pos.z-p.pos.z,l=hypot(x,z)||1,h=hypot(p.dir.x,p.dir.z)||1;if((x*p.dir.x+z*p.dir.z)/l/h>.97)e.eyeT=this.now()+2.5}return(e.eyeT||0)>this.now()?d*.62:d}
  /** her people have just come on deck: the first of them is the captain, and he stands at the wheel */
  up(e){if((e.crew??1)>=1){e.capDead=0;e.nohelm=0}e.hm=null;e.al=0;const L=this.foes.filter(f=>f.on===e&&!f.ally&&f.hp>0);e.al=L.length;if(!L.length||e.struck)return;const w=e.ship.wheel?.pos;if(!w)return;const f=L[0];if(!e.capDead){f.cap=1;f.gun=false;const q=CAPN[e.style]||CAPN.hunter;f.name=q[(e.name||'').length%q.length]+' of '+e.name;}else f.name='At the wheel';
    f.pos.set(w[0],w[1],w[2]);f.home.copy(f.pos);f.yaw=0;f.helm=1;e.hm={f,st:'man',t:0};e.nohelm=0}
  /** once a frame for every ship whose people this player looks after */
  tick(e,dt){if(!e.crewOn&&!this.foes.some(f=>f.on===e&&!f.net&&!f.ally&&f.hp>0))return;const W=mapOf(e.ship);if(W&&!W.ok&&this._mt!==this.now()){this._mt=this.now();W.run(1)}const n=this.men(e);if(n<e.al){e.crew=max(0,(e.crew??1)*n/max(1,e.al));if(!n)e.crew=0;e._crD=1}e.al=n;const p=this.player(),H=e.hm;if(!n&&!e.captured&&!e.sink&&e.hadCrew){if(!e.nohelm||!e.empty){e.nohelm=1;e.empty=1;e.hm=null;if(!e.struck){e.struck=true;if(p.on!==e)this.toast('Nobody is left alive on '+e.name+'. Come alongside and take her','gold')}this.send(e)}return}e.empty=0;
    if(e.captured||e.struck||p.on===e||e.sink){if(H?.f)this.free(H.f);e.hm=null;if(e.nohelm&&!e.struck)e.nohelm=0;if(e._crD){e._crD=0;this.send(e)}return}
    let h=H;const gone=f=>!f||f.hp<=0||f.on!==e||f.ctl||f.air||f.swim||f.yield||f.gone||f.scr||!this.foes.includes(f);
    if(h&&h.st==='man'&&gone(h.f)){if(h.f?.cap||!h.f){e.capDead=1;this.toast(e.name+' has nobody at the wheel','gold')}if(h.f)this.free(h.f);h=e.hm={f:null,st:'gap',t:0,w:HELM.wait[0]+this.R()*(HELM.wait[1]-HELM.wait[0]),T:0};e.nohelm=1;e.yawS=this.R()<.5?-1:1;e._crD=1}
    else if(!h){const w=e.ship.wheel?.pos,f=w&&this.foes.find(f=>f.on===e&&!gone(f)&&hypot(f.pos.x-w[0],f.pos.z-w[2])<.8);if(!w)return;if(f){f.helm=1;h=e.hm={f,st:'man',t:0};e.nohelm=0}else{h=e.hm={f:null,st:'gap',t:0,w:.4,T:0};e.nohelm=1;e.yawS=1}}
    if(h.st!=='man'){h.T+=dt;if(h.st==='run'&&gone(h.f)){if(h.f)this.free(h.f);h.f=null;h.st='gap';h.t=0;h.w=.8}
      if(h.st==='gap'&&(h.t+=dt)>h.w&&(!W||W.ok)){let b=null,bd=1e9;for(const f of this.foes){if(f.on!==e||f.ally||gone(f)||f.stun>0||f.hop||f.sprawl>0)continue;const l=W?.far(f.pos);if(l!=null&&l<bd){bd=l;b=f}}const bp=b&&W.way(b.pos);
        if(bp){b.helm=2;b.wind=0;b.g0=b.gun;b.gun=false;h.f=b;h.st='run';h.p=bp;h.i=0;h.D=bd;/* a short way still takes its time: he looks round first */h.v=clamp(bd/max(.8,HELM.least-h.T-.25),2.2,HELM.run);h.w=max(0,HELM.least-h.T-.2-bd/h.v);if(bd/HELM.run+h.T>HELM.most)h.v=min(6.2,bd/max(1,HELM.most-h.T-.3));this.say(b,['The wheel! I have her!','Take the wheel!','Somebody steer!','I have the wheel!'][this.R()*4|0])}else{h.t=0;h.w=.5}}}
    if(e._crD){e._crD=0;this.send(e)}}
  free(f){f.helm=0;if(f.g0!=null){f.gun=f.g0;f.g0=null}}
  /** the man at the wheel, or on his way to it. true: he has moved, nothing else may move him this frame */
  hand(f,dt){if(!f.helm)return false;const e=f.on,h=e?.hm;if(!h||h.f!==f||f.stun>0||f.kx||f.kz){if(!h||h.f!==f)this.free(f);return false}const w=e.ship.wheel.pos,g=f.h.group;let v=0;
    if(h.st==='run'&&h.w>0){h.w-=dt;f.yaw+=wrap(atan2(w[0]-f.pos.x,w[2]-f.pos.z)-f.yaw)*(1-exp(-6*dt));f.v=0;g.position.copy(f.pos);g.rotation.y=f.yaw;f.h.update(dt,{speed:0,grounded:true,pose:'free',lookYaw:0,lookPitch:0});return true}
    if(h.st==='run'){const q=h.p[h.i],dx=q[0]-f.pos.x,dz=q[2]-f.pos.z,d=hypot(dx,dz),last=h.i===h.p.length-1;if(d<(last?.12:.3)){if(!last)h.i++;else{h.st='man';h.took=h.T;e.nohelm=0;f.helm=1;f.home.copy(f.pos);this.took?.(e,h.T,h.D);this.send(e)}}else{v=min(h.v,last?max(1.2,d*4.5):h.v);f.yaw+=wrap(atan2(dx,dz)-f.yaw)*(1-exp(-11*dt));const s=min(d,v*dt),y=this.stepOn(e,f.pos,dx/d*s,dz/d*s);f.pos.y+=((y??f.pos.y)-f.pos.y)*(1-exp(-16*dt));
        /* something in the way (a gun run in, a man): slide on, and look for another way if that does not help */const pr=hypot(q[0]-f.pos.x,q[2]-f.pos.z);if(pr>d-s*.3){if((h.sk=(h.sk||0)+dt)>.5){h.sk=0;h.p=mapOf(e.ship)?.way(f.pos)||[w.slice()];h.i=0}}else h.sk=0}
      f.v=v;g.position.copy(f.pos);g.rotation.y=f.yaw;f.h.setWeapon(false);f.h.update(dt,{speed:v,grounded:true,pose:'free',lookYaw:0,lookPitch:0});return true}
    const k=1-exp(-9*dt);f.pos.x+=(w[0]-f.pos.x)*k;f.pos.z+=(w[2]-f.pos.z)*k;f.pos.y+=(w[1]-f.pos.y)*k;f.yaw+=wrap(-f.yaw)*(1-exp(-8*dt));f.v=0;g.position.copy(f.pos);g.rotation.y=f.yaw;this.grip(f,e,dt);return true}
  /** both hands on the spokes */
  grip(f,e,dt){const a=e.ship.wheel.pivot?.rotation.z||0;f._gl??=this.V();f._gr??=this.V();e.ship.wheel.gripL(f._gl,a).sub(f.pos);e.ship.wheel.gripR(f._gr,a).sub(f.pos);f.h.setWeapon(false);f.h.update(dt,{speed:0,grounded:true,pose:'helm',lookYaw:0,lookPitch:0,ikL:f._gl,ikR:f._gr})}
  /** her course and canvas with nobody at the wheel, or too few to haul. Called after the captain has made up his mind and before she moves */
  sail(e,dt,sail){const c=e.crew??1;if(e.nohelm&&!e.held){const s=e.yawS||1;e.nhT=(e.nhT||0)+dt;e.wheel+=clamp(s*(.42+.2*sin(e.nhT*.8))-e.wheel,-dt*.22,dt*.22);e.cd=max(e.cd||0,1.2);e.set+=((e.empty?.12:.3)-e.set)*(1-exp(-dt*.7))}else{e.nhT=0;if(c<1)e.set+=(sail-e.set)*-(1-exp(-.5*dt*(1-c)*.6))}
    const d=e.nohelm?.12+.1*sin((e.nhT||0)*1.7):1;if(e._dr!==d){e._dr=d;e.ship.setDraw?.(d)}}
  /** seconds between broadsides, by the hands left to serve the guns */
  load(e){return 1+1.3*(1-clamp(e.crew??1,0,1))}
  /** grape and splinters cut people down where they stand, so what the bars say and what you see is the same */
  thin(e,at){if(!e.crewOn)return;const want=Math.ceil((e.n0||e.al)*(e.crew??1)-.35);let n=this.men(e);while(n-->want){let b=null,bd=1e9;for(const f of this.foes)if(f.on===e&&!f.ally&&f.hp>0&&!f.ctl&&!(f.net&&f.hp<1)){const d=at?this.worldOf(f).distanceTo(at):this.R();if(d<bd){bd=d;b=f}}if(!b||at&&bd>9)break;this.shot(b,at,this._d.set(this.R()-.5,0,this.R()-.5));if(b.hp>0)break}const m=this.men(e);e.al=m}
  shot(f,at,v){const H=this.hOf(f.on),l=hypot(v.x,v.z)||1,c=cos(H),s=sin(H),dx=v.x/l,dz=v.z/l;this.hitFoe(f,f.hp+f.max*.4,{kind:'shot',nx:dx*c-dz*s,nz:dx*s+dz*c,kb:1.1,force:2.2})}
  /** a cannon ball on its way from a to b: who does it take along. Round shot goes on through; returns how many */
  ball(b,p0){const p1=b.p,g=b.shot?.id==='grape',R=.36+(g?.75:b.shot?.id==='chain'?.45:.14),dx=p1.x-p0.x,dz=p1.z-p0.z,dy=p1.y-p0.y,L=dx*dx+dz*dz||1e-9;let n=0;for(const f of this.foes){if(f.hp<=0||f.ally||f.ctl||f.out&&!f.yield||f.on==='land'||f.on==='ship'||b.hitM?.has(f))continue;const e=f.on;if(!e.pos||abs(e.pos.x-p1.x)>26||abs(e.pos.z-p1.z)>26)continue;const w=this.worldOf(f),t=clamp(((w.x-p0.x)*dx+(w.z-p0.z)*dz)/L,0,1);if(hypot(p0.x+dx*t-w.x,p0.z+dz*t-w.z)>R)continue;const y=p0.y+dy*t;if(y<w.y-.1-(g?.4:0)||y>w.y+1.9+(g?.4:0))continue;(b.hitM??=new Set()).add(f);this.shot(f,p1,b.v);n++;b.v.multiplyScalar(g?.9:.82)}return n}
  /** he was hit near the rail: over it he goes, with the way the ship has on her. Every screen comes to the same answer */
  over(f,kind,d,force=1){const e=f.on;if(!e||e==='land'||e==='ship'||!e.ship?.wall||f.air||f.swim||f.fd||f.ctl||kind!=='shot'&&kind!=='blast')return false;const sd=f.pos.x<0?-1:1,w=e.ship.wall(f.pos.y,f.pos.z),gap=w-abs(f.pos.x);if(gap>(force>1.5?2.4:1.5))return false;const c=cos(e.h),s=sin(e.h),lx=d.x*c-d.z*s,lz=d.x*s+d.z*c;let k=0;for(const q of String(f.nk||f.id))k=(k*31+q.charCodeAt(0))%997;if(lx*sd<-.2&&gap>.9||k%10>6&&lx*sd<.35)return false;
    const ox=sd*(2.6+gap*1.1),oz=lz*.8,v=e.v||0;this.launch(f,ox*c+oz*s+s*v,5.5,-ox*s+oz*c+c*v);return true}
  /** what the others say about a ship they look after: [ship, crew 0..1, 1 nobody steers + 2 captain gone + 4 nobody left] */
  pack(i,e){return[i,Math.round((e.crew??1)*100)/100,(e.nohelm?1:0)+(e.capDead?2:0)+(e.empty?4:0)]}
  read(e,c,k){if(!e||!isFinite(c))return;e.crew=clamp(+c,0,1);k|=0;if(!(k&1))e.yawS=0;else if(!e.nohelm)e.yawS=(e.name||'').length%2?1:-1;e.nohelm=k&1;e.capDead=k&2?1:0;if(k&4&&!e.empty){e.empty=1;e.struck=true;e.hadCrew=1}else if(!(k&4))e.empty=0;const d=e.nohelm?.15:1;if(e._dr!==d){e._dr=d;e.ship.setDraw?.(d)}}
}
