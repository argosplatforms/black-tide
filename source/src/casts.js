// The shadow pictures. three.js keeps ONE depth material for everything that casts; skinned, instanced and plain things take turns with it,
// and every turn makes it work out its shader again (a long list and a long text each time, some 200 times a frame here).
// This hands out one depth material per kind of thing, so each kind finds its shader ready.
import * as THREE from 'three';
const KIND=new Map();let on=false;
const kindOf=o=>{const m=o.material;if(!m||Array.isArray(m)||m.alphaTest>0||m.alphaMap||m.alphaToCoverage||m.displacementMap||m.clippingPlanes?.length||m.map&&m.alphaTest>0||o.morphTargetInfluences)return undefined;
  const c=o.geometry?.attributes.color,s=m.shadowSide??m.side,k=(o.isSkinnedMesh?1:0)|(o.isInstancedMesh?2:0)|(o.isBatchedMesh?4:0)|(o.instanceColor?8:0)|(m.vertexColors&&c&&c.itemSize===4?16:0)|(m.map?32:0)|(o.geometry?.attributes.tangent?64:0)|s*128;
  let d=KIND.get(k);if(!d)KIND.set(k,d=new THREE.MeshDepthMaterial());return d};
/* The same quarrel in the picture itself: one material worn by a skinned body, its rigid scabbard and an instanced crate has three shaders, and three.js looks the right one up from scratch at every change-over.
   While a picture is made, each kind of thing after the first gets a twin: an object that IS the material (every value is read through to it, live) but has a number and a shader of its own. */
let pic=0;
const wearOf=(m,o)=>{const c=o.geometry?.attributes.color,k=(o.isSkinnedMesh?1:0)|(o.isInstancedMesh?2:0)|(o.isBatchedMesh?4:0)|(o.instanceColor?8:0)|(m.vertexColors&&c&&c.itemSize===4?16:0)|(o.geometry?.attributes.tangent?32:0)|(o.geometry?.morphAttributes?.position?64:0);let t=m._tw;if(t===undefined){m._tw=t={k,b:null};return m}if(t.k===k||m.transparent&&m.side===2&&m.forceSinglePass===false)return m;t.b??={};let w=t.b[k];if(!w){const n=new THREE.Material();w=t.b[k]=Object.create(m);Object.defineProperty(w,'id',{value:n.id});w.uuid=n.uuid;w._listeners=undefined;m.addEventListener('dispose',()=>w.dispatchEvent({type:'dispose'}))}return w};
/** call once, before anything is drawn and before the first mesh is made */
export function castKinds(renderer){for(const n of['render','compile']){const f=renderer[n];renderer[n]=function(...a){pic++;try{return f.apply(renderer,a)}finally{pic--}}}
  Object.defineProperty(THREE.Mesh.prototype,'material',{configurable:true,enumerable:true,get(){const m=this._mt;if(!pic||!m||m.isMaterial!==true)return m;if(this._mg===this.geometry&&this._mm===m&&this._mi===this.instanceColor)return this._mw;this._mg=this.geometry;this._mm=m;this._mi=this.instanceColor;return this._mw=wearOf(m,this)},set(v){this._mt=v}});
const S=renderer.shadowMap,f=S.render;S.render=function(a,b,c){on=true;try{f.call(S,a,b,c)}finally{on=false}};
  Object.defineProperty(THREE.Mesh.prototype,'customDepthMaterial',{configurable:true,get(){const c=this._cdm;if(c!==undefined||!on)return c;let k=this._cdk;if(k===undefined||this._cdg!==this.geometry||this._cdw!==this.material){this._cdg=this.geometry;this._cdw=this.material;k=this._cdk=kindOf(this)??null}return k??undefined},set(v){this._cdm=v}})}
