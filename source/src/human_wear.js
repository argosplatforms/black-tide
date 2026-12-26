// Wardrobe assembler: catalogue, piece cache, merging of pieces into one skinned geometry, wear palette.
import * as THREE from 'three';
import { dress, isFem, SLOT } from './human_dress.js';
import { kit, WS } from './human_wear_kit.js';
import { ITEMS, SETS } from './human_wear_items.js';
import './human_wear_sets.js';
import { onGear, SETINFO } from './gear_registry.js';
import { EXT, extBind } from './human_wear_rig.js';
import { Radial } from './human_mesh.js';
export { SETS, SETINFO };
/** catalogue: {id,slot,name,style,tier,tint} */
const shop=({id,slot,name,style,tier,tint,pal,price,desc,earn})=>({id,...(earn?{earn}:{}),slot,name,style,tier,tint,color:pal[0],desc,...(price?{price:price/2}:{})});/* the shop asks twice this number */
export const WEAR=ITEMS.map(shop);
const IT=new Map(ITEMS.map(i=>[i.id,i]));export const wearItem=id=>IT.get(id);onGear(i=>{IT.set(i.id,i);if(i.sell!==false)WEAR.push(shop(i))});
/** one-off garments that never show up in the shop */
export const hideItems=L=>{for(const i of L)IT.set(i.id,i)};
const DEF={body:'lo_shirt',legs:'lo_breeches',feet:'lo_shoes'},DRAB={legs:0x6d5a40,feet:0x2a1f18};
/** clean {slot:id|null,...,tints} ; accepts a set name too */
export function normOutfit(o){if(typeof o==='string')o=SETS[o];const r={tints:{}};for(const s of WS){const i=IT.get(o?.[s]);r[s]=i&&i.slot===s?i.id:null}for(const s in o?.tints||{})if(WS.includes(s)&&o.tints[s]!=null)r.tints[s]=o.tints[s];return r}
const CH=new Map(),GEOW=new Map();let use=0;
/** T: {A,BI,BN,lodI,LK} handed over by human.js */
let T=null;export const setWearKit=t=>{T=t};
// ---- one piece -> packed arrays, three index lists
function pack(o,map,si,fine,l2=.054,l1=fine?.018:.030){T.twistW(o);const P=o.P,N=o.N,I=o.I,n=P.length/3,M=o.M,F=o.far||{skip:[],I1:[],I2:[]};if(map)for(let i=0;i<n;i++){const k=map[M[i*4+1]];if(k!==undefined)M[i*4+1]=si+k}
  for(const I of[o.I,F.I1,F.I2])for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];if((uy*vz-uz*vy)*(N[a]+N[b]+N[c])+(uz*vx-ux*vz)*(N[a+1]+N[b+1]+N[c+1])+(ux*vy-uy*vx)*(N[a+2]+N[b+2]+N[c+2])<0){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t}}
  const q=(S,k,A,m,lo,hi)=>{const v=new A(n*4);for(let i=0;i<n;i++)for(let j=0;j<k;j++)v[i*4+j]=Math.max(lo,Math.min(hi,Math.round(S[i*k+j]*m)));return v};
  // what glows, and the plain stand-ins of spikes and horns, are never merged away with distance
  const lit=k=>M[k*4]===13&&o.X[k*4+3]>0,keep=[],rest=[];for(let i=0,s=0;i<I.length;i+=3){while(s<F.skip.length&&i>=F.skip[s+1])s+=2;if(s<F.skip.length&&i>=F.skip[s])continue;(lit(I[i])&&lit(I[i+1])&&lit(I[i+2])?keep:rest).push(I[i],I[i+1],I[i+2])}const thin={P,N,M,X:o.X,I:rest},far=(cell,x)=>Uint32Array.from([...T.lodI(thin,cell,'x'),...keep,...x]);
  const mm=new Uint8Array(n*4);for(let i=0;i<n*4;i++)mm[i]=Math.min(255,Math.round(M[i]*(i%4>1?200:1)));
  return{n,P:Float32Array.from(P),N:q(N,3,Int16Array,32767,-32767,32767),C:q(o.C,3,Uint8Array,127.5,0,255),U:Float32Array.from(o.U),M:mm,X:q(o.X,4,Int8Array,127,-127,127),J:Uint8Array.from(o.J),W:q(o.W,4,Uint16Array,65535,0,65535),I:[fine?Uint32Array.from(T.lodI(o,.0115,'x',1)):Uint32Array.from(T.lodI(o,.0092,'captain')),far(l1,F.I1),far(l2,F.I2)],ck:o.ck}}
const mapOf=m=>{if(!m)return null;const r=[];for(const k in m)r[SLOT[k]]=m[k];return r};
/** raw (unpacked) build of one item */
function build(role,v,it,env){const o=dress(T.A,role,v,{hi:true,role:it.role||'captain',variant:it.variant??0,lk:it.lk||{},only:new Set(it.parts||[]),boots:it.boots===undefined?undefined:!!it.boots,top:it.top,cuff:it.cuff,cut:it.cut,oS:it.oS,open:it.open,lapel:it.lapel,lace:it.lace,lng:it.lng,rag:it.rag,wear:it.build?cx=>it.build(kit(cx,it,env)):null});return o}
const shellOf=o=>{const t=[],I=o.I,P=o.P,BI=T.BI,ok=i=>{const y=P[i*3+1],b=o.J[i*4];return y>.93&&y<1.47&&(b===BI.chest||b===BI.spine||b===BI.hips)};for(let i=0;i<I.length;i+=3)if(ok(I[i])&&ok(I[i+1])&&ok(I[i+2]))t.push(I[i],I[i+1],I[i+2]);const m={p:[],f:t};for(let i=0;i<P.length;i+=3)m.p.push([P[i],P[i+1],P[i+2]]);return new Radial(m)};
function piece(role,v,it,env,key){const k=role+v+'|'+it.id+'|'+(key||'');let c=CH.get(k);if(c){c.use=++use;return c}const o=build(role,v,it,env),sh=it.slot==='body'?shellOf(o):null;c=pack(o,mapOf(it.map),16+WS.indexOf(it.slot)*8,!!it.build||it.slot==='shoulders',it.slot==='face'?.030:it.l2,it.slot==='face'?.0085:undefined);c.shell=sh;c.id=it.id;c.sl=it.slot;c.use=++use;CH.set(k,c);if(CH.size>280){let a=null,m=1e9;for(const[q,e]of CH)if(e.use<m&&!q.includes('|_')){m=e.use;a=q}if(a)CH.delete(a)}return c}
const n3=c=>{const v=new Float32Array(c.n*3);for(let i=0;i<c.n;i++)for(let j=0;j<3;j++)v[i*3+j]=c.N[i*4+j]/32767;return v};
const base=(id,o,key)=>({it:{id:'_'+id,slot:'base',...o},key});
/** which pieces make up an outfit, in build order */
function plan(role,v,of,armed){const g=s=>IT.get(of[s]||DEF[s])||null,H=g('head'),B=g('body'),F=g('feet'),L=g('legs'),K=g('back'),A_=g('face'),G=g('hands'),S=g('shoulders'),fem=isFem(role,v),lk=T.look(role,v),R=[];const add=(it,env,key)=>R.push(piece(role,v,it,env||{},key));
  const ears=H&&H.ears===0||A_&&A_.ears===0?0:1,cloak=K&&K.ext&&K.wide,hk=H&&H.hair||undefined,hy=H?(H.hatY??.062):.2,tall=!!F.tall,wide=!!B.coat||!!B.cuffs||!B.arms&&!B.tight&&(B.lk?.slv||1.05)>1.5,hd=!!H?.hood;
  add(base('neck',{parts:['neck']}).it);add(base('face'+ears,{parts:['head'],lk:{part:'face',noEars:!ears}}).it);if(!(A_&&A_.noBeard)&&!(H&&H.noBeard))add(base('beard',{parts:['head'],lk:{part:'beard'}}).it);if(hk!=='none')add(base('hair'+(hk||'')+hy,{parts:['head'],lk:{part:'hair',hatY:hy,...(hk?{h:hk}:{})}}).it);
  if(!(H&&H.noQueue)&&!B.noQueue&&!cloak&&(lk.h==='queue'||lk.h==='wig')){const t=Math.max(B.tailOut||0,B.coat?0:.004)+(K&&K.id==='lo_bedroll'?.02:0);add(base('queue'+t,{parts:['queue'],lk:{tailOut:t}}).it)}
  if(!(G&&G.gloves))add(base('hands',{parts:['hands']}).it);if(armed)add(base('scab',{parts:['scab']}).it);if(B.arms)add(base('arms'+B.lk.slv,{parts:['arms'],role:'crew',variant:1,lk:{slv:B.lk.slv}}).it);
  const nl=G&&G.gloves&&B.coat&&B.lace!==0,cb=piece(role,v,nl||hd?{...B,...(nl?{lace:0}:{}),...(hd?{lk:{...B.lk,nocol:1}}:{})}:B,hd?{hood:1}:{},(hd?'h':'')+(nl?'l':'')),/* no lace at the wrist under a glove's cuff */env={hood:hd,puff:!B.coat&&!B.cuffs&&!B.arms&&!B.tight&&(B.lk?.slv||1.84)>1.5,bulk:B.bulk||0,thick:B.thick||.02,shell:cb.shell,wide,tall,bt:F.top||(tall?.505:0),neck:B.coat?.03:0,shoulders:!!S};R.push(cb);if(B.spine&&!(K&&(K.ext||K.id==='lo_bedroll')))add({id:'_sp'+B.id,slot:'body',map:null,build:B.spine},env);
  add(L,env,tall?'t'+env.bt:'');add(F,env);const bot=L.bot?L.bot(tall):.40,ft=F.boots?(F.top||.505):.5;if(ft<bot+.012)add({id:'_calf'+ft+bot,slot:'legs',map:null,build:k=>k.calf(ft-.03,bot+.05)},env);
  if(S)add(S,env,'b'+B.id);if(G)add(G,env,wide?'w':'');if(K)add(K,env,'b'+B.id);if(H)add(H,env,'');if(A_)add(A_,env,H?.id==='x'?'':'');return R}
/** merged geometry for an outfit; ref-counted, a few idle ones are kept */
export const wearKey=(role,v,of,armed=true,cap=0)=>(cap?'c':'')+role+v+(armed?'':'u')+WS.map(s=>of[s]||'').join(),wearHas=k=>GEOW.has(k),wearDrop=k=>GEOW.delete(k);
/** a finished outfit from the other thread. keep: bosses stay in the wardrobe */
let keepW=34;
/** room for all that is made ahead during the start */
export const wearRoom=n=>{keepW=n};
export const wearList=()=>[...GEOW].filter(([k,g])=>g.args&&g.refs>0).map(([k,g])=>['w',g.args,k]);
export function wearPut(key,g,pin=false){if(GEOW.has(key))return;g.refs=0;g.key=key;g.pin=pin;g.use=++use;GEOW.set(key,g);tidy(g)}
const tidy=g=>{if(GEOW.size>keepW){let a=null;for(const e of GEOW.values())if(!e.refs&&!e.pin&&e!==g&&(!a||e.use<a.use))a=e;if(a){a.L.forEach(h=>h.dispose());GEOW.delete(a.key)}}};
export function wearGeo(role,v,of,armed=true,cap=0){const key=wearKey(role,v,of,armed,cap);let g=GEOW.get(key);if(g){g.use=++use;g.args??=[role,v,of,armed,cap];return g}
  const R=plan(role,v,of,armed);let n=0,T0=0;const I0=R.map(c=>{n+=c.n;T0+=c.I[0].length/3;return c.I[0]});
  // keep any mix of heavy pieces inside the player budget: merge the tiniest details, heaviest pieces first
  if(T0>59500)for(const cell of[.0068,.0105])for(const i of R.map((_,i)=>i).sort((a,b)=>I0[b].length-I0[a].length)){if(T0<=59500)break;const c=R[i];if(/^_(face|hair|beard|queue)/.test(c.id))continue;T0-=I0[i].length/3;I0[i]=c['R'+cell]||(c['R'+cell]=Uint32Array.from(T.lodI({P:c.P,N:n3(c),M:c.M,X:c.X,I:c.I[0]},cell,'x')));T0+=I0[i].length/3}
  if(cap){for(const cell of[.0068,.0105,.0145,.019,.025])for(const i of R.map((_,i)=>i).sort((a,b)=>I0[b].length-I0[a].length)){if(T0<=cap)break;const c=R[i];if(/^_(face|queue)/.test(c.id)||cell>.007&&c.sl==='head'||cell>.012&&(c.sl==='face'||/^_(hair|beard)/.test(c.id)))continue;T0-=I0[i].length/3;const k='R'+cell;I0[i]=c[k]||(c[k]=Uint32Array.from(T.lodI({P:c.P,N:n3(c),M:c.M,X:c.X,I:c.I[0]},cell,'x')));T0+=I0[i].length/3}}
  const I1=R.map(c=>c.I[1]);if(cap){let T1=0;for(const i of I1)T1+=i.length/3;for(const cell of[.030,.042])for(const i of R.map((_,i)=>i).sort((a,b)=>I1[b].length-I1[a].length)){if(T1<=cap*.42)break;const c=R[i];if(/^_face/.test(c.id)||cell>.035&&c.sl==='head')continue;/* a face keeps its mouth and eyes */T1-=I1[i].length/3;const k='R'+cell;I1[i]=c[k]||(c[k]=Uint32Array.from(T.lodI({P:c.P,N:n3(c),M:c.M,X:c.X,I:c.I[1]},cell,'x')));T1+=I1[i].length/3}}
  const I2=R.map(c=>c.I[2]);let T2=0;for(const i of I2)T2+=i.length/3;if(T2>7900)for(const i of R.map((_,i)=>i).sort((a,b)=>I2[b].length-I2[a].length)){if(T2<=7900)break;const c=R[i];if(/^_/.test(c.id))continue;T2-=I2[i].length/3;I2[i]=c.R2||(c.R2=Uint32Array.from(T.lodI({P:c.P,N:n3(c),M:c.M,X:c.X,I:c.I[2]},.075,'x')));T2+=I2[i].length/3}
  const ix=(c,l,k)=>l===2?I2[k]:l?I1[k]:I0[k];const P=new Float32Array(n*3),N=new Int16Array(n*4),C=new Uint8Array(n*4),U=new Float32Array(n*2),M=new Uint8Array(n*4),X=new Int8Array(n*4),J=new Uint8Array(n*4),W=new Uint16Array(n*4);const L=[0,1,2].map(l=>{let k=0;R.forEach((c,i)=>k+=ix(c,l,i).length);return new(n>65535?Uint32Array:Uint16Array)(k)}),at=[0,0,0];let o=0,ck=null;
  for(let ci=0;ci<R.length;ci++){const c=R[ci];P.set(c.P,o*3);N.set(c.N,o*4);C.set(c.C,o*4);U.set(c.U,o*2);M.set(c.M,o*4);X.set(c.X,o*4);J.set(c.J,o*4);W.set(c.W,o*4);for(let l=0;l<3;l++){const I=ix(c,l,ci),D=L[l],a=at[l];for(let i=0;i<I.length;i++)D[a+i]=I[i]+o;at[l]+=I.length}o+=c.n;if(c.ck)ck=c.ck}
  const B=(a,k,nr)=>new THREE.BufferAttribute(a,k,nr),at_={position:B(P,3),normal:B(N,4,true),color:B(C,4,true),uv:B(U,2),aM:B(M,4),aX:B(X,4,true),skinIndex:B(J,4),skinWeight:B(W,4,true)};const mk=I=>{const h=new THREE.BufferGeometry();for(const k in at_)h.setAttribute(k,at_[k]);h.setIndex(B(I,1));h.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.9,0),1.7);return h};
  const bp={...T.A.bp,...extBind(T.A.bp,ck?.cols)},names=[...T.BN,...EXT];const b=IT.get(of.body||DEF.body),k=IT.get(of.back);
  g={L:L.map(mk),bp:names.map(q=>new THREE.Vector3(...bp[q])),names,ck,wear:1,refs:0,key,use:++use,coat:!!b.coat||!!of.shoulders,back:(k&&(k.ext?.050:k.id==='lo_bedroll'?.12:.012))||0,thick:b.thick||.02,flare:b.flare||0,hood:IT.get(of.head)?.hood?1:0,tris:L.map(i=>i.length/3)};g.g=g.L[0];g.inv=g.bp.map(p=>new THREE.Matrix4().makeTranslation(-p.x,-p.y,-p.z));g.args=[role,v,of,armed,cap];GEOW.set(key,g);tidy(g);return g}
/** 64 extra palette entries: 8 per slot */
export function wearPal(pal,of,accent){const V3=THREE.Vector3,c=new THREE.Color();for(let i=16;i<80;i++)pal[i]=pal[i]||new V3();WS.forEach((s,si)=>{const it=IT.get(of[s]||DEF[s]),p=it?it.pal:[];for(let k=0;k<8;k++){let h=p[k]??0x807868;if(k===0){if(!of[s]&&DRAB[s])h=DRAB[s];if(it&&it.tint!==false&&of.tints[s]!=null)h=of.tints[s]}if(k===1&&it?.tl&&of.tints[s]!=null)h=of.tints[s];if(k===0&&accent!=null&&it?.acc0)h=accent;if(k===5&&accent!=null&&it?.own!==0)h=accent;c.set(h);pal[16+si*8+k].set(c.r,c.g,c.b)}});return pal}
/** standalone geometry of one item in bind pose, for icons */
export function itemGeo(role,v,id){const it=IT.get(id);if(!it)return null;const B=IT.get('cap_coat'),env={bulk:.004,thick:.022,shell:null,wide:false,tall:false,bt:0,neck:.0};return piece(role,v,it,env,'icon')}
/** build the parts every outfit shares while the loading screen is up */
export function warmWear(){wearGeo('captain',0,normOutfit('captain'));wearGeo('captain',0,normOutfit({...SETS.conquistador,feet:null}))}
export const _wdbg={CH};
