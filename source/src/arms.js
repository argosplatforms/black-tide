// Hand weapons and relics. Local frame of every arm.group = right-fist frame: +Y leaves the fist on the thumb side (blades), +X = knuckle/edge side, origin = grip centre.
// Guns are authored in "gun space" (z = barrel, y = up, -x = lock side) and then tilted into the fist by GUN_A.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, clamp, lerp, sat, smooth, rng, noise2, damp } from './util.js';
import * as PX from './arms_parts.js';
export { ARM_PARTS, SLOT_NAMES, armStats, armSlots, cfgKey, geoKey } from './arms_parts.js';
export { armPortrait, partThumb } from './arms_icon.js';
const PI=Math.PI,TAU=PI*2,V3=THREE.Vector3,M4=THREE.Matrix4,Q4=THREE.Quaternion,sin=Math.sin,cos=Math.cos;
/** angle between the barrel and the knuckle axis (+X), towards +Y */
export const GUN_A={pistol:.44,long:.86};
// surface types
const STEEL=0,BRASS=1,WOOD=2,WRAP=3,IRON=4,CORAL=5,CLOTH=6,PLAIN=7,SHELL=8,ENGR=9,HIDE=10,RUNE=11,HEX=12;
/** procedural rune glyph: strokes on a 3x4 lattice. p in 0..1 cell. returns distance-like field (smaller=ink) */
export const RUNE_GLSL=`float rh(float n){return fract(sin(n*127.1+3.7)*43758.5453);}
float rsg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/max(dot(d,d),1e-4),0.,1.));}
float rune(vec2 p,float id){float d=1.;vec2 a=vec2(floor(rh(id)*3.),floor(rh(id+.31)*2.));
 for(int i=0;i<4;i++){float k=id*3.17+float(i)*7.13;vec2 s=vec2(floor(rh(k)*3.)-1.,floor(rh(k+.5)*3.)-1.);if(abs(s.x)+abs(s.y)<.5)s=vec2(0.,1.);vec2 b=clamp(a+s*(1.+step(.6,rh(k+.2))),vec2(0.),vec2(2.,3.));d=min(d,rsg(p,vec2(.26,.17)+a*vec2(.24,.22),vec2(.26,.17)+b*vec2(.24,.22)));a=b;}
 float x=.26+.24*floor(rh(id+.77)*3.);d=min(d,rsg(p,vec2(x,.17),vec2(x,.83)));return d;}`;
export const VN_GLSL=`float ah(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float an(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(ah(i),ah(i+vec3(1,0,0)),f.x),mix(ah(i+vec3(0,1,0)),ah(i+vec3(1,1,0)),f.x),f.y),mix(mix(ah(i+vec3(0,0,1)),ah(i+vec3(1,0,1)),f.x),mix(ah(i+vec3(0,1,1)),ah(i+vec3(1,1,1)),f.x),f.y),f.z);}
float af(vec3 p){return .5*an(p)+.3*an(p*2.1+7.)+.2*an(p*4.3+3.);}`;
let MAT=null;const mat=()=>MAT??=mkMat();
/** U = {uHex,uSd} makes a private variant whose cloth body writhes */
function mkMat(U=null){const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1,metalness:1});
  m.onBeforeCompile=s=>{s.uniforms.uTime=G.uTime;s.uniforms.uHex=U?U.uHex:{value:0};s.uniforms.uInk={value:PX.inkTex()};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aT;attribute vec3 aO;varying vec4 vT;varying vec3 vO;varying vec2 vAU;uniform float uTime,uHex;').replace('#include <begin_vertex>','#include <begin_vertex>\nvT=aT;vO=aO;vAU=uv;'+(U?WRITHE:''));
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec4 vT;varying vec3 vO;varying vec2 vAU;uniform float uTime,uHex;uniform sampler2D uInk;float aH,aR,aM_;vec3 aE;
${VN_GLSL}
${RUNE_GLSL}
${PX.SURF_B}
void surfA(inout vec3 c){float t=floor(vT.x+.5);vec3 p=vO;aH=0.;aR=vT.y;aM_=vT.z;aE=c*vT.w*(.75+.25*sin(uTime*2.3+p.y*9.+p.x*7.));
 if(t<.5){float s=an(vec3(p.x*900.,p.y*14.,p.z*900.)),n=af(p*38.);c*=.80+.2*s+.12*(n-.5);float sp=smoothstep(.70,.86,n);c=mix(c,c*vec3(.55,.42,.32),sp*.55);aR+=sp*.3+.12*(s-.5);aH=s*.05;}
 else if(t<1.5||(t>8.5&&t<9.5)){float n=af(p*46.);c*=.74+.42*n;float g=smoothstep(.36,.16,n);c=mix(c,vec3(.10,.20,.15),g*.45);aR+=g*.3+.1*n;aH=n*.10;
  if(t>8.5){vec2 q=p.zy*150.+p.x*60.;q+=1.7*sin(q.yx*.45+vec2(.3,1.9));float e=abs(sin(q.x)+sin(q.y));float k=smoothstep(.34,.12,e);c*=1.-.72*k;aH-=k*.35;aR+=k*.2;}}
 else if(t<2.5){float g=an(vec3(p.x*160.,p.y*160.,p.z*7.))*.6+an(vec3(p.x*60.+an(p*9.)*3.,p.y*70.,p.z*3.))*.7;c*=.42+.78*g*g+.18;float q=an(vec3(p.x*430.,p.y*430.,p.z*15.)+an(p*24.)*5.),e=an(vec3(p.x*95.+an(p*13.)*6.,p.y*110.,p.z*9.));c*=(.80+.32*q)*mix(.70,1.06,smoothstep(.22,.62,e));aR+=.16*(1.-g)+.08*(1.-q);aH=g*.16+q*.08;}
 else if(t<3.5){float w=abs(fract(vAU.y)-.5)*2.;float h=sqrt(max(0.,1.-w*w));c*=(.35+.75*h)*(.85+.3*an(p*260.));aH=h*.7;}
 else if(t<4.5){float n=af(p*70.),r=an(p*22.);c*=.6+.7*n;c=mix(c,vec3(.20,.075,.028)*(.5+n),smoothstep(.52,.78,r*.6+n*.5)*.75);aM_*=1.-smoothstep(.52,.78,r)*.7;aR+=.25*n;aH=n*.55;}
 else if(t<5.5){float n=af(p*85.),b=af(p*24.+5.);c*=.55+.85*n;c=mix(c,vec3(.045,.17,.13),smoothstep(.45,.68,b)*.6);aR+=.15*n;aH=n*.8;}
 else if(t<6.5){vec2 q=vAU*vec2(1.,1.);float a=abs(sin(q.x*3.14159)),b=abs(sin(q.y*3.14159));float k=mix(a,b,step(.5,fract((floor(q.x)+floor(q.y))*.5)));c*=.5+.6*k+.25*(af(p*40.)-.5);aH=k*.6;}
 else if(t>7.5&&t<8.5){float n=af(vec3(p*34.));float gr=sin(vAU.y*260.+n*3.);c*=.80+.16*gr+.24*(n-.5);aH=gr*.12+n*.1;}
 else if(t>9.5&&t<10.5){float n=af(p*60.),v=abs(an(p*32.)-.5)*2.;c*=.55+.8*n;c*=.55+.6*smoothstep(0.,.2,v);aR-=.12*n;aH=smoothstep(0.,.25,v)*.6+n*.2;}
 else if(t>12.5)surfB(c,t,p);
 else if(t>11.5){float k=uHex;c*=1.-.6*k;aE=c*vT.w*k*k*(.8+.25*sin(uTime*19.)+.2*sin(uTime*31.));}
 else if(t>10.5){vec2 q=vAU;float id=floor(q.x)+31.*floor(q.y);float d=rune(fract(q),id+3.);float ink=smoothstep(.075,.035,d);if(ink<.03)discard;float pu=.55+.45*sin(uTime*2.1-id*.9);aE=c*vT.w*ink*(.35+pu*pu*1.3)*(1.+uHex*2.5);c*=.15;aR=.5;aM_=0.;}
}`)
     .replace('#include <color_fragment>','#include <color_fragment>\nsurfA(diffuseColor.rgb);')
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(aR,.07,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=clamp(aM_,0.,1.);')
     .replace('#include <normal_fragment_maps>',`{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float px=max(length(sx),length(sy));vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt_=dot(sx,r1);float k=.0011*smoothstep(.0035,.0007,px);vec3 g=sign(dt_)*(dFdx(aH)*r1+dFdy(aH)*r2)*k;normal=normalize(abs(dt_)*normal-g);
      if(vT.x>7.5&&vT.x<8.5){float f=1.-saturate(dot(normal,normalize(vViewPosition)));vec3 ir=.5+.5*cos(6.2831*(vec3(0.,.33,.67)+f*1.5+vO.y*2.2+an(vO*20.)*.35));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.6+ir*vec3(.55,.62,.75)*.45,.16+.55*f*f);}
      ${PX.SURF_N}}`)
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=aE;')};
  m.customProgramCacheKey=()=>U?'arms5w':'arms5';return m}
const WRITHE=`{float w=uHex,t=uTime,y=transformed.y,z=transformed.z,h=smoothstep(.045,.13,y),l=smoothstep(-.03,-.13,y),ar=smoothstep(.045,.105,abs(z))*step(y,.135)*step(.03,y);
 float tw=h*(.05*sin(t*1.1)+w*(.42*sin(t*9.7)+.24*sin(t*16.3)));float c=cos(tw),s=sin(tw);transformed.xz=mat2(c,-s,s,c)*transformed.xz;transformed.xz+=h*w*vec2(.016*sin(t*12.1),.020*sin(t*8.3+1.));transformed.y+=ar*w*.030*sin(t*14.+sign(z)*1.3)+ar*.003*sin(t*1.7);
 float k=sin(t*15.3+sign(z)*1.57);transformed.x+=l*w*.034*k;transformed.y+=l*w*.010*abs(k);transformed.z+=l*.004*sin(t*1.3);}`;
// ------------------------------------------------------------ geometry kit
let Q=1;const qs=(n,lo)=>n<=lo?n:Math.max(lo,Math.round(n*Q));
const sph=(r,a=8,b=6,...o)=>new THREE.SphereGeometry(r,qs(a,6),qs(b,4),...o),tor=(R_,r,a=6,b=16,...o)=>new THREE.TorusGeometry(R_,r,qs(a,4),qs(b,10),...o);
/** closed or open parametric grid. f(u,v)->[x,y,z] */
function grid(nu,nv,f,wrap=true,uvs=[1,1]){const P=[],U=[],I=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){P.push(...f(i/nu,j/nv));U.push(i/nu*uvs[0],j/nv*uvs[1])}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;I.push(a,b,c,b,d,c)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
  if(wrap){const N=g.attributes.normal;for(let j=0;j<=nv;j++){const a=j*(nu+1),b=a+nu,x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b),l=Math.hypot(x,y,z)||1;N.setXYZ(a,x/l,y/l,z/l);N.setXYZ(b,x/l,y/l,z/l)}}return g}
const crv=(P)=>new THREE.CatmullRomCurve3(P.map(p=>new V3(...p)),false,'centripetal');
/** round tube along control points; r number|fn(t); fl = flatten factor of the binormal axis */
function tube(P,r,n=16,k=8,{fl=1,uv=[1,1]}={}){if(Q<1){n=n<4?n:Math.max(3,Math.ceil(n*Q*.92));k=qs(k,4)}const c=crv(P),F=c.computeFrenetFrames(n,false),pts=c.getSpacedPoints(n);
  return grid(k,n+2,(u,v)=>{const q=clamp(Math.round(v*(n+2))-1,0,n),e=(v===0||v===1)?0:1,rr=(typeof r==='function'?r(q/n):r)*e,a=u*TAU,p=pts[q],N=F.normals[q],B=F.binormals[q],x=cos(a)*rr,y=sin(a)*rr*fl;return[p.x+N.x*x+B.x*y,p.y+N.y*x+B.y*y,p.z+N.z*x+B.z*y]},true,uv)}
const lathe=(p,k=20)=>new THREE.LatheGeometry(p.map(q=>new THREE.Vector2(Math.max(q[0],1e-5),q[1])),k>9?qs(k,10):k);
const TM=(p=[0,0,0],r=[0,0,0],s=1)=>new M4().compose(new V3(...p),new Q4().setFromEuler(new THREE.Euler(...r)),typeof s==='number'?new V3(s,s,s):new V3(...s));
/** matrix taking +Y to direction d at p */
const along=(p,d,s=1,roll=0)=>new M4().compose(new V3(...p),new Q4().setFromUnitVectors(new V3(0,1,0),new V3(...d).normalize()).multiply(new Q4().setFromAxisAngle(new V3(0,1,0),roll)),typeof s==='number'?new V3(s,s,s):new V3(...s));
let CUR={C:{}};
class Kit{constructor(){this.g=[];this.C=CUR.C;this.id=CUR.id;this.s='';this.L=CUR.L}
  add(g,o={}){if(this.L)o=this.L(o,this);const{c=0xffffff,t=PLAIN,ro=.5,me=0,em=0,m=null,sh=null}=o;g=g.index?g:(()=>{g.setIndex([...Array(g.attributes.position.count).keys()]);return g})();if(m){g.applyMatrix4(m);if(m.determinant()<0){const n=g.attributes.normal;if(n)for(let i=0;i<n.array.length;i++)n.array[i]*=-1}}if(!g.attributes.normal)g.computeVertexNormals();
    const P=g.attributes.position,N=g.attributes.normal,n=P.count,C=new Float32Array(n*3),T=new Float32Array(n*4),q=new THREE.Color(c),e=new THREE.Color();
    for(let i=0;i<n;i++){let k=sh?sh(P.getX(i),P.getY(i),P.getZ(i),N.getX(i),N.getY(i),N.getZ(i)):1;if(k.isColor)e.copy(k);else e.copy(q).multiplyScalar(k);e.toArray(C,i*3);T.set([t,ro,me,em],i*4)}
    g.setAttribute('color',new THREE.BufferAttribute(C,3));g.setAttribute('aT',new THREE.BufferAttribute(T,4));g.setAttribute('aO',new THREE.BufferAttribute(new Float32Array(P.array),3));
    for(const k of Object.keys(g.attributes))if(!['position','normal','uv','color','aT','aO'].includes(k))g.deleteAttribute(k);g.userData.s=this.s;this.g.push(g);return this}
  geo(m){const g=mergeGeometries(this.g.map(a=>{if(!a.attributes.uv)a.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(a.attributes.position.count*2),2));return a}));if(m)g.applyMatrix4(m);g.computeBoundingSphere();return g}}
const BR={c:0xd9a441,t:BRASS,ro:.24,me:1},BE={...BR,t:ENGR,ro:.28},ST={c:0xc9d0d6,t:STEEL,ro:.2,me:1},DK={c:0x5b6168,t:STEEL,ro:.32,me:1},WD={c:0x7a4320,t:WOOD,ro:.34,me:0},GOLD={c:0xf2bd4e,t:BRASS,ro:.18,me:1};
/** faceted blade: S = list of [xFactor(-1 spine..1 edge), thicknessFactor]; mirrored */
function blade(K,{y0,L,cx,w,th,S,n=26,c=ST,sh2=null}){K.B={y0,L,cx,wl:w,wr:w,th,S};const pts=[...S.map(s=>[s[0],s[1]]),...S.slice(1,-1).reverse().map(s=>[s[0],-s[1]])];const m=pts.length;
  for(let i=0;i<m;i++){const a=pts[i],b=pts[(i+1)%m];K.add(grid(1,n,(u,v)=>{const x=lerp(a[0],b[0],u),z=lerp(a[1],b[1],u);return[cx(v)+x*w(v),y0+v*L,z*th(v)]},false),{...c,edge:(!a[1]||!b[1])&&Math.abs(a[0]-b[0])<.76?1:0,sh:sh2||((x,y)=>.86+.14*sat((y-y0)/.1))})}}
const gripWrap=(K,r,y0,y1,{turns=14,c=0x2c1a10,wire=0xd9a441}={})=>{K.add(grid(12,18,(u,v)=>{const y=lerp(y0,y1,v),q=r*(.86+.2*sin(v*PI));return[cos(u*TAU)*q*1.12,y,sin(u*TAU)*q*.88]},true,[0,1]),{c,t:WRAP,ro:.6});
  const g=K.g[K.g.length-1],U=g.attributes.uv,P=g.attributes.position;for(let i=0;i<U.count;i++)U.setXY(i,0,(P.getY(i)-y0)/(y1-y0)*turns+(i%13)/12);
  if(wire){const p=[],n=turns*12;const g2=grid(3,n>>1,(u,v)=>{const a=v*(turns/2)*TAU,y=lerp(y0+.004,y1-.004,v),q=r*(.88+.2*sin(v*PI))+.0009,k=.0011;return[cos(a)*(q*1.12+cos(u*TAU)*k),y+sin(u*TAU)*k,sin(a)*(q*.88+cos(u*TAU)*k)]});K.add(g2,{...BR,c:wire})}};
// ------------------------------------------------------------ swords
const MK={
cutlass(){const K=new Kit(),L=.735,y0=.066,cx=v=>.008*sin(v*2.2)-.082*v*v+.012*v;
  const w=v=>v<.80?.0215+.0075*v:.0275*Math.pow(Math.max(0,1-((v-.80)/.2)**1.7),.62)+.0004;
  if(PX.std(K,'blade')){blade(K,{y0,L,cx:v=>cx(v)+(v>.8?-.022*((v-.8)/.2)**2:0),w,th:v=>.0040*(1-v*.55),S:[[-1,.0],[-.96,.62],[-.70,1],[-.62,.42],[-.28,.40],[-.18,.92],[.55,.55],[1,0]],n:34});}
  if(PX.std(K,'grip')){gripWrap(K,.0148,-.058,.052);}
  // scalloped shell guard: big ribbed clam covering the knuckles, plus a small rear lobe
  if(PX.std(K,'guard')){const shell=(dir,R,dep)=>{const g=grid(30,9,(u,v)=>{const a=(u-.5)*2.5,rb=1+.045*Math.abs(cos((u-.5)*22))*v+.02*v,r=R*v*rb*(1-.12*Math.abs(u-.5));return[dir*(cos(a)*r+.004),.060-dep*v*v*(.55+.45*cos(a)),sin(a)*r*.98]},false);
    K.add(g,{...BR,sh:(x,y,z)=>{const q=Math.hypot(x,z)/R;return(.55+.5*q)*(1-.34*Math.pow(Math.abs(sin(Math.atan2(z,Math.abs(x)))*0+sin(Math.atan2(z,Math.abs(x))*8.8)),6)*sat(q*2))}});
    K.add(tube([...Array(15)].map((_,i)=>{const u=i/14,a=(u-.5)*2.5,rb=1+.045*Math.abs(cos((u-.5)*22))+.02,r=R*rb*(1-.12*Math.abs(u-.5));return[dir*(cos(a)*r+.004),.060-dep*(.55+.45*cos(a)),sin(a)*r*.98]}),.0021,44,5),BR)};
  shell(1,.074,.042);shell(-1,.040,.016);
  K.add(lathe([[.0,.054],[.019,.055],[.021,.059],[.019,.064],[0,.066]],18),BR);
  K.add(tube([[.066,.030,0],[.074,.004,0],[.066,-.030,0],[.038,-.058,0],[.006,-.066,0]],t=>.0038+.0022*sin(t*PI),18,8,{fl:1.7}),BE);}
  if(PX.std(K,'pommel')){K.add(lathe([[0,-.094],[.007,-.093],[.0075,-.089],[.0075,-.089],[.016,-.084],[.0195,-.076],[.0165,-.067],[.0115,-.062],[.0125,-.058],[.0145,-.056],[.0145,-.052],[0,-.052]],16),BR);}
  return{K,tip:[cx(1)-.022,y0+L,0],blade:1}},
shortsword(){const K=new Kit(),L=.50,y0=.066;
  if(PX.std(K,'blade')){blade(K,{y0,L,cx:()=>0,w:v=>v<.72?.0235-.003*v:.0213*Math.pow(Math.max(0,1-((v-.72)/.28)**1.6),.8)+.0003,th:v=>.0048*(1-v*.4),S:[[-1,0],[-.42,.86],[-.26,.42],[0,.36],[.26,.42],[.42,.86],[1,0]],n:26});}
  if(PX.std(K,'grip')){K.add(grid(14,16,(u,v)=>{const y=lerp(-.056,.052,v),q=.0142+.0028*sin(v*PI)+.0011*Math.max(0,sin(v*TAU*5));return[cos(u*TAU)*q*1.1,y,sin(u*TAU)*q*.86]}),{c:0x4a2817,t:WOOD,ro:.42});
  for(const y of[-.030,.0,.030])K.add(lathe([[.0165,y-.002],[.0195,y-.001],[.0195,y+.001],[.0165,y+.002]],14),{...BR,m:TM([0,0,0],[0,0,0],[1.02,1,.86])});}
  // sturdy cross with drooping knobs and a side ring
  if(PX.std(K,'guard')){K.add(tube([[-.082,.050,0],[-.060,.053,0],[-.02,.060,0],[.02,.060,0],[.060,.053,0],[.082,.050,0]],t=>.0062+.003*sin(t*PI),18,8,{fl:.8}),BE);
  for(const s of[1,-1])K.add(sph(.0105,12,9),{...BR,m:TM([s*.085,.0495,0])});
  K.add(tube([...Array(13)].map((_,i)=>{const a=i/12*PI;return[cos(a)*.034,.056-.008*sin(a),sin(a)*.036]}),t=>.0034+.0016*sin(t*PI),20,7),BR);
  K.add(lathe([[0,.052],[.021,.053],[.0225,.058],[.0205,.066],[0,.067]],16),{...BR,m:TM([0,0,0],[0,0,0],[1.3,1,.8])});}
  if(PX.std(K,'pommel')){K.add(lathe([[0,-.096],[.006,-.095],[.0075,-.091],[.0075,-.091],[.017,-.087],[.021,-.076],[.017,-.065],[.0115,-.060],[.0145,-.057],[.0145,-.053],[0,-.053]],16),BE);}
  return{K,tip:[0,y0+L,0],blade:1}},
rapier(){const K=new Kit(),L=1.04,y0=.075;
  if(PX.std(K,'blade')){blade(K,{y0,L,cx:()=>0,w:v=>v<.05?.0085:.0098*(1-v*.55)*Math.min(1,(1-v)*26+.05),th:v=>.0052*(1-v*.6),S:[[-1,0],[0,1],[1,0]],n:20});}
  if(PX.std(K,'grip')){gripWrap(K,.0128,-.062,.045,{turns:22,c:0x15100e,wire:0xcfd6da});}
  const S={c:0xd3d9de,t:STEEL,ro:.16,me:1},T=(p,r=.0031,n=22)=>K.add(tube(p,t=>r*(.75+.5*sin(t*PI)),n,7),S);
  // swept hilt: quillons, knuckle bow, side rings and crossing branches
  if(PX.std(K,'guard')){T([[-.105,.030,.012],[-.085,.044,.006],[-.03,.052,0],[.03,.052,0],[.075,.060,-.006],[.100,.082,-.012]],.0042,24);
  for(const p of[[-.108,.027,.013],[.103,.087,-.013]])K.add(sph(.0078,10,8),{...GOLD,m:TM(p)});
  T([[.028,.052,0],[.060,.030,.004],[.070,-.008,.005],[.052,-.050,.003],[.010,-.074,0]],.0037,26);
  for(const s of[1,-1]){T([[-.020,.054,0],[-.016,.066,s*.030],[.010,.076,s*.048],[.034,.070,s*.034],[.034,.054,s*.004]],.0033);T([[-.014,.086,0],[-.006,.094,s*.022],[.012,.094,s*.030],[.026,.080,s*.018],[.030,.056,s*.002]],.0028);
    T([[.034,.052,s*.006],[.058,.044,s*.030],[.064,.018,s*.030],[.066,-.010,s*.008]],.0027);T([[.012,.076,s*.048],[.044,.060,s*.044],[.062,.036,s*.024]],.0025);
    K.add(sph(.0058,8,6),{...GOLD,m:TM([.010,.077,s*.049])})}
  K.add(tube([[-.018,.052,0],[-.022,.072,0],[-.012,.090,0]],.0028,10,6),S);K.add(tube([[.018,.052,0],[.024,.072,0],[.012,.092,0]],.0028,10,6),S);}
  if(PX.std(K,'pommel')){K.add(lathe([[0,-.112],[.004,-.111],[.0055,-.106],[.0055,-.106],[.013,-.101],[.0175,-.088],[.013,-.074],[.0085,-.070],[.0125,-.066],[.0125,-.061],[0,-.061]],8),{...S,ro:.2});}K.add(lathe([[.0125,.044],[.0150,.046],[.0150,.051],[0,.054]],14),GOLD);
  if(PX.std(K,'pommel')){K.add(lathe([[.0176,-.0905],[.0186,-.088],[.0176,-.0855]],8),GOLD);}
  return{K,tip:[0,y0+L,0],blade:1}},
// ------------------------------------------------------------ guns
flintlock(){const K=new Kit();stock(K,[[-.052,-.098,.021,.0185],[-.046,-.080,.0185,.0165],[-.024,-.035,.0165,.0140],[.002,.006,.0165,.0138],[.034,.036,.0195,.0150],[.075,.048,.0190,.0162],[.13,.050,.0165,.0155],[.22,.0535,.0125,.0140],[.292,.0555,.0100,.0128],[.296,.0555,.004,.006]],34);
  barrel(K,.0635,[[.0128,.045],[.0128,.15],[.0128,.15],[.0132,.152],[.0132,.156],[.0106,.158],[.0094,.32],[.0094,.32],[.0112,.324],[.0118,.330],[.0104,.336]],.0068,DK,8);
  K.s='trim';K.BT={p:[0,-.103,-.0545],d:[0,.93,.36],r:.0235};if(PX.std(K,'trim'))K.add(lathe([[0,-.030],[.010,-.029],[.019,-.022],[.0245,-.010],[.0235,.003],[.0195,.008],[.0195,.011],[0,.011]],18),{...BE,m:along([-.054,-.103,0].reverse().map((v,i)=>[0,-.103,-.0545][i]),[0,.93,.36],[.93,1,1.08])});
  // grotesque nose of the butt cap
  if(!K.C.trim)K.add(sph(.0065,10,8),{...GOLD,m:TM([0,-.131,-.066])});
  for(const z of[.205,.288])K.add(lathe([[.0,-.004],[.0163,-.004],[.0172,-.001],[.0163,.005],[0,.005]],16),{...BR,m:TM([0,.0565,z],[PI/2,0,0],[.95,1,1.02])});
  lock(K,[-.0150,.049,.070],.92);guard(K,.050,.026,.085,.9);
  K.add(tube([[0,.0405,.145],[0,.0405,.312]],.0036,3,7),{...WD,c:0x3a2010});K.add(tube([[0,.0405,.310],[0,.0405,.322]],.0046,3,8),BR);
  inlay(K,.0148,[[-.018,-.020],[-.004,.010],[.006,.006],[.018,.030]]);
  K.s='sight';if(PX.std(K,'sight'))K.add(sph(.0022,6,5),{...BR,m:TM([0,.0745,.318])});
  return{K,a:GUN_A.pistol,muzzle:[0,.0635,.345],gun:'pistol'}},
blunderbuss(){const K=new Kit();stock(K,[[-.352,-.090,.060,.0200],[-.345,-.0895,.0605,.0215],[-.27,-.066,.0475,.0215],[-.17,-.036,.0330,.0195],[-.08,-.012,.0225,.0175],[0,.004,.0195,.0165],[.055,.018,.0245,.0185],[.11,.026,.0270,.0210],[.20,.028,.0240,.0215],[.30,.031,.0175,.0195],[.345,.034,.0130,.0170],[.350,.034,.004,.006]],40);
  barrel(K,.0475,[[.0195,.055],[.0195,.15],[.0195,.15],[.0215,.153],[.0215,.159],[.0172,.162],[.0165,.30],[.0185,.36],[.0235,.42],[.0330,.475],[.0480,.520],[.0480,.520],[.0520,.523],[.0535,.530],[.0510,.536]],.044,{...BR,ro:.2},24,[.0130,.34]);
  for(const z of[.222,.333])K.add(lathe([[.0235,-.005],[.0247,-.001],[.0235,.006]],18),{...BR,m:TM([0,.040,z],[PI/2,0,0],[.92,1,1])});
  if(!PX.bk(K))K.add(lathe([[.0265,-.003],[.028,0],[.0265,.003]],22),{...BE,m:TM([0,.0475,.440],[PI/2,0,0])});
  butt(K,-.353,-.090,.061,.0215);lock(K,[-.0200,.036,.098],1.18);guard(K,.072,.0,.10,1.15);
  K.add(tube([[0,.0125,.20],[0,.0160,.36],[0,.0165,.44]],.0046,4,7),{...WD,c:0x2f190c});K.add(tube([[0,.0165,.438],[0,.0167,.455]],.0062,3,8),BR);
  inlay(K,.0195,[[-.26,-.075],[-.20,-.052],[-.15,-.040],[-.11,-.018]]);
  K.s='sight';PX.std(K,'sight');return{K,a:GUN_A.long,muzzle:[0,.0475,.545],gun:'long',fore:[0,.018,.275],twoHand:true}},
rifle(){const K=new Kit();stock(K,[[-.400,-.135,.064,.0165],[-.392,-.134,.0645,.0185],[-.335,-.108,.0470,.0195],[-.26,-.070,.0290,.0190],[-.17,-.036,.0225,.0175],[-.08,-.012,.0205,.0165],[0,.004,.0190,.0155],[.055,.016,.0225,.0170],[.11,.022,.0235,.0185],[.22,.025,.0195,.0175],[.45,.028,.0150,.0150],[.75,.031,.0120,.0132],[.935,.033,.0095,.0120],[.940,.033,.004,.006]],52);
  barrel(K,.0405,[[.0150,.055],[.0142,.26],[.0142,.26],[.0158,.264],[.0158,.272],[.0118,.276],[.0104,1.0],[.0104,1.0],[.0128,1.006],[.0140,1.018],[.0140,1.018],[.0112,1.024],[.0122,1.040]],.0072,DK,8);
  for(const[z,l]of[[.30,.007],[.46,.010],[.62,.007],[.78,.010],[.925,.016]])K.add(lathe([[.0172,-l],[.0186,-l*.7],[.0178,0],[.0186,l*.7],[.0172,l]],14),{...(l>.009?BE:BR),m:TM([0,.0362,z],[PI/2,0,0],[.93,1,1.12])});
  butt(K,-.401,-.135,.065,.0185);lock(K,[-.0176,.032,.098],1.12);guard(K,.072,-.002,.105,1.1);
  K.add(tube([[0,.0105,.20],[0,.0165,.60],[0,.0190,.985]],.0038,8,7),{c:0x9aa0a4,t:STEEL,ro:.3,me:1});K.add(tube([[0,.019,.982],[0,.019,1.004]],t=>.0045+.0016*t,3,8),BR);
  inlay(K,.0182,[[-.33,-.115],[-.27,-.080],[-.20,-.052],[-.13,-.030]]);
  // ivory star, sights, sling and rings, tassel
  for(let i=0;i<7;i++){const a=i/7*TAU;for(const s of[1,-1])K.add(sph(.0034,6,5),{c:0xe9dfc6,t:PLAIN,ro:.35,m:TM([s*.0180,-.122+cos(a)*.017,-.362+sin(a)*.017],[0,0,0],[.5,1,1])})}
  for(const s of[1,-1])K.add(sph(.0072,10,8),{c:0xb5232a,t:PLAIN,ro:.12,em:.18,m:TM([s*.0180,-.122,-.362],[0,0,0],[.45,1,1])});
  K.s='sight';if(PX.std(K,'sight')){K.add(new THREE.BoxGeometry(.0024,.008,.016),{...BR,m:TM([0,.0545,1.008])});K.add(new THREE.BoxGeometry(.015,.010,.004),{...BR,m:TM([0,.0580,.245])})}K.s='trim';
  const sl=grid(3,34,(u,v)=>{const z=lerp(-.255,.620,v),sg=-.105*4*v*(1-v)-.012*sin(v*9);return[(u-.5)*.022*(1-.3*Math.abs(v-.5))+.012*sin(v*5),lerp(-.100,.010,v)+sg,z]},false,[1,1]);K.add(sl,{c:0x4a2a17,t:PLAIN,ro:.62,sh:(x,y,z)=>.75+.3*noise2(z*60,x*200)});
  for(const[y,z]of[[-.100,-.255],[.010,.620]])K.add(tor(.0085,.0017,6,14),{...BR,m:TM([0,y+.002,z],[0,0,0])});
  for(let i=0;i<9;i++){const a=i*2.4,r=.006;K.add(tube([[0,-.108,-.255],[cos(a)*r,-.125,-.255+sin(a)*r],[cos(a)*r*1.8,-.165-.012*sin(a*3),-.257+sin(a)*r*1.6]],.0017,5,4),{c:0x8e1a1c,t:PLAIN,ro:.9})}
  K.add(sph(.0065,9,7),{...BR,m:TM([0,-.110,-.255])});
  return{K,a:GUN_A.long,muzzle:[0,.0405,1.05],gun:'long',fore:[0,.012,.365],twoHand:true}},
grenade(){const K=new Kit(),r=.052;K.add(sph(r,32,22),{c:0x3b3e44,t:IRON,ro:.46,me:.75,m:TM([.012,.012,0])});
  K.add(tor(r+.0002,.0016,6,40),{c:0x34363b,t:IRON,ro:.5,me:.8,m:TM([.012,.012,0],[0,.4,0])});
  K.add(lathe([[.0,-.004],[.021,-.004],[.0225,0],[.0215,.004],[.0150,.006],[.0140,.015],[.0140,.015],[.0165,.017],[.0165,.021],[.010,.022],[.009,.018],[0,.018]],20),{...BR,m:TM([.012,.0605,0])});
  for(let i=0;i<8;i++){const a=i/8*TAU;K.add(sph(.0024,6,5),{...BR,m:TM([.012+cos(a)*.0192,.0655,sin(a)*.0192])})}
  // embossed skull cartouche
  if(K.C.form!=='skull'){K.add(sph(.017,14,12),{...BR,m:TM([.012,.016,r-.0035],[0,0,0],[1,1.05,.34])});for(const s of[1,-1])K.add(sph(.0046,8,6),{c:0x15100a,ro:.9,m:TM([.012+s*.0062,.017,r+.0012],[0,0,0],[1,1.1,.6])});K.add(new THREE.BoxGeometry(.014,.008,.006),{...BR,m:TM([.012,.0005,r-.0018])});for(let i=0;i<4;i++)K.add(new THREE.BoxGeometry(.0008,.007,.0066),{c:0x15100a,ro:.9,m:TM([.0075+i*.003,.0,r-.0016])})}
  const F=[[.012,.078,0],[.010,.096,.004],[.020,.110,.002],[.036,.114,-.004],[.044,.126,-.002]];K.add(tube(F,t=>.0034+.0005*sin(t*70),26,7,{uv:[1,16]}),{c:0xb39a6b,t:WRAP,ro:.9});
  return{K,muzzle:null,tip:F[4],spark:F[4]}},
// ------------------------------------------------------------ relics
trident(){const K=new Kit(),R=rng(11),BZ={c:0x5f7a62,t:BRASS,ro:.42,me:.85},B2={c:0xa9803e,t:BRASS,ro:.3,me:1},y0=-.80,y1=.86;
  // twisted narwhal-like bronze shaft
  K.add(grid(10,70,(u,v)=>{const y=lerp(y0,y1,v),a=u*TAU,r=.0150+.0034*Math.pow(Math.abs(sin((a+y*17)*1.5)),1.5)-.0015*v;return[cos(a)*r,y,sin(a)*r]}),{...BZ,sh:(x,y,z)=>.55+.75*smooth(.0135,.0185,Math.hypot(x,z))});
  gripWrap(K,.0205,-.085,.085,{turns:12,c:0x1c2f33,wire:0xb58a3c});
  K.add(lathe([[0,-.105],[.004,-.10],[.012,-.07],[.021,-.035],[.021,-.035],[.026,-.030],[.026,-.022],[.019,-.017],[.019,.0],[.025,.006],[.022,.014],[0,.014]],16),{...B2,m:TM([0,y0+.01,0])});
  for(const y of[-.42,.10,.42,.70])K.add(lathe([[.0165,-.014],[.0215,-.011],[.0235,-.004],[.0205,0],[.0235,.004],[.0215,.011],[.0165,.014]],16),{...B2,m:TM([0,y,0])});
  // crown socket + three barbed prongs in the XY plane (flat side +-Z)
  K.add(lathe([[.016,-.09],[.022,-.075],[.034,-.03],[.030,-.012],[.037,0],[.034,.020],[.022,.045],[.016,.075],[0,.075]],20),{...B2,m:TM([0,.93,0])});
  const pr=(P,w,th,n=26)=>{const c=crv(P),pts=c.getSpacedPoints(n),tg=[...Array(n+1)].map((_,i)=>c.getTangentAt(i/n));const S=[[-1,0],[-.4,.9],[0,1],[.4,.9],[1,0]],Q=[...S,[.4,-.9],[0,-1],[-.4,-.9]];
    for(let k=0;k<8;k++){const a=Q[k],b=Q[(k+1)%8];K.add(grid(1,n,(u,v)=>{const i=Math.round(v*n),p=pts[i],t=tg[i],x=lerp(a[0],b[0],u)*w(v),z=lerp(a[1],b[1],u)*th(v);return[p.x+t.y*x,p.y-t.x*x,p.z+z]},false),{c:0xb08a4a,t:BRASS,ro:.27,me:1,sh:(x,y,z)=>.42+.75*smooth(1.02,1.36,y)*sat(1-Math.abs(z)*60)+.2})}};
  const wd=v=>v<.70?.0135+.0035*sin(v*8):lerp(.036,.0,Math.pow((v-.70)/.30,.8)),wt=v=>.0115*(1-v*.55);
  if(!K.C.form){pr([[0,.985,0],[0,1.12,0],[0,1.30,0],[0,1.50,0]],wd,wt);for(const s of[1,-1]){pr([[s*.012,.955,0],[s*.075,.962,0],[s*.125,1.010,0],[s*.128,1.12,0],[s*.108,1.25,0],[s*.112,1.40,0]],wd,wt,34);
    K.add(tube([[s*.03,.945,0],[s*.10,.930,.0],[s*.150,.955,0],[s*.155,1.0,0],[s*.130,1.005,0]],t=>.0075*(1-t*.75),20,7),B2);
    K.add(new THREE.OctahedronGeometry(.0135,1),{c:0x2bffd9,ro:.08,em:1.7,m:TM([s*.118,.985,0],[0,0,0],[.8,1.15,1.25])})}}
  K.pr=pr;K.wd=wd;K.wt=wt;PX.form(K);
  // heart gem
  for(const s of[1,-1])K.add(new THREE.OctahedronGeometry(.026,1),{c:0x19f0d2,ro:.05,em:2.3,m:TM([0,.945,s*.024],[0,0,0],[.75,1.2,.55])});K.add(tor(.0275,.004,7,24),{...GOLD,m:TM([0,.945,.030],[0,0,0],[.82,1.22,1])});K.add(tor(.0275,.004,7,24),{...GOLD,m:TM([0,.945,-.030],[0,0,0],[.82,1.22,1])});
  // runes down the shaft
  for(const[a,b]of[[.13,.39],[.45,.67]]){const n=Math.round((b-a)/.042);K.add(grid(10,1,(u,v)=>[cos(u*TAU)*.0196,lerp(a,b,v),sin(u*TAU)*.0196],true,[3,n]),{c:0x2affd8,t:RUNE,em:2.4})}
  barn(K,R,46,()=>{const y=[-.70,-.28,.55,.80,.90,1.02][R()*6|0]+(R()-.5)*.16,a=R()*TAU,r=y>.86&&y<1?.031:.0175;return[[cos(a)*r,y,sin(a)*r],[cos(a),.15,sin(a)]]},.0055,.0125);
  coral(K,R,[[.018,.80,.010],[-.017,.86,-.008],[.004,.62,-.018],[-.01,-.60,.016]],0xd2543c,.075);coral(K,R,[[-.03,.90,.018],[.028,.915,-.018]],0xe8764e,.06);
  return{K,tip:[0,1.50,0],relic:1,twoHand:true,pre:new M4().makeRotationY(PI/2)}},
conch(){const K=new Kit(),turns=6.4,TT=turns*TAU,b=.076; // log-spiral spindle; axis = local z' (front lip at +)
  const S=.190,ax=v=>{const t=v*TT,e=Math.exp(-b*(TT-t));return{t,e}};
  const pt=(u,v,o=0)=>{const{t,e}=ax(v),a=u*TAU,fl=smooth(.86,1,v),kn=Math.pow(Math.max(0,cos(t*4)),5)*smooth(.25,.9,v);let r=.40*e*S*(1+o*.0)+o;const ca=cos(a),sa=sin(a);const sh=Math.exp(-(((a-.95)/.42)**2));r*=1+sh*(.18+.62*kn)+fl*.55*Math.max(0,cos(a-.15));
    const cx=.40*e*S,X=cx+ca*r*.98,Z=-2.05*e*S+sa*r*1.02-(a>PI?.42*e*S*Math.pow(sin(a-PI),1)*(1.1+fl*.4):0);return[cos(t)*X,Z,sin(t)*X]};
  const M=new M4().makeRotationZ(-1.18).premultiply(new M4().makeTranslation(.075,.150,0)).multiply(new M4().makeRotationY(2.35)).multiply(new M4().makeScale(1,-1,1)).multiply(new M4().makeTranslation(0,.200,0));
  const cr=new THREE.Color(),c1=new THREE.Color(0xf0d8b4),c2=new THREE.Color(0xc4562f),c3=new THREE.Color(0x1d7f88),c4=new THREE.Color(0x6a2f86);
  const g=grid(Q<1?18:24,Q<1?92:130,(u,v)=>pt(u,v),true,[1,1]),P=g.attributes.position,U=g.attributes.uv,col=[];for(let i=0;i<P.count;i++){const u=U.getX(i),v=U.getY(i),n=noise2(v*90,u*7),sp=smooth(.52,.75,noise2(v*140+4,u*16));cr.copy(c1).lerp(c2,smooth(.35,.75,n)*.8).lerp(c3,smooth(.45,.8,noise2(u*9+20,v*26))*.7).lerp(c4,sp*.45);const cav=Math.exp(-(((u*TAU-0)/.35)**2))*0;cr.multiplyScalar(.95-cav);col.push(cr.clone())}
  let q=0;K.add(g,{t:SHELL,ro:.16,me:.12,m:M,body:1,sh:()=>col[q++]});
  // glowing pink throat inside the mouth
  K.add(grid(26,16,(u,v)=>{const w=lerp(.90,.996,v),p=pt(u,w),{t,e}=ax(w),c=[cos(t)*.40*e*S,-2.05*e*S,sin(t)*.40*e*S];return[lerp(c[0],p[0],.90),lerp(c[1],p[1],.90),lerp(c[2],p[2],.90)]}),{c:0xff7a8e,ro:.2,em:.55,m:M});
  // gilded lip
  K.add(tube([...Array(31)].map((_,i)=>pt((i%30)/30,1)),.0046,64,7),{...GOLD,m:M});
  // rune ribbon on the last whorl
  K.add(grid(2,60,(u,v)=>pt(lerp(.285,.415,u),lerp(.70,.985,v),.0022),false,[1,9]),{c:0xffb347,t:RUNE,em:2.6,m:M});{const g=K.g[K.g.length-1],U=g.attributes.uv;for(let i=0;i<U.count;i++)U.setXY(i,U.getY(i),.999*U.getX(i))}
  K.add(grid(2,50,(u,v)=>pt(lerp(.60,.72,u),lerp(.74,.985,v),.0022),false,[1,8]),{c:0x5ef0ff,t:RUNE,em:2.0,m:M});{const g=K.g[K.g.length-1],U=g.attributes.uv;for(let i=0;i<U.count;i++)U.setXY(i,U.getY(i)+20,.999*U.getX(i))}
  // gold mouthpiece at the apex, chain of pearls round the waist, and a wrapped handle strap
  const ap=new V3(0,.012,0).applyMatrix4(M),am=new V3(0,1,0).transformDirection(M);K.add(lathe([[.006,.060],[.0135,.056],[.0125,.046],[.0065,.030],[.0062,.012],[.0085,.008],[.0085,.002],[.013,-.006],[.022,-.036],[.026,-.040],[.026,-.046],[.0,-.046]],18),{...GOLD,m:new M4().compose(ap,new Q4().setFromUnitVectors(new V3(0,1,0),am),new V3(1,1,1))});
  K.add(grid(12,20,(u,v)=>{const a=u*TAU,y=lerp(-.075,.082,v),r=.0165+.003*sin(v*PI);return[cos(a)*r*1.1,y,sin(a)*r]},true,[0,1]),{c:0x2a1b14,t:WRAP,ro:.6});{const g=K.g[K.g.length-1],U=g.attributes.uv,P2=g.attributes.position;for(let i=0;i<U.count;i++)U.setXY(i,0,P2.getY(i)*95)}
  K.add(lathe([[0,-.112],[.009,-.108],[.014,-.098],[.0105,-.088],[.0175,-.082],[.0175,-.074],[0,-.074]],16),GOLD);K.add(lathe([[.0175,.072],[.021,.078],[.026,.094],[.034,.104],[.0,.106]],18),GOLD);
  for(let i=0;i<5;i++){const a=i/5*TAU+.3;K.add(tube([[cos(a)*.026,.094,sin(a)*.026],[cos(a)*.052+.01,.112,sin(a)*.052],[cos(a)*.066+.02,.140,sin(a)*.062]],t=>.0052*(1-t*.8),10,6),GOLD)}
  const R=rng(4);for(let i=0;i<7;i++)K.add(sph(.0052-.0004*i,9,7),{c:0xf4ead8,t:SHELL,ro:.12,m:TM([.004*sin(i),-.118-i*.0088,.003*cos(i*2)])});barn(K,R,9,()=>{const u=.05+R()*.3,v=.80+R()*.12,p=new V3(...pt(u,v)),q2=new V3(...pt(u,v,.02)).sub(p);p.applyMatrix4(M);q2.transformDirection(M);return[p.toArray(),q2.toArray()]},.004,.008);
  const lip=new V3(...pt(.05,1)).applyMatrix4(M);K.pt=pt;K.M=M;PX.form(K);return{K,tip:[lip.x+.03,lip.y,lip.z],relic:1}},
eye(){const K=new Kit(),R=rng(9),C={c:0x191420,t:CORAL,ro:.34,me:.15,body:1},ey=.225;
  // gnarled haft of black coral
  K.add(tube([[.006,-.22,.004],[-.004,-.13,0],[0,-.04,0],[0,.06,0],[.003,.115,0]],t=>.0145+.004*sin(t*21)+.004*t+.006*Math.max(0,t-.8)*5*.4,40,10),C);
  gripWrap(K,.0205,-.070,.062,{turns:9,c:0x2d1530,wire:0x9a6bd0});K.add(tube([[.006,-.215,.004],[.012,-.245,.01],[.004,-.275,.018]],t=>.012*(1-t*.95),8,7),C);
  for(let i=0;i<4;i++){const a=i/4*TAU+.4;K.add(tube([[cos(a)*.012,-.14,sin(a)*.012],[cos(a)*.034,-.165,sin(a)*.034],[cos(a)*.040,-.205,sin(a)*.040]],t=>.0062*(1-t*.9),8,6),C)}
  // six claws that cradle the eye; open towards +X (pupil side)
  K.eyM=C;PX.form(K);if(!K.C.form)for(let i=0;i<6;i++){const a=(i+.5)/6*TAU,ca=cos(a),sa=sin(a),o=ca>0?.86:1.05,h=ca>0?-.045:.03;const q=(r,y)=>[ca*r,ey+y,sa*r];
    K.add(tube([q(.012,-.125),q(.050,-.118),q(.096*o+.01,-.075),q(.120*o,-.012+h*.3),q(.108*o,.052+h),q(.070*o,.098+h),q(.040*o,.112+h)],t=>(.0125-.003*t)*(1-Math.pow(t,3)*.94)*(1+.14*sin(t*26+i)),30,8),C);
    for(let k=0;k<3;k++){const t=.35+k*.2,p=crv([q(.012,-.125),q(.050,-.118),q(.096*o+.01,-.075),q(.120*o,-.012+h*.3),q(.108*o,.052+h),q(.070*o,.098+h),q(.040*o,.112+h)]).getPointAt(t);K.add(tube([p.toArray(),[p.x+ca*.016,p.y+.006,p.z+sa*.016],[p.x+ca*.028,p.y+.018,p.z+sa*.028]],s=>.0052*(1-s*.92),6,5),C)}}
  // violet crystals at the root
  for(let i=0;i<9;i++){const a=i*2.4,l=.018+R()*.022;K.add(new THREE.ConeGeometry(.0058,l,5),{c:0xa44dff,ro:.1,em:1.5,m:along([cos(a)*.026,.105+R()*.016,sin(a)*.026],[cos(a)*.8,1,sin(a)*.8])})}
  barn(K,R,12,()=>{const a=R()*TAU,y=-.20+R()*.12;return[[cos(a)*.016,y,sin(a)*.016],[cos(a),.2,sin(a)]]},.004,.008);
  return{K,tip:[.10,ey,0],relic:1,eye:[0,ey,0]}},
lantern(){const K=new Kit(),RU={c:0x6a5a4c,t:IRON,ro:.62,me:.7},B2={c:0x9c7436,t:BRASS,ro:.42,me:.9},dy=-.245; // hangs from the fist: body centre at dy
  const at=(p,o)=>K.add(p,{...o,m:(o.m||new M4()).clone().premultiply(new M4().makeTranslation(0,dy,0))});
  at(lathe([[0,.205],[.010,.203],[.013,.192],[.010,.183],[.020,.176],[.024,.165],[.018,.156],[.030,.148],[.072,.118],[.086,.104],[.086,.104],[.090,.100],[.088,.094],[.066,.092],[0,.092]],6),RU);at(lathe([[.018,.156],[.026,.152],[.018,.146]],18),B2);
  at(lathe([[0,-.098],[.062,-.098],[.074,-.104],[.088,-.108],[.092,-.114],[.092,-.124],[.092,-.124],[.078,-.130],[.070,-.142],[.045,-.152],[.022,-.170],[.010,-.176],[.007,-.190],[0,-.192]],6),RU);
  for(let i=0;i<6;i++){const a=i/6*TAU+0;const c=cos(a),s=sin(a);at(tube([[c*.080,-.110,s*.080],[c*.084,-.05,s*.084],[c*.081,.04,s*.081],[c*.080,.100,s*.080]],.0048,6,6),RU);at(tube([[c*.088,.100,s*.088],[c*.108,.112,s*.108],[c*.112,.132,s*.112],[c*.100,.136,s*.100]],t=>.0050*(1-t*.55),10,6),B2);
    at(tube([[c*.086,-.116,s*.086],[c*.110,-.124,s*.110],[c*.118,-.106,s*.118]],t=>.0050*(1-t*.8),8,6),RU);
    const b=a+TAU/12,C=cos(b),S_=sin(b),r=.0705;at(tor(.020,.0024,6,16,PI),{...B2,m:new M4().makeRotationY(-b+PI/2).setPosition(C*r,.072,S_*r)})}
  for(const y of[-.100,.094])at(lathe([[.074,y-.004],[.0835,y-.002],[.0835,y+.003],[.074,y+.005]],6),B2);
  // skull finials + chain + grip ring (fist axis = Y in hand, so the bar is authored along z and swung by the pivot)
  at(sph(.0165,12,10),{c:0xd8cba8,ro:.6,m:TM([0,.212,0],[0,0,0],[.9,1,1])});for(const s of[1,-1])at(sph(.0044,7,6),{c:0x36ff8a,ro:.5,em:2.2,m:TM([.0128,.212,s*.006])});
  for(let i=0;i<2;i++)K.add(tor(.0088,.0021,6,14),{...RU,m:TM([0,-.026+i*.014,0],[0,i*PI/2,0],[.75,1.05,1])});
  const R=rng(3);barn(K,R,16,()=>{const a=R()*TAU,q=R()<.5;return q?[[cos(a)*.080,dy+.112,sin(a)*.080],[cos(a)*.6,1,sin(a)*.6]]:[[cos(a)*.074,dy-.138,sin(a)*.074],[cos(a),-.6,sin(a)]]},.0045,.0095);
  for(let i=0;i<6;i++){const a=i*1.05+.4,r=.080,l=.05+R()*.07;K.add(grid(1,8,(u,v)=>[cos(a)*r+(u-.5)*.010*(1-v*.8)*-sin(a)+.006*sin(v*7+i)*cos(a),dy-.125-l*v,sin(a)*r+(u-.5)*.010*(1-v*.8)*cos(a)+.006*sin(v*7+i)*sin(a)],false),{c:0x2f4a24,ro:.5})}
  PX.form(K);return{K,tip:[0,dy,0],relic:1,flame:[0,dy-.005,0]}}
};
// ---- gun parts (gun space)
function stock(K,S,n,W=WD){K.s='stock';if(K.C.stock){const q=PX.stockMat(K,W,S);W=q.W;S=q.S}K.S=S;const m=S.length-1,at=(v,j)=>{const t=v*m,k=Math.min(m-1,Math.floor(t)),f=t-k,a=S[Math.max(0,k-1)][j],b=S[k][j],c=S[k+1][j],d=S[Math.min(m,k+2)][j];return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f)};const sg=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
  K.add(grid(Q<1?14:20,Q<1?Math.round(n*.72):n,(u,v)=>{const z=at(v,0),y=at(v,1),h=at(v,2),w=at(v,3),e=.002,dz=at(Math.min(1,v+e),0)-at(Math.max(0,v-e),0),dy=at(Math.min(1,v+e),1)-at(Math.max(0,v-e),1),l=Math.hypot(dz,dy)||1,a=u*TAU,q=v===0?0:1,ft=S[0][0]<-.2?smooth(.02,.22,v):1,N=sg(sin(a),.86)*h*q,X=sg(cos(a),.80)*w*q;return[X,y+N*lerp(1,dz/l,ft),z-N*dy/l*ft]}),{...W,sh:(x,y,z,nx,ny)=>.86+.2*ny});
  // surface probe for carvings: (z along the axis, angle, offset)
  K.sf=(Z,a,off=0)=>{let lo=0,hi=1;for(let i=0;i<24;i++){const q=(lo+hi)/2;at(q,0)<Z?lo=q:hi=q}const v=(lo+hi)/2,z=at(v,0),y=at(v,1),h=at(v,2)+off,w=at(v,3)+off,e=.002,dz=at(Math.min(1,v+e),0)-at(Math.max(0,v-e),0),dy=at(Math.min(1,v+e),1)-at(Math.max(0,v-e),1),l=Math.hypot(dz,dy)||1,N=sg(sin(a),.86)*h;return[sg(cos(a),.80)*w,y+N*dz/l,z-N*dy/l]};PX.stockExtra(K);K.s='barrel'}
function barrel(K,y,P,bore,M,seg=20,choke){K.s='barrel';K.BB={y,r:P[0][0],mr:P[P.length-1][0],z0:P[0][1],z1:P[P.length-1][1],P,bore,M,seg,choke};if(PX.barrel(K))return;const f=seg===8;const oct=P.findIndex((p,i)=>i>0&&p[0]===P[i-1][0]&&p[1]===P[i-1][1]);const m=TM([0,y,0],[PI/2,0,0]);
  if(f){const n=8,a0=PI/8;for(let i=0;i<n;i++){const a=a0+i/n*TAU,b=a0+(i+1)/n*TAU;K.add(grid(1,1,(u,v)=>{const p=P[Math.round(v)*(1)],r=p[0]*1.05;return[lerp(cos(a),cos(b),u)*r,p[1],lerp(sin(a),sin(b),u)*r]},false),{...M,m})}K.add(lathe([[0,P[0][1]],[P[0][0]*1.05,P[0][1]]],8),{...M,m:m.clone().multiply(new M4().makeRotationY(PI/8))});K.add(lathe(P.slice(2),20),{...M,m})}else K.add(lathe([[0,P[0][1]],[P[0][0],P[0][1]],...P],seg),{...M,m});
  const e=P[P.length-1];K.add(lathe([[e[0],e[1]],[bore,e[1]],[bore,e[1]],...(choke?[[bore*.66,e[1]-.03],[bore*.42,e[1]-.07],[choke[0],choke[1]]]:[[bore*.98,e[1]-.03]]),[0,choke?choke[1]:e[1]-.03]],20),{...M,c:choke?0x8a6326:0x2a2c30,sh:(x,yy,z)=>smooth(choke?choke[1]:e[1]-.03,e[1]+.002,z)*.95+.02,m});
  K.add(tube([[0,y+.004,P[0][1]-.004],[0,y-.004,P[0][1]-.030]],t=>P[0][0]*(.8-t*.35),4,8),M)}
function lock(K,p,s){K.s='lock';const lp=PX.lockParts(K),M=TM(p,[0,0,0],[s,s,s]),I={...DK,c:0x9aa1a8,ro:.26,...(lp.o||{})},add=(g,o)=>K.add(g,{...o,m:(o.m?M.clone().multiply(o.m):M)});
  // plate (lies in y,z; outwards = -x)
  if(lp.x)lp.x(K,M,I,add);
  if(lp.plate){const sh=new THREE.Shape();sh.moveTo(-.072,-.004);sh.quadraticCurveTo(-.05,.012,-.020,.0125);sh.lineTo(.044,.0125);sh.quadraticCurveTo(.056,.010,.058,.0);sh.quadraticCurveTo(.050,-.014,.020,-.0145);sh.quadraticCurveTo(-.03,-.016,-.072,-.004);
  add(new THREE.ExtrudeGeometry(sh,{depth:.0022,bevelEnabled:true,bevelSize:.0014,bevelThickness:.0014,bevelSegments:2,curveSegments:8}),{...I,t:ENGR,m:TM([.001,0,0],[0,-PI/2,0])});
  for(const[z,y]of[[-.052,0],[.030,-.008]])add(sph(.0034,8,6),{...I,m:TM([-.0045,y,z],[0,0,0],[.5,1,1])})}
  if(lp.cock){// cock (S-neck), jaws, flint, top screw
  add(tube([[-.0075,-.003,-.020],[-.0085,.012,-.030],[-.0085,.026,-.030],[-.0085,.036,-.018],[-.0085,.040,-.008]],t=>.0062-.0022*sin(t*PI),20,8,{fl:.7}),I);add(lathe([[0,.004],[.0075,.0035],[.0085,0],[.0085,-.004],[0,-.004]],14),{...I,m:along([-.0085,-.002,-.020],[-1,0,0])});
  add(new THREE.BoxGeometry(.012,.0030,.016),{...I,m:TM([-.0085,.0395,-.005],[-.12,0,0])});add(new THREE.BoxGeometry(.012,.0032,.016),{...I,m:TM([-.0085,.0480,-.006],[-.12,0,0])});add(new THREE.BoxGeometry(.0085,.0052,.017),{c:0x3a3530,ro:.35,m:TM([-.0085,.0437,.0015],[-.12,0,0])});
  add(tube([[-.0085,.049,-.009],[-.0085,.060,-.0075]],.0021,2,7),I);add(tor(.0038,.0013,5,12),{...I,m:TM([-.0085,.0635,-.007],[0,PI/2,0])})}
  if(lp.pan){// pan, frizzen and its spring
  add(lathe([[0,-.008],[.005,-.007],[.0085,-.001],[.0085,.001],[.0055,.001],[.003,-.003],[0,-.003]],12),{...BR,m:TM([-.0095,.0135,.018],[0,0,0],[1,1,1.25])});
  add(grid(6,12,(u,v)=>{const a=v*1.35;return[-.0095+(u-.5)*.013,.0145+.030*sin(a),.022+.012*(1-cos(a))+.0*v]},false),I);add(grid(6,12,(u,v)=>{const a=v*1.35;return[-.0095+(u-.5)*.013,.0145+.030*sin(a)+.0008,.025+.012*(1-cos(a))]},false),I);
  add(tube([[-.0095,.013,.026],[-.0095,.0115,.034],[-.0095,.0045,.040],[-.0085,-.001,.034],[-.0085,-.004,.050]],.0022,18,6),I)}K.s='trim'}
function guard(K,z,y,l,s,B=BE){K.s='trim';K.GD={z,y,s};K.add(tube([[0,y+.004,z-.052*s],[0,y-.012*s,z-.044*s],[0,y-.030*s,z-.020*s],[0,y-.031*s,z+.006*s],[0,y-.012*s,z+.022*s],[0,y-.001,z+.030*s],[0,y+.003,z+.055*s]],t=>.0021+.001*sin(t*PI),30,7,{fl:2.1}),B);K.add(tube([[0,y+.002,z-.004],[0,y-.012*s,z-.007],[0,y-.022*s,z+.001]],t=>.0032*(1-t*.4),8,6),DK)}
function butt(K,z,y,h,w){K.s='trim';if(K.C.stock){h=K.S[1][2]+.0005;w=K.S[1][3];y=K.S[0][1]}K.BT={z,y,h,w,long:1};if(!PX.std(K,'trim'))return;K.add(grid(18,5,(u,v)=>{const a=u*TAU,q=[0,.97,1.05,1.05,1.0,.98][Math.round(v*5)],dz=[-.007,-.007,-.004,.004,.008,.009][Math.round(v*5)],s=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);return[s(cos(a),.8)*w*q,y+s(sin(a),.86)*h*q*.985,z+dz-.018*Math.pow(sin(a),2)*(1-1)+.0*q]}),BE)}
/** thin brass scroll inlay on both cheeks of the stock */
function inlay(K,x,P,B=BR){if(K.C.engrave)return;K.s='engrave';const n=P.length;for(const s of[1,-1]){const a=P[0],b=P[n-1];K.add(tube(P.map(p=>[s*x*1.02,p[1],p[0]]),.0013,20,5),B);for(let k=0;k<3;k++){const t=.2+k*.3,z=lerp(a[0],b[0],t),y=lerp(a[1],b[1],t),d=k%2?1:-1,r=.0085;K.add(tube([...Array(9)].map((_,i)=>{const q=i/8*4.6,e=r*(1-i/10);return[s*x*1.0,y+d*(r-cos(q)*e)*.9,z+sin(q)*e]}),.0010,18,4),B)}}}
// ---- sea growth
function barn(K,R,n,pick,a,b){if(Q<1)n=Math.ceil(n*.6);for(let i=0;i<n;i++){const[p,d]=pick(),r=lerp(a,b,R()*R()),h=r*(.7+R()*.5);K.add(lathe([[r*1.05,-r*.35],[r*.86,h*.4],[r*.50,h],[r*.50,h],[r*.36,h*1.02],[0,h*.5]],6),{c:R()<.3?0x9c9282:0xd8cdb8,t:CORAL,ro:.85,m:along(p,[d[0]+(R()-.5)*.5,d[1]+(R()-.5)*.5,d[2]+(R()-.5)*.5],1,R()*6),sh:(x,y,z)=>1})}}
function coral(K,R,P,c,L){for(const p of P){const br=(o,d,l,r,k)=>{const e=[o[0]+d[0]*l,o[1]+d[1]*l,o[2]+d[2]*l],m=[(o[0]+e[0])/2+(R()-.5)*l*.25,(o[1]+e[1])/2,(o[2]+e[2])/2+(R()-.5)*l*.25];K.add(tube([o,m,e],t=>r*(1-t*.42)*(1+.12*sin(t*20)),4,5),{c,t:CORAL,ro:.7,sh:()=>.75+k*.18});if(k<2)for(let i=0;i<2;i++){const q=new V3(d[0]+(R()-.5)*1.5,d[1]+(R()-.3)*1.0,d[2]+(R()-.5)*1.5).normalize();br(e,q.toArray(),l*.68,r*.66,k+1)}};const l=Math.hypot(p[0],p[2])||1;br(p,new V3(p[0]/l,.55,p[2]/l).normalize().toArray(),L*.42,.0062,0)}}
// ------------------------------------------------------------ animated extras (shared shader materials)
const FOG='#include <common>\n#include <fog_pars_fragment>\n',END='\ngl_FragColor.rgb=uHue*gl_FragColor.rgb;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const HUE0={value:new THREE.Matrix3()};
const XM={};const xm=(k,o)=>{if(XM[k])return XM[k];const m=XM[k]=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,...o});m.uniforms={uTime:G.uTime,...(o.uniforms||{}),uHue:HUE0};m.fragmentShader='uniform mat3 uHue;\n'+m.fragmentShader;return m};
const ADD={blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
/** camera-facing card centred on the object origin; uv in -1..1; up stays world-up */
const CARD=(w,h)=>`varying vec2 q;uniform float uTime;void main(){q=position.xy*2.;vec4 c=viewMatrix*vec4(modelMatrix[3].xyz,1.);float s=length(modelMatrix[1].xyz);vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec3 r=normalize(cross(up,normalize(-c.xyz)));vec3 u=normalize(cross(normalize(-c.xyz),r));c.xyz+=(r*position.x*${w}+u*position.y*${h})*s;gl_Position=projectionMatrix*c;}`;
const card=()=>new THREE.PlaneGeometry(1,1);
const FACE=()=>xm('face',{...ADD,vertexShader:CARD('.19','.25'),fragmentShader:`varying vec2 q;uniform float uTime;${VN_GLSL}
void main(){float t=uTime;vec2 p=q*vec2(1.12,1.06);p.x+=.16*(an(vec3(p.y*2.2-t*2.4,t*.6,1.))-.5)*(p.y+1.2);float y=p.y+.12;
 float w=.62*sqrt(max(0.,1.-pow(abs(y+.25)/.78,2.)))*step(y,.2)+0.;float env=smoothstep(1.05,.0,length(vec2(p.x*1.75*(1.+max(0.,p.y)*1.3),p.y*.98+.12)));
 float ck0=smoothstep(.72,.40,length((p-vec2(0.,-.16))*vec2(1.35,.92)));float n=af(vec3(p.x*3.4,p.y*2.6-t*1.9,t*.35)),n2=af(vec3(p.x*7.+sin(t+p.y*5.),p.y*4.5-t*3.1,4.));float f=smoothstep(.12,.75,env*1.15+(n-.5)*.75+ck0*.35);f*=smoothstep(1.,.75,length(q));
 float ck=ck0;float sc=.5+.5*sin(t*1.3)*sin(t*.47);vec2 e=vec2(abs(p.x+.03*sin(t*.9))-.21,p.y-.02);float ey=smoothstep(.165,.10,length(e*vec2(1.,.78-.15*sc)+vec2(0.,abs(p.x)*.18)));
 float mo=smoothstep(.17,.11,length((p-vec2(.03*sin(t*.9),-.46-.05*sc))*vec2(1.2,.60-.14*sc)));float na=smoothstep(.04,.02,length((p-vec2(0.,-.17))*vec2(1.,.6)));float ho=max(max(ey,mo),na*.8);
 vec3 c=mix(vec3(.02,.42,.16),vec3(.25,2.1,.72),f*f)*f;c+=vec3(.55,1.5,.85)*pow(f,3.)*ck*(.45+.6*n2);c*=1.-ho*.97;c+=vec3(.5,2.4,1.)*smoothstep(.05,.0,length(e))*.8*(.6+.4*sin(t*7.));
 gl_FragColor=vec4(c*1.05,max(f*.55,ho*ck*.92));${END}}`});
const HALO=()=>xm('halo',{...ADD,vertexShader:CARD('1.','1.'),uniforms:{uTime:G.uTime,uC:{value:new THREE.Color()}},fragmentShader:`varying vec2 q;uniform vec3 uC;void main(){float r=length(q);float a=pow(max(0.,1.-r),2.6);gl_FragColor=vec4(uC*a,0.);${END}}`});
const halo=(hex,k,s)=>{const m=HALO().clone();m.uniforms={uTime:G.uTime,uHue:HUE0,uC:{value:new THREE.Color(hex).multiplyScalar(k)}};const o=new THREE.Mesh(card(),m);o.scale.setScalar(s);o.frustumCulled=false;o.renderOrder=22;o.userData.halo=1;return o};
const SPARK=()=>xm('spark',{...ADD,vertexShader:CARD('.17','.17'),fragmentShader:`varying vec2 q;uniform float uTime;${VN_GLSL}
void main(){float r=length(q),a=atan(q.y,q.x),t=floor(uTime*26.);float k=an(vec3(cos(a)*4.+9.,sin(a)*4.+9.,t*3.7)),k2=an(vec3(cos(a)*11.+30.,sin(a)*11.+30.,t*7.1));float s=pow(max(0.,1.-r/(.18+.85*pow(k*k2*1.6,1.4))),1.4)*smoothstep(1.,.6,r);float g=exp(-r*r*26.);
 gl_FragColor=vec4(vec3(5.,2.2,.55)*s*1.3+vec3(6.,4.,1.9)*g+vec3(1.4,.45,.08)*exp(-r*5.)*.7,0.);${END}}`});
const WATER=()=>xm('water',{...ADD,vertexShader:`attribute vec3 aV;varying vec2 q;varying float vF;varying vec3 vN;uniform float uTime;
void main(){q=aV.xy;float s=q.y,t=uTime,k=aV.z;float a=s*9.5+k*3.14159-t*2.6,y=mix(-.36,1.36,s);float r=(.040+.018*sin(s*7.-t*3.+k)+.085*smoothstep(.70,.98,s))*(1.+.12*sin(t*5.+s*22.));float w=(.024+.012*sin(s*11.-t*4.))*smoothstep(0.,.10,s)*smoothstep(1.,.86,s);
 vec3 d=vec3(cos(a),0.,sin(a));vec3 p=d*r;p.y=y+(q.x-.5)*w*2.+.012*sin(t*3.+s*17.);p+=d*sin(q.x*3.14159)*w*.55;vN=normalize(d+vec3(0.,(q.x-.5)*1.5,0.));vec4 m=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*vN);vF=1.-abs(dot(vN,normalize(-m.xyz)));gl_Position=projectionMatrix*m;}`,
 fragmentShader:`varying vec2 q;varying float vF;varying vec3 vN;uniform float uTime;${VN_GLSL}
void main(){float e=smoothstep(0.,.18,q.x)*smoothstep(1.,.82,q.x)*smoothstep(0.,.08,q.y)*smoothstep(1.,.9,q.y);float n=af(vec3(q.x*3.,q.y*34.-uTime*5.,1.)),l=smoothstep(.60,.78,n);float rim=pow(clamp(vF,0.,1.),1.6);
 vec3 c=vec3(.01,.22,.24)+vec3(.05,1.0,.92)*(rim*.9+.18)+vec3(.9,1.35,1.3)*l*.9;float ed=smoothstep(.22,.05,min(q.x,1.-q.x));c+=vec3(.35,1.1,1.05)*ed*.6;gl_FragColor=vec4(c*e,e*(.40+.35*l));${END}}`});
const waterGeo=()=>{const N=90,P=[],A=[],I=[];for(let k=0;k<2;k++)for(let j=0;j<=N;j++)for(let i=0;i<=4;i++){P.push(0,0,0);A.push(i/4,j/N,k)}for(let k=0;k<2;k++)for(let j=0;j<N;j++)for(let i=0;i<4;i++){const a=k*(N+1)*5+j*5+i;I.push(a,a+1,a+5,a+1,a+6,a+5)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aV',new THREE.Float32BufferAttribute(A,3));g.setIndex(I);g.boundingSphere=new THREE.Sphere(new V3(0,.5,0),1.2);return g};
const EYE=()=>{if(XM.eye)return XM.eye;const m=XM.eye=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.07,metalness:0});m.userData.uHue=HUE0;m.onBeforeCompile=function(s){s.uniforms.uTime=G.uTime;s.uniforms.uHue=this.userData.uHue||HUE0;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=normalize(position);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vO;uniform float uTime;uniform mat3 uHue;vec3 aE;${VN_GLSL}`).replace('#include <color_fragment>',`{vec3 d=normalize(vO);float th=acos(clamp(d.x,-1.,1.)),a=atan(d.y,d.z);
   float vn=abs(an(vec3(d*7.)+an(d*4.)*1.5)-.5)*2.;vec3 c=mix(vec3(.62,.50,.30),vec3(.36,.17,.20),smoothstep(.7,1.9,th));c=mix(vec3(.35,.02,.04),c,smoothstep(.02,.16,vn*smoothstep(.4,.9,th)+smoothstep(1.,.5,th)*.2));aE=vec3(0.);
   float R=.80,fib=an(vec3(a*13.,th*3.,uTime*.1))*.6+an(vec3(a*34.,th*6.,2.))*.4;float ir=smoothstep(R,R-.05,th);vec3 ic=mix(vec3(.95,.45,.05),vec3(.42,.06,.85),smoothstep(.22,.72,th));ic*=.35+1.15*fib;float ring=smoothstep(R-.14,R-.02,th);ic=mix(ic,vec3(.03,.0,.06),ring*.9);
   float pw=.075+.045*sin(uTime*.8)+.02*sin(uTime*5.3);vec2 pp=vec2(sin(a),cos(a))*th;float pu=smoothstep(.02,-.02,abs(pp.y)-pw*(1.-pow(abs(pp.x)/.58,2.)));float gl=exp(-max(0.,abs(pp.y)-pw)*13.)*smoothstep(.62,.3,abs(pp.x));
   c=mix(c,ic*.5,ir);aE+=ir*(ic*.55+vec3(1.5,.55,.10)*gl*(.75+.25*sin(uTime*2.)))*(1.-pu);c*=1.-pu*ir;float g=an(vec3(pp*40.,uTime*.4));aE+=pu*ir*vec3(.5,.12,1.1)*smoothstep(.80,.95,g);diffuseColor.rgb=mix(c,uHue*c,ir);aE=uHue*aE;}`).replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=aE;')};m.customProgramCacheKey=()=>'armEye';return m};
const VOID=()=>xm('void',{...ADD,vertexShader:`varying vec3 vO,vN;varying float vF;void main(){vO=position;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normalize(position));vF=dot(vN,normalize(-m.xyz));gl_Position=projectionMatrix*m;}`,fragmentShader:`varying vec3 vO,vN;varying float vF;uniform float uTime;${VN_GLSL}
void main(){vec3 d=normalize(vO);float t=uTime,a=t*.7+d.y*2.2;mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a));d.xz=r*d.xz;float n=af(d*3.1+vec3(0.,-t*.7,0.)),m=smoothstep(.46,.72,n);float f=smoothstep(.0,.5,vF)*smoothstep(1.02,.45,vF);float al=m*f;vec3 c=mix(vec3(.05,.01,.10),vec3(.62,.16,1.35),smoothstep(.52,.80,n));gl_FragColor=vec4(c*al,al*.72);${END}}`});
const GLASS=()=>XM.glass??=new THREE.MeshStandardMaterial({color:0x2c5a40,transparent:true,opacity:.20,roughness:.12,metalness:0,side:THREE.DoubleSide,depthWrite:false});
// ------------------------------------------------------------ second arsenal
/** flat forged shape: f(u,v)->[x,y,(z)] outline grid, th(u,v) half thickness (may fall to 0 at an edge) */
function slab(K,f,th,nu,nv,o){for(const s of[1,-1])K.add(grid(nu,nv,(u,v)=>{const p=f(u,v);return[p[0],p[1],(p[2]||0)+s*th(u,v)]},false),{...o});const B=[];for(let i=0;i<=nu;i++)B.push([i/nu,0]);for(let j=1;j<=nv;j++)B.push([1,j/nv]);for(let i=nu-1;i>=0;i--)B.push([i/nu,1]);for(let j=nv-1;j>=0;j--)B.push([0,j/nv]);const n=B.length-1;
  K.add(grid(n,1,(u,v)=>{const b=B[Math.round(u*n)],p=f(b[0],b[1]);return[p[0],p[1],(p[2]||0)+(v*2-1)*th(b[0],b[1])]},false),{...o})}
const ROPE={c:0xc9a970,t:WRAP,ro:.92},SV={c:0xe6ebf0,t:PLAIN,ro:.2,me:1},LEA={c:0x5a2d18,t:HIDE,ro:.6};
/** laid rope along control points: r radius, tw twists */
const rope=(K,P,r,n=24,tw=30,o={},k=6)=>K.add(tube(P,t=>r*(1+.08*sin(t*tw*3)),n,k,{uv:[1,tw]}),{...ROPE,...o});
/** n turns of rope round the local Y axis at height y0..y1 */
const coil=(K,r,rr,y0,y1,n,o={},sq=[1,1])=>rope(K,[...Array(n*10+1)].map((_,i)=>{const t=i/(n*10),a=t*n*TAU;return[cos(a)*r*sq[0],lerp(y0,y1,t),sin(a)*r*sq[1]]}),rr,n*13,n*16,o,5);
const ball=(K,p,r,o,s=[1,1,1],q=[0,0,0],a=12,b=9)=>K.add(sph(r,a,b),{...o,m:TM(p,q,s)});
/** iron four-prong hook. ring at origin, crown towards +Y */
function hookGeo(K,o=[0,0,0]){const I={c:0x4c5157,t:IRON,ro:.44,me:.85},at=p=>[p[0]+o[0],p[1]+o[1],p[2]+o[2]];K.add(tor(.019,.0042,7,20),{...I,m:TM(at([0,0,0]))});K.add(lathe([[0,.017],[.0085,.018],[.0105,.026],[.0085,.034],[.0080,.13],[.0125,.140],[.0135,.152],[.010,.165],[.004,.172],[0,.173]],12),{...I,m:TM(o)});
  for(let i=0;i<4;i++){const a=i*PI/2+PI/4,c=cos(a),s=sin(a),q=(r,y)=>at([c*r,y,s*r]);K.add(tube([q(.004,.135),q(.020,.172),q(.050,.186),q(.082,.168),q(.096,.130),q(.092,.100)],t=>.0076*(1-t*.30),20,7),I);
    // spade fluke
    const F=TM(at([c*.0935,.098,s*.0935]),[0,-a,0]);const kk=new Kit();slab(kk,(u,v)=>{const w=.015*(1-Math.pow(Math.abs(v*2-1),1))*1;return[lerp(-.2,1,v)*.010,-(v-.5)*.0-.036*v+.012,(u*2-1)*(w+.0016)]},()=>.0001,2,8,{});for(const g of kk.g){g.applyMatrix4(F);K.g.push(g)}
    K.add(new THREE.ConeGeometry(.0105,.044,4),{...I,c:0x9ba3aa,ro:.3,m:F.clone().multiply(TM([-.001,-.012,0],[PI,0,0],[.62,1,1.25]))})}
  coil(K,.0105,.0024,.045,.072,6);for(const g of K.g.slice(-1))g.applyMatrix4(TM(o));return K}
/** barbed iron harpoon, tail ring at origin, point towards +Y, length ~.62 */
function harpGeo(K){const I={c:0x6b7178,t:IRON,ro:.36,me:.9};K.add(tube([[0,0,0],[0,.2,0],[0,.50,0]],t=>.0066-.0012*t,6,8),I);K.add(tor(.0135,.0032,6,16),{...I,m:TM([0,-.012,0])});for(const y of[.03,.12])K.add(lathe([[.006,y-.008],[.0125,y-.005],[.0125,y+.005],[.006,y+.008]],12),BR);
  slab(K,(u,v)=>{const w=v<.12?lerp(.006,.034,v/.12):.034*(1-(v-.12)/.88);return[(u*2-1)*w,.47+v*.155]},(u,v)=>.0062*(1-Math.abs(u*2-1))*(1-v*.8)+.0002,4,12,{...ST,c:0xb9c2c9});
  for(const s of[1,-1]){K.add(tube([[s*.026,.495,0],[s*.036,.470,0],[s*.041,.440,0]],t=>.0046*(1-t*.85),6,6),{...ST,c:0xb9c2c9});K.add(tube([[s*.005,.40,0],[s*.021,.375,0],[s*.031,.345,0]],t=>.0045*(1-t*.8),7,6),I)}return K}
const straw=(K,R,p,d,n,l,sp=.6)=>{for(let i=0;i<n;i++){const q=new V3(d[0]+(R()-.5)*sp*2,d[1]+(R()-.5)*sp*2,d[2]+(R()-.5)*sp*2).normalize(),L=l*(.6+R()*.7),b=(R()-.5)*L*.5;K.add(tube([p,[p[0]+q.x*L*.5+b*.3,p[1]+q.y*L*.5,p[2]+q.z*L*.5+b*.3],[p[0]+q.x*L+b,p[1]+q.y*L-L*.12,p[2]+q.z*L]],.0013,2,3),{c:[0xe2bd5c,0xcfa047,0xf0d68a][i%3],t:PLAIN,ro:.85})}};
Object.assign(MK,{
sabre(){const K=new Kit(),L=.80,y0=.066,BL=new THREE.Color(0x16306e),SI=new THREE.Color(0xccd4da),GO=new THREE.Color(0xf0bd55),c=new THREE.Color();
  if(PX.std(K,'blade')){blade(K,{y0,L,cx:v=>.030*sin(v*2.0)-.105*v*v,w:v=>v<.76?.0168-.0015*v:.0157*Math.pow(Math.max(0,1-((v-.76)/.24)**1.8),.75)+.0003,th:v=>.0044*(1-v*.55),S:[[-1,.35],[-.88,1],[-.62,1],[-.5,.42],[.0,.36],[.14,.80],[1,0]],n:34,sh2:(x,y,z)=>{const v=(y-y0)/L;c.copy(SI);if(v<.34){c.copy(BL);const q=Math.abs(sin(v*46))*.5+.5*Math.abs(sin(v*23+x*90));if(q>.80||v>.325||v<.02)c.copy(GO)}return c}});}
  if(PX.std(K,'grip')){gripWrap(K,.0145,-.060,.050,{turns:13,c:0xeee6d2,wire:0xf2bd4e});}
  // half basket: pierced plate + five bars gathering at the pommel
  if(PX.std(K,'guard')){K.add(grid(26,7,(u,v)=>{const a=(u-.5)*2.9,r=.014+.058*Math.pow(v,.8);return[cos(a)*r*1.08+.004,.056-.020*v*v,sin(a)*r]},false),{...GOLD,t:ENGR,ro:.22});K.add(tube([...Array(17)].map((_,i)=>{const a=(i/16-.5)*2.9;return[cos(a)*.0785+.004,.036,sin(a)*.073]}),.0033,34,6),GOLD);
  const bar=(a,r,k)=>[[cos(a)*.078+.004,.036,sin(a)*.072],[cos(a)*.086+.004,.010,sin(a)*.078*k],[cos(a)*.080+.002,-.022,sin(a)*.066*k],[.052,-.054,sin(a)*.034*k],[.012,-.074,0]];for(const a of[-1.05,-.52,0,.52,1.05])K.add(tube(bar(a,1,1),t=>.0030+.0013*sin(t*PI),18,6,{fl:1.35}),GOLD);
  for(const y of[[.010,1],[-.022,.87]])K.add(tube([...Array(9)].map((_,i)=>{const a=(i/8-.5)*2.1;return[(cos(a)*.086)*(y[1]*.99)+.003,y[0],sin(a)*.078*y[1]]}),.0021,20,5),GOLD);
  K.add(tube([[-.012,.052,0],[-.040,.050,0],[-.060,.040,0],[-.066,.026,0],[-.058,.018,0]],t=>.0062*(1-t*.45),16,7),GOLD);ball(K,[-.057,.020,0],.0072,GOLD);}
  // lion pommel and back strap
  if(PX.std(K,'pommel')){K.add(lathe([[0,-.096],[.007,-.095],[.0165,-.088],[.0190,-.078],[.0165,-.066],[.0145,-.060],[0,-.058]],14),GOLD);for(let i=0;i<9;i++){const a=i/9*TAU;ball(K,[cos(a)*.0155,-.081,sin(a)*.0155],.0052,{...GOLD,c:0xd99a34},[1,1.2,1],[0,0,0],7,5)}}
  // sword knot: blue cord, gold bullion tassel
  if(PX.std(K,'guard')){const T=[[.070,-.022,.0],[.082,-.060,.010],[.076,-.104,.016]];K.add(tube(T,.0034,12,6),{c:0x1d3f8f,t:PLAIN,ro:.8});K.add(tube(T.map(p=>[p[0]-.004,p[1]-.002,p[2]+.007]),.0030,12,6),{c:0x1d3f8f,t:PLAIN,ro:.8});ball(K,[.075,-.112,.018],.0115,{...GOLD,t:WRAP,ro:.5},[1,1.1,1]);
  for(let i=0;i<16;i++){const a=i/16*TAU,q=i%2?.006:.010;K.add(tube([[.075+cos(a)*q,-.118,.018+sin(a)*q],[.075+cos(a)*(q+.004),-.145,.018+sin(a)*(q+.004)],[.075+cos(a)*(q+.005),-.168,.018+sin(a)*(q+.005)]],.0022,4,4),{...GOLD,ro:.4})}}
  return{K,tip:[.030*sin(2)-.105,y0+L,0],blade:1}},
axe(){const K=new Kit(),y=.455,E13=[...Array(13)].map((_,i)=>i/12),flat8=g=>{const q=g.toNonIndexed();q.computeVertexNormals();q.setIndex([...Array(q.attributes.position.count).keys()]);return q};
  // haft with a swelled foot, notches and leather
  if(PX.std(K,'haft')){K.add(grid(14,60,(u,v)=>{const Y=lerp(-.150,.500,v),a=u*TAU,ft=smooth(-.10,-.150,Y),r=.0148+.0055*ft-.0010*v+.0025*Math.exp(-(((Y-.02)/.05)**2)),nt=Y>.16&&Y<.30&&cos(a)>.55?.0028*Math.pow(Math.max(0,cos((Y-.16)*TAU/.028)),6):0;return[cos(a)*(r*1.30-nt)+.018*sin((v-.2)*2.6)-.008,Y,sin(a)*r*.86]}),{c:0x8a5227,t:WOOD,ro:.45});if(PX.std(K,'pommel'))K.add(lathe([[0,-.156],[.014,-.155],[.020,-.150],[.021,-.144],[.018,-.140]],14),{c:0x6e3e1d,t:WOOD,ro:.5,m:TM([-.008,0,0],[0,0,0],[1.28,1,.9])});}
  if(PX.std(K,'grip')){gripWrap(K,.0185,-.085,.080,{turns:15,c:0x6b2f1a,wire:0});{const g=K.g[K.g.length-1];g.applyMatrix4(TM([.002,0,0]))}}
  const X=.018*sin((lerp(0,1,(y+.150)/.65)-.2)*2.6)-.008,HI={c:0x929ba3,t:IRON,ro:.30,me:.95},nk=v=>.007*Math.exp(-(((v-.33)/.030)**2))+.005*Math.exp(-(((v-.71)/.022)**2))+.004*Math.exp(-(((v-.12)/.02)**2));
  // a clean forged crescent: satin cheeks, a broad polished bevel, a square poll, chamfered collars above and below the eye
  if(PX.std(K,'blade')){const SA={c:0xa4acb4,t:STEEL,ro:.35,me:.90},PO={c:0xdfe5ea,t:STEEL,ro:.22,me:.88},UB=.80,out=(u,v)=>{const w=v*2-1,top=lerp(.027,.108,Math.pow(u,2.3)),bot=lerp(-.029,-.128,Math.pow(u,2.1));return[X+lerp(.010,.118,u)+.030*u*u*(1-w*w)-.006*Math.pow(u,6)*w*w,y+lerp(bot,top,v)+.010*Math.pow(u,3)*w*Math.abs(w)]},th=u=>u>UB?lerp(.0064,.0003,(u-UB)/(1-UB)):lerp(.0165,.0064,Math.pow(u/UB,.62));
  slab(K,(u,v)=>out(u*UB,v),u=>th(u*UB),14,26,SA);slab(K,(u,v)=>out(lerp(UB,1,u),v),u=>th(lerp(UB,1,u))+.00012*(1-u),5,34,PO);
  // the edge of the bevel: one fine line where file and stone met
  for(const s of[1,-1])K.add(tube(E13.map(v=>{const p=out(UB,lerp(.012,.988,v));return[p[0],p[1],s*th(UB)]}),.0007,26,4),{...PO,c:0x7c858d});
  K.add(grid(24,8,(u,v)=>{const a=u*TAU,k=Math.round(v*8),b=[0,.90,1,1.02,1.02,1,.90,.90,0][k],yy=[-.040,-.040,-.036,-.034,.032,.034,.038,.038,.038][k];return[X+cos(a)*.0245*b,y+yy,sin(a)*.0190*b]}),SA);
  K.add(flat8(new THREE.CylinderGeometry(.0165,.0215,.034,8)),{...SA,m:TM([X-.034,y,0],[0,0,PI/2],[1,1,.80])});K.add(flat8(new THREE.CylinderGeometry(.0205,.0165,.010,8)),{...PO,ro:.28,m:TM([X-.056,y,0],[0,0,PI/2],[1,1,.80])});
  for(const s of[-1,1])K.add(lathe([[0,-.0085],[.0215,-.0085],[.0262,-.0045],[.0262,.0045],[.0215,.0085],[0,.0085]],24),{...PO,ro:.26,c:0xc3cad1,m:TM([X,y+s*.0445,0],[0,0,0],[1,1,.80])})}
  // langets with rivets, red paint band
  if(PX.std(K,'guard'))for(const s of[1,-1]){slab(K,(u,v)=>[X-.003+(u-.5)*.013*(1-.4*smooth(.75,1,v)),y-.03-v*.145,s*.0138],()=>.0018,2,8,HI);for(const q of[.06,.10,.15])ball(K,[X-.003,y-q,s*.0160],.0036,BR,[1,1,.6],[0,0,0],8,6)}
  K.s='haft';K.add(grid(20,5,(u,v)=>{const a=u*TAU,k=Math.round(v*5),Y=[.104,.106,.109,.119,.122,.124][k],b=[.80,.93,1,1,.93,.80][k];return[cos(a)*.0218*b+.018*sin(((Y+.15)/.65-.2)*2.6)-.008,Y,sin(a)*.0152*b]}),{c:0xc3cad1,t:STEEL,ro:.28,me:.88});
  // thong through the foot
  if(PX.std(K,'pommel'))rope(K,[[-.006,-.128,.012],[.018,-.160,.016],[.010,-.215,.006],[-.012,-.205,-.006],[-.010,-.150,-.014],[-.006,-.128,-.012]],.0026,26,30,{c:0x3a2113},5);return{K,tip:[X+.13,y,0],blade:1}},
greatsword(){const K=new Kit(),L=.93,y0=.088,c=new THREE.Color();
  if(PX.std(K,'blade')){blade(K,{y0,L,cx:()=>0,w:v=>(.0375-.0035*v)*(v<.955?1:Math.pow(Math.max(0,1-((v-.955)/.045)**3),.45))+.0004,th:v=>.0056*(1-v*.42),S:[[-1,0],[-.74,.80],[-.36,.95],[-.24,.40],[.24,.40],[.36,.95],[.74,.80],[1,0]],n:36,sh2:(x,y,z)=>{const v=(y-y0)/L;return c.set(0xc3cad0).multiplyScalar(.92+.08*sin(v*40)*0).lerp(new THREE.Color(0x4a1a18),.55*smooth(.72,1.0,v)*smooth(.35,.75,noise2(x*90,y*26)))}});}
  // three weight holes near the point, engraved gallows line in the fuller
  if(PX.std(K,'blade')){for(const[x,y]of[[0,.905],[-.013,.880],[.013,.880]])for(const s of[1,-1]){ball(K,[x,y,s*.0033],.0052,{c:0x08090a,ro:.9},[1,1,.25]);K.add(tor(.0056,.0011,5,14),{...DK,m:TM([x,y,s*.0036])})}
  for(const s of[1,-1])K.add(grid(1,1,(u,v)=>[(u-.5)*.0135,lerp(.150,.470,v),s*.0029],false,[1,16]),{c:0xc22a1c,t:RUNE,em:1.0});}
  if(PX.std(K,'grip')){gripWrap(K,.0170,-.225,-.082,{turns:16,c:0x5c1712});gripWrap(K,.0178,-.070,.060,{turns:15,c:0x5c1712});K.add(lathe([[.014,-.084],[.0205,-.081],[.0205,-.071],[.014,-.068]],14),BE);}
  // heavy cross, down-turned with skull boss
  if(PX.std(K,'guard')){K.add(tube([[-.145,.062,0],[-.125,.066,0],[-.06,.076,0],[0,.080,0],[.06,.076,0],[.125,.066,0],[.145,.062,0]],t=>.0090+.0030*Math.pow(Math.abs(t*2-1),3),30,4,{fl:.95}),{...DK,t:IRON,c:0x565c63});for(const s of[1,-1])ball(K,[s*.150,.061,0],.0165,BE,[1,1,1],[0,0,0],14,10);
  for(const s of[1,-1]){ball(K,[0,.082,s*.0115],.0165,BR,[1,1.05,.6]);for(const q of[1,-1])ball(K,[q*.0062,.083,s*.0208],.0042,{c:0x120a08,ro:.9},[1,1.1,.5],[0,0,0],7,5);K.add(new THREE.BoxGeometry(.014,.009,.008),{...BR,m:TM([0,.068,s*.0150])})}}
  if(PX.std(K,'pommel')){K.add(lathe([[0,-.286],[.010,-.284],[.0245,-.272],[.0285,-.256],[.0245,-.240],[.0150,-.232],[.0180,-.228],[.0180,-.222],[0,-.222]],16),BE);}
  // torn red cloth knotted under the guard
  if(PX.std(K,'guard')){for(let i=0;i<3;i++){const s=i-1,l=.13+.05*i;K.add(grid(3,14,(u,v)=>[.018+.030*v+(u-.5)*.024*(1-.35*v)+.010*sin(v*6+i),.055-l*v-.006*sin(v*9),.018+s*.010*v+.007*sin(v*7+u*3+i*2)],false,[2,8]),{c:0xa81c1c,t:PLAIN,ro:.85,sh:(x,y,z)=>.7+.45*sat(.5+.5*sin(z*380))})}ball(K,[.017,.052,.017],.0095,{c:0xa81c1c,ro:.85},[1,1,.9]);}
  return{K,tip:[0,y0+L,0],blade:1,twoHand:true,fore:[0,-.155,0]}},
dagger(){const K=new Kit(),L=.27,y0=.060,c=new THREE.Color();
  if(PX.std(K,'blade')){blade(K,{y0,L,cx:()=>0,w:v=>v<.06?.0070:.0098*(1-Math.pow(v,1.6))+.0003,th:v=>.0062*(1-Math.pow(v,1.7))+.0002,S:[[-1,0],[-.22,.42],[0,1],[.22,.42],[1,0]],n:18,sh2:(x,y)=>{const v=(y-y0)/L;return c.set(0x59626c).lerp(new THREE.Color(0x35c94a),.75*smooth(.52,.95,v+.18*noise2(y*160,x*300)))}});}
  if(PX.std(K,'blade')){for(const s of[1,-1])K.add(grid(1,10,(u,v)=>[(u-.5)*.0030,lerp(.088,.225,v),s*(.0062*(1-Math.pow((lerp(.088,.225,v)-y0)/L,1.7))+.0007)],false),{c:0x4dff62,ro:.3,em:1.1});}
  if(PX.std(K,'grip')){K.add(grid(12,20,(u,v)=>{const y=lerp(-.056,.040,v),q=.0112+.0028*sin(v*PI);return[cos(u*TAU)*q*1.05,y,sin(u*TAU)*q*.9]},true,[0,1]),{c:0x17151c,t:WRAP,ro:.45});{const g=K.g[K.g.length-1],U=g.attributes.uv,P=g.attributes.position;for(let i=0;i<U.count;i++)U.setXY(i,0,P.getY(i)*170+(i%13)/12)}}
  const D={c:0x3b3642,t:STEEL,ro:.28,me:1};
  if(PX.std(K,'guard')){K.add(tube([[-.052,.066,0],[-.040,.056,0],[-.015,.050,0],[.015,.050,0],[.040,.056,0],[.052,.066,0]],t=>.0048-.0012*Math.abs(t*2-1),20,7),D);for(const s of[1,-1])K.add(lathe([[0,.0],[.0062,.004],[.0040,.012],[0,.018]],8),{...SV,m:TM([s*.053,.063,0],[0,0,-s*.7])});K.add(lathe([[0,.044],[.0165,.046],[.0165,.052],[.0085,.062],[0,.063]],14),{...SV,m:TM([0,0,0],[0,0,0],[1,1,.8])});}
  if(PX.std(K,'pommel')){K.add(lathe([[0,-.090],[.0055,-.089],[.0050,-.084],[.0135,-.079],[.0150,-.070],[.0120,-.062],[.0135,-.058],[.0120,-.054],[0,-.054]],12),D);ball(K,[0,-.071,0],.0118,{c:0x18e05a,ro:.06,em:.55},[1,1,1.06],[0,0,0],12,9);for(let i=0;i<4;i++){const a=i*PI/2+.4;K.add(tube([[cos(a)*.0125,-.058,sin(a)*.0125],[cos(a)*.0160,-.070,sin(a)*.0160],[cos(a)*.0095,-.083,sin(a)*.0095]],.0018,6,5),SV)}}
  return{K,tip:[0,y0+L,0],blade:1,stealth:1}},
cudgel(){const K=new Kit(),R=rng(21),kn=[...Array(12)].map(()=>[R()*TAU,.17+R()*.22,.010+R()*.010]);
  if(PX.std(K,'blade')){K.add(grid(20,56,(u,v)=>{const y=lerp(-.105,.425,v),a=u*TAU;let r=lerp(.0150,.0205,smooth(-.05,.1,y))+.0195*smooth(.10,.27,y)-.006*smooth(.36,.42,y);if(v>.965)r*=Math.sqrt(Math.max(0,1-((v-.965)/.035)**2));if(v===0)r=0;for(const k of kn){let d=Math.abs(a-k[0]);d=Math.min(d,TAU-d);r+=k[2]*Math.exp(-((d*r/.013)**2)-(((y-k[1])/.014)**2))}r*=1+.05*sin(a*3+y*24);return[cos(a)*r+.008*sin(y*11),y,sin(a)*r+.006*sin(y*8+1)]}),{c:0x8d5a2f,t:WOOD,ro:.55,sh:(x,y,z)=>{const r=Math.hypot(x-.008*sin(y*11),z-.006*sin(y*8+1)),b=lerp(.0150,.0205,smooth(-.05,.1,y))+.0195*smooth(.10,.27,y);return .62+.4*smooth(-.1,.25,y)-.35*smooth(.004,.012,r-b)}});}
  if(PX.std(K,'pommel')){K.add(lathe([[0,-.128],[.012,-.127],[.0215,-.118],[.0215,-.110],[.015,-.103]],14),{c:0x6b3f20,t:WOOD,ro:.5});}if(PX.std(K,'grip')){coil(K,.0205,.0036,-.058,.058,16,{});const n=K.g.length-1;K.g[n].applyMatrix4(TM([.001,0,.004],[0,0,0],[1,1,.94]));}
  if(PX.std(K,'blade')){for(const y of[.150,.352])K.add(grid(20,4,(u,v)=>{const a=u*TAU,r=(y<.2?.0345:.0405)+.0022*[0,1,.7,1,0][Math.round(v*4)],Y=y+(v-.5)*.030;return[cos(a)*r+.008*sin(Y*11),Y,sin(a)*r+.006*sin(Y*8+1)]}),{c:0x5a6066,t:IRON,ro:.45,me:.8});for(let i=0;i<8;i++){const a=i/8*TAU+.2,Y=.352;K.add(lathe([[.0068,0],[.0060,.004],[.003,.007],[0,.0075]],8),{...BR,m:along([cos(a)*.0425+.008*sin(Y*11),Y,sin(a)*.0425+.006*sin(Y*8+1)],[cos(a),0,sin(a)])})}}
  if(PX.std(K,'pommel')){rope(K,[[.004,-.108,.014],[.030,-.140,.012],[.026,-.200,.0],[-.002,-.215,-.008],[-.014,-.160,-.010],[-.004,-.108,-.014]],.0030,28,30,{},5);}return{K,tip:[.01,.42,0],blade:1,stun:1}},
duelling(){const K=new Kit(),W={...WD,c:0x4c1a0e,ro:.24},BB={c:0x46607e,t:STEEL,ro:.2,me:1};stock(K,[[-.070,-.128,.010,.011],[-.066,-.114,.0190,.0155],[-.044,-.066,.0158,.0145],[-.012,-.010,.0148,.0130],[.030,.034,.0180,.0140],[.075,.046,.0175,.0150],[.14,.048,.0145,.0140],[.24,.051,.0115,.0125],[.345,.0535,.0090,.0112],[.349,.0535,.004,.005]],42,W);
  const m=TM([0,.0615,0],[PI/2,0,0]);K.s='barrel';if(PX.std(K,'barrel'))for(let i=0;i<8;i++){const a=PI/8+i/8*TAU,b=a+TAU/8;K.add(grid(1,3,(u,v)=>{const r=lerp(.0126,.0112,v);return[lerp(cos(a),cos(b),u)*r,lerp(.045,.415,v),lerp(sin(a),sin(b),u)*r]},false),{...BB,m})}if(!PX.bk(K))barrel(K,.0615,[[.0112,.405],[.0112,.410],[.0112,.410],[.0124,.412],[.0124,.421],[.0108,.424]],.0066,SV,20);else barrel(K,.0615,[[.0126,.045],[.0112,.424]],.0066,BB,8);K.BB={...K.BB,y:.0615,r:.0126,z0:.045};
  if(!PX.bk(K))for(const[z,w]of[[.052,.008],[.066,.003],[.385,.003],[.398,.006]])K.add(lathe([[.0136,-w/2],[.0140,-w/3],[.0140,w/3],[.0136,w/2]],8),{...SV,m:TM([0,.0615,z],[PI/2,0,0]).multiply(new M4().makeRotationY(PI/8))});
  // silver cap, forend tip, escutcheon, scrolls
  K.s='trim';K.BT={p:[0,-.122,-.068],d:[0,.93,.36],r:.0190,m:SV};if(PX.std(K,'trim'))K.add(lathe([[0,-.016],[.010,-.015],[.0178,-.008],[.0200,.002],[.0185,.012],[.0170,.014]],16),{...SV,m:along([0,-.122,-.068],[0,.93,.36],[.86,1,1.04])});K.add(lathe([[0,-.004],[.0148,-.002],[.0150,.012],[.0140,.016]],16),{...SV,m:TM([0,.0545,.345],[-PI/2,0,0],[.86,1,.9])});lock(K,[-.0145,.0475,.070],.88);guard(K,.050,.026,.085,.88,{...SV});
  inlay(K,.0152,[[-.030,-.040],[-.014,-.012],[.004,.006],[.020,.030]],SV);inlay(K,.0138,[[.135,.043],[.18,.045],[.235,.047]],SV);if(!K.C.engrave&&!K.C.stock)for(const s of[1,-1]){K.add(sph(.0095,12,9),{...SV,m:TM([s*.0144,-.052,-.040],[.5,0,0],[.16,1.35,.8])});ball(K,[s*.0166,-.052,-.040],.0030,{c:0x2f6be0,ro:.08,em:.35},[.5,1,1],[0,0,0],8,6);for(let i=0;i<14;i++){const u=(i%7)/6,v=(i/7)|0;ball(K,[s*.0152,-.086+u*.022-v*.010,-.056+u*.008+v*.008],.0014,SV,[.6,1,1],[0,0,0],5,4)}}
  K.add(tube([[0,.0395,.150],[0,.0425,.360]],.0032,3,6),{...W,c:0x1d1210});K.s='sight';if(PX.std(K,'sight'))K.add(new THREE.BoxGeometry(.0022,.007,.012),{...SV,m:TM([0,.0755,.395])});return{K,a:GUN_A.pistol,muzzle:[0,.0615,.432],gun:'pistol'}},
volley(){const K=new Kit(),BB={c:0x515a66,t:STEEL,ro:.26,me:1};stock(K,[[-.340,-.092,.060,.0205],[-.333,-.0915,.0605,.0220],[-.26,-.068,.0480,.0220],[-.16,-.036,.0340,.0200],[-.075,-.010,.0235,.0185],[0,.004,.0205,.0175],[.055,.012,.0300,.0230],[.11,.018,.0330,.0265],[.20,.020,.0270,.0270],[.255,.022,.0220,.0245],[.260,.022,.006,.008]],36);
  const y=.052;K.s='barrel';K.BB={y,r:.0385,mr:.0350,z0:.045,z1:.534,bore:.0074,M:BB,volley:1};if(!PX.barrel(K)){K.add(lathe([[0,.030],[.022,.031],[.0375,.040],[.0385,.046],[.0385,.092],[.0375,.098],[.034,.100],[0,.101]],24),{...BE,m:TM([0,y,0],[PI/2,0,0])});
  for(let i=0;i<7;i++){const a=i/6*TAU+PI/6,x=i<6?cos(a)*.0232:0,Y=y+(i<6?sin(a)*.0232:0),m=TM([x,Y,0],[PI/2,0,0]);K.add(lathe([[.0120,.095],[.0108,.30],[.0104,.515],[.0116,.519],[.0116,.530],[.0104,.534],[.0074,.534],[.0074,.534],[.0070,.505],[0,.504]],12),{...BB,m,sh:(px,py,pz)=>pz<.533&&Math.hypot(px-x,py-Y)<.0076?.06:1})}
  for(const z of[.225,.375,.497]){K.add(grid(36,3,(u,v)=>{const a=u*TAU,q=((a-PI/6)%(PI/3)+PI/3)%(PI/3)-PI/6,r=.0232*cos(q)+Math.sqrt(Math.max(0,.0121**2-(.0232*sin(q))**2))+[0,.0022,.0022,0][Math.round(v*3)];return[cos(a)*r,y+sin(a)*r,z+(v-.5)*.017]}),BR)}}
  butt(K,-.341,-.092,.061,.0222);lock(K,[-.0245,.034,.092],1.22);guard(K,.070,-.012,.10,1.2);inlay(K,.0200,[[-.25,-.074],[-.19,-.050],[-.14,-.038],[-.10,-.016]]);
  // red powder ribbon and a naval stamp
  for(const s of[1,-1])K.add(lathe([[0,.001],[.012,.0008],[.0125,-.002],[0,-.002]],14),{...BR,m:along([s*.0225,-.075,-.285],[s,0,0])});K.s='sight';if(PX.std(K,'sight'))K.add(new THREE.BoxGeometry(.003,.011,.005),{...BR,m:TM([0,y+.040,.497])});
  return{K,a:GUN_A.long,muzzle:[0,y,.545],gun:'long',fore:[0,.010,.235],twoHand:true}},
harpoon(){const K=new Kit(),y=.046;stock(K,[[-.352,-.090,.056,.0190],[-.345,-.0895,.0565,.0205],[-.27,-.066,.0450,.0205],[-.17,-.036,.0330,.0195],[-.08,-.012,.0235,.0180],[0,.004,.0200,.0170],[.055,.014,.0260,.0200],[.11,.020,.0290,.0230],[.22,.022,.0255,.0230],[.33,.026,.0190,.0200],[.345,.026,.004,.006]],40,{...WD,c:0x8a5426});
  barrel(K,y,[[.0230,.045],[.0230,.12],[.0230,.12],[.0255,.123],[.0255,.133],[.0205,.136],[.0195,.40],[.0195,.40],[.0250,.404],[.0265,.418],[.0250,.430]],.0150,{...DK,t:IRON,c:0x59616a},20);
  for(const z of[.215,.325])K.add(lathe([[.0275,-.007],[.0290,-.003],[.0290,.003],[.0275,.007]],20),{...BR,m:TM([0,y-.006,z],[PI/2,0,0],[.92,1,1.08])});if(!PX.bk(K))K.add(lathe([[.0212,-.012],[.0218,-.010],[.0218,.010],[.0212,.012]],20),{c:0xb3261e,t:PLAIN,ro:.45,m:TM([0,y,.372],[PI/2,0,0])});
  butt(K,-.353,-.090,.057,.0205);lock(K,[-.0218,.034,.092],1.15);guard(K,.070,-.006,.10,1.15);
  // rope basket slung under the fore-end
  for(let i=0;i<6;i++){const r=.050-.0055*Math.abs(i-2.5),x=(i-2.5)*.0085;rope(K,[...Array(19)].map((_,j)=>{const a=j/18*TAU;return[x+.0012*sin(a*3+i),-.060+cos(a)*r,.225+sin(a)*r*1.12]}),.0048,34,40,{},6)}
  for(const s of[-1,1]){K.add(tube([[s*.006,.004,.195],[s*.034,-.040,.205],[s*.034,-.092,.215],[0,-.118,.225]],.0032,12,6),{...DK,t:IRON});K.add(tube([[s*.006,.004,.255],[s*.034,-.040,.250],[s*.034,-.092,.238],[0,-.118,.225]],.0032,12,6),{...DK,t:IRON})}
  rope(K,[[.012,-.018,.262],[.026,-.030,.330],[.022,-.022,.410],[.006,.012,.460],[.0,.030,.470]],.0040,24,34);K.s='sight';PX.std(K,'sight');return{K,a:GUN_A.long,muzzle:[0,y,.44],tip:[0,y,1.02],gun:'long',fore:[0,.012,.275],twoHand:true,harp:[0,y,.40]}},
mortar(){const K=new Kit(),y=.056;stock(K,[[-.330,-.096,.060,.0215],[-.323,-.0955,.0605,.0230],[-.25,-.070,.0490,.0230],[-.155,-.036,.0350,.0210],[-.07,-.010,.0245,.0190],[0,.004,.0215,.0180],[.055,.014,.0300,.0230],[.11,.018,.0330,.0260],[.165,.020,.0290,.0270],[.195,.022,.0210,.0230],[.200,.022,.006,.008]],36,{...WD,c:0x5f3015});
  barrel(K,y,[[.0270,.040],[.0270,.105],[.0270,.105],[.0310,.108],[.0310,.118],[.0270,.122],[.0300,.145],[.0480,.172],[.0560,.196],[.0560,.196],[.0590,.199],[.0590,.208],[.0555,.211],[.0550,.285],[.0550,.285],[.0620,.290],[.0650,.302],[.0620,.314],[.0590,.317]],.0485,{...BR,ro:.2},30,[.0440,.235]);
  // dolphins (lifting handles), belt of studs, bomb in the mouth
  if(!PX.bk(K)){  for(const s of[1,-1])K.add(tube([[s*.022,y+.052,.212],[s*.026,y+.074,.226],[s*.026,y+.078,.246],[s*.022,y+.056,.268]],t=>.0042+.0015*sin(t*PI),14,7),GOLD);for(let i=0;i<16;i++){const a=i/16*TAU;ball(K,[cos(a)*.0605,y+sin(a)*.0605,.2035],.0034,GOLD,[1,1,1],[0,0,0],6,5)}}
  K.add(sph(.0445,22,14),{c:0x33363c,t:IRON,ro:.5,me:.7,m:TM([0,y,.268])});K.add(tube([[.0,y+.004,.310],[.004,y+.012,.326],[.012,y+.014,.338]],.0038,8,6,{uv:[1,8]}),{c:0xcbb083,t:WRAP,ro:.9});K.add(lathe([[0,.006],[.009,.005],[.010,0],[.010,-.004]],12),{...BR,m:TM([0,y+.003,.309],[PI/2,0,0])});
  K.add(lathe([[.0275,-.009],[.0290,-.004],[.0290,.004],[.0275,.009]],20),{...BE,m:TM([0,y-.010,.150],[PI/2,0,0],[.98,1,1.15])});butt(K,-.331,-.096,.061,.0232);lock(K,[-.0245,.034,.086],1.15);guard(K,.066,-.008,.10,1.15);inlay(K,.0205,[[-.24,-.074],[-.18,-.050],[-.13,-.036],[-.09,-.014]]);
  K.s='sight';PX.std(K,'sight');return{K,a:GUN_A.long,muzzle:[0,y,.325],gun:'long',fore:[0,.004,.165],twoHand:true}},
smoke(){const K=new Kit(),X=.014,CL={c:0xb5633a,t:CORAL,ro:.75,body:1};K.add(lathe([[0,-.066],[.030,-.065],[.036,-.060],[.050,-.036],[.0585,-.004],[.0560,.022],[.0440,.042],[.0350,.050],[.0350,.056],[.0400,.060],[.0400,.066],[.0330,.068],[0,.068]],28),{...CL,m:TM([X,0,0]),sh:(x,y,z)=>1.25+.15*sin(y*400)-.55*smooth(.03,.062,y)});
  // soot band painted sigil, pierced lid with glowing vents
  K.add(lathe([[.0410,.066],[.0420,.071],[.0360,.084],[.0220,.094],[.0090,.098],[.0090,.104],[.0125,.108],[.0100,.116],[0,.118]],22),{c:0x4a4f55,t:IRON,ro:.5,me:.75,m:TM([X,0,0])});for(let i=0;i<8;i++){const a=i/8*TAU+.2;ball(K,[X+cos(a)*.0335,.0855,sin(a)*.0335],.0066,{c:0xff7a26,ro:.6,em:1.6},[1,.55,1],[0,0,0],8,6)}
  for(let k=0;k<2;k++)K.add(lathe([[.0592,-.012],[.0600,-.008],[.0592,-.004]],28),{c:0xe8dcc4,t:PLAIN,ro:.8,m:TM([X,k*.018,0],[0,0,0],k?[.985,1,.985]:1)});
  // rope net
  coil(K,.0465,.0040,.040,.045,2,{});K.g[K.g.length-1].applyMatrix4(TM([X,0,0]));for(let i=0;i<8;i++)for(const s of[1,-1]){const a0=i/8*TAU,q=(y,r,k)=>{const a=a0+s*k*.40;return[X+cos(a)*r,y,sin(a)*r]};rope(K,[q(.042,.0475,0),q(.014,.0600,.6),q(-.020,.0585,1.3),q(-.048,.0460,2),q(-.066,.030,2.6)],.0024,12,16,{c:0xb99659},4)}
  const F=[[X+.006,.112,0],[X+.016,.128,.004],[X+.030,.134,.0],[X+.040,.146,-.004]];K.add(tube(F,.0034,14,6,{uv:[1,12]}),{c:0xd8c08e,t:WRAP,ro:.9});return{K,muzzle:null,tip:F[3],spark:F[3],vent:[X,.10,0]}},
bait(){const K=new Kit(),cx=.092,cy=-.150,H=.165,N=14,R=rng(8),rad=y=>.074+.020*(y/H),pt=(a,y,o=0)=>[cx+cos(a)*(rad(y)+o),cy+y-.075,sin(a)*(rad(y)+o)];
  // staves; the one at the wrist runs up as the handle (a piggin)
  for(let i=0;i<N;i++){const a=PI+(i-.5)/N*TAU,b=a+TAU/N*.94,h=i===0?H:H-(i%3)*.004,c=[0xa8743f,0x94632f,0xb98450,0x865526][(i*7)%4],body=1;const f=(u,v,o)=>pt(lerp(a,b,u),v*h,o-.0+.0022*sin(u*PI));K.add(grid(3,6,(u,v)=>f(u,v,0),false),{c,body,t:WOOD,ro:.62,sh:(x,y,z)=>.75+.35*sat((y-cy+.075)/H)});K.add(grid(2,5,(u,v)=>f(u,v,-.010),false),{c:0x6b2a1c,t:WOOD,ro:.4});K.add(grid(2,1,(u,v)=>f(u,1,-v*.010),false),{c:0xc79a62,t:WOOD,ro:.7})}
  K.add(grid(10,26,(u,v)=>{const s=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p),y=lerp(-.150,.070,v),g=smooth(-.075,-.045,y),q=v===1||v===0?0:1,w=lerp(.0200,.0145,g)+.004*smooth(.045,.062,y),t=lerp(.0055,.0125,g),a=u*TAU;return[lerp(cx-.094,.0,g)+.0+s(cos(a),.7)*t*q,y,s(sin(a),.7)*w*q]}),{c:0xa8743f,t:WOOD,ro:.5});
  K.add(lathe([[0,.004],[.072,.004],[.072,-.004],[0,-.004]],20),{c:0x7a4f28,t:WOOD,ro:.7,m:TM([cx,cy-.070,0])});for(const y of[.026,.122])K.add(grid(30,4,(u,v)=>{const Y=y+(v-.5)*.017,o=[.0005,.0042,.0046,.0042,.0005][Math.round(v*4)];return pt(u*TAU,Y,o)}),{c:0x59616a,t:IRON,ro:.5,me:.8});
  // chum: blood, meat, a bitten head and a tail
  const by=cy-.075+H*.86,BD={c:0x8e0710,t:PLAIN,ro:.10};K.add(grid(24,6,(u,v)=>{const a=u*TAU,r=v*.082;return[cx+cos(a)*r,by+.004*noise2(cos(a)*r*90+9,sin(a)*r*90+9),sin(a)*r]}),BD);for(let i=0;i<17;i++){const a=R()*TAU,r=.066*Math.sqrt(R());ball(K,[cx+cos(a)*r,by+.004+R()*.008,sin(a)*r],.010+R()*.011,{c:[0xb3202a,0xd8606a,0x7e0a12,0xe59a94][i%4],t:PLAIN,ro:.16},[1+R()*.5,.7+R()*.4,1],[R()*3,R()*3,R()*3],9,7)}
  const FS={c:0x7fa3b4,t:SHELL,ro:.22,me:.25};K.add(tube([[cx+.012,by-.02,-.020],[cx+.020,by+.035,-.026],[cx+.034,by+.080,-.026],[cx+.040,by+.112,-.022]],t=>.0230*(1-t*.74),18,10,{fl:.62}),{...FS,sh:(x,y,z)=>.75+.5*sat((x-cx-.02)*30)});
  slab(K,(u,v)=>{const s=u*2-1,k=Math.abs(s);return[cx+.040+s*.062*(.25+.75*v)*(1-.0*k),by+.108+v*(.030+.052*Math.pow(k,1.4)),-.022+.006*s]},(u,v)=>.0030*(1-v)+.0004,12,7,{...FS,c:0x4f7f97,sh:(x,y)=>.75+.35*Math.abs(sin(x*420))});
  K.add(tube([[cx-.030,by-.012,.030],[cx-.020,by+.020,.034],[cx-.002,by+.046,.040],[cx+.012,by+.056,.046]],t=>.0215*Math.pow(1-t*.99,.42)*(.72+.28*sin(t*PI)),12,10,{fl:.75}),{...FS,c:0xc27b62});for(const s of[1,-1])ball(K,[cx-.004+s*.012,by+.046,.036+s*.008],.0058,{c:0xf4e9bf,ro:.08},[1,1,1],[0,0,0],9,7),ball(K,[cx-.003+s*.0155,by+.048,.037+s*.0105],.0032,{c:0x050505,ro:.05},[1,1,1],[0,0,0],7,5);
  // blood running over the rim
  for(let i=0;i<9;i++){const a=.35+i*.71+R()*.3,l=.045+R()*.085;K.add(tube([pt(a,H*.98,-.006),pt(a,H+.001,.001),pt(a+.02,H-l*.4,.0042),pt(a+.01,H-l,.0046)],t=>.0044*(.65+.75*Math.pow(t,3))*(t>.98?.5:1),12,6,{fl:.7}),BD)}
  // slack rope bail over the front
  rope(K,[pt(PI/2,H*.80,.004),pt(PI/2-.2,H*.62,.014),pt(.7,H*.34,.020),pt(0,H*.24,.022),pt(-.7,H*.34,.020),pt(-PI/2+.2,H*.62,.014),pt(-PI/2,H*.80,.004)],.0052,34,34);for(const s of[1,-1])ball(K,pt(s*PI/2,H*.82,.004),.0085,ROPE,[1,1,1],[0,0,0],8,6);return{K,tip:[cx,by+.03,0]}},
bottle(){const K=new Kit(),X=.012,GL={c:0x1f5a34,t:PLAIN,ro:.07,me:.15,body:1};K.add(lathe([[0,-.060],[.030,-.066],[.0405,-.064],[.0440,-.056],[.0450,-.020],[.0445,.022],[.0400,.044],[.0260,.064],[.0165,.080],[.0150,.112],[.0185,.114],[.0185,.121],[.0150,.123],[.0130,.128],[0,.128]],26),{...GL,m:TM([X,0,0]),sh:(x,y,z,nx,ny,nz)=>new THREE.Color(0x1f5a34).lerp(new THREE.Color(0xd9731c),.62*smooth(.055,.020,y)*Math.pow(Math.abs(nz),1.5))});
  K.add(lathe([[.0452,-.052],[.0457,-.050],[.0453,.012],[.0449,.014]],26),{c:0xe9d9ae,t:PLAIN,ro:.85,m:TM([X,0,0]),sh:(x,y,z)=>.80+.25*noise2(x*70+5,y*90+z*50)});
  // black label: skull and three crosses
  for(const s of[1,-1]){ball(K,[X,-.010,s*.0452],.0125,{c:0x17110d,ro:.9},[1,1,.14]);K.add(new THREE.BoxGeometry(.012,.008,.0016),{c:0x17110d,ro:.9,m:TM([X,-.0235,s*.0452])});for(const q of[1,-1])ball(K,[X+q*.0048,-.011,s*.0466],.0032,{c:0xe9d9ae,ro:.9},[1,1.1,.3],[0,0,0],7,5);for(let i=0;i<3;i++)for(const q of[1,-1])K.add(new THREE.BoxGeometry(.0018,.0105,.0012),{c:0xa01c16,ro:.9,m:TM([X+(i-1)*.0115,-.0390,s*(.0459-.0014*Math.abs(i-1))],[0,(i-1)*.26*s,q*.75])})}
  coil(K,.0172,.0024,.086,.104,4,{c:0x9a7a48});K.g[K.g.length-1].applyMatrix4(TM([X,0,0]));
  // stuffed rag, charred at the end
  const T=[[X,.118,0],[X+.002,.140,.002],[X+.016,.156,.004],[X+.030,.158,.0]];K.add(tube(T,t=>.0115*(1+.25*sin(t*17))*(1-.25*t),16,8,{fl:.8}),{c:0xe6d7bb,t:PLAIN,ro:.95,sh:(x,y,z)=>.95-.85*smooth(X+.010,X+.026,x)});K.add(grid(3,9,(u,v)=>[X-.013-.012*v+.005*sin(v*5),.122-.052*v,(u-.5)*.022*(1-.3*v)+.004*sin(v*8+u*4)],false),{c:0xdccbab,t:PLAIN,ro:.95});
  return{K,muzzle:null,tip:T[3],spark:T[3],flameAt:[X+.022,.185,0]}},
grapple(){const K=new Kit();hookGeo(K,[0,.120,0]);
  // rope: eye splice at the ring, down through the fist, then a hanging coil
  rope(K,[[0,.106,.004],[.012,.100,.0],[.006,.082,0],[0,.060,0],[0,0,0],[0,-.060,0],[.010,-.085,.004]],.0074,34,40);coil(K,.0098,.0026,.070,.092,5,{c:0x8a6a3c});
  for(let i=0;i<6;i++){const o=(i-2.5)*.011,r=.074+.004*sin(i*2.1);rope(K,[...Array(21)].map((_,j)=>{const a=j/20*TAU;return[.012+sin(a)*r*.80+.004*sin(i*3),-.140+cos(a)*r*1.05-.004*i,o+.004*sin(a*2+i)]}),.0062,38,46,{c:[0xc9a970,0xbd9a5e,0xd4b67e][i%3]},6)}
  coil(K,.034,.0056,-.082,-.050,3,{c:0xb58f52},[.55,1.05]);rope(K,[[.030,-.205,.024],[.046,-.250,.030],[.036,-.290,.022],[.044,-.310,.030]],.0058,16,16);return{K,tip:[0,.29,0],kind:'grapple',hook:1}},
// ---- hex doll: the fist closes round its waist; face = +X (turned towards its owner by the factory)
doll(){const K=new Kit(),R=rng(5),BU=0xb98f56,C={c:BU,t:CLOTH,ro:.95,body:1};const sack=(f,nu,nv,uv,o={})=>K.add(grid(nu,nv,f,true,uv),{...C,...o,sh:(x,y,z)=>(.74+.36*noise2(x*60+3,y*60+z*45))*(o.k||1)});
  // torso, pinched where the hand squeezes it
  sack((u,v)=>{const y=lerp(-.052,.108,v),a=u*TAU,q=Math.pow(Math.max(0,1-Math.pow(Math.abs(v*2-1),5)),.5),r=(.0250+.0165*smooth(.018,.062,y)+.0100*smooth(-.018,-.040,y))*q*(1+.03*sin(a*5+y*70));return[cos(a)*r*.92,y,sin(a)*r*1.16]},22,20,[16,14]);
  // head: lumpy bag gathered at the crown
  sack((u,v)=>{const b=v*PI,a=u*TAU,r=.0530*(1+.035*sin(a*3+1)*sin(b)),s=sin(b);return[cos(a)*r*s*.94,.158-cos(b)*.0500*(1+.10*Math.pow(v,4)),sin(a)*r*s*1.06]},24,16,[22,12],{c:0xc79d62});
  // limbs, arms flung wide
  const limb=(P,r,n=12)=>{const g=tube(P,r,n,10,{uv:[8,Math.round(n*.9)]});K.add(g,{...C,sh:(x,y,z)=>.74+.36*noise2(x*60+3,y*60+z*45)})};for(const s of[1,-1]){limb([[0,.082,s*.030],[.004,.092,s*.062],[.006,.112,s*.096],[.006,.122,s*.112]],t=>.0165*(1+.12*sin(t*PI))*(t>.93?.7:1));limb([[0,-.040,s*.018],[.002,-.080,s*.030],[.004,-.120,s*.038],[.012,-.140,s*.041]],t=>.0190*(1-.10*sin(t*PI))*(t>.93?.7:1),13)}
  // straw bursting from every seam
  for(const s of[1,-1]){straw(K,R,[.006,.121,s*.110],[0,.35,s],9,.030);straw(K,R,[.012,-.140,s*.041],[.25,-1,s*.2],9,.030)}straw(K,R,[0,.206,0],[0,1,0],16,.050,.55);straw(K,R,[.024,.108,.012],[1,-.1,.3],5,.026,.5);straw(K,R,[-.022,.108,-.014],[-1,.0,-.3],5,.026,.5);
  const S={c:0x170d10,ro:.85,t:PLAIN},th=(P,r=.0021,n=6)=>K.add(tube(P,r,n,5),S),onH=(z,y,o=0)=>{const e=Math.sqrt(Math.max(0,1-(z/.0562)**2-((y-.158)/.0505)**2));return[.0500*e+.001+o,y,z]};
  // twine at neck, wrists, ankles, crown
  coil(K,.0245,.0030,.103,.111,3,{c:0x6b4a2a},[1,1.18]);coil(K,.0100,.0024,.200,.206,2,{c:0x6b4a2a});for(const s of[1,-1]){const a=new Kit();coil(a,.0160,.0024,-.003,.004,2,{c:0x6b4a2a});const g=a.g[0],h=g.clone();g.applyMatrix4(along([.006,.110,s*.092],[0,.5,s]));h.applyMatrix4(along([.005,-.118,s*.0375],[.1,-1,s*.2],1.16));K.g.push(g,h)}
  // button eyes: one great black button, one red, thread crosses; HEX type burns violet with channel
  const btn=(z,y,r,c)=>{const p=onH(z,y,.0012),d=new V3(p[0]/.050,(p[1]-.158)/.055,p[2]/.056).normalize(),m=along(p,d.toArray());K.add(lathe([[0,.0022],[r*.62,.0022],[r*.70,.0044],[r*.92,.0046],[r,.0022],[r,-.002],[0,-.002]],20),{c,ro:.18,m});K.add(lathe([[0,.0030],[r*.60,.0028]],14),{c:0x9a3bff,t:HEX,ro:.4,em:13,m});for(const[a,b]of[[1,1],[-1,-1],[1,-1],[-1,1]])K.add(sph(r*.11,6,4),{c:0x050305,ro:.9,m:m.clone().multiply(TM([a*r*.26,.0030,b*r*.26],[0,0,0],[1,.5,1]))});for(const s of[1,-1])K.add(tube([[-r*.30,.0036,-s*r*.30],[0,.0052,0],[r*.30,.0036,s*r*.30]],.0013,4,4),{c:0xe9ddc0,ro:.8,m})};btn(.0205,.166,.0165,0x101216);btn(-.0210,.170,.0128,0xa8141c);
  th([onH(.004,.190,.0015),onH(.018,.187,.002),onH(.034,.179,.0015)],.0026);th([onH(-.006,.184,.0015),onH(-.020,.190,.002),onH(-.034,.188,.0015)],.0026);
  // grin sewn shut
  const mo=[-.034,-.022,-.011,0,.011,.022,.034].map((z,i)=>onH(z,.1385-.0080*(1-(z/.034)**2)+(i%2?.001:0),.0012));th(mo,.0024,18);for(let i=0;i<7;i++){const z=-.030+i*.010,y=.1385-.0080*(1-(z/.034)**2);th([onH(z-.0015,y+.0095,.0006),onH(z,y,.0034),onH(z+.0015,y-.0095,.0006)],.0016,4)}
  // seam down the skull and the belly, patch, felt heart
  for(let i=0;i<5;i++){const y=.176+i*.0065;th([onH(-.0045,y,.0004),onH(0,y,.0022),onH(.0045,y+.0015,.0004)],.0013,3)}th([onH(0,.170,.001),onH(.0,.185,.001),onH(0,.200,.001)],.0013,5);
  const Hz=.004,Hy=.074,hx=(z,y)=>.0375*Math.sqrt(Math.max(.05,1-(z/.049)**2))*(.70+.30*smooth(.018,.062,y))+.001;const hs=new Kit();slab(hs,(u,v)=>{const s=u*2-1,k=Math.abs(s),top=.0135*Math.sqrt(Math.max(0,1-Math.pow(k*2-1,2)))*.62+.008,bot=-.024*(1-Math.pow(k,1.25));const y=Hy+lerp(bot,top,v),z=Hz+s*.0235;return[y,z]},()=>.0012,14,5,{c:0xd41424,t:PLAIN,ro:.8});for(const g of hs.g){const P=g.attributes.position;for(let i=0;i<P.count;i++){const y=P.getX(i),z=P.getY(i),q=P.getZ(i);P.setXYZ(i,hx(z,y)+.0016+q,y,z)}P.needsUpdate=true;g.attributes.aO.array.set(P.array);g.computeVertexNormals();K.g.push(g)}
  for(let i=0;i<12;i++){const a=i/12*TAU,z=Hz+sin(a)*.0205*(cos(a)<-.3?.75:1),y=Hy-.003+cos(a)*.0155;K.add(tube([[hx(z,y)+.0032,y,z],[hx(z*1.12,y)+.0014,y+cos(a)*.005,z+sin(a)*.006]],.0011,2,4),{c:0xf0dfb8,ro:.8})}
  // hex sigil burned into the back
  K.add(grid(6,6,(u,v)=>{const z=(u-.5)*.050,y=lerp(.134,.184,v),p=onH(z,y,.0016);return[-p[0],y,-z]},false),{c:0x9a3bff,t:RUNE,em:1.5});for(const s of[1,-1])th([[-.0385,.060,-s*.016],[-.0415,.074,0],[-.0385,.090,s*.016]],.0026);
  // blue cloth patch on a leg
  K.add(grid(5,4,(u,v)=>[.0215+.003*sin(u*PI),lerp(-.100,-.070,v),.030+(u-.5)*.022],false),{c:0x2c5f8a,t:CLOTH,ro:.9});for(let i=0;i<6;i++){const z=.019+(i%3)*.011,y=i<3?-.068:-.102;th([[.0245,y+.004,z],[.0250,y-.004,z]],.0011,2)}
  // big glass-headed pins
  for(const[p,d,c,l]of[[[.036,.076,.004],[.92,.10,.34],0xffd23a,.062],[[.012,.150,-.050],[.25,.38,-.9],0x2f8bff,.060],[[-.006,.190,.030],[-.2,.75,.62],0xff3340,.060],[[.004,.090,-.070],[.25,.95,-.15],0x3fe07a,.050],[[.006,-.100,.050],[.35,-.05,.93],0xf4efe2,.055],[[-.034,.074,-.012],[-.92,.25,-.3],0xff3340,.060]]){const q=new V3(...d).normalize(),e=[p[0]+q.x*l,p[1]+q.y*l,p[2]+q.z*l];K.add(tube([p,e],.0016,2,5),{...SV,ro:.25});K.add(sph(.0088,12,9),{c,ro:.10,em:.12,m:TM(e)})}
  // noose: knot at the nape, seven turns, tail swinging down past the fist
  rope(K,[[-.026,.106,.006],[-.044,.112,.012],[-.050,.090,.020],[-.052,.040,.030],[-.050,-.030,.034],[-.040,-.090,.030],[-.046,-.150,.034]],.0050,34,46);{const a=new Kit();coil(a,.0072,.0032,-.022,.022,7,{c:0xb58f52});a.g[0].applyMatrix4(along([-.0495,.082,.0215],[.06,1,-.2]));K.g.push(a.g[0])}for(let i=0;i<7;i++){const a=i*.9;K.add(tube([[-.046,-.148,.034],[-.046+cos(a)*.006,-.166,.034+sin(a)*.006]],.0014,2,3),ROPE)}
  K.onH=onH;PX.form(K);return{K,tip:[.05,.158,0],relic:1,rotY:2.60}},
// ---- jellyfish on a stick: driftwood here, the living part is JELLY below
jelly(){const K=new Kit(),R=rng(17),DW={c:0xb9a88e,t:WOOD,ro:.8,body:1},px=v=>.016*sin(v*7.5)*(1-v)+.006*sin(v*19),pz=v=>.013*sin(v*5.7+1)*(1-v);
  K.add(grid(12,70,(u,v)=>{const y=lerp(-.70,.700,v),a=u*TAU,r=(.0168+.0045*smooth(.2,0,v)+.0022*sin(v*31+a)+.0026*Math.pow(Math.max(0,sin(v*13)),6))*(v===0||v===1?0:1);return[px(v)+cos(a)*r,y,pz(v)+sin(a)*r]}),{...DW,sh:(x,y,z)=>.62+.55*noise2(y*16,x*120+z*90)});
  // broken twig stubs, cradle of three roots that hold the bell
  for(const[y,a,l]of[[-.32,1,.07],[-.52,4,.05],[.24,2.6,.06],[-.15,5.2,.035]]){const v=(y+.70)/1.40;K.add(tube([[px(v),y,pz(v)],[px(v)+cos(a)*l*.5,y+l*.35,pz(v)+sin(a)*l*.5],[px(v)+cos(a)*l*.75,y+l,pz(v)+sin(a)*l*.8]],t=>.0095*(1-t*.75),7,6),DW)}
  for(let i=0;i<3;i++){const a=i/3*TAU+.5,c=cos(a),s=sin(a);K.add(tube([[c*.008,.56,s*.008],[c*.060,.615,s*.060],[c*.128,.665,s*.128],[c*.176,.740,s*.176],[c*.178,.830,s*.178],[c*.158,.880,s*.158]],t=>.0125*(1-t*.78)*(1+.12*sin(t*30+i)),24,7),{...DW,sh:(x,y,z)=>.62+.55*noise2(y*16,x*120+z*90)});K.add(tube([[c*.150,.700,s*.150],[c*.190-s*.02,.720,s*.190+c*.02],[c*.205-s*.04,.755,s*.205+c*.04]],t=>.0062*(1-t*.8),6,5),DW)}
  // lashings: rope crosses, red rag
  gripWrap(K,.0205,-.085,.085,{turns:12,c:0x7a5a34,wire:0});coil(K,.0235,.0056,.520,.605,6,{});coil(K,.0200,.0050,.110,.140,3,{});for(let i=0;i<3;i++){const a=i/3*TAU+.5+.6;rope(K,[[cos(a)*.024,.545,sin(a)*.024],[cos(a)*.060,.600,sin(a)*.060],[cos(a-.6)*.120,.672,sin(a-.6)*.120],[cos(a-1.3)*.060,.602,sin(a-1.3)*.060],[cos(a-1.4)*.024,.565,sin(a-1.4)*.024]],.0042,22,30,{},5)}
  rope(K,[[.022,.530,0],[.044,.480,.010],[.040,.420,.016],[.050,.385,.012]],.0044,14,16);for(let k=0;k<2;k++)K.add(grid(3,12,(u,v)=>[-.020-.030*v+(u-.5)*.020+.008*sin(v*7+k*2),.128-(.11+.05*k)*v,.014+(k-.5)*.02*v+.006*sin(v*8+u*3)],false),{c:0x1f6d7a,t:PLAIN,ro:.85});
  barn(K,R,22,()=>{const v=R()*.34,y=lerp(-.70,.70,v),a=R()*TAU;return[[px(v)+cos(a)*.019,y,pz(v)+sin(a)*.019],[cos(a),.15,sin(a)]]},.005,.011);coral(K,R,[[.018,-.40,.010],[-.017,-.30,-.008]],0xff6f5a,.07);
  // starfish
  for(let i=0;i<5;i++){const a=i/5*TAU,v=.62;K.add(tube([[px(v)+.020,.170,pz(v)],[px(v)+.024,.170+cos(a)*.018,pz(v)+sin(a)*.018],[px(v)+.018,.170+cos(a)*.034,pz(v)+sin(a)*.034]],t=>.0085*(1-t*.75),7,6,{fl:.7}),{c:0xf08a2c,t:CORAL,ro:.7})}
  PX.form(K);return{K,tip:[0,.80,0],relic:1,bell:[0,.735,0]}}
});
// ------------------------------------------------------------ living jellyfish (one draw, everything bends in the vertex shader)
const JV=`attribute vec4 aV;uniform float uTime,uCh;uniform vec3 uLag;varying vec4 vV;varying vec3 vN,vE,vO;
float jh(float n){return fract(sin(n*91.7+2.3)*43758.5453);}
float pul(){float p=.5+.5*sin(uTime*(2.1+uCh*0.));return p*p*(1.-.55*uCh);}
vec3 bell(float a,float v,float k){float pu=pul(),ph=v*1.92,sw=1.+.36*uCh;float r=.118*k*pow(sin(min(ph,1.5708)),.86)*(1.-.10*smoothstep(1.5708,1.92,ph));r*=1.-.20*pu*smoothstep(.35,1.,v)+.025*sin(uTime*23.)*uCh*v;r*=1.+.045*cos(a*16.)*pow(v,5.);float y=.108*k*cos(ph)*(1.+.14*pu)*(1.+.12*uCh);return vec3(cos(a)*r*sw,y*sw,sin(a)*r*sw)+uLag*.25*(1.-v)*0.+uLag*.18*v*v;}
vec3 tent(float i,float s,float ln){float a=i*6.28318,sd=jh(i*17.)*6.28;vec3 d=vec3(cos(a),0.,sin(a)),p=bell(a,.97,1.);float t=uTime,L=ln*(1.-.16*pul()+.12*uCh);p.y-=L*s;p+=d*(.030*sin(s*5.5-t*2.4+sd)*s+(.085*uCh-.030)*s*(1.-.4*s)+.012*sin(t*31.+sd*9.+s*14.)*uCh*s);p+=vec3(-d.z,0.,d.x)*(.032*sin(s*6.7-t*1.9+sd*2.)*s);p+=uLag*s*s*(1.+.35*sin(sd));return p;}
void rib(vec3 A,vec3 B,float side,float w,out vec4 mv){vec4 a=modelViewMatrix*vec4(A,1.),b=modelViewMatrix*vec4(B,1.);vec3 q=cross(normalize(b.xyz-a.xyz+vec3(1e-6)),normalize(-a.xyz));mv=a;mv.xyz+=normalize(q+vec3(1e-6))*side*w*length(modelMatrix[1].xyz);}
void main(){vV=aV;float k=aV.w,a=aV.x*6.28318;vec4 mv;vN=vec3(0.,0.,1.);vO=position;
 if(k<1.5){float in_=k<.5?1.:.70;vec3 p=bell(a,aV.y,in_),p1=bell(a+.02,aV.y,in_),p2=bell(a,aV.y+.01,in_);vec3 n=cross(p1-p,p-p2);if(length(n)<1e-9)n=vec3(0.,1.,0.);vN=normalMatrix*normalize(n);if(k>.5)p.y-=.006;vO=p;mv=modelViewMatrix*vec4(p,1.);}
 else if(k<2.5){float sw=1.+.36*uCh,pu=pul();vec3 p=position;p.xz*=sw*(1.-.12*pu);p.y=p.y*sw*(1.+.12*pu);p+=uLag*.06;vN=normalMatrix*normal;vO=position;mv=modelViewMatrix*vec4(p,1.);}
 else if(k<3.5){float s=aV.y,i=aV.z,b=i*6.28318;vec3 d=vec3(cos(b),0.,sin(b));float fr=(aV.x-.5)*2.;vec3 p=d*(.022+.030*s+.020*sin(s*7.-uTime*2.1+i*9.)*s);p.y=.03-s*.30*(1.+.1*uCh);p+=vec3(-d.z,0.,d.x)*(fr*(.016+.020*sin(s*3.14159))*(1.-s*.5)+.014*sin(s*8.-uTime*1.7+i*5.)*s);p+=d*.011*sin(fr*2.+s*46.-uTime*3.)*abs(fr);p+=uLag*s*s*.8;vN=normalMatrix*d;vO=p;mv=modelViewMatrix*vec4(p,1.);}
 else if(k<4.5){float s=aV.y,ln=.34+.20*jh(aV.z*31.);vec3 p=tent(aV.z,s,ln),q=tent(aV.z,s+.03,ln);rib(p,q,aV.x-.5,mix(.0130,.0050,s)*(1.+.8*uCh),mv);vO=p;}
 else{float f=floor(uTime*17.+aV.z*7.),h=jh(f+aV.z*53.),i0=floor(jh(f*1.3+aV.z*11.)*18.)/18.,i1=i0+floor(1.+jh(f*2.1+aV.z)*3.)/18.,s0=.15+.75*h,s1=.15+.75*jh(f*.7+aV.z*3.);vec3 A=tent(i0,s0,.44),B=tent(i1,s1,.44);float s=aV.y;
  #define ARC(x) (mix(A,B,x)+vec3(jh(f+floor(x*7.+.5)*3.1+aV.z)-.5,jh(f+floor(x*7.+.5)*5.7+aV.z)-.5,jh(f+floor(x*7.+.5)*8.3+aV.z)-.5)*.055*sin(x*3.14159)*(1.+uCh))
  vec3 p=ARC(s),q=ARC(min(s+.143,1.143));float on=step(jh(f*3.3+aV.z*19.),uCh*1.05-.02)*step(.02,uCh);rib(p,q,aV.x-.5,.020*on,mv);vO=vec3(on);}
 vE=-mv.xyz;gl_Position=projectionMatrix*mv;}`;
const JF=`uniform float uTime,uCh,uPw;varying vec4 vV;varying vec3 vN,vE,vO;${VN_GLSL}
void main(){float k=vV.w,t=uTime;vec3 V=normalize(vE);float f=1.-abs(dot(normalize(vN+vec3(1e-5)),V));vec3 cy=vec3(.03,.72,1.15),pk=vec3(1.35,.16,.92),vi=vec3(.34,.14,1.35);vec3 c=vec3(0.);float a=0.;float ch=uCh*uCh,hot=1.+.75*ch;
 if(k<.5){float v=vV.y,A=vV.x*6.28318;float rb=pow(abs(cos(A*8.)),14.)*smoothstep(.12,.5,v);float sp=smoothstep(.62,.80,an(vec3(cos(A)*7.,v*11.,sin(A)*7.)));float ri=pow(f,2.2);float ed=smoothstep(.90,.985,v);vec3 base=mix(pk,cy,smoothstep(.05,.75,v));c=base*(.10+.42*ri)+cy*rb*.22+vec3(1.,.75,1.2)*sp*.26+mix(cy,vec3(1.),.35)*ed*(.65+.35*sin(A*16.-t*5.));
  float w=fract(t*.55);c+=vec3(.3,.9,1.2)*exp(-pow((v-w*1.2)*9.,2.))*.35;float vein=smoothstep(.10,.0,abs(an(vec3(cos(A)*5.,v*5.-t*1.7,sin(A)*5.))-.5))*ch;c+=vec3(.45,1.5,2.1)*vein*.8;a=.34+.40*ri+.20*ed+.12*rb;c*=.80;}
 else if(k<1.5){float v=vV.y,A=vV.x*6.28318;float w=pow(abs(sin(A*4.+sin(v*9.)*.5)),6.);c=vi*(.10+.40*pow(f,1.6))+pk*w*.20;a=.10+.18*f;}
 else if(k<2.5){float p=.65+.35*sin(t*2.1-vO.y*40.);vec3 h=vV.z>.5?vec3(1.6,.62,.20):vec3(1.7,.26,.80);c=h*(.45+.55*dot(normalize(vN),vec3(.3,.8,.5))*.5+.5*f)*p*.9+h*.25;a=.85;}
 else if(k<3.5){float s=vV.y,e=abs(vV.x-.5)*2.;c=mix(vec3(1.4,.55,1.1),vi,s)*(.22+.55*pow(e,3.)+.25*an(vO*60.))*(1.-.75*s);a=(.30+.25*e)*(1.-s*.8);}
 else if(k<4.5){float x=abs(vV.x-.5)*2.,s=vV.y;float bd=pow(.5+.5*sin(s*60.-t*7.+vV.z*40.),6.);float run=exp(-pow((fract(s*.8-t*.9+vV.z*3.7)-.5)*7.,2.));c=mix(mix(cy,pk,step(.5,fract(vV.z*9.))),vi,s*.5)*(exp(-x*x*4.)*(.42+.75*bd)+.0)+vec3(.7,1.5,1.7)*run*exp(-x*x*9.)*(.5+1.3*ch);c*=smoothstep(1.,.75,s)*(1.-smoothstep(.75,1.,x));a=exp(-x*x*3.)*.55*smoothstep(1.,.8,s);}
 else{float x=abs(vV.x-.5)*2.;if(vO.x<.5)discard;c=vec3(2.6,3.2,3.6)*exp(-x*x*70.)+vec3(.35,.95,1.7)*exp(-x*5.)*.85;a=0.;hot=1.;}
 gl_FragColor=vec4(c*hot*uPw,clamp(a,0.,1.));${END}}`;
function jellyGeo(){const P=[],N=[],A=[],I=[];const add=(nu,nv,z,k,rep=1)=>{for(let r=0;r<rep;r++){const o=P.length/3;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){P.push(0,0,0);N.push(0,1,0);A.push(i/nu,j/nv,z(r),k)}for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=o+j*(nu+1)+i;I.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1)}}};
  add(32,10,()=>0,1);const K=[];for(let i=0;i<4;i++){const a=i*PI/2+.4,c=cos(a),s=sin(a),q=(r,w,y)=>[c*r-s*w,y,s*r+c*w];K.push([tube([q(.020,-.016,.034),q(.046,-.026,.040),q(.062,0,.036),q(.046,.026,.040),q(.020,.016,.034)],t=>.0088*(1+.25*sin(t*24)),18,7),0])}K.push([sph(.024,12,10).applyMatrix4(TM([0,.044,0],[0,0,0],[1,1.25,1])),1]);
  for(const[g,z]of K){const o=P.length/3,p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));A.push(0,0,z,2)}for(const i of g.index.array)I.push(i+o)}
  add(3,22,r=>r/5,3,5);add(1,20,r=>r/18,4,18);add(1,7,r=>r+.31,5,12);add(48,14,()=>0,0);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('aV',new THREE.Float32BufferAttribute(A,4));g.setIndex(I);g.boundingSphere=new THREE.Sphere(new V3(0,-.2,0),.8);return g}
let _jm=null;const jellyMat=()=>{const m=(_jm??=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,...ADD,vertexShader:JV,fragmentShader:'uniform mat3 uHue;\n'+JF})).clone();m.uniforms={uTime:G.uTime,uHue:HUE0,uCh:{value:0},uPw:{value:1},uLag:{value:new V3()}};return m};
const inst=(m,u)=>{const c=m.clone();c.uniforms={uTime:G.uTime,uHue:HUE0,...u};return c};
/** violet hex smoke pouring off the doll; uK = channel */
const HEXS=()=>xm('hexs',{...ADD,vertexShader:CARD('.66','.84').replace('gl_Position','c.xyz*=1.+.11/length(c.xyz);gl_Position'),fragmentShader:`varying vec2 q;uniform float uTime,uK;${VN_GLSL}
void main(){float t=uTime;vec2 p=q;p.y+=.30;p.x+=.30*(an(vec3(p.y*2.-t*1.6,t*.4,2.))-.5)*(p.y+.6);float n=af(vec3(p.x*3.1,p.y*2.2-t*1.5,t*.3)),n2=af(vec3(p.x*6.3+3.,p.y*4.-t*2.6,t*.5));float r=length(p*vec2(1.5,1.)+vec2(0.,p.y>0.?-p.y*.42:0.));float e=smoothstep(.85,.10,r)*smoothstep(1.,.7,length(q));float a=smoothstep(.40,.95,e*.75+n*.62)*e;float w=smoothstep(.52,.72,n2)*a;vec3 c=vec3(.40,.07,.95)*w*1.2+vec3(.10,.01,.26)*a*.5;gl_FragColor=vec4(c*uK,a*.80*uK*(1.-w*.45));${END}}`});
/** little flame / grey wisp cards */
const FLM=()=>xm('flm',{...ADD,vertexShader:CARD('.13','.20'),fragmentShader:`varying vec2 q;uniform float uTime;${VN_GLSL}
void main(){float t=uTime;vec2 p=q;float y=p.y*.5+.5;p.x+=.7*(an(vec3(p.y*2.-t*4.6,t*.8,3.))-.5)*y;float n=af(vec3(p.x*2.2,p.y*2.-t*4.2,t*.6));float w=.62*pow(1.-y,.65)*smoothstep(0.,.14,y);float d=abs(p.x)/max(w,.03);float f=smoothstep(1.15,.15,d+(n-.5)*1.1)*smoothstep(1.,.75,y);vec3 c=mix(vec3(1.5,.22,.02),vec3(3.2,1.7,.35),smoothstep(.25,.85,f))*f;c=mix(c,vec3(3.4,2.9,1.6)*f,smoothstep(.6,1.,f)*smoothstep(.6,.1,y));gl_FragColor=vec4(c,f*.35);${END}}`});
const WSP=()=>xm('wsp',{...ADD,vertexShader:CARD('.20','.34'),fragmentShader:`varying vec2 q;uniform float uTime;${VN_GLSL}
void main(){float t=uTime;vec2 p=q;float y=p.y*.5+.5;p.x+=.9*(an(vec3(p.y*1.6-t*1.1,t*.3,3.))-.5)*y;float n=af(vec3(p.x*2.6,p.y*2.1-t*1.3,t*.3));float w=.12+.62*y;float a=smoothstep(1.,.1,abs(p.x)/w+(n-.5)*1.3)*smoothstep(0.,.10,y)*smoothstep(1.,.45,y)*.62;gl_FragColor=vec4(vec3(.42,.43,.46)*a*(.6+.7*n),a);${END}}`});
// ------------------------------------------------------------ factory
const GEO={};const gunM=a=>new M4().makeBasis(new V3(0,0,-1),new V3(-sin(a),cos(a),0),new V3(cos(a),sin(a),0));
export const ARMS=Object.keys(MK);
const CG=new Map();
/** finished geometry of a weapon in a given build; the last 40 custom builds stay cached */
export function geo(id,cfg,hq){const k=PX.geoKey(id,cfg)+(hq?'*':'');if(!k)return GEO[id]??=build(id,null);const key=id+'|'+k;let D=CG.get(key);if(D){CG.delete(key);CG.set(key,D);return D}D=build(id,cfg,hq);CG.set(key,D);if(CG.size>40){const[a,b]=CG.entries().next().value;CG.delete(a);b.g.dispose()}return D}
/** The axe was drawn as a hatchet. Here it grows into a weapon for two hands, whatever parts it is made of: the head half as big again about its eye, the haft from there down much longer and a little stouter, straight between the two fists.
 *  Right fist at 0 as ever, left fist about AXE.off below it. y: [as drawn, as it is] for haft, wrap and langets */
export const AXE={off:.235,eye:.660,k:1.55,butt:-.425,y:[[-.160,-.429],[-.150,-.416],[-.085,-.352],[.080,.116],[.225,.350],[.417,.600],[.500,.735]]};
const AXC=y=>.018*sin(((y+.15)/.65-.2)*2.6)-.008,AXX=y=>.026*smooth(.12,.52,y)*(1-.35*smooth(.52,.70,y))-.004*smooth(.06,.30,y);
function axeWarp(g,parts,o){const Y=AXE.y,k=AXE.k,E0=.455,X0=AXC(E0),X1=AXX(AXE.eye),p=g.attributes.position,n=g.attributes.normal,I=g.index.array,seen=new Uint8Array(p.count),fy=y=>{let i=0;while(i<Y.length-2&&y>Y[i+1][0])i++;const a=Y[i],b=Y[i+1];return[lerp(a[1],b[1],(y-a[0])/(b[0]-a[0])),(b[1]-a[1])/(b[0]-a[0])]};
  for(const[s,q,c]of parts)for(let j=q;j<q+c;j++){const i=I[j];if(seen[i])continue;seen[i]=1;const x=p.getX(i),y=p.getY(i),z=p.getZ(i);let sx,sy,sz;
    if(s==='blade'||s==='engrave'||s==='gem'&&y>.3){sx=sy=sz=k;p.setXYZ(i,X1+(x-X0)*k,AXE.eye+(y-E0)*k,z*k)}
    else if(s==='pommel'||s==='gem'){sx=sy=sz=1.16;p.setXYZ(i,(x-AXC(-.15))*sx,Y[1][1]+(y+.150)*sy,z*sz)}
    else{const[v,d]=fy(y),wr=s==='grip',up=smooth(.10,.50,v);sy=d;sx=wr?1.06:lerp(.98,1.36,up)*(s==='haft'?1-.16*smooth(-.335,-.285,v)*smooth(.130,.090,v):1);sz=wr?1.14:lerp(1.12,1.36,up);p.setXYZ(i,(x-(wr?0:AXC(y)))*sx+AXX(v),v,z*sz)}
    _w.set(n.getX(i)/sx,n.getY(i)/sy,n.getZ(i)/sz).normalize();n.setXYZ(i,_w.x,_w.y,_w.z)}
  const h=q=>q&&[X1+(q[0]-X0)*k,AXE.eye+(q[1]-E0)*k,q[2]*k];o.tip=h(o.tip);if(o.hang){const[a,b,c]=o.hang;o.hang=b>.3?h(o.hang):[(a-AXC(-.15))*1.16,Y[1][1]+(b+.150)*1.16,c*1.16]}p.needsUpdate=n.needsUpdate=true}
function build(id,cfg,hq){let o;// in the hand: coarser tubes and turnings until the build fits 6k triangles
  for(let k=0,q=hq?1:.66;k<4;k++){CUR=PX.look(id,cfg);Q=q;try{o=MK[id]();PX.done(o,CUR)}finally{CUR={C:{}};Q=1}const n=o.K.g.reduce((a,g)=>a+g.index.count/3,0);if(hq||n<=6000||q<=.36)break;q=Math.max(.36,q*Math.min(.88,6000/n))}const m=o.a!==undefined?gunM(o.a):o.pre||null,mv=o.rotY?new M4().makeRotationY(o.rotY):m,v=p=>p?(mv?new V3(...p).applyMatrix4(mv):new V3(...p)):null;const D={g:o.K.geo(m),o,muzzle:v(o.muzzle),tip:v(o.tip),fore:v(o.fore),m,hang:v(o.hang)};let q=0,ls='';D.parts=o.K.g.map(g=>{const n=g.index.count,r=[g.userData.s||ls,q,n];ls=r[0];q+=n;return r});o.K.g=[];if(id==='axe'){axeWarp(D.g,D.parts,o);D.tip=v(o.tip);D.hang=v(o.hang);D.g.boundingSphere=D.g.boundingBox=null}return D}
const _q=new Q4(),_e=new THREE.Euler(),_v=new V3();
/** build (geometry cached per id). returns {id,kind,group,muzzle|tip,twoHand,fore?,update(dt,t)} */
export function makeArm(id,cfg=null,hq=false){const A=makeBase(id,cfg,hq);A.parts={...(cfg||{})};if(cfg&&PX.cfgKey(id,cfg))dress(A,cfg);
  /** rebuild in place: same group, same mesh, tip/muzzle/fore vectors keep their identity */
  A.setParts=c=>{const D=geo(id,c,hq);A.parts={...(c||{})};A.mesh.geometry=D.g;A.tris=D.g.index.count/3|0;for(const[k,v]of[['muzzle',D.muzzle||D.tip],['tip',D.tip||D.muzzle],['fore',D.fore]])if(v)A[k]?A[k].copy(v):A[k]=v.clone();if(A.load){A.load.matrix.multiplyMatrices(D.m,new M4().makeTranslation(...D.o.harp));A.load.matrixWorldNeedsUpdate=true}dress(A,c);return A};return A}
/** everything that is not the main mesh: glow colour of the living parts, and the charm on its string */
function dress(A,cfg){const D=geo(A.id,cfg,A.hq),H=PX.glowOf(A.id,cfg);A.group.traverse(o=>{if(!o.isMesh||o===A.mesh||!o.material?.uniforms?.uHue&&!o.material?.userData?.uHue)return;const m=o.material;if(m.uniforms){if(m.uniforms.uHue.value===(H||HUE0.value))return;const c=m.clone();c.uniforms={...m.uniforms,uHue:H?{value:H}:HUE0};o.material=c}else{const e=H?PX.memo('eyeM'+cfg.glow,()=>{const c=m.clone();c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;c.userData.uHue={value:H};return c}):EYE();o.material=e}});
  const ch=cfg?.charm&&cfg.charm!=='std'?cfg.charm:null;if(A.charm&&A.charm.userData.id!==ch){A.charm.removeFromParent();A.charm=null}if(ch&&D.hang){if(!A.charm){const c=A.charm=new THREE.Group();c.userData.id=ch;const me=new THREE.Mesh(PX.charmGeo(ch,()=>new Kit()),mat());me.castShadow=true;c.add(me);A.group.add(c);swing(A,c)}A.charm.position.copy(D.hang)}}
const _w=new V3(),_s3=new V3();
/** damped pendulum in world space, driven by how the hand moves */
function swing(A,c){if(!A._u0)A._u0=A.update;const u0=A._u0,s={p:new V3(),v:new V3(),x:0,z:0,vx:0,vz:0,on:false};A.update=(dt,t)=>{u0(dt,t);A.group.updateWorldMatrix(true,false);A.group.matrixWorld.decompose(_v,_q,_s3);_w.copy(c.position).applyMatrix4(A.group.matrixWorld);if(!s.on){s.p.copy(_w);s.on=true}if(dt>0){const k=1/dt,vx=(_w.x-s.p.x)*k,vz=(_w.z-s.p.z)*k,ax=clamp((vx-s.v.x)*k,-40,40),az=clamp((vz-s.v.z)*k,-40,40);s.p.copy(_w);s.v.set(vx,0,vz);s.vx+=(-s.x*95-s.vx*2.6-ax*4)*dt;s.vz+=(-s.z*95-s.vz*2.6-az*4)*dt;s.x=clamp(s.x+s.vx*dt,-1.25,1.25);s.z=clamp(s.z+s.vz*dt,-1.25,1.25)}
    const e=A.group.matrixWorld.elements,yw=Math.atan2(-e[2],e[0]);_q.invert();c.quaternion.copy(_q).multiply(_q.setFromEuler(_e.set(-s.z+.05*sin(t*1.9),0,s.x+.04*sin(t*2.3)))).multiply(_q.setFromAxisAngle(_w.set(0,1,0),yw+.25*sin(t*.8)))}}
function makeBase(id,cfg,hq){const D=geo(id,cfg,hq),o=D.o,group=new THREE.Group();group.name='arm:'+id;const me=new THREE.Mesh(D.g,mat());me.castShadow=me.receiveShadow=true;const A={id,hq,group,mesh:me,kind:o.kind||(o.blade?'blade':o.gun?'gun':o.relic?'relic':'throw'),gun:o.gun||null,twoHand:!!o.twoHand,muzzle:(D.muzzle||D.tip)?.clone()||null,tip:(D.tip||D.muzzle)?.clone()||null,fore:D.fore?.clone()||null,power:1,tris:D.g.index.count/3|0,update(){}};
  A.dispose=()=>group.removeFromParent();
  if(id==='lantern'){const pv=new THREE.Group();group.add(pv);pv.add(me);// grip bar stays in the fist
    const K=new Kit();if(!GEO.bar){K.add(tube([[0,-.052,0],[.012,-.062,0],[.030,-.040,0],[.034,0,0],[.030,.040,0],[.012,.062,0],[0,.052,0]],.0036,26,7),{c:0x6a5a4c,t:IRON,ro:.6,me:.7});K.add(grid(10,10,(u,v)=>[cos(u*TAU)*(.0105+.003*sin(v*PI)),lerp(-.052,.052,v),sin(u*TAU)*(.0105+.003*sin(v*PI))]),{c:0x4a2817,t:WOOD,ro:.5});GEO.bar=K.geo()}const bar=new THREE.Mesh(GEO.bar,mat());bar.castShadow=true;group.add(bar);const dn=new V3();
    const fl=new THREE.Mesh(card(),FACE());fl.position.set(...o.flame);fl.renderOrder=21;fl.frustumCulled=false;pv.add(fl);const gl=new THREE.Mesh(GEO.glass??=new THREE.CylinderGeometry(.066,.066,.19,6,1,true),GLASS());gl.position.set(...o.flame);gl.renderOrder=20;pv.add(gl);const h=halo(0x2bff86,.40,.62);h.position.copy(fl.position);pv.add(h);
    pv.position.set(.034,0,0);const s={x:0,z:0,vx:0,vz:0,px:new V3(),lv:new V3(),on:false};A.pivot=pv;
    A.update=(dt,t)=>{group.updateWorldMatrix(true,false);group.getWorldPosition(_v);const k=dt>0?1/dt:0;if(!s.on){s.px.copy(_v);s.on=true}const vx=(_v.x-s.px.x)*k,vz=(_v.z-s.px.z)*k,ax=clamp((vx-s.lv.x)*k,-30,30),az=clamp((vz-s.lv.z)*k,-30,30);s.px.copy(_v);s.lv.set(vx,0,vz);s.vx+=(-s.x*34-s.vx*3.2-ax*1.6)*dt;s.vz+=(-s.z*34-s.vz*3.2-az*1.6)*dt;s.x=clamp(s.x+s.vx*dt,-.8,.8);s.z=clamp(s.z+s.vz*dt,-.8,.8);
      group.matrixWorld.decompose(_v,_q,h.userData.s??=new V3());_q.invert();dn.set(0,-1,0).applyQuaternion(_q);dn.y=0;if(dn.lengthSq()>.01){dn.normalize();bar.rotation.y=-Math.atan2(dn.z,dn.x);pv.position.set(dn.x*.034,0,dn.z*.034)}pv.quaternion.copy(_q).multiply(h.userData.q??=new Q4());pv.quaternion.multiply(_q.setFromEuler(_e.set(s.z*1+.05*sin(t*1.3),t*.12,-s.x+.04*sin(t*1.7))));h.material.uniforms.uC.value.setRGB(.05,.42,.18).multiplyScalar(A.power*(.85+.15*sin(t*9)+.1*sin(t*23)))};return A}
  group.add(me);
  if(id==='trident'){const w=new THREE.Mesh(GEO.water??=waterGeo(),WATER());w.renderOrder=21;group.add(w);const h=halo(0x18ffd8,.30,.75);h.position.set(0,1.02,0);group.add(h);const h2=halo(0x18ffd8,.55,.20);h2.position.set(.02,.945,0);group.add(h2);A.update=(dt,t)=>{h.material.uniforms.uC.value.setRGB(.02,.30,.27).multiplyScalar(A.power*(.8+.2*sin(t*2.3)));h2.scale.setScalar(.2+.03*sin(t*3.1))}}
  if(id==='conch'){const h=halo(0xff9a5a,.22,.7);h.position.set(.10,.17,0);group.add(h);A.update=(dt,t)=>{h.material.uniforms.uC.value.setRGB(.26,.12,.12).multiplyScalar(A.power*(.75+.25*sin(t*2.1)))}}
  if(id==='eye'){const e=new THREE.Mesh(GEO.ball??=new THREE.SphereGeometry(.082,40,28),EYE());e.position.set(...o.eye);e.castShadow=true;e.rotation.order='YZX';group.add(e);
    if(!GEO.lid){const mk=s=>{const K=new Kit();K.add(grid(22,12,(u,v)=>{const a=(u-.5)*PI*1.02,b=v*PI*.52,r=.0868+.0035*Math.exp(-(((v-.0)/.06)**2));const y=sin(b)*r,h=cos(b)*r;return[cos(a)*h,s*y,sin(a)*h]},false),{c:0x35203c,t:HIDE,ro:.30,sh:(x,y,z)=>.55+.9*sat(1-Math.abs(y)*14)});
        for(let i=0;i<9;i++){const a=(i-4)/4.6*1.25,p=[cos(a)*.088,s*.003,sin(a)*.088];K.add(tube([p,[p[0]*1.10,s*.006,p[2]*1.10],[p[0]*1.20,s*.018,p[2]*1.20]],t=>.0032*(1-t*.9),5,5),{c:0x120c16,t:CORAL,ro:.4})}return K.geo()};GEO.lid=[mk(1),mk(-1)]}
    const L=GEO.lid.map(g=>{const m=new THREE.Mesh(g,mat());m.position.copy(e.position);m.castShadow=true;group.add(m);return m});const v=new THREE.Mesh(GEO.shell??=new THREE.SphereGeometry(.165,28,20),VOID());v.position.copy(e.position);v.renderOrder=20;group.add(v);const h=halo(0x8a2cff,.34,.62);h.position.copy(e.position);group.add(h);
    const s={ty:0,tz:0,n:0,b:3,bt:9};A.look=null;A.update=(dt,t)=>{s.n-=dt;if(s.n<0){s.n=.5+Math.random()*1.9;s.ty=(Math.random()-.5)*1.1;s.tz=(Math.random()-.5)*.6}e.rotation.y=damp(e.rotation.y,s.ty+.03*sin(t*31)*0,s.n>.3?13:6,dt);e.rotation.z=damp(e.rotation.z,s.tz,11,dt);s.b-=dt;if(s.b<0){s.b=1.6+Math.random()*3.6;s.bt=0}s.bt+=dt;const c=s.bt<.26?sin(s.bt/.26*PI):0,op=.62+.06*sin(t*.9)+(A.power-1)*.15;L[0].rotation.z=lerp(op+e.rotation.z*.35,-.02,c);L[1].rotation.z=lerp(-op*.72+e.rotation.z*.35,.02,c);v.rotation.y=t*.3;h.material.uniforms.uC.value.setRGB(.17,.05,.38).multiplyScalar(A.power*(.8+.2*sin(t*1.7)))}}
  if(id==='doll'){const u={value:0},uk={value:0};me.material=mkMat({uHex:u});me.rotation.y=o.rotY;me.scale.setScalar(1.12);const sm=new THREE.Mesh(card(),inst(HEXS(),{uK:uk}));sm.position.set(0,.16,0);sm.renderOrder=22;sm.frustumCulled=false;sm.visible=false;group.add(sm);const h=halo(0x9a3bff,0,.6);h.position.set(-.03,.165,-.02);group.add(h);const ey=[[.044,.166,.0205],[.044,.170,-.021]].map(p=>{const q=halo(0x9a3bff,0,.11);q.position.set(...p);me.add(q);return q});A.channel=0;A.hex=u;
    A.update=(dt,t)=>{u.value=dt>0?damp(u.value,A.channel,9,dt):A.channel;const k=u.value;uk.value=smooth(.02,.6,k)*A.power;sm.visible=k>.02;h.visible=k>.02;h.material.uniforms.uC.value.setRGB(.16,.03,.36).multiplyScalar(k*(.8+.2*sin(t*17)));for(const e of ey){e.visible=k>.02;e.material.uniforms.uC.value.setRGB(1.3,.35,2.6).multiplyScalar(k*k*(.75+.25*sin(t*23)))}}}
  if(id==='jelly'){const m=jellyMat(),u=m.uniforms,j=new THREE.Mesh(GEO.jellyB??=jellyGeo(),m);j.position.set(...o.bell);j.renderOrder=21;j.frustumCulled=false;group.add(j);const h=halo(0x40d8ff,.3,.9);h.position.set(0,o.bell[1]-.02,0);group.add(h);const s={p:new V3(),v:new V3(),l:new V3(),lv:new V3(),on:false},d=new V3(),sc=new V3();A.charge=0;A.bell=new V3(...o.bell);
    A.update=(dt,t)=>{const c=u.uCh.value=dt>0?damp(u.uCh.value,A.charge,10,dt):A.charge;u.uPw.value=A.power*(1+.12*c*sin(t*37));group.updateWorldMatrix(true,false);group.matrixWorld.decompose(_v,_q,sc);if(!s.on){s.p.copy(_v);s.on=true}if(dt>0){d.subVectors(_v,s.p).multiplyScalar(1/dt);if(d.lengthSq()>900)d.set(0,0,0);s.p.copy(_v);_q.invert();
      d.multiplyScalar(-.035).add(_v.set(0,-.26,0)).applyQuaternion(_q);d.y+=.26;d.clampLength(0,.36);d.sub(s.l).multiplyScalar(60);s.lv.addScaledVector(d,dt).multiplyScalar(Math.exp(-6*dt));s.l.addScaledVector(s.lv,Math.min(dt,.04)).clampLength(0,.45);u.uLag.value.copy(s.l)}
      h.scale.setScalar(.9+.7*c);h.material.uniforms.uC.value.setRGB(.05+.06*c,.17+.20*c,.29+.32*c).multiplyScalar(A.power*(.85+.15*sin(t*2.1)))}}
  if(id==='harpoon'){const l=A.load=makeHarpoon();l.matrix.multiplyMatrices(D.m,new M4().makeTranslation(...o.harp));l.matrixAutoUpdate=false;group.add(l);A.setLoaded=b=>{l.visible=b}}
  if(id==='smoke'){const w=new THREE.Mesh(card(),WSP());w.position.set(o.vent[0],o.vent[1]+.10,0);w.renderOrder=21;w.frustumCulled=false;group.add(w);A.setLit=b=>{w.visible=b}}
  if(id==='bottle'){const f=new THREE.Mesh(card(),FLM());f.position.set(...o.flameAt);f.position.y+=.045;f.renderOrder=22;f.frustumCulled=false;group.add(f);const h=halo(0xff8a2a,.5,.40);h.position.copy(f.position);group.add(h);A.setLit=b=>{f.visible=h.visible=b};A.update=(dt,t)=>{h.material.uniforms.uC.value.setRGB(.50,.20,.04).multiplyScalar(.75+.25*Math.abs(sin(t*17)*sin(t*11)))}}
  if(id==='grenade'){const f=new THREE.Mesh(card(),SPARK());f.position.set(...o.spark);f.renderOrder=22;f.frustumCulled=false;group.add(f);const h=halo(0xff8a2a,.5,.34);h.position.copy(f.position);group.add(h);A.setLit=b=>{f.visible=h.visible=b};A.update=(dt,t)=>{h.material.uniforms.uC.value.setRGB(.55,.24,.05).multiplyScalar(.7+.5*Math.abs(sin(t*37)*sin(t*23)))}}
  return A}
// ------------------------------------------------------------ hooks for ropes and shots
/** bare grappling hook for a rope: rope ring at the origin, prongs lead along +Z */
export function makeHook(){const m=new THREE.Mesh(GEO.hook??=hookGeo(new Kit()).geo(new M4().makeRotationX(PI/2)),mat());m.castShadow=true;m.name='hook';return m}
/** bare harpoon: line ring at the origin, point along +Z, .62 m */
export function makeHarpoon(){const m=new THREE.Mesh(GEO.harp??=harpGeo(new Kit()).geo(new M4().makeRotationX(PI/2)),mat());m.castShadow=true;m.name='harpoon';return m}
// ------------------------------------------------------------ icons
// pose: ry spin, rx lean, rz in-plane, s squash along the weapon, crop = only frame what is above this height, z = zoom
const ICN={cutlass:{s:.70,ry:.25},shortsword:{s:.92,ry:.3},rapier:{s:.46,ry:.45,w:1.12},sabre:{s:.66,ry:-.25},axe:{s:.86,ry:.3},greatsword:{s:.56,ry:.3},dagger:{s:1.02,ry:.45},cudgel:{s:.95,ry:.5},flintlock:{s:1,rz:.42},duelling:{s:.92,rz:.42},blunderbuss:{s:.74,rz:.5},rifle:{s:.42,rz:.62},volley:{s:.74,rz:.5},harpoon:{s:.60,rz:.6},mortar:{s:.86,rz:.5},
 grenade:{ry:.25,rx:.2,rz:-.15},smoke:{ry:.5,rx:.25,rz:-.12},bait:{ry:-.75,rx:.42,rz:0},bottle:{ry:.2,rx:.12,rz:-.42},grapple:{ry:.35,rx:.25,rz:-.6},doll:{ry:2.36,rx:.10,rz:-.16},trident:{ry:1.95,rz:-.785,crop:.56,s:.9},conch:{ry:-1.0,rx:.12,rz:-.10},eye:{ry:-1.12,rx:.05,rz:-.35},lantern:{ry:.4,rx:.12,rz:0},jelly:{ry:.4,rx:.10,rz:-.55,crop:.20}};
let IC=null;const icache=new Map();
function iconKit(r){if(IC&&IC.r===r)return IC;const sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,10,60),es=new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(5,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,toneMapped:false,vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 p;void main(){vec3 d=normalize(p);vec3 c=mix(vec3(.16,.13,.12),vec3(.62,.66,.74),smoothstep(-.6,.9,d.y));c+=vec3(3.4,3.0,2.5)*smoothstep(.72,.90,dot(d,normalize(vec3(-.55,.75,.62))));c+=vec3(.9,1.3,2.0)*smoothstep(.62,.86,dot(d,normalize(vec3(.95,.1,-.35))));c+=vec3(1.7,1.1,.6)*smoothstep(.80,.92,dot(d,normalize(vec3(-.8,-.35,.45))));gl_FragColor=vec4(c,1.);}`})));
  const pm=new THREE.PMREMGenerator(r),env=pm.fromScene(es);pm.dispose();sc.environment=env.texture;sc.environmentIntensity=.95;
  const L=(c,i,x,y,z)=>{const l=new THREE.DirectionalLight(c,i);l.position.set(x,y,z);sc.add(l)};L(0xfff0d6,2.5,-2,3,3.2);L(0xa8ccff,2.6,2.6,1.2,-2.4);L(0xffd9a0,1.8,-2.4,1.6,-2.2);
  const g=[0,1,2].map(()=>new THREE.Group());g[0].add(g[1]);g[1].add(g[2]);g[0].rotation.order='ZXY';sc.add(g[0]);
  const qs=new THREE.Scene(),qm=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,uniforms:{t:{value:null},px:{value:1/256}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 v;uniform sampler2D t;uniform float px;
vec4 T(vec2 p){vec4 c=texture2D(t,p);c.rgb=min(c.rgb,vec3(12.));return c;}float A(vec2 p){vec4 c=texture2D(t,p);return p.x<0.||p.y<0.||p.x>1.||p.y>1.?0.:c.a;}
void main(){vec4 c=T(v)*.4;for(int i=0;i<4;i++){float a=float(i)*1.5708+.785;c+=T(v+vec2(cos(a),sin(a))*px*.7)*.15;}
 float gl=max(c.r,max(c.g,c.b)),al=clamp(max(c.a,1.-exp(-gl*1.15)),0.,1.);vec3 k=c.rgb/max(al,.02);
 float o=0.,s=0.,h=0.;for(int i=0;i<16;i++){float a=float(i)*.3927;vec2 d=vec2(cos(a),sin(a));o=max(o,A(v+d*.0125));s+=A(v+vec2(.012,.034)+d*.022)+A(v+vec2(.012,.034)+d*.010);h+=A(v+d*.034)+A(v+d*.060);}s/=32.;h/=32.;
 // inner rim: lit edge towards the upper left and lower right
 float r1=c.a*(1.-A(v+vec2(-.011,.013))),r2=c.a*(1.-A(v+vec2(.013,-.006)));k*=.70;k=mix(vec3(dot(k,vec3(.3,.59,.11))),k,1.16);k+=vec3(1.,.86,.62)*r1*.34+vec3(.45,.62,.95)*r2*.24;
 k=k*(2.51*k+.03)/(k*(2.43*k+.59)+.14);k=mix(vec3(dot(k,vec3(.3,.59,.11))),k,1.14);k=clamp(k,0.,1.);k=mix(k*12.92,1.055*pow(max(k,1e-4),vec3(.41667))-.055,step(.0031308,k));
 // under-layers: warm halo, dark key line, drop shadow
 vec3 u=vec3(1.,.86,.60);float ua=h*.20;float sh=s*.60;u=mix(u,vec3(.02,.015,.02),sh/max(sh+ua*(1.-sh),1e-3));ua=sh+ua*(1.-sh);float ol=smoothstep(.2,.9,o)*.86;u=mix(u,vec3(.055,.035,.03),ol/max(ol+ua*(1.-ol),1e-3));ua=ol+ua*(1.-ol);
 float fa=al+ua*(1.-al);vec3 f=(k*al+u*ua*(1.-al))/max(fa,1e-3);vec2 e=min(v,1.-v);fa*=smoothstep(0.,.035,min(e.x,e.y));gl_FragColor=vec4(f,fa);}`}),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),qm);q.frustumCulled=false;qs.add(q);
  return IC={r,sc,cam,g,qs,qm,rt:{},env}}
const _ib=new THREE.Box2(),_v2=new THREE.Vector2(),_im=new M4(),_cc=new THREE.Color();
/** full-colour picture of a weapon on a transparent ground. returns a fresh <canvas>; the pixels are cached per id+size */
export function iconCanvas(renderer,id,size=128,cfg=null){if(!MK[id])return null;const key=id+size+PX.cfgKey(id,cfg),out=document.createElement('canvas');out.width=out.height=size;const cx=out.getContext('2d');if(icache.has(key)){cx.putImageData(icache.get(key),0,0);return out}
  const r=renderer,K=iconKit(r),P=ICN[id]||{},D=geo(id,cfg),A=makeArm(id,cfg),gun=D.o.a!==undefined,[g0,g1,g2]=K.g,ut=G.uTime.value;
  g0.rotation.set(P.rx||0,P.ry||0,P.rz??-PI/4,'ZXY');if(gun)g0.rotation.set(.10,(P.ry||0)-.22,P.rz);g1.scale.set(1,1,1);if(gun){g1.scale.x=P.s||1;g2.rotation.set(0,0,-D.o.a)}else{g1.scale.set(P.w||1,P.s||1,P.w||1);g2.rotation.set(0,0,0)}g2.add(A.group);K.sc.updateMatrixWorld(true);
  G.uTime.value=3.1;A.power=id==='jelly'?1.9:.8;A.charge=.55;A.channel=.28;for(let i=0;i<3;i++)A.update(1/60,3.1+i/60);K.sc.updateMatrixWorld(true);
  // frame it
  _ib.makeEmpty();const pt=(m,x,y,z)=>{_v.set(x,y,z).applyMatrix4(m);_ib.expandByPoint(_v2.set(_v.x,_v.y))},ps=D.g.attributes.position,m0=A.mesh.matrixWorld;for(let i=0;i<ps.count;i+=5){const y=ps.getY(i);if(P.crop===undefined||y>P.crop)pt(m0,ps.getX(i),y,ps.getZ(i))}
  if(A.load){const q=A.load.geometry.attributes.position;for(let i=0;i<q.count;i+=3)pt(A.load.matrixWorld,q.getX(i),q.getY(i),q.getZ(i))}{const f=D.o.flameAt?[D.o.flameAt[0],D.o.flameAt[1]+.13,0]:id==='grenade'?[D.o.spark[0]+.03,D.o.spark[1]+.035,0]:D.o.vent?[D.o.vent[0],.21,0]:null;if(f)pt(A.group.matrixWorld,...f)}if(id==='eye')for(let i=0;i<8;i++)pt(A.group.matrixWorld,cos(i*.785)*.15,.225+sin(i*.785)*.15,0);
  const c=_ib.getCenter(_v2),cxx=c.x,cyy=c.y,s=_ib.getSize(_v2),h=Math.max(s.x,s.y)*.5/((P.z||1)*.885);Object.assign(K.cam,{left:-h,right:h,bottom:-h,top:h});K.cam.position.set(cxx,cyy,35);K.cam.updateProjectionMatrix();K.cam.updateMatrixWorld();
  A.group.traverse(o=>{if(o.userData.halo){o.scale.multiplyScalar(.75);o.material.uniforms.uC.value.multiplyScalar(.6)}});
  const W=size*2,rt=K.rt[size]??=[new THREE.WebGLRenderTarget(W,W,{type:THREE.HalfFloatType,samples:4}),new THREE.WebGLRenderTarget(size,size,{depthBuffer:false})];
  const S={t:r.getRenderTarget(),f:r.getActiveCubeFace(),l:r.getActiveMipmapLevel(),tm:r.toneMapping,ac:r.autoClear,a:r.getClearAlpha(),sh:r.shadowMap.autoUpdate,xr:r.xr.enabled,sc:r.sortObjects};r.getClearColor(_cc);
  try{r.toneMapping=THREE.NoToneMapping;r.autoClear=true;r.shadowMap.autoUpdate=false;r.xr.enabled=false;r.setClearColor(0,0);r.setRenderTarget(rt[0]);r.render(K.sc,K.cam);K.qm.uniforms.t.value=rt[0].texture;K.qm.uniforms.px.value=1/W;r.setRenderTarget(rt[1]);r.render(K.qs,K.cam);
    const n=size*size*4,b=new Uint8Array(n),d=cx.createImageData(size,size);r.readRenderTargetPixels(rt[1],0,0,size,size,b);for(let y=0;y<size;y++)d.data.set(b.subarray((size-1-y)*size*4,(size-y)*size*4),y*size*4);cx.putImageData(d,0,0);icache.set(key,d)}
  finally{r.setRenderTarget(S.t,S.f,S.l);r.toneMapping=S.tm;r.autoClear=S.ac;r.setClearColor(_cc,S.a);r.shadowMap.autoUpdate=S.sh;r.xr.enabled=S.xr;G.uTime.value=ut;A.group.removeFromParent()}
  return out}
/** same picture as a data URL (css backgrounds, <img>) */
export const iconURL=(renderer,id,size=128,cfg=null)=>iconCanvas(renderer,id,size,cfg)?.toDataURL('image/png')||'';

// ------------------------------------------------------------ the kit, shared with arms_parts.js and arms_icon.js
export { Kit, grid, crv, tube, lathe, TM, along, blade, gripWrap, slab, rope, coil, ball, barn, coral, straw, mat as armMaterial, sph, tor };
// ------------------------------------------------------------ where hands go
/** Weapon-local (arm.group space, metres). main = right fist, off = left hand or null. p = centre of the palm on the grip, axis = along the grip towards the thumb, up = towards the knuckles (off hand of a gun: towards the sights), r = grip radius. Guns also give muzzle, butt, barrel (direction) and top (sight side).
 *  Parts never move p, axis or up; length and weightCentre are for the standard build. */
export const ARM_GRIPS={
 cutlass:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.016},off:null,length:0.895,weightCentre:[-0.006,0.15,0]},
 shortsword:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.016},off:null,length:0.662,weightCentre:[0,0.105,0]},
 rapier:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.014},off:null,length:1.227,weightCentre:[0,0.11,0]},
 sabre:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.016},off:null,length:0.962,weightCentre:[0.008,0.165,0]},
 axe:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.021},off:{p:[0,-0.235,0],axis:[0,1,0],up:[1,0,0],r:0.020},length:1.236,weightCentre:[0.03,0.54,0]},
 greatsword:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.019},off:{p:[0,-0.155,0],axis:[0,1,0],up:[1,0,0],r:0.018},length:1.304,weightCentre:[0,0.19,0]},
 dagger:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.013},off:null,length:0.42,weightCentre:[0,0.03,0]},
 cudgel:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.021},off:null,length:0.553,weightCentre:[0.004,0.2,0]},
 flintlock:{main:{p:[0,0,0],axis:[0.2425,0.9701,0],up:[0.9701,-0.2425,0],r:0.015},off:null,trigger:[0.0343,0.0305,0],length:0.455,weightCentre:[0.0623,0.079,0],muzzle:[0.2851,0.2044,0],butt:[-0.0039,-0.1466,0],barrel:[0.9048,0.4259,0],top:[-0.4259,0.9048,0]},
 duelling:{main:{p:[0,0,0],axis:[0.2235,0.9747,0],up:[0.9747,-0.2235,0],r:0.014},off:null,trigger:[0.0343,0.0305,0],length:0.544,weightCentre:[0.0849,0.0897,0],muzzle:[0.3647,0.2396,0],butt:[-0.0082,-0.1564,0],barrel:[0.9048,0.4259,0],top:[-0.4259,0.9048,0]},
 blunderbuss:{main:{p:[0,0,0],axis:[0.4725,0.8813,0],up:[0.8813,-0.4725,0],r:0.018},off:{p:[0.1658,0.2202,0],axis:[0.6524,0.7578,0],up:[-0.7578,0.6524,0],r:0.026},trigger:[0.0552,0.0396,0],length:0.915,weightCentre:[0.0436,0.0813,0],muzzle:[0.3196,0.444,0],butt:[-0.1667,-0.3315,0],barrel:[0.6524,0.7578,0],top:[-0.7578,0.6524,0]},
 rifle:{main:{p:[0,0,0],axis:[0.4849,0.8746,0],up:[0.8746,-0.4849,0],r:0.017},off:{p:[0.229,0.2844,0],axis:[0.6524,0.7578,0],up:[-0.7578,0.6524,0],r:0.022},trigger:[0.0559,0.0389,0],length:1.469,weightCentre:[0.1229,0.1581,0],muzzle:[0.6544,0.8222,0],butt:[-0.1639,-0.3973,0],barrel:[0.6524,0.7578,0],top:[-0.7578,0.6524,0]},
 volley:{main:{p:[0,0,0],axis:[0.5168,0.8561,0],up:[0.8561,-0.5168,0],r:0.019},off:{p:[0.1457,0.1846,0],axis:[0.6524,0.7578,0],up:[-0.7578,0.6524,0],r:0.032},trigger:[0.0637,0.0296,0],length:0.905,weightCentre:[0.0593,0.1073,0],muzzle:[0.3162,0.447,0],butt:[-0.1573,-0.3238,0],barrel:[0.6524,0.7578,0],top:[-0.7578,0.6524,0]},
 harpoon:{main:{p:[0,0,0],axis:[0.4973,0.8676,0],up:[0.8676,-0.4973,0],r:0.018},off:{p:[0.1703,0.2162,0],axis:[0.6524,0.7578,0],up:[-0.7578,0.6524,0],r:0.028},trigger:[0.0584,0.0341,0],length:0.811,weightCentre:[0.08,0.1159,0],muzzle:[0.2522,0.3635,0],butt:[-0.1667,-0.3315,0],barrel:[0.6524,0.7578,0],top:[-0.7578,0.6524,0]},
 mortar:{main:{p:[0,0,0],axis:[0.4978,0.8673,0],up:[0.8673,-0.4978,0],r:0.019},off:{p:[0.1046,0.1277,0],axis:[0.6524,0.7578,0],up:[-0.7578,0.6524,0],r:0.032},trigger:[0.0573,0.0298,0],length:0.68,weightCentre:[0.044,0.0941,0],muzzle:[0.1696,0.2828,0],butt:[-0.1478,-0.3188,0],barrel:[0.6524,0.7578,0],top:[-0.7578,0.6524,0]},
 grenade:{main:{p:[0.012,0.012,0],axis:[0,1,0],up:[1,0,0],r:0.052},off:null,length:0.17,weightCentre:[0.012,0.012,0]},
 smoke:{main:{p:[0.014,0,0],axis:[0,1,0],up:[1,0,0],r:0.058},off:null,length:0.216,weightCentre:[0.014,0,0]},
 bottle:{main:{p:[0.012,0,0],axis:[0,1,0],up:[1,0,0],r:0.045},off:null,length:0.234,weightCentre:[0.012,0,0]},
 bait:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.014},off:null,length:0.332,weightCentre:[0.092,-0.13,0]},
 grapple:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.008},off:null,length:0.626,weightCentre:[0,0.15,0]},
 trident:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.021},off:{p:[0,-0.3,0],axis:[0,1,0],up:[1,0,0],r:0.018},length:2.395,weightCentre:[0,0.36,0]},
 jelly:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.021},off:{p:[0.0059,-0.26,0.0031],axis:[0,1,0],up:[1,0,0],r:0.018},length:1.581,weightCentre:[0,0.26,0]},
 conch:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.019},off:null,length:0.503,weightCentre:[0.11,0.13,0]},
 eye:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.021},off:null,length:0.643,weightCentre:[0,0.16,0]},
 lantern:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.013},off:null,length:0.457,weightCentre:[0.034,-0.245,0]},
 doll:{main:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:0.032},off:null,length:0.488,weightCentre:[0,0.08,0]}
};
/** ARM_GRIPS for a given build: hands stay put; length, weightCentre and muzzle follow the parts */
export function armGrips(id,cfg=null){const g=ARM_GRIPS[id];if(!g)return null;const D=geo(id,cfg),B=geo(id,null),e=D.muzzle||D.tip,b=B.muzzle||B.tip,d=new V3(...g.main.axis),dir=g.barrel?new V3(...g.barrel):d,k=e&&b?e.clone().sub(b).dot(dir):0,r=n=>Math.round(n*1e4)/1e4;return{...g,length:r(g.length+k),weightCentre:g.weightCentre.map((v,i)=>r(v+dir.getComponent(i)*k*.4)),...(g.muzzle?{muzzle:D.muzzle.toArray().map(r)}:{})}}
