import * as THREE from 'three';
import { G, clamp, lerp, sat, smooth, kick } from './util.js';
let PM=null;
/** the pictures of smoke and sparks: their shaders go to the driver early */
export function prepFx(r){if(PM)return;PM=new Map();for(const f of[BAKE1,BAKE2.replace('OUT','l'),BAKE2.replace('OUT','vec4(fr,bk,c.z,c.x)'),NOISETEX])PM.set(f,new THREE.ShaderMaterial({vertexShader:FS,fragmentShader:f,uniforms:{},depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false}));kick(r,[...PM.values()])}
/* Fx: every soft particle (smoke, fire, spray, glow, sparks, foam) lives in ONE pooled, depth-sorted, instanced draw
 * with premultiplied blending. Smoke is shaded with "6-way" light maps baked from ray-marched 3D noise, so puffs are lit
 * correctly by the sun/moon, sky ambient and muzzle flashes. Draw calls: sprites, debris, rain, gulls, bolt, arc (6 max; hidden when idle). */
const MAX=3072, S=32, IS=20, TAU=Math.PI*2, R=Math.random, rr=(a,b)=>a+(b-a)*R();
// particle record
const PX=0,PY=1,PZ=2,VX=3,VY=4,VZ=5,AGE=6,LIFE=7,S0=8,S1=9,GROW=10,ROT=11,RV=12,CELL=13,SEED=14,CR=15,CG=16,CB=17,ALPHA=18,HEAT=19,COOL=20,DRAG=21,GRAV=22,WIND=23,TURB=24,MODE=25,STR=26,ADD=27,FIN=28,FOUT=29,GY=30,ER=31;
// atlas cells : 0-7 smoke, 8-9 plume, 10-11 spray burst, 12 flame a, 13 flame b, 14 foam ring, 15 glow/dot/star (sub-selected in shader by cell 15,16,17)
const PLUME=8,SPRAY=10,FLAME=12,FOAM=14,GLOW=15,DOT=16,STAR=17;
const _v=new THREE.Vector3(),_u=new THREE.Vector3(),_w=new THREE.Vector3(),_q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_m=new THREE.Matrix4(),_s=new THREE.Vector3(),_c=new THREE.Color(),_e=new THREE.Euler();

const FS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const NOISE=`precision highp float;varying vec2 vUv;
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
const mat3 M3=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float bil(vec3 p,int o){p=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*p;float v=0.,a=.55,s=0.;for(int i=0;i<6;i++){if(i>=o)break;v+=a*abs(2.*n3(p)-1.);s+=a;a*=.52;p=M3*p*2.07+11.3;}return v/s;}
float fb(vec3 p){p=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*p;float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n3(p);a*=.5;p=M3*p*2.03+7.7;}return v/.97;}
float drops(vec2 p,float f,float dens,float sd){vec2 g=p*f,i=floor(g);float m=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec2 r=h2(c+sd),r2=h2(c+sd+71.);if(r2.x>dens)continue;
  float rad=.09+.24*r2.y*r2.y;m=max(m,smoothstep(rad,rad*.45,length((g-c-.2-.6*r)*vec2(1.,.75))));}return m;}
`;
const BAKE1=NOISE+`
void main(){vec2 g=vUv*4.;vec2 c=floor(g);float id=c.x+c.y*4.;vec2 p=fract(g)*2.-1.;float edge=1.-smoothstep(.84,.98,max(abs(p.x),abs(p.y)));vec3 sd=vec3(id*17.3,id*7.1,id*3.7);
 float al=0.,h=0.,er=0.,th=0.;
 if(id<8.){
  float T=1.,hz=0.,w=0.,en=0.;const float N=26.;
  vec3 b[5];float br[5];b[0]=vec3(0);br[0]=.5;
  for(int k=1;k<5;k++){float a=6.283*h1(sd+float(k)*3.1),q=.2+.22*h1(sd+float(k)*5.7);b[k]=vec3(cos(a)*q,sin(a)*q,(h1(sd+float(k)*9.)-.4)*.5);br[k]=.26+.17*h1(sd+float(k)*2.3);}
  for(float i=0.;i<N;i++){float z=.86-1.72*(i+.5)/N;vec3 P=vec3(p,z);float d=9.;for(int k=0;k<5;k++){float e=length(P-b[k])-br[k];float hh=clamp(.5+.5*(d-e)/.16,0.,1.);d=mix(d,e,hh)-.16*hh*(1.-hh)*.5;}
   if(d>.32)continue;
   float n=bil(P*2.1+sd,5);float den=clamp((n*.8-.2-d)*3.6,0.,1.);float dT=exp(-den*.5);hz+=z*T*(1.-dT);w+=T*(1.-dT);en+=n*T*(1.-dT);th+=den/N;T*=dT;}
  al=1.-T;h=w>.001?hz/w:-.5;er=clamp((w>.001?en/w:0.)*1.1+.55*(1.-length(p))*al,0.,1.);
 }else if(id<10.){ // vertical water plume: bundle of ragged jets of different height
  float y=p.y*.5+.5;float wx=(fb(vec3(p.x*2.5,p.y*2.2,id*5.))-.5)*.5*y;float x=p.x+wx;float wd=mix(.17,.6,pow(y,1.15));float sx=x/wd;
  float top=.42+.62*fb(vec3(sx*2.6,id*3.,2.))-.28*sx*sx;float st=fb(vec3(sx*5.5,y*3.2,id*3.)),ri=1.-bil(vec3(sx*4.5,y*3.6,id*4.),5);
  float brk=smoothstep(.0,.55,st*1.1+ri*.35-.18-y*.42);float body=(1.-smoothstep(.45,1.05,abs(sx)+(st-.5)*.9))*(1.-smoothstep(top-.2,top+.1,y+(ri-.6)*.3));
  float d1=max(drops(p+vec2(0,.13),12.,.6,id),max(drops(p,20.,.65,id+3.),drops(p,33.,.6,id+7.)));float dz=(1.-smoothstep(.5,1.35,abs(sx)+(st-.5)))*smoothstep(.2,.6,y)*(1.-smoothstep(.72,.97,y+(st-.5)*.4));
  float D=body*brk*(.25+1.05*ri);al=clamp(max(D*1.35,d1*dz*.9),0.,1.)*smoothstep(0.,.2,y);h=D*.55+ri*.45-abs(sx)*.2;er=clamp(.15+ri*.55+body*.3*st,0.,1.);th=D*.22;
 }else if(id<12.){ // spray burst: torn sheet + droplets
  vec2 c0=(h2(vec2(id,3.))-.5)*.35;vec2 w0=vec2(fb(vec3(p*2.2,id*3.)),fb(vec3(p*2.2,id*3.+9.)))-.5;vec2 e=p-c0+w0*.55;float r=length(e),a=atan(e.y,e.x);
  float rea=.3+.75*fb(vec3(cos(a)*1.4,sin(a)*1.4,id*11.));float ray=1.-bil(vec3(cos(a)*2.4,sin(a)*2.4,r*1.6+id*7.),5),sh=fb(vec3(p*4.2,id*5.)),rg=1.-bil(vec3(p*2.8,id*13.),5);
  float body=1.-smoothstep(rea*.35,rea*1.02,r+(.62-ray)*.35);
  float d1=max(drops(p,10.,.5,id+1.),max(drops(p,17.,.6,id+5.),drops(p,29.,.6,id+8.)));float dz=(1.-smoothstep(rea*.75,rea*1.5,r))*(1.-smoothstep(.75,.95,length(p)));
  float D=body*smoothstep(.22,.62,sh*.6+rg*.45)*(.35+.9*rg);al=clamp(max(D*1.3,d1*dz*.9),0.,1.);h=D*.5+rg*.5-r*.3;er=clamp(.1+rg*.6+body*.3*sh*2.,0.,1.);th=D*.2;
 }else if(id<14.){ // flame tongues
  float y=p.y*.5+.5;float x=p.x+(fb(vec3(p.x*1.3,p.y*1.5-1.,id*4.))-.5)*.75*y;float n=fb(vec3(x*3.4,p.y*1.5,id*6.)),n2=1.-bil(vec3(x*2.6,p.y*1.2,id*8.),4);
  float f=1.12-abs(x)*1.75-pow(y,1.25)*1.12+(n-.5)*1.5+(n2-.6)*.5;float sidef=1.-smoothstep(.5,.85,abs(p.x));
  al=smoothstep(.12,.5,f)*sidef*smoothstep(0.03+.16*p.x*p.x*2.,.32+p.x*p.x*.5,y)*(1.-smoothstep(.8,.98,y));h=f*.5;er=clamp(f*.75,0.,1.)*al;th=al*.3;
 }else if(id<15.){ // foam ring/patch lying on the water: r=1 outline, lacy inside
  float r=length(p)+(fb(vec3(p*2.4,3.))-.5)*.42;float lace=1.-bil(vec3(p*4.2+(fb(vec3(p*3.,9.))-.5)*1.3,5.),4);lace=smoothstep(.62,.93,lace);
  float ring=smoothstep(.55,.76,r)*(1.-smoothstep(.78,.92,r));float ins=(1.-smoothstep(.5,.85,r));al=clamp(ring*(.35+.9*lace+.35*fb(vec3(p*9.,1.)))+ins*lace*.85,0.,1.);h=al*.2;er=clamp(lace*.7+ring*.4,0.,1.);th=al*.1;
 }
 gl_FragColor=vec4(al*edge,h,er,th);}`;
const BAKE2=NOISE+`uniform sampler2D t;uniform float px;
vec4 T(vec2 u){vec2 c=floor(vUv*4.);return texture2D(t,clamp(u,(c+.01)/4.,(c+.99)/4.));}
float H(vec2 u){vec4 a=T(u);return mix(-.45,a.y,smoothstep(0.,.35,a.x));}
float occ(vec2 d,float h){float o=0.,ho=0.;for(float i=1.;i<8.;i++){float s=i*.0135;vec4 a=T(vUv+d*s);o+=a.w*.9;ho=max(ho,(mix(-1.,a.y,a.x)-h)/(s*7.+.05));}return exp(-o*.85)*(1.-.62*smoothstep(.0,1.1,ho));}
void main(){vec4 c=T(vUv);float id=floor(vUv.x*4.)+4.*floor(vUv.y*4.);
 vec2 e=vec2(px,0.),E=vec2(px*4.,0.);vec2 g=vec2(H(vUv-e)-H(vUv+e),H(vUv-e.yx)-H(vUv+e.yx))*1.0+vec2(H(vUv-E)-H(vUv+E),H(vUv-E.yx)-H(vUv+E.yx))*.55;
 vec3 n=normalize(vec3(g*(id<8.?3.:1.6),.5));float ao=0.;for(float i=0.;i<8.;i++){float a=i*.785;vec2 d=vec2(cos(a),sin(a));ao+=max(0.,H(vUv+d*.012)-c.y)+.6*max(0.,H(vUv+d*.035)-c.y);}ao=exp(-ao*.55);
 vec4 s=vec4(occ(vec2(1,0),c.y),occ(vec2(-1,0),c.y),occ(vec2(0,1),c.y),occ(vec2(0,-1),c.y));
 vec4 l=clamp(vec4(n.x,-n.x,n.y,-n.y)*.62+.42,0.,1.)*mix(vec4(1),s,.85)*(.45+.55*ao)*1.25;
 float fr=(.35+.65*n.z)*(.35+.65*ao),bk=exp(-c.w*5.5)*(.55+.45*ao);
 gl_FragColor=OUT;}`;
const NOISETEX=NOISE+`float tn(vec2 p,float T,float s){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 #define Q(o) h1(vec3(mod(i+o,T),s))
 return mix(mix(Q(vec2(0,0)),Q(vec2(1,0)),f.x),mix(Q(vec2(0,1)),Q(vec2(1,1)),f.x),f.y);}
float tf(float T,float s){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*tn(vUv*T,T,s);T*=2.;a*=.5;}return v/.97;}
void main(){gl_FragColor=vec4(smoothstep(.2,.8,tf(4.,1.)),smoothstep(.2,.8,tf(4.,9.)),tf(8.,17.),1.);}`;

const COMMON=`uniform vec3 uFogC;uniform float uFogD;
vec3 tm(vec3 c){
#ifdef TONE_MAPPING
 c=toneMapping(c);
#endif
 return linearToOutputTexel(vec4(c,1.)).rgb;}`;
const SPV=`attribute vec4 i0,i1,i2,i3,i4;uniform vec3 uSun;uniform vec4 uFl[4];
varying vec2 vQ;varying vec4 vC;varying vec4 vP;varying vec3 vL;varying float vFl,vD,vCell,vSeed,vAge,vWy;
void main(){vec3 c=i0.xyz;float s=i0.w;vec3 V=normalize(cameraPosition-c);vec3 r,u,f=V;vec2 q=position.xy;float cr=cos(i1.x),sr=sin(i1.x);vec3 cu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 float len=s;
 if(i4.w<-.5){f=i4.xyz;vec3 a=normalize(cross(vec3(0,0,1),f)),b=cross(f,a);r=a*cr+b*sr;u=b*cr-a*sr;}
 else if(i4.w>0.){u=i4.xyz;r=cross(u,V);float k=length(r);r=k>.02?r/k:normalize(cross(cu,V));f=cross(r,u);len=s*mix(1.,i4.w,smoothstep(.0,.5,k));}
 else{vec3 a=normalize(cross(cu,V)),b=cross(V,a);r=a*cr+b*sr;u=b*cr-a*sr;}
 if(fract(i1.w*7.31)>.5)r=-r;
 vec3 w=c+(r*q.x*s+u*q.y*len)*.5;
 vL=vec3(dot(uSun,r),dot(uSun,u),dot(uSun,f));vQ=q*.5+.5;vC=i2;vP=i3;vCell=i1.y;vSeed=i1.w;vAge=i1.z;
 float fl=0.;for(int k=0;k<4;k++){vec3 d=uFl[k].xyz-w;fl+=uFl[k].w/(1.+dot(d,d)*.09);}vFl=fl;
 vec4 mv=viewMatrix*vec4(w,1.);vD=-mv.z;
 if(i4.w<-.5)mv.xyz*=1.-min(.5,.9/max(vD,.1));
 vWy=w.y;gl_Position=projectionMatrix*mv;}`;
const SPF=`uniform sampler2D tA,tB,tN;uniform vec3 uSunC,uAT,uAB;uniform float uTime;
varying vec2 vQ;varying vec4 vC;varying vec4 vP;varying vec3 vL;varying float vFl,vD,vCell,vSeed,vAge,vWy;
${COMMON}
vec3 bb(float t){t=max(t,0.);return vec3(4.6*pow(t,1.45),1.95*pow(t,2.05),.95*pow(t,4.6))*smoothstep(.04,.42,t);}
void main(){float cell=floor(vCell+.5),heat=vP.x,ero=vP.y,add=vP.z;float fog=1.-exp(-uFogD*uFogD*vD*vD);float near=smoothstep(.35,2.6,vD);
 if(cell>14.5){vec2 p=vQ*2.-1.;float r=length(p),a;
  if(cell<15.5){a=max(0.,1.-r);a=a*a*(.35+.65*a*a);}
  else if(cell<16.5){a=smoothstep(1.,.25,r);a*=a;}
  else{float an=atan(p.y,p.x);float k=.5+.5*texture2D(tN,vec2(an*.95493,vSeed)).r+.9*pow(texture2D(tN,vec2(an*1.27324,vSeed+.37)).g,3.);a=pow(max(0.,1.-r/clamp(k*.72,.1,1.)),1.6)+.9*exp(-r*r*14.);a*=smoothstep(1.,.7,r);}
  a*=vC.a*near;
  vec3 col=vC.rgb*mix(uSunC*.5+uAT+vFl,vec3(1.),add);if(heat>0.)col=bb(heat);
  if(add>.5){gl_FragColor=vec4(tm(col*a*(1.-fog)),heat>0.?a*.55:0.);}else{gl_FragColor=vec4(tm(mix(col,uFogC,fog))*a,a);}
  return;}
 bool smoke=cell<7.5,flame=cell>11.5&&cell<13.5;
 vec2 q=vQ,m=4.*q*(1.-q);vec3 n=texture2D(tN,q*(flame?vec2(.45,.35):vec2(.5))+vSeed*vec2(3.17,7.71)+(flame?vec2(0.,-uTime*.55):vec2(.11,.17)*vAge)).rgb;
 float wa=smoke?.2:flame?.26*q.y:.03;q+=(n.xy-.5)*wa*min(m.x*1.4,1.)*min(m.y*1.4,1.);
 vec2 cl=vec2(mod(cell,4.),floor(cell*.25+.001));vec2 uv=(cl+clamp(q,.004,.996))*.25;
 vec4 A=texture2D(tA,uv),B=texture2D(tB,uv);
 float e=B.b*(smoke?.62+.76*n.b:1.);float w=smoke?.34:.16;float a=B.a*smoothstep(ero-w*.35,ero+w,e)*vC.a*near;
 if(vP.w>-90.)a*=smoothstep(vP.w-.2,vP.w+(smoke?2.2:.35),vWy);
 if(a<.003)discard;
 vec3 l=normalize(vL),p2=max(l,0.),m2=max(-l,0.);p2*=p2;m2*=m2;
 float dir=A.r*p2.x+A.g*m2.x+A.b*p2.y+A.a*m2.y+B.r*p2.z+B.g*m2.z*(smoke?.9:1.2);
 float cav=smoke?.4+.6*B.r*B.r:.8+.2*B.r;
 vec3 amb=(uAT*(.3+A.b*.75)+uAB*A.a*.6)*cav;
 vec3 lit=vC.rgb*(uSunC*dir*1.15+amb+vec3(2.6,1.35,.5)*vFl*(.35+.65*B.r));
 vec3 em=vec3(0.);
 if(heat>0.){lit*=mix(vec3(1.),vec3(.62,.36,.14),clamp(heat*2.6,0.,1.));float T=heat*(flame?.3+.78*B.b*smoothstep(ero-.1,ero+.8,e):.42+.95*smoothstep(ero*.5,ero*.5+.85,e)*(.45+.55*B.a));em=bb(T);if(smoke)em*=.75+.5*n.r;}
 lit=mix(lit,uFogC,fog);
 gl_FragColor=vec4(tm(lit)*a*(1.-add)+tm(em*a*(1.-fog)),a*(1.-add*.45));}`;

export class Fx{
  constructor(renderer,scene,{waveHeight}={}){
    this.scene=scene;this.wave=waveHeight||(()=>0);this.t=0;this.storm=0;this.night=0;this.n=0;
    this._bake(renderer);
    // ---- sprites
    const P=this.P=new Float32Array(MAX*S);this.keys=new Uint32Array(MAX);
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);
    this.ib=new THREE.InstancedInterleavedBuffer(new Float32Array(MAX*IS),IS,1).setUsage(THREE.DynamicDrawUsage);
    for(let i=0;i<5;i++)g.setAttribute('i'+i,new THREE.InterleavedBufferAttribute(this.ib,4,i*4));g.instanceCount=0;
    this.U={tA:{value:this.tA},tB:{value:this.tB},tN:{value:this.tN},uSun:G.uSunDir,uSunC:{value:new THREE.Color()},uAT:{value:new THREE.Color()},uAB:{value:new THREE.Color()},uFogC:{value:new THREE.Color(.6,.75,.9)},uFogD:{value:0},uTime:{value:0},uFl:{value:[0,1,2,3].map(()=>new THREE.Vector4())}};
    const pm={transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor};this._pm=pm;
    this.sprites=this._mesh(g,new THREE.ShaderMaterial({uniforms:this.U,vertexShader:SPV,fragmentShader:SPF,...pm}),20);
    // ---- two always-present lights (constant count => no shader recompiles)
    this.flashL=globalThis.__lamp(THREE,0xffa850,0,45,1.7);this.fireL=globalThis.__lamp(THREE,0xff8030,0,26,1.8);scene.add(this.flashL,this.fireL);
    this.fl=[0,1,2,3].map(()=>({t:9,d:.1,p:0}));this.fli=0;
    this.fires=[];for(let i=0;i<32;i++)this.fires.push(this._fireHandle());
    this.trails=[];for(let i=0;i<32;i++)this.trails.push({m:null,p:new THREE.Vector3(),age:0});
    this._debris();this._rain();this._bolt();this._arc();this._gulls();
  }
  _mesh(g,m,order){const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=order;o.visible=false;this.scene.add(o);return o}
  _bake(r){const N=1536,sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));sc.add(q);
    const old=r.getRenderTarget(),tm=r.toneMapping;r.toneMapping=THREE.NoToneMapping;
    prepFx(r);const go=(rt,fs,u)=>{const m=q.material=PM.get(fs);PM.delete(fs);if(u)m.uniforms=u;r.setRenderTarget(rt);r.render(sc,cam);q.material.dispose();return rt.texture};
    const h=new THREE.WebGLRenderTarget(N,N,{type:THREE.HalfFloatType,depthBuffer:false});go(h,BAKE1);
    const mk=(n,w)=>new THREE.WebGLRenderTarget(n,n,{depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,wrapS:w,wrapT:w}),C=THREE.ClampToEdgeWrapping,u={t:{value:h.texture},px:{value:1.5/N}};
    this.tA=go(mk(N,C),BAKE2.replace('OUT','l'),u);this.tB=go(mk(N,C),BAKE2.replace('OUT','vec4(fr,bk,c.z,c.x)'),u);this.tN=go(mk(256,THREE.RepeatWrapping),NOISETEX);
    r.setRenderTarget(old);r.toneMapping=tm;h.dispose();q.geometry.dispose()}

  /* spawn: returns record offset with sane defaults. o=P; write fields directly (no allocation) */
  _p(x,y,z,vx,vy,vz,life,s0,s1,cell){let i=this.n;if(i>=MAX)i=(R()*MAX)|0;else this.n++;const o=i*S,P=this.P;
    P[o]=x;P[o+1]=y;P[o+2]=z;P[o+3]=vx;P[o+4]=vy;P[o+5]=vz;P[o+6]=0;P[o+7]=life;P[o+8]=s0;P[o+9]=s1;P[o+10]=2;P[o+11]=R()*TAU;P[o+12]=0;P[o+13]=cell;P[o+14]=R();P[o+15]=P[o+16]=P[o+17]=.9;P[o+18]=1;P[o+19]=0;P[o+20]=4;P[o+21]=1;P[o+22]=0;P[o+23]=1;P[o+24]=0;P[o+25]=0;P[o+26]=1;P[o+27]=0;P[o+28]=.06;P[o+29]=.45;P[o+30]=-99;P[o+31]=.5;return o}
  _col(o,r,g,b,a){const P=this.P;P[o+CR]=r;P[o+CG]=g;P[o+CB]=b;P[o+ALPHA]=a}
  _flash(p,power,dur){const f=this.fl[this.fli],u=this.U.uFl.value[this.fli];this.fli=(this.fli+1)&3;f.t=0;f.d=dur;f.p=power;u.set(p.x,p.y,p.z,0);this.flashL.position.set(p.x,p.y+.3,p.z);this._lp=power;this._lt=0;this._ld=dur}
  _smoke(x,y,z,vx,vy,vz,life,s0,s1,g,a){const o=this._p(x,y,z,vx,vy,vz,life,s0,s1,(R()*8)|0),P=this.P;P[o+RV]=rr(-.35,.35);this._col(o,g,g*.985,g*.96,a);P[o+GY]=0;return o}
  _spark(x,y,z,vx,vy,vz,life,size,heat){const o=this._p(x,y,z,vx,vy,vz,life,size,size*.5,DOT),P=this.P;P[o+HEAT]=heat;P[o+COOL]=1.1/life;P[o+ADD]=1;P[o+MODE]=1;P[o+STR]=.045;P[o+GRAV]=-7;P[o+DRAG]=1.2;P[o+WIND]=.3;P[o+TURB]=.6;P[o+FIN]=0;P[o+FOUT]=.7;return o}
  _drop(x,y,z,vx,vy,vz,life,size,a){const o=this._p(x,y,z,vx,vy,vz,life,size,size*.6,DOT),P=this.P;this._col(o,.95,1,1.02,a);P[o+MODE]=1;P[o+STR]=.03;P[o+GRAV]=-9.8;P[o+DRAG]=.35;P[o+WIND]=.15;P[o+FIN]=0;P[o+FOUT]=.75;return o}

  /** cannon shot: pos = muzzle (world), dir = unit-ish world direction */
  muzzle(pos,dir){const P=this.P,d=_v.copy(dir).normalize(),{x,y,z}=pos;_u.set(-d.z,0,d.x).normalize();_w.crossVectors(_u,d);let o;
    this._flash(_s.set(x+d.x*1.2,y+d.y*1.2,z+d.z*1.2),1,.2);
    // flash: star, glow, tongue of fire
    o=this._p(x+d.x*.7,y+d.y*.7,z+d.z*.7,d.x*6,d.y*6,d.z*6,.13,4,5.6,STAR);P[o+HEAT]=1.15;P[o+COOL]=6;P[o+ADD]=1;P[o+FIN]=0;P[o+FOUT]=.35;P[o+WIND]=0;
    o=this._p(x+d.x*1.6,y+d.y*1.6,z+d.z*1.6,0,0,0,.26,11,15,GLOW);P[o+HEAT]=.55;P[o+COOL]=5;P[o+ADD]=1;P[o+ALPHA]=.45+.35*this.night;P[o+FIN]=0;P[o+FOUT]=.1;P[o+WIND]=0;
    for(let i=0;i<9;i++){const k=i/8,v=lerp(8,34,k),sp=1.5+2.2*k;const a=rr(-1,1)*sp,b=rr(-1,1)*sp;
      o=this._p(x+d.x*k*1.3,y+d.y*k*1.3,z+d.z*k*1.3,d.x*v+_u.x*a+_w.x*b,d.y*v+_w.y*b,d.z*v+_u.z*a+_w.z*b,rr(.12,.24),lerp(.6,1.1,k),lerp(1.7,2.7,R()),(R()*8)|0);P[o+HEAT]=1.35;P[o+COOL]=6;P[o+ADD]=.75;P[o+DRAG]=7;P[o+FIN]=0;P[o+FOUT]=.3;P[o+ER]=.55;P[o+GROW]=9;P[o+MODE]=1;P[o+STR]=-1.5;this._col(o,.3,.28,.26,1)}
    // rolling jet
    for(let i=0;i<15;i++){const k=(i+R())/15,v=lerp(5,46,k*k*.55+k*.45),sp=lerp(1.2,4.2,R())*(.5+k);const an=R()*TAU,a=Math.cos(an)*sp,b=Math.sin(an)*sp,gr=rr(.74,.94);
      o=this._smoke(x+d.x*k*.9,y+d.y*k*.9,z+d.z*k*.9,d.x*v+_u.x*a+_w.x*b,d.y*v+_w.y*b+rr(.1,.9),d.z*v+_u.z*a+_w.z*b,rr(1.1,2.3),rr(.4,.7),rr(1.7,3),gr,rr(.5,.75));
      P[o+DRAG]=rr(3.6,4.8);P[o+GROW]=rr(1.6,2.6);P[o+GRAV]=rr(.15,.5);P[o+WIND]=.75;P[o+TURB]=1.1;P[o+HEAT]=1.05*(1-k*.4);P[o+COOL]=rr(7,11);P[o+FIN]=0;P[o+FOUT]=.22;P[o+ER]=.95;P[o+RV]=rr(-.9,.9)}
    // blast ring hugging the muzzle
    for(let i=0;i<5;i++){const an=i/9*TAU+R()*.5,sp=rr(5,9),a=Math.cos(an)*sp,b=Math.sin(an)*sp;
      o=this._smoke(x,y,z,d.x*4+_u.x*a+_w.x*b,d.y*4+_w.y*b,d.z*4+_u.z*a+_w.z*b,rr(.8,1.5),.3,rr(1.1,1.8),.9,.5);P[o+DRAG]=4.5;P[o+GROW]=3;P[o+WIND]=.7;P[o+TURB]=1;P[o+HEAT]=.7;P[o+COOL]=12;P[o+FIN]=0;P[o+FOUT]=.15;P[o+ER]=.95}
    // lingering haze
    for(let i=0;i<2;i++){const v=rr(6,22);o=this._smoke(x+d.x*1.5,y+rr(-.4,.6),z+d.z*1.5,d.x*v+rr(-2,2),rr(.0,.8),d.z*v+rr(-2,2),rr(2.6,4.2),1.4,rr(4,6),.9,rr(.12,.2));P[o+DRAG]=3;P[o+GROW]=.45;P[o+WIND]=.8;P[o+GRAV]=.05;P[o+TURB]=.6;P[o+FIN]=.07;P[o+FOUT]=.3;P[o+ER]=.75;P[o+RV]=rr(-.12,.12)}
    for(let i=0;i<16;i++){const v=rr(12,42);this._spark(x+d.x,y+d.y,z+d.z,d.x*v+rr(-4,4),d.y*v+rr(-2,5),d.z*v+rr(-4,4),rr(.25,.9),rr(.05,.1),rr(.9,1.3))}}

  /** tall cannonball splash. size 1 = ~9 m column */
  splash(pos,size=1){const P=this.P,x=pos.x,z=pos.z,s=size,q=Math.sqrt(s),y=this.wave(x,z,this.t,this.storm);let o;
    for(let i=0;i<16;i++){const k=i/15,v=lerp(5,15.5,k)*q,a=i*2.4+R(),lat=lerp(1.5,.25,k)*rr(.4,1.3)*q,c=Math.cos(a),n=Math.sin(a);   // central jet, widening
      o=this._p(x+c*.25*s,y+.2*s,z+n*.25*s,c*lat,v,n*lat,rr(1.2,1.6)*q,1.1*s,rr(2.8,4.2)*s,PLUME+(i&1));P[o+MODE]=3;P[o+STR]=lerp(1.25,2.3,k)*rr(.85,1.15);P[o+GRAV]=-9.8;P[o+DRAG]=.22;P[o+GROW]=2.4;P[o+WIND]=.12;P[o+FIN]=.02;P[o+FOUT]=.4;P[o+ER]=1;P[o+GY]=y-.1;P[o+AGE]=-R()*.1;this._col(o,1.32,1.37,1.38,rr(.75,1))}
    for(let i=0;i<13;i++){const a=(i+R()*.7)/13*TAU,v=rr(2.8,5.2)*q,c=Math.cos(a),n=Math.sin(a);  // coronet: outward-leaning fingers
      o=this._p(x+c*.7*s,y+.1*s,z+n*.7*s,c*v,rr(3.6,7)*q,n*v,rr(.8,1.2)*q,.8*s,rr(2,3)*s,PLUME+(i&1));P[o+MODE]=3;P[o+STR]=rr(1.1,1.7);P[o+GRAV]=-9.8;P[o+DRAG]=.5;P[o+GROW]=3;P[o+WIND]=.12;P[o+FIN]=.02;P[o+FOUT]=.35;P[o+ER]=1;P[o+GY]=y-.1;this._col(o,1.32,1.37,1.38,.9)}
    for(let i=0;i<14;i++){const a=R()*TAU,v=rr(.6,3.4)*q,k=R();  // torn spray thrown off the jet
      o=this._p(x+Math.cos(a)*.4*s,y+.3*s,z+Math.sin(a)*.4*s,Math.cos(a)*v,rr(5,13.5)*q,Math.sin(a)*v,rr(1.1,1.8)*q,.7*s,rr(2.2,3.8)*s,SPRAY+(i&1));P[o+GRAV]=-9.8;P[o+DRAG]=.4;P[o+GROW]=1.8;P[o+WIND]=.2;P[o+FIN]=.1;P[o+FOUT]=.35;P[o+ER]=1;P[o+GY]=y-.1;P[o+RV]=rr(-1.2,1.2);this._col(o,1.25,1.3,1.32,rr(.55,.85))}
    for(let i=0;i<7;i++){const a=R()*TAU;o=this._smoke(x+Math.cos(a)*s,y+rr(.8,4.5)*s,z+Math.sin(a)*s,Math.cos(a)*.8,rr(-.4,2.2),Math.sin(a)*.8,rr(1.8,3.4)*q,1.6*s,rr(3.2,5)*s,1,.34);P[o+AGE]=-rr(.15,.7);P[o+GRAV]=-.7;P[o+DRAG]=.9;P[o+WIND]=.7;P[o+FIN]=.2;P[o+FOUT]=.35;P[o+ER]=.7;P[o+GY]=y;this._col(o,.93,.98,1,.34)}
    for(let i=0;i<34;i++){const a=R()*TAU,v=rr(.8,5)*q;o=this._drop(x,y+.3,z,Math.cos(a)*v,rr(5,15)*q,Math.sin(a)*v,rr(1,1.9)*q,rr(.06,.17)*q,.9);P[o+GY]=y-.1}
    this._foam(x,y,z,1.6*s,8*s,3.2+s,.95);this._foam(x,y,z,1*s,5*s,4.5+s,.9);o=this._foam(x,y,z,.5*s,4.4*s,3,.8);P[o+AGE]=-1.1*q}
  _foam(x,y,z,s0,s1,life,a){const P=this.P,o=this._p(x,y,z,0,0,0,life,s0,s1,FOAM);P[o+MODE]=2;P[o+GROW]=1.1;P[o+WIND]=0;P[o+FIN]=.04;P[o+FOUT]=.25;P[o+ER]=.95;this._col(o,.92,.98,1,a);return o}

  /** bow spray / wash: call at a rate you like (a few times per second per side) */
  foamSpray(pos,dir,size=1){const P=this.P,s=size,L=Math.hypot(dir.x,dir.y,dir.z)||1,dx=dir.x/L,dy=dir.y/L,dz=dir.z/L;let o;
    for(let i=0;i<5;i++){const v=rr(2,5.5);o=this._p(pos.x+rr(-.3,.3),pos.y,pos.z+rr(-.3,.3),dx*v+rr(-.9,.9),dy*v+rr(1.6,4.2),dz*v+rr(-.9,.9),rr(.6,1.1),.45*s,rr(1.3,2.3)*s,SPRAY+((R()*2)|0));P[o+GRAV]=-8.5;P[o+DRAG]=.7;P[o+GROW]=3;P[o+WIND]=.2;P[o+FIN]=.05;P[o+FOUT]=.25;P[o+ER]=1;P[o+RV]=rr(-1.5,1.5);P[o+AGE]=-R()*.12;this._col(o,.93,.98,1,rr(.55,.9))}
    o=this._smoke(pos.x,pos.y+.3,pos.z,dx*2.5,1.3,dz*2.5,rr(1,1.8),.8*s,2.8*s,1,.2);P[o+GRAV]=-1;P[o+ER]=.7;P[o+FOUT]=.2;P[o+FIN]=.15;
    for(let i=0;i<8;i++){const v=rr(2,7);this._drop(pos.x,pos.y,pos.z,dx*v+rr(-1.5,1.5),dy*v+rr(2,5.5),dz*v+rr(-1.5,1.5),rr(.5,1.1),rr(.03,.085)*s,.8)}}

  explosion(pos,size=1){const P=this.P,s=size,{x,y,z}=pos;let o;this._flash(_s.set(x,y+1,z),2.6*s,.55);
    o=this._p(x,y,z,0,0,0,.2,9*s,14*s,STAR);P[o+HEAT]=1.3;P[o+COOL]=5;P[o+ADD]=1;P[o+FIN]=0;P[o+FOUT]=.2;
    o=this._p(x,y+.5,z,0,0,0,.7,16*s,24*s,GLOW);P[o+HEAT]=.6;P[o+COOL]=2.4;P[o+ADD]=1;P[o+ALPHA]=.6;P[o+FIN]=0;P[o+FOUT]=.05;
    const ball=(cx,cy,cz,n,v0,sz,delay)=>{for(let i=0;i<n;i++){const a=R()*TAU,e=Math.asin(rr(-.35,1)),v=v0*rr(.35,1),c=Math.cos(e);
      const oo=this._p(cx,cy,cz,Math.cos(a)*c*v,Math.sin(e)*v*1.05+1,Math.sin(a)*c*v,rr(1.6,3.4),rr(.8,1.4)*sz,rr(2.8,4.6)*sz,(R()*8)|0);P[oo+DRAG]=3.4;P[oo+GROW]=3;P[oo+GRAV]=rr(1.4,3);P[oo+WIND]=.5;P[oo+TURB]=1.6;P[oo+HEAT]=rr(1.05,1.4);P[oo+COOL]=rr(1.5,2.8);P[oo+FIN]=0;P[oo+FOUT]=.35;P[oo+ER]=.95;P[oo+RV]=rr(-.9,.9);P[oo+AGE]=-delay-R()*.06;const g=rr(.05,.13);this._col(oo,g*1.1,g,g*.92,.97)}};
    ball(x,y,z,26,17*s,s,0);ball(x+rr(-2,2)*s,y+1.2*s,z+rr(-2,2)*s,10,9*s,.8*s,.14);ball(x+rr(-3,3)*s,y+.5*s,z+rr(-3,3)*s,10,10*s,.8*s,.3);
    for(let i=0;i<16;i++){const k=i/16;o=this._smoke(x+rr(-1.5,1.5)*s,y+k*3*s,z+rr(-1.5,1.5)*s,rr(-2,2),rr(2.5,8)*s,rr(-2,2),rr(5,9),2*s,rr(5.5,9)*s,.13,rr(.6,.88));P[o+AGE]=-rr(.15,.9);P[o+DRAG]=.8;P[o+GROW]=.7;P[o+GRAV]=.35;P[o+WIND]=.8;P[o+TURB]=1;P[o+FIN]=.12;P[o+FOUT]=.35;P[o+ER]=.95}
    for(let i=0;i<48;i++){const a=R()*TAU,v=rr(5,24)*s,e=rr(.05,1.4);this._spark(x,y,z,Math.cos(a)*Math.cos(e)*v,Math.sin(e)*v,Math.sin(a)*Math.cos(e)*v,rr(.6,2.1),rr(.06,.15),rr(.95,1.35))}
    this.splinters(pos,_v.set(0,1,0),18,1);
    if(y<5)for(let i=0;i<10;i++){const a=i/10*TAU+R()*.3,c=Math.cos(a),n=Math.sin(a),wy=this.wave(x+c*3,z+n*3,this.t,this.storm);o=this._p(x+c*3*s,wy+.2,z+n*3*s,c*6,rr(2,4.5),n*6,rr(.9,1.4),1*s,3*s,SPRAY+(i&1));P[o+GRAV]=-8;P[o+DRAG]=1;P[o+ER]=.95;P[o+GY]=wy-.1;P[o+AGE]=-.06;this._col(o,.93,.98,1,.75)}}

  /** continuous fire. returns handle {setPos(v|x,y,z), setSize(s), stop()}. size 1 = ~1.6 m deck fire, .5 = campfire */
  fire(pos,size=1){let f=this.fires.find(f=>!f.on);if(!f)f=this.fires[(R()*32)|0];f.on=true;f.size=size;f.acc=f.sacc=f.eacc=0;f.t=R()*9;f.setPos(pos);return f}
  _fireHandle(){const f={on:false,x:0,y:0,z:0,size:1,acc:0,sacc:0,eacc:0,t:0,smoke:1};f.setPos=(p,y,z)=>{if(typeof p==='number'){f.x=p;f.y=y;f.z=z}else{f.x=p.x;f.y=p.y;f.z=p.z}};f.setSize=s=>{f.size=s};f.stop=()=>{f.on=false};return f}
  _fires(dt,cam){let best=1e9,bf=null;const P=this.P;for(let k=0;k<32;k++){const f=this.fires[k];if(!f.on)continue;f.t+=dt;const s=f.size,d=Math.hypot(cam.x-f.x,cam.y-f.y,cam.z-f.z);if(d>700)continue;if(d/s<best){best=d/s;bf=f}
      const lod=d<60?1:d<200?.55:.3,big=1/Math.sqrt(lod);let o;f.acc+=dt*30*lod;f.sacc+=dt*5.5*lod*f.smoke;f.eacc+=dt*7*lod;
      while(f.acc>1){f.acc--;const a=R()*TAU,r=Math.sqrt(R())*.42*s,c=1-r/(.6*s);o=this._p(f.x+Math.cos(a)*r,f.y+.28*s,f.z+Math.sin(a)*r,-Math.cos(a)*r*.7,rr(.7,1.6)*Math.sqrt(s)*(.5+c),-Math.sin(a)*r*.7,rr(.38,.8)*Math.sqrt(s),rr(.8,1.15)*s*big,rr(.5,.8)*s*big,FLAME+((R()*2)|0));P[o+MODE]=3;P[o+STR]=rr(1.5,2.4)*(.6+c*.6);P[o+HEAT]=rr(.9,1.15);P[o+COOL]=.9;P[o+ADD]=1;P[o+ALPHA]=.85;P[o+DRAG]=.3;P[o+GRAV]=1.6;P[o+WIND]=.18;P[o+FIN]=.18;P[o+FOUT]=.25;P[o+ER]=.75}
      while(f.sacc>1){f.sacc--;const g=rr(.12,.24);o=this._smoke(f.x+rr(-.2,.2)*s,f.y+1.3*s,f.z+rr(-.2,.2)*s,rr(-.2,.2),rr(1.3,2.3)*Math.sqrt(s),rr(-.2,.2),rr(3.5,6.5),.6*s*big,rr(2.6,4.4)*s*big,g,rr(.35,.55)*(s<.7?.55:1));P[o+DRAG]=.35;P[o+GROW]=.7;P[o+GRAV]=.12;P[o+WIND]=.55;P[o+TURB]=.7;P[o+FIN]=.16;P[o+FOUT]=.3;P[o+ER]=.95;P[o+GY]=-99}
      while(f.eacc>1){f.eacc--;o=this._spark(f.x+rr(-.3,.3)*s,f.y+.4*s,f.z+rr(-.3,.3)*s,rr(-.5,.5),rr(1.5,3.6)*Math.sqrt(s),rr(-.5,.5),rr(.8,2),rr(.022,.045)*Math.sqrt(s)*big,1.1);P[o+GRAV]=.5;P[o+TURB]=3.2;P[o+WIND]=.7;P[o+DRAG]=.7}}
    if(bf){const fl=.8+.14*Math.sin(bf.t*13.1)+.1*Math.sin(bf.t*21.7+1)+.08*Math.sin(bf.t*34.3);this.fireL.position.set(bf.x+Math.sin(bf.t*9)*.06,bf.y+1.1*bf.size,bf.z);this.fireL.intensity=fl*42*bf.size*(1-smooth(90,150,best*bf.size))*(.35+.65*this.night)}else this.fireL.intensity=0}

  smokePuff(pos,size=1,grey=.85){const P=this.P;for(let i=0;i<7;i++){const o=this._smoke(pos.x,pos.y,pos.z,rr(-1.6,1.6)*size,rr(.2,1.9)*size,rr(-1.6,1.6)*size,rr(1.2,2.6),.35*size,rr(1.1,2)*size,grey,.75);P[o+DRAG]=2.2;P[o+GROW]=2.4;P[o+TURB]=.6;P[o+FOUT]=.15;P[o+ER]=.95;P[o+GY]=-99}}
  dust(pos,size=1){const P=this.P;for(let i=0;i<6;i++){const a=R()*TAU,v=rr(.4,1.4)*size,o=this._smoke(pos.x,pos.y+.06,pos.z,Math.cos(a)*v,rr(.15,.6),Math.sin(a)*v,rr(.6,1.3),.14*size,rr(.5,.95)*size,1,.32);this._col(o,.78,.66,.48,.34);P[o+DRAG]=2.6;P[o+GROW]=3;P[o+FOUT]=.1;P[o+ER]=.9;P[o+GY]=-99}}
  hitSpark(pos){const P=this.P;let o=this._p(pos.x,pos.y,pos.z,0,0,0,.09,.5,.95,STAR);P[o+HEAT]=1.2;P[o+COOL]=5;P[o+ADD]=1;P[o+FIN]=0;P[o+FOUT]=.3;
    for(let i=0;i<16;i++){const a=R()*TAU,v=rr(1.5,6.5);o=this._spark(pos.x,pos.y,pos.z,Math.cos(a)*v,rr(-1,4.5),Math.sin(a)*v,rr(.15,.5),rr(.014,.03),1.25);P[o+STR]=.05;P[o+GRAV]=-9.8}}
  /** wood splinters and dust thrown along dir */
  splinters(pos,dir,n=14,burning=0){const L=Math.hypot(dir.x,dir.y,dir.z)||1,dx=dir.x/L,dy=dir.y/L,dz=dir.z/L;
    for(let i=0;i<n;i++){const v=rr(3,13);this._chunk(0,pos.x+rr(-.3,.3),pos.y+rr(-.3,.3),pos.z+rr(-.3,.3),dx*v+rr(-4,4),dy*v+rr(0,6),dz*v+rr(-4,4),rr(2.5,5),rr(.35,1.25),burning&&R()<.5?1:0,-99)}
    const P=this.P;for(let i=0;i<6;i++){const v=rr(1,6),o=this._smoke(pos.x,pos.y,pos.z,dx*v+rr(-1.5,1.5),dy*v+rr(0,1.5),dz*v+rr(-1.5,1.5),rr(.9,2),.4,rr(1.5,2.6),1,.6);this._col(o,.6,.5,.38,.62);P[o+DRAG]=3;P[o+GROW]=3;P[o+FOUT]=.1;P[o+ER]=.95}
    for(let i=0;i<14;i++){const v=rr(2,11),o=this._p(pos.x,pos.y,pos.z,dx*v+rr(-3,3),dy*v+rr(0,5),dz*v+rr(-3,3),rr(.5,1.1),rr(.03,.07),.03,DOT);this._col(o,.42,.29,.16,1);P[o+MODE]=1;P[o+STR]=.02;P[o+GRAV]=-9.8;P[o+WIND]=.2}}
  /** gold burst. floorY optional (defaults 1.1 m below pos) */
  coins(pos,n=16,floorY){const f=floorY??pos.y-1.1,P=this.P;for(let i=0;i<n;i++){const a=R()*TAU,v=rr(.5,2.3);this._chunk(1,pos.x,pos.y,pos.z,Math.cos(a)*v,rr(2.4,5.2),Math.sin(a)*v,rr(1.4,2.3),rr(.8,1.15),0,f)}
    for(let i=0;i<10;i++){const o=this._p(pos.x+rr(-.5,.5),pos.y+rr(-.2,.9),pos.z+rr(-.5,.5),0,rr(.1,.6),0,rr(.2,.45),.05,rr(.25,.5),STAR);P[o+HEAT]=.98;P[o+COOL]=.8;P[o+ADD]=1;P[o+AGE]=-R()*.9;P[o+FIN]=.3;P[o+FOUT]=.4;P[o+WIND]=0;P[o+ROT]=.785}}
  /** thin smoke trail behind a ball until mesh is hidden/removed; returns stop() */
  ballTrail(mesh){let t=this.trails.find(t=>!t.m)||this.trails[0];t.m=mesh;t.age=0;mesh.getWorldPosition(t.p);return ()=>{if(t.m===mesh)t.m=null}}
  _trails(){const P=this.P;for(let k=0;k<32;k++){const t=this.trails[k];if(!t.m)continue;if(!t.m.visible||!t.m.parent){t.m=null;continue}t.m.getWorldPosition(_v);const d=_v.distanceTo(t.p);if(d<.01)continue;const n=Math.min(8,Math.ceil(d/.55));
      for(let i=0;i<n;i++){const f=(i+R())/n,o=this._smoke(lerp(t.p.x,_v.x,f),lerp(t.p.y,_v.y,f),lerp(t.p.z,_v.z,f),rr(-.2,.2),rr(0,.25),rr(-.2,.2),rr(.55,1.15),.2,rr(.5,.85),.86,.4);P[o+GROW]=2;P[o+FIN]=0;P[o+FOUT]=0;P[o+ER]=.95;P[o+GY]=-99}t.p.copy(_v)}}
  /** a few drifting fireflies this frame around a point (call every frame at night near jungle/camp) */
  fireflies(pos,r=8,dt=.016){if(R()<dt*5){const a=R()*TAU,q=Math.sqrt(R())*r,P=this.P,o=this._p(pos.x+Math.cos(a)*q,pos.y+rr(.3,2.2),pos.z+Math.sin(a)*q,rr(-.2,.2),rr(-.05,.15),rr(-.2,.2),rr(2.5,5),.11,.11,GLOW);this._col(o,1.5,2.4,.5,1);P[o+ADD]=1;P[o+TURB]=.8;P[o+WIND]=.05;P[o+FIN]=.35;P[o+FOUT]=.4}}

  // ---- solid debris: splinters + coins in one instanced draw
  _debris(){const N=this.DN=220,sp=new THREE.CylinderGeometry(.012,.05,1,4,3).toNonIndexed(),p=sp.attributes.position;
    for(let i=0;i<p.count;i++){const y=p.getY(i),h=Math.sin(y*37.1+Math.sign(p.getX(i))*3)*.022;p.setXYZ(i,p.getX(i)*1.7+h*(.5+y),y,p.getZ(i)*.6+h*.5)}sp.computeVertexNormals();
    const co=new THREE.CylinderGeometry(.034,.034,.007,12).toNonIndexed();const n0=p.count,n1=co.attributes.position.count,g=new THREE.InstancedBufferGeometry(),A=new Float32Array((n0+n1)*3),B=new Float32Array((n0+n1)*3),K=new Float32Array(n0+n1).fill(1,n0);
    A.set(p.array);A.set(co.attributes.position.array,n0*3);B.set(sp.attributes.normal.array);B.set(co.attributes.normal.array,n0*3);
    const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(A,3));bg.setAttribute('normal',new THREE.BufferAttribute(B,3));bg.setAttribute('aK',new THREE.BufferAttribute(K,1));
    const ik=this.dk=new THREE.InstancedBufferAttribute(new Float32Array(N),1);bg.setAttribute('iK',ik);
    const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8,metalness:0,flatShading:true});
    m.onBeforeCompile=s=>{s.vertexShader='attribute float aK,iK;varying float vK;varying float vG;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=abs(aK-iK)<.5?position:vec3(0.);vK=iK;vG=position.x*40.+position.z*25.;');
      s.fragmentShader='varying float vK;varying float vG;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(vK<.5)diffuseColor.rgb*=.75+.35*sin(vG*7.);').replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.85,.28,vK);').replace('#include <metalnessmap_fragment>','float metalnessFactor=vK*.95;')};
    const im=this.deb=new THREE.InstancedMesh(bg,m,N);im.setColorAt(0,_c.set(0xffffff));im.frustumCulled=false;im.count=0;im.visible=false;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.scene.add(im);
    this.D=new Float32Array(N*20);this.dn=0}
  // 0-2p 3-5v 6age 7life 8size 9kind 10burn 11floor 12-15quat 16-18 spin axis 19 spin speed
  _chunk(kind,x,y,z,vx,vy,vz,life,size,burn,floor){let i=this.dn;if(i>=this.DN)i=(R()*this.DN)|0;else this.dn++;const D=this.D,o=i*20;D[o]=x;D[o+1]=y;D[o+2]=z;D[o+3]=vx;D[o+4]=vy;D[o+5]=vz;D[o+6]=0;D[o+7]=life;D[o+8]=size;D[o+9]=kind;D[o+10]=burn;D[o+11]=floor;
    _q.setFromEuler(_e.set(R()*6,R()*6,R()*6));D[o+12]=_q.x;D[o+13]=_q.y;D[o+14]=_q.z;D[o+15]=_q.w;_s.set(rr(-1,1),rr(-1,1),rr(-1,1)).normalize();D[o+16]=_s.x;D[o+17]=_s.y;D[o+18]=_s.z;D[o+19]=rr(5,17)}
  _debUp(dt){const D=this.D,im=this.deb;let i=0;while(i<this.dn){const o=i*20;D[o+6]+=dt;if(D[o+6]>D[o+7]){this.dn--;const l=this.dn*20;if(l!==o)D.copyWithin(o,l,l+20);continue}
      D[o+4]-=9.8*dt;const dr=Math.exp(-.35*dt);D[o+3]*=dr;D[o+5]*=dr;D[o]+=D[o+3]*dt;D[o+1]+=D[o+4]*dt;D[o+2]+=D[o+5]*dt;
      const coin=D[o+9]>.5,fl=coin?D[o+11]:-99;
      if(coin){if(D[o+1]<fl+.01){D[o+1]=fl+.01;D[o+4]=Math.abs(D[o+4])*.42;if(D[o+4]<.4)D[o+4]=0;D[o+3]*=.6;D[o+5]*=.6;D[o+19]*=.55}}
      else if(D[o+1]<4&&D[o+4]<0){const wy=this.wave(D[o],D[o+2],this.t,this.storm);if(D[o+1]<wy+.03){if(D[o+4]<-3){const p=this._p(D[o],wy+.1,D[o+2],0,1.6,0,.45,.2,.8,SPRAY);this._col(p,.95,1,1,.8);this.P[p+GRAV]=-6;this._foam(D[o],wy,D[o+2],.2,1.1,1.2,.6)}D[o+1]=wy+.03;D[o+4]=0;D[o+3]*=.9;D[o+5]*=.9;D[o+19]*=.8;D[o+10]=0}}
      if(D[o+10]>.5&&D[o+6]<1.4&&R()<dt*34){const p=this._smoke(D[o],D[o+1],D[o+2],0,.3,0,rr(.6,1.2),.22,rr(.7,1.2),.16,.55);this.P[p+HEAT]=.95;this.P[p+COOL]=4.5;this.P[p+ER]=.95;this.P[p+FIN]=0;this.P[p+GY]=-99}
      _q.set(D[o+12],D[o+13],D[o+14],D[o+15]);_q2.setFromAxisAngle(_s.set(D[o+16],D[o+17],D[o+18]),D[o+19]*dt);_q.premultiply(_q2);
      if(coin&&D[o+4]===0&&D[o+1]<fl+.02)_q.slerp(_q2.identity(),Math.min(1,dt*12));_q.normalize();
      D[o+12]=_q.x;D[o+13]=_q.y;D[o+14]=_q.z;D[o+15]=_q.w;const k=D[o+8]*sat((D[o+7]-D[o+6])*3);
      im.setMatrixAt(i,_m.compose(_v.set(D[o],D[o+1],D[o+2]),_q,_s.setScalar(k)));this.dk.array[i]=D[o+9];
      if(coin)_c.setRGB(1,.62,.16);else{const g=.5+.5*((D[o+16]+1)*.5);_c.setRGB(.36*g,.21*g,.11*g)}im.setColorAt(i,_c);i++}
    im.count=this.dn;im.visible=this.dn>0;if(this.dn){im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true;this.dk.needsUpdate=true}}

  // ---- rain: ripples (first NR instances, CPU-placed on the waves) + wrapped streak volume
  _rain(){const NR=this.NR=130,NS=this.NS=320,A=new Float32Array((NR+NS)*4);for(let i=NR;i<NR+NS;i++){A[i*4]=R();A[i*4+1]=R();A[i*4+2]=R();A[i*4+3]=R()}for(let i=0;i<NR;i++)A[i*4+3]=-R();
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,0,0,1,0,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);this.ra=new THREE.InstancedBufferAttribute(A,4).setUsage(THREE.DynamicDrawUsage);g.setAttribute('a',this.ra);
    /* a few slender streaks, all of them where he looks: the box hangs 8 m in front of the camera */
    this.RU={uAt:{value:new THREE.Vector3()},uOff:{value:new THREE.Vector3()},uDir:{value:new THREE.Vector3(0,-1,0)},uK:{value:0},uC:{value:new THREE.Color()},uPx:{value:.001},uFogC:this.U.uFogC,uFogD:this.U.uFogD};
    this.rainM=this._mesh(g,new THREE.ShaderMaterial({...this._pm,uniforms:this.RU,vertexShader:`attribute vec4 a;uniform vec3 uOff,uDir,uAt;uniform float uPx,uK;varying vec3 v;varying float vk;
void main(){vec3 w;if(gl_InstanceID<${NR}){vk=1.;float g=a.w;vec3 c=a.xyz;float s=.035+.15*g;vec2 q=vec2(position.x,position.y*2.-1.);w=c+vec3(q.x*s,.02,q.y*s);v=vec3(q,g);vec4 m=viewMatrix*vec4(w,1.);m.xyz*=1.-min(.4,.12/max(-m.z,.1));gl_Position=projectionMatrix*m;return;}
 vk=0.;vec3 B=vec3(26.,15.,26.);vec3 r=a.xyz*B+uOff;vec3 p=mod(r-cameraPosition-uAt,B)-B*.5+uAt;float L=.55+.6*a.w;float d=length(p);
 vec3 V=normalize(p+1e-3);vec3 r2=normalize(cross(uDir,V));float wd=max(.0035,uPx*d*.55);float cov=.0035/wd;
 w=cameraPosition+p+uDir*L*(position.y-.5)+r2*position.x*wd;v=vec3(position.x,position.y,(.4+.6*cov)*smoothstep(1.,3.2,d)*(1.-smoothstep(15.,21.,d)));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader:`uniform vec3 uC;uniform float uK;varying vec3 v;varying float vk;${COMMON}
void main(){float a;if(vk>.5){float r=length(v.xy);a=smoothstep(.62,.8,r)*smoothstep(1.,.86,r)*(1.-v.z)+.9*smoothstep(.3,.0,r)*step(v.z,.3);a*=.55;}else{a=v.z*(1.-abs(v.x)*.6)*smoothstep(0.,.25,v.y)*smoothstep(1.,.6,v.y)*.5;}a*=uK;if(a<.004)discard;gl_FragColor=vec4(tm(uC)*a,a);}`}),21);this.rK=null;this.rk=0}
  /** explicit rain amount from storm 0..1 (rain starts about .25). If never called, update()'s storm is used */
  rain(storm){this.rK=storm}
  _rainUp(dt,cam){const k=this.rk=lerp(this.rk,smooth(.25,.85,this.rK??this.storm),1-Math.exp(-dt*1.5));this.rainM.visible=k>.01;if(k<=.01)return;
    const u=this.RU,sp=13+4*k;const wx=this.wx*1.1,wz=this.wz*1.1;_v.set(wx,-sp,wz);const o=u.uOff.value;o.x=(o.x+_v.x*dt)%26;o.y=(o.y+_v.y*dt)%15;o.z=(o.z+_v.z*dt)%26;u.uDir.value.copy(_v).normalize();u.uK.value=.45+.55*k;
    u.uC.value.copy(this.U.uAT.value).multiplyScalar(1.05).addScalar(.035);for(let i=0;i<4;i++){const f=this.U.uFl.value[i].w*.12;u.uC.value.r+=f;u.uC.value.g+=f*.6}u.uPx.value=2*Math.tan(cam.fov*.00872665)/540;
    this.rainM.geometry.instanceCount=this.NR+(this.NS*k|0);const A=this.ra.array,cp=cam.position,e=cam.matrixWorld.elements,fx=-e[8],fz=-e[10],l=Math.hypot(fx,fz)||1;u.uAt.value.set(fx/l*8,0,fz/l*8);const act=this.NR*k;
    for(let i=0;i<this.NR;i++){const j=i*4;A[j+3]+=dt*(2.6+(i%7)*.2);if(A[j+3]>1){if(i>act){A[j+3]=-1;A[j+1]=-999;continue}const q=Math.sqrt(R())*20+1.5,an=Math.atan2(fz/l,fx/l)+rr(-1,1),x=cp.x+Math.cos(an)*q,z=cp.z+Math.sin(an)*q;A[j]=x;A[j+2]=z;const g=this.groundAt?this.groundAt(x,z):null;A[j+1]=g??this.wave(x,z,this.t,this.storm);A[j+3]=0}}
    this.ra.clearUpdateRanges();this.ra.addUpdateRange(0,this.NR*4);this.ra.needsUpdate=true}

  // ---- lightning bolt: camera-facing ribbon tree
  _bolt(){const N=this.BN=220,g=new THREE.BufferGeometry();this.bA=new Float32Array(N*4*4);this.bB=new Float32Array(N*4*4);const s=new Float32Array(N*4*2),ix=new Uint16Array(N*6);
    for(let i=0;i<N;i++){s.set([-1,0,1,0,1,1,-1,1],i*8);ix.set([0,1,2,0,2,3].map(k=>k+i*4),i*6)}
    g.setAttribute('position',new THREE.BufferAttribute(this.bA,4));g.setAttribute('b',new THREE.BufferAttribute(this.bB,4));g.setAttribute('s',new THREE.BufferAttribute(s,2));g.setIndex(new THREE.BufferAttribute(ix,1));
    this.bU={uI:{value:0}};this.bolt=this._mesh(g,new THREE.ShaderMaterial({uniforms:this.bU,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,vertexShader:`attribute vec4 b;attribute vec2 s;varying float vx,vb;
void main(){vec3 A=position.xyz,B=b.xyz;vec3 c=mix(A,B,s.y),d=normalize(B-A);vec3 r=normalize(cross(d,cameraPosition-c));vec4 pp=vec4(position,1.);c+=r*s.x*b.w*7.+d*(s.y-.5)*b.w*.8;vx=s.x;vb=b.w;gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);}`,
      fragmentShader:`uniform float uI;varying float vx,vb;void main(){float x=abs(vx);float c=smoothstep(.17,.06,x),g=pow(1.-x,3.);gl_FragColor=vec4((vec3(.95,.97,1.)*c*1.4+vec3(.35,.45,1.)*g*.42)*uI*min(1.,vb*.9+.25),1.);}`}),19);this.bt=9}
  /** strike between cloud (y~230) and sea at x,z; sound/sky flash are the caller's job */
  lightning(x,z){let n=0;const A=this.bA,B=this.bB;const seg=(a,b,w)=>{if(n>=this.BN)return;for(let k=0;k<4;k++){A.set([a[0],a[1],a[2],1],(n*4+k)*4);B.set([b[0],b[1],b[2],w],(n*4+k)*4)}n++};
    const walk=(p,dir,len,steps,w,depth)=>{let q=p,dx=dir[0],dz=dir[2];for(let i=0;i<steps;i++){dx=lerp(dx,dir[0],.25)+rr(-.62,.62);dz=lerp(dz,dir[2],.25)+rr(-.62,.62);const L=len/steps*rr(.6,1.4),e=[q[0]+dx*L,Math.max(-1,q[1]+dir[1]*L),q[2]+dz*L];seg(q,e,w*(depth?1-i/steps*.75:1));q=e;if(q[1]<=-1)break;if(depth<2&&R()<(depth?.13:.2))walk(q,[rr(-1.1,1.1),-rr(.35,.9),rr(-1.1,1.1)],len*rr(.18,.38),7+(R()*5|0),w*.42,depth+1)}return q};
    let q=[x+rr(-30,30),235,z+rr(-30,30)];q=walk(q,[(x-q[0])/235,-1,(z-q[2])/235],270,40,.75,0);
    A.fill(0,n*16);B.fill(0,n*16);const g=this.bolt.geometry;g.attributes.position.needsUpdate=g.attributes.b.needsUpdate=true;g.setDrawRange(0,n*6);this.bt=0}

  // ---- aiming arc
  _arc(){const N=this.AN=420,g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);this.aa=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4).setUsage(THREE.DynamicDrawUsage);this.ab=new THREE.InstancedBufferAttribute(new Float32Array(N*2),2).setUsage(THREE.DynamicDrawUsage);g.setAttribute('a',this.aa);g.setAttribute('b',this.ab);
    this.arc=this._mesh(g,new THREE.ShaderMaterial({...this._pm,uniforms:{},vertexShader:`attribute vec4 a;attribute vec2 b;varying vec2 v;varying vec2 vb;void main(){v=position.xy;vb=b;vec4 m;if(b.y>.5){m=viewMatrix*vec4(a.xyz+vec3(v.x,0.,v.y)*a.w,1.);m.xyz*=1.-min(.4,1.2/max(-m.z,.1));}else{m=viewMatrix*vec4(a.xyz,1.);m.xy+=v*max(a.w,-m.z*.0042);}gl_Position=projectionMatrix*m;}`,
      fragmentShader:`varying vec2 v;varying vec2 vb;void main(){float r=length(v),e=fwidth(r)*1.2,a,w;if(vb.y>.5){float g=smoothstep(.1,.0,abs(r-.82)-.05)+smoothstep(.06,.02,abs(r-.45)-.015)*.7;float an=atan(v.y,v.x);g*=.35+.65*step(.25,fract(an*1.9098+.5));g+=smoothstep(.12,.07,r);w=1.;a=clamp(g,0.,1.);}else{a=1.-smoothstep(1.-e,1.,r);w=1.-smoothstep(.72-e,.76,r);}a*=vb.x;if(a<.01)discard;vec3 c=mix(vec3(.06,.1,.14),vec3(1.,.97,.88),w);gl_FragColor=vec4(c*a*(w*.35+.65),a*(.45+.5*w));}`}),30)}
  /** trajectory(null) hides; points = Vector3[] for one arc, or an array of such arrays for a broadside fan */
  trajectory(pts){if(!pts||!pts.length){this.arc.visible=false;return}this.arc.visible=true;const A=this.aa.array,B=this.ab.array;let n=0;const many=Array.isArray(pts[0]),m=many?pts.length:1,gap=m>3?2.2:1.5,ph=(this.t*3.2)%gap;
    for(let k=0;k<m;k++){const p=many?pts[k]:pts;let L=0;for(let i=1;i<p.length;i++)L+=p[i].distanceTo(p[i-1]);let next=ph+.6,acc=0;
      for(let i=1;i<p.length&&n<this.AN-1;i++){const a=p[i-1],b=p[i],l=a.distanceTo(b);while(next<=acc+l&&n<this.AN-1){const f=l?(next-acc)/l:0,u=next/L;A[n*4]=lerp(a.x,b.x,f);A[n*4+1]=lerp(a.y,b.y,f);A[n*4+2]=lerp(a.z,b.z,f);A[n*4+3]=.075+.07*u;B[n*2]=smooth(0,.07,u)*(1-.35*u)*.95;B[n*2+1]=0;n++;next+=gap}acc+=l}
      const e=p[p.length-1];if(n<this.AN){A[n*4]=e.x;A[n*4+1]=this.groundAt?Math.max(e.y,this.wave(e.x,e.z,this.t,this.storm))+.1:e.y+.15;A[n*4+2]=e.z;A[n*4+3]=m>1?1.1:1.7;B[n*2]=.9;B[n*2+1]=1;n++}}
    this.arc.geometry.instanceCount=n;this.aa.needsUpdate=this.ab.needsUpdate=true}

  // ---- gulls
  _gulls(){const N=this.GN=12,pos=[],col=[],idx=[];const W=[.96,.96,.94],GR=[.5,.55,.6],BK=[.05,.05,.06],YE=[.95,.62,.08];const v=(x,y,z,c)=>{pos.push(x,y,z);col.push(...c);return pos.length/3-1};
    const ring=[[.30,.0,.012,.012],[.24,.006,.03,.03],[.18,.014,.048,.05],[.12,.01,.05,.05],[.03,0,.075,.072],[-.09,0,.078,.07],[-.2,.006,.045,.04],[-.3,.012,.018,.014]],SG=8;let prev=null;
    ring.forEach(([z,y,rx,ry],k)=>{const r=[];for(let i=0;i<SG;i++){const a=i/SG*TAU;r.push(v(Math.cos(a)*rx,y+Math.sin(a)*ry,z,k<2?YE:Math.sin(a)>.5&&k>3?GR:W))}if(prev)for(let i=0;i<SG;i++){const j=(i+1)%SG;idx.push(prev[i],prev[j],r[i],prev[j],r[j],r[i])}prev=r});
    {const a=v(-.03,.015,-.24,W),b=v(.03,.015,-.24,W),c=v(-.085,.012,-.43,W),d=v(.085,.012,-.43,W),e=v(0,.016,-.46,W);idx.push(a,b,e,a,e,c,b,d,e)}
    const st=[[.05,.06,-.13,.02],[.16,.085,-.13,.034],[.30,.1,-.1,.03],[.44,.075,-.1,.022],[.56,.02,-.11,.014],[.66,-.055,-.125,.007],[.74,-.13,-.155,.002]];
    for(const s of [1,-1]){let p=null;st.forEach(([x,le,te,h],k)=>{const c=k>4?BK:GR,cl=k>5?BK:k>4?GR:W,m=lerp(le,te,.35),r=[v(s*x,0,le,c),v(s*x,h,m,c),v(s*x,-.004,te,k>4?BK:W),v(s*x,0,le,cl),v(s*x,h-.012,m,cl),v(s*x,-.005,te,k>4?BK:W)];
      if(p)for(const o of [0,3])for(const i of [0,1]){const a=p[o+i],b=p[o+i+1],c2=r[o+i],d=r[o+i+1];((s>0)===(o===0))?idx.push(a,b,c2,b,d,c2):idx.push(a,c2,b,b,c2,d)}p=r})}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
    this.gf=new THREE.InstancedBufferAttribute(new Float32Array(N*2),2).setUsage(THREE.DynamicDrawUsage);g.setAttribute('f',this.gf);
    const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.75,side:THREE.DoubleSide,emissive:0xffffff,emissiveIntensity:.12});
    m.onBeforeCompile=s=>{s.vertexShader='attribute vec2 f;\n'+s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position;float ax=abs(position.x),sg=sign(position.x);if(ax>.045){
  float a1=.16+f.y*(sin(f.x)*.62+.08),a2=-.2+f.y*sin(f.x-1.15)*.75;float d=ax-.045,i1=min(d,.255),i2=max(d-.255,0.);float b=a1+a2;
  vec2 q=vec2(.045+cos(a1)*i1+cos(b)*i2,sin(a1)*i1+sin(b)*i2);float an=d>.255?b:a1;transformed.x=sg*(q.x-sin(an)*position.y);transformed.y=q.y+cos(an)*position.y;
  transformed.z-=i2*.12*(1.-f.y*cos(f.x)*.6);}else transformed.y+=-.03*f.y*sin(f.x);`)};
    const im=this.gull=new THREE.InstancedMesh(g,m,N);im.frustumCulled=false;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);im.visible=false;this.scene.add(im);
    this.gb=[];for(let i=0;i<N;i++)this.gb.push({a:R()*TAU,r:rr(9,34),h:rr(-5,9),sp:rr(6,9)*(i%5?1:-1),fl:R()*9,am:0,sd:R()*50,s:rr(1.05,1.3),px:0,py:0,pz:0,yaw:0,roll:0,init:0});this.gc=new THREE.Vector3(0,19,0);this.gFollow=true;this.gVis=1}
  /** centre the flock (x,y,z) or call gulls(null) to let it follow the camera loosely */
  gulls(c){if(c){this.gFollow=false;this.gc.set(c.x,c.y||19,c.z)}else this.gFollow=true}
  _gullUp(dt,t,cam){this.gVis=lerp(this.gVis,sat(1-this.night*1.6)*sat(1.3-this.storm*1.6),1-Math.exp(-dt));const im=this.gull;im.visible=this.gVis>.04;if(!im.visible)return;const c=this.gc,k=1-Math.exp(-dt*.12);
    if(this.gFollow){const e=cam.matrixWorld.elements,l=Math.hypot(e[8],e[10])||1;const tx=cam.position.x-e[8]/l*38,tz=cam.position.z-e[10]/l*38;if(Math.hypot(c.x-tx,c.z-tz)>260){c.x=tx;c.z=tz}c.x+=(tx-c.x)*k;c.z+=(tz-c.z)*k;c.y=19}
    for(let i=0;i<this.GN;i++){const b=this.gb[i],rad=b.r*(1+.28*Math.sin(t*.13+b.sd));b.a+=b.sp/rad*dt;const x=c.x+Math.cos(b.a)*rad+Math.sin(t*.21+b.sd)*7,z=c.z+Math.sin(b.a)*rad*.8+Math.cos(t*.17+b.sd*2)*7,y=c.y+b.h+Math.sin(t*.35+b.sd)*2.6;
      if(b.init&&dt>0){const vx=(x-b.px)/dt,vz=(z-b.pz)/dt,vy=(y-b.py)/dt,yaw=Math.atan2(vx,vz);let d=(yaw-b.yaw)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;b.roll=lerp(b.roll,clamp(-d/dt*.75,-.75,.75),1-Math.exp(-dt*3));b.yaw=yaw;
        const want=sat(vy*.9+.15+Math.sin(t*.45+b.sd*3)*.9);b.am=lerp(b.am,want,1-Math.exp(-dt*2.5));b.fl+=dt*(14+b.am*5);_e.set(-Math.atan2(vy,8)*.8,b.yaw,b.roll,'YXZ')}else{b.init=1;_e.set(0,b.yaw,0,'YXZ')}
      b.px=x;b.py=y;b.pz=z;im.setMatrixAt(i,_m.compose(_v.set(x,y,z),_q.setFromEuler(_e),_s.setScalar(b.s*this.gVis)));this.gf.array[i*2]=b.fl%TAU;this.gf.array[i*2+1]=.07+.93*b.am}
    im.instanceMatrix.needsUpdate=true;this.gf.needsUpdate=true}

  _light(){let sun=this._sun,he=this._hemi;if(!sun||!sun.parent){this._sun=sun=null;this.scene.traverse(o=>{if(o.isDirectionalLight&&(!this._sun||o.intensity>this._sun.intensity))this._sun=o;if(o.isHemisphereLight)this._hemi=o});sun=this._sun;he=this._hemi}
    const U=this.U;if(sun)U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity/Math.PI);else U.uSunC.value.copy(G.uSunCol.value);
    const f=this.scene.fog;if(f){U.uFogC.value.copy(f.color);U.uFogD.value=f.density||0}
    U.uAT.value.copy(U.uFogC.value).multiplyScalar(.82);U.uAB.value.copy(U.uFogC.value).multiplyScalar(.36);if(he){_c.copy(he.color).multiplyScalar(he.intensity/Math.PI*.5);U.uAT.value.add(_c);_c.copy(he.groundColor).multiplyScalar(he.intensity/Math.PI*.5);U.uAB.value.add(_c)}
    _c.setRGB(.012,.016,.026);U.uAT.value.add(_c)}

  update(dt,t,camera,env){dt=Math.min(dt,.05);this.t=t;if(env){this.storm=env.storm??this.storm;this.night=env.night??this.night}const st=this.storm,U=this.U,cp=camera.position;camera.updateMatrixWorld();
    this._light();U.uTime.value=t%1000;
    const w=G.uWind.value,wl=Math.hypot(w.x,w.y)||1,ws=(2.2+5*st)*Math.min(1.5,Math.max(.6,wl));this.wx=w.x/wl*ws;this.wz=w.y/wl*ws;
    let fi=0;for(let i=0;i<4;i++){const f=this.fl[i];f.t+=dt;const k=f.t<f.d?f.p*Math.pow(1-f.t/f.d,1.6):0;U.uFl.value[i].w=k;fi=Math.max(fi,k)}this.flashL.intensity=fi*(260+240*this.night);
    this._fires(dt,cp);this._trails();this._debUp(dt);
    // integrate
    const P=this.P,wx=this.wx,wz=this.wz;let i=0;
    while(i<this.n){const o=i*S;const age=P[o+AGE]+=dt;if(age>=P[o+LIFE]){this.n--;const l=this.n*S;if(l!==o)P.copyWithin(o,l,l+S);continue}
      if(age>0){const D=P[o+DRAG],dr=Math.exp(-D*dt),wi=P[o+WIND],kx=wx*wi,kz=wz*wi,tu=P[o+TURB];
        P[o+VX]=kx+(P[o+VX]-kx)*dr;P[o+VZ]=kz+(P[o+VZ]-kz)*dr;P[o+VY]=P[o+VY]*dr+P[o+GRAV]*dt;
        if(tu){const s=P[o+SEED]*40,x=P[o]*.6+s,y=P[o+1]*.6,z=P[o+2]*.6;P[o+VX]+=tu*dt*1.8*Math.sin(y*1.7+t*1.3+s);P[o+VY]+=tu*dt*1.2*Math.sin(x*1.3+z+t*1.1);P[o+VZ]+=tu*dt*1.8*Math.cos(y*1.5-t*1.2+s)}
        P[o]+=P[o+VX]*dt;P[o+1]+=P[o+VY]*dt;P[o+2]+=P[o+VZ]*dt;P[o+ROT]+=P[o+RV]*dt/(1+age)}
      i++}
    // sort back-to-front (packed keys, native sort, no allocation), then write instances
    const n=this.n,K=this.keys,e=camera.matrixWorld.elements,fx=-e[8],fy=-e[9],fz=-e[10];
    for(i=0;i<n;i++){const o=i*S,d=(P[o]-cp.x)*fx+(P[o+1]-cp.y)*fy+(P[o+2]-cp.z)*fz-(P[o+ADD]>.5?.6:0)+(P[o+MODE]===2?2:0);const q=P[o+AGE]<=0||d<-P[o+S1]*1.5?0:Math.min(524286,1+Math.sqrt(Math.max(0,d))*12000)|0;K[i]=((524287-q)*4096+i)>>>0}
    K.fill(4294967295,n);K.sort();
    const I=this.ib.array;let c=0;for(let j=0;j<n;j++){const id=K[j]&4095,k=K[j]>>>12;if(k>=524287)break;const o=id*S,b=c*IS,age=P[o+AGE],u=age/P[o+LIFE],mode=P[o+MODE],fin=P[o+FIN],fo=P[o+FOUT];
      const gr=1-Math.exp(-P[o+GROW]*age),gE=1-Math.exp(-P[o+GROW]*P[o+LIFE]);const sz=P[o+S0]+(P[o+S1]-P[o+S0])*gr/gE;const smoky=P[o+CELL]<15;
      const f=u>fo?(u-fo)/(1-fo):0,fade=smoky?1-f*f*f:1-f;let al=P[o+ALPHA]*(fin>0?Math.min(1,u/fin):1)*fade;
      I[b]=P[o];I[b+1]=P[o+1];I[b+2]=P[o+2];I[b+3]=sz;I[b+4]=P[o+ROT];I[b+5]=P[o+CELL];I[b+6]=age;I[b+7]=P[o+SEED];I[b+8]=P[o+CR];I[b+9]=P[o+CG];I[b+10]=P[o+CB];I[b+11]=al;
      I[b+12]=P[o+HEAT]*Math.exp(-P[o+COOL]*age);if(P[o+HEAT]>0&&P[o+CELL]>=15)I[b+12]=P[o+HEAT]*(1-.45*u);I[b+13]=smoky?f*P[o+ER]*(P[o+CELL]<8?.85:.8)-.12:0;I[b+14]=P[o+ADD];I[b+15]=P[o+GY];
      if(mode===0){I[b+16]=I[b+17]=I[b+18]=I[b+19]=0}
      else if(mode===2){const x=P[o],z=P[o+2],h=.9,y=this.wave(x,z,t,st),a=this.wave(x+h,z,t,st)-y,d=this.wave(x,z+h,t,st)-y,l=1/Math.hypot(a,h,d);I[b+1]=y+.06;I[b+16]=-a*l;I[b+17]=h*l;I[b+18]=-d*l;I[b+19]=-1}
      else if(mode===3){const vx=P[o+VX]*.13,vz=P[o+VZ]*.13,l=1/Math.hypot(vx,1,vz);I[b+16]=vx*l;I[b+17]=l;I[b+18]=vz*l;I[b+19]=P[o+STR]}
      else{const vx=P[o+VX],vy=P[o+VY],vz=P[o+VZ],v=Math.hypot(vx,vy,vz)||1e-4,s=P[o+STR];I[b+16]=vx/v;I[b+17]=vy/v;I[b+18]=vz/v;I[b+19]=s<0?-s:1+v*s/sz}
      c++}
    this.ib.clearUpdateRanges();if(c){this.ib.addUpdateRange(0,c*IS);this.ib.needsUpdate=true}this.sprites.geometry.instanceCount=c;this.sprites.visible=c>0;
    this._rainUp(dt,camera);this._gullUp(dt,t,camera);
    this.bt+=dt;const b=this.bt;this.bolt.visible=b<.5;if(b<.5)this.bU.uI.value=(b<.07?1:b<.11?.25:b<.2?1.1:b<.24?.35:Math.pow(1-(b-.24)/.26,2)*.8)*1.2}
}
