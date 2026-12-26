// The ground cover: grass that is a carpet at your feet and thins out into the painted ground, flowers in drifts, clover and creepers, litter under the trees.
// Grown in 5 m squares as you come near, always the same plants in the same place (agent WORLD)
import * as THREE from 'three';
import { rng, noise2, clamp, smooth, sat, G as U } from './util.js';
import { patch } from './world_mats.js';
import { C, Geo, V, uvc } from './world_flora.js';
const S=5,TAU=Math.PI*2,KEY=(i,j)=>(i+1024)*4096+j+1024;
/* ---------- shapes ---------- */
/** upright blades; tris per blade 3 (near) or 1 */
function clump(seed,n,near,spread,wide){const G=new Geo(),R=rng(seed);for(let i=0;i<n;i++){const a=i*2.4+R()*.8,r=spread*Math.sqrt((i+.3)/n),x=Math.sin(a)*r,z=Math.cos(a)*r,f=a+(R()-.5)*2.4,H=(i%5==0?1.35:i%3==0?.62:.95)*(.8+R()*.4),W=(near?.0135:.024)*wide*(.8+R()*.5),ln=.10+R()*.30,sx=Math.cos(f)*W,sz=-Math.sin(f)*W,lx=Math.sin(f)*ln,lz=Math.cos(f)*ln,g=.86+R()*.28,dry=i%9==4?1:0,ph=R()*6;const P=(near?[[-1,0,1],[1,0,1],[1,.5,.86],[-1,.5,.86],[0,1,0]]:[[-1,0,1],[1,0,1],[0,1,0]]).map(([s,t,w])=>G.v([x+sx*s*w+lx*t*t,H*t*(1-ln*.35*t)-.02,z+sz*s*w+lz*t*t],[lx*.5,1,lz*.5],[.5,.5],[g,dry,t],[t*t,0,ph]));near?G.i.push(P[0],P[1],P[2],P[0],P[2],P[3],P[3],P[2],P[4]):G.i.push(P[0],P[1],P[2])}return G.done()}
/** crossed flower cards; the instance chooses which of the four wild flowers */
function bloom(){const G=new Geo(),R=rng(5);for(let i=0;i<3;i++){const a=i*1.05+.3,dx=Math.cos(a)*.17,dz=Math.sin(a)*.17,ox=(i-1)*.12,oz=.07*Math.sin(i*2),b=[];for(const[s,t]of[[-1,0],[1,0],[1,1],[-1,1]])b.push(G.v([ox+dx*s+t*.05,t*.46-.03,oz+dz*s],[dx*s*.6,1,dz*s*.6],uvc(C.w0,s*.5+.5,t),[1,2,t],[t*t*.8,0,i*2]));G.quad(...b)}return G.done()}
/** flat leaves close to the ground: three tilted cards */
function weed(){const G=new Geo(),R=rng(8);for(let i=0;i<3;i++){const a=i*2.1,r=i?.20:0,s=.17+.03*i,x=Math.sin(a)*r,z=Math.cos(a)*r,t=a*1.7,ux=Math.sin(t)*s,uz=Math.cos(t)*s,tl=.12*(i-1),b=[];for(const[u,v]of[[-1,-1],[1,-1],[1,1],[-1,1]])b.push(G.v([x+u*ux+v*uz,.05+.02*i+u*tl*s*2+.05*Math.abs(u*v)*0,z+u*uz-v*ux],[-tl*ux*3,1,-tl*uz*3],uvc(C.g0,u*.5+.5,v*.5+.5),[1,3,.6],[.05,.1,i]));G.quad(...b)}return G.done()}
function litter(){const G=new Geo(),b=[];for(const[u,v]of[[-1,-1],[0,-1],[1,-1],[-1,1],[0,1],[1,1]])b.push(G.v([u*.5,.022+(u?0:.03),v*.5],[u*.2,1,0],uvc(C.litter,u*.5+.5,v*.5+.5),[1,4,.8],[0,0,0]));G.quad(b[3],b[4],b[1],b[0]);G.quad(b[4],b[5],b[2],b[1]);return G.done()}
export const uMe={value:new THREE.Vector3(1e6,0,0)};
/* how much of the full planting is left at distance d; the same curve in the shader, where every plant shrinks away on its own */
const LEFT=d=>d<9.5?1:Math.min(1,Math.pow(9.5/d,1.9))*smooth(64,44,d);
const VS=`attribute vec4 aI,aR;flat varying vec4 vR;varying vec3 vG;`;
const vert=(fade)=>`{vec2 dd=aI.xz-cameraPosition.xz;float d=length(dd);vR=aR;vG=color;float k=aR.y;
 ${fade?`float lf=d<9.5?1.:pow(9.5/d,1.9);lf*=smoothstep(64.,44.,d)*uDen;k*=smoothstep(0.,.10,lf*1.08-aR.x);float wd=clamp(pow(d/9.5,.86),1.,4.2);transformed.xz*=mix(1.,wd,.62);transformed.y*=1.+.10*(wd-1.);`:`k*=smoothstep(uOut,uOut*.72,d*(1.+.35*aR.x));`}
 float ca=cos(aI.w),sa=sin(aI.w);transformed*=k;transformed.xz=vec2(ca*transformed.x+sa*transformed.z,-sa*transformed.x+ca*transformed.z);
 float am=.6+uStorm*1.8,ph=dot(aI.xz,vec2(.21,.17));float gust=.5+.5*sin(uTime*.9+ph*1.3+sin(uTime*.31+ph*.4)*2.);vec2 w=uWind*(gust*.10+.03*sin(uTime*3.1+aSway.z+ph*3.))*am;
 /* blades lean away from whoever stands in them *//* the whole plant leans as one, from its root, and one right underfoot stays upright: nothing turns round him as he walks over */vec2 me=aI.xz-uMe.xz;float q=length(me);float pu=smoothstep(.95,.35,q)*step(abs(aI.y-uMe.y),1.2);w+=me*pu*.42;transformed.y*=1.-pu*.10*aSway.x;
 transformed.xz+=w*aSway.x*k*3.;transformed+=aI.xyz;}`;
const mk=(tex,noise,key,fade,uDen,out)=>patch(new THREE.MeshStandardMaterial({map:tex,vertexColors:true,side:THREE.DoubleSide,roughness:.92,envMapIntensity:.25,...(fade?{}:{alphaTest:.4})}),'mead_'+key,{uniforms:{uMe,uDen,uOut:{value:out||0},tNoise:noise},vpars:'attribute vec3 aSway;uniform vec3 uMe;uniform float uDen,uOut;'+VS,vert:vert(fade),pars:'flat varying vec4 vR;varying vec3 vG;uniform sampler2D tNoise;vec3 mC;',
  /* the carpet takes the colour of the ground it stands on: same noise, same two greens */
  map:fade?`{vec3 n1=texture2D(tNoise,vWP.xz*.017).rgb;vec3 t=mix(vec3(.72,.82,.62),vec3(1.38,1.22,.80),n1.r);vec3 lo=vec3(.050,.078,.014)*t,hi=vec3(.165,.215,.050)*t;vec3 c=mix(lo,hi,smoothstep(0.,1.,vG.b));c=mix(c,vec3(.30,.24,.10)*(.35+.65*vG.b),max(vG.g*.75,vR.w));c*=vG.r*(.82+.36*fract(vR.x*37.7));mC=c;}`
   :`{vec2 uv=vMapUv;if(vG.g>1.5&&vG.g<2.5)uv.x+=floor(vR.z)*${(128/2048).toFixed(6)};else if(vG.g>2.5&&vG.g<3.5)uv+=vec2(mod(floor(vR.z),2.),floor(vR.z*.5))*vec2(${(128/2048).toFixed(6)},${(128/1024).toFixed(6)});vec4 f=texture2D(map,uv);vec2 q=uv*vec2(4096.,2048.);float l=.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))+1e-6);f.a*=1.+max(l,0.)*.22;f.rgb*=.80+.40*fract(vR.x*19.3);if(vG.g<2.5)f.rgb*=mix(.55,1.05,vG.b);diffuseColor.a=f.a;mC=f.rgb*(vG.g>2.5&&vG.g<3.5?.62:.86);}`,
  col:'diffuseColor.rgb=mC;',
  normB:'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;',norm:'',
  emis:`{vec3 vd=normalize(vWP-cameraPosition);float tr=pow(max(dot(vd,uSunDir),0.),3.)*.45*vG.b;totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.15,1.12,.5)*uSunCol*tr*(1.-uNight*.9);}`});
/* ---------- the field ---------- */
/** env: {heightAt, groundAt, splat(x,z,out)->bool [grass,path,rock,cobble] , blocked(x,z), trunks: cell map} */
export class Meadow{
  constructor(scene,tex,noise,env,colliders){this.env=env;this.cols=colliders;this.cells=new Map();this.NO=new Map();this.uDen={value:1};this.q=1;const N={value:noise};
    this.K=[[clump(3,14,true,.32,1.55),mk(tex,N,'g',true,this.uDen),1800],[clump(4,8,false,.38,2.35),mk(tex,N,'g',true,this.uDen),6500],[bloom(),mk(tex,N,'c',false,this.uDen,42),900],[weed(),mk(tex,N,'c',false,this.uDen,26),1100],[litter(),mk(tex,N,'c',false,this.uDen,34),420]].map(([g,m,cap],i)=>{const q=new THREE.InstancedBufferGeometry();q.index=g.index;for(const k in g.attributes)q.setAttribute(k,g.attributes[k]);const A=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4),B=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);A.setUsage(THREE.DynamicDrawUsage);B.setUsage(THREE.DynamicDrawUsage);q.setAttribute('aI',A);q.setAttribute('aR',B);q.instanceCount=0;q.userData.keep=1;const o=new THREE.Mesh(q,m);o.frustumCulled=false;o.receiveShadow=true;o.visible=false;o.matrixAutoUpdate=false;o.name='meadow '+['near','grass','bloom','weed','litter'][i];scene.add(o);return{o,A,B,cap,n:0}});this.todo=[]}
  /** 'low' | 'med' | 'high' */
  quality(q){const v={low:.30,med:.62,high:1}[q]??1;if(v===this.q)return false;this.q=v;this.uDen.value=v;return true}
  /** keep a round spot bare, for good */
  bare(x,z,r){for(let j=Math.floor((z-r)/S);j<=Math.floor((z+r)/S);j++)for(let i=Math.floor((x-r)/S);i<=Math.floor((x+r)/S);i++){const k=KEY(i,j);let l=this.NO.get(k);if(!l)this.NO.set(k,l=[]);l.push([x,z,r*r]);this.cells.delete(k)}}
  reset(){this.cells.clear()}
  _grow(i,j){const x0=i*S,z0=j*S,E=this.env,out=[[],[],[],[]],s4=[0,0,0,0],R=rng(i*7349+j*9151+17|0);const c={G:null,B:null,W:null,L:null};let any=false;for(let a=0;a<9&&!any;a++){const h=E.heightAt(x0+(a%3)*2.5,z0+(a/3|0)*2.5);if(h>.7)any=true}if(!any)return c;
    const no=this.NO.get(KEY(i,j)),cl=[];for(const q of E.near(x0+S/2,z0+S/2,S))cl.push(q);const tr=E.trunks(x0+S/2,z0+S/2);
    const ok=(x,z,y,m)=>{if(no)for(const q of no)if((x-q[0])**2+(z-q[1])**2<q[2])return false;if(E.groundAt(x,z)>y+.03)return false;for(const q of cl){if(y>(q.y1??99)-.05||y+.5<(q.y0??-99))continue;const X=x-q.x,Z=z-q.z;if(q.hx){const ca=Math.cos(q.rot||0),sa=Math.sin(q.rot||0);if(Math.abs(X*ca-Z*sa)<q.hx+m&&Math.abs(X*sa+Z*ca)<q.hz+m)return false}else{const r=q.r+(q.fl?-.1:m);if(X*X+Z*Z<r*r)return false}}return true};
    const N=330,wm=E.wild?.(x0+S/2,z0+S/2)>0;for(let n=0;n<N;n++){const rank=n/N,x=x0+R()*S,z=z0+R()*S,u=R(),v=R(),ya=R()*TAU;const y=E.heightAt(x,z);if(y<.85||!E.splat(x,z,y,s4))continue;const g=s4[0],rock=s4[2];if(s4[1]>.40)continue;const e=.7,dx=E.heightAt(x+e,z)-y,dz=E.heightAt(x,z+e)-y,sl=Math.hypot(dx,dz)/e;if(sl>1.05||rock>.62)continue;let sh=9;for(const t of tr){const d=Math.hypot(t[0]-x,t[1]-z)/t[2];if(d<sh)sh=d}
      /* sand: single tufts and runners at the edge of the green; grass: thick, but thinner in deep shade */
      const cover=smooth(.36,.60,g)*(1-smooth(.22,.40,s4[1])),edge=smooth(.12,.36,g)*(1-cover),lush=noise2(x*.13+9,z*.13);if(!ok(x,z,y,.06))continue;
      const dry=clamp((noise2(x*.05+40,z*.05)-.55)*2.2,0,.6)+edge*.45;
      if(cover>.05&&u<cover*(sh<2.4?.45+.2*sh:1)*(.55+.6*lush))out[0].push(rank,x,y-.01,z,ya,(.24+.20*v+.20*lush)*(1-sl*.3)*(sh<2?.75:1),0,dry*(v<.4?1:.5));else if(edge>.05&&u<edge*.5&&n%3==0)out[0].push(rank,x,y-.02,z,ya,.34+.26*v,0,.62);
      if(n%7==1){const f=noise2(x*.085+77,z*.085+3),kd=(noise2(x*.021+5,z*.021+60)*7.99|0)%4;const wl=wm?E.wild(x,z):0;if(cover>.4&&(f>.60&&v<(f-.52)*3.4||wl>.05&&f>.60-wl*.34&&v<wl*.8)&&sl<.7)out[1].push(rank,x,y-.02,z,ya,.72+.5*u,kd+.1,0)}
      if(n%8==2){const f=noise2(x*.11+31,z*.11+18);if(cover>.35&&(sh<3?v<.75:f>.52&&v<.62))out[2].push(rank,x,y,z,ya,.75+.8*u,(sh<3?3:f>.66?0:v<.3?1:0)+.1,0);else if(edge>.1&&v<.34)out[2].push(rank,x,y,z,ya,1.0+.9*u,2.1,0)}
      if(n%6==0&&sh<2.1&&v<.62)out[3].push(rank,x,y,z,ya,.75+.55*u,0,0)}
    const pack=a=>a.length?new Float32Array(a):null;c.G=pack(out[0]);c.B=pack(out[1]);c.W=pack(out[2]);c.L=pack(out[3]);return c}
  /** between two looks: one square at a time, nearest first; when nothing in view is missing, the ones behind his back. true when a square in view came up */
  work(cx,cz,ms){const t0=performance.now(),W_=this.want;let any=false;if(W_&&W_.length){let o=this.wi||0;if(this.wl!==W_.length||this.wx!==W_[0])o=0;this.wl=W_.length;this.wx=W_[0];while(o<W_.length&&(!any||performance.now()-t0<ms)){const i=W_[o++],j=W_[o++],k=KEY(i,j);if(!this.cells.has(k)){const c=this._grow(i,j);c.t=t0;this.cells.set(k,c);any=true}}this.wi=o;if(o<W_.length)return any;if(any)return true}
    if(this.ring){const ci=Math.floor(cx/S),cj=Math.floor(cz/S);if(ci!==this.bi||cj!==this.bj){this.bi=ci;this.bj=cj;this.bo=0}const L=this.ring;for(let n=0;n<40&&this.bo<L.length;n++){const q=L[this.bo++],k=KEY(ci+q[0],cj+q[1]);if(!this.cells.has(k)){const c=this._grow(ci+q[0],cj+q[1]);c.t=t0;this.cells.set(k,c);break}}}return any}
  /** called when the camera has moved: lays out what is grown, and lists what is missing (nearest first). budget: squares to grow at once */
  see(cx,cz,fx,fz,flat,cosm,cy,budget=0){const K=this.K,W_=this.want??=[];W_.length=0;const ci=Math.floor(cx/S),cj=Math.floor(cz/S),RR=13,E=this.env;for(const k of K)k.n=0;let left=budget,wait=false;const t0=performance.now();
    if(!this.ring){this.ring=[];for(let j=-RR;j<=RR;j++)for(let i=-RR;i<=RR;i++)if(i*i+j*j<=RR*RR)this.ring.push([i,j,i*i+j*j]);this.ring.sort((a,b)=>a[2]-b[2])}
    const put=this.put??=(k,L,o)=>{if(k.n>=k.cap)return;const q=k.n++*4,A=k.A.array,B=k.B.array;A[q]=L[o+1];A[q+1]=L[o+2];A[q+2]=L[o+3];A[q+3]=L[o+4];B[q]=L[o];B[q+1]=L[o+5];B[q+2]=L[o+6];B[q+3]=L[o+7]};
    for(const[i,j]of this.ring){const X=(ci+i+.5)*S-cx,Z=(cj+j+.5)*S-cz,d=Math.hypot(X,Z);if(d>14&&!flat&&X*fx+Z*fz<d*cosm-5)continue;if(E.heightAt(cx+X,cz+Z)<-2.5)continue;const key=KEY(ci+i,cj+j);let c=this.cells.get(key);if(!c){if(left<=0){wait=true;W_.push(ci+i,cj+j);continue}c=this._grow(ci+i,cj+j);this.cells.set(key,c);left--;if(performance.now()-t0>3.5&&budget<50)left=0}c.t=t0;const dn=Math.max(0,d-3.6),lf=LEFT(dn)*this.q*1.08+.02;
      const L=c.G;if(L){const near=d<11;for(let o=0;o<L.length;o+=8){if(L[o]>lf)break;if(near){const q=Math.hypot(L[o+1]-cx,L[o+3]-cz)+(L[o]*37%1)*2.6;put(q<8?K[0]:K[1],L,o)}else put(K[1],L,o)}}
      const q2=Math.max(.35,this.q);if(c.B&&d<46)for(let o=0;o<c.B.length;o+=8)if((c.B[o]*53%1)<q2)put(K[2],c.B,o);if(c.W&&d<30)for(let o=0;o<c.W.length;o+=8)if((c.W[o]*53%1)<q2)put(K[3],c.W,o);if(c.L&&d<38)for(let o=0;o<c.L.length;o+=8)put(K[4],c.L,o)}
    for(const k of K){k.o.visible=k.n>0;k.o.geometry.instanceCount=k.n;if(k.n)for(const a of[k.A,k.B]){a.clearUpdateRanges();a.addUpdateRange(0,k.n*4);a.needsUpdate=true}}
    if(this.cells.size>1500)for(const[k,c]of this.cells)if(t0-(c.t||0)>20000)this.cells.delete(k);return wait}
}
