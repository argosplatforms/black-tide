// Over boxes, barrels, rails, low walls and tables. One plan (speed, height, depth, drop, what the hands hold -> which way over, how the body travels, how long) and one clip for
// each way, written over the same three phases, so every clip fits every box: 0..1 run-up and take-off, 1..2 over the top, 2..3 down to the first step.
// Local axes: +Z the way he goes, +X his left, feet at y 0, all measured from where he stood when it began. climb.js looks at the world, main.js moves the group.
import { clamp, sat, lerp, smooth } from './util.js';
import { ACT_KIT } from './human_act.js';
import { gaitAt, footPath } from './human_move.js';
import { kit } from './human_clips.js';
import { reArm } from './human_holds.js';
import { ARM_GRIPS } from './arms.js';
import { Vector3, Quaternion } from 'three';
const {A,ACTS,V,R,kf,inv,L3,hand,foot,legFK}=ACT_KIT,PI=Math.PI,sin=Math.sin,cos=Math.cos,hyp=Math.hypot,max=Math.max,min=Math.min;
/** c: middle of the hips above the top while over it  s: how much of his speed he keeps over the top  t: the least time to get up there  hands on it */
const W={
 hurdle:{c:.47,s:1,t:.13},   // low things at a run: one knee high, the other leg folded aside, no hands
 speed:{c:.29,s:.94,t:.17,hd:1}, // one hand on top, both legs by the side
 dash:{c:.20,s:.92,t:.18,hd:1},  // deep, one hand busy: feet first, the hand behind him pushes off
 kong:{c:.41,s:.93,t:.19,hd:2},  // deep, both hands free: a dive, both hands down, the knees come through between them
 slide:{c:.155,s:.80,t:.18,hd:1},// wide tables and crates: down on the hip and across
 step:{c:.66,s:1,t:.17},   // knee high, walking: a foot on top and over
 climb:{c:.49,s:.70,t:.40,hd:1}, // chest high, walking: hand and foot on top, the other leg through
 up:{c:.92,s:.90,t:.20}};    // a leap on top at a run
export const VAULTS=Object.keys(W);
/** the way over that suits. o: h height, depth, v speed (m/s), arm 0 both hands free, 1 right hand full, 2 a weapon for two fists */
export function vaultStyle({h,depth,v,arm=0,i=0}){if(v<4.4)return h<.60&&depth<.85?'step':'climb';if(h<(arm===2?.66:.60)&&depth<.95)return'hurdle';if(depth>1.15)return'slide';if(depth>.62)return arm?h>.62&&depth>.85?'slide':'dash':'kong';return'speed'}
/** how far past the far edge he would like to come down */
export function vaultReach(st,h,v,drop=0){if(st==='step'||st==='climb')return .52+.06*v;const Y=max(.12,h+W[st].c-.905);return clamp(.10+v*.92*Math.sqrt(2*max(.02,Y+drop)/G),.55,2.7)}
const G=15;
/** how early he has to see it coming */
export const vaultSee=v=>v<4.4?.95:.34+.205*v;
/** r: from vaultProbe  land: {s past the far edge, f height against the start}  -> everything the clip and the path need, or null */
export function vaultPlan(r,{v=4,arm=0,style,land,side=0,out}={}){const st=style||vaultStyle({h:r.h,depth:r.depth,v,arm}),w=W[st];if(!w)return null;const slow=st==='step'||st==='climb',vi=clamp(v,slow?1.4:3.6,8),h=r.h,o={style:st,h,d:r.d,depth:r.depth,arm,v:vi,dy:land.f,side,hl:r.hl,hr:r.hr,top:st==='up'};
  const Y=o.Y=st==='up'?h+.05:max(slow?.02:.12,h+w.c-.905),va=st==='climb'?lerp(1.9,2.6,sat((vi-1.6)/2.6)):st==='step'?lerp(1.9,3.7,sat((vi-1.6)/2.3)):vi,near=st==='climb'?.33:st==='step'?.26:.20,D=o.D=r.d+(st==='up'?land.s:r.depth+land.s);o.ve=out??vi;
  const za=o.za=max(.05,r.d-near),zb=o.zb=st==='up'?max(za+.12,D-.40):min(D-.12,r.d+r.depth+(slow?.10:.20));
  o.tA=max(za/va,slow?w.t+.10*sat(Y/.6):min(w.t+.10*sat(Y/.6),max(.17,.07+za/(.42*va)))/* right up against it he still needs the time to get his legs up */);o.tB=o.tA+max((zb-za)/(va*w.s),st==='up'?.05:st==='climb'?.26:st==='step'?.17:.10);const fall=st==='up'?.05:Math.sqrt(2*max(.02,Y-o.dy)/G);o.T=o.dur=o.tB+max((D-zb)/max(1.6,(va+o.ve)*.5),st==='climb'?.24:st==='step'?.17:fall*.80,st==='up'?.05:.10);
  o.tK=max(.05,o.tA-(st==='climb'?.24:.21));o.tp=min(o.tA+(slow?.10:w.c<.25?.0:.05),(o.tA+o.tB)/2);o.tq=st==='up'?o.T:clamp(o.T-fall,o.tp,max(o.tp,o.tB-(st==='slide'?.0:.03)));
  // speeds along the way: in as he comes, out as he leaves, never faster in between than the ground allows
  const T_=[0,o.tA,o.tB,o.T],Z=[0,za,zb,D],s=[0,1,2].map(i=>(Z[i+1]-Z[i])/(T_[i+1]-T_[i]));const m=[min(v,2.4*s[0]),0,0,min(o.ve,2.4*s[2])];for(const i of[1,2]){const a=s[i-1],b=s[i];m[i]=2*a*b/max(1e-4,a+b)}o.zk=[T_,Z,m];return o}
const zAt=(o,t)=>{const[T,Z,m]=o.zk;let i=0;while(i<2&&t>T[i+1])i++;const D=T[i+1]-T[i],u=sat((t-T[i])/D),u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*Z[i]+(u3-2*u2+u)*D*m[i]+(3*u2-2*u3)*Z[i+1]+(u3-u2)*D*m[i+1]};
const yAt=(o,t)=>{if(t<=o.tK)return 0;if(t<o.tp){const s=(t-o.tK)/(o.tp-o.tK);return o.Y*(1-(1-s)*(1-s)*(1+.6*s))}if(t<=o.tq)return o.Y;const s=sat((t-o.tq)/max(.01,o.T-o.tq));return o.top?o.h:o.Y+(o.dy-o.Y)*s*s};
/** phase of the clip, 0..3 */
const phi=(o,t)=>t<o.tA?t/o.tA:t<o.tB?1+(t-o.tA)/(o.tB-o.tA):2+sat((t-o.tB)/(o.T-o.tB));
const T6=new Float32Array(6),set=(o,K,f)=>{kf(K,f,T6);for(let i=0;i<K[0].length-1;i++)V[o+i]=T6[i]};
// ---------------------------------------------------------------- the clips. s: 1 = left hand on top, legs to his right. H hips [x,y,z], P their turn [pitch,yaw,roll], B back, a the leg that pushes off, b the leg that leads [thigh,out,turn,knee], F free arm [out,up,ahead]
const C={
 hurdle:s=>({H:[[0,0,-.05,0],[.45,0,-.13,.02],[1,0,-.02,.03],[1.6,0,0,.02],[3,0,-.07,.01]],P:[[0,.20,0,0],[.45,.24,-s*.10,0],[1,.40,s*.16,-s*.06],[1.6,.46,s*.10,-s*.08],[2.3,.30,0,0],[3,.24,0,0]],B:[[0,.2,0,0],[.45,.10,s*.14,0],[1.1,.34,-s*.26,0],[1.7,.36,-s*.16,0],[3,.24,0,0]],
  a:[[0,-.2,.05,0,.5],[.6,.55,.05,0,.22],[1,.40,.25,.1,1.0],[1.35,-.10,.95,.35,1.75],[1.8,-.75,.80,.20,1.85],[2.4,-1.15,.20,0,1.45],[3,-.9,.05,0,1.1]],b:[[0,-.5,.05,0,.9],[.5,-1.30,.04,0,1.55],[1,-1.62,.04,0,.80],[1.5,-1.50,.03,0,.30],[2.2,-1.0,.03,0,.22],[3,-.62,.03,0,.35]],
  F:[[0,.28,1.05,.1],[.5,.34,1.20,-.25],[1.3,.52,1.38,.40],[2.2,.46,1.20,.20],[3,.28,1.10,-.15]]}),
 speed:s=>({H:[[0,0,-.05,0],[.5,0,-.14,.02],[1,-s*.05,-.01,.02],[1.5,-s*.08,.0,0],[2,-s*.04,-.01,0],[3,0,-.07,.02]],P:[[0,.20,0,0],[.5,.42,-s*.10,0],[.9,.86,s*.12,-s*.50],[1.4,.98,s*.22,-s*.80],[2,.62,s*.18,-s*.50],[2.6,.24,s*.04,-s*.10],[3,.24,0,0]],B:[[0,.2,0,0],[.5,.14,s*.16,0],[1,.36,-s*.20,s*.04],[1.5,.40,-s*.28,s*.06],[2,.36,-s*.20,s*.04],[3,.24,0,0]],
  a:[[0,-.2,.05,0,.5],[.6,.48,.05,0,.22],[1,.0,.10,0,1.15],[1.5,-1.10,.06,0,1.80],[2,-1.45,.04,0,1.62],[2.5,-1.0,.04,0,1.35],[3,-.9,.04,0,1.1]],b:[[0,-.4,.05,0,.8],[.5,-.95,.16,0,1.15],[1,-1.45,.46,0,.66],[1.5,-1.62,.40,0,.26],[2,-1.28,.16,0,.22],[2.5,-.74,.05,0,.30],[3,-.62,.03,0,.35]],hp:[.92,2.02],
  F:[[0,.28,1.08,.18],[.5,.36,1.20,-.18],[1.4,.62,1.46,.10],[2.2,.50,1.26,.20],[3,.28,1.08,-.15]]}),
 dash:s=>({H:[[0,0,-.05,0],[.5,0,-.13,.01],[1,s*.02,-.02,-.04],[1.6,s*.05,0,-.05],[2.2,s*.02,-.01,-.02],[3,0,-.07,.02]],P:[[0,.20,0,0],[.45,.16,-s*.06,0],[1,-.34,s*.10,-s*.22],[1.6,-.62,s*.16,-s*.38],[2.1,-.30,s*.06,-s*.16],[2.6,.10,0,0],[3,.24,0,0]],B:[[0,.2,0,0],[.5,.10,s*.1,0],[1,.32,-s*.10,s*.06],[1.6,.30,-s*.22,s*.12],[2.2,.38,-s*.1,0],[3,.24,0,0]],
  a:[[0,-.2,.05,0,.5],[.6,.46,.05,0,.25],[1,-.70,.12,0,1.75],[1.5,-1.42,.10,0,1.10],[2,-1.45,.06,0,.75],[2.5,-1.0,.04,0,1.1],[3,-.9,.04,0,1.1]],b:[[0,-.5,.05,0,.9],[.5,-1.25,.05,0,1.30],[1,-1.55,.10,0,.42],[1.5,-1.45,.08,0,.12],[2,-1.22,.05,0,.14],[2.5,-.82,.03,0,.25],[3,-.62,.03,0,.35]],hp:[1.04,2.10],hz:1,
  F:[[0,.28,1.08,.18],[.5,.40,1.24,.10],[1.5,.56,1.34,.34],[2.2,.48,1.22,.26],[3,.28,1.08,-.15]]}),
 kong:s=>({H:[[0,0,-.05,0],[.45,0,-.17,.02],[1,0,.02,.10],[1.5,0,.03,.03],[2.1,0,-.02,-.03],[3,0,-.07,.01]],P:[[0,.20,0,0],[.45,.50,0,0],[.80,1.20,0,0],[1.2,1.36,0,0],[1.6,.92,0,0],[2.05,.10,0,0],[2.5,.06,0,0],[3,.24,0,0]],B:[[0,.2,0,0],[.45,.14,0,0],[1,.08,0,0],[1.5,.44,0,0],[2.1,.46,0,0],[3,.24,0,0]],
  a:[[0,-.2,.05,0,.5],[.55,.50,.05,0,.20],[.95,.10,.12,0,.95],[1.35,-1.35,.18,0,2.10],[1.75,-2.02,.16,0,2.10],[2.2,-1.42,.10,0,1.25],[2.6,-1.0,.05,0,1.2],[3,-.9,.04,0,1.1]],b:[[0,-.5,.05,0,.9],[.45,.05,.05,0,.75],[.95,.20,.14,0,.80],[1.35,-1.30,.20,0,2.15],[1.75,-1.98,.16,0,2.05],[2.2,-1.38,.08,0,.80],[2.6,-.90,.04,0,.28],[3,-.62,.03,0,.35]],hp:[.86,1.62],two:1,
  F:[[0,.28,1.05,.1],[.4,.26,1.16,.42],[1.75,.34,.98,-.20],[2.3,.42,1.22,.10],[3,.28,1.08,.1]]}),
 slide:s=>({H:[[0,0,-.05,0],[.5,0,-.14,0],[1.05,s*.02,.05,-.06],[1.4,s*.03,.04,-.07],[1.7,s*.03,0,-.07],[2,s*.02,0,-.04],[2.5,0,-.06,0],[3,0,-.08,.02]],P:[[0,.20,0,0],[.45,.12,-s*.10,0],[.95,-.46,-s*.26,-s*.26],[1.5,-.70,-s*.34,-s*.32],[2,-.46,-s*.24,-s*.16],[2.5,.04,-s*.06,0],[3,.24,0,0]],B:[[0,.2,0,0],[.5,.12,0,0],[1,.42,s*.12,s*.12],[1.5,.46,s*.16,s*.16],[2,.52,s*.08,s*.06],[3,.26,0,0]],
  a:[[0,-.2,.05,0,.5],[.6,.42,.05,0,.3],[1,-1.05,.12,0,.62],[1.5,-1.00,.12,0,.40],[2,-1.20,.10,0,.62],[2.5,-1.1,.06,0,1.25],[3,-.9,.04,0,1.1]],b:[[0,-.5,.05,0,.9],[.5,-1.20,.05,0,1.05],[1,-1.18,.06,0,.24],[1.5,-1.12,.06,0,.10],[2,-1.16,.05,0,.18],[2.5,-.86,.03,0,.30],[3,-.62,.03,0,.35]],hp:[.90,2.06],hz:1,
  F:[[0,.28,1.08,.18],[.5,.42,1.20,.14],[1.4,.52,1.30,.42],[2.2,.48,1.22,.30],[3,.28,1.08,-.15]]}),
 step:s=>({H:[[0,0,-.02,0],[.5,0,-.05,0],[1,-s*.03,-.02,.03],[1.6,-s*.05,.0,.02],[2.3,0,-.03,0],[3,0,-.06,0]],P:[[0,.05,0,0],[.6,.16,s*.06,0],[1.2,.24,s*.08,-s*.04],[1.9,.14,-s*.08,0],[3,.08,0,0]],B:[[0,.05,0,0],[.6,.14,-s*.06,0],[1.4,.20,-s*.10,0],[2.2,.12,s*.08,0],[3,.05,0,0]],
  a:[[0,-.1,.05,0,.3],[.9,.30,.05,0,.35],[1.3,-.10,.10,0,1.30],[1.75,-1.05,.12,0,1.60],[2.2,-1.05,.06,0,.95],[3,-.55,.03,0,.45]],b:0,on:[.72,2.25],
  F:[[0,.28,.92,.02],[.8,.36,1.06,.16],[1.6,.42,1.12,.0],[2.3,.34,1.02,-.1],[3,.29,.92,.02]]}),
 climb:s=>({H:[[0,0,-.03,0],[.35,0,-.12,.03],[.8,s*.02,-.06,.06],[1.3,s*.05,-.02,.02],[1.9,s*.03,-.03,0],[2.5,0,-.08,0],[3,0,-.08,0]],P:[[0,.06,0,0],[.35,.34,0,0],[.8,.62,s*.16,-s*.12],[1.3,.66,s*.30,-s*.30],[1.9,.52,s*.20,-s*.20],[2.5,.24,0,0],[3,.10,0,0]],B:[[0,.05,0,0],[.35,.22,0,0],[.9,.26,-s*.18,s*.06],[1.4,.30,-s*.28,s*.14],[2,.34,-s*.14,s*.08],[3,.08,0,0]],
  a:[[0,-.1,.05,0,.3],[.7,.26,.05,0,.24],[1.05,-.30,.05,0,1.70],[1.45,-1.25,.04,0,2.05],[1.85,-1.50,.03,0,1.40],[2.3,-1.10,.03,0,.55],[3,-.6,.03,0,.45]],b:0,on:[.78,2.45],hp:[.34,2.20],two:.95,wide:1,
  F:[[0,.28,.92,.02],[.6,.36,1.12,.30],[1.4,.48,1.30,.28],[2.3,.40,1.10,.1],[3,.29,.92,.02]]}),
 up:s=>({H:[[0,0,-.05,0],[.45,0,-.14,.02],[1,0,-.06,.05],[2,0,-.13,.04],[3,0,-.08,.02]],P:[[0,.20,0,0],[.45,.28,0,0],[1,.42,s*.10,0],[2,.46,0,0],[3,.28,0,0]],B:[[0,.2,0,0],[.45,.10,s*.14,0],[1.2,.30,-s*.20,0],[3,.26,0,0]],
  a:[[0,-.2,.05,0,.5],[.6,.55,.05,0,.22],[1,.45,.06,0,.55],[2,.0,.06,0,1.35],[3,-.6,.05,0,1.4]],b:[[0,-.5,.05,0,.9],[.5,-1.35,.05,0,1.60],[1,-1.62,.05,0,1.50],[2,-1.30,.04,0,1.05],[3,-1.0,.03,0,.9]],
  F:[[0,.28,1.05,.1],[.5,.34,1.16,-.25],[1.3,.44,1.34,.42],[3,.28,1.10,.1]]})};
/** the feet while they pass over: [phase, out, above the top, ahead, pitch, turned out]. fa the one that pushed off, fb the one that leads. sd: both to the side his hand is not */
const FT={
 hurdle:{fa:[[.8,.12,-.30,-.58,.9,.2],[1.1,.24,.09,-.52,1.0,.7],[1.5,.32,.17,-.28,.9,.9],[1.9,.22,.13,.02,.5,.5],[2.35,.10,-.10,.12,.3,.1]],fb:[[.6,.09,-.14,.32,.1,0],[.84,.09,.12,.47,-.1,0],[1.5,.09,.13,.58,-.1,0],[2.0,.08,.0,.55,-.05,0],[2.4,.06,-.22,.44,-.1,0]]},
 speed:{sd:1,fa:[[.8,.06,-.22,-.62,.9,.1],[1.05,.34,.10,-.44,.8,.2],[1.4,.50,.17,-.12,.6,.2],[1.8,.40,.16,.10,.45,.1],[2.15,.18,.02,.16,.35,0],[2.45,.0,-.2,.10,.3,0]],fb:[[.75,.30,-.12,.12,.2,.2],[.98,.58,.12,.26,.1,.2],[1.4,.70,.18,.40,.05,.2],[1.8,.52,.14,.50,0,.1],[2.15,.26,-.06,.50,-.05,0],[2.45,.10,-.25,.44,-.1,0]]},
 dash:{fa:[[.75,.14,-.40,-.44,.8,.3],[.90,.44,.03,-.36,.5,.9],[1.05,.64,.12,.04,.1,.9],[1.22,.58,.10,.40,-.2,.6],[1.48,.34,.05,.62,-.6,.3],[1.7,.18,.03,.62,-.6,.1],[2,.12,.02,.54,-.5,0],[2.4,.08,-.12,.22,.2,0]],fb:[[.55,.10,-.20,.34,.1,0],[.74,.11,.12,.50,-.2,0],[.9,.11,.09,.62,-.6,0],[1.5,.12,.07,.72,-.8,0],[2,.10,.02,.68,-.6,0],[2.4,.06,-.20,.48,-.1,0]]},
 kong:{fa:[[.85,.10,-.02,-.80,1.3,0],[1.1,.13,.15,-.70,1.4,0],[1.4,.15,.14,-.36,1.1,.1],[1.7,.15,.10,.02,.6,.1],[2,.13,.09,.30,.3,.1],[2.4,.08,-.12,.20,.3,0]],fb:[[.85,.10,.06,-.78,1.3,0],[1.1,.14,.16,-.64,1.4,0],[1.4,.15,.13,-.26,1.0,.1],[1.7,.14,.10,.14,.4,.1],[2,.12,.08,.46,.1,0],[2.4,.06,-.20,.46,-.1,0]]},
 slide:{fa:[[.74,.16,-.34,-.44,.8,.3],[.90,.46,.02,-.36,.5,.9],[1.04,.66,.09,.04,.1,.9],[1.20,.60,.06,.40,-.3,.6],[1.42,.36,.0,.62,-.8,.3],[1.65,.20,-.02,.64,-.9,.2],[2,.14,-.02,.58,-.7,.1],[2.4,.08,-.14,.18,.2,0]],fb:[[.55,.10,-.20,.34,.1,0],[.72,.10,.11,.50,-.3,0],[.9,.10,.03,.62,-.8,0],[1.5,.10,-.01,.70,-1.0,0],[2,.09,-.01,.68,-.7,0],[2.4,.06,-.20,.46,-.1,0]]},
 step:{fa:[[.95,.10,-.34,-.42,.8,0],[1.2,.11,.10,-.30,.8,0],[1.55,.11,.17,.08,.4,0],[1.9,.10,.10,.38,.1,0],[2.25,.09,-.15,.46,-.1,0]]},
 climb:{fa:[[.9,.10,-.40,-.44,.9,0],[1.10,.14,.09,-.44,1.0,0],[1.45,.12,.21,.0,.5,0],[1.8,.10,.15,.42,.1,0],[2.15,.08,-.14,.52,-.05,0]]},
 up:{fa:[[.8,.09,-.40,-.62,.9,0],[1.3,.10,-.10,-.58,1.0,0],[2,.10,.14,-.42,.8,0],[2.6,.09,.24,-.20,.6,0]],fb:[[.7,.09,-.18,.36,.1,0],[1.0,.09,.12,.46,0,0],[2,.09,.17,.46,-.1,0]]}};
const KC={};const clip=(n,s)=>KC[n+s]||(KC[n+s]=Object.assign(C[n](s),FT[n]));
const gt={},Fp={},Fq={},hk=[0,0,0];
/** where the hand goes on top, in the start frame */
const spot=(o,k,c,out)=>{const e=(k>0?o.hl:o.hr)||null,far=o.depth;out[0]=k*(c.wide?.27:c.two?.21:.25);out[1]=(e?e[0]:o.h)+.030;out[2]=(e?e[1]:o.d)+(c.hz?clamp(far*.55,.10,.72):c.two===1?clamp(far*.50,.08,.42):clamp(far*.45,.06,.22));return out};
const mir=(a,k)=>k>0?a:[-a[0],a[1],a[2]];
/** palm down, fingers ahead and a little out */
const PD=[.34,-.22,.91],PB=[-.86,.10,.42];
const tV=new Vector3(),pV=new Vector3(),eV=new Vector3(),bV=new Vector3(),hQ=new Quaternion(),hP=new Quaternion(),jb=[0,1,2,3].map(()=>new Quaternion());
A.vault={arm:0,armR:0,hold:1,def:{h:.9,d:.6,depth:.4,dy:0,v:4,arm:0},init(o){if(!o.zk){const p=vaultPlan({h:o.h,d:o.d,depth:o.depth,hl:o.hl,hr:o.hr},{v:o.v,arm:o.arm,style:W[o.style]?o.style:undefined,land:{s:max(.45,(o.dist||o.d+o.depth+.9)-o.d-o.depth),f:o.dy||0},side:o.side||0});Object.assign(o,p)}o.dur=o.T},
 root(t,o,r){r.x=r.yaw=0;r.y=yAt(o,t);r.z=zAt(o,t)},
 pose(t,o,h){const f=phi(o,t),fo=h.fo;if(!o.f0){// how he stood when it began: which foot pushes off, which side the legs go
   const yc=cos(R.yaw),ys=sin(R.yaw);o.f0=[0,1].map(i=>({x:fo[i].x*yc+fo[i].z*ys,y:fo[i].y,z:fo[i].z*yc-fo[i].x*ys,p:fo[i].p||0,yw:fo[i].yaw||0}));const slow=o.style==='step'||o.style==='climb',near=o.f0[0].z<o.f0[1].z?0:1;let s=o.side;if(!s)s=o.arm&&W[o.style].hd?1:near===0?1:-1;o.s=s;o.to=s>0?0:1;const F=o.f0[o.to];o.tz=clamp(o.d-(slow?.30:.40),F.z,max(F.z,zAt(o,o.tK)+.12));o.tw=o.tz-F.z>.10||F.y>.16;
   A.vault.gun=0}
  const s=o.s,c=clip(o.style,s),a=o.to?18:12,b=o.to?12:18,xa=o.to?-1:1,xb=-xa,bar=h.inHand&&h.dw>.3?ARM_GRIPS[h.arm?.id]?.barrel:0,gun=h.inHand&&h.dw>.3&&h.arm?.gun&&!bar;A.vault.armR=gun?1:0;
  {/* the sheath trails over the top, not through it */const u=smooth(.45,.0,o.d-R.z)*smooth(-1.05,-.70,o.d+o.depth-R.z);h.hangF=u>0?max(0,(o.h-R.y+.02)*u):0}
  set(0,c.H,f);set(3,c.P,f);set(6,c.B,f);V[9]=clamp(-(V[3]+V[6]*.85)*.88+.04,-1.25,.6);V[10]=-(V[4]+V[7])*.75;V[11]=-(V[5]+V[8])*.62;
  // ---- the way out: the pose of the running stride at the moment the first foot comes down
  const li=o.style==='step'||o.style==='climb'?o.to:1-o.to,g=gaitAt(o.ve,gt),L0=footPath(g,0,Fp),L1=footPath(g,.5,Fq),e0=smooth(2.34,2.82,f),e=smooth(2.30,2.96,f);o.li=li;o.gnd=f>2.36;
  // ---- legs
  const lk=o.tK+.03,G0=(i,q)=>{// on the ground until he leaves it
    const F=o.f0[i];let x=F.x,z=F.z,y=F.y,p=F.p;if(i===o.to){const u=o.tw?smooth(0,o.tK*.62,t):1;if(o.tw){x=lerp(F.x,xa*.085,u);z=lerp(F.z,o.tz,u);y=lerp(F.y,.104,u)+.07*sin(PI*u);p=lerp(F.p,0,u)}else{y=lerp(F.y,.104,smooth(0,.05,t));p=lerp(F.p,0,smooth(0,.05,t))}const r=smooth(o.tK*.62,lk+.03,t)*.95;if(r>0){z+=.089*(1-cos(r))-.03*0;y+=.074*(cos(r)-1)+.089*sin(r);p=max(p,r)}}inv(x,y,z);foot(q,L3[0],L3[1],L3[2],p,F.yw*.5,p>0?-p*.85:0)};
  const legs=(i,q,K,x)=>{const lead=i===li,Q=lead?L0:L1,on=c.on&&i!==o.to;
    if(on){// this one stands on top
      const u=smooth(.06,c.on[0],f),r=smooth(c.on[1]-.55,c.on[1],f),zt=o.d+clamp(o.depth*.5,.07,max(.08,o.depth-.09)),F=o.f0[i],sx=x*(o.style==='climb'?.30:.10),tp=o.h+.104;const X=lerp(F.x,sx,u),zm=o.d-.16,Z=lerp(lerp(F.z,max(zm,F.z),smooth(0,.52,u)),zt,smooth(.60,1,u)),Y=lerp(F.y,tp,smooth(.20,.76,u))+.12*sin(PI*Math.pow(u,1.1));let p=lerp(F.p,0,u)+.35*sin(PI*u)*(1-u);if(r>0){p=.95*r}
      inv(X,Y+(r>0?.074*(cos(p)-1)+.089*sin(p):0),Z+(r>0?.089*(1-cos(p)):0));foot(q,L3[0],L3[1],L3[2],p,x*(o.style==='climb'?.45:.12)*u,p>0?-p*.8:0);const w=smooth(c.on[1]-.02,c.on[1]+.10,f);if(w>0){const x0=V[q],y0=V[q+1],z0=V[q+2],p0=V[q+3],u2=smooth(c.on[1]-.02,3,f);foot(q,lerp(x0,x*g.wb,u2),lerp(y0,Q.y,u2)+(o.style==='climb'?.24:.14)*sin(PI*Math.pow(u2,.75)),lerp(z0,Q.z,u2),lerp(p0,Q.p,u2),0,Q.toe*u2)}return}
    const k=q===12?56:61;const gu=1-smooth(o.tK-.01,lk+.05,t),grd=i===o.to?gu:1-smooth(0,min(.09,o.tK),t);legFK(q,K,f,lerp(.75,lead?-.05:.35,smooth(1.2,2.3,f)));const an=V[q+3];
    const FK=i===o.to?c.fa:c.fb,ov=FK?smooth(i===o.to?.62:.42,i===o.to?.92:.74,f):0;if(ov>0&&grd<.99){const a=kf(FK,f,T6),sg=c.sd?-s:x,an2=a[3];foot(q,sg*a[0],o.h+a[1]+.104-R.y,a[2],lerp(an,a[3],ov),x*a[4]*(c.sd?-s*x:1),a[3]>.3?-(a[3]-.3)*.4:0);if(lead&&e0>0){inv(x*g.wb,(o.top?o.h:o.dy)+Q.y,o.D+Q.z);const dz=min(L3[2],.66),hy_=.905+V[1]-.10,mx=.80,dy_=Math.sqrt(max(.04,mx*mx-dz*dz));V[q]=lerp(V[q],L3[0],e0);V[q+1]=lerp(V[q+1],max(L3[1],hy_-dy_),e0);V[q+2]=lerp(V[q+2],dz,e0);V[q+3]=lerp(V[q+3],Q.p,e0);V[q+4]*=1-e0;V[q+5]=lerp(V[q+5],Q.toe,e0)}else if(e>0){V[q]=lerp(V[q],x*g.wb,e);V[q+1]=lerp(V[q+1],Q.y,e);V[q+2]=lerp(V[q+2],Q.z,e);V[q+3]=lerp(V[q+3],Q.p,e);V[q+4]*=1-e;V[q+5]=lerp(V[q+5],Q.toe,e)}V[k]=1-ov;if(grd<=.002)return}
    if(grd>.002){G0(i,q);V[k]=1-grd;V[q+3]=lerp(an,V[q+3],grd)}else if(e>0){foot(q,x*g.wb,Q.y+.05*(1-e)*0,Q.z,lerp(an,Q.p,e),x*.05,Q.toe*e);V[k]=1-e}else V[k]=1};
  legs(o.to,a,c.a,xa);legs(1-o.to,b,c.b,xb);
  // settle the trunk into the run
  if(e>0){const m=(i,v)=>{V[i]=lerp(V[i],v,e)},q=li?-1:1;m(1,-g.dr-.03);m(3,g.ln*.52);m(4,-g.hy*q);m(6,g.ln*.50);m(7,(g.cy+g.hy)*q*.9);m(9,.05-g.ln*.70);m(10,-g.cy*q*.75)}
  // ---- hands
  const free=k=>{const F=kf(c.F,f,T6),w=k===s?1:-1;return[k*F[0],F[1],c.two===1?F[2]:F[2]*(k===s?-1:1)*(k===s?.6:1)]};
  for(const k of[1,-1]){const q=k>0?24:40,busy=k<0&&o.arm&&h.inHand,plant=c.hp&&!busy&&(k===s||c.two&&!o.arm);const F=free(k);let x=F[0],y=F[1],z=F[2],P=0;
    if(e>0){const sw=(k>0?1:-1)*(li?-1:1);x=lerp(x,k*.27,e);y=lerp(y,1.10,e);z=lerp(z,-.24*sw+.06,e)}
    if(plant){// down flat as soon as the arm is long enough, and off again when it no longer is
      spot(o,k,c,hk);inv(hk[0],hk[1],hk[2]);const th=V[3]+V[6]*.5,ro=V[5]+V[8]*.5,l=.50,sx=V[0]-l*sin(ro)*cos(th)+k*.175*cos(ro),sy=.905+V[1]+l*cos(th)*cos(ro)+k*.175*sin(ro),sz=V[2]+l*sin(th)-k*.175*sin(V[4]+V[7]*.8),ds=hyp(sx-L3[0],sy-L3[1],sz-L3[2]),ah=L3[2]>sz;o.ds=o.ds||{};o.ds[k]=ds;
      P=(1-smooth(.575,ah?1.75:1.10,ds))*smooth(.02,.34,f)*(1-smooth(2.1,2.6,f));o.hw=o.hw||{};o.hw[k]=P>.97?1:0;x=lerp(x,L3[0],P);y=lerp(y,L3[1],P)+(ah?.10*sin(PI*P):0);z=lerp(z,L3[2],P)}
    if(busy&&!gun){// what he holds stays up and out of the way of his legs, the point behind him
      const w=smooth(.05,.6,f)*(1-smooth(2.35,2.95,f)),big=o.arm===2;if(bar){/* the muzzle up and away from the box */const lg=h.arm.gun==='long',D=lg?[-.42,.86,.28]:[-.22,.80,.56],U=lg?[-.12,.26,-.96]:[0,.57,-.82],[c_,q_]=bar;hand(q,-.34-.05*w,lerp(1.10,1.22,w),lerp(.28,.20,w),-.95,-.45,-.35,1,D.map((d,i)=>d*c_-U[i]*q_),D.map((d,i)=>d*q_+U[i]*c_));V[q+15]=.85;continue}
      hand(q,-.36-.05*w,lerp(1.10,big?1.30:1.24,w),lerp(.25,.14,w),-.95,-.35,-.45,1,big?[-.10,.62,.78]:[-.30,.20,.93],big?[-.42,.72,-.55]:[-.52,.80,-.30]);V[q+15]=.85;continue}
    const rot=c.hz?[[.55,-.25,-.80],[-.75,.1,-.65]]:[PD,PB];hand(q,x,y,z,k,c.hz?.1:-.25,-.65,lerp(.35,.10,P),mir([lerp(.10,rot[0][0],P),lerp(-.55,rot[0][1],P),lerp(.83,rot[0][2],P)],k),mir([lerp(-.80,rot[1][0],P),lerp(.45,rot[1][1],P),lerp(.2,rot[1][2],P)],k));V[q+8]=max(.35,P);if(plant){o.pw=o.pw||{};o.pt=o.pt||{1:new Float64Array(12),[-1]:new Float64Array(12)};o.pw[k]=P;const H=o.pt[k];H[0]=L3[0];H[1]=L3[1];H[2]=L3[2];for(let i=0;i<3;i++){H[3+i]=V[q+3+i];H[6+i]=V[q+9+i];H[9+i]=V[q+12+i]}}V[k>0?74:75]=.14*P}
  V[66]=.10*smooth(.5,1,f)*(1-smooth(2,2.6,f))},
 /** last word, after the blending: a hand that is on top is exactly on top */
 last(q,h,P){const o=q.o,K=kit();if(!o.pw||h.dist>24)return;for(const k of[1,-1]){const w=o.pw[k]||0;if(w<.02)continue;const n=k>0?'L':'R',I=K.I[n],H=o.pt[k],ur=smooth(0,.96,w),up=!o.pd?.[k],u=up?ur:1;K.fk(P,0,5);K.fk(P,I.sh,I.h+1);const cq=K.W[2],cx=K.X[2];if(w>.97)(o.pd=o.pd||{})[k]=1;
   // from where the hand was when it set out; only the palm travels, the elbow follows. When it lets go the joints go back to the pose
   let c=o.c0?.[k];if(!c){c=(o.c0=o.c0||{})[k]={q:new Quaternion(),p:new Vector3(),e:new Vector3(),g:0,j:[I.sh,I.u,I.f,I.h].map(i=>P.q[i].clone())};c.q.copy(cq).conjugate().multiply(K.W[I.h]);c.p.copy(K.GRIP[n].p).applyQuaternion(K.W[I.h]).add(K.X[I.h]).sub(cx).applyQuaternion(hP.copy(cq).conjugate());c.e.copy(K.X[I.f]).sub(K.X[I.u]).normalize().applyQuaternion(hP)}
   const J=[I.sh,I.u,I.f,I.h];if(!up)for(let i=0;i<4;i++)jb[i].copy(P.q[J[i]]);for(let i=0;i<4;i++)P.q[J[i]].copy(c.j[i]);K.fk(P,I.sh,I.h+1);tV.copy(c.p).applyQuaternion(cq).add(cx);hQ.copy(cq).multiply(c.q);eV.copy(c.e).applyQuaternion(cq);
   K.basisQ(hP,pV.set(H[6],H[7],H[8]),bV.set(H[9],H[10],H[11])).multiply(K.GRIP[n].qi);const d=hQ.dot(hP);if(!c.g)c.g=d<0?-1:1;{const q=hQ,th=Math.acos(clamp(d*c.g,-1,1)),sn=sin(th);let v=1-u,g=u;if(sn>.02){v=sin(v*th)/sn;g=sin(g*th)/sn}g*=c.g;q.set(q.x*v+hP.x*g,q.y*v+hP.y*g,q.z*v+hP.z*g,q.w*v+hP.w*g).normalize()}
   tV.lerp(pV.set(H[0],H[1],H[2]),u);eV.multiplyScalar(1-u*.7).addScaledVector(pV.set(H[3],H[4],H[5]).normalize(),u);reArm(P,n,tV,eV,hQ,.12);if(!up)for(let i=0;i<4;i++)P.q[J[i]].copy(jb[i].slerp(P.q[J[i]],ur))}},
 /** the first foot is down: the stride goes on from here, the knees take what is left of the fall */
 out(q,h){const o=q.o,v=o.ve,lo=h.loco;lo.run=o.li+1;lo.mode='plant';lo.sk=0;const f=max(0,o.Y-(o.top?o.h:o.dy));h.lndV=max(h.lndV,clamp(Math.sqrt(2*G*f)*.62,.6,7));h.ph=Math.floor(h.ph)+(o.li?.5:0)+.012}};
delete ACTS.vault;ACTS.vault={held:false,get dur(){const o={...A.vault.def};A.vault.init(o);return o.dur}};
/** short name of a vault for the others in the room (at most 24 letters, digits, _ and -), and back */
const B=x=>Math.round(clamp(x*20,-31,1200)+40).toString(36).padStart(2,'0'),U=s=>(parseInt(s,36)-40)/20;
export const vaultWord=o=>'vt_'+VAULTS.indexOf(o.style)+(o.side<0?'r':o.side>0?'l':'n')+o.arm+[o.h,o.d,o.depth,o.dy,o.D,o.v].map(B).join('');
export function vaultRead(w){const m=/^vt_(\d)([rln])([012])([0-9a-z]{12})$/.exec(w);if(!m)return null;const n=[0,2,4,6,8,10].map(i=>U(m[4].slice(i,i+2))),st=VAULTS[+m[1]];if(!st||n.some(x=>!isFinite(x))||n[0]<0||n[0]>1.6||n[4]>9)return null;const[h,d,depth,dy,D,v]=n;return{style:st,side:m[2]==='r'?-1:m[2]==='l'?1:0,arm:+m[3],h,d,depth,dy,dist:D,v}}
/** what his hands hold just now: 0 nothing, 1 the right one is full, 2 a weapon for two fists */
export const vaultArm=h=>!(h.inHand&&h.dw>.3)?0:/^(greatsword|axe|trident|rifle|blunderbuss|volley|harpoon|mortar|jelly)$/.test(h.arm?.id)?2:1;
/** choose for the game: r from vaultProbe, v m/s, auto = he only ran at it. null: not this time */
export function vaultPick(r,{v,arm,auto,out}){let st=vaultStyle({h:r.h,depth:r.depth,v,arm});let side=r.side;const no=!r.hl&&!r.hr;
  // which hand has something to lean on, and which way have the legs room
  if(!side)side=!r.hl&&r.hr?-1:r.hl&&!r.hr?1:0;if(arm)side=1;if(st==='speed'&&(r.tight||arm&&r.side<0||side>0&&!r.hl||side<0&&!r.hr))st=r.hl&&(r.hr||arm)?(arm?'dash':'kong'):r.h<.95?'hurdle':'dash';if((st==='kong'&&!(r.hl&&r.hr)||W[st].hd&&no)&&r.h<.95&&r.depth<1)st='hurdle';const run=v>=4.4;let L=null,bq=9;if(r.lands.length){const drop=-r.lands[0].f,w=vaultReach(st,r.h,v,drop);for(const l of r.lands){if(l.f<(auto?-1.95:-2.45)||run&&l.s<.60&&r.lands.length>2)continue;const q=Math.abs(l.s-w)+(l.s>w?.15:0);if(q<bq){bq=q;L=l}}}
  if(!L){if(!run||!r.up||r.h<.36)return null;st='up';L=r.up}return vaultPlan(r,{v,arm,style:st,land:L,side,out})}
