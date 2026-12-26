// Going low. Down, still, about and up again: hips, trunk and arms each on their own spring, so the weight drops first, the back folds after it and the hands settle last.
// The feet are left to the walking machine (human_move.js): here they only get another stride, flat to the ground, heel first and rolled over the ball.
// Everything is in the figure's own space: feet at y 0, +Z ahead, +X his left. Numbers in metres and radians.
import * as THREE from 'three';
import { clamp, sat, lerp, smooth, damp } from './util.js';
import { kit } from './human_clips.js';
const PI=Math.PI,TAU=PI*2,sin=Math.sin,cos=Math.cos,abs=Math.abs,Q4=THREE.Quaternion,V3=THREE.Vector3;
const _q=new Q4(),_q2=new Q4(),_e=new THREE.Euler(),_p=new V3(),_o=new V3(),_x=new V3(),_y=new V3(),_hq=new Q4();
/** how he keeps low with what he carries. lead: the foot in front (1 left, -1 right)  y extra drop  p,s hips and back pitch(+)  c chest turned to his left(+)  f free left hand while he stands */
const F0={lead:1,y:0,p:0,s:0,c:.04},FAM={
 none:F0,light:{lead:1,y:0,p:0,s:0,c:.12},dagger:{lead:1,y:-.012,p:.03,s:.05,c:.16},two:{lead:1,y:.012,p:-.02,s:-.05,c:-.10},pistol:{lead:1,y:.005,p:-.02,s:-.04,c:.10},long:{lead:1,y:.010,p:-.04,s:-.06,c:-.14},thrown:{lead:1,y:0,p:0,s:-.02,c:.08},staff:{lead:1,y:.02,p:-.04,s:-.06,c:-.04},doll:{lead:1,y:0,p:-.02,s:-.06,c:.05}},
 OF={dagger:'dagger',shortsword:'light',cutlass:'light',sabre:'light',rapier:'light',cudgel:'light',axe:'two',greatsword:'two',flintlock:'pistol',duelling:'pistol',rifle:'long',blunderbuss:'long',volley:'long',harpoon:'long',mortar:'long',grenade:'thrown',smoke:'thrown',bottle:'thrown',bait:'thrown',grapple:'thrown',trident:'staff',jelly:'staff',doll:'doll',conch:'doll',eye:'doll',lantern:'doll'};
/** what he does with his weapon while low */
export const lowFam=h=>h.inHand||h.dw>.3?FAM[OF[h.arm?h.arm.id:'cutlass']||'light']||FAM.light:FAM.none;
const fresh=()=>({a:0,va:0,b:0,vb:0,d:0,vd:0,y:0,vy:0,p:0,s:0,c:0,L:1,lk:0,lt:1.2,lg:0,lv:0,dn:0,hy:0,ty:0});
const spr=(o,k,v,to,w,z,dt)=>{const a=(to-o[k])*w*w-2*z*w*o[v];o[v]+=a*dt;o[k]+=o[v]*dt};
/** once a frame, before the body is posed: how far down he is, 0..1. The hips go like a weight that is let go and caught again, up they are pushed */
export function crouchStep(h,on,dt){const C=h.crS||(h.crS=fresh());if(dt<=0)return C.a=C.b=C.d=on;const n=dt>.012?2:1,q=dt/n;for(let i=0;i<n;i++){spr(C,'a','va',on,on?17:12.5,on?.74:.92,q);spr(C,'b','vb',C.a,on?19:22,on?.80:.92,q);spr(C,'d','vd',C.b,on?17:20,.78,q)}
  if(!on&&C.a<.002&&abs(C.va)<.02){C.a=C.b=C.d=C.va=C.vb=C.vd=0}return clamp(C.a,0,1)}
/** strides low down: shorter, longer on the ground, the foot close over it, the heel first. Called after the common gait was looked up */
export function crouchGait(h,g,v){const k=smooth(0,1,h.nw.crouch);if(k<=0)return;const s=abs(h.loco.dx),u=smooth(.3,2.1,v),l=(a,b)=>lerp(a,b,k);
  g.L=l(g.L,lerp(.52,1.34,u)+.38*Math.max(0,v-2.1));g.D=l(g.D,lerp(.70,.585,u));g.f0=l(g.f0,.50);g.po=l(g.po,-.10-.17*u);g.pf=l(g.pf,.52+.28*u);g.th=l(g.th,.56);g.yk=l(g.yk,.045+.045*u);g.y2=l(g.y2,.020+.018*u);g.up=l(g.up,.34);g.wb=l(g.wb,.118);
  g.dr=l(g.dr,.02);g.A=l(g.A,.003);g.hy=l(g.hy,.07+.05*u);g.cy=l(g.cy,.05+.05*u);g.rl=l(g.rl,.012);g.sx=l(g.sx,.020);g.ln=l(g.ln,0);g.aA=l(g.aA,.12+.10*u);g.sdK=k*s}
/** sideways low: wide apart, one foot goes by in front of the other */
export function crouchSide(h,g,sdw){const k=smooth(0,1,h.nw.crouch);if(k<=0||sdw<.01)return;g.L*=1+.34*k*sdw;g.wb=lerp(g.wb,.185,k*sdw);g.zs=lerp(g.zs||0,.10*sdw,k);g.D=lerp(g.D,.56,k*sdw)}
/** the low body over whatever P holds. T: where the feet belong when he stands (his space) */
export function crouchBody(h,P,Q,t,dt,s){const C=h.crS,K=kit(),{E,EP,I,W,X,BP,fk,armIK,fist}=K,lo=h.loco,g=lo.g,w=h.wm,F=lowFam(h),bk=h.back,am=sat(h.aim),bl=sat(h.bw),q=TAU*h.ph,sd=h._crs??(h._crs=h.r()*20),hot=s.ready===true?1:0;
  const k0=clamp(C.a,-.04,1.08),k1=clamp(C.b,0,1.06),k2=sat(C.d),D=dt||0;C.dn=k0;
  // eased from one weapon's way to the next
  C.y=damp(C.y,F.y,7,D||1);C.p=damp(C.p,F.p,7,D||1);C.s=damp(C.s,F.s,7,D||1);C.c=damp(C.c,F.c,7,D||1);
  // still: breath, weight from foot to foot, and a look about now and then, the shoulders after the head
  const st=1-w,b=sin(t*1.62+sd),b2=sin(t*1.62+sd-.7),wt=sin(t*.41+sd)*.7+sin(t*.23+sd*2)*.3,sh=st*wt;
  C.lt-=D;if(C.lt<0){const r=h.r();if(C.lg||hot||w>.3){C.lg=0;C.lt=1.6+2.6*r}else{C.lg=(r<.5?-1:1)*(.34+.50*h.r());C.lt=.9+1.1*r}}const calm=(1-am)*(1-bl)*(1-w)*(h.atkD||h.sw?0:1);{const W2=C.lg?9:6.5,a=(C.lg*calm-C.lk)*W2*W2-2*W2*C.lv;C.lv+=a*D;C.lk+=C.lv*D}C.lf=damp(C.lf||0,C.lk,3.2,D||1);
  // the walk: hips level, a slow roll of the shoulders against them
  const c=cos(q-TAU*.02),s1=sin(q),c2=cos(2*(q-TAU*g.D/2)),dx=lo.dx*w,dz=lo.dz*w,up=am*.055+bl*.03,turn=clamp(lo.om,-4,4);
  const dr=.395-.035*w+C.y-up+.030*w*bk,pit=lerp(.40+.07*w-.10*bk+C.p-.12*bl,.10,am*.85),spn=lerp(.44+.05*w-.08*bk+C.s-.10*bl,.16,am*.85),ln=lo.lean,yaw=lo.hyo;
  // struck: it knocks him down on his heels, the back gives, and he is ready again in a quarter of a second
  const j=h.ht<.6?Math.exp(-h.ht*8)*sat(h.ht*36):0;
  Q.id();const hx=.022*sh+g.sx*s1*w+.03*lo.bank,hy=-dr-.0045*b*st-.085*j,hz=-.105+.022*w+.045*am+ln*.10+.008*st*sin(t*.31+sd)-.09*j;Q.h.set(hx,hy,hz);
  const roll=.012*s1*w-.018*sh-lo.bank*.6,tw=(g.cy*c*w+C.c*(1-.55*w)*(1-am))+.05*sh+C.lf*.16-turn*.02;
  E(Q,0,pit+ln*.35-.12*j,yaw-g.hy*c*w-.06*sh-C.c*.35*st,roll);
  E(Q,1,-.16*j+spn*.46+ln*.3+.010*b*st,tw*.42-yaw*.45,-roll*.7+.012*sh);E(Q,2,spn*.54+ln*.2+.014*b2*st+.008*sin(t*2.3)*w,tw*.58-yaw*.45+C.lf*.10,-roll*.5+.02*sh);
  // hips, back, head: each its own share
  P.h.lerp(Q.h,sat(k0));if(k0>1||k0<0)P.h.y-=dr*(k0>1?k0-1:k0);const kf=smooth(0,1,k1);for(let i=0;i<3;i++)P.q[i].slerp(Q.q[i],kf);if(k1>1)EP(P,2,(k1-1)*.6,0,0);
  // the head stays level and lags behind the back while that moves; it looks where he looks, the small looks come on top
  fk(P,0,3);{const dip=clamp(C.vb,-6,6)*.012;_q.setFromEuler(_e.set(.045-.02*b2*st+dip+.10*bl,C.lk+yaw*.25+clamp(lo.om*.05,-.3,.3),-.10*C.lk-lo.bank*.3,'YXZ'));_q2.copy(W[2]).invert().multiply(_q);Q.q[3].identity().slerp(_q2,.46);Q.q[4].copy(Q.q[3]).invert().multiply(_q2);const m=smooth(0,1,sat(k1));P.q[3].slerp(Q.q[3],m);P.q[4].slerp(Q.q[4],m)}
  // arms with nothing in them: low and ready before the knees, swinging a little against the legs, the fingers near the ground when he is still
  fk(P,0,5);const ka=smooth(0,1,k2);if(ka>.002)for(const i of[0,1]){const x=i?-1:1,k=i?I.R:I.L,cc=cos(q+(i?PI:0)-TAU*.09),n=sin(t*.83+i*2.1+sd)*.5+sin(t*1.27+i)*.5;E(Q,k.sh,0,x*.06,x*.05);E(Q,k.u,0,0,x*.12);E(Q,k.f,-.5,0,0);E(Q,k.h,0,0,0);for(const j of[k.sh,k.u,k.f,k.h])P.q[j].slerp(Q.q[j],ka);
    const up_=.10*dz*0+.03*n*st;_p.set(x*(.345+.02*abs(dx))+.05*lo.dx*w,.585+up_+.035*Math.max(0,-cc)*w+(i?-.02:.02)*st,.235+(i?-.02:.05)*st-(.105+.02*h.v)*cc*w+.03*w);/* the arm hangs beside him, never on the hip or the knee */_o.set(x*.42,-.20,-.95);_x.set(x*.04,-.84,.54);_y.set(-x*.96,-.02,.10);K.basisQ(_hq,_x,_y).multiply(K.GRIP[i?'R':'L'].qi);armIK(P,i?'R':'L',_p,_o,_hq,ka,.30+.06*n);fist(P,i?'R':'L',lerp(P.c[i?1:0]||.3,.30+.05*n,ka))}
  // the places of his feet
  const T=h.fT,ld=F.lead,cr=smooth(0,1,sat(k0));for(let i=0;i<2;i++){const x=i?-1:1,fr=x===ld,p=fr?0:.62;T[i].x=lerp(T[i].x,x*(fr?.150:.150),cr);T[i].z=lerp(T[i].z,fr?.150:-.215,cr);T[i].yaw=lerp(T[i].yaw,fr?x*.20:x*.46,cr);T[i].p=lerp(T[i].p||0,p,cr);T[i].y=lerp(T[i].y??.104,.104+(p?.089*sin(p)-.074*(1-cos(p)):0),cr)}}
/** a blow, a parry or a hit while he is low: the whole of it a hand lower, knees bent, the back a little forward */
export function crouchBlow(h,P){const C=h.crS;if(!C||C.a<.003)return;const k=sat(C.a);P.h.y-=.205*k;P.h.z-=.02*k}
