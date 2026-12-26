// Swordplay. A cut is a real arc: the hand turns about the live shoulder in a tilted plane, the blade trails it, whips through and overtakes it,
// while hips lead chest, chest leads arm. Thrusts are keyed lines. Feet are steps on the ground (see Loco), so nothing slides.
import * as THREE from 'three';
import { sat, lerp, smooth } from './util.js';
import { kit } from './human_clips.js';
import { ARM_GRIPS } from './arms.js';import { weapon } from './weapon_registry.js';
import { clearLine, bindLeft, TWO, unwind, prone, PRA, curlFor } from './human_holds.js';
import { edgeRoll, rollE, edgeSwing, WANT } from './human_edge.js';
const PI=Math.PI,TAU=PI*2,sin=Math.sin,cos=Math.cos,V3=THREE.Vector3,Q4=THREE.Quaternion,D2=PI/180;
/** smooth channel through [[t,v],...] with flat ends */
export function ch(K,t){const n=K.length;if(t<=K[0][0])return K[0][1];if(t>=K[n-1][0])return K[n-1][1];let i=0;while(t>=K[i+1][0])i++;const a=K[i],b=K[i+1],p=K[i-1],q=K[i+2],D=b[0]-a[0],u=(t-a[0])/D,m0=p?(b[1]-p[1])/(b[0]-p[0])*D:0,m1=q?(q[1]-a[1])/(q[0]-a[0])*D:0,u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*a[1]+(u3-2*u2+u)*m0+(3*u2-2*u3)*b[1]+(u3-u2)*m1}
// planes: w = the way the edge travels, u = forward axis of the plane
const PL={D:[[.78,-.62,0],[0,-.06,1]],R:[[.80,.58,0],[0,-.14,1]],H:[[1,-.06,0],[0,-.05,1]],b:[[-.93,.32,0],[0,-.10,1]],h:[[-1,-.05,0],[0,-.05,1]],d:[[-.80,-.60,0],[0,-.04,1]],O:[[.14,-1,0],[0,.06,1]],U:[[.22,1,0],[0,-.10,1]],/* wide and nearly level, from his right; rising 25 degrees, from his left */W:[[.975,-.22,0],[0,-.08,1]],V:[[-.906,.423,0],[0,-.10,1]]};
const ARC={W:'RL',V:'LR',D:'RL',R:'RL',H:'RL',b:'LR',h:'LR',d:'LR',O:'UD',U:'DU'},SGN={RL:1,LR:-1,UD:.55,DU:.6};
/** feet: who steps through ('R','L','B' both, '' none) */
const steps=(f,ta,h0,te,z=.30)=>{const a=Math.max(.02,ta*.55),b=h0+.06;return f==='R'?[[1,a,b,-.13,z,-.05],[0,te+.02,te+.20,.15,-.22,.60]]:f==='L'?[[0,a,b,.13,z,.12],[1,te+.02,te+.20,-.15,-.22,-.62]]:f==='B'?[[0,a*.5,a+.10,.16,.05,.40],[1,ta,b+.02,-.15,z+.06,-.05],[0,te+.10,te+.30,.15,-.20,.55]]:[]};
/** one cut. p plane key; a:[wind-up end, hit0, hit1, sweep end, cancel, dur] */
export function cut(p,a,o={}){const[ta,h0,h1,te,can,dur]=a,mid=(h0+h1)/2,pl=typeof p==='string'?PL[p]:[p.w,p.u||[0,-.06,1]],arc=typeof p==='string'?ARC[p]:p.arc,K=o.K,s=SGN[arc],two=!!o.two,k=o.k||1,[a0,a1]=(o.th||[-104,88]).map(x=>x*D2),d=a1-a0,[l0,l1,l2]=o.lag||(two?[-1.05,-.14,.10]:[-1.25,-.06,.75]),[r0,r1,r2]=o.r||(two?[.36,.45,.37]:[.40,.565,.44]),cy=(o.cy||[-.66,.62]).map(x=>x*s*k),hy=(o.hy||[-.34,.42]).map(x=>x*s*k),pt=o.pt||(arc==='UD'?[-.20,.52]:arc==='DU'?[.38,-.10]:[-.02,.22]),dp=o.dp||[.05,.13],dz=o.dz||[-.07,.15],rl=(o.rl||[.07,-.09]).map(x=>x*s),w=new V3(...pl[0]),u=new V3(...pl[1]).normalize();w.addScaledVector(u,-w.dot(u)).normalize();
  const lead=Math.max(.02,(mid-ta)*.55),C={type:'cut',wi:ta>=.10?ta*.85:0,ph:o.ph,arc:o.spin?'spin':arc,dir:arc,u,w,two,dur,hit:[h0,h1],cancel:can,step:o.step??.34,rc:o.rc??te+.04,snd:o.snd,leap:o.leap||null,rev:!!o.rev,left:o.left||(two?'two':'bal'),spin:o.spin?{a:o.spin*TAU,t0:o.sp?.[0]??.03,t1:o.sp?.[1]??te-.02}:null,ft:o.ft||steps(o.f??'R',ta,h0,te),
   th:[[0,a0+d*.10],[ta,a0],[h0,a0+d*.24],[mid,a0+d*.57],[h1,a0+d*.86],[te,a1],[te+.14,a1+d*.05]],lag:[[0,l0*.55],[ta,l0],[h0,l0*.80],[mid,l1],[h1,lerp(l1,l2,.55)],[te+.02,l2],[te+.16,l2*.9]],r:[[0,r0],[ta,r0],[mid,r1],[te,r2]],
   hy:[[0,hy[0]*.5],[Math.max(.03,ta-lead*.35),hy[0]],[mid-lead*.35,hy[1]*.8],[te-.02,hy[1]],[te+.16,hy[1]*.85]],cy:[[0,cy[0]*.55],[ta,cy[0]],[mid-lead*.10,lerp(cy[0],cy[1],.58)],[te,cy[1]],[te+.16,cy[1]*.92]],pt:[[0,pt[0]*.4],[ta,pt[0]],[mid,pt[1]*.75],[te,pt[1]],[te+.18,pt[1]*.75]],rl:[[0,0],[ta,rl[0]],[te,rl[1]]],dp:[[0,dp[0]*.7],[ta,dp[0]],[h1,dp[1]],[te+.2,dp[1]*.7]],dz:[[0,0],[ta,dz[0]],[h1,dz[1]],[te+.2,dz[1]*.8]]};
  /* K: a track of his own instead of the drawn one ('th' in degrees); tail: keys that follow the drawn ones */if(K)for(const k in K)C[k]=k==='th'?K.th.map(q=>[q[0],q[1]*D2]):K[k];if(o.tail)for(const k in o.tail){const L=o.tail[k].map(q=>k==='th'?[q[0],q[1]*D2]:q);C[k]=[...C[k].filter(q=>q[0]<L[0][0]),...L]}return C}
/** keyed line work. K: [t,[hand],[blade],[edge],chestYaw,pitch,hipZ,drop] */
export function thrust(K,a,o={}){const[h,can,dur]=a,c=j=>[0,1,2].map(i=>K.map(k=>[k[0],k[j][i]])),x=j=>K.map(k=>[k[0],k[j]]);return{type:'key',wi:h[0]>=.12&&h[0]<5?h[0]*.6:0,arc:o.arc||'thrust',dir:o.arc||'thrust',dur,hit:h,hits:o.hits,cancel:can,step:o.step??.30,rc:K[K.length-1][0]+.02,rev:!!o.rev,left:o.left||'bal',two:false,spin:o.spin?{a:o.spin*TAU,t0:o.sp[0],t1:o.sp[1]}:null,ft:o.ft||steps(o.f??'R',h[0]*.7,h[0],h[1],o.z??.34),H:c(1),B:c(2),E:c(3),cy:x(4),hy:K.map(k=>[Math.max(0,k[0]-.02),k[4]*.55]),pt:x(5),dz:x(6),dp:x(7),rl:[[0,0],[1,0]]}}
const RG=[.30,1.55,-.48],S={}; // RG: the rapier's raised rear arm
// Every chain is three blows: two quick ones that answer each other, hips first, and a third that is plainly the biggest. Then a blow out of a dash.
const K1={hy:[-.42,.48],cy:[-.74,.68]};// how far hips and chest wind up and through on the quick ones
S.cutlass=[
 cut('D',[.13,.15,.25,.29,.37,.74],{f:'R',step:.36,th:[-112,94],...K1}),
 cut('b',[.12,.14,.24,.28,.38,.74],{f:'L',step:.32,th:[-108,96],...K1,dp:[.10,.10]}),
 cut('O',[.24,.27,.37,.41,.64,1.08],{f:'B',step:.66,th:[-118,70],two:true,k:1.15,r:[.40,.55,.45],lag:[-1.2,-.04,.32],dp:[.0,.24],pt:[-.26,.60],dz:[-.12,.23]})];
S.cutlass.dash=cut('b',[.07,.09,.20,.25,.40,.86],{f:'L',step:1.55,th:[-96,112],k:1.2,dp:[.19,.09],dz:[.06,.16],r:[.44,.58,.48],pt:[.22,.02]});
S.cutlass.heavy=cut('D',[.42,.46,.58,.63,.84,1.24],{f:'B',step:.75,k:1.25,th:[-122,96],two:true,dp:[.10,.22],pt:[-.14,.42],dz:[-.13,.24]});
S.cutlass.riposte=thrust([[0,[-.30,1.22,.22],[.35,.35,.9],[.1,-.9,.3],-.30,.02,-.03,.06],[.09,[-.30,1.24,.10],[.12,.08,1],[.2,-.98,.05],-.52,-.02,-.05,.08],[.17,[-.05,1.33,.66],[.02,.03,1],[.7,-.7,.02],.60,.18,.24,.15],[.26,[-.04,1.32,.68],[0,.02,1],[.7,-.7,.02],.66,.20,.26,.16],[.36,[-.16,1.24,.44],[.06,.35,.93],[.3,-.88,.3],.2,.08,.12,.08]],[[.13,.24],.36,.72],{step:.55,z:.46});
S.sabre=[
 cut('H',[.11,.13,.22,.26,.33,.68],{f:'R',step:.34,th:[-108,104],...K1}),
 cut('d',[.10,.12,.21,.25,.34,.68],{f:'L',step:.32,th:[-110,94],...K1,pt:[-.08,.28]}),
 cut('H',[.12,.25,.38,.42,.60,1.02],{spin:1,sp:[.04,.39],step:.72,k:1.1,th:[-92,98],cy:[-.50,.44],dp:[.10,.20],r:[.42,.60,.48],dz:[-.08,.20]})];
S.sabre.dash=cut('H',[.07,.09,.19,.24,.38,.82],{f:'R',step:1.70,th:[-98,96],k:1.0,dp:[.17,.12],dz:[.06,.16],r:[.44,.60,.50]});
S.sabre.heavy=cut('H',[.38,.42,.55,.60,.80,1.16],{f:'B',step:.80,k:1.3,th:[-118,112],dp:[.13,.20],dz:[-.14,.24]});S.sabre.riposte=cut('b',[.06,.08,.18,.22,.32,.64],{f:'R',step:.45});
const rk=(t,h,b,cy,p,z,d,e=[-.95,-.3,.05])=>[t,h,b,e,cy,p,z,d];
S.rapier=[
 // beat the blade aside
 thrust([rk(0,[-.12,1.24,.46],[.10,.30,.95],.70,0,.02,.09),rk(.07,[-.20,1.22,.44],[-.34,.36,.87],.60,0,.0,.10),rk(.15,[-.02,1.28,.56],[.42,.22,.88],.88,.05,.08,.11,[.85,-.5,.1]),rk(.22,[.02,1.27,.55],[.38,.18,.90],.92,.05,.09,.11,[.85,-.5,.1])],[[.10,.19],.24,.52],{arc:'RL',left:'back',step:.18,z:.30}),
 // one-two: high, then low without recovering the feet
 thrust([rk(0,[-.16,1.30,.36],[.05,.12,.99],.70,.0,.0,.10),rk(.06,[-.22,1.30,.26],[.04,.08,.99],.58,-.02,-.03,.10),rk(.13,[-.03,1.42,.66],[.0,.08,1],1.0,.09,.14,.13),rk(.22,[-.18,1.24,.34],[.10,.02,.99],.68,.03,.08,.13),rk(.30,[-.05,1.16,.68],[.02,-.07,1],1.0,.16,.20,.16),rk(.37,[-.05,1.16,.68],[.02,-.07,1],1.02,.17,.20,.16)],[[.10,.35],.42,.74],{left:'back',step:.40,hits:[[.10,.17],[.27,.35]],z:.40}),
 // the long lunge
 thrust([rk(0,[-.14,1.28,.36],[.06,.14,.98],.66,-.02,.0,.09),rk(.13,[-.22,1.36,.20],[.06,.06,1],.52,-.08,-.10,.08),rk(.25,[-.03,1.34,.71],[.0,.02,1],1.08,.18,.34,.24),rk(.40,[-.03,1.33,.72],[.0,.0,1],1.12,.20,.37,.26),rk(.50,[-.06,1.30,.62],[.02,.08,1],1.0,.14,.30,.20)],[[.19,.36],.52,.94],{left:'back',step:.85,ft:[[1,.10,.27,-.10,.66,-.02],[0,.46,.68,.08,-.28,1.35]]})];
S.rapier.lunge=S.rapier[2];
S.rapier.under=thrust([rk(0,[-.10,1.26,.44],[.25,.18,.95],.76,.02,.02,.10),rk(.07,[-.16,1.18,.34],[.02,-.10,.99],.66,.0,-.03,.12),rk(.12,[-.13,1.22,.44],[-.10,.04,.99],.78,.05,.04,.12),rk(.18,[-.03,1.36,.68],[.0,.05,1],1.0,.12,.18,.15),rk(.26,[-.03,1.36,.69],[0,.05,1],1.02,.13,.19,.15)],[[.14,.24],.31,.62],{left:'back',step:.36,z:.42});
S.rapier.heavy=thrust([rk(0,[-.16,1.26,.32],[.06,.16,.98],.60,-.02,.0,.10),rk(.34,[-.30,1.40,.02],[.10,.04,1],.30,-.12,-.17,.14),rk(.47,[-.02,1.36,.72],[0,.02,1],1.15,.22,.40,.28),rk(.66,[-.02,1.35,.72],[0,.0,1],1.18,.24,.42,.29),rk(.80,[-.08,1.28,.56],[.03,.12,.99],.98,.12,.28,.18)],[[.41,.60],.80,1.22],{left:'back',step:1.15,ft:[[1,.30,.50,-.10,.72,-.02],[0,.74,.96,.08,-.28,1.35]]});
S.rapier.dash=thrust([rk(0,[-.14,1.28,.36],[.05,.12,.99],.66,.06,.04,.14),rk(.07,[-.18,1.34,.30],[.04,.05,1],.56,.10,.02,.18),rk(.15,[-.02,1.36,.73],[0,.01,1],1.14,.24,.38,.24),rk(.30,[-.02,1.35,.73],[0,0,1],1.16,.26,.40,.25),rk(.44,[-.06,1.30,.60],[.02,.08,1],1.0,.14,.28,.18)],[[.09,.27],.42,.90],{left:'back',step:1.75,ft:[[1,.03,.17,-.10,.68,-.02],[0,.34,.56,.08,-.26,1.35]]});S.rapier.riposte=thrust([rk(0,[.0,1.30,.50],[-.30,.40,.86],.85,.0,.03,.10),rk(.07,[-.08,1.30,.40],[-.08,.10,.99],.76,.02,.03,.11),rk(.15,[-.03,1.40,.71],[0,.03,1],1.06,.15,.24,.17),rk(.25,[-.03,1.39,.71],[0,.03,1],1.08,.16,.25,.17)],[[.10,.23],.32,.64],{left:'back',step:.55,z:.50});
const st=(t,h,b,cy,p,z,d,e=[.75,-.65,.05])=>[t,h,b,e,cy,p,z,d];
const stab=(y,x,f,o={})=>thrust([st(0,[-.30,y-.06,.20],[.22,.14,.96],-.30,.0,0,.08,[.2,-.95,.1]),st(.06,[-.33,y-.10,.06],[.16,.06,.98],-.55,-.02,-.04,.09,[.2,-.95,.1]),st(.12,[x,y,.62],[.02,.03,1],.46,.13,.15,.13),st(.17,[x,y+.01,.63],[0,.03,1],.50,.14,.16,.13),st(.22,[x-.10,y-.02,.42],[.08,.18,.97],.15,.08,.10,.10)],[[.08,.17],.22,.48],{f,step:.24,z:.32,...o});
S.short=[stab(1.30,-.03,'R',{step:.30}),cut('b',[.09,.11,.20,.24,.32,.64],{f:'L',step:.28,r:[.36,.52,.40],hy:K1.hy,cy:K1.cy}),
 thrust([st(0,[-.28,1.20,.20],[.3,.2,.93],-.3,0,0,.09),st(.16,[-.24,1.22,.20],[.2,.1,.97],-.45,0,-.02,.13),st(.32,[-.22,1.26,.24],[.1,.05,.99],-.35,.02,.02,.13),st(.40,[-.03,1.30,.68],[0,.02,1],.62,.20,.30,.20),st(.52,[-.03,1.30,.69],[0,.02,1],.66,.22,.31,.21),st(.66,[-.12,1.24,.48],[.06,.16,.98],.30,.12,.18,.14)],[[.35,.48],.60,1.02],{spin:-1,sp:[.04,.36],step:.74,arc:'spin'})];
S.short.dash=thrust([st(0,[-.30,1.18,.16],[.2,.1,.97],-.45,.06,0,.14,[.2,-.95,.1]),st(.06,[-.34,1.14,.06],[.12,.04,.99],-.62,.08,-.02,.17,[.2,-.95,.1]),st(.14,[-.02,1.24,.67],[0,.05,1],.62,.24,.30,.21),st(.26,[-.02,1.25,.68],[0,.05,1],.66,.25,.31,.21),st(.38,[-.12,1.18,.46],[.08,.18,.97],.2,.12,.18,.14)],[[.09,.24],.36,.80],{f:'R',step:1.60,z:.48});
S.short.heavy=thrust([st(0,[-.28,1.24,.18],[.3,.25,.92],-.3,0,0,.08),st(.32,[-.36,1.16,-.10],[.16,.04,.98],-.85,-.05,-.14,.14),st(.43,[-.02,1.30,.67],[0,.03,1],.68,.22,.30,.20),st(.58,[-.02,1.30,.68],[0,.03,1],.72,.23,.31,.20)],[[.37,.53],.66,1.04],{step:.85,z:.52});S.short.riposte=stab(1.32,-.02,'R',{step:.40,z:.42});
// daggers: a boxer behind a short blade. Slash, slash back, then a turn while the blade goes over in the fist, and the point comes down on him
S.dagger=[cut('D',[.08,.095,.17,.21,.27,.56],{f:'R',step:.24,r:[.34,.48,.36],th:[-88,84],lag:[-.7,-.02,.3],hy:[-.38,.44],cy:[-.62,.60]}),
 cut('h',[.09,.105,.19,.23,.30,.60],{f:'L',step:.24,r:[.36,.50,.42],lag:[-.7,.0,.4],th:[-96,88],hy:[-.38,.44],cy:[-.62,.60]}),
 thrust([st(0,[-.26,1.40,.20],[0,-.5,.86],-.3,0,0,.09),st(.15,[-.26,1.52,.12],[.05,-.3,.95],-.5,-.04,-.02,.12),st(.31,[-.24,1.68,.12],[.04,-.35,.93],-.48,-.12,.02,.07),st(.395,[-.06,1.28,.60],[0,-.62,.78],.54,.36,.28,.20),st(.50,[-.05,1.18,.60],[0,-.70,.71],.60,.42,.29,.22),st(.62,[-.14,1.16,.44],[.02,-.40,.92],.25,.22,.16,.15)],[[.345,.47],.56,.96],{spin:-1,sp:[.04,.34],step:.66,arc:'spin',rev:true})];
S.dagger.dash=cut('H',[.05,.065,.155,.20,.32,.72],{f:'R',step:1.65,r:[.38,.54,.42],rev:true,lag:[-.4,.12,.5],th:[-92,106],dp:[.19,.14],dz:[.06,.15],cy:[-.70,.66]});
S.dagger.heavy=S.short.heavy;S.dagger.riposte=stab(1.34,-.02,'R',{step:.36,z:.40});
// The great sword. Four blows on one breath: wide from the right, back up from the left, on round with the whole man behind it, and down with everything. Each starts where the last one left the steel.
const HB_={k:1.25,two:true};
S.heavy=[
 cut('W',[.26,.29,.41,.47,.62,1.18],{...HB_,ph:[1.57,1.57],f:'R',step:.62,th:[-112,92],dp:[.07,.17],dz:[-.12,.20],pt:[-.06,.20],lag:[-.95,-.12,.16],cy:[-.72,.66],hy:[-.44,.50]}),
 cut('V',[.21,.245,.375,.435,.60,1.16],{...HB_,ph:[-1.96,-1.31],f:'L',step:.56,th:[-98,96],dp:[.20,.05],dz:[-.06,.18],pt:[.20,-.06],lag:[-.90,-.12,.16],cy:[-.70,.66],hy:[-.42,.48]}),
 /* the steel goes on to his right and he goes after it: the body overtakes the arms, drags them round and they whip past him */
 cut('h',[.15,.30,.49,.54,.70,1.24],{...HB_,ph:[-1.96,-1.31],spin:-1,sp:[.02,.50],step:.80,snd:.375,K:{th:[[0,84],[.13,40],[.29,-60],[.36,-54],[.45,24],[.54,96],[.70,100]],lag:[[0,.10],[.13,-.20],[.29,-.52],[.38,-.42],[.45,-.12],[.54,.14],[.70,.12]],cy:[[0,-.60],[.13,-.10],[.28,.52],[.37,.34],[.46,-.34],[.55,-.78],[.72,-.72]],hy:[[0,-.36],[.10,-.05],[.24,.22],[.36,.05],[.46,-.34],[.55,-.54],[.72,-.50]],dp:[[0,.08],[.16,.14],[.40,.19],[.54,.17],[.8,.12]],pt:[[0,0],[.20,.10],[.44,.16],[.6,.12]],r:[[0,.36],[.18,.38],[.45,.46],[.56,.40]],dz:[[0,0],[.2,-.04],[.48,.16],[.7,.12]]}}),
 /* off the ground with it, the back bent like a bow, and down through him into the floor. There it sticks: one heave to get it out */
 cut('O',[.36,.40,.51,.56,1.06,1.78],{...HB_,k:1,ph:[0,0],step:.86,th:[-124,58],pt:[-.50,.84],dp:[-.03,.36],lag:[-1.0,-.12,-.14],dz:[-.20,.30],leap:[.17,.47,.13],rc:1.12,
  ft:[[0,.15,.45,.19,.16,.40,.20],[1,.19,.48,-.17,.02,-.45,.18],[1,1.12,1.40,-.15,-.20,-.60]],
  tail:{th:[[.70,59],[.84,58],[.93,47],[1.0,53],[1.10,38],[1.3,34]],pt:[[.70,.80],[.84,.82],[.95,.50],[1.02,.56],[1.14,.22]],dp:[[.70,.34],[.84,.36],[.95,.20],[1.02,.23],[1.16,.10]],dz:[[.70,.28],[.84,.30],[.95,.06],[1.02,.10],[1.16,.03]],lag:[[.70,-.10],[.84,-.10],[.93,.10],[1.0,.0],[1.12,.05]]}})];
S.heavy.slam=S.heavy[3];
S.heavy.dash=cut('R',[.17,.20,.32,.38,.64,1.20],{ph:[1.57,1.57],two:true,f:'R',step:1.45,k:1.1,th:[-106,84],pt:[.30,-.06],dp:[.21,.05],dz:[.06,.20],lag:[-.95,-.12,.14]});
S.heavy.heavy=cut('O',[.60,.65,.77,.83,1.20,1.75],{ph:[0,0],two:true,f:'B',step:.95,th:[-118,58],pt:[-.32,.72],dp:[-.0,.31],lag:[-1.1,-.10,-.14],dz:[-.16,.26]});S.heavy.riposte=cut('R',[.13,.16,.27,.32,.46,.94],{ph:[1.57,1.57],two:true,f:'R',step:.45,k:1.05,th:[-96,78],pt:[.16,.02],dp:[.14,.08],lag:[-.9,-.12,.12]});
S.cudgel=[cut('D',[.13,.15,.25,.29,.38,.76],{f:'R',step:.32,th:[-116,76],...K1}),cut('h',[.12,.14,.24,.28,.38,.74],{f:'L',step:.30,th:[-98,88],...K1}),cut('O',[.24,.27,.37,.41,.63,1.06],{f:'B',step:.60,th:[-98,64],two:true,r:[.44,.54,.45],dp:[.02,.19],pt:[-.24,.52]})];
S.cudgel.dash=cut('h',[.07,.09,.20,.25,.42,.88],{f:'L',step:1.45,th:[-94,104],k:1.15,dp:[.17,.10],dz:[.06,.15],r:[.42,.54,.46]});
S.cudgel.heavy=cut('H',[.42,.46,.58,.63,.84,1.22],{f:'B',step:.70,k:1.25,th:[-122,100],two:true,dp:[.10,.20]});S.cudgel.riposte=S.sabre.riposte;
/* ---- one signature move a blade: strings of clips, played one into the next ---- */
// cutlass, the whirl: two level turns on the move, then the blade comes down with both hands on it
S.cutlass.a1=cut('h',[.15,.20,.98,1.04,1.02,1.50],{spin:-2,sp:[.09,1.02],step:2.6,th:[-70,84],cy:[-.42,.36],dp:[.13,.15],r:[.44,.58,.50],lag:[-.7,-.10,.35]});S.cutlass.a1.hits=[[.22,.56],[.60,.96]];
S.cutlass.a2=cut('O',[.20,.23,.34,.38,.66,1.12],{f:'B',step:.95,th:[-114,70],two:true,r:[.42,.55,.46],lag:[-1.15,-.05,.32],dp:[.0,.24],pt:[-.24,.60]});
// boarding sword: three in the ribs before he has looked down, and a turn to open him
S.short.a1=stab(1.18,-.05,'R',{step:.30});S.short.a2=stab(1.34,-.01,'L',{step:.16});S.short.a3=stab(1.10,-.04,'R',{step:.18});
S.short.a4=cut('h',[.10,.20,.36,.41,.56,.98],{spin:-1,sp:[.03,.36],step:.42,th:[-84,100],cy:[-.52,.44],dp:[.08,.15],r:[.40,.56,.44]});
// rapier, the fleche: a run that starts at the point, through him and out the far side, then the blood is flicked off
S.rapier.a1=thrust([rk(0,[-.16,1.28,.34],[.05,.12,.99],.66,-.02,.0,.11),rk(.15,[-.28,1.40,.10],[.06,.04,1],.38,-.12,-.14,.13),rk(.26,[-.02,1.38,.73],[0,.0,1],1.14,.24,.40,.22),rk(.60,[-.02,1.38,.74],[0,-.01,1],1.18,.28,.42,.20),rk(.74,[-.06,1.32,.62],[.02,.06,1],1.0,.14,.26,.16)],[[.20,.62],.70,1.02],{left:'back',step:4.6,ft:[[1,.10,.24,-.08,.62,-.02],[0,.26,.40,.08,.60,.2],[1,.42,.56,-.08,.60,-.02],[0,.60,.78,.08,-.24,1.2]]});
S.rapier.a2=cut('b',[.12,.15,.26,.30,.44,.80],{f:'',step:.0,th:[-60,96],r:[.42,.56,.46],cy:[-.3,.5],spin:.5,sp:[.02,.26]});
// sabre, the crescent: up from the hip off the front foot, over the top, and round
S.sabre.a1=cut('U',[.14,.17,.29,.34,.38,.80],{f:'R',step:.85,th:[-104,82],pt:[.42,-.18],dp:[.19,.02],r:[.42,.58,.48]});
S.sabre.a2=cut('H',[.10,.18,.38,.43,.50,.92],{spin:1,sp:[.02,.38],step:.70,th:[-92,104],cy:[-.50,.48],dp:[.10,.18]});
S.sabre.a3=cut('D',[.16,.19,.30,.35,.60,1.06],{f:'B',step:.80,th:[-124,96],k:1.25,dp:[.03,.22],pt:[-.20,.46],dz:[-.12,.22]});
// axe: the beard goes over his shoulder and he comes with it; then it comes down
S.heavy.a1=cut('h',[.20,.24,.36,.42,.52,.98],{ph:[-1.96,-3.26],two:true,f:'L',step:.20,th:[-88,70],cy:[-.5,.7],dp:[.12,.16],dz:[.14,-.16],pt:[.10,-.10],r:[.46,.50,.32]});
S.heavy.a2=cut('O',[.30,.34,.44,.49,.92,1.50],{ph:[-.39,.26],two:true,f:'B',step:.35,th:[-122,58],pt:[-.36,.76],dp:[-.02,.32],lag:[-1.15,-.10,-.14],dz:[-.18,.26]});
/* the axe has all its weight at the end: longer in the wind-up than the great sword, the head hangs further behind the fists, comes round in the same few frames and takes him along afterwards */
S.axe=[
 cut('D',[.32,.355,.465,.52,.70,1.24],{ph:[1.18,1.18],two:true,f:'R',step:.56,k:1.3,th:[-116,74],dp:[.03,.21],dz:[-.14,.22],pt:[-.12,.34],lag:[-1.22,-.20,.06]}),
 cut('h',[.28,.315,.445,.50,.68,1.22],{ph:[-1.96,-1.96],two:true,f:'L',step:.50,k:1.3,th:[-92,90],dp:[.15,.17],dz:[-.08,.19],pt:[.02,.18],lag:[-1.12,-.18,.10]}),
 cut('O',[.42,.46,.565,.61,1.00,1.60],{ph:[-.39,.26],two:true,f:'B',step:.76,th:[-118,56],pt:[-.34,.74],dp:[-.02,.31],lag:[-1.25,-.14,-.12],dz:[-.18,.27]})];
S.axe.slam=S.axe[2];
S.axe.dash=cut('U',[.17,.20,.33,.40,.68,1.24],{ph:[1.96,3.26],two:true,f:'R',step:1.45,k:1.0,th:[-66,70],pt:[.44,-.14],dp:[.22,.02],dz:[.06,.20],lag:[-.95,-.16,.10]});
S.axe.heavy=cut('O',[.66,.71,.825,.88,1.28,1.86],{ph:[-.39,.26],two:true,f:'B',step:1.0,th:[-122,58],pt:[-.36,.74],dp:[-.0,.32],lag:[-1.3,-.14,-.12],dz:[-.18,.28]});
S.axe.riposte=cut('U',[.13,.16,.28,.33,.48,.96],{ph:[2.36,3.66],two:true,f:'R',step:.45,th:[-66,62],lag:[-.95,-.16,.10]});
S.axe.a1=S.heavy.a1;S.axe.a2=S.heavy.a2;
// executioner's sword, the sentence: one long breath, the blade at the top, and everything behind it
S.heavy.b1=cut('H',[.34,.40,.60,.67,.70,1.36],{ph:[1.18,2.48],two:true,spin:1,sp:[.10,.62],step:1.05,k:1.15,th:[-96,108],cy:[-.70,.62],dp:[.16,.18],dz:[-.10,.16]});
S.heavy.b2=cut('O',[.62,.68,.78,.84,1.42,2.05],{ph:[0,-.65],two:true,f:'B',step:1.25,th:[-126,58],pt:[-.40,.86],dp:[-.05,.38],lag:[-1.2,-.10,-.16],dz:[-.24,.32]});
// stiletto: past his shoulder, then twice in the back
S.dagger.a1=stab(1.30,-.03,'R',{step:.25,z:.40});S.dagger.a2=S.dagger[2];
// belaying pin: under the chin, then on the crown
S.cudgel.a1=cut('U',[.15,.18,.29,.33,.36,.80],{f:'R',step:.60,th:[-108,74],pt:[.40,-.16],dp:[.20,.02],r:[.42,.54,.46]});
S.cudgel.a2=cut('O',[.22,.25,.35,.39,.72,1.14],{f:'B',step:.40,th:[-116,64],two:true,pt:[-.28,.66],dp:[-.02,.26]});
export const SWINGS=S;
/** where the edge has to look in this blow: measured once, the first time somebody strikes it (human_edge.js) */
export const edgeOf=(c,h)=>edgeSwing(c,h,poseSwing,(k,t)=>k.step*advance(k,t));
/** which chain an arm uses */
export const styleOf=id=>weapon(id)?.style||'cutlass';
const advance=(c,t)=>smooth(c.spin?.02:Math.max(0,c.hit[0]-.12),c.hit[1]+.03,t);
/** when the rest of a blow may be thrown away for something else, seconds: a step or dash at any time, a jump and a pistol shot once the steel has gone through, the next blow at cancel */
const windows=c=>{const e=c.hit[1]+.02;return{dash:0,jump:e,gun:Math.min(c.cancel,e+.03),next:c.cancel}};
/** what the game sees of a clip. advance(t): metres the root has moved t seconds in */
export const pubSwing=c=>({dur:c.dur,hit:c.hit.slice(),hits:c.hits||[c.hit.slice()],cancel:c.cancel,win:windows(c),step:c.step,arc:c.arc,spin:!!c.spin,advance:t=>c.step*advance(c,t)});
/** {style:{chain:[...],heavy,riposte}} */
const pubChain=L=>({chain:L.map(pubSwing),heavy:pubSwing(L.heavy),riposte:pubSwing(L.riposte),dash:pubSwing(L.dash||L.heavy)});
/* when the swish starts (+30 ms), measured on the finished figure: the steel is at its fastest 60 ms after it. Whoever is not listed is right by himself */
{const N={dagger:{heavy:.353,riposte:.062,a1:.062},short:{0:.053,heavy:.353,riposte:.053,a2:.053,a4:.245},cutlass:{0:.162,heavy:.445,riposte:.103},sabre:{riposte:.103,a2:.212},rapier:{0:.087,heavy:.395},cudgel:{1:.17,2:.237,a2:.237},heavy:{2:.378,3:.387,dash:.187,a1:.262,a2:.328,b1:.353},axe:{2:.437,dash:.17,heavy:.695,riposte:.128}};for(const k in N)for(const i in N[k])S[k][i].snd??=N[k][i]}
export const CHAINS=Object.fromEntries(Object.entries(S).map(([k,L])=>[k,pubChain(L)]));
/** one blow out of plain numbers. {cut:plane, t:[wound up, hit from, hit to, sweep end, next blow from, whole length], ...what cut() takes} or {thrust:[keys], t:[[from,to],next,length], ...}.
 *  plane: a letter of PL (D H W falling and level from the right, b h d V from the left, O down, U and R up) or {w:[way of the edge], u:[ahead], arc:'RL'|'LR'|'UD'|'DU'}; x is his left, y up, z ahead */
export const blow=b=>b.type?b:b.thrust?thrust(b.thrust,b.t,b):cut(b.cut,b.t,b);
/** a chain of its own for a weapon: registerWeapon(id,{style:'name'}) then uses it. blows: any number, each starts where the last one ended; heavy, dash, riposte (and a1.. for skills, slam) by name. What is left out comes from `like` */
export function registerChain(style,{like='cutlass',blows,...o}){const P=S[like];if(!P)throw new Error('registerChain '+style+': no chain called '+like);const L=(blows||[...P]).map(blow);if(!L.length||L.some(c=>!(c.dur>0&&c.hit[1]>c.hit[0])))throw new Error('registerChain '+style+': a blow without its times');for(const k of Object.keys(P))if(isNaN(k))L[k]=P[k];for(const k in o)L[k]=blow(o[k]);S[style]=L;CHAINS[style]=pubChain(L);return CHAINS[style]}
// ---------------------------------------------------------------- defence and reactions, same keyed form
const pk=(t,h,b,e,cy,p,z,d)=>[t,h,b,e,cy,p,z,d],G0=[-.22,1.20,.40];
const parry=(H,B,E_,cy,x)=>thrust([pk(0,G0,[.5,.72,.4],[0,-.3,.95],0,.03,0,.08),pk(.07,H,B,E_,cy,.02,.03,.10),pk(.13,[H[0]-x*.02,H[1]-.02,H[2]-.07],B,E_,cy*1.05,-.04,-.05,.13),pk(.22,H,B,E_,cy,.02,.0,.10)],[[.04,.20],.20,.46],{arc:'parry',step:0,ft:[]});
export const PARRY={L:parry([.10,1.26,.42],[.18,.97,.12],[.95,-.15,.25],.30,1),R:parry([-.40,1.22,.36],[-.12,.97,.20],[-.90,-.05,.42],-.42,-1),H:parry([-.26,1.70,.36],[.93,.10,.26],[-.05,.95,.3],-.05,0)};
/** the same clip with both fists on the haft */
export const twoOf=c=>c.two?c:c._2||(c._2=Object.assign({},c,{two:true,er:undefined}));
export const REACT={
 stagger:thrust([pk(0,[-.36,1.14,.26],[-.1,.85,.5],[.2,-.5,.8],-.2,0,0,.06),pk(.10,[-.50,1.20,.10],[-.45,.80,.35],[.2,-.4,.85],-.35,-.30,-.13,.09),pk(.26,[-.46,1.06,.18],[-.35,.75,.55],[.2,-.5,.8],-.15,.16,-.04,.14),pk(.46,[-.32,1.10,.32],[.1,.8,.55],[.05,-.55,.83],-.18,.06,0,.07)],[[9,9],.45,.62],{arc:'react',step:0,ft:[]}),
 broken:thrust([pk(0,[-.30,1.30,.36],[.4,.85,.2],[0,-.2,.97],0,0,0,.06),pk(.11,[-.62,1.66,-.12],[-.55,.55,-.62],[-.2,.6,.75],-.70,-.40,-.15,.05),pk(.34,[-.60,1.40,-.08],[-.75,.35,-.55],[-.2,.7,.68],-.45,-.18,-.10,.12),pk(.68,[-.44,.92,.22],[-.35,.10,.93],[.1,-.98,.1],-.10,.34,.02,.17),pk(.92,[-.34,1.02,.32],[0,.7,.7],[.05,-.6,.8],-.15,.14,.0,.09)],[[9,9],.95,1.15],{arc:'react',step:0,ft:[]})};
// ---------------------------------------------------------------- evaluation
const _c1=new V3(),H=new V3(),B=new V3(),E_=new V3(),C=new V3(),_a=new V3(),_b=new V3(),_p=new V3(),_q=new Q4(),_q2=new Q4(),_qr=new Q4(),_ql=new Q4(),_e=new THREE.Euler(),_g=new Q4(),Y=new V3(0,1,0);
/** how far the hilt has turned inside the fist (hand space): a wrist only bends so far, the rest is the grip rolling through the fingers */
export const GQ=new Q4();const WR=.92,GR=1.0,GRK=1.5,_fa=new V3(),_tw=new Q4();
/** hand turned to its target: pronation goes up the forearm, the wrist takes what a wrist can */
function wrist(P,T,k,m,mem){const h=P.q[k.h],f=_fa.copy(T.BP[k.h]).sub(T.BP[k.f]).normalize();let a=2*Math.atan2(h.x*f.x+h.y*f.y+h.z*f.z,h.w);if(mem)a=unwind(mem,'wr',a);else{if(a>PI)a-=TAU;if(a<-PI)a+=TAU}a=Math.sign(a)*Math.min(1.45,Math.abs(a)*.72);_tw.setFromAxisAngle(f,a);P.q[k.f].multiply(_tw);h.premultiply(_tw.conjugate());limit(h,m,mem,'hq')}
const chest=(T,x,y,z,o)=>o.set(x,y,z).sub(T.BP[2]).applyQuaternion(T.W[2]).add(T.X[2]);
/** no more than m of a turn. mem: which way round it was a frame ago, so passing half a turn does not throw it to the other side */
const limit=(q,m,mem,key)=>{let a;if(mem){const l=mem[key]||(mem[key]=new Q4());if(l.dot(q)<0)q.set(-q.x,-q.y,-q.z,-q.w);a=2*Math.acos(Math.max(-1,Math.min(1,q.w)));if(a>3.75){q.set(-q.x,-q.y,-q.z,-q.w);a=TAU-a}l.copy(q)}else{if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);a=2*Math.acos(Math.min(1,q.w))}if(a>m){const s=Math.hypot(q.x,q.y,q.z)||1,k=Math.sin(m/2)/s;q.set(q.x*k,q.y*k,q.z*k,Math.cos(m/2))}};
/** the dagger is turned back over on the way home */
export const revNow=(c,t)=>c.rev&&t<c.rc+.05;
const LPO=new V3(.75,-1,.40),_g2=new Q4(),_v1=new V3(),_v2=new V3();
/** both fists within both arms: pull the pair in until neither elbow has to lock */
function both(H,B,sr,sl,g){const M=.520,N=.500;for(let i=0;i<5;i++){_v1.copy(H).sub(sr);let l=_v1.length();if(l>M)H.addScaledVector(_v1,(M-l)/l);_v2.copy(H).addScaledVector(B,-g[0]).sub(sl);l=_v2.length();if(l>N)H.addScaledVector(_v2,(N-l)/l)}}
/** neither fist inside the ribs: out to the front of the chest */
function ahead(H,B,g,qc,xc){_q.copy(qc).invert();for(let i=0;i<2;i++){_v1.copy(H).addScaledVector(B,i?-g[0]:0).sub(xc).applyQuaternion(_q);const s=i?1:-1,n=lerp(i&&_v1.x<.05?lerp(.245,.325,smooth(.05,-.12,_v1.x)):.245,.12,smooth(.13,.27,_v1.x*s))*smooth(-.50,-.36,_v1.y)*smooth(.36,.24,_v1.y)-_v1.z;if(n>0)H.addScaledVector(_v2.set(0,0,n).applyQuaternion(qc),.8)}}
/** from one way of holding the weapon to another (blade B, edge E): the blade takes the short way over, and the roll about its own length is spread along it. (Turning both at once sends the point on a tour round his feet when the edge has to come about.) mem.s: which way round he rolled a frame ago. Result in o.B, o.E */
const mA=new V3(),mB=new V3(),mE=new V3(),mQ=new Q4(),mQ2=new Q4();
/** pr(B,E): how far the right forearm would be turned for this */
export function aimMix(B0,E0,B1,E1,k,mem,oB,oE,pr){mB.copy(B0);mE.copy(E0).addScaledVector(mB,-E0.dot(mB)).normalize();const c=Math.max(-1,Math.min(1,mB.dot(B1))),th=Math.acos(c);mA.crossVectors(mB,B1);if(mA.lengthSq()<1e-3)mA.set(1,0,0).addScaledVector(mB,-mB.x);mA.normalize();mQ.setFromAxisAngle(mA,th);_v1.copy(mE).applyQuaternion(mQ);_v2.copy(E1).addScaledVector(B1,-E1.dot(B1)).normalize();let a=Math.atan2(mA.crossVectors(_v1,_v2).dot(B1),_v1.dot(_v2));if(mem){if(!mem.s&&Math.abs(a)>1.7&&pr){/* a big roll goes the way the forearm goes, through its easy middle */const mid=x=>{mQ.setFromAxisAngle(mA.crossVectors(mB,B1).lengthSq()<1e-3?mA.set(1,0,0).addScaledVector(mB,-mB.x).normalize():mA.normalize(),th*.5);mQ2.setFromAxisAngle(mB,x*.5);oE.copy(mE).applyQuaternion(mQ2).applyQuaternion(mQ);oB.copy(mB).applyQuaternion(mQ);return Math.abs(pr(oB,oE))},b=a>0?a-TAU:a+TAU;if(mid(b)<mid(a))a=b;mem.s=Math.sign(a)}else if(mem.s&&Math.abs(a)>1.2&&a*mem.s<0)a+=mem.s*TAU;else if(!mem.s&&Math.abs(a)>.3)mem.s=Math.sign(a)}
  mA.crossVectors(mB,B1);if(mA.lengthSq()<1e-3)mA.set(1,0,0).addScaledVector(mB,-mB.x);mA.normalize();mQ.setFromAxisAngle(mA,th*k);mQ2.setFromAxisAngle(mB,a*k);oE.copy(mE).applyQuaternion(mQ2).applyQuaternion(mQ);oB.copy(mB).applyQuaternion(mQ)}
const pU=new V3(),pF=new V3();const armPr=(B,E)=>{const X=kit().X,S=X[kit().I.R.u];pU.set(-.45,-.88,-.05).applyQuaternion(kit().W[2]).normalize();pF.copy(H).sub(S).addScaledVector(pU,-.241).normalize();PRA[0]=pU.x;PRA[1]=pU.y;PRA[2]=pU.z;PRA[3]=pF.x;PRA[4]=pF.y;PRA[5]=pF.z;PRA[6]=E.x;PRA[7]=E.y;PRA[8]=E.z;PRA[9]=B.x;PRA[10]=B.y;PRA[11]=B.z;prone();return PRA[12]};
/** torso + arms of swing c at time t into pose P. S: stance vector (the guard to return to). st: {amp,dir:{x,z}} for reactions. The caller solves the legs. Returns the spin angle still to be applied (spinPose) */
export function poseSwing(P,c,t,S,st,len=.8,h=null,dt=0){const g2=c.two&&h?TWO[h.arm?.id]:null;const T=kit(),{I,E,W,X,BP,fk,armIK,basisQ,GRIP}=T,g=smooth(c.rc,c.dur,t),amp=st?.amp??1;P.id();
  const hy=lerp(ch(c.hy,t),S[7],g),cy=lerp(ch(c.cy,t),S[8]+S[7]*.1,g),dp=lerp(ch(c.dp,t),S[6]+.014,g);let pt=lerp(ch(c.pt,t)*amp,S[9],g),rl=ch(c.rl,t)*(1-g),dz=lerp(ch(c.dz,t)*amp,.02,g),dx=0;
  if(st?.dir){const k=ch(c.dz,t)*amp*(1-g),l=st.dir;dx=-l.x*k*1.1;dz=-l.z*k*1.1;rl+=l.x*k*1.3;pt=lerp(pt,-pt,sat(l.z))}
  if(c.leap&&!st){const u=sat((t-c.leap[0])/(c.leap[1]-c.leap[0]));P.h.set(dx,-dp+c.leap[2]*4*u*(1-u),dz)}else P.h.set(dx,-dp,dz);E(P,0,pt*.42,hy,rl*.4);E(P,1,pt*.33,(cy-hy)*.42,rl*.35);E(P,2,pt*.33,(cy-hy)*.58,rl*.25);W[0].copy(P.q[0]);X[0].copy(BP[0]).add(P.h);fk(P,0,3);
  // eyes stay on the target
  _q.setFromEuler(_e.set(.04+pt*.22,cy*.14,rl*.2,'YXZ'));_q2.copy(W[2]).invert().multiply(_q);P.q[3].identity().slerp(_q2,.45);P.q[4].copy(P.q[3]).invert().multiply(_q2);fk(P,0,5);
  const R=I.R,L=I.L,reach=c.type==='cut'?ch(c.r,t):.5;E(P,R.sh,0,.12*(cy-hy),-.05-.08*sat((reach-.4)*5));fk(P,R.sh,R.sh+1);fk(P,R.u,R.u+1);C.copy(X[R.u]);if(g2){/* the left shoulder too: both arms are measured from where they really are */E(P,L.sh,0,.10*(cy-hy),.02);fk(P,L.sh,L.sh+1);fk(P,L.u,L.u+1)}
  if(c.type==='cut'){const th=ch(c.th,t),tb=th+ch(c.lag,t),ud=c.dir==='UD'||c.dir==='DU';if(c.two)C.set(lerp(C.x,.02+dx,.55),lerp(C.y,X[2].y+.10,.5),C.z+.03);H.copy(c.u).multiplyScalar(cos(th)).addScaledVector(c.w,sin(th)).multiplyScalar(reach).add(C);
    // keep the fists clear of the ribs at both ends of the arc
    H.z+=(c.two?.14:.15)*smooth(.5,1.35,Math.abs(th))*((c.dir==='LR'?-th:th)>0?1:.25)*(ud?.7:1);if(c.dir==='UD'&&th<0){const q=smooth(0,.8,-th);H.y+=(c.two?.09:.05)*q;if(c.two)H.z+=.13*q}B.copy(c.u).multiplyScalar(cos(tb)).addScaledVector(c.w,sin(tb));E_.copy(c.u).multiplyScalar(-sin(tb)).addScaledVector(c.w,cos(tb))}
  else{H.set(ch(c.H[0],t)+P.h.x*.6,ch(c.H[1],t)+(P.h.y+.09)*.6,ch(c.H[2],t)+P.h.z*.45);B.set(ch(c.B[0],t),ch(c.B[1],t),ch(c.B[2],t)).normalize();E_.set(ch(c.E[0],t),ch(c.E[1],t),ch(c.E[2],t))}
  if(c.er){const a=edgeRoll(c.er,t);if(a!==0){B.normalize();rollE(E_,B,a)}}
  if(h){const f=h.sw,w0=f&&f.c===c?c.wi:0;if(w0&&t<w0&&f.h0){/* he winds up from where the weapon is just now, whatever he did before */const k=smooth(0,w0,t),l=f.h0;H.lerpVectors(l.h,H,k);H.z+=.07*sin(PI*k);B.normalize();E_.normalize();aimMix(l.b,l.e,_a.copy(B),_b.copy(E_),k,l,B,E_,armPr)}}
  if(g>0){_a.set(S[10]+P.h.x,S[11]+P.h.y*.8,S[12]+P.h.z);H.lerp(_a,g);H.z+=.10*sin(PI*g);_a.set(S[13],S[14],S[15]).normalize();_b.set(S[16],S[17],S[18]);B.normalize();aimMix(_p.copy(B),_c1.copy(E_),_a,_b,g,h?h.rcM||(h.rcM={s:0}):null,B,E_,armPr)}else if(h&&h.rcM)h.rcM.s=0;
  // nor does the blade go through its owner
  B.normalize();{// hands pass in front of the chest
    _q.copy(W[2]).invert();for(let i=0;i<(g2?2:1);i++){_a.copy(H).addScaledVector(B,i?-.15:0).sub(X[2]).applyQuaternion(_q);const n=(i?.255*smooth(.20,.02,_a.x):.285*smooth(-.15,.04,_a.x))*smooth(-.42,-.25,_a.y)*smooth(.34,.20,_a.y)-_a.z;if(n>0){_a.set(0,0,n).applyQuaternion(W[2]);H.add(_a)}}}
  for(let i=0;i<(g2?4:1);i++){if(g2){both(H,B,X[R.u],X[L.u],g2);ahead(H,B,g2,W[2],X[2])}clearLine(H,B,g2?-g2[0]-.05:-.08,len,.034,1)}if(g2)both(H,B,X[R.u],X[L.u],g2);
  // the point never goes into the ground
  if(H.y+B.y*len<.05){B.normalize();const y=Math.max(-.98,(.05-H.y)/len),l=Math.hypot(B.x,B.z)||1e-3,k=Math.sqrt(1-y*y)/l;B.set(B.x*k,y,B.z*k)}
  if(WANT.on){WANT.h.copy(H);WANT.b.copy(B).normalize();WANT.e.copy(E_);return s_(c,t)}
  if(revNow(c,t)){_a.copy(B).negate();basisQ(_qr,E_,_a).multiply(GRIP.R.qi)}else basisQ(_qr,E_,B).multiply(GRIP.R.qi);
  const hi=smooth(1.35,1.70,H.y);_p.set(lerp(-.80,-.95,hi),lerp(-.70,-.10,hi),lerp(-.30,-.05,hi));armIK(P,'R',H,_p,_qr,1,h?curlFor((ARM_GRIPS[h.arm?.id]||ARM_GRIPS.cutlass).main.r):1);wrist(P,T,R,WR,h&&(h.wrM||(h.wrM={})));fk(P,R.sh,R.h+1);GQ.copy(W[R.h]).invert().multiply(_qr);limit(GQ,c.type==='key'?GRK:GR,h&&h.wrM,'gq');
  // the other hand
  if(!g2){E(P,L.sh,0,0,.02);fk(P,L.sh,L.sh+1);fk(P,L.u,L.u+1)}
  if(g2){const w=smooth(0,1,h.gw2||0);if(w<1)left(P,T,c,S,t,g);_g2.copy(h.gq);h.gq.copy(GQ);bindLeft(h,P,w,0,h.sLm||(h.sLm={}),LPO,dt);h.gq.copy(_g2)}
  else left(P,T,c,S,t,g);
  return s_(c,t)}
const s_=(c,t)=>{const s=c.spin;if(!s)return 0;const a=s.a*smooth(s.t0,s.t1,t);return Math.abs(a)>Math.abs(s.a)-1e-4?0:a};
/** the free arm hangs from its own shoulder with a little bend in it, and swings against the blow: forward while he winds up, back and a hand's breadth out as the steel goes through */
function left(P,T,c,S,t,g){const{armIK,W,X,I}=T,k=Math.max(-1,Math.min(1,ch(c.cy,t)/(c.left==='back'?1.1:.75))),b=c.left==='back'?1.35:1,st=c.arc==='react'?.6:1;_p.set(.085+.055*Math.abs(k),-.594+.026*Math.abs(k),.030-.17*k*b*st).multiplyScalar(1).add(X[I.L.u]);if(S[25]>.5&&g>0){_a.set(S[19]+P.h.x,S[20]+P.h.y*.8,S[21]+P.h.z);_p.lerp(_a,g)}C.set(.55,-.20,-.95);armIK(P,'L',_p,C,null,1,.34)}
/** rotate a finished pose about a point on the floor */
export function spinPose(P,a,px,pz,BP0){_q.setFromAxisAngle(Y,a);P.q[0].premultiply(_q);_a.copy(BP0).add(P.h);_a.x-=px;_a.z-=pz;_a.applyQuaternion(_q);P.h.set(_a.x+px-BP0.x,P.h.y,_a.z+pz-BP0.z)}
