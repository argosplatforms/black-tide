// Musket balls that really fly. One pool, swept collision (no tunnelling), tracers, smoke and bullet marks.
import * as THREE from 'three';
/** Per weapon. Same meaning as Unreal's ProjectileMovementComponent: speed = InitialSpeed (m/s, times 100 there), gravity = m/s^2 (GravityScale = gravity/9.8), life = InitialLifeSpan (s).
 *  near/far/min: full damage up to near, min of it from far on. drag: share of speed lost per second. pellets/spread(rad), radius(m), kb = knockback, share = part of the weapon's damage each ball carries */
export const GUNS={
 flintlock:{speed:190,gravity:5,life:1.2,near:30,far:95,min:.35,drag:.25,pellets:1,spread:.004,radius:.07,kb:.7,stun:.35,trail:3.4,col:0xffd9a0},
 duelling:{speed:225,gravity:4,life:1.2,near:45,far:130,min:.45,drag:.2,pellets:1,spread:.001,radius:.06,kb:.7,stun:.35,trail:4,col:0xffe6bd},
 rifle:{speed:320,gravity:4,life:1.3,near:110,far:280,min:.55,drag:.12,pellets:1,spread:.0008,radius:.06,kb:1,stun:.4,trail:6,col:0xfff0cf},
 blunderbuss:{speed:135,gravity:8,life:.55,near:7,far:36,min:.1,drag:1.6,pellets:10,spread:.085,radius:.09,kb:1.5,stun:.3,share:.115,trail:1.5,col:0xffb56a},
 volley:{speed:180,gravity:5,life:.9,near:24,far:80,min:.28,drag:.35,pellets:7,spread:.03,radius:.07,kb:.7,stun:.2,share:1,trail:2.6,col:0xffcf90},
 enemy:{speed:72,gravity:2,life:2,near:40,far:110,min:.5,drag:.05,pellets:1,spread:.0,radius:.05,kb:.4,stun:0,trail:2.6,col:0xff8a5c}};
export const falloff=(c,d)=>{const t=Math.min(1,Math.max(0,(d-c.near)/(c.far-c.near)));return 1+(c.min-1)*t*t*(3-2*t)};
const N=128,MARKS=64,PATHS=600,_m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_a=new THREE.Vector3(),_b=new THREE.Vector3(),_d=new THREE.Vector3(),_y=new THREE.Vector3(0,1,0),_z=new THREE.Vector3(0,0,1),ZERO=new THREE.Matrix4().makeScale(0,0,0);
export class Bullets{
  /** cast(from,to,bullet)->null|{p,kind:'body'|'wood'|'stone'|'ground'|'water'|'pass',n?,...}; hit(bullet,h,metres); puff(p) */
  constructor(scene,o){Object.assign(this,o);this.scene=scene;this.B=Array.from({length:N},()=>({on:false,p:new THREE.Vector3(),q:new THREE.Vector3(),v:new THREE.Vector3(),o:new THREE.Vector3()}));this.i=0;
    const g=new THREE.CylinderGeometry(.5,.06,1,6,1,true);g.translate(0,-.5,0);   // wide at the ball, thin at the tail
    this.T=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}),N);
    this.L=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),new THREE.MeshStandardMaterial({color:0x4a4a50,metalness:.7,roughness:.4}),N);
    const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),r=x.createRadialGradient(16,16,1,16,16,15);r.addColorStop(0,'rgba(8,5,3,.95)');r.addColorStop(.35,'rgba(20,12,7,.85)');r.addColorStop(1,'rgba(30,18,10,0)');x.fillStyle=r;x.fillRect(0,0,32,32);
    this.K=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),MARKS);this.ki=0;
    const col=new THREE.Color(1,1,1);for(const M of[this.T,this.L,this.K]){M.frustumCulled=false;M.instanceMatrix.setUsage(THREE.DynamicDrawUsage);for(let i=0;i<M.count;i++)M.setMatrixAt(i,ZERO);scene.add(M)}for(let i=0;i<N;i++)this.T.setColorAt(i,col);this._c=col;this.live=0}
  /** one ball. from: muzzle, v: velocity. x: anything the caller wants back in hit() */
  fire(cfg,from,v,x=null,ghost=false){let b=null;for(let k=0;k<N;k++){const q=this.B[(this.i+k)%N];if(!q.on){b=q;this.i=(this.i+k+1)%N;break}}if(!b)return null;b.on=true;b.c=cfg;b.p.copy(from);b.q.copy(from);b.o.copy(from);b.v.copy(v);b.t=0;b.d=0;b.x=x;b.ghost=ghost;b.sm=0;b.near_=false;this._c.set(cfg.col);this.T.setColorAt(b.k=this.B.indexOf(b),this._c);this.T.instanceColor.needsUpdate=true;this.live++;return b}
  /** a whole shot towards a point: every pellet gets its own way inside the spread */
  shot(id,from,at,x,{spread=1,rng=Math.random,ghost=false}={}){const c=GUNS[id]||GUNS.flintlock;_d.copy(at).sub(from).normalize();const u=_a.crossVectors(_d,Math.abs(_d.y)>.95?_z:_y).normalize().clone(),w=_b.crossVectors(u,_d).clone(),d=_d.clone();for(let i=0;i<c.pellets;i++){const r=Math.sqrt(rng())*c.spread*spread,a=rng()*6.2832;_s.copy(d).addScaledVector(u,Math.cos(a)*r).addScaledVector(w,Math.sin(a)*r).normalize().multiplyScalar(c.speed*(c.pellets>1?.92+rng()*.16:1));this.fire(c,from,_s.clone(),x,ghost)}}
  mark(p,n){const i=this.ki=(this.ki+1)%MARKS;_q.setFromUnitVectors(_z,_a.copy(n).normalize());_m.compose(_b.copy(p).addScaledVector(_a,.012),_q,_s.setScalar(.13+Math.random()*.05));this.K.setMatrixAt(i,_m);this.K.instanceMatrix.needsUpdate=true}
  update(dt){if(!this.live&&!this.dirty)return;this.dirty=this.live>0;for(let k=0;k<N;k++){const b=this.B[k];if(!b.on)continue;const c=b.c;b.t+=dt;b.q.copy(b.p);b.v.y-=c.gravity*dt;b.v.multiplyScalar(Math.exp(-c.drag*dt));
      // at most 2.5 m per check, however fast it flies
      let left=b.v.length()*dt,end=false;_d.copy(b.v).normalize();const n=Math.max(1,Math.ceil(left/2.5)),st=left/n;for(let i=0;i<n&&!end;i++){_a.copy(b.p);b.p.addScaledVector(_d,st);const h=this.cast(_a,b.p,b);if(this.path)this._path(_a,h?h.p:b.p,h);if(h){b.d+=_a.distanceTo(h.p);b.p.copy(h.p);const go=this.hit(b,h,b.d);if(go!==true)end=true;_d.copy(b.v).normalize()}else b.d+=st}
      if(c.trail>2&&(b.sm+=left)>3.2&&b.d<34&&!b.ghost2){b.sm=0;this.puff?.(b.p,b.d)}
      const L=Math.min(b.d,c.trail);if(end||b.t>c.life){b.on=false;this.live--;this.T.setMatrixAt(k,ZERO);this.L.setMatrixAt(k,ZERO);continue}
      _q.setFromUnitVectors(_y,_d);this.T.setMatrixAt(k,_m.compose(b.p,_q,_s.set(c.radius*1.1,L,c.radius*1.1)));this.L.setMatrixAt(k,_m.compose(b.p,_q,_s.setScalar(c.radius*.55)))}
    this.T.instanceMatrix.needsUpdate=this.L.instanceMatrix.needsUpdate=true}
  /** debug: flight paths (yellow), hits (red) and the way the surface faces (blue) */
  showPaths(v){if(!v){if(this.PL)this.PL.visible=false;this.path=false;return}if(!this.PL){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(PATHS*6),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(PATHS*6),3));this.PL=new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,depthTest:false,transparent:true}));this.PL.frustumCulled=false;this.PL.renderOrder=99;this.scene.add(this.PL);this.pi=0}this.PL.visible=true;this.path=true}
  _seg(a,b,r,g,bl){const i=this.pi=(this.pi+1)%PATHS,P=this.PL.geometry.attributes.position,C=this.PL.geometry.attributes.color;P.setXYZ(i*2,a.x,a.y,a.z);P.setXYZ(i*2+1,b.x,b.y,b.z);C.setXYZ(i*2,r,g,bl);C.setXYZ(i*2+1,r,g,bl);P.needsUpdate=C.needsUpdate=true}
  _path(a,b,h){this._seg(a,b,1,h?.2:.85,h?.1:.2);if(h?.n)this._seg(b,_b.copy(b).addScaledVector(h.n,.6),.3,.6,1)}
}
