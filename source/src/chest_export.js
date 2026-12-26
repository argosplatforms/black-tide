// Draws the chest material flat onto a texture sheet, so a chest can leave the game as an ordinary model. Only the exporter uses this, the game does not load it.
import * as THREE from 'three';
import{PARS,VP,FP}from'./chest_kit.js';
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;let R=null;
/** o: size, a:{position,normal,aC,aM,aL,aS,uv as base64}, fo metres per texel. gives four pictures, bottom row first: colour, AO-rough-metal, normal, glow */
export function bake(o){R??=new THREE.WebGLRenderer({antialias:false});const g=new THREE.BufferGeometry(),A=(n,T,s,u)=>g.setAttribute(n,new THREE.BufferAttribute(new T(b64(o.a[n])),s,u));A('position',Float32Array,3);A('normal',Float32Array,3);A('aC',Uint8Array,4,true);A('aM',Uint8Array,4);A('aL',Float32Array,3);A('aS',Float32Array,4);A('uv',Float32Array,2);
  const m=new THREE.ShaderMaterial({side:2,depthTest:false,toneMapped:false,blending:THREE.NoBlending,uniforms:{uT:{value:1.3},uG:{value:1},pass:{value:0},fo:{value:o.fo}},vertexShader:VP+'void main(){kM=aM;kS=aS;kC=aC;kL=aL;kO=position;kN=normal;kW=position;gl_Position=vec4(uv.x*2.-1.,1.-2.*uv.y,0.,1.);}',
    fragmentShader:FP+'uniform float pass,fo;'+PARS+`vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),c));}
void main(){vec3 N=normalize(kN),al,em;float ro,me,H,ao;chest(kL,kS,kO,N,kC,kM,N,1.,fo,uT,uG,al,ro,me,em,H,ao);
 if(pass<.5)gl_FragColor=vec4(srgb(al),1.);else if(pass<1.5)gl_FragColor=vec4(ao,clamp(ro,.04,1.),me,1.);else if(pass<2.5){vec3 n=cbump(kO,N,H,1.);vec3 dx=dFdx(kO),dy=dFdy(kO),T=normalize(dx-N*dot(N,dx)),B=cross(N,T);if(dot(B,dy)<0.)B=-B;vec3 t=vec3(dot(n,T),dot(n,B),max(.2,dot(n,N)));gl_FragColor=vec4(normalize(t)*.5+.5,1.);}else gl_FragColor=vec4(srgb(clamp(em,0.,1.)),1.);}`});
  const q=new THREE.Mesh(g,m);q.frustumCulled=false;const s=new THREE.Scene();s.add(q);const t=new THREE.WebGLRenderTarget(o.size,o.size,{depthBuffer:false}),c=new THREE.Camera(),out=[];for(let p=0;p<4;p++){m.uniforms.pass.value=p;R.setRenderTarget(t);R.setClearColor(0,0);R.clear();R.render(s,c);const d=new Uint8Array(o.size*o.size*4);R.readRenderTargetPixels(t,0,0,o.size,o.size,d);let z='';for(let i=0;i<d.length;i+=32768)z+=String.fromCharCode.apply(null,d.subarray(i,i+32768));out.push(btoa(z))}t.dispose();g.dispose();m.dispose();return out}
window.bake=bake;window.ready=1;
