// Animated, fully dressed characters. Skeleton uses identity bind rotations: every quaternion below is a delta from bind pose in model axes.
// +X rotation: down-pointing limbs swing BACK, toes point down. +Y: turn to the left (+X). +Z: left arm goes outwards.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import glb from '../c.glb';
import WALK from './walk.json';
import { G as TG, clamp, sat, lerp, smooth, damp, rng, noise2 } from './util.js';
import { V, mixS, normals, prim, Out, tube, curve as crv } from './human_mesh.js';
import { GUN_A, VN_GLSL, makeArm } from './arms.js';
import { bakeDetail, prepDetail, charMaterial, HO, EYE } from './human_tex.js';
import { handJoints } from './human_hand.js';
import { crouchStep, crouchGait, crouchSide, crouchBody, crouchBlow } from './human_crouch.js';import { NEWP, GAIT, LIE, DEATHS, GETUP, JUMP, VN, STAND, setKit, apply, evalT, poseVec, tumble } from './human_clips.js';
export { FINISHERS, finishersFor } from './human_fin.js';
import { playFinisher as playFin } from './human_fin.js';
import { warmWear, setWearKit, normOutfit, wearGeo, wearPal, wearKey, wearHas, wearPut, wearDrop, wearList } from './human_wear.js';
export { WEAR, SETS, SETINFO } from './human_wear.js';export { registerGear, registerSet, registerFace } from './gear_registry.js';
export { wearIcon, outfitPortrait } from './human_wear_icon.js';
import { attachHead } from './human_face.js';
export { LOOKS, DEFAULT_LOOK, normLook, randomLook, lookPortrait, lookThumb } from './human_face.js';
import { EXT, EPR, Cloak, pauldrons, hoodSway } from './human_wear_rig.js';
import { Loco, Inert, gaitAt } from './human_move.js';
import { twoOf, SWINGS, PARRY, REACT, CHAINS, styleOf, pubSwing, poseSwing, revNow, spinPose, GQ, edgeOf } from './human_swords.js';
export { CHAINS, styleOf } from './human_swords.js';
import { ACTS, POSED, actDef, startAct, stepAct, actApi } from './human_act.js';
export { ACTS } from './human_act.js';
import { handProps, crateHold } from './human_poses.js';
import { vaultRead } from './human_vault.js';import { setHolster, hangIt, hangStep, hangSet, swingQ, clearHilt, reachHilt, sheathLine, swingEv, strokeEv, drawStep, idleBits, holdsAway } from './human_hang.js';
import { idleBody, idleArms, idleTouch, twirlAt } from './human_idle.js';import { rigContract } from './rig_contract.js';import { edgeLive } from './human_edge.js';
import { weaveStart, weaveEnd, weaveStep, weaveMuzzle } from './human_weave.js';
export { WEAVE } from './human_weave.js';
import { glassSet, glassStep, glassK } from './human_glass.js';
import { DIG, placeShovel, shovelTip } from './human_dig.js';import { doStart, doEnd, doStep, doLow, wpnBack, wpnEase } from './human_do.js';
export { DOES } from './human_do.js';
export { DIG };export { fidget, FDUR, IDLE_LOOPS } from './human_idle.js';
import { cutHuman, restoreHuman } from './human_cut.js';
import { melt } from './human_melt.js';
import { loose, die, knock, toRag, toGround, standUp, downHook, flinch, flinchPose } from './human_death.js';
import { holdStep, holdArms, reload, clearArms, helmHands, bindLeft, regrip, palmOn, calmElbows, guardWeapon, setNear, loadHold, TWO } from './human_holds.js';
export { Pieces, LIMBS, cutFinishers } from './human_cut.js';
import { CD, RANKS, castPal, castMat, glowPal } from './human_cast.js';
import { kit } from './human_wear_kit.js';
import { npcAttach, npcGait, npcBody, npcArms } from './human_npc.js';
import { bones as boneSet, Shatter, CHUNKS, limbChunks } from './human_bones.js';
import { lookOf, dress, setShoulderProbe, cutlass, linstock, SLOT, NCH, SK_TOP, NLOOK, isFem, hasBeard, isCoat } from './human_dress.js';
const PI=Math.PI,TAU=PI*2,V3=THREE.Vector3,Q4=THREE.Quaternion;
// ---------------------------------------------------------------- rig
const arm=s=>['shoulder','upper_arm','forearm','hand'].map(n=>n+s),leg=s=>['thigh','shin','foot','toe'].map(n=>n+s);
const FN=['iA','iB','iC','fA','fB','fC','rA','rB','rC','pA','pB','pC','th','tB'];
const BN=['hips','spine','chest','neck','head',...arm('L'),...arm('R'),...leg('L'),...leg('R'),'tail0','tail1','scab',...FN.map(n=>n+'L'),...FN.map(n=>n+'R'),'jaw','eyL','eyR','liL','liR','se0','se1','fe0','fe1','pen','pch',...[...Array(NCH).keys()].map(i=>'ska'+i),...[...Array(NCH).keys()].map(i=>'skb'+i),'twaL','twbL','twfL','twaR','twbR','twfR'];
const PR={spine:'hips',chest:'spine',neck:'chest',head:'neck',tail0:'head',tail1:'tail0',scab:'hips',jaw:'head',eyL:'head',eyR:'head',liL:'head',liR:'head',se0:'skb5',se1:'skb5',fe0:'head',fe1:'fe0',pen:'chest',pch:'hips'};
for(const s of['L','R']){Object.assign(PR,{['shoulder'+s]:'chest',['upper_arm'+s]:'shoulder'+s,['forearm'+s]:'upper_arm'+s,['hand'+s]:'forearm'+s,['fA'+s]:'hand'+s,['fB'+s]:'fA'+s,['fC'+s]:'fB'+s,['rA'+s]:'hand'+s,['rB'+s]:'rA'+s,['rC'+s]:'rB'+s,['pA'+s]:'hand'+s,['pB'+s]:'pA'+s,['pC'+s]:'pB'+s,['iA'+s]:'hand'+s,['iB'+s]:'iA'+s,['iC'+s]:'iB'+s,['th'+s]:'hand'+s,['tB'+s]:'th'+s,['thigh'+s]:'hips',['shin'+s]:'thigh'+s,['foot'+s]:'shin'+s,['toe'+s]:'foot'+s})}
for(let i=0;i<NCH;i++){PR['ska'+i]='hips';PR['skb'+i]='ska'+i}for(const s of['L','R']){PR['twa'+s]=PR['twb'+s]='upper_arm'+s;PR['twf'+s]='forearm'+s}
const BI={};[...BN,...EXT].forEach((n,i)=>BI[n]=i);const PAR=BN.map(n=>PR[n]===undefined?-1:BI[PR[n]]),NB=BN.length,NP=BI.tail0; // first NP bones are posed
const I={hips:0,spine:1,chest:2,neck:3,head:4,L:{sh:BI.shoulderL,u:BI.upper_armL,f:BI.forearmL,h:BI.handL,th:BI.thighL,s:BI.shinL,ft:BI.footL,to:BI.toeL,x:1},R:{sh:BI.shoulderR,u:BI.upper_armR,f:BI.forearmR,h:BI.handR,th:BI.thighR,s:BI.shinR,ft:BI.footR,to:BI.toeR,x:-1}};
// scabbard frame (model space): Y along the blade, X towards the edge
const SC_O=new V3(.243,.990,.150),SC_Y=new V3(.13,-.60,-.66).normalize(),SC_X=new V3(0,-.74,.67);SC_X.addScaledVector(SC_Y,-SC_X.dot(SC_Y)).normalize();const SC_Z=new V3().crossVectors(SC_X,SC_Y),SC_M=new THREE.Matrix4().makeBasis(SC_X,SC_Y,SC_Z).setPosition(SC_O);
let A=null,MATS=null,DET=null,CUT=null,LIN=null,WLK=null;const GEO=new Map(),BP=[],NOCUT=new THREE.BufferGeometry();
const ax=new V3(),ay=new V3(),az=new V3(),mB=new THREE.Matrix4();
const basisQ=(out,x,y)=>{ // y kept, x orthogonalised
  ay.copy(y).normalize();ax.copy(x).addScaledVector(ay,-x.dot(ay)).normalize();az.crossVectors(ax,ay);mB.makeBasis(ax,ay,az);return out.setFromRotationMatrix(mB)};
const TWX=[]; // which way the arms point at rest
const REST={}; // rest frames of the limb segments
const GRIP={};
// ---------------------------------------------------------------- loading
export { prepDetail };
/** ready(): called when the skeleton is there and before anybody is sewn on this thread */
export async function loadHumans(renderer,ready){
  if(A)return;
  const g=await new Promise((ok,no)=>new GLTFLoader().parse(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'',ok,no)),sc=g.scene;sc.updateMatrixWorld(true);
  const S=1.8/6.1856,src=sc.getObjectByName('body'),sk=src.skeleton,ge=src.geometry,bp={},w=new V3();
  const g2=n=>{const o=sc.getObjectByName(n);o.getWorldPosition(w).multiplyScalar(S);return w.toArray()};
  for(let i=0;i<NP;i++){const n=BN[i],s=n.slice(-1);bp[n]=g2(n)}
  for(const s of['L','R'])Object.assign(bp,handJoints(bp['hand'+s],s));
  bp.tail0=[0,HO[1]-.055,HO[2]-.108];bp.tail1=[0,1.475,-.080];bp.jaw=[0,HO[1]-.014,HO[2]-.002];for(const[s,k]of[['L',1],['R',-1]])bp['ey'+s]=bp['li'+s]=[EYE[0]*k,HO[1]+EYE[1],HO[2]+EYE[2]];bp.se0=[-.235,.80,-.045];bp.se1=[-.215,.80,-.085];bp.fe0=[.122,HO[1]+.175,HO[2]-.035];bp.fe1=[.105,HO[1]+.185,HO[2]-.125];bp.pen=[0,1.30,.21];bp.pch=[.17,1.0,-.09];bp.scab=[SC_O.x-.03,SC_O.y,SC_O.z-.06];
  for(let i=0;i<NCH;i++){const a=(i+.5)/NCH*TAU;bp['ska'+i]=[Math.sin(a)*.17,SK_TOP-.01,.045+Math.cos(a)*.15];bp['skb'+i]=[Math.sin(a)*.215,.74,.045+Math.cos(a)*.195]}
  for(const s of['L','R']){bp['twa'+s]=bp['twb'+s]=bp['upper_arm'+s];bp['twf'+s]=bp['forearm'+s]}
  // map GLB bones on the reduced rig
  const map=sk.bones.map(b=>{for(let o=b;o;o=o.parent){const n=o.name,s=n.slice(-1);if(/^f_.*01/.test(n))return BI['hand'+s];if(/^f_.*0[23]/.test(n))return BI['hand'+s];if(/^thumb/.test(n))return BI['hand'+s];if(BI[n]!==undefined)return BI[n]}return 0});
  // weld
  const P=ge.attributes.position,JI=ge.attributes.skinIndex,WT=ge.attributes.skinWeight,ix=ge.index,key=new Map(),rm=[],B={p:[],s:[],n:[],f:[]};
  for(let i=0;i<P.count;i++){w.fromBufferAttribute(P,i).applyMatrix4(src.matrixWorld).multiplyScalar(S);const k=Math.round(w.x*4e3)+','+Math.round(w.y*4e3)+','+Math.round(w.z*4e3);let v=key.get(k);
    if(v===undefined){v=B.p.length;key.set(k,v);B.p.push(w.toArray());const m={};let W=0;for(let c=0;c<4;c++){const q=WT.getComponent(i,c);if(q>0){const b=map[JI.getComponent(i,c)];m[b]=(m[b]||0)+q;W+=q}}const s=[];for(const b in m)s.push(+b,m[b]/W);B.s.push(s)}rm.push(v)}
  for(let i=0;i<ix.count;i+=3){const a=rm[ix.getX(i)],b=rm[ix.getX(i+1)],c=rm[ix.getX(i+2)];if(a!==b&&b!==c&&a!==c)B.f.push(a,b,c)}normals(B);
  let er=.0135;sc.traverse(o=>{if(o.isMesh&&/Sphere/.test(o.name)){o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);er=(bb.max.y-bb.min.y)*S/2;const c=bb.getCenter(new V3()).multiplyScalar(S);if(c.x>0)A={ey:c.toArray()}}});
  const scab=[];for(let i=0;i<=7;i++){const v=i/7*1.05,q=new V3(-.045*v*v*1.5+.012*v,.055+v*.67,0).applyMatrix4(SC_M);scab.push(q.toArray())}
  const ar=s=>arm(s).slice(1).map(n=>BI[n]);
  A={body:B,bi:BI,bp,eyes:{c:[EYE[0],HO[1]+EYE[1],HO[2]+EYE[2]],r:.0122},armSet:{L:ar('L'),R:ar('R')},legSet:{L:leg('L').map(n=>BI[n]),R:leg('R').map(n=>BI[n])},handSet:['hand'].flatMap(n=>[BI[n+'L'],BI[n+'R']]),scab,scabN:SC_Z.toArray()};
  const top=(x,z)=>{let m=-1;for(let i=0;i<B.f.length;i+=3){const a=B.p[B.f[i]],b=B.p[B.f[i+1]],c=B.p[B.f[i+2]];if(a[1]<1.3||a[1]>1.55)continue;const D=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(D)<1e-10)continue;const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/D,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/D;if(u<0||v<0||u+v>1)continue;m=Math.max(m,u*a[1]+v*b[1]+(1-u-v)*c[1])}return m<0?m:m+.030};
  setShoulderProbe(top,(x,y,z)=>{let d=9,k=0;B.p.forEach((p,i)=>{const e=(p[0]-x)**2+(p[1]-y)**2+(p[2]-z)**2;if(e<d){d=e;k=i}});return B.s[k]});
  for(let i=0;i<NB;i++)BP.push(new V3(...bp[BN[i]]));
  const X1=new V3(1,0,0);
  for(const s of['L','R']){const k=I[s],r=REST[s]={};const seg=(n,a,b)=>{const d=BP[b].clone().sub(BP[a]);r[n]={v:d,l:d.length(),qi:basisQ(new Q4(),X1,d).invert()}};seg('u',k.u,k.f);seg('f',k.f,k.h);seg('th',k.th,k.s);seg('s',k.s,k.ft);
    const f0=new V3(0,-.96,.27),b0=new V3(0,.27,.96);GRIP[s]={p:new V3(BP[k.h].x*.945,.836,.122).sub(BP[k.h]),qi:basisQ(new Q4(),f0,b0).invert(),f0,b0}}
  for(const s of['L','R'])UPD[s].copy(REST[s].u.v).normalize();
  GRIP.M=new THREE.Matrix4().makeBasis(GRIP.R.f0,GRIP.R.b0,new V3().crossVectors(GRIP.R.f0,GRIP.R.b0)).setPosition(GRIP.R.p);
  bakeDetail(renderer);prepWalk();setWearKit({A,BI,BN,lodI,look:lookOf,twistW});for(const s of['L','R']){const k=I[s];TWX[s==='L'?0:1]=[BP[k.f].clone().sub(BP[k.u]).normalize(),BP[k.h].clone().sub(BP[k.f]).normalize()]}
  CUT=rigid(cutlass());LIN=rigid(linstock());
  setKit({I,E,W,X,BP,fk,legIK,legQ,armIK,fist,basisQ,EP,GRIP,BLOCK,NP,BI,scratch:new Pose()});
  if(globalThis.__btForge)return;await ready?.();geo('captain',0);warmWear();warmCut();
}
// ---- bodies as plain arrays: another thread sews them (forge.js), this one only hangs them up
const packed=g=>{const A=[],ix=new Map(),L=g.L.map(h=>{const a={};for(const k in h.attributes){const b=h.attributes[k];let i=ix.get(b);if(i===undefined){ix.set(b,i=A.length);A.push([b.array,b.itemSize,b.normalized])}a[k]=i}return[a,h.index.array]});const o={A,L,bp:g.bp.map(p=>[p.x,p.y,p.z])};for(const k of['names','ck','wear','coat','back','thick','tris','flare','hood'])if(g[k]!==undefined)o[k]=g[k];return o};
const unpacked=o=>{const A=o.A.map(a=>new THREE.BufferAttribute(a[0],a[1],a[2])),sp=new THREE.Sphere(new V3(0,.9,0),1.7),g={L:o.L.map(([a,I])=>{const h=new THREE.BufferGeometry();for(const k in a)h.setAttribute(k,A[a[k]]);h.setIndex(new THREE.BufferAttribute(I,1));h.boundingSphere=sp;return h}),bp:o.bp.map(p=>new V3(...p))};for(const k of['names','ck','wear','coat','back','thick','tris','flare','hood'])if(o[k]!==undefined)g[k]=o[k];g.g=g.L[0];g.inv=g.bp.map(p=>new THREE.Matrix4().makeTranslation(-p.x,-p.y,-p.z));return g};
/** what makeHuman(o) will need: [kind,args,key]. 'g' a body in its own clothes, 'w' an outfit */
export function lookParts(o){const role=NVAR[o.role]?o.role:'crew',r=rng(((o.seed??1)>>>0)*2654435761+7),D=CD[role];let v=o.variant??Math.floor(r()*NVAR[role]);if(role==='guard')v=clamp((o.gear||1)-1,0,2)+(v>2?3:0);const L=[],w=(of,armed,cap)=>{const a=[role,v,normOutfit(of),armed,cap];L.push(['w',a,wearKey(...a)])},c=D?'crew':role,cv=D?0:v;L.push(['g',[c,cv],c+cv]);if(D)w({...D.outfit,tints:D.tints},false,31000);if(o.outfit)w(o.outfit,!D&&(['captain','navy','pirate','crew','drowned','guard','officer'].includes(role)||!!RANKS[role]),D?31000:0);return L}
/** every body a stranger can have */
export const lookAll=()=>['pirate','navy','marine','drowned','skeleton','crew','guard','townsman','townswoman','merchant','burned','cultist','officer'].flatMap(role=>Array.from({length:NVAR[role]||0},(_,variant)=>({role,variant,gear:role==='guard'?1:0})));
export const lookHas=(k,key)=>k==='w'?wearHas(key):GEO.has(key);
export const lookMake=(k,a)=>{const g=k==='w'?wearGeo(...a):geo(...a),o=packed(g);if(k==='w')wearDrop(g.key);else GEO.delete(a[0]+a[1]);return o};
/** made right here, and kept */
export const lookBuild=(k,a)=>{k==='w'?wearGeo(...a):geo(...a)};
/** every body and every set of clothes there is right now, as [kind,arguments,key]: what the next start can ask for before anything else */
export const lookList=()=>[...GEO.keys()].map(k=>{const m=/^([a-z_]+?)(-?\d+)$/i.exec(k);return m&&['g',[m[1],+m[2]],k]}).filter(Boolean).concat(wearList());
export const lookPut=(k,a,o)=>{if(k==='w')wearPut(wearKey(...a),unpacked(o),!!a[4]);else if(!GEO.has(a[0]+a[1]))GEO.set(a[0]+a[1],unpacked(o))};
/** translucent rim-lit phantom, shared per colour; works for the skinned body and rigid weapons */
const GHOST=new Map();
function ghostMat(c){const k=new THREE.Color(c).getHex();let m=GHOST.get(k);if(m)return m;m=new THREE.ShaderMaterial({transparent:true,depthWrite:true,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uTime:TG.uTime,uC:{value:new THREE.Color(c)}},
  vertexShader:`#include <common>
#include <skinning_pars_vertex>
varying vec3 vN,vV,vB;void main(){vB=position;
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 m=modelViewMatrix*vec4(transformed,1.);vN=normalMatrix*objectNormal;vV=-m.xyz;gl_Position=projectionMatrix*m;}`,
  fragmentShader:`#include <common>
uniform vec3 uC;uniform float uTime;varying vec3 vN,vV,vB;${VN_GLSL}
void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));f=clamp(f,0.,1.);float n=af(vB*vec3(9.,5.,9.)-vec3(0.,uTime*.9,0.));float b=smoothstep(-.05,.55,vB.y+(n-.5)*.5);float rim=pow(f,2.2);
 vec3 c=uC*(.10+.30*n*n+1.9*rim+.55*smoothstep(.56,.72,n))+vec3(.8)*pow(f,6.)*uC;float a=(.30+.45*rim)*b;gl_FragColor=vec4(c*b,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});GHOST.set(k,m);return m}
/** barnacles and hanging weed for the drowned */
function growth(o,v){const r=rng(v*31+9),B=A.body,ok=[];B.p.forEach((p,i)=>{if((p[1]>1.0||(p[1]<.45&&p[1]>.12))&&Math.abs(p[0])<.42)ok.push(i)});const m=new THREE.Matrix4(),q=new Q4(),Y=new V3(0,1,0),n=new V3();
  for(let i=0;i<54;i++){const k=ok[r()*ok.length|0],p=B.p[k],N=B.n[k],s=.007+r()*r()*.014,d=.020+(p[1]>1.5?-.006:.006);n.set(...N);q.setFromUnitVectors(Y,n);m.compose(new V3(p[0]+N[0]*d,p[1]+N[1]*d,p[2]+N[2]*d),q,new V3(s,s,s));const g=new THREE.LatheGeometry([[1.1,-.6],[.85,.35],[.5,.8],[.5,.8],[.3,.75],[0,.3]].map(a=>new THREE.Vector2(a[0]+1e-4,a[1])),7);o.emit(prim(g,B.s[k],m),{slot:SLOT.white,lay:0,ro:.9,sh:r()<.3?[.42,.40,.34]:[.72,.68,.55]})}
  for(let i=0;i<30;i++){const k=ok[r()*ok.length|0],p=B.p[k],N=B.n[k];if(p[1]<1.0)continue;const L=.10+r()*.24,w=.007+r()*.009,a=Math.atan2(N[0],N[2]),g=new THREE.PlaneGeometry(1,1,1,7),P=g.attributes.position,ph=r()*6;for(let j=0;j<P.count;j++){const t=.5-P.getY(j),x=P.getX(j)*w*2*(1-t*.75)+.012*Math.sin(t*7+ph),z=.030+.020*Math.sin(t*2.2)+.006*Math.sin(t*13+ph);P.setXYZ(j,p[0]+Math.cos(a)*x+Math.sin(a)*z,p[1]+.02-t*L,p[2]-Math.sin(a)*x+Math.cos(a)*z)}g.computeVertexNormals();o.emit(prim(g,B.s[k]),{slot:SLOT.white,lay:3,ro:.5,sh:r()<.5?[.07,.17,.05]:[.16,.19,.05]})}}
/** An arm turned about its own length wrings the skin at the shoulder and the wrist like a wet cloth. The turn is spread along the limb instead: twa has none of it (shoulder), twb half,
 *  the upper arm bone itself all of it (elbow); twf takes half of the hand's turn. This hands the weights of the arm bones on to them by the place along the bone. Body, sleeves, plates, everything */
function twistW(o){if(o.tw)return;o.tw=1;const{P,J,W:w}=o,n=P.length/3;for(let q=0;q<2;q++){const k=q?I.R:I.L,s=q?'R':'L',A=BP[k.u],B=BP[k.f],C=BP[k.h],T=[BI['twa'+s],BI['twb'+s],BI['twf'+s]],dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z,l=dx*dx+dy*dy+dz*dz,ex=C.x-B.x,ey=C.y-B.y,ez=C.z-B.z,m=ex*ex+ey*ey+ez*ez;
    const give=(i,a,b,f)=>{/* f of slot a goes to bone b */if(f<=.004)return;const v=w[a]*f;if(f>=.996){J[a]=b;return}for(let c=0;c<4;c++)if(w[i+c]>0&&J[i+c]===b){w[i+c]+=v;w[a]-=v;return}let e=-1;for(let c=0;c<4;c++)if(!(w[i+c]>0))e=i+c;if(e<0){let mn=.06;for(let c=0;c<4;c++)if(i+c!==a&&w[i+c]<mn){mn=w[i+c];e=i+c}if(e>=0)w[a]+=w[e]}if(e>=0){J[e]=b;w[e]=w[a]*f;w[a]-=w[e]}else if(f>.5)J[a]=b};
    for(let v=0;v<n;v++){const i=v*4,x=P[v*3],y=P[v*3+1],z=P[v*3+2];for(let c=0;c<4;c++){const a=i+c,b=J[a];if(!(w[a]>0))continue;if(b===k.u){const t=((x-A.x)*dx+(y-A.y)*dy+(z-A.z)*dz)/l;if(t<.46){J[a]=T[1];give(i,a,T[0],1-smooth(.02,.46,t))}else give(i,a,T[1],1-smooth(.46,.88,t));break}}
      for(let c=0;c<4;c++){const a=i+c;if(w[a]>0&&J[a]===k.f){give(i,a,T[2],smooth(.35,.90,((x-B.x)*ex+(y-B.y)*ey+(z-B.z)*ez)/m));break}}}}}
function toGeo(o,skin){if(skin)twistW(o);{const P=o.P,N=o.N,I=o.I;for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
    if((uy*vz-uz*vy)*(N[a]+N[b]+N[c])+(uz*vx-ux*vz)*(N[a+1]+N[b+1]+N[c+1])+(ux*vy-uy*vx)*(N[a+2]+N[b+2]+N[c+2])<0){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t}}}const g=new THREE.BufferGeometry(),f=(n,T,a,k,N,m=1)=>{const v=new T(a.length);for(let i=0;i<a.length;i++)v[i]=N?Math.max(T===Int8Array||T===Int16Array?-N:0,Math.min(N,Math.round(a[i]*m))):a[i];return g.setAttribute(n,new THREE.BufferAttribute(v,k,!!N&&n!=='aM'))};
  const n4=new Float32Array(o.P.length/3*4),c4=n4.slice(),k4=n4.length/4;for(let i=0;i<k4;i++)for(let j=0;j<3;j++){n4[i*4+j]=o.N[i*3+j];c4[i*4+j]=o.C[i*3+j]*.5}
  f('position',Float32Array,o.P,3);f('normal',Int16Array,n4,4,32767,32767);f('color',Uint8Array,c4,4,255,255);f('uv',Float32Array,o.U,2);{const M=o.M.slice();for(let i=0;i<M.length;i+=4){M[i+2]*=200;M[i+3]*=200}f('aM',Uint8Array,M,4,255)}f('aX',Int8Array,o.X,4,127,127);if(skin){f('skinIndex',Uint8Array,o.J,4);f('skinWeight',Uint16Array,o.W,4,65535,65535)}g.setIndex(o.P.length/3>65535?new THREE.BufferAttribute(new Uint32Array(o.I),1):new THREE.BufferAttribute(new Uint16Array(o.I),1));g.boundingSphere=new THREE.Sphere(new V3(0,.9,0),1.7);return g}
const rigid=o=>{const g=toGeo(o,false);g.boundingSphere=null;g.computeBoundingSphere();return g};
/** vertex-clustered level of detail: same buffers, smaller index */
function lodI(o,cell,role0,cl=0){const n=o.P.length/3,rep=new Uint32Array(n),m=new Map();for(let i=0;i<n;i++){if(cl){const a=o.M[i*4];if(!(a===1||a===2||a===18||a===19)){rep[i]=i;continue}}else if(o.M[i*4]===12&&cell<.05||cell<.02&&(o.M[i*4+1]===0||o.M[i*4]===4||o.P[i*3+1]>1.55&&role0==='captain')){rep[i]=i;continue}const x=o.N[i*3],y=o.N[i*3+1],z=o.N[i*3+2],ax=Math.abs(x)>Math.abs(y)?(Math.abs(x)>Math.abs(z)?(x>0?0:1):(z>0?4:5)):(Math.abs(y)>Math.abs(z)?(y>0?2:3):(z>0?4:5));
    const Y=o.P[i*3+1],sl=o.M[i*4+1],fc=Y>1.52&&(sl<13&&o.X[i*4+2]===0||sl>15&&sl<24&&cell>.03)||(Math.abs(o.P[i*3])>.23&&Y<.93&&Y>.70&&o.M[i*4+1]===0),nf=fc&&sl===0&&o.M[i*4]===0&&Y>1.525&&Y<1.72&&o.P[i*3+2]>.135&&Math.abs(o.P[i*3])<.075,c_=nf?cell*(cell>.04?.26:.155):fc?cell*(cell>.04?.42:.30):cell,k=((Math.round(o.P[i*3]/c_)+300)*1024+Math.round(Y/c_)+20)*1024+Math.round(o.P[i*3+2]/c_)+300,q=k*1024+o.M[i*4+1]*8+(cell>.04?0:ax);let r=m.get(q);if(r===undefined)m.set(q,r=i);rep[i]=r}
  const I=[],seen=new Set();for(let i=0;i<o.I.length;i+=3){const a=rep[o.I[i]],b=rep[o.I[i+1]],c=rep[o.I[i+2]];if(a===b||b===c||a===c)continue;const s=Math.min(a,b,c),l=Math.max(a,b,c),k=(s*65536+(a+b+c-s-l))*65536+l;if(seen.has(k))continue;seen.add(k);I.push(a,b,c)}
  return I}
function lod(g,o,cell,role0){const n=o.P.length/3,I=lodI(o,cell,role0);const h=new THREE.BufferGeometry();for(const k in g.attributes)h.setAttribute(k,g.attributes[k]);h.setIndex(n>65535?new THREE.BufferAttribute(new Uint32Array(I),1):new THREE.BufferAttribute(new Uint16Array(I),1));h.boundingSphere=g.boundingSphere;return h}
/** hang a tool in a hand: +Y out of the thumb side, +X where the knuckles point. side 'L'|'R' */
const GML=()=>GRIP.ML||(GRIP.ML=new THREE.Matrix4().makeBasis(GRIP.L.f0,GRIP.L.b0,new V3().crossVectors(GRIP.L.f0,GRIP.L.b0)).setPosition(GRIP.L.p));
const NVAR={...NLOOK,drowned:3};for(const k in RANKS)NVAR[k]=RANKS[k].n;
const BUILD=(role,v)=>{const X=RANKS[role];if(!X)return null;return X.bones?q=>boneSet(A,v,q):()=>dress(A,role,v,{only:new Set(X.parts),hi:false,wear:cx=>X.x(kit(cx,{id:role+'__',slot:'head'},{thick:.024}),v)})};
function geo(role,v){const k=role+v;let g=GEO.get(k);if(!g){const bp={...A.bp};if(role==='townswoman')for(let i=0;i<NCH;i++){const a=(i+.5)/NCH*TAU;bp['skb'+i]=[Math.sin(a)*.29,.52,.045+Math.cos(a)*.27]}
    const X=BUILD(role,v);if(X&&RANKS[role].bones){const L=[1,.6,.34].map(q=>toGeo(X(q),true));g={g:L[0],L,bp:BN.map(n=>new V3(...bp[n]))};g.inv=g.bp.map(p=>new THREE.Matrix4().makeTranslation(-p.x,-p.y,-p.z));GEO.set(k,g);return g}
    const o=X?X():dress({...A,bp},role==='drowned'?'pirate':role,v);if(role==='drowned')growth(o,v);const g0=toGeo(o,true);g={g:g0,L:[lod(g0,o,role==='captain'?.0092:.0128,role),lod(g0,o,.034),lod(g0,o,.052)],bp:BN.map(n=>new V3(...bp[n]))};g.inv=g.bp.map(p=>new THREE.Matrix4().makeTranslation(-p.x,-p.y,-p.z));GEO.set(k,g)}return g}
const _fM=new THREE.Matrix4(),_fV=new V3(),_fW=new V3(),_fQ=new THREE.Quaternion();
/** far away or behind his back people move at a lower rate; the time they missed is handed over whole. -1: not this time.
 *  Never the player, a fight, a fall, a boss or anyone within a few steps */
let SEEN=0,CX=0,CY=0,CZ=0;/** once per picture, before it is drawn */export const seenTick=c=>{SEEN++;const p=c.position;CX=p.x;CY=p.y;CZ=p.z};
/** steps of the world between two pictures: nobody needs to move his limbs for those, except the player */let SUB=false;export const subStep=v=>{SUB=v};
function rest(h,dt,s){if(SUB&&h.role!=='captain'&&dt>0){h._w=(h._w||0)+dt;return-1}if(SEEN){const e=h.mesh.matrixWorld.elements,x=e[12]-CX,y=e[13]-CY,z=e[14]-CZ;h.dist=Math.sqrt(x*x+y*y+z*z)}const d=h.dist;if(dt<=0||h.role==='captain'||h.cast&&h.sz>1.05||h.sw||h.ac||h.atk>=0||h.dead>0||h.drv||h.sta||h.jt>=0&&h.jt<.4||h.ht<.6||h.still0||s.swim){const w=h._w||0;h._w=0;return dt+Math.min(w,.07)}
  const seen=SEEN-(h._sn||0)<4,every=seen?d<16?0:d<32?1/66:d<55?1/33:1/18:d<7?0:1/22,w=(h._w||0)+dt;if(w<every-.0015){h._w=w;return-1}h._w=0;return Math.min(w,.1)}
// ---------------------------------------------------------------- poses
class Pose{constructor(){this.q=Array.from({length:NP},()=>new Q4());this.h=new V3();this.c=new Float32Array(8)}
  id(){for(const q of this.q)q.identity();this.h.set(0,0,0);this.c.fill(0);return this}
  copy(o){for(let i=0;i<NP;i++)this.q[i].copy(o.q[i]);this.h.copy(o.h);this.c.set(o.c);return this}
  mix(o,w){if(w<=0)return this;if(w>=1)return this.copy(o);for(let i=0;i<NP;i++)this.q[i].slerp(o.q[i],w);this.h.lerp(o.h,w);for(let i=0;i<8;i++)this.c[i]+=(o.c[i]-this.c[i])*w;return this}}
const _e=new THREE.Euler(),_q=new Q4(),_q2=new Q4(),_q3=new Q4(),_a=new V3(),_b=new V3(),_c=new V3(),_d=new V3(),_t=new V3(),_p=new V3();
const E=(P,b,x,y,z,o='YXZ')=>P.q[b].setFromEuler(_e.set(x,y,z,o)),EM=(P,b,x,y,z)=>P.q[b].multiply(_q.setFromEuler(_e.set(x,y,z,'YXZ'))),EP=(P,b,x,y,z)=>P.q[b].premultiply(_q.setFromEuler(_e.set(x,y,z,'YXZ')));
const W=Array.from({length:NB},()=>new Q4()),X=Array.from({length:NB},()=>new V3()); // world (group space) FK scratch
function fk(P,from=0,to=NP){for(let i=from;i<to;i++){const p=PAR[i];if(p<0){W[i].copy(P.q[i]);X[i].copy(BP[i]).add(P.h)}else{W[i].multiplyQuaternions(W[p],P.q[i]);X[i].copy(BP[i]).sub(BP[p]).applyQuaternion(W[p]).add(X[p])}}}
const fk1=(P,i)=>fk(P,i,i+1);
/** analytic two-bone solve; upper/lower = REST segs; writes world quats qU,qL. pole = where the joint points. sg=+1 arm, -1 leg */
const qU=new Q4(),qL=new Q4();
function two(H,T,pole,a,b,sg){_a.copy(T).sub(H);let d=_a.length();const mx=(a.l+b.l)*(sg<0?.96:.9985)/* a leg is never quite straight */;d=clamp(d,Math.abs(a.l-b.l)+.02,mx);_a.normalize();_b.copy(pole).addScaledVector(_a,-pole.dot(_a)).normalize();
  const ca=clamp((a.l*a.l+d*d-b.l*b.l)/(2*a.l*d),-1,1),sa=Math.sqrt(1-ca*ca);_c.crossVectors(_a,_b).multiplyScalar(sg);
  _d.copy(_a).multiplyScalar(ca).addScaledVector(_b,sa);basisQ(qU,_c,_d).multiply(a.qi);_t.copy(_a).multiplyScalar(d).addScaledVector(_d,-a.l);basisQ(qL,_c,_t).multiply(b.qi)}
/** plant ankle at T with foot pitch/yaw */
const _pole=new V3();
function legIK(P,s,T,pitch,yaw,toe=0,w=1,out=.22){const k=I[s],r=REST[s];X[k.th].copy(BP[k.th]).sub(BP[0]).applyQuaternion(W[0]).add(X[0]);_pole.set(k.x*out+Math.sin(yaw)*.8,0,1);two(X[k.th],T,_pole,r.th,r.s,-1);
  _q2.copy(W[0]).invert().multiply(qU);w<1?P.q[k.th].slerp(_q2,w):P.q[k.th].copy(_q2);_q2.copy(qU).invert().multiply(qL);w<1?P.q[k.s].slerp(_q2,w):P.q[k.s].copy(_q2);
  _q2.copy(qL).invert().multiply(_q.setFromEuler(_e.set(pitch,yaw,0,'YXZ')));w<1?P.q[k.ft].slerp(_q2,w):P.q[k.ft].copy(_q2);if(toe!==null){_q2.setFromEuler(_e.set(toe,0,0));w<1?P.q[k.to].slerp(_q2,w):P.q[k.to].copy(_q2)}}
/** the same onto a ready made ankle: place, turn of the foot, hinge of the knee */
function legQ(P,k,s,T,Q,pl){const r=REST[s];X[k.th].copy(BP[k.th]).sub(BP[0]).applyQuaternion(W[0]).add(X[0]);_pole.crossVectors(_t.copy(T).sub(X[k.th]),pl).normalize();two(X[k.th],T,_pole,r.th,r.s,-1);P.q[k.th].copy(W[0]).conjugate().multiply(qU);P.q[k.s].copy(qU).conjugate().multiply(qL);P.q[k.ft].copy(qL).conjugate().multiply(Q)}
/** hand grip at T. hq (world hand quat) optional. needs fk of torso */
const _w=new V3(),_hq=new Q4();
function armIK(P,s,T,pole,hq,w,curl=0){if(w<=0)return;const k=I[s],r=REST[s],g=GRIP[s];fk1(P,k.sh);fk1(P,k.u);const S=X[k.u];
  for(let it=0;it<(hq?1:2);it++){if(hq)_w.copy(g.p).applyQuaternion(hq);else if(!it)_w.copy(T).sub(S).normalize().multiplyScalar(.075);else _w.copy(g.p).applyQuaternion(qL);_w.negate().add(T);two(S,_w,pole,r.u,r.f,1)}
  _q2.copy(W[k.sh]).invert().multiply(qU);P.q[k.u].slerp(_q2,w);_q2.copy(qU).invert().multiply(qL);P.q[k.f].slerp(_q2,w);
  if(hq){_q2.copy(qL).invert().multiply(hq)}else _q2.identity();P.q[k.h].slerp(_q2,w);fist(P,s,curl,w)}
/** pose scalars: c[0,1] grip L/R, c[2,3] index held straight L/R, c[4] jaw, c[5] eyes shut, c[6,7] gaze */
function fist(P,s,c,w=1){const i=s==='L'?0:1;P.c[i]+=(c-P.c[i])*w;P.c[i+2]*=1-w}
const bladeQ=(out,edge,dir)=>basisQ(out,edge,dir).multiply(GRIP.R.qi);
// ---- the user's walk clip
const SOLE=[[0,-.102,-.062],[.01,-.098,.10],[.03,-.092,.185]];
function lowest(s){const k=I[s];let m=9;for(let i=0;i<3;i++){const b=i<2?k.ft:k.to;_t.set(k.x*SOLE[i][0],SOLE[i][1],SOLE[i][2]);if(i==2)_t.set(k.x*.012,-.026,.075);else if(i==1)_t.set(BP[k.to].x-BP[k.ft].x,-.102,BP[k.to].z-BP[k.ft].z);_t.applyQuaternion(W[b]).add(X[b]);m=Math.min(m,_t.y)}return m}
function prepWalk(){const n=WALK.n,m=WALK.bones.map(b=>BI[b]),nb=m.length;WLK={n,m,nb,q:WALK.q,h:new Float32Array(n*3),L:0};const P=new Pose(),az=[[],[]],lo=[[],[]];
  for(let i=0;i<n;i++){P.id();raw(P,i);fk(P);const a=lowest('L'),b=lowest('R');WLK.h[i*3]=WALK.hips[i*3];WLK.h[i*3+1]=-Math.min(a,b);WLK.h[i*3+2]=WALK.hips[i*3+2];az[0].push(X[I.L.ft].z+WLK.h[i*3+2]);az[1].push(X[I.R.ft].z+WLK.h[i*3+2]);lo[0].push(a-Math.min(a,b));lo[1].push(b-Math.min(a,b))}
  // smooth the hip bob a touch, never letting a sole go under the floor
  const y=[...Array(n).keys()].map(i=>WLK.h[i*3+1]);for(let i=0;i<n;i++)WLK.h[i*3+1]=Math.max(y[i],(y[i]*2+y[(i+1)%n]+y[(i+n-1)%n])/4);
  // stride length from the planted foot
  let sum=0,c=0;for(let f=0;f<2;f++)for(let i=0;i<n;i++){const j=(i+1)%n,v=az[f][i]-az[f][j];if(lo[f][i]<.006&&lo[f][j]<.006&&v>0){sum+=v;c++}}WLK.L=sum/c*n;WLK.dbg={az,lo}}
function raw(P,i){for(let b=0;b<WLK.nb;b++){const o=(i*WLK.nb+b)*4,q=WLK.q;P.q[WLK.m[b]].set(q[o],q[o+1],q[o+2],q[o+3])}}
const _r=new Q4();
function walkPose(P,ph,open){const f=((ph%1)+1)%1*WLK.n,i=Math.floor(f)%WLK.n,j=(i+1)%WLK.n,t=f-Math.floor(f);P.id();raw(P,i);for(let b=0;b<WLK.nb;b++){const o=(j*WLK.nb+b)*4,q=WLK.q;P.q[WLK.m[b]].slerp(_r.set(q[o],q[o+1],q[o+2],q[o+3]),t)}
  P.h.set(lerp(WLK.h[i*3],WLK.h[j*3],t),lerp(WLK.h[i*3+1],WLK.h[j*3+1],t),lerp(WLK.h[i*3+2],WLK.h[j*3+2],t));
  for(const s of['L','R']){const k=I[s];EP(P,k.u,0,0,k.x*open);fist(P,s,.32)}}
// ---- run: ankle paths solved by IK so the planted foot moves exactly with the ground
const RD=.30,cub=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
// swing keys after toe-off: [phase, z (x stance half-length), ankle y, pitch]
const SW=[[RD,-1.12,.205,.80],[.42,-1.16,.37,1.15],[.55,-.42,.40,.95],[.70,.62,.28,.35],[.84,1.18,.19,-.12],[.94,1.10,.135,-.20],[1,.88,.107,-.10]];
function runFoot(ph,half,o){ph=((ph%1)+1)%1;if(ph<RD){const t=ph/RD;o.z=lerp(.88,-1.12,t)*half;o.p=lerp(-.10,0,smooth(0,.22,t))+.80*Math.pow(smooth(.42,1,t),1.3);o.toe=-.72*Math.pow(smooth(.45,1,t),1.3);
    // ball of the foot stays on the floor while the heel lifts
    const by=.074,bz=.089;if(o.p>0){o.y=.032+by*Math.cos(o.p)+bz*Math.sin(o.p);o.z+=bz*(1-Math.cos(o.p))+by*Math.sin(o.p)}else o.y=.106+Math.sin(-o.p)*.05;return o}
  let i=0;while(i<SW.length-2&&ph>SW[i+1][0])i++;const a=SW[Math.max(0,i-1)],b=SW[i],c=SW[i+1],d=SW[Math.min(SW.length-1,i+2)],t=(ph-b[0])/(c[0]-b[0]);o.z=cub(a[1],b[1],c[1],d[1],t)*half;o.y=cub(a[2],b[2],c[2],d[2],t);o.p=cub(a[3],b[3],c[3],d[3],t);o.toe=-.5*smooth(.42,RD,ph);return o}
const _f={z:0,y:0,p:0,toe:0};
function runPose(P,ph,L,k,open){P.id();const half=L*RD/2,c=Math.cos(TAU*(ph+.02)),s1=Math.sin(TAU*(ph+.02)),c2=Math.cos(TAU*2*(ph-RD*.5));
  P.h.set(0,-.060-.028*c2-.02*k,.0);E(P,0,.10+.06*k,-.17*c,.035*s1);E(P,1,.05+.05*k,.12*c,-.02*s1);E(P,2,.05+.04*k,.27*c,-.02*s1);E(P,3,-.05,-.11*c,0);E(P,4,-.10-.06*k,-.11*c,0);
  W[0].copy(P.q[0]);X[0].copy(BP[0]).add(P.h);
  for(const s of['L','R']){const K=I[s],g=s==='L'?1:-1;runFoot(ph+(s==='L'?0:.5),half,_f);_p.set(K.x*.085,_f.y,BP[0].z+_f.z+.02);legIK(P,s,_p,_f.p,K.x*.04,_f.toe,1,.10);
    const a=g*c;E(P,K.sh,0,-K.x*.0+a*.10*g*K.x*-1,0);E(P,K.u,.12+.72*a+.10*k,-K.x*.18*sat(-a)*1,K.x*(open+.10+.05*sat(a)));E(P,K.f,-1.12-.18*k-.30*sat(-a)+.25*sat(a),0,0);E(P,K.h,0,0,0);fist(P,s,.85)}}
// ---- idle family: planted feet + weight on one hip
const st={hx:0,hy:0,hz:0,pit:0,yaw:0,rol:0,lx:0,lz:0,rx:0,rz:0,ly:.16,ry:-.16,sp:0,ch:0};
const L_=new V3(),R_=new V3(),pB=new V3(),qR=new Q4(),qT=new Q4();
// ---------------------------------------------------------------- attack keys: t, hand, blade dir, edge dir, chest yaw, pitch, step
const K_=(t,h,b,e,y,p,s)=>({t,h:new V3(...h),b:new V3(...b).normalize(),e:new V3(...e).normalize(),y,p,s});
const GUARD=K_(0,[-.27,1.10,.34],[.16,.80,.58],[.05,-.55,.83],-.18,.03,.0),BLOCK=K_(0,[-.20,1.24,.42],[.90,.42,.08],[-.05,.12,.99],.05,.06,.1);
const ATK=[[K_(.11,[-.36,1.66,.02],[-.25,.72,-.65],[-.3,.55,.75],-.62,-.10,.0),K_(.20,[-.08,1.46,.52],[-.05,.72,.70],[.35,-.55,.75],.05,.12,.7),K_(.28,[.22,1.08,.44],[.62,-.10,.78],[.45,-.86,-.1],.52,.22,1),K_(.38,[.26,.98,.34],[.78,-.40,.45],[.3,-.8,-.5],.60,.22,1)],
 [K_(.11,[.24,1.38,.26],[.72,.42,-.50],[.55,.1,.8],.62,.05,.3),K_(.20,[.02,1.30,.56],[.62,.12,.78],[-.75,-.05,.62],.15,.10,.8),K_(.28,[-.36,1.24,.46],[-.42,.05,.90],[-.90,0,-.42],-.40,.08,1),K_(.38,[-.50,1.22,.24],[-.92,.10,.30],[-.3,-.05,-.95],-.58,.05,1)],
 [K_(.15,[-.33,1.80,.10],[-.12,.45,-.88],[0,.95,.3],-.30,-.20,.0),K_(.25,[-.08,1.62,.50],[0,.85,.52],[0,-.5,.85],.10,.12,.8),K_(.32,[-.02,1.12,.62],[.06,.02,1],[0,-1,.02],.24,.38,1),K_(.44,[.02,.92,.54],[.10,-.42,.90],[0,-.9,-.42],.28,.42,1)]];
const kH=new V3(),kB=new V3(),kE=new V3();let kY=0,kP=0,kS=0;
function keyAt(seq,t,dur,g=GUARD){const n=seq.length-1;let a=g,b=g,u=0;if(t<seq[0].t){b=seq[0];u=smooth(0,seq[0].t,t)}else if(t>=seq[n].t){a=seq[n];u=smooth(seq[n].t+.04,dur,t)}else for(let i=0;i<n;i++)if(t<seq[i+1].t){a=seq[i];b=seq[i+1];u=(t-a.t)/(b.t-a.t);if(i==0)u=u*u;if(i==n-1)u=1-(1-u)*(1-u);break}
  kH.lerpVectors(a.h,b.h,u);const m=Math.sin(PI*u)*.06*(t<seq[0].t?0:1);kH.z+=m;kB.lerpVectors(a.b,b.b,u).normalize();kE.lerpVectors(a.e,b.e,u);kY=lerp(a.y,b.y,u);kP=lerp(a.p,b.p,u);kS=lerp(a.s,b.s,u)}
// ---- stances. f: lx rx lz rz lyaw ryaw drop hipYaw ; y/p chest ; h,b,e right fist (hand, thumb dir, knuckle dir) ; l left hand target, lp its pole, lw weight, lc curl, lf/lt left fingers/thumb dir ; r head roll
const gunK=(D,U,a)=>{const d=new V3(...D).normalize(),u=new V3(...U);u.addScaledVector(d,-u.dot(d)).normalize();const c=Math.cos(a),q=Math.sin(a);return{e:d.clone().multiplyScalar(c).addScaledVector(u,-q).toArray(),b:d.clone().multiplyScalar(q).addScaledVector(u,c).toArray()}};
const SN=36,mkS=o=>{const a=new Float32Array(SN);a.set(o.f,0);a[8]=o.y;a[9]=o.p;a.set(o.h,10);a.set(o.b,13);a.set(o.e,16);a.set(o.l||[.34,1.12,.12],19);a.set(o.lp||[.8,-.5,-.6],22);a[25]=o.lw||0;a[26]=o.lc??.4;a.set(o.lf||[0,-1,.2],27);a.set(o.lt||[0,.2,1],30);a[33]=o.lf?1:0;a[34]=o.r||0;a[35]=o.t||0;return a};
const SF=[.13,-.13,-.17,.20,.55,-.08,.052,.20],P_=GUN_A.pistol,L_A=GUN_A.long,OPEN={l:[.36,1.20,.36],lp:[.8,-.7,-.3],lw:.9,lc:.10,lf:[-.05,.80,.60],lt:[-.75,.50,-.35]};
const STN={
 sword:mkS({f:SF,y:-.18,p:.03,h:GUARD.h.toArray(),b:GUARD.b.toArray(),e:GUARD.e.toArray()}),
 rapier:mkS({f:[.05,-.07,-.27,.27,1.35,-.02,.10,.72],y:.80,p:.0,h:[-.12,1.20,.50],b:[.10,.26,.96],e:[-.10,-.95,.26],l:[.30,1.62,-.50],lp:[.9,-.1,-.6],lw:1,lc:.35,lf:[.0,.55,-.75],lt:[-.6,.6,.4]}),
 pistol:mkS({f:[.12,-.12,-.16,.18,.65,-.08,.035,.30],y:.18,p:-.02,h:[-.27,1.22,.34],...gunK([.10,.52,.85],[0,.85,-.52],P_),l:[.20,1.06,-.10],lp:[.9,.1,-.3],lw:.85,lc:.6}),
 pistolA:mkS({f:[.12,-.12,-.18,.22,.75,-.05,.055,.45],y:.62,p:.02,h:[-.13,1.475,.545],...gunK([0,0,1],[0,1,0],P_),l:[.20,1.06,-.12],lp:[.9,.1,-.3],lw:.9,lc:.6,r:.03}),
 rifle:mkS({f:[.13,-.14,.16,-.16,.22,-.55,.040,-.25],y:-.30,p:.03,h:[-.215,1.06,.20],...gunK([.60,.44,.68],[-.35,.86,-.25],L_A),lw:1,lc:.8,lp:[.7,-.8,-.1]}),
 rifleA:mkS({f:[.12,-.15,.22,-.20,.12,-.75,.055,-.45],y:-.62,p:.09,h:[-.105,1.475,.350],...gunK([0,0,1],[0,1,0],L_A),lw:1,lc:.8,lp:[.35,-1,-.1],r:.26,t:.10}),
 relic:mkS({f:[.13,-.13,.12,-.12,.30,-.42,.035,-.12],y:.02,p:-.02,h:[-.41,1.30,.40],b:[-.10,.95,.28],e:[.10,-.30,.95],...OPEN}),
 lamp:mkS({f:[.13,-.13,.12,-.12,.30,-.42,.035,-.12],y:.05,p:-.02,h:[-.42,1.53,.38],b:[.94,-.10,.30],e:[-.22,.42,.88],...OPEN}),
 throw:mkS({f:[.13,-.13,.15,-.15,.25,-.45,.030,-.18],y:-.12,p:.0,h:[-.40,1.20,.26],b:[.10,.93,.34],e:[.15,-.33,.93],l:[.30,1.14,.34],lp:[.8,-.7,-.3],lw:.75,lc:.35})};
export const STANCES=['sword','rapier','pistol','rifle','relic','throw'];
const gk=(t,h,D,U,a,y,p,s)=>{const k=gunK(D,U,a);return K_(t,h,k.b,k.e,y,p,s)};
// ---- attacks: seq of keys, dur, hit times; lk: left hand rides the weapon at this offset along the fist axis; ls: free left hand target
const ATT={
 0:{seq:ATK[0],dur:.62,hit:[.20]},1:{seq:ATK[1],dur:.62,hit:[.20]},2:{seq:ATK[2],dur:.72,hit:[.30]},
 stab:{dur:.36,hit:[.12],seq:[K_(.065,[-.32,1.20,.10],[.18,.10,.97],[.1,-.98,.1],-.52,-.02,.1),K_(.12,[-.03,1.30,.60],[.02,.06,1],[.75,-.65,.05],.42,.10,.9),K_(.165,[-.02,1.31,.62],[.0,.05,1],[.75,-.65,.05],.46,.12,1),K_(.22,[-.14,1.22,.42],[.06,.30,.95],[.4,-.85,.3],.10,.06,.6)]},
 stab2:{dur:.36,hit:[.12],seq:[K_(.065,[-.36,1.02,.14],[.22,.12,.96],[-.6,-.75,.1],-.48,.06,.1),K_(.12,[-.06,1.12,.60],[.06,.10,1],[-.8,-.5,.05],.40,.18,.9),K_(.165,[-.05,1.13,.62],[.05,.10,1],[-.8,-.5,.05],.44,.20,1),K_(.22,[-.18,1.14,.42],[.08,.40,.9],[-.1,-.9,.3],.10,.08,.6)]},
 lunge:{dur:.78,hit:[.24],ls:[.30,1.20,-.62],seq:[K_(.12,[-.20,1.34,.24],[.08,.05,1],[0,-1,.05],.62,-.05,-.12),K_(.24,[-.03,1.33,.72],[.0,.02,1],[.2,-.98,.02],1.02,.16,1.9),K_(.36,[-.03,1.32,.73],[.0,.0,1],[.2,-.98,.0],1.05,.18,2),K_(.46,[-.03,1.30,.70],[.0,.05,1],[.1,-.98,.05],1.0,.15,1.7)]},
 flurry:{dur:.88,hit:[.12,.28,.44,.62],seq:[K_(.06,[-.20,1.32,.28],[.10,.1,.99],[0,-1,.1],.60,.0,.2),K_(.12,[-.02,1.42,.64],[.03,.10,1],[0,-1,.1],.98,.06,.8),K_(.20,[-.20,1.24,.34],[-.12,.12,.98],[0,-1,.1],.66,.02,.7),K_(.28,[-.08,1.16,.66],[.08,-.05,1],[0,-1,-.05],.98,.12,1.0),K_(.36,[-.24,1.34,.34],[.18,.0,.98],[0,-1,0],.66,.0,.8),K_(.44,[.02,1.34,.66],[-.06,.04,1],[0,-1,.04],1.0,.08,1.2),K_(.52,[-.22,1.26,.26],[.04,.14,.98],[0,-1,.1],.58,-.03,.8),K_(.62,[-.03,1.32,.72],[.0,.02,1],[0,-1,.02],1.04,.15,1.8),K_(.70,[-.03,1.31,.71],[.0,.02,1],[0,-1,.02],1.02,.15,1.7)]},
 shoot:{dur:.46,hit:[0],kick:1},shootHeavy:{dur:.70,hit:[0],kick:2},
 throw:{dur:.66,hit:[.27],ls:[.24,1.36,.52],lsOff:.22,seq:[K_(.15,[-.36,1.70,-.16],[-.2,.80,-.55],[.1,.55,.83],-.72,-.16,-.1),K_(.21,[-.24,1.80,.16],[-.05,.95,.1],[0,-.1,1],-.20,.0,.6),K_(.27,[-.12,1.66,.52],[.0,.70,.70],[0,-.7,.7],.30,.16,1),K_(.40,[.10,1.12,.52],[.4,.0,.9],[.2,-.98,0],.56,.30,1)]},
 cast:{dur:.84,hit:[.34],ls:[.46,1.44,.30],seq:[K_(.17,[-.20,1.80,.14],[-.02,.98,-.10],[.05,.1,1],-.30,-.16,.0),K_(.25,[-.14,1.72,.34],[-.02,.92,.38],[.05,-.38,.92],-.05,-.02,.6),K_(.34,[-.05,1.42,.64],[.0,.62,.78],[.05,-.78,.62],.30,.14,1),K_(.52,[-.05,1.41,.63],[.0,.60,.80],[.05,-.80,.60],.32,.14,1)]},
 /* the doll is never swung: a short breath back, and it is held out at them */dollCast:{dur:.84,hit:[.30],ls:[.18,1.18,.33],seq:[K_(.11,[-.150,1.320,.470],[.02,.985,.15],[.28,-.13,.95],-.02,-.03,.0),K_(.24,[-.095,1.395,.755],[.02,.985,.16],[.24,-.14,.95],.28,.08,.34),K_(.31,[-.095,1.390,.735],[.02,.985,.16],[.24,-.14,.95],.26,.06,.34),K_(.60,[-.095,1.388,.728],[.02,.985,.16],[.24,-.14,.95],.25,.05,.30)]},
 slam:{dur:.90,hit:[.37],lk:-.26,seq:[K_(.21,[-.07,1.86,.06],[.02,.72,-.70],[0,.70,.72],-.12,-.24,-.1),K_(.29,[-.05,1.72,.44],[.0,.85,.53],[0,-.53,.85],.0,.10,.8),K_(.37,[-.03,.98,.56],[.0,-.42,.91],[0,-.91,-.42],.08,.46,1.25),K_(.56,[-.03,.96,.55],[.0,-.44,.90],[0,-.90,-.44],.08,.48,1.25)]},
 // the relics' own strokes
 spearStab:{dur:.60,hit:[.17],on:1,lk:t=>lerp(.42,.21,smooth(.05,.17,t)*smooth(.58,.30,t)),seq:[K_(.08,[-.315,1.11,-.09],[.16,.07,.98],[.06,-.99,.07],-.74,-.02,-.15),K_(.17,[-.245,1.195,.385],[.155,.055,1],[.06,-.99,.05],-.05,.18,1.05),K_(.24,[-.245,1.195,.390],[.155,.055,1],[.06,-.99,.05],-.03,.19,1.1),K_(.38,[-.25,1.10,.10],[.17,.09,.98],[.06,-.99,.10],-.50,.08,.5)]},
 bonk:{dur:.76,hit:[.29],ls:[.30,1.18,.34],lsOff:.36,seq:[K_(.18,[-.33,1.76,.04],[-.14,.90,-.42],[.15,.42,.90],-.34,-.12,-.1),K_(.29,[-.11,1.33,.56],[.04,.42,.91],[.12,-.90,.42],.26,.22,.85),K_(.36,[-.10,1.26,.55],[.05,.30,.95],[.12,-.95,.30],.30,.25,.95),K_(.53,[-.20,1.16,.42],[-.02,.75,.66],[.25,-.66,.70],.10,.10,.5)]},
 coneCall:{dur:1.05,hit:[.34],seq:[K_(.30,[-.005,1.575,.425],[-.10,.985,-.12],[.10,.13,.985],.03,-.10,.1),K_(.80,[-.005,1.575,.425],[-.10,.985,-.12],[.10,.13,.985],.03,-.06,.1)]},
 soul:{dur:.62,hit:[.22],ls:[.26,1.18,.34],seq:[K_(.10,[-.46,1.30,.16],[.86,-.06,.48],[-.46,.20,.86],-.42,-.05,-.1),K_(.22,[-.24,1.42,.56],[.94,-.04,.33],[-.32,.28,.90],.18,.08,.7),K_(.34,[-.25,1.41,.55],[.94,-.04,.33],[-.32,.28,.90],.20,.08,.7)]},
 staffBlast:{dur:.82,hit:[.28],ls:[.27,1.28,.40],lsOff:.44,sl:.05,seq:[K_(.15,[-.37,1.36,.14],[-.03,.96,-.24],[.34,.22,.91],-.40,-.10,-.1),K_(.28,[-.21,1.33,.50],[.05,.66,.75],[.20,-.74,.64],.14,.12,.95),K_(.44,[-.21,1.32,.49],[.05,.68,.73],[.20,-.72,.66],.15,.12,.95)]},
 harpoon:{dur:.80,hit:[0],kick:2},
 raise:{dur:1.10,hit:[.30],ls:[.50,1.10,.10],seq:[K_(.12,[-.24,1.10,.36],[.0,.90,.44],[0,-.44,.90],-.10,.10,.0),K_(.30,[-.15,1.90,.17],[.0,.99,.12],[0,-.12,.99],.05,-.18,.2),K_(.55,[-.15,1.92,.16],[.0,1,.08],[0,-.08,1],.06,-.20,.2),K_(.82,[-.15,1.90,.17],[.0,1,.08],[0,-.08,1],.05,-.18,.2)]}};
/** {kind:{dur,hit:[seconds]}} */
export const ATTACKS={...Object.fromEntries(Object.entries(ATT).map(([k,a])=>[k,{dur:a.dur,hit:a.hit}])),beam:{dur:Infinity,hit:[.22]}};
const GKEY=K_(0,[0,1,0],[0,1,0],[1,0,0],0,0,0),_cc=new V3(-.12,1.44,.02),_lq=new Q4(),_D=new V3(),_U=new V3(),_wk=new Float32Array(SN);
const SP=['se0','se1','fe0','fe1','pen','pch'].map(n=>BI[n]),angW=a=>Math.atan2(Math.sin(a),Math.cos(a)),FQ=(()=>{const o={};for(const s of['L','R']){const x=s==='L'?1:-1,F=new V3(0,-.9627,.2707),T=new V3(0,.2707,.9627),N=new V3(-x,0,0),m=(a,b,c)=>new V3().addScaledVector(F,a).addScaledVector(T,b).addScaledVector(N,c).normalize(),d0=m(.62,.62,.42),d1=m(.80,.42,.38),g0=m(.66,.20,.72),g1=m(.62,-.62,.42),q0=new Q4().setFromUnitVectors(d0,g0),q1=new Q4().setFromUnitVectors(d1.clone().applyQuaternion(q0),g1);o[s]={ax:T.clone().multiplyScalar(-x),f:BI['fA'+s],i:BI['iA'+s],t:BI['th'+s],t0:q0,t1:q0.clone().invert().multiply(q1).multiply(q0)}}return o})();
const CLOTH={dr_cloak:1.0,ni_cloak:.80,ad_cape:.62,lo_halfcape:.42}; // kg/m2: soaked wool .. light silk
const TWP=new V3(.70,-1,.40);/** clips whose feet belong to the ground */const STEPS={dodge:1,land:1,stepUp:1};
const NOFIX={held:1,surrender:1,grabbed:1,cower:1,panic:1,swim:1,swimTread:1,balance:1,plankLook:1,'play:squeeze':1};let HPK=null,DGK=null;const sin=Math.sin,SLOWP={sit:5,sitDrink:5,cards:5,bar:6,lean:6,lookout:6};const UPD={L:new V3(),R:new V3()};const _mr=new THREE.Matrix4().makeRotationX(PI),_mg=new THREE.Matrix4();const P0=new Pose(),P1=new Pose(),P2=new Pose(),_V=new Float32Array(VN),NPN=Object.keys(NEWP),UPPER=[0,1,2,3,4];
const PROP={},GP=[4,.10,2,.12,I.L.ft,.055,I.R.ft,.055,I.L.to,.03,I.R.to,.03,I.L.s,.06,I.R.s,.06,I.L.h,.03,I.R.h,.03,I.L.f,.045,I.R.f,.045];
/** small hand props, modelled on the grip like the cutlass (+Y out of the thumb side) */
function propGeo(n){if(PROP[n])return PROP[n];const o=new Out(),s=[0,1],T=(p,r,rh,k,m)=>o.emit(tube(p.map(q=>({p:q,s,n:[0,0,1]})),r,rh,k),m),wood={slot:SLOT.leather,lay:3,ro:.6,sh:1.3},br={slot:SLOT.trim,lay:5,ro:.34,me:.9},ir={slot:SLOT.metal,lay:5,ro:.45,me:.9};
  if(n==='hammer'){T([[0,-.09,0],[0,.1,0],[0,.27,0]],.0125,.0105,7,wood);T([[-.058,.285,0],[-.02,.285,0],[.02,.285,0],[.066,.285,0]],.024,.026,8,ir)}
  else if(n==='skinner'){/* a short curved knife; it points where the fingers point */const a=.96,s=Math.sin(a),c=Math.cos(a),q=(x,y,z=0)=>[x*c+y*s,y*c-x*s,z];T([q(0,-.062),q(.003,-.02),q(0,.03),q(0,.052)],.0125,.0115,8,wood);T([q(0,.050),q(0,.060)],.0165,.009,8,br);T([q(0,-.066),q(0,-.056)],.0145,.0135,8,br);T([q(0,.060),q(.004,.100),q(.008,.140),q(.004,.172),q(-.010,.200)],t=>.0165*(1-.86*t*t*t),t=>.0026*(1-.6*t),8,{slot:SLOT.metal,lay:5,ro:.14,me:1,sh:1.35})}
  else{const c=crv([[0,-.10,0],[0,.12,0],[-.012,.38,0],[-.055,.66,0]],14);T(c,t=>.0225*(1-.42*t),t=>.0105*(1-.3*t),8,{slot:SLOT.leather,lay:3,ro:.45,sh:.9});T(c.slice(0,2),.026,.0135,8,br);T(c.slice(12),.0165,.0105,8,br);T(c.slice(5,7),.0235,.0125,8,br)}
  return PROP[n]=rigid(o)}
// ---------------------------------------------------------------- palettes
const HX=h=>new THREE.Color(h);
const SKIN=[0xc98f6a,0xb87a54,0xa5683f,0x7d4b2c,0xd6a07c,0x5e3823],HAIR=[0x2a1b12,0x15100d,0x4a2c17,0x6b4423,0x5d5650];
function palette(role,r,o){const pk=a=>a[Math.floor(r()*a.length)];
  const c={skin:pk(SKIN),hair:pk(HAIR),shirt:pk([0xcfc3a6,0xb9ab8c,0xd8cfba]),breeches:pk([0x5a4632,0x3f3a35,0x6d5a40,0x34414a]),coat:0x22304f,trim:0xc79a3c,leather:0x4a2d1a,accent:pk([0x8e2320,0x9a4a1c,0x2f5a5c,0x7a6a2a]),hat:0x2a221c,metal:0xb9bec4,vest:pk([0x4b3423,0x3a4636,0x5a2a22]),lining:0x8a2a22,stock:0xc9c2b0,boots:0x2c1c13,white:0xe4ddcc,dark:0x0d0b0a};
  if(role==='captain')Object.assign(c,{skin:0xc08560,hair:0x2b1a10,coat:0x111d38,trim:0xd6a53c,breeches:0x5b3d24,boots:0x1a1411,accent:0xa3171a,hat:0x17171d,vest:0x6b2320,lining:0x182848,shirt:0xe3dac4,leather:0x3b2214,white:0xece5d4});
  if(role==='navy')Object.assign(c,{coat:0x9c1f1e,lining:0xd9cfb4,vest:0xd9d0ba,breeches:0xd9d2c0,hat:0x15151a,boots:0x18130f,hair:0xb9b2a4,trim:0xd2a94a});
  if(role==='officer')Object.assign(c,{coat:0x16233f,lining:0xd8d0bc,vest:0xe0d8c4,breeches:0xe0d8c4,hat:0x101014,boots:0x100d0b,hair:0xb9b2a4,trim:0xd9ae4a,accent:0x8c1a1c,white:0xeee8da});
  if(role==='guard')Object.assign(c,{shirt:pk([0xcfc3a6,0xc4b897,0xd8cfba]),vest:pk([0x3b2f24,0x2f2a26,0x4a3a28]),coat:0x2b2a2c,breeches:pk([0x4a3d2e,0x35322e]),hat:0x201b18,accent:0x2f6f9f,lining:0x2f6f9f,trim:0xb08d4a,metal:0xa9aeb4,boots:0x241812});
  if(role==='merchant')Object.assign(c,{coat:pk([0x5b3a63,0x2f5a4b,0x7a4a22]),lining:0xb98a3c,vest:0xb58b45,breeches:0x3b2f2a,hat:0x2f2620,hair:0x9a9184,accent:0x9a2a2a});
  if(role==='pirate')Object.assign(c,{vest:pk([0x3b2417,0x2a2420,0x4a1f1a]),accent:pk([0x8c1518,0x1d1d22,0x7a3a12]),hat:0x241a14,shirt:pk([0xb9ab8c,0x8f8468,0x6e6a62]),coat:pk([0x4a2a20,0x2f3a34,0x3a3240,0x5a4428]),lining:pk([0x5a1f1a,0x7a6236,0x2a2a2a]),trim:0x9a7a3c});
  if(role==='townsman')Object.assign(c,{shirt:pk([0xcfc3a6,0xb9ab8c,0xd8cfba,0x8fa0a8,0xb88a6a,0x9aa586,0xc9a45a]),vest:pk([0x4a5a45,0x6a4a2a,0x3d4a5c,0x6b3a30,0x7a6236,0x4f3a4a,0x2f4a48]),coat:pk([0x4a3b2c,0x3a4a52,0x5a3f3a,0x3f4f38,0x5a4a5e,0x6a5a3a,0x2f3f4f]),lining:0xa8946a,hat:0xb99a5c,accent:pk([0x5a3018,0x7a2a22,0x2f4f5c,0x6a5a2a])});
  if(role==='crew')Object.assign(c,{hat:0xb99a5c,shirt:pk([0xcfc3a6,0xb9ab8c,0xd8cfba,0xa8b0ac,0xc08a5a]),accent:pk([0x8e2320,0x9a4a1c,0x2f5a5c,0x7a6a2a,0x2f3d5a,0x3f5a34])});
  if(role==='townswoman')Object.assign(c,{shirt:pk([0xd8cfba,0xcfc3a6,0xd6bfa0,0xb8c0b8]),breeches:pk([0x8a3b32,0x3f5f6e,0x5e6b3a,0x8a6a34,0x6a4668,0x4a4038,0x2f4a5e,0x9a5a34,0x54603f]),hat:0xb99a5c,vest:pk([0x3a2a24,0x2f3b4a,0x5a2f2a,0x3f4a34]),lining:0x4a2a20,trim:0xc9b98c,accent:pk([0xb0402c,0x2f6a72,0xb58a34,0x7a3a5a]),boots:0x3a2416});
  if(role==='drowned')Object.assign(c,{skin:pk([0x7f9a88,0x6c8a7e,0x8a9c86]),hair:0x1c2a1e,shirt:0x6a705a,breeches:0x3a3f36,coat:0x2a3a3c,leather:0x2a2018,accent:0x4a2220,hat:0x1b201c,metal:0x7a6a50,vest:0x2b2a24,trim:0x6f7a4a,boots:0x1a1814,white:0xb9b8a0});
  castPal(role,c,r);Object.assign(c,o||{});const a=[];for(const k in SLOT)a[SLOT[k]]=HX(c[k]);return a.map(q=>new V3(q.r,q.g,q.b))}
const DU=a=>a.dur;ATT.lunge.sm=2;ATT.flurry.sm=1.8;ATT.slam.sm=1.25;
const SLUNG=(()=>{const k=gunK([.40,.915,-.03],[.9,-.4,-.05],GUN_A.long),y=new V3(...k.b),x=new V3(...k.e);return{x,y,z:new V3().crossVectors(x,y),p:new V3(-.115,.985,-.135)}})();
/** see human_fin.js */
export const playFinisher=(a,v,id,o={})=>playFin(a,v,id,o);
/** the same with the way there and the ground under both: human_pair.js */
export { startPair, apartOf } from './human_pair.js';
// ---------------------------------------------------------------- human
export function makeHuman(o={}){return new Human(o)}
/** compile the splitting code before the first blow, so that blow does not stutter */
function warmCut(){const h=new Human({role:'crew',seed:3}),p=new V3(0,1.1,0),n=new V3(.1,1,0);h.forceLod=1;h.update(0,{speed:0});for(const l of['head','waist','head']){const r=h.cut(p,n,{limb:l});r&&r.pieces[0].dispose();h.restore()}h.mesh.skeleton.dispose();h.mat0.dispose()}
export class Human{
  constructor(o){const role=NVAR[o.role]?o.role:'crew',seed=(o.seed??1)>>>0,r=rng(seed*2654435761+7);this.role=role;this.r=r;let vr=o.variant??Math.floor(r()*NVAR[role]);if(role==='guard')vr=clamp((o.gear||1)-1,0,2)+(vr>2?3:0);if(o.color!=null&&role==='guard')o.colors={accent:o.color,lining:o.color,...o.colors};this.variant=vr;const D=CD[role],G=D?geo('crew',0):geo(role,vr);this.G=G;this.cast=D||null;this.rank=RANKS[role]||null;this._BI=BI;
    this.group=new THREE.Group();this._o=o;this.ac=null;this.poseO=null;const m=this.mat=this.mat0=this._mat(role,r,o,vr);const b=this.bones=BN.map((n,i)=>{const q=new THREE.Bone();q.name=n;return q});b.forEach((q,i)=>{const p=PAR[i];q.position.copy(G.bp[i]);if(p>=0){q.position.sub(G.bp[p]);b[p].add(q)}});this.group.add(b[0]);
    const me=this.mesh=new THREE.SkinnedMesh(G.g,m);me.castShadow=me.receiveShadow=true;this.dist=5;me.onBeforeRender=(a,c,cam)=>{if(cam.userData.warm)return;this._sn=SEEN;const e=me.matrixWorld.elements,f=cam.matrixWorld.elements;this.dist=Math.hypot(e[12]-f[12],e[13]-f[13],e[14]-f[14])};me.boundingSphere=new THREE.Sphere(new V3(0,.9,0),1.8);this.group.add(me);this.group.updateMatrixWorld(true);me.bind(new THREE.Skeleton(b,G.inv),new THREE.Matrix4());
    this.armed=['captain','navy','pirate','crew','drowned','guard','officer'].includes(role)||!!this.rank;this.arm=null;this.stn='sword';this.S=Float32Array.from(STN.sword);this.SQ=new Float32Array(24);this.sS=0;this.aim=0;this.aimHold=0;this.atkD=null;this.stabN=0;if(this.armed){const c=this.cutl=new THREE.Mesh(CUT,m);if(this.rank&&!this.rank.bones&&role!=='marine'||role==='skeleton')this.noScab=1;c.castShadow=true;c.matrixAutoUpdate=false;this.sheath()}
    this.lin=new THREE.Mesh(LIN,m);this.lin.matrixAutoUpdate=false;this.lin.matrix.copy(GRIP.M);this.lin.visible=false;this.lin.castShadow=true;b[I.R.h].add(this.lin);
    this.sz=D?D.sz||1:role==='captain'?1:role==='townswoman'?.94:.955+r()*.075;this.group.scale.setScalar(1);this.root=b[0];this.height=1.8;me.scale.setScalar(1);if(D&&D.sz>1.2){me.boundingSphere.set(new V3(0,.95*D.sz,0),1.85*D.sz)}
    this.loco=new Loco();this.inr=new Inert(NP);this.gq=new Q4();this.gOn=false;this.fo=[{x:.115,y:.104,z:-.02,yaw:.12,p:0},{x:-.115,y:.104,z:.02,yaw:-.12,p:0}];this.fT=[{x:.115,z:-.02,yaw:.12},{x:-.115,z:.02,yaw:-.12}];this.lnd=0;this.lndV=0;this.sdT=3+r()*9;this.t=r()*50;this.ph=r();this.v=0;this.wm=0;this.air=0;this.airT=0;this.drawn=false;this.dw=0;this.bw=0;this.atk=-1;this.atkT=9;this.ht=9;this.dead=0;this.ld=0;this.lv=0;this.ly=0;this.lp=0;this.wk=0;this.side=r()<.5?1:-1;this.sdS=this.side;this.nw={};for(const n of NPN)this.nw[n]=0;this.nt=0;this.PF=new Pose();this.sta=null;this.at=0;this.lie=null;this.drv=null;this.dT=DEATHS[Math.floor(r()*DEATHS.length)];this.pw={helm:0,rope:0,cannon:0,sit:0,lean:0,talk:0};this.ika=[0,0];this.tl=new V3();this.tr=new V3();
    if(o._solo&&this.cutl)this.cutl.visible=false;if(role==='captain')attachHead(this,o.look);
    if(D){this.setOutfit({...D.outfit,tints:D.tints});for(const f of D.stumps||[])for(const j of['B','C'])b[BI[f+j+'L']].scale.setScalar(.001)}
    if(o.outfit)this.setOutfit(o.outfit,o.color);
    this.sa=new Float32Array(NCH);this.sv=new Float32Array(NCH);this.ss=new Float32Array(NCH);this.tail=[0,0,0];this.onStep=null;this.idleArm=role==='captain'?0:role==='townswoman'||role==='merchant'?2:Math.floor(r()*3);this.P=new Pose();if(role!=='captain')npcAttach(this);this.update(0,{speed:0,grounded:true,pose:'free'})}
  /** dress live. {head,body,shoulders,hands,legs,feet,back,face, tints:{slot:0xRRGGBB}} or a set name; null = the role's own clothes. returns ms spent */
  setOutfit(of,color){const t0=performance.now(),old=this.G,b=this.bones;let G;this.outfit=of?normOutfit(of):null;if(of){G=wearGeo(this.role,this.variant,this.outfit,this.armed&&!this.cast,this.cast?31000:0);G.refs++}else G=geo(this.role,this.variant);if(old.wear)old.refs--;this.G=G;this.wear=!!of;this.coat=of?G.coat:isCoat(this.role,this.variant);
    if(of){if(b.length===NB)for(const n of EXT){const q=new THREE.Bone();q.name=n;b.push(q);b[BI[EPR[n]]].add(q)}EXT.forEach((n,i)=>{const p=BI[EPR[n]];b[NB+i].position.copy(G.bp[NB+i]).sub(G.bp[p])})}
    const cols=G.ck?.cols||null;this.cloak=cols?new Cloak(cols,{mass:CLOTH[this.outfit.back]||.6}):null;
    const m=this.mesh;m.geometry=G.L[this.forceLod??0];m.skeleton.dispose();m.bind(new THREE.Skeleton(of?b:b.slice(0,NB),G.inv),new THREE.Matrix4());
    if(of){if(color!=null)this.owner=color;const o=this._o,W=this.matW||(this.matW=this._mat(this.role,rng((o.seed??1)*2654435761+7),o,this.variant,true));wearPal(W.userData.pal.value,this.outfit,this.owner);this._setMat(W)}else this._setMat(this.mat0);if(this.arm)this.inHand?this.unsheath():this._armTo(false);if(this.hol){const k=this.hol;this.hol=null;setHolster(this,k)}return performance.now()-t0}
  _setMat(m){this.mat=m;if(this.ghost)return;this.mesh.material=m;if(this.cutl)this.cutl.material=m;this.lin.material=m;if(this.prop)this.prop.material=m}
  _mat(role,r,o,vr,wear=false){const pal=palette(role,r,o.colors),fem=isFem(role==='drowned'?'pirate':role,vr)?1:0,cap=role==='captain',age=cap?.45:sat(.15+r()*.9)*(fem?.5:1),wig=role==='navy'||role==='merchant'||role==='officer'||role==='marine'||!!CD[role],D=CD[role],X=RANKS[role];if(X||D){wear=true;for(let i=16;i<80;i++)pal[i]=pal[i]||new V3(.2,.2,.2);if(glowPal[role]!=null){const g=HX(glowPal[role]);pal[16].set(g.r,g.g,g.b)}}this.fem=fem;this.coat=isCoat(role,vr);
    if(age>.75&&!cap&&!wig&&!fem&&role!=='drowned'){const g=r()*.6+.2,q=pal[1];q.lerp(new V3(.30,.29,.27),g)}
    {const e=HX([0x5a3a1c,0x3c6a80,0x4a6a3a,0x6a4a20,0x33220f][cap?1:Math.floor(r()*5)]);pal[15]=new V3(e.r,e.g,e.b)}
    const fa=new THREE.Vector4(fem?0:hasBeard(role==='drowned'?'pirate':role,vr)?1.9:cap?.55:role==='navy'?.35:.35+r()*.6,age,cap?1:(!fem&&r()<.4)||r()<.12?1+Math.floor(r()*3):0,fem?.62:.9+r()*.3),fb=new THREE.Vector4(r()<.35?.9:.15,.6+r()*.6,r()*1.4-.7,fem);
    const M=charMaterial(pal,fa,fb,{wear,wet:role==='drowned'||!!(D||X)?.wet,dirt:cap?.30:role==='navy'||role==='officer'?.30:role==='merchant'?.25:.55+r()*.35});if(D||X){castMat(role,M.userData.u,r);if(D?.eyes!=null){const e=HX(D.eyes);pal[15].set(e.r,e.g,e.b)}}return M}
  // ---- physical states
  /** nobody stays on the floor, inside out or without a body because a caller forgot about him */
  _unstick(dt,s){const p=s.pose||'free',up=p!=='dead'&&p!=='finished'&&p!=='sprawl'&&p!=='ragdoll'&&p!=='jumpOff';if(up&&this.sta==='die'){const f=this.fall;this.lgT=(this.lgT||0)+dt;if(!f||f.follow&&this.lgT>.4)this._clear();else if(this.lgT>(f.asleep?.5:2.6))this.getUp()}else if(up&&(this.sta==='down'||this.sta==='rag')){this.lgT=(this.lgT||0)+dt;if(this.lgT>2.6){if(this.lie)this.getUp();else this._clear()}}else this.lgT=0;
    const q=this.P.q,h=this.P.h;if(!(h.x+h.y+h.z<1e6&&h.x+h.y+h.z>-1e6)||q[0].x!==q[0].x||q[6].x!==q[6].x||q[13].x!==q[13].x||q[17].x!==q[17].x){this._clear();for(const n of['S','SQ','sa','sv'])for(let i=0;i<this[n].length;i++)if(this[n][i]!==this[n][i])this[n][i]=0;this.hd=null;this.lnd=this.lndV=this.ld=this.lv=this.air=this.ly=this.lp=0;this.wm=0}}
  /** back on his feet at once, whatever was going on */
  _clear(){this.sta=null;this.fall=null;this.lie=null;this.rag=null;this.drv=null;this.ac=null;this.poseO=null;this.sw=null;this.atk=-1;this.atkD=null;this.dead=0;this.down=false;this.lgT=0;this.P.id();this.PF.copy(this.P);this.inr=new Inert(NP);this.loco=new Loco();this.hatless=null;if(this.crown)this.crown.visible=false;const c=this.mesh.boundingSphere;if(c)c.center.set(0,.9,0);this.mesh.visible=true;if(this.armed){this.inHand?this.unsheath():this.sheath()}}
  /** keep every limb of a falling / lying body above the floor by lifting the whole body a touch */
  _ground(P,y){fk(P);let m=0;const l=this.lost,top=l&&l.has('waist');for(let i=0;i<GP.length;i+=2)if(!l||!(top&&GP[i]<I.L.th||GP[i]===4&&l.has('head')||[...l].some(q=>{const k=I[q.slice(-1)];return k&&(/thigh|shin/.test(q)?GP[i]===k.ft||GP[i]===k.to||GP[i]===k.s:GP[i]===k.h||GP[i]===k.f)})))m=Math.max(m,y+GP[i+1]-X[GP[i]].y);if(m>0)P.h.y+=Math.min(m,.4)}
  _snap(){this.sw=null;this.PF.copy(this.P);this.at=0}
  /** limp tumble through the air; the caller moves the root. vel: world velocity, spin rad/s (sign = forward/back) */
  ragdoll(vel,spin){toRag(this,vel,spin)}
  /** hit the ground and sprawl; stays down until getUp() (or for good) */
  land(o){toGround(this,o)}
  /** see human_death.js. {point,dir,force,kind,part,vel,floorAt,solid} -> {fall,drops}; pose 'dead' from then on, root left where it is */
  die(o){if(!this.rank?.bones)return die(this,o);const q=o||{},drops=q.drop===false?[]:loose(this,{...q,hat:false});this.sw=null;this.atk=-1;this.atkD=null;this.drv=null;this.lie=null;const f={...q,floorAt:q.floorAt||this.floorAt};if(this.shat)this.shat.add(CHUNKS,f);else this.shat=new Shatter(this,CHUNKS,f);this.fall=this.shat;this.sta='bones';this.dead=Math.max(this.dead||0,1e-4);return{fall:this.shat,drops}}
  /** same solver, alive: getUp() when .fall.asleep (or sooner). It moves group to the body: copy group.position / rotation.y back */
  knock(o){return knock(this,o)}
  /** hips over the ground in the parent's space {x,y,z,yaw,front} while down */
  where(o){return this.sta==='die'||this.sta==='bones'?this.fall.where(o):null}
  /** @returns {number} seconds until standing */
  getUp(){const T=standUp(this,GETUP);if(T){this._snap();this.upT=T;this.sta='up';this.lie=null;this.dead=0;return T[T.length-1].t}if(!this.lie)return 0;this._snap();this.upT=GETUP[Math.sin(this.lie[3])<0?0:1];this.sta='up';this.lie=null;this.dead=0;return this.upT[this.upT.length-1].t}
  jumpOff(){this._snap();this.sta='jump';return 1.25}
  /** used by playFinisher: vec is written every frame by the controller */
  drive(vec,{prop=null,armed=null}={}){if(this.wv)weaveEnd(this);if(this.dg)doEnd(this);this.sta=null;this.sw=null;this.atk=-1;this.atkD=null;this.drv={v:vec,w:0,to:1,arm:armed};if(armed===false||prop){if(this.inHand)this.sheath();this.dw=0}else if(armed&&!this.inHand)this.unsheath();if(prop){this.setProp(prop);if(this.cutl&&prop==='scabbard')this.cutl.visible=true}}
  release(){if(this.drv){this.drv.to=0;if(this.inHand&&this.drawn)this.dw=1}this.setProp(null);this.sta=null;this.lie=null}
  lieDown(vec){this.lie=Float32Array.from(vec);this.drv=null;this.setProp(null);this._snap();this.sta='down'}
  setProp(n){if(n===(this.propN||null))return;this.propN=n;if(!n){if(this.prop)this.prop.visible=false;return}const g=propGeo(n);if(!this.prop){this.prop=new THREE.Mesh(g,this.ghost||this.mat);this.prop.castShadow=true;this.prop.matrixAutoUpdate=false;this.prop.matrix.copy(GRIP.M);this.bones[I.R.h].add(this.prop)}this.prop.geometry=g;this.prop.visible=true}
  /** loading motion; it also follows a shot by itself. returns its seconds */
  reload(sec){return reload(this,sec)}
  /** arm from makeArm() or null (= built-in cutlass) */
  setArm(a){if(a===this.arm)return;if(this.arm)this.arm.group.removeFromParent();this.arm=a;if(!this.armed){this.armed=true;const c=this.cutl=new THREE.Mesh(this.cast?NOCUT:CUT,this.ghost||this.mat);c.castShadow=true;c.matrixAutoUpdate=false}if(a)a.group.matrixAutoUpdate=false;if(a&&holdsAway(a.id))setHolster(this,a);this.inHand?this.unsheath():this.sheath();hangIt(this)}
  /** the blade he wears while something else is in his hands (makeArm result, or null). setArm() with a blade does this by itself */
  setHolster(a){setHolster(this,a)}
  setStance(s){if(!STN[s])s={staff:'relic',spear:'relic',orb:'relic',lantern:'relic',conch:'relic',doll:'relic'}[s]||'sword';if(s===this.stn)return;this.stn=s;this.sS=1}
  _armTo(hand){const a=this.arm;if(!a)return;const g=a.group,m=g.matrix;if(hand){if(g.parent!==this.bones[I.R.h])this.bones[I.R.h].add(g);m.copy(GRIP.M);g.visible=true}else if(a.gun==='long'){this.bones[2].add(g);const k=SLUNG;m.makeBasis(k.x,k.y,k.z);const p=this.G.bp[2];m.setPosition(k.p.x-p.x,k.p.y-p.y,k.p.z-p.z-(this.role==='captain'||this.wear?.018:0)-(this.cloak?.045:0)-(this.G.back||0)-Math.max(0,(this.G.thick||0)-.026));g.visible=true}else if(a===this.hol){this.inHand=false;hangIt(this)}else g.visible=false;g.matrixWorldNeedsUpdate=true}
  /** spectral figure: colour hex, or null to restore */
  setGhost(c){const g=this.ghost=c==null?null:ghostMat(c),m=g||this.mat;this.mesh.material=m;if(this.cutl)this.cutl.material=m;this.lin.material=m;if(this.prop)this.prop.material=m;if(this.shM){this.shM.userData.m??=this.shM.material;this.shM.material=g||this.shM.userData.m;if(this.stM)this.stM.material=this.shM.material}this.mesh.castShadow=!g;if(this.cutl)this.cutl.castShadow=!g}
  /** muzzle / tip of whatever is in the hand, world space */
  muzzleWorld(o){const a=this.arm;if(a&&a.group.parent){a.group.updateWorldMatrix(true,false);return o.copy(a.muzzle).applyMatrix4(a.group.matrixWorld)}if(this.cutl){this.cutl.updateWorldMatrix(true,false);return o.set(-.05,.71,0).applyMatrix4(this.cutl.matrixWorld)}this.bones[I.R.h].updateWorldMatrix(true,false);return o.setFromMatrixPosition(this.bones[I.R.h].matrixWorld)}
  /** centre of the right fist, world space */
  handWorld(o){const b=this.bones[I.R.h];b.updateWorldMatrix(true,false);return o.copy(GRIP.R.p).applyMatrix4(b.matrixWorld)}
  sheath(){this._armTo(false);const c=this.cutl;c.visible=true;c.removeFromParent();this.bones[BI.scab].add(c);c.matrix.copy(SC_M);const p=this.G.bp[BI.scab];c.matrix.elements[12]-=p.x;c.matrix.elements[13]-=p.y;c.matrix.elements[14]-=p.z;this.inHand=false}
  unsheath(){const a=this.arm;this._armTo(true);if(a&&a.kind!=='blade'){this.sheath_();this.inHand=true;return}const c=this.cutl;c.visible=!a;c.removeFromParent();this.bones[I.R.h].add(c);c.matrix.copy(GRIP.M);this.inHand=true}
  sheath_(){const c=this.cutl;c.visible=true;if(c.parent===this.bones[BI.scab])return;const a=this.arm;this.arm=null;this.sheath();this.arm=a}
  setWeapon(d){this.drawn=!!d&&this.armed}
  /** split the body along a world plane; see human_cut.js. The caller sets pose 'dead' afterwards (the fall suits what was lost) */
  /** turned to water: see human_melt.js. null when he cannot (bones, already down) */
  melt(cb,o){return melt(this,cb,o)}
  cut(point,normal,o){if(this.rank?.bones)return this._bones(point,normal,o||{});return cutHuman(this,point,normal,o)}
  /** bones do not bleed: the limb simply lets go. same answer as cut(), no pieces to look after */
  _bones(p,n,o){const T=['head','upperL','upperR','foreL','foreR','thighL','thighR','shinL','shinR'],B=this.bones,at={head:'head',upperL:'upper_armL',upperR:'upper_armR',foreL:'forearmL',foreR:'forearmR',thighL:'thighL',thighR:'thighR',shinL:'shinL',shinR:'shinR'};this.group.updateWorldMatrix(true,true);let l=o.limb;if(!l){let b=1e9;for(const k of T){if(this.lost?.has(k))continue;const d=_a.setFromMatrixPosition(B[BI[at[k]]].matrixWorld).distanceTo(p);if(d<b){b=d;l=k}}}const v=o.vel||new V3();(this.lost??=new Set()).add(l);if(/R$/.test(l)&&/upper|fore|hand/.test(l)){this.lostW=true;this._armed0??=this.armed;this.armed=false;this.drawn=false;this.sw=null}const q={point:p,dir:v.lengthSq()>.01?v.clone().normalize():null,vel:v.clone().multiplyScalar(.35),force:.9,floorAt:this.floorAt,up:l==='head'?1.6:.5};if(!this.shat)this.shat=new Shatter(this,limbChunks(l),q);else this.shat.add(limbChunks(l),q);return{limb:l,pieces:[],point:p.clone(),normal:n?n.clone():new V3(0,1,0),drops:[],bones:true,dur:1.2}}
  /** undo every cut, for pooled reuse */
  restore(){if(this.rank?.bones){this.shat=null;this.fall=null;this.sta=null;this.dead=0;this.lost?.clear();this.lostW=false;if(this._armed0!==undefined){this.armed=this._armed0;this._armed0=undefined}BN.forEach((n,i)=>{const p=PAR[i],b=this.bones[i];b.position.copy(this.G.bp[i]);if(p>=0)b.position.sub(this.G.bp[p]);b.scale.setScalar(1)});this.setStance('sword');return}restoreHuman(this);this._clear();this.setStance('sword')}
  /** middle of the 0.62 m crate between his hands (pose 'swimCrate', or carried with ikL/ikR), world space. Call after update() */
  crateHold(o){return crateHold(this,o,HPK||(HPK={BP,I,GRIP,GML:GML()}))}
  /** point of the shovel's blade while he digs, world space */
  shovelTip(o){return shovelTip(this,o)}
  /** hang something on a bone and keep its place in the world, e.g. a harpoon in the chest */
  attach(obj,bone='chest'){const b=this.bones[BI[bone]]||this.bones[2];b.updateWorldMatrix(true,false);b.attach(obj);return obj}
  /** wA: the rest of a blow is thrown away; the blending layer carries him over */
  breakOff(){if(this.sw){this.sw=null;this.inr.kick(24)}}
  /** the spyglass: up while on, two = the left hand helps. glassUp 0..1 */
  glass(on,two=true){glassSet(this,on,two)}
  get glassUp(){return glassK(this)}
  /** wA: one shot from the off hand over whatever he is doing; see human_weave.js. a = makeArm('flintlock'|'duelling'). {hit,free,dur} in seconds, null = not now */
  weave(a){return weaveStart(this,a)}
  /** muzzle of that pistol, world space; null when it is not out */
  weaveMuzzle(o){return weaveMuzzle(this,o)}
  leftGrip(){return GRIP.L.p}
  /** something in the left hand for a moment; null takes it away */
  offHand(o){if(this.offH&&this.offH!==o)this.offH.removeFromParent();this.offH=o;if(o)this.hold('L',o)}
  hold(side,obj,roll=0){const m=obj.matrix;obj.matrixAutoUpdate=false;m.copy(side==='L'?GML():GRIP.M);if(roll)m.multiply(_mg.makeRotationY(roll));this.bones[I[side].h].add(obj);obj.matrixWorldNeedsUpdate=true;return obj}
  /** wind of the place, world space: direction (x,z) it blows TO, speed in m/s. Moves cloaks and coat tails */
  setWind(x,z,speed){const l=Math.hypot(x,z)||1,w=this.wnd||(this.wnd={x:0,z:0});this.wndS=true;speed??=l;w.x=x/l*speed;w.z=z/l*speed}
  style(){return styleOf(this.arm?.id)}
  _sw(c,st){if(TWO[this.arm?.id]?.[0]>.13)c=twoOf(c);if(c.er===undefined)edgeOf(c,this);this.ac=null;this.sw={c,t:0,n:0,T:[{x:this.S[0],z:this.S[2]-.04,yaw:this.S[4]},{x:this.S[1],z:this.S[3]-.04,yaw:this.S[5]}],st,run:this.v>3,h0:null};{const l=this.lwp;if(c.wi&&l&&this.inHand&&this.dw>.6&&this.t-l.at<.05){const o=this.lw0||(this.lw0={h:new V3(),b:new V3(),e:new V3(),s:0});o.h.copy(l.h);o.b.copy(l.b);o.e.copy(l.e);o.s=0;this.sw.h0=o}}this.atk=-1;this.atkD=null;this.gone=false;this.inr.kick(c.hit[0]<.11?36:c.hit[0]>.3?19:28);return c}
  /** next cut of a chain, 'heavy' or 'riposte'. See human_swords.js. Chain from .cancel on; it flows straight out of the last follow-through */
  swing(style,i=0){if(!SWINGS[style]){i=style??0;style=this.style()}const L=SWINGS[style],c=typeof i==='string'?L[i]||L[0]:L[((i|0)%L.length+L.length)%L.length];if(!this.armed)return pubSwing(c);this.drawn=true;this.dw=Math.max(this.dw,.9);if(!this.inHand)this.unsheath();this._sw(c);return pubSwing(c)}
  /** side: 'L' | 'R' | 'H' (attacker's blade comes in from there) */
  parry(side='R'){if(!this.armed)return;this.drawn=true;this.dw=Math.max(this.dw,.9);if(!this.inHand)this.unsheath();return pubSwing(this._sw(PARRY[side]||PARRY.R))}
  /** dir: local {x,z} the blow pushes towards */
  stagger(dir={x:0,z:-1},power=1){const l=Math.hypot(dir.x,dir.z)||1,d={x:dir.x/l,z:dir.z/l},c=REACT.stagger,p=clamp(power,.3,2),R=.38*p;this._sw(c,{amp:.7+.5*p,dir:d});const T=this.sw.T;for(const q of T){q.x+=d.x*.05;q.z+=d.z*.05}return{dur:c.dur,root:(t,o={})=>{const u=1-Math.pow(1-sat(t/.42),2.4);o.x=d.x*R*u;o.y=0;o.z=d.z*R*u;o.yaw=0;return o}}}
  guardBreak(){const c=REACT.broken;this._sw(c);return{dur:c.dur,root:(t,o={})=>{o.x=o.y=o.yaw=0;o.z=-.55*(1-Math.pow(1-sat(t/.5),2.2));return o}}}
  /** a blow lands on the raised guard */
  jolt(power=1){this.jt=0;this.jp=power}
  /** world segment of the blade: from the guard to the tip. false when nothing is in the hand */
  blade(b,t){const a=this.arm,m=a?a.group:this.cutl;if(!m||!this.inHand){this.handWorld(b);t.copy(b);return false}m.updateWorldMatrix(true,false);a&&a.tip?t.copy(a.tip):t.set(-.086,.801,0);b.copy(t).multiplyScalar(a&&a.id==='axe'?.55:.14);if(!a){b.set(-.005,.11,0)}b.applyMatrix4(m.matrixWorld);t.applyMatrix4(m.matrixWorld);return true}
  /** parkour, evasion and held states: name from ACTS, or null to let go. one-shots: {dur,root(t,out)->{x,y,z,yaw}} from where the group stands; held ones follow s.cx / s.cy / s.peek in update() */
  act(name,opts={}){const was=this.ac||this.poseO;if(!name){if(was){this.ac=null;this.poseO=null;this.inr.kick(18)}return null}if(POSED[name]){this.ac=null;this.poseO=name;return{name,held:true,dur:Infinity,speed:ACTS[name].speed,root:(t,r={})=>{r.x=r.y=r.z=r.yaw=0;return r}}}
    const q=startAct(name,opts);if(!q)return null;if(this.onEv&&(name==='dodge'||name==='roll'||name==='slide'))this.onEv('dodge',2,this.v,0);this.poseO=null;this.ac=q;this.sw=null;this.atk=-1;this.atkD=null;this.inr.kick(name==='roll'||name==='dodge'||name==='land'?34:name==='vault'?30:22);return actApi(q)}
  /** a small doing over whatever the legs are at (human_do.js): 'drink','mug','coin','take','pocket','give','greet','order','gaze','work','fish'; null ends a held one. {dur,off,gulp} or null */
  does(n,o){if(!n){doEnd(this);return null}return doStart(this,n,o)}
  roll(o={}){return this.act('roll',o)}
  /** dir: 'L','R','F','B' or local {x,z}. keeps the guard up */
  dodge(dir='B',o={}){return this.act('dodge',{...o,dir})}
  _act(P,dt,s,v,p){const q=this.ac,a=q.a;if(this.down||a.brk&&v>a.brk&&q.t>(a.brkT||.12)){this.ac=null;if(!this.down)this.inr.kick(22);return}this.v0=Math.abs(s.speed||0);apply(P2,stepAct(q,this,dt,s));if(a.ground)this._ground(P2,0);
    if(a.guard&&this.dw>.5)for(const k of a.freeL&&!((this.hd?.X[36]||0)>.4)/*wA free arm balances*/?[I.R]:[I.L,I.R])for(const i of[k.sh,k.u,k.f,k.h])P2.q[i].copy(P.q[i]);if(a.armR&&this.inHand&&this.dw>.5){const k=I.R;for(const i of[k.sh,k.u,k.f,k.h])P2.q[i].copy(P.q[i])}P.copy(P2);this.loco.ok=false;this.airT=0;this.vyI=0;if(!a.held&&q.t>=q.o.dur){this.ac=null;this.inr.kick(24);if(a.out)a.out(q,this);if(actDef(p)?.held){this.act(p,{cx:s.cx,cy:s.cy,peek:s.peek});this.ac.bp=1}}}
  _swing(P,dt){const q=this.sw,c=q.c,lo=this.loco,S=this.S,t0_=q.t,t=q.t+=dt;swingEv(this,c,t0_,t,!q.ev);q.ev=1;if(this.air>.5)q.run=true;else if(q.run&&this.v<2.3){/* he ran into the blow and stands now: feet stay where they are, the steps he missed are not made up */q.run=false;this.inr.kick(18);if(!lo.ok)lo.seize(this);for(let i=0;i<2;i++)q.T[i]={x:clamp(lo.f[i].L.x,i?-.30:-.02,i?.02:.30),z:clamp(lo.f[i].L.z,-.34,.34),yaw:i?-.35:.30};while(q.n<c.ft.length&&t>=c.ft[q.n][1])q.n++}/*wA he walks on: the rest of the recovery melts into the stride*/if(t>=c.dur||this.down||this.role==='captain'&&!q.run&&t>c.cancel+.03&&c.arc!=='react'&&this.v>1.7){this.sw=null;if(!this.down)this.inr.kick(22);return}
    const rn_=!!revNow(c,t);if(rn_!==!!this.rv){this._rev(rn_);if(t>.1)this.inr.kick(20)}const a=poseSwing(P2,c,t,S,q.st,this.arm&&this.arm.tip?this.arm.tip.y:.81,this,dt),run=q.run?1:0;if(this.nw.crouch>0)crouchBlow(this,P2);
    if(run<1){if(a){lo.ok=false;const pv=c.spin.a<0?0:1,u=sat((t-c.spin.t0)/(c.spin.t1-c.spin.t0)),g=lo.f;for(let i=0;i<2;i++){const L=g[i].L,o=q.T[i],up=i===pv?.012:.10*Math.sin(PI*u);L.x=o.x;L.z=o.z;L.yaw=o.yaw;L.y=.104+up;L.p=i===pv?.16*Math.sin(PI*u):.35*Math.sin(PI*u);L.toe=-L.p*.8;L.rel=0}lo.legs(this,P2);const o=q.T[pv];spinPose(P2,a,o.x*.5,o.z*.5,BP[0])/* between the foot he turns on and his own middle: the body stays over the spot */}
      else{if(!lo.ok)lo.seize(this);while(q.n<c.ft.length&&t>=c.ft[q.n][1]){const[i,t0,t1,x,z,y]=c.ft[q.n++];q.T[i]={x,z,yaw:y};lo.step(i,Math.max(.10,t1-t0),c.ft[q.n-1][6]||.075)}lo.plant(this,dt,q.T,{thr:q.st?.13:.34,lazy:9,quick:.8});lo.legs(this,P2)}}
    if(run<=0)P.copy(P2);{/* the fist turned over between two frames: carry the difference over instead of showing it */const jq=this.jq||(this.jq=[new Q4(),new Q4(),new Q4(),0]),A=[GQ,P2.q[I.R.h],P2.q[I.R.u]];let m=0;for(let i=0;i<3;i++){m=Math.max(m,2*Math.acos(Math.min(1,Math.abs(jq[i].dot(A[i])))));jq[i].copy(A[i])}jq[3]-=dt;if(m>.75&&t>c.hit[1]&&t>.1){this.inr.kick(20);jq[3]=.22}this.gq.slerp(GQ,1-Math.exp(-(jq[3]>0?13:70)*dt))}this.gOn=true;this._gripM();if(run>0){_q2.copy(P.q[0]).invert().multiply(P2.q[0]).multiply(P2.q[1]);P2.q[1].copy(_q2);for(let i=1;i<I.L.th;i++)P.q[i].copy(P2.q[i])}}
  /** turn the weapon over in the fist */
  _rev(on){this.rv=on;this._gripM()}
  /** place the weapon in the fist: turned over (dagger) and rolled through the fingers (gq) */
  _gripM(){const w=this.arm?this.arm.group:this.cutl;if(!w||!this.inHand)return;const m=w.matrix,p=GRIP.R.p;m.copy(GRIP.M);if(this.rv)m.multiply(_mr);if(this.gOn){m.elements[12]-=p.x;m.elements[13]-=p.y;m.elements[14]-=p.z;m.premultiply(_mg.makeRotationFromQuaternion(this.gq));const v=this.gv;m.elements[12]+=p.x;m.elements[13]+=p.y;m.elements[14]+=p.z;if(this.gvO){m.elements[12]+=v.x;m.elements[13]+=v.y;m.elements[14]+=v.z}}const o=this.hd;if(this.arm&&o&&o.sl&&!this.rv)m.multiply(_mg.makeTranslation(0,-o.sl,0));if(this.eA)m.multiply(_mg.makeRotationY(this.eA));w.matrixWorldNeedsUpdate=true}
  /** int 0..2 or a kind from ATTACKS. returns {dur,hit:[s]} */
  /** 'beam' is held: call it every frame (or pass use:1 to update) for as long as it burns */
  attack(i=0){if(typeof i==='string'&&i.startsWith('vt_')){const o=vaultRead(i);return o?this.act('vault',o):undefined}if(!this.armed)return;if(i==='weave')/*wA*/return this.weave(this.wvA||(this.wvA=makeArm('flintlock')));if(this.arm?.id==='jelly'&&(i==='cast'||i==='raise'||i==='slam'))i='staffBlast';if(this.arm?.id==='doll'&&(i==='cast'||i==='raise'||i==='slam'||i==='soul'))i='dollCast';if(i==='beam'){this.drawn=true;this.useT=.15;return ATTACKS.beam}const bl=!this.arm||this.arm.kind==='blade';if(typeof i==='number'){const n=SWINGS[this.style()].length,k=((i|0)%3+3)%3;return this.swing(this.style(),k===2?n-1:k)}if(bl&&(i==='stab'||i==='stab2'))return this.swing(this.style()==='dagger'?'dagger':'short',this.stabN++%2);if(bl&&i==='lunge')return this.swing('rapier','lunge');if(bl&&i==='slam')return this.swing('heavy','slam');
    this.sw=null;this.ac=null;this.drawn=true;if(typeof i==='string'&&ATT[i]){if(i==='stab'&&this.stabN++%2)i='stab2';this.atk=i}else this.atk=(((i|0)%3)+3)%3;const D=this.atkD=ATT[this.atk];this.dw=Math.max(this.dw,.9);if(!this.inHand)this.unsheath();this.atkT=0;this.gone=false;if(D.kick){this.dw=1;this.aimHold=.55}else this.inr.kick(26);return ATTACKS[this.atk]}
  /** owner colours for guards: sash, neckerchief, facings, hat band */
  setColor(h){const c=HX(h);this.owner=h;for(const m of[this.mat0,this.matW]){if(!m)continue;const p=m.userData.pal.value;for(const k of['accent','lining'])p[SLOT[k]].set(c.r,c.g,c.b);if(m===this.matW)wearPal(p,this.outfit||normOutfit({}),h)}}
  /** o: {dir (world, the way it pushes), force .3..2, point or part, kind} */
  hit(o){flinch(this,o);if(o){this.hitD=o;this.hitT=this.t;}this.ht=0;this.hs=this.r()<.5?1:-1}
  dispose(){this.mat0.dispose();this.matW?.dispose();if(this.G.wear)this.G.refs--;this.mesh.skeleton.dispose()}
  /** dt seconds, s the state (see the list on top of main's player loop). The figure turns with a body's weight: when the group is swung round at a stroke he follows within a step. The group itself is never touched */
  update(dt,s){if(this.drv&&this.drv.to&&!s._fin)return;dt=Math.min(dt,.05);const G=this.group,p=G.position,g=this.gl||(this.gl={x:0,y:0,z:0,r:0,par:null});
    // a slow machine: two half steps along the way he came, so feet, blades and blending see the same motion as at full speed
    dt=rest(this,dt,s);if(dt<0)return;if(dt>0&&g.par&&G.parent&&g.par!==G.parent)this._floor(g,G);if(dt>.025&&this.dist<10&&g.par===G.parent&&!this.drv&&!this.sta){const x=p.x,y=p.y,z=p.z,r=G.rotation.y;if(Math.abs(x-g.x)+Math.abs(z-g.z)<1.5&&Math.abs(y-g.y)<1.5){p.set((x+g.x)/2,(y+g.y)/2,(z+g.z)/2);G.rotation.y=r-angW(r-g.r)/2;this._step(dt/2,s);p.set(x,y,z);G.rotation.y=r;this._step(dt/2,s)}else this._step(dt,s)}else this._step(dt,s);this._twist();g.x=p.x;g.y=p.y;g.z=p.z;g.r=G.rotation.y;g.par=G.parent}
  /** he stepped from one floor onto another that has its own directions (pier to deck, deck to deck): everything his feet remember about places is told again in the new one */
  _floor(g,G){const M=_fM.copy(G.parent.matrixWorld).invert().multiply(g.par.matrixWorld),e=M.elements,a=Math.atan2(e[8],e[10]),c=Math.cos(a),n=Math.sin(a),p=G.position,o=_fV.set(g.x,g.y,g.z).applyMatrix4(M),dy=o.y-g.y,gy=g.y;if(!(Math.hypot(o.x-p.x,o.y-p.y,o.z-p.z)<1.6))return;
    const at=(q,x,z)=>{_fW.set(q[x],gy,q[z]).applyMatrix4(M);q[x]=_fW.x;q[z]=_fW.z},ro=v=>{const x=v.x,z=v.z;v.x=x*c+z*n;v.z=-x*n+z*c};g.x=o.x;g.y=o.y;g.z=o.z;g.r+=a;g.par=G.parent;
    const l=this.loco;if(l.px!==undefined){l.px=o.x;l.py=o.y;l.pz=o.z;l.ry+=a}for(const f of l.f){at(f,'x','z');f.yaw+=a;if(f.gl!==undefined)f.gl+=dy;if(f.gy!==undefined)f.gy+=dy;if(f.sny!==undefined)f.sny+=dy;if(f.tx!==undefined)at(f,'tx','tz');if(f.st){at(f.st,'x','z');f.st.yaw+=a}}
    _fQ.setFromAxisAngle(_fW.set(0,1,0),a);for(const F of this.inr.F){F.t.applyMatrix4(M);F.y.applyMatrix4(M);for(const k of['tv','yv','x','v','qv','r','rv'])ro(F[k]);F.q.premultiply(_fQ);F.yq.premultiply(_fQ)}}
  /** the turn of each arm about itself, spread along it (see twistW) */
  _twist(){const B=this.bones;for(let i=0;i<2;i++){const k=i?I.R:I.L,X_=TWX[i],b=i?BI.twaR:BI.twaL;let q=B[k.u].quaternion,x=X_[0],a=2*Math.atan2(q.x*x.x+q.y*x.y+q.z*x.z,q.w);a-=TAU*Math.round(a/TAU);a*=1-smooth(2.2,3.1,Math.abs(a));B[b].quaternion.setFromAxisAngle(x,-a);B[b+1].quaternion.setFromAxisAngle(x,-a*.5);q=B[k.h].quaternion;x=X_[1];a=2*Math.atan2(q.x*x.x+q.y*x.y+q.z*x.z,q.w);a-=TAU*Math.round(a/TAU);a*=1-smooth(2.2,3.1,Math.abs(a));B[b+2].quaternion.setFromAxisAngle(x,a*.52)}}
  _step(dt,s){const G=this.group,r=G.rotation.y,y=this._yaw(dt,r);if(y===0){this._update(dt,s);return}G.rotation.y=r+y;this._update(dt,s);G.rotation.y=r;const b=this.bones[0];if(this.sta==='bones'||b.parent!==G)return;_q.setFromAxisAngle(_a.set(0,1,0),y);b.quaternion.premultiply(_q);b.position.applyQuaternion(_q)}
  _yaw(dt,r){const par=this.group.parent,free=!this.sta&&!this.drv&&this.dead<=0;const hw=this.role==='captain'&&par?Math.atan2(par.matrixWorld.elements[8],par.matrixWorld.elements[10]):0;let wx=0,wz=0;if(this.role==='captain'&&par){const e=par.matrixWorld.elements,p=this.group.position;wx=e[0]*p.x+e[4]*p.y+e[8]*p.z+e[12];wz=e[2]*p.x+e[6]*p.y+e[10]*p.z+e[14]}if(dt<=0||this.yt===undefined||this.yp!==par){const t=dt>0&&this.yW!==undefined&&this.role==='captain'&&Math.hypot(wx-this.yX,wz-this.yZ)<2.6?angW(hw+r-this.yW):0;this.yX=wx;this.yZ=wz;this.yt=r;this.yp=par;this.yv=this.yw=0;this.yW=hw+r;if(Math.abs(t)<.02){this.yo=0;return 0}this.yo=clamp((this.yo||0)-t,-2.9,2.9)}this.yW=hw+r;this.yX=wx;this.yZ=wz;
    const d=angW(r-this.yt),A=(this.sw||this.atkD?420:230)*dt;this.yt=r;let v=d/dt;if(free&&(!this.ac||this.ac.n==='dodge')){v=clamp(clamp(v,this.yv-A,this.yv+A),-12.5,12.5);{const m=2.9;this.yo=clamp(this.yo+v*dt-d,-m,m)}}this.yv=v;if(this.yo===0&&this.yw===0)return 0;
    const w=this.sw||this.atkD?20:13,E=Math.exp(-w*dt),q=this.yw+w*this.yo;this.yo=(this.yo+q*dt)*E;this.yw=(this.yw-w*q*dt)*E;if(Math.abs(this.yo)<.0015&&Math.abs(this.yw)<.02)this.yo=this.yw=0;return this.yo}
  _update(dt,s){if(this.wJ)wpnBack(this);setNear(this.dist<14);{const d=this.dist*(this.role==='captain'?.6:1),l=d<4.5?0:d<11.5?1:2,g=(this.hatless||this.G).L[this.forceLod??l];if(!this.cutG&&this.mesh.geometry!==g)this.mesh.geometry=g}const t=this.t+=dt,P=this.P,p_=s.pose||'free',p_in=p_==='free'&&(this.poseO||s.swim&&'swim')||p_,pose=p_in==='finished'||p_in==='sprawl'?'dead':p_in,hi=this.role==='captain',coat=this.coat;
    if(this.sta==='bones'){const p=s.pose;if(p&&p!=='dead'&&p!=='finished'&&p!=='sprawl'&&this.seenD){this.restore()}else{this.seenD=p==='dead'||p==='finished';this.dead+=dt;this.shat.step(dt);return}}
    this._unstick(dt,s);if(!this.drv&&downHook(this,dt,s.pose))return;
    // ---- state
    if(actDef(p_in)?.held){if(!this.ac||this.ac.n!==p_in&&(this.ac.a.held||this.ac.t>=this.ac.o.dur)){this.act(p_in,{cx:s.cx,cy:s.cy,peek:s.peek,...s.hold});this.ac.bp=1}}else if(this.ac?.bp&&p_in!==this.ac.n)this.act(null);
    const lo=this.loco;lo.sense(this,dt,s);const v=this.v=lo.sv,gr=s.grounded!==false;this.wm=smooth(.15,1.05,v);const bk=this.back=smooth(-.10,-.65,lo.dz)*this.wm,sdw=Math.abs(lo.dx);
    {const g=gaitAt(v,lo.g);if(this.npc)npcGait(this,g,v,dt);if(this.nw.crouch>0)crouchGait(this,g,v);g.L*=(1-.26*bk)*(1-.50*sdw);if(sdw>.01){/* to the side: short flat steps next to each other, never across */const e=1-.70*sdw;g.po*=e;g.pf*=e;g.hy*=e;g.cy*=e;g.ln*=e;g.yk*=1-.45*sdw;g.y2*=1-.3*sdw;g.rl*=1-.5*sdw;g.D=lerp(g.D,.50,sdw);g.L*=1-.06*sdw;g.wb=lerp(g.wb,Math.max(g.wb,.062+g.L*.25),sdw*sdw)}lo.hill(g,bk,dt);g.zs=.085*sdw*this.dw;if(this.nw.crouch>0)crouchSide(this,g,sdw);g.D=Math.min(.7,g.D*(1+.10*bk));if(lo.sk>0)lo.first(g,Math.max(0,lo.sk-dt*3.1));const al=Math.atan2(lo.dx,lo.dz),ty=(Math.abs(al)<1.78?al:angW(al+PI))*(this.dw>.5||v<2.6?.20:.42)*this.wm;lo.hyo=damp(lo.hyo,clamp(ty,-.60,.60),9,dt);{/* he throws himself into a start and leans back into a stop; it wears off only slowly */const q=clamp(lo.acc*.017*lo.dz,-.20,.27),m=lo.lean;lo.lean=damp(m,q,q*m<0?10:Math.abs(q)>Math.abs(m)?15:v>2.5?2.6:7,dt)}lo.bank=damp(lo.bank,clamp(lo.om*Math.max(v,.6)*.021+lo.acc*.005*lo.dx,-.26,.26),10,dt)}
    const p0=this.ph,gl=pose!=='crouch'&&GAIT[pose];if(gl)this.ph+=v*dt/gl(v);else if(gr)this.ph+=v*dt/lo.g.L;
    if(gr&&v>.5&&dt>0&&!s.swim){if(Math.floor(this.ph)>Math.floor(p0))this.stp0=.10;if(Math.floor(this.ph+.5)>Math.floor(p0+.5))this.stp1=.10}
    if(!gr){if(!this.airT){lo.lead=lo.f[0].L.z>lo.f[1].L.z?0:1;if(this.onEv&&lo.vy>1.5&&!s.swim&&!this.ac?.a.held)this.onEv('jump',lo.lead,v,lo.vy)}this.airT+=dt;this.vyI=Math.min(this.vyI||0,lo.vy)}else{if(this.airT>.12&&!s.swim){this.lndV=Math.max(this.lndV,clamp(-(this.vyI||0)*1.05-.6,.4,10));lo.touch=true;if(this.vyI<-9.6&&v<1.2&&!this.ac&&pose==='free')this.act('land');this.onLand&&this.onLand(this.vyI);this.onEv&&!this.ac?.a.held&&this.onEv('land',lo.lead??0,v,-(this.vyI||0))}this.airT=0;this.vyI=0}this.lndV+=(-this.lnd*92-this.lndV*14.5)*dt;this.lnd=Math.max(-.03,this.lnd+this.lndV*dt);this.air=damp(this.air,gr||this.airT<.07||this.ac&&this.ac.n!=='leapOfFaith'?0:1,gr?16:12,dt);
    this.lv+=(-this.ld*190-this.lv*18)*dt;this.ld+=this.lv*dt;
    for(const n in this.pw)this.pw[n]=damp(this.pw[n],pose===n&&!NEWP[n]?1:0,8,dt);const pw=this.pw;
    if(p_in==='ragdoll'&&this.sta!=='rag')this.ragdoll();if(p_in==='jumpOff'&&this.sta!=='jump')this.jumpOff();if(p_in==='sprawl'&&this.sta!=='down')this.land();
    if(pose==='dead'){if(!this.dead&&this.sta!=='down')this.PF.copy(P);this.dead+=dt||1e-4}else this.dead=0;this.at+=dt;
    this.digT=s.digT;this.und=s.und||0;if(s.chs)this.chs=s.chs;this.inW=damp(this.inW||0,s.swim&&this.dead<=0?1:0,5,dt);this.seated=s.seat!=null;this.seatH=s.seat>.2?s.seat:.46;let nt=0,nb=null;for(const n of NPN){const on=pose===n?1:0,w0=this.nw[n];if(!on&&w0<1e-4){this.nw[n]=0;continue}const w=this.nw[n]=n==='crouch'?crouchStep(this,on,dt):damp(w0,on,SLOWP[n]||9,dt);if(w>nt){nt=w;nb=n}}this.npB=nb;if(nb||this.hpN)handProps(this,nb,nt,HPK||(HPK={BP,I,GRIP,GML:GML()}));this.nt=nt;const down=this.dead>0||this.sta==='down'||this.sta==='rag'||this.sta==='jump'||this.sta==='up'||!!this.drv;this.down=down;
    this.atkT+=dt;this.ht+=dt;if(this.atkD)strokeEv(this,dt);const DUR=this.atkD?this.atkD.dur:0;if(this.atkD&&this.atkT>DUR){if(!this.atkD.kick)this.inr.kick(20);this.atk=-1;this.atkD=null}
    this.aimHold-=dt;const wantA=Math.max(sat(s.aim||0),this.aimHold>0?1:0);this.aim=damp(this.aim,wantA,this.aimHold>0?55:13,dt);this._st(dt,s);
    const lf=pose==='free'||pose==='crouch'||pose==='vault',wnt=this.drawn&&lf,dq=drawStep(this,wnt,this.armed&&!down&&lf&&!this.drv,dt);this.dw=down||this.ac?.a.arm?0:damp(this.dw,dq??(wnt||this.inHand&&lf&&(this.sw||this.atkD)?1:0),this.atkD?30:dq!==null?11:9,dt);this.bw=damp(this.bw,s.block&&(pose==='free'||pose==='crouch')?1:0,16,dt);if(this.armed&&!this.drv){if(this.dw>.42&&!this.inHand&&dq===null)this.unsheath();if(this.dw<.35&&this.inHand&&dq===null&&!(this.drawn&&pose==='dead'))this.sheath()}
    const aD=this.atkD,S=this.S;let atk=!!aD;if(atk){const g=GKEY;g.h.set(S[10],S[11],S[12]);g.b.set(S[13],S[14],S[15]).normalize();g.e.set(S[16],S[17],S[18]);g.y=S[8];g.p=S[9];if(aD.kick){const T=this.atkT,k=T<.035?T/.035:Math.exp(-(T-.035)*(aD.kick>1?8:16))*(1-smooth(DUR*.7,DUR,T)),h=aD.kick>1;kH.copy(g.h);kB.copy(g.b);kE.copy(g.e);_q.setFromAxisAngle(_a.set(1,0,0),-(h?.26:.62)*k);kB.applyQuaternion(_q);kE.applyQuaternion(_q);kH.z-=(h?.085:.075)*k;kH.y+=(h?.025:.085)*k;kY=g.y-(h?.16:.10)*k;kP=g.p-(h?.26:.10)*k;kS=h?-.35*k:-.1*k}
      else keyAt(aD.seq,this.atkT,DUR,g)}const stp=atk?kS:0;
    if(this.arm&&this.arm.id==='grenade'&&this.inHand){const v=!(this.atk==='throw'&&this.atkT>.27)&&!(this.gone&&this.atkT<.95);if(this.atk==='throw'&&this.atkT>.27)this.gone=true;this.arm.group.visible=v}
    // ---- lower body
    const busy=Math.max(pw.helm,pw.rope,pw.sit,pw.lean,pw.cannon),wm=this.wm*(1-busy);
    this.sdT-=dt;if(this.sdT<0){this.sdT=6+this.r()*12;if(v<.1&&!this.drawn&&!busy)this.side=-this.side}{const w=2.1,v=this.sdV||0,a=(this.side-this.sdS)*w*w-2*w*v;this.sdV=v+a*dt;this.sdS+=this.sdV*dt}
    if(wm<1)this.stance(P,t,pw,stp,atk);
    if(wm>0){lo.torso(this,P1,dt,t,bk);wm>=1?P.copy(P1):P.mix(P1,wm)}
    if(wm<1){const e=lo.lean*(1-wm);EP(P,0,e*.6,0,-lo.bank*(1-wm)*.4);EP(P,1,e*.7,0,0);P.h.z+=e*.55}
    const cr=smooth(0,1,this.nw.crouch);if(cr>0)crouchBody(this,P,P2,t,dt,s);
    if(this.npc)npcBody(this,P,t,dt,wm,atk,s);
    if(this.lnd>.002||this.lnd<-.002){const x=this.lnd*(1-.45*wm),y=x*(1-.72*wm);P.h.y-=.62*x;P.h.z-=.10*y;EP(P,0,1.25*y,0,0);EP(P,1,.75*y,0,0);EP(P,2,.55*y,0,0);EP(P,3,-.8*y,0,0);EP(P,4,-.9*y,0,0);for(const q of['L','R']){const k=I[q];EP(P,k.u,-.5*x,0,k.x*1.7*x);EM(P,k.f,-.9*x,0,0)}}
    {/* both hands on something low (a crate on the floor): he goes down to it with knees and back */const lw=Math.max(s.ikL&&s.ikR&&pose==='free'&&gr&&!this.ac?sat((1.0-(s.ikL.y+s.ikR.y)*.5)/.75):0,this.dg&&gr&&pose==='free'?doLow(this):0),W_=15,q_=(this.stV||0)+W_*((this.stoop||0)-lw),E_=Math.exp(-W_*dt),b=this.stoop=lw+((this.stoop||0)-lw+q_*dt)*E_;this.stV=(this.stV-W_*q_*dt)*E_||0;/* a body has weight: it starts and stops the bend softly */if(b>.003){P.h.y-=.36*b;P.h.z-=.15*b;EP(P,0,.42*b,0,0);EP(P,1,.30*b,0,0);EP(P,2,.26*b,0,0);EP(P,3,-.22*b,0,0);EP(P,4,-.24*b,0,0)}}
    const over=down||this.air>.5&&!gr,swg=this.sw&&!(this.sw.run&&v>=2.3);const own=nt>.97&&nb!=='crouch'&&nb!=='panic';if(over||own)lo.ok=false;else if(!swg){if(v>(lo.mode==='gait'?.28:.45)&&busy<.5){lo.gait(this,dt,bk)}else lo.plant(this,dt,this.fT,{thr:atk?.24:cr>.5?.15:.17,ang:cr>.5?.38:undefined,quick:cr>.5?.92:this.dw>.5?.85:1});lo.touch=false;lo.ground(this,dt,P,s.floor);lo.legs(this,P)}
    if(this.air>.01){lo.air(this,P2,dt,t);if(gr)/* he is down: the legs carry him at once, only the arms come after */for(let i=1;i<I.L.th;i++)P.q[i].slerp(P2.q[i],this.air);else P.mix(P2,this.air)}
    if(nt>.002)for(const n of NPN){const w=this.nw[n];if(w<.002||n==='crouch')continue;apply(P2,poseVec(n,this,t));if(n==='panic'&&v>.4){for(const i of UPPER)P2.q[i].copy(P.q[i]);for(const q of['L','R']){const k=I[q];for(const i of[k.th,k.s,k.ft,k.to])P2.q[i].copy(P.q[i])}P2.h.copy(P.h)}P.mix(P2,w>.997?1:smooth(0,1,w));if(SLOWP[n]&&w<.995&&!this.seatT0){const k=sin(PI*w);EP(P,1,.26*k,0,0);EP(P,2,.18*k,0,0);EP(P,3,-.16*k,0,0)}}
    {const hm=this.nw.hammer>.5||this.nw.chest>.5&&this.chs?.m==='ham'?'hammer':this.nw.chest>.35&&this.chs?.m==='skn'?'skinner':null,is=this.propN==='hammer'||this.propN==='skinner'?this.propN:null;if(hm!==is&&!this.drv)this.setProp(hm)}
    // ---- upper body layers
    flinchPose(this,P,dt,EP,wm);
    const fl=1-this.dead>0?1:0;let ly=clamp((s.lookYaw||0)-(this.yo||0)+(this.ig?.y||0)*.75,-1.25,1.25),lp=clamp(s.lookPitch||0,-.6,.6);if(pose==='dead')ly=lp=0;this.ly=damp(this.ly,ly,9,dt);this.lp=damp(this.lp,lp,9,dt);
    const tw=atk?1:this.dw*.9;if(tw>0&&!(pose==='dead')){const y=atk?kY:lerp(S[8]*(1-.55*wm*(this.stn==='rifle'?.3:1)),BLOCK.y,this.bw),p=atk?kP:S[9];EP(P,1,p*.5*tw,y*.42*tw,0);EP(P,2,p*.5*tw,y*.58*tw,0);this.ck=y*tw}else this.ck=0;
    EP(P,2,0,this.ly*.18,0);EP(P,3,-this.lp*.35,this.ly*.34-this.ck*.35,0);EP(P,4,-this.lp*.55+(this.hn||0)*this.dw,this.ly*.48-this.ck*.45+S[35]*this.dw,S[34]*this.dw);
    if((this.jt??9)<.5){this.jt+=dt;const j=Math.exp(-this.jt*11)*sat(this.jt*40)*this.jp;P.h.z-=.09*j;P.h.y-=.05*j;EP(P,1,-.22*j,.16*j,0);EP(P,2,-.14*j,.14*j,0);EP(P,4,.18*j,-.2*j,0)}
    {const w=this.rhW||0;if(w<-.004){/* over the shoulder: the chest opens to that side, the head makes room */EP(P,1,.05*w,.10*w,-.05*w);EP(P,2,.09*w,.14*w,-.07*w);EP(P,3,0,-.10*w,.05*w);EP(P,4,-.06*w,-.12*w,.08*w)}else if(w>.004){/* reaching across to the hilt the shoulder comes round with the hand */EP(P,1,.07*w,.26*w,0);EP(P,2,.10*w,.36*w,.06*w);EP(P,3,-.05*w,-.24*w,0);EP(P,4,.05*w,-.12*w,0)}}
    fk(P,0,5);
    this.arms(P,t,dt,s,pw,wm,atk);
    if(this.sw)this._swing(P,dt);else{if(this.rv&&!this.drv)this._rev(false);const tw_=twirlAt(this);if(tw_){/*wA the blade wheels in the fingers*/this.gq.copy(tw_);this.gOn=true;this._gripM()}else if(this.gOn){this.gq.slerp(_q.identity(),1-Math.exp(-13*dt));if(Math.abs(this.gq.w)>.99999){this.gq.identity();if(!this.gvO)this.gOn=false}this._gripM()}}
    if(this.ac)this._act(P,dt,s,v,p_in);if(this.npc)npcArms(this,P,dt,s,wm);
    if(this.dead>0&&this.sta!=='down'){const T=this.dT;apply(P2,evalT(T,Math.min(this.dead,T[T.length-1].t),_V));P.copy(this.PF).mix(P2,smooth(0,.14,this.dead))}
    if(this.sta){const a=this.at,m=this.sta;if(m==='rag'){const r=this.rag;r.a+=r.va*dt;r.y+=r.vy*dt*.4;r.r=.5*Math.sin(r.vr*a);apply(P2,tumble(_V,r,a));P.copy(this.PF).mix(P2,smooth(0,.16,a))}
      else if(m==='down'){apply(P2,this.lie);const u=smooth(0,.24,a);P.copy(this.PF).mix(P2,u);if(this.dead<.01||a<.5)P.h.y+=.055*Math.sin(PI*sat((a-.16)/.22))*(this.rag===null&&a<.5?1:0)}
      else if(m==='up'){const T=this.upT,e=T[T.length-1].t;apply(P2,evalT(T,Math.min(a,e),_V));P1.copy(this.PF).mix(P2,smooth(0,.36,a));P.mix(P1,1-smooth(e-.12,e+.12,a));if(a>e+.12)this.sta=null}
      else{apply(P2,evalT(JUMP,Math.min(a,1.25),_V));P.copy(this.PF).mix(P2,smooth(0,.10,a));if(a>1.3&&p_in!=='jumpOff')this.sta=null}}
    if(this.dead>0||this.sta&&this.sta!=='rag'&&this.sta!=='jump')this._ground(P,0);
    if(this.drv){const d=this.drv;d.w=d.to?Math.min(1,d.w+dt*9):d.w-dt*5;if(d.w<=0)this.drv=null;else{apply(P2,d.v);if(d.fn){d.fn(P2);fk(P2)}else this._ground(P2,-d.v[71]);P.mix(P2,smooth(0,1,d.w));if(d.w<1)this._ground(P,-d.v[71])}}
    const fine=this.dist<=24||dt<=0;/* nobody sees a sleeve touch a coat from further off */if(fine&&!down&&!this.drv&&!this.lostW&&this.nt<.5&&!this.ac)clearHilt(this,P);
    if(fine&&!down&&!this.drv&&!this.lostW&&(this.nt<.5||this.nw.crouch>.5||NOFIX[this.npB]===undefined))clearArms(this,P,this.ac?.a.arm||this.ac?.a.hold||s.ikL||s.ikR||s.wheel||this.hd?.rl>=0||this.npB==='dig'?0:1,this.coat?.018:.008);
    /* held up for a good look: the right hand goes where it is told and shows the weapon along d, with u as the way the edge (or the top of a gun) faces */
    if(s.insp&&!down&&!this.drv&&this.inHand){const q=s.insp;fk(P);kH.set(...q.p);if(q.gun){const g=gunK(q.d,q.u,P_);kB.set(...g.b);kE.set(...g.e)}else{kB.set(...q.d);kE.set(...q.u)}bladeQ(qR,kE,kB);pB.set(-.85,-.75,-.1);armIK(P,'R',kH,pB,qR,1,1);_p.set(.17,.93,.14);pB.set(.9,-.2,-.5);armIK(P,'L',_p,pB,null,.9,.35)}
    if(this.glz)glassStep(this,P,dt,s);if(this.wv)/*wA off-hand pistol*/weaveStep(this,P,dt,s);if(this.dg)doStep(this,P,dt,s);this._out(P,dt,v,t,s,pw)}
  /** both fists on a two-handed weapon. First as part of the pose; the blending layer takes him in and out of it; then, while that is still settling, the left fist is put on the haft once more */
  _two(P,dt,last){const id=this.arm?.id;if(!TWO[id]){this.gw2=0;this.twO=false;return}if(last){if(this.twO&&this.gw2>0&&this.dist<=24)regrip(this,P,smooth(0,1,this.gw2),dt);return}
    const can=this.inHand&&!(this.ds?.s>=0&&this.ds.s<(this.hH?.back?2.55:2.55))&&this.dw>.55&&!this.down&&!this.drv&&!this.ac&&!this.lostW&&!this.wv,on=!!(can&&(this.sw?this.sw.c.two:this.atkD?id==='trident'&&!!this.atkD.lk&&this.atkT<this.atkD.dur-.06:(this.hd?.X[36]||0)*(this.hd?.of??1)>.6));if(on!==this.twO){this.twO=on;this.hrN=true;this.gw2=0;this.inr.kick(17)}if(!on)return;this.gw2=Math.min(1,this.gw2+dt*(this.atkD?9:4.5));
    fk(P);bindLeft(this,P,1,dt,this.sL2||(this.sL2={}),TWP,dt);clearArms(this,P,0,this.coat?.018:.008,2);palmOn(this,P)}
  // ---- write
  _out(P,dt,v,t,s,pw){
    this._two(P,dt,false);{const R=this.inr;if(this.dist>24&&dt>0){R.st=0;R.arms=false;R.reset()/* too far off to see a joint settle */}else if((!this.drv||(this.drv.t_=(this.drv.t_||0)+dt)<.34&&this.inr.seen)&&this.sta!=='die'){/* somebody else moves him now: what was still being blended goes on dying for a moment instead of being cut */const a=this.ac;R.fa=this.sw||this.atkD?1.15:a&&!a.a.held?(a.n==='stepUp'?1.8:a.n==='vault'?2.6:1):.8;R.run(P,dt,this,!this.drv&&!this.down&&(!a||STEPS[a.n]||a.o.gnd)&&this.air<.5&&this.inW<.3?1:0)}else R.save(P,0,this)}
    if(!this.down&&!this.drv&&dt>0&&this.dist<22){const b=this.inr.arms,hot=m=>m&&(Math.abs(m.a)>.004||m.h.lengthSq()>4e-6)&&this.t-m.at<.08;if(b||this.clM&&(hot(this.clM[4])||hot(this.clM[5]))){fk(P,0,5);clearArms(this,P,this.ac?.a.arm||this.ac?.a.hold||this.nt>.5?0:.9,this.coat?.018:.008,4)}if(this.inHand&&!(this.ds?.s>=0)&&!this.lostW&&!s.insp&&(b||this.sw||this.ac||this.gwM?.a||this.wm>.1)){if(!b)fk(P,0,3);guardWeapon(this,P,b,!this.ac&&this.air<.3,this.air<.6&&!this.ac?.a.held)}}if(this.ac?.a.last&&!this.down)this.ac.a.last(this.ac,this,P);this._two(P,dt,true);if(this.hd?.rl>=0&&!this.drv&&!this.down&&!this.wv&&this.dist<=24)loadHold(this,P);if(dt>0&&this.dist<=16&&!this.down&&!this.drv&&!this.ac&&!this.lostW&&this.inW<.3)calmElbows(this,P,dt);if(this.ds&&(this.ds.s>0||this.bkT>0))sheathLine(this,P);if(this.dist<=24||dt<=0)rigContract(P,!this.down&&!this.drv&&!this.lostW,this.dist<=16);if(this.gOn&&this.inHand&&this.dist<=24)this._gripM();// the hilt as the blending left it
    const B=this.bones,G=this.G.bp;for(let i=0;i<NP;i++)B[i].quaternion.copy(P.q[i]);B[0].position.copy(G[0]).add(P.h);const z=this.sz;if(z!==1){B[0].position.multiplyScalar(z);B[0].scale.setScalar(z)}
    fk(P);if(this.inHand&&this.dist<=24){/* where the weapon is: the next blow winds up from here */const l=this.lwp||(this.lwp={h:new V3(),b:new V3(),e:new V3(),at:0,s:0}),q=W[I.R.h];l.h.copy(GRIP.R.p).applyQuaternion(q).add(X[I.R.h]);l.b.copy(GRIP.R.b0).applyQuaternion(this.gq).applyQuaternion(q);l.e.copy(GRIP.R.f0).applyQuaternion(this.gq).applyQuaternion(q);l.at=this.t;if(this.dist<=16&&!this.drv&&edgeLive(this,l,dt))this._gripM()}for(let i=0;i<2;i++){const k=i?I.R:I.L,o=this.fo[i],a=X[k.ft];o.x=a.x;o.y=a.y;o.z=a.z;_a.set(0,0,1).applyQuaternion(W[k.ft]);o.yaw=Math.atan2(_a.x,_a.z);o.p=Math.atan2(-_a.y,Math.hypot(_a.x,_a.z));o.toe=2*Math.atan2(P.q[k.to].x,P.q[k.to].w)}if(this.dist<=24||dt<=0)this.inr.after(this,dt);if(this.stp0>0)this.stp0=this._stp(0,this.stp0,dt,v);if(this.stp1>0)this.stp1=this._stp(1,this.stp1,dt,v);if(this.nw.dig>.001||this.shv)placeShovel(this,s.pose==='dig',DGK||(DGK={X,W,GRIP,I}));this.cloth(P,dt,v,t);if(this.wear){if(this.cloak&&!this.wndS){const w=TG.uWind.value,q=this.wnd||(this.wnd={x:0,z:0});q.x=w.x*2.5;q.z=w.y*2.5}pauldrons(this,B,BI,UPD,X,W,dt);if(this.cloak&&(this.dist<32||dt===0))this.cloak.step(this,B,BI,X,W,BP,dt,t)}this.fine(P,dt,t);this.lin.visible=pw.cannon>.5&&!s.ikR;if(this.role==='captain'&&this.dist<20)wpnEase(this,dt);if(this.shat)this.shat.step(dt)}
  /** a step is heard when the drawn shoe is down, not when the clock says so */
  _stp(i,k,dt,v){if(this.fo[i].y-(this.loco.f[i].g||0)>.137&&k>dt)return k-dt;this.onStep&&this.onStep(i);this.onEv&&this.onEv('step',i,v,this.nw.crouch>.5?1:0);return 0}
  /** ease the stance vector towards the current stance / aim */
  _st(dt,s){if(holdStep(this,dt,s))return;const n=this.stn,S=this.S,a=this.aim,lp=n==='relic'&&this.arm&&this.arm.id==='lantern';if(n==='sword'&&!this.sS)return;const A0=STN[lp?'lamp':n],A1=STN[n+'A'],k=dt>0?1-Math.exp(-(this.aimHold>0?60:12)*dt):1;let e=0;
    for(let i=0;i<SN;i++){_wk[i]=A1?lerp(A0[i],A1[i],a):A0[i]}
    if(A1&&a>.01){const an=-clamp(s.lookPitch||0,-.9,.9)*a,yw=clamp(s.lookYaw||0,-.6,.6)*a*.8;if(n==='rifle'&&this.arm&&this.arm.id==='blunderbuss')_wk[12]-=.045*a;_q.setFromEuler(_e.set(an,yw,0,'YXZ'));_a.set(_wk[10],_wk[11],_wk[12]).sub(_cc).applyQuaternion(_q).add(_cc);_a.toArray(_wk,10);_a.set(_wk[13],_wk[14],_wk[15]).applyQuaternion(_q).toArray(_wk,13);_a.set(_wk[16],_wk[17],_wk[18]).applyQuaternion(_q).toArray(_wk,16);_wk[8]+=yw*.6}
    for(let i=0;i<SN;i++){const d=_wk[i]-S[i];S[i]+=d*k;e=Math.max(e,Math.abs(d))}if(e<1e-3&&n==='sword')this.sS=0}
  stance(P,t,pw,stp,atk){const S=this.S;P.id();const sd=this.sdS,sk=(sd+1)/2,br=Math.sin(t*1.55),sl=Math.sin(t*.37+sd),g=Math.max(pw.helm,pw.rope,pw.cannon,this.dw*.9),rel=1-Math.max(g,pw.sit),wd=this.role==='townswoman'?.55:1;
    // relaxed contrapposto
    const wx=sd*(.034+.008*sl)*rel;P.h.set(wx,-.014-.004*br*.4+this.ld*.5,.004*sl);let hp=.0,hy=-sd*.10*rel,hr=-sd*.055*rel;
    let lx=.115*wd,rx=-.115*wd,lz=lerp(.085,-.03,sk),rz=lerp(-.03,.085,sk),lyw=lerp(.34,.12,sk),ryw=lerp(-.12,-.34,sk),sp=-.02+.012*br,cr=sd*.05*rel,py=-sd*.02;
    const sw=(w,f)=>{if(w>.001)f(w)};const L=(a,b,w)=>lerp(a,b,w);
    sw(this.dw,w=>{lx=L(lx,S[0],w);rx=L(rx,S[1],w);lz=L(lz,S[2],w);rz=L(rz,S[3],w);lyw=L(lyw,S[4],w);ryw=L(ryw,S[5],w);P.h.y-=S[6]*w+.02*this.bw;hy=L(hy,S[7],w);P.h.z=L(P.h.z,.02,w)});
    let lift=0;const long=stp>1.3,sm=long?2:1;if(stp>0){P.h.z+=.17*stp;P.h.y-=.055*stp+.05*Math.max(0,stp-1);rz+=.26*stp;hp+=.06*stp;const q=sat(stp/(this.atkD&&this.atkD.sm||1));lift=.24*q*(1-q)}else if(stp<0){P.h.z+=.12*stp}
    sw(pw.helm,w=>{lx=L(lx,.17,w);rx=L(rx,-.17,w);lz=L(lz,.06,w);rz=L(rz,-.06,w);lyw=L(lyw,.3,w);ryw=L(ryw,-.3,w);P.h.x=L(P.h.x,.018*Math.sin(t*.8),w);P.h.y-=.022*w;hp+=.03*w;sp=L(sp,.05+.01*br,w);const k=clamp((this.whV||0)*.05,-.16,.16)*w;hr-=k*.35;P.h.x-=k*.16;py+=k*.4;hy+=k*.25});
    const pull=Math.sin(t*3.6);sw(pw.rope,w=>{lx=L(lx,.14,w);rx=L(rx,-.14,w);lz=L(lz,.20,w);rz=L(rz,-.16,w);P.h.y-=(.07+.02*pull)*w;P.h.z-=(.07+.05*pull)*w;sp=L(sp,-.10-.10*pull,w);lyw=L(lyw,.2,w);ryw=L(ryw,-.45,w)});
    sw(pw.cannon,w=>{lx=L(lx,.15,w);rx=L(rx,-.15,w);lz=L(lz,.20,w);rz=L(rz,-.14,w);P.h.y-=.07*w;P.h.z+=.03*w;hp+=.14*w;sp=L(sp,.16,w);ryw=L(ryw,-.4,w)});
    sw(pw.sit,w=>{P.h.y=L(P.h.y,-.37,w);P.h.z=L(P.h.z,-.12,w);lz=L(lz,.30,w);rz=L(rz,.36,w);lx=L(lx,.15,w);rx=L(rx,-.13,w);sp=L(sp,.10+.01*br,w);hp+=-.12*w});
    sw(pw.lean,w=>{P.h.z=L(P.h.z,-.10,w);P.h.y-=.02*w;hp-=.10*w;sp=L(sp,.0,w);lz=L(lz,.10,w);rz=L(rz,.22,w)});
    E(P,0,hp,hy,hr);E(P,1,sp*.6,-hy*.4,-hr*.7+cr*.3);E(P,2,sp*.6+.012*br,-hy*.5,-hr*.5+cr*.4+.01*sl);E(P,3,-sp*.4+.05,0,cr*-.4);E(P,4,-sp*.5-.05+.02*Math.sin(t*.53),.07*Math.sin(t*.29+sd*2)*rel,-cr*.4);
    P.h.y=Math.min(P.h.y,.0);if(this.fid)this.fidget(P,dt);W[0].copy(P.q[0]);X[0].copy(BP[0]).add(P.h);
    L_.set(lx,.104,lz-.04);R_.set(rx,.104+lift,rz-.04);const bk=atk||this.dw>.1?.32*stp+.10*this.dw:0;if(bk>0){L_.y+=.085*Math.sin(bk);}
    {const F=this.fT;F[0].x=L_.x;F[0].y=L_.y;F[0].z=L_.z;F[0].yaw=lyw;F[0].p=bk;F[1].x=R_.x;F[1].y=R_.y;F[1].z=R_.z;F[1].yaw=ryw;F[1].p=0;/*wA idle*/idleBody(this,P,t,F)}
    for(const s of['L','R']){const k=I[s];const g_=this.ig,ru=g_?.u||0,n1=Math.sin(t*.43+k.x*1.7+sd)*.5+Math.sin(t*.71+k.x)*.5;E(P,k.sh,0,0,k.x*(.014*br+.10*ru));E(P,k.u,.045+.020*n1-.03*ru,-k.x*.06,k.x*(this.coat?.115:.090)+k.x*.008*br);E(P,k.f,-.30-.030*n1,-k.x*.10,0);E(P,k.h,-.04,0,k.x*.05);fist(P,s,.30+.03*n1)}/*wA idle*/idleArms(this,P)}
  jump(P,s){P.id();const a=this.airT,up=smooth(.42,.05,a),run=sat(this.v/4),d=smooth(.35,.75,a);P.h.set(0,.0,0);E(P,0,.08+.08*run,0,0);E(P,1,.06*up,0,0);E(P,2,.05*up,.06,0);E(P,3,0,0,0);E(P,4,-.10+.12*d,0,0);
    E(P,I.L.th,lerp(-.50,-1.05-.15*run,up),.05,.05);E(P,I.L.s,lerp(.55,1.15,up),0,0);E(P,I.L.ft,lerp(.10,.45,up),0,0);
    E(P,I.R.th,lerp(-.22,.32,up)+.15*run*up,-.05,-.05);E(P,I.R.s,lerp(.42,.62,up),0,0);E(P,I.R.ft,lerp(.15,.70,up),0,0);
    for(const q of['L','R']){const k=I[q];E(P,k.sh,0,0,k.x*.08);E(P,k.u,lerp(-.25,q==='L'?.55:-.75,up),0,k.x*lerp(.75,.45,up));E(P,k.f,-.75,0,0);E(P,k.h,0,0,0);fist(P,q,.35)}}
  arms(P,t,dt,s,pw,wm,atk){const br=Math.sin(t*1.55),still=(1-wm)*(1-this.air),busy=Math.max(pw.helm,pw.rope,pw.cannon,pw.sit,pw.lean);let f=still*(1-busy)*(1-pw.talk)*(1-this.nt);
    const sx=P.h.x;
    // hands hang; now and then they find something to do
    if(this.dead<=0&&this.role!=='captain')idleBits(this,P,f*(1-this.dw)*(1-(this.drT>=0||this.shT>=0?1:0)),t,dt);
    if(pw.talk>.01){const w=pw.talk*(1-this.dw);const g=Math.sin(t*2.1)*.6+Math.sin(t*3.7+1)*.4;_p.set(-.27+.05*g,1.18+.07*Math.sin(t*2.6),.34+.04*g);_hq.setFromEuler(_e.set(-1.35,.5,-.7+.3*g,'YXZ'));pB.set(-.6,-.8,-.4);armIK(P,'R',_p,pB,_hq,w,.12);EM(P,4,.05*Math.sin(t*2.6),.06*g*w,0)}
    if(pw.sit>.01)for(const q of['L','R']){const k=I[q];_p.set(k.x*.15,.60,.30);_hq.setFromEuler(_e.set(-1.25,-k.x*.3,-k.x*.7,'YXZ'));pB.set(k.x*.8,-.2,-.7);armIK(P,q,_p,pB,_hq,pw.sit,.25)}
    if(pw.lean>.01){for(const q of['L','R']){const k=I[q];_p.set(-k.x*.115,1.205+(q==='L'?.035:-.02),.30+(q==='L'?.03:0));pB.set(k.x*.9,-.55,.1);armIK(P,q,_p,pB,null,pw.lean,.4)}}
    // working poses, external IK targets
    if(s.wheel){helmHands(this,dt,s.wheel,this.wL||(this.wL=new V3()),this.wR||(this.wR=new V3()))}const ex=s.wheel?[this.wL,this.wR]:[s.ikL,s.ikR],pull=Math.sin(t*3.6);for(let i=0;i<2;i++){const q=i?'R':'L',k=I[q],on=ex[i]&&this.dead<=0;this.ika[i]=damp(this.ika[i],on?1:0,14,dt||.016*0);if(dt===0&&on)this.ika[i]=1;const T=i?this.tr:this.tl;if(on){T.copy(ex[i]);if(this.yo)T.applyAxisAngle(_a.set(0,1,0),-this.yo)}
      const w=this.ika[i];if(busy>.01&&w<.99){let ww=0;if(pw.rope>.01){_p.set(k.x*.03,(i?1.62:1.24)+.13*pull*(i?-1:-.6),.36-.03*pull);ww=pw.rope}else if(pw.helm>.01){_p.set(k.x*.46,1.22,.72);ww=pw.helm}else if(pw.cannon>.01){i?_p.set(-.26,1.12,.42):_p.set(.24,1.02,.46);ww=pw.cannon}
        if(ww>0){pB.set(k.x*.7,-.8,-.35);if(pw.cannon>.01&&i){kB.set(.10,.35,.93);kE.set(0,-1,.3);bladeQ(qR,kE,kB);armIK(P,q,_p,pB,qR,ww,1)}else armIK(P,q,_p,pB,null,ww,1)}}
      if(w>.01){fk1(P,k.sh);fk1(P,k.u);_c.copy(T).sub(X[k.u]);const far=_c.length()-.60;if(far>0){} pB.set(k.x*.62,-.85,-.30);armIK(P,q,T,pB,null,w,1)}}
    // weapon arm
    const ds_=this.ds&&this.ds.s>=0,w=ds_?this.inHand?1:0:Math.max(this.dw,atk?1:0)*(1-this.air*(this.inHand?0:.4));if(w>.01&&this.dead<=0&&!holdArms(this,P,t,dt,s,w,atk,kH,kB,kE,wm)){const S=this.S;if(!atk){kH.set(S[10],S[11],S[12]).lerp(BLOCK.h,this.bw);kB.set(S[13],S[14],S[15]).normalize().lerp(BLOCK.b,this.bw);kE.set(S[16],S[17],S[18]).lerp(BLOCK.e,this.bw);const c=Math.cos(TAU*(this.ph+.5));
        const m=wm*(1-this.bw)*(1-this.aim*.8);kH.y+=.006*br+m*(-.06+.02*c);kH.z+=m*(-.06+.07*c);kH.x-=.05*m;kB.y+=.03*Math.sin(t*1.3)}
      kH.x+=P.h.x;kH.y+=P.h.y*.8;kH.z+=P.h.z+.17*this.nw.crouch;bladeQ(qR,kE,kB);pB.set(-.75,-.75,-.25);if(this.stn==='rifle')pB.set(-.95,-.35-.1*this.aim,-.2);armIK(P,'R',kH,pB,qR,w,1);
      const aD=this.atkD,lw=S[25]*(1-this.bw)*(this.arm&&this.arm.gun==='long'?1:1-.6*wm);
      if(this.arm&&this.arm.gun==='long'&&this.stn==='rifle'){const c=Math.cos(L_A),q=Math.sin(L_A);_D.copy(kE).addScaledVector(kB,-kE.dot(kB)).normalize();_U.copy(_D).multiplyScalar(-q).addScaledVector(kB,c);_D.multiplyScalar(c).addScaledVector(kB,q);const F=this.arm.fore.length()*(.98-.10*this.aim);_p.copy(kH).addScaledVector(_D,F).addScaledVector(_U,-.012);_a.set(-.55,.82,0).addScaledVector(_D,.0);basisQ(_lq,_a,_D).multiply(GRIP.L.qi);pB.set(S[22],S[23],S[24]);armIK(P,'L',_p,pB,_lq,w,.85)}
      else if(aD&&aD.lk){const e=smooth(0,.14,this.atkT)*(1-smooth(DU(aD)-.28,DU(aD),this.atkT));_p.copy(kH).addScaledVector(kB,aD.lk);basisQ(_lq,_a.set(-.75,0,.2).addScaledVector(kE,.6),kB).multiply(GRIP.L.qi);pB.set(.8,-.6,-.2);if(lw>.01&&e<1)this._left(P,lw*w);armIK(P,'L',_p,pB,_lq,e*w,1)}
      else if(lw>.01){if(aD&&aD.ls){const e=smooth(0,aD.hit[0],this.atkT)*(1-smooth(aD.lsOff??DU(aD)-.30,DU(aD),this.atkT));_wk.set(S);_wk[19]=lerp(S[19],aD.ls[0],e);_wk[20]=lerp(S[20],aD.ls[1],e);_wk[21]=lerp(S[21],aD.ls[2],e);this._left(P,Math.max(lw,e)*w,_wk)}else this._left(P,lw*w)}
      else if(this.bw>.01||atk){const l=Math.max(this.bw,atk?.8:0)*still;_p.set(.34,1.12,.12);pB.set(.8,-.5,-.6);armIK(P,'L',_p,pB,null,l*.8,.5)}}
    if(this.id_?.n)idleTouch(this,P,dt);if(this.ds&&this.ds.s>=0||this.rhM||this.rhW||this.pd?.aw>0||this.bkT>0){fk(P,0,5);reachHilt(this,P,dt)}}
  _left(P,w,S=this.S){_p.set(S[19]+P.h.x,S[20]+P.h.y*.8,S[21]+P.h.z);pB.set(S[22],S[23],S[24]);if(S[33]>.5)basisQ(_lq,_a.set(S[27],S[28],S[29]),_w.set(S[30],S[31],S[32])).multiply(GRIP.L.qi);armIK(P,'L',_p,pB,S[33]>.5?_lq:null,w,S[26])}
  /** fingers, face, and the light dangling things */
  fine(P,dt,t){const B=this.bones,c=P.c;for(let s=0;s<2;s++){const q=s?FQ.R:FQ.L,k=clamp(c[s],-.2,1.15),i=k*(1-c[s+2]);
      for(let j=0;j<9;j+=3){const m=1+j*.02;B[q.f+j].quaternion.setFromAxisAngle(q.ax,k*1.40*m);B[q.f+j+1].quaternion.setFromAxisAngle(q.ax,k*1.60);B[q.f+j+2].quaternion.setFromAxisAngle(q.ax,k*.95)}B[q.i+0].quaternion.setFromAxisAngle(q.ax,i*1.36);B[q.i+1].quaternion.setFromAxisAngle(q.ax,i*1.58);B[q.i+2].quaternion.setFromAxisAngle(q.ax,i*.9);
      const u=sat(k);B[q.t].quaternion.identity().slerp(q.t0,u);B[q.t+1].quaternion.identity().slerp(q.t1,u)}
    // blinking, gaze, speech and effort
    this.blT=(this.blT??1+this.r()*3)-dt;if(this.blT<-.16)this.blT=1.4+this.r()*4;const bl=this.blT<0?Math.sin(PI*sat(-this.blT/.16)):0,dead=0,sq=Math.max(bl,dead,c[5]);
    this.gz=(this.gz??0)-dt;if(this.gz<0){this.gz=.5+this.r()*2.2;this.gx=(this.r()-.5)*.34;this.gy=(this.r()-.5)*.14}this.ex=damp(this.ex||0,clamp(this.gx+this.ly*.25+c[6],-.55,.55),26,dt);this.ey=damp(this.ey||0,clamp(this.gy-this.lp*.2+c[7],-.35,.35),26,dt);
    _q.setFromEuler(_e.set(this.ey,this.ex,0,'YXZ'));B[BI.eyL].quaternion.copy(_q);B[BI.eyR].quaternion.copy(_q);_q.setFromEuler(_e.set(sq*.74+this.ey*.5,0,0,'YXZ'));B[BI.liL].quaternion.copy(_q);B[BI.liR].quaternion.copy(_q);
    const tk=this.pw.talk>.3?.10*Math.max(0,Math.sin(t*9.3)*Math.sin(t*3.1+1)+.25):0,ef=this.atkD?.10:0;this.jw=damp(this.jw||0,Math.max(c[4]*.42,tk*this.pw.talk,ef,this.ht<.5?.22:0),18,dt);B[BI.jaw].quaternion.setFromEuler(_e.set(this.jw,0,0));
    // springs: angle pairs driven by the body's own acceleration, wind and gravity
    if(this.dist>18&&dt>0)return;const g=this.group,p=g.position,S=this.SQ;if(this.px===undefined||dt===0){this.px=p.x;this.pz=p.z;this.py=p.y;this.pyw=g.rotation.y;this.ux=this.uz=this.uy=0}
    if(dt>0){const id=1/dt;let vx=(p.x-this.px)*id,vz=(p.z-this.pz)*id,vy=(p.y-this.py)*id;if(vx*vx+vz*vz>200)vx=vz=vy=0;const cy=Math.cos(g.rotation.y),sy=Math.sin(g.rotation.y),lx=vx*cy-vz*sy,lz=vx*sy+vz*cy,yw=clamp(angW(g.rotation.y-this.pyw)*id,-8,8);this.px=p.x;this.pz=p.z;this.py=p.y;this.pyw=g.rotation.y;
      const ax_=clamp((lx-this.ux)*id,-30,30),az_=clamp((lz-this.uz)*id,-30,30),ay_=clamp((vy-this.uy)*id,-30,30);this.ux=lx;this.uz=lz;this.uy=vy;const wd=TG.uWind.value,wx=(wd.x*cy-wd.y*sy)*.5,wz=(wd.x*sy+wd.y*cy)*.5,bob=Math.sin(TAU*2*this.ph)*sat(this.v/3),hitK=this.ht<.12?1:0;
      const spr=(i,k,d,tx,tz)=>{const o=i*4;S[o+2]+=((tx-S[o])*k-S[o+2]*d)*dt;S[o+3]+=((tz-S[o+1])*k-S[o+3]*d)*dt;S[o]=clamp(S[o]+S[o+2]*dt,-1.3,1.3);S[o+1]=clamp(S[o+1]+S[o+3]*dt,-1.3,1.3)};
      // x: swing about X (+ = lower end goes back), z: about Z (+ = lower end to +X)
      const fl=(q)=>Math.sin(t*5.3+q*2.1)*.6+Math.sin(t*8.7+q)*.4,Lz=lz*.045,Lx=lx*.04;
      for(let i=0;i<2;i++)spr(i,60-i*14,6.5,Lz+az_*.028-wz*(.12+.10*fl(i))-.10*bob+hitK*.8,-Lx-ax_*.028+wx*(.12+.10*fl(i+3))-yw*.09*(i?1:.8)-.12);
      spr(2,170,9,-(Lz*.8+az_*.020-wz*.10*(1+fl(5))+.10*bob+hitK*.7)+ay_*.006,(Lx+ax_*.02)+yw*.05+.03*fl(7));spr(3,95,6,-(Lz*1.1+az_*.030-wz*.16*(1+fl(6))+.16*bob+hitK)+ay_*.012,(Lx+ax_*.03)+yw*.09+.05*fl(8));
      const cp=_e.setFromQuaternion(W[2],'YXZ'),cx_=cp.x,cz_=cp.z;spr(4,120,4.5,clamp(-cx_,-1.2,.06)+Math.min(0,az_*.02)+.08*bob*(cx_>.05?1:.3),-cz_-yw*.05-ax_*.02);spr(5,85,5,Lz*.4+az_*.02+.16*bob,-ax_*.02-yw*.04)}
    for(let i=0;i<6;i++)B[SP[i]].quaternion.setFromEuler(_e.set(S[i*4],0,S[i*4+1],'YXZ'))}
  cloth(P,dt,v,t){const B=this.bones,G=this.G.bp,sa=this.sa,sv=this.sv,iq=_q3.copy(W[0]).invert(),wom=this.role==='townswoman',n=NCH;
    _d.set(0,-1,0).applyQuaternion(iq);if(this.inW>.01)_d.lerp(_c.set(0,-1,.12*Math.sin(t*2.1)),this.inW*.82).normalize();/* cloth floats along the body in water */const dead=this.dead>0?smooth(.1,.6,this.dead):this.sta==='down'||this.sta==='die'?1:0,wind=v>.1?.5:1;
    let awx=-this.loco.dx*v,awz=-this.loco.dz*v;const awcx=this.loco.acc*this.loco.dx,awcz=this.loco.acc*this.loco.dz;if(this.wnd&&this.group.parent){const e=this.group.matrixWorld.elements,s=1/(Math.hypot(e[8],e[10])||1);awx+=(this.wnd.x*e[10]-this.wnd.z*e[8])*s*.8;awz+=(this.wnd.x*e[8]+this.wnd.z*e[10])*s*.8}const awl=Math.hypot(awx,awz),wal=this.ac&&this.ac.a.held&&this.ac.o.d&&this.ac.n!=='rope'?clamp((this.ac.o.d-P.h.z-.235)/.52,.02,.6):9;
    for(let i=0;i<n;i++){const a=(i+.5)/n*TAU,dx=Math.sin(a),dz=Math.cos(a),r0=wom?.165:.165,back=sat(-dz);let need=0;
      for(let q=0;q<2;q++){const k=q?I.R:I.L;for(let m=0;m<2;m++){if(m===0)_p.copy(X[k.s]).sub(X[0]);else{if(!wom&&dz>-.3)continue;_p.copy(X[k.s]).lerp(X[k.ft],wom?.8:.14).sub(X[0])}_p.applyQuaternion(iq);const px=_p.x,pz=_p.z-.007,h=px*dx+pz*dz,l=Math.abs(px*dz-pz*dx),rd=wom?.14:.152,w=.28;if(l>w||h<0)continue;
          const dep=Math.max(.16,.16-_p.y),ang=Math.atan2(h+rd*Math.sqrt(1-l*l/(w*w))-r0,Math.max(.09,dep-.055))-(wom?.22:.16);if(ang>need)need=ang}}
      need=Math.min(need,1.45);const wl=wal<1&&dz>.2?Math.max(need,Math.asin(Math.min(1,wal/dz))):9;/* a wall in front of him: the tails of the coat stay on his side of it, but always over his knees */const g=clamp(Math.asin(clamp(_d.x*dx+_d.z*dz,-1,1)),-.5,.9);const aw=awx*dx+awz*dz,aq=clamp(aw*Math.abs(aw)*.0070,-.06,.30);let tg=aq*(1+.07*Math.sin(t*(2.6+awl*.4)+i*1.3))-.006*(awcx*dx+awcz*dz)+g*(dead?.12:.55)+.007*wind*Math.sin(t*1.3+i*1.7)+sat(v/5)*.02*Math.sin(TAU*this.ph*2+i)*back+this.air*.12*(1-Math.exp(-this.airT*3))+Math.abs(this.ck||0)*.08;
      const lim=dead?-.05:-.06;tg=Math.max(tg,lim,need);tg=Math.min(tg,wl);sv[i]=clamp(sv[i]+((tg-sa[i])*(dt>0?95:0)-sv[i]*21)*Math.min(dt,.033),-5,5);sa[i]+=sv[i]*dt;if(dt===0)sa[i]=tg;if(sa[i]<need-.02){sa[i]=need-.02;if(sv[i]<0)sv[i]=0}if(sa[i]<lim)sa[i]=lim;if(sa[i]>wl){sa[i]=wl;if(sv[i]>0)sv[i]=0}}
    for(let i=0;i<n;i++){const a=(i+.5)/n*TAU,c=(sa[i]*2+sa[(i+1)%n]*.5+sa[(i+n-1)%n]*.5)/3,m=Math.max(c,sa[i]*.92);_p.set(-Math.cos(a),0,Math.sin(a));B[BI.ska0+i].quaternion.setFromAxisAngle(_p,m);B[BI.skb0+i].quaternion.setFromAxisAngle(_p,clamp(-m*(Math.cos(a)>.2?.10:.36)+sv[i]*-.018,-.6,.12))}
    // scabbard rides on the left hip, pushed out by the coat
    const so=Math.max(0,(sa[1]+sa[2])*.5),held=this.scw=damp(this.scw||0,this.drv&&this.drv.to&&this.drv.arm===false?1:0,this.sta==='die'?2.5:9,dt),low=sat(-P.h.y/.42);/* someone has him from behind: it hangs straight, then out to the side as he kneels */B[BI.scab].quaternion.setFromEuler(_e.set((dead?.45*dead*(1-held):0)-.62*held*(1-low)+.10*sat(v/5),-held*(.35+.75*low),so*.75+.02,'YXZ'));if(this.armed){if(dead>0||held>.01)hangSet(this,.45*dead*(1-held)-.62*held*(1-low),so*.75+.02);else{hangStep(this,dt,so*.70);swingQ(this,B[BI.scab].quaternion)}}
    // queue & ribbons: hang straight whatever the head does, bounce with the step
    const T=this.tail;_e.setFromQuaternion(_q2.copy(W[4]),'YXZ');const tp=clamp(-_e.x*.85,-.8,.5)+.14*sat(v/6)+(dead?-.2:0),bob=.05*sat(v/4)*Math.sin(TAU*2*this.ph);T[1]+=((tp+bob-T[0])*120-T[1]*12)*dt;T[0]+=T[1]*dt;if(dt===0)T[0]=tp;T[2]=damp(T[2],-_e.y*.0,6,dt);
    B[BI.tail0].quaternion.setFromEuler(_e.set(T[0]*.8,0,.03*Math.sin(t*1.1)));B[BI.tail1].quaternion.setFromEuler(_e.set(T[1]*.05+.05*sat(v/5),0,.05*Math.sin(t*1.3+1)*(.4+sat(v/4))));if(this.G.hood||this.role==='cultist')hoodSway(this,B,BI,W[4],dt,t,v,awx,awz,awcx,awcz)}
}
export { vaultPlan, vaultStyle, vaultReach, vaultSee, vaultWord, vaultRead, vaultPick, vaultArm } from './human_vault.js';
export const _dbg={A:()=>A,BP,UPD,BI,get W(){return WLK},GEO,X,I,fk,NVAR,lowest};
export { _wdbg as _wdbg2 } from './human_wear.js';
