// The contract of the skeleton: what no pose, blend or blow may do to a joint. Runs last, on the finished pose, just before it is written to the bones.
// A pose that keeps to it is not touched. Whatever has to be put right keeps the fists where they are, so no grip opens.
//   axes      +Y up, +Z ahead, +X his left. Rest pose: BP in human.js. hips > spine > chest > neck > head; chest > shoulder > upper_arm > forearm > hand; hips > thigh > shin > foot > toe
//   twist     half of the roll of a hand is carried by twf (forearm), the roll of the upper arm by twa and twb: Human._twist(). Here: more roll than a wrist has goes into the forearm itself
// New limits: one line in LIMIT. All in radians.
import { Quaternion, Vector3 } from 'three';
import { kit } from './human_clips.js';
import { reArm } from './human_holds.js';
export const LIMIT={
 knee:[0,2.62],            // about its hinge; never backwards
 elbow:2.76,               // the most it folds
 elbowFront:.35,           // with the hand before him the elbow may stand this far (share of its radius) to the front and inside, no further
 lift:{from:1.309,k:.42,max:.40}, // above 75 degrees the collar bone goes up with the arm: k of what is over, at most max
 spine:.62,chest:.62,neck:.95,head:1.15, // turn about the length, each
 wrist:1.45                // roll left in the wrist; the rest belongs to the forearm
};
export const RIG={n:0,fix:{knee:0,elbow:0,side:0,lift:0,trunk:0,wrist:0}};
const ease=(a,b,x)=>{x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x)},q=new Quaternion(),qh=new Quaternion(),a=new Vector3(),b=new Vector3(),c=new Vector3(),T=new Vector3(),AX=new Float64Array(6);let set=false;
/** turn of Q about the unit axis (x,y,z), -PI..PI */
const about=(Q,x,y,z)=>{let r=2*Math.atan2(Q._x*x+Q._y*y+Q._z*z,Q._w);return r>Math.PI?r-6.283185307:r<-Math.PI?r+6.283185307:r};
/** Q loses d radians about the axis, on the parent's side */
const less=(Q,x,y,z,d)=>{const s=Math.sin(-d/2);q._x=x*s;q._y=y*s;q._z=z*s;q._w=Math.cos(d/2);Q.premultiply(q)};
/** P: pose; arms: false while somebody else holds him or he lies dead; near: collar bones too */
export function rigContract(P,arms,near){const K=kit(),{I,W,X,BP,GRIP,fk}=K,L=LIMIT,F=RIG.fix;RIG.n++;
  if(!set){set=true;for(let i=0;i<2;i++){const k=i?I.R:I.L;a.subVectors(BP[k.h],BP[k.f]).normalize();a.toArray(AX,i*3)}}
  // trunk: no more turn than there is in a back
  for(let j=1;j<5;j++){const m=j===1?L.spine:j===2?L.chest:j===3?L.neck:L.head,t=about(P.q[j],0,1,0);if(t>m||t<-m){less(P.q[j],0,1,0,t>0?t-m:t+m);F.trunk++}}
  for(let i=0;i<2;i++){const k=i?I.R:I.L,s=i?'R':'L';
    {const Q=P.q[k.s],t=about(Q,1,0,0);if(t<L.knee[0]-.002||t>L.knee[1]){less(Q,1,0,0,t<L.knee[0]?t-L.knee[0]:t-L.knee[1]);F.knee++}}
    if(!arms)continue;
    {const Q=P.q[k.h],o=i*3,x=AX[o],y=AX[o+1],z=AX[o+2],t=about(Q,x,y,z);let d=t>L.wrist?t-L.wrist:t<-L.wrist?t+L.wrist:0;/* near half a turn the sign of the roll means nothing: fades out before that, or it would jump */if(d!==0)d*=1-ease(1.8,2.8,t<0?-t:t);if(d!==0){less(Q,x,y,z,d);q._x=-q._x;q._y=-q._y;q._z=-q._z;P.q[k.f].multiply(q);F.wrist++}}
    if(!i)fk(P,0,3);fk(P,k.sh,k.h+1);const S=X[k.u];a.subVectors(X[k.f],S);const ua=a.length();b.subVectors(X[k.h],S);const d=b.length()||1e-6;b.multiplyScalar(1/d);
    const ey=W[2],ay=(2*(ey._x*ey._y-ey._w*ey._z))*a.x+(1-2*(ey._x*ey._x+ey._z*ey._z))*a.y+(2*(ey._y*ey._z+ey._w*ey._x))*a.z,up=Math.acos(Math.max(-1,Math.min(1,-ay/ua)));let go=false,pull=0;
    // the elbow, off the line from shoulder to wrist
    c.copy(a).addScaledVector(b,-a.dot(b));const r=c.length();if(d<.5315*Math.cos(L.elbow/2)-.001){pull=.5315*Math.cos(L.elbow/2);go=true;F.elbow++}
    if(r>.03){q.copy(W[2]).conjugate();a.copy(c).multiplyScalar(1/r).applyQuaternion(q);T.copy(b).applyQuaternion(q);if(T.z>.25&&T.y<.35){const f=a.z-L.elbowFront,n=-a.x*k.x;if(f>0&&n>0){const w=ease(.25,.55,T.z)*(1-ease(.0,.35,T.y))*ease(.03,.09,r)*ease(0,.25,n);a.z-=f*w;a.x+=k.x*Math.min(f,n)*w;c.copy(a).applyQuaternion(W[2]);go=true;F.side++}}}
    let li=0;if(near&&up>L.lift.from){/* a straight arm would have to fold for it, and its elbow go somewhere: there it stays as it is */li=(Math.min(L.lift.max,(up-L.lift.from)*L.lift.k)-about(P.q[k.sh],0,0,k.x))*ease(.03,.12,r);if(li>.004)go=true;else li=0}
    if(!go)continue;if(r<.02){/* a straight arm has no side of its own: down, out and back it is */a.set(k.x*.6,-.6,-.45).applyQuaternion(W[2]);a.addScaledVector(b,-a.dot(b));c.addScaledVector(a,(.02-r)*.5)}qh.copy(W[k.h]);T.copy(GRIP[s].p).applyQuaternion(qh);if(pull)T.addScaledVector(b,pull-d);T.add(X[k.h]);
    if(li>0){less(P.q[k.sh],0,0,k.x,-li);fk(P,k.sh,k.h+1);F.lift++}
    reArm(P,s,T,c,qh,null)}}
