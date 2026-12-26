// Digging. The shovel leads: its point, its lean and its roll are keyed, both fists stay where they hold it, the back and legs do the work.
import * as THREE from 'three';
import { sat, lerp, smooth } from './util.js';
import { NEWP } from './human_clips.js';
import { kf } from './human_act.js';
import { prop } from './human_props.js';
/** one stroke, seconds: the blade is deepest at bite, clear of the ground at lift, the load leaves it at toss */
export const DIG={dur:1.7,bite:.5,lift:.85,toss:1.2};
const V3=THREE.Vector3,UP=1.172,LOW=.70,T=new V3(),D=new V3(),N=new V3(),B=new V3(),A=new V3(),Q=new THREE.Quaternion(),o3=new Float32Array(6),o6=new Float32Array(8),PI=Math.PI;
// point of the blade in front of the feet
const KT=[[0,.03,.14,.84],[.14,.01,.24,.82],[.30,0,.13,.78],[.36,0,.0,.765],[.52,0,-.20,.75],[.58,0,-.20,.76],[.75,.02,-.05,.96],[.90,.12,.30,.96],[1.05,.27,.56,.90],[1.20,.86,.74,.82],[1.30,1.00,.90,.70],[1.40,.96,.84,.70],[1.55,.45,.36,.84],[1.7,.03,.14,.84]];
// where the grip is
const KG=[[0,-.21,1.12,.33],[.14,-.14,1.25,.41],[.30,-.10,1.27,.48],[.36,-.10,1.13,.53],[.52,-.10,.94,.64],[.58,-.11,.93,.62],[.75,-.21,.88,.42],[.90,-.30,.95,.22],[1.05,-.29,1.05,.19],[1.20,-.09,1.07,.35],[1.30,-.03,1.12,.36],[1.40,-.05,1.09,.36],[1.55,-.14,1.08,.38],[1.7,-.21,1.12,.33]];
const KR=[[0,0],[1.12,0],[1.24,.95],[1.34,1.25],[1.42,1.05],[1.62,0],[1.7,0]];
// hips x y z, pitch, yaw | spine pitch, yaw, head pitch
const KB=[[0,0,-.055,.0,.18,-.06],[.14,0,-.030,.02,.10,-.08],[.30,.01,-.030,.07,.10,-.08],[.52,.03,-.170,.13,.40,-.04],[.60,.03,-.185,.08,.44,-.04],[.75,.01,-.225,-.07,.50,-.02],[.92,.01,-.195,-.09,.40,.03],[1.05,.02,-.165,-.07,.33,.10],[1.20,.05,-.110,-.02,.20,.34],[1.32,.07,-.070,.02,.08,.46],[1.42,.06,-.070,.02,.09,.40],[1.7,0,-.055,.0,.18,-.06]];
const KS=[[0,.24,-.04,.02],[.14,.14,-.08,.18],[.30,.16,-.06,.22],[.52,.40,.02,.02],[.60,.42,.02,-.02],[.75,.44,.0,-.10],[.92,.44,.04,-.20],[1.05,.40,.08,-.20],[1.20,.27,.36,-.08],[1.32,.10,.62,.02],[1.42,.12,.52,.0],[1.7,.24,-.04,.02]];
const at=(K,t,v)=>{kf(K,t,o3);return v.set(o3[0],o3[1],o3[2])};
NEWP.dig=(h,t,v,g,S)=>{const u=(((h.digT??t)%DIG.dur)+DIG.dur)%DIG.dur;at(KT,u,T);at(KG,u,A);D.subVectors(A,T).normalize();A.copy(T).addScaledVector(D,UP);const r=kf(KR,u,o3)[0];
  B.set(1,0,0).addScaledVector(D,-D.x);if(B.lengthSq()<.2)B.set(0,0,-1).addScaledVector(D,D.z);B.lerp(N.set(D.x*D.z*.0+.35,0,-1).addScaledVector(D,-(D.x*.35-D.z)),smooth(.45,.85,-D.x)).normalize();N.crossVectors(B,D).normalize();if(r){Q.setFromAxisAngle(D,-r);B.applyQuaternion(Q);N.applyQuaternion(Q)}
  (h.shN??=new V3()).copy(N);kf(KB,u,o6);v[0]=o6[0];v[1]=o6[1];v[2]=o6[2];v[3]=o6[3];v[4]=o6[4];const y0=o6[4];kf(KS,u,o3);v[6]=o3[0];v[7]=o3[1];v[9]=o3[2];v[10]=-.25*(y0+o3[1]);
  // leading foot: on the ground, on the tread while it is driven in, back on the ground
  const f=smooth(.13,.29,u)*(1-smooth(.57,.75,u)),lf=Math.sin(PI*f)*.05*(u<.4?1:1.3);v[12]=lerp(.150,T.x+D.x*.27+.055,f);v[13]=lerp(.104,Math.max(.104,T.y+D.y*.275+.108),f)+lf;v[14]=lerp(.225,T.z+D.z*.27-.075,f);v[15]=.18*Math.sin(PI*f)+.05*f;v[16]=lerp(.22,.04,f);v[17]=0;
  v[18]=-.165;v[20]=-.170;v[22]=-.48;const hl=.30*smooth(.35,.52,u)*(1-smooth(.6,.8,u))+.22*smooth(1.1,1.25,u)*(1-smooth(1.42,1.62,u))+.10;v[21]=hl;v[23]=-hl*.9;v[19]=.104+.085*Math.sin(hl);
  // top hand over the grip, low hand round the shaft
  const tw=smooth(1.08,1.25,u)*(1-smooth(1.42,1.62,u));S(40,[A.x,A.y,A.z],[-.95,lerp(-.25,-.55,tw),-.35],.95,[-D.x*.75+N.x*.45,-D.y*.75+N.y*.45,-D.z*.75+N.z*.45],[B.x,B.y,B.z]);
  // the low hand slides up the shaft as far as his bent back makes it
  const pi=v[3]+v[6]*.80,ya=v[4]+v[7]*.9,sy=.49*Math.cos(pi),sz=.49*Math.sin(pi);A.set(v[0]+.165*Math.cos(ya)+sz*Math.sin(ya)-T.x,.935+v[1]+sy-T.y,v[2]-.165*Math.sin(ya)+sz*Math.cos(ya)-T.z);const m=A.dot(D),q=.52*.52-A.lengthSq()+m*m,lo=m-Math.sqrt(Math.max(0,q)),low=LOW+Math.log(1+Math.exp((lo-LOW)*24))/24;h.shL=Math.min(.98,low);(h.shD??=new V3()).copy(D);
  A.copy(T).addScaledVector(D,h.shL);S(24,[A.x,A.y,A.z],[.95,-.30,lerp(.25,-.10,smooth(.75,1.05,u))],1,[-.80-.0*tw,-.42,lerp(.30,.10,tw)],[D.x,D.y,D.z]);v[74]=.04;v[66]=.10*smooth(.36,.5,u)*(1-smooth(.6,.8,u))};
const X=new V3(),Y=new V3(),Z=new V3(),gr=new V3();
/** after the body is written: the shovel goes exactly where the two fists are */
export function placeShovel(h,on,K){const w=h.nw.dig||0,show=on?w>.55:w>.62;let m=h.shv;if(!show){if(m&&m.visible)m.visible=false;return}if(!m){m=h.shv=prop('shovel');m.matrixAutoUpdate=false;h.group.add(m)}m.visible=true;const{X:P,W,GRIP,I}=K,z=h.sz||1;
  gr.copy(GRIP.R.p).applyQuaternion(W[I.R.h]).add(P[I.R.h]);Y.copy(h.shD||Y.set(0,.9,-.4)).normalize();Z.copy(h.shN||Z.set(0,0,1)).addScaledVector(Y,-(h.shN||Z).dot(Y)).normalize();X.crossVectors(Y,Z);gr.addScaledVector(Y,-UP).multiplyScalar(z);(h.digTip??=new V3()).copy(gr);m.matrix.makeBasis(X,Y,Z).setPosition(gr);m.matrixWorldNeedsUpdate=true}
export const shovelTip=(h,o)=>{h.group.updateWorldMatrix(true,false);return o.copy(h.digTip||o.set(0,.1,.75)).applyMatrix4(h.group.matrixWorld)};
