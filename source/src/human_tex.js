// Character surfaces: one shared detail array (weave, leather, pores, hair, folds, braid...) baked on the GPU without readback + the character material.
import * as THREE from 'three';
import { G as TG, kick } from './util.js';
import { VN_GLSL } from './arms.js';
export const LAY={skin:0,wool:1,linen:2,leather:3,hair:4,metal:5,felt:6,stripe:7,fold:8,stitch:9,belt:10,braid:11,eye:12,paint:13,plate:14,engr:15,bone:16,shell:17,mail:18,quilt:19,crust:20};const NTEX=19;
/** head space: metres, origin between the ears at eye level */
export const HO=[0,1.664,.098],EYE=[.0312,-.0005,.0725],EYER=.0122;
let DET=null;
const LIBN=`precision highp float;varying vec2 vUv;uniform int L;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float tn(vec2 p,vec2 T){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(mod(i,T)),hash(mod(i+vec2(1,0),T)),f.x),mix(hash(mod(i+vec2(0,1),T)),hash(mod(i+vec2(1,1),T)),f.x),f.y);}
float fb(vec2 p,vec2 T){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*tn(p,T);p*=2.;T*=2.;a*=.5;}return v/.96875;}
vec2 vo(vec2 p,vec2 T){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=mod(i+g,T);vec2 r=g+vec2(hash(c),hash(c+17.3))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
float rdg(vec2 p,vec2 T){float v=0.,a=.55;for(int i=0;i<3;i++){v+=a*(1.-abs(tn(p,T)*2.-1.));p*=2.;T*=2.;a*=.45;}return v;}
// albedo factor (.5 neutral), height (mm-ish), roughness factor (.5 neutral)
void S(vec2 uv,out float c,out float h,out float r){c=.5;h=0.;r=.5;
 if(L==0){vec2 v=vo(uv*150.,vec2(150.)),w=vo(uv*70.+.3,vec2(70.));h=.30*smoothstep(.0,.35,v.x)+.22*smoothstep(0.,.25,w.y-w.x)+.12*tn(uv*256.,vec2(256.));float n=fb(uv*9.,vec2(9.));c=.47+.06*n+.02*smoothstep(0.,.3,v.x);r=.42+.16*n-.08*smoothstep(.25,0.,v.x);}
 else if(L==1){vec2 q=uv*vec2(256.);float t=fract((q.x+q.y)*.5);float a=smoothstep(0.,.3,t)*smoothstep(1.,.6,t);float f=tn(uv*vec2(256.),vec2(256.)),n=fb(uv*7.,vec2(7.)),z=fb(uv*vec2(60.,34.),vec2(60.,34.));h=.16*a+.22*f+.30*z;c=.41+.04*a+.10*n+.09*z;r=.52+.05*n;}
 else if(L==2){vec2 q=uv*96.;q.x+=.25*tn(uv*vec2(12.,48.),vec2(12.,48.));float s=mod(floor(q.x)+floor(q.y),2.);vec2 f=abs(fract(q)-.5);float a=mix(sqrt(max(0.,1.-4.*f.x*f.x)),sqrt(max(0.,1.-4.*f.y*f.y)),s);float sl=smoothstep(.62,.95,tn(uv*vec2(7.,96.),vec2(7.,96.)))+smoothstep(.66,.95,tn(uv*vec2(96.,9.)+5.,vec2(96.,9.)));h=.40*a+.35*sl;c=.40+.09*a+.05*sl+.09*fb(uv*8.,vec2(8.));r=.52;}
 else if(L==3){vec2 w=vec2(fb(uv*6.,vec2(6.)),fb(uv*6.+3.7,vec2(6.)))*.06;vec2 v=vo((uv+w)*46.,vec2(46.)),k=vo((uv+w)*13.,vec2(13.));float cr=smoothstep(0.,.16,v.y-v.x),big=smoothstep(0.,.05,k.y-k.x),n=fb(uv*5.,vec2(5.)),sc=smoothstep(.70,.80,tn(uv*vec2(50.,9.)+uv.yx*vec2(3.,0.),vec2(50.,9.)))*smoothstep(.5,.7,fb(uv*4.+9.,vec2(4.)));h=.30*cr+.55*big*0.+.35*n+.10*tn(uv*200.,vec2(200.))-.12*sc;c=.36+.20*n+.035*cr+.16*sc;r=.36+.24*n+.22*sc;}
 else if(L==4){float a=tn(uv*vec2(150.,3.),vec2(150.,3.)),b=tn(uv*vec2(56.,2.)+3.,vec2(56.,2.)),d=tn(uv*vec2(256.,4.),vec2(256.,4.));h=1.1*a+1.4*b+.5*d;c=.20+.24*a+.26*b+.12*d;r=.46+.12*a;}
 else if(L==5){float n=fb(uv*9.,vec2(9.)),s=tn(uv*vec2(200.,12.),vec2(200.,12.));h=.10*s+.25*n;c=.36+.22*smoothstep(.25,.7,n)+.03*s;r=.34+.42*(1.-smoothstep(.2,.65,n));}
 else if(L==6){float n=fb(uv*18.,vec2(18.)),f=tn(uv*256.,vec2(256.)),d=tn(uv*vec2(90.,140.),vec2(90.,140.));h=.18*f+.20*d+.10*n;c=.42+.12*n+.04*f;r=.56;}
 else if(L==7){vec2 q=uv*96.;float s=mod(floor(q.x)+floor(q.y),2.);vec2 f=abs(fract(q)-.5);float a=mix(1.-3.*f.x*f.x,1.-3.*f.y*f.y,s);float t=fract(uv.y*8.),b=smoothstep(.36,.40,t)*smoothstep(.98,.94,t);h=.36*a;c=mix(.44+.08*a,.15,b*(.80+.2*tn(uv*vec2(60.,8.),vec2(60.,8.))));r=.52;}
 else if(L==8){vec2 w=vec2(fb(uv*3.,vec2(3.)),fb(uv*3.+1.7,vec2(3.)))*.42;float a=rdg((uv+w)*vec2(3.,4.),vec2(3.,4.)),b=rdg((uv+w.yx*.7)*vec2(7.,5.)+2.,vec2(7.,5.));h=9.*pow(a,1.7)+3.2*b;c=clamp(.18+.62*a*a+.12*b,0.,1.);r=fb(uv*6.,vec2(6.));}
 else if(L==9){float t=fract(uv.y*46.),x=uv.x-.5;float d=smoothstep(.0,.10,t)*smoothstep(.72,.60,t);float th=d*smoothstep(.20,.06,abs(x));h=.8*th-1.2*smoothstep(.34,.12,abs(x));c=.34+.30*th;r=.5;}
 else if(L==10){float x=uv.x,n=fb(uv*vec2(8.,5.),vec2(8.,5.)),e=min(x,1.-x);float st=smoothstep(.10,.12,e)*smoothstep(.17,.15,e),t=fract(uv.y*13.);st*=smoothstep(0.,.12,t)*smoothstep(.75,.6,t);float ho=length((vec2(x,fract(uv.y*2.))-.5)*vec2(1.,1.1));float hh=smoothstep(.10,.075,ho),rim=smoothstep(.15,.115,ho)*(1.-hh);vec2 v=vo(uv*vec2(14.,26.),vec2(14.,26.));h=.9*st+.5*n+.2*smoothstep(0.,.2,v.y-v.x)-1.6*hh+.5*rim-1.1*smoothstep(.05,.0,e);c=mix(.35+.20*n+.16*st+.10*smoothstep(.06,0.,e),.05,hh);r=.36+.25*n;}
 else if(L==12){float n=fb(uv*5.,vec2(5.)),m=fb(uv*17.+2.,vec2(17.));vec2 w=vo(uv*22.+.8*m,vec2(22.)),v=vo(uv*40.,vec2(40.));float s1=smoothstep(.90,.99,tn(vec2(uv.x*80.+uv.y*40.,uv.y*8.-uv.x*4.),vec2(40.,4.))),s2=smoothstep(.91,.99,tn(vec2(uv.x*120.-uv.y*40.,uv.x*4.+uv.y*8.)+3.,vec2(40.,4.))),s3=tn(uv*vec2(12.,240.),vec2(12.,240.));float pit=smoothstep(.20,.05,v.x)*smoothstep(.56,.70,m);h=.95*w.x*w.x+.16*s3-.45*(s1+s2)-.9*pit+.5*n;c=.38+.24*(n-.5)+.10*(m-.5)+.05*s3+.13*(s1+s2)-.16*pit+.08*w.x;r=.40+.42*(.55-n)+.12*s3+.16*(s1+s2)+.25*pit;}
 else if(L==13){float x=uv.x,y=uv.y*12.,s=x-.5-.20*sin(y*6.2832);float ln=smoothstep(.055,.02,abs(s));vec2 g=vec2(x-.5,(fract(y*2.)-.5)*.62);float sd=mod(floor(y*2.),2.)*2.-1.;g.x-=-.10*sd;float l=length(g),a=atan(g.y,g.x*sd);float sp=smoothstep(.16,.07,abs(fract(l*8.5-a/6.2832)-.5))*smoothstep(.27,.22,l);float lf=smoothstep(.62,.9,sin(a*5.+l*22.))*smoothstep(.36,.30,l)*smoothstep(.20,.24,l);float bd=smoothstep(.030,.012,abs(abs(x-.5)-.405));float st=step(.42,tn(uv*vec2(26.,460.),vec2(26.,460.)));float e=max(max(ln,sp*.95),max(lf*.8,bd));float dome=1.-pow(abs(x-.5)*2.,6.);h=1.5*e+.25*st*(1.-e)+.8*dome;c=mix(.13+.09*st,.50,e)*(.86+.28*fb(uv*vec2(4.,9.),vec2(4.,9.)));r=mix(.66,.36,e);}
 else if(L==14){float n=fb(uv*4.,vec2(4.)),a=tn(uv*vec2(90.,7.),vec2(90.,7.)),b=tn(uv*vec2(34.,3.)+4.,vec2(34.,3.));vec2 v=vo(uv*vec2(80.,46.),vec2(80.,46.));float po=smoothstep(.17,.05,v.x)*smoothstep(.40,.62,fb(uv*9.+5.,vec2(9.)));vec2 w=vec2(fb(uv*8.,vec2(8.)),fb(uv*8.+3.,vec2(8.)))*.10;vec2 k=vo((uv+w)*vec2(9.,3.),vec2(9.,3.));float cr=smoothstep(.045,.0,k.y-k.x)*smoothstep(.45,.6,tn(uv*6.,vec2(6.)));h=.30*a+.35*b-1.1*po-1.5*cr+.5*n;c=.33+.16*n+.06*a+.09*b-.17*po-.20*cr;r=.42+.22*(1.-n)+.2*po;}
 else if(L==15){float n=fb(uv*6.,vec2(6.)),wv=uv.y*26.+n*2.6;wv=uv.y*26.+2.2*sin(uv.x*6.2832*2.)*.35+1.4*(tn(uv*5.,vec2(5.))-.5);float gl=pow(abs(fract(wv)-.5)*2.,3.);vec2 v=vo(uv*34.,vec2(34.));float bu=smoothstep(.42,.05,v.x)*smoothstep(.35,.7,fb(uv*7.+2.,vec2(7.)));h=1.2*bu+.5*gl+.5*n;c=.24+.26*n+.16*bu-.07*gl;r=.34+.25*n+.1*gl;}
 else if(L==16){float hh=0.,cc=.0;for(int j=-1;j<2;j++){float ry=floor(uv.y*24.)+float(j),ox=mod(ry,2.)*.5;vec2 g=vec2(fract(uv.x*20.+ox)-.5,(uv.y*24.-ry-.5)*.80);float l=length(g*vec2(1.,.9)),d=abs(l-.40);float t=smoothstep(.15,.02,d);float tilt=.65+.35*(mod(ry,2.)>.5?g.x:-g.x)*2.;hh=max(hh,t*tilt);}h=2.2*hh;c=.05+.46*hh;r=.36+.3*(1.-hh);}
 else if(L==17){vec2 q=vec2(uv.x+uv.y,uv.x-uv.y)*9.;vec2 f=abs(fract(q)-.5)*2.;float e=min(1.-f.x,1.-f.y);float pf=sqrt(clamp(e*2.2,0.,1.));vec2 lw=fract(uv*120.);float wv=(1.-2.*abs(lw.x-.5))*(mod(floor(uv.x*120.)+floor(uv.y*120.),2.))+(1.-2.*abs(lw.y-.5))*(1.-mod(floor(uv.x*120.)+floor(uv.y*120.),2.));float sel=step(1.-f.x,1.-f.y),al=mix(q.x,q.y,sel);float sm=smoothstep(.10,.03,e)*smoothstep(.2,.35,abs(fract(al*4.)-.5));h=7.*pf+.25*wv+.8*sm;c=.24+.17*pf+.05*wv+.10*sm+.10*(fb(uv*7.,vec2(7.))-.5);r=.54;}
 else if(L==18){vec2 v=vo(uv*26.,vec2(26.)),w=vo(uv*61.+.4,vec2(61.));float n=fb(uv*8.,vec2(8.));float b=smoothstep(.55,.05,v.x),p=smoothstep(.16,.02,v.x);h=2.*b-2.2*p+.8*smoothstep(.4,.0,w.x)+n;c=.26+.2*n+.2*b-.3*p;r=.62;}
 else {vec2 q=vec2(uv.x*4.,uv.y*36.);float a=abs(fract(q.y+abs(fract(q.x)-.5))-.5)*2.;float g=smoothstep(.0,.14,uv.x)*smoothstep(1.,.86,uv.x);h=1.0*a*g+.7*g;c=.30+.22*a+.05*tn(uv*60.,vec2(60.));r=.40+.25*(1.-a);}
}
void main(){float c,h,r;S(vUv,c,h,r);gl_FragColor=vec4(c,h,r,1.);}`;
const LIBT=`precision highp float;uniform highp sampler2D T;float H(ivec2 p){return texelFetch(T,p&511,0).y;}void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 q=texelFetch(T,p,0);
 vec3 n=normalize(vec3(H(p-ivec2(1,0))-H(p+ivec2(1,0)),H(p-ivec2(0,1))-H(p+ivec2(0,1)),.42));gl_FragColor=vec4(n.xy*.5+.5,clamp(q.x,0.,1.),clamp(q.z,0.,1.));}`;
let DM=null;
/** call as early as there is a renderer: the driver builds them while the islands rise */
export function prepDetail(renderer){if(DM||DET)return DM;const u={T:{value:null}},V='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',o={vertexShader:V,depthTest:false,toneMapped:false,blending:THREE.NoBlending};
  DM={u,L:Array.from({length:NTEX},(_,i)=>new THREE.ShaderMaterial({...o,fragmentShader:LIBN.replace('uniform int L;','\n#define L '+i+'\n')})),n:new THREE.ShaderMaterial({...o,uniforms:u,fragmentShader:LIBT})};kick(renderer,[...DM.L,DM.n]);return DM}
export function bakeDetail(renderer){if(DET)return DET;
  const rt=new THREE.WebGLArrayRenderTarget(512,512,NTEX,{depthBuffer:false}),t=rt.texture;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.colorSpace=THREE.NoColorSpace;
  const D=prepDetail(renderer),raw=new THREE.WebGLRenderTarget(512,512,{type:renderer.extensions?.has?.('EXT_color_buffer_float')===false?THREE.HalfFloatType:THREE.FloatType,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),D.n),sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);q.frustumCulled=false;sc.add(q);D.u.T.value=raw.texture;
  const old=renderer.getRenderTarget();for(let i=0;i<NTEX;i++){q.material=D.L[i];renderer.setRenderTarget(raw);renderer.render(sc,cam);q.material=D.n;t.generateMipmaps=i===NTEX-1;renderer.setRenderTarget(rt,i);renderer.render(sc,cam)}renderer.setRenderTarget(old);for(const m of[...D.L,D.n])m.dispose();raw.dispose();q.geometry.dispose();DM=null;return DET=t}
const PARS=`
varying vec4 vMt,vAX;varying vec2 vDU;varying vec3 vBP;uniform vec3 uPal[NPAL];uniform sampler2DArray uDet;uniform vec4 uFA,uFB,uFC,uE2;uniform vec3 uBC,uEg;uniform vec4 uEm;uniform float uDirt;
#ifndef WET
uniform float uTime;
#endif
vec2 gU;vec3 gEm=vec3(0.);float gA=1.;
vec4 dT,wT;vec3 gB;float gSk=0.,gHr=0.,gCl=0.,gRo=0.,gBump=0.,gEye=0.,eg_=0.,gMe=0.,gGl=0.;${VN_GLSL}
float sq(float x){return x*x;}
float sg2(vec2 p,vec2 a,vec2 b){vec2 d=b-a,q=p-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
// painted face. P: canonical face coordinates in xy, real depth in z; ax: hair and beard follicle density
float ln2(vec2 p,vec2 a,vec2 b,float w){return smoothstep(w,w*.35,sg2(p,a,b));}
void face(vec3 P,vec3 hair,vec4 ax,inout vec3 col,inout float ro,inout float h){float x=abs(P.x),y=P.y,z=P.z,fr=smoothstep(.015,.05,z),age=uFA.y,fem=uFB.w,sun=uFC.y;float n1=af(P*62.),n2=an(P*420.),n3=an(P*150.+9.),n4=af(P*24.+3.);
 float lum=dot(col,vec3(.3,.6,.1)),rk=mix(.40,1.,smoothstep(.03,.24,lum));col=mix(vec3(lum),col,.90);vec3 c0=col;
 col*=mix(vec3(1.),mix(vec3(1.05,1.01,.97),vec3(1.05,.88,.82),n1),rk);col*=.95+.10*n2;col*=mix(1.05,.93,n4);
 // blood under the skin: cheeks, nose, chin; sallow forehead; bruised lids
 float ck=exp(-sq((x-.043)/.019)-sq((y+.030)/.016))*fr,ns=exp(-sq(x/.017)-sq((y+.036)/.014))*smoothstep(.084,.100,z),br_=exp(-sq(x/.010)-sq((y+.010)/.02))*fr,chn=exp(-sq(x/.016)-sq((y+.102)/.010))*fr,fh=exp(-sq(x/.045)-sq((y-.055)/.022))*fr;
 float bl=clamp((.62*ck+.85*ns+.30*chn)*uFB.y+sun*(.55*ns+.45*br_+.35*ck+.30*fh),0.,1.);col*=mix(vec3(1.),vec3(1.05,.86,.82),bl*rk);col*=mix(vec3(1.),vec3(1.03,1.0,.90),fh*.5);
 float so=exp(-sq((x-.030)/.019)-sq((y-.0045)/.0085))*fr;col*=mix(vec3(1.),vec3(.80,.63,.60),so*(.30+.25*age));col*=mix(vec3(1.),vec3(.80,.68,.70),exp(-sq((x-.027)/.013)-sq((y+.0130)/.0042))*fr*(.05+.50*age));
 col*=1.-.10*sun*smoothstep(.45,.75,af(P*vec3(90.,60.,90.)+7.));
 // shaven jaw, then real follicles
 float bL=mix(-.050,-.012,smoothstep(.030,.066,x)),b0=smoothstep(bL+.006,bL-.012,y)*smoothstep(-.008,.014,z)*smoothstep(-.150,-.118,y+(z<.04?-.02:0.));b0=max(b0,exp(-sq(x/.022)-sq((y+.0555)/.0055))*fr*(1.-.6*exp(-sq(x/.0035))));
 float dt=an(P*vec3(1500.,1150.,1500.))*.6+an(P*2500.)*.4,sb=b0*min(uFA.x,.85)*(1.-fem);col=mix(col,col*vec3(.80,.83,.86),sb*.55);col=mix(col,uBC*.6,sb*smoothstep(.55,.74,dt)*.42);
 {float d=ax.y*smoothstep(-.1285,-.1130,y),hs_=an(vec3(P.x*1500.+y*380.,y*620.,z*1500.)),c=smoothstep(1.02-d*.95,1.22-d*.80,hs_*.6+dt*.4+.18);col=mix(col,mix(col*vec3(.50,.55,.62),uBC*.62,.45+.35*d),d*.78);col=mix(col,uBC*(.45+.7*hs_),c*d*mix(.42,.85,smoothstep(.62,.95,d)));h+=d*c*.00010;ro=mix(ro,.72,d*.7);}
 // lips
 float k=x/.0252,q_=max(0.,1.-k*k),ym=-.0690-.0010*k*k+.0007*exp(-sq(x/.0045)),up=ym+.0078*pow(q_,.78)-.0016*exp(-sq(x/.0034)),lo=ym-.0094*pow(q_,.72),in_=step(k,1.)*fr;
 float lip=in_*smoothstep(-.0012,.0009,up-y)*smoothstep(-.0014,.0014,y-lo),uw=n1*.4+.8;vec3 lc=c0*mix(vec3(.80,.50,.52),vec3(.86,.42,.44),fem)*uw;lc=mix(lc,lc*vec3(1.05,.85,.85),step(y,ym));col=mix(col,lc,lip*mix(.62,.85,fem));float cr=an(vec3(P.x*900.,y*120.,3.));h-=lip*(.00026*smoothstep(.45,.8,cr)-.00004);ro=mix(ro,.38+.16*cr,lip*.9);
 col*=1.-.18*exp(-sq((y-up)/.0010))*in_*fem;
 float ml=exp(-sq((y-ym)/.00080))*smoothstep(1.06,.90,k)*fr;col*=mix(vec3(1.),vec3(.26,.13,.12),ml);col*=1.-.12*exp(-sq((x-.0258)/.0026)-sq((y+.0705)/.0026))*fr;
 // nostrils and wing crease
 col*=mix(vec3(1.),vec3(.16,.07,.06),smoothstep(1.15,.45,length((vec3(x,y,z)-vec3(.0066,-.0478,.1000))/vec3(.0032,.0030,.0060)))*smoothstep(-.0512,-.0492,y));col*=1.-.24*exp(-sq((x-.0186)/.0016)-sq((y+.0415)/.0055))*smoothstep(.070,.080,z);
 // brows: painted base under the cards
 {float t=smoothstep(.007,.056,x),yb=mix(.0152,.0174,fem)+(.0072*smoothstep(.008,.036,x)-.0078*smoothstep(.036,.057,x))*(uFC.z!=0.?abs(uFC.z):mix(.72,1.,fem))+.0018*fem,th=mix(.0044,.0015,t*t)*uFA.w,bd=abs(y-yb)/th,s=an(vec3((x-(y-yb)*mix(-1.2,1.1,t))*1500.,(y-yb)*260.,sign(P.x)*3.)),b=smoothstep(1.35,.35,bd+(s-.5)*.9)*smoothstep(.0060,.0125,x)*smoothstep(.0580,.0470,x)*fr;if(uFC.z<0.&&P.x<0.)b*=smoothstep(.0012,.0022,abs(x-.0395));col=mix(col,hair*(.30+.4*s),b*.72);ro=mix(ro,.65,b);}
 // age: forehead, frown, crow's feet, folds
 float wv=y+.0018*sin(x*85.+1.)+.0045*(an(vec3(P.x*45.,1.,2.))-.5),bk=smoothstep(.25,.6,an(vec3(P.x*130.,floor(wv*95.),4.)));float fl=(exp(-sq((wv-.0405)/.00085))+.9*exp(-sq((wv-.0510)/.0009))+.65*exp(-sq((wv-.0615)/.00085)))*smoothstep(.050,.022,x)*fr*bk;
 float gl=exp(-sq((x-.0058-(y-.018)*.10+.0009*sign(P.x))/.0008))*smoothstep(.008,.014,y)*smoothstep(.033,.023,y)*fr;vec2 q=vec2(x-.0462,y-.0002);float an_=atan(q.y,q.x),cf=pow(max(0.,cos(an_*8.+.6)),9.)*smoothstep(.001,.005,q.x)*smoothstep(.017,.006,length(q))*step(abs(an_),1.05);
 float nl=exp(-sq(sg2(vec2(x,y),vec2(.0195,-.0420),vec2(.0320,-.0690))/.0011))*fr,bag=exp(-sq(sg2(vec2(x,y),vec2(.0195,-.0128),vec2(.0375,-.0158))/.0009))*fr;
 float aw=smoothstep(.18,.95,age)*age;float ln=aw*(fl*.95+gl*.9)+age*(cf*.7*smoothstep(.1,.6,age)+bag*.6)+nl*(.04+.50*age);h-=.00042*ln;col*=mix(vec3(1.),vec3(.76,.68,.66),clamp(ln,0.,1.)*.8);col*=1.+.05*sun*cf;
 col*=1.-.20*smoothstep(.64,.80,an(P*300.+3.))*uFB.x*fr*rk*smoothstep(.050,.015,abs(y+.012));
 // fold of the upper lid, wing of the nose, rim of the lips: finer than the mesh can carry
 {float ex=x-.0312,cy=.0079+.0013*fem-21.7*ex*ex,w=smoothstep(.0170,.0120,abs(ex))*fr,g=exp(-sq((y-cy)/.00075))*w;h-=g*.00055;col*=1.-g*vec3(.34,.42,.42);col*=1.-.16*w*smoothstep(cy+.0002,cy-.0020,y)*smoothstep(.0,.003,y);
  float al=exp(-sq((length(vec2((x-.0095)*.92,(y+.0415)*1.05))-.0092)/.0010))*smoothstep(.0120,.0155,x)*smoothstep(.066,.076,z)*smoothstep(-.0520,-.0470,y);h-=al*.0005;col*=1.-al*vec3(.13,.19,.19);
  float vb=exp(-sq((y-up-.0005)/.0009))*in_;h+=vb*.00018;}
 // moles
 {float m=smoothstep(.0011,.0006,length(vec2(P.x-.0395,y+.0415)))*fr*step(.55,fract(uFB.y*37.));col*=mix(vec3(1.),vec3(.38,.27,.25),m);h+=m*.0003;}
 // scars
 int sc=int(uFA.z+.5);if(sc>0){vec2 p=vec2(P.x,y),w=p+vec2(.0007*sin(y*310.),.0005*sin(P.x*420.));float s=0.;
  if(sc==1){s=ln2(w,vec2(.0300,.036),vec2(.0345,.0105),.0021)+ln2(w,vec2(.0375,-.0125),vec2(.0435,-.038),.0024);}
  else if(sc==2)s=ln2(w,vec2(-.056,-.020),vec2(-.024,-.052),.0022);
  else if(sc==3)s=ln2(w,vec2(-.0105,-.0530),vec2(-.0150,-.0900),.0019);
  else if(sc==4)s=ln2(w,vec2(-.0190,-.0140),vec2(.0230,-.0185),.0019);
  else if(sc==5)s=max(ln2(w,vec2(.028,-.026),vec2(.053,-.050),.0020),ln2(w,vec2(.050,-.022),vec2(.032,-.054),.0020));
  else if(sc==6){float d=length((p-vec2(-.052,-.036))/vec2(.020,.032))+(n1-.5)*.7;float m=smoothstep(1.05,.75,d)*fr,t=an(P*vec3(260.,150.,260.))-.5;col=mix(col,c0*mix(vec3(1.22,.78,.72),vec3(.92,.62,.58),n3),m*.75);h+=m*t*.0011;ro=mix(ro,.36,m*.8);}
  else if(sc==7)s=ln2(w,vec2(-.0560,.0340),vec2(-.0600,-.0100),.0021)+ln2(w,vec2(-.0600,-.0100),vec2(-.0400,-.0780),.0026);
  s=clamp(s,0.,1.)*fr;col=mix(col,c0*vec3(1.14,.86,.82)+vec3(.050,.026,.026)*rk,s*.80);h+=s*.00008-smoothstep(.45,1.,s)*.00020;ro=mix(ro,.36,s*.6);}
 // ink and paint
 int tt=int(uFC.x+.5);if(tt>0){vec2 p=vec2(P.x,y);float i=0.,ed=.0006;vec3 ink=vec3(.012,.020,.026);
  if(tt==1){vec2 c=p-vec2(-.0475,-.0245);float r=length(c),a=atan(c.y,c.x);i=smoothstep(ed,-ed,r-mix(.0022,.0082,pow(abs(cos(a*2.)),6.))-.0022*pow(abs(sin(a*2.)),9.))+smoothstep(.0011,.0004,abs(r-.0098));}
  else if(tt==2){i=smoothstep(.0012,.0006,abs(x-.0042))*step(-.1100,y)*step(y,-.0835);i+=smoothstep(.0012,.0006,abs(x-.0098))*step(-.1060,y)*step(y,-.0880)+smoothstep(.0016,.0011,length(vec2(x,y+.0815)));}
  else if(tt==3){for(int j=0;j<3;j++)i+=smoothstep(.0017,.0011,length(p-vec2(.0300+.0062*float(j),-.0215-.0010*float(j))));i+=ln2(p,vec2(.0480,-.0120),vec2(.0640,-.0060),.0013)+ln2(p,vec2(.0480,-.0155),vec2(.0640,-.0110),.0013);}
  else if(tt==4){i=smoothstep(.0165,.0130,abs(y+.0005)+.006*(n1-.5)+.003*(n3-.5))*smoothstep(.074,.062,x)*(.72+.35*n3);ink=vec3(.018,.015,.014);}
  else if(tt==5){for(int j=0;j<3;j++){float o=float(j)*.0105;i+=ln2(p+.0012*(n3-.5),vec2(.0250,-.0180-o),vec2(.0600,-.0120-o*.8),.0040)*smoothstep(.22,.5,n3+.25);}ink=vec3(.30,.018,.012);}
  else if(tt==6){float a=atan(P.x,z+.016)*.060,o=.0030*sin(a*420.),yy=y+.148;i=smoothstep(.0014,.0008,abs(yy-o))+smoothstep(.0014,.0008,abs(yy+o));i+=smoothstep(.0009,.0004,abs(abs(yy)-.0062));fr=1.;}
  else if(tt==7){float t=clamp((y+.060)/.095,0.,1.),cx=-.0555-.0052*sin(y*165.);i=smoothstep(.0008+.0021*t,.0002+.0014*t,abs(P.x-cx))*step(-.060,y)*step(y,.035);i*=.55+.45*step(.35,fract(y*340.));i+=smoothstep(.0038,.0030,length((p-vec2(-.0535,.0375))*vec2(1.,.75)));}
  i=clamp(i,0.,1.)*fr;col=mix(col,mix(ink,c0*ink*9.,.35),i*(tt==4||tt==5?.86:.74)*(.80+.25*n2));if(tt==4||tt==5)ro=mix(ro,.75,i);}
 // scalp
 {float d=ax.x,s=an(P*vec3(1900.,1750.,1900.))*.60+an(vec3(P.x*900.,y*1300.,z*420.))*.40,c=smoothstep(1.-d,1.32-d*.85,s+.10);col=mix(col,mix(col*vec3(.46,.50,.56),hair*.8,.62),d*.80);col=mix(col,hair*(.35+.6*s),c*min(1.,d*1.5)*.60);ro=mix(ro,.74,d);h+=c*d*.00008;}
 // oil and pores
 float oil=clamp(ns+.8*br_+fh*.75+.45*ck+.5*chn,0.,1.)*(1.-.8*max(ax.x,ax.y));ro*=mix(1.12,.80,oil)*mix(1.16,1.,rk);h-=.00006*smoothstep(.60,.80,an(P*1050.))*clamp(ns*1.3+ck*.9+.25,0.,1.)*fr*(1.-lip);}
void eye(vec2 q,vec2 of_,float side,inout vec3 col,inout float ro){q*=.90;float r0=length(q);vec2 p=q-of_*smoothstep(.55,.30,r0);float r=length(p);vec2 d=p/max(r,1e-4);float ir=smoothstep(.500,.456,r0),pu=smoothstep(.172,.146,r);vec3 ic=uE2.a>.5&&side<0.?uE2.rgb:uPal[15];
 float f1=an(vec3(d*8.,r*3.+1.)),f2=an(vec3(d*22.,r*7.+4.)),f3=an(vec3(d*46.,r*5.));float fb=f1*.35+f2*.40+f3*.25,co=exp(-sq((r-.225-.03*f1)/.035));
 vec3 sc=vec3(.50,.455,.415)*(1.-.35*smoothstep(.55,1.,r0));float vn=smoothstep(.80,.93,1.-abs(an(vec3(q*6.,2.))*2.-1.))*smoothstep(.50,.95,r0);sc=mix(sc,vec3(.46,.17,.14),vn*.34);sc=mix(sc,vec3(.50,.27,.22),smoothstep(.72,1.,r0)*.35);
 vec3 I=ic*(.40+1.55*fb*fb*2.);I=mix(I,I*vec3(1.55,1.12,.66)+ic.r*.12,co*.55);I*=1.-.45*smoothstep(.55,.80,f1)*smoothstep(.26,.34,r)*(1.-smoothstep(.36,.42,r));I*=mix(1.,.10,smoothstep(.355,.478,r));I*=.62+1.15*smoothstep(.10,-.42,p.y+.25*p.x);I=mix(I,vec3(.0025),pu);
 col=mix(sc,I,ir);col*=mix(vec3(.30,.24,.23),vec3(1.),smoothstep(.46,.05,q.y+.20*q.x*q.x));col*=mix(1.,.72,smoothstep(-.22,-.42,q.y));{vec2 g=q-of_*.35-vec2(-.145,.150);float k=smoothstep(.088,.052,length(g*vec2(1.,1.15)))+.35*smoothstep(.055,.025,length(q-of_*.35-vec2(.17,-.17)));col=mix(col,vec3(1.5),min(1.,k));gEm+=vec3(2.6,2.5,2.3)*min(1.,k)*uFB.z;}ro=.06;}
`;
/** arm axis in bind space, filled in once the rig is loaded; shared by every character */
export const RIG={a:{value:new THREE.Vector3(.185,1.44,.03)},b:{value:new THREE.Vector3(.30,.93,.05)}};
const BVP=`uniform vec4 uBd,uEx,uFm;uniform vec3 uAr0,uAr1;float gz_(float x,float s){x/=s;return exp(-x*x);}
void build_(inout vec3 p,vec4 si,vec4 sw){vec3 q_=p-vec3(HOV);
 if(q_.y<.03&&q_.y>-.165&&q_.z>-.02){float x_=abs(q_.x),b_=1.-smoothstep(.10,.13,x_),jw_=smoothstep(-.015,-.075,q_.y)*smoothstep(-.160,-.122,q_.y)*smoothstep(-.015,.035,q_.z)*b_,ns_=gz_(q_.y+.034,.020)*gz_(x_,.017)*smoothstep(.078,.100,q_.z);p.x*=1.+uFm.x*jw_+uFm.z*ns_;p.y+=uFm.y*smoothstep(-.060,-.118,q_.y)*smoothstep(-.162,-.126,q_.y)*smoothstep(-.01,.04,q_.z)*b_;p.z+=uFm.w*ns_;}
 if(uBd.x==0.&&uBd.y==0.&&uBd.z==0.&&uBd.w==0.)return;float wa=0.,wh=0.;for(int i=0;i<4;i++){float k=si[i];if((k>5.5&&k<7.5)||(k>9.5&&k<11.5))wa+=sw[i];if((k>7.5&&k<8.5)||(k>11.5&&k<12.5))wh+=sw[i];}
 float x=abs(p.x),y=p.y,s=p.x<0.?-1.:1.,f=uBd.w;float arm=clamp(wa+wh,0.,1.),bd=1.-arm;
 if(arm>0.){vec3 d=uAr1-uAr0,q=vec3(x,y,p.z)-uAr0;float t=clamp(dot(q,d)/dot(d,d),0.,1.);vec3 c=uAr0+d*t;float k=1.+(uBd.y-.12*f)*wa;vec3 n=c+(vec3(x,y,p.z)-c)*k;p=mix(p,vec3(n.x*s,n.y,n.z),wa);}
 float sh=smoothstep(.07,.18,x)*smoothstep(.62,1.25,y)*(1.-smoothstep(1.50,1.56,y))*(1.-wh);p.x+=s*sh*(uBd.x*.16-.013*f);
 float pr=smoothstep(.78,.98,y)*(1.-smoothstep(1.40,1.52,y))*bd;p.x*=1.+uBd.x*pr*(1.-.35*smoothstep(1.25,1.42,y));p.z=.045+(p.z-.045)*(1.+uBd.x*1.1*pr);
 p.z+=uBd.z*gz_(y-1.075,.13)*smoothstep(.02,.13,p.z)*bd;p.x*=1.+uBd.z*.9*gz_(y-1.06,.14)*bd;
 float nk=smoothstep(1.45,1.49,y)*(1.-smoothstep(1.525,1.560,y))*bd;float nz=.085;p.x*=1.+(uBd.x*.75-.11*f)*nk;p.z=nz+(p.z-nz)*(1.+(uBd.x*.75-.11*f)*nk);
 if(f>0.){p.x*=1.-f*bd*(.135*gz_(y-1.11,.085)+.04*gz_(y-1.35,.08));p.x*=1.+f*bd*.050*gz_(y-.90,.09);if(p.z>.05){p.z-=f*bd*.020*gz_(y-1.10,.08);p.z+=f*bd*.030*gz_(y-1.285,.050)*gz_(x-.072,.050);}}
 if(y<.90){float w=smoothstep(.90,.72,y)*bd;p.x=s*(.098+(abs(p.x)-.098)*(1.+(uBd.y*.8+.0*f)*w));p.z=.035+(p.z-.035)*(1.+(uBd.y*.8-.04*f)*w*smoothstep(.10,.22,y));}}
void express_(inout vec3 p,float sl){if(sl>1.5)return;vec3 q=p-vec3(HOV);if(q.z<.035||abs(q.y)>.11)return;float x=abs(q.x),s=q.x<0.?-1.:1.,fr=smoothstep(.035,.065,q.z);
 float b=gz_(q.y-.0225,.014)*fr*smoothstep(.062,.045,x),c=gz_(x-.0265,.013)*gz_(q.y+.069,.013)*fr;p.y+=b*(uEx.x*.0042*(.6+.4*gz_(x-.034,.02))-uEx.y*.0034*gz_(x-.013,.016));p.x-=s*b*uEx.y*.0022*gz_(x-.013,.014);p.z+=b*uEx.y*.0008;
 p.x+=s*c*uEx.z*.0042;p.y+=c*uEx.z*.0040;p.z-=c*uEx.z*.0024;float k=gz_(x-.040,.015)*gz_(q.y+.027,.014)*fr;p.y+=k*(uEx.z*.0022+uEx.w*.0016);p.z+=k*(uEx.z*.0016+uEx.w*.0010);p.y+=uEx.w*.0011*gz_(x-.031,.012)*gz_(q.y+.0085,.004)*fr;}
`.replaceAll('HOV',HO.join(','));
/** shadow caster that follows the same body build */
export function buildDepth(u){const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uBd:u.uBd,uEx:u.uEx,uFm:u.uFm||{value:new THREE.Vector4()},uAr0:RIG.a,uAr1:RIG.b});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+BVP).replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_SKINNING\nbuild_(transformed,skinIndex,skinWeight);\n#endif')};m.customProgramCacheKey=()=>'humanD';return m}
export function charMaterial(pal,fa,fb,{wet=false,dirt=.5,wear=false}={}){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1,metalness:1,alphaToCoverage:true}),h_=Math.abs(fa.y*13.71+fb.x*7.13+fb.y*91.77+fb.z*17.31+fa.w*3.3)%1,h2=(h_*37.7)%1,u={uEg:{value:new THREE.Vector3(...(wet?[.12,1.5,.95]:[0,0,0]))},uEm:{value:new THREE.Vector4()},uFC:{value:new THREE.Vector4(h2>.93&&!wet?1+Math.floor(h_*7):0,.15+.6*h2,0,fa.y>.62?.8*(fa.y-.4):0)},uE2:{value:new THREE.Vector4(0,0,0,0)},uBC:{value:pal[1].clone().multiplyScalar(.92)},uBd:{value:new THREE.Vector4((h_-.45)*.05,(h2-.5)*.09,h_>.80?(h_-.8)*.16:0,0)},uEx:{value:new THREE.Vector4()},uFm:{value:new THREE.Vector4(((h_*57.3)%1-.5)*.13,((h_*131.7)%1-.5)*.0085,((h_*211.9)%1-.5)*.24,((h_*307.1)%1-.42)*.0045)},uAr0:RIG.a,uAr1:RIG.b,uPal:{value:pal},uDet:{value:DET},uFA:{value:fa},uFB:{value:fb},uDirt:{value:dirt},uTime:TG.uTime};m.userData.pal=u.uPal;m.userData.u=u;
  const lp=THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',`float nl_=dot(geometryNormal,directLight.direction);
	vec3 wrp=pow(vec3(saturate((nl_+.22)/1.22)),vec3(1.05,1.45,1.6));vec3 irradiance=mix(vec3(dotNL),mix(vec3(dotNL),wrp,.62),gSk)*directLight.color;vec3 spI_=dotNL*directLight.color;
	if(gCl>0.){float f_=pow(1.-saturate(dot(geometryNormal,geometryViewDir)),3.);reflectedLight.directDiffuse+=saturate(nl_+.12)*directLight.color*(material.diffuseColor*.55+.010)*f_*gCl;}
	if(gHr>0.){vec3 H_=normalize(directLight.direction+geometryViewDir);float th=dot(gB,H_),sn=sqrt(max(0.,1.-th*th)),t2=dot(normalize(gB+geometryNormal*.22),H_),s2=sqrt(max(0.,1.-t2*t2));reflectedLight.directSpecular+=saturate(nl_*.7+.3)*step(-.2,nl_)*directLight.color*gHr*(vec3(.040)*pow(sn,90.)+material.diffuseColor*.75*pow(s2,28.));}`).replace('reflectedLight.directSpecular += irradiance * specularBRDF','reflectedLight.directSpecular += spI_ * specularBRDF');
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aM,aX;varying vec4 vMt,vAX;varying vec2 vDU;varying vec3 vBP;\n'+BVP).replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_SKINNING\nbuild_(transformed,skinIndex,skinWeight);\n#endif\nexpress_(transformed,aM.y);\nvMt=vec4(aM.xy,aM.zw*.005);vAX=aX;vDU=uv;vBP=position;');
    s.fragmentShader=`#define NPAL ${wear?80:16}\n`+(wet?'#define WET\nuniform float uTime;\n':'')+(wear?'#define WEAR\n':'')+s.fragmentShader.replace('#include <common>','#include <common>\n'+PARS).replace('#include <lights_physical_pars_fragment>',lp)
     .replace('#include <color_fragment>',`{diffuseColor.rgb*=vColor.rgb*2.;}
{int la=int(vMt.x+.5),sl=int(vMt.y+.5);vec3 P=vBP-vec3(${HO.join(',')});bool fc_=sl==0&&vAX.w>.5,nh_=la==4&&vAX.x>.5;gU=fc_?vec2(atan(P.x,P.z+.02)*.08,P.y)*14.:nh_?vDU*vec2(9.,.8):vDU;dT=texture(uDet,vec3(gU,float(la>13?la-2:la>11?5:la)));wT=texture(uDet,vec3(gU*.42,8.));gRo=vMt.z;gMe=vMt.w;
 float gn=wT.a,nd=texture(uDet,vec3(vBP.xy*1.3+vBP.zx*.9,8.)).a;
 #ifdef WET
 float n_=af(vBP*13.),nf_=af(vBP*vec3(34.,15.,34.)+4.);if((sl>1&&sl<5)||sl==10||sl==11||sl==7){float hem_=max(smoothstep(.72,.46,vBP.y),smoothstep(.30,.42,abs(vBP.x))*.8);if(nf_>.80-.30*hem_)discard;}
 #endif
 vec3 base=(sl==15&&la!=12?vec3(.0045,.0038,.0033):uPal[sl])*(la==13?1.:dT.b*2.);
 if(nh_){float ao=vAX.y,t=vAX.z,e=abs(vAX.w),kk_=vAX.x<.85?1.55:1.,fw=fwidth(vDU.x)*kk_;vec3 hc=sl==15?base:vAX.x<.85?uBC:uPal[1];
  float s1=mix(.5,an(vec3(vDU.x*1500.*kk_,vDU.y*8.,1.)),1.-smoothstep(.30,1.1,fw*1500.)),s2=mix(.5,an(vec3(vDU.x*430.*kk_+.5*sin(vDU.y*55.),vDU.y*13.,5.)),1.-smoothstep(.35,1.3,fw*430.)),n=sl==15?s1*.85+.12:s1*.56+s2*.44;
  float th=max(max(smoothstep(.40,1.04,t),smoothstep(.24,.02,t)*.86*(vAX.x>.95||(vAX.x>.66&&vAX.x<.8)?1.:0.)),smoothstep(.30,1.02,e));gA=clamp((n-(th*1.20-.36))*5.5+.5,0.,1.);if(gA<.14)discard;
  float sk=uFC.w>0.&&sl!=15?uFC.w*smoothstep(.64,.74,an(vec3(vBP.x*62.,vBP.y*5.,vBP.z*20.))*.7+.3*s2+.10*uFC.w):0.;hc=mix(hc,vec3(.36,.35,.33),clamp(sk,0.,1.));
  base=hc*(.56+.50*s1+.38*s2)*mix(.34,1.12,ao)*mix(.80,1.12,min(1.,t*1.2));gHr=sl==15?0.:(.22+1.1*s1*s2*2.)*mix(.10,1.,ao*ao);gRo=.78;}
 if(la==4&&!nh_){float s=dT.b*2.2,tp=vAX.z,ac=abs(vAX.w);float st=an(vec3(vDU.x*560.,vDU.y*2.5,1.));if(tp>0.&&(st<smoothstep(.25,1.,tp)*.80||ac>.55+.45*st))discard;gHr=sl==15?0.:1.;base*=mix(.70,1.30,tp)*(.75+.6*st);}
 if(la==1||la==2||la==6||la==7){gCl=la==2||la==7?.55:1.;float w=vAX.x;base*=mix(1.,.50+.95*wT.b,w*.75);}
 if(la==4)gHr*=1.-.85*max(base.r,base.g);
 if(sl==0){gSk=1.;gCl=.16;}
 diffuseColor.rgb*=base;
 #ifdef WEAR
 if(la==19){gCl=.7;}
 if(la==13)gGl=max(0.,vAX.w);
 if(sl>15&&(la>=14||la==5)){float n1=af(vBP*vec3(19.,15.,19.)),n2=af(vBP*61.+5.),e=max(0.,vAX.y),pt=abs(vAX.z);
  if(vMt.w>.5){float w=smoothstep(.42,.80,e*.95+(n2-.5)*.55+(dT.b-.4)*.9);diffuseColor.rgb=mix(diffuseColor.rgb,max(diffuseColor.rgb*1.7,vec3(.40,.385,.36)*mix(vec3(1.),base/max(.02,max(base.r,max(base.g,base.b))),.75)),w*.85);gRo=mix(gRo,.30,w*.7);
   float gm=smoothstep(.45,.72,n1)*.35;diffuseColor.rgb*=1.-gm*.45;gRo+=gm*.35;
   if(pt>0.){float p=smoothstep(.62,.40,n1*.62+n2*.38+(.5-pt)*.62)*(1.-w*.75),q=smoothstep(.40,.62,n2);vec3 pc=vAX.z>0.?mix(vec3(.055,.17,.135),vec3(.19,.36,.29),q):mix(vec3(.10,.035,.013),vec3(.26,.10,.035),q);p*=.92;diffuseColor.rgb=mix(diffuseColor.rgb,pc*(.55+1.1*dT.b),p);gMe*=1.-.93*p;gRo=mix(gRo,.80,p);}}
  else {float w=smoothstep(.45,.85,e+(n2-.5)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.55+.02,w*.6);if(pt>0.){float p=smoothstep(.66,.38,n1*.7+n2*.3+(.5-pt)*.6);vec3 pc=vAX.z>0.?vec3(.06,.105,.05):vec3(.075,.05,.03);diffuseColor.rgb=mix(diffuseColor.rgb,pc*(.6+dT.b),p*.8);gRo=mix(gRo,vAX.z>0.?.35:.85,p*.7);}}}
 #endif
 diffuseColor.a=gA;
 if(fc_)face(vec3(vDU,P.z),uPal[1],vAX,diffuseColor.rgb,gRo,gBump);
 else if(sl==0){diffuseColor.rgb*=mix(vec3(1.03,1.,.98),vec3(1.03,.86,.80),af(vBP*60.));}
 if(la==12){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition),N_=normalize(cross(q0,q1));vec2 s0=dFdx(vDU),s1=dFdy(vDU);float dt_=dot(cross(q0,q1),N_);vec3 gu=(cross(q1,N_)*s0.x+cross(N_,q0)*s1.x)/max(dt_,1e-12),gv=(cross(q1,N_)*s0.y+cross(N_,q0)*s1.y)/max(dt_,1e-12),V_=normalize(vViewPosition);V_-=N_*dot(V_,N_);vec2 of_=-vec2(dot(V_,gu),dot(V_,gv))*.0016;of_*=min(1.,.16/max(length(of_),1e-5));eye(vDU,of_,vAX.z,diffuseColor.rgb,gRo);gEye=1.;if(uEg.r+uEg.g+uEg.b>0.)diffuseColor.rgb*=.12;}
 // burned: skin like cooled lava, cloth that still smoulders
 if(uEm.x+uEm.y>0.&&la!=12&&la!=4){float a1=af(vBP*9.5),a2=af(vBP*21.+3.),pl=.65+.35*sin(uTime*2.1+a1*22.);if(sl==0){float cr=max(smoothstep(.034,.005,abs(a1-.5)),.8*smoothstep(.040,.006,abs(a2-.5))*smoothstep(.44,.56,a1));cr*=smoothstep(.36,.56,af(vBP*4.+7.));diffuseColor.rgb*=mix(.55,1.15,a2);gRo=mix(gRo,.80,.6);gEm+=mix(vec3(1.6,.16,.01),vec3(3.4,1.15,.16),cr*cr)*cr*uEm.x*pl;}
  else if(sl!=16){float b1=smoothstep(.70,.76,a1*.62+a2*.38),rim=b1*smoothstep(.80,.74,a1*.62+a2*.38);diffuseColor.rgb*=mix(1.,.22,smoothstep(.52,.74,a1*.62+a2*.38)*uEm.y);gEm+=vec3(2.6,.55,.05)*rim*uEm.y*pl;}}
 // use: rubbed edges, mud climbing from the hem, tide marks
 if(la!=12&&sl!=0&&la!=4){float w=vAX.y*smoothstep(.30,.62,nd+dT.b*.3);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.7+.030,w*.75*(1.-vMt.w));gRo=mix(gRo,min(1.,gRo*1.25),w);
  float md=smoothstep(.62,-.05,vBP.y+(nd-.5)*.75)*uDirt*(1.-.6*vMt.w);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.135,.100,.066)*(.6+.8*nd),md*.72);gRo=mix(gRo,.95,md);}
 #ifdef WET
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.05,.022),smoothstep(.52,.70,n_)*.75);diffuseColor.rgb*=.62+.5*nf_;
 #ifdef WEAR
 gRo*=mix(sl==0?.55:.74,1.,smoothstep(.45,.62,n_));
 #else
 gRo*=mix(.42,.95,smoothstep(.45,.62,n_));
 #endif
 #endif
}`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=gEye>.5?.07:clamp(gRo*(.6+.8*dT.a),.08,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=gMe;')
     .replace('#include <normal_fragment_maps>',`{vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(gU),s1=dFdy(gU);vec3 a1=cross(q1,normal),a0=cross(normal,q0);vec3 T=a1*s0.x+a0*s1.x,B=a1*s0.y+a0*s1.y;float dd=max(dot(T,T),dot(B,B)),sc=dd<1e-18?0.:inversesqrt(dd);T*=sc;B*=sc;gB=normalize(B+1e-6);vec2 nn=dT.rg*2.-1.;float la=vMt.x;
      float ns=la<.5?(vAX.w>.5?.30:.20):la<2.5?.42:la<3.5?.75:la<4.5?.55:la>13.5?(la<14.5?.50:la<15.5?1.:la<16.5?.65:la<17.5?.85:la<18.5?1.1:la<19.5?.95:1.):la>11.5?0.:.8;vec3 g=T*nn.x+B*nn.y;if(la>.5&&la<3.5||la>5.5&&la<7.5)g=g*ns+(T*(wT.r*2.-1.)+B*(wT.g*2.-1.))*vAX.x*1.15;else g*=ns;normal=normalize(normal+g);
      if(gBump!=0.){vec2 dH=vec2(dFdx(gBump),dFdy(gBump));vec3 r1=cross(q1,normal),r2=cross(normal,q0);float dt=dot(q0,r1)*faceDirection;normal=normalize(abs(dt)*normal-sign(dt)*(dH.x*r1+dH.y*r2)*.8);}}
      if(gCl>0.){float fz=pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),3.);diffuseColor.rgb*=1.+.55*fz*gCl;}`)
     .replace('#include <opaque_fragment>',`if(uFB.z>0.){/* the face lies in the shade of a hood: dark at the brow and towards the ears, lighter at the chin */float s_=vMt.y,l_=vMt.x;vec3 q_=vBP-vec3(${HO.join(',')});if((s_<1.5||s_>13.5&&s_<15.5||s_>71.5)&&q_.y>-.175){float up=smoothstep(-.112,-.020,q_.y),in_=smoothstep(.030,.082,q_.z);float k_=mix(.70,.25,up)*mix(.22,1.,in_);if(l_>11.5&&l_<12.5)k_=max(k_,.50);outgoingLight*=mix(1.,k_,uFB.z*smoothstep(-.175,-.135,q_.y));}}
#include <opaque_fragment>`)
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>'+'\ntotalEmissiveRadiance+=uEg*gEye*(1.+.25*sin(uTime*3.))+gEm;'+(wear?'\ntotalEmissiveRadiance+=diffuseColor.rgb*gGl*1.6*(.82+.18*sin(uTime*1.7+vBP.y*11.));':''))};
  m.customProgramCacheKey=()=>(wet?'human3w':'human3')+(wear?'W':'');return m}
