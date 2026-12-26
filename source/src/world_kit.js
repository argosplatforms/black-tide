// Construction kit for world.js: walls with real openings, corrugated tile roofs, thatch, props (agent LAND)
import * as THREE from 'three';
import { rng, noise2, lerp, clamp } from './util.js';
import { Batch } from './world_batch.js';
import { TS } from './world_mats.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { heightMap } from './climb.js';
const PI=Math.PI,V=(x,y,z)=>new THREE.Vector3(x,y,z),_q=new THREE.Quaternion(),_e=new THREE.Euler();
const mat=(p=[0,0,0],r=[0,0,0],s=1)=>new THREE.Matrix4().compose(V(...p),new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),typeof s==='object'?V(...s):V(s,s,s));
/** box spanning coordinates, uv by position in metres/TS ; grain: axis the texture v runs along ('x','y','z') */
export function pbox(x0,x1,y0,y1,z0,z1,ts,grain='y',uo=0,vo=0){const g=new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0);g.translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
  for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),nx=Math.abs(n.getX(i))>.5,ny=Math.abs(n.getY(i))>.5;let a,b;
    if(grain==='y'){b=ny?Z:Y;a=nx?Z:X}else if(grain==='x'){b=nx?Y:X;a=ny?Z:nx?Z:Y}else{b=Z;a=nx?Y:X;if(!nx&&!ny){b=Y}}
    u.setXY(i,a/ts+uo,b/ts+vo)}return g}
export class Kit{
  constructor(world){this.w=world;this.b=new Batch();this.M=new THREE.Matrix4();this.ry=0;this.R=rng(9)}
  at(x,y,z,ry,fn){const o=this.M,r=this.ry;this.M=o.clone().multiply(mat([x,y,z],[0,ry,0]));this.ry=r+ry;fn();this.M=o;this.ry=r}
  add(k,g,o={}){const l=o.m||mat(o.p,o.r,o.s);this.b.add(k,uvFit(k,g,l),{c:o.c,L:o.L,m:this.M.clone().multiply(l)});return this}
  /** centred box w,h,d at (x,y,z): grain follows the longest side */
  box(k,w,h,d,x,y,z,o={}){const g=o.grain||(w>=h&&w>=d?'x':h>=d?'y':'z');return this.add(k,pbox(-w/2,w/2,-h/2,h/2,-d/2,d/2,TS[k]||1,g,this.R()*3,this.R()*3),{p:[x,y,z],r:o.r,c:o.c})}
  rod(k,a,b,r,o={}){const A=V(...a).applyMatrix4(this.M),B=V(...b).applyMatrix4(this.M);this.b.rod(k,A.toArray(),B.toArray(),r,{ur:k==='rope'?1:Math.max(1,Math.round(6.28*r/(TS[k]||1))),uv:1/(TS[k]||1),...o});return this}
  pt(x,y,z){return V(x,y,z).applyMatrix4(this.M)}
  solid(x,z,hx,hz,y0,y1){const p=this.pt(x,0,z);this.w.colliders.push({x:p.x,z:p.z,hx,hz,rot:this.ry,y0:p.y+y0,y1:p.y+y1})}
  round(x,z,r,y0=-1,y1=2){const p=this.pt(x,0,z);this.w.colliders.push({x:p.x,z:p.z,r,y0:p.y+y0,y1:p.y+y1})}
  /** walkable floor; ramps along local z from y (at -hz) to y2 (at +hz) */
  floor(x,z,hx,hz,y,y2=y,tag){const p=this.pt(x,0,z);const f={x:p.x,z:p.z,hx,hz,s:Math.sin(this.ry),c:Math.cos(this.ry),y:p.y+y,y2:p.y+y2,on:true,rr:Math.hypot(hx,hz)};this.w.floors.push(f);return f}
  /* ---- climbing data (all k-local, stored in world space); see climb.js for the record shapes ---- */
  _s(o,x,y,z,ry=0){if(!this.w.surf)return null;const p=this.pt(x,y,z),a=this.ry+ry;o.x=p.x;o.z=p.z;o.y=p.y;o.s=Math.sin(a);o.c=Math.cos(a);o.rr=Math.hypot(o.hx||o.r,o.hz||0);this.w.surf.push(o);return o}
  /** walkable top (floorAt only, groundAt never sees it); y2 = height at +hz */
  flat(x,z,hx,hz,y,y2=y,tag){const o=this._s({t:0,hx,hz,tag},x,y,z);if(o)o.y2=o.y+y2-y;return o}
  disc(x,z,r,y,tn=0,tag){return this._s({t:2,r,tn,tag},x,y,z)}
  /** pitched roof: eave height y, half length hx, run hz, slope tn, ridge along local x (ry turns it) */
  pitched(hx,hz,y,tn,{hip=false,th=false,ry=0,x=0,z=0}={}){return this._s({t:1,hx,hz,tn,hip,th,tag:th?'thatch':'tile'},x,y,z,ry)}
  hmap(g,M){if(!this.w.surf)return;const h=heightMap(g,this.M.clone().multiply(M||new THREE.Matrix4()));if(h){h.tag='rock';this.w.surf.push(h)}}
  /** hand hold from a to b; (nx,nz) k-local direction away from the wall */
  ledge(a,b,nx,nz,kind='ledge'){const L=this.w.ledges;if(!L)return;const A=this.pt(...a),B=this.pt(...b),c=Math.cos(this.ry),s=Math.sin(this.ry);L.push({ax:A.x,ay:A.y,az:A.z,bx:B.x,by:B.y,bz:B.z,nx:nx*c+nz*s,nz:-nx*s+nz*c,kind})}
  /** climbable strip whose outward normal is +z turned by ry; o: x1,z1,w1 (lean), to */
  face(x,z,y0,y1,w,ry=0,kind='stone',o={}){const L=this.w.faces;if(!L)return;const A=this.pt(x,y0,z),B=this.pt(o.x1??x,y1,o.z1??z),a=this.ry+ry,f={x:A.x,z:A.z,y0:A.y,y1:B.y,w,nx:Math.sin(a),nz:Math.cos(a),kind};if(o.x1!=null||o.z1!=null){f.x1=B.x;f.z1=B.z}if(o.w1)f.w1=o.w1;if(o.to){const t=this.pt(...o.to);f.to=[t.x,t.y,t.z]}L.push(f);return f}
  /** walkable line (beam, rope): the axis runs a..b */
  line(a,b,r=.12,o={}){const L=this.w.beams;if(!L)return;const A=this.pt(...a),B=this.pt(...b);L.push({a:[A.x,A.y,A.z],b:[B.x,B.y,B.z],r,...o})}
  vp(x,y,z,name,look=0,o={}){const p=this.pt(x,y,z);this.w.vps?.push({x:p.x,y:p.y,z:p.z,name,look:this.ry+look,...o})}
  lamp(x,y,z,i=1){const p=this.pt(x,y,z);this.w.lamps.push([p.x,p.y,p.z,i])}
}
/** three's own round shapes come with one picture wrapped once round them. On anything big that is a smear: give such a shape as many repeats as it has metres, and lay the ends of drums out flat. Shapes with their own layout are left alone */
const FITK=new Set(['stone','planks','timber','plaster','tile','thatch','brick','ashlar','cut','slate','copper','coral']),UVC=new Map(),_len=(e,i)=>Math.hypot(e[i],e[i+1],e[i+2]);
function uvFit(key,g,l){if(!FITK.has(key)||!g||!/^(Cylinder|Cone|Sphere|Lathe)Geometry$/.test(g.type||''))return g;const ts=TS[key],u=g.attributes.uv,p=g.attributes.position;if(!ts||!u)return g;if(g._um===undefined){let m=0;for(let i=0;i<u.array.length;i++)if(u.array[i]>m)m=u.array[i];g._um=m}if(g._um>1.02)return g;if(!g.boundingBox)g.computeBoundingBox();
  const b=g.boundingBox,e=l.elements,sx=_len(e,0),sy=_len(e,4),sz=_len(e,8),dx=(b.max.x-b.min.x)*sx,dy=(b.max.y-b.min.y)*sy,dz=(b.max.z-b.min.z)*sz,drum=/^C/.test(g.type),C=Math.PI*(dx+dz)/2,H=drum?Math.hypot(dy,Math.abs((g.parameters?.radiusBottom??g.parameters?.radius??0)-(g.parameters?.radiusTop??0))*sx):Math.hypot(dy,Math.max(dx,dz)/2);if(C<ts*2.2&&H<ts*2.2)return g;
  const su=Math.max(1,Math.round(C/ts)),sv=Math.max(1,Math.round(H/ts*2)/2),id=g.uuid+ts+'_'+su+'_'+sv+'_'+sx.toFixed(1);let q=UVC.get(id);if(q)return q;if(!g.attributes.normal)g.computeVertexNormals();const n=g.attributes.normal,a=new Float32Array(u.count*2);let caps=drum&&g.parameters?.openEnded===false;const N0=caps?((g.parameters.radialSegments+1)*(g.parameters.heightSegments+1)):1e9;
  for(let i=0;i<u.count;i++){if(i>=N0){a[i*2]=p.getX(i)*sx/ts;a[i*2+1]=p.getZ(i)*sz/ts}else{a[i*2]=u.getX(i)*su;a[i*2+1]=u.getY(i)*sv}}
  q=new THREE.BufferGeometry();q.setAttribute('position',p);q.setAttribute('normal',n);if(g.attributes.color)q.setAttribute('color',g.attributes.color);q.setAttribute('uv',new THREE.BufferAttribute(a,2));if(g.index)q.setIndex(g.index);UVC.set(id,q);return q}
/* ---------- walls ---------- */
const T=.3;
/** wall in XY plane, outer face z=0, centred on x ; ops:[{x,y,w,h}] become true holes */
export function wall(k,key,W,H,ops,{c,y0=0,uo=0}={}){const ts=TS[key],xs=[-W/2,W/2];for(const o of ops)xs.push(o.x-o.w/2,o.x+o.w/2);xs.sort((a,b)=>a-b);
  for(let i=0;i+1<xs.length;i++){const a=xs[i],b=xs[i+1];if(b-a<.005)continue;const m=(a+b)/2,cv=ops.filter(o=>Math.abs(o.x-m)<o.w/2).sort((p,q)=>p.y-q.y);let y=0;
    for(const o of cv){if(o.y-y>.005)k.add(key,pbox(a,b,y,o.y,-T,0,ts,'y',uo,y0/ts),{c});y=o.y+o.h}
    if(H-y>.005)k.add(key,pbox(a,b,y,H,-T,0,ts,'y',uo,y0/ts),{c})}}
const shutterG=()=>{};
export function windowIn(k,o,st){const{x,y,w,h}=o,fc=st.trim??0xcbbfa6,sc=st.shut??0x2f6f6a,R=k.R;
  // frame + muntins inside the reveal
  const z=-.14,f=.07;for(const[a,b,c,d]of[[x,y+f/2,w,f],[x,y+h-f/2,w,f]])k.box('timber',c,d,.09,a,b,z,{c:fc});for(const s of[-1,1])k.box('timber',f,h,.09,x+s*(w/2-f/2),y+h/2,z,{c:fc});
  k.box('timber',.04,h,.05,x,y+h/2,z,{c:fc});for(let i=1;i<3;i++)k.box('timber',w,.035,.05,x,y+h*i/3,z,{c:fc});
  const lit=R()<(st.lit??.72)?.55+R()*.6:.03;k.add('glass',new THREE.PlaneGeometry(w-.08,h-.08),{p:[x,y+h/2,z-.02],c:new THREE.Color().setRGB(lit,R(),R(),THREE.LinearSRGBColorSpace)});
  if(!o.noSill){k.box('stone',w+.34,.11,.26,x,y-.055,.0,{c:0xf0e6d2});k.ledge([x-w/2-.12,y,.13],[x+w/2+.12,y,.13],0,1,'sill')}if(!o.noSill&&h<1.6&&w<1.3){/* some sills carry a box of flowers; which ones hangs on where they are, not on the dice */const P=k.pt(x,y,0),u=Math.abs(Math.sin(P.x*12.9+P.y*7.7+P.z*4.1)*43758.5)%1;if(u<.34)winBox(k,x,y,w,u)}k.ledge([x-w/2-.14,y+h+.17,.06],[x+w/2+.14,y+h+.17,.06],0,1,'beam');k.box('timber',w+.36,.17,.14,x,y+h+.085,-.01,{c:st.beam??0x6b4a30});
  if(st.shut!==null)for(const s of[-1,1]){const sw=w/2+.02,op=.10+R()*.35;k.at(x+s*(w/2+.02),y,.03,s>0?-op:op,()=>{const cx=s*sw/2;for(const q of[-1,1])k.box('timber',.065,h,.05,cx+q*(sw/2-.032),h/2,.03,{c:sc});for(const q of[.035,.5,.965])k.box('timber',sw-.1,.075,.05,cx,h*q,.03,{c:sc});
      const n=Math.round(h/.115),sg=once('sl'+sw.toFixed(2),()=>new THREE.PlaneGeometry(sw-.12,.12));for(let i=1;i<n;i++)if(Math.abs(i/n-.5)>.05)k.add('timber',sg,{p:[cx,h*i/n,.034],r:[-.5,0,0],c:sc})})}}
/** window box: earth, leaves and blooms hanging over the edge */
function winBox(k,x,y,w,u){const bc=[0x8a4a34,0x5a6a54,0x7a5a3c,0xc8805a][u*12|0]??0x7a5a3c,fc=[[0xd8433a,0xe8762c],[0xe88ab0,0xf4f0e6],[0xf0c23c,0xf4f0e6],[0x9a5ac0,0xe88ab0]][(u*97|0)%4],lf=once('wbl',()=>{const g=new THREE.IcosahedronGeometry(1,0);g.deleteAttribute('uv');g.deleteAttribute('normal');const q=mergeVertices(g,1e-3);q.computeVertexNormals();return q}),W=w+.06;k.box('planks',W,.2,.2,x,y+.06,.16,{c:bc,grain:'x'});for(const s of[-1,1])k.box('timber',.05,.1,.2,x+s*W*.36,y-.08,.14,{c:0x4a3828});for(let i=0;i<5;i++){const X=x-W/2+W*(i+.5)/5,q=((u*31+i*.37)%1);k.add('cloth',lf,{p:[X,y+.2+q*.05,.17],s:[.13,.1+q*.04,.12],r:[q*3,i,0],c:[0x3f6a2c,0x54803a,0x4a7434][i%3]});if(i%2==0)k.add('cloth',lf,{p:[X+.04,y+.06-q*.08,.29],s:[.08,.13,.06],r:[i,q,0],c:0x4a7434})}for(let i=0;i<8;i++){const X=x-W/2+W*(i+.5)/8,q=((u*53+i*.61)%1);k.add('cloth',lf,{p:[X,y+.24+q*.1,.17+(q-.5)*.18],s:.038+.018*q,r:[i,q*4,0],c:fc[i%2]})}}
export function doorIn(k,o,st){const{x,y,w,h}=o,dc=st.door??0x6d4a2e;k.add('planks',pbox(-w/2+.05,w/2-.05,0,h-.05,-.035,.035,TS.planks*.75,'y',k.R(),k.R()),{p:[x,y,-.13],c:dc});
  for(const s of[-1,1])k.box('timber',.10,h,.2,x+s*(w/2-.03),y+h/2,-.08,{c:st.beam??0x6b4a30});k.box('timber',w+.4,.2,.36,x,y+h+.07,-.10,{c:st.beam??0x6b4a30});
  for(const yy of[.35,h*.5,h-.42])k.box('metal',w*.72,.055,.02,x-w*.1,y+yy,-.088,{c:0x2b2a2a});k.add('metal',new THREE.TorusGeometry(.065,.014,5,12),{p:[x+w*.32,y+h*.47,-.075],c:0x3a3632});
  k.ledge([x-w/2-.18,y+h+.17,.08],[x+w/2+.18,y+h+.17,.08],0,1,'beam');k.box('stone',w+.5,.16,.62,x,y-.08,.18,{c:0xe6dcc8})}
export function quoins(k,w,d,H,c=0xe9dfc9){const n=Math.floor(H/.38);for(const sx of[-1,1])for(const sz of[-1,1])for(let i=0;i<n;i++){const l=i%2?.62:.36,m=i%2?.36:.62;k.box('stone',l,.36,m,sx*(w/2-l/2+.035),i*.38+.19,sz*(d/2-m/2+.035),{c,grain:'y'})}}
/* ---------- roofs ---------- */
/** corrugated tile panel: X along eave, Y up slope, Z outward */
function tilePanel(k,L,len,M,c){const n=Math.max(4,Math.round(L/.25)*4),P=[],U=[],I=[];for(let i=0;i<=n;i++){const x=-L/2+L*i/n,f=(i%4)/4,z=.075*Math.pow(Math.sin(f*PI),.7),l=Math.max(.001,len(x));P.push(x,0,z,x,l,z);const u=Math.round(i/4*1000)/1000/8;U.push(u,0,u,l/TS.tile);if(i){const a=i*2-2;I.push(a,a+2,a+3,a,a+3,a+1)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();k.add('tile',g,{m:M,c,L:1});
  {const p=[],u=[],id=[],N=6;for(let i=0;i<=N;i++){const x=-L/2+L*i/N,l=Math.max(.001,len(x));p.push(x,0,.05,x,l,.05);u.push((x+L/2)/2,0,(x+L/2)/2,l/TS.tile);if(i){const a=i*2-2;id.push(a,a+2,a+3,a,a+3,a+1)}}const s=new THREE.BufferGeometry();s.setAttribute('position',new THREE.Float32BufferAttribute(p,3));s.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));s.setIndex(id);s.computeVertexNormals();k.add('tile',s,{m:M,c,L:2})}
  // boarded soffit
  const p=[],u=[],id=[],N=10;for(let i=0;i<=N;i++){const x=-L/2+L*i/N,l=Math.max(.001,len(x));p.push(x,0,-.06,x,l,-.06);u.push(x/1.8,0,x/1.8,l/1.8);if(i){const a=i*2-2;id.push(a,a+3,a+2,a,a+1,a+3)}}
  const s=new THREE.BufferGeometry();s.setAttribute('position',new THREE.Float32BufferAttribute(p,3));s.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));s.setIndex(id);s.computeVertexNormals();k.add('planks',s,{m:M,c:0x9a7a58})}
export function ridge(k,a,b,c=0xd9a184){const A=V(...a),B=V(...b),L=A.distanceTo(B),n=Math.max(1,Math.round(L/.42));if(L<.05)return;/* a pointed roof has no ridge */for(let i=0;i<n;i++){const p=A.clone().lerp(B,i/n),q=A.clone().lerp(B,(i+1.12)/n);k.rod('tile',p.toArray(),q.toArray(),.15,{r2:.12,seg:8,c,cap:1})}}
/** roof over W(x) × D(z), wall top at y ; hip or gable with ridge along x */
export function roof(k,W,D,y,{pitch=.6,o=.65,hip=true,c=0xffffff,gableKey,gableC,shedOnly}={}){
  const tn=Math.tan(pitch),cs=Math.cos(pitch),sn=Math.sin(pitch),run=D/2+o,ye=y-o*tn+.12,L=W+2*o,rh=run*tn,rl=hip?Math.max(0,L/2-run):L/2;
  for(const s of[0,PI])k.at(0,0,0,s,()=>{const M=new THREE.Matrix4().makeBasis(V(1,0,0),V(0,sn,-cs),V(0,cs,sn)).setPosition(0,ye,run);
    tilePanel(k,L,hip?x=>Math.min(run,L/2-Math.abs(x))/cs:()=>run/cs,M,c);
    k.box('timber',L,.15,.05,0,ye-.09,run-.03,{c:0x5d4230});const n=Math.round(W/.75);for(let i=0;i<=n;i++)k.box('timber',.09,.13,o+.25,-W/2+W*i/n,ye+(o/2)*tn-.17,run-o/2+.02,{r:[pitch,0,0],c:0x5d4230})});
  if(hip)for(const s of[PI/2,-PI/2])k.at(0,0,0,s,()=>{const LL=D+2*o,M=new THREE.Matrix4().makeBasis(V(1,0,0),V(0,sn,-cs),V(0,cs,sn)).setPosition(0,ye,L/2);tilePanel(k,LL,x=>Math.min(run,LL/2-Math.abs(x))/cs,M,c);
    k.box('timber',LL,.15,.05,0,ye-.09,L/2-.03,{c:0x5d4230});const n=Math.round(D/.75);for(let i=0;i<=n;i++)k.box('timber',.09,.13,o+.25,-D/2+D*i/n,ye+(o/2)*tn-.17,L/2-o/2+.02,{r:[pitch,0,0],c:0x5d4230})});
  k.pitched(L/2,run,ye+.06,tn,{hip});for(const s of[-1,1])k.ledge([-L/2+.05,ye+.06,s*(run+.02)],[L/2-.05,ye+.06,s*(run+.02)],0,s,'eave');for(const s of[-1,1])if(hip)k.ledge([s*(L/2+.02),ye+.06,-run+.05],[s*(L/2+.02),ye+.06,run-.05],s,0,'eave');else for(const q of[-1,1])k.ledge([s*(L/2+.02),ye+.08,q*run],[s*(L/2+.02),ye+rh+.05,q*.1],s,0,'eave');
  const top=ye+rh+.06;ridge(k,[-rl,top,0],[rl,top,0]);
  if(hip)for(const sx of[-1,1])for(const sz of[-1,1])ridge(k,[sx*L/2,ye+.05,sz*run],[sx*rl,top,0]);
  else for(const sx of[-1,1]){for(const sz of[-1,1]){k.rod('timber',[sx*(L/2-.03),ye-.10,sz*run],[sx*(L/2-.03),top-.17,0],.085,{seg:4,c:0x5d4230});ridge(k,[sx*(L/2-.04),ye+.03,sz*run],[sx*(L/2-.04),top-.02,0])}
    if(gableKey){const sh=new THREE.Shape();const g0=(D/2)*tn;sh.moveTo(-D/2,0);sh.lineTo(D/2,0);sh.lineTo(0,g0);const g=new THREE.ExtrudeGeometry(sh,{depth:T,bevelEnabled:false});const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)/TS[gableKey],(u.getY(i)+y)/TS[gableKey]);
      k.add(gableKey,g,{p:[sx>0?W/2-T:-W/2+T,y,0],r:[0,sx>0?PI/2:-PI/2,0],c:gableC})}}
  return top}
/** single slope tile roof (porch): attached at z=0,y rising toward the wall */
export function leanTo(k,W,D,yLow,pitch,c){const cs=Math.cos(pitch),sn=Math.sin(pitch),M=new THREE.Matrix4().makeBasis(V(1,0,0),V(0,sn,-cs),V(0,cs,sn)).setPosition(0,yLow,D);tilePanel(k,W,()=>D/cs,M,c);k.flat(0,D/2,W/2,D/2,yLow+D*Math.tan(pitch)+.06,yLow+.06,'tile');k.ledge([-W/2+.05,yLow+.06,D+.02],[W/2-.05,yLow+.06,D+.02],0,1,'eave');for(const s of[-1,1])k.ledge([s*W/2,yLow+.08,D],[s*W/2,yLow+D*Math.tan(pitch)+.08,0],s,0,'eave');k.box('timber',W,.15,.05,0,yLow-.09,D-.03,{c:0x5d4230});for(const s of[-1,1])ridge(k,[s*(W/2-.05),yLow+.04,D],[s*(W/2-.05),yLow+D*Math.tan(pitch)+.04,0])}
export function thatchRoof(k,W,D,y,{pitch=.75,o=.6,c=0xffffff,hip=.6}={}){const tn=Math.tan(pitch),cs=Math.cos(pitch),run=D/2+o,ye=y-o*tn+.1,L=W+2*o,R=k.R,sd=R()*99;
  for(const s of[1,-1]){const nx=16,ny=7,g=new THREE.BoxGeometry(1,1,1,nx,ny,1),p=g.attributes.position,u=g.attributes.uv,nn=g.attributes.normal;
    for(let i=0;i<p.count;i++){const a=p.getX(i)*2,b=p.getY(i)+.5,t=p.getZ(i)+.5,hw=(L/2)*(1-hip*.38*b*b);let x=a*hw,q=b*run;const nz=noise2(x*1.7+sd,b*7+s*3)-.5;const sag=-.12*Math.sin(b*PI);const zz=run-q+(b<.01?nz*.14:0),yy=ye+q*tn+sag+(t>.5?.16+nz*.13:-.12)+(b<.01&&t>.5?-.06:0)+(b>.99?.03:0);
      p.setXYZ(i,x,yy,s*(zz+(t>.5?.10:0)*(b<.99?1:0)));u.setXY(i,x/TS.thatch,(q/cs)/TS.thatch)}
    if(s<0){const id=g.index.array;for(let i=0;i<id.length;i+=3){const t=id[i];id[i]=id[i+1];id[i+1]=t}}
    g.computeVertexNormals();k.add('thatch',g,{c});
    const st=new THREE.ConeGeometry(.045,.5,3,1,true);for(let i=0;i<L*7;i++){const x=(R()-.5)*L*.99;k.add('thatch',st,{p:[x,ye-.12+R()*.12,s*(run+.05+R()*.06)],r:[PI+s*(.5+R()*.3),0,(R()-.5)*.35],c:new THREE.Color(c).multiplyScalar(.75+R()*.45).getHex()})}
    for(const e of[-1,1])for(let i=0;i<run*7;i++){const b=R();k.add('thatch',st,{p:[e*((L/2)*(1-hip*.38*b*b)+.05),ye+b*run*tn+.02,s*(run-b*run)],r:[PI+(R()-.5)*.3+s*.4,0,e*(.55+R()*.3)],c:new THREE.Color(c).multiplyScalar(.7+R()*.45).getHex()})}}
  k.pitched(L/2,run+.08,ye+.19,tn*run/(run+.08),{th:hip>.5});for(const s of[-1,1]){k.ledge([-L/2+.1,ye+.16,s*(run+.08)],[L/2-.1,ye+.16,s*(run+.08)],0,s,'eave');for(const q of[-1,1])k.ledge([s*L/2,ye+.2,q*run],[s*L/2*(1-hip*.38),ye+run*tn+.18,q*.15],s,0,'eave')}
  const top=ye+run*tn+.17;for(let i=0;i<9;i++){const h=(L/2)*(1-hip*.38)*.97,x0=-h+2*h*i/9;k.rod('thatch',[x0-.05,top-.03,0],[x0+2*h/9+.05,top-.03,0],.21+.03*(i%2),{seg:8,c,cap:1})}
  for(let i=0;i<5;i++){const h=(L/2)*(1-hip*.38)*.8,x=-h+2*h*i/4;for(const s of[1,-1])k.rod('timber',[x-s*.12,top+.28,-s*.12],[x+s*.1,top-.42,s*.62],.03,{seg:5,c:0x7a6044})}return top}
/* ---------- props ---------- */
const memo={},once=(n,f)=>memo[n]??=f();
export function barrel(k,x,y,z,s=1,o={}){const g=once('bar',()=>{const pr=[[0,.0],[.27,.0],[.29,.02],[.335,.22],[.355,.45],[.335,.68],[.29,.88],[.265,.90],[.262,.86],[0,.86]].map(a=>new THREE.Vector2(...a)),q=new THREE.LatheGeometry(pr,14);const u=q.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*1.33,u.getY(i)*.6);return q}),h=(yy,r)=>once('hp'+yy,()=>new THREE.CylinderGeometry(r,r,.045,14,1,true));
  const m=mat([x,y,z],o.r||[0,k.R()*6,0],s),c=o.c??[0xa87b50,0x9a6e47,0xb58a5e][k.R()*3|0];k.add('planks',g,{m,c});for(const[yy,r]of[[.08,.312],[.26,.347],[.64,.347],[.82,.312]])k.add('metal',h(yy,r),{m:m.clone().multiply(mat([0,yy,0])),c:0x3b3734});if(!o.r)k.disc(x,z,.34*s,y+.9*s);if(!o.nc){if(o.r){const p=V(0,.45*s,0).applyMatrix4(mat([0,0,0],o.r)),l=Math.hypot(p.x,p.z);k.at(x+p.x,y+p.y,z+p.z,Math.atan2(p.x,p.z),()=>k.solid(0,0,.33*s,Math.max(.33*s,l),-.36*s-.2,.34*s))}else k.round(x,z,.36*s,y-(Math.abs(y)<.3?.5:.04),y+.9*s)}}
export function crate(k,x,y,z,s=.8,ry=0,o={}){const c=o.c??[0xb08a5c,0x9d7a52,0xc09a68][k.R()*3|0];k.at(x,y,z,ry,()=>{k.add('planks',pbox(-s/2,s/2,0,s,-s/2,s/2,TS.planks,'x',k.R(),k.R()),{c});const e=s*.105,h=s/2+.012;for(const a of[-1,1]){for(const b of[-1,1]){k.box('timber',e,s+.02,e,a*(h-e/2),s/2,b*(h-e/2),{c:0x8a6a46});k.box('timber',s-e*2+.02,e,.03,0,s/2+a*(s/2-e/2),b*(h-.012),{c:0x8a6a46});k.box('timber',.03,e,s-e*2+.02,b*(h-.012),s/2+a*(s/2-e/2),0,{c:0x8a6a46})}k.box('timber',s*1.18,e*.9,.028,0,s/2,a*(h-.016),{r:[0,0,.785*a],c:0x8a6a46})}k.flat(0,0,s/2,s/2,s+.01,s+.01,'wood');if(!o.nc)k.solid(0,0,s/2,s/2,-.5,s);else if(s>=.6)k.solid(0,0,s/2-.03,s/2-.03,.06,s)})}
export function sack(k,x,y,z,s=.35,c=0xc9b48a){const g=once('sk',()=>{const q=new THREE.SphereGeometry(1,10,8),p=q.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),n=1+.16*(noise2(X*2+5,Z*2+Y*2)-.5)*2;p.setXYZ(i,X*n*(Y<0?1.08:1-.25*Y),Math.max(Y*.8,-.55),Z*n*(Y<0?1.08:1-.25*Y))}q.computeVertexNormals();return q});k.add('cloth',g,{p:[x,y+s*.52,z],s:[s,s,s*.8],r:[0,k.R()*6,(k.R()-.5)*.2],c});if(s>=.33)k.round(x,z,s*.86,y-.05,y+s*1.25);k.add('cloth',once('kn',()=>new THREE.ConeGeometry(.24,.42,7,1,true)),{p:[x,y+s*1.32,z],r:[PI,0,0],s,c})}
export function coil(k,x,y,z,r=.32,c=0xffffff){const g=once('co',()=>{const q=new THREE.TorusGeometry(1,.14,6,20);const u=q.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getY(i)*1,u.getX(i)*30);return q});for(let i=0;i<4;i++)k.add('rope',g,{p:[x+(k.R()-.5)*.03,y+.045+i*.075*(r/.32),z],r:[PI/2,0,k.R()*6],s:r*(1-.05*(i%2)),c});for(let i=0;i<2;i++)k.add('rope',g,{p:[x,y+.045,z],r:[PI/2,0,1],s:r*(.72-i*.28),c})}
export function basket(k,x,y,z,r,cs,n=12){k.add('rope',once('bk',()=>{const q=new THREE.CylinderGeometry(1,.78,.62,12,2,true),u=q.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getY(i)*2,u.getX(i)*24);return q}),{p:[x,y+.31*r,z],s:r,c:0xd9b27a});k.add('rope',once('bt',()=>new THREE.TorusGeometry(1,.07,5,14)),{p:[x,y+.62*r,z],r:[PI/2,0,0],s:r,c:0xe0bd86});
  k.add('cloth',once('bd',()=>new THREE.CircleGeometry(.95,10)),{p:[x,y+.42*r,z],r:[-PI/2,0,0],s:r,c:0x3a2a18});const f=once('fr',()=>new THREE.IcosahedronGeometry(1,1));for(let i=0;i<n;i++){const a=i*2.4,q=Math.sqrt(i/n)*r*.78;k.add('cloth',f,{p:[x+Math.cos(a)*q,y+.62*r+(1-i/n)*r*.28,z+Math.sin(a)*q],s:r*.24,c:cs[i%cs.length]})}}
export function lantern(k,x,y,z,s=1,i=1){for(const a of[0,1,2,3]){const c=Math.cos(a*PI/2+.785)*.085*s,d=Math.sin(a*PI/2+.785)*.085*s;k.rod('metal',[x+c,y-.13*s,z+d],[x+c*.8,y+.13*s,z+d*.8],.009*s,{seg:4,c:0x2a2726})}
  k.add('metal',once('lc',()=>new THREE.ConeGeometry(.14,.11,8)),{p:[x,y+.18*s,z],s,c:0x2f2b29});k.add('metal',once('lb',()=>new THREE.CylinderGeometry(.12,.13,.035,8)),{p:[x,y-.14*s,z],s,c:0x2f2b29});k.add('metal',once('lr',()=>new THREE.TorusGeometry(.04,.008,4,8)),{p:[x,y+.26*s,z],s,c:0x2f2b29});
  k.add('lamp',once('lg',()=>new THREE.CylinderGeometry(.062,.075,.22,8)),{p:[x,y,z],s,c:0xffa845});if(i)k.lamp(x,y,z,i)}
export function lampPost(k,x,y,z,ry=0,i=1){k.at(x,y,z,ry,()=>{k.box('timber',.15,3.1,.15,0,1.45,0,{c:0x6b4d33});k.box('stone',.42,.4,.42,0,.05,0,{c:0xd8cdb8});k.box('timber',.09,.09,.85,0,2.85,.33,{c:0x6b4d33});k.rod('timber',[0,2.35,.06],[0,2.82,.5],.035,{seg:4,c:0x6b4d33});k.rod('metal',[0,2.82,.66],[0,2.68,.66],.01,{seg:4,c:0x222222});lantern(k,0,2.45,.66,1.15,i);k.round(0,0,.18,-.5,3)})}
export function rowboat(k,x,y,z,ry,{c=0xb98e60,trim=0x2f6a73,oars=true,tilt=0}={}){const L=4.4,nz=12,na=8,hw=t=>.80*Math.pow(Math.sin(PI*clamp(.10+t*.80,0,1)),.62)*(t>.93?1-(t-.93)*9:1),dp=t=>.02+.32*Math.pow(Math.abs(t-.45)*1.75,2.6),sh=t=>.62+.30*Math.pow(Math.abs(t-.45)*1.75,2);
  const mk=(off)=>{const P=[],U=[],I=[];for(let i=0;i<=nz;i++){const t=i/nz;for(let j=0;j<=na;j++){const a=j/na*2-1,q=Math.abs(a),w=Math.max(.012,hw(t)-off),X=Math.sign(a)*w*Math.pow(Math.sin(q*PI/2),.75),Y=lerp(dp(t)+off,sh(t),Math.pow(1-Math.cos(q*PI/2),.85));P.push(X,Y,(t-.5)*L);U.push((q*1.1)/1.8+.03,(t*L)/TS.planks);if(i&&j){const b=(i-1)*(na+1)+j-1;off?I.push(b,b+na+1,b+na+2,b,b+na+2,b+1):I.push(b,b+na+2,b+na+1,b,b+1,b+na+2)}}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();return g};
  k.at(x,y,z,ry,()=>{const M=mat([0,0,0],[0,0,tilt]),o0=k.M;k.M=o0.clone().multiply(M);k.add('planks',once('rb0',()=>mk(0)),{c});k.add('planks',once('rb1',()=>mk(.05)),{c});
    for(const s of[-1,1])for(let i=0;i<nz;i++){const a=i/nz,b=(i+1)/nz;k.rod('timber',[s*(hw(a)-.02),sh(a)+.01,(a-.5)*L],[s*(hw(b)-.02),sh(b)+.01,(b-.5)*L],.042,{seg:5,c:trim})}
    for(const t of[.25,.48,.72])k.box('timber',hw(t)*2-.08,.04,.24,0,.44,(t-.5)*L,{c:0xc9a274});k.box('timber',.08,.75,.1,0,.55,L/2-.05,{r:[-.25,0,0],c:trim});k.box('timber',hw(0)*2,.5,.05,0,.7,-L/2,{c:trim});
    for(let i=1;i<8;i++){const t=i/8.2+.03;for(const s of[-1,1])k.rod('timber',[s*(hw(t)-.07),sh(t)-.03,(t-.5)*L],[s*hw(t)*.35,dp(t)+.10,(t-.5)*L],.022,{seg:4,c:0x9b7850})}
    if(oars)for(const s of[-1,1]){k.rod('timber',[s*.25,.52,-1.5],[s*.32,.56,1.35],.024,{c:0xd2b083});k.box('timber',.14,.02,.55,s*.33,.565,1.6,{c:0xd2b083})}k.M=o0;k.solid(0,0,.75,2.1,-.5,.9)})}
export function cannon(k,x,y,z,ry){const g=once('cn',()=>new THREE.LatheGeometry([[0,-.98],[.05,-.97],[.075,-.9],[.05,-.85],[.17,-.80],[.21,-.76],[.205,-.55],[.215,-.52],[.215,-.47],[.19,-.45],[.175,0],[.185,.02],[.185,.07],[.165,.09],[.135,.85],[.155,.93],[.165,1.0],[.14,1.06],[.085,1.06],[.075,.8],[0,.8]].map(a=>new THREE.Vector2(...a)),14));
  k.at(x,y,z,ry,()=>{k.add('metal',g,{p:[0,.72,.25],r:[PI/2-.05,0,0],c:0x2c2b2d});for(const s of[-1,1]){k.box('timber',.1,.34,1.3,s*.25,.42,-.05,{c:0x8a3b2a});k.box('timber',.1,.16,.6,s*.25,.62,.2,{c:0x8a3b2a});for(const q of[-.5,.42])k.add('timber',once('wh',()=>{const w=new THREE.CylinderGeometry(.17,.17,.11,12);return w}),{p:[s*.36,.17,q],r:[0,0,PI/2],c:0x6a4a2e})}k.box('timber',.5,.12,1.2,0,.26,-.05,{c:0x7a3526});for(const q of[-.5,.42])k.rod('timber',[-.42,.17,q],[.42,.17,q],.045,{c:0x6a4a2e});
    const b=once('cb',()=>new THREE.SphereGeometry(.09,8,6));for(let i=0;i<10;i++){const l=i<6?0:i<9?1:2,j=i<6?i:i<9?i-6:0;k.add('metal',b,{p:[.85+(j%(3-l))*.18+l*.09,.09+l*.15,-.3+(l<2?(j/(3-l)|0):0)*.18+l*.09],c:0x2a2a2c})}k.solid(0,0,.42,1,-.5,1)})}
export function netRack(k,x,y,z,ry,W=4){k.at(x,y,z,ry,()=>{for(const s of[-1,1]){k.rod('timber',[s*W/2,-.5,0],[s*W/2+s*.06,2.2,0],.06,{c:0x8f7352});k.rod('timber',[s*W/2,1.6,0],[s*W/2,-.2,.9],.035,{c:0x8f7352});k.round(s*W/2,0,.12)}k.rod('timber',[-W/2-.3,2.1,0],[W/2+.3,2.1,0],.045,{c:0x8f7352});
  const g=new THREE.PlaneGeometry(W-.2,1.75,16,6),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){const X=p.getX(i),v=.5-p.getY(i)/1.75;p.setXYZ(i,X,2.1-v*(1.35+.35*Math.cos(X*2.1)),.05+.28*v*Math.sin(X*3.1)+v*v*.3);u.setXY(i,X*1.6,v*2.8)}g.computeVertexNormals();k.add('net',g);
  for(let i=0;i<8;i++)k.add('timber',once('fl',()=>new THREE.SphereGeometry(.06,6,5)),{p:[(i/7-.5)*(W-.4),2.03,.06],c:0xb8562f})})}
/** curved striped awning: X width, projects +Z from y1 (z=0) down to y0 (z=D) with scalloped valance */
export function awning(k,W,D,y1,y0,a,b){k.flat(0,D/2,W/2,D/2,y1-.07,y0-.03,'cloth');k.ledge([-W/2,y0,D],[W/2,y0,D],0,1,'eave');const nx=Math.round(W/.3),nz=5;for(let i=0;i<nx;i++){const c=new THREE.Color(i%2?a:b),P=[],U=[],N=[];const f=(x,t)=>[x,lerp(y1,y0,t)-.13*Math.sin(t*PI)*(.6+.4*Math.cos(x*4.2))-.05*Math.sin((x/W+.5)*PI),t*D];
    const x0=-W/2+W*i/nx,x1=x0+W/nx;const q=(A,B,C,E)=>{P.push(...A,...B,...C,...A,...C,...E);U.push(0,0,.2,0,.2,.3,0,0,.2,.3,0,.3)};
    for(let j=0;j<nz;j++)q(f(x0,j/nz),f(x0,(j+1)/nz),f(x1,(j+1)/nz),f(x1,j/nz));const e0=f(x0,1),e1=f(x1,1);for(let j=0;j<4;j++){const s=j/4,e=(j+1)/4,d=t=>.17+.10*Math.sin(t*PI);const A=[lerp(x0,x1,s),lerp(e0[1],e1[1],s),D],B=[lerp(x0,x1,e),lerp(e0[1],e1[1],e),D];q(A,[A[0],A[1]-d(s),D+.02],[B[0],B[1]-d(e),D+.02],B)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.computeVertexNormals();k.add('cloth',g,{c:c.getHex()})}}
export function stall(k,x,y,z,ry,a,b,goods){k.at(x,y,z,ry,()=>{const W=3.4,D=1.9;for(const sx of[-1,1]){k.box('timber',.1,2.75,.1,sx*W/2,1.3,-D/2,{c:0x7d5d3f});k.box('timber',.1,2.35,.1,sx*W/2,1.1,D/2,{c:0x7d5d3f});k.box('timber',.07,.07,D,sx*W/2,2.40,0,{c:0x7d5d3f,r:[.16,0,0]});k.round(sx*W/2,D/2,.1);k.round(sx*W/2,-D/2,.1)}
    k.box('timber',W+.2,.08,.08,0,2.66,-D/2,{c:0x7d5d3f});k.box('timber',W+.2,.08,.08,0,2.24,D/2,{c:0x7d5d3f});k.at(0,0,-D/2-.12,0,()=>awning(k,W+.45,D+.55,2.76,2.24,a,b));
    k.add('planks',pbox(-W/2,W/2,.86,.93,-.05,.85,TS.planks,'x'),{c:0xb99468});k.add('planks',pbox(-W/2+.06,W/2-.06,-.1,.86,.72,.78,TS.planks,'y'),{c:0xa07c55});for(const s of[-1,1])k.add('planks',pbox(-.03,.03,-.1,.86,0,.75,TS.planks,'y'),{p:[s*(W/2-.06),0,0],c:0xa07c55});
    k.solid(0,.4,W/2,.48,-.5,1);goods(k);lantern(k,W/2-.25,2.02,.6,.9,0)})}
/** displaced rock mass: f(dir)->radius multiplier */
export function rockMass(k,x,y,z,sx,sy,sz,{seed=1,seg=28,strata=1,c=0xffffff,shape,taper=0,rough=.3}={}){const g=new THREE.SphereGeometry(1,seg,Math.round(seg*.8)),p=g.attributes.position,R=rng(seed*7+3),pl=[];for(let i=0;i<13;i++){const a=R()*7,b=(R()-.4)*1.3;pl.push([V(Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)),.66+R()*.24])}
  const v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);if(shape)v.multiplyScalar(shape(v));else for(const[n,d]of pl){const e=v.dot(n)-d;if(e>0)v.addScaledVector(n,-e*.85)}
    const Y=v.y*sy,ang=Math.abs(v.x)+Math.abs(v.z);const n1=noise2(v.x*2.2*rough*4+seed*3.1+v.y,v.z*2.2*rough*4+9)-.5,st=noise2(Y*.55+seed,v.x*1.2+v.z*.9)-.5,n3=noise2(v.x*7+v.y*5+seed,v.z*7-v.y*6)-.5;const m=1+rough*(n1*.8+n3*.35)+st*.34*strata*rough*2,q=taper&&v.y>0?1-taper*Math.pow(v.y,.8):1;p.setXYZ(i,v.x*sx*m*q,Y*(1+n3*.05),v.z*sz*m*q)}
  g.computeVertexNormals();const n=p.count,nn=g.attributes.normal,row=seg+1;for(let j=0;j*row<n;j++){const a=j*row,b=a+seg;for(const q of['X','Y','Z']){const m=(nn['get'+q](a)+nn['get'+q](b))/2;nn['set'+q](a,m);nn['set'+q](b,m)}}
  k.hmap(g,mat([x,y,z]));k.add('rock',g,{p:[x,y,z],c})}
/** tapering rock limb along a poly-curve (arches, horns, spine ribs) */
export function rockTube(k,pts,rad,{seed=1,seg=22,ring=11,c=0xffffff}={}){const cv=new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),fr=cv.computeFrenetFrames(seg,false),P=[],U=[],I=[];for(let i=0;i<=seg;i++){const t=i/seg,o=cv.getPointAt(t),r=rad(t);for(let j=0;j<=ring;j++){const a=j/ring*2*PI,d=fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i],Math.sin(a));const q=o.clone().addScaledVector(d,r),aa=(j%ring)/ring*2*PI;const m=1+.55*(noise2(Math.cos(aa)*1.6+seed+t*6,Math.sin(aa)*1.6+t*7)-.5)+.38*(noise2(q.y*.7+seed,q.x*.1)-.5);q.copy(o).addScaledVector(d,r*m);P.push(q.x,q.y,q.z);U.push(0,0);if(i&&j){const b=(i-1)*(ring+1)+j-1;I.push(b,b+1,b+ring+2,b,b+ring+2,b+ring+1)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();const nn=g.attributes.normal;for(let i=0;i<=seg;i++){const a=i*(ring+1),b=a+ring;for(const q of['X','Y','Z']){const m=(nn['get'+q](a)+nn['get'+q](b))/2;nn['set'+q](a,m);nn['set'+q](b,m)}}k.hmap(g);k.add('rock',g,{c})}
