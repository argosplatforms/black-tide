// A pistol in the off hand, as a layer over whatever the legs and the sword arm are doing: out of the sash, one shot, back again. Nothing below the ribs is touched, so it goes with standing, running, jumping and the recovery of a blow.
import * as THREE from 'three';
import { clamp, sat, lerp, smooth } from './util.js';
import { kit } from './human_clips.js';
import { ARM_GRIPS } from './arms.js';
import { armTo } from './human_holds.js';
const V3=THREE.Vector3,Q4=THREE.Quaternion,sin=Math.sin,cos=Math.cos;
/** seconds: out of the sash, at the shoulder, shot, recoil gone (12 frames), hand back at the sash, end */
export const WEAVE={out:.05,aim:.15,hit:.17,kick:.20,back:.48,dur:.62};
const _d=new V3(),_u=new V3(),_e=new V3(),_b=new V3(),_t=new V3(),_n=new V3(),_q=new Q4(),_eu=new THREE.Euler(),SASH=new V3(.105,1.055,.215),POLE=new V3();
/** a: a pistol from makeArm(). The caller fires at .hit and may start the next blow from .free on */
export function weaveStart(h,a){if(!a||!ARM_GRIPS[a.id]?.barrel||h.down||h.drv)return null;if(h.wv)weaveEnd(h);if(h.sw||h.atkD){h.sw=null;h.atk=-1;h.atkD=null}h.wv={a,t:0,on:false,m:{}};h.inr.kick(30);return{...WEAVE,free:WEAVE.hit+.10}}
export function weaveEnd(h){const w=h.wv;if(!w)return;h.wv=null;const b=h.bones[kit().I.L.h];if(w.a.group.parent===b){w.a.group.removeFromParent();w.a.group.visible=false}h.inr.kick(24)}
export function weaveMuzzle(h,o){const w=h.wv;if(!w||!w.on)return null;w.a.group.updateWorldMatrix(true,false);return o.copy(w.a.muzzle).applyMatrix4(w.a.group.matrixWorld)}
/** barrel direction D and sight side U -> the turn of the left hand */
const handQ=(id,D,U,o)=>{const K=kit(),c=ARM_GRIPS[id].barrel[0],q=ARM_GRIPS[id].barrel[1];_u.copy(U).addScaledVector(D,-U.dot(D)).normalize();_e.copy(D).multiplyScalar(c).addScaledVector(_u,-q);_b.copy(D).multiplyScalar(q).addScaledVector(_u,c);return K.basisQ(o,_e,_b).multiply(K.GRIP.L.qi)};
/** after the arms, before the blending. s: lookYaw / lookPitch as in update() */
export function weaveStep(h,P,dt,s){const w=h.wv;if(!w)return;w.t+=dt;const t=w.t,K=kit(),{W,X,I,EP,fk,GRIP}=K,L=I.L;if(t>=WEAVE.dur||h.down){weaveEnd(h);return}
  if(!w.on&&t>=WEAVE.out){w.on=true;h.hold('L',w.a.group);w.a.group.visible=true}
  const up=smooth(.045,.145,t)*(1-smooth(.33,.46,t)),T=t-WEAVE.hit,k=T<0?0:T<.034?T/.034:Math.exp(-(T-.034)*17)*(1-smooth(.12,WEAVE.kick,T)),tw=smooth(0,.12,t)*(1-smooth(.36,.58,t)),yw=clamp(s.lookYaw||0,-.7,.7),pt=clamp(s.lookPitch||0,-.6,.6);
  // left shoulder forward, thrown back by the shot; the eyes stay on the sights
  const y=(-.40+yw*.5)*tw+.30*k;EP(P,1,-.03*k,y*.42,0);EP(P,2,.02*tw-.07*k,y*.58,-.05*k);EP(P,3,0,-y*.45,0);EP(P,4,.03*tw,-y*.42,-.07*tw);fk(P,0,5);EP(P,L.sh,0,0,.05*up);fk(P,L.sh,L.sh+1);fk(P,L.u,L.u+1);
  _d.set(sin(yw)*cos(pt),sin(pt),cos(yw)*cos(pt));_t.copy(X[L.u]).addScaledVector(_d,.500-.085*k);_t.x-=.055;_t.y+=.030+.075*k;
  _n.copy(SASH).sub(K.BP[1]).applyQuaternion(W[1]).add(X[1]);const arc=sin(Math.PI*up);_t.lerpVectors(_n,_t,up);_t.z+=.05*arc;_t.x+=.045*arc;
  _d.y=lerp(-.85,_d.y+1.0*k*.75,up);_d.x=lerp(-.30,_d.x,up);_d.z=lerp(.42,_d.z,up);_d.normalize();_u.set(lerp(.25,.10,up),lerp(.45,1,up),lerp(.85,0,up)+k*-.8);const U=_n.copy(_u);handQ(w.a.id,_d,U,_q);
  const fw=smooth(0,.05,t)*(1-smooth(.50,WEAVE.dur,t));armTo(P,'L',_t,_q,fw,1,POLE.set(.85,-.55,-.25),w.m,dt);P.c[2]=Math.max(P.c[2],t<WEAVE.hit-.03?.9:0)}
