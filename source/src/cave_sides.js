// Side chambers of The Hollow: a walkway over the water, a rope ladder, and a room in the rock that you only reach that way.
//   SIDES.push({ id, room:[x,y,z,r], lip:[x,z], way:[[x,y,z],[x,y,z]], glow, name, note })
//   room = middle and floor height and size of the chamber; lip = where its sill ends over the water; way = the walkway, from the bank to the foot of the ladder
//   all of it relative to the island, in metres. The rock is cut out by itself (world_places.js, cave0); keep 4 m of rock to the next room.
import * as THREE from 'three';
import { rng } from './util.js';
import { crate, barrel, sack, coil, lantern } from './world_kit.js';
import { WOOD } from './world_build.js';
const S=Math.sin,C=Math.cos,PI=Math.PI,H=Math.hypot,memo={},once=(n,f)=>memo[n]??=f();
export const SIDES=[
 {id:'glass',room:[62.4,6.4,-23.9,5.0],lip:[55.7,-23.6],way:[[39.6,3.28,-22.2],[54.4,3.28,-23.4]],glow:0x35f0d8,name:'The diver’s shelf',note:'I sleep up here now. The pool is only quiet when you are not looking at it.'},
 {id:'lagoon',room:[-48.6,5.6,2.6,4.6],lip:[-60.0,6.4],way:[[-57.4,1.35,16.2],[-61.3,1.35,7.2]],glow:0x57d6ff,name:'The wrecker’s lookout',note:'Two lamps in the arch bring them in. One lamp here to count them by.'}];
/** how far a point is from the open air of a side chamber; below 0 = inside */
export function sideD(x,y,z){let d=99;for(let i=0;i<SIDES.length;i++){const o=SIDES[i],r=o.room,dx=x-r[0],dz=z-r[2],R=r[3];if(dx*dx+dz*dz>400)continue;const a=dx/R,b=(y-r[1]-1.5)/3.1,c=dz/R,q=(Math.sqrt(a*a+b*b+c*c)-1)*3.1;
  /* the passage to the sill, higher than wide */
  const ex=o.lip[0]-r[0],ez=o.lip[1]-r[2],t=Math.max(0,Math.min(1.12,(dx*ex+dz*ez)/(ex*ex+ez*ez))),p=Math.sqrt((dx-ex*t)**2+(dz-ez*t)**2+((y-r[1]-1.35)*.8)**2)-2.35;d=Math.min(d,q,p)}return d}
const sand=r=>{const g=new THREE.CircleGeometry(r,30,0,PI*2);g.rotateX(-PI/2);return g};
function walk(k,a,b){const L=H(b[0]-a[0],b[2]-a[2]),ry=Math.atan2(b[0]-a[0],b[2]-a[2]),n=Math.round(L/.31),R=k.R;k.at(a[0],a[1],a[2],ry,()=>{
  for(let i=0;i<n;i++)k.box('planks',1.35+(R()-.5)*.16,.055,.27,(R()-.5)*.06,-.03-R()*.012,(i+.5)*L/n,{r:[0,(R()-.5)*.05,(R()-.5)*.025],c:[0x9c7f5c,0x86694a,0xb08f68][i%3],grain:'x'});
  for(const s of[-1,1])k.box('timber',.12,.16,L,s*.5,-.15,L/2,{c:WOOD.dark,grain:'z'});k.flat(0,L/2,.68,L/2,0,0,'wood');k.solid(0,L/2,.6,L/2,-.2,-.07);
  /* a gangplank from the bank */
  k.box('planks',1.1,.06,1.9,0,-.33,-.86,{r:[-.36,0,0],c:0x8a6c4c,grain:'z'});k.flat(0,-.85,.55,.87,-.66,0,'wood');
  const m=Math.round(L/2.4);for(const s of[-1,1]){let p=null;for(let i=0;i<=m;i++){const z=.15+(L-.3)*i/m,q=[s*.74,.98+(R()-.5)*.08,z];k.rod('timber',[s*(.74+.08*R()),-3.4,z],q,.075,{seg:7,c:WOOD.dark,cap:1});if(p){const c=[s*.74,.76,z-(L-.3)/m/2];k.rod('rope',p,c,.02,{seg:4});k.rod('rope',c,q,.02,{seg:4})}p=q;k.round(s*.78,z,.08,-3,1)}}
  k.lamp(0,1.4,L*.5,.35)});return ry}
/** rungs on two ropes, tied to a beam: hangs a hand's breadth clear of the rock */
function ropeLadder(k,y0,y1){for(const s of[-1,1])k.rod('rope',[s*.25,y0+.05,.03],[s*.23,y1+.12,0],.024,{seg:5});for(let y=y0+.3,i=0;y<y1+.05;y+=.33,i++)k.rod('timber',[-.31,y+.02*S(i*3),.02],[.31,y-.02*S(i*3),.02],.024,{seg:6,c:0xa08560,cap:1});k.face(0,.03,y0,y1,.5,0,'ladder',{z1:.03})}
export function caveSides(X){const{world:w,k,flush,beginI,colliders}=X,I=w.islands.find(i=>i.name=='The Hollow');if(!I)return;const k0=k.R,c0=colliders.length,L=(w.spotsOf??={})[I.name]??=[];k.R=rng(91);beginI(I);
  k.at(I.x,0,I.z,0,()=>{for(const o of SIDES){const[rx,ry,rz,r]=o.room,[lx,lz]=o.lip,out=Math.atan2(lx-rx,lz-rz),D=H(lx-rx,lz-rz),[a,b]=o.way,R=k.R;walk(k,a,b);
    /* the foot of the ladder */
    k.at(lx+S(out)*.95,b[1],lz+C(out)*.95,out,()=>{for(let i=0;i<7;i++)k.box('planks',2.5+(R()-.5)*.2,.06,.29,(R()-.5)*.1,-.025,-.95+i*.32,{c:[0x9c7f5c,0x86694a,0xb08f68][i%3],grain:'x'});k.flat(0,0,1.25,1.15,.005,.005,'wood');k.solid(0,0,1.15,1.05,-.2,-.07);for(const s of[-1,1])for(const z of[-.9,.95]){k.rod('timber',[s*1.12,-3.4,z],[s*1.12,z>0?1.1:.12,z],.09,{seg:7,c:WOOD.dark,cap:1});if(z>0)k.round(s*1.12,z,.09,-3,1.1)}lantern(k,1.12,1.0,.95,.9,.8)});
    k.at(lx,0,lz,out,()=>ropeLadder(k,b[1],ry));
    /* the sill: boards out over the edge, on two struts, with the beam the ladder hangs from */
    k.at(rx,ry,rz,out,()=>{const z0=r-1.4,n=Math.round((D-z0)/.34);for(let i=0;i<n;i++)k.box('planks',2.3+(R()-.5)*.3,.07,.31,(R()-.5)*.1,-.035,z0+(i+.5)*(D-z0)/n,{r:[0,(R()-.5)*.04,0],c:[0x8a6c4c,0x9c7f5c,0x76593e][i%3],grain:'x'});
      k.flat(0,(z0+D)/2,1.2,(D-z0)/2,0,0,'wood');k.solid(0,D-.9,1.05,.85,-.22,-.08);for(const s of[-1,1]){k.box('timber',.16,.2,D-z0,s*.85,-.17,(z0+D)/2,{c:WOOD.dark,grain:'z'});k.rod('timber',[s*.85,-.2,D-.15],[s*.85,-1.9,D-1.7],.09,{seg:6,c:WOOD.dark});k.rod('timber',[s*1.05,-.1,D-.2],[s*1.05,1.75,D-.2],.075,{seg:7,c:WOOD.dark,cap:1});k.round(s*1.05,D-.2,.09,0,1.75)}
      k.rod('timber',[-.75,.06,D-.06],[.75,.06,D-.06],.065,{seg:7,c:WOOD.dark,cap:1});k.ledge([-1.15,0,D],[-.35,0,D],0,1);k.ledge([.35,0,D],[1.15,0,D],0,1);lantern(k,-1.05,1.72,D-.2,1.2,1.1);
      /* the room: trodden sand, a bed, somebody's things and what they kept */
      k.add('plaster',once('snd'+r,()=>sand(r+1.3)),{p:[0,-.05,0],c:0xcdb894});k.disc(0,0,r+.6,-.03,0,'sand');
      k.box('cloth',.85,.1,1.9,-1.7,.03,-.9,{r:[0,.35,0],c:0x5f6f66});k.rod('cloth',[-2.35,.14,-1.65],[-1.75,.14,-1.87],.12,{seg:9,c:0xb0a07c,cap:1});crate(k,1.7,0,-1.5,.72,.3);barrel(k,2.3,-.02,-.4,.85);sack(k,1.0,0,-2.1,.4);coil(k,-.5,-.02,-2.5,.28);
      lantern(k,1.7,1.12,-1.5,.9,1.3);k.box('plaster',.24,.008,.32,1.45,.735,-1.3,{r:[0,.4,0],c:0xe8dcb8});lantern(k,-.7,2.15,.4,1.1,1.6);k.rod('rope',[-.7,2.3,.4],[-.75,5.6,.3],.016,{seg:4});
      for(let i=0;i<9;i++){const t=i*2.4,q=.1+.045*i;k.add('gold',once('cn',()=>new THREE.CylinderGeometry(.055,.055,.012,10)),{p:[.3+S(t)*q*1.4,-.03+.012*(9-i)*.5,-1.5+C(t)*q],r:[S(i)*.35,i,C(i)*.3],c:0xe0b048})}
      for(let i=0;i<5;i++){const t=1.9+i*.62;let q=1.5;for(;q<r+2;q+=.15){const e=k.pt(S(t)*q,.55,C(t)*q);if(w.solidD(e.x,e.y,e.z)<.42)break}k.add('glow',once('cry',()=>new THREE.ConeGeometry(.13,1,5)),{p:[S(t)*q,.25+.1*(i%2),C(t)*q],r:[C(t)*-.35,i,S(t)*.35],s:[1,.7+.35*(i%3),1],c:o.glow});if(i%2)k.add('glow',once('cry',null),{p:[S(t+.09)*q,.12,C(t+.09)*q],r:[C(t)*-.6,i*2,S(t)*.6],s:[.7,.5,.7],c:o.glow})}
      const p=k.pt(1.3,0,-.9),g=[k.pt(-.9,0,-2.0),k.pt(.3,0,-1.5)];L.push({id:'side_'+o.id,name:o.name,x:p.x,y:p.y,z:p.z,kind:'look',line:o.note});for(const q of g)w.loot.push({isl:I.name,x:q.x,y:q.y,z:q.z});k.vp(0,1.6,D-.6,o.name,0)})}});
  for(let i=c0;i<colliders.length;i++)colliders[i].sd=1;flush('cave sides',240);k.R=k0;w.surfDirty()}
