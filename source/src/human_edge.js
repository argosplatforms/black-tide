// The cutting edge goes first. A blow is drawn as an arc, and then feet, hips and wrists carry the steel somewhere slightly else; here every blow is played once on a spare skeleton,
// the way the steel really travels is measured, and the roll of the wrist that turns the edge into it is written down beside the clip (c.er). In play that is one number read from a row.
//   edgeLive(h,l,dt) every frame of a blow: what blending, a limit of the wrist or a step on the run have left over is turned in the fist, a hilt's worth and no more
//   edgeSwing(c,h)  a clip of human_swords.js    edgeKeys(c)  a clip of human_foe.js (chest-space keys)
// Only the strike itself is touched: the roll comes in before the blow and is gone behind it. A thrust has no edge to lead and is left alone.
import { Quaternion, Vector3 } from 'three';
import { smooth } from './util.js';
import { kit, evalT, apply } from './human_clips.js';
const N=72,V3=Vector3,_y=new V3(),_e=new V3(),_v=new V3(),_c=new V3(),q=new Quaternion();
/** the roll at t, 0 where there is none */
export function edgeRoll(R,t){if(!R)return 0;const u=(t-R.t0)/R.d;if(u<=0||u>=R.a.length-1)return 0;const i=u|0,f=u-i,a=R.a;return a[i]+(a[i+1]-a[i])*f*f*(3-2*f)}
/** E turned about B by a, in place */
export function rollE(E,B,a){const c=Math.cos(a),s=Math.sin(a);_c.crossVectors(B,E);const d=B.dot(E)*(1-c);E.multiplyScalar(c).addScaledVector(_c,s).addScaledVector(B,d);return E}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
/** at(t,row,O,Y,E): place of the fist, way of the blade, way of the edge at t when it is played with this row. L length, w0..w1 the strike */
function solve(at,L,w0,w1,max,rounds=3){const t0=w0-.12,t1=w1+.12,d=(t1-t0)/(N-1),R={t0,d,a:new Float32Array(N)},P=[],Y=[],E=[];for(let i=0;i<N;i++){P.push(new V3());Y.push(new V3());E.push(new V3())}
  const r=new Float32Array(N),O=new V3();for(let it=0;it<rounds;it++){for(let i=0;i<N;i++){at(t0+i*d,R,O,Y[i],E[i]);P[i].copy(O).addScaledVector(Y[i],L*.8)}
    /* from the middle of the strike outwards, and no further than the strike: winding up the steel goes the other way, and that is no business of the edge */
    const im=Math.round(((w0+w1)/2-t0)/d),i0=Math.max(1,Math.floor((w0-.015-t0)/d)),i1=Math.min(N-2,Math.ceil((w1+.01-t0)/d)),look=(i,last)=>{_v.subVectors(P[i+1],P[i-1]);const l=_v.length();_v.addScaledVector(Y[i],-_v.dot(Y[i]));const k=_v.length();if(k<.012||k<l*.6)return last;_e.copy(E[i]).addScaledVector(Y[i],-E[i].dot(Y[i])).normalize();_c.crossVectors(_e,_v);return last+wrap(Math.atan2(_c.dot(Y[i]),_e.dot(_v))-last)};
    let last=0;for(let i=im;i<=i1;i++)r[i]=last=look(i,last);for(let i=i1+1;i<N;i++)r[i]=last;last=r[im];for(let i=im-1;i>=i0;i--)r[i]=last=look(i,last);for(let i=i0-1;i>=0;i--)r[i]=last;
    for(let k=0;k<3;k++){let a=r[0];for(let i=1;i<N-1;i++){const b=r[i];r[i]=(a+2*b+r[i+1])/4;a=b}}
    for(let i=0;i<N;i++){const t=t0+i*d,w=smooth(w0-.115,w0-.012,t)*(1-smooth(w1+.012,w1+.115,t));let x=R.a[i]+r[i]*(it?.8:1)*w;R.a[i]=x>max?max:x<-max?-max:x}}
  return R}
let S0=null;
/** what the clip asks for, before the arm has had its say: poseSwing leaves it here */
export const WANT={on:false,h:new V3(),b:new V3(),e:new V3()};
/** poser(P,c,t,S,len) = poseSwing: hands in what it needs of the figure */
export function edgeSwing(c,h,pose,adv){if(c.er!==undefined)return;c.er=null;if(c.type!=='cut'&&!/^(RL|LR)$/.test(c.arc)||c.arc==='react'||c.arc==='parry')return;const P=kit().scratch;S0??=new Float64Array(h.S.length);S0.set(h.S);const L=h.arm?.tip?h.arm.tip.y:.81,H=c.hits||[c.hit],w0=H[0][0],w1=H[H.length-1][1];WANT.on=true;
  const er=solve((t,R,O,Y,E)=>{c.er=R;const a=pose(P,c,Math.max(0,t),S0,null,L,null,0);O.copy(WANT.h);Y.copy(WANT.b);E.copy(WANT.e);if(a){_y.set(0,1,0);O.applyAxisAngle(_y,a);Y.applyAxisAngle(_y,a);E.applyAxisAngle(_y,a)}O.z+=adv(c,t)},L,w0,w1,.8,2);WANT.on=false;c.er=er;}
const VV=new Float32Array(96),qi=new Quaternion();
/** c: {T track, H when it lands}. The keys carry fist, blade and edge in 40.. (human_clips.js) */
export function edgeKeys(c,L=.8){if(c.er!==undefined)return;c.er=null;const T=kit(),P=T.scratch,k=T.I.R.h,w0=c.H-.05,w1=c.H+.09;
  const run=(t,R,O)=>{evalT(c.T,Math.max(0,t),VV);edgeVec(VV,R,t);apply(P,VV);T.fk(P,0,T.NP);O.copy(T.GRIP.R.p).applyQuaternion(T.W[k]).add(T.X[k])};
  c.er=solve((t,R,O,Y,E)=>{run(t,R,O);q.copy(qi.identity()).slerp(T.W[2],Math.max(VV[55],VV[79]));if(VV[55]>.001)q.premultiply(qi.identity().slerp(T.W[2],VV[55]));Y.set(VV[52],VV[53],VV[54]).normalize().applyQuaternion(q);E.set(VV[49],VV[50],VV[51]).applyQuaternion(q)},L,w0,w1,2.2,1);}
/** the roll put into a control vector, in place */
export function edgeVec(v,R,t){const a=edgeRoll(R,t);if(a===0)return;_y.set(v[52],v[53],v[54]).normalize();_e.set(v[49],v[50],v[51]);rollE(_e,_y,a);v[49]=_e.x;v[50]=_e.y;v[51]=_e.z}

const lp=new V3(),lv=new V3(),lw=new V3();
/** l: {h fist, b way of the blade, e way of the edge} as drawn just now, group space. Turns l.e and keeps the turn in h.eA (rad about the blade, read by _gripM). true when there is one */
export function edgeLive(h,l,dt){const s=h.sw,n=h.npc?.c;let w=0,o=h.eV;if(s){const c=s.c;if(c.type==='cut'||c.arc==='RL'||c.arc==='LR'){const H=c.hits;if(H)for(let i=0;i<H.length;i++)w=Math.max(w,win(H[i][0],H[i][1],s.t));else if(c.arc!=='react'&&c.arc!=='parry')w=win(c.hit[0],c.hit[1],s.t)}}else if(n&&n.er&&h.inHand)w=win(n.H-.05,n.H+.08,h.npc.ct);
  if(!s&&!(n&&n.er)){if(o)o.n=0;if(!h.eA)return false}
  if(!o)o=h.eV={p:new V3(),v:new V3(),n:0};let want=0;const g=h.group,L=(h.arm?.tip?h.arm.tip.y:.81)*.8,c=Math.cos(g.rotation.y),q=Math.sin(g.rotation.y),x=l.h.x+l.b.x*L,z=l.h.z+l.b.z*L;lp.set(g.position.x+x*c+z*q,g.position.y+l.h.y+l.b.y*L,g.position.z-x*q+z*c);
  if(o.n>0&&dt>0){lv.subVectors(lp,o.p).multiplyScalar(1/dt);if(o.n>1&&w>0){/* the way it goes now, not the way it came */lw.copy(lv).addScaledVector(lv,.5).addScaledVector(o.v,-.5);const X=lw.x,Z=lw.z;lw.x=X*c-Z*q;lw.z=X*q+Z*c;const v=lw.length();lw.addScaledVector(l.b,-lw.dot(l.b));const k=lw.length();if(k>4&&k>v*.6){_c.crossVectors(l.e,lw);want=Math.atan2(_c.dot(l.b),l.e.dot(lw));if(Math.abs(want)>1.9)want=0;else{const b=kit().GRIP.R.b0,G=h.gOn?h.gq:null,tw=G?2*Math.atan2(G._x*b.x+G._y*b.y+G._z*b.z,G._w):0,hi=Math.max(0,1.2-tw),lo=Math.min(0,-1.2-tw);want=want>hi?hi:want<lo?lo:want}}}o.v.copy(lv)}
  o.p.copy(lp);o.n++;let a=h.eA||0;const m=(w>0?34:9)*dt,d=(want*w-a)*(1-Math.exp(-(w>0?75:13)*dt));a+=d>m?m:d<-m?-m:d;if(!w&&Math.abs(a)<.002)a=0;h.eA=a;if(a)rollE(l.e,l.b,a);return true}
const win=(a,b,t)=>smooth(a-.075,a-.015,t)*(1-smooth(b+.02,b+.09,t));
