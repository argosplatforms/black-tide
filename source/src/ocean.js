import * as THREE from 'three';
import { G, clamp, lerp, sat, smooth ,kick} from './util.js';
import { skyUniforms, skyColorGLSL } from './sky.js';
import { pondsOf as PONDS } from './island_land.js';

/* ================= waves: ONE table for CPU and GPU ================= */
// dir offset (rad), wavelength, amp calm, amp storm, chop calm, chop storm
const HEAD=.62, WT=[[0,71,.165,.86],[.55,47,.125,.56],[-.47,31,.105,.40],[1.0,21.3,.075,.25],[-.95,13.3,.056,.15],[.3,8.7,.041,.09],[-1.4,5.9,.029,.056],[.8,4.1,.021,.036]];
const N=WT.length,DX=new Float64Array(N),DZ=new Float64Array(N),K=new Float64Array(N),OM=new Float64Array(N),A=new Float64Array(N),Q=new Float64Array(N);
WT.forEach((w,i)=>{const a=HEAD+w[0];DX[i]=Math.sin(a);DZ[i]=Math.cos(a);K[i]=2*Math.PI/w[1];OM[i]=Math.sqrt(9.81*K[i])});
let stormSet=-1;
let calmK=0,calmSet=0;function setStorm(s){if(s===stormSet&&Math.abs(calmK-calmSet)<.004)return;stormSet=s;calmSet=calmK;const cm=1-.5*calmK;const q=lerp(1.55,1.22,s);for(let i=0;i<N;i++){A[i]=lerp(WT[i][2],WT[i][3],s*(1.35-.35*s))*cm;Q[i]=q*A[i]}}
// slowly varying wave groups (short waves come in patches)
const group=(x,z)=>.85+.55*Math.sin(x*.0213+z*.0131+1.3)*Math.sin(-x*.0117+z*.0191);
const GROUP_GLSL='float group(vec2 p){return .85+.55*sin(p.x*.0213+p.y*.0131+1.3)*sin(-p.x*.0117+p.y*.0191);}';
/* terrain sampler (bilinear, same as the GPU sees) */
let terr=null;
function makeTerr(w){if(!w)return null;const im=w.depthTex&&w.depthTex.image,d=im&&im.data;const S=w.size;
  if(d&&(d instanceof Float32Array||d instanceof Uint16Array)){const W=im.width,H=im.height,c=Math.round(d.length/(W*H)),f=d instanceof Uint16Array?THREE.DataUtils.fromHalfFloat:null;let D=new Float32Array(W*H);for(let i=0;i<W*H;i++)D[i]=f?f(d[i*c]):d[i*c];
    return(x,z)=>{let u=(x/S+.5),v=(z/S+.5);if(u<=0||v<=0||u>=1||v>=1)return -20;u=clamp(u*W-.5,0,W-1.001);v=clamp(v*H-.5,0,H-1.001);const i=u|0,j=v|0,a=u-i,b=v-j,o=j*W+i;return(D[o]*(1-a)+D[o+1]*a)*(1-b)+(D[o+W]*(1-a)+D[o+W+1]*a)*b}}
  return(x,z)=>Math.abs(x)>S/2||Math.abs(z)>S/2?-20:w.heightAt(x,z)}
const shore=(x,z)=>terr?lerp(.10,1,smooth(.2,7.5,-terr(x,z))):1;
const R=new Float64Array(6); // x,y,z displacement, slope sums
function gerst(px,pz,t,g,d,full){let dx=0,y=0,dz=0,sx=0,sz=0,jj=0;for(let i=0;i<N;i++){const th=K[i]*(DX[i]*px+DZ[i]*pz)-OM[i]*t,s=Math.sin(th),c=Math.cos(th),m=(i>2?g:1)*d;
    dx+=Q[i]*m*DX[i]*c;dz+=Q[i]*m*DZ[i]*c;y+=A[i]*m*s;if(full){const ka=K[i]*A[i]*m*c;sx+=DX[i]*ka;sz+=DZ[i]*ka;jj+=K[i]*Q[i]*m*s}}
  R[0]=dx;R[1]=y;R[2]=dz;R[3]=sx;R[4]=sz;R[5]=jj}
function solve(x,z,t,storm,full){setStorm(storm);let px=x,pz=z;const n=storm>.4?5:3;for(let k=0;k<n;k++){gerst(px,pz,t,group(px,pz),shore(px,pz),false);px=x-R[0];pz=z-R[2]}
  gerst(px,pz,t,group(px,pz),shore(px,pz),full)}
export function waveHeight(x,z,t,storm=0){solve(x,z,t,storm,false);return R[1]}
export function waveNormal(x,z,t,storm,out){solve(x,z,t,storm,true);return out.set(-R[3],Math.max(1-R[5],.25),-R[4]).normalize()}

/* ================= baked textures ================= */
const FSV='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HASH='float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}';
/* Tileable wind-sea patch: 96 choppy sines. RG = slope, B = |slope|^2 (its mips give variance => roughness), A = height */
const RIP=/*glsl*/`precision highp float;varying vec2 vUv;uniform vec4 w[96];/*kx,kz,amp,phase*/uniform float chop,norm;
void main(){vec2 p=vUv*6.2831853,q=p;
 for(int it=0;it<3;it++){vec2 d=vec2(0);for(int i=0;i<96;i++){vec2 k=w[i].xy;d+=normalize(k)*w[i].z*cos(dot(k,q)+w[i].w);}q=p-d*chop;}
 vec2 s=vec2(0);float h=0.,j=0.;for(int i=0;i<96;i++){vec2 k=w[i].xy;float a=dot(k,q)+w[i].w,l=length(k);s+=k*w[i].z*cos(a);h+=w[i].z*sin(a);j+=l*w[i].z*sin(a);}
 s/=max(1.-j*chop*.8,.35);s*=norm;gl_FragColor=vec4(s,dot(s,s),h*norm);}`;
/* R lacy foam web, G caustics, B bubbles, A soft fbm */
const FOAM=/*glsl*/`precision highp float;varying vec2 vUv;${HASH}
vec2 h2(vec2 p){return vec2(hash(p+.7),hash(p+19.3));}
float vn(vec2 p,float T){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(mod(i,T)),hash(mod(i+vec2(1,0),T)),f.x),mix(hash(mod(i+vec2(0,1),T)),hash(mod(i+vec2(1,1),T)),f.x),f.y);}
float fb(vec2 p,float T){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vn(p,T);p=p*2.;T*=2.;a*=.5;}return v/.97;}
vec2 vor(vec2 p,float T){vec2 i=floor(p),f=fract(p);float a=8.,b=8.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 o=vec2(x,y),r=o+h2(mod(i+o,T))*.92-f;float d=length(r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
void main(){vec2 u=vUv;vec2 wp=vec2(fb(u*6.,6.),fb(u*6.+31.,6.))-.5,w2=vec2(fb(u*14.+7.,14.),fb(u*14.+51.,14.))-.5;
 vec2 q=u+wp*.16+w2*.05;
 vec2 a=vor(q*7.,7.),b=vor(q*15.+3.,15.),c=vor(q*31.+5.,31.);
 float web=1.-smoothstep(0.,.42,a.y-a.x),web2=1.-smoothstep(0.,.45,b.y-b.x),web3=1.-smoothstep(0.,.5,c.y-c.x);
 float f=fb(u*8.+3.,8.);
 float lace=clamp(web*.55+web2*.42*smoothstep(.3,.6,f)+web3*.28+(f-.5)*.55,0.,1.);
 vec2 k=u+(vec2(fb(u*5.+9.,5.),fb(u*5.+77.,5.))-.5)*.12;vec2 e=vor(k*6.,6.);float ca=pow(1.-smoothstep(0.,.55,e.y-e.x),2.2);vec2 g=vor(k*11.+2.,11.);ca=ca*.75+.35*pow(1.-smoothstep(0.,.5,g.y-g.x),2.5);
 vec2 bb=vor(u*46.,46.);float bub=1.-smoothstep(.05,.55,bb.x);bub=mix(bub,fb(u*40.,40.),.45);
 gl_FragColor=vec4(lace,ca,bub,fb(u*4.+13.,4.));}`;

/* ================= water shader ================= */
const COMMON=/*glsl*/`
uniform vec4 uW[8];uniform vec4 uV[8];uniform vec2 uOrg,uCam;uniform float uSize,uHasD;uniform sampler2D uDepth,uWake;uniform vec4 uWakeR;
${GROUP_GLSL}
float terrA(vec2 p){vec2 u=p/uSize+.5;if(uHasD<.5||u.x<=0.||u.y<=0.||u.x>=1.||u.y>=1.)return -20.;return textureLod(uDepth,u,0.).r;}`;
const VERT=/*glsl*/`
${COMMON}
uniform float uSw;
varying vec2 vP;varying vec3 vW;varying float vH;varying float vDamp;varying vec2 vG;
#include <common>
#include <shadowmap_pars_vertex>
void main(){
 vec2 l=position.xz,p=l+uOrg;float r=length(p-uCam);
 float dp=mix(.10,1.,smoothstep(.2,7.5,-terrA(p))),g=group(p);vec3 D=vec3(0);
 for(int i=0;i<8;i++){float th=dot(uW[i].xy,l)+uV[i].z,m=(i>2?g:1.)*dp*(1.-smoothstep(9.,17.,r*uV[i].w));D.xz+=uV[i].xy*uW[i].w*m*cos(th);D.y+=uW[i].z*m*sin(th);}
 vec2 wu=(p-uWakeR.xy)*uWakeR.z+.5;if(r<90.&&all(greaterThan(wu,vec2(0)))&&all(lessThan(wu,vec2(1))))D.y+=textureLod(uWake,wu,0.).b*.30*(1.-smoothstep(60.,90.,r));
 {float T=terrA(p);D.y+=.105*sin(uSw+sin(p.x*.021)*1.3+sin(p.y*.026)*1.3)*smoothstep(-2.6,-.25,T)*(1.-smoothstep(150.,260.,r));}
 vP=l;vDamp=dp;vH=D.y;vG=vec2(g,r);
 vec4 worldPosition=vec4(p.x+D.x,D.y,p.y+D.z,1.);vW=worldPosition.xyz;
 vec4 mvPosition=viewMatrix*worldPosition;gl_Position=projectionMatrix*mvPosition;
 gl_Position.z=min(gl_Position.z,gl_Position.w*.99999);
 vec3 transformedNormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
 #define HAS_NORMAL
 #include <shadowmap_vertex>
}`;
const FRAG=/*glsl*/`
${COMMON}
varying vec2 vP;varying vec3 vW;varying float vH;varying float vDamp;varying vec2 vG;
uniform sampler2D tR,tF;uniform vec3 uSunDir,uSunCol;uniform float uNight,uStorm,uTime,uAmpS;uniform vec2 uWindD;uniform float uRT,uST,uCalm,uSw;uniform sampler2D uGrab;uniform mat4 uPVP;uniform float uSSR;uniform vec4 uHull[6];uniform vec4 uHullD[6];
uniform vec3 uDeep,uShal,uSand;uniform vec3 uPond[4];
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
${skyColorGLSL}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float terrS(vec2 p){ /* smooth bicubic terrain: no texel diamonds on the shoreline */
 vec2 u=p/uSize+.5;if(uHasD<.5||u.x<=0.||u.y<=0.||u.x>=1.||u.y>=1.)return -20.;
 vec2 S=vec2(textureSize(uDepth,0));u=u*S-.5;vec2 f=fract(u);u-=f;vec2 f2=f*f,f3=f2*f,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3;
 vec2 g0=w0+w1,g1=w2+w3,h0=(u-.5+w1/g0)/S,h1=(u+1.5+w3/g1)/S;
 return (textureLod(uDepth,h0,0.).r*g0.x+textureLod(uDepth,vec2(h1.x,h0.y),0.).r*g1.x)*g0.y+(textureLod(uDepth,vec2(h0.x,h1.y),0.).r*g0.x+textureLod(uDepth,h1,0.).r*g1.x)*g1.y;}
void main(){
 /* where a hull meets the sea: churned foam and the shade of her side */
 float ctF=0.,ctS=0.;if(length(cameraPosition-vW)<260.)for(int i=0;i<6;i++){vec4 h=uHull[i];if(h.w>0.){vec2 q=vW.xz-h.xy;if(dot(q,q)<(h.z+6.)*(h.z+6.)){vec2 b=vec2(dot(q,uHullD[i].xy),dot(q,vec2(uHullD[i].y,-uHullD[i].x)));float s=b.x/h.z,a=min(abs(s),1.);float wd=h.w*(1.-pow(a,s>0.?2.6:6.));float d=length(vec2(max(abs(b.y)-wd,0.),max(abs(s)-1.,0.)*h.z));ctF=max(ctF,exp(-d*1.25)*(.86+.3*uHullD[i].z));ctS=max(ctS,exp(-d*.55));}}}
 vec3 E=cameraPosition-vW;float dist=length(E);vec3 V=E/dist;vec2 P=vP+uOrg;
 vec2 dX=dFdx(vP),dY=dFdy(vP);
 /* --- big waves, per pixel, each one filtered by its own footprint --- */
 vec2 s=vec2(0);float jj=0.,jxx=0.,jzz=0.,jxz=0.,var=0.;
 for(int i=0;i<8;i++){vec2 k=uW[i].xy;float fw=abs(dot(k,dX))+abs(dot(k,dY)),f=exp(-fw*fw*.16),m=(i>2?vG.x:1.)*vDamp,th=dot(k,vP)+uV[i].z,sn=sin(th),cs=cos(th),ka=uV[i].w*uW[i].z*m;
  s+=uV[i].xy*ka*cs*f;float q=uV[i].w*uW[i].w*m*sn;jj+=q*f;jxx+=q*uV[i].x*uV[i].x;jzz+=q*uV[i].y*uV[i].y;jxz+=q*uV[i].x*uV[i].y;var+=ka*ka*.5*(1.-f*f);}
 float J=(1.-jxx)*(1.-jzz)-jxz*jxz;
 s/=max(1.-jj,.35);
 /* --- detail normals: 4 rotated, non-commensurate layers of a baked wind sea; mips carry the lost slope as roughness --- */
 float gust=texture(tF,P/410.+uTime*uWindD*.004).a*.62+texture(tF,(P.yx*vec2(1.,-1.))/137.+uTime*uWindD.yx*.006).a*.38;
 float patchy=smoothstep(.34,.66,gust);
 float ds=mix(.62,1.18,patchy)*(1.+uStorm*.55)*mix(.55,1.,vDamp);
 vec2 wd=uWindD;mat2 r1=rot(.35),r2=rot(-.62),r3=rot(1.05),r4=rot(-.2);
 vec2 ax=vec2(dot(P,vec2(wd.y,-wd.x)),dot(P,wd)); /* wind space: texture waves run along +y */
 vec4 a=texture(tR,(r1*ax)/43.7-vec2(0.,uRT*.090)),b=texture(tR,(r2*ax)/17.9-vec2(0.,uRT*.150)),c=texture(tR,(r3*ax)/7.3-vec2(0.,uRT*.200)),d=texture(tR,(r4*ax)/2.9-vec2(0.,uRT*.33));
 vec4 amp=vec4(.075,.088,.080,.066)*ds*(1.-.34*uCalm);
 vec2 ds2=(a.xy*r1)*amp.x+(b.xy*r2)*amp.y+(c.xy*r3)*amp.z+(d.xy*r4)*amp.w;
 s+=ds2.x*vec2(wd.y,-wd.x)+ds2.y*wd;
 var+=amp.x*amp.x*max(a.b-dot(a.xy,a.xy),0.)+amp.y*amp.y*max(b.b-dot(b.xy,b.xy),0.)+amp.z*amp.z*max(c.b-dot(c.xy,c.xy),0.)+amp.w*amp.w*max(d.b-dot(d.xy,d.xy),0.);
 /* --- wake map --- */
 vec4 wk=vec4(0);vec2 wu=(P-uWakeR.xy)*uWakeR.z+.5;
 if(all(greaterThan(wu,vec2(.004)))&&all(lessThan(wu,vec2(.996)))){wk=textureLod(uWake,wu,0.);float e=uWakeR.w;s+=vec2(textureLod(uWake,wu+vec2(e,0.),0.).b-wk.b,textureLod(uWake,wu+vec2(0.,e),0.).b-wk.b)*.9;s*=1.-.45*wk.g;}
 vec3 Nn=normalize(vec3(-s.x,1.,-s.y));
 float sg=sqrt(var*.5)+.0001;
 /* --- depth, body colour --- */
 float T0=terrA(vW.xz);if(T0>-9.)T0=mix(terrS(vW.xz),T0,smoothstep(-6.,-9.,T0));
 float dep=max(vH-T0,0.);float dpr=max(dep+ (gust-.5)*min(dep*.35,2.2),0.);
 float sh=1.;
 #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
  {DirectionalLightShadow dl=directionalLightShadows[0];vec4 sc=vDirectionalShadowCoord[0];sc.xy+=s*.012;sh=getShadow(directionalShadowMap[0],dl.shadowMapSize,dl.shadowIntensity,dl.shadowBias,dl.shadowRadius*2.5,sc);}
 #endif
 vec3 L=uSunDir;vec3 sunE=uSunCol*sh;float ly=max(L.y,0.);
 vec3 amb=uSkyAmb*(1.+uFlash);
 float NV=max(dot(Nn,V),0.);
 vec3 rf=refract(-V,normalize(vec3(-s.x*.6,1.,-s.y*.6)),.75);float path=dpr*(1.+1./max(-rf.y,.35))*.92;
 vec3 Tr=exp(-vec3(.43,.066,.040)*path);
 vec2 bp=vW.xz+rf.xz*min(dpr,6.)*.8;
 float shal=1.-smoothstep(3.5,11.,dpr);
 float ca=0.;if(shal>.01&&dist<160.){vec2 cq=bp/5.6;ca=min(texture(tF,cq+uTime*vec2(.021,.013)).g,texture(tF,cq*rot(1.9)*.83-uTime*vec2(.017,.024)).g)*shal*(1.-smoothstep(70.,160.,dist));}
 vec3 E0=sunE*(.10+.34*ly)+amb*.42;
 vec3 sand=uSand*(E0+sunE*ly*ca*1.5*smoothstep(.05,.8,dpr));
 float tu=clamp(vH*uAmpS*.5+.5,0.,1.);
 vec3 scat=mix(uDeep,uShal,exp(-dpr*.115)*.80+.05+.10*patchy);
 float still=1.;for(int i=0;i<4;i++)still=min(still,smoothstep(1.05,1.6,length(vW.xz-uPond[i].xy)/uPond[i].z));   /* ponds: no surf, brown peat water */
 if(still<1.){sand*=mix(vec3(.62,.50,.28),vec3(1.),still);scat=mix(vec3(.050,.075,.030),scat,still);}
 vec3 body=sand*Tr+scat*E0*(1.-exp(-path*.30));
 /* light carried through the crests */
 float back=pow(max(dot(-V,normalize(vec3(L.x,L.y*.3,L.z))),0.),3.);
 float thin=clamp(length(s)*1.7,0.,1.);
 vec3 sss=vec3(.012,.30,.27)*(sunE*(.10+.95*back*(1.-.55*ly))+amb*.10);
 float crest=smoothstep(.50,1.05,tu)*(.25+.75*thin)*vDamp+wk.b*.25;
 body+=sss*crest*(.42+.45*(1.-NV))*(1.-exp(-path*.5));
 /* aerated water in the wake glows turquoise */
 body=mix(body,vec3(.05,.33,.34)*E0,clamp(wk.g*.55,0.,.6));
 /* --- fresnel sky reflection (mean over unresolved slopes) --- */
 float Fr=.02+.98*pow(1.-NV,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
 vec3 Rr=reflect(-V,Nn);Rr.y=abs(Rr.y)+sg*1.15*(1.-NV)+.012;Rr=normalize(Rr);
 vec3 refl=skyRefl(Rr);
 /* what stands above the water, mirrored: a short ray through last frame's picture */
 if(uSSR>0.&&dist<420.){vec3 Rm=reflect(-V,normalize(vec3(-s.x*.30,1.,-s.y*.30)));Rm.y=max(Rm.y,.015);Rm=normalize(Rm);float tt=max(.6,dist*.018),t0=0.,g=uSSR>1.?1.24:1.42;vec3 hc=vec3(0.);float ha=0.;
  for(int i=0;i<20;i++){vec3 p=vW+Rm*tt;vec4 c=uPVP*vec4(p,1.);if(c.w<.1)break;vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y>1.||u.y<0.)break;float z=textureLod(uGrab,u,0.).a,dz=c.w-z;
   if(dz>0.&&dz<2.5+tt*.5){float a=t0,b=tt;for(int k=0;k<4;k++){float m=(a+b)*.5;vec4 q=uPVP*vec4(vW+Rm*m,1.);vec2 v=q.xy/q.w*.5+.5;if(q.w-textureLod(uGrab,v,0.).a>0.)b=m;else a=m;u=v;}vec2 e=smoothstep(vec2(0.),vec2(.09),u)*smoothstep(vec2(1.),vec2(.91),u);hc=min(textureLod(uGrab,u,0.).rgb,vec3(6.));ha=e.x*e.y*smoothstep(420.,250.,dist);break;}
   t0=tt;tt=tt*g+.25;if(tt>260.)break;}
  refl=mix(refl,hc,ha*.92);}
 /* waves hide each other at grazing angles: reflection never becomes a perfect mirror */
 Fr*=mix(1.,.74,smoothstep(.25,.0,V.y));
 /* --- sun / moon glitter: gaussian slope pdf, width from resolved footprint --- */
 vec3 H=normalize(L+V);vec2 hs=-H.xz/max(H.y,.02)-s;float s2=var*.62+mix(.00042,.0011,uNight);
 float pdf=exp(-dot(hs,hs)/(2.*s2))/(6.2832*s2);float VH=max(dot(V,H),0.);float Fs=.02+.98*pow(1.-VH,5.);
 float sp=Fs*pdf/(4.*pow(H.y,4.)*max(NV,.12));sp*=smoothstep(-.02,.06,L.y);
 vec3 spec=sunE*min(sp,14.)*mix(1.,2.1,uNight);
 #if NUM_POINT_LIGHTS>0
 for(int i=0;i<NUM_POINT_LIGHTS;i++){if(pointLights[i].color==vec3(0.))continue;vec3 lp=(vec4(pointLights[i].position,1.)*viewMatrix).xyz-(vec4(0.)*viewMatrix).xyz;lp+=cameraPosition-vW;float ld=length(lp);vec3 l=lp/ld;vec3 h=normalize(l+V);vec2 q=-h.xz/max(h.y,.05)-s;float v2=var*.6+.006;
  float at=1./max(ld*ld,1.);if(pointLights[i].distance>0.)at*=pow(clamp(1.-pow(ld/pointLights[i].distance,4.),0.,1.),2.);
  spec+=pointLights[i].color*at*(min(exp(-dot(q,q)/(2.*v2))/(6.28*v2)*(.03+.97*pow(1.-max(dot(V,h),0.),5.))/(4.*max(NV,.2)),6.)+.03*max(l.y,0.)*vec3(.2,.8,.8));}
 #endif
 body*=1.-.62*ctS;Fr*=1.-.6*ctS;
 vec3 col=mix(body,refl,Fr)+spec*(1.-.7*ctS);
 /* --- foam --- */
 vec2 fd=vW.xz-uRT*uWindD*.25;
 float nr=1.-smoothstep(120.,520.,dist);
 float lace=mix(texture(tF,fd/9.7).r,texture(tF,(fd*rot(.8))/4.3+.31).r,.42);float web=texture(tF,(P*rot(2.1))/23.+uTime*.004).r;
 float mott=lace*.72+web*.42;
 float jl=mix(.80,.62,uStorm),jw=mix(.20,.34,uStorm);
 float cap=smoothstep(jl,jl-jw,J+(.5-gust)*.22);           /* fresh breaking crest */
 float old=smoothstep(jl+.17,jl-.06,J+(.5-gust)*.26);      /* thin web left behind it */
 float fo=smoothstep(1.-cap*1.05,1.18-cap*.75,mott)*cap*1.5;
 fo=max(fo,smoothstep(.62,1.02,mott)*old*mix(.38,.62,uStorm));
 /* wind streaks in a gale */
 if(uStorm>.05){vec2 wq=vec2(dot(fd,vec2(uWindD.y,-uWindD.x))/5.5,dot(fd,uWindD)/46.);float sk=texture(tF,wq).r*.6+texture(tF,wq*2.3+.4).r*.4;fo=max(fo,smoothstep(.50,.95,sk)*.42*uStorm*(.35+.65*patchy)*nr);}
 if(ctF>.02)fo=max(fo,smoothstep(.98-ctF*.95,1.2-ctF*.85,mott)*min(ctF*1.7,.95));
 /* wake */
 if(wk.r>.004){float wf=clamp(wk.r,0.,1.);float lw=lace*.62+texture(tF,vW.xz/2.6).r*.30+web*.2;fo=max(fo,smoothstep(1.-wf*1.12,1.28-wf*.95,lw)*min(wf*1.7,1.));}
 /* surf: lacy sheets that roll up the beach */
 float shf=0.;
 if(dep<4.5&&still>0.){float nz=texture(tF,vW.xz/31.).a-.5,n2=texture(tF,vW.xz/8.3+uTime*.01).a-.5;float d2=max(dep+nz*.8*smoothstep(0.,1.,dep)+n2*.16,0.);
  float ph=pow(d2,.72)*.95+uST+nz*1.1;float fr=fract(ph);float line=smoothstep(.0,.07,fr)*exp(-fr*5.2);float seg=smoothstep(.38,.60,texture(tF,vW.xz/57.+floor(ph)*.37).a);
  float f1=line*seg*(1.-smoothstep(1.4,3.6,d2))*smoothstep(.02,.18,d2);
  float edge=1.-smoothstep(.0,.17+.10*sin(uSw+nz*4.),d2);
  float tr=smoothstep(.0,.9,fr)*(1.-smoothstep(.1,1.6,d2))*.42;
  float a1=max(max(f1*1.15,edge),tr);shf=smoothstep(1.-a1*1.05,1.22-a1*.85,lace*.70+texture(tF,vW.xz/3.1).r*.45)*min(a1*1.8,1.)*still;}
 fo=clamp(max(fo,shf),0.,1.);
 float bub=texture(tF,vW.xz/1.35).b;float fN=clamp(dot(normalize(vec3(-s.x*1.6,1.,-s.y*1.6)),L),0.,1.);
 vec3 foamC=vec3(.86,.90,.90)*(sunE*(.08+.26*fN)+amb*.50)*(mix(.80,1.10,mix(.5,bub,1.-smoothstep(12.,60.,dist))));
 float fa=fo*(.94-.22*uNight);
 col=mix(col,foamC,fa);
 /* --- transparency only where it is really shallow (real sand/props show through) --- */
 float clr=smoothstep(.05,.34,V.y)*(1.-smoothstep(48.,95.,dist)),sl_=dpr/max(V.y,.12);/* the slant way through the water: nobody looks out under the edge of the sea bed */float al=1.-exp(-mix(dpr*mix(1.15,.75,V.y),sl_*.10+pow(sl_/11.,3.),clr));float A=1.-(1.-al)*(1.-Fr)*(1.-fa);
 col-=mix(body,sand*Tr+scat*E0*(1.-exp(-path*.30))*.80,clr)*(1.-Fr)*(1.-fa)*(1.-al);
 col+=vec3(.9,.95,.8)*ca*sunE*ly*mix(.10,.035,clr)*(1.-al)*(1.-fa);
 /* --- air: melts into the sky colour behind it, but keeps a readable horizon --- */
 float fg=dist*uFogRho;fg=1.-exp(-fg*fg);fg*=mix(.74,.97,uStorm)*mix(1.,.86,smoothstep(8.,60.,cameraPosition.y)*(1.-uStorm));
 vec3 air=skyCol(normalize(vec3(-V.x,.012,-V.z)));
 col=mix(col,air*A,fg);
 gl_FragColor=vec4(col,A);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
/* ================= wake ribbons -> camera-centred map ================= */
const WV=/*glsl*/`attribute vec4 a0,a1;/*x,z,birth,speed*/attribute vec4 dd;/*dir0,dir1*/uniform vec4 uR;uniform float uNow;varying vec4 v;
void main(){float e=position.y;vec4 a=mix(a0,a1,e);vec2 d=normalize(mix(dd.xy,dd.zw,e)+1e-5);float age=max(uNow-a.z,-9.);
 float W=9.+max(age,0.)*a.w*.36+4.;vec2 sd=vec2(d.y,-d.x);vec2 p=a.xy+sd*position.x*W;v=vec4(position.x*W,age,a.w,a0.w);
 vec2 c=(p-uR.xy)*uR.z*2.;gl_Position=a1.z<0.?vec4(2,2,2,1):vec4(c,0.,1.);}`;
const WF=/*glsl*/`precision highp float;varying vec4 v;void main(){float x=abs(v.x),age=v.y,sp=v.z;float k=clamp(sp/7.,0.,1.5);float s=age*sp; /* metres behind midships */
 float life=1.-smoothstep(9.,26.,age);
 float bow=s+17.;if(bow<0.)discard;
 float arm=bow*.30+.35,aw=.55+bow*.030;float g=(x-arm)/aw;
 float arms=exp(-g*g)*exp(-bow*.020)*smoothstep(0.,3.,bow);
 float hw=4.5*pow(clamp(1.-pow(abs(s)/17.6,3.),0.,1.),.6);
 float hull=s<17.?exp(-max(x-hw,0.)*1.15)*(.35+.4*k):0.;
 float cw=3.1+max(s,0.)*.045;float cen=s>10.?exp(-pow(x/cw,4.))*exp(-(s-14.)*.022)*smoothstep(10.,17.,s):0.;
 float sides=exp(-pow((x-cw)/(1.+s*.02),2.))*exp(-max(s-10.,0.)*.028)*step(12.,s);
 float foam=(arms*.95*smoothstep(60.,8.,bow)+cen*.92+sides*.75)*min(k,1.)*life+hull*.9;
 float crest=(arms*1.15+exp(-pow((x-arm*.62)/(aw*1.3),2.))*.35*exp(-bow*.03))*min(k,1.2)*life;
 float aer=(cen*1.1+sides*.5+arms*.25*smoothstep(50.,5.,bow))*min(k,1.)*life+hull*.4;
 gl_FragColor=vec4(foam,aer,crest,1.);}`;

/* the sea in two meshes: the near square, always drawn, and everything beyond it sorted by compass direction, of which only the slice in front of the camera is drawn: about half the triangles never go out */
const SEC=72,TAU_=Math.PI*2,_cr=new THREE.Vector3();
function seaMeshes(mat){const g=clipmapGeo(),I=g.index.array,P=g.attributes.position.array,near=[],bin=Array.from({length:SEC},()=>[]);for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3;let r=0,x=0,z=0;for(const q of[a,b,c]){r=Math.max(r,Math.abs(P[q]),Math.abs(P[q+2]));x+=P[q];z+=P[q+2]}if(r<=32.01){near.push(I[i],I[i+1],I[i+2]);continue}const k=Math.floor(((Math.atan2(x,z)/TAU_)%1+1)%1*SEC)%SEC;bin[k].push(I[i],I[i+1],I[i+2])}
  const at=[0],far=[];for(let k=0;k<SEC*1.5;k++){for(const v of bin[k%SEC])far.push(v);at.push(far.length)}const h=new THREE.BufferGeometry();h.setAttribute('position',g.attributes.position);g.setIndex(near);h.setIndex(far);h.boundingSphere=g.boundingSphere;
  const m=new THREE.Mesh(g,mat),f=new THREE.Mesh(h,mat);f.name='ocean far';f.frustumCulled=false;f.receiveShadow=true;f.renderOrder=-50;m.add(f);
  f.onBeforeRender=(r,s,cam)=>{const D=h.drawRange,all=at[SEC];if(!cam.isPerspectiveCamera){D.start=0;D.count=all;return}/* the four corners of the picture, as compass directions either side of the middle; steep views see all round */
    const e=cam.matrixWorld.elements,fx=-e[8],fz=-e[10],l=Math.sqrt(fx*fx+fz*fz);let w=0;if(l>.35){const t=Math.tan(cam.fov*Math.PI/360)/cam.zoom,ty=t,tx=t*cam.aspect;for(let k=0;k<4;k++){const X=k&1?tx:-tx,Y=k&2?ty:-ty,dx=e[0]*X+e[4]*Y-e[8],dz=e[2]*X+e[6]*Y-e[10],c=dx*fx+dz*fz,s=Math.abs(dx*fz-dz*fx);w=Math.max(w,Math.atan2(s,c))}}else w=9;w+=.36;
    if(w>1.5){D.start=0;D.count=all;return}const a=((Math.atan2(fx,fz)-w)/TAU_%1+1)%1*SEC,k0=Math.floor(a),k1=Math.min(at.length-1,Math.ceil(a+2*w/TAU_*SEC)+1);D.start=at[k0];D.count=at[k1]-at[k0]};return m}
function clipmapGeo(base=.5,half=64,levels=8){ // nested square rings, stitched (no cracks, no T-junctions)
  const pos=[],idx=[],map=new Map();const v=(x,z)=>{const k=x+','+z;let i=map.get(k);if(i===undefined){i=pos.length/3;pos.push(x,0,z);map.set(k,i)}return i};
  for(let l=0;l<levels;l++){const c=base*2**l,n=half,h=n/2;
    for(let i=-n;i<n;i++)for(let j=-n;j<n;j++){if(l&&i>=-h&&i<h&&j>=-h&&j<h)continue;
      const X=i*c,Z=j*c,a=v(X,Z),b=v(X+c,Z),d=v(X,Z+c),e=v(X+c,Z+c);
      // cell touching the finer ring: fan through the finer midpoints
      const f=(cx,cz)=>v(cx,cz);
      if(l&&j>=-h&&j<h&&i===h){const m=f(X,Z+c/2);idx.push(a,m,b, m,e,b, m,d,e);continue}
      if(l&&j>=-h&&j<h&&i===-h-1){const m=f(X+c,Z+c/2);idx.push(a,m,b, a,d,m, d,e,m);continue}
      if(l&&i>=-h&&i<h&&j===h){const m=f(X+c/2,Z);idx.push(a,d,m, d,e,m, m,e,b);continue}
      if(l&&i>=-h&&i<h&&j===-h-1){const m=f(X+c/2,Z+c);idx.push(a,m,b, a,d,m, b,m,e);continue}
      if((i+j)&1)idx.push(a,d,b, d,e,b);else idx.push(a,d,e, a,e,b)}}
  // skirt far past the horizon
  const c=base*2**(levels-1)*half,F=60000,n=16;const ring=[];for(let s=0;s<4;s++)for(let i=0;i<n;i++){const t=-1+2*i/n;ring.push(s===0?[t,-1]:s===1?[1,t]:s===2?[-t,1]:[-1,-t])}
  for(let i=0;i<ring.length;i++){const p=ring[i],q=ring[(i+1)%ring.length],a=v(p[0]*c,p[1]*c),b=v(q[0]*c,q[1]*c),A=v(p[0]*F,p[1]*F),B=v(q[0]*F,q[1]*F);idx.push(a,b,A, b,B,A)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);return g}

const WN=384,TR=10,SNAP=8,WS=256,WRES=512;
let FM=null;
/** the slowest of the sea's shaders, handed over early */
export const prepSea=renderer=>kick(renderer,[FM=new THREE.ShaderMaterial({vertexShader:FSV,fragmentShader:FOAM,uniforms:{},depthTest:false,toneMapped:false})]);
export class Ocean{
  constructor(renderer,scene,sky,world){
    this.renderer=renderer;this.scene=scene;this.world=world;terr=makeTerr(world);
    // bake
    const old=renderer.getRenderTarget(),fs=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);fs.frustumCulled=false;sc.add(fs);
    const bake=(f,u,size,type)=>{const rt=new THREE.WebGLRenderTarget(size,size,{type,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,anisotropy:Math.min(16,renderer.capabilities.getMaxAnisotropy())});rt.texture.wrapS=rt.texture.wrapT=THREE.RepeatWrapping;
      const m=fs.material=f===FOAM&&FM||new THREE.ShaderMaterial({vertexShader:FSV,fragmentShader:f,uniforms:u,depthTest:false,toneMapped:false});FM=f===FOAM?null:FM;renderer.setRenderTarget(rt);renderer.render(sc,cam);m.dispose();return rt.texture};
    let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};const W=[];let ss=0;
    while(W.length<96){const i=W.length,k=Math.pow(38,Math.pow((i+rnd())/96,.85))*1.6,g=(rnd()+rnd()+rnd()-1.5)*1.25;const kx=Math.round(k*Math.sin(g)),kz=Math.round(k*Math.cos(g));const l=Math.hypot(kx,kz);if(l<1.4)continue;const slope=Math.pow(l,-.12)*(.6+.8*rnd()),am=slope/l;ss+=slope*slope/2;W.push(new THREE.Vector4(kx,kz,am,rnd()*6.283))}
    const sn=1/Math.sqrt(ss);for(const w of W)w.z*=sn*.30; // rms slope .30 for the chop pass, renormalised to ~1
    this.rip=bake(RIP,{w:{value:W},chop:{value:.85},norm:{value:1/.30/1.12}},512,THREE.HalfFloatType);
    this.foam=bake(FOAM,{},512,THREE.UnsignedByteType);
    renderer.setRenderTarget(old);
    // wake map
    this.wrt=new THREE.WebGLRenderTarget(WRES,WRES,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
    const wg=new THREE.InstancedBufferGeometry();const col=24,wp=[],wi=[];for(let e=0;e<2;e++)for(let i=0;i<=col;i++)wp.push(-1+2*i/col,e,0);for(let i=0;i<col;i++)wi.push(i,i+1,i+col+1,i+1,i+col+2,i+col+1);
    wg.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));wg.setIndex(wi);
    const ia=k=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(WN*4),4);a.setUsage(THREE.DynamicDrawUsage);wg.setAttribute(k,a);return a};
    this.a0=ia('a0');this.a1=ia('a1');this.dd=ia('dd');this.a1.array.fill(-1);wg.instanceCount=WN;
    this.uR=new THREE.Vector4(0,0,1/WS,1/WRES);
    this.wm=new THREE.ShaderMaterial({vertexShader:WV,fragmentShader:WF,uniforms:{uR:{value:this.uR},uNow:{value:0}},side:THREE.DoubleSide,depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.MaxEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,toneMapped:false});
    this.ws=new THREE.Scene();const wmesh=new THREE.Mesh(wg,this.wm);wmesh.frustumCulled=false;this.ws.add(wmesh);this.wcam=cam;
    this.wHead=0;this.tracks=[];for(let i=0;i<TR;i++)this.tracks.push({on:false,x:0,z:0,sx:0,sz:0,dx:0,dz:1,sdx:0,sdz:1,st:0,sp:0,t:-99,slot:-1,bow:-1});this.now=0;this.wakeDirty=true;
    // material
    const uW=[],uV=[],hu=[],hd=[];for(let i=0;i<8;i++){uW.push(new THREE.Vector4());uV.push(new THREE.Vector4())}for(let i=0;i<6;i++){hu.push(new THREE.Vector4());hd.push(new THREE.Vector4(0,1,0,0))}
    const dt=world&&world.depthTex||null;
    this.u={...THREE.UniformsUtils.merge([THREE.UniformsLib.lights]),...skyUniforms,uW:{value:uW},uV:{value:uV},uOrg:{value:new THREE.Vector2()},uCam:{value:new THREE.Vector2()},uSize:{value:world?world.size:1},uHasD:{value:dt?1:0},uDepth:{value:dt||this.foam},uWake:{value:this.wrt.texture},uWakeR:{value:this.uR},
      tR:{value:this.rip},tF:{value:this.foam},uAmpS:{value:1},uWindD:{value:new THREE.Vector2(0,1)},uRT:{value:0},uST:{value:0},uCalm:{value:0},uSw:{value:0},uGrab:{value:null},uPVP:{value:new THREE.Matrix4()},uSSR:{value:0},uHull:{value:hu},uHullD:{value:hd},
      uDeep:{value:new THREE.Vector3(.0045,.066,.125)},uShal:{value:new THREE.Vector3(.012,.33,.37)},uSand:{value:new THREE.Vector3(.66,.58,.43)},uPond:{value:Array.from({length:4},(_,i)=>new THREE.Vector3(...(PONDS(world)[i]||[0,9e5,1])))}};
    this.mat=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:this.u,lights:true,fog:false,transparent:true,depthWrite:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.ZeroFactor});
    this.mesh=seaMeshes(this.mat);this.mesh.name='ocean';this.mesh.frustumCulled=false;this.mesh.receiveShadow=true;this.mesh.renderOrder=-50;scene.add(this.mesh);
  }
  /** optional: cut the water out of up to 4 hulls (so waves never flood a deck). halfW<=0 disables the slot */
  setHull(i,x,z,heading,halfL=16.2,halfW=4.2,speed=0){this.u.uHull.value[i].set(x,z,halfL,halfW);this.u.uHullD.value[i].set(Math.sin(heading),Math.cos(heading),Math.min(1,Math.abs(speed)/7),0)}
  _seg(s,ax,az,at,as,adx,adz,bx,bz,bt,bs,bdx,bdz){this.a0.setXYZW(s,ax,az,at,as);this.a1.setXYZW(s,bx,bz,bt,bs);this.dd.setXYZW(s,adx,adz,bdx,bdz);this.wakeDirty=true}
  _slot(){const s=this.wHead;this.wHead=(s+1)%WN;return s}
  /** call every frame (or every few frames) per moving ship, at midships */
  addWake(x,z,heading,speed){const dx=Math.sin(heading),dz=Math.cos(heading),t=this.now,sp=Math.max(speed,.01);let tr=null,bd=1e9,free=null;
    for(const k of this.tracks){if(!k.on||t-k.t>1.5){free=free||k;if(k.on&&t-k.t>1.5){k.on=false}continue}const d=(k.x-x)**2+(k.z-z)**2;if(d<bd){bd=d;tr=k}}
    if(!tr||bd>81){tr=free||this.tracks[0];Object.assign(tr,{on:true,sx:x,sz:z,sdx:dx,sdz:dz,st:t,ssp:sp,slot:this._slot(),bow:this._slot()})}
    tr.x=x;tr.z=z;tr.t=t;
    // live segment start -> now ; bow segment now -> stem (negative age)
    this._seg(tr.slot,tr.sx,tr.sz,tr.st,tr.ssp??sp,tr.sdx,tr.sdz,x,z,t,sp,dx,dz);
    const v=Math.max(sp,1.9);this._seg(tr.bow,x,z,t,v,dx,dz,x+dx*17,z+dz*17,t+17/v,v,dx,dz);
    if((x-tr.sx)**2+(z-tr.sz)**2>9){tr.sx=x;tr.sz=z;tr.sdx=dx;tr.sdz=dz;tr.st=t;tr.ssp=sp;tr.slot=this._slot();for(const k of this.tracks)if(k!==tr&&k.on&&(k.slot===tr.slot||k.bow===tr.slot))tr.slot=this._slot();if(tr.slot===tr.bow)tr.slot=this._slot();this._seg(tr.slot,x,z,t,sp,dx,dz,x,z,t,sp,dx,dz)}
  }
  update(dt,t,storm,camera){
    this.now=t;setStorm(storm);const u=this.u,cx=Math.round(camera.position.x/SNAP)*SNAP,cz=Math.round(camera.position.z/SNAP)*SNAP;
    this.mesh.position.set(0,0,0);u.uOrg.value.set(cx,cz);u.uCam.value.set(camera.position.x,camera.position.z);let sum=0;const T=Math.PI*2;
    for(let i=0;i<8;i++){let ph=(K[i]*(DX[i]*cx+DZ[i]*cz)-OM[i]*t)%T;u.uW.value[i].set(DX[i]*K[i],DZ[i]*K[i],A[i],Q[i]);u.uV.value[i].set(DX[i],DZ[i],ph,K[i]);sum+=A[i]*A[i]}
    u.uAmpS.value=1/(2.1*Math.sqrt(sum/2));
    u.uWindD.value.set(Math.sin(HEAD),Math.cos(HEAD));
    // calm water near any shore, calmest at home. Clocks are added up, so a change of pace never makes the pattern jump
    {let h=-20;const p=camera.position,H=this.world?.heightAt;if(H)for(const[a,b]of[[0,0],[28,0],[-28,0],[0,28],[0,-28],[55,55],[-55,-55],[55,-55],[-55,55]])h=Math.max(h,H(p.x+a,p.z+b));const near=Math.min(1,Math.max(0,(h+9)/8)),want=(this.home?1:near*.62)*(1-storm*.75);const k0=this.calm??want;this.calm=k0+(want-k0)*(1-Math.exp(-dt*(this.calm==null?99:.7)));calmK=this.calm;
      this.rT=(this.rT??0)+dt*lerp(.8,.26,this.calm);this.sT=(this.sT??0)+dt*lerp(.092,.066,this.calm);u.uRT.value=this.rT;u.uST.value=this.sT;u.uCalm.value=this.calm;u.uSw.value=(u.uSw.value+dt*lerp(.62,.46,this.calm))%6.2831853*1}
    // wake map
    const tx=WS/WRES;this.uR.x=Math.round(camera.position.x/tx)*tx;this.uR.y=Math.round(camera.position.z/tx)*tx;this.wm.uniforms.uNow.value=t;
    if(this.wakeDirty){this.a0.needsUpdate=this.a1.needsUpdate=this.dd.needsUpdate=true;this.wakeDirty=false}
    const r=this.renderer,o=r.getRenderTarget(),ac=r.autoClear;r.getClearColor(this._cc??=new THREE.Color());const ca=r.getClearAlpha();r.setClearColor(0,0);r.setRenderTarget(this.wrt);r.clear();r.autoClear=false;r.render(this.ws,this.wcam);r.autoClear=ac;r.setRenderTarget(o);r.setClearColor(this._cc,ca);
  }
}
