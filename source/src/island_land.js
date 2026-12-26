// New land for the big islands: plains, meadows, headlands and cliffs grown on the side of an island that was empty.
// What stood there before stays to the millimetre: the old ground is kept while the old things are built, then the new ground is switched on (landOn), and only plants on the seam are lifted with it.
//
//   LANDS['Skull Isle'] = { dir, parts, top, ... }
//   dir     compass bearing of the free side (radians, 0 = +z, a quarter turn = +x). Everything below is in the land's own frame: u = metres away from the middle of the island, v = to the side
//   parts   the outline: [[u0,v0,u1,v1,R],...] fat lines; they flow together
//   top     height of the plain. roll: how much it rolls
//   hills   [[u,v,radius,height,flat],...]  flat: 0..1, how much of it is a level top
//   cliffs  [[u0,v0,u1,v1,width,height],...] a line along the shore where the ground stands up straight
//   coves   [[u,v,R],...] bites out of the shore
//   trails  [[[u,v],...],...] beaten earth
//   wild    [[u,v,R],...] where the wild flowers are
//   bare    [[u,v,R],...] trodden ground
//   pools   [[u,v,R,depth],...] still water in the middle of the land; swamp:1 makes the ground dark and wet round them
//   keep    [[u,v,R],...] nothing changes here: something old lies there
import { noise2, fbm, lerp, clamp, smooth, sat } from './util.js';
const H=Math.hypot;export const seedOf=I=>I.seed??3.3; // the first town has no number of its own
export const LANDS={
'Skull Isle':{dir:1.18,top:3.6,roll:1.6,parts:[[60,-24,66,20,33],[70,20,98,30,17]],hills:[[97,31,19,9,.45],[66,-27,15,3.6,.55]],cliffs:[[88,20,118,34,9,3.5]],coves:[[104,-8,14]],trails:[[[34,2],[50,4],[62,8],[80,20],[96,30]],[[56,5],[60,-10],[66,-25]]],wild:[[58,20,15],[76,-8,14]]},
'Tortuga Bay':{dir:5.85,top:3.4,roll:1.4,parts:[[74,-20,80,24,35]],hills:[[92,-24,17,7.5,.4],[70,30,14,3,.6]],cliffs:[[104,-34,112,-8,9,3]],coves:[],trails:[[[48,4],[64,2],[80,-4],[92,-22]],[[66,2],[68,18],[70,30]],[[80,-4],[98,12]]],wild:[[84,14,18],[62,-22,12]]},
'Serpent Rock':{dir:2.9,top:3.8,roll:1.7,parts:[[72,-22,80,16,29],[80,16,112,34,16]],hills:[[114,35,17,11,.4],[74,-22,14,4,.55]],cliffs:[[90,8,124,26,10,4.5]],coves:[[112,2,13]],trails:[[[50,0],[66,0],[82,12],[98,24],[113,34]],[[68,0],[72,-20]]],wild:[[64,20,14],[84,-14,13]]},
"Blackbeard's Haven":{dir:2.3,top:3.6,roll:1.5,parts:[[66,-22,72,22,33]],hills:[[84,22,17,7,.5],[70,-28,14,3.2,.6]],cliffs:[[90,8,104,34,9,3.4]],coves:[[100,-14,12]],trails:[[[42,-2],[58,-2],[70,8],[83,21]],[[60,-3],[70,-26]]],wild:[[60,20,13],[84,-4,12]],keep:[[41,-37,3],[35,-6,1.5]]},
"Smuggler's Rest":{dir:1.35,top:3.4,roll:1.8,parts:[[62,-20,68,22,32],[90,-18,104,-14,15]],hills:[[104,-15,15,8.5,.4],[66,26,14,3.4,.55]],cliffs:[[108,-30,118,-6,8,3]],coves:[[100,10,13]],trails:[[[40,2],[56,0],[72,-8],[88,-15],[103,-15]],[[58,0],[66,24]]],wild:[[76,8,14],[52,-22,11]]},
'Gallows Cay':{dir:3.55,top:3.5,roll:1.5,parts:[[70,-20,76,18,31]],hills:[[92,14,16,8,.45],[72,-24,13,2.6,.6]],cliffs:[[98,-2,108,26,9,3.6]],coves:[],trails:[[[48,0],[62,-2],[78,6],[91,13]],[[64,-2],[72,-23]]],wild:[[60,18,12],[86,-10,13]],keep:[[36,-47,3]]},
'Rum Island':{dir:2.75,top:3.0,roll:1.2,parts:[[56,-24,64,20,33]],hills:[[66,-26,15,5,.6],[84,12,14,5.5,.4]],cliffs:[[92,0,100,24,8,2.6]],coves:[],trails:[[[32,0],[48,-2],[58,-12],[66,-25]],[[50,-2],[68,6],[83,12]]],wild:[[78,-10,14],[52,18,12]]},
"Widow's Watch":{dir:-.25,top:3.7,roll:1.6,parts:[[60,-6,72,-2,25],[92,-16,94,16,24]],hills:[[100,18,16,7.5,.45],[90,-22,13,3,.6]],cliffs:[[112,-8,116,28,9,3.6]],coves:[],trails:[[[40,-4],[56,-5],[74,-2],[90,8],[100,17]],[[76,-3],[90,-21]]],wild:[[92,-4,14],[64,2,11]],keep:[[36,33,3],[30,-32,3]]},
'Port Haven':{dir:2.2,top:4.6,roll:2.2,parts:[[112,-34,122,30,40],[136,20,156,30,18]],hills:[[157,31,20,8,.45],[120,-46,19,5,.55],[98,4,20,3,.6]],cliffs:[[150,14,172,34,10,4]],coves:[[158,-14,16]],trails:[[[70,4],[92,2],[112,6],[132,18],[156,30]],[[108,4],[114,-18],[120,-45]],[[112,6],[104,30],[112,48]]],wild:[[122,8,20],[96,-24,15],[112,44,15]]},
'Saint Orlane':{dir:1.35,top:4.8,roll:2.4,parts:[[158,-52,166,40,40],[186,32,206,44,19]],hills:[[206,45,21,8.5,.45],[164,-58,20,6,.55],[150,40,18,4.5,.55]],cliffs:[[200,26,224,46,10,4]],coves:[[204,-6,18]],trails:[[[126,-4],[146,-4],[166,10],[186,30],[205,44]],[[148,-4],[158,-30],[164,-56]],[[160,8],[152,24],[150,39]]],wild:[[172,-8,20],[176,38,15],[142,14,14]],bare:[[178,-34,8]]},
'The Tangle':{dir:4.85,top:1.9,roll:1.5,swamp:1,parts:[[118,-40,128,34,38]],hills:[[138,-44,17,6,.45],[106,38,17,2.6,.6],[150,18,17,3,.6]],cliffs:[[150,-52,158,-34,9,3]],coves:[[164,-10,15]],pools:[[128,6,16,1.9],[112,-18,11,1.5],[134,26,8,1.4],[116,22,9,1.4]],trails:[[[88,2],[100,-2],[120,-30],[137,-43]],[[100,-2],[102,20],[106,37]],[[106,37],[128,38],[149,19]]],wild:[[106,36,14],[136,-36,12]]}};
const seg=(u,v,a,b,c,d)=>{const X=c-a,Y=d-b,t=sat(((u-a)*X+(v-b)*Y)/(X*X+Y*Y||1));return H(u-a-X*t,v-b-Y*t)};
export const polyD=(u,v,P)=>{let m=1e9;for(let i=1;i<P.length;i++)m=Math.min(m,seg(u,v,P[i-1][0],P[i-1][1],P[i][0],P[i][1]));return m};
for(const n in LANDS){const L=LANDS[n];L.name=n;L.s=Math.sin(L.dir);L.c=Math.cos(L.dir);let far=0,U=0,V=0,W=0;for(const[a,b,c,d,R]of L.parts){far=Math.max(far,H(a,b)+R,H(c,d)+R);const w=R*(H(c-a,d-b)+R);U+=(a+c)/2*w;V+=(b+d)/2*w;W+=w}L.reach=far+6;L.mid=[U/W,V/W];L.r=0;for(const[a,b,c,d,R]of L.parts)L.r=Math.max(L.r,H(a-L.mid[0],b-L.mid[1])+R,H(c-L.mid[0],d-L.mid[1])+R)}
/** island-local x,z -> the land's own frame and back */
export const uvOf=(L,x,z)=>[x*L.s+z*L.c,x*L.c-z*L.s],xzOf=(L,u,v)=>[u*L.s+v*L.c,u*L.c-v*L.s];
/** how far inside the new outline (m), negative outside */
export function inland(L,u,v,sd){let d=-99;for(const p of L.parts){const q=p[4]-seg(u,v,p[0],p[1],p[2],p[3]);const k=14,h=Math.max(k-Math.abs(d-q),0)/k;d=Math.max(d,q)+h*h*k*.25}for(const p of L.coves||[]){const q=H(u-p[0],v-p[1])-p[2],k=8,h=Math.max(k-Math.abs(d-q),0)/k;d=Math.min(d,q)-h*h*k*.25}
  return d+(noise2(u*.055+sd,v*.055+9)-.5)*11+(noise2(u*.15+sd*2,v*.15)-.5)*4}
/** height of the new ground alone; under a landmark it is level (pads: [u,v,R], filled in by island_landmarks.js) */
export function landRaw(L,sd,u,v){let h=raw0(L,sd,u,v);for(const p of L.pads||[]){const q=H(u-p[0],v-p[1]);if(q<p[2]+6)h=lerp(h,p[3]??=raw0(L,sd,p[0],p[1]),smooth(p[2]+6,p[2]*.75,q)*.9)}return h}
function raw0(L,sd,u,v){const d=inland(L,u,v,sd);let c=0;for(const p of L.cliffs||[]){const q=seg(u,v,p[0],p[1],p[2],p[3]);c=Math.max(c,smooth(p[4]+7,p[4]*.55,q)*p[5])}
  if(d<0){const e=-d;return Math.max(-20,-(.12*e+.0045*e*e)*(1.35+c*.35))}
  const n=fbm(u*.03+sd,v*.03+sd*3,4)-.5,n2=noise2(u*.11+sd*5,v*.11)-.5;let h=.12*d/(1+.035*d)+smooth(5,20,d)*(L.top-1+n*L.roll*2.4+n2*.35);
  for(const[a,b,R0,T,f]of L.hills||[]){const R=R0*1.22,q=H(u-a,v-b)/R;if(q<1.5){const w=(noise2(u*.075+sd*2,v*.075+4)-.5)*.75+n2*.2;h+=T*(.72*smooth(1.15,.2+.45*f,q+w)+.28*smooth(.75,.3+.3*f,q-w*.6))*smooth(0,6,d)+T*.09*(noise2(u*.23+3,v*.23)-.5)*smooth(1.1,.6,q)}}
  if(c)h+=c*smooth(.6+n2*2,4.0+n2*2,d);for(const[a,b,R,T]of L.pools||[]){const q=H(u-a,v-b)/R+n2*.35;if(q<1.7)h=lerp(h,-T+n2*.6,smooth(1.25,.5,q))}return h}
/** new height at island-local x,z, given the old one */
export function landH(I,L,x,z,h0){const[u,v]=uvOf(L,x,z);if(u<0||inland(L,u,v,seedOf(I))<-60)return h0;const h=landRaw(L,seedOf(I),u,v),k=1.6,D=h-h0;if(D<=-k)return h0;let up=D;if(D<k){const w=(D+k)/(2*k);up=k*w*w}for(const q of L.keep||[])up*=smooth(q[2],q[2]+8,H(u-q[0],v-q[1]));return h0+up}
/** paint of the new ground: [grass,path,rock,cobble]; w = how new it is. gives back the tint */
export function landSplat(I,L,x,z,h,sl,S,w){const[u,v]=uvOf(L,x,z),n=(noise2(x*.5,z*.5)-.5)*1.1;let p=0;for(const T of L.trails||[])p=Math.max(p,smooth(1.35,.55,polyD(u,v,T)+n*.8));for(const b of L.bare||[])p=Math.max(p,smooth(b[2],b[2]*.6,H(u-b[0],v-b[1])+n));
  const gr=smooth(1.35,2.5,h+(noise2(x*.2,z*.2)-.5)*1.1),ro=smooth(.72,1.05,sl)*smooth(-.5,1,h);S[0]=lerp(S[0],gr*(1-p*.75),w);S[1]=Math.max(S[1]*(1-w),p*w*smooth(.8,1.6,h));S[2]=lerp(S[2],ro*(1-p),w);S[3]*=1-w;
  const g=noise2(u*.035+seedOf(I),v*.035)-.5;if(L.swamp){const m=smooth(1.7,.5,h)*w;S[1]=Math.max(S[1],m*.8);S[0]*=1-m*.8;return[lerp(1,.6,m),lerp(1,.6,m),lerp(.96,.52,m)]}return[1.05+g*.22,1.05+g*.06,1.0-g*.16]}
/** wild flowers: 0..1 */
export function wildAt(L,x,z){const[u,v]=uvOf(L,x,z);let m=0;for(const[a,b,R]of L.wild||[]){const q=smooth(R,R*.45,H(u-a,v-b));if(q>m)m=q}return m}
/** the new ground becomes the ground. Plants on the seam come up with it, stones that would lie under it go */
export function landOn(C){const{world,groups,colliders,grids,W0,sample}=C;world.lands=[];const fl=new Map(),key=(x,z)=>Math.round(x*20)+','+Math.round(z*20);for(const c of colliders)if(c.fl)fl.set(key(c.x,c.z),c);
  for(const g of grids){if(!g.D0)continue;const L=g.L,I=g.I,O={...g,D:g.D0},[mx,mz]=xzOf(L,L.mid[0],L.mid[1]);world.lands.push({isl:I.name,x:I.x+mx,z:I.z+mz,r:L.r,L,I});I.mr=L.reach;g.D=g.D1;
    const rise=(x,z)=>Math.abs(x-g.x)<g.H-2&&Math.abs(z-g.z)<g.H-2?sample(g,x,z)-sample(O,x,z):0;let up=0,gone=0;
    for(const q of groups){if(Math.hypot(q.x-g.x,q.z-g.z)>g.H*1.5)continue;for(const id in q.cur){const A=q.cur[id],rock=/^(rock|rub|kelp|reed)/.test(id);let hit=false;for(let o=0;o<A.length;o+=16){const d=rise(A[o+12],A[o+14]);if(d<.02)continue;if(rock&&d>.5){A[o+13]=-999;hit=true;continue}const c=fl.get(key(A[o+12],A[o+14]));A[o+13]+=d;up++;if(c){c.y0+=d;c.y1+=d}}
      if(hit){const N=[];for(let o=0;o<A.length;o+=16)if(A[o+13]>-900)for(let i=0;i<16;i++)N.push(A[o+i]);else gone++;q.cur[id]=Array.isArray(A)?N:new Float32Array(N);if(q.cl)q.cl[id]=null}}}
    for(const l of[world.hideSpots,world.bushes])for(const h of l||[])if(h.y!=null){const d=rise(h.x,h.z);if(d>.02)h.y+=d}
    for(const s of W0.surf)if(s.tag=='rock'&&s.t==2){const d=rise(s.x,s.z);if(d>.02)s.y+=d>.5?-9:d}
    (world.landLog??=[]).push(I.name+': '+up+' plants lifted, '+gone+' stones gone')}}
/** still water inside the land, in world metres: [x,z,R]. The sea draws no surf on it */
export const pondsOf=w=>{const o=[];for(const n in LANDS){const L=LANDS[n],I=w?.islands?.find(i=>i.name==n);if(I)for(const[u,v,R]of L.pools||[]){const p=xzOf(L,u,v);o.push([I.x+p[0],I.z+p[1],R])}}return o};
