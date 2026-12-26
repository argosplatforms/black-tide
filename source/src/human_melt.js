// A man turned to water by the trident: he looks at his hands, does not understand, clears from the feet and the wound outwards, and comes down as a puddle that soaks away.
// The water is a second skin on the same skeleton and geometry (every role, outfit and detail level), so nothing has to be rebuilt; his own cloth fades under it.
import * as THREE from 'three';
import { sat, lerp, smooth, clamp } from './util.js';
import { track, evalT, VN, kit } from './human_clips.js';
import { buildDepth } from './human_tex.js';
import { loose } from './human_death.js';
const V3=THREE.Vector3,FS={speed:0,grounded:true,pose:'free',_fin:true},ND=44;
/** seconds */
export const MELT_T=2.6,SOAK=8;
const PALM={lo:[-.30,.30,.90,.88,.40,.10],ro:[.30,.30,.90,-.88,.40,.10],lp:[.75,-.9,-.2],rp:[-.75,-.9,-.2]};
const T1=track([{t:0},{t:.13,h:[0,-.05,-.05],hr:[.10,0,0],sp:[.20,0,0],hd:[.12,0,0],lh:[.26,1.06,.28],rh:[-.26,1.04,.28],lc:.2,rc:.2,j:.7,hit:1},
 {t:.52,h:[0,-.03,-.03],hr:[.03,0,0],sp:[.05,0,0],hd:[.36,.10,0],lh:[.15,1.24,.40],rh:[-.15,1.21,.39],...PALM,lc:.22,rc:.22,lf:[.14,.06],rf:[-.13,-.08],j:.35},
 {t:.82,hd:[.40,.24,.03],lh:[.14,1.28,.38],rh:[-.18,1.16,.36],lc:.10,sp:[.06,.06,0]},
 {t:1.10,hd:[.40,-.24,-.03],lh:[.19,1.18,.36],rh:[-.13,1.28,.38],rc:.10,sp:[.06,-.07,0],j:.2},
 {t:1.42,h:[0,-.05,-.05],hr:[.04,0,0],sp:[.20,0,0],hd:[.52,0,0],lh:[.30,1.02,.30],rh:[-.30,1.02,.30],j:.4},
 {t:1.72,h:[0,-.05,-.03],hr:[0,.05,0],sp:[-.02,.04,.02],hd:[-.10,.12,.14],lh:[.34,.98,.26],rh:[-.34,.96,.26],lc:.12,rc:.12,j:.65},
 {t:1.98,h:[0,-.11,-.02],hr:[.05,.05,0],sp:[.12,.02,.03],hd:[.18,.10,.12],lh:[.33,.86,.18],rh:[-.33,.84,.18],lo:0,ro:0,j:.5},
 {t:2.30,h:[.01,-.34,.02],hr:[.16,.04,.02],sp:[.34,0,.03],hd:[.45,.05,.08],lh:[.31,.55,.20],rh:[-.31,.53,.20],lf:[.19,.12,.104,0,.5],rf:[-.19,-.12,.12,.2,-.5]},
 {t:2.62,h:[.01,-.56,.03],hr:[.22,.04,.02],sp:[.46,0,.03],hd:[.6,.05,.08],lh:[.32,.28,.22],rh:[-.32,.26,.22]}]);
// ---------------------------------------------------------------- shaders
const SKY=`uniform vec3 uSunD,uSunC,uAmb,uSky;vec3 look_(vec3 N,vec3 V,float a,out float al){float nv=clamp(dot(N,V),0.,1.),fr=.03+.97*pow(1.-nv,4.);vec3 R=reflect(-V,N),sk=mix(uAmb*.55,uSky,smoothstep(-.25,.75,R.y));
 float s=pow(max(dot(R,uSunD),0.),240.)*5.+pow(max(dot(R,uSunD),0.),28.)*.22;float thr=pow(max(dot(-V,normalize(uSunD+N*.35)),0.),3.);vec3 body=vec3(.10,.30,.33)*(uAmb*.75+uSunC*(.16+.5*max(dot(N,uSunD),0.)*.35+.35*thr));al=clamp(a+fr*.85+s*.5,0.,1.);return(body*a+sk*fr+uSunC*s*.55)/max(al,.02);}`;
const FLOW=`uniform float uT;vec3 flow_(vec3 p){float t=uT;return vec3(sin(p.y*23.+t*8.5+sin(p.x*17.+t*2.1)*1.6)+.6*sin(p.y*41.+p.z*29.+t*12.),.5*sin(p.x*21.-t*3.)+.4*sin(p.z*25.+t*4.),sin(p.y*27.+t*9.7+sin(p.z*19.-t*2.6)*1.5)+.6*sin(p.x*37.-p.y*33.-t*11.));}`;
const inject=v=>{const s={uniforms:{},vertexShader:v};buildDepth({uBd:null,uEx:null}).onBeforeCompile(s);return s};
let W_=null;function skinMat(u,bu){if(!W_){const s=inject(`#include <common>
#include <skinning_pars_vertex>
${FLOW}
uniform float uK;uniform vec3 uC;varying vec3 vN,vP,vB;
void main(){vec3 objectNormal=normal;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
 float nl=length(objectNormal);vec3 n=nl>1e-4?objectNormal/nl:vec3(0.,1.,0.),p=transformed;vB=position;float h=max(p.y,0.),w=smoothstep(0.,.35,uK),q=smoothstep(0.,1.,uK);
 p+=n*(.0055+.010*w*(1.+sin(h*15.+uT*10.)+.5*sin(p.x*22.-uT*7.)));
 // it pours down inside its own outline: the top comes down last to first, the foot of it runs out
 vec2 d=p.xz-uC.xz;float r=length(d)+1e-4,out_=1.+q*(1.15-.75*smoothstep(0.,1.1,h));float neck=1.-.35*w*(1.-q)*smoothstep(.2,.9,h);p.xz=uC.xz+d*out_*neck;p.y=mix(p.y,.012+.10*(1.-q)*h+.02*exp(-r*r*9.),pow(q,1.35));
 vN=normalize(mat3(modelMatrix)*normalize(mix(n,vec3(n.x*.3,1.,n.z*.3),q)));vec4 wp=modelMatrix*vec4(p,1.);vP=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`);
 W_={vs:s.vertexShader,u:s.uniforms,fs:`${SKY}${FLOW}
uniform float uF,uR,uK,uO,uA;uniform vec3 uW;varying vec3 vN,vP,vB;
void main(){vec3 f=flow_(vB);float e=.05*sin(vB.x*31.+uT*2.)*sin(vB.z*27.+1.)+.03*sin(vB.y*40.+vB.x*18.);float m=max(uF-vB.y,uR-distance(vB,uW))+e;if(m<0.)discard;
 vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;N=normalize(N+f*.085);vec3 V=normalize(cameraPosition-vP);float al;float lip=1.-smoothstep(0.,.055,m);
 vec3 c=look_(N,V,uO,al);c=mix(c,uAmb*.75+uSunC*.30,lip*.45);al=max(al,lip*.55);gl_FragColor=vec4(c,al*uA*smoothstep(0.,.02,m));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`}}
 const own={};for(const k in W_.u)own[k]=bu?.[k]||W_.u[k]||{value:new THREE.Vector4()};/* his own build, whatever human_tex.js shapes him with */return new THREE.ShaderMaterial({uniforms:{...own,...u},vertexShader:W_.vs,fragmentShader:W_.fs,transparent:true,depthWrite:false,side:THREE.DoubleSide,/* inward-facing cloth too */polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-40})}
const PUD={vs:`varying vec2 vQ;varying vec3 vP,vU,vS,vT;void main(){vQ=position.xz;vU=normalize(mat3(modelMatrix)*vec3(0.,1.,0.));vS=normalize(mat3(modelMatrix)*vec3(1.,0.,0.));vT=normalize(mat3(modelMatrix)*vec3(0.,0.,1.));vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fs:`${SKY}uniform float uT,uR,uD,uS,uA;varying vec2 vQ;varying vec3 vP,vU,vS,vT;
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(12.98,78.2)),dot(i+vec2(1,0),vec2(12.98,78.2)),dot(i+vec2(0,1),vec2(12.98,78.2)),dot(i+vec2(1,1),vec2(12.98,78.2))))*4375.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
float H(vec2 p){float r=length(p),a=n2(p*2.3+uS)*.42+n2(p*5.5+uS*2.)*.16;return uR-r-a*uR*.9+uR*.20-uD*(.25+.75*n2(p*8.+uS*3.));}
void main(){float h=H(vQ);if(h<0.)discard;vec2 e=vec2(.012,0.);vec2 g=vec2(H(vQ+e.xy)-h,H(vQ+e.yx)-h)/e.x;float edge=1.-smoothstep(0.,.05,h),r=length(vQ);float rp=sin(r*46.-uT*13.)*exp(-uT*1.1)*.16*smoothstep(uR,0.,r)+sin(r*30.+vQ.x*9.-uT*6.)*exp(-uT*.8)*.05;
 vec2 s=-g*edge*.42+normalize(vQ+1e-4)*rp;vec3 N=normalize(vU+vS*s.x+vT*s.y),V=normalize(cameraPosition-vP);float al;vec3 c=look_(N,V,.20,al);c*=mix(1.,.55,edge*.4);gl_FragColor=vec4(c,al*uA*smoothstep(0.,.012,h));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`};
const DROP={vs:`varying vec3 vN,vP;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,fs:`${SKY}varying vec3 vN,vP;void main(){float al;vec3 c=look_(normalize(vN),normalize(cameraPosition-vP),.42,al);gl_FragColor=vec4(c,al);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`};
let GQ=null,GD=null;
/** daylight of the scene he stands in, read once per melt */
function light(h,u){let r=h.group;while(r.parent)r=r.parent;let s=null,a=null;for(const c of r.children){if(c.isDirectionalLight&&c.visible&&(!s||c.intensity>s.intensity))s=c;if((c.isHemisphereLight||c.isAmbientLight)&&c.visible&&(!a||c.intensity>a.intensity))a=c}
  if(s){u.uSunD.value.copy(s.getWorldPosition(new V3())).sub(s.target.getWorldPosition(new V3())).normalize();const k=Math.min(1.6,s.intensity*.42);u.uSunC.value.set(s.color.r*k,s.color.g*k,s.color.b*k)}else{u.uSunD.value.set(.3,.8,.5).normalize();u.uSunC.value.set(1,.95,.85)}
  const k=a?clamp(a.intensity*.55,.05,1.1):.5,c=a?a.color:{r:.75,g:.85,b:1},sun=Math.max(u.uSunC.value.y,.12);u.uAmb.value.set(c.r*k*.75+sun*.10,c.g*k*.75+sun*.12,c.b*k*.75+sun*.13);u.uSky.value.set(c.r*k+sun*.32,c.g*k+sun*.40,c.b*k+sun*.48)}
const _v=new V3(),_w=new V3(),_n=new V3(),_m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_s=new V3(),Y=new V3(0,1,0);
/** o: {point (world, the wound), floorAt(x,z,y) in the space of group.parent, dir, drop=true}. Returns {dur, drops (weapon and hat, for Pieces.add), cancel()} . cb: he is a puddle now (MELT_T) */
export function melt(h,cb,o={}){if(h.mlt)return{dur:0,drops:[],cancel(){}};if(h.fall||h.lost?.size||h.rank?.bones)return null;
  const G=h.group,vec=new Float32Array(VN),prev=h.update,own=Object.prototype.hasOwnProperty.call(h,'update'),skins=[],hid=[];let t=0,done=false,called=false,pud=null,drops=[];
  const rl=()=>{const u=()=>({value:new V3()});return{uSunD:u(),uSunC:u(),uAmb:u(),uSky:u()}},L=rl();light(h,L);
  G.updateWorldMatrix(true,true);if(o.drop!==false)drops=loose(h,{hat:false,dir:o.dir});h.mlt=true;h.sw=null;h.ac=null;h.fl_=null;h.dead=0;
  const U={...L,uT:{value:h.r()*9},uK:{value:0},uC:{value:new V3(0,0,.04)},uF:{value:-.4},uR:{value:-.4},uO:{value:.62},uA:{value:1},uW:{value:new V3(0,1.2,.1)}};if(o.point){G.worldToLocal(U.uW.value.copy(o.point));U.uW.value.multiplyScalar(1/(h.sz||1));U.uW.value.x=clamp(U.uW.value.x,-.2,.2);U.uW.value.y=clamp(U.uW.value.y,.7,1.6);U.uW.value.z=clamp(U.uW.value.z,-.1,.22)}
  const bu=h.mat?.userData?.u;const mat=skinMat(U,bu),own_=[];G.traverse(m=>{if(!m.isMesh||!m.visible)return;let p=m.parent,vis=true;while(p&&p!==G){if(!p.visible){vis=false;break}p=p.parent}if(!vis)return;if(m.isSkinnedMesh&&m.geometry.attributes.normal)own_.push(m)});
  // what hangs on him (sheathed blade, buckles) goes under with him; looked up late, because he puts his weapon away first
  const sink=()=>G.traverse(m=>{if(m.isMesh&&m.visible&&m.material!==mat&&!own_.includes(m)){m.visible=false;hid.push(m)}});
  // (on the group itself: a head hangs under the body mesh and would be hidden with it)
  for(const m of own_){const w=new THREE.SkinnedMesh(m.geometry,mat);w.bindMode=m.bindMode;w.bind(m.skeleton,m.bindMatrix);w.boundingSphere=m.boundingSphere;w.frustumCulled=m.frustumCulled;w.renderOrder=4;w.visible=false;w.castShadow=false;G.add(w);skins.push({m,w,op:m.material.opacity,cs:m.castShadow})}
  // drops
  GD??=new THREE.IcosahedronGeometry(1,1);const dm=new THREE.InstancedMesh(GD,new THREE.ShaderMaterial({uniforms:L,vertexShader:DROP.vs,fragmentShader:DROP.fs,transparent:true,depthWrite:false}),ND);dm.frustumCulled=false;dm.renderOrder=5;dm.count=0;dm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);const par=G.parent||G;par.add(dm);
  const D=new Float32Array(ND*8);let di=0,acc=0;const floor=(x,z,y)=>{const f=(o.floorAt||h.floorAt)?.(x,z,y);return f==null||f<-90?G.position.y:f};let fy=floor(G.position.x,G.position.z,G.position.y+.3);
  const spit=(x,y,z,vx,vy,vz,r)=>{const i=(di++%ND)*8;D[i]=x;D[i+1]=y;D[i+2]=z;D[i+3]=vx;D[i+4]=vy;D[i+5]=vz;D[i+6]=r;D[i+7]=1};
  const at=(b,v)=>{v.setFromMatrixPosition(h.bones[b].matrixWorld);return par.isScene?v:par.worldToLocal(v)};
  const rain=dt=>{let n=0;for(let i=0;i<ND;i++){const k=i*8;if(!D[k+7])continue;D[k+4]-=9.8*dt;D[k]+=D[k+3]*dt;D[k+1]+=D[k+4]*dt;D[k+2]+=D[k+5]*dt;if(D[k+1]<fy+.004){D[k+7]=0;continue}const v=Math.hypot(D[k+3],D[k+4],D[k+5]);_q.setFromUnitVectors(Y,_n.set(D[k+3],D[k+4],D[k+5]).multiplyScalar(1/(v||1)));dm.setMatrixAt(n++,_m.compose(_v.set(D[k],D[k+1],D[k+2]),_q,_s.set(D[k+6]*.9,D[k+6]*(1+Math.min(1.6,v*.25)),D[k+6]*.9)))}dm.count=n;if(n)dm.instanceMatrix.needsUpdate=true};
  const puddle=()=>{GQ??=new THREE.PlaneGeometry(2.6,2.6).rotateX(-Math.PI/2);const pu={...L,uT:{value:0},uR:{value:.1},uD:{value:0},uS:{value:h.r()*40},uA:{value:0}};pud=new THREE.Mesh(GQ,new THREE.ShaderMaterial({uniforms:pu,vertexShader:PUD.vs,fragmentShader:PUD.fs,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6}));const c=Math.cos(G.rotation.y),s=Math.sin(G.rotation.y),x=G.position.x+.03*s,z=G.position.z+.03*c;fy=floor(x,z,G.position.y+.3);const e=.35,a=floor(x+e,z,fy+.3),b=floor(x-e,z,fy+.3),d=floor(x,z+e,fy+.3),f=floor(x,z-e,fy+.3);_n.set(Math.abs(a-b)<.5?(b-a)/(2*e):0,1,Math.abs(d-f)<.5?(f-d)/(2*e):0).normalize();pud.position.set(x,fy,z).addScaledVector(_n,.014);pud.quaternion.setFromUnitVectors(Y,_n);pud.renderOrder=3;par.add(pud)};
  const off=()=>{for(const q of skins){q.w.removeFromParent();q.m.material.opacity=q.op;q.m.castShadow=q.cs}mat.dispose()},wipe=()=>{pud&&(pud.removeFromParent(),pud.material.dispose(),pud=null);dm.removeFromParent();dm.material.dispose();dm.dispose()};
  const back=()=>{if(done!=='all'){off();wipe()}for(const q of skins)q.m.visible=true;for(const m of hid)m.visible=true;h.mlt=false;h.mltC=null;if(own)h.update=prev;else delete h.update;h.drv=null;h.dead=0;h.sta=null;h.loco.ok=false;h.inr.seen=false};
  let seen=false;h.mltC=back;h.drive(vec,{armed:false});
  h.update=(dt,s)=>{const p=s?.pose;if(p==='dead'||p==='finished')seen=true;else if(seen&&p){back();h.update(dt,s);return}if(done==='all')return;t+=dt;U.uT.value+=dt;
    if(!called){evalT(T1,Math.min(t,MELT_T),vec);const tr=smooth(.4,.7,t)*(1-smooth(1.9,2.1,t));vec[25]+=.004*Math.sin(t*31)*tr;vec[41]+=.004*Math.sin(t*28+1)*tr;if(h.drv){h.drv.v=vec;h.drv.w=Math.max(h.drv.w,Math.min(1,t/.2))}prev.call(h,dt,FS);
      const k=U.uK.value=sat((t-1.92)/.70);U.uF.value=lerp(-.12,2.15,Math.pow(sat((t-.22)/1.45),1.25));U.uR.value=lerp(-.12,.75,sat((t-.10)/1.5));const f=smooth(1.18,1.74,t);U.uO.value=lerp(.74,.24,smooth(1.2,1.95,t))+.08*k;U.uA.value=1-smooth(.86,1,k);U.uC.value.set(h.P.h.x*.6,0,.03+h.P.h.z*.6);
      for(const q of skins){if(q.w.geometry!==q.m.geometry)q.w.geometry=q.m.geometry;q.w.visible=t>.12;q.m.material.opacity=q.op*(1-f);if(f>=1)q.m.visible=false;if(f>.5)q.m.castShadow=false}if(f>.5)sink();
      // drips from the hands, then from all of him
      const T=kit().BI;acc+=dt*(t<.35?0:t<1.4?9:t<1.95?22:80);while(acc>1){acc--;const r=h.r;if(k>.05){const a=r()*6.283,q=.10+.32*k*r();at(T.hips,_w);spit(_w.x+Math.cos(a)*q,lerp(fy+.7,fy+.05,k)*1+.15*r(),_w.z+Math.sin(a)*q,Math.cos(a)*(.4+1.0*r()),.6+1.1*r()*(1-k*.4),Math.sin(a)*(.4+1.0*r()),.006+.010*r())}else{at(r()<.7?(r()<.5?T.handL:T.handR):T.forearmL,_w);spit(_w.x+(r()-.5)*.06,_w.y-.05,_w.z+(r()-.5)*.06,(r()-.5)*.15,-.1,(r()-.5)*.15,.004+.005*r())}}
      if(k>.45&&!pud)puddle();if(t>=MELT_T+.02){called=true;sink();for(const q of skins)q.m.visible=false;off();h.drv=null;if(cb)cb(h)}}
    if(pud){const u=pud.material.uniforms;const a=u.uT.value+=dt;u.uR.value=.20+.52*(1-Math.exp(-a*3.4))+.05*sat(a/3);u.uA.value=smooth(0,.28,a)*(1-smooth(SOAK-1.4,SOAK,a));u.uD.value=.85*Math.pow(sat((a-1.6)/(SOAK-1.6)),1.4)*u.uR.value;if(a>=SOAK){wipe();done='all';return}}
    rain(dt)};
  return{dur:MELT_T,drops,cancel(){if(h.mlt)back()}}}
