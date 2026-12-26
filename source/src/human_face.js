// Character creator: catalogue of faces and grooming, the captain's own head mesh (rebuilt live from a look), beauty portraits and thumbnails.
import * as THREE from 'three';
import { G as TG, clamp, sat, lerp, rng, damp } from './util.js';
import { Out } from './human_mesh.js';
import { charMaterial, buildDepth, RIG, HO } from './human_tex.js';
import { headField, makeFace, makeEars } from './human_head.js';
import { growHair, growBeard, growBrows, hairDens, beardDens, HAIRS, BEARDS, BROWS } from './human_hair.js';
import { lookOf, SLOT } from './human_dress.js';
import { wearItem } from './human_wear.js';
import { makeHuman } from './human.js';
import { registerFace, onFace, FACES } from './gear_registry.js';
const V3=THREE.Vector3,V4=THREE.Vector4,FC=[
 ['corsair','Rafe',{jaw:1.04,chin:1.06,cleft:.5,brow:1.12,cheek:1.04,gaunt:.65,hook:.15,lips:1.05},{skin:'bronze',eyes:'grey',hair:'quiff',hairColor:'umber',beard:'short',brows:'natural',age:.35}],
 ['bruiser','Bram',{jaw:1.13,chin:1.14,chinL:.3,brow:1.32,noseW:1.12,noseL:.98,hook:.4,asym:2.2,neck:1.10,gaunt:.60,lips:1.0,hood:.25,cheek:1.05},{skin:'tan',eyes:'hazel',hair:'shaved',hairColor:'umber',beard:'stubble',brows:'heavy',scar:'nose',build:'broad',age:.42}],
 ['nobleman','Julian',{w:.985,jaw:.98,chin:1.0,noseL:1.03,noseW:.92,hook:.25,lips:1.0,brow:1.0,gaunt:.95,cheek:1.10,chinL:.2,nl:.6},{skin:'fair',eyes:'blue',hair:'slick',hairColor:'chestnut',beard:'vandyke',brows:'natural',age:.38}],
 ['deckhand','Finn',{w:.985,jaw:.97,chin:1.0,brow:.88,gaunt:.55,lips:1.18,eye:1.05,nl:.3,noseL:.98,noseW:.95,cheek:1.02,tip:.4},{skin:'honey',eyes:'green',hair:'windswept',hairColor:'sandy',beard:'none',brows:'natural',age:.05,build:'slim'}],
 ['islander','Kofi',{w:1.01,jaw:1.07,noseW:1.24,noseL:.98,noseP:-.2,lips:1.38,cheek:1.12,brow:1.08,gaunt:.62,mouthW:1.06,nl:.7},{skin:'umber',eyes:'dark',hair:'locs',hairColor:'black',beard:'goatee',brows:'natural',age:.3,build:'broad'}],
 ['navigator','Ren',{w:1.0,cheek:1.16,brow:.84,noseP:-.7,noseW:1.02,noseL:1.0,hood:.65,tilt:.65,lips:1.12,gaunt:.75,jaw:1.02,chin:.98,nl:.5},{skin:'honey',eyes:'dark',hair:'topknot',hairColor:'black',beard:'stubble',brows:'straight',age:.28}],
 ['falcon','Samir',{w:.985,hook:.85,noseL:1.06,noseP:.4,gaunt:1.05,chin:1.04,chinL:.3,cheek:1.10,brow:1.16,jaw:1.02,lips:1.08,hood:.15},{skin:'sienna',eyes:'amber',hair:'long',hairColor:'black',beard:'short',brows:'heavy',age:.4}],
 ['saltdog','Walter',{w:1.01,brow:1.24,hook:.55,noseL:1.05,noseW:1.06,gaunt:1.10,hood:.55,nl:1.5,chin:1.08,jaw:1.06,ear:1.06,cheek:1.08},{skin:'ruddy',eyes:'ice',hair:'swept',hairColor:'silver',beard:'full',brows:'heavy',age:.92}],
 ['innkeeper','Gus',{w:1.03,fat:.55,jaw:1.10,chin:1.10,noseW:1.12,noseL:1.0,gaunt:.20,cheek:1.04,neck:1.10,brow:1.12,lips:1.05,nl:1.0},{skin:'ruddy',eyes:'hazel',hair:'crop',hairColor:'ginger',beard:'full',brows:'heavy',build:'stout',age:.5}],
 ['tempest','Rosa',{fem:1,jaw:1.0,chin:1.0,cheek:1.12,gaunt:.75,lips:1.32,noseW:.96,hook:.10,tilt:.55,eye:1.06,nl:.3},{skin:'tan',eyes:'green',hair:'waves',hairColor:'auburn',beard:'none',brows:'arched',age:.15}],
 ['quartermaster','Amara',{fem:1,w:1.0,jaw:1.04,chin:1.04,noseW:1.20,noseL:.98,lips:1.55,cheek:1.16,gaunt:.70,mouthW:1.05,eye:1.07,tilt:.4,nl:.3},{skin:'ebony',eyes:'dark',hair:'braids',hairColor:'black',beard:'none',brows:'natural',age:.2}],
 ['heiress','Elise',{fem:1,w:.975,jaw:.95,chin:.95,noseW:.88,noseL:.97,tip:.6,lips:1.30,eye:1.10,gaunt:.62,cheek:1.08,tilt:.25,nl:.15},{skin:'fair',eyes:'blue',hair:'bob',hairColor:'blond',beard:'none',brows:'thin',age:.05,build:'slim'}],
 ['pearl','Mei',{fem:1,cheek:1.14,noseP:-.6,noseW:.97,noseL:.96,hood:.40,tilt:.85,lips:1.30,gaunt:.58,jaw:.97,chin:.93,eye:1.06,nl:.2},{skin:'honey',eyes:'brown',hair:'fringe',hairColor:'black',beard:'none',brows:'straight',age:.1}],
 ['widow','Vivian',{fem:1,w:.99,jaw:1.02,chin:1.02,noseL:1.04,hook:.35,gaunt:1.0,cheek:1.16,lips:1.15,hood:.30,tilt:.45,nl:.9,chinL:.2,eye:1.03},{skin:'olive',eyes:'grey',hair:'greyswept',hairColor:'umber',beard:'none',brows:'arched',age:.72}],
 ['scout','Priya',{fem:1,w:.985,jaw:.98,chin:.97,noseL:1.02,noseW:1.0,hook:.2,cheek:1.10,gaunt:.62,lips:1.40,eye:1.12,tilt:.6,nl:.25,brow:1.05},{skin:'bronze',eyes:'dark',hair:'halfup',hairColor:'black',beard:'none',brows:'natural',age:.12}],
 ['reef','Leilani',{fem:1,w:1.01,jaw:1.03,chin:1.0,noseW:1.12,noseL:.96,cheek:1.16,gaunt:.52,lips:1.45,mouthW:1.04,eye:1.06,tilt:.6,nl:.3},{skin:'sienna',eyes:'hazel',hair:'long',hairColor:'umber',beard:'none',brows:'natural',age:.22}]];
for(const[id,name,shape,look]of FC)registerFace({id,name,shape,look});
registerFace({id:'duelist',name:'Lucien',shape:{w:.975,jaw:.99,chin:1.02,chinL:.35,noseL:1.05,noseW:.88,hook:.30,noseP:.3,cheek:1.16,gaunt:1.0,brow:1.06,lips:1.02,eye:1.03,tilt:.35,nl:.6},look:{skin:'fair',eyes:'ice',hair:'slick',hairColor:'black',beard:'handlebar',brows:'arched',scar:'cheek',build:'slim',age:.30}});
registerFace({id:'gunner',name:'Magnus',shape:{w:1.02,jaw:1.16,chin:1.16,cleft:.7,brow:1.26,noseW:1.08,noseL:1.02,hook:.35,cheek:1.10,gaunt:.55,neck:1.10,lips:.98,hood:.2},look:{skin:'ruddy',eyes:'blue',hair:'undercut',hairColor:'blond',beard:'long',brows:'heavy',scar:'long',build:'broad',age:.45}});
registerFace({id:'siren',name:'Isolde',shape:{fem:1,w:.98,jaw:.97,chin:.97,noseL:.97,noseW:.90,tip:.5,cheek:1.16,gaunt:.62,lips:1.48,eye:1.12,tilt:.7,nl:.15},look:{skin:'porcelain',eyes:'ice',hair:'long',hairColor:'black',beard:'none',brows:'arched',scar:'brow',age:.12,build:'slim'}});
registerFace({id:'corsaire',name:'Zahra',shape:{fem:1,w:1.0,jaw:1.03,chin:1.0,noseW:1.06,noseL:1.0,hook:.15,cheek:1.14,gaunt:.58,lips:1.50,mouthW:1.03,eye:1.10,tilt:.55,nl:.25,brow:1.05},look:{skin:'umber',eyes:'amber',hair:'curls',hairColor:'black',beard:'none',brows:'natural',scar:'none',age:.18}});
const T=a=>a.map(([id,name,hex])=>({id,name,hex})),pub=f=>({id:f.id,name:f.name,sex:f.shape.fem?'f':'m',preset:{face:f.id,scar:'none',tattoo:'none',build:'average',sliders:{},beardColor:f.look.hairColor,...f.look}});
export const LOOKS={def:null,
  faces:FACES.map(pub),
  skins:T([['porcelain','Porcelain',0xe6bda0],['fair','Fair',0xdcac8a],['ruddy','Ruddy',0xd29b7a],['honey','Honey',0xcf9c70],['olive','Olive',0xbd8c62],['tan','Sun-tanned',0xb98059],['bronze','Bronze',0xa87a60],['sienna','Sienna',0x966040],['umber','Umber',0x774a30],['mahogany','Mahogany',0x64402d],['ebony','Ebony',0x54382b],['ghostly','Fever pale',0xd3b8a4]]),
  eyes:[...T([['brown','Brown',0x5f3516],['dark','Near black',0x2c190e],['hazel','Hazel',0x6e6130],['amber','Amber',0x9a6420],['green','Green',0x4d7546],['blue','Blue',0x3f7196],['ice','Ice blue',0x86aabb],['grey','Grey',0x5d6e72],['seaglass','Sea glass',0x4b8480]]),{id:'odd',name:'Odd eyes',hex:0x5b86a0,hex2:0x6b4a22}],
  hair:HAIRS,beards:BEARDS,
  hairColors:T([['black','Black',0x120e0c],['umber','Dark brown',0x2a1a11],['chestnut','Chestnut',0x4a2a17],['brown','Mid brown',0x5c3d25],['auburn','Auburn',0x68291a],['ginger','Ginger',0x9a4a1e],['sandy','Sandy',0x8c6a43],['blond','Blond',0xb28e58],['silver','Silver',0x85827c],['white','White',0xc9c4b8]]),
  brows:BROWS,
  scars:[['none','None'],['brow','Split brow'],['cheek','Cheek slash'],['lip','Split lip'],['nose','Broken bridge'],['cross','Crossed cuts'],['burn','Powder burn'],['long','Temple to jaw']].map(([id,name])=>({id,name})),
  tattoos:[['none','None'],['star','Compass star'],['chin','Chin lines'],['dots','Dots and bars'],['band','Soot band'],['slash','Red war stripes'],['rope','Rope collar'],['serpent','Sea serpent']].map(([id,name])=>({id,name})),
  builds:[['slim','Slim'],['average','Average'],['broad','Broad'],['stout','Stout']].map(([id,name])=>({id,name})),
  sliders:['jaw','nose','brow','cheek','lips','eyeSize','earSize']};
const BLD={slim:[-.085,-.14,0],average:[0,0,0],broad:[.105,.16,0],stout:[.150,.13,.085]},FI=new Map(FACES.map(f=>[f.id,[f.id,f.name,f.shape,f.look]])),has=(l,id)=>l.some(e=>e.id===id),hex=(l,id)=>(l.find(e=>e.id===id)||l[0]).hex;
onFace(f=>{FI.set(f.id,[f.id,f.name,f.shape,f.look]);LOOKS.faces.push(pub(f))});
export const DEFAULT_LOOK={face:'corsair',skin:'bronze',eyes:'grey',hair:'tied',hairColor:'umber',beard:'short',beardColor:'umber',brows:'natural',scar:'brow',tattoo:'none',build:'average',age:.38,sliders:{}};
LOOKS.def=DEFAULT_LOOK;LOOKS._F=id=>({...(FI.get(id)||FC[0])[2]});
/** fills gaps, drops unknown ids; safe for data from saves and peers */
export function normLook(l){l=l||DEFAULT_LOOK;const f=FI.has(l.face)?l.face:'corsair',p=FI.get(f)[3],r={face:f},pk=(k,list,d)=>r[k]=has(list,l[k])?l[k]:has(list,p[k])&&l[k]===undefined?p[k]:d;
  pk('skin',LOOKS.skins,'bronze');pk('eyes',LOOKS.eyes,'grey');pk('hair',LOOKS.hair,'tied');pk('hairColor',LOOKS.hairColors,'umber');pk('beard',LOOKS.beards,'none');r.beardColor=has(LOOKS.hairColors,l.beardColor)?l.beardColor:r.hairColor;pk('brows',LOOKS.brows,'natural');pk('scar',LOOKS.scars,'none');pk('tattoo',LOOKS.tattoos,'none');pk('build',LOOKS.builds,'average');r.age=sat(+(l.age??p.age??(FI.get(f)[2].fem?.12:.35))||0);
  r.sliders={};for(const k of LOOKS.sliders)r.sliders[k]=Math.round(clamp(+(l.sliders?.[k])||0,-1,1)*10)/10;return r}
/** a plausible random captain; r = random function */
export function randomLook(r=Math.random){const pk=a=>a[Math.floor(r()*a.length)].id,f=pk(LOOKS.faces),fem=FI.get(f)[2].fem,g=r()<.6?FI.get(f)[3].hair:pk(LOOKS.hair);const o={face:f,skin:r()<.5?FI.get(f)[3].skin:pk(LOOKS.skins),eyes:r()<.96?pk(LOOKS.eyes.slice(0,9)):'odd',hair:g,hairColor:pk(LOOKS.hairColors),beard:fem?'none':pk(LOOKS.beards),brows:pk(LOOKS.brows),scar:r()<.5?'none':pk(LOOKS.scars),tattoo:r()<.7?'none':pk(LOOKS.tattoos),build:pk(LOOKS.builds),age:r()*.8,sliders:{}};for(const k of LOOKS.sliders)o.sliders[k]=(r()+r()-1)*.9;return normLook(o)}
// the tailor's captain: no head of his own any more, but hats, masks and collars are still cut to this block
{const c=lookOf('captain',0);c.h='none';c.b=0;c.ear=0;c.f={own:1,jaw:1.07,chin:1.05,noseP:.6,brow:1.1,gaunt:.3,asym:0}}
// ---------------------------------------------------------------- pieces
const lru=(m,k,n,mk,kill)=>{let v=m.get(k);if(v){m.delete(k);m.set(k,v);return v}v=mk();m.set(k,v);if(m.size>n){const[a,b]=m.entries().next().value;m.delete(a);kill&&kill(b)}return v};
const FLD=new Map(),PC=new Map(),HG=new Map();let BIX=null;
const faceKey=l=>l.face+Object.values(l.sliders).join();
function field(l){return lru(FLD,faceKey(l),8,()=>{const f={...FI.get(l.face)[2]},s=l.sliders,a=(k,v)=>f[k]=(f[k]??({hook:0,noseP:0,fat:0,chinL:0})[k]??1)+v;
  a('jaw',s.jaw*.09);a('chin',s.jaw*.10);a('noseL',s.nose*.07);a('noseW',s.nose*.13);a('noseP',s.nose*.8);a('brow',s.brow*.32);a('cheek',s.cheek*.13);f.gaunt=clamp((f.gaunt??.5)+s.cheek*.3,.05,1.5);a('lips',s.lips*.36);a('eye',s.eyeSize*.08);a('ear',s.earSize*.16);if(f.fem)f.neck=(f.neck??1)*.77;return headField(f)})}
function pack(o){const P=o.P,N=o.N,I=o.I,n=P.length/3,q=(S,k,A,m,lo,hi)=>{const v=new A(n*4);for(let i=0;i<n;i++)for(let j=0;j<k;j++)v[i*4+j]=Math.max(lo,Math.min(hi,Math.round(S[i*k+j]*m)));return v};
  for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];if((uy*vz-uz*vy)*(N[a]+N[b]+N[c])+(uz*vx-ux*vz)*(N[a+1]+N[b+1]+N[c+1])+(ux*vy-uy*vx)*(N[a+2]+N[b+2]+N[c+2])<0){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t}}
  const mm=new Uint8Array(n*4);for(let i=0;i<n*4;i++)mm[i]=Math.min(255,Math.round(o.M[i]*(i%4>1?200:1)));
  return{n,P:Float32Array.from(P),N:q(N,3,Int16Array,32767,-32767,32767),C:q(o.C,3,Uint8Array,127.5,0,255),U:Float32Array.from(o.U),M:mm,X:q(o.X,4,Int8Array,127,-127,127),J:Uint8Array.from(o.J),W:q(o.W,4,Uint16Array,65535,0,65535),I:[Uint32Array.from(I),coarse(o,.0068,.0095),coarse(o,.0150,.0200)]}}
/** clustered index: c for skin features, ch for hair */
function coarse(o,c,ch){const n=o.P.length/3,m=new Map(),rep=new Uint32Array(n);for(let i=0;i<n;i++){const la=o.M[i*4],sl=o.M[i*4+1],x=o.P[i*3],y=o.P[i*3+1],z=o.P[i*3+2],e=la===4?ch:z>HO[2]+.05&&y>HO[1]-.09?c*.75:c*1.5;const k=(la*20+sl)+','+Math.round(x/e)+','+Math.round(y/e)+','+Math.round(z/e)+(la===4?'':o.N[i*3+2]>0?'f':'b');let r=m.get(k);if(r===undefined)m.set(k,r=i);rep[i]=r}
  const I=[],seen=new Set();for(let i=0;i<o.I.length;i+=3){const a=rep[o.I[i]],b=rep[o.I[i+1]],d=rep[o.I[i+2]];if(a===b||b===d||a===d)continue;const s=Math.min(a,b,d),l=Math.max(a,b,d),k=(s*65536+(a+b+d-s-l))*65536+l;if(seen.has(k))continue;seen.add(k);I.push(a,b,d)}return Uint32Array.from(I)}
const piece=(k,fn)=>lru(PC,k,70,()=>{const o=new Out();fn(o);return pack(o)});
const FULL={top:.2,ears:1,hair:1,beard:1,tail:1,tq:0,key:''};
/** what the outfit leaves visible */
function fit(of){if(of===undefined)return FULL;if(!of)return{top:.062,ears:1,hair:1,beard:1,tail:1,tq:0,key:'t'};const g=s=>wearItem(of[s]),H=g('head'),A=g('face'),B=g('body'),K=g('back'),top=H?(H.hatY??.062):.2,r={hd:H&&H.hood?1:0,top:H&&H.hood?.2:top,ears:H&&H.ears===0||A&&A.ears===0?0:1,hair:H&&H.hair==='none'?0:1,beard:A&&A.noBeard||H&&H.noBeard?0:1,tail:H&&H.noQueue||B&&B.noQueue||K&&K.ext&&K.wide?0:1,tq:Math.max(B?.tailOut||0,B?.coat?0:.004)+(K&&K.id==='lo_bedroll'?.02:0)};r.key=[r.hd,top,r.ears,r.hair,r.beard,r.tail,r.tq].join('/');return r}
function pieces(l,f){const H=field(l),fk=faceKey(l),fem=H.L.f,S_=SLOT,b=n=>BIX[n],base=(out,s)=>({out,b,S_,H,hi:true,R:rng(s),mode:f.top<.12?'hat':'full',top:f.top}),S={fem,brows:l.brows,own:1,tail:f.tail,tailOut:f.tq,vol:1,burns:/none|moustache|goatee|vandyke/.test(l.beard)?0:.010,recede:l.age>.7&&!fem?(l.age-.7)*2:.12*(fem?0:1)};
  const sk=!f.hair||f.top<.055||/^(bald|shaved|undercut|braids|crop|quiff)$/.test(l.hair)?0:1,L=[piece('f'+fk+l.hair+l.beard+sk+S.recede,out=>makeFace({...base(out,1),dens:{hair:hairDens(l.hair,S,H),beard:beardDens(l.beard,S)},cull:sk&&f.top<.15?p=>p[1]>f.top+.012:null/* the scalp stays under the hair: between two strands one must not see the sky */})),piece('w'+fk+l.brows,out=>growBrows(base(out,3),S))];
  if(f.ears)L.push(piece('e'+fk,out=>makeEars({...base(out,2),ring:1})));
  if(f.hair)L.push(piece('h'+l.hair+fem+f.top+f.tail+f.tq+S.recede+S.burns+H.F.w,out=>growHair({...base(out,l.hair.length*131+7),H:SKULL(H)},l.hair,S)));
  if(f.beard)L.push(piece('b'+fk+l.beard,out=>growBeard(base(out,11),l.beard,S)));return L}
const SKULL=H=>H;
/** merged, levelled head geometry */
function headGeo(l,f){if(f.hd&&!/^(bald|shaved|crop)$/.test(l.hair))l={...l,hair:'slick'};/* under a hood the hair is combed back close */const k=faceKey(l)+'|'+[l.hair,l.beard,l.brows,l.age>.7?l.age:0].join()+'|'+f.key;return lru(HG,k,10,()=>{const L=pieces(l,f);let n=0;for(const c of L)n+=c.n;const P=new Float32Array(n*3),N=new Int16Array(n*4),C=new Uint8Array(n*4),U=new Float32Array(n*2),M=new Uint8Array(n*4),X=new Int8Array(n*4),J=new Uint8Array(n*4),W=new Uint16Array(n*4);let o=0;const IX=[[],[],[]];
    for(const c of L){P.set(c.P,o*3);N.set(c.N,o*4);C.set(c.C,o*4);U.set(c.U,o*2);M.set(c.M,o*4);X.set(c.X,o*4);J.set(c.J,o*4);W.set(c.W,o*4);for(let q=0;q<3;q++){const a=c.I[q],d=IX[q];for(let i=0;i<a.length;i++)d.push(a[i]+o)}o+=c.n}
    const B=(a,k,nr)=>new THREE.BufferAttribute(a,k,nr),at={position:B(P,3),normal:B(N,4,true),color:B(C,4,true),uv:B(U,2),aM:B(M,4),aX:B(X,4,true),skinIndex:B(J,4),skinWeight:B(W,4,true)};
    return IX.map(I=>{const g=new THREE.BufferGeometry();for(const k in at)g.setAttribute(k,at[k]);g.setIndex(B(n>65535?new Uint32Array(I):new Uint16Array(I),1));g.boundingSphere=new THREE.Sphere(new V3(0,1.6,0),.6);g.boundingBox=new THREE.Box3(new V3(-.3,1.2,-.4),new V3(.3,1.95,.4));return g})},g=>g.forEach(x=>x.dispose()))}
// ---------------------------------------------------------------- colours and marks
const cc=new THREE.Color(),st=(v,h,k=1)=>{cc.set(h);v.set(cc.r*k,cc.g*k,cc.b*k)};
function paint(m,l,hd=0){const u=m.userData.u,p=u.uPal.value,f=FI.get(l.face)[2],fem=f.fem?1:0,E=LOOKS.eyes.find(e=>e.id===l.eyes)||LOOKS.eyes[0],ix=(a,id)=>Math.max(0,a.findIndex(e=>e.id===id));
  st(p[0],hex(LOOKS.skins,l.skin));st(p[1],hex(LOOKS.hairColors,l.hairColor));st(p[15],E.hex);st(u.uBC.value,hex(LOOKS.hairColors,l.beardColor),.94);if(E.hex2){cc.set(E.hex2);u.uE2.value.set(cc.r,cc.g,cc.b,1)}else u.uE2.value.w=0;
  const sun={porcelain:.25,ghostly:.1,fair:.55}[l.skin]??.5;u.uFA.value.set(l.beard==='none'?.14+.12*l.age:l.beard==='stubble'?.30:.30,l.age*(fem?.8:1),ix(LOOKS.scars,l.scar),({heavy:1.3,thin:.55,arched:.9}[l.brows]??1)*(fem?.68:1));u.uFB.value.set({porcelain:.6,fair:.55,ruddy:.6}[l.skin]??.15,l.skin==='ruddy'?1.15:l.skin==='ghostly'?.35:.75,hd,fem);u.uFC.value.set(ix(LOOKS.tattoos,l.tattoo),sun*(.5+l.age*.8),({arched:1.12,straight:.45,heavy:.62}[l.brows]??(fem?1:.72))*(l.brows==='slit'?-1:1),l.hair==='greyswept'?1:l.age>.72?(l.age-.72)*1.6:0);
  const b=BLD[l.build];u.uBd.value.set(b[0],b[1],b[2],fem);u.uFm?.value.set(0,0,0,0)}
// ---------------------------------------------------------------- live captain
const SHARE={v:0,look:null},PLAYER=7; // the player's captain and his doubles in the wardrobe pictures share one face
function show(h,l){const H=h._head;H.look=l;const of=H.fitO=h._o._bare?undefined:h.outfit,g=headGeo(l,fit(of));H.L=g;H.m.geometry=g[h.forceLod??0];for(const m of[h.mat0,h.matW])if(m)paint(m,l,fit(of).hd||0);const b=h.mat.userData.u.uBd.value,on=b.x||b.y||b.w;if(on){H.dp=H.dp||buildDepth(H.ub={uBd:{value:new V4()},uEx:{value:new V4()}});H.ub.uBd.value.copy(b)}for(const m of[h.mesh,H.m])m.customDepthMaterial=on?H.dp:undefined}
/** gives a captain his own head. Called once from the Human constructor */
export function attachHead(h,look){if(!BIX){BIX={};h.bones.forEach((b,i)=>BIX[b.name]=i);const p=h.G.bp;RIG.a.value.copy(p[BIX.upper_armL]);RIG.b.value.copy(p[BIX.handL])}
  const P=Object.getPrototypeOf(h),own=h._o.seed===PLAYER&&!h._o._solo;h._head={m:new THREE.SkinnedMesh(new THREE.BufferGeometry(),h.mat),ex:new V4(),et:0,eg:new V4(),dx:0,dy:0,dt:0,v:0};const H=h._head,m=H.m;m.castShadow=m.receiveShadow=true;m.boundingSphere=new THREE.Sphere(new V3(0,.9,0),1.8);h.mesh.add(m);m.bind(h.mesh.skeleton,new THREE.Matrix4());
  /** live restyle, returns ms */
  h.setLook=l=>{const t0=performance.now();l=normLook(l);if(own){SHARE.look=l;H.v=++SHARE.v}show(h,l);return performance.now()-t0};h.getLook=()=>structuredClone(H.look);
  h.setOutfit=(o,c)=>{const r=P.setOutfit.call(h,o,c);m.bind(h.mesh.skeleton,m.bindMatrix);if(H.look)show(h,H.look);m.material=h.mesh.material;return r};
  h._setMat=q=>{P._setMat.call(h,q);m.material=h.mesh.material};h.setGhost=q=>{P.setGhost.call(h,q);m.material=h.mesh.material;m.castShadow=h.mesh.castShadow};
  h.dispose=()=>{P.dispose.call(h);H.dp?.dispose()};
  h.update=(dt,s)=>{P.update.call(h,dt,s);if(own&&H.v!==SHARE.v){H.v=SHARE.v;show(h,SHARE.look)}const l=h.G.L.indexOf(h.mesh.geometry),g=H.L[h.forceLod??Math.max(0,Math.min(2,l<0?0:l-(h.G.wear?0:1)))]||H.L[0];if(m.geometry!==g)m.geometry=g;live(h,H,Math.min(dt,.05),s)};
  H.look=normLook(look||(own&&SHARE.look)||DEFAULT_LOOK);if(own){if(look){SHARE.look=H.look;SHARE.v++}H.v=SHARE.v}show(h,H.look)}
const _e=new THREE.Euler(),_q=new THREE.Quaternion();
/** darting eyes, small shifts of brow and mouth, effort and pain */
function live(h,H,dt,s){if(h.dist>14)return;H.dt-=dt;if(H.dt<0){H.dt=.16+Math.random()*Math.random()*1.5;const k=Math.random()<.75?.035:.09;H.dx=(Math.random()-.5)*2*k;H.dy=(Math.random()-.5)*k}
  _q.setFromEuler(_e.set(H.dy,H.dx,0));for(const n of['eyL','eyR'])h.bones[BIX[n]].quaternion.multiply(_q);
  H.et-=dt;if(H.et<0){H.et=1.2+Math.random()*3.5;const r=Math.random();r<.35?H.eg.set(0,.12,0,.05):r<.55?H.eg.set(.35,0,.10,0):r<.75?H.eg.set(-.05,.45,-.10,.35):r<.9?H.eg.set(.1,0,.45,.35):H.eg.set(.55,.15,-.05,0)}
  const f=h.atkD||h.atkT<.5?1:0,p=h.ht<.6?1:0,E=H.ex,k=1-Math.exp(-7*dt);E.x+=(lerp(H.eg.x,-.2,f)-E.x)*k;E.y+=(Math.max(H.eg.y,f*1.0,p*1.2)-E.y)*k;E.z+=((f||p?-.35:H.eg.z)-E.z)*k;E.w+=(Math.max(H.eg.w,f*.7,p*1.3)-E.w)*k;if(h.dead)E.set(0,0,0,0);h.mat.userData.u.uEx.value.copy(E);if(H.ub)H.ub.uEx.value.copy(E)}
// ---------------------------------------------------------------- studio
let KIT=null;
function studio(r){if(KIT)return KIT;const es=new THREE.Scene();es.add(new THREE.Mesh(new THREE.SphereGeometry(10,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 p;float bx(vec3 d,vec3 c,float w){return smoothstep(cos(w),cos(w*.70),dot(d,normalize(c)));}
 void main(){vec3 d=normalize(p);vec3 c=mix(vec3(.050,.040,.034),vec3(.13,.15,.19),smoothstep(-.5,.9,d.y));c+=vec3(6.2,5.7,5.1)*bx(d,vec3(-.95,.85,1.0),.42);c+=vec3(1.1,1.5,2.2)*bx(d,vec3(1.5,.45,-.55),.45);c+=vec3(.55,.42,.32)*bx(d,vec3(.9,-.2,1.),.5);gl_FragColor=vec4(c,1.);}`})));
  const pm=new THREE.PMREMGenerator(r),env=pm.fromScene(es).texture;pm.dispose();const sc=new THREE.Scene();sc.environment=env;sc.environmentIntensity=.75;const k=new THREE.DirectionalLight(0xfff1e2,2.9),f=new THREE.DirectionalLight(0xffe6d0,.5),w=new THREE.DirectionalLight(0x9cc0ff,2.4),w2=new THREE.DirectionalLight(0xffb070,1.1);k.position.set(-2.4,2.6,3.6);f.position.set(3.2,-.2,3.);w.position.set(3.4,2.4,-3.4);w2.position.set(-3.6,.8,-3);
  k.castShadow=true;k.shadow.mapSize.set(1024,1024);k.shadow.bias=-.0006;k.shadow.normalBias=.004;k.shadow.radius=3;k.target.position.set(0,1.62,.05);k.position.y+=1.5;Object.assign(k.shadow.camera,{left:-.34,right:.34,top:.34,bottom:-.34,near:.5,far:9});sc.add(k,k.target,f,w,w2,new THREE.HemisphereLight(0xcfdcff,0x4a372a,.34));
  const qm=new THREE.ShaderMaterial({uniforms:{t:{value:null},px:{value:new THREE.Vector2()}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`uniform sampler2D t;uniform vec2 px;varying vec2 u;vec3 aces(vec3 x){x*=.80;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){vec4 c=vec4(0.);for(int i=0;i<2;i++)for(int j=0;j<2;j++){vec4 s=texture2D(t,u+(vec2(i,j)-.5)*px);c+=vec4(min(s.rgb,vec3(6.)),s.a);}c*=.25;vec3 q=c.a>.004?c.rgb/mix(max(c.a,.3),1.,smoothstep(.58,.74,c.a)):vec3(0.);q=aces(q);q=mix(q*12.92,1.055*pow(max(q,1e-5),vec3(1./2.4))-.055,step(.0031308,q));gl_FragColor=vec4(q,smoothstep(0.,.74,c.a));}`,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false}),qs=new THREE.Scene(),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),qm);q.frustumCulled=false;qs.add(q);
  return KIT={sc,k,qs,qm,pc:new THREE.PerspectiveCamera(20,1,.1,20),rt:new Map(),hold:new THREE.Group()}}
const c0=new THREE.Color();
function shoot(r,K,w,h,cx){const key=w+'x'+h,cam=K.pc;let rt=K.rt.get(key);if(!rt){if(K.rt.size>3){const[a,b]=K.rt.entries().next().value;b.forEach(x=>x.dispose());K.rt.delete(a)}rt=[new THREE.WebGLRenderTarget(w*2,h*2,{type:THREE.HalfFloatType,samples:4}),new THREE.WebGLRenderTarget(w,h,{depthBuffer:false})];K.rt.set(key,rt)}
  const S={t:r.getRenderTarget(),f:r.getActiveCubeFace(),l:r.getActiveMipmapLevel(),tm:r.toneMapping,ac:r.autoClear,a:r.getClearAlpha(),sh:r.shadowMap.autoUpdate,nu:r.shadowMap.needsUpdate,xr:r.xr.enabled};r.getClearColor(c0);
  try{r.toneMapping=THREE.NoToneMapping;r.autoClear=true;r.shadowMap.autoUpdate=true;r.xr.enabled=false;r.setClearColor(0,0);r.setRenderTarget(rt[0]);r.render(K.sc,cam);K.qm.uniforms.t.value=rt[0].texture;K.qm.uniforms.px.value.set(.5/w,.5/h);r.setRenderTarget(rt[1]);r.render(K.qs,cam);const n=w*h*4,b=new Uint8Array(n),d=cx.createImageData(w,h);r.readRenderTargetPixels(rt[1],0,0,w,h,b);for(let y=0;y<h;y++)d.data.set(b.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);cx.putImageData(d,0,0)}
  finally{r.setRenderTarget(S.t,S.f,S.l);r.toneMapping=S.tm;r.autoClear=S.ac;r.setClearColor(c0,S.a);r.shadowMap.autoUpdate=S.sh;r.shadowMap.needsUpdate=S.nu;r.xr.enabled=S.xr}}
const aim=(K,w,h,y,z,half,pitch=.03)=>{const c=K.pc,d=half/Math.tan(10*Math.PI/180)*Math.max(1,.86/(w/h));c.aspect=w/h;c.position.set(0,y+Math.sin(pitch)*d,z+Math.cos(pitch)*d);c.lookAt(0,y,z);c.updateProjectionMatrix();c.updateMatrixWorld()};
let PH=null,PCV=null,PO='',PLK='';
/** head and shoulders on a transparent canvas that is reused from call to call. outfit: object, set name, null (role clothes) or undefined (bare-headed shirt). yaw 0 faces the viewer; zoom 1 = bust, 2 = face */
export function lookPortrait(renderer,look,outfit,w=420,h=480,yaw=0,zoom=1,_body=0){const K=studio(renderer),l=normLook(look),lk=JSON.stringify(l),ok=JSON.stringify(outfit===undefined?{}:outfit);
  if(!PH){PH=makeHuman({role:'captain',seed:991,_solo:1,look:l});PH.forceLod=0;PH.setWeapon(false);if(PH.cut)PH.cut.visible=false;PO=null;PLK=lk}if(ok!==PO){PO=ok;PH.setOutfit(outfit===undefined?{}:outfit)}if(lk!==PLK){PLK=lk;PH.setLook(l)}
  if(!PCV)PCV=document.createElement('canvas');if(PCV.width!==w||PCV.height!==h){PCV.width=w;PCV.height=h}
  const now=performance.now()/1000,dt=Math.min(.05,Math.max(0,now-(PH._pt||now)));PH._pt=now;PH.dist=2;for(let i=0;i<(PH.cloak&&!PH._cl?14:1);i++)PH.update(dt||1/60,{speed:0,grounded:true,pose:'free'});PH._cl=!!PH.cloak;PH.group.rotation.y=0;PH.group.updateMatrixWorld(true);const hb=PH.bones[BIX.head];
  K.hold.clear();K.hold.rotation.set(0,yaw,0);K.hold.add(PH.group);K.sc.add(K.hold);K.hold.updateMatrixWorld(true);const c=new V3().setFromMatrixPosition(hb.matrixWorld),tall=outfit!==undefined&&PH.outfit?.head&&zoom<1.3?1:0;K.hold.position.set(-c.x,0,-c.z);K.hold.updateMatrixWorld(true);const y0=1.62+(c.y-RIG_H(PH)),z=Math.max(.6,zoom),half=.245/z*(1+.16*tall);aim(K,w,h,_body?1.16:lerp(1.600,1.640,sat(z-1))+.030*tall+(c.y-RIG_H(PH)),.03,_body?.60:half);
  try{shoot(renderer,K,w,h,PCV.getContext('2d'))}finally{K.hold.clear();K.sc.remove(K.hold);K.hold.position.set(0,0,0)}return PCV}
const RIG_H=h=>h.G.bp[BIX.head].y;
const TH=new Map();let TM=null;
const VWT={face:[.42,1.625,.150,.02],hair:[-.62,1.665,.165,.10],beard:[.35,1.585,.112,-.02],scar:[0,1.635,.105,0],tattoo:[0,1.625,.118,0],brows:[.12,1.675,.055,0],eyes:[.10,1.663,.034,0],skin:[.45,1.63,.13,0],hairColor:[-.7,1.68,.15,.12],beardColor:[.35,1.585,.112,0]};
/** small square picture as a data URL. partKind: face|hair|beard|brows|scar|tattoo|build|eyes|skin|hairColor|beardColor; base = look to show it on (skin, face, colours) */
export function lookThumb(renderer,partKind,id,size=96,base){const b0=normLook(base),l=partKind==='face'?normLook({...FI.get(id)?.[3],face:id}):normLook({...b0,[partKind]:id,beardColor:partKind==='beardColor'?id:b0.beardColor,...(/scar|tattoo/.test(partKind)?{beard:'none'}:{})}),key=partKind+id+size+(partKind==='face'?'':JSON.stringify(b0));let u=TH.get(key);if(u)return u;
  if(partKind==='build'){u=lookPortrait(renderer,l,undefined,size,size,.45,1,1).toDataURL('image/png');TH.set(key,u);return u}
  if(!BIX)attachHead(makeHuman({role:'captain',seed:992,_solo:1}));const K=studio(renderer),v=VWT[partKind]||VWT.face;if(!TM){const p=[];for(let i=0;i<16;i++)p.push(new V3(.5,.5,.5));p[5].set(.68,.38,.07);p[6].set(.07,.025,.01);p[7].set(.36,.01,.012);p[14].set(.8,.72,.6);p[SLOT.dark].set(.004,.003,.003);TM=charMaterial(p,new V4(0,0,0,1),new V4(0,.6,0,0),{dirt:0})}paint(TM,l);
  let yaw=v[0],vy=v[1],vh=v[2];if(partKind==='scar'&&id!=='none'){vh=.072;vy=HO[1]+({brow:-.002,cheek:-.034,lip:-.070,nose:-.016,cross:-.036,burn:-.034,long:-.022}[id]||0);if(id==='long')vh=.085}if(partKind==='scar')yaw=/cheek|lip|burn|long/.test(id)?.55:-.45;if(partKind==='tattoo')yaw=/star|serpent/.test(id)?.75:/chin|band|rope/.test(id)?0:-.55;
  const g=headGeo(l,FULL),me=new THREE.Mesh(g[0],TM);me.castShadow=me.receiveShadow=true;me.frustumCulled=false;me.position.set(0,0,-HO[2]+.02);K.hold.clear();K.hold.add(me);K.hold.rotation.set(0,yaw,0);K.sc.add(K.hold);K.hold.updateMatrixWorld(true);aim(K,size,size,partKind==='tattoo'&&id==='rope'?1.54:vy,.0,vh,v[3]);if(partKind==='eyes'||partKind==='brows')K.pc.position.x+=0;
  const cv=document.createElement('canvas');cv.width=cv.height=size;try{shoot(renderer,K,size,size,cv.getContext('2d'))}finally{K.hold.clear();K.sc.remove(K.hold)}u=cv.toDataURL('image/png');if(TH.size>500)TH.clear();TH.set(key,u);return u}
export const _fdbg={HG,PC,FLD,headGeo,fit,FULL,normLook,pieces};
