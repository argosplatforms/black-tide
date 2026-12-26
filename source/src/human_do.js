// Small doings over whatever the legs are at: a swig from the flask, a coin into the well, a hand out for what lies there, a tip of the hat, an order shouted from the wheel.
// One arm (or both), the back and the head; hands go to real places. Everything is a function of the time, so it can be cut short at any frame: the blending layer carries him over.
import * as THREE from 'three';
import { clamp, sat, lerp, smooth } from './util.js';
import { kit } from './human_clips.js';
import { armTo } from './human_holds.js';
import { prop } from './human_props.js';
import { Kit, lathe, tor, ball, TM, tube } from './arms.js';
const V3=THREE.Vector3,Q4=THREE.Quaternion,PI=Math.PI,sin=Math.sin;
/* a track: [[t, x,y,z,  ex,ey,ez (where the knuckles point), bx,by,bz (thumb side), curl]..], written for the right hand. Monotone between the keys, flat at both ends */
const O=new Float32Array(10);
const at=(K,t)=>{const n=K.length;if(t<=K[0][0]){for(let j=0;j<10;j++)O[j]=K[0][j+1];return O}if(t>=K[n-1][0]){for(let j=0;j<10;j++)O[j]=K[n-1][j+1];return O}let i=0;while(t>=K[i+1][0])i++;const a=K[i?i-1:0],b=K[i],c=K[i+1],d=K[i+2<n?i+2:n-1],D=c[0]-b[0],u=(t-b[0])/D,D0=b[0]-a[0]||1,D2=d[0]-c[0]||1,u2=u*u,u3=u2*u;
  for(let j=1;j<11;j++){const s0=(b[j]-a[j])/D0,s1=(c[j]-b[j])/D,s2=(d[j]-c[j])/D2,m1=i&&s0*s1>0?2*s0*s1/(s0+s1):0,m2=i+2<n&&s1*s2>0?2*s1*s2/(s1+s2):0;O[j-1]=(2*u3-3*u2+1)*b[j]+(u3-2*u2+u)*D*m1+(3*u2-2*u3)*c[j]+(u3-u2)*D*m2}return O};
const k1=(K,t)=>{for(let i=0;i<K.length-1;i++)if(t<K[i+1][0]){const a=K[i],b=K[i+1];return lerp(a[1],b[1],smooth(0,1,sat((t-a[0])/(b[0]-a[0]))))}return K[K.length-1][1]};
/* places on the body, bind pose, metres: x is negative on the right */
const BELT=[-.238,.985,.035],PURSE=[-.150,.985,.165];
/** f: 'c' the track hangs on the chest, 'h' on the head between .h[0] and .h[1]. b(t,h)->[pitch,yaw,head pitch,head yaw,low] what the back, the head and the knees do. show: when the prop is in the hand */
export const DOES={
 /* the flask from the back of the belt: out, thumb off the cork, head back, three gulps, breath, away */
 drink:{dur:1.86,prop:'flask',show:[.17,1.62],K:[[.0,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .35],[.16,...BELT, .25,-.35,.90, .05,.93,.35, .80],[.34,-.27,1.14,.19, .62,-.10,.78, -.05,1,.10, .85],[.58,-.032,1.530,.240, .66,.10,.74, .14,.70,-.70, .85],[1.10,-.030,1.572,.266, .66,.16,.73, .18,.28,-.94, .85],[1.30,-.17,1.30,.27, .62,-.05,.78, -.02,1,.05, .85],[1.60,...BELT, .25,-.35,.90, .05,.93,.35, .80],[1.86,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .35]],
  h:[.46,.62,1.10,1.22],b:t=>{const u=smooth(.40,.62,t)*(1-smooth(1.08,1.28,t)),g=u*sin(sat((t-.62)/.48)*PI*3);return[-.10*u,.05*u,-.40*u+.025*g,0,0]},gulp:[.62,.78,.94]},
 /* the mug from the counter in front of him */
 mug:{dur:2.30,prop:'mug',show:[.26,2.02],K:[[.0,-.27,.92,.06, .05,-.93,.30, .25,.28,.92, .30],[.28,-.150,1.135,.470, .62,-.05,.78, -.02,1,.05, .75],[.44,-.150,1.170,.440, .62,-.05,.78, -.02,1,.05, .85],[.78,-.045,1.556,.225, .66,.08,.75, .06,.90,-.43, .85],[1.42,-.040,1.572,.228, .66,.16,.73, .28,.50,-.82, .85],[1.74,-.150,1.190,.430, .62,-.05,.78, -.02,1,.05, .85],[1.96,-.150,1.135,.470, .62,-.05,.78, -.02,1,.05, .75],[2.30,-.27,.92,.06, .05,-.93,.30, .25,.28,.92, .30]],
  h:[.66,.82,1.42,1.60],b:t=>{const u=smooth(.60,.86,t)*(1-smooth(1.40,1.64,t)),r=smooth(.02,.26,t)*(1-smooth(.36,.60,t))+smooth(1.60,1.94,t)*(1-smooth(2.0,2.28,t));return[.13*r-.11*u,.10*r,.16*r-.40*u+.02*u*sin(t*19),0,.10*r]},gulp:[.86,1.04,1.22]},
 /* a coin: out of the purse, a look at it, and an easy toss */
 coin:{dur:1.30,prop:'coin',show:[.20,.66],K:[[.0,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30],[.18,...PURSE, .60,-.75,.25, .55,.40,-.70, .60],[.38,-.20,1.16,.27, .30,.10,.95, -.70,.62,.10, .55],[.54,-.29,1.00,-.02, .15,-.55,.80, -.45,.65,.55, .60],[.68,-.21,1.33,.46, .05,.42,.90, -.60,.72,-.30, .22],[.84,-.20,1.36,.44, .05,.35,.93, -.60,.72,-.30, .12],[1.30,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30]],
  b:t=>{const l=smooth(.10,.30,t)*(1-smooth(.44,.60,t)),w=smooth(.40,.54,t)*(1-smooth(.56,.70,t)),f=smooth(.58,.72,t)*(1-smooth(.86,1.28,t));return[.05*w+.09*f,-.16*w+.12*f,.26*l+.20*f,-.10*l,.06*w]},off:.66},
 /* down with the back and the knees, take it, home to the coat. o.p = the thing, in his own space */
 take:{dur:.98,K:[[.0,-.27,.90,.04, .05,-.93,.30, .25,.28,.92, .25],[.14,-.24,.86,.24, .15,-.70,.70, .9,.2,.2, .10],[.34,-.10,.10,.55, .10,-.93,.35, .95,.10,-.2, .10],[.42,-.10,.10,.55, .10,-.93,.35, .95,.10,-.2, .80],[.70,-.115,1.10,.205, .85,-.20,-.35, -.10,.95,-.20, .75],[.80,-.115,1.10,.200, .85,-.20,-.35, -.10,.95,-.20, .55],[.98,-.27,.90,.04, .05,-.93,.30, .25,.28,.92, .28]],
  p:[.20,.34,.42,.62],b:(t,h,o)=>{const u=smooth(.02,.32,t)*(1-smooth(.44,.80,t)),y=o.p?sat((1.10-o.p.y)/.95):.9;return[.80*u*y,.24*u,.10*u+.10*y*u,-.05*u,u*y]}},
 /* two fingers into another man's pocket: slowly in, quickly out */
 pocket:{dur:1.15,K:[[.0,-.27,.92,.10, .05,-.93,.30, .25,.28,.92, .30],[.34,-.12,.92,.46, .30,-.10,.95, .80,.50,-.2, .12],[.52,-.08,.90,.60, .30,-.45,.84, .80,.45,-.3, .10],[.62,-.08,.86,.61, .30,-.60,.74, .80,.40,-.3, .55],[.80,-.17,1.02,.26, .70,-.40,.40, .50,.60,-.5, .65],[.92,...PURSE, .60,-.75,.25, .55,.40,-.70, .55],[1.15,-.27,.92,.06, .05,-.93,.30, .25,.28,.92, .30]],
  b:t=>{const u=smooth(.05,.45,t)*(1-smooth(.62,.90,t));return[.14*u,.24*u,-.10*u,-.16*u+.30*smooth(.70,.86,t)*(1-smooth(.98,1.14,t)),0]}},
 /* out with the open hand, palm up: here you are */
 give:{dur:1.10,K:[[.0,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30],[.16,...PURSE, .60,-.75,.25, .55,.40,-.70, .60],[.44,-.14,1.14,.50, .10,.05,.99, -.90,.35,.05, .22],[.70,-.14,1.13,.50, .10,.0,.99, -.90,.35,.05, .10],[1.10,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30]],b:t=>{const u=smooth(.16,.46,t)*(1-smooth(.68,1.08,t));return[.08*u,.12*u,.10*u,0,0]}},
 /* thumb and finger to the brim, a nod, and down */
 greet:{dur:1.12,K:[[.0,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30],[.18,-.34,1.24,.24, .20,.45,.85, .75,.55,-.3, .30],[.34,-.150,1.742,.185, .80,.30,.30, -.10,.30,-.90, .34],[.58,-.146,1.735,.195, .80,.30,.30, -.10,.30,-.90, .40],[.80,-.36,1.33,.28, .35,.40,.84, .75,.50,-.3, .18],[1.12,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30]],h:[.22,.34,.58,.72],
  b:t=>{const n=smooth(.30,.50,t)*(1-smooth(.62,.90,t));return[.07*n,.05*n,.24*n,0,.04*n]}},
 /* an order: arm up and out ahead, held, and let fall */
 order:{dur:1.25,K:[[.0,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30],[.17,-.42,1.36,.06, .0,.35,.94, .85,.10,-.3, .45],[.36,-.35,1.85,.28, .05,.80,.60, .92,-.05,-.1, .62],[.76,-.345,1.84,.29, .05,.78,.62, .92,-.05,-.1, .60],[.98,-.42,1.40,.10, .0,.15,.98, .85,.10,-.3, .40],[1.25,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30]],pt:1,
  b:t=>{const u=smooth(.12,.36,t)*(1-smooth(.76,1.2,t));return[-.08*u,.20*u,-.20*u,-.10*u,0]}},
 /* the linstock to the vent, and away from the thing before it jumps */
 fire:{dur:.95,K:[[.0,-.26,1.12,.42, 0,-.94,.35, .10,.35,.93, .85],[.07,.05,1.00,.50, -.25,-.90,.30, .80,-.22,.55, .85],[.13,.05,1.00,.50, -.25,-.90,.30, .80,-.22,.55, .85],[.34,-.40,1.26,.16, .10,-.85,.50, .0,.80,.60, .85],[.95,-.26,1.12,.42, 0,-.94,.35, .10,.35,.93, .85]],
  b:t=>{const a=smooth(0,.07,t)*(1-smooth(.12,.22,t)),r=smooth(.12,.26,t)*(1-smooth(.36,.92,t));return[.10*a-.26*r,.16*a-.42*r,-.05*a+.16*r,.20*r,.14*r]}},
 /* the hook and its line: back behind the ear, and over */
 heave:{dur:1.0,K:[[.0,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .45],[.20,-.40,1.60,-.20, -.05,.75,-.55, .45,.55,.65, .85],[.30,-.30,1.72,.18, .02,.75,.65, .55,-.55,.62, .80],[.40,-.10,1.42,.58, .15,-.10,.98, .85,-.35,.35, .10],[.58,.06,1.02,.48, .45,-.65,.60, .80,.20,.50, .15],[1.0,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30]],
  b:t=>{const w=smooth(.02,.20,t)*(1-smooth(.22,.36,t)),f=smooth(.24,.42,t)*(1-smooth(.55,.98,t));return[-.16*w+.30*f,-.42*w+.40*f,.05*w-.16*f,0,.05*w+.12*f]},off:.36},
 /* flat hand over the eyes, slowly along the horizon */
 gaze:{dur:3.0,K:[[.0,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30],[.34,-.36,1.36,.20, .60,.55,.58, .10,.05,-1, .15],[.62,-.105,1.676,.200, .93,.20,.30, .12,.05,-.99, .05],[2.45,-.105,1.676,.200, .93,.20,.30, .12,.05,-.99, .05],[3.0,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30]],h:[.42,.62,2.45,2.72],
  b:t=>{const u=smooth(.30,.70,t)*(1-smooth(2.4,2.9,t)),y=u*sin(sat((t-.55)/1.9)*PI*2)*.42;return[-.03*u,y*.35,-.05*u,y*.65,0]}},
 /* the hand on something at breast height, working at it: a key in a lock, a riddle in a stone */
 work:{dur:9,hold:1,K:[[.0,-.27,.90,.02, .05,-.93,.30, .25,.28,.92, .30],[.30,-.12,1.18,.50, .25,-.05,.96, .55,.80,-.1, .60],[9,-.12,1.18,.50, .25,-.05,.96, .55,.80,-.1, .60]],
  b:t=>{const u=smooth(.05,.35,t);return[.13*u,.12*u,.16*u,.04*u*sin(t*1.3),.12*u]},tw:1},
 /* rod and line: back over the shoulder, out, and wait with both hands at it */
 fish:{dur:9,hold:1,prop:'rod',show:[0,9],K:[[.0,-.20,1.02,.24, .25,-.20,.95, .05,.75,.66, .80],[.38,-.25,1.48,.10, .20,.60,.75, .10,.72,-.68, .85],[.60,-.19,1.20,.42, .20,-.30,.93, .02,.62,.78, .85],[.85,-.17,1.05,.34, .25,-.25,.93, .02,.55,.83, .85],[9,-.17,1.05,.34, .25,-.25,.93, .02,.55,.83, .85]],
  b:t=>{const w=smooth(.05,.36,t)*(1-smooth(.42,.62,t)),f=smooth(.46,.62,t)*(1-smooth(.7,1.1,t));return[-.12*w+.10*f,-.22*w+.10*f,.05+.10*f,.05*sin(t*.8),.10]},two:1}
};
/* ---- things in the hand ---- */
const MK={flask:K=>{const G={c:0x274a33,t:7,ro:.16},L={c:0x5a3218,t:10,ro:.6},B={c:0xd9a441,t:1,ro:.3,me:1};K.add(lathe([[0,-.098],[.026,-.098],[.034,-.088],[.0365,-.05],[.0355,.0],[.031,.030],[.016,.056],[.0115,.066],[.0112,.098],[.0135,.100],[.0135,.108],[0,.108]],22),G);K.add(lathe([[.0375,-.070],[.0385,-.066],[.0378,-.010],[.0368,-.006]],22),L);for(const y of[-.070,-.006])K.add(tor(.0372,.0020,5,22),{...B,m:TM([0,y,0],[PI/2,0,0])});K.add(tor(.0125,.0024,5,16),{...B,m:TM([0,.066,0],[PI/2,0,0])})},
 coin:K=>{K.add(lathe([[0,-.0018],[.0125,-.0018],[.0135,0],[.0125,.0018],[0,.0018]],18),{c:0xe0b040,t:1,ro:.25,me:1,m:TM([.030,.030,.0],[0,0,.4])})},
 rod:K=>{K.add(tube([[0,-.34,0],[0,-.1,0],[0,.5,0],[.02,1.3,0],[.08,2.1,0]],t=>.013*(1-t*.82),26,7),{c:0x8a5a2c,t:2,ro:.5});for(const y of[-.06,.14])K.add(tube([[0,y,0],[0,y+.07,0]],.0150,4,9),{c:0x4a2c1a,t:10,ro:.7});K.add(tube([[.08,2.1,0],[.5,1.7,0],[1.15,.55,0],[1.6,-.9,0]],.0011,22,3),{c:0xe8e0cc,t:6,ro:.9})}};
const mk=n=>{let g=PG[n];if(g)return new THREE.Mesh(g.geometry,g.material);if(!MK[n])return PG[n]=prop(n);const K=new Kit();MK[n](K);const m=prop('mug');return PG[n]=new THREE.Mesh(K.geo(),m.material)},PG={};
/** start one. o: {p: Vector3 in his own space, left: use the left hand} -> {dur, off, gulp} or null when he has no hand for it */
export function doStart(h,n,o={}){const D=DOES[n];if(!D||h.down||h.drv||h.dead>0||h.lostW)return null;if(h.dg)doEnd(h);h.dg={n,D,t:0,o,L:o.left??h.inHand,m:{},m2:{}};h.inr.kick(16);return{dur:D.dur,off:D.off||0,gulp:D.gulp||null}}
export function doEnd(h){const g=h.dg;if(!g)return;h.dg=null;g.pr?.removeFromParent();h.inr.kick(15)}
/** how far down he has to go for it, 0..1: read by the standing legs */
export const doLow=h=>{const g=h.dg;return g?g.D.b(g.t,h,g.o)[4]*(1-h.wm):0};
const _t=new V3(),_e=new V3(),_b=new V3(),_q=new Q4(),_n=new V3(),_h=new V3(),POLE=new V3();
/** after the arms, before the blending */
export function doStep(h,P,dt,s){const g=h.dg;if(!g)return;const D=g.D;g.t+=dt;const t=D.hold?Math.min(g.t,D.dur-.01):g.t;if(t>=D.dur||h.down||h.inW>.3||h.sw||h.atkD||h.ac&&!h.ac.a.held){doEnd(h);return}
  const K=kit(),{W,X,I,EP,fk,BP,GRIP}=K,sd=g.L?'L':'R',k=g.L?1:-1,M=-k,B=D.b(t,h,g.o);
  EP(P,1,B[0]*.5,B[1]*M*.42,0);EP(P,2,B[0]*.5,B[1]*M*.58,0);EP(P,3,B[2]*.40,B[3]*M*.40-B[1]*M*.4,0);EP(P,4,B[2]*.60,B[3]*M*.60-B[1]*M*.4,0);fk(P,0,5);
  const put=(side,k,sgn,v,w,mem)=>{_t.set(v[0]*sgn,v[1],v[2]);_e.set(v[3]*sgn,v[4],v[5]);_b.set(v[6]*sgn,v[7],v[8]);
    // the chest carries the hand along, the head when he drinks or salutes
    const hw=D.h?smooth(D.h[0],D.h[1],t)*(1-smooth(D.h[2],D.h[3],t)):0;_n.copy(_t).sub(BP[2]).applyQuaternion(W[2]).add(X[2]);if(hw>0){_h.copy(_t).sub(BP[4]).applyQuaternion(W[4]).add(X[4]);_n.lerp(_h,hw)}
    _q.copy(W[2]);if(hw>0)_q.slerp(W[4],hw);_e.applyQuaternion(_q);_b.applyQuaternion(_q);
    if(D.p&&g.o.p){const u=smooth(D.p[0],D.p[1],t)*(1-smooth(D.p[2],D.p[3],t));if(u>0){_h.copy(g.o.p);const S=X[I[side].u];_h.y=Math.max(_h.y,.06);_n.lerp(_h,u)}}
    if(D.tw){const a=.45*sin(g.t*5.2)*smooth(.3,.5,t);_h.set(0,0,1).applyQuaternion(W[2]);_e.applyAxisAngle(_h,a);_b.applyAxisAngle(_h,a)}
    K.basisQ(_q,_e,_b).multiply(GRIP[side].qi);armTo(P,side,_n,_q,w,v[9],POLE.set(k*.75,-.75,-.30),mem,dt)};
  const v=at(D.K,t),w=smooth(0,.10,t)*(D.hold?1:1-smooth(D.dur-.16,D.dur,t));/* the left hand is the right one in a mirror */put(sd,k,M,v,w,g.m);if(D.pt)P.c[g.L?2:3]=Math.max(P.c[g.L?2:3],smooth(.2,.34,t)*(1-smooth(.8,1.0,t)));
  if(D.two){const l=Math.hypot(v[6],v[7],v[8])||1;_v2.set([-v[0]-v[6]/l*-.25,v[1]-v[7]/l*.25,v[2]-v[8]/l*.25,-.10,-.25,.95,-v[6],v[7],v[8],.8]);put(g.L?'R':'L',-k,-M,_v2,smooth(0,.15,t),g.m2)}
  if(D.prop){const on=t>=D.show[0]&&t<D.show[1];if(on&&!g.pr){g.pr=mk(D.prop);g.pr.castShadow=true;h.hold(sd,g.pr)}if(g.pr)g.pr.visible=on}}
const _v2=new Float32Array(10);
/* ---- a weapon that changes its place on him glides there. Draws and sheathings put the hand on the hilt first and jump nowhere; this catches the rest: a chest, a wheel, a prisoner, a spyglass that wants the hands now ---- */
const M=new THREE.Matrix4(),M2=new THREE.Matrix4(),_p=new V3(),_s=new V3(),_q2=new Q4(),_q3=new Q4(),ONE=new V3(1,1,1),TIP=new V3(0,.6,0),_x=new V3(),_y=new V3();
const inGroup=(h,o,out)=>{out.copy(o.matrix);for(let b=o.parent,n=0;b&&b!==h.group;b=b.parent){if(++n>12)return false;M2.compose(b.position,b.quaternion,b.scale);out.premultiply(M2)}return true};
export function wpnBack(h){const j=h.wJ;if(j&&j.o){j.o.matrix.copy(j.M);j.o=null}}
export function wpnEase(h,dt){const o=h.arm?h.arm.group:h.cutl;let j=h.wJ;if(!o||!o.parent||!o.visible||h.lostW||h.dead>0){if(j)j.w=null;return}if(!j)j=h.wJ={M:new THREE.Matrix4(),p:new V3(),q:new Q4(),op:new V3(),oq:new Q4(),k:0,T:1,o:null,w:null,par:null};
  if(!inGroup(h,o,M)){j.w=null;return}M.decompose(_p,_q2,_s);
  if(dt>0&&j.w===o&&j.par!==o.parent){_x.copy(TIP).applyQuaternion(_q2).add(_p);_y.copy(TIP).applyQuaternion(j.q).add(j.p);const d=Math.max(_x.distanceTo(_y),_p.distanceTo(j.p));if(d>.08){j.op.copy(j.p).sub(_p);j.oq.copy(j.q).multiply(_q3.copy(_q2).invert());if(j.oq.w<0)j.oq.set(-j.oq.x,-j.oq.y,-j.oq.z,-j.oq.w);j.k=1e-4;j.T=clamp(.13+.05*d,.13,.24);j.d=d}}
  j.w=o;j.par=o.parent;
  if(j.k>0){j.k+=dt/j.T;if(j.k>=1)j.k=0;else{const u=1-smooth(0,1,j.k);_p.addScaledVector(j.op,u);_p.z+=.16*Math.min(1,j.d)*sin(PI*u);_q3.identity().slerp(j.oq,u);_q2.premultiply(_q3);
    M.compose(o.parent.position,o.parent.quaternion,o.parent.scale);for(let b=o.parent.parent,n=0;b&&b!==h.group&&n<12;b=b.parent,n++){M2.compose(b.position,b.quaternion,b.scale);M.premultiply(M2)}M.invert();j.M.copy(o.matrix);j.o=o;o.matrix.compose(_p,_q2,_s).premultiply(M);o.matrixWorldNeedsUpdate=true}}
  j.p.copy(_p);j.q.copy(_q2)}
