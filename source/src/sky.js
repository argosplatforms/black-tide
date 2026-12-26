import * as THREE from 'three';
import { G, clamp, lerp, sat, smooth } from './util.js';

/* ---------- shared sky uniforms + cheap gradient (used by the dome, ocean, fog) ---------- */
const C=(r,g,b)=>new THREE.Color().setRGB(r,g,b,THREE.LinearSRGBColorSpace);
export const skyUniforms={
  uSkyZen:{value:C(.07,.22,.62)},uSkyMid:{value:C(.2,.46,.9)},uSkyHor:{value:C(.62,.82,1)},uSkyGlow:{value:C(.8,.95,1.05)},
  uSkyMie:{value:C(.3,.28,.2)},uSkySun:{value:new THREE.Vector3(0,1,0)},uSkyAmb:{value:C(.4,.5,.6)},
  uCloudA:{value:null},uCloudB:{value:null},uCloudF:{value:0},uCloudSun:{value:C(3,3,3)},uCloudAmb:{value:C(.5,.6,.7)},uCloudHaze:{value:.75},uCloudLow:{value:null},
  uFogRho:{value:.0008},uFlash:{value:0},uFlashDir:{value:new THREE.Vector3(1,.2,0)},
  uSunDir:G.uSunDir,uSunCol:G.uSunCol,uNight:G.uNight,uStorm:G.uStorm,uTime:G.uTime};
export const skyColorGLSL=/*glsl*/`
uniform vec3 uSkyZen,uSkyMid,uSkyHor,uSkyGlow,uSkyMie,uSkySun,uSkyAmb,uCloudSun,uCloudAmb,uFlashDir;uniform float uFogRho,uFlash,uCloudHaze,uCloudF;
uniform sampler2D uCloudA,uCloudB,uCloudLow;
vec3 skyCol(vec3 d){
  float y=max(d.y,0.);
  float az=dot(d.xz,uSkySun.xz)/(length(d.xz)*length(uSkySun.xz)+1e-4)*.5+.5;az*=az;az*=mix(az,1.,.25);
  vec3 c=mix(uSkyZen,uSkyMid,exp(-y*2.7));
  c=mix(c,mix(uSkyHor,uSkyGlow,az),exp(-y*mix(8.5,5.5,az)));
  float m=max(dot(d,uSkySun),0.),m2=m*m,m8=m2*m2*m2*m2;
  c+=uSkyMie*(.28*m2*m2+.55*m8*m8*m8+1.6*pow(m,220.));
  return c;}
vec2 cloudUV(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,sqrt(clamp(d.y,0.,1.)));}
vec3 cloudMix(vec3 sky,vec4 c,vec3 d){
  float m=max(dot(d,uSunDir),0.),m4=m*m;m4*=m4;
  float edge=1.-c.a;
  vec3 l=uCloudSun*c.r*(.72+.5*m4+2.6*m4*m4*m4*(edge*.9+.1))+uCloudAmb*c.g;
  l+=c.a*uFlash*vec3(.8,.85,1.1)*(.25+1.6*pow(max(dot(d,uFlashDir),0.),10.))*(.4+c.g);
  float hz=exp(-max(d.y,0.)*17.)*uCloudHaze;
  l=mix(l,sky*c.a,hz);
  return sky*(1.-c.a)+l;}
/* gradient + soft clouds: one cheap tap */
vec3 skyRefl(vec3 d){return cloudMix(skyCol(d),textureLod(uCloudLow,cloudUV(d),0.),d);}
`;
/* CPU twin of skyCol */
export function skyColJS(d,out){const u=skyUniforms,s=u.uSkySun.value,y=Math.max(d.y,0);
  let az=(d.x*s.x+d.z*s.z)/(Math.hypot(d.x,d.z)*Math.hypot(s.x,s.z)+1e-4)*.5+.5;az*=az;az*=lerp(az,1,.25);
  const a=Math.exp(-y*2.7),b=Math.exp(-y*lerp(8.5,5.5,az)),m=Math.max(d.dot(s),0),mie=.28*m**4+.55*m**24+1.6*m**220;
  for(const k of ['r','g','b']){let c=lerp(u.uSkyZen.value[k],u.uSkyMid.value[k],a);c=lerp(c,lerp(u.uSkyHor.value[k],u.uSkyGlow.value[k],az),b);out[k]=c+u.uSkyMie.value[k]*mie}return out}

/* palettes: key = sun elevation (sin) ; linear HDR */
const P=[ // e, zenith, mid, horizon, sun-side horizon, mie, light col*int, ambient(hemi sky)
 [-.30,[.0075,.0155,.043],[.014,.029,.070],[.036,.062,.112],[.036,.062,.112],[0,0,0],[0,0,0],[.10,.16,.30]],
 [-.14,[.013,.026,.085],[.050,.058,.145],[.115,.100,.190],[.42,.16,.12],[.10,.03,.01],[0,0,0],[.15,.18,.33]],
 [-.03,[.045,.092,.26],[.20,.165,.31],[.44,.27,.34],[1.55,.55,.15],[.9,.30,.06],[.25,.07,.02],[.34,.30,.44]],
 [.05,[.070,.155,.40],[.31,.27,.40],[.62,.43,.44],[2.0,.84,.24],[1.25,.52,.13],[2.6,1.02,.32],[.46,.42,.52]],
 [.16,[.080,.205,.53],[.27,.38,.60],[.66,.60,.62],[1.65,1.02,.52],[.85,.50,.20],[3.4,2.05,1.0],[.52,.55,.68]],
 [.36,[.066,.215,.62],[.19,.43,.86],[.62,.80,.98],[.95,.98,.94],[.42,.36,.24],[3.7,3.05,2.2],[.56,.70,.92]],
 [.80,[.050,.190,.60],[.155,.41,.88],[.56,.80,1.04],[.66,.86,1.04],[.26,.25,.20],[3.9,3.55,2.95],[.58,.76,1.0]]];
const pal=(e,k,out)=>{let i=0;while(i<P.length-2&&e>P[i+1][0])i++;const t=sat((e-P[i][0])/(P[i+1][0]-P[i][0])),a=P[i][k],b=P[i+1][k];return out.setRGB(lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t),THREE.LinearSRGBColorSpace)};

const FSV='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
/* tileable 3D noise: R perlin-worley (billow), G worley fbm (detail), B smooth fbm (weather) */
const NOISE=/*glsl*/`precision highp float;varying vec2 vUv;uniform float uZ;
vec3 h3(vec3 p){vec3 q=fract(p*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yxx)*q.zyx);}
float gn(vec3 p,float T){vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);float r=0.;
 #define g(o) dot(h3(mod(i+o,T)+.7)*2.-1.,f-o)
 r=mix(mix(mix(g(vec3(0,0,0)),g(vec3(1,0,0)),u.x),mix(g(vec3(0,1,0)),g(vec3(1,1,0)),u.x),u.y),mix(mix(g(vec3(0,0,1)),g(vec3(1,0,1)),u.x),mix(g(vec3(0,1,1)),g(vec3(1,1,1)),u.x),u.y),u.z);return r;}
float wo(vec3 p,float T){vec3 i=floor(p),f=fract(p);float m=1.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z);vec3 r=o+h3(mod(i+o,T)+3.1)-f;m=min(m,dot(r,r));}return 1.-sqrt(m);}
void main(){vec3 p=vec3(vUv,uZ);
 float pf=0.,a=.5,T=4.;for(int i=0;i<4;i++){pf+=a*gn(p*T,T);T*=2.;a*=.5;}pf=clamp(pf*1.15+.5,0.,1.);
 float w=wo(p*4.,4.)*.625+wo(p*8.,8.)*.25+wo(p*16.,16.)*.125;
 float w2=wo(p*8.,8.)*.55+wo(p*16.,16.)*.3+wo(p*28.,28.)*.15;
 float pw=clamp(w+(1.-w)*(pf-.45)*.9,0.,1.);
 float b=0.;a=.5;T=3.;for(int i=0;i<4;i++){b+=a*gn(p*T+9.*0.,T);T*=2.;a*=.5;}
 gl_FragColor=vec4(pw,w2,clamp(b*1.3+.5,0.,1.),1.);}`;
/* cloud map: azimuth x sqrt(elevation). R = direct light, G = ambient light, A = opacity (premultiplied) */
const CLOUD=/*glsl*/`precision highp float;precision highp sampler3D;varying vec2 vUv;uniform sampler3D tN;uniform vec3 uL;uniform float uT,uStorm;
const float R=9e5;
float H0,H1;
float weather(vec2 p){float w=texture(tN,vec3(p/52000.,.37)).b*.62+texture(tN,vec3(p/17000.+.3,.71)).b*.38;return w;}
float alt(vec3 p){return p.y+dot(p.xz,p.xz)/(2.*R);}
float dens(vec3 p,float cov,bool fine){
 float h=(alt(p)-H0)/(H1-H0);if(h<0.||h>1.)return 0.;
 vec3 q=p+vec3(uT,0.,uT*.45);
 float s=texture(tN,q/vec3(7600.,5200.,7600.)).r;
 float top=mix(.30,1.,smoothstep(.34,.72,cov));
 float g=smoothstep(0.,.10,h)*(1.-smoothstep(top*.45,top,h));
 float th=mix(1.12-cov*.98,.30,uStorm);
 float d=(s*mix(.72,1.,g)-th-(1.-g)*.28)*g;
 if(fine&&d>-.02){float n=texture(tN,q/1750.).g*.65+texture(tN,q/560.+.4).g*.35;d-=(1.-n)*mix(.34,.24,h)*(1.-uStorm*.5);}
 return clamp(d*8.,0.,1.);}
float hit(vec3 d,float h){float l2=dot(d.xz,d.xz);return 2.*h/(d.y+sqrt(d.y*d.y+2.*h*l2/R));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 float a=(vUv.x-.5)*6.2831853,y=vUv.y*vUv.y,l=sqrt(max(1.-y*y,0.));vec3 d=vec3(cos(a)*l,y,sin(a)*l);
 H0=mix(1050.,620.,uStorm);H1=mix(3700.,3300.,uStorm);
 float t0=hit(d,H0),t1=min(hit(d,H1),t0+26000.);
 const int N=40;float dt=(t1-t0)/float(N),t=t0+dt*ign(gl_FragCoord.xy);
 float T=1.,dir=0.,amb=0.;float mu=dot(d,uL);
 vec3 L=uL;L.y=max(L.y,.10);L=normalize(L);
 for(int i=0;i<N;i++){vec3 p=d*t;vec2 w=p.xz+vec2(uT,uT*.45);float cov=mix(weather(w),.8+.2*weather(w),uStorm);
  float s=dens(p,cov,true);
  if(s>.002){float h=clamp((alt(p)-H0)/(H1-H0),0.,1.);
   float od=0.,ls=130.;vec3 q=p;for(int j=0;j<5;j++){q+=L*ls;od+=dens(q,cov,j<2)*ls;ls*=1.75;}
   float k=mix(.0042,.0055,uStorm);float b=exp(-od*k)*.75+exp(-od*k*.22)*.30;b*=1.-.55*exp(-s*7.)*(1.-max(mu,0.));
   float e=1.-exp(-s*dt*k*2.2);dir+=T*e*b;amb+=T*e*mix(.38,1.,smoothstep(0.,.7,h))*(1.-.25*s);T*=1.-e;if(T<.012){T=0.;break;}}
  t+=dt;}
 /* thin high cirrus behind */
 float tc=hit(d,8200.);vec2 c=(d*tc).xz+vec2(uT*2.,uT*.6);vec2 cw=c+2600.*(vec2(texture(tN,vec3(c/21000.,.1)).b,texture(tN,vec3(c/21000.,.6)).b)-.5);
 float ci=texture(tN,vec3(cw.x/30000.,cw.y/8200.,.2)).b*.55+texture(tN,vec3(cw.x/11000.,cw.y/2600.,.5)).b*.3+texture(tN,vec3(cw.x/4200.,cw.y/1100.,.8)).b*.15;
 float cm=texture(tN,vec3(c/70000.,.9)).b;ci=smoothstep(.47,.80,ci)*smoothstep(.40,.66,cm)*.62*(1.-uStorm)*smoothstep(.02,.12,d.y);
 dir+=T*ci*.8;amb+=T*ci*.6;T*=1.-ci;
 gl_FragColor=vec4(dir,amb,0.,1.-T);}`;
const BLUR='varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec4 c=vec4(0);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)c+=textureLod(t,vUv+vec2(i,j)*px,0.)*(i==0?.5:.25)*(j==0?.5:.25);gl_FragColor=c;}';
const LOWF='varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec4 c=vec4(0);for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++)c+=textureLod(t,vUv+vec2(i,j)*px,0.);gl_FragColor=c/25.;}';

const DOME_V=/*glsl*/`varying vec3 vD;uniform float uInf;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=vec4(p.xy,p.w*.999999,p.w);}`;
const DOME_F=/*glsl*/`precision highp float;precision highp sampler3D;varying vec3 vD;uniform float uEnv,uNight,uStorm,uTime,uStarRot;uniform vec3 uSunDir,uMoon;uniform vec3 uMoonCol;uniform sampler3D tN;
${skyColorGLSL}
float hs(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 stars(vec3 d){float c=cos(uStarRot),s=sin(uStarRot);d.xy=mat2(c,s,-s,c)*d.xy;vec3 col=vec3(0);
 vec3 a=abs(d);vec3 u;if(a.x>a.y&&a.x>a.z)u=vec3(d.yz/a.x,d.x>0.?1.:2.);else if(a.y>a.z)u=vec3(d.xz/a.y,d.y>0.?3.:4.);else u=vec3(d.xy/a.z,d.z>0.?5.:6.);
 float mw=dot(d,normalize(vec3(.55,.25,-.8)));vec3 mp=d*1.3;
 float n=texture(tN,mp*.55).b*.6+texture(tN,mp*1.9).b*.4,n2=texture(tN,mp*.9+.4).b*.55+texture(tN,mp*3.1).b*.45;
 float band=exp(-mw*mw*22.),dust=smoothstep(.42,.66,n2)*exp(-mw*mw*90.);
 col+=vec3(.55,.62,.95)*.085*band*smoothstep(.30,.75,n)*(1.-.75*dust)+vec3(.9,.62,.55)*.035*band*band*smoothstep(.5,.8,n)*(1.-dust);
 for(int i=0;i<3;i++){float N=i==0?26.:i==1?62.:120.;vec2 q=u.xy*N;vec2 id=floor(q),f=fract(q)-.5;vec3 k=vec3(id,u.z*17.+float(i)*71.);
  float h=hs(k);float pr=i==0?.26:i==1?.30:.22+.6*band;if(h<pr){vec2 o=(vec2(hs(k+3.3),hs(k+7.7))-.5)*.7;float r=length(f-o)/N*57.;
   float m=hs(k+1.9);float tw=.75+.25*sin(uTime*(2.+5.*m)+m*40.);float b=(i==0?1.7:i==1?.62:.27)*(.25+m*m*1.3)*tw;
   float sz=i==0?.055+.05*m*m:.045;col+=b*exp(-r*r/(sz*sz))*mix(vec3(1.,.78,.6),vec3(.72,.84,1.2),hs(k+5.1));}}
 return col;}
void main(){vec3 d=normalize(vD);float y=d.y;vec3 du=vec3(d.x,max(y,0.),d.z);
 vec3 c=skyCol(du);
 vec4 cl=vec4(0);
 if(y>-.02){vec2 uv=cloudUV(du);
  #ifndef ENV
  /* tiny warp keeps magnified cloud texels crisp and alive */
  vec3 w=texture(tN,du*9.).rgb-.5;uv+=w.rb*vec2(.0014,.0022)*smoothstep(0.,.12,y);
  #endif
  cl=mix(textureLod(uCloudA,uv,0.),textureLod(uCloudB,uv,0.),uCloudF);
  #ifndef ENV
  /* erode soft, magnified edges with wispy detail that lives on the cloud plane */
  if(cl.a>.004&&cl.a<.995){vec3 cp=vec3(du.xz/(du.y+.12),.3)*1.6;float n=texture(tN,cp*vec3(1.,1.,1.)+w*.03).g*.6+texture(tN,cp*2.7).g*.4;float k=smoothstep((1.-n)*.62,(1.-n)*.62+.55,cl.a);cl*=mix(k/max(cl.a,.02),1.,.25+.6*uStorm);}
  #endif
 }
 float open=1.-cl.a;
 if(uNight>.02&&y>-.01)c+=stars(d)*uNight*uNight*(1.-uStorm)*smoothstep(0.,.22,y)*(open*open);
 #ifndef ENV
 {float cs=dot(d,uSkySun);float r=acos(clamp(cs,-1.,1.))*57.2958;
  float disc=smoothstep(1.02,.82,r);c+=uSkyMie*10.*exp(-r*r*.12)*smoothstep(-.12,.0,uSkySun.y);c+=disc*uCloudSun*14.*open*(1.-uNight)*step(-.01,y);}
 if(uNight>.01){float r=acos(clamp(dot(d,uMoon),-1.,1.))*57.2958;
  c+=vec3(.22,.32,.52)*uNight*(.30*exp(-r*.22)+.55*exp(-r*r*.05))*(1.-uStorm*.85);
  if(r<2.){vec3 X=normalize(cross(vec3(0,1,0),uMoon)),Y=cross(uMoon,X);vec2 q=vec2(dot(d,X),dot(d,Y))*57.2958/1.55;float r2=dot(q,q);
   if(r2<1.){vec3 n=vec3(q,sqrt(max(0.,1.-r2)));float mar=smoothstep(.44,.60,texture(tN,n*.23+.13).b);
     float cr=texture(tN,n*.62+.3).g*.6+texture(tN,n*1.5).g*.4;float ray=texture(tN,n*.45+.7).r;
     float lit=smoothstep(-.12,.35,dot(n,normalize(vec3(-.55,.35,.78))));
     float al=mix(.95,.50,mar)*(.72+.42*cr)*(.85+.25*ray);
     vec3 mc=vec3(1.02,.99,.90)*al*al*2.1*(lit*.97+.03);float ed=smoothstep(1.,.93,r2);c=mix(c,mc,ed*uNight);}}}
 #endif
 c=cloudMix(c,cl,du);
 c=mix(c,skyCol(vec3(d.x,0.,d.z)),smoothstep(.035,-.004,y)*.72);
 #ifdef ENV
 if(y<0.){vec3 sea=uSkyAmb*vec3(.03,.13,.19)+uSunCol_()*vec3(.004,.030,.040);c=mix(c,sea,smoothstep(0.,-.12,y));}
 c=min(c,vec3(9.));
 #else
 c+=(hs(vec3(gl_FragCoord.xy,1.))-.5)*.004*(.2+c);
 #endif
 #ifdef ENV
 gl_FragColor=vec4(c,1.);
 #else
 /* alpha is the glow mask: only the disc of the sun shines, not the bright sky */
 gl_FragColor=vec4(c,smoothstep(.9982,.9996,dot(d,uSkySun))*(1.-cl.a)*.55);
 #endif
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`.replace('uSunCol_()','uCloudSun');

const _v=new THREE.Vector3(),_x=new THREE.Vector3(),_y=new THREE.Vector3(),_c=C(0,0,0),_f=C(0,0,0),_grey=C(0,0,0);
const SR=58,_fw=new THREE.Vector3();
export class Sky{
  constructor(renderer,scene,{mapW=1536,mapH=640,slices=48,fogDensity=.00085}={}){
    this.renderer=renderer;this.scene=scene;this.fogDensity=fogDensity;this.slices=slices;this.flash=0;this.flashT=9;
    // 3D noise
    const S=64,n3=new THREE.WebGL3DRenderTarget(S,S,S,{depthBuffer:false,magFilter:THREE.LinearFilter,minFilter:THREE.LinearFilter});
    n3.texture.wrapS=n3.texture.wrapT=n3.texture.wrapR=THREE.RepeatWrapping;
    this.fs=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.fs.frustumCulled=false;this.fsS=new THREE.Scene();this.fsS.add(this.fs);this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const mk=(f,u)=>new THREE.ShaderMaterial({vertexShader:FSV,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false});
    const nm=mk(NOISE,{uZ:{value:0}}),old=renderer.getRenderTarget();
    for(let i=0;i<S;i++){nm.uniforms.uZ.value=(i+.5)/S;this._blit(nm,n3,i)}
    nm.dispose();this.noise3=n3.texture;
    const rt=(w,h)=>{const r=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,depthBuffer:false,magFilter:THREE.LinearFilter,minFilter:THREE.LinearFilter});r.texture.wrapS=THREE.RepeatWrapping;return r};
    this.rA=rt(mapW,mapH);this.rB=rt(mapW,mapH);this.rC=rt(mapW,mapH);this.raw=rt(mapW,mapH);this.low=rt(384,160);
    this.cloudM=mk(CLOUD,{tN:{value:n3.texture},uL:{value:new THREE.Vector3(0,1,0)},uT:{value:0},uStorm:{value:0}});
    this.blurM=mk(BLUR,{t:{value:this.raw.texture},px:{value:new THREE.Vector2(1/mapW,1/mapH)}});
    this.lowM=mk(LOWF,{t:{value:null},px:{value:new THREE.Vector2(1/mapW*1.6,1/mapH*1.6)}});
    // dome
    const U={...skyUniforms,tN:{value:n3.texture},uMoon:{value:new THREE.Vector3(0,1,0)},uStarRot:{value:0},uEnv:{value:0}};this.U=U;
    const dm=env=>new THREE.ShaderMaterial({vertexShader:DOME_V,fragmentShader:DOME_F,uniforms:U,side:THREE.BackSide,depthWrite:false,depthTest:!env,fog:false,toneMapped:!env,defines:env?{ENV:1}:{}});
    const geo=new THREE.SphereGeometry(1,32,20);
    this.dome=new THREE.Mesh(geo,dm(false));this.dome.name='sky';this.dome.frustumCulled=false;this.dome.renderOrder=900;scene.add(this.dome);
    this.envScene=new THREE.Scene();const e=new THREE.Mesh(geo,dm(true));e.frustumCulled=false;this.envScene.add(e);
    this.pmrem=new THREE.PMREMGenerator(renderer);this.env=null;
    // lights
    const s=this.sun=new THREE.DirectionalLight(0xffffff,3);s.castShadow=true;s.shadow.mapSize.set(2048,2048);const c=s.shadow.camera;c.left=c.bottom=-SR;c.right=c.top=SR;c.near=1;c.far=260;s.shadow.bias=-.0004;s.shadow.normalBias=.035;scene.add(s,s.target);
    this.hemi=new THREE.HemisphereLight(0xffffff,0x445566,.6);scene.add(this.hemi);
    if(!scene.fog)scene.fog=new THREE.FogExp2(0x99bbdd,fogDensity);
    this.day=-9;this.storm=-9;this.bakeDay=-9;this.bakeStorm=-9;this.slice=0;this.wind=0;this.snapDir=new THREE.Vector3();
    renderer.setRenderTarget(old);
  }
  _blit(m,rt,layer=0){const r=this.renderer,o=r.getRenderTarget(),ac=r.autoClear;this.fs.material=m;r.autoClear=false;r.setRenderTarget(rt,layer);r.render(this.fsS,this.cam);r.setRenderTarget(o);r.autoClear=ac}
  _finish(){this._blit(this.blurM,this.rC);const t=this.rA;this.rA=this.rB;this.rB=this.rC;this.rC=t;skyUniforms.uCloudA.value=this.rA.texture;skyUniforms.uCloudB.value=this.rB.texture;this.lowM.uniforms.t.value=this.rB.texture;this._blit(this.lowM,this.low);skyUniforms.uCloudLow.value=this.low.texture;this.slice=0}
  _bakeAll(){this._latch();this.raw.scissorTest=false;this.raw.scissor.set(0,0,this.raw.width,this.raw.height);this._blit(this.cloudM,this.raw);this._finish();skyUniforms.uCloudA.value=this.rB.texture;this._latch()}
  _latch(){const u=this.cloudM.uniforms;u.uL.value.copy(G.uSunDir.value);u.uT.value=this.wind;u.uStorm.value=this.storm}
  /** k: how bright, 1 = right overhead */
  lightning(dir,k=1){this.flashT=0;this.flashK=k;const u=skyUniforms.uFlashDir.value;if(dir)u.copy(dir).normalize();else{const a=Math.random()*6.28;u.set(Math.cos(a),.18,Math.sin(a)).normalize()}return u}
  update(dt,day,storm,focus,camera){
    const u=skyUniforms,jump=Math.abs(day-this.day)>.004&&Math.abs(day-this.day)<.996||Math.abs(storm-this.storm)>.12;this.day=day;this.storm=storm;
    this.wind+=dt*lerp(14,42,storm);
    const a=(day-.25)*Math.PI*2,sd=u.uSkySun.value.set(Math.cos(a),Math.sin(a),.45).normalize(),e=sd.y;
    const moon=this.U.uMoon.value.set(-Math.cos(a),-Math.sin(a)*.62,-.55).normalize();this.U.uStarRot.value=a;
    const night=G.uNight.value=1-smooth(-.20,-.02,e);G.uStorm.value=storm;
    pal(e,1,u.uSkyZen.value);pal(e,2,u.uSkyMid.value);pal(e,3,u.uSkyHor.value);pal(e,4,u.uSkyGlow.value);pal(e,5,u.uSkyMie.value);pal(e,6,_c);pal(e,7,u.uSkyAmb.value);
    // storm greys everything down
    const st=smooth(0,1,storm),lum=k=>{const c=u[k].value;return c.r*.25+c.g*.6+c.b*.15};
    for(const [k,g,r,gg,b] of [['uSkyZen',.42,.86,1,1.1],['uSkyMid',.34,.88,1,1.08],['uSkyHor',.40,.90,1,1.06],['uSkyGlow',.34,.98,1,.98],['uSkyAmb',.52,.92,1,1.05]]){const l=lum(k)*g+.004;u[k].value.lerp(_grey.setRGB(l*r,l*gg,l*b,THREE.LinearSRGBColorSpace),st*.93)}
    u.uSkyMie.value.multiplyScalar(1-st*.92);
    // active light: sun, or moon after dusk
    const moonK=smooth(-.10,-.24,e),L=G.uSunDir.value;
    if(e>-.09)L.copy(sd);else L.copy(moon);
    if(e>-.09){_c.multiplyScalar(smooth(-.05,.015,e))}else _c.setRGB(.42*moonK,.60*moonK,.98*moonK,THREE.LinearSRGBColorSpace);
    L.y=Math.max(L.y,.03);L.normalize();_c.multiplyScalar(1-st*.80);
    G.uSunCol.value.copy(_c);
    const m=Math.max(_c.r,_c.g,_c.b,1e-4);/* by day more of the light comes from the sun and less from everywhere, so that shadows read */const dy=smooth(.02,.16,e)*(1-st*.8);this.dayK=dy;this.sun.intensity=m*(1+.22*dy);this.sun.color.copy(_c).multiplyScalar(1/m);
    // clouds light a little longer after sunset than the ground does
    const cs=u.uCloudSun.value;if(e>-.09){pal(clamp(e+.055,-.2,.9),6,cs);cs.multiplyScalar(.62*(1-st*.86)*smooth(-.09,-.01,e))}else cs.copy(_c).multiplyScalar(.30);
    u.uCloudAmb.value.copy(u.uSkyAmb.value).multiplyScalar(lerp(.80,.72,st)*lerp(1,.42,night)).lerp(_grey.copy(u.uSkyMid.value),.25);
    u.uCloudHaze.value=lerp(.72,.9,st);
    // lightning envelope
    this.flashT+=dt;const f=this.flashT,fl=f<1.2?(Math.exp(-f*9)+.8*Math.exp(-Math.abs(f-.16)*26)+.45*Math.exp(-Math.abs(f-.34)*20))*(1-f/1.2)*(this.flashK??1):0;u.uFlash.value=fl*1.6;
    // hemi
    this.hemi.color.copy(u.uSkyAmb.value);this.hemi.groundColor.copy(u.uSkyAmb.value).multiply(_grey.setRGB(.42,.46,.42,THREE.LinearSRGBColorSpace)).lerp(_grey.copy(_c).multiplyScalar(.12),.35);
    this.hemi.intensity=lerp(lerp(.75,1.6,night),1.15,st)+fl*2.2;
    // fog follows the horizon in the view direction
    const fog=this.scene.fog;u.uFogRho.value=this.fogDensity*lerp(1,2.6,st)*lerp(1,1.15,night);
    if(fog){if(camera)camera.getWorldDirection(_v);else _v.set(0,0,1);_v.y=.03;_v.normalize();skyColJS(_v,_f);fog.color.copy(_f);if(fl>0){fog.color.r+=fl*.1;fog.color.g+=fl*.11;fog.color.b+=fl*.14}fog.density=u.uFogRho.value}
    // clouds
    if(jump||!u.uCloudA.value){this._bakeAll();this.bakeDay=-9}
    else{const n=this.slices,w=this.rC.width,x0=Math.floor(this.slice*w/n),x1=Math.floor((this.slice+1)*w/n);this.raw.scissorTest=true;this.raw.scissor.set(x0,0,x1-x0,this.raw.height);this._blit(this.cloudM,this.raw);this.slice++;
      if(this.slice>=n){this._finish();this._latch()}u.uCloudF.value=this.slice/n}
    // env
    if(Math.abs(day-this.bakeDay)>(Math.abs(e)<.3?.006:.015)||Math.abs(storm-this.bakeStorm)>.12){this.bakeDay=day;this.bakeStorm=storm;
      const o=this.renderer.getRenderTarget(),t=this.pmrem.fromScene(this.envScene,0,.1,10,{size:128});this.renderer.setRenderTarget(o);if(this.env)this.env.dispose();this.env=t;this.scene.environment=t.texture}
    this.scene.environmentIntensity=lerp(.6,.95,Math.max(night,st*.5))*(1-.34*(this.dayK||0));this.hemi.intensity*=1-.38*(this.dayK||0);
    // shadow frustum, snapped to texels in light space
    const s=this.sun;if(this.snapDir.angleTo(L)>.0008)this.snapDir.copy(L);const D=this.snapDir,tx=2*SR/s.shadow.mapSize.x;/* the lower the sun, the more one shadow dot covers on level ground: lift the test off the surface by a couple of dots so sand and planks do not shade themselves in stripes */s.shadow.normalBias=Math.min(.22,tx*2.6);s.shadow.bias=-.0006;/* long evening shadows are pale */s.shadow.intensity=.45+.5*smooth(.08,.42,D.y);/* look ahead: the shadow picture sits where the eye is going, not around the feet */{const e=camera?.matrixWorld?.elements;if(e){const l=Math.hypot(e[8],e[10])||1,k=SR*.52;_fw.set(focus.x-e[8]/l*k,focus.y,focus.z-e[10]/l*k);focus=_fw}}
    _x.set(D.z,0,-D.x);if(_x.lengthSq()<1e-6)_x.set(1,0,0);_x.normalize();_y.crossVectors(D,_x);
    const px=Math.round(focus.dot(_x)/tx)*tx,py=Math.round(focus.dot(_y)/tx)*tx,pz=focus.dot(D);
    s.target.position.set(0,0,0).addScaledVector(_x,px).addScaledVector(_y,py).addScaledVector(D,pz);s.position.copy(s.target.position).addScaledVector(D,130);s.target.updateMatrixWorld();
  }
}
