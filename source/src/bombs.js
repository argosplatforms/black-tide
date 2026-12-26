// Things you throw: each kind has its own shape, spin and trail in the air, and strikes whoever is in the way.
import * as THREE from 'three';
const V=()=>new THREE.Vector3(),_a=V(),_b=V(),_c=V(),_q=new THREE.Quaternion(),TAU=Math.PI*2;
let M=null;const mats=()=>M??={clay:new THREE.MeshStandardMaterial({color:0x7a3b22,roughness:.82}),pitch:new THREE.MeshStandardMaterial({color:0x17120e,roughness:.35,metalness:.1}),oak:new THREE.MeshStandardMaterial({color:0x6b4526,roughness:.7}),iron:new THREE.MeshStandardMaterial({color:0x3a3c41,roughness:.42,metalness:.8}),red:new THREE.MeshStandardMaterial({color:0x8d1d16,roughness:.6}),rag:new THREE.MeshStandardMaterial({color:0xc9b48a,roughness:.95}),hot:new THREE.MeshStandardMaterial({color:0x2a0d04,emissive:0xff7a1e,emissiveIntensity:3.2,roughness:.6}),blood:new THREE.MeshStandardMaterial({color:0x6e0c0a,roughness:.25})};
const add=(g,geo,mat,x=0,y=0,z=0,rx=0,rz=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,0,rz);m.castShadow=true;g.add(m);return m};
let GEO=null;const geos=()=>GEO??={pot:new THREE.LatheGeometry([[0,-.1],[.06,-.1],[.1,-.05],[.108,0],[.09,.055],[.05,.085],[.046,.105],[.062,.118],[0,.112]].map(p=>new THREE.Vector2(...p)),18),net:new THREE.TorusGeometry(.109,.007,5,22),rag:new THREE.ConeGeometry(.036,.1,7),keg:new THREE.LatheGeometry([[0,-.17],[.105,-.17],[.112,-.165],[.14,0],[.112,.165],[.105,.17],[0,.17]].map(p=>new THREE.Vector2(...p)),18),hoop:new THREE.TorusGeometry(.128,.0095,6,24),band:new THREE.CylinderGeometry(.143,.143,.075,18,1,true),fuse:new THREE.CylinderGeometry(.008,.008,.11,5),tip:new THREE.SphereGeometry(.02,8,6),drop:new THREE.SphereGeometry(.018,6,5)};
/** kind -> {scale in the air, spin rad/s, radius} */
export const LOOK={blastS:{s:2.1,spin:7,r:.12},firebomb:{s:1.15,spin:5,r:.13},blast:{s:1.25,spin:4.2,r:.2},bottle:{s:1.75,spin:11,r:.12},smoke:{s:1.9,spin:6,r:.13},bait:{s:1.25,spin:3.4,r:.16}};
function firepot(){const g=new THREE.Group(),m=mats(),o=geos();add(g,o.pot,m.clay);for(const y of[-.045,.02])add(g,o.net,m.pitch,0,y,0,Math.PI/2).scale.setScalar(y<0?.97:1);add(g,o.net,m.pitch,0,0,0);add(g,o.rag,m.rag,0,.15,0);add(g,o.tip,m.hot,0,.2,0);return g}
function keg(){const g=new THREE.Group(),m=mats(),o=geos();add(g,o.keg,m.oak);add(g,o.band,m.red);for(const y of[-.115,.115])add(g,o.hoop,m.iron,0,y,0,Math.PI/2);add(g,o.fuse,m.rag,.03,.21,0,0,-.35);add(g,o.tip,m.hot,.05,.265,0);return g}
/** makes the thing that flies. arm(id) builds the hand model of a kind */
export function thrown(kind,arm){let m;if(kind==='firebomb')m=firepot();else if(kind==='blast')m=keg();else{try{m=arm({bottle:'bottle',smoke:'smoke',bait:'bait'}[kind]||'grenade').group}catch(e){m=firepot()}}const g=new THREE.Group();g.add(m);const L=LOOK[kind]||LOOK.blastS;
  // turn about its middle, not about the grip it had in the hand
  const c=new THREE.Box3().setFromObject(m).getCenter(V());m.position.sub(c);return{m:g,look:L,ax:V(),drops:null}}
/** spin, size and trail; call every step */
export function fly(b,dt,fx){const L=b.look,p=b.m.position,sp=Math.hypot(b.v.x,b.v.z);b.ax.set(b.v.z,0,-b.v.x);if(sp>.01)b.ax.multiplyScalar(1/sp);else b.ax.set(1,0,0);b.m.quaternion.premultiply(_q.setFromAxisAngle(b.ax,L.spin*dt));const k=Math.min(1,b.t/.22);b.m.scale.setScalar(1+(L.s-1)*k*k*(3-2*k));
  b.s=(b.s||0)+dt;const k_=b.kind;
  if(k_==='firebomb'||k_==='bottle'){b.fire??=fx.fire(p.clone(),k_==='bottle'?.16:.3);b.fire.setPos?.(p)}
  if(b.s<.035)return;b.s=0;
  if(k_==='smoke')fx.smokePuff(p,.2,.55);
  else if(k_==='bait'){b.n=(b.n||0)+1;if(b.n%2)fx.foamSpray(p,_a.set(0,-.4,0),.18)}
  else if(k_==='blast'){fx.hitSpark(p);b.n=(b.n||0)+1;if(b.n%2)fx.smokePuff(p,.14,.35)}
  else if(k_==='blastS')fx.hitSpark(_a.copy(p).setY(p.y+.1))}
/** first body the segment a->b strikes: bodies are upright, feet at at(f). Returns f and puts the point into out */
export function strike(a,b,list,at,rad,out){let best=null,bt=2;const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;for(const f of list){const w=at(f);if(!w)continue;const tall=(f.tall||1.78)*(f.h?.group?.scale?.y||1),R=(f.big||.38)*(f.h?.group?.scale?.x||1)+rad,ex=a.x-w.x,ez=a.z-w.z,A=dx*dx+dz*dz,B=ex*dx+ez*dz,C=ex*ex+ez*ez-R*R;let t;if(C<=0)t=0;else{if(A<1e-9)continue;const D=B*B-A*C;if(D<0)continue;t=(-B-Math.sqrt(D))/A;if(t<0||t>1)continue}const y=a.y+dy*t;if(y<w.y-rad||y>w.y+tall+rad)continue;if(t<bt){bt=t;best=f}}if(best)out.set(a.x+dx*bt,a.y+dy*bt,a.z+dz*bt);return best}
/** clears whatever the thing trailed */
export function land(b){b.fire?.stop?.();b.fire=null;b.m.removeFromParent()}
