// Which cut a killing blow makes, and everything that is seen of it. The plane is the one the steel really swept; it is moved only as far as the body needs
// to come apart cleanly (beside a joint, never through two), then human_cut.js splits the mesh along it.
import * as THREE from 'three';
import { clamp, sat, smooth } from './util.js';
import { kit } from './human_clips.js';
import { cutHuman, capMat } from './human_cut.js';
const V3=THREE.Vector3,Q4=THREE.Quaternion,M4=THREE.Matrix4,PI=Math.PI,hyp=Math.hypot;
/** names for an export to Unreal: our bone -> the bone whose constraint breaks there */
export const UE5={bones:{neck:'neck_01',shoulderL:'clavicle_l',shoulderR:'clavicle_r',upper_armL:'upperarm_l',upper_armR:'upperarm_r',spine:'spine_02',thighL:'thigh_l',thighR:'thigh_r'},
  cuts:{head:['neck_01'],waist:['spine_02'],slantL:['spine_02','clavicle_l'],slantR:['spine_02','clavicle_r'],shoulderL:['clavicle_l'],shoulderR:['clavicle_r'],upperL:['upperarm_l'],upperR:['upperarm_r'],thighL:['thigh_l'],thighR:['thigh_r']},material:'M_SeveredCrossSection'};
/** how heavy a blow each arm lands. cudgels break things, they do not cut */
export const MASS={greatsword:1.75,axe:1.4,cutlass:1,sabre:.95,shortsword:.8,rapier:.75,dagger:.65};
const IDS=Object.keys(MASS),LIMS=['head','waist','slantL','slantR','shoulderL','shoulderR','upperL','upperR','foreL','foreR','thighL','thighR','shinL','shinR','handL','handR'];
export const severs=id=>MASS[id]!==undefined;
const _m=new M4(),_q=new Q4(),_a=new V3(),_b=new V3(),_c=new V3(),D2=PI/180;
/** p point, n normal of the swept plane, v speed of the steel there (world). o:{wide: a great level sweep, force: a cut already chosen}
 *  -> {cls, cuts:[{limb,p,n}], off (metres the plane had to give), turn (degrees it had to give)} */
export function pickCut(h,p,n,v,o={}){const BI=kit().BI,B=h.bones,me=h.mesh;h.group.updateWorldMatrix(true,false);h.group.updateMatrixWorld(true);_m.copy(me.matrixWorld).invert();
  const J=k=>new V3().setFromMatrixPosition(B[BI[k]].matrixWorld).applyMatrix4(_m),k=h.sz||1,lost=h.lost,has=l=>lost?.has(l);
  const H=J('hips'),N=J('neck'),SL=J('upper_armL'),SR=J('upper_armR'),A=N.clone().sub(H).normalize(),R=SL.clone().sub(SR);R.addScaledVector(A,-R.dot(A)).normalize();const F=new V3().crossVectors(R,A);
  const P=p.clone().applyMatrix4(_m),Nn=n.clone().transformDirection(_m),Vn=v&&v.lengthSq()>1e-6?v.clone().transformDirection(_m):new V3();
  if(Nn.dot(A)<0)Nn.negate();const n0=Nn.clone(),d0=P.dot(Nn);
  let a=Nn.dot(A),l=Nn.dot(R),f=clamp(Nn.dot(F),-.42,.42);{const q=hyp(a,l),w=Math.sqrt(1-f*f);if(q<1e-3){a=w;l=0}else{a*=w/q;l*=w/q}}
  const tilt=Math.atan2(Math.abs(l),a)/D2,up=Vn.dot(A),mk=(a,l,f)=>new V3().addScaledVector(A,a).addScaledVector(R,l).addScaledVector(F,f).normalize(),nn=mk(a,l,f);
  // where the plane crosses the middle of the body, above the hips
  const y0=nn.dot(A)>.25?P.clone().sub(H).dot(nn)/nn.dot(A):P.clone().sub(H).dot(A),ySh=(SL.clone().add(SR).multiplyScalar(.5).sub(H)).dot(A);
  let cls,cuts=[],side=null;const F_=o.force;
  const world=(limb,q,m)=>cuts.push({limb,p:q.clone().applyMatrix4(me.matrixWorld),n:m.clone().transformDirection(me.matrixWorld)});
  if(F_){cls=/^slant/.test(F_)?'slant':/^shoulder/.test(F_)?'shoulder':F_==='head'?'head':F_==='waist'?'waist':/^(thigh|shin)/.test(F_)?'leg':'arm';side=F_.slice(-1)}
  else if(tilt<28)cls=y0>ySh+.065*k?'head':y0<-.07*k?'leg':y0<ySh*.64?'waist':'arm';
  else if(tilt<66||up>.3)cls=y0>ySh+.17*k&&tilt<66?'head':y0<-.10*k&&tilt<66?'leg':'slant';
  else cls='shoulder';
  if(has('waist')||has('slantL')||has('slantR'))cls='leg';else if(cls==='head'&&has('head'))cls='arm';
  let m=nn,d=P.dot(nn);
  if(cls==='slant'){let t=clamp(tilt,32,57),ok=false;const s=side?(side==='L'?1:-1):l>0?1:-1;if(Math.abs(l)<.02&&!side)l=-1e-3;const hi=s>0?SL:SR,lo=s>0?SR:SL,hip=H.clone().addScaledVector(R,s*.15*k).addScaledVector(A,.05*k);let f1=f;for(let i=0;i<9&&!ok;i++){const w=Math.sqrt(1-f1*f1);m=mk(Math.cos(t*D2)*w,s*Math.sin(t*D2)*w,f1);const L0=Math.max(lo.dot(m)+.055*k,hip.dot(m)),L1=Math.min(hi.dot(m)-.075*k,N.dot(m)-.05*k);d=P.dot(m);if(L0<=L1){d=clamp(d,L0,L1);ok=true}else{f1*=.7;t+=t<42?2.5:-2.5}if(i===8)d=(L0+L1)/2}
    world('slant'+(s>0?'L':'R'),centre(H,N,m,d),m);side=s>0?'L':'R'}
  else if(cls==='shoulder'){const x=P.clone().sub(H).dot(R);const s=side?(side==='L'?1:-1):Math.abs(x)<.035*k?(has('upperR')?1:-1):Math.sign(x);side=s>0?'L':'R';if(has('upper'+side)){side=side==='L'?'R':'L'}const s1=side==='L'?1:-1,S=s1>0?SL:SR,O=s1>0?SR:SL;
    // the piece is the outer one: turn the plane outwards, leaning just enough to come out at the flank
    let al=clamp(l*s1>0?a:-a,.22,.42),f1=clamp(l*s1>0?f:-f,-.3,.3),ok=false;for(let i=0;i<8&&!ok;i++){m=mk(al,s1*Math.sqrt(1-al*al-f1*f1),f1);const fl=H.clone().addScaledVector(R,s1*.15*k).addScaledVector(A,.13*k),L0=Math.max(N.dot(m)+.05*k,O.dot(m)+.06*k,fl.dot(m)),L1=S.dot(m)-.06*k;d=P.dot(m);if(L0<=L1){d=clamp(d,L0,L1);ok=true}else{f1*=.6;al+=.025}if(i===7)d=(L0+L1)/2}
    const q=S.clone().lerp(H,.35);world('shoulder'+side,q.addScaledVector(m,d-q.dot(m)),m)}
  else if(cls==='head'||cls==='waist')world(cls,P,nn);
  else if(cls==='arm'){const one=s=>{// upper arm or forearm, whichever the plane really crosses
      const U=J('upper_arm'+s),E=J('forearm'+s),W=J('hand'+s),c=(a,b)=>{const q=b.clone().sub(a),e=q.dot(nn);return Math.abs(e)<.03?.5:(d-a.dot(nn))/e},t=c(U,E),u=c(E,W);return(has('fore'+s)||t>-.6&&t<1.05||!(u>0&&u<1)?'upper':'fore')+s};
    const w=side||(has('upperR')?'L':'R');if(!has('upper'+w))world(F_||one(w),P,nn);if(o.wide&&!F_||o.both){const z=w==='R'?'L':'R';if(!has('upper'+z))world(one(z),P,nn)}if(!cuts.length){cls='head';if(!has('head'))world('head',P,nn)}}
  else{let b=F_,bd=1e9;if(!b)for(const s of['L','R']){if(has('thigh'+s))continue;const T=J('thigh'+s),K=J('shin'+s),G=J('foot'+s);for(const[L,q]of[['thigh',T.clone().lerp(K,.6)],['shin',K.clone().lerp(G,.45)]]){if(has(L+s))continue;const e=Math.abs(q.dot(nn)-d)+.35*Math.abs(q.clone().sub(P).dot(R));if(e<bd){bd=e;b=L+s}}}if(b)world(b,P,nn)}
  return{cls,cuts,side,tilt,y0,up,off:Math.abs(P.dot(m)-d),turn:Math.acos(clamp(Math.abs(m.dot(n0)),0,1))/D2,wn:n.clone()}}
const centre=(H,N,m,d)=>{const q=N.clone().sub(H),e=q.dot(m);return Math.abs(e)>.05?H.clone().addScaledVector(q,clamp((d-H.dot(m))/e,.05,1)).addScaledVector(m,0):H.clone().lerp(N,.6).addScaledVector(m,d-H.clone().lerp(N,.6).dot(m))};
// ---------------------------------------------------------------- a cut as a few whole numbers, in the space of the one who is cut
/** C:{p,n,v,id,limbs?} */
export function packCut(g,C){g.updateWorldMatrix(true,false);_m.copy(g.matrixWorld).invert();const r=(x,k)=>Math.round(x*k),p=_a.copy(C.p).applyMatrix4(_m),n=_b.copy(C.n).transformDirection(_m),s=C.v.length(),v=_c.copy(C.v).transformDirection(_m);return[r(p.x,100),r(p.y,100),r(p.z,100),r(n.x,100),r(n.y,100),r(n.z,100),r(v.x*s,10),r(v.y*s,10),r(v.z*s,10),Math.max(0,IDS.indexOf(C.id)),...(C.limbs||[]).map(l=>LIMS.indexOf(l)).filter(i=>i>=0)]}
/** null for anything that is not a sound cut */
export function unpackCut(g,L){if(!Array.isArray(L)||L.length<10||L.length>13||!L.every(x=>Number.isInteger(x)&&Math.abs(x)<=1000))return null;g.updateWorldMatrix(true,false);const p=new V3(L[0],L[1],L[2]).multiplyScalar(.01),n=new V3(L[3],L[4],L[5]);if(p.lengthSq()>9||n.lengthSq()<100)return null;const v=new V3(L[6],L[7],L[8]).multiplyScalar(.1),s=Math.min(30,v.length());const id=IDS[L[9]];if(!id)return null;const limbs=L.slice(10).map(i=>LIMS[i]).filter(Boolean);
  return{p:p.applyMatrix4(g.matrixWorld),n:n.normalize().transformDirection(g.matrixWorld),v:s>.01?v.transformDirection(g.matrixWorld).multiplyScalar(s):v,id,limbs:limbs.length?limbs:null}}
/** what a blow tells: place, plane and speed of the steel at the moment of contact. arc: 'thrust' opens him along the edge of weapon m; 'DU' is on its way up even where the tip still comes in level */
export function makeCut(id,p,n,v,arc,away,m){const C={id,p:p.clone(),n:n.clone(),v:v.clone(),away};if(arc==='thrust'&&m)edgePlane(m,C.n);if(arc==='DU'){const l=hyp(v.x,v.z);C.v.y=Math.max(v.y,l*.75)}return C}
/** the plane of a blade that opens a man by its edge alone (a thrust): m = matrix of the weapon, edge along its x, blade along its y */
export const edgePlane=(m,o=new V3())=>o.setFromMatrixColumn(m,0).cross(_a.setFromMatrixColumn(m,1)).normalize();
// ---------------------------------------------------------------- how the parts leave
const LIFT={head:2.7,upper:2.0,fore:2.1,slant:1.0,waist:.7,shoulder:.5,thigh:1.1,shin:1.2,hand:2},GO={head:1,upper:1.1,fore:1.15,slant:.62,waist:.58,shoulder:.72,thigh:.6,shin:.7,hand:1.2};
export function launchPart(q,C,mass,r=Math.random){const l=q.limb.replace(/[LR]$/,''),v=_a.copy(C.v),s=v.length()||1;v.multiplyScalar(1/s);const go=2.6*mass**.85*(GO[l]||1),flat=hyp(v.x,v.z),rise=clamp(v.y,-1,1);
  q.v.set(v.x*go,Math.max(-1.6,rise*go*(rise>0?.9:.35))+(LIFT[l]||1)*Math.sqrt(mass)*(rise>.35?1.45:rise<-.6?.35:1),v.z*go);
  if(rise>.35&&C.away)q.v.addScaledVector(C.away,1.5*mass);if(l==='shoulder')q.v.addScaledVector(q.out,1.1*mass);else q.v.addScaledVector(q.out,.45);
  // tumbles over the edge that struck it; a head also spins against the swing
  const big=l==='waist'||l==='slant';_b.set(v.z,0,-v.x).multiplyScalar((big?1.9:l==='head'?6:5)*mass**.5);if(rise>.35)_b.multiplyScalar(-1);q.w.copy(_b);const y=(C.turn||1)*(big?-.9:l==='head'?-7:-5.5);q.w.y+=y*(.35+.65*flat);q.w.x+=(r()-.5)*(big?.6:2.5);q.w.z+=(r()-.5)*(big?.6:2.5)}
// ---------------------------------------------------------------- the line of light, the slash across it, and what the makers look at
const VS='attribute vec2 a;varying vec2 u;uniform vec3 p0,p1;uniform float w;void main(){u=a;vec4 A=modelViewMatrix*vec4(p0,1.),B=modelViewMatrix*vec4(p1,1.);vec3 d=normalize(B.xyz-A.xyz);vec4 P=mix(A,B,a.x);vec3 s=normalize(cross(d,normalize(P.xyz)));P.xyz+=s*a.y*w;P.z+=.35*step(P.z,-1.2);gl_Position=projectionMatrix*P;}',
 FS='varying vec2 u;uniform float t;void main(){float h=clamp(t*7.,0.,1.),q=u.x/max(h,.001);if(q>1.)discard;float th=pow(sin(3.1416*clamp(u.x,.001,.999)),.7)*(1.-smoothstep(.12,1.,t));float y=abs(u.y)/max(th,.001);if(y>1.)discard;float c=1.-smoothstep(.30,.62,y);vec3 k=mix(vec3(.62,.03,.03),vec3(1.7,1.5,1.2),c);gl_FragColor=vec4(k,(1.-smoothstep(.75,1.,y))*(1.-smoothstep(.45,1.,t)));}',
 VR='attribute float b;varying float y;void main(){y=b;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z-=.0015*gl_Position.w;}',FR='varying float y;uniform float t;void main(){float c=1.-abs(y);vec3 k=mix(vec3(1.5,.16,.05),vec3(2.,1.55,1.),smoothstep(.35,.9,c)*(1.-t));gl_FragColor=vec4(k,smoothstep(0.,.5,c)*(1.-smoothstep(.35,1.,t)));}';
export class CutFx{
  constructor(scene,n=6){this.scene=scene;this.i=0;this.L=[];this.dbg=false;this.D=[];const q=new THREE.BufferGeometry(),N=25,P=[],A=[],I=[];for(let i=0;i<N;i++)for(const y of[-1,1]){P.push(0,0,0);A.push(i/(N-1),y)}for(let i=0;i<N-1;i++){const a=i*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setAttribute('a',new THREE.Float32BufferAttribute(A,2));q.setIndex(I);this.sg=q;
    const o={transparent:true,depthWrite:false,side:THREE.DoubleSide};for(let i=0;i<n;i++){const s=new THREE.Mesh(q,new THREE.ShaderMaterial({...o,vertexShader:VS,fragmentShader:FS,uniforms:{p0:{value:new V3()},p1:{value:new V3(0,1,0)},w:{value:.05},t:{value:0}}})),g=new THREE.BufferGeometry(),M=40,b=[],J=[];for(let k=0;k<=M;k++)b.push(-1,0,1);for(let k=0;k<M;k++)for(let y=0;y<2;y++){const a=k*3+y;J.push(a,a+1,a+3,a+1,a+4,a+3)}g.setAttribute('position',new THREE.BufferAttribute(new Float32Array((M+1)*9),3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('b',new THREE.Float32BufferAttribute(b,1));g.setIndex(J);
      const r=new THREE.Mesh(g,new THREE.ShaderMaterial({...o,blending:THREE.AdditiveBlending,vertexShader:VR,fragmentShader:FR,uniforms:{t:{value:0}}}));for(const x of[s,r]){x.frustumCulled=false;x.visible=false;x.renderOrder=6;scene.add(x)}this.L.push({s,r,t:9})}}
  /** ring: outline of the cut (world), n its normal, c its middle, dir the way the steel went. parent: a moving deck */
  flash(c,n,dir,ring,{len=1.5,w=.05,parent=null}={}){const e=this.L[this.i++%this.L.length],d=_a.copy(dir).addScaledVector(n,-dir.dot(n));if(d.lengthSq()<1e-6)d.set(1,0,0).cross(n);d.normalize();const par=parent||this.scene;for(const x of[e.s,e.r]){if(x.parent!==par)par.add(x);x.visible=true;x.material.uniforms.t.value=0}if(parent){parent.updateWorldMatrix(true,false);_m.copy(parent.matrixWorld).invert()}else _m.identity();
    const U=e.s.material.uniforms;U.p0.value.copy(c).addScaledVector(d,-len*.46).applyMatrix4(_m);U.p1.value.copy(c).addScaledVector(d,len*.54).applyMatrix4(_m);U.w.value=w;const P=e.r.geometry.attributes.position;if(ring){const M=ring.length;for(let k=0;k<=40;k++){const q=ring[k%M];for(let y=0;y<3;y++){_b.copy(q).sub(c).multiplyScalar(1.045).add(c).addScaledVector(n,(y-1)*.013).applyMatrix4(_m);P.setXYZ(k*3+y,_b.x,_b.y,_b.z)}}P.needsUpdate=true}else e.r.visible=false;e.t=0}
  update(dt){for(const e of this.L)if(e.t<1){e.t+=dt/.34;const v=e.t<1;e.s.material.uniforms.t.value=e.r.material.uniforms.t.value=e.t;if(!v)e.s.visible=e.r.visible=false}for(let i=this.D.length;i--;){const g=this.D[i];if((g.userData.t-=dt)<=0){g.removeFromParent();g.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});this.D.splice(i,1)}}}
  /** yellow: the plane the steel swept. red: the plane that was cut. green: which way the blade went. blue: the push each part got */
  debug(C,cuts,parent){if(!this.dbg)return;const g=new THREE.Group(),line=(P,c)=>{const l=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(P),new THREE.LineBasicMaterial({color:c,depthTest:false,transparent:true}));l.frustumCulled=false;l.renderOrder=20;g.add(l)},quad=(p,n,d,s,c)=>{const u=d.clone().addScaledVector(n,-d.dot(n));if(u.lengthSq()<1e-6)u.set(n.y,n.z,n.x).cross(n);u.normalize();const w=new V3().crossVectors(n,u),q=(a,b)=>p.clone().addScaledVector(u,a*s).addScaledVector(w,b*s),P=[];for(const t of[-1,-.5,0,.5,1])P.push(q(-1,t),q(1,t),q(t,-1),q(t,1));line(P,c)},arrow=(p,v,c)=>{const e=p.clone().add(v),l=v.length()||1,s=new V3(v.y,v.z,v.x).cross(v).normalize().multiplyScalar(l*.08),b=p.clone().addScaledVector(v,.85);line([p,e,e,b.clone().add(s),e,b.clone().sub(s)],c)};
    quad(C.p,C.n,C.v,.6,0xffd84a);arrow(C.p,C.v.clone().setLength(.9),0x59ff7a);for(const c of cuts){quad(c.point,c.normal,C.v,.42,0xff3030);for(const q of c.pieces)arrow(q.obj.getWorldPosition(new V3()),q.v.clone().multiplyScalar(.25),0x4aa8ff)}(parent||this.scene).attach?.(g);if(parent)parent.attach(g);else this.scene.add(g);g.userData.t=7;this.D.push(g);if(this.D.length>5)this.D[0].userData.t=0}
  /** things whose shaders must exist before the first blow */
  warm(){const G=new THREE.Group();for(const e of this.L.slice(0,1)){const a=e.s.clone(),b=e.r.clone();a.visible=b.visible=true;G.add(a,b)}return G}}
/** the blow itself. o:{gore: 0..2, parts: Pieces, fx: CutFx, blood: Gore, parent: deck, away: from the striker}. returns {limbs, cuts, cls} or null */
export function sever(h,C,o={}){const mass=MASS[C.id]||1,wide=C.id==='greatsword',P=C.pick||(C.pick=pickAll(h,C,wide)),bone=!!h.rank?.bones,done=[];if(!P.cuts.length)return null;
  const go=(limb,p,n)=>{let L=limb;if(bone)L=/^slant/.test(L)?'upper'+L.slice(-1):/^shoulder/.test(L)?'upper'+L.slice(-1):L;let r=null;try{r=h.cut(p,n,{limb:L,vel:_c.copy(C.v).setLength(2.4*mass).clone()})}catch(e){console.error('cut',e)}if(r){r.n=n;done.push(r)}return r};
  for(const c of P.cuts)go(c.limb,c.p,c.n);if(!done.length)for(const l of['upperR','head','waist'])if(!h.lost?.has(l)&&go(l,C.p,C.n))break;if(!done.length)return null;
  const up=_b.crossVectors(C.away||_a.set(0,0,1),C.v).y;C.turn=up>=0?1:-1;const par=o.parent||null;
  for(const r of done){for(const q of r.pieces){q.out=q.limb&&r.normal.clone();launchPart(q,C,mass,h.r)}o.fx?.flash(r.point,r.normal,C.v,r.ring,{len:(/^(slant|waist|shoulder)/.test(r.limb)?1.75:1.25)*(1+.25*(mass-1)),w:.042*Math.sqrt(mass),parent:par});if(o.blood&&o.gore>0&&!bone)o.blood.fan(r.point,r.normal,C.v,Math.round((r===done[0]?20:10)*o.gore*Math.sqrt(mass)),3.6+1.3*mass,par)}
  o.fx?.debug(C,done,par);for(const r of done)if(r.pieces.length)o.parts?.add(r.pieces,{parent:par||undefined});return{limbs:done.map(r=>r.limb),cuts:done,cls:P.cls,pick:P}}
export function pickAll(h,C,wide=C.id==='greatsword'){if(!C.limbs)return pickCut(h,C.p,C.n,C.v,{wide});let P=null;for(const l of C.limbs){const q=pickCut(h,C.p,C.n,C.v,{force:l});P?P.cuts.push(...q.cuts):P=q}return P}
/** compile and run the lot once, before there is a fight. returns what the caller should have its renderer compile */
export function warmSever(mk,fx){const G=fx?fx.warm():new THREE.Group(),c=new THREE.Mesh(new THREE.PlaneGeometry(.01,.01),capMat());G.add(c);try{const h=mk(),v=new V3(5,-3,1);for(const n of[[0,1,0],[.6,.8,0],[1,.1,0]])for(const y of[1.05,1.3,1.6]){const r=sever(h,{p:new V3(0,y,0),n:new V3(...n).normalize(),v:v.clone(),id:'cutlass'},{});if(r)for(const q of r.cuts)for(const p of q.pieces)p.dispose();if(n[1]===1&&y===1.3){/* one is left cut, so that the skinned cap is compiled too */}h.restore()}sever(h,{p:new V3(0,1.3,0),n:new V3(.6,.8,0),v,id:'cutlass'},{})?.cuts.forEach(q=>q.pieces.forEach(p=>G.add(p.obj)));G.add(h.group)}catch(e){console.warn('warm',e)}return G}
