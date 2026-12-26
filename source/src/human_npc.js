// The layer that makes everybody but the captain himself: which body he has, how he stands and walks (human_gait.js), how he fights (human_foe.js), how he lives (human_folk.js), and what his face does meanwhile.
// human.js calls four small hooks; whoever has no .npc is not touched by any of this.
import { sat, lerp, smooth, damp, clamp } from './util.js';
import { kit, evalT, apply, STAND, VN } from './human_clips.js';import { edgeKeys, edgeVec } from './human_edge.js';
import { archOf, build, gaitOn, bodyOn, armsOn, ARCH } from './human_gait.js';
import { fight, quick, CLIPS, dropClip, startClip } from './human_foe.js';
import { live, runProgram, setProgram, WD_, PROG } from './human_folk.js';
import { makeArm } from './arms.js';
export { ARCH, CLIPS, PROG, startClip, setProgram };
const V=new Float32Array(VN),{sin,max,min,abs,PI}=Math;const WM={};let P2=null;const FT_=new Float64Array(5);
const setH=(o,pos,pole,c,e,b,ch=0)=>{V[o]=pos[0];V[o+1]=pos[1];V[o+2]=pos[2];V[o+3]=pole[0];V[o+4]=pole[1];V[o+5]=pole[2];V[o+6]=1;V[o+7]=c;if(e){V[o+9]=e[0];V[o+10]=e[1];V[o+11]=e[2];V[o+12]=b[0];V[o+13]=b[1];V[o+14]=b[2];V[o+8]=1}else V[o+8]=0;V[o+15]=ch};
const KEYS=['speed','grounded','lookYaw','lookPitch','aim','ready','vel','ikL','ikR','wheel','seat','swim','floor','slope','vy','block','use','insp','cx','cy','peek','hold','digT','chs','_fin'];
/** give a freshly made figure its character. Called once at the end of the constructor */
export function npcAttach(h){const c=h.cast,[a,b]=archOf(h.role,h.variant,c),n=h.npc={a,a0:a,b,gk:0,k:(h.r()*97)|0,sd:h.r()<.5?1:-1,run:0,top:1,hd:1,bx:0,bz:0,c:null,ct:0,pg:null,pt:0,qt:0,gy:0,fc:[0,0,0,0,0],BI:h._BI,s:{pose:'free'},cw:0,up:0};build(h,b,!!c);
  if(a.S.arm==='clasp')h.idleArm=2;else if(a.S.arm)h.idleArm=3;// the common fidgets stay, mostly looking about
  // the first of a kind is built on the loading screen: his weapon too, so nothing stutters when he turns up
  const wa=c?0:{brute:'greatsword',rogue:'dagger',gent:'duelling',stout:'duelling'}[a.id];if(wa&&!WM[wa]){WM[wa]=1;try{makeArm(wa)}catch(e){}}
  const up=h.update.bind(h);h.update=(dt,s={})=>{if(dt>0&&!h.cast&&!h.ghosted){const f=h.foe;if(h.arm!==n.am){n.am=h.arm;const g=h.arm?.gun;n.a=g&&!n.a0.id.match(/drowned|skeleton|cultist|burned|soldier|officer/)?ARCH.marksman:n.a0;if(n.a.S.arm)h.idleArm=n.a.S.arm==='clasp'?2:3}
      fight(h,f,dt);const p=live(h,s,dt);n.qt=damp(n.qt,f&&!f.mad&&(f.look||f.inv)||f&&f.mad&&!h.drawn?1:0,8,dt);
      if(p!==(s.pose||'free')||abs(n.gy)>.01){const q=n.s;for(const k of KEYS)q[k]=s[k];q.pose=p;q.lookYaw=clamp((s.lookYaw||0)+n.gy,-1.25,1.25);s=q}}
    up(dt,s)};
  const at=h.attack.bind(h);h.attack=i=>{if(h.cast||h.arm?.gun||h.ac||h.sta)return at(i);const f=h.foe;if(typeof i==='number'||i==='slam'){if(f&&!f.net&&f.gun)return;if(f&&!f.net&&(f.wind>0||n.c&&!n.c.up))return;if(f&&f.hp>0){quick(h);return}}return at(i)};
  return n}
/** second knife, long sword: what he carries suits what he is. Only looks; the game counts his blows by his level */
export function npcArm(h,f){const n=h.npc;if(!n||h.cast||f&&(f.gun||f.bm||f.ally||f.civ)||h.arm)return;const a=n.a0.id;try{if(a==='brute'){h.setArm(makeArm('greatsword'))}else if(a==='rogue'){h.setArm(makeArm('dagger'));const m=makeArm('dagger');n.kn=m.group;h.hold('L',m.group);m.group.visible=false}else if(f&&f.boss){h.setArm(makeArm('greatsword'));n.a0=n.a=ARCH.brute}n.am=undefined}catch(e){}}
/** once a frame from the game: where he is, and whether anybody is fighting */
export function npcWorld(P,foes,dt,scene){const w=WD_;w.on=P.on==='land';w.scene=scene;if(w.on){w.x=P.pos.x;w.y=P.pos.y;w.z=P.pos.z}w.hot-=dt;w.joy-=dt;if((w.tk-=dt)<0){w.tk=.25;let m=0;if(w.on)for(let i=0;i<foes.length;i++){const f=foes[i];if(f.mad&&f.hp>0&&!f.ally&&f.on==='land'&&abs(f.pos.x-w.x)<14&&abs(f.pos.z-w.z)<14){m=1;w.fx=f.pos.x;w.fz=f.pos.z;break}}if(m){w.hot=1.2;w.was=1}else if(w.was&&w.hot<=0){w.was=0;w.joy=w.on?4.5:0}}}
// ---------------------------------------------------------------- hooks
export const npcGait=(h,g,v,dt)=>gaitOn(h,g,v,dt);
export function npcBody(h,P,t,dt,wm,atk,s){const n=h.npc,pw=h.pw,busy=max(pw.helm,pw.rope,pw.cannon,pw.sit,pw.lean,pw.talk),off=h.down||h.drv||h.ac||h.dead>0?1:max(h.nt,busy,h.air);n.gk=1-sat(off);const k=n.gk*(h.sw||atk?.0:1),dw=h.dw;n.rest=(1-wm)*(1-dw)*k;n.grd=(1-wm)*dw*k*(1-(h.bw||0))*(1-h.aim*.6);
  const c=n.c,p=n.pg,on=(c||p)&&n.gk>.02;n.cw=on?n.gk:0;n.leg=0;
  if(!on||(c?c.up:PROG[p].up))bodyOn(h,P,t,dt,wm,n.rest*(p?.35:1),n.qt,n.grd);else if(wm>.01)bodyOn(h,P,t,dt,wm,0,0,0);
  // now and then he shifts his feet on guard
  if(n.grd>.6&&!c){if((n.st=(n.st??1)-dt)<0){n.st=.7+h.r()*1.5;n.sh=n.sh>0?-.055:.055}}else n.sh=0;
  if(!on)return;P2||(P2=new (kit().scratch.constructor)());
  if(c){if(c.er===undefined)c.up||/kick|pommel|grab|thrust|rite/.test(c.id)?c.er=null:edgeKeys(c);evalT(c.T,n.ct,V);edgeVec(V,c.er,n.ct)}else{V.set(STAND);runProgram(h,V,n.pt+n.k,setH)}
  const up=c?c.up:PROG[p].up,w=n.cw,lg=up?0:w*(1-smooth(.05,.7,wm));if(up){V[0]=V[2]=0;V[1]=-.014;V[3]=V[4]=V[5]=0}
  n.j=V[66];n.el=V[67];n.lh=V[30];n.rh=V[46]&&!(up&&c);apply(P2,V);if(!V[30])n.lh=0;
  if(lg>0){P.h.lerp(P2.h,lg);P.q[0].slerp(P2.q[0],lg);const T=h.fT,z=c&&c.fk?1:0;n.leg=z?lg:0;for(let i=0;i<2-z;i++){const o=i?18:12,F=T[i];F.x=lerp(F.x,V[o],lg);F.z=lerp(F.z,V[o+2]-.0,lg);F.y=lerp(F.y??.104,V[o+1],lg);F.p=lerp(F.p||0,V[o+3],lg);F.yaw=lerp(F.yaw,V[o+4],lg)}
    if(c&&h.loco.ok&&h.loco.mode==='plant')while(n.cn<c.ft.length&&n.ct>=c.ft[n.cn][1]){const q=c.ft[n.cn++];if(!h.loco.f[q[0]].st)h.loco.step(q[0],q[2],.07)}}
  if(up){for(let j=1;j<5;j++)P.q[j].multiply(P2.q[j])}else for(let j=1;j<5;j++)P.q[j].slerp(P2.q[j],w)}
const cp=(P,k,w)=>{P.q[k.sh].slerp(P2.q[k.sh],w);P.q[k.u].slerp(P2.q[k.u],w);P.q[k.f].slerp(P2.q[k.f],w);P.q[k.h].slerp(P2.q[k.h],w)};
export function npcArms(h,P,dt,s,wm){const n=h.npc,K=kit(),I=K.I,c=n.c,p=n.pg,w=n.cw,t=h.t,fr=1-max(h.dw,h.sw||h.atkD?1:0,h.drT>=0||h.shT>=0||h.rhM?1:0);
  if(n.gk>.01&&(!w||(c?c.up:PROG[p].up)))armsOn(h,P,t,dt,wm,n.rest*(p?0:1),n.qt,n.grd,fr);
  if(w>.01){if(n.lh){cp(P,I.L,w);P.c[0]=lerp(P.c[0],P2.c[0],w)}if(n.rh&&(c||fr>.02)){const q=c?w:w*fr;cp(P,I.R,q);P.c[1]=lerp(P.c[1],P2.c[1],q)}
    if(n.pg==='point'&&n.ix>.01)P.c[3]=max(P.c[3],n.ix)}
  if(n.leg>.01){const k=I.R,l=n.leg*(c?smooth(.10,.50,n.ct)*(1-smooth(c.H+.12,c.H+.38,n.ct)):0);if(l>.01)for(let j=k.th;j<=k.to;j++)P.q[j].slerp(P2.q[j],l)}
  // size of the trunk and head: one plain scale each. A joint somebody cut off keeps his hands away
  const B=h.bones;const want=n.top;if(n.top!==1&&(B[1].scale.x===1||B[1].scale.x===n.ts)){n.ts=dt>0&&n.ts?damp(n.ts,want,9,dt):want;if(abs(n.ts-want)<.001)n.ts=want;B[1].scale.setScalar(n.ts);n.ts=B[1].scale.x}if(n.hd!==1&&B[4].scale.x===1)B[4].scale.setScalar(n.hd);
  if(n.kn)n.kn.visible=!!h.inHand&&h.dw>.3&&h.dead<=0;
  if(h.dist<20||dt<=0)face(h,P,dt,s)}
// ---------------------------------------------------------------- faces: [brow up, frown, smile (- = corners down), cheeks and lids, jaw]
function face(h,P,dt,s){const n=h.npc;if(h.cast&&!h.cast.boss)return;const f=n.fc,a=n.a.face,x=h.mat.userData.u?.uEx?.value,m=h.foe,c=n.c;let b=a[0],y=a[1],z=a[2],l=a[3],j=a[4];const u=n.wu||0;
  if(h.ht<.55){const k=1-smooth(.25,.55,h.ht);b=lerp(b,-.2,k);y=lerp(y,1.1,k);z=lerp(z,-.8,k);l=lerp(l,.80,k);j=max(j,.55*k)}
  else if(c&&!c.up){if(n.cr_){const k=1-smooth(c.H+.05,c.H+.40,n.ct),e=smooth(c.H+.25,c.H+.5,n.ct);b=lerp(b,-.4,k);y=lerp(y,1.2,k);z=lerp(z,.7,k);l=lerp(l,.35,k);j=max(n.j||0,lerp(.12,.30,e))}else{const k=smooth(.08,.4,u);b=lerp(b,-.3,k);y=lerp(y,1.2,k);z=lerp(z,-.7,k);l=lerp(l,.25,k);j=max(j,n.j||0)}}
  else if(c){j=max(j,n.j||0);if(c.roar){y=1;z=-.8;b=-.3}else{b=max(b,.5)}}
  else if(m&&m.mad){y=max(y,.7);b=min(b,.0);z=min(z,-.15);if(h.aim>.4){l=.35;j=0;z=-.1}}
  else if(n.pg){const p=n.pg;j=max(j,n.j||0);l=max(l,n.el||0);if(p==='cheer'){b=.8;y=0;z=1}else if(p==='gasp'){b=1.1;y=.3;z=-.6}else if(PROG[p].g){b=.6;y=0;z=max(z,.6)}}
  else if(h.npB==='cower'||h.npB==='panic'){b=1;y=.6;z=-.9;l=.5}
  if(n.qt>.4&&m){b=.3;y=.6;l=.35}
  const T=FT_;T[0]=b;T[1]=y;T[2]=z;T[3]=l;T[4]=j;for(let i=0;i<5;i++)f[i]=dt>0?damp(f[i],T[i],i===4?20:15,dt):T[i];if(x){x.x=f[0]*1.7;x.y=f[1]*1.9;x.z=f[2]*1.6;x.w=max(0,f[2])*.6+f[3]*.9}
  P.c[4]=P.c[4]>f[4]?min(P.c[4],.72):min(f[4],.72);P.c[5]=max(P.c[5]||0,f[3]*.62)}
