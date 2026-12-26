// What stands on the shop stands: real weapons, dressed figures, hats, cloaks, wigs, goods and ship fittings.
// Each shop's stock is built the first time you come near and hidden again when you walk away.
import * as THREE from 'three';import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeArm, GUN_A, geo } from './arms.js';
import { ARMS } from './combat.js';
import { charMaterial } from './human_tex.js';
import { itemGeo, wearPal, normOutfit } from './human_wear.js';
import { makeHuman, SETS, SETINFO } from './human.js';
import { goodModel } from './goods.js';
import { makeShip } from './ship.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),PI=Math.PI,B3=new THREE.Box3(),_v=V();
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.8,...o});let MT=null;
const mt=()=>MT??={wood:M(0x6b4526),dark:M(0x3a2415),linen:M(0xcdbb98,{roughness:.95}),brass:M(0xd2a04a,{metalness:.85,roughness:.3}),wig:M(0xf0ece2,{roughness:.9}),wig2:M(0x5a3420,{roughness:.8}),wig3:M(0xd8b26a,{roughness:.8}),wig4:M(0x17120f,{roughness:.6})};
const add=(g,m,x,y,z,rx=0,ry=0,rz=0)=>{m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=m.receiveShadow=true;g.add(m);return m};
const Cy=(a,b,h,m,n=16)=>new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,n),m),Sp=(r,m)=>new THREE.Mesh(new THREE.SphereGeometry(r,20,14),m);
/** one garment as a plain mesh in the figure's own space (feet at 0, facing +Z) */
let doll=null;const GW=new Map();
export function wearMesh(id,tint){let g=GW.get(id);if(!g){const c=itemGeo('captain',0,id);if(!c)return null;g=new THREE.BufferGeometry();const A=(a,k,n)=>new THREE.BufferAttribute(a,k,n);g.setAttribute('position',A(c.P,3));g.setAttribute('normal',A(c.N,4,true));g.setAttribute('color',A(c.C,4,true));g.setAttribute('uv',A(c.U,2));g.setAttribute('aM',A(c.M,4));g.setAttribute('aX',A(c.X,4,true));g.setIndex(A(c.I[0],1));g.computeBoundingBox();g.computeBoundingSphere();GW.set(id,g)}
  doll??=makeHuman({role:'captain',seed:7});const pal=[];for(let i=0;i<16;i++)pal[i]=doll.mat.userData.pal.value[i].clone();const sl=wearSlot(id);wearPal(pal,normOutfit({[sl]:id,tints:tint!=null?{[sl]:tint}:{}}));
  const m=charMaterial(pal,new THREE.Vector4(0,.2,0,1),new THREE.Vector4(0,0,0,0),{dirt:.1,wear:true});for(let i=0;i<80;i++)pal[i]&&m.userData.pal.value[i].copy(pal[i]);const me=new THREE.Mesh(g,m);me.castShadow=me.receiveShadow=true;return me}
const SL=new Map();const wearSlot=id=>SL.get(id);
/** tell the module which slot each garment belongs to */
export const setWear=L=>{for(const w of L)SL.set(w.id,w.slot)};
/** a wooden dressing figure in a full outfit */
function mannequin(set){const g=new THREE.Group(),m=mt(),o=SETS[set]||{};add(g,Cy(.03,.03,1.0,m.dark),0,.5,0);add(g,Cy(.2,.24,.04,m.dark,24),0,.02,0);
  const tor=add(g,Sp(.15,m.linen),0,1.24,-.005);tor.scale.set(1.02,1.45,.68);const hip=add(g,Sp(.14,m.linen),0,.98,0);hip.scale.set(1.05,.8,.75);add(g,Cy(.045,.055,.14,m.linen),0,1.5,.0);const hd=add(g,Sp(.092,m.linen),0,1.655,.015);hd.scale.set(.86,1.2,.98);
  for(const s in o){if(s==='tints'||!o[s])continue;const w=wearMesh(o[s],o.tints?.[s]);if(w)g.add(w)}return g}
function hatStand(id){const g=new THREE.Group(),m=mt(),w=wearMesh(id);add(g,Cy(.075,.1,.025,m.dark,20),0,.012,0);add(g,Cy(.016,.016,.2,m.wood),0,.11,0);if(!w)return g;const b=w.geometry.boundingBox,h=add(g,Sp(.08,m.linen),0,.27,0);h.scale.set(.86,1.1,.98);w.position.set(-(b.min.x+b.max.x)/2,.31-1.70,-.015);g.add(w);return g}
function cloak(id){const g=new THREE.Group(),w=wearMesh(id);if(!w)return g;const b=w.geometry.boundingBox;w.position.set(-(b.min.x+b.max.x)/2,-b.max.y-.02,-(b.min.z+b.max.z)/2);g.add(w);const bar=add(g,Cy(.012,.012,.4,mt().dark),0,-.03,0,0,0,PI/2);bar.castShadow=false;add(g,Cy(.006,.006,.06,mt().brass),0,0,0);return g}
function wig(k){const g=new THREE.Group(),m=mt(),h=[m.wig,m.wig2,m.wig3,m.wig4][k%4];add(g,Cy(.08,.1,.03,m.dark,20),0,.015,0);add(g,Cy(.045,.055,.12,m.linen),0,.09,0);const f=add(g,Sp(.1,m.linen),0,.25,.0);f.scale.set(.85,1.15,.95);const c=add(g,Sp(.112,h),0,.285,-.02);c.scale.set(.92,1.02,.98);
  if(k%4===0||k%4===2)for(const s of[-1,1])for(let r=0;r<3;r++)add(g,Cy(.026,.026,.1,h,14),s*.1,.27-r*.05,-.02,PI/2,0,0);if(k%4!==2){for(let i=0;i<7;i++)add(g,Cy(.03-.002*i,.032-.002*i,.045,h,10),Math.sin(i*1.4)*.008,.22-i*.036,-.115-.002*i);add(g,new THREE.Mesh(new THREE.TorusGeometry(.03,.009,8,16),m.dark),0,.17,-.118,PI/2)}else for(let i=0;i<9;i++){const a=-2.3+i*.575;for(let r=0;r<3;r++)add(g,Sp(.03,h),Math.sin(a)*.1*(Math.cos(a)>.35?0:1)||0,.24-r*.05,-Math.abs(Math.cos(a))*.1-.015)}
  if(k%4===3){const t=add(g,new THREE.Mesh(new THREE.TorusGeometry(.105,.012,8,28),M(0xa3171a)),0,.3,-.015,PI/2-.25)}return g}
/** place an object so its box sits right: 'bottom' on y, or 'mid' at y */
function fit(o,q,how,maxW,maxH){o.quaternion.copy(q);o.updateMatrixWorld(true);B3.setFromObject(o);const s=B3.getSize(V());let k=1;if(maxW)k=Math.min(1.5,maxW/Math.max(s.x,s.z));if(maxH)k=Math.min(k,maxH/s.y);const c=B3.getCenter(V());const g=new THREE.Group();o.position.set(-c.x,how==='bottom'?-B3.min.y:-c.y,-c.z);g.add(o);g.scale.setScalar(k);return g}
const E=(x,y,z,o='XYZ')=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,o));
/** weapon turned for its stand. Blades run along +Y, guns at their grip angle */
function armFor(id,s,cfg){const A=makeArm(id,cfg),gun=A.gun?(GUN_A[A.gun]??.44):null,wall=s.mount==='wall';let q;
  if(gun!=null)q=wall||s.h>.3?E(0,0,-gun):E(0,0,-gun);else if(A.kind==='blade')q=wall?(s.dir==='h'?E(0,0,-PI/2):E(0,0,PI)):s.h>.7?E(0,0,PI-.0):E(-PI/2+.25,0,-PI/2,'ZXY');else q=E(0,0,0);
  const g=fit(A.group,q,wall?'mid':'bottom',Math.max(.4,(s.w||1)*1.06),Math.max(.3,(s.h||1)*1.15));if(wall)A.group.position.z+=.05;return{A,g}}
const AG=new Proxy({},{get:(_,id)=>{try{return geo(id,null).o}catch{return null}}});
const PART={hull:'hull',cannons:'cannons',sails:'sails',ram:'ram'},ship0={g:null};
/** fill every shop. shop.stands -> shop.stock[{s,g,kind,id,name}] ; call tick(pos) now and then */
export class Stock{
  constructor(renderer,scene,world,cfgOf){this.r=renderer;this.sc=scene;this.w=world;this.cfgOf=cfgOf;this.shops={};this.arms=[];this.items=[];this.q=[];const S=world.shops||{};
    for(const n in S){const L=S[n].stands;if(!L?.length)continue;const o=this.shops[n]={x:S[n].x,z:S[n].z,g:new THREE.Group(),L:[],on:false};o.g.name='stock '+n;o.g.visible=false;scene.add(o.g);this.plan(n,L,o)}}
  plan(n,L,o){const A=Object.values(ARMS),buy=A.filter(a=>!a.relic&&a.price>0).sort((a,b)=>b.price-a.price),bl=buy.filter(a=>AG[a.id]?.blade),gn=buy.filter(a=>AG[a.id]?.gun),ot=buy.filter(a=>!bl.includes(a)&&!gn.includes(a)),rl=A.filter(a=>a.relic),hero=k=>[...L.filter(s=>s.kind===k&&s.hero),...L.filter(s=>s.kind===k&&!s.hero)];
    const put=(s,kind,id,name)=>{const e={s,kind,id,name,shop:n,g:null};o.L.push(e);this.items.push(e)},seq=(S,P,kind,nm)=>S.forEach((s,i)=>P.length&&put(s,kind,(P[i%P.length].id??P[i%P.length]),nm?nm(P[i%P.length]):''));
    if(n==='gunsmith'){const B=hero('blade').sort((a,b)=>b.h-a.h);seq(hero('blade'),[...bl,...ot.filter(a=>AG[a.id]&&!AG[a.id].gun)],'arm',a=>a.name);const lg=gn.filter(a=>AG[a.id].gun==='long'),pt=gn.filter(a=>AG[a.id].gun!=='long');let i=0,j=0;for(const s of hero('gun')){const w=(s.long||s.w>.75)&&lg.length?lg[i++%lg.length]:pt.length?pt[j++%pt.length]:lg[i++%lg.length];put(s,'arm',w.id,w.name)}seq(L.filter(s=>s.kind==='relic'),rl,'relic',a=>a.name)}
    else if(n==='outfitter'){const ST=['sovereign','captain','dreadnought','admiral','abyssal','conquistador','phantom','corsair','smuggler','ironclad','leviathan'],P=L.filter(s=>s.kind==='outfit'&&s.slot!=='cloak'),NM={captain:'The Captain',admiral:'Admiral',conquistador:'Conquistador',corsair:'Corsair',smuggler:'Night smuggler',ironclad:'Ironclad boarder',leviathan:'Leviathan bone',...Object.fromEntries(Object.values(SETINFO).map(q=>[q.id,q.name]))};seq([...P.filter(s=>s.window),...P.filter(s=>!s.window)],ST,'outfit',s=>NM[s]);seq(L.filter(s=>s.kind==='hat'),['cap_tricorn','lo_cavalier','ad_bicorne','lo_straw','co_turban','cq_morion'],'hat');seq(L.filter(s=>s.slot==='cloak'),['ad_cape','ni_cloak','lo_halfcape','dr_cloak'],'cloak')}
    else if(n==='barber')L.forEach((s,i)=>put(s,'wig',i,'A fine wig'));
    else if(n==='harbour')L.forEach(s=>put(s,'model','brig','A brig, in little'));
    else if(n==='shipwright')seq(hero('part'),['cannons','hull','ram','sails','guards','cannonDmg'],'good');
    else{const G=n==='market'?['gems','silk','spice','tobacco','coffee','sugar','rum','timber']:n==='provisions'?['rum','grog','sugar','coffee']:['tonic','spice','grog','gems'];const R0=n==='tavern'?3:n==='marisol'?1:5;let i=0,j=0;for(const s of L)s.kind==='relic'?put(s,'relic',rl[(R0+j++)%rl.length].id,rl[(R0+j-1)%rl.length].name):put(s,'good',G[i++%G.length],'')}}
  make(e){const s=e.s,g=new THREE.Group();let o=null;try{
      if(e.kind==='arm'||e.kind==='relic'){const r=armFor(e.id,s,this.cfgOf?.(e.id));o=r.g;e.A=r.A}
      else if(e.kind==='outfit')o=mannequin(e.id);else if(e.kind==='hat')o=hatStand(e.id);else if(e.kind==='cloak')o=cloak(e.id);else if(e.kind==='wig')o=wig(e.id);
      else if(e.kind==='good'){const m=((this.GM??={})[e.id]??=goodModel(e.id))?.clone();if(m){const b=B3.setFromObject(m),z=b.getSize(V()),k=Math.min((s.w||.6)*.92/Math.max(z.x,z.z),(s.h||.6)*1.0/z.y);o=new THREE.Group();const c=b.getCenter(V());m.position.x-=c.x;m.position.z-=c.z;m.position.y-=b.min.y;o.add(m);o.scale.setScalar(k);m.traverse(q=>{if(q.isMesh)q.castShadow=q.receiveShadow=true})}}
      else if(e.kind==='model'){const S=makeShip(this.r,{style:'navy',cls:'brig'});S.setLod?.(2);S.setSail?.(1);S.update?.(0,0,{});o=new THREE.Group();const k=Math.min(.03,(s.w||.8)*.95/S.bounds.len);S.group.scale.setScalar(k);S.group.position.y=-(S.bounds.keel??-2)*k+.05;S.group.rotation.y=PI/2;S.group.traverse(q=>q.frustumCulled=false);o.add(S.group);for(const x of[-.12,.12])add(o,new THREE.Mesh(new THREE.BoxGeometry(.03,.08,.1),mt().dark),x,.04,0)}
    }catch(x){console.error('stock',e.shop,e.kind,e.id,x)}
    if(o){g.add(o);this.lit(g);if(e.kind!=='outfit')g.traverse(q=>{if(q.isMesh)q.castShadow=false})}g.position.set(s.x,s.y,s.z);g.rotation.y=s.rot||0;e.g=g;const S=this.shops[e.shop];S.g.add(g);S.made=(S.made||0)+1;if(S.made===S.L.length)this.pack(S)}
  /** a jar is built from forty small pieces: once a shop is stocked they are joined, one draw for each material */
  pack(S){S.g.updateMatrixWorld(true);const inv=S.g.matrixWorld.clone().invert(),M=new Map();for(const e of S.L)if(e.kind==='good'&&e.g)e.g.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh&&!m.isSkinnedMesh&&!Array.isArray(m.material)){const k=m.material.uuid+Object.keys(m.geometry.attributes).sort().join();(M.get(k)||M.set(k,[]).get(k)).push(m)}});
    for(const L of M.values()){if(L.length<2)continue;try{const G=L.map(m=>{let g=m.geometry.clone();if(g.index)g=g.toNonIndexed();return g.applyMatrix4(m.matrixWorld.clone().premultiply(inv))}),g=mergeGeometries(G);if(!g)continue;const q=new THREE.Mesh(g,L[0].material);q.receiveShadow=true;S.g.add(q);for(const m of L)m.removeFromParent()}catch(e){console.warn('stock join',e)}}}
  /** shops are dim and stock is meant to be wanted: give it the sky's own light, close by */
  lit(g){this.LM??=new Map();g.traverse(m=>{const a=m.material;if(!m.isMesh||!a||Array.isArray(a)||!a.isMeshStandardMaterial)return;let c=this.LM.get(a);if(!c){c=a.clone();c.onBeforeCompile=a.onBeforeCompile;c.customProgramCacheKey=a.customProgramCacheKey;c.userData=a.userData;c.envMap=this.sc.environment;c.envMapIntensity=2.1;this.LM.set(a,c)}m.material=c})}
  /** build a little each call; show only the shop you are near */
  tick(p,ms=5){if(this.LM&&this.env!==this.sc.environment){this.env=this.sc.environment;for(const c of this.LM.values())c.envMap=this.env}for(const n in this.shops){const o=this.shops[n],d=Math.hypot(o.x-p.x,o.z-p.z);o.g.visible=d<(o.g.visible?27:23);if(d<48&&!o.on){o.on=true;this.q.push(...o.L)}}const t=performance.now();while(this.q.length&&performance.now()-t<ms)this.make(this.q.shift())}
  spin(t){}
}
