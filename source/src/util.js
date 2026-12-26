import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sat=x=>clamp(x,0,1);
export const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
export const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const angDiff=(a,b)=>{let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d};
export function rng(seed){let s=seed>>>0||1;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const h2=(x,y)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
export function noise2(x,y){const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*f*(f*(f*6-15)+10);g=g*g*g*(g*(g*6-15)+10);
  return lerp(lerp(h2(i,j),h2(i+1,j),f),lerp(h2(i,j+1),h2(i+1,j+1),f),g)}            // 0..1
export function fbm(x,y,o=4){let v=0,a=.5,n=0;for(let i=0;i<o;i++){v+=a*noise2(x,y);n+=a;x=x*2.03+17.1;y=y*2.03+9.7;a*=.5}return v/n} // 0..1
/** Collects geometry per material key, merges each into one mesh => few draw calls.
 *  add(key, geometry, {p:[x,y,z], r:[x,y,z], s:number|[x,y,z], c:hex tint, m:Matrix4}) ; build(mats) -> THREE.Group */
export class Builder{
  constructor(){this.b={}}
  add(key,geo,o={}){let g=geo.index?geo.toNonIndexed():geo.clone();
    if(!g.attributes.normal)g.computeVertexNormals();
    const n=g.attributes.position.count;if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));
    for(const k of Object.keys(g.attributes))if(!['position','normal','uv','color'].includes(k))g.deleteAttribute(k);
    if(!g.attributes.color||o.c!==undefined){const c=new THREE.Color(o.c??0xffffff),a=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(a,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3))}
    const m=o.m||new THREE.Matrix4().compose(new THREE.Vector3(...(o.p||[0,0,0])),new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r||[0,0,0]))),
      typeof o.s==='object'?new THREE.Vector3(...o.s):new THREE.Vector3().setScalar(o.s??1));
    g.applyMatrix4(m);(this.b[key]??=[]).push(g);return this}
  /** thin cylinder between two points (ropes, spars). r2 = end radius */
  rod(key,a,b,r=.02,o={}){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),L=d.length();
    const g=new THREE.CylinderGeometry(o.r2??r,r,L,o.seg??5,1,!(o.cap));const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(o.ur??1),uv.getY(i)*L*(o.uv??1));
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
    return this.add(key,g,{c:o.c,m:new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5),q,new THREE.Vector3(1,1,1))})}
  build(mats,{cast=true,receive=true}={}){const G=new THREE.Group();for(const k in this.b){const m=new THREE.Mesh(mergeGeometries(this.b[k]),mats[k]);if(!mats[k])console.warn('Builder: no material',k);m.name=k;m.castShadow=cast;m.receiveShadow=receive;G.add(m)}return G}
}
/** box whose UVs are in world units (u,v = metres*scale) so plank textures don't stretch */
export function ubox(w,h,d,scale=.5){const g=new THREE.BoxGeometry(w,h,d),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
  for(let i=0;i<p.count;i++){const X=Math.abs(n.getX(i))>.5,Y=Math.abs(n.getY(i))>.5;const a=X?p.getZ(i):p.getX(i),b=Y?p.getZ(i):p.getY(i);u.setXY(i,a*scale,b*scale)}return g}
/* ---- GPU baked tileable textures ----
 * bakeTex(renderer,{size,glsl,bump,repeat}) ; glsl must define:
 *   void surf(in vec2 uv,out vec3 col,out float h,out float rough)   // col is authored in sRGB, uv 0..1 must tile
 * helpers available: hash(vec2) ; tn(vec2 p,vec2 period) value noise 0..1 that tiles ; tfbm(vec2 p,vec2 period)
 * returns {map,normalMap,roughnessMap,opts} ; opts spreads straight into MeshStandardMaterial */
const LIB=`precision highp float;varying vec2 vUv;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float tn(vec2 p,vec2 T){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(mod(i,T)),hash(mod(i+vec2(1,0),T)),f.x),mix(hash(mod(i+vec2(0,1),T)),hash(mod(i+vec2(1,1),T)),f.x),f.y);}
float tfbm(vec2 p,vec2 T){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*tn(p,T);p*=2.;T*=2.;a*=.5;}return v/.96875;}
`;
/** hand these materials' shaders to the driver now, all at once: it builds them side by side while this thread goes on. Asking for one before it is done waits for it, so kick early */
let kR=null;const kC=new THREE.Camera();
export function kick(renderer,mats){if(!renderer.compile)return;kR??=new THREE.WebGLRenderTarget(4,4,{depthBuffer:false});const sc=new THREE.Scene(),g=new THREE.PlaneGeometry(2,2),o=renderer.getRenderTarget();for(const m of mats)sc.add(new THREE.Mesh(g,m));renderer.setRenderTarget(kR);try{renderer.compile(sc,kC)}finally{renderer.setRenderTarget(o)}}
const TV='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',TM=new Map();
function texMats({size=512,glsl,bump=2}){const key=size+'|'+bump+'|'+glsl;let L=TM.get(key);if(L)return L;const e=(1/size).toFixed(6),k=(bump*size/256).toFixed(3),m=f=>new THREE.ShaderMaterial({vertexShader:TV,fragmentShader:LIB+glsl+f,depthTest:false,toneMapped:false});
  L=[m('void main(){vec3 c;float h,r;surf(vUv,c,h,r);c=clamp(c,0.,1.);gl_FragColor=vec4(mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)),1.);}'),
    m(`float H(vec2 u){vec3 c;float h,r;surf(fract(u),c,h,r);return h;}void main(){float e=${e};float x=H(vUv+vec2(e,0))-H(vUv-vec2(e,0)),y=H(vUv+vec2(0,e))-H(vUv-vec2(0,e));vec3 n=normalize(vec3(-x*${k},-y*${k},.1));gl_FragColor=vec4(n*.5+.5,1.);}`),
    m('void main(){vec3 c;float h,r;surf(vUv,c,h,r);gl_FragColor=vec4(1.,r,0.,1.);}')];TM.set(key,L);return L}
export const kickTex=(renderer,list)=>kick(renderer,list.flatMap(texMats));
/** read: this thread also looks at the colours (map.image.data) */
export function bakeTex(renderer,{size=512,glsl,bump=2,repeat=[1,1],aniso=8,read=false}){
  const sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));q.frustumCulled=false;sc.add(q);
  // drawn on the graphics card and left there: fetching the picture back made everything wait
  const M=texMats({size,glsl,bump}),run=(m,srgb)=>{const rt=new THREE.WebGLRenderTarget(size,size,{depthBuffer:false,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,magFilter:THREE.LinearFilter,minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:aniso,...(srgb?{colorSpace:THREE.SRGBColorSpace}:{})});
    q.material=m;const old=renderer.getRenderTarget();renderer.setRenderTarget(rt);renderer.render(sc,cam);renderer.setRenderTarget(old);m.dispose();const t=rt.texture;t.repeat.set(...repeat);return t};
  let map;if(read){const rt=new THREE.WebGLRenderTarget(size,size,{depthBuffer:false}),d=new Uint8Array(size*size*4),old=renderer.getRenderTarget(),m=new THREE.ShaderMaterial({vertexShader:TV,fragmentShader:LIB+glsl+'void main(){vec3 c;float h,r;surf(vUv,c,h,r);gl_FragColor=vec4(clamp(c,0.,1.),1.);}',depthTest:false,toneMapped:false});q.material=m;renderer.setRenderTarget(rt);renderer.render(sc,cam);renderer.readRenderTargetPixels(rt,0,0,size,size,d);renderer.setRenderTarget(old);m.dispose();rt.dispose();
    const t=map=new THREE.DataTexture(d,size,size);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=aniso;t.repeat.set(...repeat);t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true}else map=run(M[0],true);
  const normalMap=run(M[1]),roughnessMap=run(M[2]);TM.delete(size+'|'+bump+'|'+glsl);q.geometry.dispose();return{map,normalMap,roughnessMap,opts:{map,normalMap,roughnessMap,roughness:1,metalness:0}}}
/** uniforms shared by every custom shader. Owned/updated by sky.js + main.js */
export const G={uTime:{value:0},uSunDir:{value:new THREE.Vector3(.4,.5,.3).normalize()},uSunCol:{value:new THREE.Color(1,1,1)},uNight:{value:0},uStorm:{value:0},uWind:{value:new THREE.Vector2(0,1)}};
