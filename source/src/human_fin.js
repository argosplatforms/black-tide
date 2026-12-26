// Paired executions from behind. Two synchronised key tracks in one shared frame (attacker at the origin, victim `dist` ahead, both facing +Z), then three layers on top:
// the weapon is solved from what it has to touch (point through the back, edge on the throat, muzzle at the head), hands from the bone they hold, boots from what they crush.
// When the attacker lets go the victim carries on in the ragdoll of human_death.js, from the same pose with the same speed.
import * as THREE from 'three';
import { sat, lerp, smooth, clamp } from './util.js';
import { VN as N, track, evalT, apply, kit, ON_BACK, KNEEL } from './human_clips.js';
import { armTo, reArm } from './human_holds.js';
import { Inert } from './human_move.js';
import { loose, LOOSE } from './human_death.js';
import { ARM_GRIPS } from './arms.js';
import { fronts } from './human_fin2.js';
import { backs } from './human_fin_back.js';
const LEAD=.14,PI=Math.PI,TAU=PI*2,V3=THREE.Vector3,Q4=THREE.Quaternion;
const ALL=['cutlass','shortsword','rapier','sabre','axe','greatsword','dagger','cudgel'],EDGE=['cutlass','shortsword','sabre','dagger'],POINT=['cutlass','shortsword','rapier','sabre','dagger','greatsword'],HEAVY=['axe','greatsword'],SWING=['cutlass','sabre','axe','greatsword'];
/** o: wc weapon class, arms list, W weapon keys, foot keys, rel {t, + die() options}, prop, hold (blade stays in the fist, reversed) */
const F=(id,name,dur,kill,dist,wc,funny,ev,a,v,o={})=>{const arms=o.arms||{any:null,blade:ALL,edge:EDGE,point:POINT,heavy:HEAVY,swing:SWING,gun:null}[wc]||null;const L=k=>({...k,t:k.t>0?k.t+LEAD:0}),q={...o};if(o.W)q.W=o.W.map(L);if(o.rel)q.rel={...o.rel,t:o.rel.t+LEAD};if(o.rev!=null)q.rev=o.rev+LEAD;if(o.rope)q.rope=o.rope.map(x=>x+LEAD);
 const f={id,name,dur:dur+LEAD,events:ev.map(L),kill:kill+LEAD,dist,needs:wc==='any'?null:wc==='gun'?'gun':'blade',wc,arms,funny,a:track(a.map(L)),v:track(v.map(L)),...q};return f};
/** what an event does to the player's senses: [hit-stop s, shake 0-1, FOV punch-in deg] */
const JUICE={grab:[0,.06,0],stab:[.06,.26,3],slash:[.07,.30,3.5],crack:[.08,.35,4],shot:[.09,.45,6],kick:[.05,.32,2.5],hit:[.05,.24,2],drop:[0,.20,0],deck:[.10,.60,4],cut:[.10,.40,5]};
const E=(t,type,o={})=>{const j=JUICE[type]||[0,0,0];return{t,type,blood:0,slow:0,hs:o.slow?Math.max(j[0],.05+o.slow*.09):j[0],sh:j[1],fov:j[2],...o}};
const EN={h:[0,-.014,0],hr:[0,0,0],sp:[0,0,0],hd:[0,0,0],lf:[.112,-.02],rf:[-.112,.02],lh:0,rh:0,la:null,ra:null,j:0,ey:0,il:0,ir:0};
const DEF=[...backs(F,E,EN,KNEEL,ALL),...fronts(F,E,EN,KNEEL,ON_BACK)];
/** exact times, seconds: hit-stop [t,s], shake [t,a], FOV punch [t,deg], the moment the victim becomes a ragdoll, and from when on the player may walk out of it */
const stampsOf=f=>{const rel=f.rel?f.rel.t:f.dur,g=k=>f.events.filter(e=>e[k]).map(e=>[+e.t.toFixed(3),+e[k].toFixed(3)]);return{hitstop:g('hs'),shake:g('sh'),fov:g('fov'),release:rel,exit:f.exit?f.exit+LEAD:Math.min(f.dur-.25,Math.max(rel,f.kill)+.55)}};
/** floor this move needs, in its own frame: [attacker x,z ...], [victim x,z ...] where they stand, and where the man goes down */
const footOf=f=>{const r=T=>{const o=[];for(const k of T){const x=+k.v[70].toFixed(2),z=+k.v[72].toFixed(2);if(!o.some(q=>Math.hypot(q[0]-x,q[1]-z)<.12))o.push([x,z])}return o},a=r(f.a),v=r(f.v),L=f.rel?.launch,e=v[v.length-1],b=Math.max(...v.map(q=>q[1]));return{a,v,fall:f.stealth?[0,.5]:L?[e[0],b+Math.min(1.3,.35+L[2]*.22)]:[e[0],b+.62]}};
const BYID=new Map(DEF.map(f=>[f.id,f])),pub=f=>({...pub0(f),front:!!f.front,off:!!f.off,view:f.view||null,foot:footOf(f),stamps:stampsOf(f)}),pub0=({id,name,dur,events,kill,dist,needs,wc,arms,funny,stealth})=>({id,name,dur,events:events.map(e=>({...e})),kill,dist,needs,wc,arms,funny,stealth:!!stealth});
export const FINISHERS=DEF.map(pub);
/** too long to put to the back of a head at arm's length */
const LONG=new Set(['long','rifle','blunderbuss','mortar','harpoon']);
const fits=(f,arm)=>!f.arms||f.arms.includes(arm);
/** what suits the weapon in hand. gun: 'pistol'|'long'|null */
/** front: he looks at you (new, face to face); off: a pistol is at hand for the left */
export const finishersFor=(arm,{gun=null,stealth=false,front=false,off=false}={})=>FINISHERS.filter(f=>f.front===!!front&&(!f.off||off)&&(stealth?f.stealth:!f.stealth&&(f.wc==='any'||(f.wc==='gun'?!!gun&&!LONG.has(gun):!gun&&!!arm&&fits(f,arm)))));
// ---------------------------------------------------------------- feet
/** Feet belong to the ground, not to the body. Where the shared move wants a foot is only a wish: a foot that carries weight stays where it stands in the room, and when the wish has gone too far it takes a real step after it.
 *  The caller moves both roots after our update, so this frame's root is foreseen from the last ones (exact once the walk-in is over) */
const _fw=new V3(),_fk=new V3(),_fg=new V3(),_fq=new Q4(),_fy=new Q4(),_fp=new V3(),UPV=new V3(0,1,0),wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
/** a point that may change its speed only so much in a frame (m/s): the rest is caught up with, softly */
class Soft{constructor(){this.p=new V3();this.v=new V3();this.x=new V3();this.w=new V3();this.on=false;this.ok=false}
  run(p,dt,cap){if(!this.ok||dt<=0){this.p.copy(p);this.ok=true;return p}_fw.copy(p).sub(this.p).multiplyScalar(1/dt);this.p.copy(p);const dx=_fw.x-this.v.x,dy=_fw.y-this.v.y,dz=_fw.z-this.v.z,l=Math.hypot(dx,dy,dz);if(l>cap&&l<200){const k=(1-cap/l)*dt;this.x.x-=dx*k;this.x.y-=dy*k;this.x.z-=dz*k;_fw.x-=dx*k/dt;_fw.y-=dy*k/dt;_fw.z-=dz*k/dt;this.on=true}this.v.copy(_fw);
    if(this.on){const W=24,E=Math.exp(-W*dt),x=this.x,w=this.w;for(const c of['x','y','z']){const q=w[c]+W*x[c];x[c]=(x[c]+q*dt)*E;w[c]=(w[c]-W*q*dt)*E}if(x.lengthSq()<1e-6&&w.lengthSq()<1e-3){x.set(0,0,0);w.set(0,0,0);this.on=false}p.add(x)}return p}}
/** a direction that turns no faster than a joint can */
const turnTo=(m,d,dt,k,cap)=>{const a=Math.acos(clamp(m.dot(d),-1,1));if(a<1e-3)return m.copy(d);const s=Math.max(0,Math.min(a*(1-Math.exp(-k*dt)),cap*dt));_fq.setFromUnitVectors(m,d);_fy.identity().slerp(_fq,s/a);return m.applyQuaternion(_fy)};
/** how big he stands in the room: his own size x that of his group (captains of a crew are drawn 1.38 times as big) */
export const sizeOf=h=>(h.sz||1)*(h.group.scale.x||1);
/** a broad back or a big belly needs more room, and so does a giant: added to how far apart the roots start */
export const roomOf=v=>{const q=v.mat0?.userData.u?.uBd?.value,g=v.group.scale.x||1;return(q?Math.max(0,q.x)*.13+Math.max(0,q.z)*.35:0)+(g-1)*.42};
/** skin of a broad or fat man stands further out than the bones say: the same bulge the shader puts on (human_tex.js build_), for a point p off a trunk joint in bind space */
export function skin(h,b,p,o){const T=kit(),u=h.mat0?.userData.u?.uBd?.value,B=T.BP[T.BI[b]];o.set(p[0],p[1],p[2]);if(!u||T.BI[b]>4||b==='hips')return o;const x=u.x,y=B.y+p[1],g=(q,s)=>Math.exp(-q*q/s/s),pr=smooth(.78,.98,y)*(1-smooth(1.40,1.52,y)),nk=smooth(1.45,1.49,y)*(1-smooth(1.525,1.56,y));let X=B.x+p[0],Z=B.z+p[2];X*=1+x*pr*(1-.35*smooth(1.25,1.42,y))+x*.75*nk;Z=.045+(Z-.045)*(1+x*1.1*pr);Z=.085+(Z-.085)*(1+x*.75*nk);Z+=u.z*g(y-1.075,.13)*smooth(.02,.13,Z);o.x=X-B.x;o.z=Z-B.z;return o}
export class Steps{
  constructor(h,o){this.h=h;this.ty=[0,0];const G=h.group,z=sizeOf(h),p=G.position,y=G.rotation.y;this.b=[p.x,p.z,y];this.v=[0,0,0];this.a=[0,0,0];this.o={...o};this.dt=0;this.eM={L:{},R:{}};this.ln=new V3();{const T=kit();T.fk(h.P,0,T.NP);this.w0=T.W[T.I.R.h].clone().multiply(h.gq)}const c=Math.cos(y),s=Math.sin(y);this.f=[0,1].map(i=>{const f=h.fo[i],x=f.x*z,q=f.z*z;return{on:true,x:p.x+x*c+q*s,z:p.z-x*s+q*c,yaw:y+f.yaw,e:[0,0,0],e0:[0,0,0],t:1,T:.2,amp:0,q:null,ty:.104,tx:0,tz:0}});for(const f of this.f){f.s=new Soft();f.pl=null}}
  /** this frame's root, foreseen */
  root(o,dt){const G=this.h.group,y=wrapA(G.rotation.y-this.o.yaw),c=Math.cos(y),s=Math.sin(y),n=[G.position.x-this.o.x*c-this.o.z*s,G.position.z+this.o.x*s-this.o.z*c,y],b=this.b,v=this.v,k=this.dt;let inc=[0,0,0];if(k>0)for(let i=0;i<3;i++){let d=n[i]-b[i];if(i===2)d=wrapA(d);if(Math.abs(d)>.5)d=0;const w=d/k;this.a[i]=(w-v[i])/k;v[i]=w;const e=Math.abs(w)<1e-3?0:(w+this.a[i]*dt)*dt;inc[i]=w*e<0?0:e}
    this.b=n;this.o={...o};this.dt=dt;const q=n[2]+inc[2],C=Math.cos(q),S=Math.sin(q);this.g=[n[0]+inc[0]+o.x*C+o.z*S,n[1]+inc[1]-o.x*S+o.z*C,q+o.yaw]}
  /** the same when the root is already where it will be drawn */
  here(dt){const G=this.h.group;this.dt=dt;this.g=[G.position.x,G.position.z,G.rotation.y]}
  /** the wish: ankles of the solved pose, before anything is smoothed. Decides who stands and who steps */
  plan(Q,vec,dt){const T=kit(),z=sizeOf(this.h),[gx,gz,gy]=this.g,c=Math.cos(gy),s=Math.sin(gy);T.fk(Q,0,T.NP);const F=this.f;
    for(let i=0;i<2;i++){const f=F[i],k=T.I[i?'R':'L'],A=T.X[k.ft],W=T.W[k.ft],bf=T.BP[k.ft],bt=T.BP[k.to];_fp.set(0,-bf.y,-.055).applyQuaternion(W);let low=A.y+_fp.y;_fp.set(0,-bt.y,0).applyQuaternion(T.W[k.to]);low=Math.min(low,T.X[k.to].y+_fp.y);_fp.set(0,0,1).applyQuaternion(W);
      const x=A.x*z,q=A.z*z;f.dx=gx+x*c+q*s;f.dz=gz-x*s+q*c;f.dy=A.y+(low<0&&!this.fly?-low:0);f.dyaw=gy+Math.atan2(_fp.x,_fp.z);f.gr=!this.fly&&low<.022&&vec[i?61:56]<.05;f.fk=vec[i?61:56]>.05;_fy.setFromAxisAngle(UPV,gy).multiply(W);f.wq=(f.wq||new Q4()).copy(_fy);if(!f.q)f.q=new Q4().setFromEuler(new THREE.Euler(this.h.fo[i].p||0,f.yaw,0,'YXZ'));
      const st=T.X[k.th];_fp.set(f.dx,0,f.dz);f.reach=0;if(f.on){f.e[0]=f.x-f.dx;f.e[1]=f.z-f.dz;f.e[2]=wrapA(f.yaw-f.dyaw);const wx=(f.x-gx),wz=(f.z-gz),lx=(wx*c-wz*s)/z,lz=(wx*s+wz*c)/z;f.reach=Math.hypot(lx-st.x,A.y-st.y,lz-st.z)}}
    const lift=(i,T0,amp)=>{const f=F[i];f.on=false;f.e0=[...f.e];f.t=0;f.T=T0;f.amp=amp};
    // the foot that is further behind goes first
    const m=f=>Math.hypot(f.e[0],f.e[1]),ord=m(F[0])>=m(F[1])?[0,1]:[1,0];for(const i of ord){const f=F[i],o=F[1-i];if(!f.on)continue;const d=m(f),air=!o.on&&o.t<o.T*.72;if(!f.gr){lift(i,.17,0);continue}
      if((d>.075||Math.abs(f.e[2])>.5)&&!air||d>.42||f.reach>.86&&d>.05)lift(i,clamp(.15+.12*d,.16,.25),Math.min(.105,.022+.17*d))}
    for(const f of F){if(!f.on){f.t+=dt;const u=sat(f.t/f.T),r=1-u*u*(3-2*u);for(let j=0;j<3;j++)f.e[j]=f.e0[j]*r;f.up=f.gr?f.amp*Math.pow(Math.sin(PI*u),.9):0;if(u>=1&&f.gr){f.on=true;f.x=f.dx;f.z=f.dz;f.yaw=f.dyaw;f.e.fill(0);f.up=0}}else f.up=0;
      // the way the foot points turns at a human speed
      _fy.setFromAxisAngle(UPV,f.e[2]).multiply(f.wq);const an=f.q.angleTo(_fy);if(an>1e-4)f.q.slerp(_fy,sat((an*(1-Math.exp(-26*dt))+5*dt)/an))}}
  /** legs onto it, under hips that may have been smoothed */
  write(Q){const T=kit(),z=sizeOf(this.h),[gx,gz,gy]=this.g,c=Math.cos(gy),s=Math.sin(gy);if(this.gf){/* a slope or a step under him: each foot goes to its own ground, the hips to where both legs reach */const e=1-Math.exp(-18*this.dt);let lo=9,hi=-9;for(let i=0;i<2;i++){const f=this.f[i],y=this.fly||f.fk&&f.gone?0:clamp(this.gf(f.dx+f.e[0],f.dz+f.e[1]),-.42,.42);this.ty[i]+=(y-this.ty[i])*(this.dt>0?e:1);lo=Math.min(lo,this.ty[i]);hi=Math.max(hi,this.ty[i])}this.hy=(this.hy||0)+((lo<0?lo*.9:0)+(lo>0?lo*.8:0)-(this.hy||0))*(this.dt>0?e:1);if(Math.abs(this.hy)>.001)Q.h.y+=this.hy/z}
    T.fk(Q,0,T.NP);for(let i=0;i<2;i++){const f=this.f[i],k=T.I[i?'R':'L'],w=f.s.run(_fk.set(f.dx+f.e[0],(f.dy+f.up)*z+this.ty[i],f.dz+f.e[1]),this.dt,f.on?9:1.1),x=w.x-gx,q=w.z-gz;_fp.set(x*c-q*s,w.y,x*s+q*c).multiplyScalar(1/z);const hg=_fg.set(1,0,0).applyQuaternion(T.W[k.th]).normalize();if(!f.pl)f.pl=hg.clone();_fw.copy(turnTo(f.pl,hg,this.dt,22,7));_fq.setFromAxisAngle(UPV,-gy).multiply(f.q);if(f.up>.004){_fy.setFromAxisAngle(_fw,Math.min(.45,f.up*4.5)*(1-2*sat(f.t/f.T)));_fq.premultiply(_fy)}T.legQ(Q,k,i?'R':'L',_fp,_fq,_fw)}T.fk(Q,0,T.NP)}}
/** The fists of a smoothed body go back onto what they hold: tg[side] = {p place of the fist, q how it is turned, o use q, w how firmly}. Remembers in S which side each elbow is on. then(side): afterwards, with the hand's turn in _hq */
export function fists(Q,S,tg,w0,t,dt,then){const T=kit();for(const s of['L','R']){const g=tg&&tg[s],i=T.I[s],q=g?g.w*w0:0,M=S.eM[s];_hq.copy(T.W[i.h]);
    if(g&&g.o&&g.w>0){// how the fist is turned: exactly as the steel wants it, but no faster than a wrist
      if(!M.q)M.q=_hq.clone();_q.copy(M.q);const an=M.q.angleTo(g.q),cap=(s==='R'&&t<M.rv?16:lerp(12,48,smooth(.05,.45,t)))*dt;if(an>1e-4)M.q.slerp(g.q,Math.min(1,cap/an));_hq.slerp(M.q,g.w)}else M.q=null;
    _b.copy(T.GRIP[s].p).applyQuaternion(T.W[i.h]).add(T.X[i.h]);g?_p.lerpVectors(_b,g.p,q):_p.copy(_b);_wr.copy(T.GRIP[s].p).applyQuaternion(_hq).negate().add(_p).sub(T.X[i.u]);
    {/* never folded up into its own shoulder */const d=_wr.length(),m=.215;if(d<m){_d.copy(_wr);_wr.z+=(m-d)*.8;_wr.y-=(m-d)*.35;_wr.normalize().multiplyScalar(m-(m-d)*.25);_p.add(_wr).sub(_d)}}
    {/* the side the elbow is on, remembered: a straight arm does not say */const u=_n.copy(_wr).normalize();_e.copy(T.X[i.f]).sub(T.X[i.u]);_e.addScaledVector(u,-_e.dot(u));const l=_e.length();if(l>1e-4)_e.multiplyScalar(1/l);if(!M.v){M.v=_e.clone();M.u=u.clone()}else{M.v.applyQuaternion(_fq.setFromUnitVectors(M.u,u));M.u.copy(u);M.v.addScaledVector(u,-M.v.dot(u)).normalize();turnTo(M.v,_e,dt,20*sat(l/.08),8)}_e.copy(M.v)}
    reArm(Q,s,_p,_e,_hq,null);
    then&&then(s,g)}}
const _wr=new V3();
// ---------------------------------------------------------------- weapon frame
const free={low2:{h:[-.12,.98,.42],bd:[-.50,-.46,.73],e:[-.2,-.80,-.55]},side2:{h:[-.14,1.05,.42],bd:[-.55,.55,.62],e:[-.4,-.8,.4]},flick2:{h:[-.14,.98,.44],bd:[-.72,-.30,.62],e:[-.4,-.55,-.73]},low:{h:[-.32,.94,.20],bd:[.08,-.32,.94],e:[.1,-.94,-.32]},side:{h:[-.44,1.06,.34],bd:[-.35,.10,.93],e:[-.1,-.99,.08]},flick:{h:[-.52,.90,.24],bd:[-.55,-.62,.56],e:[-.5,-.4,-.75]},gun:{h:[-.26,1.14,.32],bd:[.08,.40,.91],e:[0,.91,-.40]}};
const TOR=[[0,.055,.93,.03],[0,-.055,.93,.03],[1,.05,1.15,.05],[1,-.05,1.15,.05],[2,.075,1.36,.05],[2,-.075,1.36,.05]],TP=Array.from({length:8},()=>new V3()),_s1=new V3(),_s2=new V3(),_s3=new V3();
/** distance of two segments */
function segd(p1,q1,p2,q2){_s1.copy(q1).sub(p1);_s2.copy(q2).sub(p2);_s3.copy(p1).sub(p2);const a=_s1.lengthSq()||1e-9,e=_s2.lengthSq()||1e-9,f=_s2.dot(_s3),c=_s1.dot(_s3),b=_s1.dot(_s2),n=a*e-b*b;let s=n>1e-9?sat((b*f-c*e)/n):0,t=(b*s+f)/e;if(t<0){t=0;s=sat(-c/a)}else if(t>1){t=1;s=sat((b-c)/a)}return _s3.addScaledVector(_s1,s).addScaledVector(_s2,-t).length()}
/* scratch */const _p=new V3(),_q=new Q4(),_q2=new Q4(),_b=new V3(),_e=new V3(),_d=new V3(),_T=new V3(),_r=new V3(),_n=new V3(),_hq=new Q4(),_o=new V3(),FS={speed:0,grounded:true,pose:'free',_fin:true},FD={speed:0,grounded:true,pose:'dead',_fin:true},clampA=(v,a)=>clamp(v,-a,a);
/** attacker a stands behind victim v, both facing the same way, roots `dist` apart and left in place by the caller.
 *  Every frame: position = base + Ry(baseYaw)*{x,y,z}, rotation.y = baseYaw + yaw, for out.a and out.v (after rel, the victim is a ragdoll and out.v stands still). update() poses both bodies itself.
 *  o: {dy: how much higher he stands than you (also out.dy, may be set every frame), floorAt,solid} as for die() (space of group.parent), gore=true: cut what an event says to cut. Events of the frame: static fields + world `point` and `dir`, `res` from h.cut(). out.drops: loose things, for Pieces.add */
export function playFinisher(a,v,id,o={}){const T=kit();let f=typeof id==='object'?id:BYID.get(id)||DEF[0];const wid=a.arm?a.arm.id:'cutlass',G=ARM_GRIPS[wid],gunA=a.arm?.gun||null;if(typeof id!=='object'&&(!fits(f,wid)||f.wc==='gun'&&!gunA))f=(f.wc==='gun'?BYID.get('snap'):f.id==='timber'||f.id==='behead'?BYID.get('collar'):null)||f;if(!fits(f,wid))f=DEF.find(q=>q.wc==='any');
  const va=new Float32Array(N),vv=new Float32Array(N),P=T.scratch,B=()=>({X:Array.from({length:T.NP},()=>new V3()),W:Array.from({length:T.NP},()=>new Q4()),x:0,y:0,z:0,yaw:0,ok:false}),ba=B(),bv=B(),NB_=T.NP;for(const[b,h]of[[ba,a],[bv,v]]){b.s=sizeOf(h);b.h=h;b.top=h.npc?.top||1;b.hd=h.npc?.hd||1;b.R=Array.from({length:NB_},()=>new V3())}
  const DI=f.dist+roomOf(v);
  const O=()=>({x:0,y:0,z:0,yaw:0}),out={id:f.id,def:FINISHERS.find(q=>q.id===f.id)||f,t:0,done:false,dur:f.dur,kill:f.kill,dist:DI,a:O(),v:O(),events:[],drops:[],released:false,dy:o.dy||0};let fired=0,rel=false,lift=0;const memL={},memR={};
  // weapon numbers: axis along blade or barrel, L tip distance, butt
  const gun=!!G.barrel,tip=gun?G.muzzle:a.arm?.tip?a.arm.tip.toArray():[-.086,.801,0],L=Math.hypot(...tip),butt=gun?G.butt:[0,wid==='greatsword'?-.24:wid==='axe'?-.345:-.075,0],gap=clamp(L-.24-.19,.035,.44);
  /** key -> fist position + weapon axis + edge/sight, in the attacker's space */
  const toA=(p,ot)=>{let c=Math.cos(ot.yaw),s=Math.sin(ot.yaw);const wx=p.x*c+p.z*s+ot.x-ba.x,wz=-p.x*s+p.z*c+ot.z-ba.z;c=Math.cos(ba.yaw);s=Math.sin(ba.yaw);return p.set(wx*c-wz*s,p.y+ot.y-ba.y,wx*s+wz*c).multiplyScalar(1/ba.s)};
  const bone=(b,p,dst)=>{const i=T.BI[b];return toA(skin(v,b,p,dst).multiplyScalar(bv.s*(i&&i<13?bv.top:1)*(i===4?bv.hd:1)).applyQuaternion(bv.W[i]).add(bv.X[i]),bv)};
  const tw2=f.two&&f.two.includes(wid)?'2':'';const wkey=(k,R)=>{const q=k.f?free[gun&&k.f!=='gun'?'gun':k.f+tw2]:k;R.b.fromArray(q.ty==='stab'?q.d:q.bd).normalize();R.e.fromArray(q.e);if(!q.ty){R.p.fromArray(q.h);if(!k.f)R.p.z+=0;return R}bone(q.b,q.p,_p);
    if(q.ty==='stab'){const g=q.vert?Math.max(gap,Math.min(.30,L*.42)):gap,D=g+q.g*(L-g);R.p.copy(_p).addScaledVector(R.b,-Math.max(.03,D))}
    else if(q.ty==='edge'){let r=q.r*L*(wid==='axe'?1:.86);/* a long blade bites nearer the hilt, so the fists stay in front of him */if(R.b.z>.5)r=clamp((_p.z-.27)/R.b.z,Math.min(r,.34),r);R.p.copy(_p).addScaledVector(R.b,-r);if(q.dp)R.p.addScaledVector(_n.copy(R.e).normalize(),q.dp-(wid==='axe'?.20:.03));else R.p.addScaledVector(_n.copy(R.e).normalize(),wid==='axe'?-.19:-.028)}
    else{const c=q.ty==='butt'?butt:tip;orient(R.b,R.e,_hq);_n.set(c[0],c[1],c[2]).applyQuaternion(_hq);R.p.copy(_p).sub(_n);if(q.g)R.p.addScaledVector(R.b,-q.g)}return R};
  /** weapon axis + edge -> rotation of weapon space */
  const orient=(bd,e,q)=>{if(!gun)return T.basisQ(q,e,bd);const c=G.barrel[0],s=G.barrel[1];_d.copy(bd).normalize();_o.copy(e).addScaledVector(_d,-e.dot(_d)).normalize();const ex=_n.copy(_d).multiplyScalar(c).addScaledVector(_o,-s).clone();return T.basisQ(q,ex,_d.multiplyScalar(s).addScaledVector(_o,c).clone())};
  const K0={p:new V3(),b:new V3(),e:new V3()},K1={p:new V3(),b:new V3(),e:new V3()};
  const weapon=(t,R)=>{const W=f.W;let i=0;while(i<W.length-1&&t>=W[i+1].t)i++;const A=W[i],C=W[Math.min(W.length-1,i+1)],D=Math.max(1e-4,C.t-A.t);let u=sat((t-A.t)/D);u=C.hit?A.hit?u:u*u*(1.6-.6*u):A.hit?1-Math.pow(1-u,2.6):u*u*(3-2*u);wkey(A,K0);wkey(C,K1);R.p.lerpVectors(K0.p,K1.p,u);const sw=K0.b.dot(K1.b)<.3;if(sw){_q.setFromUnitVectors(K0.b,K1.b);_q2.identity().slerp(_q,u);R.b.copy(K0.b).applyQuaternion(_q2);R.e.copy(K0.e).applyQuaternion(_q2).lerp(K1.e,u)}else{R.b.lerpVectors(K0.b,K1.b,u).normalize();R.e.lerpVectors(K0.e,K1.e,u)}R.k=lerp(A.ty?1:0,C.ty?1:0,u);return R};
  const RR={p:new V3(),b:new V3(),e:new V3(),k:0};let rev=false;
  // layers over the solved body of the attacker
  const layA=Q=>{const t=out.t;feet(a,Q,cA);T.fk(Q,0,5);const arm=(s,p,hq,w,c,pole,m)=>armTo(Q,s,p,hq,w,c,pole,m,out.dt||0);
    if(f.W){weapon(t,RR);if(rev)_b.copy(RR.b).negate();else _b.copy(RR.b);orient(_b,rev?_e.copy(RR.e):RR.e,_hq);T_hand(_hq,'R');tg.R.p.copy(RR.p);tg.R.q.copy(_hq);arm('R',_T.copy(RR.p),_hq,1,1,_r.set(-.75,-.75,-.25),memR);
      if(f.two&&f.two.includes(wid)||gun&&G.off){const of=G.off||{p:[0,-.10,0]};orient(_b,RR.e,_q);_p.fromArray(of.p).applyQuaternion(_q).add(RR.p);const ax=_n.set(0,1,0).applyQuaternion(_q),sh=T.X[T.I.L.u];if(gun){ax.copy(_b);_e.copy(_p).sub(sh);_e.addScaledVector(ax,-_e.dot(ax)).normalize().multiplyScalar(.5);_e.y+=.35;_e.x-=.4}else{_e.copy(_p).sub(sh);_e.addScaledVector(ax,-_e.dot(ax))}T.basisQ(_hq,_e.clone(),ax.clone());T_hand(_hq,'L');tg.L.p.copy(_p);tg.L.q.copy(_hq);tg.L.w=(f.tw?smooth(f.tw+LEAD,f.tw+LEAD+.24,t):1)*(f.tw1?1-smooth(f.tw1+LEAD-.12,f.tw1+LEAD+.06,t):1);tg.L.o=true;arm('L',_p.clone(),_hq,tg.L.w,.9,_r.set(.8,-.7,-.1),memL)}}
    const L2=f.two&&f.two.includes(wid)||f.W&&gun&&G.off;hands(Q,va,oA,!f.W,!L2);const of2=offHand(Q,t);clear(Q,'L',cA.L);clear(Q,'R',cA.R);for(const s of['L','R']){const g=tg[s],k=s==='L'?24:40;if(s==='R'&&f.W){g.w=1;g.o=true}else if(s==='L'&&of2){}else if(!(s==='L'&&L2)){g.o=false;g.w=va[k+15]>.5?0:smooth(.45,1,va[k+6]);g.p.set(va[k],va[k+1],va[k+2])}}settle(Q,a,iA,sA,out.a,va,true)};
  /** a pistol in the left fist: out of the sash, laid on the bone b of the victim, a kick, and away. o.off = makeArm() of a pistol */
  const offHand=(Q,t)=>{const q=f.off,A=o.off;if(!q||!A?.muzzle)return false;const T0=q.t0+LEAD,Ta=q.aim+LEAD,Ts=q.shot+LEAD,T1=q.t1+LEAD;if(t<T0||t>T1){if(t>T1&&offOn){offOn=false;A.group.removeFromParent();A.group.visible=false}return false}if(!offOn){offOn=true;a.hold('L',A.group);A.group.visible=true}
    const up=smooth(T0+.10,Ta,t)*(1-smooth(Ts+.30,T1-.05,t)),k=t<Ts?0:Math.min(1,(t-Ts)/.034)*Math.exp(-Math.max(0,t-Ts-.034)*13),g=ARM_GRIPS[A.id].barrel,sh=T.X[T.I.L.u];if(!rel||!offP.ok){bone(q.b,q.p,offP);offP.ok=true}
    _d.copy(offP).sub(sh).normalize();_p.copy(sh).addScaledVector(_d,.505-.09*k);_p.y+=.02+.08*k;T.fk(Q,0,3);_o.set(.15,1.07,.265).sub(T.BP[1]).applyQuaternion(T.W[1]).add(T.X[1]);_p.lerpVectors(_o,_p,up);{const q=Math.sin(PI*up)*.10;_p.x+=q;_p.z+=q*.6}_d.y+=.75*k;_d.lerp(_n.set(-.30,-.80,.45),1-up).normalize();_e.set(0,1,0).addScaledVector(_n.set(0,.2,1),(1-up)*.8);_e.addScaledVector(_d,-_e.dot(_d)).normalize();
    const E1=new V3().copy(_d).multiplyScalar(g[0]).addScaledVector(_e,-g[1]),B1=new V3().copy(_d).multiplyScalar(g[1]).addScaledVector(_e,g[0]);T.basisQ(_hq,E1,B1);T_hand(_hq,'L');tg.L.p.copy(_p);tg.L.q.copy(_hq);tg.L.w=smooth(T0,T0+.12,t)*(1-smooth(T1-.12,T1,t));tg.L.o=true;armTo(Q,'L',_p.clone(),_hq,tg.L.w,1,_r.set(.85,-.6,-.2),memL,out.dt||0);return true};
  let offOn=false;const offP=new V3();
  /** last: whatever still jumps becomes an offset that dies away; then the feet go back on the ground and the fists back on what they hold.
   *  at(s) -> how firmly: tg[s].p place of the fist, tg[s].q how it is turned (or null) */
  const tg={L:{p:new V3(),q:new Q4(),w:0,o:false},R:{p:new V3(),q:new Q4(),w:0,o:false}},_wt=new V3();
  const settle=(Q,h,I,S,o,vec,mine)=>{const dt=out.dt||0;if(!(dt>0))return;const w0=smooth(.10,.42,out.t);h.gq.identity();if(out.place)S.here(dt);else S.root(o,dt);S.plan(Q,vec,dt);I.run(Q,dt,h,0);
    // out of reach by a hand's breadth: he leans after it, on his feet
    if(mine){_wt.set(0,0,0);T.fk(Q,0,T.NP);for(const s of['L','R']){const g=tg[s],w=g.w*w0;if(w<.02)continue;const i=T.I[s];_wr.copy(g.p).sub(_d.copy(T.GRIP[s].p).applyQuaternion(g.o?g.q:T.W[i.h])).sub(T.X[i.u]);const d=_wr.length(),e=d-.528;if(e>0)_wt.addScaledVector(_wr,Math.min(.13,e)*w/d)}S.ln.lerp(_wt,1-Math.exp(-16*dt));Q.h.add(S.ln)}
    S.write(Q);fists(Q,S,mine?tg:null,w0,out.t,dt,(s,g)=>{
      // whatever the wrist could not follow is taken up by the fingers: the steel itself is always where it should be
      if(mine&&s==='R'&&f.W){_q.copy(_hq).invert().multiply(_q2.copy(S.w0).slerp(g.q,smooth(0,.36,out.t)));h.gq.copy(_q)}})};
  const T_hand=(q,s)=>q.multiply(T.GRIP[s].qi);
  const hands=(Q,vec,ow,R,Lh)=>{for(const s of['L','R']){if(s==='R'?!R:!Lh)continue;const k=s==='L'?24:40,w=smooth(.02,.98,vec[k+6]*ow[s==='L'?0:1]);if(w<.004||vec[k+15]>.5)continue;_p.set(vec[k],vec[k+1],vec[k+2]);_e.set(vec[k+9],vec[k+10],vec[k+11]);_b.set(vec[k+12],vec[k+13],vec[k+14]);T.basisQ(_hq,_e,_b);T_hand(_hq,s);armTo(Q,s,_p,_hq,w,vec[k+7],_r.set(vec[k+3],vec[k+4],vec[k+5]),s==='L'?memL:memR,out.dt||0)}};
  const res=(me,ot)=>(bn,vec,k0,R,k)=>{if(!bn||!(bn[0]==='@'?me.ok:ot.ok)){R[k]=vec[k0];R[k+1]=vec[k0+1];R[k+2]=vec[k0+2];return}if(bn[0]==='@'){const i=T.BI[bn.slice(1)];_r.set(vec[k0],vec[k0+1],vec[k0+2]).applyQuaternion(me.W[i]).add(me.R[i]);R[k]=_r.x;R[k+1]=_r.y;R[k+2]=_r.z;return}const i=T.BI[bn];skin(ot.h,bn,[vec[k0],vec[k0+1],vec[k0+2]],_r).multiplyScalar(ot.s*(i&&i<13?ot.top:1)*(i===4?ot.hd:1)).applyQuaternion(ot.W[i]).add(ot.X[i]);let c=Math.cos(ot.yaw),s=Math.sin(ot.yaw);const wx=_r.x*c+_r.z*s+ot.x-me.x,wz=-_r.x*s+_r.z*c+ot.z-me.z;c=Math.cos(me.yaw);s=Math.sin(me.yaw);R[k]=(wx*c-wz*s)/me.s;R[k+1]=(_r.y+ot.y-me.y)/me.s;R[k+2]=(wx*s+wz*c)/me.s};
  const ra=res(ba,bv),rv=res(bv,ba),put=(vec,q,b,z0)=>{b.x=q.x=vec[70];b.y=q.y=vec[71];q.z=vec[72];b.z=q.z+z0;b.yaw=q.yaw=vec[73];if(z0)b.y+=out.dy};
  const store=b=>{const q=b.top;for(let i=0;i<T.NP;i++){const x=b.X[i].copy(T.X[i]);b.R[i].copy(x);b.W[i].copy(T.W[i]);if(q!==1&&i>1&&i<13)x.sub(T.X[1]).multiplyScalar(q).add(T.X[1]);if(b.s!==1)x.multiplyScalar(b.s)}b.ok=true},live=()=>{const Pv=v.P;T.fk(Pv,0,T.NP);store(bv);if(!out.real){bv.x=out.v.x;bv.y=out.v.y+out.dy;bv.z=out.v.z+DI;bv.yaw=out.v.yaw}};
  const layV=Q=>{feet(v,Q,cV);T.fk(Q,0,5);hands(Q,vv,oV,true,true);clear(Q,'L',cV.L);clear(Q,'R',cV.R);settle(Q,v,iV,sV,out.v,vv,false)};
  // torso, as two pairs of capsules in bind space; the elbow swings round the shoulder-wrist line until the arm is clear of them
  const clear=(Q,s,m)=>{T.fk(Q,0,T.NP);const k=T.I[s],S=T.X[k.u],E=T.X[k.f],H=T.X[k.h];_n.copy(H).sub(S);const l=_n.length();if(l<.05)return;_n.multiplyScalar(1/l);for(let i=0;i<6;i++){const c=TOR[i],b=c[0];TP[i].set(c[1],c[2],c[3]).sub(T.BP[b]).applyQuaternion(T.W[b]).add(T.X[b])}TP[6].set(0,-.02,.0).applyQuaternion(T.W[4]).add(T.X[4]);TP[7].set(0,.12,.02).applyQuaternion(T.W[4]).add(T.X[4]);
    _r.copy(E).sub(S);let best=0,bc=1e9;for(let i=-9;i<=9;i++){const an=i*.14;_d.copy(_r).applyAxisAngle(_n,an).add(S);let pen=0;for(let q=0;q<5;q++){const A=q<4?TP[q<2?q:q]:TP[6],B=q<4?TP[q+2]:TP[7],r=(q<4?.105:.085)+.036;const e=r-segd(_d,H,A,B);if(e>0)pen+=e*e}const c=pen*260+an*an*.10+(m.c!==undefined?(an-m.c)**2*.12:0);if(c<bc){bc=c;best=an}}
    m.c=m.c===undefined||!out.dt?best:m.c+(best-m.c)*(1-Math.exp(-16*out.dt));if(Math.abs(m.c)<.01)return;_q.setFromAxisAngle(_n,m.c);_hq.copy(T.W[k.h]);_q2.copy(_q).multiply(T.W[k.u]);Q.q[k.u].copy(T.W[k.sh]).invert().multiply(_q2);_q2.copy(_q).multiply(T.W[k.f]);Q.q[k.h].copy(_q2.invert()).multiply(_hq)};
  const feet=(h,Q,g)=>{const y0=Q.h.y;h._ground(Q,0);T.fk(Q,0,T.NP);let m=0;for(const sd of['L','R']){const k=T.I[sd],f=T.BP[k.ft],b=T.BP[k.to];_p.set(0,.006-f.y,-.055).applyQuaternion(T.W[k.ft]).add(T.X[k.ft]);m=Math.max(m,-_p.y);_p.set(0,.004-b.y,.12-b.z).applyQuaternion(T.W[k.to]).add(T.X[k.to]);m=Math.max(m,-_p.y);_p.set(0,.006-b.y,0).applyQuaternion(T.W[k.to]).add(T.X[k.to]);m=Math.max(m,-_p.y);m=Math.max(m,.058-T.X[k.s].y)}if(m>0)Q.h.y+=m;m=Q.h.y-y0;g.y=Math.max(m,(g.y||0)-1.9*(out.dt||0));Q.h.y=y0+g.y};const cA={L:{},R:{}},cV={L:{},R:{}};
  /** how far a hand is turned the way its key says fades in here, not in the solver, which knows only on and off */
  const oA=[0,0],oV=[0,0],turns=(v,o)=>{o[0]=v[32];o[1]=v[48];v[32]=v[48]=0};
  /** the blade changes ends in the fist: same steel, same place, the hand turns round it */
  const roll=(q,o,s)=>{_q.setFromRotationMatrix(T.GRIP.M);_q2.setFromAxisAngle(_d.set(1,0,0),s*PI);_hq.copy(_q).multiply(_q2).multiply(_q.conjugate());_q.fromArray(q,o).multiply(_hq).toArray(q,o)};
  // hands start from where they are and get there at a human speed
  const ease=(vec,b,cap)=>{const dt=out.dt;if(!dt||!b.ok)return;for(const s of['L','R']){const k=s==='L'?24:40;if(vec[k+6]<.02||vec[k+15]>.5)continue;const i=T.BI['hand'+s];_p.copy(T.GRIP[s].p).applyQuaternion(b.W[i]).add(b.R[i]);const x=vec[k]-_p.x,y=vec[k+1]-_p.y,z=vec[k+2]-_p.z,l=Math.hypot(x,y,z),m=cap*dt;if(l>m){const q=m/l;vec[k]=_p.x+x*q;vec[k+1]=_p.y+y*q;vec[k+2]=_p.z+z*q}}};
  const step=t=>{evalT(f.a,t,va);put(va,out.a,ba,0);if(!rel){evalT(f.v,t,vv);put(vv,out.v,bv,DI)}if(out.place){out.place(out);/* how far he really stands from where the clip has him: hands and steel are solved for that */const q=out.real;if(q){bv.x=q.x;bv.z=q.z;bv.yaw=q.yaw;bv.y=q.y;ba.x=q.ax;ba.z=q.az;ba.yaw=q.ayaw;ba.y=q.ay}}if(rel)live();else{evalT(f.v,t,vv,rv);ease(vv,bv,7.5);turns(vv,oV);apply(P,vv);layV(P);T.fk(P,0,T.NP);store(bv);KV.copy(P)}evalT(f.a,t,va,ra);if(!f.W&&f.kill)ease(va,ba,9);const own=va[46];if(f.W)va[46]=0;turns(va,oA);apply(P,va);T.fk(P,0,T.NP);layA(P);T.fk(P,0,T.NP);store(ba);KA.copy(P);(_gA||(_gA=new Q4())).copy(a.gq);va[46]=own;if(f.W)va[46]=0};
  const hadW=v.inHand&&v.armed&&!v.lostW&&!!LOOSE.to,tW=f.v.find(k=>k.hit)?.t??.3;let swd=hadW;// he keeps his sword until he is taken, then it falls
  if(f.front)out.v.yaw=PI;const KA=new P.constructor(),KV=new P.constructor(),iA=new Inert(T.NP),iV=new Inert(T.NP),sA=new Steps(a,out.a),sV=new Steps(v,out.v);if(o.place)out.place=o.place;if(o.ground){sA.gf=(x,z)=>o.ground(0,x,z);sV.gf=(x,z)=>o.ground(1,x,z)}let _gA=null;for(const[I,h]of[[iA,a],[iV,v]]){I.save(h.P,0,h);if(h.inr?.seen)I.tv.set(h.inr.tv);I.kick(13);I.fa=.5}
  a.drive(va,{prop:f.prop,armed:!!f.W&&!f.prop});v.drive(vv,{armed:hadW?null:false});if(a.drv){a.drv.w=1;a.drv.fn=Q=>{Q.copy(KA);if(_gA&&a.inHand){a.gq.copy(_gA);a.gOn=Math.abs(_gA.w)<.99999;a._gripM()}}}if(v.drv){v.drv.w=1;v.drv.fn=Q=>Q.copy(KV)}step(0);let cord=f.rope?rope(a):null;
  const world=(q,b,p)=>{const i=v.bones[T.BI[b]];i.updateWorldMatrix(true,false);return q.copy(p||_o.set(0,0,0)).applyMatrix4(i.matrixWorld)},LB={head:'head',neck:'neck',chest:'chest',waist:'spine',hips:'hips',shoulderL:'upper_armL',shoulderR:'upper_armR',shinL:'shinL',shinR:'shinR'};
  out.update=dt=>{out.events.length=0;if(out.done||!(dt>1e-6))return out;out.dt=dt;out.vy=out.v.y;out.t=Math.min(f.dur,out.t+dt);const R=f.rel;if(f.rev!=null&&!rev&&out.t>=f.rev){rev=true;a._rev(true);sA.eM.R.rv=out.t+.28}
    if(swd&&out.t>=tW){swd=false;const L=loose(v,{hat:false}),p=v.group.parent;LOOSE.to.add(L,p&&!p.isScene?{parent:p}:{});if(v.drv)v.drv.arm=false}
    step(out.t);if(f.W&&!f.prop&&!a.inHand&&!f.unarmed)a.unsheath();a.update(dt,FS);
    if(R&&!rel&&out.t>=R.t){v.update(dt*.5,FS);rel=out.released=true;v.group.updateMatrixWorld(true);const g=a.group.rotation.y-out.a.yaw,c=Math.cos(g),s=Math.sin(g),w=q=>q?new V3(q[0]*c+q[2]*s,q[1],-q[0]*s+q[2]*c):undefined,pt=R.at==='throat'?world(new V3(),'neck',_o.set(0,.03,.07)):undefined;v.drv=null;if(pt&&v.group.parent&&!v.group.parent.isScene)v.group.parent.worldToLocal(pt);const by=v.group.position.y-(out.vy||0),fA=o.floorAt||(()=>by);const D=v.die({kind:R.kind,part:R.part,dir:w(R.dir)||undefined,force:R.force,point:pt,floorAt:fA,solid:o.solid,beheaded:R.beheaded&&o.gore!==false,hat:!R.beheaded,keep:R.keep,weapon:false,local:!v.group.parent||v.group.parent.isScene?false:true,...(R.launch?{vel:w(R.launch)}:{vel:new V3()})});if(R.spin){const d=w([0,0,1]);v.fall.spinAll([d.x,d.z],R.spin,0)}out.drops=D.drops}
    else v.update(dt,rel?FD:FS);
    if(cord)cord.set(out.t,f,v,T);
    while(fired<f.events.length&&f.events[fired].t<=out.t){const e={...f.events[fired++]};if(e.limb||e.dir){const b=LB[e.limb]||'chest';e.point=world(new V3(),b,b==='chest'?_o.set(0,0,.06):undefined);if(Array.isArray(e.dir)){const g=a.group.rotation.y-out.a.yaw,c=Math.cos(g),s=Math.sin(g),d=e.dir;e.dir=new V3(d[0]*c+d[2]*s,d[1],-d[0]*s+d[2]*c).normalize();const p=a.group.parent;if(p&&!p.isScene)e.dir.transformDirection(p.matrixWorld)}}
      if(e.cut&&o.gore!==false){v.group.updateMatrixWorld(true);const n=new V3(.12,1,.10).normalize();e.res=v.cut(world(new V3(),'neck',_o.set(0,.045,.01)),n,{limb:e.cut,vel:e.dir?e.dir.clone().multiplyScalar(2.6):null})}out.events.push(e)}
    if(out.t>=f.dur){out.done=true;leave();cord&&cord.off();if(!rel)v.lieDown(vv)}return out};
  /** the game has him back: the drawn body simply goes on into whatever comes next */
  const leave=()=>{if(offOn){offOn=false;o.off.group.removeFromParent();o.off.group.visible=false}if(rev){a.gq.copy(_gA||_q.identity());const q=a.gq.toArray();roll(q,0,1);a._rev(false);a.gq.fromArray(q);a.gOn=true;a._gripM()}a.release();a.drv=null;a.inr.kick(13)};
  out._step=(t,dt)=>{out.t=t;out.dt=dt;step(t)};out._ba=ba;out._bv=bv;out._va=va;out._RR=RR;
  out.cancel=()=>{if(!out.done){out.done=true;leave();cord&&cord.off();if(!rel){if(!swd&&hadW)v.sheath();v.release()}}};return out}
// ---------------------------------------------------------------- the cord of the garrotte
let CM=null;function rope(a){CM??={m:new THREE.MeshStandardMaterial({color:0x6e1a18,roughness:.85}),r:new THREE.TorusGeometry(.066,.0075,6,26),c:new THREE.CylinderGeometry(.0065,.0065,1,6,1,true)};const ring=new THREE.Mesh(CM.r,CM.m),A=new THREE.Mesh(CM.c,CM.m),B=new THREE.Mesh(CM.c,CM.m),L=[ring,A,B],G=a.group,w=new V3(),h=new V3(),y=new V3(0,1,0),d=new V3();for(const m of L){m.castShadow=true;m.visible=false;G.add(m)}
  return{off(){for(const m of L)m.removeFromParent()},set(t,f,v,T){const on=t>f.rope[0]-.12&&t<f.rope[1]+.6,r=t>f.rope[0]&&t<f.rope[1];ring.visible=r;A.visible=on;B.visible=r;if(!on)return;G.updateMatrixWorld(true);v.group.updateMatrixWorld(true);const hand=(s,o)=>{const b=a.bones[T.BI['hand'+s]];return G.worldToLocal(o.copy(T.GRIP[s].p).applyMatrix4(b.matrixWorld))};
    if(r){const n=v.bones[T.BI.neck];G.worldToLocal(w.set(0,.045,.012).applyMatrix4(n.matrixWorld));ring.position.copy(w);ring.quaternion.setFromUnitVectors(d.set(0,0,1),y.clone().applyQuaternion(n.getWorldQuaternion(new Q4())).applyQuaternion(G.getWorldQuaternion(new Q4()).invert()));for(const[m,s]of[[A,'L'],[B,'R']]){hand(s,h);d.copy(w);d.z-=.066;d.x+=s==='L'?-.02:.02;seg(m,h,d)}}else seg(A,hand('L',h).clone(),hand('R',d))}}
  function seg(m,p,q){const l=p.distanceTo(q);m.position.copy(p).add(q).multiplyScalar(.5);m.quaternion.setFromUnitVectors(y,q.clone().sub(p).normalize());m.scale.set(1,l,1)}}
/** for tests: how far tip and hands are from what they should touch */
export const _fin={BYID,free};
