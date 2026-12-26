// The spyglass, as a layer over whatever the legs are doing: out of the belt, drawn open with both hands, up to the right eye. Aboard at a wheel or a gun the left hand stays where it is.
// Nothing below the hips is touched, so he can stand, walk, crouch or steer with it.
import * as THREE from 'three';
import { clamp, sat, lerp, smooth } from './util.js';
import { kit } from './human_clips.js';
import { armTo } from './human_holds.js';
import { prop } from './human_props.js';
import { HO, EYE } from './human_tex.js';
const V3=THREE.Vector3,Q4=THREE.Quaternion,sin=Math.sin,cos=Math.cos,PI=Math.PI;
/** seconds up and down */
export const GLASS={up:.62,down:.46};
const D=new V3(),U=new V3(),Y=new V3(),R=new V3(),T=new V3(),TL=new V3(),A=new V3(),B=new V3(),E_=new V3(),qR=new Q4(),qL=new Q4(),q0=new Q4(),PR=new V3(-.80,-.62,-.12),PL=new V3(.72,-.72,-.05);
const BELT=new V3(-.150,1.035,.165),OPEN=new V3(-.045,1.300,.330);
const handQ=(s,rod,edge,o)=>{const K=kit();return K.basisQ(o,edge,rod).multiply(K.GRIP[s].qi)};
function build(h){const g=new THREE.Group();g.name='prop:glass';const e=prop('glassEye'),m=prop('glassMid'),b=prop('glassMain');g.add(e,m,b);return{g,e,m,b}}
/** 0 in the belt .. 1 at his eye */
export const glassK=h=>h.glz?h.glz.k:0;
export function glassSet(h,on,two=true){const g=h.glz;if(on&&!g){if(h.down||h.drv)return;h.glz={k:0,on:true,two,tw:two?1:0,m:{},ml:{},p:h.glP||(h.glP=build(h)),out:false};h.inr?.kick(26);return}if(g){g.on=!!on;g.two=two}}
export function glassEnd(h){const g=h.glz;if(!g)return;h.glz=null;g.p.g.removeFromParent();h.inr?.kick(22)}
/** after the arms, before the blending. s: lookYaw / lookPitch as in update() */
export function glassStep(h,P,dt,s){const g=h.glz;if(!g)return;const K=kit(),{W,X,I,EP,fk}=K;
  /* one hand, one thing at a time: first the weapon goes home */if(g.on&&g.k<=0&&(h.inHand||h.ds&&h.ds.s>=0&&h.ds.s<2.99)&&(g.w=(g.w||0)+dt)<.8)return;
  g.k=clamp(g.k+(g.on?dt/GLASS.up:-dt/GLASS.down),0,1);if(!g.on&&g.k<=0||h.down){glassEnd(h);return}
  const k=g.k,b=g.t=(g.t||0)+dt,reach=smooth(0,.20,k),lift=smooth(.22,.50,k),open=smooth(.42,.68,k),eye=smooth(.60,.98,k),still=1-.75*eye;g.tw+=((g.two?1:0)-g.tw)*(1-Math.exp(-9*dt));
  if(!g.out&&k>.19&&g.on||!g.out&&k>.19){g.out=true;h.hold('R',g.p.g);g.p.g.visible=true}if(g.out&&k<.16){g.out=false;g.p.g.visible=false;g.p.g.removeFromParent()}
  g.p.m.position.y=-.085*open;g.p.b.position.y=-.185*open;
  const yw=clamp(s.lookYaw||0,-.9,.9),pt=clamp(s.lookPitch||0,-.8,.8),br=sin(b*1.5)*.004+sin(b*.63)*.003;
  // chest up and a little open, weight back, chin steady on the glass; the breath is held almost still while he looks
  EP(P,1,-.02*lift,yw*.16*lift,0);EP(P,2,-.035*lift+br*still,yw*.20*lift,-.02*eye);EP(P,3,.03*eye,yw*.10*eye,0);EP(P,4,.02*eye,yw*.06*eye,.055*eye);fk(P,0,5);EP(P,I.R.sh,0,0,-.05*eye);fk(P,I.R.sh,I.R.sh+1);fk(P,I.R.u,I.R.u+1);EP(P,I.L.sh,0,0,.05*eye*g.tw);fk(P,I.L.sh,I.L.sh+1);fk(P,I.L.u,I.L.u+1);
  D.set(sin(yw)*cos(pt),sin(pt),cos(yw)*cos(pt));
  // the right hand: belt, chest, eye. T is the middle of the fist
  A.copy(BELT).sub(K.BP[0]).applyQuaternion(W[0]).add(X[0]);B.copy(OPEN).sub(K.BP[2]).applyQuaternion(W[2]).add(X[2]);E_.set(-EYE[0]-.002,HO[1]+EYE[1]+.001,HO[2]+EYE[2]+.016).sub(K.BP[4]).applyQuaternion(W[4]).add(X[4]).addScaledVector(D,.112);
  T.lerpVectors(A,B,lift);T.z+=.045*sin(PI*lift);T.x-=.030*sin(PI*lift);TL.lerpVectors(T,E_,eye);T.copy(TL);T.y+=.02*sin(PI*eye);T.y+=br*(1-eye);
  // the tube: +Y is the eyepiece. Upright in the belt, across the chest while it opens, along the view at the eye
  Y.set(lerp(-.10,-.52,lift),lerp(.98,.10,lift),lerp(.12,-.85,lift)).normalize();U.set(0,1,0);R.copy(D).negate();Y.lerp(R,eye).normalize();
  const eg=U.set(lerp(.10,.20,eye),lerp(.30,.94,Math.max(lift*.8,eye)),lerp(.94,.10,lift)).normalize();handQ('R',Y,eg,qR);
  armTo(P,'R',T,qR,reach*(g.on?1:smooth(0,.12,k)),1,PR,g.m,dt);
  // the left hand meets it, draws it open and carries the front end
  const wl=smooth(.20,.42,k)*g.tw;if(wl>.003){TL.copy(T).addScaledVector(Y,-(.075+.185*open));TL.y-=.004;eg.set(lerp(-.30,-.35,eye),.90,lerp(.10,.05,eye)).normalize();handQ('L',Y,eg,qL);armTo(P,'L',TL,qL,wl,1,PL,g.ml,dt)}
  P.c[3]*=1-reach;P.c[2]*=1-wl}
