/* What is too small to see is not drawn. The walls, roofs, docks and trim of the world are one draw call per material already (world_batch.js) and end by themselves;
 * this looks after everything that stands in the scene on its own: chests, weapons on a rack, mugs in hands, flag poles of far islands.
 * It walks through the scene, some hundred things per picture, and switches off by distance and size: a thing with radius r ends at 125 r + 11 metres
 * (a mug 22, a sword 70, a chest 95), its shadow at 60 r + 8. It uses the layer of the mesh, so `visible` stays free for the game.
 * A new prop needs nothing. To keep one at any distance: mesh.userData.far = true; only things drawn one by one are looked at, never instanced or batched ones. */
import * as THREE from 'three';
/* bones that carry nothing are of no interest to the painter. There are thousands; whoever hangs something on one wakes the branch again */
THREE.Bone.prototype.add=function(...a){THREE.Object3D.prototype.add.apply(this,a);for(const o of a)if(o&&!o.isBone){let p=this;while(p&&p.isBone){p.visible=true;p=p.parent}break}return this};
const idle=o=>{for(const c of o.children)if(!c.isBone||c.visible)return false;return true};
const K=125,K0=11,S=60,S0=8,PEOPLE=56;
export const CULL={k:1,off:0,seen:0};
export class SmallCull{
  /** keep: a function that says true for a group nobody looks into (his own ship) */
  constructor(scene,keep){this.scene=scene;this.keep=keep;this.st=[];this.x=1e9;this.y=0;this.z=0;this.n=0;this.f=0;const own=scene.updateMatrixWorld,me=this;
    /* what hangs in the scene unseen need not know every frame where it is: each hidden one gets its turn every eighth */
    scene.updateMatrixWorld=function(force){if(!me.on||force)return own.call(this,force);if(this.matrixAutoUpdate)this.updateMatrix();this.matrixWorldNeedsUpdate=false;const L=this.children,f=me.f=me.f+1&7;for(let i=0;i<L.length;i++){const c=L[i];if(c.visible||(i&7)===f)c.updateMatrixWorld(false)}}}
  /** once per picture. n: how many things */
  step(cam,n=650){this.on=true;const p=cam.position,st=this.st,far=Math.abs(p.x-this.x)+Math.abs(p.y-this.y)+Math.abs(p.z-this.z)>25,zoom=.6/Math.tan(Math.min(1.2,cam.fov*.00872665));this.x=p.x;this.y=p.y;this.z=p.z;
    if(far||zoom>1.6&&!(this.zoom>1.6)){st.length=0;n=1e6}this.zoom=zoom;if(!st.length){st.push(this.scene);CULL.off=this.c||0;CULL.seen=this.m||0;this.c=this.m=0}
    const kz=CULL.k*Math.max(1,zoom);
    while(n-->0&&st.length){const o=st.pop();if(o.isBone){const v=!idle(o);if(v!==o.visible)o.visible=v;if(!v)continue}else if(!o.visible||this.keep(o))continue;if(o.isMesh&&!o.isInstancedMesh&&!o.isBatchedMesh)this.look(o,p,kz);const C=o.children;for(let i=C.length;i--;)st.push(C[i])}}
  look(o,p,k){const g=o.geometry,s=g.boundingSphere,mask=o.layers.mask;if(!s||!o.frustumCulled&&!o.parent?.name.startsWith('arm:')||o.userData.far||mask!==1&&!(mask===0&&o._cl))return;const e=o.matrixWorld.elements,c=s.center,r=s.radius*Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6]));
    let dx,dy,dz;if(o.isSkinnedMesh){dx=e[12]-p.x;dy=e[13]-p.y;dz=e[14]-p.z}else{dx=e[0]*c.x+e[4]*c.y+e[8]*c.z+e[12]-p.x;dy=e[1]*c.x+e[5]*c.y+e[9]*c.z+e[13]-p.y;dz=e[2]*c.x+e[6]*c.y+e[10]*c.z+e[14]-p.z}
    const d=Math.sqrt(dx*dx+dy*dy+dz*dz);this.m++;
    if(!o.isSkinnedMesh){const D=(r*K+K0)*k;if(mask){if(d>D*1.06){o.layers.mask=0;o._cl=true;this.c++}}else if(d<D){o.layers.mask=1;o._cl=false}else this.c++}
    const E=o.isSkinnedMesh?PEOPLE:r*S+S0;if(o.castShadow){if(d>E*1.08){o.castShadow=false;o._cs=true}}else if(o._cs&&d<E){o.castShadow=true;o._cs=false}}
}
