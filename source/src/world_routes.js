// Rooftop routes, perches, ladders, ivy, hiding bushes, patrol posts and search points (agent WORLD)
import * as THREE from 'three';
import { rng, lerp, clamp } from './util.js';
import { TS } from './world_mats.js';
import { pbox, barrel, crate, lantern } from './world_kit.js';
import { hayStack, hayCart, Nav, flatness, hardAt } from './base.js';
const PI=Math.PI,TAU=PI*2,memo={},once=(n,f)=>memo[n]??=f();
/* ================= props that make a route readable ================= */
const TB=0x7a5a3a,flagC=[0xb23a30,0xe8d9b4,0x2f6f78,0xd8a83c];
const penn=()=>once('pen',()=>{const s=new THREE.BufferGeometry();s.setAttribute('position',new THREE.Float32BufferAttribute([-.17,0,0,.17,0,0,0,-.4,0],3));s.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,.3,0,.15,.3],2));s.computeVertexNormals();return s});
/** taut rope with bunting, strong enough to walk; bn = pennants per metre */
export function rope(k,a,b,sag=.4,bn=1.1){const L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),n=Math.max(4,Math.round(L/1.1)),ry=Math.atan2(-(b[2]-a[2]),b[0]-a[0]),P=t=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)-sag*4*t*(1-t),lerp(a[2],b[2],t)];let p=P(0);for(let i=1;i<=n;i++){const q=P(i/n);k.rod('rope',p,q,.045,{seg:6});p=q}
  const m=Math.round(L*bn);for(let i=1;i<m;i++){const q=P(i/m);k.add('cloth',penn(),{p:[q[0],q[1]-.05,q[2]],r:[0,ry+(i%3-1)*.12,0],c:flagC[i%4]})}k.line(a,b,.05,{sag,kind:'rope'})}
/** a timber balk to run across */
export function balk(k,a,b,r=.13){k.rod('timber',a,b,r,{seg:4,c:0x8a6844,cap:1});for(const t of[.06,.94]){const q=[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];k.add('rope',once('lsh',()=>new THREE.TorusGeometry(.19,.035,5,12)),{p:q,r:[0,Math.atan2(b[0]-a[0],b[2]-a[2]),0]})}k.line(a,b,r,{kind:'beam'})}
/** two planks and battens between roofs */
export function planks(k,a,b,w=.62){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dx,dz),ry=Math.atan2(dx,dz),sl=Math.atan2(dy,L),T=Math.hypot(L,dy);k.at((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,ry,()=>{for(const s of[-1,1])k.add('planks',pbox(-w/4+.01,w/4-.01,-.035,.035,-T/2,T/2,TS.planks,'z',k.R(),k.R()),{p:[s*w/4,0,0],r:[-sl,0,0],c:s>0?0xb8946a:0xa27f58});const n=Math.max(2,Math.round(T/.8));for(let i=0;i<n;i++){const t=(i+.5)/n-.5;k.box('timber',w+.12,.05,.09,0,t*dy-.055,t*L,{c:TB})}k.flat(0,0,w/2+.04,L/2,-dy/2+.04,dy/2+.04,'wood')})}
/** ladder standing against +z-facing wall (k-local); climb from the front */
export function ladder(k,x,z,y0,y1,ry=0,o={}){k.at(x,0,z,ry,()=>{for(const s of[-1,1])k.rod('timber',[s*.24,y0-.15,0],[s*.24,y1+.35,o.lean?-o.lean:0],.04,{seg:6,c:0x8f7352,cap:1});for(let y=y0+.25;y<y1+.2;y+=.34){const t=(y-y0)/(y1-y0);k.rod('timber',[-.26,y,-(o.lean||0)*t],[.26,y,-(o.lean||0)*t],.026,{seg:5,c:0x9c8060})}k.face(0,.02,y0,y1,.5,0,'ladder',{z1:.02-(o.lean||0)})})}
/** pegs let into a wall */
export function pegs(k,x,z,y0,y1,ry=0,w=.7,o={}){k.at(x,0,z,ry,()=>{let i=0;for(let y=y0+.5;y<y1;y+=.52,i++){const t=(y-y0)/(y1-y0),q=-(o.lean||0)*t;k.box(o.key||'timber',.13,.12,.42,(i%2?.24:-.24),y,q+.1,{c:o.c||0x8a6844,grain:'z'})}k.face(0,.08,y0,y1,w,0,o.kind||'timber',{z1:.08-(o.lean||0)})})}
/** trellis and climbing ivy */
export function ivy(k,put,x,z,y0,y1,ry=0,w=1.3){k.at(x,0,z,ry,()=>{for(let i=0;i<=2;i++)k.box('timber',.05,y1-y0,.045,-w/2+i*w/2,(y0+y1)/2,.06,{c:0x9c8060});for(let y=y0+.35;y<y1;y+=.6)k.box('timber',w+.12,.045,.05,0,y,.09,{c:0x9c8060});const H=y1-y0,n=Math.max(2,Math.round(w/.55));for(let i=0;i<n;i++)for(let j=0;j<2;j++){const u=(i+.5)/n-.5,p=k.pt(u*w*.7+(j?.12:-.08),y1+.15-j*H*.42,.13+j*.05);put('vine',p.x,p.y,p.z,.8,k.ry+(i%2?PI:0),{sy:j?H*.56/3.7:H*.6/3.7,sx:.8})}k.face(0,.1,y0,y1,w+.2,0,'ivy')})}
/** crates stacked as steps: n columns 1..n high rising along local +x */
export function crates(k,x,y,z,ry,n,s=.92,lift=()=>0){k.at(x,y,z,ry,()=>{for(let i=0;i<n;i++){const g=lift(i);for(let j=0;j<=i;j++)crate(k,i*(s+.04),g+j*(s+.012),(j%2-.5)*.05,s,(k.R()-.5)*.09,{nc:j>0})}})}
/** jutting beam for a leap of faith */
function perch(k,x,y,z,ry,L,name,o={}){k.at(x,y,z,ry,()=>{k.rod('timber',[0,-.1,-1.0],[0,-.02,L],.12,{seg:4,c:0x8a6844,cap:1});for(let i=0;i<4;i++)k.add('rope',once('lsh2',()=>new THREE.TorusGeometry(.14,.03,5,12)),{p:[0,-.03,L-.2-i*.06]});for(const q of[[.06,.02],[-.04,.35],[.02,.6]])k.add('plaster',once('drop',()=>new THREE.CircleGeometry(.05,7).rotateX(-PI/2)),{p:[q[0],.075-.02,L-.35-q[1]],s:[1,1,1.6],c:0xf6f4ec});k.line([0,-.1,-1.0],[0,-.02,L],.12,{kind:'perch'});if(name)k.vp(0,.1,L-.35,name,0,o)})}

/* ================= Port Haven ================= */
export function hubRoutes(C){const{world:w,k,put,HOUSES,clearFlora}=C,R0=k.R,M0=k.M,r0=k.ry;k.R=rng(909);k.M=new THREE.Matrix4();k.ry=0;
  const F=(x,z)=>w.floorAt(x,z,200),G=(x,z)=>w.groundAt(x,z),H=id=>HOUSES.find(h=>h.id==id),at=(id,fn)=>{const h=H(id);k.at(h.x,h.y,h.z,h.ry,()=>fn(h))},routes=w.climb.routes??=[],P=(...q)=>q.map(([x,z,y])=>[x,y??F(x,z),z]);
  w.hideSpots??=[];const hay=(x,z,cart,ry=0)=>{let b=null;for(let q=0;q<2.4&&!b;q+=.4)for(let a=0;a<(q?8:1)&&!b;a++){const X=x+Math.sin(a*.785)*q,Z=z+Math.cos(a*.785)*q;if(hardAt(w,w.colliders,X,Z,1.35,G(X,Z))>=0)b=[X,Z]}b??=[x,z];clearFlora?.(b[0],b[1],2);const y=G(...b);cart?hayCart(k,b[0],y,b[1],ry):hayStack(k,b[0],y,b[1],1.05);w.hideSpots.push({x:b[0],y,z:b[1],r:1.5,kind:'hay',isl:'Port Haven',leap:1});return b};
  /* A: the west terraces, quay to belfry */
  const oy=H('office').y;ivy(k,put,-15.98,70.4,G(-15.4,70.4),oy+6.05,PI/2,1.0);
  balk(k,[-20.4,F(-20.4,68.3)+.02,68.3],[-20.4,F(-20.4,61.0)+.02,61.0]);
  const g=w.gunsmith,gc=[-20.6,45.2],gx=Math.cos(.88),gz=-Math.sin(.88),ge=[gc[0]+gx*4.5,gc[1]+gz*4.5];
  {const a=[-19.6,53.0],b=[gc[0]+gx*1.2+1.6*Math.sin(.88),gc[1]+gz*1.2+1.6*Math.cos(.88)];planks(k,[a[0],F(...a)+.03,a[1]],[b[0],F(...b)+.05,b[1]])}
  {const y=F(...ge);planks(k,[ge[0]-gx*.9,F(ge[0]-gx*.9,ge[1]-gz*.9)+.06,ge[1]-gz*.9],[-14.5,y+.02,ge[1]-.3],.5);ivy(k,put,-13.66,ge[1]-.3,H('h3').y+.2,H('h3').y+7.3,-PI/2,1.2)}
  crates(k,-15.2,G(-15.2,37.2),37.2,PI/2,1,.9);
  rope(k,[-10,F(-10,19.4)+.0,19.4],[-10.4,F(-10.4,8.6)+.02,8.6],.5);
  rope(k,[-9.2,F(-9.2,1.4)+.02,1.4],[-3.5,F(-3.5,-11.4)+.02,-11.4],.45);
  {const c=H('chapel');k.at(c.x,c.y,c.z,0,()=>{perch(k,1.8,8.42,7.8,PI/2,2.1,'Chapel belfry');k.at(1.75,.3,7.8,PI/2,()=>pegs(k,-1.15,.0,0,7.3,0,.6,{key:'stone',c:0xeee4d0,kind:'stone'}))});hay(5.6,c.z+7.8,0)}
  routes.push({name:'The west terraces',isl:'Port Haven',pts:P([-20.4,69.5],[-20.4,60],[-19.6,53.4],[-20,45.6],[-10.5,41.5],[-10.5,32.5],[-10,22],[-10.4,7],[-3.4,-13],[0,-9.2,H('chapel').y+8.31])});
  /* B: tavern row */
  at('tavern',h=>{ladder(k,3.3,h.D/2+2.2,0,4.42,0)});
  planks(k,[23.2,F(23.2,67.4)+.05,67.4],[23.2,F(23.2,71.3)+.05,71.3]);planks(k,[27.9,F(27.9,74.2)+.05,74.2],[32.1,F(32.1,73.8)+.05,73.8]);
  {const y=F(40.6,72.5);perch(k,41.4,y+.02,72.5,PI/2,1.3,"The warehouse gable");hay(44.6,72.5,1,.2)}
  crates(k,30.35,G(30.35,69.2),69.2,-PI/2,3,.88);
  routes.push({name:'Tavern row',isl:'Port Haven',pts:P([21,57],[21.4,65],[24,74.5],[36,72.5],[40.8,72.5])});
  /* C: over the high street */
  ivy(k,put,6.02,38.2,G(5.4,38.2),H('h4').y+6.05,-PI/2,1.1);rope(k,[6.7,F(6.7,40.1),40.1],[-5.3,F(-5.3,40.4),40.4],.55,1.5);
  {const a=[10.3,F(10.3,36.4),36.4],b=[10.2,F(10.2,20.6),20.6];rope(k,a,b,.75,.9)}
  rope(k,[6.5,F(6.5,18.6),18.6],[-6.7,F(-6.7,21.4),21.4],.55,1.5);
  routes.push({name:'The high street lines',isl:'Port Haven',pts:P([-9.6,40.4],[10.6,40],[10.2,19],[-9.6,22])});
  /* D: round the square on the lantern poles */
  const pole=(x,z)=>{const y=G(x,z)+5.45;k.add('planks',once('ptop',()=>{const q=new THREE.CylinderGeometry(.52,.46,.09,12),u=q.attributes.uv,p=q.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/1.8,p.getZ(i)/1.8);return q}),{p:[x,y,z],c:0xa27f58});k.disc(x,z,.5,y+.05);for(let i=0;i<9;i++){const a=i*2.2,Y=G(x,z)+.55+i*.52;k.rod('timber',[x,Y,z],[x+Math.sin(a)*.3,Y+.02,z+Math.cos(a)*.3],.03,{seg:5,c:0x8f6d4a,cap:1})}for(let i=0;i<4;i++)k.face(x+Math.sin(i*PI/2)*.13,z+Math.cos(i*PI/2)*.13,G(x,z),y,.22,i*PI/2,'timber',{to:[x,y+.05,z]});return y+.03};
  const pe=pole(13,50.5),pw=pole(-12.5,49.5);rope(k,[14.2,F(14.2,43.4),43.4],[13,pe,50.4],.2,1.4);rope(k,[13.1,pe,50.6],[17.6,F(17.6,55.0),55.0],.15,1.4);rope(k,[-11.6,F(-11.6,43.0),43.0],[-12.5,pw,49.4],.2,1.4);rope(k,[-12.6,pw,49.6],[-16.3,F(-16.3,53.6),53.6],.15,1.4);
  routes.push({name:'Round the square',isl:'Port Haven',pts:P([-18,57],[-12.5,49.5],[-9.6,40.4],[10.6,40],[13,50.5],[20,57])});
  /* the shed, the light, the battery, the thatched cottage */
  at('shed',h=>{ladder(k,h.W/2+.62,1.5,h.y-h.y,4.85,PI/2);k.at(0,0,0,0,()=>{const p=k.pt(0,0,h.D/2);perch(k,0,F(p.x,p.z)-k.pt(0,0,0).y+.06,h.D/2+.2,0,1.5,"The shipwright's gable")})});{const h=H('shed');hay(h.x+3.6,h.z+h.D/2+3.2,1,1.2)}
  crates(k,-15.3,G(-15.3,2.2),2.2,PI/2,2,.9);
  at('light',h=>{const a=15.5/20*TAU;k.at(0,0,0,a,()=>{ladder(k,0,3.8,.4,2.85);ladder(k,0,3.48,2.95,18.4,0,{lean:.38});for(let y=6;y<18;y+=3){const r0=3.3-(y-2.9)*.083,r1=3.48-.38*(y-2.95)/15.45;for(const s of[-1,1])k.box('metal',.05,.05,r1-r0+.1,s*.24,y,(r0+r1)/2,{c:0x2a2726})}w.climb.faces.at(-1).to=(q=>[q.x,q.y,q.z])(k.pt(0,18.49,2.4))});const b=5.5/20*TAU;k.at(0,0,0,b,()=>perch(k,0,18.55,2.75,0,1.7,'The lighthouse gallery'));const p=k.pt(Math.sin(b)*6.9,0,Math.cos(b)*6.9);hay(p.x,p.z,0)});
  at('fort',h=>{const W=22,D=16,gz=(x,z)=>{const p=k.pt(x,0,z);return G(p.x,p.z)-k.pt(0,0,0).y};pegs(k,3.2,D/2+.62,Math.min(-.5,gz(3.2,D/2+1.2)),1.0,0,.9,{key:'stone',c:0xf0e4cc,kind:'stone'});pegs(k,W/2+.62,2,Math.min(-.5,gz(W/2+1.2,2)),1.0,PI/2,.9,{key:'stone',c:0xf0e4cc,kind:'stone'});perch(k,W/2+1.7,2.27,D/2+1.7,PI/4,2.4,'The haven battery');const p=k.pt(W/2+5.0,0,D/2+5.0);hay(p.x,p.z,0)});
  w.climb.viewpoints=w.climbSrc?.vps||w.climb.viewpoints;k.R=R0;k.M=M0;k.ry=r0}

/** a line of driven stubs straight up a rock, found by feeling inward from R metres out along heading a; steps off where the top flattens */
export function studs(w,k,cx,cz,a,R){const s=Math.sin(a),c=Math.cos(a),hit=y=>{for(let r=R;r>0;r-=.1)if(w.rockAt(cx+s*r,y,cz+c*r))return r+.1;return null};let rm=0,y=0;const g0=w.heightAt(cx+s*R*.6,cz+c*R*.6);for(let q=g0+1;q<g0+40;q+=.5)rm=Math.max(rm,hit(q)||0);for(let q=g0+1;q<g0+40;q+=.3)if((hit(q)||0)>rm-.45){y=q;break}
  {const r=rm+.25,X=cx+s*r,Z=cz+c*r,g=w.heightAt(X,Z);k.at(X,0,Z,a,()=>{ladder(k,0,0,g,y+1.2);for(const e of[-1,1])k.rod('timber',[e*.24,y+.9,0],[e*.24,y+.7,-.9],.04,{seg:5,c:0x6b4d33})})}
  const L=[];for(let i=0;i<90;i++,y+=.6){const r=hit(y);if(r==null)break;const p=L.at(-1);if(p&&p[1]-r>1.3)break;L.push([y,r]);k.at(cx+s*r,y,cz+c*r,a,()=>{const q=i%2?.22:-.22;k.rod('timber',[q,0,-.5],[q*1.15,.06,.34],.05,{seg:6,c:0x9c7a54,cap:1});if(i%4==1)k.add('cloth',penn(),{p:[q*1.15,.0,.33],c:flagC[(i>>2)%2*2],s:.8})})}
  for(let i=0;i<L.length;i+=2){const[y0,r0]=L[i],[y1,r1]=L[Math.min(i+2,L.length-1)],e=i+2>=L.length-1,o={x1:cx+s*r1,z1:cz+c*r1};if(e){const q=r1-1.3,X=cx+s*q,Z=cz+c*q;o.to=[X,w.floorAt(X,Z,y1+2.4),Z]}k.at(0,0,0,0,()=>k.face(cx+s*r0,cz+c*r0,y0-.5,Math.max(y1,y0+.1),1.1,a,'cliff',o))}return L.at(-1)}
/* ================= other islands (called inside each island's build, before its geometry is merged) ================= */
export function islandRoutes(C,I,st,f){const{world:w,k,put,cyl}=C,R0=k.R;k.R=rng(77+I.seed*13|0);w.hideSpots??=[];const routes=w.climb.routes??=[],F=(x,z)=>w.floorAt(x,z,200),G=(x,z)=>w.groundAt(x,z);
  const hay=(x,z)=>{const p=k.pt(x,0,z),y=G(p.x,p.z);const o=k.M,r=k.ry;k.M=new THREE.Matrix4();k.ry=0;hayStack(k,p.x,y,p.z,1.05);k.M=o;k.ry=r;w.hideSpots.push({x:p.x,y,z:p.z,r:1.5,kind:'hay',isl:I.name,leap:1})};
  if(st=='sovereign'){const H=5.2,A=23;k.at(I.x,6.2,I.z,f,()=>{const L=(x,z)=>{const p=k.pt(x,0,z);return F(p.x,p.z)-6.2},W=(x,z,y)=>{const p=k.pt(x,y,z);return[p.x,p.y,p.z]};
      crates(k,-15.2,0,-10.1,0,3,.92);balk(k,[-18.3,H,-13.2],[-15.0,L(-15.0,-13.4)+.02,-13.4]);
      k.at(1,0,-14.6,-PI/2,()=>{pegs(k,0,2.86,L(-1.75,-14.6)-.3,12.0,0,.8,{key:'stone',c:0xf6ead2,kind:'stone',lean:.30})});
      k.at(1,0,-14.6,0,()=>{perch(k,0,13.62,2.9,0,2.2,'The keep of Fort Sovereign')});hay(1,-7.6);
      planks(k,[3.5,3.9,-14.3],[5.4,L(5.4,-14.2)+.05,-14.2]);k.at(1,0,-14.6,PI/2,()=>pegs(k,0,2.9,2.6,12.0,0,.8,{key:'stone',c:0xf6ead2,kind:'stone',lean:.34}));
      rope(k,[-.4,13.55,-11.9],[-4.2,8.5,18.2],1.3,.8);
      for(const s of[-1,1])ladder(k,s*6.82,A-3.0,H,H+3.2,s*PI/2);k.vp(-4.65,H+3.28,A+.9,'Over the sea gate',0);
      routes.push({name:'The garrison line',isl:I.name,pts:[W(-20.6,-13,H),W(-9.3,-14.2,L(-9.3,-14.2)),W(1,-13,13.51),W(-4.6,20.5,H+3.27)]});
      routes.push({name:'Powder store to the keep',isl:I.name,pts:[W(9.4,-14.1,L(9.4,-14.1)),W(1,-13,13.51)]})})}
  if(st=='watch'){const{x:X,z:Z}=I;k.at(X,0,Z,f,()=>{k.at(-9-4.5,13,-3-4.6,.5,()=>{ // the broken wall climbs like a stair; a floor and a perch at the top
        k.add('planks',pbox(-2.6,2.6,6.33,6.42,-.4,3.2,TS.planks,'z'),{c:0x8a7358});for(const x of[-1.8,0,1.8])k.box('timber',.18,.2,3.8,x,6.23,1.4,{c:0x5f4a36,grain:'z'});k.flat(0,1.4,2.6,1.8,6.43);k.ledge([-2.6,6.43,-.42],[2.6,6.43,-.42],0,-1,'balcony');ladder(k,-1.2,-.5,0,6.35,PI);
        const a=2/16*TAU;k.at(Math.sin(a)*4.2,0,Math.cos(a)*4.2,a,()=>perch(k,0,9.9,.2,0,1.9,"The widow's window"));hay(Math.sin(a)*8.3,Math.cos(a)*8.3)})})}
  if(st=='fort'){const y=w.heightAt(I.x+I.cx,I.z+I.cz);k.at(I.x+I.cx,y,I.z+I.cz,f,()=>k.at(-8.5,0,-6.2,0,()=>{ladder(k,0,2.95,0,7.35,0);k.at(0,0,0,-1.9,()=>perch(k,0,7.6,2.4,0,1.8,"Blackbeard's tower"));hay(Math.sin(-1.9)*6.0,Math.cos(-1.9)*6.0)}))}
  if(st=='rumrun'){k.at(I.x,0,I.z,f,()=>{const Y=1.75,L=(x,z)=>{const p=k.pt(x,0,z);return F(p.x,p.z)};ladder(k,-1.6+5.95,15.2,Y,Y+2.7,PI/2);k.vp(-1.6,L(-1.6,17)+.02,17,'The bar roof',0);rope(k,[-6.6,L(-6.6,16.4)+.02,16.4],[-19.6,L(-19.6,15.4)+.02,15.4],.5,1);rope(k,[3.0,L(3,17.4)+.02,17.4],[19.6,L(19.6,20.2)+.02,20.2],.6,1)})}
  if(st=='serpent'&&I.pads){const[px,pz]=I.pads[0],a=I.pads[0][4],y=w.heightAt(I.x+px,I.z+pz);k.at(I.x+px,y,I.z+pz,a,()=>{ladder(k,5.62,-7.7,0,5.6,PI/2);k.vp(-1.4,5.64,-4.4,'The coiled eye',0)})}
  if(st=='skull'){const c=[I.x+Math.sin(f+PI)*8,I.z+Math.cos(f+PI)*8],vx=c[0]+Math.sin(f)*2,vz=c[1]+Math.cos(f)*2;k.vp(vx,F(vx,vz)+.02,vz,'The skull\'s crown',f)}/* the bone itself stays bare: the way up is the gantry beside it */
  if(st=='hollow'){const D=w.rockAt,X=I.x,Z=I.z,sz=(x,y)=>{let z=66;for(;z>-20;z-=.12)if(D(X+x,y,Z+z))break;return z+.12};// the crag path beside the main gate: stubs, ties, landings
      const way=[[19.2,4.6],[20.8,7.6],[20.6,10.4],[21.4,12.4],[19.4,14.6],[16.2,16.6],[14.6,18.6],[12.6,20.6],[11,22.4],[11.4,24.4],[10.6,26.2]];const pts=[];
      for(let i=0;i+1<way.length;i++){const[a,b]=[way[i],way[i+1]],n=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.62));for(let j=0;j<n;j++){const t=j/n,x=lerp(a[0],b[0],t),y=lerp(a[1],b[1],t),z=sz(x,y);pts.push([x,y,z]);k.rod('timber',[X+x+(j%2?.2:-.2),y,Z+z-.5],[X+x+(j%2?.24:-.24),y+.06,Z+z+.36],.05,{seg:6,c:0x9c7a54,cap:1});if((i*3+j)%4==0)k.add('cloth',penn(),{p:[X+x+(j%2?.24:-.24),y+.02,Z+z+.34],c:flagC[(i+j)%2*2],s:.8})}}
      for(let i=0;i<pts.length;i+=2){const[x,y,z]=pts[i],q=pts[Math.min(i+2,pts.length-1)];k.face(X+x,Z+z+.02,y-.6,q[1]+.1,1.2,0,'cliff',{x1:X+q[0],z1:Z+q[2]+.02})}
      for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];if(Math.abs(a[2]-b[2])<1.6)k.rod('rope',[X+a[0]+.42,a[1]+.55,Z+a[2]+.16],[X+b[0]+.42,b[1]+.55,Z+b[2]+.16],.018,{seg:4})}
      for(const i of[2,5,8]){const[x,y]=way[i],z=sz(x,y);k.at(X+x,y,Z+z,0,()=>{k.box('planks',1.7,.08,1.1,0,-.2,.32,{c:0xa8845c});for(const s of[-1,1])k.rod('timber',[s*.65,-1.2,-.35],[s*.65,-.26,.75],.06,{seg:5,c:0x6b4d33});k.flat(0,.32,.85,.55,-.15);k.ledge([-.85,-.15,.88],[.85,-.15,.88],0,1,'ledge')})}
      const vx=10.5,vz=29,vy=F(X+vx,Z+vz);k.vp(X+vx,vy+.02,Z+vz,'The crag of The Hollow',0);k.at(X+vx-1.6,vy-.3,Z+vz-.6,0,()=>{k.rod('timber',[0,-.6,0],[.1,3.6,0],.06,{c:0x7a5a3a});for(let i=0;i<5;i++)k.add('cloth',penn(),{p:[.1+.17,3.5-i*.42,0],r:[0,0,PI/2],s:1.1,c:flagC[i%4]})});
      routes.push({name:'The crag path',isl:I.name,cliff:true,pts:[[X+19,G(X+19.5,Z+56),Z+56],[X+vx,vy,Z+vz]]})}
  for(const[n,x,y,z,X,Y,Z]of WAYOUT)if(n==I.name){const d=Math.hypot(X-x,Z-z)||1,nx=(x-X)/d,nz=(z-Z)/d;k.rod('rope',[I.x+X,Y+.05,I.z+Z],[I.x+lerp(X,x,.55),Y+.1,I.z+lerp(Z,z,.55)],.035,{seg:6});k.rod('rope',[I.x+lerp(X,x,.55),Y+.1,I.z+lerp(Z,z,.55)],[I.x+lerp(X,x,.8),y+.2,I.z+lerp(Z,z,.8)],.035,{seg:6});for(let q=y+.7;q<Y;q+=.6)k.add('rope',once('knot',()=>new THREE.SphereGeometry(.075,7,5)),{p:[I.x+lerp(X,x,lerp(.8,.55,(q-y)/(Y-y+.1))),q,I.z+lerp(Z,z,lerp(.8,.55,(q-y)/(Y-y+.1)))]});if(w.climbSrc)w.climbSrc.faces.push({x:I.x+x,z:I.z+z,y0:y+.4,y1:Y+.3,w:.5,nx,nz,kind:'rigging',to:[I.x+X,Y,I.z+Z]})}
  k.R=R0}
/** knotted ropes out of rock pockets you could otherwise only fall into: island, pocket x,y,z, rim x,y,z (island-local) */
const WAYOUT=[['Serpent Rock',27,7,-27.5,28,8.3,-26],["Smuggler's Rest",-60,1.7,9.5,-60.5,9.4,8.5],["Smuggler's Rest",-63.5,4.9,7.5,-60.5,9.4,8.5],['The Hollow',-11,14,-56,-13,14.5,-57.5],['The Hollow',38,22.6,-37,38,22.5,-38.2],["Widow's Watch",13,1.2,7.5,13,5.3,8]];

/* ================= after everything stands: hiding bushes, patrol posts, search points, lists ================= */
export function finishClimb(C){const{world:w,k,put,beginI,clearFlora,W0}=C,hs=w.hideSpots,gy=(x,z)=>w.groundAt(x,z);
  /* thick shoulder-high cover: a ring of big bushes with fern skirts */
  const cover=(x,z,isl,r=1.6)=>{clearFlora(x,z,r+.1);const n=5;for(let i=0;i<n;i++){const a=i/(n-1)*TAU+x,q=i?r*.58:0,X=x+Math.sin(a)*q,Z=z+Math.cos(a)*q;put(i==2?'flower':'bush',X,w.heightAt(X,Z)-.1,Z,1.95+.25*(i%2),a,{sy:1.2})}for(let i=0;i<4;i++){const a=i*1.571+z,X=x+Math.sin(a)*r*.95,Z=z+Math.cos(a)*r*.95;put('fern',X,w.heightAt(X,Z),Z,1.25,a)}for(let i=0;i<6;i++){const a=i*1.047+x,X=x+Math.sin(a)*r*1.05,Z=z+Math.cos(a)*r*1.05;put('grass',X,w.heightAt(X,Z)+.02,Z,1.5,a,{sy:1.5})}hs.push({x,y:gy(x,z),z,r,kind:'bush',isl})};
  const near=(x,z,d)=>hs.some(h=>Math.hypot(h.x-x,h.z-z)<d);
  const place=(I,nav,x,z,r)=>{for(let q=0;q<5;q+=.8)for(let a=0;a<(q?9:1);a++){const X=x+Math.sin(a*.7)*q,Z=z+Math.cos(a*.7)*q,h=w.heightAt(X,Z);if(h<.9||w.groundAt(X,Z)>h+.04||near(X,Z,r+2.6)||w.indoor(X,h+1,Z)>.1)continue;const[lo,hi]=flatness(w,X,Z,r);if(hi-lo>r*.75||hardAt(w,w.colliders,X,Z,r+.15,h)!==0||w.solidAt(X,h+2.6,Z))continue;const p=nav.snap(X,Z,2.2);if(!p)continue;if(I.keep?.(X,Z))continue;return[X,Z]}return null};
  const hub=w.islands[0];beginI(hub);hub.keep=(x,z)=>w.paved(x,z)>.3||w.paved(x+1.2,z)>.5||w.paved(x-1.2,z)>.5||w.paved(x,z+1.2)>.5||w.paved(x,z-1.2)>.5||w.villageSpots.some(v=>Math.hypot(v.x-x,v.z-z)<2)||(Math.abs(x)<4&&z>-8&&z<50)||Math.hypot(x,z-62)<10||w.guardRoutes.some(r=>r.some((p,i)=>{const q=r[(i+1)%r.length],dx=q.x-p.x,dz=q.z-p.z,t=clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz+1e-6),0,1);return Math.hypot(x-p.x-dx*t,z-p.z-dz*t)<1.9}));
  let nb=0;for(const r of w.guardRoutes)for(let i=0;i<r.length&&nb<22;i+=Math.max(1,r.length>>2)){const p=r[i],q=r[(i+1)%r.length],l=Math.hypot(q.x-p.x,q.z-p.z)||1,s=i%2?1:-1,c=place(hub,hub.nav,(p.x+q.x)/2+(q.z-p.z)/l*3.4*s,(p.z+q.z)/2-(q.x-p.x)/l*3.4*s,1.6);if(c){cover(...c,hub.name);nb++}}
  for(const[x,z]of[[-6.4,28.6],[5.8,30.5],[6.4,46.6],[-16.5,16],[16.5,22],[-15.5,-3],[8,-14],[-8,-22],[33,60],[-32,72],[-70,60],[54,58],[-86,50],[52,38]]){const c=place(hub,hub.nav,x,z,1.55);if(c)cover(...c,hub.name)}delete hub.keep;
  for(const I of w.islands.slice(1)){const nav=I.nav;if(!nav)continue;beginI(I);const s=I.site||{},U=[...(s.used||[]),...w.digs.filter(d=>d.isl==I.name).map(d=>[d.x,d.z,2.6]),...(s.keep||[]).map(p=>[p[0],p[1],Math.min(p[2],3.2)])];I.keep=(x,z)=>U.some(u=>Math.hypot(u[0]-x,u[1]-z)<u[2]+1.7);
    const cs=w.camps.filter(c=>c.isl==I.name),A=[];for(const c of cs)for(let i=0;i<4;i++)A.push([c.x+Math.sin(i*1.57+I.seed)*(c.r+5),c.z+Math.cos(i*1.57+I.seed)*(c.r+5)]);const t=cs[0]||I.chest;if(t)for(const q of[.3,.55,.8])A.push([lerp(I.dock.x,t.x,q)+3.5*(q>.5?1:-1),lerp(I.dock.z,t.z,q)+3]);if(I.chest)A.push([I.chest.x+6,I.chest.z+4]);
    let n=0;for(const[x,z]of A){if(n>=5)break;const c=place(I,nav,x,z,1.55);if(c){cover(...c,I.name);n++}}delete I.keep}
  /* lists and queries */
  w.bushes=hs.filter(h=>h.kind=='bush').map(h=>({x:h.x,y:h.y,z:h.z,r:h.r,isl:h.isl}));w.bushAt=(x,z)=>{let b=null,bd=1e9;for(let i=0;i<w.bushes.length;i++){const h=w.bushes[i],d=(h.x-x)**2+(h.z-z)**2;if(d<h.r*h.r&&d<bd){bd=d;b=h}}return b};
  const C2=w.climb;C2.hay=hs.filter(h=>h.kind=='hay').map(h=>({x:h.x,y:h.y,z:h.z,r:h.r,isl:h.isl,leap:!!h.leap}));C2.viewpoints=W0.vps;for(const v of W0.vps){let b=null,bd=1e9;for(const I of w.islands){const d=Math.hypot(I.x-v.x,I.z-v.z)-I.r;if(d<bd){bd=d;b=I}}v.isl=b.name;let h=null;bd=7;for(const q of C2.hay){const d=Math.hypot(q.x-v.x,q.z-v.z);if(d<bd){bd=d;h=q}}v.hay=h}
  {const g=w.gunsmith;if(g)w.shops.gunsmith={...g.front,rot:g.rot,npc:{x:g.x,y:g.y,z:g.z,rot:g.rot}}}
  /* camps: a short beat of posts round the fire, each with a wait and a direction to watch */
  for(const c of w.camps){const N=new Nav(w,c.x,c.z,c.r+7,...start(w,c.x,c.z),1),R=Math.max(3.4,c.r),p=[];for(let i=0;i<5;i++){const a=i/5*TAU+c.x,q=N.snap(c.x+Math.sin(a)*R,c.z+Math.cos(a)*R,3,(X,Z,Y)=>N.free(X,Y,Z,.55));if(q&&!p.some(u=>Math.hypot(u[0]-q[0],u[1]-q[1])<2.2))p.push(q)}
    c.patrol=posts(p.length>2?beat(N,p):null,c)||p.map(([x,z])=>({x,z,wait:4,look:Math.atan2(x-c.x,z-c.z)}));if(!c.patrol.length)c.patrol=[{x:N.cx,z:N.cz,wait:6,look:0}]}
  /** sensible places to look for someone last seen at (x,z), nearest first: {x,z,look,kind} */
  const cache=new Map();w.searchPts=(x,z,r=12,max=10)=>{const key=Math.round(x/3)+','+Math.round(z/3);let N=cache.get(key);if(!N){N=new Nav(w,x,z,Math.min(20,r+3),...start(w,x,z),1);if(cache.size>12)cache.delete(cache.keys().next().value);cache.set(key,N)}
    const L=[],add=(X,Z,lx,lz,kind,w0=0)=>{const d=Math.hypot(X-x,Z-z);if(d>r)return;const p=N.snap(X,Z,1.6);if(!p)return;const q={x:p[0],z:p[1],look:Math.atan2(lx-p[0],lz-p[1]),kind,d:d+w0};for(const o of L)if(Math.hypot(o.x-q.x,o.z-q.z)<2.4){if(o.d>q.d)Object.assign(o,q);return}L.push(q)};
    for(const h of hs)if(Math.hypot(h.x-x,h.z-z)<r+2&&h.kind!='crowd'){const d=Math.hypot(h.x-x,h.z-z)||1,q=h.r+.9;add(h.x+(x-h.x)/d*q,h.z+(z-h.z)/d*q,h.x,h.z,h.kind,-1)}
    for(const c of w.colliders){if(!c.hx||Math.abs(c.x-x)>r+c.hx+c.hz||Math.abs(c.z-z)>r+c.hx+c.hz)continue;const y=N.Y[N.list[0]],h=(c.y1??9)-Math.max(c.y0??-9,y-1);if((c.y1??9)<y+.8||(c.y0??-9)>y+1)continue;const big=(c.y1??9)>y+1.7&&Math.max(c.hx,c.hz)>1.2;if(!big&&Math.max(c.hx,c.hz)<.35)continue;const C=Math.cos(c.rot||0),S=Math.sin(c.rot||0),W=(p,q)=>[c.x+p*C+q*S,c.z-p*S+q*C];if(big)for(const a of[-1,1])for(const b of[-1,1]){const p=W(a*(c.hx+.8),b*(c.hz+.8)),q=W(a*(c.hx+.8),-b*c.hz);add(p[0],p[1],q[0],q[1],'corner')}else{const dx=c.x-x,dz=c.z-z,d=Math.hypot(dx,dz)||1,q=Math.max(c.hx,c.hz)+.8;add(c.x+dx/d*q,c.z+dz/d*q,c.x,c.z,'crates')}}
    L.sort((a,b)=>a.d-b.d);return L.slice(0,max).map(({x,z,look,kind})=>({x,z,look,kind}))};
  w.climb.dirty=true;w.surfDirty()}
/** a free spot at or next to (x,z) to flood a nav grid from */
function start(w,x,z){for(let q=0;q<6;q+=.6)for(let a=0;a<(q?10:1);a++){const X=x+Math.sin(a*.628)*q,Z=z+Math.cos(a*.628)*q,y=w.groundAt(X,Z);if(y>-.8&&w.standAt(X,y,Z,.36))return[X,Z]}return[x,z]}
/** closed walk through the posts; keeps which points are posts */
export function beat(nav,p){const O=[];for(let i=0;i<p.length;i++){const q=nav.path(p[i],p[(i+1)%p.length]);if(!q)return null;q.pop();q.forEach(([x,z],j)=>O.push({x,z,post:j==0}))}return O}
/** wait and look at the posts: outward from the middle of the beat, long and short waits alternating, corners passed without stopping */
export function posts(l,c){if(!l||l.length<3)return null;let cx=0,cz=0;for(const p of l){cx+=p.x/l.length;cz+=p.z/l.length}if(c){cx=c.x;cz=c.z}let n=0;return l.map((p,i)=>{const q=l[(i+1)%l.length],go=Math.atan2(q.x-p.x,q.z-p.z),out=Math.hypot(p.x-cx,p.z-cz)>1?Math.atan2(p.x-cx,p.z-cz):go;return{x:p.x,z:p.z,wait:p.post?(n++%2?2.5:4.5):0,look:p.post?out:go}})}
