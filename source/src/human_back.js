// Heavy weapons on the back. A greatsword or a great axe hangs to the right behind him, hilt up beside the shoulder, flat against whatever he wears. A slim harness carries it:
// a strap over the right shoulder and under the left arm, a stiff tongue of leather behind the weapon, and a holder that is open to the outside:
//   greatsword: a short boot that takes the last 40 cm of the blade, and an open pair of brass jaws at its root. axe: a cradle for the head, and the same jaws round the haft.
// So an arm can really draw it: straight up until the point has left the boot (the head its cradle), then it comes away backwards out of the jaws and over the shoulder.
// The cloak lies UNDER all that: pressed flat where weapon, tongue and strap run, free below and beside them (press(), called by the cloth in human_wear_rig.js).
import * as THREE from 'three';
import { clamp, sat, lerp, smooth, damp } from './util.js';
import { kit } from './human_clips.js';
import { Kit, grid, tube, TM, geoKey } from './arms.js';
import { eB, elbowMix, keepT } from './human_hang.js';
import { SK_TOP } from './human_dress.js';
const V3=THREE.Vector3,Q4=THREE.Quaternion,M4=THREE.Matrix4,PI=Math.PI,TAU=PI*2,sin=Math.sin,cos=Math.cos,STEEL=0,BRASS=1,HIDE=10;
// ---------------------------------------------------------------- outline of a weapon, 4 cm at a time along its length
const V0=-.50,DV=.04,NB=40,MARG=.120,SLOPE=.45,SH=new Map(),bin=v=>clamp(Math.floor((v-V0)/DV),0,NB-1);
const fresh=()=>({lo:new Float32Array(NB).fill(9),hi:new Float32Array(NB).fill(-9),zi:new Float32Array(NB).fill(-9),zo:new Float32Array(NB).fill(9)});
const put=(S,v,u,z)=>{const b=bin(v);if(u<S.lo[b])S.lo[b]=u;if(u>S.hi[b])S.hi[b]=u;if(z>S.zi[b])S.zi[b]=z;if(z<S.zo[b])S.zo[b]=z};
/** the same outline with a rim of MARG all round: what the cloth has to look at */
const widen=S=>{const o=fresh(),n=Math.ceil(MARG/DV);for(let i=0;i<NB;i++)for(let j=-n;j<=n;j++){const k=i+j;if(k<0||k>=NB||S.hi[k]<S.lo[k])continue;o.lo[i]=Math.min(o.lo[i],S.lo[k]-MARG);o.hi[i]=Math.max(o.hi[i],S.hi[k]+MARG);o.zi[i]=Math.max(o.zi[i],S.zi[k])}return o};
export function outline(arm){const key=arm.id+'|'+(geoKey(arm.id,arm.parts)||'');let S=SH.get(key);if(S)return S;const p=arm.mesh.geometry.attributes.position,I=arm.mesh.geometry.index.array;S=fresh();
  // along every edge, so that long faces leave no gaps
  for(let i=0;i<I.length;i+=3)for(let e=0;e<3;e++){const a=I[i+e],b=I[i+(e+1)%3],y0=p.getY(a),y1=p.getY(b),n=1+Math.ceil(Math.abs(y1-y0)/DV*1.5);for(let k=0;k<=n;k++){const t=k/n;put(S,lerp(y0,y1,t),lerp(p.getX(a),p.getX(b),t),lerp(p.getZ(a),p.getZ(b),t))}}
  S.key=key;S.wide=widen(S);SH.set(key,S);return S}
// ---------------------------------------------------------------- tongue, boot or cradle, jaws: in the space of the weapon. +Z is the side of his back
const DK={c:0x2a1a10,t:HIDE,ro:.6},LE={c:0x3b2516,t:HIDE,ro:.52},BR={c:0xb98a3e,t:BRASS,ro:.30,me:1},PL=.0165;/* inner face of the tongue */
export function holderGeo(arm,H){const S=outline(arm),K=new Kit(),axe=arm.id==='axe'||H.gy!==undefined,[y0,len]=H.ch,y1=y0+len,W=y=>{const b=bin(y);return S.hi[b]<S.lo[b]?[-.03,.03]:[S.lo[b],S.hi[b]]},HS=fresh();
  const bar=(ya,yb,x0,x1,z0,z1,o,n=10)=>K.add(grid(16,n+2,(u,v)=>{const q=clamp((v*(n+2)-1)/n,0,1),e=v<=0||v>=1?0:1,y=lerp(ya,yb,q),a=u*TAU,c=cos(a),s=sin(a),cx=(x0(y)+x1(y))/2,w=(x1(y)-x0(y))/2;for(let k=0;e&&k<1;k++)put(HS,y,cx+w*Math.sign(c||1)*Math.abs(c)**.35,z1);return[cx+w*e*Math.sign(c)*Math.pow(Math.abs(c),.45),y,(z0+z1)/2+(z1-z0)/2*e*Math.sign(s)*Math.pow(Math.abs(s),.45)]}),o);
  const jaw=(y,r0,r1,z)=>{/* two brass fingers from the tongue round both sides, open to the outside */for(const s of[-1,1]){const x=s<0?r0-.005:r1+.005;K.add(tube([[x*.55+(r0+r1)*.225,y,PL-.004],[x,y,PL-.006],[x+s*.004,y,0],[x-s*.004,y,-z-.006],[x-s*.011,y,-z-.010]],t=>.0060-.0018*t,14,7,{fl:1.9}),BR);K.add(new THREE.SphereGeometry(.0070,8,6),{...BR,m:TM([x-s*.011,y,-z-.010])});put(HS,y,x+s*.008,PL)}for(const s of[-1,1])K.add(new THREE.SphereGeometry(.0052,8,6),{...BR,m:TM([lerp((r0+r1)/2,s<0?r0:r1,.35),y,PL-.006],[0,0,0],[1,1,.6])})};
  if(!axe){// tongue from the jaws to the boot, a little wider than the fuller
    bar(.105,y0+.06,()=>-.026,()=>.026,.0085,PL,LE,14);jaw(.170,W(.17)[0],W(.17)[1],.007);
    const wx=(y,e)=>{const[a,b]=W(Math.min(y,arm.tip?arm.tip.y-.05:y)),q=smooth(y1-.055,y1+.004,y);return[lerp(a-e,-.010,q),lerp(b+e,.010,q)]},skin=(a,b,e,z,o,n)=>bar(a,b,y=>wx(y,e)[0],y=>wx(y,e)[1],-z,z>PL?z:PL-.001,o,n);
    skin(y0,y1+.006,.0060,.0105,{...LE,sh:(x,y)=>.84+.16*sin(y*70)},26);skin(y0-.006,y0+.045,.0085,.0130,BR,4);skin(y1-.075,y1+.008,.0080,.0125,BR,8);K.add(new THREE.SphereGeometry(.0085,10,8),{...BR,m:TM([0,y1+.012,0])});skin(y0+.17,y0+.195,.0080,.0125,DK,3)}
  else{// a shield of hard leather behind the head, a lip under its end, a pair of jaws at the neck of the haft
    const hx=y=>W(y),z0=Math.max(...[...Array(NB)].map((_,i)=>{const y=V0+DV*(i+.5);return y>y0-.05&&S.zi[i]>-1?S.zi[i]:0})),ZP=z0+.003;K.back=ZP+.007;const Z2=ZP+.0075;
    bar(.19,y0+.05,()=>-.024+.02,()=>.024+.02,ZP,Z2,LE,12);bar(y0,y1+.014,y=>{const q=(y-y0)/len;return lerp(-.030,-.052,smooth(0,.4,q))+.030*smooth(.80,1.02,q)},y=>{const q=(y-y0)/len;return lerp(.050,.112,smooth(0,.45,q))-.055*smooth(.72,1.02,q)},ZP,Z2,{...LE,sh:(x,y)=>.86+.14*sin(y*60)},14);
    const ye=(arm.mesh.geometry.boundingBox||(arm.mesh.geometry.computeBoundingBox(),arm.mesh.geometry.boundingBox)).max.y,xe=.026;
    K.add(tube([[xe-.0,y1-.03,Z2-.004],[xe,Math.max(ye,y1)+.012,ZP-.004],[xe,Math.max(ye,y1)+.016,0],[xe,Math.max(ye,y1)-.004,-z0-.004],[xe,Math.max(ye,y1)-.03,-z0-.008]],t=>.0105-.003*t,18,8,{fl:2.3}),BR);
    for(const y of[.30]){const[a,b]=W(y);jaw(y,a,b,.022)}for(let i=0;i<NB;i++)if(HS.zi[i]>-9)HS.zi[i]=Z2}
  const w=widen(HS);return{geo:K.geo(),y0,len,back:true,out:HS,wide:w}}
// ---------------------------------------------------------------- how it lies: measured on the clothes themselves, so any coat, plate or pack will do
const FIT=new WeakMap(),dep=new Float32Array(NB);
/** the bone a vertex hangs on for the most part */
const boneOf=(J,W,i)=>{const o=i*4;let b=0;for(let k=1;k<4;k++)if(W[o+k]>W[o+b])b=k;return J[o+b]};
const TRUNK=BI=>{const s=new Uint8Array(256);for(const n of['hips','spine','chest'])s[BI[n]]=1;for(const n in BI)if(/^ck\d[01]$/.test(n))s[BI[n]]=2;else if(/^ska/.test(n))s[BI[n]]=1;return s};let TR=null;
/** frame of the weapon on the chest: {X,Y,Z,o}. Z points into his back */
export function backBase(h,H,arm){const K=kit(),t=H.tilt,yx=sin(t),yy=-cos(t),xx=-cos(t),xy=-sin(t),S=outline(arm),HO=h.hR,g=h.mesh.geometry,ox=H.o[0],oy=H.o[1];TR??=TRUNK(K.BI);let M=FIT.get(g);if(!M)FIT.set(g,M=new Map());const key=S.key;let F=M.get(key);
  if(!F){dep.fill(-9);const p=g.attributes.position.array,J=g.attributes.skinIndex.array,Wt=g.attributes.skinWeight.array,n=p.length/3;let ck=0;
    for(let i=0;i<n;i++){const z=p[i*3+2];if(z>.02)continue;const k=TR[boneOf(J,Wt,i)];if(!k)continue;const dx=p[i*3]-ox,dy=p[i*3+1]-oy,v=dx*yx+dy*yy;if(v<V0||v>1.10)continue;const u=dx*xx+dy*xy,b=bin(v);let lo=9,hi=-9;for(let j=-1;j<=1;j++){const q=b+j;if(q<0||q>=NB)continue;lo=Math.min(lo,S.lo[q],HO.out.lo[q]);hi=Math.max(hi,S.hi[q],HO.out.hi[q])}if(u<lo-.02||u>hi+.02)continue;if(-z>dep[b])dep[b]=-z}
    // the flattest line that stays outside all of it
    const gap=h.cloak?.036:.007;let best=1e9,k0=0,z0=.15;for(let k=-.26;k<=.301;k+=.02){let z=-9,sm=0,c=0;for(let b=0;b<NB;b++)if(dep[b]>-9)z=Math.max(z,dep[b]+gap+Math.max(S.zi[b],HO.out.zi[b],0)-k*(V0+DV*(b+.5)));for(let b=0;b<NB;b++)if(dep[b]>-9&&V0+DV*b>.05){sm+=z+k*(V0+DV*(b+.5))-dep[b];c++}sm=sm/(c||1)+Math.abs(k-.02)*.04;if(sm<best){best=sm;k0=k;z0=z}}
    F={k:k0,z:z0};M.set(key,F)}
  const Y=new V3(yx,yy,-F.k).normalize(),X=new V3(xx,xy,0);X.addScaledVector(Y,-X.dot(Y)).normalize();return{Y,X,Z:new V3().crossVectors(X,Y),o:new V3(ox,oy,-F.z)}}
// ---------------------------------------------------------------- the strap round the chest
const STR=new WeakMap(),NA=44,PA=new V3(-.100,1.492,.030),PB=new V3(.168,1.196,.045),STC=new V3().addVectors(PA,PB).multiplyScalar(.5),SD=new V3(PA.x-PB.x,PA.y-PB.y,0).normalize(),SN=new V3(-SD.y,SD.x,0),SW=.021;
/** {geo, r}: cut to the clothes he wears now */
export function strapGeo(h){const g=h.mesh.geometry,ck=!!h.cloak;let R=STR.get(g);if(R)return R;const K=kit();TR??=TRUNK(K.BI);const p=g.attributes.position.array,J=g.attributes.skinIndex.array,Wt=g.attributes.skinWeight.array,n=p.length/3,r=new Float32Array(NA),q=new Float32Array(NA);
  for(let i=0;i<n;i++){const x=p[i*3]-STC.x,y=p[i*3+1]-STC.y,o=x*SN.x+y*SN.y;if(Math.abs(o)>SW+.004)continue;const k=TR[boneOf(J,Wt,i)];if(!k)continue;const z=p[i*3+2]-STC.z,a=x*SD.x+y*SD.y,l=Math.hypot(a,z),b=((Math.round(Math.atan2(z,a)/TAU*NA)%NA)+NA)%NA;if(l<.32&&l>r[b]&&!(z<.02&&p[i*3+1]>1.525))r[b]=l}/* a high collar stands above it */
  for(let i=0;i<NA;i++)if(!r[i]){let a=1,b=1;while(a<NA&&!r[(i-a+NA)%NA])a++;while(b<NA&&!r[(i+b)%NA])b++;q[i]=lerp(r[(i-a+NA)%NA],r[(i+b)%NA],a/(a+b))||.17}else q[i]=r[i];
  /* one hook or spike does not lift it */for(let i=0;i<NA;i++)r[i]=Math.min(q[i],1.07*(q[(i+2)%NA]+q[(i+NA-2)%NA]+q[(i+3)%NA]+q[(i+NA-3)%NA])/4);q.set(r);for(let s=0;s<3;s++){for(let i=0;i<NA;i++)r[i]=Math.max(q[i],(q[(i+1)%NA]+q[(i+NA-1)%NA])/2);q.set(r)}
  /* a cloak lies between: over the back it clears the sheet as that was cut */
  if(ck&&h.cloak.r){const R0=h.cloak.r,far=new Float32Array(NA);for(let i=0;i<NA;i++)far[i]=q[i]+.018*smooth(.25,-.15,sin(i/NA*TAU));for(let i=0;i<R0.length;i+=3){const x=R0[i]-STC.x,y=R0[i+1]-STC.y,z=R0[i+2]-STC.z,o=Math.abs(x*SN.x+y*SN.y);if(o>.075||z>-.01)continue;const a=x*SD.x+y*SD.y,l=Math.hypot(a,z)+.014;if(l>.36)continue;const b=((Math.round(Math.atan2(z,a)/TAU*NA)%NA)+NA)%NA;for(let j=-3;j<=3;j++){const c=(b+j+NA)%NA;far[c]=Math.max(far[c],l-.0012*j*j)}}for(let s=0;s<3;s++){q.set(far);for(let i=0;i<NA;i++)far[i]=Math.max(q[i],(q[(i+1)%NA]+q[(i+NA-1)%NA])/2)}q.set(far)}
  const at=i=>{const a=i/NA*TAU,k=q[((i%NA)+NA)%NA]+.003;return[cos(a)*k,sin(a)*k,a]};const KT=new Kit(),bp=K.BP[2],P3=(i,o,e)=>{const[a,z]=at(i),l=Math.hypot(a,z);return[STC.x+SD.x*a*(1+e/l)+SN.x*o-bp.x,STC.y+SD.y*a*(1+e/l)+SN.y*o-bp.y,STC.z+z*(1+e/l)-bp.z]};
  KT.add(grid(NA,7,(u,v)=>{const j=Math.round(v*7),o=[-1,-1,-.86,.86,1,1,-1,-1][j]*SW,e=[0,.0035,.0055,.0055,.0035,0,0,0][j];return P3(Math.round(u*NA),o,e)}),{...LE,c:0x3a2415});for(const s of[-1,1])KT.add(grid(NA*2,2,(u,v)=>{const i=u*NA,f=Math.floor(i+1e-6),t=i-f,A=P3(f,s*SW*.74+(v-.5)*.0028,.0062),B=P3(f+1,s*SW*.74+(v-.5)*.0028,.0062);return[lerp(A[0],B[0],t),lerp(A[1],B[1],t),lerp(A[2],B[2],t)]}),{c:0x8a6a3c,t:HIDE,ro:.8});
  /* buckle and keeper on his breast */{const i=Math.round(NA*.25)-2,c=P3(i,0,.010),q0=[];for(const[s,o]of[[-1,-1.25],[1,-1.25],[1,1.25],[-1,1.25],[-1,-1.25]]){const A=P3(i+(s>0?1:-1),o*SW,.0085);q0.push(A)}KT.add(tube(q0,.0036,24,7),BR);KT.add(tube([P3(i-1,0,.009),c],.0026,6,6),BR);for(const j of[3,5,7])KT.add(new THREE.SphereGeometry(.0036,7,5),{...BR,m:TM(P3(i+j,0,.0058))})}
  // where it runs on his back, for the cloth: depth of its inner face at NZ places from the left side to the shoulder
  const zs=new Float32Array(NZ);for(let j=0;j<NZ;j++){const a=lerp(-.19,.19,j/(NZ-1));let z=-.02;for(let i=0;i<NA;i++){const A=at(i),B=at(i+1);if(A[1]>0&&B[1]>0)continue;const t=(a-A[0])/(B[0]-A[0]||1e-9);if(t>=0&&t<=1)z=Math.min(z,lerp(A[1],B[1],t))}zs[j]=z+STC.z-bp.z}
  R={geo:KT.geo(),zs};STR.set(g,R);return R}
const NZ=9;
// ---------------------------------------------------------------- every frame
const _a=new V3(),_b=new V3(),_c=new V3(),_q=new Q4(),_e=new THREE.Euler();
/** it stands off from him by itself when a leg, the seat of his breeches or the tails of his coat come up behind. d: what hangs (human_hang.js) */
export function backStep(h,d,dt){const K=kit(),{W,X,I,BP}=K,H=h.hH,B=h.hB,S=h.hR.out,O=outline(h.hol),here=h.hol!==h.arm||!h.inHand,s=h.ds?h.ds.s:-1,on=here||h.hol===h.arm&&s>=0&&(h.ds.dir<0?s<2.95:s<1.9);let need=0;_q.copy(W[2]).conjugate();const px=B.o.x+B.Y.x*H.p,py=B.o.y+B.Y.y*H.p,pz=B.o.z+B.Y.z*H.p,cl=h.cloak?.032:.004;
  const look=(R)=>{/* _a: middle of something round, group space */_a.sub(X[2]).applyQuaternion(_q).add(BP[2]);_a.x-=px;_a.y-=py;_a.z-=pz;const v=_a.x*B.Y.x+_a.y*B.Y.y+_a.z*B.Y.z;if(v<.25)return;const b=bin(v+H.p),u=_a.x*B.X.x+_a.y*B.X.y;let lo=S.lo[b],hi=S.hi[b],zi=S.zi[b];if(on){lo=Math.min(lo,O.lo[b]);hi=Math.max(hi,O.hi[b]);zi=Math.max(zi,O.zi[b])}if(hi<lo)return;const e=u<lo?lo-u:u>hi?u-hi:0;if(e>=R)return;const n=_a.x*B.Z.x+_a.y*B.Z.y+_a.z*B.Z.z,q=zi+Math.sqrt(R*R-e*e)+cl-n;if(q>0)need=Math.max(need,q/v)};
  const th=Math.max(0,(h.G.thick||.02)-.02);for(let i=0;i<2;i++){const k=i?I.R:I.L;_a.copy(X[k.th]);_a.y+=.02;look(.112+th*.4);for(let j=1;j<=3;j++){_a.lerpVectors(X[k.th],X[k.s],j/3);look(lerp(.106,.075,j/3)+th*.3)}for(let j=1;j<=3;j++){_a.lerpVectors(X[k.s],X[k.ft],j/3);look(.066)}_a.copy(X[k.to]);look(.055)}
  if(h.coat&&h.sa){const N=h.sa.length;for(let j=-2;j<=2;j++){const i=((N/2|0)+j+N)%N,q=(i+.5)/N*TAU,sn=sin(q),cs=cos(q),w=Math.max(h.sa[i],(h.sa[i]*2+h.sa[(i+1)%N]*.5+h.sa[(i+N-1)%N]*.5)/3);for(let r=1;r<=3;r++){const l=.05+.17*(r-1);_a.set(sn*(.17+sin(w)*l),SK_TOP-.01-BP[0].y-cos(w)*l,.045+cs*(.15+sin(w)*l)-BP[0].z).applyQuaternion(W[0]).add(X[0]);look(.048)}}}
  need=Math.min(need,.55);const x=d.x;if(dt<=0){d.x=need;d.vx=0}else{/* a stiff thing on a strap: quickly out of the way, back with one small nod */const N=Math.max(1,Math.ceil(dt*120)),q=dt/N;for(let i=0;i<N;i++){d.vx+=((need-d.x)*(need>d.x?900:260)-d.vx*(need>d.x?58:26))*q;d.x+=d.vx*q}if(d.x<need*.9){d.x=need*.9;if(d.vx<0)d.vx=0}}
  d.z=damp(d.z,0,6,dt);d.r=0;/* a long gun slung under it needs its own room */{const g=h.arm&&h.arm!==h.hol&&h.arm.gun==='long'&&!h.inHand?.062:0;d.gz=dt>0?damp(d.gz||0,g,g>(d.gz||0)?22:9,dt):g}
  // home: it sinks the last centimetre and stands after two or three frames
  if(d.st||d.sv){if(dt>0){const n=2,q=Math.min(dt,.034)/n;for(let i=0;i<n;i++){d.sv+=(-d.st*9000-d.sv*62)*q;d.st+=d.sv*q}}if(Math.abs(d.st)<2e-4&&Math.abs(d.sv)<.02||dt<=0)d.st=d.sv=0}
  // the room under the weapon itself comes and goes with it; tongue and strap stay
  d.bw=dt>0?on&&here&&h.hol===h.arm&&d.bw<.8?1:damp(d.bw??1,on?1:0,on?26:8,dt):on?1:0}
// ---------------------------------------------------------------- the cloth under it
/* one press at a time, filled for the cloak that is being worked out just now (place in the room): P.o origin, x y z axes, tables of the weapon and of its holder; the strap on the chest */
const PM=new Float64Array(12),PS=new Float64Array(12);const PN=new Float64Array(12);let PT=null,PH=null,PZ=null,PW=0,PG=null,PGW=0,PQ=1;
const axes=(M,e,o,q,x,gp,cy,sy,sz)=>{/* columns of matrix e (space of the bone q,x) in the room */for(let c=0;c<4;c++){_a.set(e[c*4],e[c*4+1],e[c*4+2]).applyQuaternion(q);if(c===3)_a.add(x).multiplyScalar(sz);const X=_a.x*cy+_a.z*sy,Z=-_a.x*sy+_a.z*cy;M[c*3]=c===3?gp.x+X:X;M[c*3+1]=c===3?gp.y+_a.y:_a.y;M[c*3+2]=c===3?gp.z+Z:Z}};
const ID=new M4().elements,GO=new Map(),ONE=new V3(1,1,1);
/** a long gun on its sling lies on its side: the face towards his back is -Z there */
const gunSide=a=>{let o=GO.get(a.mesh.geometry);if(!o){const S=outline(a),f=fresh();f.lo=S.lo;f.hi=S.hi;for(let i=0;i<NB;i++)f.zi[i]=S.hi[i]<S.lo[i]?-9:-S.zo[i];GO.set(a.mesh.geometry,o=widen(f))}return o};
/** call before the cloth is stepped. Returns true when something lies on it */
export function pressSet(h,W,X,gp,cy,sy,sz){PT=PH=PZ=PG=null;PQ=1/sz;PRL=relief(h);{const g=h.arm&&h.arm.gun==='long'?h.arm:null,on=g&&!h.inHand;h.gbw=on?Math.min(1,(h.gbw||0)+.12):Math.max(0,(h.gbw||0)-.08);if(on){PG=gunSide(g);PGW=h.gbw;axes(PN,g.group.matrix.elements,0,W[2],X[2],gp,cy,sy,sz);PN[6]=-PN[6];PN[7]=-PN[7];PN[8]=-PN[8]}}
  if(h.hol&&h.hH?.back&&h.shM){axes(PM,h.shM.matrix.elements,0,W[2],X[2],gp,cy,sy,sz);PH=h.hR.wide;PW=h.pd?.bw??1;PT=PW>.01?outline(h.hol).wide:null;if(h.stM){axes(PS,ID,0,W[2],X[2],gp,cy,sy,sz);PZ=h.stZ}}
  return!!(PH||PG)}
const EPS=.020,at=(T,v,u)=>{/* how far outside the rim; the inner face into PF */let b=Math.floor((v-V0)/DV),e=0;if(b<0){e=V0-v;b=0}else if(b>=NB){e=v-V0-NB*DV;b=NB-1}if(T.hi[b]<T.lo[b])return 9;const q=u<T.lo[b]?T.lo[b]-u:u>T.hi[b]?u-T.hi[b]:0;PF=T.zi[b];return Math.sqrt(e*e+q*q)};let PF=0;
/** what stands out from the sheet itself (folds, shells, coins): m for every particle, measured once for each cut of a cloak. r: the sheet as it was cut, R1 particles to a column */
const REL=new WeakMap();let PRL=null;
function relief(h){const g=h.mesh.geometry;let R=REL.get(g);if(R)return R;const r=h.cloak.r,NN=r.length/3,K=kit(),BI=K.BI,at_=new Int16Array(256).fill(-1),R1=9,nm=new Float32Array(NN*3);R=new Float32Array(NN);for(const n in BI){const m=/^ck(\d)(\d)$/.exec(n);if(m)at_[BI[n]]=+m[1]*R1+ +m[2]}
  const nc=NN/R1;for(let c=0;c<nc;c++)for(let j=0;j<R1;j++){const i=(c*R1+j)*3,d=(Math.min(R1-1,j+1)-j||0)?i+3:i,u=j?i-3:i,a=Math.max(0,c-1)*R1*3+j*3,b=Math.min(nc-1,c+1)*R1*3+j*3;_a.set(r[u]-r[d],r[u+1]-r[d+1],r[u+2]-r[d+2]);_b.set(r[b]-r[a],r[b+1]-r[a+1],r[b+2]-r[a+2]);_c.crossVectors(_a,_b).normalize();if(_c.z>0)_c.negate();nm[i]=_c.x;nm[i+1]=_c.y;nm[i+2]=_c.z}
  const p=g.attributes.position.array,J=g.attributes.skinIndex.array,W=g.attributes.skinWeight.array;for(let i=0,n=p.length/3;i<n;i++){const q=at_[boneOf(J,W,i)];if(q<0)continue;let m=9;for(const w of[q,q+1]){const k=w*3,l=(p[i*3]-r[k])*nm[k]+(p[i*3+1]-r[k+1])*nm[k+1]+(p[i*3+2]-r[k+2])*nm[k+2];if(l<m)m=l}if(m>R[q])R[q]=m}
  for(let i=0;i<NN;i++)R[i]=clamp(R[i],0,.06);const o=R.slice();for(let c=0;c<nc;c++)for(let j=0;j<R1;j++){const i=c*R1+j;for(const k of[j?i-1:i,c?i-R1:i,c<nc-1?i+R1:i])o[i]=Math.max(o[i],R[k]);if(c<2||c>nc-3)o[i]+=.014/* rags beyond the last thread swing out with it */}REL.set(g,o);return o}
/** particle k of P: back between him and what he carries. A valley with sides of slope SLOPE, so the cloth beside it falls free */
export function press(P,O,k){if(PG){const x=(P[k]-PN[9])*PQ,y=(P[k+1]-PN[10])*PQ,z=(P[k+2]-PN[11])*PQ,e=at(PG,x*PN[3]+y*PN[4]+z*PN[5],x*PN[0]+y*PN[1]+z*PN[2]);if(e<9){const m=(PF+EPS+PRL[k/3]-SLOPE*e-(1-PGW)*.5-(x*PN[6]+y*PN[7]+z*PN[8]))/PQ;if(m>0){const a=PN[6]*m,b=PN[7]*m,c=PN[8]*m;P[k]+=a;P[k+1]+=b;P[k+2]+=c;O[k]+=a*.85;O[k+1]+=b*.85;O[k+2]+=c*.85}}}
  if(!PH)return;const x=(P[k]-PM[9])*PQ,y=(P[k+1]-PM[10])*PQ,z=(P[k+2]-PM[11])*PQ,u=x*PM[0]+y*PM[1]+z*PM[2],v=x*PM[3]+y*PM[4]+z*PM[5],n=x*PM[6]+y*PM[7]+z*PM[8];let need=-9,E=EPS+PRL[k/3]+.010*smooth(.45,.65,v);
  let e=at(PH,v,u);if(e<9)need=PF+E-SLOPE*e;if(PT){e=at(PT,v,u);if(e<9)need=Math.max(need,PF+E-SLOPE*e-(1-PW)*.5)}
  if(n<need){const m=(need-n)/PQ,a=PM[6]*m,b=PM[7]*m,c=PM[8]*m;P[k]+=a;P[k+1]+=b;P[k+2]+=c;O[k]+=a*.85;O[k+1]+=b*.85;O[k+2]+=c*.85}
  if(PZ){const x=(P[k]-PS[9])*PQ,y=(P[k+1]-PS[10])*PQ,z=(P[k+2]-PS[11])*PQ,K=kit().BP[2],a=x*PS[0]+y*PS[1]+z*PS[2]+K.x-STC.x,b=x*PS[3]+y*PS[4]+z*PS[5]+K.y-STC.y,c=x*PS[6]+y*PS[7]+z*PS[8],t=a*SD.x+b*SD.y,w=Math.abs(a*SN.x+b*SN.y)-SW-MARG,f=(t+.19)/.38*(NZ-1);if(f>=0&&f<NZ-1&&c<.02){const i=Math.floor(f),zz=lerp(PZ[i],PZ[i+1],f-i)-.004+E*.6-SLOPE*Math.max(0,w),m=(zz-c)/PQ;if(m>0){const q=PS[6]*m,r=PS[7]*m,s=PS[8]*m;P[k]+=q;P[k+1]+=r;P[k+2]+=s;O[k]+=q*.85;O[k+1]+=r*.85;O[k+2]+=s*.85}}}}
// ---------------------------------------------------------------- over the shoulder and back again
const bP=new V3(),bZ=new V3(),bD=new V3(),bT=new V3(),bV=new V3(),bK=new V3(),bA=new V3(),bE=new V3(),bF=new V3(),bH=new V3(),bL=new V3(),bQ=new Q4(),hq=new Q4(),tq=new Q4(),GRAB=new V3(.30,.10,-.95),VIA=new V3(-.40,.10,-.91);
/** signed turn about unit a that takes b (square to a) to c */
const turn=(a,b,c)=>Math.atan2(bL.crossVectors(b,c).dot(a),b.dot(c));
/** The right arm between hold and holder. O grip in its place, A the way the point goes, E the way the edge looks (all as it hangs now). s as in drawStep: 0..1 to the hilt, 1..2 along the axis and nothing else, 2..3 over the shoulder */
export function backReach(h,P,dt,O,A,E){const K=kit(),{W,X,GRIP,basisQ,EP,armIK}=K,I=K.I.R,d=h.ds,s=d.s,G=GRIP.R,H=h.hH,m=h.bkM||(h.bkM={e:new V3(),a:new V3(),t:0});
  K.fk(P,I.sh,I.h+1);bQ.copy(W[I.h]);bP.copy(G.p).applyQuaternion(bQ).add(X[I.h]);bZ.copy(G.b0).applyQuaternion(bQ);bD.copy(G.f0).applyQuaternion(bQ);eB.subVectors(X[I.f],X[I.u]);
  const up=smooth(.25,1,s)*(1-smooth(2.1,2.95,s));EP(P,I.sh,0,-.22*up,-.42*up);K.fk(P,I.sh,I.h+1);const cg=.86,c0=P.c[1];
  // knuckles as the forearm comes, back over the shoulder; the weapon itself stays flat: what is between the two is a turn of the grip in his fingers
  bK.copy(GRAB).applyQuaternion(W[2]);bK.addScaledVector(A,-bK.dot(A)).normalize();const f0=turn(A,bK,E);let w=1,cu=cg;
  if(s<=1){const u=smooth(0,1,s);w=smooth(0,.35,s);bT.lerpVectors(bP,O,u).addScaledVector(bV.set(-.16,.03,.10).applyQuaternion(W[2]),sin(PI*u));basisQ(hq,bK,A).multiply(G.qi);tq.copy(bQ).slerp(hq,smooth(.12,.92,s));hq.copy(tq);cu=lerp(lerp(c0,.16,smooth(0,.45,s)),cg,smooth(.80,1,s));m.a.copy(A);m.e.copy(E);h.bkF=f0}
  else{const x=Math.min(1,s-1),y=Math.max(0,s-2),z=y+y*y-y*y*y,fl=H.trav*(x*.35+x*x*.65);bT.copy(O).addScaledVector(A,-fl);
    if(y<=0){bA.copy(A);bE.copy(E)}
    else{// over the top: the point goes away behind him, up, and to where the hold wants it
      const g=(1-z)*(1-z),n=2*z*(1-z);bV.copy(bT).add(bF.set(-.06,.03,.26).applyQuaternion(W[2]));bT.multiplyScalar(g).addScaledVector(bV,n).addScaledVector(bP,z*z);
      bV.copy(VIA).applyQuaternion(W[2]);bA.copy(A).multiplyScalar((1-z)*(1-z)).addScaledVector(bV,2.6*z*(1-z)).addScaledVector(bZ,z*z).normalize();
      // the edge goes along without turning about the blade, and what is missing to the hold is spread over the way
      tq.setFromUnitVectors(A,bA);bE.copy(E).applyQuaternion(tq);tq.setFromUnitVectors(bA,bZ);bF.copy(bE).applyQuaternion(tq);let t=turn(bZ,bF,bD);if(y>.02&&Math.abs(t-m.t)>PI)t+=t<m.t?TAU:-TAU;m.t=t;bE.applyAxisAngle(bA,t*z)}
    h.bkF=f0*(1-smooth(0,.8,y));bH.copy(bE).applyAxisAngle(bA,-h.bkF);basisQ(hq,bH,bA).multiply(G.qi);m.a.copy(bA);m.e.copy(bE);
    if(H.gy!==undefined&&h.hd)h.hd.sl=H.gy*(1-smooth(2.05,2.85,s))}
  h.bkT=s>2?BT:0;
  keepT(h,bT,hq,2);
  {const o=smooth(2.0,2.7,s);bV.set(lerp(-.62,-.80,o),lerp(lerp(.18,.40,smooth(.5,1.2,s)),-.45,o),lerp(lerp(.25,.62,smooth(1,1.8,s)),.05,o)).applyQuaternion(W[2])}armIK(P,'R',bT,bV,hq,w,cu);const e=smooth(0,.6,s)*(1-smooth(2.15,3,s));if(s<.06||s>2.97)m.el=undefined;if(e<.998)elbowMix(P,'R',I,e,m)}
const BT=.26;
/** it has just been drawn: the hand is still settling into the hold, the blade goes there straight */
export function backTail(h,P,dt){h.bkT-=dt;const m=h.bkM,K=kit(),{W}=K,I=K.I.R,G=K.GRIP.R;if(!m||!h.inHand||h.sw||h.atkD||h.ac||h.hol!==h.arm){h.bkT=0;return}K.fk(P,I.sh,I.h+1);m.a.copy(G.b0).applyQuaternion(W[I.h]).normalize();m.e.copy(G.f0).applyQuaternion(W[I.h]);m.e.addScaledVector(m.a,-m.e.dot(m.a)).normalize()}
/** After the blending: while it is on its axis the weapon lies exactly there, whatever the wrist does; the difference is taken up by the fingers. A, E: axis and edge as it hangs */
export function backLine(h,A,E){const s=h.ds.s,m=h.bkM;if(!m||!h.inHand)return;const k=s<0?smooth(0,1,h.bkT/BT):1;const K=kit(),q=K.W[K.I.R.h],G=K.GRIP.R;if(s>=0&&s<=2){m.a.copy(A);m.e.copy(E)}
  bZ.copy(G.b0).applyQuaternion(q);bD.copy(G.f0).applyQuaternion(q);tq.setFromUnitVectors(bZ,m.a);bD.applyQuaternion(tq);hq.setFromAxisAngle(m.a,turn(m.a,bD,m.e)).multiply(tq);/* into the space of the hand */bQ.copy(q).conjugate().multiply(hq).multiply(q);s<0?h.gq.slerp(bQ,k):h.gq.copy(bQ);h.gOn=true}
export const _bdbg={holderGeo,backBase,strapGeo,relief,dep:()=>[...dep].map(x=>+x.toFixed(3)),V0,DV,outline,FIT};
