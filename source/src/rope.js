// Verlet ropes and grappling hooks (agent WORLD). One shared tube geometry; node positions go to the GPU as uniforms, Catmull-Rom in the vertex shader.
import * as THREE from 'three';
import { clamp, lerp, sat, smooth } from './util.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),MAXN=32,PI=Math.PI;
const _a=V(),_b=V(),_c=V(),_d=V(),_q=new THREE.Quaternion(),_z=V(0,0,1);
const get=(e,o)=>{if(!e)return null;if(e.isVector3)return o.copy(e);const r=e(o);if(r&&r!==o)o.copy(r);return o};
let GEO=null,HOOK=null,HM=null;
function tubeGeo(){if(GEO)return GEO;const seg=72,rad=7,p=[],ix=[];for(let i=0;i<=seg;i++)for(let j=0;j<=rad;j++)p.push(i/seg,j/rad,0);for(let i=0;i<seg;i++)for(let j=0;j<rad;j++){const a=i*(rad+1)+j,b=a+1,c=a+rad+1,d=c+1;ix.push(a,c,b,b,c,d)}
  GEO=new THREE.BufferGeometry();GEO.setAttribute('position',new THREE.Float32BufferAttribute(p,3));GEO.setAttribute('normal',new THREE.Float32BufferAttribute(p.map((_,i)=>i%3==1?1:0),3));GEO.setIndex(ix);return GEO}
/* t 0..1 along the rope, a around it. Frame is built from a fixed reference so it never flips on hanging ropes. */
const VP=`uniform vec4 uN[${MAXN}];uniform float uCnt,uRad,uLen,uPx;varying vec2 vR;varying float vRPx;
vec3 rp(float f){float k=clamp(floor(f),0.,uCnt-2.),u=f-k;int i=int(k);vec3 b=uN[i].xyz,c=uN[i+1].xyz,a=i>0?uN[i-1].xyz:2.*b-c,d=float(i)<uCnt-2.5?uN[i+2].xyz:2.*c-b;
 vec3 m=(c-a)*.5,n=(d-b)*.5;float u2=u*u,u3=u2*u;return (2.*u3-3.*u2+1.)*b+(u3-2.*u2+u)*m+(-2.*u3+3.*u2)*c+(u3-u2)*n;}`;
const VN=`float rf=position.x*(uCnt-1.);vec3 rc=rp(rf),rt=normalize(rp(min(rf+.12,uCnt-1.))-rp(max(rf-.12,0.))+vec3(1e-6));vec3 rs=normalize(cross(abs(rt.y)>.985?vec3(1.,0.,0.):vec3(0.,1.,0.),rt)),ru=cross(rt,rs);float ra=position.y*6.28318;vec3 objectNormal=rs*cos(ra)+ru*sin(ra);`;
const VB=`vRPx=max(1e-5,-(viewMatrix*vec4(rc,1.)).z*uPx);vR=vec2(position.y,position.x*uLen/(uRad*6.6));vec3 transformed=rc+objectNormal*max(uRad*(.93+.07*cos((position.y*3.+vR.y)*6.28318)),vRPx);`;
function ropeMat(u,color){const m=new THREE.MeshStandardMaterial({color,roughness:.95,envMapIntensity:.55});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+VP).replace('#include <beginnormal_vertex>',VN).replace('#include <begin_vertex>',VB);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vR;varying float vRPx;uniform float uRad,uWetR;float rh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}')
     .replace('#include <color_fragment>',`float fd=smoothstep(.30,.10,vRPx/uRad);float st=fract(vR.x*3.+vR.y),lay=sin(st*3.14159),yarn=.5+.5*sin((vR.x*3.-vR.y*2.2)*37.7+st*9.);
 vec3 rc=mix(vec3(.62),vec3(.28)+.95*vec3(pow(lay,.7)),fd);rc*=mix(1.,.80+.28*yarn,fd);rc*=.86+.28*rh(vec2(floor(vR.x*3.+vR.y),3.));diffuseColor.rgb*=rc*mix(1.,.55,uWetR);`)
     .replace('#include <normal_fragment_maps>','{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float g=cos(st*3.14159)*.75*fd;vec2 d=vec2(dFdx(vR.x*3.+vR.y),dFdy(vR.x*3.+vR.y));vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);if(abs(dt)>1e-12&&abs(d.x)<.4&&abs(d.y)<.4)normal=normalize(normal-g*(d.x*r1+d.y*r2)/dt*uRad*1.2);}')};
  m.customProgramCacheKey=()=>'btrope';return m}
function depthMat(u){const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+VP).replace('#include <begin_vertex>',VN+'vec3 transformed=rc+objectNormal*uRad;vR=vec2(0.);vRPx=0.;')};m.customProgramCacheKey=()=>'btroped';return m}
/** four-fluked iron grapple; +Z points to the crown (away from the rope), ring at z=0 */
export function hookMesh(){if(!HOOK){const P=[],N=[],I=[];const add=(g,m)=>{if(m)g.applyMatrix4(m);const b=P.length/3,p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i))}const ix=g.index;for(let i=0;i<ix.count;i++)I.push(b+ix.getX(i))};
    const M4=(p,r)=>new THREE.Matrix4().compose(V(...p),_q.setFromEuler(new THREE.Euler(...r)).clone(),V(1,1,1));
    add(new THREE.TorusGeometry(.045,.012,6,14),M4([0,0,0],[0,PI/2,0]));add(new THREE.CylinderGeometry(.021,.028,.34,8),M4([0,0,.21],[PI/2,0,0]));add(new THREE.SphereGeometry(.042,8,6),M4([0,0,.385],[0,0,0]));
    for(let k=0;k<4;k++){const a=k*PI/2+PI/4,c=Math.cos(a),s=Math.sin(a),cv=new THREE.CatmullRomCurve3([[.01,.38],[.10,.43],[.195,.37],[.225,.25],[.205,.17]].map(([r,z])=>V(c*r,s*r,z)));const g=new THREE.TubeGeometry(cv,12,.017,6),p=g.attributes.position,row=7;for(let i=0;i<=12;i++){const q=cv.getPointAt(i/12),w=i/12,f=1.15-.45*w-(w>.8?(w-.8)*3.2:0);for(let j=0;j<row;j++){const o=i*row+j;_a.fromBufferAttribute(p,o).sub(q).multiplyScalar(f).add(q);p.setXYZ(o,_a.x,_a.y,_a.z)}}add(g);
      const fl=new THREE.ConeGeometry(.034,.10,4);fl.scale(1,1,.35);fl.rotateX(-PI/2);fl.rotateY(-.42);fl.rotateZ(a);fl.translate(c*.226,s*.226,.215);add(fl)}
    HOOK=new THREE.BufferGeometry();HOOK.setAttribute('position',new THREE.Float32BufferAttribute(P,3));HOOK.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));HOOK.setIndex(I);HM=new THREE.MeshStandardMaterial({color:0x34343a,metalness:.75,roughness:.45})}
  const m=new THREE.Mesh(HOOK,HM);m.castShadow=true;return m}
export class Rope{
  /** a,b: Vector3 (live reference) or getter fn(out)=>Vector3 ; null = free end. collide(p:Vector3,i)=>true if it pushed the node (friction). waveY(x,z)=>water height */
  constructor(scene,{n=22,r=.035,len=10,color=0xa67f48,hook=false,a=null,b=null,waveY=null,collide=null,shadow=true,iters=9,endMass=1}={}){
    this.n=n=Math.min(MAXN,n);this.len=len;this.r=r;this.a=a;this.b=b;this.waveY=waveY;this.collide=collide;this.iters=iters;this.endMass=endMass;this.scene=scene;this.wind=null;
    this.P=new Float32Array(n*3);this.Q=new Float32Array(n*3);this.tens=0;this.acc=0;this.alive=false;this.under=0;
    this.u={uN:{value:Array.from({length:MAXN},()=>new THREE.Vector4())},uCnt:{value:n},uRad:{value:r},uLen:{value:len},uPx:{value:.0009},uWetR:{value:0}};
    this.mat=ropeMat(this.u,color);this.mesh=new THREE.Mesh(tubeGeo(),this.mat);this.mesh.frustumCulled=false;this.mesh.castShadow=shadow;this.mesh.receiveShadow=true;if(shadow)this.mesh.customDepthMaterial=depthMat(this.u);scene.add(this.mesh);
    if(hook){this.hook=hookMesh();scene.add(this.hook)}this.hookDir=V(0,0,1);this.reset()}
  set visible(v){this.mesh.visible=v;if(this.hook)this.hook.visible=v}
  get visible(){return this.mesh.visible}
  /** lay the rope out between its ends (or in a heap at whichever end exists) */
  reset(pa,pb){const A=pa||get(this.a,_a)||V(),B=pb||get(this.b,_b)||_c.copy(A).setY(A.y-this.len),n=this.n,d=A.distanceTo(B),sag=Math.sqrt(Math.max(0,this.len*this.len-d*d))*.42;for(let i=0;i<n;i++){const t=i/(n-1),o=i*3;this.P[o]=this.Q[o]=lerp(A.x,B.x,t);this.P[o+1]=this.Q[o+1]=lerp(A.y,B.y,t)-sag*4*t*(1-t)*.6;this.P[o+2]=this.Q[o+2]=lerp(A.z,B.z,t)}this.alive=true;return this}
  node(i,o){const k=(i<0?this.n+i:i)*3;return o.set(this.P[k],this.P[k+1],this.P[k+2])}
  impulse(i,x,y,z){const k=(i<0?this.n+i:i)*3;this.Q[k]-=x/60;this.Q[k+1]-=y/60;this.Q[k+2]-=z/60}
  /** 0 slack .. 1 bar-taut .. >1 overloaded (ends further apart than the rope is long) */
  tension(){return this.tens}
  update(dt,t=0){if(!this.visible)return;this.acc=Math.min(this.acc+dt,.05);const h=1/60,P=this.P,Q=this.Q,n=this.n;let steps=0;
    const A=get(this.a,_a),B=get(this.b,_b);
    while(this.acc>=h-1e-6&&steps<3){this.acc-=h;steps++;const l=Math.max(.02,this.len/(n-1)),ax=this.wind?this.wind.x*.5:0,az=this.wind?this.wind.y*.5:0;
      for(let i=0;i<n;i++){const o=i*3,x=P[o],y=P[o+1],z=P[o+2];const f=.991,g=-9.8*h*h;P[o]=x+(x-Q[o])*f+ax*h*h;P[o+1]=y+(y-Q[o+1])*f+g;P[o+2]=z+(z-Q[o+2])*f+az*h*h;Q[o]=x;Q[o+1]=y;Q[o+2]=z}
      if(this.waveY&&!(this.under=0))for(let i=0;i<n;i++){const o=i*3;if(P[o+1]>4.5)continue;const w=this.waveY(P[o],P[o+2]);if(P[o+1]<w){this.under++;const last=i==n-1&&this.hook&&!B,s=last?.02:.25;P[o+1]+=(w-.03-P[o+1])*s;Q[o]+=(P[o]-Q[o])*.14;Q[o+1]+=(P[o+1]-Q[o+1])*.2;Q[o+2]+=(P[o+2]-Q[o+2])*.14}}
      for(let k=0;k<this.iters;k++){if(A){P[0]=A.x;P[1]=A.y;P[2]=A.z}if(B){const o=n*3-3;P[o]=B.x;P[o+1]=B.y;P[o+2]=B.z}
        const fw=k&1;for(let q=0;q<n-1;q++){const i=fw?q:n-2-q,o=i*3,dx=P[o+3]-P[o],dy=P[o+4]-P[o+1],dz=P[o+5]-P[o+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6,e=(d-l)/d;if(e<0&&e>-.02)continue;let wa=i==0&&A?0:1,wb=i==n-2?(B?0:1/this.endMass):1;const s=wa+wb;if(!s)continue;const ka=e*wa/s*(e<0?.5:1),kb=e*wb/s*(e<0?.5:1);P[o]+=dx*ka;P[o+1]+=dy*ka;P[o+2]+=dz*ka;P[o+3]-=dx*kb;P[o+4]-=dy*kb;P[o+5]-=dz*kb}}
      // long-range attachments: no rubber-band stretch, whatever the iteration count
      for(let i=1;i<n;i++)for(let e=0;e<2;e++){const E=e?B:A;if(!E)continue;const m=(e?n-1-i:i)*l*1.004,o=i*3,dx=P[o]-E.x,dy=P[o+1]-E.y,dz=P[o+2]-E.z,d2=dx*dx+dy*dy+dz*dz;if(m>0&&d2>m*m){const s=m/Math.sqrt(d2)-1,w=A&&B?.5:1;P[o]+=dx*s*w;P[o+1]+=dy*s*w;P[o+2]+=dz*s*w}}
      if(this.collide)for(let i=1;i<n-(B?1:0);i++){const o=i*3;_c.set(P[o],P[o+1],P[o+2]);if(this.collide(_c,i)){P[o]=_c.x;P[o+1]=_c.y;P[o+2]=_c.z;Q[o]=lerp(P[o],Q[o],.6);Q[o+1]=lerp(P[o+1],Q[o+1],.5);Q[o+2]=lerp(P[o+2],Q[o+2],.6)}}}
    // exact ends every frame (moving decks) ; interpolate the rest visually
    if(A){P[0]=A.x;P[1]=A.y;P[2]=A.z}if(B){const o=n*3-3;P[o]=B.x;P[o+1]=B.y;P[o+2]=B.z}
    if(A&&B){const q=A.distanceTo(B)/this.len;this.tens=smooth(.80,1,q)+Math.max(0,q-1)*6;if(q>.985){const k=sat((q-.985)*50);for(let i=1;i<n-1;i++){const o=i*3,s=i/(n-1),sg=.02*this.len*(1-k*.8)*4*s*(1-s)*.12;P[o]=lerp(P[o],lerp(A.x,B.x,s),k*.5);P[o+1]=lerp(P[o+1],lerp(A.y,B.y,s)-sg,k*.5);P[o+2]=lerp(P[o+2],lerp(A.z,B.z,s),k*.5)}}}else this.tens*=.9;
    const U=this.u.uN.value,vb=this.tens>.9?Math.min(.012,(this.tens-.9)*.05):0;for(let i=0;i<n;i++){const o=i*3;U[i].set(P[o],P[o+1]+vb*Math.sin(t*61+i)*Math.sin(i/(n-1)*PI),P[o+2],0)}
    this.u.uLen.value=this.len;this.u.uWetR.value+=((this.under>n*.3?1:0)-this.u.uWetR.value)*Math.min(1,dt*2);
    if(this.hook){const o=n*3-3;this.hook.position.set(P[o],P[o+1],P[o+2]);if(!this.hookFix){_c.set(P[o]-P[o-6],P[o+1]-P[o-5],P[o+2]-P[o-4]);if(_c.lengthSq()>1e-6)this.hookDir.lerp(_c.normalize(),Math.min(1,dt*14)).normalize()}this.hook.quaternion.setFromUnitVectors(_z,this.hookDir);if(this.spin)this.hook.quaternion.multiply(_q.setFromAxisAngle(_z,this.spin))}}
  dispose(){this.scene.remove(this.mesh);if(this.hook)this.scene.remove(this.hook);this.mat.dispose();this.mesh.customDepthMaterial?.dispose()}
}
/** a volley of 3–4 hooks. Endpoints are getters fn(out)=>Vector3 in WORLD space (use ship.group.localToWorld). */
export class Grapple{
  constructor(scene,{waveY=null,collide=null,max=4,r=.034,onAttach,onMiss,onSplash,onCreak,onHome}={}){Object.assign(this,{waveY,onAttach,onMiss,onSplash,onCreak,onHome});this.H=[];for(let i=0;i<max;i++){const R=new Rope(scene,{n:22,r,hook:true,waveY,collide,color:[0xa67f48,0x98733f,0xb08a52,0x8e6b3a][i%4],endMass:5});R.visible=false;this.H.push({R,st:'idle',t:0,i})}this.k=0;this.tension=0;this.crk=0}
  get state(){let f=0,a=0,r=0;for(const h of this.H){if(h.st=='wait'||h.st=='fly')f=1;else if(h.st=='on')a=1;else if(h.st!='idle')r=1}return f?'flying':a?'attached':r?'retracting':'idle'}
  get attached(){let n=0;for(const h of this.H)if(h.st=='on')n++;return n}
  /** miss: array of booleans, or a chance 0..1 */
  fire(from,target,{speed=34,stagger=.13,miss=0,minLen=2.4}={}){const n=Math.min(this.H.length,from.length,target.length);this.k=0;this.minLen=minLen;
    for(let i=0;i<n;i++){const h=this.H[i],R=h.R;R.visible=false;h.from=from[i];h.to=target[i];h.st='wait';h.t=-i*stagger-Math.random()*stagger*.6;h.sp=speed*(.93+Math.random()*.14);h.miss=Array.isArray(miss)?!!miss[i]:Math.random()<miss;h.off=h.miss?V((Math.random()-.5)*5,-6,(Math.random()-.5)*5):V();h.spl=false;h.ph=Math.random()*6.28;h.p=V();h.v=V()}
    for(let i=n;i<this.H.length;i++)if(this.H[i].st!='idle')this._home(this.H[i]);return n}
  /** k 0..1 : haul in. Rope length goes from what it was at attach to minLen, but never visibly beyond what the ends allow. */
  reel(k){this.k=sat(k)}
  release(){for(const h of this.H){if(h.st=='wait'){h.st='idle';h.R.visible=false}else if(h.st=='on'||h.st=='fly'){this._drop(h)}}this.k=0}
  _drop(h){const R=h.R;h.st='fall';h.t=0;R.b=null;R.hookFix=false;const n=R.n;R.impulse(n-1,(Math.random()-.5)*2,1.6,(Math.random()-.5)*2);h.L=R.len=Math.max(R.len,R.node(0,_a).distanceTo(R.node(-1,_b))*1.02)}
  _home(h){h.st='idle';h.R.visible=false;this.onHome?.(h.i)}
  update(dt,t=0){let T=0;for(const h of this.H){if(h.st=='idle')continue;const R=h.R;h.t+=dt;
      if(h.st=='wait'){if(h.t<0)continue;h.st='fly';h.t=0;const A=get(h.from,_a);h.o=A.clone();get(h.to,_b).add(h.off);h.D=A.distanceTo(_b);h.T=clamp(h.D/h.sp,.3,2.2);h.arc=h.D*.13+.6;R.a=h.from;R.b=h.p;h.p.copy(A);R.len=.6;R.reset(A,A);R.hookFix=true;R.visible=true}
      if(h.st=='fly'){const s=Math.min(1,h.t/h.T),B=get(h.to,_b).add(h.off);_c.copy(h.p);h.p.lerpVectors(h.o,B,s);h.p.y+=h.arc*4*s*(1-s);_d.copy(h.p).sub(_c);if(_d.lengthSq()>1e-8){R.hookDir.lerp(_d.normalize(),.5).normalize();h.v.copy(h.p).sub(_c).divideScalar(Math.max(dt,.001))}R.spin=h.ph+h.t*9;
        const A=get(h.from,_a);R.len=Math.max(.6,A.distanceTo(h.p)*(1.05+.10*(1-s))+.25);
        // the coil pays out: a travelling corkscrew that dies towards the hook and as the rope straightens
        const n=R.n,am=(1-s*.75)*2.4*dt*60;for(let i=2;i<n-2;i++){const u=i/(n-1),w=h.ph+u*24-h.t*15,q=am*Math.sin(u*PI)*.045,o=i*3;R.P[o]+=Math.cos(w)*q*.7;R.P[o+1]+=Math.sin(w)*q;R.P[o+2]+=Math.cos(w+1.3)*q*.7}
        const wy=h.miss&&this.waveY?this.waveY(h.p.x,h.p.z):-1e9;
        if(h.miss&&(h.p.y<wy||s>=1)){this.onSplash?.(h.p,.35,h.i);this.onMiss?.(h.i);h.spl=true;this._drop(h)}
        else if(s>=1){h.st='on';h.t=0;h.b=B.clone();const tg=h.to;R.b=o=>get(tg,o);const d=A.distanceTo(B);h.L0=d*1.10+.35;R.len=h.L0;h.kick=1;R.spin=h.ph;_d.copy(A).sub(B).normalize();R.hookDir.copy(_d).negate().addScaledVector(_z.set(0,1,0),-.9).normalize();_z.set(0,0,1);for(let i=2;i<n-1;i++)R.impulse(i,(Math.random()-.5)*2.4,(Math.random()-.5)*3+1.2*Math.sin(i),(Math.random()-.5)*2.4);this.onAttach?.(h.i,B)}}
      else if(h.st=='on'){const A=get(h.from,_a),B=get(h.to,_b),d=A.distanceTo(B),want=lerp(h.L0,Math.min(this.minLen,h.L0),this.k),tk=d/want;const slack=lerp(1.10,1.004,sat(this.k*6));R.len+=(clamp(want,d*1.001,Math.max(d*slack+.02,d*1.004))-R.len)*Math.min(1,dt*9);if(this.k<.004)R.len=Math.max(R.len,Math.min(h.L0,d*1.3));
        const tn=this.k<.004?R.tens*.4:sat((R.len/d<1.03?1:.4))*Math.min(1.6,Math.max(.25,smooth(.9,1.25,tk)+Math.max(0,tk-1.25)*.3));h.tn=(h.tn||0)+(tn-(h.tn||0))*Math.min(1,dt*6);if(h.tn>T)T=h.tn;
        if(h.tn>.36&&this.onCreak&&(this.crk-=dt*(.5+h.tn))<0){this.crk=.7+Math.random()*1.6;this.onCreak(h.i,A,h.tn)}}
      else if(h.st=='fall'){const e=R.node(-1,_b);if(!h.spl&&this.waveY&&e.y<this.waveY(e.x,e.z)+.05){h.spl=true;this.onSplash?.(e.clone(),.4,h.i)}if(h.t>(h.spl?.45:.8)){h.st='haul';h.t=0;h.L=R.len}}
      else if(h.st=='haul'){const T=clamp(h.L/9,1.05,2.6),s=smooth(0,T,h.t);R.len=lerp(h.L,.35,s);const A=R.node(0,_a),e=R.node(-1,_b);if(s>.55)R.impulse(-1,0,.5,0);if(h.t>T||(s>.8&&A.distanceTo(e)<.6)){this._home(h);continue}}
      R.update(dt,t)}
    this.tension=T}
  dispose(){for(const h of this.H)h.R.dispose()}
}
