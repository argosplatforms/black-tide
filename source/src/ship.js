import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Climb } from './climb.js';
import { shipLedges } from './ledge_registry.js';
import { clamp,lerp,sat,smooth,rng,fbm,noise2,Builder,bakeTex,kickTex,G } from './util.js';
import { makeClassShip,galleonLod,layoutOf,SPEC } from './ship_class.js';
import { Sculpt,FIG } from './ship_sculpt.js';
import { makeDeck } from './ship_deck.js';
import { bowAxis,head } from './ship_head.js';
import { Carve,sp,spiral,shell,crest,drop,hance,console_ } from './ship_trim.js';
import { makeCrew } from './ship_crew.js';
import { WEARF } from './ship_cloth.js';
import { wear } from './ship_art.js';
import {galGuard,stayTop} from './ship_sailcheck.js';
import {Spr,Tackle,Fall,Trim,Strike,Rudder,SAILG,braced,BRACE,sstep} from './ship_move.js';
export { harbourShips,warmClass,layoutOf,SPEC,SHOWPIECES,CLASSES,LOD } from './ship_class.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), PI=Math.PI, UP=V(0,1,0);
/* ================= hull form (ship-local: +Z bow, +X port, waterline y=0) ================= */
const YK=-2.05, MAIN=2.6, QD=4.8, FC=3.7, ZQ=-8.4, ZF=10;
const zb=y=>{const t=Math.max(0,(5-y)/7);return 17-1.6*t-4.6*t*t*t*t};                 // stem profile
const zs=y=>-14.55-.13*y-1.55*smooth(.9,2.7,y);                                       // sternpost + counter + transom
const wsn=y=>.12+(2.95*Math.pow(smooth(.5,2.7,y),.8))*(1-.035*Math.max(0,y-2.6));      // half width at the stern
const beam=y=>y<.9?4.4*Math.sqrt(Math.max(0,1-Math.pow((.9-y)/2.97,2.8))):4.4*(1-.055*Math.pow((y-.9)/2.85,1.5));
function half(y,z){const B=beam(y);if(z>=-1){const T=clamp((z+1)/(zb(y)+1),0,1),p=lerp(1.75,2.7,smooth(-1.6,3,y));return .1+Math.max(0,B-.1)*Math.pow(Math.max(0,1-Math.pow(T,p)),.72)}
  const T=clamp((-1-z)/(-1-zs(y)),0,1.05);return Math.max(.1,B-(B-Math.min(B,wsn(y)))*Math.pow(T,lerp(2.7,2.1,smooth(0,2.6,y))))}
const railY=z=>{const q=smooth(-7.75,-9.15,z),f=smooth(9.35,10.75,z);return 3.75+q*(2.05+.25*smooth(-9,-17,z))+f*(.92+.3*smooth(11,17,z))};
const deckY=z=>z<ZQ?QD:z>ZF?FC:MAIN;
export const STERN=-16.05,BOW=15.9;
/** the bowsprit's line and where the head is built; ship_head.js draws it */
const HEAD={cls:'galleon',half,railY,zb,bw:BOW,main:MAIN,deck:FC+.03,k:1,reach:13.5,fig:1,fy:2.6,fz:17.1},AX=bowAxis(HEAD);
/** inner face of the bulwark (half width) at ship-local z, measured where the planking is narrowest between deck and rail */
export function halfWidth(z){if(z<STERN-.02||z>BOW+.6)return 0;const y=deckY(z);return Math.max(0,Math.min(half(y+.05,z),half(railY(z),z))-.27)}
/** entry ports: a real gap in both bulwarks amidships, sill level with the deck. The boarding plank runs out of a slot under the starboard (-X) one */
export const GATE={z:.3,hw:1.05,y:MAIN+.03},GPLK={z:.3,hw:.62,y:MAIN-.012,len:3.4};
const GX=half(MAIN,GATE.z)+.07;
/** x half-width you can stand on at z, with the entry ports counted (use instead of halfWidth when walking through a gate) */
/** rope ladders hang this far out, at the entry ports on both sides */
const LADX=half(1.2,.3)+.2;
export const gateWidth=z=>Math.abs(z-GATE.z)<GATE.hw?GX:halfWidth(z);
const HATCH=[[0,1.8,1.2,1.55],[0,4.45,.85,.7]]; // x,z,hx,hz: low grated hatches you can walk on
/** pass the ship as third argument to include its run-out plank */
export function deckHeight(x,z,ship){const a=Math.abs(x);if(z<STERN||z>BOW||a>halfWidth(z)){if(a<=GX&&Math.abs(z-GATE.z)<GATE.hw)return GATE.y;return ship&&ship.plankAt?ship.plankAt(x,z):null}
  if(z>=ZQ&&z<=-5.4&&Math.abs(a-2.7)<=.6)return lerp(QD,MAIN,(z-ZQ)/3);
  if(z>=8.4&&z<=ZF&&Math.abs(a-2.2)<=.6)return lerp(MAIN,FC,(z-8.4)/1.6);
  if(z>=ZQ&&z<=ZF)for(const h of HATCH)if(a<h[2]+.07&&Math.abs(z-h[1])<h[3]+.07)return MAIN+.17;
  return deckY(z)}
const SLOTS=[2.45,-1.75,4.25,-3.6,6.9],LOWS=[3.35,-2.7,5.6];                            // gun ports on the main deck, middle first; then the lower gun deck
/** guns: scale, height of the bore, port opening (half width, half height), how far the trunnions stand behind the middle of the ship's side, limits of swivel and elevation */
const GUN={s:.88,y:MAIN+.036+.735*.88,cy:3.285,hw:.365,hh:.29,D:.8,yaw:.5,pit:.15,rec:.6,ly:1.5,lhh:.265},gunX=(z,y=GUN.cy)=>half(y,z)-.08;
const MM={z:-2.5,ys:[12.4,18.3,24.0],hw:[7.2,5.6,4],top:13,xt:18.7,truck:27.4,foot:[7.2,12.8,18.7],r:.32},
      FM={z:6.5,ys:[11.4,16.9,22.2],hw:[6.8,5.3,3.8],top:12,xt:17.3,truck:25.3,foot:[5.9,11.8,17.3],r:.32}, BR=.15; // BR: yards braced round
export const COLLIDERS=[{x:0,z:MM.z,r:.42,y0:2.6,y1:9},{x:0,z:FM.z,r:.42,y0:2.6,y1:8},{x:0,z:-6.05,r:.52,y0:2.6,y1:3.75},
  {x:0,z:-9.5,r:.36,y0:4.8,y1:6.6},{x:0,z:-9,r:.34,y0:4.8,y1:6.2},...[-.75,0,.75].map(x=>({x,z:-3.2,r:.16,y0:2.6,y1:3.6})),...[-.75,0,.75].map(x=>({x,z:5.8,r:.16,y0:2.6,y1:3.6})),
  ...AX.boxes.map(b=>({...b,bow:1})),{x:.0,z:9.72,r:.3,y0:2.6,y1:3.7},
  {x:1.25,z:9.55,r:.42,y0:2.6,y1:3.5},{x:-1.05,z:9.6,r:.33,y0:2.6,y1:3.5},{x:-2.3,z:-15.4,r:.36,y0:4.8,y1:5.7},{x:-1.62,z:-15.5,r:.36,y0:4.8,y1:5.7},{x:2.15,z:-15.35,r:.48,y0:4.8,y1:5.6},
  {x:0,z:MM.z,r:.2,y0:9,y1:15},{x:0,z:FM.z,r:.2,y0:8,y1:14},{x:0,z:MM.z+.4,r:.14,y0:13,y1:20},{x:0,z:FM.z+.4,r:.14,y0:12,y1:18.5}];
export const BOXES=[{x:0,z:ZQ-.02,hx:2.08,hz:.07,y0:4.8,y1:5.75},{x:3.68,z:ZQ-.02,hx:.36,hz:.07,y0:4.8,y1:5.75},{x:-3.68,z:ZQ-.02,hx:.36,hz:.07,y0:4.8,y1:5.75},
  {x:0,z:ZF+.05,hx:1.58,hz:.07,y0:3.7,y1:4.5},{x:3.1,z:ZF+.05,hx:.28,hz:.07,y0:3.7,y1:4.5},{x:-3.1,z:ZF+.05,hx:.28,hz:.07,y0:3.7,y1:4.5},
  ...[-1,1].flatMap(s=>[-.64,.64].map(d=>({x:s*2.7+d,z:-6.95,hx:.04,hz:1.45,y0:2.6,y1:5.6})))];

/* what stands on the deck and does not move */
const SOLIDS=[...COLLIDERS.filter(c=>c.r&&!(c.x===0&&(c.z===MM.z||c.z===FM.z||c.z===MM.z+.4||c.z===FM.z+.4))&&c.z!==-3.2&&c.z!==5.8&&c.z!==9.72).map(c=>({...c,kind:'thing'})),
  ...[-3.2,5.8].map(z=>({x:0,z,hx:.9,hz:.14,y0:MAIN,y1:3.75,kind:'fife'})),...AX.boxes.map(b=>({...b,kind:'bowsprit'})),{x:0,z:9.74,hx:.42,hz:.12,y0:MAIN,y1:5.1,kind:'belfry'},
  ...[-1,1].map(s=>({x:s*1.42,z:-8.12,hx:.52,hz:.16,y0:MAIN,y1:3.06,kind:'bench'})),...[-1,1].flatMap(s=>[[2.45,-8,.31],[3.05,-7.92,.29],[2.75,-7.35,.26]].map(([x,z,r])=>({x:s*x,z,r,y0:MAIN,y1:3.3,kind:'barrel'})))];
/* ================= climbing aloft (ship-local) ================= */
const BSP=AX.bs,RIG=z=>half(3.66,z)+.34;
/** tops you can stand on: [x,z,hx,hz,y] */
export const TOPS=[[0,MM.z+.05,1.15,1.1,MM.top+.01],[0,FM.z+.05,1.15,1.1,FM.top+.01],[0,MM.z+.47,.8,.52,MM.xt+.05],[0,FM.z+.47,.8,.52,FM.xt+.05]];
const yOfs=[.63,.49,.39],yRad=[.17,.13,.09];
function shipClimb(){const faces=[],beams=[],ledges=[],yards=[];
  for(const m of[MM,FM]){const fore=m===FM,za=fore?3.6:-5.2,zc=fore?6.25:-2.5,ty=m.top,z1=m.z+.4;
    for(const s of[-1,1]){const zm=(za+zc)/2,x=RIG(zm);
      faces.push({x:s*x,z:zm,y0:railY(zm)+.05,y1:ty-.6,w:(zc-za)-.2,w1:.5,x1:s*.34,z1:m.z-.12,nx:s,nz:0,kind:'rigging',part:'shrouds',mast:fore?'fore':'main',side:s,to:[s*.95,ty+.01,m.z-.1]});
      faces.push({x:s*1.12,z:m.z-.35,y0:ty+.05,y1:m.xt-.35,w:.95,w1:.3,x1:s*.2,z1:z1,nx:s,nz:0,kind:'rigging',part:'topmast shrouds',mast:fore?'fore':'main',side:s,to:[s*.55,m.xt+.05,z1]});
      ledges.push({ax:s*1.18,ay:ty,az:m.z-.95,bx:s*1.18,by:ty,bz:m.z+.6,nx:s,nz:0,kind:'balcony',part:'top rim'})}
    faces.push({x:0,z:m.z-.42,y0:MAIN+.5,y1:ty-.7,w:.34,x1:0,z1:m.z-.36,nx:0,nz:-1,kind:'ladder',part:'mast',mast:fore?'fore':'main',to:[0,ty+.01,m.z-.62]});
    faces.push({x:0,z:z1-.28,y0:ty+.3,y1:m.xt-.4,w:.3,nx:0,nz:-1,kind:'ladder',part:'topmast',mast:fore?'fore':'main',to:[0,m.xt+.05,z1-.36]});
    for(let k=0;k<3;k++){const b={a:[0,0,0],b:[0,0,0],r:yRad[k],kind:'yard',mast:fore?'fore':'main',k,y:m.ys[k],w:m.hw[k]*.97,pz:[m.z,m.z+.4,m.z+.66][k],off:yOfs[k]};yards.push(b);beams.push(b)}}
  for(const s of[-1,1])faces.push({x:s*LADX,z:GATE.z,y0:-1,y1:MAIN,w:.85,nx:s,nz:0,kind:'ladder',part:'side ladder',side:s,to:[s*(GX-.45),GATE.y,GATE.z]});
  // up onto the heel behind the bitts or from either side, then out along the spar to the cap and on along the jib-boom
  const t1=AX.th+.075,t2=t1+.10,h0=AX.top(AX.th+.01),h1=AX.top(t1),h2=AX.top(t2),bt=[0,AX.bittH-.02,AX.bittZ];ledges.push({ax:-.42,ay:AX.bittH-.24,az:bt[2]-.1,bx:.42,by:AX.bittH-.24,bz:bt[2]-.1,nx:0,nz:-1,kind:'beam',part:'bowsprit heel'});for(const s of[-1,1])ledges.push({ax:s*.3,ay:h1[1],az:h1[2],bx:s*.3,by:h2[1],bz:h2[2],nx:s,nz:0,kind:'beam',part:'bowsprit heel'});const dn=(p,r)=>[p[0],p[1]-r+.012,p[2]];beams.push({a:dn(AX.top(AX.th+.045),.24),b:dn(AX.top(.622),.24),r:.24,kind:'bowsprit'},{a:dn(AX.top(.63),.12),b:dn(AX.top(.975),.12),r:.12,kind:'jibboom'});
  for(const s of[-1,1]){let p=null;for(let i=0;i<=22;i++){const z=lerp(-16.4,14.8,i/22),q=[s*(half(railY(z),z)-.12),railY(z)+.085,z];if(p&&Math.abs((p[2]+z)/2-GATE.z)>1.45)beams.push({a:p,b:q,r:.22,kind:'caprail'});p=q}}
  shipLedges({ledges},{rail:railY,half,z0:-16.2,z1:14.6,gate:[GATE.z,1.45]});return{faces,beams,ledges,yards}}
/* ================= geometry helpers ================= */
const R=rng(77),rr=(a,b)=>a+(b-a)*R();
function setUV(g,f){const p=g.attributes.position,n=p.count,a=new Float32Array(n*2);for(let i=0;i<n;i++){const u=f(p.getX(i),p.getY(i),p.getZ(i),i);a[i*2]=u[0];a[i*2+1]=u[1]}g.setAttribute('uv',new THREE.BufferAttribute(a,2));return g}
/** chamfered box, wood grain (v) along the longest axis, metres based uv with random offset */
function cbox(w,h,d,b=.014,grain){const g=[],H=[w/2,h/2,d/2];b=Math.min(b,H[0]*.6,H[1]*.6,H[2]*.6);const L=grain??(w>=h&&w>=d?0:h>=d?1:2),ou=R()*3,ov=R()*3;
  const pos=[],uv=[],c=(sx,sy,sz,ax)=>{const s=[sx,sy,sz];return s.map((q,i)=>q*(H[i]-(i===ax?0:b)))};
  const put=(tri,ax)=>{for(const p of tri){pos.push(...p);const o=[0,1,2].filter(i=>i!==L),a=ax===o[0]?p[o[1]]:ax===o[1]?p[o[0]]:p[o[0]];uv.push(a+ou,ax===L?p[o[1]]*.5+ov:p[L]*.5+ov)}};
  const quad=(p,ax,out)=>{const e=(i,j)=>[p[j][0]-p[i][0],p[j][1]-p[i][1],p[j][2]-p[i][2]],A=e(0,1),B=e(0,2),n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]];
    const f=n[0]*out[0]+n[1]*out[1]+n[2]*out[2]<0;for(let i=1;i<p.length-1;i++)put(f?[p[0],p[i+1],p[i]]:[p[0],p[i],p[i+1]],ax)};
  const mk=(ax,s,u,v)=>{const q=[0,0,0],i1=(ax+1)%3,i2=(ax+2)%3;q[ax]=s;q[i1]=u;q[i2]=v;return q};
  for(let ax=0;ax<3;ax++)for(const s of[-1,1]){const o=[0,0,0];o[ax]=s;quad([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>c(...mk(ax,s,u,v),ax)),ax,o)}
  for(let ax=0;ax<3;ax++){const i1=(ax+1)%3,i2=(ax+2)%3;for(const s of[-1,1])for(const t of[-1,1]){const A=mk(ax,-1,s,t),B=mk(ax,1,s,t),o=[0,0,0];o[i1]=s;o[i2]=t;quad([c(...A,i1),c(...B,i1),c(...B,i2),c(...A,i2)],i1,o)}}
  for(const x of[-1,1])for(const y of[-1,1])for(const z of[-1,1])quad([c(x,y,z,0),c(x,y,z,1),c(x,y,z,2)],0,[x,y,z]);
  const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));q.computeVertexNormals();return q}
/** sweep a closed CCW profile [[side,up],…] along P; hard edges across, smooth along. uv: v along (wood) or u along (hull planks) */
function sweep(P,S,U,prof,{hullUV=false,cap=true,scale}={}){const out=[],n=P.length,m=prof.length,T=P[1].clone().sub(P[0]),flip=T.dot(S[0].clone().cross(U[0]))<0;const len=[0];for(let i=1;i<n;i++)len.push(len[i-1]+P[i].distanceTo(P[i-1]));
  const at=(i,j,o)=>o.copy(P[i]).addScaledVector(S[i],prof[j][0]*(scale?scale[i]:1)).addScaledVector(U[i],prof[j][1]*(scale?scale[i]:1)),ou=R()*4,row=Math.floor(R()*8);let acc=0;
  for(let j=0;j<m;j++){const k=(j+1)%m,w=Math.hypot(prof[k][0]-prof[j][0],prof[k][1]-prof[j][1]),pos=[],uv=[],ix=[],q=V();
    for(let i=0;i<n;i++)for(const [J,a] of[[j,0],[k,w]]){at(i,J,q);pos.push(q.x,q.y,q.z);hullUV?uv.push(len[i]*.25+ou,(row+.14+.72*sat((a+(w<.03?.0:0))/Math.max(w,.2)))/8):uv.push(acc+a+ou,len[i]*.5+ou)}
    for(let i=0;i<n-1;i++){const a=i*2,b=a+1,c=a+2,d=a+3;flip?ix.push(a,c,b,b,c,d):ix.push(a,b,c,b,d,c)}acc+=w;
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();out.push(g.toNonIndexed())}
  if(cap)for(const i of[0,n-1]){const pos=[],uv=[],q=V();for(let j=1;j<m-1;j++){const tr=(i===0)!==flip?[0,j+1,j]:[0,j,j+1];for(const J of tr){at(i,J,q);pos.push(q.x,q.y,q.z);uv.push(prof[J][0]*.3+ou,(row+.5+prof[J][1]*.2)/8)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();out.push(g)}
  return mergeGeometries(out)}
const rectP=(a0,a1,b0,b1,b=.015)=>[[a0,b0],[a1-b,b0],[a1,b0+b],[a1,b1-b],[a1-b,b1],[a0+b,b1],[a0,b1-b]];
/** tube with varying radius; r(t) */
function tube(P,r,seg=8,{squash=1,cap=true}={}){const n=P.length,pos=[],uv=[],ix=[],nr=[];let L=0,ref=V(0,0,1);const rf=typeof r==='function'?r:()=>r,ou=R()*3;
  for(let i=0;i<n;i++){const t=P[Math.min(i+1,n-1)].clone().sub(P[Math.max(i-1,0)]).normalize();if(i===0){ref=Math.abs(t.y)>.8?V(0,0,1):V(0,1,0)}const s=ref.clone().cross(t).normalize(),u=t.clone().cross(s);ref=u;if(i)L+=P[i].distanceTo(P[i-1]);const q=rf(i/(n-1));
    for(let j=0;j<=seg;j++){const a=j/seg*2*PI,c=Math.cos(a),d=Math.sin(a);const N=s.clone().multiplyScalar(c*squash).addScaledVector(u,d);pos.push(P[i].x+N.x*q,P[i].y+N.y*q,P[i].z+N.z*q);uv.push(j/seg*Math.max(.3,2*PI*rf(0))+ou,L*.5+ou)}}
  for(let i=0;i<n-1;i++)for(let j=0;j<seg;j++){const a=i*(seg+1)+j,b=a+1,c=a+seg+1,d=c+1;ix.push(a,b,c,b,d,c)}
  if(cap)for(const i of[0,n-1]){const k=pos.length/3;pos.push(P[i].x,P[i].y,P[i].z);uv.push(0,0);for(let j=0;j<seg;j++){const a=i*(seg+1)+j;i?ix.push(k,a,a+1):ix.push(k,a+1,a)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
  // weld the seam normals
  const N=g.attributes.normal;for(let i=0;i<n;i++){const a=i*(seg+1),b=a+seg,v=V(N.getX(a)+N.getX(b),N.getY(a)+N.getY(b),N.getZ(a)+N.getZ(b)).normalize();N.setXYZ(a,v.x,v.y,v.z);N.setXYZ(b,v.x,v.y,v.z)}return g}
const spline=(pts,n)=>new THREE.CatmullRomCurve3(pts.map(p=>V(...p)),false,'centripetal').getPoints(n);
/** turned work from [r,y] pairs: round about the axis, but every step of the profile keeps its edge */
function lathe(pts,seg=12){const m=pts.length,pos=[],nor=[],uv=[],ix=[],rm=Math.max(...pts.map(p=>p[0])),o=R()*3,uk=Math.max(.35,2*PI*rm),S=[];for(let i=0;i<m-1;i++){const a=pts[i],b=pts[i+1],dr=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dr,dy);S.push(l<1e-6?null:[dy/l,-dr/l])}
  const at=(i,n)=>n&&S[i]&&S[i][0]*n[0]+S[i][1]*n[1]>.80?(l=>[(S[i][0]+n[0])/l,(S[i][1]+n[1])/l])(Math.hypot(S[i][0]+n[0],S[i][1]+n[1])):S[i];
  for(let i=0;i<m-1;i++){if(!S[i])continue;const na=at(i,S[i-1]),nb=at(i,S[i+1]),k0=pos.length/3;for(const[p,n]of[[pts[i],na],[pts[i+1],nb]])for(let j=0;j<=seg;j++){const f=j/seg*2*PI,s=Math.sin(f),c=Math.cos(f),r=Math.max(p[0],.0001);pos.push(r*s,p[1],r*c);nor.push(n[0]*s,n[1],n[0]*c);if(Math.abs(S[i][1])>.9)uv.push(r*s+o,r*c*.5+o);else uv.push(j/seg*uk+o,p[1]*.5+o)}
    for(let j=0;j<seg;j++){const a=k0+j,b=a+1,c=a+seg+1,d=c+1;ix.push(a,b,c,b,d,c)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);return g}
/** cut facets instead of a soft skin: for carved scrolls and forged iron */
const crisp=g=>{g=g.index?g.toNonIndexed():g;g.computeVertexNormals();return g};
function mirrorX(g){g=g.index?g.toNonIndexed():g.clone();for(const k of['position','normal']){const a=g.attributes[k];for(let i=0;i<a.count;i++)a.setX(i,-a.getX(i))}
  for(const k in g.attributes){const a=g.attributes[k],s=a.itemSize,A=a.array;for(let i=0;i<a.count;i+=3)for(let c=0;c<s;c++){const x=A[(i+1)*s+c];A[(i+1)*s+c]=A[(i+2)*s+c];A[(i+2)*s+c]=x}}return g}
const M=(p,r,s)=>new THREE.Matrix4().compose(V(...(p||[0,0,0])),new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r||[0,0,0]))),typeof s==='object'?V(...s):V(1,1,1).multiplyScalar(s??1));
const mix_=(a,b,t)=>a+(b-a)*t;
const basis=(p,r,u,n)=>new THREE.Matrix4().makeBasis(r,u,n).setPosition(p);
/* ropes: own attribute layout so the shader can keep them ≥ ~1 px wide far away */
class Ropes{constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.r=[];this.t=[];this.T=null;this.m=[];this.cl=[];this.ct=[];this.M=null;this.K=null;this.E=[]}
  tag(T,f){this.T=T;f();this.T=null}
  line(P,r=.02,col=0x2a2018,seg=5){const C=new THREE.Color(col).multiplyScalar(rr(.85,1.15)),n=P.length;let L=0,prev=null;const ring=[];
    for(let i=0;i<n;i++){const t=P[Math.min(i+1,n-1)].clone().sub(P[Math.max(i-1,0)]).normalize(),ref=prev||(Math.abs(t.y)>.9?V(1,0,0):UP),s=ref.clone().cross(t).normalize(),u=t.clone().cross(s);prev=u;if(i)L+=P[i].distanceTo(P[i-1]);
      const q=[];for(let j=0;j<=seg;j++){const a=j/seg*2*PI;q.push([P[i],s.clone().multiplyScalar(Math.cos(a)).addScaledVector(u,Math.sin(a)),j/seg,L,i/(n-1)])}ring.push(q)}
    const v0=this.r.length,mA=this.M||ropeOwn(P[0],P[n-1]),K=this.K;if(!this.quiet)this.E.push({a:P[0].clone(),b:P[n-1].clone(),T:this.T,M:mA[0],K,r,free:this.free||'',P,loop:P[0].distanceTo(P[n-1])<.05});
    const put=v=>{this.m.push(mA[0],this.M&&this.M.length<3?this.M[1]:mA[2]?1-v[4]:v[4]);this.p.push(v[0].x+v[1].x*r,v[0].y+v[1].y*r,v[0].z+v[1].z*r);this.n.push(v[1].x,v[1].y,v[1].z);this.u.push(v[2],v[3]);this.c.push(C.r,C.g,C.b);this.r.push(r);const T=this.T;if(T)this.t.push(lerp(T[1],T[3],v[4]),T[0]*2+lerp(T[2],T[4],v[4]));else this.t.push(0,0)};
    for(let i=0;i<n-1;i++)for(let j=0;j<seg;j++){const a=ring[i][j],b=ring[i][j+1],c=ring[i+1][j],d=ring[i+1][j+1];[a,b,c,b,d,c].forEach(put)}if(K)this.cl.push([K,v0,this.r.length]);return this}
  r2(a,b,r,sag=0,col,seg=5){const A=V(...a),B=V(...b),n=sag?Math.max(4,Math.min(12,Math.round(A.distanceTo(B)*1.1))):1,P=[];for(let i=0;i<=n;i++){const t=i/n;P.push(A.clone().lerp(B,t));P[i].y-=sag*4*t*(1-t)}return this.line(P,r,col,seg)}
  geo(){const g=new THREE.BufferGeometry(),f=(k,a,s)=>g.setAttribute(k,new THREE.Float32BufferAttribute(a,s));f('position',this.p,3);f('normal',this.n,3);f('uv',this.u,2);f('color',this.c,3);f('aR',this.r,1);f('aPv',this.t,2);f('aMs',this.m,2);const nv=this.r.length,A=new Float32Array(nv*4),B=new Float32Array(nv*4);for(const[k,i0,i1]of this.cl)for(let i=i0;i<i1;i++){A.set(k[0],i*4);B.set(k[1],i*4)}g.setAttribute('aCl',new THREE.BufferAttribute(A,4));g.setAttribute('aCt',new THREE.BufferAttribute(B,4));return g}}

/* ---- which mast a thing belongs to (1 main, 2 fore, 0 the hull): everything above the place where a mast breaks goes with it ---- */
const BRK=MAIN+1.35;
const own=(x,y,z)=>{if(y<BRK||z<-13.4)return 0;/* the stern lanterns stay with the hull */for(const[m,i]of[[MM,1],[FM,2]])if(Math.abs(x)<1.35&&Math.abs(z-m.z-.3)<1.3)return i;return y>7&&z<15?(z<2.3?1:2):0};
/** rope ends: a = mast at the weight-1 end, b = the other; 16 = a shroud or stay that hangs on over the side as the mast goes */
function ropeOwn(A,B){const a=own(A.x,A.y,A.z),b=own(B.x,B.y,B.z);if(a===b)return[a+4*b,1,0];const keep=!a!==!b&&A.x*B.x>0&&Math.abs(a?B.x:A.x)>2?16:0;return a?[a+4*b+keep,1,1]:[b+4*a+keep,1,0]}
/** a mast tag for a finished piece of timber or iron, from its bounds */
export function mastOf(g){if(g.userData.ms!=null)return g.userData.ms;g.computeBoundingBox();const b=g.boundingBox,x=(b.min.x+b.max.x)/2,z=(b.min.z+b.max.z)/2;return b.min.y<BRK-.02?0:own(x,(b.min.y+b.max.y)/2,z)}

/* ================= textures (baked once per renderer) ================= */
const PLANK=(rows,butts,mx,my,c1,c2,seam)=>`
void surf(in vec2 uv,out vec3 col,out float h,out float rough){float R=${rows}.;float row=floor(uv.y*R),fy=fract(uv.y*R);float bx=uv.x*${butts}.+hash(vec2(row,3.7))*.9;float bi=mod(floor(bx),${butts}.),fx=fract(bx);
 float id=hash(vec2(row*1.7+.3,bi*3.1+1.2)),id2=hash(vec2(row*2.3+9.,bi*5.7+4.));
 float dy=min(fy,1.-fy)*${(my/rows).toFixed(4)},dx=min(fx,1.-fx)*${(mx/butts).toFixed(4)};float wob=(tn(uv*vec2(24.,${rows*2}.),vec2(24.,${rows*2}.))-.5)*.004;
 float d=min(dx,dy+wob),sm=smoothstep(.0,.011,d),bev=smoothstep(.004,.03,d);
 vec2 off=vec2(floor(id*13.),floor(id2*31.));
 float g=tfbm(uv*vec2(5.,${rows*9}.)+off,vec2(5.,${rows*9}.)),f=tn(uv*vec2(20.,${rows*34}.)+off,vec2(20.,${rows*34}.)),lg=tfbm(uv*vec2(3.,4.),vec2(3.,4.));
 vec2 kp=uv*vec2(7.,R);vec2 ki=floor(kp);float kh=hash(mod(ki,vec2(7.,R))+7.7);vec2 kf=(fract(kp)-vec2(.3+.4*kh,.5))*vec2(${(mx/7).toFixed(3)},${(my/rows).toFixed(4)});float kd=length(kf*vec2(.55,1.));float kn=step(.72,kh)*smoothstep(.035,.004,kd);
 float ring=step(.72,kh)*smoothstep(.09,.02,kd)*(.5+.5*sin(kd*420.));
 float nx=min(abs(dx-.05),abs(fract(uv.x*${(mx/.8).toFixed(1)})-.5)*.8);float ny=abs(abs(fy-.5)-.3)*${(my/rows).toFixed(4)};float nail=smoothstep(.0105,.006,length(vec2(nx,ny)));
 float crack=smoothstep(.60,.72,tn(uv*vec2(6.,${rows*14}.)+off.yx,vec2(6.,${rows*14}.)))*smoothstep(.45,.8,id2+lg*.3);
 col=mix(vec3(${c1}),vec3(${c2}),clamp(id*.75+g*.55-.15,0.,1.));col*=.80+.34*g;col*=.92+.16*f;col*=.86+.28*lg;col=mix(col,col*vec3(.92,.96,1.06)+.02,id2*.8);
 col*=1.-.5*ring*.6;col=mix(col,col*.35,kn);col*=1.-.3*crack;col*=mix(.72,1.,bev);col=mix(vec3(${seam}),col,sm);col=mix(col,vec3(.09,.075,.065),nail*.9);
 h=.35*sm+.35*bev+.13*g+.04*f+.05*id-.12*crack-.1*nail-.05*kn;rough=mix(.95,.62+.25*g,sm)+.06*(1.-id);}`;
const WOOD=`void surf(in vec2 uv,out vec3 col,out float h,out float rough){float w=tn(uv*vec2(3.,3.),vec2(3.));vec2 T=vec2(26.,4.);float g=tfbm(uv*T+vec2(0.,w*.0),T),f=tn(uv*vec2(110.,12.),vec2(110.,12.)),l=tfbm(uv*vec2(4.,2.),vec2(4.,2.));
 float cr=smoothstep(.66,.76,tn(uv*vec2(34.,5.)+3.,vec2(34.,5.)))*smoothstep(.4,.7,l);col=mix(vec3(.47,.34,.22),vec3(.72,.56,.38),g);col*=.8+.3*f;col*=.72+.55*l;col*=1.-.6*cr;h=.5*g+.22*f+.15*l-.4*cr;rough=.6+.3*g+.1*cr;}`;
const IRON=`void surf(in vec2 uv,out vec3 col,out float h,out float rough){float a=tfbm(uv*9.,vec2(9.)),b=tfbm(uv*40.,vec2(40.)),p=smoothstep(.62,.75,tn(uv*56.,vec2(56.)));float ru=smoothstep(.5,.72,a*.7+b*.4);col=mix(vec3(.78),vec3(.62,.40,.27),ru*.55);col*=.75+.4*b;h=.4*b+.3*a-.3*p;rough=.42+.3*ru+.2*b;}`;
const CLOTH=`void surf(in vec2 uv,out vec3 col,out float h,out float rough){float a=tfbm(uv*5.,vec2(5.)),b=tfbm(uv*vec2(26.,9.),vec2(26.,9.)),st=tfbm(uv*vec2(14.,3.)+5.,vec2(14.,3.));float wx=sin(uv.x*6.28318*170.),wy=sin(uv.y*6.28318*170.);float s=fract(uv.x*4.);float seam=smoothstep(.02,.008,abs(s-.5))+.0;float sd=smoothstep(.03,.0,abs(s-.5));
 float cr=tfbm(uv*vec2(10.)+vec2(3.,8.),vec2(10.));cr=1.-abs(cr*2.-1.);cr=pow(cr,6.);col=vec3(.80)*(.62+.42*a)*(.8+.36*b);col*=.82+.36*st;col*=1.-.32*sd;col+=.10*cr*a;h=.25*b+.35*cr+.10*(wx*wy)+.4*seam+.3*a;rough=.86+.1*b;}`;
const FOLDS=`void surf(in vec2 uv,out vec3 col,out float h,out float rough){vec2 a=uv-vec2(0.,0.),b=uv-vec2(1.,0.);float an=atan(a.y,a.x)*7.,bn=atan(b.y,-b.x)*7.;float n=tfbm(uv*4.,vec2(4.));
 float r1=sin(an*3.1+n*4.)*exp(-length(a)*2.2),r2=sin(bn*3.1+n*4.+1.)*exp(-length(b)*2.2);float hang=sin(uv.x*6.2831*9.+n*7.)*smoothstep(.45,1.,uv.y)*.35;float d=tfbm(uv*vec2(7.,5.)+3.,vec2(7.,5.));h=.30*r1+.30*r2+.16*hang+.55*d+.35*n;col=vec3(h);rough=.9;}`;
const ROPE=`void surf(in vec2 uv,out vec3 col,out float h,out float rough){float s=fract(uv.x*3.+uv.y*3.);float b=sin(s*3.14159);float f=tn(vec2(uv.x*3.+uv.y*3.,uv.y*30.-uv.x*30.)*vec2(6.,1.),vec2(1e4));col=vec3(.80,.68,.50)*(.35+.65*b)*(.8+.3*f);h=b;rough=.9;}`;
function emblem(){const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.translate(256,256);x.fillStyle=x.strokeStyle='#fff';x.lineCap=x.lineJoin='round';
  // crossed cutlasses (behind)
  for(const s of[-1,1]){x.save();x.scale(s,1);x.rotate(-.78);x.beginPath();x.moveTo(-9,150);x.quadraticCurveTo(-26,-40,18,-232);x.quadraticCurveTo(34,-60,13,150);x.closePath();x.fill();
    x.globalCompositeOperation='destination-out';x.lineWidth=3;x.beginPath();x.moveTo(-3,140);x.quadraticCurveTo(-14,-20,15,-180);x.stroke();x.globalCompositeOperation='source-over';
    x.fillRect(-34,146,68,12);x.lineWidth=11;x.beginPath();x.moveTo(-28,152);x.quadraticCurveTo(-52,200,-4,214);x.stroke();x.fillRect(-9,156,19,54);x.beginPath();x.arc(0,216,14,0,7);x.fill();x.restore()}
  const cut=f=>{x.globalCompositeOperation='destination-out';f();x.globalCompositeOperation='source-over'};
  // skull with a halo cut from the blades
  const sk=()=>{x.beginPath();x.moveTo(-92,-30);x.bezierCurveTo(-104,-150,104,-150,92,-30);x.bezierCurveTo(92,8,70,18,60,34);x.lineTo(54,82);x.bezierCurveTo(30,100,-30,100,-54,82);x.lineTo(-60,34);x.bezierCurveTo(-70,18,-92,8,-92,-30);x.closePath()};
  cut(()=>{x.lineWidth=26;sk();x.stroke();x.fill()});sk();x.fill();
  cut(()=>{for(const s of[-1,1]){x.save();x.scale(s,1);x.beginPath();x.moveTo(14,-14);x.bezierCurveTo(18,-52,68,-54,70,-20);x.bezierCurveTo(70,8,30,16,14,-14);x.fill();x.restore()}
    x.beginPath();x.moveTo(0,4);x.lineTo(-13,34);x.lineTo(0,28);x.lineTo(13,34);x.closePath();x.fill();x.lineWidth=5;for(let i=-3;i<=3;i++){x.beginPath();x.moveTo(i*13,56);x.lineTo(i*12,90);x.stroke()}x.beginPath();x.moveTo(-50,60);x.quadraticCurveTo(0,74,50,60);x.stroke();
    x.lineWidth=4;x.beginPath();x.moveTo(30,-112);x.lineTo(16,-88);x.lineTo(28,-76);x.lineTo(14,-58);x.stroke()});
  // breaking wave beneath
  cut(()=>{x.beginPath();x.moveTo(-230,150);x.quadraticCurveTo(0,96,230,150);x.lineTo(230,256);x.lineTo(-230,256);x.fill()});
  for(let k=0;k<3;k++){x.lineWidth=15-k*4;x.beginPath();const w=200-k*34,y=150+k*27;x.moveTo(-w,y+8);for(let i=0;i<4;i++){const a=-w+i*w/2;x.bezierCurveTo(a+w*.14,y-34,a+w*.34,y-34,a+w*.36,y-8);x.bezierCurveTo(a+w*.34,y-16,a+w*.24,y-10,a+w*.3,y+8);x.quadraticCurveTo(a+w*.4,y+14,a+w*.5,y+8)}x.stroke()}
  wear(x,3);const t=new THREE.CanvasTexture(c);t.anisotropy=8;return t}
function nameTex(){const c=document.createElement('canvas');c.width=512;c.height=64;const x=c.getContext('2d');x.fillStyle='#120c08';x.fillRect(0,0,512,64);x.strokeStyle='#8a6424';x.lineWidth=3;x.strokeRect(4,4,504,56);x.fillStyle='#d2a044';x.font='bold 42px "IM Fell English SC",Georgia,"Times New Roman",serif';x.textAlign='center';x.textBaseline='middle';try{x.letterSpacing='9px'}catch(e){}x.fillText('BLACK TIDE',258,34);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}

/* ================= geometry (built once, shared by all ships) ================= */
const DARK=0x8a6448,OLD=0xb0906a,PALE=0xe0c9a2,TAR=0x3b2d22,BLK=0x26211d,IR=0x34343a,BRASS=0xc8923a,HEMP=0xb39a72;
const LANT=[[1.95,5.55,13.1],[-1.95,5.55,13.1],[3.98,4.75,2.9],[-3.98,4.75,2.9],[4,4.75,-6.6],[-4,4.75,-6.6],[2.15,7.35,-16.7],[-2.15,7.35,-16.7]];
let GEO=null,DBG=null;const AN=[],ANR=.35;
/** an admiralty anchor hanging from its ring at the origin: [geometry, iron?, colour] */
function anchorBits(){const L=[],A=(g,p,q,c=0x25252b,k=1)=>L.push([(g.index?g.toNonIndexed():g).applyMatrix4(M(p,q)),k,c]);A(new THREE.TorusGeometry(.13,.024,8,18),[0,0,0],[0,PI/2,0]);
  A(new THREE.CylinderGeometry(.062,.085,2.5,8,1),[0,-1.36,0]);A(cbox(.15,.24,.15,.02),[0,-.2,0]);
  const arm=(q)=>{const P=[];for(let i=0;i<=9;i++){const t=i/9,a=-PI/2+q*t*1.02;P.push(V(Math.cos(a)*1.02,-1.62+Math.sin(a)*1.02,0))}return tube(P,t=>.092-.05*t,6)};for(const q of[-1,1]){A(arm(q),[0,0,0]);const a=-PI/2+q*.86,c=Math.cos(a),d=Math.sin(a);
    const sh=new THREE.Shape();[[0,.27],[.17,-.02],[.11,-.2],[-.11,-.2],[-.17,-.02]].forEach((p,i)=>i?sh.lineTo(...p):sh.moveTo(...p));A(new THREE.ExtrudeGeometry(sh,{depth:.035,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:1}).translate(0,0,-.018).applyMatrix4(new THREE.Matrix4().makeBasis(V(0,0,1),V(-d*q,c*q,0),V(-c,-d,0).multiplyScalar(q))),[c*.94,-1.62+d*.94,0],[0,0,0])}
  for(const q of[-1,1])A(cbox(.17,.17,1.05,.03),[0,-.34,q*.56],[0,0,0],0x6b5038,0);for(const z of[-.95,-.5,-.16,.16,.5,.95])A(cbox(.195,.195,.05,.008),[0,-.34,z]);return L}
const flatten=L=>{for(const g of L)for(const k in g.attributes)if(!['position','normal','uv','color'].includes(k))g.deleteAttribute(k);return mergeGeometries(L)},painted=(g,c)=>{const n=g.attributes.position.count,C=new THREE.Color(c),a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=C.r;a[i*3+1]=C.g;a[i*3+2]=C.b}g.setAttribute('color',new THREE.BufferAttribute(a,3));if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));return g};
function buildGeo(){
  const B=new Builder(),r=new Ropes(),rB=new Ropes(),X=[]; // B keys: hull wood deck iron glass detail; r standing rigging; X foretop-only ropes
  const F=new Builder(),rF=new Ropes();                    // fore topmast (can break away)
  let tS=null,tR=0;const tM=new Map();r.sl=[];const tg=s=>{for(const k in B.b){const L=B.b[k];for(let i=tM.get(k)||0;i<L.length;i++)if(tS)L[i].userData.sl=tS;tM.set(k,L.length)}const n=r.p.length/3;if(tS&&n>tR)r.sl.push([tS,tR,n-tR]);tR=n;tS=s};
  // --- hull keyed helper: id 0 planking .25 wale .5 trim .75 gold 1 raw inner timber
  const H=(g,id=0,ao=1,m)=>{if(m){g=g.clone().applyMatrix4(m)}const n=g.attributes.position.count,c=new Float32Array(n*3),v=R();for(let i=0;i<n;i++){c[i*3]=ao;c[i*3+1]=id;c[i*3+2]=v}g.setAttribute('color',new THREE.BufferAttribute(c,3));B.add('hull',g)};
  const HM=(g,id,ao)=>{H(g,id,ao);H(mirrorX(g),id,ao)};
  const W=(g,o={},k='wood')=>{const c=new THREE.Color(o.c??DARK);c.multiplyScalar(rr(.86,1.14));B.add(k,g,{...o,c:c.getHex()})};
  const WM=(g,o={},k)=>{const m=o.m||M(o.p,o.r,o.s),q=g.clone().applyMatrix4(m);W(q,{c:o.c},k);W(mirrorX(q),{c:o.c},k)};
  const I=(g,o={},k='iron')=>B.add(k,g,{c:IR,...o}), IM=(g,o={},k)=>{const q=g.clone().applyMatrix4(o.m||M(o.p,o.r,o.s));I(q,{c:o.c??IR},k);I(mirrorX(q),{c:o.c??IR},k)};
  /** Carve shapes into the ship's own buffers: paint and gilding with the hull, bare timber and iron with theirs */
  const carve=C=>{const HI={plank:0,wale:.25,trim:.5,gold:.75,raw:1},WC={spar:0x7f5e3f,jib:0x6a4d33,oak:DARK,brass:BRASS};
    for(const o of C.L){const n=o.a.length,g=new THREE.BufferGeometry(),h=HI[o.m],c=new Float32Array(n*3),q=new THREE.Color(WC[o.m]??IR),v=R();for(let i=0;i<n;i++){if(h!=null){c[i*3]=o.a[i];c[i*3+1]=h;c[i*3+2]=v;const a=o.u[i*2],b=o.u[i*2+1];o.u[i*2]=b*.25+v;o.u[i*2+1]=(3.5+.36*Math.sin(a*7))/8}else{c[i*3]=q.r*o.a[i];c[i*3+1]=q.g*o.a[i];c[i*3+2]=q.b*o.a[i];o.u[i*2+1]*=.5}}
      g.setAttribute('position',new THREE.Float32BufferAttribute(o.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(o.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(o.u,2));g.setAttribute('color',new THREE.BufferAttribute(c,3));B.add(h!=null?'hull':o.m==='iron'||o.m==='brass'?'iron':'wood',g)}};
  // ---- shell
  const zs0=[];for(let i=0;i<=30;i++)zs0.push(-16.95+i*.72);for(let i=1;i<=26;i++){const t=i/26;zs0.push(4.65+12.2*(1-Math.pow(1-t,1.55)))}
  for(let i=0;i<9;i++){zs0.push(-9.2+i*.19);zs0.push(9.3+i*.18)}zs0.sort((a,b)=>a-b);
  const cols=zs0.filter((z,i)=>!i||z-zs0[i-1]>.04),NV=30,vs=[];for(let i=0;i<=NV;i++)vs.push(i<14?i/14*.52:.52+(i-14)/(NV-14)*.48);
  {const pos=[],uv=[],ix=[],n=cols.length;for(let i=0;i<n;i++){let s=(cols[i]-zs(5))/(zb(4.6)-zs(5));s=clamp(s,0,1);if(i===0)s=0;if(i===n-1)s=1;const top=railY(cols[i]);let g=0,px=0,py=YK;
      for(let j=0;j<=NV;j++){const y=lerp(YK,top,vs[j]),z=lerp(zs(y),zb(y),s),x=half(y,z);if(j)g+=Math.hypot(x-px,y-py);px=x;py=y;pos.push(x,y,z);uv.push(z*.25,.5+(y>.4?(y*1.03):(.41-(.41-y)*1.25))/2.08)}}
    for(let i=0;i<n-1;i++)for(let j=0;j<NV;j++){const a=i*(NV+1)+j,b=a+1,c=a+NV+1,d=c+1;ix.push(a,b,c,b,d,c)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
    // ensure outward
    const N=g.attributes.normal,m=Math.floor(n/2)*(NV+1)+18;if(N.getX(m)<0){g.index.array.reverse();g.computeVertexNormals()}HM(g.toNonIndexed(),0)}
  // horizontal strips laid on the shell
  const strip=(yf,z0,z1,prof,id,o={})=>{const P=[],S=[],U=[],n=o.n??56;const hf=o.half||half;for(let i=0;i<=n;i++){let t=i/n;if(z1>10)t=1-Math.pow(1-t,1.35);const z=lerp(z0,z1,t),y=yf(z),e=.05,zz=Math.min(z,zb(y)-.02);const dx=(hf(y,zz+e)-hf(y,zz-e))/(2*e),L=Math.hypot(1,dx);P.push(V(hf(y,zz)+(o.off||0),y,zz));S.push(V(1/L,0,clamp(-dx/L,-1,1)));U.push(UP)}
    HM(sweep(P,S,U,prof,{hullUV:true,cap:o.cap??true}),id,o.ao)};
  const sh=z=>.0032*(z+1.5)*(z+1.5)*(z>0?1.15:1);                              // sheer rise
  strip(z=>1.72+sh(z)*.95,-16,16.2,rectP(-.05,.085,-.15,.15,.03),.25);
  strip(z=>1.28+sh(z)*.9,-15.0,15.6,rectP(-.05,.06,-.1,.1,.02),.25);
  strip(z=>2.42+sh(z)*.42,-16.6,16.4,rectP(-.05,.05,-.045,.045,.012),.5);
  strip(z=>2.62+sh(z)*.42,-16.6,16.5,rectP(-.05,.075,-.05,.05,.02),.5);
  strip(z=>railY(z)-.12,-16.85,16.7,rectP(-.05,.065,-.06,.06,.02),.5,{n:90});
  strip(()=>4.78,-16.75,-8.9,rectP(-.05,.07,-.06,.06,.02),.5,{n:20});strip(()=>4.62,-16.7,-8.7,rectP(-.05,.04,-.03,.03,.01),.75,{n:20});
  strip(()=>3.72,10.3,16.6,rectP(-.05,.06,-.05,.05,.02),.5,{n:24});
  // cap rail
  {const P=[],S=[],U=[],n=110;for(let i=0;i<=n;i++){const t=i/n,z=lerp(-16.95,16.78,t<.6?t:.6+.4*(1-Math.pow(1-(t-.6)/.4,1.3))),y=railY(z),dz=.04,dx=(half(y,z+dz)-half(y,z-dz))/(2*dz),L=Math.hypot(1,dx),s=(railY(z+dz)-railY(z-dz))/(2*dz),K=Math.hypot(1,s);P.push(V(half(y,z)-.12,y+.035,z));S.push(V(1/L,0,-dx/L));U.push(V(0,1/K,-s/K))}
    HM(sweep(P,S,U,rectP(-.24,.24,-.05,.05,.025),{hullUV:true}),.5)}
  // inner bulwark lining + timberheads
  const inner=(z0,z1,y0f,seg)=>{const pos=[],uv=[],ix=[],m=5;for(let i=0;i<=seg;i++){const z=lerp(z0,z1,i/seg),y0=y0f(z)-.05,y1=railY(z);for(let j=0;j<=m;j++){const y=lerp(y0,y1,j/m);pos.push(Math.max(.02,half(y,z)-.18),y,z);uv.push(z*.25+.3,y*.48+.2)}}
    for(let i=0;i<seg;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+1,c=a+m+1,d=c+1;ix.push(a,c,b,b,c,d)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
    if(g.attributes.normal.getX(3)>0){g.index.array.reverse();g.computeVertexNormals()}HM(g.toNonIndexed(),1,.92)};
  inner(-16.74,-8.4,()=>QD,19);inner(-8.6,10.1,()=>MAIN,40);inner(10,16.35,()=>FC,24);
  const portNear=z=>SLOTS.some(q=>Math.abs(q-z)<.63);
  for(let z=-15.9;z<15;z+=.65){if(portNear(z)||Math.abs(z-ZQ)<.35||Math.abs(z-ZF)<.35)continue;const y0=deckY(z),y1=railY(z),a=half(y0,z)-.2,b=half(y1,z)-.2,L=y1-y0-.02;const dx=(half(y0,z+.1)-half(y0,z-.1))/.2;HM(cbox(.13,L,.15,.02).applyMatrix4(M([(a+b)/2,(y0+y1)/2,z],[0,-Math.atan(dx),Math.atan2(a-b,L)])),1)}
  // port frames
  const ports=[...SLOTS.map(z=>[z,GUN.cy,GUN.hh]),...LOWS.map(z=>[z,GUN.ly,GUN.lhh])];
  for(const [z,cy,hh] of ports){const x=half(cy,z),th=Math.atan2(half(cy+.3,z)-half(cy-.3,z),.6),dx=(half(cy,z+.1)-half(cy,z-.1))/.2,m=M([x-.08,cy,z],[0,-Math.atan(dx),-th]);
    for(const s of[-1,1]){HM(cbox(.32,hh*2+.15,.075,.012).applyMatrix4(m.clone().multiply(M([0,0,s*(GUN.hw+.0375)]))),.5);HM(cbox(.32,.075,GUN.hw*2+.15,.012).applyMatrix4(m.clone().multiply(M([0,s*(hh+.0375),0]))),.5);for(const g of B.b.hull.slice(-4))g.userData.nocut=1}
    if(cy<2.5)for(const s of[-1,1]){const g=(w,h,d,p)=>W(cbox(w,h,d,.005),{m:M([s*(x-.08),cy,z]).multiply(M(p)),c:0x0a0807});g(.04,1.0,2,[-s*2.3,0,0]);g(2.1,.04,2,[-s*1.24,.5,0]);g(2.1,.04,2,[-s*1.24,-.5,0]);for(const q of[-1,1])g(2.1,1.0,.04,[-s*1.24,0,q*1])}}
  // waterways + decks
  const deck=(y,z0,z1,nz,ao)=>{const nx=22,pos=[],uv=[],cl=[],ix=[];for(let i=0;i<=nz;i++){const z=lerp(z0,z1,i/nz),w=Math.max(.02,half(y,z)-.12);for(let j=0;j<=nx;j++){let u=j/nx*2-1;u=Math.sign(u)*(1-Math.pow(1-Math.abs(u),1.25));const x=u*w,e=1-Math.abs(x)/w;pos.push(x,y+.03*(1-(x/w)*(x/w)),z);uv.push(z*.25,x/1.6+.5+.0625);
        let k=.45+.55*smooth(0,.55,(w-Math.abs(x)));k*=ao(x,z);cl.push(k,k,k)}}
    for(let i=0;i<nz;i++)for(let j=0;j<nx;j++){const a=i*(nx+1)+j,b=a+1,c=a+nx+1,d=c+1;ix.push(a,c,b,b,c,d)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(cl,3));g.setIndex(ix);g.computeVertexNormals();B.add('deck',g)};
  const dk=(x,z,cx,cz,rx,rz=rx)=>{const d=Math.hypot(Math.max(0,Math.abs(x-cx)-rx),Math.max(0,Math.abs(z-cz)-rz));return .45+.55*smooth(-.05,.45,d)};
  deck(MAIN,ZQ-.1,ZF+.1,74,(x,z)=>Math.min(1,(.4+.6*smooth(0,1.3,z-ZQ))*(.5+.5*smooth(0,.7,ZF-z))*dk(x,z,0,MM.z,.3)*dk(x,z,0,FM.z,.3)*dk(x,z,0,-6.05,.4)*dk(x,z,0,1.8,1.2,1.55)*dk(x,z,0,4.45,.85,.7)*(z<-5.3?dk(Math.abs(x),z,2.7,-7,.5,1.3)*.5+.5:1)));
  deck(QD,-16.5,ZQ+.12,34,(x,z)=>dk(x,z,0,-9.3,.35,.4)*dk(x,z,-1.95,-15.45,.7,.3)*dk(x,z,2.15,-15.35,.4)*(.55+.45*smooth(0,.5,z-STERN)));
  deck(FC,ZF-.12,16.2,26,(x,z)=>dk(x,z,0,AX.bittZ,.5,.1)*dk(x,z,0,15.4,.2,.8));
  for(const [y,z0,z1] of[[MAIN,-8.3,9.9],[QD,-16.3,-8.4],[FC,10,15.9]]){const P=[],S=[],U=[],n=y===MAIN?40:22;for(let i=0;i<=n;i++){const z=lerp(z0,z1,i/n),dx=(half(y,z+.05)-half(y,z-.05))/.1,L=Math.hypot(1,dx);P.push(V(half(y,z)-.18,y,z));S.push(V(1/L,0,-dx/L));U.push(UP)}const g=sweep(P,S,U,[[-.12,-.02],[.02,-.02],[.02,.11],[-.04,.11],[-.12,.04]]);W(g,{c:DARK});W(mirrorX(g),{c:DARK})}
  // ---- entry ports: cut every hull triangle that crosses the opening, then frame it
  const cut=(key,x0,yb,yt,zc=GATE.z,hw=GATE.hw)=>{const L=B.b[key],z0=zc-hw,z1=zc+hw,A=['position','normal','uv','color'],S=[3,3,2,3];for(let gi=0;gi<L.length;gi++){const g=L[gi],p=g.attributes.position,n=p.count;let hit=false;const keep=[];if(g.userData.nocut)continue;if(!g.boundingBox)g.computeBoundingBox();{const b=g.boundingBox;if(b.min.z>z1||b.max.z<z0||b.min.y>yt||b.max.y<yb)continue}const isIn=i=>{let a=1e9,b=-1e9,c=1e9,d=-1e9,e=1e9;for(let k=0;k<3;k++){const z=p.getZ(i+k),y=p.getY(i+k);a=Math.min(a,z);b=Math.max(b,z);c=Math.min(c,y);d=Math.max(d,y);e=Math.min(e,Math.abs(p.getX(i+k)))}return b>z0+1e-4&&a<z1-1e-4&&d>yb+1e-4&&c<yt&&e>x0};
      const out=A.map(()=>[]);const vtx=i=>A.map((k,q)=>{const a=g.attributes[k],r=[];for(let c=0;c<S[q];c++)r.push(a.array[i*S[q]+c]);return r}),mix=(a,b,t)=>a.map((v,q)=>v.map((w,c)=>w+(b[q][c]-w)*t)),emit=P=>{for(let k=1;k<P.length-1;k++)for(const v of[P[0],P[k],P[k+1]])v.forEach((c,q)=>out[q].push(...c))};
      const split=(P,ax,val,sg)=>{const o=[],r=[];for(let k=0;k<P.length;k++){const a=P[k],b=P[(k+1)%P.length],da=(a[0][ax]-val)*sg,db=(b[0][ax]-val)*sg;(da>=0?o:r).push(a);if(da*db<0){const m=mix(a,b,da/(da-db));o.push(m);r.push(m)}}return[o,r]};
      for(let i=0;i<n;i+=3){if(!isIn(i)){keep.push(i);continue}hit=true;let P=[vtx(i),vtx(i+1),vtx(i+2)];for(const[ax,val,sg]of[[2,z1,1],[2,z0,-1],[1,yb,-1],[1,yt,1]]){const[o,r]=split(P,ax,val,sg);if(o.length>2)emit(o);P=r;if(P.length<3)break}}
      if(!hit)continue;const q=new THREE.BufferGeometry();A.forEach((k,j)=>{const a=g.attributes[k].array,s=S[j],T=new Float32Array(keep.length*3*s+out[j].length);keep.forEach((i,m)=>T.set(a.subarray(i*s,(i+3)*s),m*3*s));T.set(out[j],keep.length*3*s);q.setAttribute(k,new THREE.BufferAttribute(T,s))});q.userData.sl=g.userData.sl;L[gi]=q}};
  cut('hull',2.6,MAIN+.012,4.4);cut('wood',3.4,MAIN+.012,4.4);
  for(const[z,cy,hh]of ports)cut('hull',2.4,cy-hh-.03,cy+hh+.03,z,GUN.hw+.03);
  {const z=GATE.z,w=GATE.hw,xo=half(MAIN,z),xt=half(3.75,z);HM(cbox(.44,.075,w*2+.16,.016).applyMatrix4(M([xo-.11,MAIN-.008,z])),.5);
    for(const s of[-1,1]){const dz=z+s*(w+.035);HM(cbox(.36,1.24,.13,.022).applyMatrix4(M([(xo+xt)/2-.09,3.19,dz],[0,0,Math.atan2(xo-xt,1.15)])),.5);HM(cbox(.42,.08,.2,.02).applyMatrix4(M([xt-.09,3.84,dz])),.5);HM(lathe([[0,0],[.07,0],[.075,.03],[.045,.06],[.07,.12],[.065,.17],[0,.2]],10).applyMatrix4(M([xt-.09,3.87,dz])),.75);
      // man-ropes hang outboard from the stanchions
      for(const q of[-1,1])r.r2([q*(xt+.1),3.72,dz],[q*(half(1.0,z)+.16),1.0,dz+s*.02],.017,-.05,0xb39a72);for(const q of[-1,1])W(new THREE.SphereGeometry(.045,8,6),{p:[q*(half(1.0,z)+.16),.97,dz+s*.02],c:0xb39a72})}
    // side battens up the tumblehome, and the slot the plank lives in
    for(let i=0;i<7;i++){const y=.35+i*.3;if(y>2.3)break;const x=half(y,z);WM(cbox(.13,.055,.9,.014),{m:M([x+.06+(Math.abs(y-1.72)<.2||Math.abs(y-1.28)<.12?.07:0),y,z],[0,0,.0]),c:PALE})}
    for(const q of[-1,1])for(const d of[-.4,.4])r.line([V(q*(xo+.04),MAIN+.02,z+d),V(q*LADX,2.05,z+d),V(q*LADX,-.97,z+d)],.026,0x9b8560,6);for(let i=0;i<10;i++)WM(cbox(.075,.045,.9,.012),{p:[LADX,-.95+i*.32,z],c:PALE});
    HM(cbox(.1,.075,1.48,.015).applyMatrix4(M([half(2.44,z)+.03,2.425,z])),.5);for(const s of[-1,1])HM(cbox(.1,.2,.075,.015).applyMatrix4(M([half(2.5,z)+.03,2.5,z+s*.7])),.5)}
  // stem, cutwater, keel, rudder
  {const P=[],S=[],U=[],n=26;for(let i=0;i<=n;i++){const y=lerp(YK-.1,5.0,i/n),d=(zb(y+.05)-zb(y-.05))/.1,L=Math.hypot(1,d);P.push(V(0,y,zb(y)));S.push(V(1,0,0));U.push(V(0,-d/L,1/L))}H(sweep(P,S,U,[[-.17,-.25],[.17,-.25],[.17,.06],[.1,.16],[-.1,.16],[-.17,.06]],{hullUV:true}),.25);
    H(cbox(.3,.4,26,.05).applyMatrix4(M([0,YK-.12,-1.6])),.25);}
  tg('figurehead');
  {const S=new Sculpt(.03);FIG.serpent(S);const q=S.mesh(.03,1.1,1.1),gold=i=>q.s[i*4+3]>3.5&&q.s[i*4+3]<4.5;for(const G of[1,0]){const ix=[];for(let i=0;i<q.n;i+=3)if(gold(i)==!!G)ix.push(i,i+1,i+2);const n=ix.length,p=new Float32Array(n*3),N=new Float32Array(n*3),c=new Float32Array(n*3),u=new Float32Array(n*2);ix.forEach((k,i)=>{for(let w=0;w<3;w++){p[i*3+w]=q.p[k*3+w];N[i*3+w]=q.nr[k*3+w];c[i*3+w]=q.c[k*3+w]}if(G){c[i*3]=.30+.75*Math.min(1,q.c[k*3]/.7);c[i*3+1]=.75;c[i*3+2]=.8}u[i*2]=q.u[k*2];u[i*2+1]=q.u[k*2+1]});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(u,2));g.setAttribute('color',new THREE.BufferAttribute(c,3));B.add(G?'hull':'wood',g)}}
  tg(null);
  {const P=[],S=[],U=[];for(let i=0;i<=8;i++){const y=lerp(YK-.1,2.1,i/8);P.push(V(0,y,zs(Math.min(y,1.1))-.06+(y>1.1?-(y-1.1)*.13:0)));S.push(V(1,0,0));U.push(V(0,0,-1))}H(sweep(P,S,U,rectP(-.14,.14,-.2,.1,.03),{hullUV:true}),.25);tg('rudder');
    const Q=P.map(p=>p.clone().add(V(0,0,-.14))),sc=P.map((p,i)=>1);H(sweep(Q,S,U,[[-.09,0],[.09,0],[.08,.8],[.03,.86],[-.03,.86],[-.08,.8]],{hullUV:true}),.25);for(const y of[-1.2,0,1.1])I(cbox(.24,.09,.95,.02),{p:[0,y,zs(y)-.55]})}tg(null);
  // ---- transom
  const TW=y=>half(y,zs(y)),tz=(x,y)=>{const w=TW(y);return zs(y)-.3*(1-(x/w)*(x/w))},topY=x=>6.05+.5*Math.pow(Math.cos(clamp(x/3.05,-1,1)*PI/2),1.4);
  const TF=(x,y,off=0)=>{const e=.03,p=V(x,y,tz(x,y)),r0=V(-1,0,-(tz(x+e,y)-tz(x-e,y))/(2*e)).normalize(),u0=V(0,1,(tz(x,y+e)-tz(x,y-e))/(2*e)).normalize(),n=r0.clone().cross(u0).normalize();return basis(p.addScaledVector(n,off),r0,n.clone().cross(r0),n)};
  {const nx=20,ny=26,pos=[],uv=[],ix=[];for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx*2-1,t=j/ny,x0=u*2.95,y=lerp(.9,topY(x0),t),w=TW(y)+.01,x=u*w;pos.push(x,y,tz(x,y));uv.push(x*.25,y/2.08)}
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;ix.push(a,c,b,b,c,d)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();if(g.attributes.normal.getZ(300)>0){g.index.array.reverse();g.computeVertexNormals()}H(g.toNonIndexed(),0);
    // inner taffrail face
    const h=g.toNonIndexed(),hp=h.attributes.position;const keep=[];for(let i=0;i<hp.count;i+=3)if(Math.max(hp.getY(i),hp.getY(i+1),hp.getY(i+2))>4.75)keep.push(i,i+2,i+1);const q=new THREE.BufferGeometry(),pp=[],uu=[];for(const i of keep){pp.push(hp.getX(i)*.97,hp.getY(i),hp.getZ(i)+.2);uu.push(h.attributes.uv.getX(i),h.attributes.uv.getY(i))}q.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(uu,2));q.computeVertexNormals();H(q,1,.9)}
  const tstrip=(yf,w,prof,id,n=20,o=0)=>{const P=[],S=[],U=[];for(let i=0;i<=n;i++){const x=(i/n*2-1)*w,y=typeof yf==='function'?yf(x):yf,m=TF(clamp(x,-TW(y)+.04,TW(y)-.04),y);const a=V(),b=V(),c=V();m.extractBasis(a,b,c);P.push(V(x,y,tz(x,y)));S.push(c);U.push(b)}H(sweep(P,S,U,prof,{hullUV:true}),id)};
  tstrip(2.55,3.05,rectP(-.05,.13,-.07,.07,.025),.5);tstrip(2.3,2.95,rectP(-.05,.06,-.04,.04,.015),.75);tstrip(4.62,3.05,rectP(-.05,.13,-.06,.06,.025),.5);tstrip(4.74,3.05,rectP(-.05,.18,-.04,.04,.015),.75);
  tstrip(x=>topY(x)-.0,2.96,rectP(-.24,.14,-.05,.07,.03),.5,26);tstrip(x=>topY(x)-.16,2.9,rectP(-.03,.07,-.035,.035,.01),.75,26);
  const win=(m,w,h,arch=false)=>{const b=(p,W1,H1,D1,id)=>H(cbox(W1,H1,D1,.012),id,1,m.clone().multiply(M(p)));B.add('glass',new THREE.PlaneGeometry(w,h),{m:m.clone().multiply(M([0,0,.02])),c:0xffffff});
    b([-w/2-.035,0,.04],.09,h+.16,.1,.5);b([w/2+.035,0,.04],.09,h+.16,.1,.5);b([0,h/2+.04,.045],w+.2,.09,.12,.5);b([0,-h/2-.04,.06],w+.24,.09,.15,.5);b([0,h/2+.11,.05],w+.26,.045,.16,.75);
    for(let i=1;i<3;i++)b([-w/2+w*i/3,0,.035],.024,h,.035,.5);for(let i=1;i<4;i++)b([0,-h/2+h*i/4,.035],w,.024,.034,.5)};
  tg('stern');for(let i=-2;i<=2;i++)win(TF(i*1.04,3.58),.62,1.25);
  for(let i=0;i<6;i++){const x=(i-2.5)*1.04;H(lathe([[0,-.72],[.085,-.72],[.085,-.62],[.05,-.58],[.065,-.2],[.05,.5],[.085,.56],[.085,.66],[0,.66]],8),.75,1,TF(x,3.58,.05))}
  {const C=new Carve(),P3=(x,y,o)=>V().setFromMatrixPosition(TF(x,y,o)).toArray(),N3=(x,y)=>{const n=V();TF(x,y).extractBasis(V(),V(),n);return n.toArray()};
    // roses between the nameboard and the crest
    for(let i=-3;i<=3;i++){if(!i)continue;const x=i*.78,p=P3(x,5.12,0),n=N3(x,5.12);C.use('trim').lathe(p,n,[[.165,0],[.165,.035],[.14,.05],[.12,.03],[.0001,.03]],12);C.use('gold');for(let k=0;k<6;k++){const a=k/6*2*PI+.3;C.leaf([p[0]+n[0]*.032,p[1]+.02*Math.sin(a),p[2]+n[2]*.032],[Math.cos(a),Math.sin(a),-n[0]*Math.cos(a)/n[2]],n,.115,.085,{n:3,curl:.15,th:.3})}C.ball([p[0]+n[0]*.05,p[1],p[2]+n[2]*.05],.034,n,8,.8)}
    crest(C,{at:P3,nr:N3,y:5.90,k:1,W:2.86,top:topY});
    // corner pieces at the quarters
    for(const s of[-1,1]){const P=[5.72,5.18,4.86].map(y=>[s*(TW(y)+.035),y,zs(y)-.10]);drop(C,P,V(s*.55,0,-.83).normalize().toArray(),.92)}
    carve(C)}
  tg(null);
  {const P=[],S=[],U=[];for(let i=0;i<=16;i++){const y=lerp(1.5,6.02,i/16);P.push(V(TW(y),y,zs(y)));S.push(V(1,0,-.25).normalize());U.push(V(-.25,0,-1).normalize())}HM(sweep(P,S,U,rectP(-.16,.09,-.12,.09,.03),{hullUV:true}),.5);
    const z0=-16.15,z1=-12.5,of=(y,z)=>.46*smooth(1.75,2.75,y)*(1-smooth(4.35,5.15,y))*(smooth(z0-.55,z0+.25,z)*(1-smooth(z1-.35,z1+.12,z))),pos=[],uv=[],ix=[],nz=22,ny=20;
    for(let i=0;i<=nz;i++)for(let j=0;j<=ny;j++){const y=lerp(1.6,5.2,j/ny),z=lerp(Math.max(z0-.4,zs(y)+.02),z1+.2,i/nz);pos.push(half(y,z)+of(y,z)+.012,y,z);uv.push(z*.25,y/2.08)}for(let i=0;i<nz;i++)for(let j=0;j<ny;j++){const a=i*(ny+1)+j,b=a+1,c=a+ny+1,d=c+1;ix.push(a,b,c,b,d,c)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();HM(g.toNonIndexed(),0);
    const hq=(y,z)=>half(y,z)+of(y,z);for(const [y,id,t] of[[2.62,.5,.07],[4.36,.5,.09],[4.46,.75,.06],[2.5,.75,.04]])strip(()=>y,z0-.2,z1+.12,rectP(-.04,t,-.04,.04,.014),id,{half:hq,n:20});
    const qf=(y,z)=>{const e=.05,p=V(hq(y,z),y,z),u=V(hq(y+e,z)-hq(y-e,z),2*e,0).normalize(),q=V(hq(y,z+e)-hq(y,z-e),0,2*e).normalize().negate(),n=q.clone().cross(u).normalize();return basis(p.addScaledVector(n,.015),q,u,n)};
    for(const z of[-15.45,-14.55,-13.65]){const m=qf(3.5,z);win(m,.52,1.15);const k=B.b.hull.length;const mm=new THREE.Matrix4().makeScale(-1,1,1).multiply(m).multiply(new THREE.Matrix4().makeScale(-1,1,1));win(mm,.52,1.15)}
    // quarter badge: slim balusters between the lights, a shell and two waves over them, leaves gathering the foot into the wale
    const C=new Carve(),at=(y,z,o)=>V().setFromMatrixPosition(qf(y,z)).addScaledVector(V().setFromMatrixColumn(qf(y,z),2),o).toArray(),nq=(y,z)=>V().setFromMatrixColumn(qf(y,z),2).toArray();
    C.mir(()=>{C.use('gold');for(const z of[-15.94,-15.0,-14.1,-13.16])C.lathe(at(2.86,z,.03),[0,1,0],[[.0001,0],[.05,0],[.05,.07],[.03,.10],[.042,.30],[.026,.62],[.030,1.02],[.05,1.08],[.05,1.15],[.0001,1.15]],8);
      shell(C,at(4.80,-14.55,.03),nq(4.80,-14.55),[0,1,0],.23);for(const e of[-1,1]){const Q=[];for(const[d,y]of[[.26,4.62],[.52,4.58],[.80,4.66],[1.02,4.74]])Q.push([-14.55+e*d,y]);const P=sp(Q.map(q=>at(q[1],q[0],.03)),10),c=Q.at(-1),r=.12;for(let i=1;i<=16;i++){const t=i/16,a=PI/2-t*1.4*2*PI,q=r*(1-t/1.18);P.push(at(c[1]-r+Math.sin(a)*q,c[0]+e*Math.cos(a)*q,.04))}const n=nq(4.6,c[0]);C.tube(P,t=>.040*(.55+.55*Math.sin(PI*Math.min(1,t*1.1+.08)))*(1-.3*t),6,{up:n,caps:0});C.ball(at(c[1]-r,c[0],.05),.032,n,7);for(const j of[2,6]){const p=P[j],d=[P[j+1][0]-p[0],P[j+1][1]-p[1],P[j+1][2]-p[2]],l=Math.hypot(...d);C.leaf(p,[d[0]/l,d[1]/l+.8,d[2]/l],n,.24,.11,{lobes:2,n:6,curl:.12,th:.26})}}
      for(const[z,l,w,b]of[[-14.55,.86,.30,0],[-14.86,.66,.24,-.12],[-14.24,.66,.24,.12],[-15.12,.42,.18,-.2],[-13.98,.42,.18,.2]]){const p=at(2.42,z,.03),q=at(2.42-l*.9,mix_(z,-14.55,.35),.05);C.leaf(p,[q[0]-p[0],q[1]-p[1],q[2]-p[2]],nq(2.1,z),l,w,{lobes:3,n:8,curl:-.03,bend:b,th:.26,fine:1})}
      const f=at(1.60,-14.55,.05);C.lathe(f,[0,-1,0],[[.0001,-.06],[.06,-.03],[.075,.02],[.035,.09],[.045,.13],[.015,.21],[.0001,.23]],9)});
    carve(C);
    // scrolls in relief where the rail steps up, fore and aft
    const D=new Carve(),so=(y,z,o=.0)=>[half(y,z)+.055+o,y,z];D.mir(()=>{const X=[1,0,0];hance(D,[[-9.75,1],[-9.35,.98],[-8.95,.90],[-8.55,.66],[-8.2,.40],[-7.85,.22]].map(([z,k])=>so(lerp(3.62,railY(-9.8)-.42,k),z)),X,1);hance(D,[[11.6,1],[11.2,.99],[10.8,.92],[10.4,.70],[10.05,.46],[9.72,.30]].map(([z,k])=>so(lerp(3.42,railY(11.6)-.36,k),z)),X,.82);});carve(D)}
  // ---- bulkhead under the quarterdeck, forecastle break
  const vpanel=(x0,x1,y0,y1,z,n)=>{const g=new THREE.PlaneGeometry(x1-x0,y1-y0);g.translate((x0+x1)/2,(y0+y1)/2,z);if(n<0)g.rotateY(0);setUV(g,(x,y)=>[y*.25+.13,x/2.08*1.05]);H(g,1,.85)};
  vpanel(-4.12,4.12,2.55,4.8,ZQ,1);
  { // triangular wall ends of forecastle bulkhead facing aft
    const g=new THREE.PlaneGeometry(7,1.15);g.rotateY(PI);g.translate(0,3.12,ZF);setUV(g,(x,y)=>[y*.25+.6,x/2.08*1.05]);H(g,1,.85)}
  const bx=(w,h,d,p,c,k,b)=>W(cbox(w,h,d,b),{p,c},k);
  for(const x of[-1.95,-.68,.68,1.95,3.45,-3.45])H(cbox(.16,2.15,.14,.025).applyMatrix4(M([x,3.68,ZQ+.05])),.5);H(cbox(8.0,.24,.2,.03).applyMatrix4(M([0,4.66,ZQ+.07])),.5);H(cbox(8.05,.07,.3,.02).applyMatrix4(M([0,4.79,ZQ+.1])),.75*0+.5);H(cbox(7.6,.12,.1,.02).applyMatrix4(M([0,2.68,ZQ+.05])),.5);
  H(cbox(6.6,.2,.16,.03).applyMatrix4(M([0,3.58,ZF-.06])),.5);H(cbox(6.7,.06,.24,.02).applyMatrix4(M([0,3.7,ZF-.08])),.5);
  tg('hold');for(const s of[-1,1]){W(cbox(1.0,.05,.36,.012),{p:[s*1.42,MAIN+.44,-8.1],c:0x8a6440});for(const q of[-1,1])W(cbox(.05,.42,.32,.01),{p:[s*1.42+q*.42,MAIN+.21,-8.1],c:0x6b4a31});W(cbox(.8,.08,.03,.008),{p:[s*1.42,MAIN+.34,-7.96],c:0x6b4a31})}tg(null);
  // door
  W(cbox(1.02,1.98,.07,.02),{p:[0,3.6,ZQ+.03],c:0x5d3c26});for(const s of[-1,1])for(const [y,h] of[[3.05,.6],[3.95,.85]]){W(cbox(.36,h,.05,.02),{p:[s*.22,y,ZQ+.065],c:0x7a5233});}
  for(const y of[2.95,4.3])I(cbox(.8,.055,.03,.01),{p:[-.08,y,ZQ+.1],c:0x26262a});I(new THREE.TorusGeometry(.055,.012,6,14),{p:[.38,3.55,ZQ+.12],c:BRASS});I(new THREE.SphereGeometry(.024,8,6),{p:[.38,3.605,ZQ+.11],c:BRASS});
  for(const s of[-1,1])win(M([s*1.31,3.8,ZQ+.01]),.62,.8);
  {const C=new Carve(),n=[0,0,1];C.mir(()=>{for(const x of[.68,1.95])console_(C,[x,4.53,ZQ+.12],n,1);C.use('gold');C.leaf([.13,4.655,ZQ+.172],[1,.06,0],n,.46,.15,{lobes:3,n:12,curl:.05,th:.3,fine:1,bend:.05});C.leaf([.40,4.655,ZQ+.172],[1,-.05,0],n,.34,.11,{lobes:2,n:9,curl:.05,th:.3,bend:-.05});
      // raised fielding on the two leaves of the door, fleur hinge straps
      C.use('oak');for(const[y,h]of[[3.05,.24],[3.95,.36]]){const W=.135,z=ZQ+.092,q=[[.22-W,y-h,z],[.22+W,y-h,z],[.22+W,y+h,z],[.22-W,y+h,z],[.22-W,y-h,z]];for(let i=0;i<4;i++)C.sweep([q[i],q[i+1]],[[-.016,-.004],[.016,-.004],[.004,.016],[-.004,.016]],{up:n,caps:0})}});
    C.use('gold');shell(C,[0,4.65,ZQ+.165],n,[0,1,0],.125);carve(C);
    // inner face of the taffrail: timbers with a moulded clamp across them
    for(const x of[-2.2,-1.1,0,1.1,2.2]){const y1=topY(x)-.16,z=tz(x,5.4)+.245;W(cbox(.15,y1-QD,.10,.02),{p:[x,(y1+QD)/2,z],r:[-.13,0,0],c:0x77593c})}}
  for(const s of[-1,1]){W(cbox(.55,.72,.05,.015),{p:[s*.62,3.08,ZF-.03],c:0x5d3c26,r:[0,0,0]});I(cbox(.5,.04,.03,.008),{p:[s*.62,3.25,ZF-.065]});I(cbox(.5,.04,.03,.008),{p:[s*.62,2.92,ZF-.065]})}
  // ---- stairs
  const stairs=(cx,z0,y0,z1,y1,n)=>{const dz=(z1-z0)/n,dy=(y1-y0)/n,g=[];for(let i=1;i<n+(Math.abs(dy)<.0?0:0);i++){g.push([cbox(1.16,.05,Math.abs(dz)+.05,.014),[cx,y0+dy*i-.025+.0,z0+dz*(i-.5)],PALE]);g.push([cbox(1.14,Math.abs(dy)-.03,.03,.006),[cx,y0+dy*(i+.0)-Math.abs(dy)/2-.03,z0+dz*(i)-Math.sign(dz)*.06],OLD])}
    const A=V(cx,y0,z0),L=Math.hypot(z1-z0,y1-y0),an=Math.atan2(y1-y0,z1-z0);for(const s of[-1,1])g.push([cbox(.055,.28,L+.05,.014),[cx+s*.605,(y0+y1)/2-.09,(z0+z1)/2],DARK,[-an+(z1<z0?PI:0),0,0]]);for(const q of g)WM(q[0],{p:q[1],c:q[2],r:q[3]})
    // handrails
    const hr=.88;for(const s of[-1,1]){const x=cx+s*.64;const a=[x,y0+hr,z0+.02*Math.sign(dz)],b=[x,y1+hr,z1];{WM(tube([V(...a),V(...b)],.035,8),{c:0x7a5a3c});const nw=lathe([[0,0],[.055,0],[.055,.12],[.036,.16],[.04,.7],[.055,.74],[.055,.86],[.032,.9],[.055,.95],[.04,1.0],[0,1.02]],8);WM(nw,{p:[x,y1,z1-.02*Math.sign(dz)],c:DARK});WM(nw,{p:[x,y0,z0+.05*Math.sign(dz)],c:DARK});const k=n>7?6:3;for(let q=1;q<=k;q++){const t=q/(k+1);WM(tube([V(x,lerp(y0,y1,t)-.02,lerp(z0,z1,t)),V(x,lerp(y0,y1,t)+hr,lerp(z0,z1,t))],.02,6),{c:OLD})}}}};
  stairs(2.7,ZQ,QD,-5.4,MAIN,12);stairs(2.2,ZF,FC,8.4,MAIN,6);
  // ---- balustrades
  const BAL=lathe([[0,0],[.05,0],[.05,.09],[.028,.12],[.05,.26],[.055,.33],[.03,.5],[.026,.6],[.045,.65],[.045,.72],[0,.72]],7);
  const balus=(x0,x1,y,z,hh=.9)=>{const L=x1-x0,n=Math.max(1,Math.round(L/.21));for(let i=0;i<n;i++)WM(BAL,{p:[x0+(i+.5)*L/n,y+.02,z],s:[1,(hh-.14)/.72,1],c:0x8c6b48});WM(cbox(L+.02,.075,.15,.025),{p:[(x0+x1)/2,y+hh-.06,z],c:0x5a3d28});WM(cbox(L,.05,.1,.015),{p:[(x0+x1)/2,y+.03,z],c:DARK});
    for(const x of[x0,x1])if(Math.abs(x)>.01)WM(lathe([[0,0],[.075,0],[.075,.14],[.05,.18],[.055,hh-.2],[.075,hh-.16],[.075,hh],[.04,hh+.04],[.07,hh+.11],[.05,hh+.17],[0,hh+.19]],8),{p:[x,y,z],c:DARK})};
  balus(0,2.04,QD,ZQ-.02,.95);balus(3.36,3.86,QD,ZQ-.02,.95);balus(0,1.54,FC,ZF+.05,.8);balus(2.86,3.24,FC,ZF+.05,.8);
  // ---- hatches with gratings
  for(const [cx,cz,hx,hz] of HATCH){const y=MAIN;for(const s of[-1,1]){bx(.13,.24,hz*2+.26,[cx+s*(hx+.0),y+.07,cz],0x7a5c40);bx(hx*2+.02,.24,.13,[cx,y+.07,cz+s*hz],0x7a5c40)}
    B.add('wood',new THREE.PlaneGeometry(hx*2,hz*2),{p:[cx,y+.045,cz],r:[-PI/2,0,0],c:0x0a0806});const nx=Math.round(hx*2/.115),nz=Math.round(hz*2/.115);const g1=cbox(.05,.045,hz*2-.1,.006),g2=cbox(hx*2-.1,.045,.05,.006);
    for(let i=1;i<nx;i++)W(g1,{p:[cx-hx+i*hx*2/nx,y+.148,cz],c:OLD});for(let i=1;i<nz;i++)W(g2,{p:[cx,y+.139,cz-hz+i*hz*2/nz],c:OLD});
    if(hz>1)bx(hx*2-.1,.06,.16,[cx,y+.145,cz],0x7a5c40)}
  const tagG=(L,z,k)=>{const g=L&&L.at(-1);if(!g)return;const n=g.attributes.position.count,a=new Float32Array(n*2);for(let i=0;i<n;i++){a[i*2]=z;a[i*2+1]=k*2+1}g.setAttribute('aPv',new THREE.BufferAttribute(a,2))};
  // ================= masts, yards =================
  const yaw=(x,z0,off)=>[x*Math.cos(BR)+off*Math.sin(BR),z0-x*Math.sin(BR)+off*Math.cos(BR)];
  const RP=(s,z)=>[s*(half(railY(z),z)-.1),railY(z)+.06,z];
  const SY0=(A,E,m,k)=>stayTop(A,E,m,k,[m.top-.2,m.xt-.4][k]),mastZ=m=>[m.z,m.z+.4,m.z+.66],SQ=[];
  for(const m of[MM,FM]){const fore=m===FM,bw=(m===MM?1:.94),T=fore?F:B;
    const TW_=(g,o)=>fore?F.add('wood',g,{...o,c:new THREE.Color(o.c??TAR).multiplyScalar(rr(.9,1.1)).getHex()}):W(g,o);const TI=(g,o)=>fore?F.add('iron',g,{c:IR,...o}):I(g,o);
    const zz=mastZ(m),y0=MAIN;
    const L0=m.top;W(tube([V(0,1.9,m.z),V(0,BRK,m.z)],t=>.33-.09*t*(BRK-1.9)/L0,16),{c:0x7a5a3c});W(tube([V(0,BRK,m.z),V(0,5,m.z),V(0,9,m.z),V(0,m.top+1.9,m.z)],t=>lerp(.33-.09*(BRK-1.9)/L0,.24,t),16),{c:0x7a5a3c});B.b.wood.at(-1).userData.ms=fore?2:1;
    for(let i=0;i<11;i++){const a=i/11*2*PI,h=.35+R()*.75,q=.05+R()*.05,x=Math.cos(a)*.2,z=m.z+Math.sin(a)*.2;for(const u of[0,1]){W(new THREE.ConeGeometry(q,h,4),{p:[x*(u?.8:1),BRK+(u?-h*.45:h*.45),z],r:[u?PI:0,a,0],c:0xd9b888});B.b.wood.at(-1).userData.ms=u?(fore?2:1):0}}
    W(lathe([[.33,.34],[.36,.3],[.47,.09],[.56,.03],[.56,0]],18),{p:[0,MAIN,m.z],c:0x3a2f27});I(new THREE.TorusGeometry(.37,.025,6,20),{p:[0,MAIN+.31,m.z],r:[PI/2,0,0]});
    for(let y=4.4;y<m.top-1.4;y+=1.25){const q=.33-.09*(y-1.9)/(m.top);const g=[];for(let k=0;k<5;k++){const P=[];for(let a=0;a<=12;a++)P.push(V(Math.cos(a/6*PI)*(q+.012),y+k*.042,m.z+Math.sin(a/6*PI)*(q+.012)));r.line(P,.022,0x8d7651,5)}I(lathe([[q-.02,-.05],[q+.018,-.05],[q+.018,.05],[q-.02,.05]],16),{p:[0,y+.62,m.z],c:0x2a2a2e})}
    for(let i=0,y=MAIN+.75;y<m.top-1.0;y+=.42,i++)W(cbox(.34,.05,.09,.012),{p:[0,y,m.z-(.33-.09*(y-1.9)/m.top)-.03],c:0x9a7a54});
    // top (platform)
    const ty=m.top;for(let y=ty+.55;y<m.xt-.5;y+=.42)TW_(cbox(.3,.045,.08,.012),{p:[0,y,zz[1]-.2],c:0x9a7a54});W(cbox(2.0,.12,.16,.02),{p:[0,ty-.13,m.z-.38]});W(cbox(2.0,.12,.16,.02),{p:[0,ty-.13,m.z+.42]});for(const s of[-1,1])W(cbox(.14,.26,2.2,.03),{p:[s*.33,ty-.3,m.z+.1]});for(const s of[-1,1])W(cbox(.16,.7,.2,.03),{p:[s*.3,ty-.72,m.z+.02],r:[0,0,s*.12]});
    for(let i=0;i<13;i++){const z=-.98+i*.17,w=z>.35?1.18*Math.sqrt(Math.max(.05,1-Math.pow((z-.35)/.98,2))):1.18;if(Math.abs(z)<.3||Math.abs(z-.4)<.18){for(const s of[-1,1])W(cbox(w-.32,.045,.16,.01),{p:[s*(w+.32)/2,ty-.045,m.z+z],c:0x7d6448})}else W(cbox(w*2,.045,.16,.01),{p:[0,ty-.045,m.z+z],c:0x7d6448})}
    {const P=[];for(let i=0;i<=20;i++){const a=i/20*PI;P.push(V(Math.cos(a)*1.2,ty-.01,m.z+.35+Math.sin(a)*1.0))}P.unshift(V(1.2,ty-.01,m.z-1.08));P.push(V(-1.2,ty-.01,m.z-1.08));W(tube(P,.045,6),{c:TAR});W(tube([P[0],P.at(-1)],.045,6),{c:TAR});
      for(const x of[-1.1,0,1.1])W(tube([V(x,ty,m.z-1.05),V(x,ty+.85,m.z-1.05)],.03,6),{c:DARK});W(tube([V(-1.15,ty+.85,m.z-1.05),V(1.15,ty+.85,m.z-1.05)],.035,6),{c:DARK})}
    // cap + topmast + topgallant
    W(cbox(.5,.22,1.0,.04),{p:[0,ty+1.9,m.z+.2]});
    TW_(tube([V(0,ty-.45,zz[1]),V(0,ty+3,zz[1]),V(0,m.xt+1.35,zz[1])],t=>.215-.07*t,12),{c:0x7a5a3c});for(const y of[ty+2.6,ty+4])TI(lathe([[.17,-.05],[.21,-.05],[.21,.05],[.17,.05]],14),{p:[0,y,zz[1]]});
    for(const s of[-1,1])TW_(cbox(.09,.15,1.15,.02),{p:[s*.2,m.xt-.12,zz[1]+.1]});for(const z of[-.35,.12,.5])TW_(cbox(1.7-.2*Math.abs(z),.08,.1,.02),{p:[0,m.xt,zz[1]+z]});TW_(cbox(.34,.16,.62,.03),{p:[0,m.xt+1.3,zz[1]+.13]});
    TW_(tube([V(0,m.xt-.3,zz[2]),V(0,m.xt+3,zz[2]),V(0,m.truck,zz[2])],t=>.135-.085*t,10),{c:0x7a5a3c});TW_(lathe([[0,0],[.1,.0],[.13,.05],[.1,.1],[0,.12]],10),{p:[0,m.truck,zz[2]],c:0xb08a3c});
    // yards
    for(let k=0;k<3;k++){const y=m.ys[k],w=m.hw[k],q=[.17,.13,.09][k],q0=k?[.17,.13,.09][k-1]:0,P=[];for(let i=0;i<=10;i++){const x=(i/10*2-1)*w,[X,Z]=yaw(x,zz[k],yOfs[k]);P.push(V(X,y,Z))}const fk=fore&&k,A=(g,o)=>{(k?TW_:W)(g,o);tagG((fk?F:B).b.wood,zz[k],1)},J=(g,o)=>{(k?TI:I)(g,o);tagG((fk?F:B).b.iron,zz[k],1)},K1=k?zz[k-1]:zz[0];A(tube(P,t=>q*(1-.5*Math.pow(Math.abs(t*2-1),2)),10),{c:0x5c4430});
      for(const f of[-.92,-.5,-.12,.12,.5,.92]){const [X,Z]=yaw(f*w,zz[k],yOfs[k]);J(lathe([[q*.6,-.04],[q*(1-.5*f*f)+.014,-.04],[q*(1-.5*f*f)+.014,.04],[q*.6,.04]],10),{m:M([X,y,Z],[0,BR,0]).multiply(M([0,0,0],[0,0,PI/2])),c:0x2a2a2e})}
      A(cbox(.3,.2,yOfs[k]+.05,.04),{p:[0,y+.02,zz[k]+yOfs[k]*.5],c:TAR});
      const fw=k===0?w*.95:m.hw[k-1]*.93,fy=m.foot[k],hd=yOfs[k]+q*.7,fzb=k?zz[k-1]+yOfs[k-1]+.12:zz[0]+hd,fo=(x)=>{const a=yaw(x,k?zz[k-1]:zz[0],k?yOfs[k-1]+q0+.11:hd);return[a[0],fy,a[1]]},ho=x=>{const a=yaw(x,zz[k],hd);return[a[0],y-q*.55,a[1]]};
      SQ.push({k,fore,g:galGuard(m,k,{half,stay:(q=>[k<2?SY0(q[0],q[1],m,k):q[0],q[1]])((fore?[[0,m.top+1,m.z+.3],AX.top(.34),[0,m.xt+.7,m.z+.55],AX.top(.585),[0,m.truck-.7,m.z+.66],AX.top(.965)]:[[0,m.top+1,m.z+.3],[0,4.6,FM.z-.3],[0,m.xt+.7,m.z+.55],[0,FM.top+.6,FM.z-.22],[0,m.truck-.8,m.z+.66],[0,FM.xt+.1,FM.z+.2]]).slice(k*2,k*2+2))}),c:[ho(w*.94),ho(-w*.94),fo(-fw),fo(fw)],type:0,depth:[2.6,2.55,2.1][k],flag:(k===1?1:0)+(fore&&k?2:0)});
      // rigging of the yard
      const rk=fore&&k?rF:r;for(const s of[-1,1]){const E=x=>{const a=yaw(x,zz[k],yOfs[k]);return[a[0],y,a[1]]},e=E(s*w*.95),capY=k===0?ty+1.9:k===1?m.xt+1.25:m.truck-1.2;rk.tag([1,zz[k],1,zz[k],0],()=>rk.r2(e,[s*(k===2?.05:.1),capY,zz[Math.min(2,k)]+(k===2?.03:.1)],.013,.1,TAR));rk.T=[1,zz[k],1,zz[k],1];
        // foot ropes
        for(const [a,b] of[[.06,.5],[.5,.96]]){rk.r2([E(s*w*a)[0],y,E(s*w*a)[2]-.05],[E(s*w*b)[0],y,E(s*w*b)[2]-.05],.013,.62,TAR)}const h=E(s*w*.5);rk.r2(h,[h[0],y-.05,h[2]-.05],.012,0,TAR);rk.T=null;
        // braces
        const to=fore?(k===0?[s*.35,MM.top-.4,MM.z+.45]:k===1?[s*.14,MM.top+1.7,MM.z+.5]:[s*.15,MM.xt,MM.z+.9]):(k===0?RP(s,-14.3):k===1?RP(s,-15.7):RP(s,-12.6));rk.tag([1,zz[k],1,zz[k],0],()=>rk.r2(e,to,.014,fore?.7:1.1,HEMP));
        // sheets / clewlines
        const cl=fo(s*fw),hc=ho(s*w*.94),kp=k?zz[k-1]:zz[0],id=fore?2:1,LK=[[...cl,kp],[...hc,zz[k]]];rk.K=LK;
        if(k===0){r.M=[id+16,1,1];r.T=[4,0,1,0,0];r.r2(cl,RP(s,m.z-4.6),.02,.12,HEMP);r.r2(cl,RP(s,m.z+(fore?4.4:5.5)),.017,.08,HEMP);r.M=null}
        else{rk.T=[5,zz[k],1,zz[k],0];rk.r2(cl,[E(s*.5)[0],y-.05,E(s*.5)[2]-.05],.01,.3,HEMP);const g=yaw(s*fw,kp,yOfs[k-1]);rk.T=[5,kp,1,kp,0];rk.r2(cl,[g[0],m.ys[k-1]+.1,g[1]],.018,0,HEMP)}
        rk.M=[id*5,1];rk.T=[4,0,1,0,1];rk.quiet=1;rk.r2([cl[0],cl[1]-.09,cl[2]],[cl[0],cl[1]+.1,cl[2]],.055,0,0x5b4630,6);rk.quiet=0;rk.T=rk.K=rk.M=null;
        const bl=(p,z=.09,pz=zz[k])=>{(fore&&k?F:B).add('wood',new THREE.SphereGeometry(z,7,5),{p,s:[.6,1.25,.85],c:0x5b4630});tagG((fore&&k?F:B).b.wood,pz,1)};bl([e[0],e[1]-.14,e[2]-.05])}}
    // ---- shrouds, channels, deadeyes, ratlines
    const S=(fore?[6.25,5.68,5.3,4.85,3.6]:[-2.5,-3.02,-4.15,-4.68,-5.2]),cy=3.75;
    {const za=S[4]-.35,zc=S[0]+.35,P=[],Sd=[],U=[];for(let i=0;i<=8;i++){const z=lerp(za,zc,i/8),dx=(half(cy,z+.05)-half(cy,z-.05))/.1,L=Math.hypot(1,dx);P.push(V(half(cy,z),cy,z));Sd.push(V(1/L,0,-dx/L));U.push(UP)}HM(sweep(P,Sd,U,rectP(-.03,.42,-.05,.05,.02),{hullUV:true}),.25);
      for(const s of[-1,1]){const top=V(s*.2,ty-.35,m.z-.05),lo=S.map(z=>V(s*(half(cy,z)+.34),cy+.62,z));
        lo.forEach((b,i)=>{r.line([top.clone().add(V(0,.02*i,-.05*i)),b],.034,0x1d1813,6);const base=V(b.x+s*.01,cy+.1,b.z),d=b.clone().sub(base);
          for(const p of[b,base.clone().add(V(0,.06,0))])W(new THREE.CylinderGeometry(.095,.095,.075,10),{p:[p.x,p.y,p.z],r:[0,0,PI/2],c:0x3b2d22});for(const o of[-.05,0,.05])r.line([V(b.x,b.y-.03,b.z+o),V(base.x,base.y+.1,base.z+o)],.009,HEMP,4);
          /* short iron straps, bolted to the wale just under the channel */const hx=half(3.08,b.z)+.05,tx=half(cy,b.z)+.33;I(cbox(.034,Math.hypot(.62,tx-hx),.055,.008),{m:M([s*(hx+tx)/2,3.40,b.z],[0,0,-s*Math.atan2(tx-hx,.62)]),c:0x28282c});I(new THREE.SphereGeometry(.045,8,6),{p:[s*(hx+.02),3.09,b.z],c:0x28282c})});
        r.M=[0,0];r.line(lo.slice().reverse().map((b,i)=>b.clone().lerp(top.clone().add(V(0,.02*(4-i),-.05*(4-i))),.02)),.03,0x4a3a2a,6);r.M=null;
        const n=Math.floor((ty-.8-lo[0].y)/.39);for(let k=1;k<n;k++){const t=k/n*.93+.02;const Q=[];for(let i=0;i<5;i++){const a=lo[i].clone().lerp(top.clone().add(V(0,.02*i,-.05*i)),t);if(i&&t<.75){const p=Q.at(-1);Q.push(p.clone().lerp(a,.5).add(V(0,-.02,0)))}Q.push(a)}r.M=[(fore?2:1)+16,t];r.line(Q,.0135,0x3a2f24,4);r.M=null}
        // futtock + topmast shrouds
        const rk=fore?rF:r,T2=V(s*.13,m.xt-.25,zz[1]),L2=[-.9,-.35,.2].map(z=>V(s*1.12,ty+.0,m.z+z));L2.forEach((b,i)=>{rk.line([T2,b],.018,0x1d1813,5);r.line([V(s*.22,ty-1.5,m.z),V(b.x,ty-.03,b.z)],.018,0x1d1813,5)});for(let k=1;k<13;k++){const t=k/14;rk.line(L2.map(b=>b.clone().lerp(T2,t)),.011,0x3a2f24,4)}
        const T3=V(s*.07,m.truck-1.4,zz[2]);[-.35,.12].forEach(z=>rk.line([T3,V(s*.8,m.xt+.04,zz[1]+z)],.013,0x1d1813,4));
        // backstays to the channel's aft end
        for(const [p,o] of[[V(s*.12,m.xt+.6,zz[1]),-.28],[V(s*.06,m.truck-1.3,zz[2]),-.02]]){const z=S[4]+o;rk.line([p,V(s*(half(cy,z)+.3),cy+.04,z)],.017,0x1d1813,5)}
        // pin rails + coils on the bulwark
        const pz=fore?[[5.57,.8],[3.35,.62]]:[[-2.68,.62],[-4.8,.8]];for(const [z,L] of pz){const x=halfWidth(z)-.0;WM&&(s>0)&&WM(cbox(.17,.055,L,.015),{p:[x,3.28,z],r:[0,-Math.atan((half(3.3,z+.1)-half(3.3,z-.1))/.2),0],c:DARK},'detail');
          for(let i=0;i<4;i++){const zz2=z-L/2+(i+.5)*L/4;W(lathe([[0,-.17],[.013,-.17],[.017,.02],[.026,.05],[.028,.13],[.015,.18],[0,.18]],6),{p:[s*(x-.03),3.3,zz2],c:0xa07a4c},'detail');if(R()<.85)coilHang(s*(x-.1),3.3,zz2,s)}}}}
    // halyards/down-hauls from the top to the fife rail
    const fz=fore?5.8:-3.2;for(let i=-3;i<=3;i++){if(!i)continue;r.r2([i*.09,ty-.17,m.z-.42*(1)],[i*.21,3.62,fz],.011+.004*(Math.abs(i)%2),0,i%2?HEMP:0x6e5c42)}
    for(const x of[-.75,0,.75])W(lathe([[0,0],[.075,0],[.075,.12],[.05,.17],[.05,.72],[.075,.78],[.075,.98],[.045,1.02],[.07,1.08],[0,1.15]],8),{p:[x,MAIN,fz],c:DARK});W(cbox(1.75,.07,.2,.02),{p:[0,3.42,fz],c:DARK});
    for(let i=-3;i<=3;i++){if(!i)continue;W(lathe([[0,-.17],[.013,-.17],[.017,.02],[.026,.05],[.028,.13],[.015,.18],[0,.18]],6),{p:[i*.21,3.45,fz],c:0xa07a4c},'detail');coilHang(i*.21,3.43,fz-.095,0)}
  }
  function coilHang(x,y,z,side){const c=[0xa89068,0x8a7350,0xbda67c][Math.floor(R()*3)];const P=[],n=26,w=.085+R()*.03,h=.2+R()*.07;for(let i=0;i<=n;i++){const a=i/n*2*PI*2.0,q=1+.12*Math.sin(i*1.7);const u=Math.sin(a)*w*q,v=-h+Math.cos(a)*h*q,o=(i/n-.5)*.05;P.push(side?V(x-side*(.02+o*.6),y+v,z+u):V(x+u,y+v,z+o))}r.line(P,.017,c,4)}
  // ---- bowsprit + stays
  const bs=t=>V(...AX.top(t));
  carve(head({...HEAD,stay:[0,FM.top+1,FM.z+.3]},(P,q,k)=>r.line(P.map(p=>V(...p)),q,k==='tar'?TAR:0x8d7651,P.length>8?4:6)));
  const SY=(A,E,m,k)=>stayTop(A,E.toArray?.()||E,m,k,[m.top-.2,m.xt-.4][k]);
  const zf=mastZ(FM),zm=mastZ(MM),st=(a,b,w,k=r)=>k.line([V(...a),b.isVector3?b:V(...b)],w,0x1d1813,6);
  st(SY([0,FM.top+1,FM.z+.3],bs(.34),FM,0),bs(.34),.044);st(SY([0,FM.xt+.7,zf[1]+.15],bs(.585),FM,1),bs(.585),.024,rF);st([0,FM.truck-.7,zf[2]],bs(.965),.018,rF);st([0,FM.truck-1.6,zf[2]],bs(.82),.016,rF);
  st(SY([0,MM.top+1,MM.z+.3],[0,4.6,FM.z-.3],MM,0),[0,4.6,FM.z-.3],.046);st(SY([0,MM.xt+.7,zm[1]+.15],[0,FM.top+.6,FM.z-.22],MM,1),[0,FM.top+.6,FM.z-.22],.024);st([0,MM.truck-.8,zm[2]],[0,FM.xt+.1,zf[1]-.2],.017,rF);
  // ---- gaff + boom (swung to port)
  const BZ=MM.z-.35,G0=[0,12.3,MM.z-.35],G1=[1.7,16.9,-9.1],B0=[0,8.1,MM.z-.35],B1=[2.6,9.0,-12.7];W(tube([V(...G0),V(...G1)],t=>.12-.05*t,8),{c:0x5c4430});tagG(B.b.wood,BZ,2);W(tube([V(...B0),V(...B1)],t=>.13-.05*t,8),{c:0x5c4430});tagG(B.b.wood,BZ,2);for(const p of[G0,B0]){W(cbox(.5,.18,.3,.05),{p:[p[0],p[1],p[2]+.05],c:TAR});tagG(B.b.wood,BZ,2)}
  r.T=[2,BZ,0,BZ,1];st([0,MM.top+1.8,MM.z],G1,.015);st([0,MM.top+1.8,MM.z],V(.85,14.6,-5.9),.013);r.r2([0,MM.top+1.2,MM.z-.2],B1,.014,.3,TAR);r.T=[2,BZ,1,BZ,0];for(const s of[-1,1]){r.r2(B1,RP(s,-15.4),.015,.12,HEMP);r.r2(G1,RP(s,-14.9),.012,.4,HEMP)}r.T=null;
  SQ.push({type:2,c:[[0,12.0,MM.z-.4],[1.62,16.45,-8.9],[2.5,9.15,-12.3],[.02,8.4,MM.z-.4]],depth:.85,flag:0});
  const J=(a,sf,c,d)=>{/* hanked to its own stay, just under it */const e=bs(sf),on=(q,o)=>[0,lerp(a[1],e.y,q)-o,lerp(a[2],e.z,q)-o*.75],h=on(.19,.07),T=V(...on(.975,.05));SQ.push({type:1,c:[h,h,c,T.toArray()],depth:d,flag:0});r.K=[[...c,0],[...T.toArray(),0]];r.M=[0,0,1];r.T=[6,0,1,0,0];r.r2(c,RP(1,c[2]-2.6),.016,.05,HEMP);r.r2(c,RP(-1,c[2]-2.4),.014,.3,HEMP);r.T=r.K=r.M=null};
  J(SY([0,FM.top+1,FM.z+.3],bs(.34),FM,0),.34,[.75,6.2,10.4],.5);J(SY([0,FM.xt+.7,zf[1]+.15],bs(.585),FM,1),.585,[1.75,6.9,11.6],.85);J([0,FM.truck-.7,zf[2]],.965,[2.75,8.0,13.2],1.1);
  // flags: jolly roger on the main truck, long pennant on the fore, two small telltales in the shrouds
  const mz=zm[2];SQ.push({type:3,c:[[0,MM.truck-.1,mz],[0,MM.truck-.1,mz],[0,MM.truck-1.95,mz],[0,MM.truck-1.95,mz]],depth:2.9,flag:1});SQ.push({type:3,c:[[0,FM.truck-.05,zf[2]],[0,FM.truck-.05,zf[2]],[0,FM.truck-.6,zf[2]],[0,FM.truck-.6,zf[2]]],depth:4.6,flag:4+2});
  for(const s of[-1,1]){const lo=V(s*(half(3.75,-4.68)+.34),4.37,-4.68),hi=V(s*.2,MM.top-.29,MM.z-.2),p=lo.clone().lerp(hi,.31).toArray(),q=lo.clone().lerp(hi,.245).toArray();SQ.push({type:3,c:[p,p,q,q],depth:1.05,flag:4+8})}
  // ================= deck furniture =================
  tg('capstan');
  W(lathe([[0,0],[.5,0],[.5,.07],[.42,.1],[.3,.14],[.24,.2],[.2,.5],[.22,.76],[.36,.82],[.4,.88],[.4,1.02],[.36,1.07],[0,1.1]],16),{p:[0,MAIN,-6.05],c:0x5d4632});for(let i=0;i<8;i++){const a=i/8*2*PI;W(cbox(.06,.55,.14,.02),{p:[Math.sin(a)*.25,MAIN+.44,-6.05+Math.cos(a)*.25],r:[0,a,0],c:0x77593c});W(cbox(.09,.08,.03,.006),{p:[Math.sin(a)*.4,MAIN+.95,-6.05+Math.cos(a)*.4],r:[0,a,0],c:0x0c0a08})}I(new THREE.TorusGeometry(.405,.018,6,20),{p:[0,MAIN+.86,-6.05],r:[PI/2,0,0]});I(new THREE.TorusGeometry(.405,.018,6,20),{p:[0,MAIN+1.04,-6.05],r:[PI/2,0,0]});for(let k=0;k<3;k++){const P=[];for(let a=0;a<=16;a++)P.push(V(Math.cos(a/8*PI)*.27,MAIN+.26+k*.055,-6.05+Math.sin(a/8*PI)*.27));r.line(P,.028,HEMP,6)}
  tg(null);  // belfry
  for(const s of[-1,1])W(tube(spline([[s*.3,2.62,9.72],[s*.27,3.7,9.74],[s*.33,4.5,9.74],[s*.12,4.95,9.74]],8),.05,7),{c:DARK});{const C=new Carve(),z=9.74,og=[[-.20,0],[.20,0],[.205,.03],[.17,.045],[.165,.07],[.10,.10],[.05,.16],[.028,.22],[-.028,.22],[-.05,.16],[-.10,.10],[-.165,.07],[-.17,.045],[-.205,.03]];C.use('oak').sweep([-.50,-.46,.46,.50].map(x=>[x,4.965,z]),og.map(p=>[p[0]*.92,p[1]*1.05]),{up:[0,1,0],sc:t=>[.90,1,1,.90][Math.round(t*3)]});C.box([0,4.93,z],[.40,.035,.05],[1,0,0],[0,1,0],.012);C.use('gold').tube([[-.47,5.205,z],[.47,5.205,z]],.019,6);for(const e of[-1,1]){C.ball([e*.495,5.205,z],.034,[1,0,0],8);C.volute([e*.43,4.86,z],[e,0,0],[0,1,0],[0,0,-1],.068,1.4,.020,{a0:PI/2,n:14,seg:5})}C.lathe([0,5.195,z],[0,1,0],[[.0001,0],[.05,0],[.05,.02],[.022,.04],[.04,.075],[.03,.115],[.0001,.15]],9);carve(C)}I(lathe([[0,.3],[.06,.29],[.085,.24],[.1,.12],[.14,.02],[.16,0],[.145,0],[.1,.05],[0,.06]],14),{p:[0,4.5,9.74],c:BRASS});I(new THREE.TorusGeometry(.035,.012,6,10),{p:[0,4.84,9.74],c:BRASS});r.r2([0,4.52,9.74],[.27,3.62,9.74],.012,.03,HEMP);
  // catheads & anchors
  for(const s of[-1,1]){const x=half(4.4,12.9);W(cbox(.24,.26,2.0,.04),{m:M([s*(x+.35),4.72,13.25],[0,s*1.05,0]),c:DARK});const ax=s*(x+1.15),az=13.72;
    AN[s<0?0:1]=[ax-s*.12,3.92,az];const ring=V(ax-s*.12,3.98,az);r.quiet=0;
    if(s<0){for(const[g,k,c]of anchorBits()){const G=g.clone().applyMatrix4(M(AN[0],[0,ANR,0]));k?I(G,{c}):W(G,{c})}r.line([V(ax,4.62,az),ring],.024,HEMP);const P=[],h=V(s*(half(3.1,14.2)+.02),3.1,14.2);for(let i=0;i<=12;i++){const t=i/12;P.push(ring.clone().lerp(h,t).add(V(0,-.55*4*t*(1-t)*.5,.12*4*t*(1-t))))}r.line(P,.04,0x4a3b2a,6)}
    I(new THREE.TorusGeometry(.12,.04,6,14),{p:[s*(half(3.1,14.2)+.01),3.1,14.2],r:[0,PI/2-s*.62,0]})}
  // barrels / crates / chests
  const barrel=(p,rot,s=1,c=0x8a6440)=>{const m=M(p,rot,s);W(lathe([[0,.02],[.27,.02],[.27,0],[.295,0],[.335,.2],[.35,.42],[.335,.64],[.295,.84],[.27,.84],[.27,.81],[0,.81]],14),{m,c},'detail');for(const [y,q] of[[.07,.309],[.24,.343],[.6,.343],[.77,.309]])I(lathe([[q-.02,-.028],[q+.004,-.028],[q+.006,.028],[q-.02,.028]],14),{m:m.clone().multiply(M([0,y,0])),c:0x3a3634},'ironD')};
  const crate=(w,h,d,p,ry=0,c=0x94734c)=>{const m=M(p,[0,ry,0]),a=(g,q,k=c)=>W(g,{m:m.clone().multiply(M(q)),c:k},'detail');a(cbox(w-.05,h-.04,d-.05,.01),[0,h/2,0]);for(const x of[-1,1])for(const z of[-1,1])a(cbox(.07,h,.07,.012),[x*(w/2-.035),h/2,z*(d/2-.035)],DARK);for(const y of[.045,h-.045])for(const s of[-1,1]){a(cbox(w,.09,.035,.01),[0,y,s*(d/2)],0x7d5f3e);a(cbox(.035,.09,d,.01),[s*(w/2),y,0],0x7d5f3e)}for(let i=0;i<4;i++)a(cbox(w-.06,.025,(d-.08)/4-.012,.008),[0,h,-d/2+.04+(i+.5)*(d-.08)/4],c)};
  for(const s of[-1,1]){barrel([s*2.45,MAIN,-8.0],[0,1,0]);barrel([s*3.05,MAIN,-7.92],[0,2,0],.95);barrel([s*2.75,MAIN,-7.35],[0,3,0],.8)}
  crate(.8,.62,.62,[1.25,MAIN,9.55]);crate(.55,.42,.45,[1.2,MAIN+.63,9.58],.25);barrel([-1.05,MAIN,9.6],[0,.5,0]);
  barrel([-2.3,QD,-15.4],[0,0,0]);barrel([-1.62,QD,-15.5],[0,2,0],.95);crate(.85,.55,.6,[2.15,QD,-15.42],-.08);crate(.5,.36,.42,[2.2,QD+.56,-15.45],.3);
  r.r2([-2.75,5.35,-15.95],[-2.3,5.42,-15.03],.014,0,HEMP);r.r2([-2.3,5.42,-15.03],[-1.6,5.4,-15.12],.014,0,HEMP);r.r2([-1.6,5.4,-15.12],[-1.05,5.35,-16.84],.014,0,HEMP);
  const coilFlat=(x,y,z,R0=.34,n=5,l=3)=>{const P=[];for(let k=0;k<l;k++)for(let i=0;i<n*14;i++){const a=i/14*2*PI,q=R0-(k%2?n-i/14:i/14)*.045-k*.012;P.push(V(x+Math.cos(a)*q,y+.03+k*.045+Math.sin(i*2.1)*.004,z+Math.sin(a)*q))}{const e=P.at(-1),d=Math.hypot(e.x-x,e.z-z)||1;P.push(V(x+(e.x-x)/d*(R0+.05),y+.012,z+(e.z-z)/d*(R0+.05)),V(x+(e.x-x)/d*(R0+.16),y+.004,z+(e.z-z)/d*(R0+.16)))}r.line(P,.023,[0xb09a70,0x9b8560][l%2],4)};
  coilFlat(1.35,MAIN+.02,-1.9,.33,4,2);coilFlat(-1.5,MAIN+.02,6.4,.36,5,2);coilFlat(-1.9,FC+.02,12.0,.42,6,3);coilFlat(1.7,QD+.02,-11.9,.32,4,2);
  // shot garlands
  for(const s of[-1,1])for(const z of[3.35,5.57,-2.68]){const x=s*(halfWidth(z)-.03);W(cbox(.18,.1,.46,.02),{p:[x,MAIN+.07,z],c:0x5a4634},'detail');for(let i=0;i<3;i++)I(new THREE.SphereGeometry(.07,9,7),{p:[x,MAIN+.15,z-.152+i*.152],c:0x2a2b30},'ironD')}
  tg('swivels');
  for(const [x,z] of[[1,-10.6],[1,-13.6]]){const X=half(railY(z),z)-.12,y=railY(z)+.08;IM(tube([V(X,y-.08,z),V(X,y+.12,z)],.035,8))}
  const Sv=[painted(lathe([[0,-.46],[.026,-.45],[.03,-.42],[.022,-.39],[.05,-.37],[.058,-.35],[.058,-.32],[.052,-.31],[.05,-.12],[.056,-.115],[.056,-.09],[.047,-.08],[.037,.4],[.046,.42],[.05,.47],[.046,.5],[.026,.5],[.024,.34],[0,.34]],14).rotateX(PI/2),0x2e2e34),painted(new THREE.CylinderGeometry(.02,.02,.2,8).rotateZ(PI/2),0x2e2e34),painted(tube([V(0,0,-.42),V(0,-.04,-.78)],.018,6),0x5a4a3c)];
  for(const q of[-1,1])Sv.push(painted(cbox(.02,.24,.07,.005).translate(q*.085,-.09,0),0x2a2a2f));Sv.push(painted(cbox(.19,.03,.07,.005).translate(0,-.2,0),0x2a2a2f));
  tg(null);  // binnacle + wheel stand, drum
  W(cbox(.62,.1,1.15,.03),{p:[0,QD+.05,-9.28],c:DARK});for(const z of[-9.52,-8.93]){for(const s of[-1,1])W(tube([V(s*.3,QD+.08,z),V(s*.1,5.8,z)],.055,8),{c:0x5a3d28});W(cbox(.34,.3,.11,.04),{p:[0,5.9,z],c:0x5a3d28});W(cbox(.44,.08,.09,.02),{p:[0,5.25,z],c:DARK});I(new THREE.TorusGeometry(.085,.022,6,14),{p:[0,5.9,z-.05],c:BRASS})}
  W(tube([V(0,5.9,-9.49),V(0,5.9,-8.96)],.15,14),{c:0x6e4c30});for(let k=0;k<9;k++){const P=[];for(let a=0;a<=14;a++)P.push(V(Math.cos(a/7*PI)*.17,5.9+Math.sin(a/7*PI)*.17,-9.44+k*.048+a/14*.04));r.line(P,.021,HEMP,5)}for(const s of[-1,1])r.line([V(s*.17,5.9,-9.25),V(s*.2,QD+.1,-9.25)],.02,HEMP);
  tg('lanterns');
  LANT.forEach(([x,y,z],i)=>{const big=i>5,s=big?1.45:1,m=M([x,y,z],[0,0,0],s),a=(g,p,c=0x2b2622,q)=>I(g,{m:m.clone().multiply(M(p,q)),c});B.add('glass',new THREE.CylinderGeometry(.1,.085,.26,6),{m,c:0xffffff});a(lathe([[0,-.2],[.06,-.19],[.11,-.15],[.11,-.12],[0,-.12]],6),[0,0,0]);a(lathe([[0,.13],[.135,.13],[.13,.16],[.07,.22],[.05,.26],[.065,.28],[.03,.32],[0,.33]],6),[0,0,0],BRASS);for(let k=0;k<6;k++){const q=(k+.5)/6*2*PI;a(cbox(.016,.28,.016,.004),[Math.sin(q)*.098,0,Math.cos(q)*.098])}a(new THREE.TorusGeometry(.035,.008,5,10),[0,.36,0],BRASS);
    if(big){/* forged bracket: a swan neck off the taffrail, a scroll under the lantern and a strut */const C=new Carve(),e=Math.sign(x);C.use('iron').tube(sp([[x,5.55,-16.52],[x,5.95,-16.90],[x,6.35,-17.08],[x,6.72,-16.98],[x,y-.47,-16.80],[x,y-.28,z]],16),t=>.036-.010*t,7);C.tube(spiral([x,6.12,-16.80],[0,0,-1],[0,1,0],.15,1.5,16,-PI*.45),t=>.020*(1-.45*t),5);C.tube(spiral([x,y-.40,z-.10],[0,0,-1],[0,1,0],.085,1.4,13,PI*.15),t=>.015*(1-.45*t),5);C.lathe([x,5.55,-16.50],[0,.35,-1],[[.075,0],[.075,.02],[.045,.045],[.036,.09]],8);C.use('brass').lathe([x,y-.31,z],[0,1,0],[[.0001,-.03],[.045,-.01],[.075,.03],[.06,.055],[.04,.07]],9);carve(C)}else if(i<2){/* on the planks of the forecastle, with a foot: they hung in the air beside the rail */I(tube([V(x,FC-.02,z),V(x,y-.19,z)],t=>.040-.012*t,7),{c:0x2b2622});I(lathe([[0,0],[.12,0],[.12,.03],[.07,.05],[.055,.16],[.036,.2],[0,.2]],8),{p:[x,FC,z],c:0x2b2622})}else{const X=x-Math.sign(x)*0;I(tube(spline([[X+Math.sign(x)*.02,3.8,z],[X+Math.sign(x)*.05,4.8,z],[X+Math.sign(x)*.02,5.2,z],[X,5.14,z]],10),.02,6),{c:0x2b2622})}});
  tg(null);
  // broken stump + dangling gear (only shown when the topmast has gone)
  for(let i=0;i<7;i++){const s=i%2?1:-1;rB.r2([s*.2,FM.top+1.2-.2*i,FM.z+.3],[s*(1.2+i*.45),4+R()*3,FM.z+1.5-i*.7],.015,.9,i%2?TAR:HEMP)}rB.r2([0,MM.xt,mz],[.6,7,3],.016,1.2,TAR);
  const BS=new Builder();for(let i=0;i<9;i++){const a=i/9*2*PI;BS.add('wood',new THREE.ConeGeometry(.055,.5+R()*.5,4),{p:[Math.cos(a)*.13,FM.top+2.1+R()*.15,zf[1]+Math.sin(a)*.13],r:[rr(-.15,.15),a,rr(-.15,.15)],c:0xd9b888})}
  // ================= wheel =================
  const Wh=new Builder(),wr=lathe([[.47,-.035],[.49,-.045],[.57,-.045],[.59,-.03],[.59,.03],[.57,.045],[.49,.045],[.47,.035],[.47,-.035]],40).rotateX(PI/2);Wh.add('wood',wr,{c:0x6b4226});for(const s of[-1,1])Wh.add('iron',lathe(s>0?[[.505,.044],[.507,.052],[.553,.052],[.555,.044]]:[[.555,-.044],[.553,-.052],[.507,-.052],[.505,-.044]],40).rotateX(PI/2),{c:BRASS});
  Wh.add('wood',lathe([[0,-.09],[.09,-.09],[.13,-.06],[.13,.06],[.09,.09],[0,.09]],18).rotateX(PI/2),{c:0x4e2f1b});Wh.add('iron',lathe([[0,-.12],[.05,-.115],[.07,-.09],[.0,-.09]],14).rotateX(PI/2),{c:BRASS});Wh.add('iron',lathe([[.1,-.095],[.125,-.085],[.125,-.07],[.1,-.07]],18).rotateX(PI/2),{c:BRASS});
  for(let i=0;i<8;i++){const a=i/8*2*PI;Wh.add('wood',lathe([[0,.09],[.03,.1],[.036,.16],[.024,.19],[.036,.27],[.03,.36],[.022,.41],[.034,.45],[.034,.47],[.034,.59],[.022,.605],[.018,.62],[.028,.67],[.03,.72],[.024,.77],[.012,.795],[0,.8]],8),{r:[0,0,a-PI/2],c:i===2?0x9a5c34:0x7d4e2d});for(const s of[-1,1])Wh.add('iron',new THREE.SphereGeometry(.014,6,5),{p:[Math.cos(a+.2)*.53,Math.sin(a+.2)*.53,s*.051],c:0xe0b050});}
  // ================= cannon (local +Z = line of fire, origin on the deck under the trunnions) =================
  const Cb=new Builder(),ci=0x30323a;Cb.add('iron',lathe([[0,-1.14],[.045,-1.13],[.07,-1.09],[.055,-1.04],[.04,-1.01],[.07,-.98],[.15,-.95],[.185,-.9],[.2,-.89],[.2,-.83],[.183,-.82],[.18,-.55],[.193,-.54],[.193,-.49],[.176,-.48],[.168,-.1],[.18,-.09],[.18,-.04],[.16,-.03],[.14,.62],[.152,.63],[.152,.67],[.135,.68],[.13,.98],[.15,1.05],[.172,1.12],[.172,1.17],[.155,1.2],[.09,1.2],[.085,1.18]],20).rotateX(PI/2),{c:ci});
  Cb.add('iron',new THREE.CylinderGeometry(.086,.086,.5,14,1,true).rotateX(PI/2).scale(-1,1,1),{p:[0,0,.95],c:0x060606});Cb.add('iron',new THREE.CircleGeometry(.09,14),{p:[0,0,.75],c:0x030303});Cb.add('iron',new THREE.CylinderGeometry(.075,.075,.62,12).rotateZ(PI/2),{p:[0,-.02,0],c:ci});
  for(const z of[-.25,.12])Cb.add('iron',tube(spline([[-.05,.15,z-.09],[-.05,.215,z-.05],[-.05,.215,z+.05],[-.05,.15,z+.09]],8),.017,6),{c:ci,p:[z<0?0:0,0,0]}).add('iron',tube(spline([[.05,.15,z-.09],[.05,.215,z-.05],[.05,.215,z+.05],[.05,.15,z+.09]],8),.017,6),{c:ci});Cb.add('iron',cbox(.06,.05,.1,.01),{p:[0,.185,-.7],c:ci});Cb.add('iron',lathe([[.196,-.012],[.205,-.012],[.205,.012],[.196,.012]],20).rotateX(PI/2),{p:[0,0,-.86],c:BRASS});
  const Cw=new Builder(),Ci=new Builder(),wd=0x8b5a34,cw=(g,p,c=wd,q)=>Cw.add('wood',g,{p,r:q,c:new THREE.Color(c).multiplyScalar(rr(.9,1.1)).getHex()});
  {const sh=new THREE.Shape();[[.42,.2],[.42,.62],[.36,.7],[.07,.7],[.06,.65],[-.06,.65],[-.07,.7],[-.22,.7],[-.22,.6],[-.44,.6],[-.44,.5],[-.66,.5],[-.66,.4],[-.9,.4],[-.9,.2],[-.55,.2],[-.45,.28],[.05,.28],[.15,.2]].forEach((p,i)=>i?sh.lineTo(...p):sh.moveTo(...p));
    for(const s of[-1,1]){const g=new THREE.ExtrudeGeometry(sh,{depth:.075,bevelSize:.012,bevelThickness:.012,bevelSegments:1,curveSegments:1});setUV(g,(x,y,z)=>[y+z+s,x*.5+s*.3]);g.rotateY(-PI/2);g.translate(s*.235+.05,0,0);cw(g,[0,0,0]);
      for(const z of[.24,-.68]){cw(new THREE.CylinderGeometry(z>0?.165:.145,z>0?.165:.145,.1,16).rotateZ(PI/2),[s*.385,z>0?.165:.145,z],0x6a4528);Ci.add('iron',lathe([[.12,-.054],[z>0?.169:.149,-.054],[z>0?.169:.149,.054],[.12,.054]],16).rotateZ(PI/2),{p:[s*.385,z>0?.165:.145,z],c:0x2c2c30});Ci.add('iron',new THREE.CylinderGeometry(.03,.03,.06,8).rotateZ(PI/2),{p:[s*.455,z>0?.165:.145,z],c:0x3a3a40})}
      Ci.add('iron',tube(spline([[s*.235,.68,-.1],[s*.235,.8,-.07],[s*.235,.815,.0],[s*.235,.8,.07],[s*.235,.68,.1]],8),.018,6,{squash:2}),{c:0x2c2c30});for(const [y,z] of[[.33,.36],[.33,-.3],[.55,-.32],[.3,-.8],[.55,.3]])Ci.add('iron',new THREE.SphereGeometry(.022,6,4),{p:[s*.288,y,z],c:0x3a3a40});Ci.add('iron',new THREE.TorusGeometry(.045,.012,5,10),{p:[s*.3,.44,-.52],r:[0,PI/2,0],c:0x3a3a40})}
    cw(cbox(.72,.13,.14,.02),[0,.2,.24],DARK);cw(cbox(.72,.12,.14,.02),[0,.18,-.68],DARK);cw(cbox(.42,.07,.62,.015),[0,.33,-.5]);cw(cbox(.4,.34,.08,.015),[0,.45,.36]);cw(cbox(.17,.13,.42,.02),[0,.44,-.68],PALE,[.18,0,0]);cw(tube([V(0,.45,-.9),V(0,.42,-1.05)],.022,6),[0,0,0],PALE);
    // breeching rope to the bulwark
    for(const s of[-1,1])cw(tube(spline([[0,.72,-1.03],[s*.2,.62,-.98],[s*.36,.45,-.62],[s*.33,.44,-.3],[s*.3,.44,-.05]],16),.026,6),[0,0,0],0xc0a97c)}
  // boarding plank: origin at the outer tip, +Z back along the board, top at y=0. Two boards on iron straps
  const Pb=new Builder(),Pi=new Builder(),PL=GPLK.len+.95;for(const s of[-3,-1,1,3]){const g=new THREE.BoxGeometry(.298,.075,PL,2,1,26),p=g.attributes.position,uv=g.attributes.uv,no=g.attributes.normal;for(let i=0;i<p.count;i++){const z=p.getZ(i)+PL/2,x=p.getX(i),e=Math.abs(x)>.14?1:0;const wn=(noise2(z*3.1+s*9,x*4)-.5);p.setX(i,x+e*wn*.012);p.setY(i,p.getY(i)+(p.getY(i)>0?wn*.008-e*.005:0));p.setZ(i,z+(z<.01?(noise2(x*22+s*5,3)-.5)*.03:0));uv.setXY(i,(Math.abs(no.getX(i))>.5?p.getY(i):x)*1.1+s*.7,z*.5+s*.3)}g.computeVertexNormals();Pb.add('wood',g,{p:[s*.153,-.0375,0],c:s>0?0xc4a57c:0xb3936a})}
  for(const z of[.16,1.3,2.5,3.5]){Pi.add('iron',cbox(1.24,.012,.075,.004),{p:[0,.004,z],c:0x3a3634});for(const s of[-1,1]){Pi.add('iron',cbox(.012,.09,.075,.004),{p:[s*.619,-.036,z],c:0x3a3634});for(const q of[.07,.25,.37,.55])Pi.add('iron',new THREE.SphereGeometry(.014,6,4),{p:[s*q,.011,z],c:0x55504c})}}for(let i=0;i<8;i++)Pb.add('wood',cbox(1.08,.016,.035,.005),{p:[0,.006,.55+i*.36],c:0x8d6f4e});
  // port lid: hinge at origin, hangs down when open
  const Cl=new Builder();Cl.add('wood',cbox(.06,.6,.74,.02),{p:[0,.3,0],c:0xffffff});for(const z of[-.335,.335])Cl.add('wood',cbox(.028,.6,.075,.01),{p:[.04,.3,z],c:0xd8d0c8});for(const y of[.04,.56])Cl.add('wood',new THREE.BoxGeometry(.028,.075,.60),{p:[.04,y,0],c:0xd8d0c8});for(const z of[-.19,.19])for(const e of[-1,1])Cl.add('wood',new THREE.BoxGeometry(.016,.50,.05),{p:[e>0?.055:-.034,.27,z],c:e>0?0x2a2a2e:0x4a4038});
  // ================= sails =================
  const SG={ms:[],p:[],uv:[],c0:[],c1:[],c2:[],c3:[],m:[],d:[],g:[],h:[],ix:[]};SQ.forEach((s,k)=>{const nu=s.type===0?28:s.type===3?(s.flag&8?8:22):16,nv=s.type===0?14:s.type===3?(s.flag&8?1:5):16,b=SG.p.length/3,D=(a,q)=>Math.hypot(a[0]-q[0],a[1]-q[1],a[2]-q[2]);const w=s.type===3?s.depth:Math.max(D(s.c[0],s.c[1]),D(s.c[3],s.c[2])),h=s.type===3?D(s.c[0],s.c[3]):Math.max(D(s.c[0],s.c[3]),D(s.c[1],s.c[2]));
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv;SG.p.push(...s.c[0]);SG.uv.push(u,v);for(let q=0;q<4;q++)SG['c'+q].push(...s.c[q]);SG.ms.push(5*(s.type===0?(s.fore?2:1):s.type===1?2:s.type===2?1:s.c[0][2]>2?2:1),0);SG.m.push(s.type,s.depth,k*1.37+.4,s.flag);SG.d.push(w,h);const g=s.g||[0,0,0,0,0,0,0,0];SG.g.push(g[0],g[1],g[2],g[3]);SG.h.push(g[4],g[5],g[6],g[7])}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=b+j*(nu+1)+i,c=a+nu+1;SG.ix.push(a,a+1,c,a+1,c+1,c)}});
  const sg=new THREE.BufferGeometry(),at=(k,a,n)=>sg.setAttribute(k,new THREE.Float32BufferAttribute(a,n));at('position',SG.p,3);at('normal',SG.p.map((_,i)=>i%3===2?1:0),3);at('uv',SG.uv,2);for(let q=0;q<4;q++)at('c'+q,SG['c'+q],3);at('aM',SG.m,4);at('aMs',SG.ms,2);at('aDim',SG.d,2);at('aG',SG.g,4);at('aH',SG.h,4);sg.setIndex(SG.ix);sg.boundingSphere=new THREE.Sphere(V(0,14,4),30);sg.boundingBox=new THREE.Box3(V(-12,2,-18),V(12,30,31));
  const mg=(bld,all)=>{const o={};for(const k in bld.b){if(k==='wood'||k==='iron')for(const g of bld.b[k]){const n=g.attributes.position.count;g.attributes.aPv||g.setAttribute('aPv',new THREE.BufferAttribute(new Float32Array(n*2),2));if(all||bld===B){const a=new Float32Array(n*2),v=all?2:mastOf(g);if(v)for(let i=0;i<n;i++)a[i*2]=v*5;g.setAttribute('aMs',new THREE.BufferAttribute(a,2))}}o[k]=mergeGeometries(bld.b[k]);{const L=o[k].userData.sl=[];let n=0;for(const g of bld.b[k]){const c=g.attributes.position.count,t=g.userData.sl;if(t){const e=L.at(-1);if(e&&e[0]===t&&e[1]+e[2]===n)e[2]+=c;else L.push([t,n,c])}n+=c}}o[k].computeBoundingSphere()}return o};
  const nm=new THREE.PlaneGeometry(1.9,.24);nm.applyMatrix4(TF(0,4.96+.0,.1).multiply(M([0,0,0])));
  DBG=globalThis.__gd&&{geoms:[...Object.entries(B.b),...Object.entries(F.b)].flatMap(([k,L])=>L.map(g=>({g,k}))),ropes:[...r.E,...rF.E],SQ};
  GEO={stat:mg(B),rope:(g=>{g.userData.sl=r.sl;return g})(r.geo()),ropeF:rF.geo(),ropeB:rB.geo(),fore:mg(F,1),splint:mg(BS).wood,wheel:mg(Wh),swivel:flatten(Sv.map(g=>g.index?g.toNonIndexed():g)),anW:flatten(anchorBits().filter(a=>!a[1]).map(a=>painted(a[0],a[2]))),anI:flatten(anchorBits().filter(a=>a[1]).map(a=>painted(a[0],a[2]))),bars:flatten([0,1,2,3,4,5].map(i=>painted(cbox(.075,.075,1.42,.012).clone(),0x9a7650).applyMatrix4(M([Math.sin(i/6*2*PI)*.83,0,Math.cos(i/6*2*PI)*.83],[0,i/6*2*PI,0])))),barrel:mg(Cb).iron,carW:mg(Cw).wood,carI:mg(Ci).iron,lid:mg(Cl).wood,plW:mg(Pb).wood,plI:mg(Pi).iron,sail:sg,name:nm};
  return GEO}

/* ================= materials ================= */
let TX=null;const texR=new WeakMap();
function textures(rn){if(texR.has(rn))return texR.get(rn);const O_={hull:{size:1024,glsl:PLANK(8,2,4,2.08,'.62,.53,.45','.86,.77,.67','.07,.055,.045'),bump:1.5},
  deck:{size:1024,glsl:PLANK(8,2,4,1.6,'.52,.35,.21','.74,.55,.36','.06,.045,.035'),bump:1.5},
  wood:{size:512,glsl:WOOD,bump:1.2},
  iron:{size:256,glsl:IRON,bump:.8},
  cloth:{size:512,glsl:CLOTH,bump:1},
  folds:{size:512,glsl:FOLDS,bump:1.6},
  rope:{size:128,glsl:ROPE,bump:1}},t={};kickTex(rn,Object.values(O_));for(const k in O_)t[k]=bakeTex(rn,O_[k]);Object.assign(t,{emb:emblem(),name:nameTex()});texR.set(rn,t);return t}
const STY={player:{plank:0xb07a4a,wale:0x35271e,trim:0x5e3a24,gold:0xd9a441,sail:0x4b494e,emb:0xb3201f,embA:.85,flag:0x17171c,flagE:0xe9e2d2,pen:0x8f1c1c},
  merchant:{plank:0xc79a63,wale:0x5a3b25,trim:0x2f5a4c,gold:0xcfa14a,sail:0xe6d8ba,emb:0,embA:0,flag:0x2f6b57,flagE:0xe8dcc0,pen:0xd9b04a},
  navy:{plank:0xd2a347,wale:0x1b1a1d,trim:0x1b1a1d,gold:0xe0b14c,sail:0xf4efe2,emb:0,embA:0,flag:0x24407a,flagE:0xf0ead8,pen:0xb42a2a},
  hunter:{plank:0x4b302a,wale:0x191416,trim:0x7c1f1c,gold:0xb98a3a,sail:0x8a2320,emb:0x120d0e,embA:.9,flag:0x7a1414,flagE:0x120d0e,pen:0x17171c}};
/** running rigging swings about its mast: aPv = (pivot z, kind*2+weight); kinds 1 yards, 2 gaff+boom, 3 jib clews. A rope's free end has weight 0, so it stays a straight line */
const TRIMV=/*glsl*/`uniform vec4 uTrm;uniform float uLee;
vec3 trmP(vec3 p,vec2 a){float k=floor(a.y*.5),w=a.y-2.*k;if(a.y<.01)return p;if(k>2.5)return mix(p,vec3(p.x*uLee,p.yz),w);vec2 sc=k>1.5?uTrm.zw:uTrm.xy;float z=p.z-a.x;return mix(p,vec3(p.x*sc.y+z*sc.x,p.y,-p.x*sc.x+z*sc.y+a.x),w);}
`;
/** falling masts: aMs = (mast at the weight 1 end + 4*mast at the other + 16 if it may hang on, weight). uFel = 0 standing, else the side it went (+1/-1). The capstan turns by uCap */
const MASTV=/*glsl*/`attribute vec2 aMs;uniform mat4 uMst[4];uniform vec2 uFel,uPart,uRud;uniform float uCap;float gCut=0.;
/** the rudder turns on its pintles; chains to it bend */
vec3 rudV(vec3 p){if(p.y>2.12||p.z>-14.4||abs(p.x)>1.5)return p;float Y=min(p.y,1.1),t=clamp((Y-.9)/1.8,0.,1.),zh=-14.75-.13*Y-1.55*t*t*(3.-2.*t)-.13*max(0.,p.y-1.1),z=p.z-zh;if(z>.01||z<-1.9)return p;float w=1.-smoothstep(.3,1.5,abs(p.x)),s=uRud.x*w,c=sqrt(1.-s*s);return vec3(p.x*c-z*s,p.y,z*c+p.x*s+zh);}
/** gf 1: the gaff and boom, which hang from the mast but do not roll with it */
vec3 mstG(vec3 p,float gf){if(p.y<3.8&&p.y>2.55&&abs(p.x)<.72&&abs(p.z+6.05)<.72){float c=cos(uCap),s=sin(uCap),z=p.z+6.05;return vec3(p.x*c+z*s,p.y,z*c-p.x*s-6.05);}
 if(p.z<-14.4)p=rudV(p);if(aMs.x<.5||abs(uFel.x)+abs(uFel.y)<.5)return p;float c=aMs.x,keep=step(15.5,c);c-=keep*16.;float b=floor(c/4.+.01),a=c-4.*b;float fa=a>1.5?uFel.y:a>.5?uFel.x:0.,fb=b>1.5?uFel.y:b>.5?uFel.x:0.;if(abs(fa)+abs(fb)<.5)return p;
 float pa=abs(fa)<.5?0.:a>1.5?uPart.y:uPart.x,pb=abs(fb)<.5?0.:b>1.5?uPart.y:uPart.x;int i=(a>1.5?1:0)+(gf>.5?2:0);vec3 A=abs(fa)<.5?p:(uMst[i]*vec4(p,1.)).xyz;
 if(b<.5&&keep<.5&&aMs.y>1.5||a==b){if(pa>1.95)return vec3(0.,-9.,0.);return A;}
 gCut=keep>.5&&fa*p.x>=0.?clamp((pa-1.)*1.1,0.,1.):min(1.,max(pa,pb));if(gCut>.99){gCut=1.;return vec3(0.,-9.,0.);}
 vec3 B=abs(fb)<.5?p:(uMst[b>1.5?1:0]*vec4(p,1.)).xyz;return mix(B,A,min(aMs.y,1.));}
vec3 mstP(vec3 p){return mstG(p,0.);}
vec3 mstN(vec3 n){if(aMs.x<.5||abs(uFel.x)+abs(uFel.y)<.5)return n;return mat3(aMs.x>9.5?uMst[1]:uMst[0])*n;}
`;
/** ropes made fast to the corner of a sail: aCl = corner when set + its pivot, aCt = where it goes when furled + pivot */
const ROPV=/*glsl*/`attribute vec4 aCl,aCt;uniform float uSet,uJib;
vec3 trR(vec3 p,float z0){float z=p.z-z0;return vec3(p.x*uTrm.y+z*uTrm.x,p.y,-p.x*uTrm.x+z*uTrm.y+z0);}
vec3 ropP(vec3 p,vec2 a){float k=floor(a.y*.5),w=a.y-2.*k;if(k<3.5)return trmP(p,a);vec3 F=aCl.xyz;if(k>5.5){vec3 C=mix(aCt.xyz,vec3(F.x*uLee,F.yz),.12+.88*uJib);return p+w*(C-F);}vec3 C=mix(trR(aCt.xyz,aCt.w),trR(F,aCl.w),mix(.03,1.,uSet));if(k>4.5)return trR(p,a.x)+w*(C-trR(F,a.x));return p+w*(C-F);}
`;
const SAILV=/*glsl*/`
${MASTV}
attribute vec3 c0,c1,c2,c3;attribute vec4 aM;attribute vec2 aDim;uniform float uSet,uT,uGust,uBroke,uDraw,uYaw,uGz,uJib,uHst;uniform vec3 uWL;uniform mat4 uFore;
${TRIMV}${SAILG}vec3 C0,C1,C2,C3;float pz_=0.;
void trmC(){C0=c0;C1=c1;C2=c2;C3=c3;if(aM.x<.5&&aM.w>15.5){vec2 a=vec2(floor(aM.w/16.)*.05-10.,3.);pz_=a.x;C0=trmP(c0,a);C1=trmP(c1,a);C2=trmP(c2,a);C3=trmP(c3,a);}else if(aM.x<.5){vec3 m=(c0+c1)*.5;vec2 a=vec2(m.z-m.x*6.6166,3.);pz_=a.x;C0=trmP(c0,a);C1=trmP(c1,a);m=(c2+c3)*.5;a.x=m.z-m.x*6.6166;C2=trmP(c2,a);C3=trmP(c3,a);}else if(aM.x<1.5)C2=trmP(c2,vec2(0.,7.));else if(aM.x<2.5){vec2 a=vec2(uGz,5.);C0=trmP(c0,a);C1=trmP(c1,a);C2=trmP(c2,a);C3=trmP(c3,a);}}
vec3 bil(float u,float v){return mix(mix(C0,C1,u),mix(C3,C2,u),v);}
float gone(){return aMs.x<4.5?0.:min(1.,aMs.x>9.5?uPart.y:uPart.x);}
vec3 sailP(float u,float v){float s=uSet,ty=aM.x,ph=aM.z,dn=ty>.5&&ty<1.5?0.:gone(),dw=uDraw*(1.-dn),lf=(1.-dw)*(1.-.6*dn),bd=mix(.07,1.,dw*dw*(3.-2.*dw));vec3 p;trmC();if(ty<.5&&mod(aM.w,4.)>1.5)s*=1.-smoothstep(.05,.8,uBroke);
 if(ty<.5){float s2=mix(.03,1.,s),q=1.-(2.*u-1.)*(2.*u-1.);vec3 F=vec3(sin(uYaw),0.,cos(uYaw));float gore=(1.-s)*s*4.;p=bil(u,v*s2);
  float b=pow(max(sin(3.14159*min(v*.74+.05,1.)),0.),.72);float fl=sin(uT*2.1+ph+v*3.)*.05+sin(uT*4.7+u*7.+ph)*.025*v+lf*(sin(uT*8.3+ph*3.+v*6.-u*4.)*.17+sin(uT*13.1+u*11.+v*3.)*.07)*(.35+.65*v);p.y-=lf*s*aDim.y*.035*q*sin(3.14159*v);
  float D=aM.y*pow(q,.62)*b*s*(.86*uGust*bd+fl);p.y+=aDim.y*((.085+.03*uDraw)*q*v*v*v*s+gore*.08*sin(u*18.85)*sin(u*18.85)*v);D+=gore*.17*(1.+sin(u*18.85+1.57))*v;p+=F*grd(p,D,pz_,aDim.x*.036,2.*u-1.,v*s2,C0.y);
  float r=(1.-s)*(.17+.05*sin(u*37.+ph)+.03*sin(u*83.));float a=v*6.2832*1.02-1.2;p+=(F*(cos(a)+.92)+vec3(0,1,0)*(sin(a)+.1))*r;return p;}
 if(ty<1.5){s=uJib;p=C3+(bil(u,v)-C3)*(.12+.88*s);float b=4.*u*(1.-u)*sin(3.14159*min(v*.9,1.))*s*(aM.y*uGust*bd+lf*.45*sin(uT*9.1+ph+u*5.+v*3.));p+=normalize(vec3(1.,0.,-.35))*vec3(b*uLee,0.,b*abs(uLee));p+=vec3(cos(u*6.28)*.11,sin(u*6.28)*.08,0.)*(1.-s);return p;}
 if(ty<2.5){float w=max(s,.05);p=bil(u*w,v);float b=4.*u*(1.-u)*sin(3.14159*(v*.8+.1))*s*(aM.y*uGust*bd+lf*.5*sin(uT*7.7+ph+u*5.+v*2.));p+=vec3(uLee,0.,.1*abs(uLee))*b;p+=vec3(cos(u*6.28),0.,sin(u*6.28)-1.)*.12*(1.-s);return p;}
 float fl=aM.w,pen=step(4.,mod(fl,8.));float vv=mix(v,.5,pen*u*.92);p=mix(c0,c3,vv);float L=aM.y;if(mod(floor(fl+.5),2.)>.5){p=mix(p,c0+(c3-c0)*(1.25+.1*vv),uHst);L*=1.-.93*uHst;}if(fl>11.5){float f=aMs.x>9.5?uFel.y:uFel.x;if(abs(f)>.5){if(f*p.x>0.)p=mix(p,mstG(p,0.),.29);else L*=1.-dn;}}else p=mstG(p,0.);if(dn>0.&&(aMs.x>9.5?uPart.y:uPart.x)>1.95)L=0.;vec3 D=normalize(uWL+vec3(0.,-.10-.12*u,0.)),N=normalize(cross(vec3(0,1,0),D));
 p+=D*u*L;p+=N*(sin(u*L*2.6-uT*7.5+ph)*.13+sin(u*L*5.1-uT*11.+v*2.)*.04)*u*min(L,2.4)*.62;p.y+=sin(u*L*2.2-uT*6.+1.)*.05*u*L*.4;return p;}
/** where a point of cloth goes when its mast does. Jibs come down on the bowsprit instead */
vec3 mstS(vec3 p){if(aM.x>2.5||aM.x<.5||aM.x>1.5){if(aM.x<2.5)p=mstG(p,step(1.5,aM.x));if(uBroke>0.&&mod(aM.w,4.)>1.5)p=(uFore*vec4(p,1.)).xyz;}return p;}
`;
/** ship_parts.js hooks: two-tone paint (uBd = mode,y0,y1,line), boot topping, copper sheathing */
const PAINTF=/*glsl*/`uniform vec3 cP2,cBt;uniform vec4 uBd;uniform float uBt,uCu;float cuM;
vec3 pnt(vec3 t){float z=vLP.z,y=vLP.y-.00135*(z+1.5)*(z+1.5)*(z>0.?1.15:1.),m=uBd.x;if(m>.5){float lo=uBd.y,hi=uBd.z,k;if(m>2.5&&m<3.5)lo+=.20*sin(z*1.9)+.10*sin(z*4.3+1.);
 k=smoothstep(-.012,.012,y-lo)*smoothstep(.012,-.012,y-hi);if(m>3.5&&m<4.5)k*=step(.5,fract(z*.77+floor((y-lo)/(hi-lo)*2.)*.5));if(m>4.5)k*=smoothstep(-.02,.02,abs(fract(z*.42+y*.42)-.5)-.25);
 float e=min(abs(y-lo),abs(y-hi));t=mix(t,cP2,k);t=mix(t,cG,smoothstep(.035,.022,e)*uBd.w);}return mix(t,cBt,uBt*smoothstep(.02,-.02,vLP.y-.92));}
void copper(inout vec3 c){float k=uCu*step(vLP.y,1.13);if(k<.01)return;float r=floor(vLP.y/.34+20.);vec2 q=vec2(vLP.z/.92+.5*mod(r,2.),vLP.y/.34),f=fract(q);float id=hh(vec2(floor(q.x)+40.,r)),e=min(min(f.x,1.-f.x)*.92,min(f.y,1.-f.y)*.34),n=hn(vLP.zy*4.),v=smoothstep(.56,.92,hn(vLP.zy*vec2(1.3,2.7)+3.)*.65+n*.35+.16*smoothstep(.7,.1,vLP.y));
 vec3 p=mix(vec3(.62,.27,.13),vec3(.42,.17,.09),id)*(.75+.5*n);p=mix(p,vec3(.16,.42,.35)*(.7+.6*n),v*.8);p*=mix(.35,1.,smoothstep(.0,.02,e));float nl=smoothstep(.013,.008,length(vec2((fract(f.x*8.)-.5)*.115,min(f.y,1.-f.y)*.34-.03)));p*=1.-.4*nl;c=mix(c,p,k);cuM=k*(1.-v*.7);}`;
/** the light the ship's own lanterns throw on her: no real lights, just eight points with a short reach */
const POOLF=/*glsl*/`if(uNt>.02){float g=0.;vec3 nn=normalize(cross(dFdx(vLP),dFdy(vLP)));for(int i=0;i<8;i++){vec3 q=uLan[i].xyz-vLP;float d2=dot(q,q);if(d2<49.)g+=uLan[i].w*(.25+.75*max(0.,abs(dot(nn,q))/sqrt(d2)))/(.5+d2)*(1.-d2/49.)*(.88+.12*sin(uT*8.3+uLan[i].z*2.));}totalEmissiveRadiance+=diffuseColor.rgb*uLmC*uNt*g*3.2;}`;
/** sail dressings: uSp = pattern,count ; uSq 1 reef bands .. 3 leather corners and bolt rope */
const SAILF=/*glsl*/`uniform vec3 cS2,uGlow;uniform vec4 uSp;uniform float uSq;uniform sampler2D uEmbF;
vec3 sPat(vec3 c){float m=uSp.x,k=0.;if(m<.5)return c;vec2 q=vSu;if(m<1.5)k=smoothstep(-.02,.02,abs(fract(q.x*uSp.y)-.5)-.25);else if(m<2.5)k=smoothstep(-.02,.02,abs(fract(q.y*uSp.y)-.5)-.25);else if(m<3.5)k=step(.5,q.x);else if(m<4.5)k=smoothstep(-.03,.03,abs(fract((abs(q.x-.5)*1.3-q.y)*uSp.y)-.5)-.25);
 else if(m<5.5){vec2 g=q*vec2(7.,5.)+vS.z*3.;k=step(.70,th(floor(g)))*step(.06,min(fract(g.x),1.-fract(g.x)))*step(.06,min(fract(g.y),1.-fract(g.y)));}else k=smoothstep(.35,1.,q.y+(tn2(q*vec2(6.,3.)+vS.z)-.5)*.35);return mix(c,cS2,k);}
void sDress(inout vec3 c){if(uSq<.5||vS.x>2.5)return;vec2 q=vSu;float w=0.;if(vS.x<.5){for(int i=0;i<2;i++){float y=q.y-.13-.13*float(i);c*=1.-.38*smoothstep(.018,.014,abs(y))+.55*smoothstep(.013,.010,abs(y));float x=abs(fract(q.x*13.)-.5);c=mix(c,c*1.9+vec3(.03,.024,.015),smoothstep(.05,.03,x)*step(-.002,y)*step(y,.07)*.8);}}
 if(uSq>2.5){vec2 a=min(q,1.-q);w=smoothstep(.17,.165,a.x*1.25+a.y);float st=step(.5,fract((a.x*1.25-a.y)*26.))*smoothstep(.012,.004,abs(a.x*1.25+a.y-.155));c=mix(c,mix(vec3(.15,.08,.045),vec3(.36,.25,.14),st),w);float b=smoothstep(.016,.012,min(a.x*1.2,a.y));c=mix(c,vec3(.26,.18,.10)*(.75+.25*sin((q.x+q.y)*420.)),b);}}
${WEARF}`;
/** normal maps must not catch the sun on the side of a plank that faces away from it (it looked like daylight between the boards) */
export const noLeak=f=>f.replace('#include <lights_physical_pars_fragment>','vec3 gFN;\n'+THREE.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );','float dotNL = saturate( dot( geometryNormal, directLight.direction ) )*smoothstep(0.,.10,dot(gFN,directLight.direction));')).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\ngFN=normal;');
function shipMats(tx,u){const std=(o)=>new THREE.MeshStandardMaterial({shadowSide:THREE.BackSide,...o}),DS={side:THREE.DoubleSide},m={};
  m.hull=std({...DS,...tx.hull.opts,vertexColors:true,envMapIntensity:.8});
  m.hull.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vLP;uniform vec2 uRud;\n'+MASTV.slice(MASTV.indexOf('vec3 rudV'),MASTV.indexOf('/** gf 1'))).replace('#include <begin_vertex>','#include <begin_vertex>\nvLP=position;if(position.z<-14.4&&abs(position.x)<.1)transformed=rudV(position);');
    s.fragmentShader=noLeak(s.fragmentShader).replace('#include <common>',`#include <common>
varying vec3 vLP;uniform vec3 cP,cW,cT,cG,uLmC;uniform vec4 uHole[8],uLan[8];uniform float uDmg,uNt,uT;float hN;
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float hn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
${PAINTF}`)
    .replace('#include <color_fragment>',`{float id=vColor.g;vec3 t=id<.12?cP:id<.37?cW:id<.62?cT:id<.87?cG:vec3(.34,.215,.13);if(id<.12)t=pnt(t);float n=hn(vLP.zy*vec2(.35,1.1)),n2=hn(vLP.zy*vec2(1.7,.5)+9.);
 if(id>.62&&id<.87)diffuseColor.rgb=mix(vec3(.55),vec3(1.),dot(diffuseColor.rgb,vec3(.33)));diffuseColor.rgb*=t*vColor.r*(.84+.32*vColor.b)*(.78+.42*n);
 float wl=vLP.y+(n2-.5)*.20;float wet=1.-smoothstep(.16,.40,wl);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.46,.44),wet);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.085,.05),(1.-smoothstep(-.10,.17,wl))*.7);
 float st=smoothstep(.55,.9,hn(vec2(vLP.z*3.1,vLP.y*.22)))*.35;diffuseColor.rgb*=1.-st*step(id,.4);if(id<.62&&vLP.z<16.6){/* rust from the bolts, salt above the waterline, scars down to raw oak */float ru=smoothstep(.66,.90,hn(vec2(vLP.z*5.3,vLP.y*.55+3.)))*smoothstep(.45,.75,hn(vLP.zy*.8+5.));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.05,.55,.34)+vec3(.022,.006,0.),ru*.6);float sa=smoothstep(.62,.80,hn(vec2(vLP.z*1.3,vLP.y*4.2))*.6+n2*.4)*smoothstep(.72,.26,vLP.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.47,.43)*(.6+.5*n),sa*.26);float sc=smoothstep(.955,.975,hn(vec2(vLP.z*1.1+vLP.y*3.7,vLP.y*9.-vLP.z*.6)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.27,.16),sc*.65);}
 cuM=0.;if(uCu>.01)copper(diffuseColor.rgb);hN=0.;for(int i=0;i<8;i++){vec4 h=uHole[i];if(h.w>uDmg||sign(vLP.x)!=sign(h.x))continue;vec2 d=(vLP.zy-h.yz)*vec2(.8,1.25);float a=atan(d.y,d.x),r=length(d)+(hn(vec2(a*3.,h.y))-.5)*.32;hN=max(hN,1.-smoothstep(.30,.42,r));diffuseColor.rgb*=1.-.55*(1.-smoothstep(.4,.95,r));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.44,.26),smoothstep(.5,.44,r)*smoothstep(.36,.42,r)*.8);}
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004),hN);}`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 roughnessFactor=mix(roughnessFactor,.28,(1.-smoothstep(.16,.40,vLP.y))*.8);if(vColor.g>.62&&vColor.g<.87)roughnessFactor=.38;roughnessFactor=mix(max(roughnessFactor,cuM*.5),1.,hN);`).replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nif(vColor.g>.62&&vColor.g<.87)metalnessFactor=.55;metalnessFactor=max(metalnessFactor,cuM*.6);').replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
${POOLF}`)};
  const trimS=s=>{s.fragmentShader=noLeak(s.fragmentShader);for(const k of['uTrm','uLee','uMst','uFel','uPart','uRud','uCap'])s.uniforms[k]=u[k];s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aPv;'+TRIMV+MASTV)},trimV=s=>{trimS(s);s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n{float k=floor(aPv.y*.5);if(aPv.y>.01&&k<2.5){vec2 q=k>1.5?uTrm.zw:uTrm.xy;objectNormal=vec3(objectNormal.x*q.y+objectNormal.z*q.x,objectNormal.y,-objectNormal.x*q.x+objectNormal.z*q.y);}objectNormal=mstN(objectNormal);}').replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=mstG(trmP(transformed,aPv),step(3.5,aPv.y)*step(aPv.y,5.5));')};
  m.trimD=new THREE.MeshDepthMaterial();m.trimD.onBeforeCompile=s=>{trimS(s);s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=mstG(trmP(transformed,aPv),step(3.5,aPv.y)*step(aPv.y,5.5));')};
  m.wood=std({...DS,...tx.wood.opts,vertexColors:true,envMapIntensity:.75});m.detail=m.wood;m.deck=std({...DS,...tx.deck.opts,vertexColors:true,envMapIntensity:.7});m.iron=std({...tx.iron.opts,normalScale:new THREE.Vector2(.22,.22),vertexColors:true,metalness:.72,envMapIntensity:1.1});m.ironD=m.iron;m.wood.onBeforeCompile=m.iron.onBeforeCompile=trimV;
  m.glass=std({color:0x22333a,vertexColors:true,roughness:.12,metalness:.1,emissive:0xffa14a,emissiveIntensity:0,envMapIntensity:1.6});m.glass.onBeforeCompile=s=>{s.uniforms.uT=u.uT;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vGU;varying vec3 vGP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGU=uv;vGP=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vGU;varying vec3 vGP;uniform float uT;float gLd,gH;float gh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}')
     .replace('#include <color_fragment>','#include <color_fragment>\n{vec2 w=vGU*vec2(3.,5.),g=vec2(w.x+w.y*.5,w.x-w.y*.5)+.25,f=abs(fract(g)-.5),fw=fwidth(g);float aw=max(fw.x,fw.y);gLd=(1.-smoothstep(.055,.065+aw*1.5,min(.5-f.x,.5-f.y)))*(1.-smoothstep(.25,.6,aw));gH=gh(floor(g)+floor(vGP.xz*.7));diffuseColor.rgb*=mix(.6,1.5,gH);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02),gLd);}').replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.10+.12*gH,.7,gLd);').replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=(1.-gLd*.93)*(.55+.75*gH)*(.90+.10*sin(uT*7.1+vGP.x*2.+vGP.z)+.06*sin(uT*12.3+vGP.x));')};
  const ropeM=th=>s=>{trimS(s);s.uniforms.uThin=th;s.uniforms.uPx=u.uPx;s.uniforms.uSet=u.uSet;s.uniforms.uJib=u.uJib;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aR;uniform float uPx,uThin;').replace('vec3 mstP(',ROPV+'vec3 mstP(').replace('#include <begin_vertex>','vec3 transformed=mstG(ropP(position-normal*aR,aPv),step(3.5,aPv.y)*step(aPv.y,5.5));{vec4 q=modelViewMatrix*vec4(transformed,1.);transformed+=normal*max(aR,-q.z*uPx)*(1.-gCut)*uThin;}')};
  m.rope=std({map:tx.rope.map,vertexColors:true,roughness:.92,envMapIntensity:.5});const ropeV=ropeM({value:1});m.rope.onBeforeCompile=ropeV;m.thF={value:1};m.thB={value:0};m.ropeF=m.rope.clone();m.ropeF.onBeforeCompile=ropeM(m.thF);m.ropeB=m.rope.clone();m.ropeB.onBeforeCompile=ropeM(m.thB);m.ropeD=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});m.ropeD.onBeforeCompile=ropeV;
  m.name=std({map:tx.name,roughness:.5,metalness:.2});
  const sv=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+SAILV+'varying vec4 vS;varying vec2 vSu,vWd;varying float vAs;')};
  m.sail=std({...tx.cloth.opts,normalMap:tx.folds.normalMap,normalScale:new THREE.Vector2(.75,.75),side:THREE.DoubleSide,envMapIntensity:.65,roughness:1});
  m.sail.onBeforeCompile=s=>{sv(s);s.vertexShader=s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=uv*aDim*.21+aM.z;vRoughnessMapUv=vMapUv;vNormalMapUv=uv;vS=aM;vSu=uv;vWd=aDim;vAs=1.18*aDim.x/aDim.y*.92;')
     .replace('#include <beginnormal_vertex>','float eu=uv.x>.5?-.02:.02,ev=uv.y>.5?-.02:.02;vec3 sp=sailP(uv.x,uv.y),sa=sailP(uv.x+eu,uv.y)-sp,sb=sailP(uv.x,uv.y+ev)-sp;if(dot(sa,sa)<1e-7)sa=(c2-c3)*sign(eu);vec3 objectNormal=normalize(cross(sa,sb)*sign(eu*ev)+vec3(0,1e-6,0));if(aM.x<.5)objectNormal=mstN(objectNormal);')
     .replace('#include <begin_vertex>','vec3 transformed=mstS(sp);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vS;varying vec2 vSu;varying float vAs;uniform vec3 cS,cE,cF,cFE,cPen,uSunL;uniform float uFM,uEA,uTear,uStrike,uSunA;uniform sampler2D uEmb;float th(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float tn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x),f.y);}'+SAILF)
     .replace('#include <color_fragment>',`{bool flg=vS.x>2.5;float em=mod(floor(vS.w+.5),2.);vec3 c=flg?cS:sPat(cS);if(flg)c=mod(vS.w,8.)>3.5?cPen:mix(cF,vec3(.85),uStrike);
 float lum=dot(diffuseColor.rgb,vec3(.333));diffuseColor.rgb=c*mix(1.,lum*1.55,flg?.45:.95);sDress(diffuseColor.rgb);
 if(flg&&em>.5&&uFM>.5){float k=uFM>1.5?max(step(abs(vSu.x-.36),.055),step(abs(vSu.y-.5),.085)):step(.5,abs(fract(vSu.y*2.+.25)-.5)*2.);diffuseColor.rgb=mix(diffuseColor.rgb,cFE*(.6+.55*lum),k*(1.-uStrike));}
 if(flg&&uWr.y>.01){float n=tn2(vec2(vSu.y*7.+vS.z,vS.z))*.6+tn2(vec2(vSu.y*21.,vS.z*2.))*.4;if(vSu.x>1.-uWr.y*.75*n*n)discard;}
 if(flg&&em>.5&&uFM>.5);else if(em>.5){vec2 q=flg?vec2((vSu.x-.5)*1.45+.5,.5-(vSu.y-.5)*1.02):vec2(.5+(vSu.x-.5)*vAs,.5-(vSu.y-.54)*1.18);if(!flg&&!gl_FrontFacing)q.x=q.x;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float a=min(1.,(flg?texture2D(uEmbF,q).a:texture2D(uEmb,q).a)*(flg?1.-uStrike:uEA*(.55+.6*lum)));diffuseColor.rgb=mix(diffuseColor.rgb,(flg?cFE:cE)*(.6+.55*lum),a);}}
 if(!flg){if(!sWear(diffuseColor.rgb,vSu,vS.z))discard;float hem=smoothstep(.0,.012,min(min(vSu.x,1.-vSu.x),min(vSu.y,1.-vSu.y)));diffuseColor.rgb*=mix(.6,1.,hem);float t=tn2(vSu*vec2(7.,5.)+vS.z*9.)*.65+tn2(vSu*vec2(19.,13.)+vS.z)*.35;float e=1.02-uTear*.52+.1*smoothstep(.3,0.,vSu.y);if(t>e)discard;diffuseColor.rgb*=mix(1.,.35,smoothstep(e-.05,e,t)*step(.01,uTear));}}`)
     .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 {vec3 gN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));float b=max(0.,-dot(gN,uSunL)*sign(dot(gN,vec3(0,0,1))));totalEmissiveRadiance+=diffuseColor.rgb*uSunA*b*.42+uGlow*diffuseColor.rgb*2.6*(.3+.7*vSu.y);}`)};
  m.sailD=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});m.sailD.onBeforeCompile=s=>{sv(s);s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=mstS(sailP(uv.x,uv.y));')};
  return m}
/* ================= ship ================= */
let specD=0;const spec=()=>{if(specD)return;specD=1;Object.assign(SPEC.galleon,{guns:SLOTS.slice(),m:[MM,FM].map(m=>[m.z,m.truck,m.hw.slice(),{ys:m.ys.slice(),foot:m.foot.slice(),top:m.top,xt:m.xt}])})};
/** who may stand where: [x,y,z,facing] */
const HWZ=z=>half(MAIN+.4,z)-.2,ST=(x,y,z,rot,act)=>({x,y,z,rot,...(act?{act}:{})});
const _m1=new THREE.Matrix4(),_v=new THREE.Vector3(),_q1=new THREE.Quaternion();
/** cls: sloop brig galleon merchantman frigate manowar skeleton. Without one you get the player's galleon in that style's colours */
export function makeShip(renderer,{style='player',cls,cannons=2,name}={}){if(cls&&cls!=='galleon')return makeClassShip(renderer,{style,cls,cannons,name});
  spec();const tx=textures(renderer),geo=GEO||buildGeo(),st=STY[style]||STY.player,isP=style==='player',C=h=>({value:new THREE.Color(h)});
  const holes=[[1,3,1.6],[-1,-2,1.9],[1,-6.5,2.2],[-1,8,1.8],[1,9.6,2.4],[-1,-9,1.5],[1,.2,3.1],[-1,4,2.9]].map((h,i)=>new THREE.Vector4(h[0],h[1],h[2],.16+i*.095));
  const u={cP:C(st.plank),cW:C(st.wale),cT:C(st.trim),cG:C(st.gold),cS:C(st.sail),cE:C(st.emb),cF:C(st.flag),cFE:C(st.flagE),cPen:C(st.pen),uEA:{value:st.embA},uEmb:{value:tx.emb},uHole:{value:holes},uDmg:{value:0},uTear:{value:0},uStrike:{value:0},
    uMst:{value:[0,1,2,3].map(()=>new THREE.Matrix4())},uFel:{value:new THREE.Vector2()},uPart:{value:new THREE.Vector2()},uRud:{value:new THREE.Vector2(0,1)},uFore:{value:new THREE.Matrix4()},uJib:{value:0},uHst:{value:0},uCap:{value:0},uSet:{value:0},uTrm:{value:new THREE.Vector4(0,1,0,1)},uLee:{value:1},uYaw:{value:BR},uDraw:{value:1},uT:{value:0},uGust:{value:1},uBroke:{value:0},uWL:{value:new THREE.Vector3(0,0,1)},uSunL:{value:new THREE.Vector3(0,1,0)},uSunA:{value:1},uFM:{value:style==='navy'?2:style==='merchant'?1:0},uPx:{value:.0006},
    cP2:C(st.plank),cBt:C(0x2a1512),uBd:{value:new THREE.Vector4()},uBt:{value:0},uCu:{value:0},cS2:C(st.sail),uSp:{value:new THREE.Vector4()},uSq:{value:0},uEmbF:{value:tx.emb},uGz:{value:-2.85},uNt:{value:0},uLmC:C(0xffa14a),uLan:{value:LANT.map((a,i)=>new THREE.Vector4(a[0],a[1],a[2],i>5?1.05:.6))},uGlow:{value:new THREE.Color(0)},uWr:{value:new THREE.Vector4(.6,style==='hunter'?.6:0,style==='hunter'?.6:0,0)}};
  const mats=shipMats(tx,u),group=new THREE.Group(),near=[];
  const mesh=(g,m,o={})=>{const q=new THREE.Mesh(g,m);q.castShadow=o.cast??true;q.receiveShadow=o.recv??true;(o.to||group).add(q);return q};
  for(const k in geo.stat){const q=mesh(geo.stat[k],mats[k],{cast:k!=='glass'&&k!=='deck'});if(k==='detail'||k==='ironD')near.push(q)}
  const rope=mesh(geo.rope,mats.rope);const fore=new THREE.Group(),fp=new THREE.Vector3(0,FM.top+2.15,FM.z+.4);fore.position.copy(fp);group.add(fore);const fi=new THREE.Group();fi.position.copy(fp).negate();fore.add(fi);
  for(const k in geo.fore)mesh(geo.fore[k],mats[k],{to:fi});const ropeF=mesh(geo.ropeF,mats.ropeF),ropeB=mesh(geo.ropeB,mats.ropeB),spl=mesh(geo.splint,mats.wood);ropeB.visible=spl.visible=false;
  for(const q of[...group.children,...fi.children])if(q.isMesh&&(q.material===mats.wood||q.material===mats.iron||q.material===mats.rope)&&q.geometry.attributes.aPv)q.customDepthMaterial=q.material===mats.rope?mats.ropeD:mats.trimD;
  ropeF.customDepthMaterial=ropeB.customDepthMaterial=mats.ropeD;
  const sail=mesh(geo.sail,mats.sail);sail.customDepthMaterial=mats.sailD;if(isP)mesh(geo.name,mats.name,{cast:false});
  // wheel
  const wheelG=new THREE.Group(),pivot=new THREE.Group();wheelG.position.set(0,5.9,-9.66);wheelG.add(pivot);group.add(wheelG);for(const k in geo.wheel)mesh(geo.wheel[k],mats[k],{to:pivot});
  const HP=PI/4,md=(a,b)=>((a%b)+b)%b;const grip=(out,a)=>out.set(Math.cos(a)*.7,5.9+Math.sin(a)*.7,-9.7);
  const wheel={group:wheelG,pivot,pos:[0,QD,-10.28],gripL:(o,s=0)=>grip(o,md(s,HP)-.12),gripR:(o,s=0)=>grip(o,PI-md(-s,HP)+.12)};
  // guns: plain objects drive instanced meshes, so a full broadside costs 4 draw calls
  let S=null;const N=(SLOTS.length+LOWS.length)*2,NS=8,iB=new THREE.InstancedMesh(geo.barrel,mats.iron,N),iW=new THREE.InstancedMesh(geo.carW,mats.wood,N),iI=new THREE.InstancedMesh(geo.carI,mats.iron,N);
  const lidM=new THREE.MeshStandardMaterial({...tx.wood.opts,vertexColors:true,color:new THREE.Color(isP?0x7a2a20:st.wale)}),iL=new THREE.InstancedMesh(geo.lid,lidM,N),plain=new THREE.MeshStandardMaterial({...tx.iron.opts,vertexColors:true,metalness:.72,envMapIntensity:1.1}),plainW=new THREE.MeshStandardMaterial({...tx.wood.opts,vertexColors:true,envMapIntensity:.75}),iV=new THREE.InstancedMesh(geo.swivel,plain,NS);for(const i of[iB,iW,iI,iL,iV]){i.castShadow=i.receiveShadow=true;i.frustumCulled=false;group.add(i)}
  const guns=[],mzl={v:1.25,r:.172};let dirty=true;const ease=(v,to,dt,k,mx)=>v+clamp((to-v)*(1-Math.exp(-k*dt)),-mx*dt,mx*dt);
  /* the carriage slews about the middle of its own port, so the barrel always runs out through the centre of it whatever way it points */
  [...SLOTS,...LOWS].forEach((z,k)=>{const low=k>=SLOTS.length,by=low?GUN.ly:GUN.y,wx=gunX(z,by),D=GUN.D+Math.abs(half(by,z+.4)-half(by,z-.4))/.8*.55+(low?.05:0),YM=low?.34:GUN.yaw;for(const s of[1,-1]){const g=new THREE.Group(),turn=new THREE.Group(),barrel=new THREE.Group(),i=guns.length;g.position.set(s*wx,by-.735*GUN.s,z);g.rotation.y=s*PI/2;g.add(turn);barrel.position.set(0,.735*GUN.s,0);barrel.scale.setScalar(GUN.s);turn.add(barrel);turn.position.z=-D;
    const near=low?SLOTS.reduce((a,b)=>Math.abs(b-z)<Math.abs(a-z)?b:a):z;const T=new Tackle((guns.length>>1)<cannons);let y=0,p=0,idle=0;const put=()=>{g.rotation.y=s*PI/2+y;turn.position.z=-D-Math.max(T.rk*(low?.3:GUN.rec),(1-sstep(0,1,T.run))*(low?.8:.72));barrel.rotation.x=-p;dirty=true};
    put();const c={group:g,side:s,z,barrel,i,low,T,tick(dt){if(T.step(dt))put()},crewSpot:[s*(gunX(near)-2.68),MAIN+.015,near],
      /** point it: a direction in the ship's own axes (or yaw, pitch as numbers) and dt. It can only turn as far as its port allows; the ball itself flies where you aim */
      aim(d,dt=.016){idle=0;let a,b;if(typeof d==='number'){a=d;b=dt;dt=.016}else{a=-s*Math.atan2(d.z,Math.max(.05,d.x*s));b=Math.asin(clamp(d.y/(d.length?.()||1),-1,1))}y=ease(y,clamp(a,-YM,YM),dt,8,1.4);const h=(low?GUN.lhh:GUN.hh)-mzl.r*GUN.s-.02,m=(D+.2)*1.12;p=ease(p,clamp(b,-Math.max(0,Math.min(GUN.pit,h/m)),Math.max(0,Math.min(GUN.pit,h/m))),dt,7,.5);put()},
      rest(dt){if((idle+=dt)<2||!y&&!p)return;y=Math.abs(y)<.002?0:ease(y,0,dt,3,.5);p=Math.abs(p)<.002?0:ease(p,0,dt,3,.3);put()},get yaw(){return y},get pitch(){return p},
      /** 0 run out .. 1 thrown right back on its tackles */
      recoil(t){T.go=sat(t)},
      muzzle(p,d){g.updateMatrix();turn.updateMatrix();barrel.updateMatrix();_m1.copy(g.matrix).multiply(turn.matrix).multiply(barrel.matrix);p.set(0,0,mzl.v).applyMatrix4(_m1);d.set(0,0,1).transformDirection(_m1);return p}};guns.push(c)}});
  // swivels on the rails and the mortar on the forecastle
  const deckGuns=[],swZ=[-10.6,-13.6,-9.3,11.4],mortG=new THREE.Group();mortG.position.set(0,FC,11.28);group.add(mortG);let nSw=2;const mkSw=(z,s,i)=>{const X=half(railY(z),z)-.12,Y=railY(z)+.39,g=new THREE.Object3D(),y0=z<ZQ?QD:FC;g.position.set(s*X,Y,z);g.rotation.order='YXZ';const T=new Tackle(true);let y=0,p=.06;const put=()=>{g.rotation.set(-p-T.rk*.05,s*PI/2+y,0);g.position.set(s*(X-T.rk*.09*Math.cos(y)),Y,z);dirty=true};put();
    return{tick(dt){if(T.step(dt))put()},kind:'swivel',side:s,z,i,group:g,crewSpot:[s*(X-1.02),y0+.015,z],aim(d,dt=.016){y=ease(y,clamp(-s*Math.atan2(d.z,Math.max(.02,d.x*s)),-1.15,1.15),dt,8,2.4);p=ease(p,clamp(Math.asin(clamp(d.y/(d.length()||1),-1,1)),-.42,.5),dt,8,1.6);put()},recoil(t){T.go=sat(t)},muzzle(o,d){g.updateMatrix();o.set(0,0,.6).applyMatrix4(g.matrix);d.set(0,0,1).transformDirection(g.matrix);return o}}};
  const swv=swZ.flatMap(z=>[1,-1].map(s=>[z,s])).map(([z,s],i)=>mkSw(z,s,i));
  const mortT=new Tackle(true),mort={kind:'mortar',side:0,tick(dt){if(mortT.step(dt))mortG.position.y=FC-.05*mortT.rk},group:mortG,crewSpot:[1.12,FC+.015,10.7],el:.95,k:0,aim(d,dt=.016){const a=Math.atan2(d.x,d.z);let e=((a-mortG.rotation.y+PI)%(2*PI)+2*PI)%(2*PI)-PI;mortG.rotation.y+=clamp(e*(1-Math.exp(-4*dt)),-.9*dt,.9*dt)},recoil(t){mortT.go=sat(t)},muzzle(o,d){const a=mortG.rotation.y;d.set(Math.sin(a)*Math.cos(mort.el),Math.sin(mort.el),Math.cos(a)*Math.cos(mort.el));return o.set(0,FC+.75,11.28).addScaledVector(d,.62)}};
  const setDeckGuns=(perSide,mo)=>{nSw=perSide;deckGuns.length=0;for(const q of swv)if(q.i>>1<perSide)deckGuns.push(q);if(mo)deckGuns.push(mort);dirty=true};setDeckGuns(2,false);
  const zero=new THREE.Matrix4().makeScale(0,0,0),_l=new THREE.Object3D(),_g=new THREE.Matrix4().makeScale(GUN.s,GUN.s,GUN.s);
  const sync=()=>{dirty=false;for(const c of guns){const i=c.i,T=c.T,v=T.on||T.run>0||T.lid>0,k=T.lidk,s=c.side;c.group.updateMatrix();const t=c.group.children[0];t.updateMatrix();c.barrel.updateMatrix();_m1.copy(c.group.matrix).multiply(t.matrix);iB.setMatrixAt(i,v?_l.matrix.copy(_m1).multiply(c.barrel.matrix):zero);if(v&&!c.low)_m1.multiply(_g);iW.setMatrixAt(i,v&&!c.low?_m1:zero);iI.setMatrixAt(i,v&&!c.low?_m1:zero);
      if(c.low){const yt=GUN.ly+GUN.lhh+.05,yb=GUN.ly-GUN.lhh-.05,xt=half(yt,c.z)+.03,xb=half(yb,c.z)+.03;_l.position.set(s*(xt+lerp(.02,.05,k)),yt,c.z);_l.rotation.set(0,s>0?0:PI,lerp(PI-Math.atan2(xb-xt,yt-yb),PI*1.5+.12,k))}
      else{const x=half(2.94,c.z);_l.position.set(s*(x+lerp(.03,.1,sat(k*2))),2.94,c.z);_l.rotation.set(0,s>0?0:PI,lerp(Math.atan2(half(2.94,c.z)-half(3.58,c.z),.64),-2.86,k))}
      _l.scale.set(1,c.low?.98:1.05,1);_l.updateMatrix();iL.setMatrixAt(i,_l.matrix)}
    for(const q of swv){q.group.updateMatrix();iV.setMatrixAt(q.i,q.i>>1<nSw?q.group.matrix:zero)}for(const q of[iB,iW,iI,iL,iV])q.instanceMatrix.needsUpdate=true};
  let nGun=cannons;const setCannons=n=>{nGun=n=clamp(Math.round(n),0,SLOTS.length+LOWS.length);guns.forEach(c=>{const on=c.group.visible=(c.i>>1)<n;c.T.show(on,on?.14*((c.i>>1)%5)+(c.side<0?.07:0):0)});dirty=true;S&&S._solid()};guns.forEach(c=>c.group.visible=(c.i>>1)<cannons);
  // ---- plank, rails, rock
  const PX=half(2.5,GPLK.z)+.05,drop=(p,q)=>p.bend.uLoad.value*q*q;
  const mkPlank=side=>{const bend={uLoad:{value:0},uOut:{value:0}},bendG=m=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,bend);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uLoad,uOut;').replace('#include <begin_vertex>','#include <begin_vertex>\n{float q=max(0.,uOut-transformed.z);transformed.y-=uLoad*q*q;}')};m.customProgramCacheKey=()=>'plk';return m};
    const pW=bendG(new THREE.MeshStandardMaterial({...tx.wood.opts,vertexColors:true,envMapIntensity:.75})),pI=bendG(new THREE.MeshStandardMaterial({...tx.iron.opts,vertexColors:true,metalness:.72})),pG=new THREE.Group();mesh(geo.plW,pW,{to:pG});mesh(geo.plI,pI,{to:pG,cast:false});pG.rotation.y=-side*PI/2;group.add(pG);
    const plank={side,k:0,load:0,_l:0,_v:0,bend,root:[side*PX,GPLK.y,GPLK.z],tip:[side*PX,GPLK.y,GPLK.z],hw:GPLK.hw,out:0,group:pG,
      /** 0 stowed flush in the ship's side .. 1 run out 3.4 m over the water */
      set(k){plank.k=sat(k);const o=plank.out=sstep(0,1,plank.k)*GPLK.len;plank.tip[0]=side*(PX+o);bend.uOut.value=o;pG.position.set(side*(PX+o),GPLK.y,GPLK.z);return plank}};return plank.set(0)};
  const planks=[mkPlank(-1),mkPlank(1)],plank=planks[0];
  const plankAt=(x,z)=>{const p=planks[x<0?0:1],q=Math.abs(x)-PX;if(p.out<.12||q<-.02||q>p.out+.03||Math.abs(z-GPLK.z)>GPLK.hw+.04)return null;return GPLK.y-drop(p,q)};
  const rock={r:0,p:0,vr:0,vp:0},_rq=new THREE.Quaternion(),_re=new THREE.Euler();
  // applied behind group.rotation in updateMatrix, so it never fights whoever poses the ship and everything parented to the deck rides along
  group.updateMatrix=function(){this.matrix.compose(this.position,this.quaternion,this.scale);if(rock.r||rock.p)this.matrix.multiply(_m1.makeRotationFromEuler(_re.set(rock.p,0,rock.r)));this.matrixWorldNeedsUpdate=true};
  // ---- masts: a hinge where they break, then the rail takes the weight, then they slide away
  const MST=[MM,FM].map((m,i)=>({x:0,z:m.z,y0:MAIN,y1:m.truck,r:m.r,down:false,i,pw:i?.44:.56})),fall=[null,null];
  const mastTick=dt=>{for(let i=0;i<2;i++){const f=fall[i];if(!f||f.done)continue;f.step(dt);if(f.snap)f.sk=Math.min(1,(f.sk||0)+dt*2);u.uPart.value.setComponent(i,f.done?2:f.part+(f.sk||0)*.92);f.pose(u.uMst.value[i],u.uMst.value[i+2])}};
  const rig=()=>{u.uFel.value.set(MST[0].down?MST[0].dir:0,MST[1].down?MST[1].dir:0);S.sailPower=MST.reduce((a,m)=>a+(m.down?0:m.pw),0);const ok=o=>!(o.mast==='main'&&MST[0].down||o.mast==='fore'&&MST[1].down);for(const k of['faces','beams','ledges'])climb[k]=cd[k].filter(ok);climb.dirty=true;S._solid()};
  // ---- the working anchor hangs at the port cathead; its cable runs in at the hawse hole
  const anG=new THREE.Group(),A0=V(...AN[1]),HZ=V(half(3.1,14.2)+.02,3.1,14.2),A1=V(A0.x+1.3,-13.5,A0.z+4.5);mesh(geo.anW,plainW,{to:anG,cast:false});mesh(geo.anI,plain,{to:anG});anG.position.copy(A0);anG.rotation.y=-ANR;group.add(anG);
  const CN=14,CS=6,cabG=new THREE.BufferGeometry(),cp=new Float32Array((CN+1)*(CS+1)*3),cn=new Float32Array(cp.length),cu=new Float32Array((CN+1)*(CS+1)*2),ci_=[];for(let i=0;i<=CN;i++)for(let j=0;j<=CS;j++){const k=i*(CS+1)+j;cu[k*2]=j/CS;cu[k*2+1]=i*.5;if(i<CN&&j<CS)ci_.push(k,k+CS+1,k+1,k+1,k+CS+1,k+CS+2)}cabG.setAttribute('position',new THREE.BufferAttribute(cp,3));cabG.setAttribute('normal',new THREE.BufferAttribute(cn,3));cabG.setAttribute('uv',new THREE.BufferAttribute(cu,2));cabG.setIndex(ci_);cabG.boundingSphere=new THREE.Sphere(V(3,-4,16),16);
  const cab=mesh(cabG,new THREE.MeshStandardMaterial({map:tx.rope.map,color:0x9a7f5a,roughness:.92,side:THREE.DoubleSide}),{cast:false}),cat=mesh(new THREE.CylinderGeometry(.022,.022,1,6).translate(0,-.5,0),cab.material,{cast:false});cat.position.set(A0.x-.02,4.62,A0.z);
  const cable=()=>{const r=anG.position,k=S.anchorK,sg=lerp(.34,.05,Math.min(1,k*8)),L=Math.hypot(r.x-HZ.x,r.y-HZ.y,r.z-HZ.z)||1,tx_=(r.x-HZ.x)/L,ty=(r.y-HZ.y)/L,tz_=(r.z-HZ.z)/L,ax=Math.abs(ty)>.8?1:0,ay=1-ax;let sx=ay*tz_,sy=-ax*tz_,sz=ax*ty-ay*tx_;const q=Math.hypot(sx,sy,sz)||1;sx/=q;sy/=q;sz/=q;const ux=ty*sz-tz_*sy,uy=tz_*sx-tx_*sz,uz=tx_*sy-ty*sx;
    for(let i=0,w=0;i<=CN;i++){const t=i/CN,d=-sg*4*t*(1-t),X=lerp(HZ.x,r.x,t),Y=lerp(HZ.y,r.y,t)+d,Z=lerp(HZ.z,r.z,t)-d*.25;for(let j=0;j<=CS;j++,w+=3){const a=j/CS*2*PI,c=Math.cos(a),e=Math.sin(a),nx=sx*c+ux*e,ny=sy*c+uy*e,nz=sz*c+uz*e;cn[w]=nx;cn[w+1]=ny;cn[w+2]=nz;cp[w]=X+nx*.042;cp[w+1]=Y+ny*.042;cp[w+2]=Z+nz*.042}}
    cabG.attributes.position.needsUpdate=cabG.attributes.normal.needsUpdate=true};
  const barsG=mesh(geo.bars,plainW,{});barsG.position.set(0,MAIN+.95,-6.05);barsG.visible=false;let anTo=0,anV=0,capHold=0,barK=0;
  const anchorTick=dt=>{const k=S.anchorK;S.anchorMoving=k!==anTo;S.capstanOn=false;if(S.anchorMoving){if(anTo>k){anV=Math.min(.62,anV+dt*.5);const d=anV*Math.min(1,.1+(1-k)*8)*dt;S.anchorK=1-k-d<.002?1:k+d;S.capstanA+=d*9}else{anV+=dt;const w=sstep(.7,1.9,anV),d=w*Math.min(1,.16+k*7)*dt/8.2;S.anchorK=k-d<.0015?0:k-d;S.capstanOn=w>.1;S.capstanA-=d*7.6;capHold=1.2}
      const q=S.anchorK,e=smooth(0,.05,q);anG.position.set(lerp(A0.x,A1.x,q*q)+.12*e,lerp(A0.y,A1.y,q),lerp(A0.z,A1.z,q*q));cat.scale.y=(4.62-A0.y-.1)*(1-sstep(0,.03,q))+.02;cat.visible=q<.03;anG.visible=true;cable()}
    capHold=Math.max(0,capHold-dt);barK=clamp(barK+(S.anchorMoving&&!anTo||capHold>0?dt:-dt)*2,0,1);barsG.visible=barK>0;S.capBars=barK;const b=.34+.66*sstep(0,1,barK);barsG.scale.set(b,1,b);barsG.rotation.y=S.capstanA;u.uCap.value=S.capstanA};
  // light
  const lights=[];if(isP)for(const p of[[0,7.2,-13.2],[0,5.0,3.6]]){const l=globalThis.__lamp(THREE,0xffc48a,0,24,1.7);l.position.set(...p);group.add(l);lights.push(l)}
  const deck=makeDeck({half,railY,ZQ,ZF,MAIN,QD,FC,GATE,GX,PW:GPLK.hw,HATCH,solids:SOLIDS});let broke=0,foreT=0,foreV=0,sailed=false;const sailS=new Spr(0,5.5,1),tearS=new Spr(0,7,1),strike=new Strike(),rud=new Rudder(),jibs=()=>{u.uJib.value=u.uSet.value*(1-sstep(.02,.5,foreT))*(fall[1]?1-fall[1].part:1)},flg=()=>{u.uStrike.value=strike.w;u.uHst.value=strike.h};const def={...st};
  const rails=[];for(const s of[-1,1])for(let z=-14.4;z<=13.4;z+=1.45){if(Math.abs(z-GATE.z)<1.25)continue;const y=railY(z)+.05;rails.push({x:s*(half(railY(z),z)-.05),y,z,side:s})}
  const cd=shipClimb(),climb=new Climb(cd);climb.nests=[TOPS[0],TOPS[1]].map(t=>({x:t[0],z:t[1],y:t[4],hx:t[2],hz:t[3]}));climb.viewpoints=[{x:0,y:MM.top+.01,z:MM.z+.8,name:'Main top',look:0},{x:0,y:FM.top+.01,z:FM.z+.8,name:'Fore top',look:0},{x:0,y:0,z:0,name:'Bowsprit end',look:0}];{const p=cd.beams.find(b=>b.kind==='jibboom').b;Object.assign(climb.viewpoints[2],{y:p[1]+.12,z:p[2]-.3})}climb.yards=cd.yards;
  // trim: a = yaw of the yards about +Y (BR braced as built); boom and jib clews go to the lee side
  const trim=new Trim(BR),setTr=()=>{const a=trim.a.x,lee=trim.lee,bo=lee*(.12+.45*(1-Math.min(1,Math.abs(a)/BRACE)))-.258*0,r=a-BR,q=-(bo-.258);u.uTrm.value.set(Math.sin(r),Math.cos(r),Math.sin(q),Math.cos(q));u.uLee.value=lee;u.uYaw.value=a;u.uDraw.value=trim.d.x;S.sailTrim=a;
    const c=Math.cos(a),n=Math.sin(a);for(const y of cd.yards){for(const[e,w]of[[y.a,-y.w],[y.b,y.w]]){e[0]=w*c+y.off*n;e[1]=y.y;e[2]=y.pz-w*n+y.off*c}}climb.dirty=true};
  /** highest thing to stand on at ship-local x,z no more than .55 above y: decks, plank, tops, cross-trees, yards, bowsprit, cap rail. null over the water */
  const floorAt=(x,z,y)=>{const Y=y+.55;let h=deck.floor(x,z,y,S);for(let i=0;i<TOPS.length;i++){const t=TOPS[i];if(MST[i&1].down)continue;if(t[4]<=Y&&(h==null||t[4]>h)&&Math.abs(x-t[0])<=t[2]&&Math.abs(z-t[1])<=t[3])h=t[4]}
    {const w=AX.walk.at(x,z);if(w!=null&&w<=Y+.3&&(h==null||w>h))h=w}if(broke&&z>4&&y>14.2)return h;const q=climb.beamAt(x,Y-.02,z,.24,.2);if(q&&q.y<=Y&&(h==null||q.y>h))h=q.y;return h};
  S={bow:AX.walk,plank,/** [starboard, port] */planks,plankAt,rails,climb,floorAt,sailTrim:BR,
    /** brace the yards: radians about +Y, -0.85..0.85. a>0 puts the port (+X) yardarm aft, for wind over the starboard side. Eases over about 0.6 s */
    setTrim(a,now){trim.a.to=braced(a);if(now){trim.a.snap(trim.a.to);trim.snap();setTr()}},/** helm -1..1, + turns her to port. The rudder follows; without it the blade follows the turn itself */setRudder(w){rud.set=w},
    /** 0 luffing and flogging .. 1 drawing full */
    setDraw(k,now){trim.d.to=sat(k);if(now){trim.d.snap(trim.d.to);setTr()}},/** entry ports, 2.1 m wide on both sides */gates:[-1,1].map(s=>({side:s,x:s*GX,y:GATE.y,z:GATE.z,hw:GATE.hw})),
    /** shockwave: angular kick in rad/s (roll about the keel, pitch about the beam); rings down on a damped spring in ~3 s */
    /** masts: {x,z,y0,y1,r,down} main first. hitMast takes a ship-local point; fellMast breaks one over the side dirX (+1 port, -1 starboard) */
    masts:MST,sailPower:1,hitMast(p,rad=.3){for(const m of MST)if(!m.down&&p.y>BRK-.4&&p.y<m.y1&&Math.hypot(p.x,p.z-m.z-(p.y>(m.i?FM:MM).top?.4:0))<rad+m.r)return m.i;return-1},
    fellMast(i,dirX=1){const m=MST[i];if(!m||m.down)return false;const M=i?FM:MM;m.down=true;m.dir=dirX<0?-1:1;fall[i]=new Fall({z:M.z,brk:BRK,cx:half(railY(M.z),M.z)+.05,cy:railY(M.z)+.12+M.r,len:M.truck-BRK,spin:1.42,hb:4.4,wide:M.hw[0]},m.dir,rock,e=>S.onMast?.(i,e));u.uPart.value.setComponent(i,0);rock.vr-=m.dir*.06;rig();S.onMast?.(i,'crack');return true},
    restoreMasts(){for(const m of MST){m.down=false;fall[m.i]=null;u.uMst.value[m.i].identity();u.uMst.value[m.i+2].identity()}u.uPart.value.set(0,0);rig()},
    /** the anchor: falls on its cable when down, eight seconds on the capstan to bring it up. anchorK 0 up .. 1 on the bottom */
    setAnchor(d,now){const to=d?1:0;if(to!==anTo){anTo=to;anV=0}if(now){S.anchorK=to?.999:.001;S.anchorMoving=true;anchorTick(.05);S.anchorK=to}},anchorK:0,anchorMoving:false,capstan:{x:0,y:MAIN+.015,z:-6.05},capstanA:0,capstanOn:false,
    deckGuns,setDeckGuns,maxCannons:SLOTS.length+LOWS.length,
    rock(ir=0,ip=0){rock.vr+=ir;rock.vp+=ip},rockState:rock,group,wheel,sailSpot:[0,MAIN,-3.86],sailYaw:0,cannons:guns,setCannons,lanterns:LANT.map(a=>[...a]),uniforms:u,
    /** 0 furled .. 1 set. Eases there; now=true jumps */
    setSail(x,now){sailS.to=x;if(now||!sailed){sailed=true;sailS.snap(x);u.uSet.value=x;jibs()}},
    setDamage(d){u.uDmg.value=d;tearS.to=sat((d-.3)/.7);broke=d>.75?1:0},
    setStruck(b){strike.set(b,!b);flg()},
    setColors({hull,sail:sl,flag}={}){u.cP.value.set(hull||def.plank);if(hull&&new THREE.Color(hull).getHSL({}).l<.3)u.cP.value.multiplyScalar(1.6);u.cS.value.set(sl||def.sail);u.cF.value.set(flag||def.flag);const L=u.cF.value.getHSL({}).l;u.cFE.value.set(L>.5?0x17130f:0xe9e2d2);u.cE.value.set(sl&&new THREE.Color(sl).r>.35?0x17130f:def.emb||0xb3201f)},
    update(dt,t,{wind,storm=0,night=0,heel=0}={}){u.uT.value=t;if(trim.step(dt))setTr();if(sailS.step(dt))u.uSet.value=clamp(sailS.x,0,1);if(tearS.step(dt))u.uTear.value=tearS.x;if(strike.step(dt))flg();if(rud.step(dt,group.rotation.y))u.uRud.value.set(Math.sin(rud.a),Math.cos(rud.a));u.uGust.value=.92+.08*Math.sin(t*.7)+.05*Math.sin(t*1.9)+storm*.18;
      if(wind){const h=group.rotation.y,s=Math.sin(h),c=Math.cos(h);_v.set(wind.x*c-wind.y*s,0,wind.x*s+wind.y*c);u.uWL.value.lerp(_v.normalize(),Math.min(1,dt*2+.01))}
      if(S.camera){const e=S.camera.matrixWorldInverse;u.uSunL.value.copy(G.uSunDir.value).transformDirection(e);u.uPx.value=Math.tan(S.camera.fov*PI/360)/(S.h||900)*.62;const d=_v.setFromMatrixPosition(S.camera.matrixWorld).distanceTo(group.position);if(!S.noLod)S._pick(MST[0].down||MST[1].down||foreT>0&&d<170?1:d*Math.tan(S.camera.fov*PI/360)/.5543,night,u.uPx.value);for(const q of near)q.visible=d<110;if(!isP&&(d<75)!==S._sh){S._sh=d<75;group.traverse(m=>{if(m.isMesh&&m.material!==mats.glass&&m.material!==mats.deck)m.castShadow=S._sh})}ropeF.castShadow=rope.castShadow=d<60;/* from further off nobody sees the shadow of a single gun on her deck: 100,000 triangles less in the shadow picture */if(isP&&(d<34)!==S._sg){S._sg=d<34;group.traverse(m=>{if(m.isInstancedMesh)m.castShadow=S._sg})}}
      u.uSunA.value=G.uSunCol.value.r*(1-storm*.6);
      u.uNt.value=night*(.93+.07*Math.sin(t*9.1)*Math.sin(t*3.7));mats.glass.emissiveIntensity=night*3.4*(.93+.07*Math.sin(t*9.1)*Math.sin(t*3.7));lights.forEach((l,i)=>l.intensity=night*34*(.92+.08*Math.sin(t*8+i*2)));S._pt?.tick(t,night);
      if(broke!==foreT||foreV){if(broke){const n=Math.max(1,Math.ceil(dt/.017)),h=Math.min(dt,.25)/n;for(let i=0;i<n;i++){foreV+=(.16+2.6*foreT*(1.15-foreT))*h;foreT+=foreV*h;if(foreT>=1){foreT=1;foreV=foreV>.12?-foreV*.16:0}}}else{foreV=0;foreT=Math.max(0,foreT-dt*.6)}
        const e=broke?foreT:foreT*foreT*(3-2*foreT);fore.rotation.set(-.35*e,.3*e,2.45*e);fore.position.copy(fp).add(_v.set(-.5*e,-.9*e,.3*e));fore.updateMatrix();u.uFore.value.copy(fore.matrix).multiply(_m1.makeTranslation(-fp.x,-fp.y,-fp.z));u.uBroke.value=foreT;mats.thB.value=sstep(.01,.14,foreT);mats.thF.value=1-sstep(0,.07,foreT);ropeB.visible=foreT>.01;spl.visible=foreT>.02;ropeF.visible=foreT<.07}
      jibs();
      if(rock.r||rock.p||rock.vr||rock.vp){const n=Math.min(8,Math.ceil(dt*60))||1,h=Math.min(dt,.13)/n;for(let i=0;i<n;i++){rock.vr+=(-rock.r*7.5-rock.vr*1.15)*h;rock.vp+=(-rock.p*13-rock.vp*1.9)*h;rock.r+=rock.vr*h;rock.p+=rock.vp*h}if(Math.abs(rock.r)+Math.abs(rock.p)+Math.abs(rock.vr)+Math.abs(rock.vp)<4e-4)rock.r=rock.p=rock.vr=rock.vp=0}
      {const h=Math.min(dt,.04);for(const p of planks){p._v+=((p.load-p._l)*90-p._v*7)*h;p._l+=p._v*h;p.bend.uLoad.value=p._l*.021+.0012}}
      for(let i=0;i<guns.length;i++){guns[i].rest(dt);guns[i].tick(dt)}for(let i=0;i<swv.length;i++)swv[i].tick(dt);mort.tick(dt);anchorTick(dt);mastTick(dt);if(dirty)sync()}};
  S._k={geo,mats,tx,iB,iW,iI,iL,iV,mortG,fi,lights,near,fore,rope,ropeF,pivot,isP,def,st,u,mzl,lidM,rn:renderer,own:new Set([fore,wheelG,mortG,anG,...planks.map(p=>p.group)])};
  {const L=layoutOf('galleon');Object.assign(S,{cls:'galleon',style,name:null,bounds:L.bounds,layout:L,deckHeight:(x,z,y)=>deck.floor(x,z,y,S),halfWidth,colliders:deck.col,inside:L.inside,move:(p,dx,dz,r)=>deck.move(p,dx,dz,r,S),clear:(x,z,y,r)=>deck.clear(x,z,y,r),wall:(y,z)=>deck.iw(y,z),grapplePts:L.grapplePts.filter(p=>Math.abs(p.z-GATE.z)>1.2),landings:L.landings,crewSpots:L.crewSpots,chests:L.chests,ladders:L.ladders});const LD=galleonLod(renderer,S,u);S.lod=2;S._pick=(d,n,p)=>S.lod=LD.pick(d,n,p)}
  // solid things: guns that are run out, masts or their stumps, cargo and mortar
  S._solid=()=>{const o=[];for(const c of guns)if(c.group.visible&&!c.low){const x=c.side*(gunX(c.z)-1.0);o.push({x,z:c.z,hx:.72,hz:.43,y0:MAIN,y1:MAIN+.95,kind:'gun'})}for(const m of MST)o.push({x:0,z:m.z,r:.4,y0:MAIN,y1:m.down?BRK:(m.i?FM:MM).top-1,kind:'mast'});if(!isP)for(const c of S.layout.chests)o.push({x:c.x,z:c.z,r:.42,y0:c.y,y1:c.y+.7,kind:'chest'});for(const c of S.partColliders||[])o.push(c);deck.set(o);S.colliders=deck.col};
  S.stations={helm:ST(0,QD,-10.28,0),
    halyards:[[MM,-3.2,-3.92,.015],[FM,5.8,5.12,.17]].flatMap(([m,fz,z,h],i)=>[1,-1].map(s=>({...ST(s*.42,MAIN+h,z,0),m:i,w:[s*.42,fz-.37],rope:{a:[s*.42,3.62,fz],b:[s*.18,m.top-.17,m.z-.42]}}))),
    sheets:[[MM,3.0,3.35,MAIN],[FM,10.9,10.9,FC]].flatMap(([m,rz,z,y],i)=>[1,-1].map(s=>{const x=half(railY(rz),rz)-.1;return{...ST(s*(x-.62),y+.015,z,s*PI/2),m:i,w:[s*(x-.44),z-(z-rz)*.4],rope:{a:[s*x,railY(rz)+.06,rz],sq:{e:s,z:m.z,w:m.hw[0],fw:m.hw[0]*.95,hd:yOfs[0]+.12,y:m.ys[0]-.1,foot:m.foot[0]}}}})),
    capstan:[0,1,2,3].map(i=>ST(Math.sin(i*PI/2)*1.18,MAIN+.015,-6.05+Math.cos(i*PI/2)*1.18,i*PI/2-PI/2)),
    guns:guns.map(c=>ST(c.crewSpot[0],c.crewSpot[1],c.crewSpot[2],c.side*PI/2)),pump:ST(1.55,MAIN+.015,-.45,-PI/2),
    lookout:[ST(1.15,FC+.015,12.4,.25,'lookout')],
    idle:[ST(1.6,MAIN+.015,-7.7,0,'sit'),ST(-1.25,MAIN+.015,-7.7,0,'sit'),ST(-1.6,MAIN+.015,7.5,PI*.62),ST(-.75,MAIN+.015,7.15,-PI*.38),ST(1.55,MAIN+.015,-.7,.4),ST(half(QD+.8,-12.2)-.78,QD+.015,-12.2,PI/2,'lean'),ST(-half(QD+.8,-11.9)+.78,QD+.015,-11.9,-PI/2,'lean'),ST(1.6,MAIN+.015,.9,PI*.9),ST(-1.5,MAIN+.015,-4.4,-1.2),ST(-1.2,FC+.015,11.4,.5)]};
  S.crewTick=makeCrew(S,deck);S.deck=deck;S._solid();anG.position.copy(A0);cat.scale.y=4.62-A0.y-.1;cable();setTr();sync();return S}
/** for ship_parts.js: the hull form and the geometry helpers */
export const SHIPKIT={POOLF,_dbg:()=>{GEO||buildGeo();return DBG},COLLIDERS,BOXES,AX,LADX,PAINTF,TRIMV,MASTV,STY,mastOf,textures,shipMats,half,railY,zs,zb,deckY,crisp,cbox,sweep,rectP,tube,spline,lathe,mirrorX,M,basis,setUV,Ropes,LANT,SLOTS,LOWS,GUN,gunX,GATE,MM,FM,QD,MAIN,FC,YK,yOfs,BR,HATCH};
