// Materials + baked textures for world.js (agent LAND)
import * as THREE from 'three';
import { bakeTex, G, rng ,kick} from './util.js';

const VOR=`
vec3 vor(vec2 p,vec2 T,float j){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 c=mod(i+g,T);vec2 o=.5+(vec2(hash(c+.17),hash(c*1.3+7.7))-.5)*j;
  float d=length(g+o-f);if(d<a){b=a;a=d;id=hash(c+3.3);}else if(d<b)b=d;}return vec3(a,b-a,id);}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
`;
const S={
sand:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float g=hash(floor(uv*512.));float f=tfbm(uv*6.,vec2(6.));float f2=tfbm(uv*24.+3.,vec2(24.));
 float rip=sin((uv.y*14.+f*1.6)*6.2831)*.5+.5;h=f*.5+f2*.25+rip*.05+g*.035;
 col=mix(vec3(.80,.69,.50),vec3(.95,.87,.70),f*.55+f2*.45);col*=.93+.12*g;
 vec3 v=vor(uv*30.,vec2(30.),1.);float peb=(1.-ss(.05,.11,v.x))*step(.93,v.z);col=mix(col,mix(vec3(.96,.93,.88),vec3(.62,.5,.4),hash(vec2(v.z,1.))),peb*.8);h+=peb*.12;r=.93;}`,
grass:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float s=0.;float m=0.;
 for(int i=0;i<5;i++){float k=float(i)-2.;vec2 q=vec2(uv.x+uv.y*k*.5*2.,uv.y);q=vec2(q.x,uv.y);float n=tn(vec2(q.x*90.,q.y*14.)+float(i)*13.,vec2(90.,14.));n=pow(n,2.);if(n>m){m=n;s=float(i)/4.;}}
 float f=tfbm(uv*5.,vec2(5.)),f2=tfbm(uv*22.,vec2(22.));h=m*.55+f2*.4;
 col=mix(vec3(.16,.24,.07),vec3(.42,.52,.18),m*.8+f2*.25);col=mix(col,vec3(.60,.58,.29),ss(.5,.8,f)*.5*m);col*=.72+.5*f2;r=.9;}`,
rock:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float a=tfbm(uv*4.,vec2(4.));float b=1.-abs(2.*tfbm(uv*7.+a*.0+5.,vec2(7.))-1.);float c=tfbm(uv*28.,vec2(28.));
 vec3 v=vor(uv*5.+vec2(a,c*.25)*.9,vec2(5.),1.);vec3 v2=vor(uv*13.+c*.6,vec2(13.),1.);float cr=ss(0.,.07,v.y),cr2=ss(0.,.09,v2.y);
 h=a*.55+b*.35+c*.22+v.z*.16+v2.z*.07-(1.-cr)*.16-(1.-cr2)*.06;
 col=mix(vec3(.38,.36,.33),vec3(.66,.62,.54),a*.5+c*.5);col*=.86+.24*v.z;col*=.70+.30*cr;col*=.86+.14*cr2;col=mix(col,vec3(.56,.46,.34),ss(.52,.75,b)*.35);r=.88-.1*c;}`,
dirt:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float f=tfbm(uv*5.,vec2(5.)),c=tfbm(uv*30.,vec2(30.));vec3 v=vor(uv*22.,vec2(22.),1.);float p=(1.-ss(.16,.34,v.x))*step(.62,v.z);
 h=f*.5+c*.3+p*.3;col=mix(vec3(.42,.32,.21),vec3(.68,.55,.38),f*.6+c*.4);col=mix(col,mix(vec3(.50,.46,.4),vec3(.72,.66,.56),hash(vec2(v.z,2.))),p*.8);r=.94;}`,
cobble:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float c=tfbm(uv*26.,vec2(26.)),f=tfbm(uv*4.,vec2(4.)),g=tn(uv*170.,vec2(170.));vec2 T=vec2(13.,15.);vec2 w=vec2(tn(uv*7.,vec2(7.)),tn(uv*7.+4.,vec2(7.)))*.5;vec3 v=vor(uv*T+w,T,.55);
 /* every stone is a worn cushion with round corners, standing out of a dark gritty joint */float e=min(v.y*.95,(.60+.10*v.z-v.x)*.85)+(c-.5)*.05;float s=ss(.02,.16,e),dome=ss(0.,.42,e);h=s*(.40+.34*dome)+v.z*.10*s+c*.08+g*.02*s;
 vec3 st=mix(vec3(.40,.345,.275),vec3(.55,.48,.38),v.z);st=mix(st,vec3(.50,.37,.27),step(.80,fract(v.z*7.3))*.45);st=mix(st,vec3(.36,.33,.29),step(.82,fract(v.z*13.1))*.5);st*=.80+.30*c+.08*g;st*=.76+.28*dome;col=mix(vec3(.27,.23,.17)*(.7+.6*c),st,s);col*=.86+.22*f;r=mix(.80,.86-.12*dome+.1*c,s);}`,
plaster:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float a=tfbm(uv*4.,vec2(4.)),b=tfbm(uv*18.,vec2(18.)),c=tfbm(uv*70.,vec2(70.));
 /* where the coat has come away: a ragged border that thins out over a hand's width, never a cut */float q0=a*.74+b*.20+c*.06,edge=.018+.02*tn(uv*11.+2.,vec2(11.)),peel=ss(.722-edge,.722+edge,q0);vec2 q=uv*vec2(10.,24.);float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 f=fract(q);float br=ss(.0,.10,f.x)*ss(1.,.90,f.x)*ss(0.,.20,f.y)*ss(1.,.80,f.y);float id=hash(vec2(mod(floor(q.x),10.),row));
 vec3 v=vor(uv*3.+vec2(b,c)*.6,vec2(3.),1.);float cr=(1.-ss(0.,.010,v.y))*ss(.50,.72,b);
 h=.55+b*.10+c*.025-peel*.06+peel*br*.035;col=vec3(.93)*(.87+.14*a+.04*c-.02*b);col*=1.-cr*.16;
 vec3 bc=mix(vec3(.56,.36,.26),vec3(.68,.47,.34),id)*(.80+.3*c);bc=mix(vec3(.66,.6,.52)*(.8+.3*c),bc,br);
 float rim=peel*(1.-peel)*4.;col=mix(col,bc,peel);col*=1.-.16*rim;r=.93;}`,
timber:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float w=tn(uv*vec2(3.,2.),vec2(3.,2.))*.16;float g=tn(vec2((uv.x+w)*40.,uv.y*3.),vec2(40.,3.)),g2=tn(vec2((uv.x)*120.,uv.y*6.),vec2(120.,6.));float f=tfbm(uv*5.,vec2(5.));
 float ck=ss(.80,.9,tn(vec2(uv.x*26.,uv.y*2.)+9.,vec2(26.,2.)));h=g*.35+g2*.25+f*.2-ck*.35;
 col=mix(vec3(.66,.57,.47),vec3(.98,.90,.78),g*.55+g2*.3+f*.2);col*=1.-ck*.45;r=.82;}`,
planks:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float n=6.;float x=uv.x*n;float id=floor(x);float f=fract(x);float yo=hash(vec2(id,4.));float yy=fract(uv.y+yo);float e=ss(0.,.035,f)*ss(1.,.965,f)*ss(0.,.008,yy)*ss(1.,.992,yy);float hid=hash(vec2(id,2.));
 float g=tn(vec2(uv.x*96.,uv.y*4.+id*3.),vec2(96.,4.)),g2=tn(vec2(uv.x*190.,uv.y*9.),vec2(190.,9.));float q=tfbm(uv*6.,vec2(6.));
 float nail=1.-ss(.035,.06,length(vec2((abs(f-.5)-.32)/1.,(min(yy,1.-yy)-.02)*6.)));
 h=e*.5+g*.16+g2*.1+q*.08-nail*.1+hid*.06;col=mix(vec3(.60,.50,.38),vec3(.92,.81,.65),g*.5+g2*.25+q*.3);col*=.80+.30*hid;col*=mix(.26,1.,e);col=mix(col,vec3(.16,.13,.11),nail*.8);r=.84;}`,
stone:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float rows=6.;float y=uv.y*rows;float ry=floor(y);float nn=4.;float x=uv.x*nn+hash(vec2(ry,1.))*.8+.5*mod(ry,2.);float ix=mod(floor(x),nn);vec2 f=vec2(fract(x),fract(y));float c=tfbm(uv*24.,vec2(24.)),a=tfbm(uv*5.,vec2(5.)),b=tfbm(uv*60.,vec2(60.));
 float cut=.28+.44*hash(vec2(ix,ry+9.));float sp=step(.5,hash(vec2(ix,ry+5.)));float fx=f.x,sub=0.;if(sp>.5){if(f.x<cut){fx=f.x/cut;}else{fx=(f.x-cut)/(1.-cut);sub=1.;}}float wx=sp>.5?(sub>.5?1.-cut:cut):1.;
 float ex=min(fx,1.-fx)*wx*.6+(c-.5)*.028,ey=min(f.y,1.-f.y)*.4+(c-.5)*.028;float e=ss(.008,.045,min(ex,ey));float id=hash(vec2(ix*2.+sub,ry));
 h=e*(.55+id*.12)+c*.20+b*.08;vec3 st=mix(vec3(.60,.55,.46),vec3(.80,.75,.64),id*.6+c*.4);st=mix(st,vec3(.55,.52,.48),step(.75,fract(id*5.7))*.6);st*=.80+.3*a+.12*b;col=mix(vec3(.50,.45,.37)*(.7+.4*c),st,e);r=.9;}`,
tile:`void surf(in vec2 uv,out vec3 col,out float h,out float r){vec2 q=uv*vec2(8.,5.);vec2 i=floor(q),f=fract(q);float id=hash(i),c=tfbm(uv*20.,vec2(20.)),a=tfbm(uv*4.,vec2(4.));float lip=1.-ss(.90,.985,f.y);
 float w=sin(f.x*3.1415);h=(1.-f.y)*.42*lip+w*.12+c*.12;
 col=mix(vec3(.60,.27,.15),vec3(.84,.47,.28),id*.7+c*.3);col=mix(col,vec3(.80,.60,.42),step(.86,fract(id*9.1))*.6);col=mix(col,vec3(.40,.24,.17),step(.88,fract(id*17.))*.6);col*=mix(.42,1.,lip)*(.78+.26*(1.-f.y));col*=.55+.45*pow(w,.5);
 col=mix(col,vec3(.36,.36,.26),ss(.52,.75,a*.6+c*.4)*.55);r=.86;}`,
thatch:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float ro=4.;float y=uv.y*ro+tn(vec2(uv.x*24.,1.),vec2(24.,4.))*.35;float f=fract(y);float g=tn(vec2(uv.x*110.,uv.y*9.),vec2(110.,9.)),g2=tn(vec2(uv.x*230.+uv.y*0.,uv.y*18.),vec2(230.,18.)),a=tfbm(uv*5.,vec2(5.));
 h=(1.-f)*.35+g*.35+g2*.25;col=mix(vec3(.40,.31,.18),vec3(.82,.70,.46),g*.5+g2*.4+a*.15);col*=mix(.45,1.05,ss(0.,.28,f));col=mix(col,vec3(.52,.50,.44),ss(.45,.7,a)*.4);r=.95;}`,
cloth:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float a=tfbm(uv*4.,vec2(4.)),c=tfbm(uv*24.,vec2(24.));float w=.5+.5*sin(uv.x*6.2831*64.)*sin(uv.y*6.2831*64.);h=a*.7+w*.12;col=vec3(.95)*(.78+.2*a+.1*c)*(.92+.08*w);r=.95;}`,
metal:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float a=tfbm(uv*6.,vec2(6.)),c=tfbm(uv*40.,vec2(40.)),b=tn(vec2(uv.x*5.,uv.y*210.),vec2(5.,210.)),b2=tn(vec2(uv.x*3.+7.,uv.y*470.),vec2(3.,470.));/* lathe grain runs round the piece, dents and tarnish on top */
 float gr=b*.6+b2*.4;h=gr*.34+a*.34+ss(.62,.8,c)*-.18;col=mix(vec3(.60),vec3(.96),gr*.45+c*.45);col*=.86+.2*a;r=.34+.26*a+.16*gr;}`,
rope:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float s=fract(uv.x*3.+uv.y*6.);float w=sin(s*3.1415);float g=tn(vec2(uv.x*40.+uv.y*80.,uv.y*20.),vec2(1000.));h=w*.8+g*.15;col=mix(vec3(.38,.29,.18),vec3(.80,.68,.47),w*.75+g*.25);r=.95;}`,
brick:`void surf(in vec2 uv,out vec3 col,out float h,out float r){vec2 q=uv*vec2(8.,24.);float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 i=vec2(mod(floor(q.x),8.),row),f=fract(q);float c=tfbm(uv*30.,vec2(30.)),a=tfbm(uv*4.,vec2(4.)),id=hash(i+.3),n=(c-.5)*.05;float e=ss(.02,.07,min(f.x,1.-f.x)+n*.6)*ss(.07,.19,min(f.y,1.-f.y)+n);
 h=e*(.5+.14*id)+c*.16;vec3 b=mix(vec3(.62,.44,.36),vec3(.86,.62,.50),id*.7+c*.3);b=mix(b,vec3(.50,.36,.33),step(.84,fract(id*7.7))*.7);b=mix(b,vec3(.90,.76,.62),step(.88,fract(id*13.))*.6);col=mix(vec3(.72,.67,.58)*(.75+.35*c),b*(.80+.3*c),e);col*=.80+.30*a;r=mix(.95,.84,e);}`,
coral:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float rows=6.,y=uv.y*rows,ry=floor(y);vec2 q=vec2(uv.x*4.+.5*mod(ry,2.),y);vec2 i=vec2(mod(floor(q.x),4.),ry),f=fract(q);float c=tfbm(uv*22.,vec2(22.)),a=tfbm(uv*5.,vec2(5.)),id=hash(i+.7);float e=ss(.006,.05,min(f.x,1.-f.x)*.6+(c-.5)*.03)*ss(.01,.07,min(f.y,1.-f.y)*.4+(c-.5)*.03);vec3 v=vor(uv*30.+c,vec2(30.),1.);float pit=(1.-ss(.12,.34,v.x))*step(.45,v.z);vec3 v2=vor(uv*11.,vec2(11.),1.);float shell=(1.-ss(.0,.05,abs(v2.x-.24)))*step(.72,v2.z);
 h=e*.6+c*.16-pit*.22+shell*.08;col=mix(vec3(.80,.72,.62),vec3(.95,.89,.78),id*.5+a*.5);col=mix(col,vec3(.90,.74,.64),step(.7,fract(id*5.3))*.35);col*=.86+.2*c;col*=1.-pit*.38;col=mix(col,vec3(.98,.95,.88),shell*.5);col=mix(vec3(.62,.56,.46)*(.8+.3*c),col,e);r=.93;}`,
ashlar:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float y=uv.y*6.,ry=floor(y);vec2 q=vec2(uv.x*3.+.5*mod(ry,2.),y);vec2 i=vec2(mod(floor(q.x),3.),ry),f=fract(q);float c=tfbm(uv*40.,vec2(40.)),a=tfbm(uv*5.,vec2(5.)),id=hash(i+2.1),t=tn(vec2(uv.x*200.+uv.y*60.,uv.y*20.),vec2(200.,20.));float d=min(min(f.x,1.-f.x)*2.,min(f.y,1.-f.y)),e=ss(.012,.035,d),m=ss(.05,.075,d);
 h=e*.55+m*.05+c*.07+t*.05*m;col=mix(vec3(.80,.76,.68),vec3(.93,.89,.80),id*.65+a*.35);col*=.90+.12*c;col*=.97+.05*t;col=mix(vec3(.46,.42,.35),col,e);r=.86;}`,
slate:`void surf(in vec2 uv,out vec3 col,out float h,out float r){vec2 q=uv*vec2(8.,8.);float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 i=vec2(mod(floor(q.x),8.),row),f=fract(q);float id=hash(i+.9),c=tfbm(uv*26.,vec2(26.)),a=tfbm(uv*4.,vec2(4.)),lip=1.-ss(.90+.05*id,.985,f.y),g=ss(0.,.04,f.x)*ss(1.,.96,f.x);
 h=(1.-f.y)*.34*lip+g*.18+c*.14+id*.05;col=mix(vec3(.42,.46,.50),vec3(.66,.70,.72),id*.6+c*.4);col=mix(col,vec3(.62,.55,.56),step(.8,fract(id*7.1))*.5);col*=mix(.42,1.,lip)*mix(.5,1.,g)*(.82+.22*(1.-f.y));col=mix(col,vec3(.50,.52,.36),ss(.56,.76,a*.6+c*.4)*.45);r=.62+.2*c;}`,
copper:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float x=fract(uv.x*4.),s=1.-ss(.0,.05,min(x,1.-x)),a=tfbm(uv*4.,vec2(4.)),c=tfbm(uv*22.,vec2(22.)),d=tn(vec2(uv.x*60.,uv.y*3.),vec2(60.,3.)),l=1.-ss(0.,.02,abs(fract(uv.y*2.+.5*floor(mod(uv.x*4.,2.)))-.5));h=s*.7+c*.08+l*.14;float g=ss(.25,.62,a*.6+d*.4);col=mix(vec3(.62,.42,.30),vec3(.52,.80,.70),g);col*=.82+.3*c;col=mix(col,vec3(.72,.90,.82),s*.35*g);r=mix(.42,.74,g);}`,
cut:`void surf(in vec2 uv,out vec3 col,out float h,out float r){float a=tfbm(uv*5.,vec2(5.)),c=tfbm(uv*34.,vec2(34.)),t=tn(vec2(uv.x*150.,uv.y*16.),vec2(150.,16.));h=c*.10+t*.05+a*.06;col=mix(vec3(.86,.82,.74),vec3(.97,.94,.87),a*.6+c*.4);col*=.96+.06*t;r=.84;}`,
noise:`void surf(in vec2 uv,out vec3 col,out float h,out float r){h=0.;r=1.;float a=tfbm(uv*4.,vec2(4.)),b=tfbm(uv*9.+3.,vec2(9.)),c=tfbm(uv*24.,vec2(24.));col=clamp((vec3(a,b,c)-.5)*1.7+.5,0.,1.);}`,
};
/** metres covered by one texture tile */
export const TS={plaster:4,timber:.9,planks:1.8,stone:2.4,tile:2,thatch:2.2,cloth:1.2,metal:1,rope:.16,glass:1,rock:6,net:1,lamp:1,gold:1,brick:2,coral:2.4,ashlar:2.4,slate:2.4,copper:2,cut:1.4,ibrick:2,icoral:2.4,iashlar:2.4,icut:1.4};

export const MAXL=14;
export const uLamps={value:Array.from({length:MAXL},()=>new THREE.Vector4(0,-999,0,0))};
/** baked light volume of the cave system: rgb = lamp and crystal light, a = daylight visibility */
export const caveU={uCave:{value:(()=>{const t=new THREE.Data3DTexture(new Uint8Array([0,0,0,255]),1,1,1);t.needsUpdate=true;return t})()},uCaveO:{value:new THREE.Vector3(0,-9e3,0)},uCaveS:{value:new THREE.Vector3(1,1,1)}};
const uni={...caveU,uTime:G.uTime,uNight:G.uNight,uStorm:G.uStorm,uSunDir:G.uSunDir,uSunCol:G.uSunCol,uWind:G.uWind,uLamps};
const PARS=`varying vec3 vWP;uniform float uTime,uNight,uStorm;uniform vec3 uSunDir,uSunCol;uniform vec4 uLamps[${MAXL}];
vec3 lampGlow(vec3 p,vec3 N){vec3 s=vec3(0.);float dl_=dot(p-cameraPosition,p-cameraPosition),nk_=max(uNight,.17*(1.-smoothstep(900.,1900.,dl_)));if(nk_>.01&&(uNight<.02||dot(p.xz,p.xz)<30000.||dl_<9000.)){float a=0.;for(int i=0;i<${MAXL};i++){vec3 d=uLamps[i].xyz-p;float q=dot(d,d);if(q<220.){float w=1.-q/220.;a+=uLamps[i].w*w*w*(.35+.65*max(dot(N,d)*inversesqrt(q+.01),0.))/(1.+q*.22);}}s=vec3(1.,.56,.22)*a*nk_*2.3;}return s;}
uniform highp sampler3D uCave;uniform vec3 uCaveO,uCaveS;
vec4 caveS(vec3 p){vec3 q=(p-uCaveO)/uCaveS;if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return vec4(0.,0.,0.,1.);vec4 c=textureLod(uCave,q,0.);c.rgb*=c.rgb*4.;return c;}
vec4 caveLit(vec3 p,vec3 N){vec4 a=caveS(p+N*1.75);if(a.a>.995)return a;vec4 b=caveS(p+N*.3);float la=dot(a.rgb,vec3(.33)),lb=dot(b.rgb,vec3(.33));a.rgb*=.42+.95*smoothstep(-.28,.42,(la-lb)/(lb+.012));a.rgb*=.96+.04*sin(uTime*5.+p.x*.4);return a;}
`;
/** shared onBeforeCompile glue: adds vWP and the lamp glow + hooks */
export function patch(mat,key,o={}){
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,uni,o.uniforms||{});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;uniform float uTime,uStorm;uniform vec2 uWind;'+(o.vpars||''))
      .replace('#include <begin_vertex>','#include <begin_vertex>\n#if defined(USE_BATCHING)&&defined(USE_COLOR_ALPHA)\nvColor*=vec4(4.,4.,4.,0.);vColor.a=1.;\n#endif\n'+(o.vert||''))
      .replace('#include <project_vertex>',`#include <project_vertex>
      vec4 wP4=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wP4=instanceMatrix*wP4;
      #endif
      vWP=(modelMatrix*wP4).xyz;`);
    let f=s.fragmentShader.replace('#include <common>','#include <common>\n'+PARS+(o.pars||''));
    if(o.map!==undefined)f=f.replace('#include <map_fragment>',o.map);
    if(o.col)f=f.replace('#include <color_fragment>','#include <color_fragment>\n'+o.col);
    if(o.rough)f=f.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+o.rough);
    if(o.normB)f=f.replace('#include <normal_fragment_begin>',o.normB);
    f=f.replace('#include <normal_fragment_maps>',(o.norm!==undefined?o.norm:'#include <normal_fragment_maps>')+(o.normAdd||''));
    f=f.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      vec3 nWc=inverseTransformDirection(normal,viewMatrix);vec4 cv=caveLit(vWP,nWc);
      totalEmissiveRadiance+=diffuseColor.rgb*(lampGlow(vWP,nWc)*step(.5,cv.a)+cv.rgb);`+(o.emis||''));
    f=f.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse*=cv.a;reflectedLight.indirectDiffuse*=cv.a;reflectedLight.directSpecular*=cv.a;reflectedLight.indirectSpecular*=cv.a;'+(o.lend||''));
    s.fragmentShader=f};
  mat.customProgramCacheKey=()=>'land_'+key;return mat}

/* ---- every surface lives in two layered textures: tA = colour + height, tB = bump xy + roughness ---- */
export const TEX={plaster:0,timber:1,planks:2,stone:3,tile:4,thatch:5,cloth:6,metal:7,rope:8,sand:9,grass:10,dirt:11,cobble:12,rock:13,brick:14,coral:15,ashlar:16,slate:17,copper:18,cut:19};
const GLIB=`precision highp float;varying vec2 vUv;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float tn(vec2 p,vec2 T){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(mod(i,T)),hash(mod(i+vec2(1,0),T)),f.x),mix(hash(mod(i+vec2(0,1),T)),hash(mod(i+vec2(1,1),T)),f.x),f.y);}
float tfbm(vec2 p,vec2 T){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*tn(p,T);p*=2.;T*=2.;a*=.5;}return v/.96875;}
`;
function bakeLayers(renderer,bp,size=512){const keys=Object.keys(TEX),n=keys.length,o={depthBuffer:false,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,magFilter:THREE.LinearFilter,minFilter:THREE.LinearMipmapLinearFilter,anisotropy:8,generateMipmaps:false},A=new THREE.WebGLArrayRenderTarget(size,size,n,{...o,colorSpace:THREE.SRGBColorSpace}),B=new THREE.WebGLArrayRenderTarget(size,size,n,o);
  const sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));q.frustumCulled=false;sc.add(q);const vs='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',old=renderer.getRenderTarget(),e=(1/size).toFixed(6);
  const todo=[];keys.forEach((k,i)=>{const last=i==n-1,b=((bp[k]||1)*size/256).toFixed(3),run=(rt,main)=>{const m=new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:GLIB+VOR+S[k]+main,depthTest:false,toneMapped:false});todo.push([m,()=>{q.material=m;rt.texture.generateMipmaps=last;renderer.setRenderTarget(rt,i);renderer.render(sc,cam);m.dispose()}])};
    run(A,'void main(){vec3 c;float h,r;surf(vUv,c,h,r);c=clamp(c,0.,1.);gl_FragColor=vec4(mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)),clamp(h,0.,1.));}');
    run(B,`float H(vec2 u){vec3 c;float h,r;surf(fract(u),c,h,r);return h;}void main(){float e=${e};vec3 c;float h,r;surf(vUv,c,h,r);float x=H(vUv+vec2(e,0))-H(vUv-vec2(e,0)),y=H(vUv+vec2(0,e))-H(vUv-vec2(0,e));vec3 n=normalize(vec3(-x*${b},-y*${b},.1));gl_FragColor=vec4(n.xy*.5+.5,clamp(r,0.,1.),1.);}`)});
  kick(renderer,todo.map(t=>t[0]));for(const t of todo)t[1]();renderer.setRenderTarget(old);q.geometry.dispose();return{A:A.texture,B:B.texture}}
const LPARS='uniform highp sampler2DArray tA,tB;uniform sampler2D tNoise;vec3 nB(vec4 b){vec2 n=b.xy*2.-1.;return vec3(n,sqrt(max(0.,1.-dot(n,n))));}\n';
/** tangent frame from the screen derivatives of the uv */
const TF='mat3 tFrame(vec3 eye,vec3 N,vec2 uv){vec3 q0=dFdx(eye),q1=dFdy(eye);vec2 s0=dFdx(uv),s1=dFdy(uv);vec3 a=cross(q1,N),b=cross(N,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float d=max(dot(T,T),dot(B,B)),k=d==0.?0.:inversesqrt(d);return mat3(T*k,B*k,N);}\n';
const LV={vpars:'attribute vec4 aC;varying vec3 vC;flat varying float vL;varying vec2 vQ;',vert:'vC=aC.rgb*aC.rgb/65025.;\n#ifdef USE_INSTANCING_COLOR\nvC*=instanceColor;\n#endif\nvL=aC.a;vQ=uv;'},LF='varying vec3 vC;flat varying float vL;varying vec2 vQ;';
/** layered outdoor material: world_batch LAY picks the layer per part */
function uberMat(u){const m=patch(new THREE.MeshStandardMaterial({roughness:1,metalness:0}),'uber',{uniforms:u,vpars:LV.vpars,pars:LPARS+TF+LF+'float mtl=0.;vec3 brT=vec3(1.,0.,0.);float brK=0.;',
    vert:LV.vert+'if(vL>5.5&&vL<6.5)transformed.xz+=vec2(sin(uTime*1.7+position.x*1.3+position.z),cos(uTime*1.4+position.z*1.1))*.018*smoothstep(1.4,2.6,position.y);',
    map:`float tl=vL>11.5?vL+2.:vL>9.5?-1.:vL>8.5?7.:vL;vec4 ta=vec4(1.,1.,1.,.5),tb=vec4(.5,.5,.9,1.);if(tl>-.5){ta=texture(tA,vec3(vQ,tl));tb=texture(tB,vec3(vQ,tl));}float rgh=tb.b;vec3 K=ta.rgb*vC;float up=inverseTransformDirection(normalize(vNormal),viewMatrix).y;float rain=uStorm*smoothstep(.1,.7,up);
     if(vL<.5){float hh=vQ.y*4.;float n=texture2D(tNoise,vWP.xz*.11+vWP.y*.07).r,n2=texture2D(tNoise,vec2(dot(vWP.xz,vec2(.31,.27)),vWP.y*.03)).b;float d=1.-smoothstep(-.1,1.1+n*.8,hh);K*=mix(vec3(1.),vec3(.62,.54,.43),d*.75);K*=mix(.80,1.06,n2*.6+n*.4);}
     else if(vL<1.5){}
     else if(vL<2.5){float n=texture2D(tNoise,vWP.xz*.09+vWP.y*.05).g;K*=.72+.52*n;float w=1.-smoothstep(.1,.9,vWP.y);K*=mix(vec3(1.),vec3(.36,.38,.3),w);rgh=mix(rgh,.42,max(w,rain*.8));K*=1.-.28*rain;}
     else if(vL<3.5){float n=texture2D(tNoise,vWP.xz*.07+vWP.y*.11).r;float w=1.-smoothstep(.3,1.+n*.5,vWP.y);K*=mix(vec3(1.),vec3(.34,.38,.29),w);float g=smoothstep(.55,.8,n)*step(.3,vWP.y);K=mix(K,K*vec3(.84,.88,.70),g*.7);rgh=mix(rgh,.35,1.-smoothstep(.2,1.,vWP.y));float damp=smoothstep(.7,.95,up)*smoothstep(.62,.30,ta.a)*.6;K*=1.-.30*max(damp,rain);rgh=mix(rgh,.38,max(damp*.7,rain));}
     else if(vL<4.5){float n=texture2D(tNoise,vWP.xz*.06).r;K*=.74+.5*n;K*=1.-.22*rain;rgh=mix(rgh,.4,rain);}
     else if(vL>6.5&&vL<9.5&&tl>6.5&&tl<7.5){bool au=vL>8.5;mtl=au?.9:.62;float age=texture2D(tNoise,vWP.xz*.9+vWP.y*vec2(.7,.53)).r;float pit=smoothstep(.52,.8,age);if(!au){K=mix(K,K*vec3(.95,.62,.42)*.8,pit*.55);}else K=mix(K,vec3(.16,.27,.20)*(.6+age),pit*.45);mtl*=1.-pit*.6;rgh=au?rgh*.55:rgh;rgh=mix(rgh,.85,pit*.7);brK=(1.-pit)*(au?1.1:.8);}
     else if(vL>11.5){/* dressed walls and roofs added for the towns */float n=texture2D(tNoise,vWP.xz*.08+vWP.y*.09).r,n2=texture2D(tNoise,vec2(dot(vWP.xz,vec2(.31,.27)),vWP.y*.04)).b;K*=.80+.18*n+.14*n2;if(up<.4){float w=1.-smoothstep(.3,1.+n*.5,vWP.y);K*=mix(vec3(1.),vec3(.42,.44,.34),w);}else{K*=1.-.24*rain;rgh=mix(rgh,.36,rain);}if(vL>15.5&&vL<16.5)mtl=.35;}
     else if(vL>10.5){K=vec3(.045,.06,.07);rgh=.12;}else if(vL>9.5&&vL<10.5)rgh=.3;
     diffuseColor.rgb=K;`,
    rough:'roughnessFactor=rgh;',norm:'metalnessFactor=mtl;if(tl>-.5){mat3 tf=tFrame(-vViewPosition,normal,vQ);brT=tf[0];normal=normalize(tf*nB(tb));}',
    emis:`if(vL>10.5&&vL<11.5){vec3 gl=vC*1.15;float fl=.86+.14*sin(uTime*(5.+gl.g*4.)+gl.g*40.)*sin(uTime*2.3+gl.g*17.);totalEmissiveRadiance+=mix(vec3(1.,.42,.11),vec3(1.,.60,.26),gl.b)*gl.r*max(uNight,.36)*fl*2.0;}
      else if(vL>9.5&&vL<10.5)totalEmissiveRadiance+=vC*mix(1.5,3.4,uNight)*(.9+.1*sin(uTime*7.+vWP.x*9.+vWP.z*5.));else if(vL>5.5&&vL<6.5)totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*(1.-uNight)*.06;`,
    /* turned and brushed metal throws a long thin highlight across its grain */
    lend:'if(brK>0.){vec3 Ls=normalize((viewMatrix*vec4(uSunDir,0.)).xyz),Hs=normalize(Ls+normalize(vViewPosition));float th=dot(normalize(brT),Hs),nl=max(dot(normal,Ls),0.),sh=clamp(dot(reflectedLight.directDiffuse,vec3(.33))/max(dot(diffuseColor.rgb*uSunCol,vec3(.33))*nl*.18*(1.-metalnessFactor)+.0005,.0001),0.,1.);reflectedLight.directSpecular+=uSunCol*diffuseColor.rgb*brK*pow(sqrt(max(0.,1.-th*th)),70.)*nl*sh*.42;}'});return m}
/** layered indoor material: shop lamps day and night, only a part of the sky. Set up by townMats once its lamp uniform exists */
export function innerMat(M,uShop,GLOW){return M.iuber=patch(new THREE.MeshStandardMaterial({roughness:1,metalness:0,side:THREE.DoubleSide}),'iuber',{uniforms:{...M._lu,uShop},vpars:LV.vpars,vert:LV.vert,pars:LPARS+TF+LF+GLOW,
    map:`float tl=vL<11.5?vL:vL>18.5?(vL<21.5?vL-5.:19.):vL>15.5&&vL<16.5?2.:-1.;vec4 ta=vec4(1.),tb=vec4(.5,.5,.86,1.);if(tl>-.5){ta=texture(tA,vec3(vQ,tl));tb=texture(tB,vec3(vQ,tl));}float rgh=vL<11.5||vL>18.5?tb.b:vL<12.5?.93:vL<13.5?.86:vL<14.5?.28:vL<15.5?.9:vL<16.5?.4:vL<17.5?.2:.4,mtl=vL>13.5&&vL<14.5?.45:0.;vec3 K=ta.rgb*vC;
     if(vL>11.5&&vL<12.5){float n=texture2D(tNoise,vWP.xz*.13+vWP.y*vec2(.11,.17)).r,n2=texture2D(tNoise,vWP.zx*.61+vWP.y*.47).g;K*=.80+.24*n+.12*n2;}diffuseColor.rgb=K;`,
    rough:'roughnessFactor=rgh;',norm:'metalnessFactor=mtl;if(tl>-.5){vec3 mn=nB(tb);mn.xy*=faceDirection;normal=normalize(tFrame(-vViewPosition,normal,vQ)*mn);}',
    emis:`cv.a*=.61;totalEmissiveRadiance+=diffuseColor.rgb*shopGlow(vWP,nWc)*1.25;if(vL>17.5&&vL<18.5)totalEmissiveRadiance+=vC*(1.7+.12*sin(uTime*6.+vWP.x*9.+vWP.z*5.));else if(vL>14.5&&vL<15.5){float n=texture2D(tNoise,vWP.xz*.5+vWP.y*vec2(.37,.53)).r;totalEmissiveRadiance+=diffuseColor.rgb*(.15+.05*n);}`})}

const ROCKFN=`uniform highp sampler2DArray tA,tB;uniform sampler2D tNoise;
#define RK(u) texture(tA,vec3(u,13.)).rgb
#define RN(u) (texture(tB,vec3(u,13.)).xy*2.-1.)
void triRock(vec3 p,vec3 N,out vec3 c,out vec3 nW){vec3 b=pow(abs(N),vec3(6.));b/=b.x+b.y+b.z;vec3 q=p*.15,q2=p*.62+.37;
 c=RK(q.zy)*b.x+RK(q.xz)*b.y+RK(q.xy)*b.z;
 vec3 d=RK(q2.zy)*b.x+RK(q2.xz)*b.y+RK(q2.xy)*b.z;c*=.62+d*2.1;
 vec2 nx=RN(q.zy)+.6*RN(q2.zy),ny=RN(q.xz)+.6*RN(q2.xz),nz=RN(q.xy)+.6*RN(q2.xy);
 nW=normalize(N+vec3(0.,nx.y,nx.x)*b.x+vec3(ny.x,0.,ny.y)*b.y+vec3(nz.x,nz.y,0.)*b.z);
 float st=texture2D(tNoise,vec2(p.x*.013+p.z*.017,p.y*.11)).g;float m=texture2D(tNoise,p.xz*.021+p.y*.013).r;
 c*=mix(vec3(.78,.76,.74),vec3(1.16,1.10,1.0),st);c=mix(c,c*vec3(1.12,.98,.80),m*.8);
 float drip=texture2D(tNoise,vec2(dot(p.xz,vec2(.09,.083)),p.y*.012)).b;c*=mix(1.,.62+.6*drip,(1.-b.y)*.8);
 /* tide line: a dark wet band, green weed under it, pale barnacles above */
 float wet=1.-smoothstep(.35,1.7+drip,p.y);c*=mix(vec3(1.),vec3(.40,.40,.36),wet);
 float wd=smoothstep(.15,-.5,p.y+drip*.9-.5)*(1.-b.y*.4);c=mix(c,vec3(.07,.11,.035)*(.6+m),wd*.62);float bn=smoothstep(.55,.95,p.y+m*.5)*smoothstep(2.1,1.3,p.y+st*.6)*smoothstep(.60,.72,d.g*1.2+drip*.25);c=mix(c,vec3(.55,.53,.47),bn*.35);}
`;
export function makeMats(renderer){
  const T={},bp={sand:.9,grass:1.5,rock:2.6,dirt:1.6,cobble:2.2,plaster:.65,timber:1.2,planks:1.5,stone:2.2,tile:2.0,thatch:1.8,cloth:.7,metal:.9,rope:1.4,brick:1.7,coral:1.7,ashlar:1.3,slate:1.8,copper:1.1,cut:.7};
  T.noise=bakeTex(renderer,{read:true,size:256,glsl:VOR+S.noise,bump:1,aniso:8});T.noise.map.colorSpace=THREE.NoColorSpace;T.noise.map.needsUpdate=true;
  const LT=bakeLayers(renderer,bp),M={},nz={tNoise:{value:T.noise.map},tA:{value:LT.A},tB:{value:LT.B}};M._lu=nz;Object.defineProperty(M,'_lu',{enumerable:false});
  M.uber=uberMat(nz);
  // net
  {const n=64,d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=Math.abs(((x+y)%16)-8),b=Math.abs(((x-y+64)%16)-8),k=(y*n+x)*4,l=Math.min(8-a,8-b);d[k]=150;d[k+1]=128;d[k+2]=92;d[k+3]=l<1.5?255:l<2.4?120:0}
   const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;
   M.net=patch(new THREE.MeshStandardMaterial({map:t,alphaTest:.3,side:THREE.DoubleSide,roughness:1,vertexColors:true}),'net')}
  const ru=nz;
  M.rock=patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,envMapIntensity:.8}),'rock',{uniforms:ru,pars:ROCKFN,
    map:'vec3 rN=inverseTransformDirection(normalize(vNormal),viewMatrix),rC,rW;triRock(vWP,rN,rC,rW);diffuseColor.rgb=rC;',
    col:`{float n=texture2D(tNoise,vWP.xz*.09).g;float m=smoothstep(.62,.86,rW.y*.5+rN.y*.5+(n-.5)*.5)*smoothstep(3.,5.,vWP.y)*step(.95,vColor.b)*step(vColor.b,1.01);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.15,.035)*(.6+n),m*.85);}`,
    rough:'roughnessFactor=mix(.4,.9,smoothstep(.3,1.6,vWP.y));',norm:'normal=normalize((viewMatrix*vec4(rW,0.)).xyz);'});
  // crag: SDF rock. vertex colour r = ambient occlusion, g = outside (grows moss)
  M.crag=patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,envMapIntensity:.8}),'crag',{uniforms:ru,pars:ROCKFN+'vec3 cragC;',
    map:'vec3 rN=inverseTransformDirection(normalize(vNormal),viewMatrix),rW;triRock(vWP,rN,cragC,rW);',
    col:`{float n=texture2D(tNoise,vWP.xz*.05).g,n2=texture2D(tNoise,vWP.xz*.31).r;float m=smoothstep(.60,.84,rN.y*.8+rW.y*.2+(n-.5)*.45)*smoothstep(3.,6.,vWP.y)*vColor.g;float ao=vColor.r;cragC*=mix(vec3(1.),vec3(.86,.92,1.0),1.-vColor.g);cragC*=mix(vec3(.42,.36,.33),vec3(1.12),ao);
      float lich=smoothstep(.66,.8,texture2D(tNoise,vec2(dot(vWP.xz,vec2(.05,.06)),vWP.y*.07)).r)*vColor.g;cragC=mix(cragC,cragC*vec3(.80,.92,.52),lich*.6);
      vec3 gr=mix(vec3(.10,.155,.035),vec3(.21,.25,.07),n2)*(.55+.8*n);diffuseColor.rgb=mix(cragC,gr*ao,m*.95);}`,
    rough:'roughnessFactor=mix(.4,.92,smoothstep(.3,1.6,vWP.y));',norm:'normal=normalize((viewMatrix*vec4(rW,0.)).xyz);'});
  // glow: crystals, fungi, coral, lantern flames; always lit
  M.glow=patch(new THREE.MeshStandardMaterial({vertexColors:true,color:0x777777,roughness:.22,envMapIntensity:.7,side:THREE.DoubleSide}),'glow',{emis:`{vec3 vd=normalize(cameraPosition-vWP);float fr=pow(max(1.-abs(dot(vd,nWc)),0.),2.);float mx=max(vColor.r,max(vColor.g,vColor.b));totalEmissiveRadiance+=vColor.rgb*vColor.rgb/max(mx,.05)*(.50+.55*fr+.07*sin(uTime*1.3+vWP.x+vWP.z*.7))*smoothstep(.02,.5,mx)*(1.+4.6*step(vColor.b*1.6,vColor.r)*smoothstep(.75,1.,mx));}`});
  const V0='varying vec3 vW;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',shU={uTime:G.uTime,uNight:G.uNight,uSunCol:G.uSunCol,uSunDir:G.uSunDir,uStorm:G.uStorm,...caveU,...nz};
  const NF='uniform sampler2D tNoise;uniform float uTime,uNight,uStorm;uniform vec3 uSunCol;varying vec3 vW;varying vec2 vU;uniform highp sampler3D uCave;uniform vec3 uCaveO,uCaveS;float vis(vec3 p){vec3 q=(p-uCaveO)/uCaveS;if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;return textureLod(uCave,q,0.).a;}';
  M.pool=new THREE.ShaderMaterial({uniforms:shU,vertexShader:V0,transparent:true,depthWrite:false,fragmentShader:NF+`
    float ca(vec2 p){float a=texture2D(tNoise,p*.09+uTime*.012).r,b=texture2D(tNoise,p*.13-uTime*.015).g;return pow(max(1.-abs(a-b)*3.2,0.),5.);}
    void main(){vec3 v=normalize(cameraPosition-vW);float f=pow(max(1.-max(v.y,0.),0.),3.);float in_=1.-smoothstep(.3,.9,vis(vW+vec3(0.,1.,0.)));float c=clamp(ca(vW.xz*1.6),0.,1.);vec2 q=vU-.5;float ed=smoothstep(.5,.36,length(q));
     vec3 lit=mix(vec3(.05,.42,.42),vec3(.22,.95,.86),c*.7+.15);vec3 day=mix(vec3(.03,.20,.20),vec3(.12,.46,.44),c*.5)*(.25+.75*(1.-uNight))+f*vec3(.35,.48,.55)*(1.-uNight*.85);gl_FragColor=vec4(mix(day,lit*(1.0+.35*f),in_),mix(.62,.80,f)*mix(.75,1.,ed));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`});
  M.fall=new THREE.ShaderMaterial({uniforms:shU,vertexShader:V0,transparent:true,depthWrite:false,side:THREE.DoubleSide,fragmentShader:NF+`
    void main(){float y=1.-vU.y;float a=texture2D(tNoise,vec2(vU.x*.55,y*.22-uTime*.33)).r,b=texture2D(tNoise,vec2(vU.x*1.5+.3,y*.5-uTime*.62)).g,s=a*.55+b*.45;float e=smoothstep(0.,.18+.1*b,vU.x)*smoothstep(1.,.82-.1*a,vU.x);float w=smoothstep(.38,.72,s+.16*y);
     vec3 c=mix(vec3(.20,.42,.46),vec3(.78,.86,.88),w);c*=mix(1.,.14,uNight)*(1.-uStorm*.3);gl_FragColor=vec4(c,e*mix(.45,.95,w)*smoothstep(0.,.04,y));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`});
  M.ray=new THREE.ShaderMaterial({uniforms:shU,vertexShader:'varying vec3 vW,vN;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fragmentShader:NF+`varying vec3 vN;
    void main(){vec3 v=normalize(cameraPosition-vW);float e=pow(abs(dot(normalize(vN.xz),normalize(v.xz+1e-5))),2.2);float n=texture2D(tNoise,vec2(vU.x*1.5,uTime*.006)).r*.6+texture2D(tNoise,vec2(vU.x*4.+uTime*.004,vU.y*.05)).g*.4;float a=e*smoothstep(0.,.22,vU.y)*(.25+.75*vU.y)*smoothstep(.25,.75,n)*smoothstep(1.5,6.,distance(cameraPosition,vW));
     vec3 c=mix(vec3(1.,.90,.66),vec3(.35,.48,.75)*.35,uNight)*(1.-uStorm*.7);gl_FragColor=vec4(c*a*.26,1.);}`});
  M.halo=new THREE.ShaderMaterial({uniforms:shU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`attribute vec3 aC;attribute vec2 aD;varying vec3 vC;varying vec2 vU;uniform float uTime,uNight;void main(){vU=uv*2.-1.;vec3 p=position;float f=1.;if(aD.y>1.5){p+=vec3(sin(uTime*.21+p.y*3.)*.8,mod(uTime*.05+p.x,1.)*.8,cos(uTime*.17+p.x*2.)*.8);f=.5+.5*sin(uTime*.9+p.x*9.);f*=1.-uNight*.8;}else{f=.92+.08*sin(uTime*6.+p.x*5.);if(aD.y>.5)f*=.42+.58*uNight;}
      vec4 m=viewMatrix*vec4(p,1.);f*=1.-smoothstep(90.,170.,-m.z);f*=smoothstep(.3,2.,-m.z);vC=aC*f;m.xy+=vU*aD.x*.5;m.z+=.3;gl_Position=projectionMatrix*m;if(f<.003)gl_Position=vec4(0.,0.,2.,1.);}`,
    fragmentShader:'varying vec3 vC;varying vec2 vU;void main(){float d=length(vU);if(d>1.)discard;float a=1.-d;gl_FragColor=vec4(vC*(a*a*.8+pow(a,6.)*1.2),1.);}'});
  M.sign2=patch(new THREE.MeshStandardMaterial({map:sign2Tex(),vertexColors:true,roughness:.85}),'sign2');M.map=patch(new THREE.MeshStandardMaterial({map:mapTex(),vertexColors:true,roughness:.9}),'mapt');
  // terrain: aSplat = grass, path, rock, cobble
  const uDig={value:[0,1,2].map(()=>new THREE.Vector4())};M.terrain=patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,envMapIntensity:.8}),'terrain',{uniforms:{...ru,uDig},
    vpars:'attribute vec4 aSplat;varying vec4 vSp;',vert:'vSp=aSplat;',
    pars:ROCKFN+`uniform vec4 uDig[3];varying vec4 vSp;
#define CT(l,u) texture(tA,vec3(u,l)).rgb
#define NT(l,u) (texture(tB,vec3(u,l)).xy*2.-1.)
     float caus(vec2 p){float t=uTime*.30;vec2 i=p;float c=1.;for(int n=0;n<4;n++){float k=t*(1.-3.5/float(n+1));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)*200.),p.y/(cos(i.y+k)*200.)));}c/=4.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}`,
    map:`if(vSp.x>-.5)for(int i=0;i<3;i++){vec4 d=uDig[i];if(d.w>.5&&max(abs(vWP.x-d.x),abs(vWP.z-d.y))<d.z)discard;}vec3 tN=inverseTransformDirection(normalize(vNormal),viewMatrix),nW=tN;float rgh=.95,pdl=0.;{vec2 p=vWP.xz;vec3 n1=texture2D(tNoise,p*.017).rgb,n2=texture2D(tNoise,p*.21).rgb;float n=n1.g*.5+n2.r*.5;
     mat2 R=mat2(.8,.6,-.6,.8);vec2 q=R*p;
     vec3 c=mix(CT(9.,p*.36),CT(9.,q*.11),.45);vec2 nn=NT(9.,p*.36)*.42;
     /* grass takes the sand blade by blade: its own height decides who shows at the border. Between them lie dry thatch and bare earth */
     float g0=vSp.x+(n-.5)*.75,g=0.;
     if(g0>.16){vec4 ga=texture(tA,vec3(p*.42,10.)),gb=texture(tA,vec3(q*.13,10.));float gh=ga.a*.6+gb.a*.4;g=smoothstep(.42,.58,g0+(gh-.5)*.42);
      vec3 gc=mix(ga.rgb,gb.rgb,.4);gc*=mix(vec3(.72,.82,.62),vec3(1.38,1.22,.80),n1.r);float n3=texture2D(tNoise,q*.063+.4).b,wear=smoothstep(.56,.78,n3*.6+n2.g*.4+(.5-gh)*.35);
      vec3 ea=texture(tA,vec3(p*.33,11.)).rgb*vec3(.62,.60,.52);gc=mix(gc,ea,wear*.62);gc=mix(gc,gc*vec3(1.35,1.12,.72)+vec3(.012,.008,0.),smoothstep(.50,.72,n2.b*.5+n1.g*.5)*.55);gc*=.84+.32*gh;
      float rim=smoothstep(.20,.46,g0)*(1.-g);c=mix(c,mix(c,ea*1.5,.6),rim*(.35+.5*n2.r));c=mix(c,gc,g);nn=mix(nn,NT(10.,p*.42)*(1.+.3*wear),g);}
     float d=smoothstep(.38,.62,vSp.y+(n-.5)*.6);
     if(d>.003){vec3 dc=CT(11.,p*.4);vec2 dn=NT(11.,p*.4);float k=smoothstep(.35,.65,vSp.w+(n-.5)*.5);if(k>.003){vec4 ca=texture(tA,vec3(p*.36,12.)),cb=texture(tB,vec3(p*.36,12.));vec2 cn=cb.xy*2.-1.;float damp=smoothstep(.30,.85,n1.b*.6+n2.g*.4)*.5;damp=max(damp,uStorm);
        /* damp joints, worn dry crowns, and small puddles that stand in the low places and find the sky */float jt=smoothstep(.50,.16,ca.a),lo=texture2D(tNoise,p*.052+.31).g;float pd=smoothstep(.02,.10,(lo-.75)*1.5+uStorm*.42-ca.a*.34+.05)*smoothstep(.965,.985,tN.y);
        vec3 cc=ca.rgb*mix(1.,.52,jt*damp)*(1.-.24*uStorm);float cr=mix(max(cb.b,.8),.5,jt*damp);cr=mix(cr,.30,uStorm*.8);cc=mix(cc,cc*vec3(.42,.42,.42),pd);cn*=1.-smoothstep(0.,.6,pd)*.97;cr=mix(cr,mix(.10,.42,smoothstep(9.,34.,distance(cameraPosition,vWP))*(1.-uStorm)),smoothstep(.45,1.,pd));cr=max(cr,min(.9,length(fwidth(cn))*1.1));dc=mix(dc,cc,k);dn=mix(dn,cn,k);rgh=mix(rgh,cr,k*d);pdl=pd*k*d;}
      dc*=.80+.34*n1.r;c=mix(c,dc,d);nn=mix(nn,dn,d);}
     nW=normalize(tN+vec3(nn.x,0.,nn.y));
     float r=smoothstep(.40,.60,max(vSp.z,smoothstep(.80,.62,tN.y))+(n-.5)*.5);
     if(r>.003){vec3 rc,rn;triRock(vWP,tN,rc,rn);c=mix(c,rc,r);nW=normalize(mix(nW,rn,r));}
     float y=vWP.y+(n1.b-.5)*.35;float wet=(1.-smoothstep(.12,.62,y))*(1.-r);c*=mix(vec3(1.),vec3(.60,.55,.49),wet);rgh=mix(rgh,.38,wet*smoothstep(-.3,.15,y));
     c*=.88+.24*n1.r;
     if(vWP.y<.2){float dp=-vWP.y;float weed=smoothstep(.60,.78,n1.r*.65+n2.g*.35)*smoothstep(1.2,3.,dp);c=mix(c,vec3(.09,.13,.08),weed*.75);c+=c*caus(mod(p*1.1,6.2831)-250.)*1.3*(1.-uNight)*(1.-uStorm*.8)*smoothstep(0.,.5,dp)*exp(-dp*.16);
       /* ripples the swell has combed into the sand, and the light the water keeps */
       float cd=distance(cameraPosition,vWP),rk=smoothstep(.05,.45,dp)*(1.-smoothstep(7.,14.,dp))*(1.-smoothstep(16.,38.,cd))*(1.-r)*(1.-weed*.6);if(rk>.01){float rw=dot(p,vec2(.52,.85))*13.+n1.r*16.+n2.g*3.4+sin(dot(p,vec2(-.85,.52))*1.7)*1.6,rs=sin(rw);c*=1.+rk*(.17*rs-.05);nW=normalize(nW+vec3(.52,0.,.85)*cos(rw)*.34*rk);}
       if(cameraPosition.y>.02)c*=mix(vec3(1.),exp(-vec3(.30,.052,.034)*dp*1.5),smoothstep(0.,.3,dp));}
     diffuseColor.rgb=c;}`,
    rough:'roughnessFactor=rgh;',norm:'normal=normalize((viewMatrix*vec4(nW,0.)).xyz);'});
  M.terrain.userData.dig=uDig;
  return{M,T}
}
/** sign + flag atlas, 1024x512 */
export function signTex(){const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d'),R=rng(5);
  const board=(X,Y,W,H,bg,fg,l1,l2,icon)=>{x.save();x.translate(X,Y);x.fillStyle=bg;x.fillRect(0,0,W,H);for(let i=0;i<160;i++){x.fillStyle=`rgba(${R()<.5?'0,0,0':'255,230,180'},${R()*.09})`;x.fillRect(0,R()*H,W,1+R()*3)}
    x.strokeStyle=fg;x.lineWidth=5;x.strokeRect(12,12,W-24,H-24);x.lineWidth=2;x.strokeRect(20,20,W-40,H-40);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';
    x.font=`bold ${l2?46:54}px Georgia,serif`;x.fillText(l1,W/2,l2?H*(icon?.66:.36):H*.5,W-60);if(l2){x.font='bold 46px Georgia,serif';x.fillText(l2,W/2,H*(icon?.85:.68),W-60)}
    if(icon){x.translate(W/2,H*.31);x.lineWidth=9;x.lineCap='round';x.strokeStyle=fg;icon()}
    x.restore();x.globalCompositeOperation='source-over'};
  const lantern=()=>{x.beginPath();x.arc(0,-38,14,0,7);x.stroke();x.strokeRect(-24,-22,48,58);x.beginPath();x.ellipse(0,10,9,18,0,0,7);x.fillStyle='#f3a52c';x.fill();x.beginPath();x.moveTo(-60,52);x.quadraticCurveTo(-30,34,0,52);x.quadraticCurveTo(30,70,60,52);x.stroke()};
  board(0,0,340,340,'#17343a','#e6c27a','INN','& DRINKS',lantern);
  board(340,0,512,128,'#3a2416','#e8d3a0','VOYAGES');board(340,128,512,128,'#4a1c18','#ecd7a6','SHIPS');
  board(340,256,512,128,'#23331f','#e9d9a8','SUPPLIES');board(0,340,340,172,'#2a2430','#e2c98c','THE GILDED','COMPASS');board(340,384,512,128,'#5a4022','#f0dfb2','PORT HAVEN');
  // flag cell (852..1024,0..256): own colony ensign
  x.fillStyle='#e9e0cc';x.fillRect(852,0,172,256);x.fillStyle='#9c2f2a';x.fillRect(852,0,172,86);x.fillStyle='#24506a';x.fillRect(852,170,172,86);x.fillStyle='#d9a441';x.beginPath();x.arc(938,128,26,0,7);x.fill();
  // navy ensign and the black flag share the free cell below
  x.fillStyle='#223a63';x.fillRect(852,256,172,128);x.fillStyle='#efe6d0';x.fillRect(852,308,172,24);x.fillRect(900,256,24,128);x.fillStyle='#b23a2e';x.fillRect(852,314,172,12);x.fillRect(906,256,12,128);x.fillStyle='#d9b24a';x.beginPath();x.arc(984,284,11,0,7);x.fill();
  x.fillStyle='#17161a';x.fillRect(852,384,172,128);x.save();x.translate(940,436);x.fillStyle='#e6dfcf';x.strokeStyle='#e6dfcf';x.lineWidth=7;x.lineCap='round';for(const s of[-1,1]){x.beginPath();x.moveTo(-40*s,50);x.quadraticCurveTo(6*s,30,38*s,2);x.stroke()}x.beginPath();x.ellipse(0,-4,24,23,0,0,7);x.fill();x.fillRect(-13,10,26,17);x.fillStyle='#17161a';for(const s of[-1,1]){x.beginPath();x.ellipse(s*9.5,-1,6.5,7.5,0,0,7);x.fill();x.fillRect(s*5-1,18,2.2,10)}x.beginPath();x.moveTo(0,7);x.lineTo(-3.5,14);x.lineTo(3.5,14);x.fill();x.restore();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
function sign2Tex(){const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d'),R=rng(15);[['FORT SOVEREIGN','#26364a','#e9d9a8'],["RUMRUNNER'S REST",'#4a2c18','#f0d39a'],["WIDOW'S WATCH",'#2a2022','#d8cbb4'],['TURN BACK','#5a4430','#a02a20']].forEach(([t,b,f],i)=>{const y=i*128;x.fillStyle=b;x.fillRect(0,y,512,128);for(let j=0;j<120;j++){x.fillStyle=`rgba(${R()<.5?'0,0,0':'255,230,180'},${R()*.10})`;x.fillRect(0,y+R()*126,512,1+R()*2)}x.strokeStyle=f;if(i<3){x.lineWidth=4;x.strokeRect(11,y+11,490,106)}x.fillStyle=f;x.textAlign='center';x.textBaseline='middle';x.font=`bold ${i==3?66:46}px Georgia,serif`;x.fillText(t,256,y+66,450)});const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
function mapTex(){const c=document.createElement('canvas');c.width=256;c.height=176;const x=c.getContext('2d'),R=rng(8);x.fillStyle='#d9c08a';x.fillRect(0,0,256,176);for(let i=0;i<500;i++){x.fillStyle=`rgba(${R()<.6?'110,70,30':'255,240,200'},${R()*.13})`;x.beginPath();x.arc(R()*256,R()*176,R()*9,0,7);x.fill()}x.strokeStyle='#4b3219';x.lineWidth=2;for(const[X,Y,q]of[[62,60,30],[150,44,20],[196,116,34],[100,132,18]]){x.beginPath();for(let i=0;i<=16;i++){const a=i/16*6.283,r=q*(.75+.35*Math.sin(a*3+X)*.6+R()*.12);x.lineTo(X+Math.cos(a)*r,Y+Math.sin(a)*r*.8)}x.closePath();x.stroke();x.fillStyle='rgba(120,90,40,.25)';x.fill()}x.setLineDash([6,5]);x.beginPath();x.moveTo(62,60);x.quadraticCurveTo(120,100,196,116);x.stroke();x.setLineDash([]);x.strokeStyle='#a3271c';x.lineWidth=5;x.beginPath();x.moveTo(188,108);x.lineTo(206,126);x.moveTo(206,108);x.lineTo(188,126);x.stroke();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
