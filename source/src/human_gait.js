// Who moves how: one table of builds, stances, walks and runs for everybody who is not the captain, and the layer that puts them on the body.
// The skeleton is the same for all. A build is colour-free shape (shader: breadth, limbs, belly), the size of the whole trunk over the hips, and of the head.
// Feet are left to the walking machine in human_move.js: a stride of another length only changes how often he steps, so nobody slides.
import { sat, lerp, smooth, damp, clamp } from './util.js';
import { kit } from './human_clips.js';
const {sin,cos,abs,PI,max,min}=Math,TAU=PI*2;
// ---------------------------------------------------------------- walk: factors on the common gait (1 = as it is), then things added
// L stride  D ground time(+)  sx hip shift  rl hip roll  hy hip turn  cy chest turn  A bob  aA arm swing  el elbow bend(+)  aO arm carried forward(+)  yk knee height  po,pf heel strike and push-off  wb feet apart(+ m)  ln lean(x)
// cr lower(m)  hu hunch  ch chin down  sr shoulder roll  ab arms off the body  li limp(m)  hd head tilt  jt twitch  st stamp(m)
const W0={L:1,D:0,sx:1,rl:1,hy:1,cy:1,A:1,aA:1,el:0,aO:0,yk:1,po:1,pf:1,wb:0,ln:1,cr:0,hu:0,ch:0,sr:0,ab:0,li:0,hd:0,jt:0,st:0},WK=Object.keys(W0),w=o=>{const r={...W0,...o};return WK.map(k=>r[k])},WI={};WK.forEach((k,i)=>WI[k]=i);
/** f [left x,z,yaw, right x,z,yaw]  y lower  z ahead  p hips pitch  hy hip turn  c chest turn  hu hunch  ch chin down  r side bend  ht hr head turn, roll  ab,up,el arms  arm: where idle hands go  bo,br bounce and its speed  jt twitch  sw sway */
const S0={f:null,y:0,z:0,x:0,p:0,hy:0,c:0,hu:0,ch:0,r:0,ht:0,hr:0,ab:0,up:0,el:0,arm:null,bo:0,br:1.6,jt:0,sw:0},s=o=>({...S0,...o});
const N0=s({}),F0=[0,0,0,0];
/** bd breadth, limbs, belly · top trunk against legs · hd head · sz height · face [brow up, frown, smile, lids, jaw] at rest */
const A=o=>({bd:F0,top:1,hd:1,sz:1,ft:1,W:w({}),R:w({}),S:N0,G:N0,Q:N0,face:[0,0,0,0,0],...o});
const BF=[-.15,.85,-.35,.12,.0];
export const ARCH={
 // ---- fighters
 deckhand:A({bd:[.02,.05,.0],top:1.01,W:w({L:.97,sx:1.55,rl:1.7,hy:1.2,cy:1.25,A:1.1,aA:1.25,hu:.10,ch:-.03,sr:.050,ab:.07,wb:.015}),R:w({L:.96,sx:1.4,rl:1.3,cy:1.15,aA:1.15,hu:.10,ch:-.04,sr:.045,ab:.11,ln:1.05}),
  S:s({f:[.15,.02,.38,-.13,-.02,-.42],y:.012,x:.030,p:-.03,hu:.11,ch:-.02,r:.05,hr:-.05,ab:.06,arm:'belt'}),Q:s({f:[.14,.10,.2,-.15,-.10,-.5],y:.05,hu:.14,ch:-.10,arm:'hilt'}),G:s({f:[.17,.17,.35,-.19,-.17,-.55],y:.055,c:-.05,hu:.12,ch:-.05,r:.04,ab:.12,el:.3,bo:.013,br:2.3,sw:.030}),face:[0,.25,.12,.05,0]}),
 rogue:A({bd:[-.075,-.07,-.0],top:.955,hd:1.03,sz:.985,W:w({L:.72,sx:.6,rl:.5,hy:.8,cy:.6,A:.35,aA:.45,el:.55,aO:.10,yk:.85,po:.25,pf:.75,cr:.105,hu:.30,ch:-.22,ab:.10,ln:1.2}),R:w({L:.86,sx:.6,rl:.6,cy:.7,A:.6,aA:.55,el:-.10,aO:-.42,cr:.05,hu:.20,ch:-.14,ab:.16,ln:1.35,po:.4}),
  S:s({f:[.13,.09,.30,-.14,-.10,-.45],y:.075,p:.10,hu:.24,ch:-.20,c:-.10,ab:.08,up:-.05,el:.45,arm:'dagger',bo:.004,br:1.9,jt:.02}),Q:s({f:[.14,.14,.25,-.16,-.16,-.5],y:.17,p:.18,hu:.26,ch:-.32,arm:'dagger',jt:.02}),G:s({f:[.15,.22,.15,-.17,-.22,-.75],y:.150,p:.16,hy:-.10,hu:.24,ch:-.30,bo:.018,br:3.6,sw:.050}),face:[.1,.25,.45,.22,0]}),
 brute:A({bd:[.155,.17,.05],top:1.095,hd:.93,sz:1.035,W:w({L:.90,D:.035,sx:2.1,rl:2.0,hy:.75,cy:1.45,A:1.7,aA:.85,el:.15,wb:.045,cr:.020,hu:.10,ch:.0,sr:.125,ab:.13,st:.014,po:1.2}),R:w({L:.92,D:.03,sx:2.4,rl:1.9,hy:.85,cy:1.3,A:1.5,aA:.85,wb:.040,cr:.025,hu:.12,ch:-.06,sr:.110,ab:.16,st:.018,ln:.95}),
  S:s({f:[.225,.03,.62,-.225,.0,-.62],y:.040,p:-.04,hu:.03,ch:.05,ab:.23,up:-.16,el:.10,arm:'knuckles',bo:.006,br:1.15,sw:.022}),Q:s({f:[.22,.12,.5,-.22,-.08,-.6],y:.06,hu:.12,ch:-.02,ab:.24}),G:s({f:[.235,.16,.45,-.235,-.14,-.70],y:.075,hu:.10,ch:-.04,ab:.16,bo:.010,br:1.3,sw:.034}),face:[-.1,.75,-.45,.12,.06]}),
 marksman:A({bd:[.0,-.04,.0],top:.985,sz:1.035,W:w({L:1.05,sx:.5,rl:.6,hy:.75,cy:.45,A:.85,aA:.55,el:-.05,hu:-.07,ch:-.05,ab:.01,ln:.6}),R:w({L:1.02,sx:.6,rl:.7,cy:.7,aA:.85,hu:-.03,ln:.70}),
  S:s({f:[.085,.055,.62,-.095,-.045,-.35],y:-.006,x:.012,hy:.20,c:.14,hu:-.09,ch:-.10,ht:-.10,hr:-.03,arm:'lapel'}),Q:s({f:[.09,.08,.2,-.12,-.08,-.7],hu:-.03,ch:-.04,arm:'hilt'}),G:s({f:[.09,.16,.20,-.13,-.16,-1.05],y:.030,hu:-.05,ch:-.06,bo:.005,br:1.5}),face:[.45,.15,.25,.20,0]}),
 soldier:A({bd:[.03,.03,.0],top:1.01,sz:1.01,W:w({L:1.0,sx:.55,rl:.6,hy:.8,cy:.6,A:.9,aA:1.0,el:-.08,hu:-.05,ch:-.02,ln:.7}),R:w({L:1.0,cy:.8,rl:.8,aA:.95,el:.05,hu:-.02,ln:.85}),
  S:s({f:[.085,.0,.42,-.085,.0,-.42],y:-.008,hu:-.07,ch:-.03,arm:'clasp'}),Q:s({f:[.11,.08,.2,-.13,-.08,-.6],y:.03,hu:.02,ch:-.05,arm:'hilt'}),G:s({f:[.12,.18,.15,-.14,-.18,-.85],y:.060,hu:.02,ch:-.04,bo:.007,br:1.8,sw:.012}),face:[0,.40,-.15,.05,0]}),
 officer:A({bd:[.015,-.03,.0],top:.99,sz:1.045,W:w({L:1.06,sx:.45,rl:.55,hy:.7,cy:.40,A:.8,aA:.50,hu:-.10,ch:-.09,ln:.5}),R:w({L:1.02,cy:.6,aA:.8,hu:-.05,ln:.6}),
  S:s({f:[.080,.05,.55,-.085,-.04,-.35],y:-.008,hy:.18,c:.10,hu:-.11,ch:-.13,ht:-.06,arm:'clasp'}),Q:s({f:[.09,.08,.2,-.12,-.08,-.7],hu:-.05,ch:-.08,arm:'hilt'}),G:s({f:[.06,.22,.12,-.08,-.22,-1.25],y:.045,hu:-.06,ch:-.09,bo:.006,br:1.9}),face:[.55,.20,.05,.25,0]}),
 drowned:A({bd:[.045,.03,.09],top:1.03,hd:1.0,W:w({L:.66,D:.05,sx:1.9,rl:1.5,hy:.7,cy:.7,A:.7,aA:.30,el:.35,aO:.42,yk:.45,po:.3,pf:.6,cr:.035,hu:.24,ch:.06,sr:.05,ab:.10,li:.045,hd:.26,jt:.02}),R:w({L:.80,D:.03,sx:1.7,rl:1.4,cy:.8,aA:.35,el:.2,aO:.62,yk:.8,cr:.03,hu:.22,ch:-.12,sr:.06,ab:.14,li:.04,hd:.20,jt:.03,ln:1.2}),
  S:s({f:[.13,-.06,.1,-.15,.08,-.5],y:.030,x:-.02,p:.04,hu:.26,ch:.10,r:-.08,hr:.28,ab:.06,up:-.18,el:.15,bo:.006,br:.9,sw:.045,jt:.012}),Q:s({hu:.22,ch:-.15,hr:.2,up:-.3,el:.3,sw:.03}),G:s({f:[.16,.10,.2,-.18,-.12,-.5],y:.060,hu:.22,ch:-.12,r:-.06,hr:.20,up:-.45,el:.25,ab:.1,bo:.010,br:1.1,sw:.060,jt:.02}),face:[0,.2,-.6,.30,.42]}),
 skeleton:A({top:1.0,W:w({L:.84,sx:1.0,rl:1.3,hy:1.3,cy:1.5,A:1.3,aA:1.35,el:.12,yk:1.35,hu:.05,ch:-.05,sr:.03,ab:.09,jt:.055}),R:w({L:.88,cy:1.4,rl:1.3,aA:1.1,yk:1.1,hu:.08,ab:.13,jt:.05}),
  S:s({f:[.12,.05,.3,-.14,-.05,-.3],y:.022,hu:.06,r:.09,hr:-.16,ab:.10,up:-.05,el:.25,bo:.004,br:2.2,jt:.055}),Q:s({hu:.1,ch:-.15,jt:.05}),G:s({f:[.17,.16,.3,-.18,-.16,-.6],y:.055,hu:.10,ch:-.10,r:.05,ab:.18,el:.5,bo:.014,br:2.9,sw:.02,jt:.060}),face:[0,0,0,0,.20]}),
 cultist:A({bd:[-.03,-.05,.0],top:.985,sz:1.02,W:w({L:.70,sx:.35,rl:.3,hy:.5,cy:.3,A:.18,aA:.12,yk:.55,po:.35,pf:.6,cr:.015,hu:.13,ch:.10}),R:w({L:.80,sx:.4,rl:.4,cy:.5,A:.4,aA:.4,aO:-.35,hu:.18,ch:-.05,ln:1.3}),
  S:s({f:[.075,.0,.15,-.075,.0,-.15],hu:.12,ch:.20,arm:'sleeves',sw:.030,br:.8}),Q:s({hu:.12,ch:-.05,arm:'sleeves'}),G:s({f:[.12,.14,.1,-.13,-.16,-.6],y:.045,hu:.12,ch:-.05,hr:.10,bo:.008,br:1.0,sw:.045}),face:[.2,.0,.35,.1,.05]}),
 burned:A({bd:[.055,.07,.0],top:1.035,hd:.98,W:w({L:.88,sx:1.6,rl:1.4,cy:1.4,A:1.3,aA:.9,el:.45,hu:.22,ch:-.14,sr:.075,ab:.24,cr:.03,jt:.03}),R:w({L:.92,sx:1.5,cy:1.3,aA:1.0,el:.1,hu:.24,ch:-.18,sr:.07,ab:.28,ln:1.25,jt:.03}),
  S:s({f:[.17,.05,.4,-.17,-.05,-.4],y:.050,hu:.22,ch:-.12,ab:.22,el:.5,up:-.05,bo:.012,br:2.6,sw:.02,jt:.03}),Q:s({y:.07,hu:.24,ch:-.2,ab:.2,el:.5,jt:.03}),G:s({f:[.19,.19,.3,-.20,-.17,-.6],y:.090,hu:.22,ch:-.18,ab:.24,el:.5,bo:.020,br:3.1,sw:.045,jt:.03}),face:[-.1,.9,.35,0,.22]}),
 // ---- town
 folk:A({W:w({L:.95,aA:.9}),R:w({}),S:s({hu:.02,arm:'hip'}),face:[.1,0,.2,0,0]}),
 elder:A({bd:[-.035,-.09,.02],top:.965,hd:1.03,sz:.955,W:w({L:.60,D:.05,sx:1.2,rl:.7,cy:.5,A:.6,aA:.35,yk:.5,po:.4,pf:.55,cr:.045,hu:.50,ch:-.26,aO:.16,el:.25}),R:w({L:.72,cr:.03,hu:.42,ch:-.24,aA:.6}),S:s({f:[.10,.03,.3,-.11,-.03,-.35],y:.035,p:.06,hu:.44,ch:-.22,arm:'cane'}),face:[.2,.2,.1,.22,.02]}),
 stout:A({bd:[.095,.09,.125],top:1.04,hd:.985,sz:.975,W:w({L:.76,sx:1.8,rl:1.5,hy:1.1,cy:1.0,A:1.1,aA:.8,wb:.030,hu:-.08,ch:.05,sr:.045,ab:.13}),R:w({L:.84,sx:1.9,sr:.05,ab:.16,wb:.02}),S:s({f:[.15,.02,.5,-.15,.0,-.5],p:-.06,hu:-.07,ch:.05,ab:.20,arm:'akimbo'}),face:[.2,0,.45,.1,0]}),
 dockhand:A({bd:[.025,.07,-.0],top:1.02,W:w({L:.80,D:.03,sx:1.5,rl:1.1,cy:.8,A:.8,aA:.65,yk:.6,pf:.75,hu:.17,ch:.02,sr:.045,ab:.05}),R:w({L:.92,hu:.12}),S:s({f:[.16,.03,.4,-.11,-.03,-.3],x:.035,hu:.14,ch:.02,r:.07,arm:'belt'}),face:[0,.2,-.1,.18,0]}),
 smith:A({bd:[.13,.17,.06],top:1.075,hd:.95,sz:1.01,W:w({L:.90,sx:1.8,rl:1.5,cy:1.2,A:1.3,aA:.85,wb:.03,hu:.08,sr:.08,ab:.12}),R:w({sr:.08,ab:.14}),S:s({f:[.19,.03,.5,-.19,.0,-.5],hu:.05,ab:.18,arm:'akimbo'}),face:[-.1,.45,.0,.05,0]}),
 gent:A({bd:[.0,-.04,.02],top:.985,sz:1.025,W:w({L:1.0,sx:.5,rl:.6,cy:.45,A:.8,aA:.55,hu:-.08,ch:-.07,ln:.5}),R:w({ln:.7}),S:s({f:[.08,.06,.6,-.09,-.04,-.3],hy:.15,c:.08,hu:-.08,ch:-.09,arm:'lapel'}),face:[.4,.1,.15,.2,0]}),
 lad:A({bd:[-.045,-.07,0],top:.975,hd:1.045,sz:.945,W:w({L:.90,A:1.9,rl:1.2,cy:1.2,aA:1.4,yk:1.2,hu:-.02}),R:w({A:1.3,yk:1.1}),S:s({f:[.11,.07,.3,-.12,-.05,-.4],r:-.04,ch:-.04,arm:'hip',bo:.006,br:2.4}),face:[.45,0,.5,0,0]}),
 peg:A({bd:[.03,.03,.04],top:1.02,W:w({L:.70,D:.04,sx:1.8,rl:1.6,cy:.8,A:.6,aA:.8,hu:.12,sr:.06,ab:.10,li:.070}),R:w({L:.80,li:.06,sr:.06}),S:s({f:[.13,.10,.2,-.12,-.06,-.35],x:-.045,hu:.10,r:-.08,arm:'post'}),face:[0,.4,-.2,.15,0]}),
 lady:A({bd:[-.02,-.05,0],sz:.985,W:w({L:.86,sx:1.5,rl:1.9,hy:1.5,cy:.8,aA:.7,wb:-.030,hu:-.04}),R:w({L:.9,rl:1.3}),S:s({x:.035,r:.06,hu:-.03,arm:'hip'}),face:[.35,0,.3,.05,0]}),
 maid:A({bd:[.0,-.01,.02],sz:.96,W:w({L:.78,rl:1.3,hy:1.2,cy:.9,aA:.9,A:1.1}),R:w({L:.88}),S:s({f:[.09,.03,.25,-.09,-.02,-.25],hu:.03,arm:'clasp'}),face:[.25,0,.4,0,0]}),
 // ---- bosses: their weapon holds already carry a guard, so only the way they walk is here
 b_crake:A({face:BF,W:w({L:.78,D:.04,sx:1.9,rl:1.7,cy:1.2,A:1.4,aA:.6,wb:.025,hu:.14,ch:-.06,sr:.09,ab:.10,li:.040,hd:.07,st:.014,yk:.7}),R:w({L:.90,sx:1.6,rl:1.5,hu:.16,sr:.09,li:.03,st:.012})}),
 b_widow:A({face:BF,W:w({L:.96,sx:1.5,rl:1.9,hy:1.7,cy:.8,A:.7,aA:.6,wb:-.045,hu:-.05,ch:.05,po:.6}),R:w({L:1.0,rl:1.2,hy:1.2,wb:-.02,ln:1.2})}),
 b_hale:A({face:BF,W:w({L:1.04,sx:.4,rl:.5,cy:.35,A:.8,aA:.4,hu:-.08,ch:-.07,ln:.5}),R:w({L:1.0,hu:-.04,ln:.7})}),
 b_ned:A({face:BF,W:w({L:.92,sx:2.0,rl:1.8,hy:1.4,cy:1.6,A:1.4,aA:1.1,wb:.03,hu:.08,ch:-.08,sr:.10,ab:.18,hd:-.06}),R:w({L:.96,sx:1.6,cy:1.4,hu:.16,ch:-.12,sr:.09,ab:.22,ln:1.2})}),
 b_hangman:A({face:BF,W:w({L:.82,D:.05,sx:2.0,rl:1.7,cy:1.0,A:1.6,aA:.6,wb:.05,hu:.16,ch:.06,sr:.10,ab:.10,hd:.10,st:.020,yk:.8}),R:w({L:.88,sx:2.0,rl:1.6,A:1.4,hu:.16,sr:.10,st:.020})}),
 b_tidecaller:A({face:BF,W:w({L:.62,sx:.3,rl:.3,hy:.4,cy:.3,A:.12,aA:.3,yk:.4,po:.3,pf:.5,hu:.10,ch:.08}),R:w({L:.72,sx:.4,rl:.4,A:.3,cy:.5,hu:.14,ln:1.2})}),
 b_king:A({face:BF,W:w({L:.90,D:.03,sx:1.5,rl:1.0,hy:.9,cy:.7,A:1.3,aA:.6,hu:-.03,ch:.10,sr:.055,st:.012,wb:.02}),R:w({L:.94,sx:1.4,cy:.9,hu:.08,ch:.02,sr:.06,st:.012})})};
for(const k in ARCH)ARCH[k].id=k;
/** the named townspeople keep the body the casting gave them; this is how they carry it */
const CASTA={ines:'elder',marisol:'elder',nell:'maid',osric:'lad',colette:'lady',bastien:'stout',salvo:'gent',tobias:'smith',bo:'stout'};
/** role (+ the look he drew) -> [archetype, build archetype] */
const ROLE={
 crew:v=>[['deckhand'],['dockhand','stout'],['deckhand','lad'],['deckhand','lady'],['deckhand'],['dockhand']][v],
 pirate:v=>[['deckhand'],['rogue'],['brute'],['rogue','lady'],['deckhand','marksman'],['brute'],['rogue']][v],
 navy:v=>[['soldier'],['soldier','deckhand'],['soldier','brute_']][v],marine:v=>[['soldier'],['soldier','deckhand'],['officer']][v],officer:()=>['officer'],
 guard:v=>[['deckhand'],['soldier','deckhand'],['soldier'],['deckhand','lady'],['soldier','lady'],['soldier','lady']][v],
 drowned:()=>['drowned'],skeleton:()=>['skeleton'],cultist:()=>['cultist'],burned:v=>[['burned'],['burned','rogue'],['burned','deckhand']][v],
 merchant:v=>['stout','gent'][v]?[['stout'],['gent']][v]:['folk'],
 townsman:v=>[['elder'],['dockhand'],['stout'],['gent'],['peg'],['dockhand'],['gent','stout_'],['smith'],['lad'],['dockhand']][v],
 townswoman:v=>[['maid'],['lady'],['maid','stout_'],['lady'],['lady'],['elder','stout_'],['maid'],['lady'],['maid']][v]};
const HALF={brute_:[.07,.08,.02],stout_:[.05,.05,.08]};
export function archOf(role,v,cast){if(cast)return cast.boss?[ARCH['b_'+role]||ARCH.soldier,null]:[ARCH[CASTA[role]]||ARCH.folk,null];const r=ROLE[role]?.(v)||['folk'],a=ARCH[r[0]];return[a,r[1]?ARCH[r[1]]||{...a,bd:HALF[r[1]]||a.bd}:a]}
/** put a build on: once, when he is made. The size of the trunk is a plain scale of one joint, so both hands stay together on a weapon and all clothes follow */
export function build(h,b,own){const u=h.mat0.userData.u?.uBd?.value,n=h.npc;if(b&&!own){const j=(h.r()-.5);if(u){u.x=b.bd[0]+u.x*.35;u.y=b.bd[1]+u.y*.35;u.z=b.bd[2]+u.z*.4}n.top=b.top+j*.012;n.hd=b.hd;h.sz*=b.sz;h.group.scale.setScalar(1)}else{n.top=1;n.hd=1}n.bx=u?u.x:0;n.bz=u?u.z:0}
// ---------------------------------------------------------------- the walk
const M=new Float64Array(WK.length);
/** factors for this speed; called right after the common gait was looked up. Also keeps stride and size in step: a man half as big again takes strides half as long again */
export function gaitOn(h,g,v,dt){const n=h.npc,a=n.a,r=smooth(1.9,3.7,v),k=n.gk,z=h.sz||1;for(let i=0;i<M.length;i++)M[i]=a.W[i]+(a.R[i]-a.W[i])*r;n.run=r;
  if(k>.001){const m=i=>1+(M[i]-1)*k;let L=g.L*m(0);if(z>1.15||z<.93)L*=1;g.L=L;g.D=min(.72,g.D+M[1]*k);g.sx*=m(2);g.rl*=m(3);g.hy*=m(4);g.cy*=m(5);g.A*=m(6);g.aA*=m(7);g.el+=M[8]*k;g.aO-=M[9]*k;g.yk*=m(10);g.y2*=lerp(1,min(1,M[10]*1.1),k);g.po*=m(11);g.pf*=m(12);g.wb=max(.022,g.wb+M[13]*k);g.ln*=m(14)}
  // the machine measures strides in his own size, the caller speed in metres
  if(z!==1&&v>.01&&h.nt<.5)h.ph+=v*dt/g.L*(1/z-1)}
const nz=(t,k)=>{const f=Math.floor(t),u=t-f,a=sin(f*12.9898+k*78.233)*43758.5453,b=sin((f+1)*12.9898+k*78.233)*43758.5453,x=a-Math.floor(a)-.5,y=b-Math.floor(b)-.5;return u<.25?lerp(x,y,u*4)*2:y*2};
/** trunk, hips and where the feet belong. rest / guard: how much of him stands at ease or on guard */
export function bodyOn(h,P,t,dt,wm,rest,quiet,guard){const n=h.npc,a=n.a,{EP}=kit(),k=n.gk,sd=n.sd;
  if(wm>.002&&k>.001){const w_=wm*k,q=TAU*h.ph,s1=sin(q),sl=sin(q-.45),c2=cos(2*q-1.2),sr=M[WI.sr]*w_,hu=M[WI.hu]*w_,li=M[WI.li]*w_,st=M[WI.st]*w_,jt=M[WI.jt]*w_;
    P.h.y-=M[WI.cr]*w_;if(li>0){const d=sat(-sin(q-.35)*sd);P.h.y-=li*d*d;P.h.x-=sd*li*.55*d;EP(P,0,li*1.2*d,0,-sd*li*2.2*d)}if(st>0){const u=((h.ph*2)%1+1)%1;P.h.y-=st*Math.exp(-u*7)*sat(u*18)}
    P.h.z-=.10*hu;EP(P,1,hu*.42,0,-sr*.45*sl);EP(P,2,hu*.58,sr*.35*cos(q),-sr*.75*sl);const ch=M[WI.ch]*w_;EP(P,3,-hu*.38+ch*.4,0,sr*.4*sl+M[WI.hd]*w_*.4*sd);EP(P,4,-hu*.42+ch*.6,0,sr*.5*sl+M[WI.hd]*w_*.6*sd);
    if(jt>0){const T=t*7;EP(P,2,jt*nz(T,n.k),jt*nz(T,n.k+3),0);EP(P,4,jt*1.2*nz(T,n.k+5),jt*2*nz(T,n.k+7),jt*nz(T,n.k+9))}}
  if(rest>.002)stand(h,P,t,a.S,rest*(1-quiet),sd,EP);if(quiet>.002&&rest>.002)stand(h,P,t,a.Q,rest*quiet,sd,EP);if(guard>.002)stand(h,P,t,a.G,guard,1,EP)}
function stand(h,P,t,S,w_,sd,EP){if(w_<=0)return;const n=h.npc,T=h.fT,q=t*S.br+n.k,b=S.bo?sin(q*2):0,sw=S.sw?sin(q*.61)*.7+sin(q*.37+1)*.3:0;
  if(S.f){const f=S.f;// some stand on the other leg: the whole stance mirrored
    for(let i=0;i<2;i++){const F=T[i],m=sd<0?1-i:i,x=f[m*3]*(sd<0?-1:1),g=n.sh&&S===n.a.G?n.sh*(i?-1:1):0;F.x=lerp(F.x,x,w_);F.z=lerp(F.z,f[m*3+1]-.02+g,w_);F.yaw=lerp(F.yaw,f[m*3+2]*(sd<0?-1:1),w_)}}
  P.h.y-=(S.y+S.bo*(.5+.5*b))*w_;P.h.x+=(S.x*sd+S.sw*sw)*w_;P.h.z+=(S.z+.35*S.sw*sin(q*.83))*w_-.10*S.hu*w_;EP(P,0,S.p*w_,S.hy*sd*w_,S.sw*sw*.5*w_);
  const hu=S.hu*w_,r=(S.r*sd-S.sw*sw*.8)*w_;EP(P,1,hu*.42,S.c*sd*.45*w_-S.hy*sd*.5*w_,r*.5);EP(P,2,hu*.58,S.c*sd*.55*w_-S.hy*sd*.5*w_,r*.5);EP(P,3,-hu*.38+S.ch*.4*w_-S.p*.5*w_,S.ht*sd*.4*w_-S.c*sd*.4*w_,-r*.4+S.hr*sd*.4*w_);EP(P,4,-hu*.42+S.ch*.6*w_-S.p*.5*w_,S.ht*sd*.6*w_-S.c*sd*.6*w_,-r*.5+S.hr*sd*.6*w_);
  if(S.jt){const T_=t*2.7,j=S.jt*w_;EP(P,2,j*nz(T_,n.k)*.6,j*nz(T_,n.k+3),0);EP(P,4,j*nz(T_,n.k+5),j*3*nz(T_*.6,n.k+7),j*nz(T_,n.k+9))}}
// ---------------------------------------------------------------- arms
/** hands that find a place: [left], [right] = position, pole, curl, [finger direction, thumb direction]. Depth grows with the chest and belly */
const HANDS={belt:{L:[[.150,1.015,.185],[.9,-.2,-.5],.55,[-.75,-.55,.25],[-.2,.55,.8]],R:[[-.150,1.015,.185],[-.9,-.2,-.5],.55,[.75,-.55,.25],[.2,.55,.8]]},
 akimbo:{L:[[.215,1.045,.075],[1,.05,-.35],.62,[-.55,-.55,.45],[-.35,.3,-.85]],R:[[-.215,1.045,.075],[-1,.05,-.35],.62,[.55,-.55,.45],[.35,.3,-.85]]},hip:{one:[[.215,1.045,.075],[1,.05,-.35],.62,[-.55,-.55,.45],[-.35,.3,-.85]]},
 hilt:{L:[[.240,1.045,.225],[.9,-.35,-.6],.72,[-.35,-.75,.55],[-.2,.60,.75]]},lapel:{R:[[-.040,1.285,.225],[-.9,-.55,-.2],.55,[.88,.30,.22],[-.25,.90,.25]]},
 clasp:{L:[[.040,.985,-.150],[.85,-.1,-.75],.5,[-.85,-.4,-.2],[.2,.3,-.9]],R:[[-.035,.965,-.172],[-.85,-.1,-.75],.5,[.85,-.4,-.2],[-.2,.3,-.9]]},
 dagger:{L:[[.170,1.05,.235],[.8,-.6,-.6],.55,[-.45,-.35,.8],[-.1,.85,.4]],R:[[-.185,1.02,.225],[-.8,-.6,-.6],.62,[.45,-.35,.8],[.1,.85,.4]]},
 knuckles:{L:[[.355,.800,.165],[.95,.1,-.55],.72,[-.35,-.92,.2],[-.75,.25,.55]],R:[[-.355,.800,.165],[-.95,.1,-.55],.72,[.35,-.92,.2],[.75,.25,.55]]},
 sleeves:{L:[[-.045,1.135,.255],[.95,-.45,.05],.40,[-.97,.10,.22],[.05,.95,.2]],R:[[.045,1.120,.285],[-.95,-.45,.05],.40,[.97,.10,.22],[-.05,.95,.2]]},
 cane:{L:[[.055,1.0,-.140],[.85,-.1,-.75],.5,[-.85,-.4,-.2],[.2,.3,-.9]]},post:{one:[[.215,1.045,.075],[1,.05,-.35],.62,[-.55,-.55,.45],[-.35,.3,-.85]]}};
/** a further bend of the elbow, about its own hinge */
const bend=(q,a)=>{const s=sin(a/2),c=cos(a/2),x=q.x,y=q.y,z=q.z,w=q.w;q.set(x*c+w*s,y*c+z*s,z*c-y*s,w*c-x*s)};
let p_,l_,q_,e_,b_;const mv3=()=>{const V=kit().BP[0].constructor;p_=new V();l_=new V();e_=new V();b_=new V();q_=new (kit().scratch.q[0].constructor)()};
const put=(P,s,H,w_,mir,n)=>{const{armIK,basisQ,GRIP}=kit(),k=mir?-1:1,p=H[0],o=H[1],e=H[3],b=H[4];p_.set(p[0]*k*(1+n.bx*.8+n.bz*.35),p[1],p[2]+(p[2]>.1?n.bx*.12+n.bz*.22:p[2]<-.1?-n.bx*.10:0));l_.set(o[0]*k,o[1],o[2]);const{BP,W,X}=kit();p_.sub(BP[1]).applyQuaternion(W[1]).add(X[1]);e_.set(e[0]*k,e[1],e[2]).applyQuaternion(W[1]);b_.set(b[0]*k,b[1],b[2]).applyQuaternion(W[1]);basisQ(q_,e_,b_).multiply(GRIP[s].qi);armIK(P,s,p_,l_,q_,w_,H[2])};
/** after the common arms: how far they hang from this body, and idle hands. fr: 1 = the right hand is free too */
export function armsOn(h,P,t,dt,wm,rest,quiet,guard,fr){const n=h.npc,a=n.a,{EP,I,fk}=kit(),k=n.gk,ig=h.ig?.n&&h.ig.n!=='look'?1:0;p_||mv3();n.ig=damp(n.ig||0,ig,4,dt);
  for(let i=0;i<2;i++){const K=i?I.R:I.L,f=i?fr:1;if(f<.01)continue;const x=K.x,ab=(M[WI.ab]*wm*k+a.S.ab*rest*(1-quiet)+a.Q.ab*rest*quiet+(i?0:a.G.ab*guard)+max(0,n.bx)*.40*(1-guard)+n.bz*.25*(1-guard))*f,up=((a.S.up*(1-quiet)+a.Q.up*quiet)*rest+(i?0:a.G.up*guard))*f,el=((a.S.el*(1-quiet)+a.Q.el*quiet)*rest+(i?0:a.G.el*guard))*f;if(ab||up)EP(P,K.u,up,0,x*ab);if(el)bend(P.q[K.f],-el)}
  if(h.dist>30&&dt>0)return;const nm=quiet>.5?a.Q.arm:a.S.arm;if(nm!==n.arm){n.aw=damp(n.aw||0,0,9,dt);if(n.aw<.02||!n.arm){n.arm=nm;n.aw=0}}else n.aw=damp(n.aw||0,n.off?0:1,3.2,dt);
  // now and then the hands leave their place for a while
  if((n.ot=(n.ot??4+h.r()*8)-dt)<0){n.off=!n.off;n.ot=n.off?3+h.r()*4:6+h.r()*10}
  const H=HANDS[n.arm],w_=smooth(0,1,n.aw)*rest*k*(1-n.ig);if(!H||w_<.004)return;fk(P,0,3);if(H.one)put(P,n.sd>0?'L':'R',H.one,w_*(n.sd>0?1:fr),n.sd<0,n);if(H.L)put(P,'L',H.L,w_,false,n);if(H.R)put(P,'R',H.R,w_*fr,false,n)}
