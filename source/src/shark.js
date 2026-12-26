// Great whites (agent WORLD): one lofted mesh with a vertex-shader swim cycle, hinged jaws and twist; choreographed attacks, ambient fins, chum slicks.
import * as THREE from 'three';
import { clamp, lerp, sat, smooth, damp, angDiff, rng, noise2, G } from './util.js';
const PI=Math.PI,TAU=PI*2,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),R=Math.random,rr=(a,b)=>a+(b-a)*R();
const _a=V(),_b=V(),_c=V(),_q=new THREE.Quaternion(),_e=new THREE.Euler();
/* ================= mesh: +Z snout, 5.2 m, y=0 is the mid-line, dorsal fin tip y=1.34 ================= */
// z, top, bottom, half width
const PROF=[[2.66,.03,.02,.02],[2.61,.095,.055,.085],[2.5,.165,.09,.155],[2.33,.245,.125,.235],[2.1,.33,.18,.315],[1.8,.425,.36,.40],[1.45,.51,.50,.475],[1.05,.585,.575,.54],[.6,.625,.60,.565],[.1,.60,.585,.54],[-.45,.51,.48,.445],[-1,.37,.33,.32],[-1.5,.235,.20,.215],[-1.9,.145,.125,.155],[-2.2,.105,.095,.115],[-2.36,.10,.09,.05]];
const pf=(z,k)=>{let i=0;while(i<PROF.length-2&&z<PROF[i+1][0])i++;const a=PROF[i],b=PROF[i+1],p=PROF[Math.max(0,i-1)],n=PROF[Math.min(PROF.length-1,i+2)],h=b[0]-a[0],t=clamp((z-a[0])/h,0,1),m0=(b[k]-p[k])/((b[0]-p[0])||h)*h,m1=(n[k]-a[k])/((n[0]-a[0])||h)*h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b[k]+(t3-t2)*m1};
const ZC=1.50,ZF=2.30,gumW=.37,gumY=z=>-.215+.075*smooth(ZC,ZF,z);                    // mouth corner, front of the gum arc
const arc=s=>[gumW*Math.sign(s)*Math.pow(Math.abs(s),.80),ZC+(ZF-ZC)*(1-Math.pow(Math.abs(s),2.3))]; // s -1..1
let GEO=null;
function build(){const P=[],N=[],K=[],I=[];// K: part (0 skin 1 gum/mouth 2 tooth 3 eye), jaw weight, head weight
  const quad=(b,r,c,flip)=>{for(let i=0;i<r;i++)for(let j=0;j<c;j++){const a=b+i*(c+1)+j,e=a+1,d=a+c+1,f=d+1;flip?I.push(a,e,d,e,f,d):I.push(a,d,e,e,d,f)}};
  const grid=(rows,part,jw,flip)=>{const b=P.length/3,r=rows.length,c=rows[0].length;for(const w of rows)for(const p of w){P.push(...p);N.push(0,0,0);K.push(typeof part=='function'?part(p):part,jw?jw(p):0,smooth(1.0,1.75,p[2]))}quad(b,r-1,c-1,flip)};
  const mw=z=>z<ZC?0:z>ZF?0:gumW*Math.pow(1-(z-ZC)/(ZF-ZC),1/2.3*.80);
  // body: rounded-diamond sections; ahead of the mouth corner the underside is the palate
  {const zs=[];for(let i=0;i<=46;i++){const t=i/46;zs.push(2.66-5.02*(t<.4?t*.95*(.55+.45*t/.4)/1:0)-(t<.4?0:0))}zs.length=0;for(let i=0;i<=20;i++)zs.push(2.66-1.24*Math.pow(i/20,1.35));for(let i=1;i<=27;i++)zs.push(1.42-3.78*i/27);
    const rows=zs.map(z=>{const T=pf(z,1),B=pf(z,2),W=pf(z,3),w=[],n=30,m=smooth(ZC-.05,ZC+.07,z)*smooth(ZF+.10,ZF-.0,z);for(let j=0;j<=n;j++){const a=j/n*TAU,s=Math.sin(a),c=-Math.cos(a);/* a=0 keel, PI back */let x=W*Math.sign(s)*Math.pow(Math.abs(s),.94),y=(c>0?T:B)*Math.sign(c)*Math.pow(Math.abs(c),c>0?1.12:.92);
        if(m>0&&c<.25){const gy=gumY(z),k=smooth(.25,-.12,c)*m;const up=gy+.13*smooth(1.02,.72,Math.abs(x)/Math.max(.02,mw(Math.max(z,ZC+.001))));x=lerp(x,x*(c<-.3?1:1),k);y=lerp(y,Math.max(y,up),k)}
        // tail keels, snout flattening
        x*=1+.55*smooth(-1.5,-2.15,z)*Math.exp(-c*c*30);w.push([x,y,z])}return w});
    grid(rows,0,null,false)}
  // lower jaw: U-shaped scoop, hinged at the mouth corner
  {const rows=[],n=22,m=10;for(let i=0;i<=n;i++){const s=i/n*2-1,[ax,az]=arc(s),w=[];for(let j=0;j<=m;j++){const t=j/m; // outer lip -> under chin -> centre
        const q=1-t,bz=lerp(ZC-.35,az-.03,Math.pow(q,.55)),bx=ax*1.10*Math.pow(q,.62);const d=pf(Math.min(bz,1.9),2),y=lerp(gumY(az)-.02,-Math.min(d,.44-.25*smooth(ZC,ZF,bz))-.012+.09*smooth(ZC,ZC-.3,bz),Math.pow(Math.sin(t*PI/2),.75));w.push([bx,y,bz])}rows.push(w)}grid(rows,0,p=>1,true);
    const rr2=[];for(let i=0;i<=n;i++){const s=i/n*2-1,[ax,az]=arc(s),w=[];for(let j=0;j<=6;j++){const q=1-j/6;w.push([ax*1.10*q,gumY(az)-.02-.10*Math.sin((1-q)*PI/2)+(j==1?.012:0),lerp(ZC-.30,az-.03,Math.pow(q,.7))])}rr2.push(w)}grid(rr2,1,p=>1,false)
    // throat
    const th=[];for(let i=0;i<=8;i++){const w=[];for(let j=0;j<=6;j++){const a=i/8*PI*1.0,r=1-j/6*.98;w.push([Math.cos(a)*.31*r,-.15-Math.sin(a)*.27*r,ZC+.02-(j/6)*.5])}th.push(w)}grid(th,1,p=>smooth(-.1,-.5,p[1])*.8,true)}
  // teeth: two staggered rows up and down
  const tooth=(s,row,low)=>{const[ax,az]=arc(s),e=.01,[bx,bz]=arc(clamp(s+e,-1,1)),[cx,cz]=arc(clamp(s-e,-1,1));let tx=bx-cx,tz=bz-cz;const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;let nx=-tz,nz=tx;if(nx*ax+nz*(az-ZC)<0){nx=-nx;nz=-nz}
    const sz=(low?.082:.105)*(1-.55*s*s)*(row?.8:1),wd=sz*(low?.33:.46),ins=.022+row*.032,y0=gumY(az)+(low?-.035:.03),dir=low?1:-1;const X=ax-nx*ins,Z=az-nz*ins,b=P.length/3;const v=(q,y,o)=>{P.push(X+tx*q+nx*o,y0+dir*y,Z+tz*q+nz*o);N.push(0,0,0);K.push(2,low?1:0,1)};
    v(-wd,-.01,.0);v(wd,-.01,0);v(0,-.01,.022);v(0,-.01,-.014);v((tx>0?-1:1)*wd*.12,sz,-ins*.35+(row?.0:.004));for(const[p,q]of[[0,2],[2,1],[1,3],[3,0]])low?I.push(b+p,b+4,b+q):I.push(b+p,b+q,b+4);for(const[p,q]of[[0,2],[2,1],[1,3],[3,0]])low?I.push(b+p,b+q,b+4):I.push(b+p,b+4,b+q)};
  for(let r=0;r<2;r++){for(let i=0;i<22;i++)tooth(-.93+1.86*(i+.5*r)/21.5,r,false);for(let i=0;i<20;i++)tooth(-.92+1.84*(i+.5*r)/19.5,r,true)}
  // fins: le/te curves as functions of span s, airfoil sections
  const fin=(n,le,te,th,mir)=>{for(const m of mir?[1,-1]:[1]){const rows=[];for(let i=0;i<=n;i++){const s=i/n,A=le(s),B=te(s),t=th*(1-.86*s)*(s>.97?.3:1),w=[];const ax=fin.ax;for(let j=0;j<=12;j++){const a=j/12*TAU,c=.5-.5*Math.cos(a),h=Math.sin(a)*(1-.72*c)*1.25,o=[0,1,2].map(k=>lerp(A[k],B[k],c)+ax[k]*h*t);o[0]*=m;w.push(o)}rows.push(w)}grid(rows,0,null,(m<0)!==!!fin.fl)}};
  const cv=(p,q)=>s=>{const n=p.length-1,f=s*n,i=Math.min(n-1,f|0),u=f-i,P0=p[Math.max(0,i-1)],P1=p[i],P2=p[i+1],P3=p[Math.min(n,i+2)];return P1.map((v,k)=>.5*(2*v+(P2[k]-P0[k])*u+(2*P0[k]-5*v+4*P2[k]-P3[k])*u*u+(-P0[k]+3*v-3*P2[k]+P3[k])*u*u*u))};
  fin.ax=[1,0,0];fin.fl=true;fin(12,cv([[0,.50,.86],[0,.86,.52],[0,1.14,.22],[0,1.34,-.08]]),cv([[0,.50,-.05],[0,.72,-.02],[0,1.02,-.10],[0,1.32,-.17]]),.062);           // dorsal
  fin(4,cv([[0,.24,-1.28],[0,.40,-1.44]]),cv([[0,.22,-1.44],[0,.38,-1.54]]),.02);fin.fl=false;fin(4,cv([[0,-.20,-1.36],[0,-.36,-1.52]]),cv([[0,-.18,-1.52],[0,-.35,-1.62]]),.02);
  fin.fl=true;fin(12,cv([[0,.0,-2.06],[0,.34,-2.36],[0,.72,-2.66],[0,1.08,-2.98]]),cv([[0,.0,-2.40],[0,.24,-2.56],[0,.62,-2.80],[0,1.07,-3.04]]),.05);fin.fl=false;fin(12,cv([[0,.03,-2.06],[0,-.28,-2.32],[0,-.58,-2.56],[0,-.86,-2.80]]),cv([[0,.03,-2.40],[0,-.18,-2.52],[0,-.48,-2.68],[0,-.85,-2.87]]),.05); // lunate tail
  fin.ax=[.35,.94,0];fin.fl=false;fin(12,cv([[.33,-.25,1.04],[.78,-.46,.76],[1.10,-.64,.42],[1.34,-.80,.02]]),cv([[.33,-.23,.40],[.70,-.42,.36],[1.02,-.60,.16],[1.32,-.79,-.08]]),.052,true); // pectorals
  fin(5,cv([[.22,-.36,-.72],[.42,-.50,-.98]]),cv([[.18,-.34,-1.02],[.38,-.48,-1.10]]),.025,true);
  // eyes
  for(const m of[1,-1]){const g=new THREE.SphereGeometry(.043,10,8),p=g.attributes.position,b=P.length/3;for(let i=0;i<p.count;i++){P.push(p.getX(i)*.7+m*(pf(2.12,3)*.90),p.getY(i)+.135,p.getZ(i)+2.12);N.push(0,0,0);K.push(3,0,1)}const ix=g.index;for(let i=0;i<ix.count;i++)I.push(b+ix.getX(i))}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();g.setAttribute('aK',new THREE.Float32BufferAttribute(K,3));
  // weld ring seams
  const nn=g.attributes.normal,map=new Map();for(let i=0;i<nn.count;i++){if(K[i*3]>1.5)continue;const k=(P[i*3]*2e3|0)+','+(P[i*3+1]*2e3|0)+','+(P[i*3+2]*2e3|0)+','+K[i*3];const o=map.get(k);o?o.push(i):map.set(k,[i])}for(const l of map.values())if(l.length>1){_a.set(0,0,0);for(const i of l)_a.add(_b.fromBufferAttribute(nn,i));_a.normalize();for(const i of l)nn.setXYZ(i,_a.x,_a.y,_a.z)}
  return g}
const SV=`attribute vec3 aK;uniform float uPh,uAmp,uBend,uJaw,uArch;varying vec3 vL,vK;varying float vWy,vNy,vNz;
vec3 sw(vec3 p){float j=uJaw;{float h=aK.z*j*.34;vec2 o=vec2(-.05,1.35),d=p.yz-o;float c=cos(h),s=sin(h);p.yz=o+vec2(d.x*c+d.y*s,d.y*c-d.x*s);}
 if(aK.y>0.){float h=-aK.y*j*.80*(1.);vec2 o=vec2(-.10,1.28),d=p.yz-o;float c=cos(h),s=sin(h);p.yz=o+vec2(d.x*c+d.y*s,d.y*c-d.x*s);}
 /* the long fins bank into the turn and trim a little, the gills open and close */if(abs(p.x)>.5&&p.y<-.2&&p.z>-.2){float e=abs(p.x)-.45;p.y+=e*(-sign(p.x)*uBend*.55+.10*sin(uPh*.5+.8));}if(p.z>.75&&p.z<1.35&&abs(p.x)>.2&&abs(p.x)<.6)p.x*=1.+.022*max(0.,sin(uPh*.9))*sin((p.z-.8)*38.);
 float t=(2.66-p.z)/5.6,a=uAmp*(.035+.42*t*t),w=uPh-t*5.2;float cx=sin(w)*a+uBend*(t-.35)*(t-.35)*2.2*sign(t-.35),dz=(cos(w)*a*5.2-sin(w)*uAmp*.84*t)/5.6+uBend*4.4*abs(t-.35)*-1./5.6*-1.;float an=atan(dz);float c=cos(an),s=sin(an);p=vec3(cx+p.x*c,p.y,p.z+p.x*s);
 float q=t-.4;p.y-=uArch*q*q*2.6;return p;}`;
function material(){const u={uPh:{value:0},uAmp:{value:1},uBend:{value:0},uJaw:{value:0},uArch:{value:0},uTimeS:G.uTime,uSeed:{value:0}};const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.34,metalness:0,envMapIntensity:.9});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+SV).replace('#include <beginnormal_vertex>','vec3 sp=sw(position);vec3 e1=normalize(cross(normal,abs(normal.y)>.9?vec3(1,0,0):vec3(0,1,0))),e2=cross(normal,e1);vec3 objectNormal=normalize(cross(sw(position+e1*.01)-sp,sw(position+e2*.01)-sp));if(dot(objectNormal,normal)<-.2)objectNormal=-objectNormal;')
     .replace('#include <begin_vertex>','vec3 transformed=sp;vL=position;vK=aK;vNy=normal.y;vNz=normal.z;vWy=(modelMatrix*vec4(sp,1.)).y;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vL,vK;varying float vWy,vNy,vNz;uniform float uTimeS,uSeed;float sh1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh1(i),sh1(i+vec2(1,0)),f.x),mix(sh1(i+vec2(0,1)),sh1(i+vec2(1,1)),f.x),f.y);}
float sf(vec2 p){return sn(p)*.55+sn(p*2.1+7.)*.3+sn(p*4.3+3.)*.15;}float scr(vec2 p,vec2 a,vec2 b,float w){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);float l=length(p-a-d*t+.012*sin(t*19.));return smoothstep(w,w*.25,l)*smoothstep(0.,.15,t)*smoothstep(1.,.8,t);}`)
     .replace('#include <color_fragment>',`{float k=vK.x;vec3 c;float sd=sign(vL.x);vec2 S=vec2(vL.z,vL.y);float n=sf(S*vec2(2.6,5.)+uSeed+sd*3.);
 if(k<.5){float ln=-.06+.09*smoothstep(1.2,2.5,vL.z)-.12*smoothstep(.6,-1.6,vL.z)*0.+(n-.5)*.17+.03*sin(vL.z*6.+uSeed);bool fin=abs(vL.x)>.60||vL.y<-.62;/*pectorals, lower tail*/float up=fin?smoothstep(-.02,.03,vL.y+.94-abs(vL.x)*.16)*step(-.62,vL.y+0.):smoothstep(ln-.035,ln+.035,vL.y);if(vL.y<-.30&&vL.z<-2.)up=.8;if(fin&&abs(vL.x)>.60)up=.92;
  float gm=0.;if(vK.y<.02&&vL.z>1.44&&vL.z<2.315){float s=1.-(vL.z-1.5)/.8,hw=.37*pow(max(s>0.?1.-pow(abs(vL.z-1.5)/.8,1.):0.,0.),.348)+.006,gy=-.215+.075*smoothstep(1.5,2.3,vL.z);gm=smoothstep(.012,-.004,abs(vL.x)-hw)*step(vL.y,gy+.17)*step(gy-.04,vL.y);if(vL.z<1.5)gm=0.;gm*=smoothstep(-.35,-.6,vNy);gm=max(gm,smoothstep(.22,.45,vNz)*step(1.38,vL.z)*step(vL.z,1.62)*step(vL.y,-.08)*step(abs(vL.x),.43));}
  vec3 back=mix(vec3(.105,.125,.145),vec3(.215,.235,.25),n);back=mix(back,vec3(.24,.23,.215),smoothstep(.55,.8,sf(S*9.+3.))*.35);back*=1.-.42*smoothstep(.30,.66,vL.y);vec3 bel=mix(vec3(.70,.70,.67),vec3(.86,.86,.83),n);c=mix(bel,back,up);
  if(fin&&abs(vL.x)>1.18)c*=.45; c*=mix(1.,.62,up*max(max(smoothstep(.46,.64,vL.y),smoothstep(-2.0,-2.3,vL.z)),smoothstep(.45,.65,abs(vL.x))));if(vL.z<-2.7||vL.y>1.2)c*=.75;
  // gills
  float g=0.;for(int i=0;i<5;i++){float z0=1.23-float(i)*.082-.22*(vL.y+.02)*(vL.y+.02)-.10*vL.y;g=max(g,smoothstep(.013,.004,abs(vL.z-z0))*smoothstep(-.40,-.34,vL.y)*smoothstep(.26+.02*float(i),.19,vL.y));}if(abs(vL.x)>.60||vK.y>.02||vL.z>1.33)g=0.;c=mix(c,vec3(.03,.012,.014),g*.95);
  // scars: a raked bite, old hook tears, scuffs on the snout
  if(sd>0.){for(int i=0;i<4;i++)c=mix(c,vec3(.62,.56,.53),.7*scr(S,vec2(.42-float(i)*.085,.42),vec2(.16-float(i)*.085,-.05+.03*float(i)),.012));}else{c=mix(c,vec3(.66,.60,.57),.7*scr(S,vec2(1.95,.24),vec2(1.45,.02),.013));c=mix(c,vec3(.6,.54,.5),.6*scr(S,vec2(-.4,.32),vec2(-1.0,.12),.012));}
  c=mix(c,vec3(.55,.52,.5),.5*smoothstep(.66,.72,sf(S*vec2(24.,30.)))*smoothstep(1.9,2.5,vL.z)*up);c*=1.-.45*smoothstep(.09,.045,length(S-vec2(2.12,.135)))*step(.1,abs(vL.x));
  float am=smoothstep(.80,.86,sn(S*46.))*smoothstep(2.1,2.35,vL.z);c*=1.-.5*am;c=mix(c,mix(vec3(.50,.19,.18),vec3(.10,.018,.022),smoothstep(2.15,1.45,vL.z))*(.75+.5*sf(S*14.)),gm);}
 else if(k<1.5){float dp=smoothstep(2.1,1.25,vL.z);c=mix(vec3(.52,.20,.19),vec3(.09,.015,.02),dp);c*=.75+.5*sf(S*14.);}else if(k<2.5)c=vec3(.88,.86,.78);else c=vec3(.006);
 diffuseColor.rgb=c;}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=vK.x>2.5?.04:vK.x>1.5?.25:vK.x>.5?.3:roughness+.12*sf(vL.zy*30.);')
     .replace('#include <opaque_fragment>','{float d=clamp(-(vWy+.25)*.55,0.,1.);outgoingLight=mix(outgoingLight,vec3(.012,.10,.13)*(.4+dot(outgoingLight,vec3(.5))),d*.8);}\n#include <opaque_fragment>')};
  m.customProgramCacheKey=()=>'btshark';m.userData.u=u;return m}
/* ================= surface decals: chum, shadow, V-wake. Grid follows the swell; depth is pulled toward the eye so wavelets never cut it ================= */
const DV=`uniform float uLift;varying vec2 vU;varying float vFd;void main(){vU=uv;vec4 p=modelViewMatrix*vec4(position,1.);vFd=-p.z;vec4 q=projectionMatrix*p;p.xyz*=1.-min(uLift/max(length(p.xyz),.01),.5);vec4 r=projectionMatrix*p;gl_Position=vec4(q.xy,r.z/r.w*q.w,q.w);}`;
const DN=`float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float f2(vec2 p){return n2(p)*.5+n2(p*2.03+3.)*.3+n2(p*4.1+9.)*.2;}`;
const TAIL='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const SLF=`uniform float uT,uK,uA,uFoam,uSd,uNight;varying vec2 vU;varying float vFd;uniform vec3 uSun;${DN}void main(){vec2 p=(vU-.5)*2.;float r=length(p),a=atan(p.y,p.x);float w=f2(vec2(a*1.3+uSd,r*2.)+uT*.02)*.5+f2(p*2.4+uSd+uT*.03)*.5;float e=uK*(.55+.6*w);float m=smoothstep(e,e*.55,r);float th=f2(p*5.+vec2(uT*.05,-uT*.03)+uSd);float d=m*(.35+.65*smoothstep(.25,.7,th+(.5-r)*.4));
 vec3 c=mix(vec3(.20,.028,.018),vec3(.115,.045,.02),f2(p*3.+uSd*2.))*(.25+.85*uSun);float al=d*uA*.72;float fo=uFoam*smoothstep(.62,.80,f2(p*9.+uT*.12)*.6+f2(p*21.-uT*.1)*.4+.16*(1.-r))*smoothstep(1.,.5,r);c=mix(c,vec3(.80,.72,.70)*(.2+.9*uSun),fo);al=max(al,fo*.85);gl_FragColor=vec4(c,al*exp(-vFd*.0025));${TAIL}}`;
// shadow + wake: v runs from ahead of the snout (1) to the end of the wake (0)
const SHF=`uniform float uT,uD,uW,uSd,uNight;varying vec2 vU;varying float vFd;uniform vec3 uSun;${DN}void main(){float x=(vU.x-.5)*6.,z=vU.y*14.-10.;/* metres in shark space */
 float t=clamp((2.7-z)/5.4,0.,1.),bw=.62*sin(3.14159*pow(t,.62))*(1.-t*.45)+.04;float wob=.35*t*t*sin(uT*3.-t*5.);float b=smoothstep(bw+.35,bw-.1,abs(x-wob))*smoothstep(2.9,2.3,z)*smoothstep(-3.1,-2.4,z);float pc=smoothstep(.5,.0,abs(z-(.8-(abs(x)-.4)*.8)))*smoothstep(1.7,1.2,abs(x));b=max(b,pc*.8);float al=b*uD;vec3 c=vec3(.006,.03,.04);
 float bk=.3-z,vw=.10+bk*.23;float n=f2(vec2(x*3.,z*1.6+uT*4.)+uSd),fv=0.;if(bk>-.4){float ed=abs(abs(x)-vw);fv=smoothstep(.28+bk*.03,0.,ed)*smoothstep(.36,.68,n)*exp(-bk*.24);fv+=smoothstep(.34,0.,abs(x))*smoothstep(.25,.6,n)*exp(-bk*.55)*1.2;fv*=smoothstep(-.4,.1,bk);}fv*=uW;fv=clamp(fv,0.,1.);c=mix(c,vec3(.93,.97,.98)*(.14+.9*uSun),fv);al=max(al,fv*.9);al*=smoothstep(0.,.12,vU.y);gl_FragColor=vec4(c,al*exp(-vFd*.002));${TAIL}}`;
class Decal{constructor(scene,frag,w,l,nx,nz,u,ord){this.w=w;this.l=l;const g=this.g=new THREE.PlaneGeometry(w,l,nx,nz);g.rotateX(-PI/2);this.nx=nx;this.b=Float32Array.from(g.attributes.position.array);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,this.b[i*3]/w+.5,this.b[i*3+2]/l+.5);g.attributes.position.setUsage(THREE.DynamicDrawUsage);
    this.u={uT:G.uTime,uNight:G.uNight,uSun:{value:new THREE.Color(1,1,1)},uLift:{value:.9},uSd:{value:R()*50},...u};this.m=new THREE.Mesh(g,new THREE.ShaderMaterial({vertexShader:DV,fragmentShader:'precision highp float;'+frag,uniforms:this.u,transparent:true,depthWrite:false,side:THREE.DoubleSide}));this.m.frustumCulled=false;this.m.renderOrder=ord;this.m.visible=false;scene.add(this.m)}
  lay(x,z,rot,wave,oz=0,sc=1){const p=this.g.attributes.position,b=this.b,s=Math.sin(rot),c=Math.cos(rot);for(let i=0;i<p.count;i++){const lx=b[i*3]*sc,lz=(b[i*3+2]+oz)*sc,X=x+lx*c+lz*s,Z=z-lx*s+lz*c;p.setXYZ(i,X,wave(X,Z)+.05,Z)}p.needsUpdate=true;const q=G.uSunCol.value,l=Math.max(q.r,q.g,q.b)||1,k=Math.min(1,l)*lerp(1,.16,G.uNight.value);this.u.uSun.value.setRGB(q.r/l*k,q.g/l*k,q.b/l*k)}}
/* ================= one animal ================= */
class Shark{
  constructor(scene,i,wave){this.u=null;this.mat=material();this.u=this.mat.userData.u;this.u.uSeed.value=i*7.7;this.mesh=new THREE.Mesh(GEO??=build(),this.mat);this.mesh.frustumCulled=false;this.mesh.castShadow=true;this.mesh.visible=false;this.mesh.rotation.order='YXZ';scene.add(this.mesh);this.sc=.96+.1*((i*37)%7)/7;this.mesh.scale.setScalar(this.sc);
    this.p=V();this.yaw=0;this.pitch=0;this.roll=0;this.v=0;this.jaw=0;this.busy=false;this.wave=wave;this.ph=R()*9;this.dec=new Decal(scene,SHF,6,14,4,12,{uD:{value:0},uW:{value:0},uLift:{value:.28}},2);this.py=0}
  mouth(o){return o.set(0,-.30,2.02).multiplyScalar(this.sc).applyEuler(_e.set(-this.pitch,this.yaw,this.roll,'YXZ')).add(this.p)}
  /** place so that the mouth sits at p */
  biteAt(p){this.p.set(0,0,0);this.mouth(_c);this.p.copy(p).sub(_c)}
  put(dt){const m=this.mesh;m.visible=this.busy;if(!this.busy){this.dec.m.visible=false;return}m.position.copy(this.p);m.rotation.set(-this.pitch,this.yaw,this.roll);this.ph+=dt*(3.2+this.v*.85);const u=this.u;u.uPh.value=-this.ph;u.uJaw.value=this.jaw;u.uAmp.value=damp(u.uAmp.value,clamp(.55+this.v*.05,.6,1.3)*(this.flail||1),6,dt);u.uBend.value=damp(u.uBend.value,clamp((this.turn||0)*.35,-.5,.5),4,dt);
    const s=this.wave(this.p.x,this.p.z),dep=s-this.p.y,show=dep>-1.2&&dep<6&&Math.abs(this.pitch)<.9;this.dec.m.visible=show;if(show){this.dec.u.uD.value=.62*smooth(5.5,1.4,dep);const f=smooth(1.36,.9,dep)*smooth(.6,4,this.v);this.dec.u.uW.value=damp(this.dec.u.uW.value,f*1.1,5,dt);this.dec.lay(this.p.x,this.p.z,this.yaw,this.wave,-3,this.sc)}}
  steer(tx,tz,dt,v,rate=1.6){const want=Math.atan2(tx-this.p.x,tz-this.p.z),d=angDiff(this.yaw,want),w=clamp(d*2.2,-rate,rate);this.turn=-w;this.yaw+=w*dt;this.v=damp(this.v,v,2,dt);this.p.x+=Math.sin(this.yaw)*this.v*dt;this.p.z+=Math.cos(this.yaw)*this.v*dt;this.roll=damp(this.roll,-w*.16,3,dt);return d}
  depth(d,dt,k=2.5){const s=this.wave(this.p.x,this.p.z),y=this.p.y;this.p.y=damp(this.p.y,s-d,k,dt);return s}
}
export const VARIANTS=['breach','fin','under','drag','double'];
export class Sharks{
  constructor(scene,{waveY,fx=null,max=4}={}){this.scene=scene;this.wave=waveY||(()=>0);this.fx=fx;this.S=[];for(let i=0;i<max;i++)this.S.push(new Shark(scene,i,this.wave));this.sl=[];for(let i=0;i<4;i++){const d=new Decal(scene,SLF,2,2,7,7,{uK:{value:0},uA:{value:0},uFoam:{value:0}},1);d.on=false;this.sl.push(d)}this.jobs=[];this.t=0;
    // chum bits
    const g=new THREE.SphereGeometry(1,6,4);g.scale(.05,.022,.10);const tail=new THREE.ConeGeometry(.045,.07,3);tail.rotateX(PI/2);tail.scale(1,.25,1);tail.translate(0,0,-.115);const pp=[...g.toNonIndexed().attributes.position.array,...tail.toNonIndexed().attributes.position.array],bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));bg.computeVertexNormals();
    this.bits=new THREE.InstancedMesh(bg,new THREE.MeshStandardMaterial({roughness:.35,metalness:.1}),56);const c=new THREE.Color();for(let i=0;i<56;i++){c.set([0xaab4b8,0x8a2f28,0xc9b7a6,0x6f7d84,0x9c4236][i%5]);this.bits.setColorAt(i,c)}this.bits.count=0;this.bits.visible=false;this.bits.frustumCulled=false;scene.add(this.bits)}
  _take(){const s=this.S.find(s=>!s.busy);if(!s)return null;s.busy=true;s.jaw=0;s.roll=s.pitch=0;s.turn=0;s.flail=1;s.u.uArch.value=0;s.dec.u.uW.value=0;return s}
  _free(s){if(s){s.busy=false;s.put(0)}}
  slick(x,z,{r=3,grow=2,hold=8,fade=5,foam=0,a=1}={}){const d=this.sl.find(q=>!q.on)||this.sl[0];Object.assign(d,{on:true,x,z,r,grow,hold,fade,foam,a,t:0,stop:false});d.u.uSd.value=R()*50;return d}
  splash(x,z,s){_b.set(x,this.wave(x,z),z);this.fx?.splash?.(_b,s)}
  spray(x,z,dx,dz,s){_b.set(x,this.wave(x,z)+.1,z);this.fx?.foamSpray?.(_b,_c.set(dx,.9,dz),s)}
  /** getVictimPos: fn(out)=>Vector3 of the victim's chest, or a live Vector3 */
  attack(get,{variant,delay=0,onGrab,onDone,onSplash}={}){if(!variant)variant=VARIANTS[Math.floor(R()*VARIANTS.length)];const gp=o=>{if(get.isVector3)return o.copy(get);const r=get(o);if(r&&r!==o)o.copy(r);return o};
    const J={kind:'attack',variant,t:-delay,get:gp,ph:0,pt:0,s:null,s2:null,h:rr(0,TAU),side:R()<.5?-1:1,onGrab,onDone,onSplash,V:V(),grabbed:false,done:false,victim:{x:0,y:0,z:0,pitch:0,roll:0,hidden:false,held:false}};gp(J.V);if(this.seaDir)J.h=this.seaDir(J.V.x,J.V.z);J.victim.x=J.V.x;J.victim.y=J.V.y;J.victim.z=J.V.z;J.cancel=()=>{if(!J.done)this._end(J,true)};this.jobs.push(J);return J}
  _end(J,c){J.done=true;this._free(J.s);this._free(J.s2);J.s=J.s2=null;const i=this.jobs.indexOf(J);if(i>=0)this.jobs.splice(i,1);if(!c)J.onDone?.(J)}
  _grab(J){if(J.grabbed)return;J.grabbed=true;J.victim.held=true;J.onGrab?.(J)}
  _gone(J,x,z,red=1){J.victim.hidden=true;J.victim.held=true;this.slick(x,z,{r:2.6,grow:2.4,hold:5,fade:6,foam:1,a:red})}
  /** ambient fins circling pos (Vector3 or getter) for dur seconds */
  circle(pos,n=2,dur=20,{r=8,speed=3.2}={}){const J={kind:'circle',pos,t:0,dur,r,speed,L:[],stop(){J.dur=Math.min(J.dur,J.t)}};for(let i=0;i<n;i++){const s=this._take();if(!s)break;const a=i/n*TAU+R();s.o={a,r:r*rr(.85,1.2),d:i%2?-1:1};this._pos(pos,_a);s.p.set(_a.x+Math.sin(a)*(r+12),-4,_a.z+Math.cos(a)*(r+12));s.yaw=a+PI;s.v=speed;J.L.push(s)}this.jobs.push(J);return J}
  _pos(p,o){if(p.isVector3)return o.copy(p);const r=p(o);if(r&&r!==o)o.copy(r);return o}
  _orbit(s,c,dt,fin=.62){const o=s.o,w=s.v0||3.2,R0=o.r+Math.sin(this.t*.31+o.a*3)*1.2,cur=Math.atan2(s.p.x-c.x,s.p.z-c.z)+o.d*.55;s.steer(c.x+Math.sin(cur)*R0,c.z+Math.cos(cur)*R0,dt,w,1.3);s.depth(fin+.30*(.5+.5*Math.sin(this.t*.5+o.a*5)),dt,1.6);s.pitch=damp(s.pitch,0,3,dt)}
  /** chum. targets: fn()=>[{pos:getter|Vector3, variant?, onGrab, onDone}] polled once the fins have arrived. onBite(handle) when one is taken. */
  bait(pos,{delay=4,n=0,dur=45,targets,onArrive,onAttack,range=16}={}){const p=pos.clone?pos.clone():V(pos.x,0,pos.z);const J={kind:'bait',p,t:0,delay,dur,n:n||(R()<.5?1:2),L:[],targets,onArrive,onAttack,range,cd:0,hits:[],active:true,stop(){J.dur=Math.min(J.dur,J.t)}};J.sl=this.slick(p.x,p.z,{r:7.5,grow:9,hold:dur-9,fade:8,foam:.12,a:.95});J.bits=[];for(let i=0;i<28;i++){const a=R()*TAU,q=Math.sqrt(R());J.bits.push([Math.cos(a)*q*4.6,Math.sin(a)*q*4.6,R()*6,rr(.8,1.7)])}this.jobs.push(J);this.splash(p.x,p.z,.55);return J}
  update(dt,t=0){dt=Math.min(dt,.05);this.t+=dt;
    for(let i=this.jobs.length-1;i>=0;i--){const J=this.jobs[i];J.t+=dt;if(J.kind=='attack'){if(J.t>=0)this._attack(J,dt);else{J.get(J.V);Object.assign(J.victim,{x:J.V.x,y:J.V.y,z:J.V.z})}}else if(J.kind=='circle')this._circ(J,dt);else this._bait(J,dt)}
    for(const s of this.S)if(s.busy||s.mesh.visible){if(this.ground&&s.p.y>-9){const g=this.ground(s.p.x,s.p.z);if(g>-1.05){const a=this.seaDir(s.p.x,s.p.z);s.p.x+=Math.sin(a)*dt*(3+(g+1.05)*9);s.p.z+=Math.cos(a)*dt*(3+(g+1.05)*9)}else if(s.p.y<g+.35)s.p.y=g+.35}s.put(dt)}
    let nb=0;for(const J of this.jobs)if(J.kind=='bait'){const k=smooth(0,6,J.t)*(1-smooth(J.dur+4,J.dur+10,J.t));for(const b of J.bits){if(nb>=56)break;const x=J.p.x+b[0]*(.25+.75*k),z=J.p.z+b[1]*(.25+.75*k),y=this.wave(x,z);_q.setFromEuler(_e.set(Math.sin(this.t*1.3+b[2])*.25,b[2]+this.t*.05,Math.sin(this.t+b[2]*2)*.3+(b[2]>3?PI/2*.4:0)));this.bits.setMatrixAt(nb++,_m.compose(_a.set(x,y+.02,z),_q,_b.setScalar(b[3]*Math.min(1,J.t*2)*(k>0?1:0))))}}
    this.bits.visible=nb>0;if(nb){this.bits.count=nb;this.bits.instanceMatrix.needsUpdate=true}
    for(const d of this.sl){if(!d.on){d.m.visible=false;continue}d.t+=dt;const g=smooth(0,d.grow,d.t),f=1-smooth(d.grow+d.hold,d.grow+d.hold+d.fade,d.t);if(f<=0){d.on=false;continue}d.u.uK.value=.35+.75*g;d.u.uA.value=d.a*f*Math.min(1,d.t*2);d.u.uFoam.value=d.foam*(1-smooth(0,d.foam>.5?4:1e9,d.t))*f;d.m.visible=true;d.lay(d.x,d.z,0,this.wave,0,d.r*(.55+.45*g))}}
  _circ(J,dt){this._pos(J.pos,_a);const out=J.t>J.dur;for(const s of J.L){s.v0=J.speed;if(out){s.steer(s.p.x+Math.sin(s.yaw)*9,s.p.z+Math.cos(s.yaw)*9,dt,4);s.depth(6,dt,.7)}else this._orbit(s,_a,dt)}if(J.t>J.dur+4){for(const s of J.L)this._free(s);this.jobs.splice(this.jobs.indexOf(J),1)}}
  _bait(J,dt){if(J.t>J.delay&&!J.came){J.came=true;for(let i=0;i<J.n;i++){const s=this._take();if(!s)break;const a=(this.seaDir?this.seaDir(J.p.x,J.p.z):R()*TAU)+(i-.5)*.25,D0=this.seaDir?38:26;s.o={a,r:rr(5,7.5),d:i?-1:1};s.p.set(J.p.x+Math.sin(a)*D0,-3.5,J.p.z+Math.cos(a)*D0);s.yaw=a+PI;s.v=6;J.L.push(s)}J.cd=3.5;J.onArrive?.(J)}
    const out=J.t>J.dur;for(const s of J.L){s.v0=Math.hypot(s.p.x-J.p.x,s.p.z-J.p.z)>14?7:3.6;if(out){s.steer(s.p.x+Math.sin(s.yaw)*9,s.p.z+Math.cos(s.yaw)*9,dt,4);s.depth(6,dt,.7)}else this._orbit(s,J.p,dt,.5)}
    if(J.came&&!out&&J.targets&&(J.cd-=dt)<0&&J.L.length){J.cd=.5;const T=J.targets()||[];let best=null,bd=J.range;for(const q of T){if(q.taken)continue;this._pos(q.pos,_a);const d=Math.hypot(_a.x-J.p.x,_a.z-J.p.z);if(d<bd){bd=d;best=q}}if(best){best.taken=true;const s=J.L.pop();this._free(s);const h=this.attack(best.pos,{variant:best.variant||['fin','drag','breach'][R()*3|0],onGrab:best.onGrab,onDone:q=>{best.onDone?.(q);if(this.jobs.includes(J)&&J.t<J.dur-6){const s2=this._take();if(s2){s2.o={a:R()*6,r:6,d:1};{const a=this.seaDir?.(J.p.x,J.p.z)??1.57;s2.p.set(J.p.x+Math.sin(a)*34,-4,J.p.z+Math.cos(a)*34)}J.L.push(s2);J.cd=3}}}});h.from=s.p.clone();h.quick=true;J.hits.push(h);J.onAttack?.(h,best);J.cd=2.5}}
    if(J.t>J.dur+10){for(const s of J.L)this._free(s);J.active=false;this.jobs.splice(this.jobs.indexOf(J),1)}}
  _follow(J,s,kp=0,kr=0){s.mouth(_a);const q=J.victim;q.x=_a.x;q.y=_a.y;q.z=_a.z;q.pitch=kp;q.roll=kr}
  _attack(J,dt){const q=J.victim,T=J.t;if(!J.grabbed){J.get(J.V);q.x=J.V.x;q.y=J.V.y;q.z=J.V.z}const v=J.V,W=this.wave;J.pt+=dt;const next=()=>{J.ph++;J.pt=0};
    const need=()=>{if(!J.s){J.s=this._take();if(!J.s)J.variant='under'}return J.s};
    if(J.variant=='under'){ // two tugs, then nothing
      const y0=v.y,f=T;if(f<1.9){const j=(a,b,d)=>smooth(a,a+.09,f)*(1-smooth(b,b+.45,f))*d;const dy=j(.25,.42,.55)+j(1.0,1.25,.95);q.y=y0-dy;q.pitch=dy*.25;q.roll=Math.sin(f*31)*dy*.16;if(!J.j1&&f>.27){J.j1=1;this.spray(v.x,v.z,rr(-1,1),rr(-1,1),.35)}if(!J.j2&&f>1.02){J.j2=1;this.spray(v.x,v.z,rr(-1,1),rr(-1,1),.6);J.gx=v.x;J.gz=v.z}}
      else{if(!J.grabbed){J.gx=v.x;J.gz=v.z;J.gy=v.y;this._grab(J);this.splash(v.x,v.z,.5)}const g=f-1.9;q.x=J.gx;q.z=J.gz;q.y=J.gy-g*g*16-g*3;q.pitch=.2;if(g>.45&&!q.hidden)this._gone(J,J.gx,J.gz,.9);if(g>.6&&g<3&&R()<dt*9)this.spray(J.gx+rr(-.7,.7),J.gz+rr(-.7,.7),0,0,.16)}
      if(T>5.2)this._end(J);return}
    const s=need();if(!s)return;
    if(J.variant=='breach'){const T0=1.35,vy=9.2,X=J.hx??=Math.sin(J.h),Z=J.hz??=Math.cos(J.h);
      if(!J.grabbed){const k=sat(T/T0);s.yaw=J.h;s.pitch=lerp(1.15,1.42,k);s.jaw=smooth(.55,.9,k);s.v=11;s.roll=J.side*.5*(1-k);const d=lerp(11,0,Math.pow(k,1.5));_b.copy(v);_b.y-=d;_b.x-=X*d*.22;_b.z-=Z*d*.22;s.biteAt(_b);if(k>.72&&!J.j1){J.j1=1;this.slick(v.x,v.z,{r:2.4,grow:.5,hold:.8,fade:2,foam:1,a:.0})}
        if(k>=1){J.gx=v.x;J.gy=v.y;J.gz=v.z;this._grab(J);this.splash(v.x-X*.8,v.z-Z*.8,.62);this.spray(v.x+Z,v.z-X,Z,-X,.95);this.spray(v.x-Z,v.z+X,-Z,X,.95);J.onSplash?.(J,1.5);J.pt=0}}
      else{const g=J.pt,TT=2*vy/9.8,k=g/TT;s.jaw=lerp(1,.34,smooth(0,.16,g))+.10*Math.sin(g*23)*Math.exp(-g);s.pitch=lerp(1.42,-1.0,smooth(.12,1.02,k));s.roll=J.side*(.5*0+2.5*smooth(.05,.95,k));s.yaw=J.h+J.side*.5*smooth(.2,1,k);s.v=9;s.flail=1.5;s.u.uArch.value=damp(s.u.uArch.value,.75*Math.sin(Math.min(1,k)*PI),6,dt);
        const hgt=J.gy+vy*g-4.9*g*g+.6*smooth(0,.3,k);_b.set(J.gx+X*2.6*k*TT,hgt,J.gz+Z*2.6*k*TT);s.biteAt(_b);this._follow(J,s,.7+1.2*k,J.side*(.4+1.6*k));
        if(g<.7&&R()<dt*14){this.spray(s.p.x+rr(-.6,.6),s.p.z+rr(-.6,.6),rr(-1,1),rr(-1,1),.3)}
        const w=W(_b.x,_b.z);if(!q.hidden&&k>.6&&hgt<w-.2){J.ex=_b.x;J.ez=_b.z;this.splash(_b.x,_b.z,1.35);this.spray(_b.x,_b.z,X,Z,1.5);this.spray(_b.x-X*2,_b.z-Z*2,Z,-X,1.4);this.spray(_b.x-X*2,_b.z-Z*2,-Z,X,1.4);J.onSplash?.(J,2);this._gone(J,_b.x,_b.z,.95)}
        if(q.hidden&&!J.j3&&s.p.y<w+.2){J.j3=1;this.splash(s.p.x,s.p.z,1.5)}if(hgt<w-8)s.mesh.visible=false,this._free(s);if(g>TT+2.6)this._end(J)}
      return}
    // shared surface approach for fin / drag / double
    if(J.ph==0){const a=J.h,d0=J.from?0:(J.variant=='fin'?17:20);if(J.from){s.p.copy(J.from);s.yaw=Math.atan2(v.x-s.p.x,v.z-s.p.z)+1}else{s.p.set(v.x+Math.sin(a)*d0,-3.5,v.z+Math.cos(a)*d0);s.yaw=a+PI*.75}s.v=5;s.o={a,r:7,d:J.side};J.turns=J.quick?.35:J.variant=='fin'?1+R()*.8:.0;J.la=Math.atan2(s.p.x-v.x,s.p.z-v.z);J.acc=0;next()}
    if(J.ph==1){s.v0=J.variant=='fin'?6:6.5;if(J.turns>0){s.o.r=lerp(8,6,sat(J.acc/TAU/J.turns));this._orbit(s,v,dt,.40);const a=Math.atan2(s.p.x-v.x,s.p.z-v.z);J.acc+=Math.abs(angDiff(J.la,a));J.la=a;if(J.acc>J.turns*TAU||J.pt>16){J.ax=v.x+(s.p.x-v.x)*2.1;J.az=v.z+(s.p.z-v.z)*2.1;next()}}else{s.depth(.7,dt,1.4);const d=s.steer(v.x,v.z,dt,7.5,1.6);if(Math.abs(d)<.3)next()}return}
    if(J.ph==2){ // peel off, turn, line up
      if(J.variant=='fin'){const d=Math.hypot(v.x-s.p.x,v.z-s.p.z);s.depth(.75,dt,2);if(J.pt<1.0){s.steer(J.ax,J.az,dt,6.5,2.4);return}const e=s.steer(v.x,v.z,dt,6,2.6);if(Math.abs(e)<.22||J.pt>5)next();return}next()}
    if(J.ph==3){ // charge
      _b.set(v.x-s.p.x,0,v.z-s.p.z);const dist=_b.length()-2.0*s.sc;const drg=J.variant!='fin';s.steer(v.x,v.z,dt,drg?10.5:12.5,3.2);if(dist<3)s.yaw+=angDiff(s.yaw,Math.atan2(_b.x,_b.z))*Math.min(1,dt*12);const near=smooth(7,1.2,dist);s.depth(lerp(.55,drg?.42:.12,near),dt,5);s.jaw=smooth(5,1.6,dist);s.pitch=damp(s.pitch,near*.30,7,dt);s.roll=damp(s.roll,near*J.side*(drg?.7:.25),6,dt);J.sp=(J.sp||0)-dt*s.v;if(J.sp<0){J.sp=1.5;const sx=Math.sin(s.yaw),cz=Math.cos(s.yaw);this.spray(s.p.x+sx*1.2,s.p.z+cz*1.2,cz*J.side-sx*.3,-sx*J.side-cz*.3,.28+.25*near)}
      if(dist<.35||J.pt>6){s.mouth(_a);J.dx=v.x-_a.x;J.dy=v.y-.25-_a.y;J.dz=v.z-_a.z;this._grab(J);this.splash(v.x,v.z,.6);this.spray(v.x,v.z,Math.sin(s.yaw),Math.cos(s.yaw),.9);J.onSplash?.(J,1);J.dir=s.yaw+(J.variant=='fin'?0:J.side*1.15);next()}return}
    if(J.ph==4){const T1=J.variant=='fin'?1.25:J.variant=='double'?2.5:2.3,k=J.pt/T1,sh=Math.exp(-J.pt*1.1)*Math.sin(J.pt*17);s.flail=1.8;s.yaw+=angDiff(s.yaw,J.dir)*Math.min(1,dt*3.5)+sh*dt*2.4;s.v=damp(s.v,J.variant=='fin'?6.5:8.5,3,dt);s.jaw=damp(s.jaw,.30,14,dt);s.p.x+=Math.sin(s.yaw)*s.v*dt;s.p.z+=Math.cos(s.yaw)*s.v*dt;s.depth(lerp(.22,J.variant=='fin'?2.4:1.0,smooth(.45,1,k)),dt,4);s.pitch=damp(s.pitch,lerp(.24,-.5,smooth(.5,1,k)),5,dt);s.roll=J.side*(.35+.3*Math.sin(J.pt*6));
      this._follow(J,s,.9,J.side*(1.1+sh*.4));const c=Math.exp(-J.pt*9);q.x+=J.dx*c;q.y+=J.dy*c+.18;q.z+=J.dz*c;J.sp-=dt*s.v;if(J.sp<0){J.sp=.75;const sx=Math.sin(s.yaw),cz=Math.cos(s.yaw),o=R()<.5?-1:1;this.spray(q.x,q.z,cz*o-sx*.5,-sx*o-cz*.5,.55);if(!J.trail||J.trail.t>.9)J.trail=this.slick(q.x,q.z,{r:1.7,grow:1.2,hold:2.5,fade:4,foam:1,a:.75})}
      if(J.variant=='double'&&!J.s2&&J.pt>.05){const b=J.s2=this._take();if(b){const a=J.dir;b.p.set(q.x+Math.sin(a)*13,-1,q.z+Math.cos(a)*13);b.yaw=a+PI;b.v=8}}
      if(J.s2){const b=J.s2,d=Math.hypot(q.x-b.p.x,q.z-b.p.z)-1.7;if(d>.5&&!J.b2){b.steer(q.x,q.z,dt,8.5,4);b.depth(.3,dt,4);b.jaw=smooth(4,1,d);b.pitch=damp(b.pitch,.25*smooth(4,1,d),6,dt)}else{if(!J.b2){J.b2=1;this.splash(q.x,q.z,1.5);this.spray(q.x,q.z,1,0,1.2);this.spray(q.x,q.z,-1,0,1.2)}b.yaw+=angDiff(b.yaw,Math.atan2(q.x-b.p.x,q.z-b.p.z))*Math.min(1,dt*6)+Math.sin(J.pt*21)*dt*2;b.jaw=damp(b.jaw,.3,12,dt);b.flail=1.8;b.roll=-J.side*(.6+.4*Math.sin(J.pt*8));_a.set(q.x,q.y-.1,q.z);b.biteAt(_a);s.v*=Math.exp(-dt*2.5)}}
      if(k>=1){this.splash(q.x,q.z,1.1);J.ex=q.x;J.ez=q.z;next()}return}
    if(J.ph==5){const g=J.pt;for(const b of[s,J.s2]){if(!b)continue;b.pitch=damp(b.pitch,-.75,3,dt);b.p.y-=dt*(2.2+g*3.5);b.p.x+=Math.sin(b.yaw)*4*dt;b.p.z+=Math.cos(b.yaw)*4*dt;b.jaw=damp(b.jaw,.2,3,dt)}this._follow(J,s,.9,J.side*1.4);if(!q.hidden&&q.y<W(q.x,q.z)-.7)this._gone(J,J.ex,J.ez,1);if(g>.6&&g<2.6&&R()<dt*8)this.spray(J.ex+rr(-.9,.9),J.ez+rr(-.9,.9),0,0,.16);if(g>1.8){this._free(J.s2);J.s2=null}if(g>3){q.hidden=true;this._end(J)}}}
}
const _m=new THREE.Matrix4();
