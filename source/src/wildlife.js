// The animals of the islands. BiomeWildlifeRegistry: one registerAnimal per kind; WildlifeDirector: who lives where, what they do, and one draw call per kind.
//
//   registerAnimal({ id:'goat', body:'deer',         // a body of wildlife_rig.js, or a function that builds one
//     move:'quad' | 'bird' | 'crawl' | 'crab',        // how it lives: herd on four legs, perch and fly, lizard, crab
//     biome:['plains'], herd:[3,5], size:[.9,1.1],    // where it is put when HOMES says nothing, how many together, scale
//     speed:[1.0,8], alert:14,                        // walk and run in m/s, how near it lets a man come (half of that when he crouches)
//     hp:30, coats:[0xffffff], graze:1.6,             // coats: colours it comes in; graze: how far the neck goes down
//     voice:'id of a sound bank', fights:{dmg,reach,speed,name}, prize:12, fur:{x,y,z,s,a} })
//   HOMES['Skull Isle'] = [['deer',4],['hare',3]]     // who lives on an island for certain
//
// biomes: beach, post (tops of piles, crates and stones by the water), plains, wood, marsh (shallow still water), ruin, cave, rock (warm stones)
// Beyond 75 m nothing is drawn and nothing thinks. Everybody is made once and used again; nothing is allocated while they run about.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng, damp, noise2, G } from './util.js';
import { BODIES, herdMesh } from './wildlife_rig.js';
import { uvOf, inland, seedOf } from './island_land.js';
import { registerBank } from './soundbank.js';
import { CH } from './world_places.js';
const PI=Math.PI,TAU=PI*2,S=Math.sin,C=Math.cos,H=Math.hypot,R=Math.random,FAR=75,WAKE=150,CAP=28;
const wrap=a=>{a%=TAU;return a>PI?a-TAU:a<-PI?a+TAU:a};
export const BiomeWildlifeRegistry=new Map();
export function registerAnimal(o){if(!o.id||!o.move||!(BODIES[o.body||o.id]||typeof o.body=='function'))throw new Error('animal '+(o.id||'?')+': id, move and a body are needed');BiomeWildlifeRegistry.set(o.id,{herd:[1,1],size:[.95,1.05],speed:[1,6],alert:10,hp:20,coats:[0xffffff],graze:0,biome:['plains'],...o});return o}
registerAnimal({id:'horse',move:'quad',biome:['plains'],herd:[3,5],size:[.94,1.06],speed:[1.35,11],alert:12,hp:120,graze:1.75,coats:[0x7a4022,0x5a3420,0xb07a48,0xd0a878,0x8c8680,0x4a3428,0xc8c0b4],voice:'snort',radius:.7,fur:{x:38,y:38,z:9,s:'7.',a:.22}});
registerAnimal({id:'deer',move:'quad',biome:['plains','wood'],herd:[3,6],size:[.9,1.1],speed:[1.0,9.5],alert:16,hp:36,graze:1.6,coats:[0xffffff,0xf0e0d0,0xe0c8b0],prize:9,radius:.4});
registerAnimal({id:'hare',move:'quad',biome:['plains'],herd:[2,4],size:[.9,1.15],speed:[.8,8],alert:9,hp:8,graze:.55,coats:[0xffffff,0xe8d8c4,0xc8b8a4],prize:3,radius:.15,hop:1});
registerAnimal({id:'boar',move:'quad',biome:['wood'],herd:[2,3],size:[.92,1.12],speed:[.9,7],alert:7.5,hp:70,graze:.35,coats:[0xffffff,0xe8d0b8,0xc8b8a8],voice:'boarGrunt',fights:{dmg:16,reach:1.35,speed:7.6,name:'a wild boar'},prize:18,radius:.45});
registerAnimal({id:'iguana',move:'crawl',biome:['rock','wood'],herd:[1,3],size:[.8,1.2],speed:[.35,3.4],alert:4.5,hp:12,coats:[0xffffff,0xe0f0c0,0xd8c890],radius:.2,fur:{x:120,y:120,z:120,s:'60.',a:.4}});
registerAnimal({id:'croc',move:'crawl',biome:['marsh'],herd:[1,3],size:[.85,1.12],speed:[.5,3.2],alert:5,hp:95,coats:[0xffffff,0xe8e0c8],voice:'crocHiss',fights:{dmg:20,reach:1.9,speed:7,name:'a crocodile'},prize:30,radius:.6,swims:1,fur:{x:40,y:40,z:30,s:'22.',a:.45}});
registerAnimal({id:'crab',move:'crab',biome:['beach'],herd:[3,6],size:[.8,1.35],speed:[.35,2.2],alert:3.4,hp:3,coats:[0xffffff,0xffd0b0,0xe8a888,0xf0e0c8],radius:.1,fur:{x:200,y:200,z:200,s:'90.',a:.3}});
registerAnimal({id:'gull',move:'bird',biome:['post'],herd:[1,1],size:[1.15,1.35],speed:[.4,9],alert:6,hp:4,voice:'gull',ring:[14,24],high:[6,12],flap:3.2,fur:{x:90,y:90,z:26,s:'20.',a:.12}});
registerAnimal({id:'pelican',move:'bird',biome:['post','beach'],herd:[1,2],size:[.95,1.1],speed:[.35,10],alert:6.5,hp:8,ring:[24,38],high:[5,10],flap:1.7,fur:{x:70,y:70,z:20,s:'14.',a:.25}});
registerAnimal({id:'heron',move:'bird',biome:['marsh'],herd:[1,3],size:[.95,1.1],speed:[.45,8.5],alert:9,hp:8,ring:[20,32],high:[6,11],flap:1.8,wades:1,fur:{x:70,y:70,z:20,s:'14.',a:.08}});
registerAnimal({id:'macaw',move:'bird',biome:['ruin','post'],herd:[2,3],size:[.95,1.1],speed:[.2,9],alert:6,hp:4,voice:'parrot',ring:[12,22],high:[7,13],flap:4.2,pairs:1,fur:{x:90,y:90,z:40,s:'30.',a:.3}});
registerAnimal({id:'bat',move:'bat',biome:['cave','ruin'],herd:[6,9],size:[.95,1.2],speed:[5,8],alert:0,hp:2,flap:7,night:1});
/* who is certain to live where. Islands that are not named here get what their ground has to offer */
export const HOMES={
 'Port Haven':[['horse',5],['deer',4],['hare',4]],'Saint Orlane':[['boar',3,'orlane_boar'],['horse',4],['deer',5],['hare',3]],'The Tangle':[['croc',4],['heron',5],['boar',3,'tangle_clearing'],['macaw',3]],
 'Skull Isle':[['deer',4],['hare',4],['bat',7,'skull_tower']],'Tortuga Bay':[['horse',4],['macaw',4],['iguana',3]],'Serpent Rock':[['deer',4],['boar',2],['iguana',4],['bat',7,'serpent_tower']],
 "Blackbeard's Haven":[['boar',3],['hare',4],['bat',6,'black_tower']],"Smuggler's Rest":[['deer',5],['macaw',3],['iguana',2]],'Gallows Cay':[['hare',5],['bat',8,'gallows_tower']],'Rum Island':[['horse',3],['macaw',4],['hare',3]],"Widow's Watch":[['deer',4],['hare',3]],
 'The Hollow':[['boar',2],['macaw',4],['bat',9]],"Rumrunner's Rest":[['macaw',3],['iguana',2]],"Kraken's Spine":[['iguana',4],['boar',2]],"Dead Man's Cove":[['iguana',3],['bat',6]]};
const SHORE=[['crab',9],['gull',6],['pelican',2]];
/* ================= the director ================= */
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(0,0,0,'YXZ'),_p=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color();
export class WildlifeDirector{
  /** x: {scene, world, camera, P, S, au, night(), storm(), hurt(dmg,why), kill(kind,pos), splash(p,k)} */
  constructor(x){Object.assign(this,x);this.M=new Map();this.L=[];this.free=[];this.isl=new Map();this.jobs=[];this.f=0;this.t=0;this.ms=0;this.seen=0;this.noise={x:0,z:0,r:0,t:-9};this.bites=0;
    try{registerBank({id:'boarGrunt',src:['groan'],rate:.62,pitch:.12,filter:.1,vary:.15,dist:{ref:9,max:46},bus:'world',limit:2,gap:1.2});registerBank({id:'snort',src:['scuffHard'],rate:.7,pitch:.1,dist:{ref:10,max:42},bus:'world',limit:2,gap:.9});registerBank({id:'crocHiss',src:['leak'],rate:.8,pitch:.1,dist:{ref:8,max:34},bus:'world',limit:1,gap:2});registerBank({id:'wingClap',src:['rustle'],rate:1.5,pitch:.14,dist:{ref:9,max:40},bus:'world',limit:4,gap:.06});registerBank({id:'hoof',src:['stepDirt','stepSand'],rate:.8,pitch:.12,dist:{ref:9,max:45},bus:'others',limit:5,gap:.05})}catch(e){this.bankErr=String(e)}
    this.world.wildlife=this}
  /** build the bodies ahead of time, one per call: true while there is more to do. kick(materials) hands the shaders to the driver */
  prepare(kick){for(const[id,sp]of BiomeWildlifeRegistry)if(!this.M.has(id)){const b=(typeof sp.body=='function'?sp.body:BODIES[sp.body||id])(),m=herdMesh(b,CAP,{fur:sp.fur,rough:sp.id=='croc'?.55:.85});m.name='wild '+id;this.scene.add(m);sp.duty=b.duty;sp.stride=b.stride;this.M.set(id,m);kick?.(m);return true}return false}
  take(sp){const a=this.free.pop()||{};a.sp=sp;a.v=a.tv=a.am=a.g=a.nk=a.tn=a.hy=a.thy=a.vy=0;a.ph=R();a.st='idle';a.t=R()*4;a.hp=sp.hp;a.fo=1;a.dead=0;a.cd=0;a.pi=0;a.ro=0;a.mad=0;a.stuck=0;a.pk=null;a.sink=0;a.see=false;a.seed=R();a.k=lerp(sp.size[0],sp.size[1],R());a.col=sp.coats[R()*sp.coats.length|0];a.sh=.86+R()*.24;return a}
  /* ---------- who lives where ---------- */
  wake(I){const list=[],W=this.world,L=(W.lands||[]).find(l=>l.isl==I.name),rn=rng((seedOf(I)*991|0)+Math.floor(this.t/600));this.isl.set(I.name,list);const want=[...(HOMES[I.name]||((I.lush??1)>.4&&!I.isHub?[['iguana',2],['macaw',2]]:[])),...SHORE.map(([a,n])=>[a,I.isHub?n+2:n])];
    for(const[id,n,spot]of want){const sp=BiomeWildlifeRegistry.get(id);if(!sp)continue;let left=n;while(left>0){const k=sp.move=='quad'?left:Math.min(left,sp.herd[0]+(rn()*(sp.herd[1]-sp.herd[0]+1)|0));left-=k;this.jobs.push({I,L,sp,k,spot,list,rn,n:0,b:null,bs:-1e9})}}}
  sleep(name){for(const a of this.isl.get(name)){a.gone=true;if(a.pk)a.pk[4]=0}this.isl.delete(name);let n=0;for(const a of this.L)if(a.gone){a.gone=false;this.free.push(a)}else this.L[n++]=a;this.L.length=n;this.jobs=this.jobs.filter(j=>j.I.name!=name)}
  /** how good (x,z) is for this kind; below zero: not at all. y goes into this.gy */
  fit(sp,b,x,z,L){const W=this.world,h=W.heightAt(x,z);this.gy=h;const sl=H(W.heightAt(x+1,z)-W.heightAt(x-1,z),W.heightAt(x,z+1)-W.heightAt(x,z-1))/2;
    if(b=='beach')return h>.25&&h<1.25&&sl<.28&&W.groundAt(x,z)<h+.05&&W.standAt(x,h,z,.2)?1-Math.abs(h-.6)+R()*.4:-1;
    if(b=='plains'){if(!L)return h>2&&sl<.35&&W.standAt(x,h,z,1.2)&&!this.treed(x,z,3)?R():-1;const uv=uvOf(L.L,x-L.I.x,z-L.I.z),d=inland(L.L,uv[0],uv[1],seedOf(L.I));if(d<9||h<1.7||sl>.42||!W.standAt(x,h,z,1))return-1;return Math.min(2,d*.06)+R()*1.2-(this.near(x,z,16)?1.4:0)}
    if(b=='wood')return h>1.7&&sl<.42&&W.standAt(x,h,z,.7)&&W.groundAt(x,z)<h+.1?(this.treed(x,z,6)?1:.2)+R()*.6-(this.near(x,z,12)?1:0):-1;
    if(b=='marsh')return h>-.62&&h<-.04&&sl<.4&&(!L||this.calm(x,z,L))?1+R():-1;
    if(b=='rock')return h>.9&&h<9&&sl<.5&&W.standAt(x,h,z,.4)?R()+(sl>.12?.4:0):-1;return-1}
  calm(x,z,L){const uv=uvOf(L.L,x-L.I.x,z-L.I.z);return inland(L.L,uv[0],uv[1],seedOf(L.I))>6}
  treed(x,z,r){for(const c of this.world.collidersNear(x,z,r))if(c.fl&&H(c.x-x,c.z-z)<r)return true;return false}
  near(x,z,r){for(const a of this.L)if(H(a.x-x,a.z-z)<r)return true;return false}
  /** flat tops where a bird can sit: small solid things that are also something to stand on */
  perch(j){const{I,list,rn}=j,W=this.world,A=W.colliders;if(!I._perch){I._perch=[];I._pi=0}const T=I._perch;for(let n=0;n<260&&I._pi<A.length;n++){const c=A[I._pi++],r=c.hx?Math.min(c.hx,c.hz):c.r;if(c.fl||r>1.1||c.y1==null||c.y1>11||H(c.x-I.x,c.z-I.z)>(I.mr||I.r)+30)continue;const g=Math.max(0,W.heightAt(c.x,c.z));if(c.y1<g+.35)continue;const t=W.floorAt(c.x,c.z,c.y1+.2);if(Math.abs(t-c.y1)<.14&&t>g+.3&&W.solidAt(c.x,t+.25,c.z)==false)T.push([c.x,t,c.z,g])}return I._pi>=A.length}
  /** a few tries for one herd per frame, so arriving never costs a frame */
  job(){const j=this.jobs[0],{I,L,sp,k,rn,list}=j,W=this.world;if(this.L.length>150){this.jobs.length=0;return}
    const put=(x,y,z,n,o)=>{for(let i=0;i<n;i++){const a=this.take(sp);let X=x,Z=z;if(n>1&&!o?.tight)for(let q=0;q<8;q++){const e=rn()*TAU,d=(sp.move=='quad'?2+rn()*5:1+rn()*3);X=x+S(e)*d;Z=z+C(e)*d;const h=W.heightAt(X,Z);if((sp.swims||sp.wades?h>-.7&&h<.3:h>.3)&&W.standAt(X,h,Z,sp.radius||.3))break;X=x;Z=z}a.x=X;a.z=Z;a.y=o?.y??(W.heightAt(X,Z));a.hx=x;a.hz=z;a.h=rn()*TAU;a.lead=i;a.herd=list.herds=(list.herds||0)+(i?0:1);a.isl=I.name;if(o?.pk){a.pk=o.pk;a.y=o.pk[1]}if(o?.box)a.box=o.box;list.push(a);this.L.push(a)}};
    const b0=sp.biome[0];
    if(sp.move=='bat'){this.jobs.shift();if(I.style=='hollow'){const c=CH[rn()*CH.length|0];for(const q of[CH[0],CH[1]])put(I.x+q.x,0,I.z+q.z,Math.ceil(k/2),{tight:1,y:q.y+q.ry*.4,box:[q.rx*.62,q.ry*.28,q.rz*.62,1]});return}const m=j.spot&&W.landmarks?.find(m=>m.id==j.spot);if(m)put(m.cx,0,m.cz,k,{tight:1,y:W.heightAt(m.cx,m.cz)+7,box:[9,2.5,9,0]});return}
    if(j.spot){const m=W.landmarks?.find(m=>m.id==j.spot);if(m){this.jobs.shift();put(m.cx,0,m.cz,k);return}}
    if((b0=='post'||b0=='ruin')&&!j.b2){if(!this.perch(j))return;const T=I._perch;let best=null,bs=-1e9;for(let i=0;i<14&&T.length;i++){const p=T[rn()*T.length|0];if(p[4])continue;const sea=p[3]<1.2,s=(b0=='ruin'?(sea?-2:p[1]-p[3]):(sea?2:0)+(p[1]-p[3])*.3)+rn()*1.4;if(s>bs&&!this.near(p[0],p[2],sp.pairs?.5:2.2)){bs=s;best=p}}
      if(best){this.jobs.shift();best[4]=1;put(best[0],best[1],best[2],1,{pk:best});if(k>1)this.jobs.unshift({...j,k:k-1})}else if(sp.biome.includes('beach'))j.b2='beach';else this.jobs.shift();return}
    const bio=j.b2||sp.biome[0];for(let i=0;i<7;i++){let x,z;if(L&&(bio=='plains'||bio=='marsh'||bio=='wood'&&rn()<.7)){x=L.x+(rn()*2-1)*L.r;z=L.z+(rn()*2-1)*L.r}else{const a=rn()*TAU,d=(I.r+18)*Math.sqrt(rn());x=I.x+S(a)*d;z=I.z+C(a)*d}const s=this.fit(sp,bio,x,z,L);j.n++;if(s>j.bs){j.bs=s;j.b=[x,this.gy,z]}}
    if(j.n>(bio=='marsh'?420:70)||j.bs>1.9){this.jobs.shift();if(j.b&&j.bs>-.5)put(j.b[0],j.b[1],j.b[2],k)}}
  /* ---------- once per frame ---------- */
  update(dt,time){const t0=performance.now();this.t+=dt;this.f++;const cp=this.camera.position,P=this.P,land=P.on=='land',px=land?P.pos.x:cp.x,pz=land?P.pos.z:cp.z,py=land?P.pos.y:-99;this.px=px;this.pz=pz;this.py=py;this.crouch=P.crouch||P.hidden?P.hidden?.3:.5:P.speed>5?1.25:1;
    if(this.f%30==1){for(const I of this.world.islands){const d=H(I.x-cp.x,I.z-cp.z)-(I.mr||I.r),on=this.isl.has(I.name);if(!on&&d<WAKE)this.wake(I);else if(on&&d>WAKE+70)this.sleep(I.name)}}
    else if(this.jobs.length)this.job();if(this.M.size<BiomeWildlifeRegistry.size&&this.f%12==0)this.prepare();
    const night=this.night?.()||0,wet=this.storm?.()||0;this.dark=night>.55;let near=0;for(const m of this.M.values())m.count=0;
    this.camera.getWorldDirection(_p);const fx=_p.x,fy=_p.y,fz=_p.z;
    for(let i=0;i<this.L.length;i++){const a=this.L[i],dx=a.x-cp.x,dy=a.y-cp.y,dz=a.z-cp.z,d2=dx*dx+dy*dy+dz*dz;if(d2>FAR*FAR){if(a.fly&&(i+this.f&7)==0)this.think(a,dt*8,i);continue}if(!this.M.has(a.sp.id))continue;near++;this.think(a,dt,i);const sp=a.sp;if(sp.night&&!a.box?.[3]&&!this.dark)continue;/* what is behind him is not drawn (its shadow may be missed, that is all) */if(d2>36&&dx*fx+dy*fy+dz*fz<-.1*Math.sqrt(d2))continue;this.draw(a,Math.sqrt(d2))}
    for(const m of this.M.values()){const v=m.count>0;if(m.visible!==v)m.visible=v;if(v){const n=m.count*4;m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,n*4);m.instanceMatrix.needsUpdate=true;for(const q of[m.A,m.B]){q.clearUpdateRanges();q.addUpdateRange(0,n);q.needsUpdate=true}m.instanceColor.needsUpdate=true}}
    this.seen=near;this.ms+=(performance.now()-t0-this.ms)*.05}
  draw(a,d){const m=this.M.get(a.sp.id);if(!m||m.count>=CAP)return;const i=m.count++,k=a.k*(1-smooth(FAR-9,FAR,d))*(a.sp.move=='crab'?1-a.sink:1);_e.set(-a.pi,a.h,a.ro);_q.setFromEuler(_e);m.setMatrixAt(i,_m.compose(_p.set(a.x,a.y-(a.dead?a.sink:0),a.z),_q,_s.setScalar(Math.max(.001,k))));const A=m.A.array,B=m.B.array,o=i*4;A[o]=a.ph%1;A[o+1]=a.am;A[o+2]=a.sp.move=='bird'||a.sp.move=='bat'?a.fo:a.g;A[o+3]=a.nk;B[o]=a.seed;B[o+1]=a.hy;B[o+2]=a.sp.move=='bird'?a.fo:a.st=='alert'?1:a.sp.move=='crawl'?1:0;B[o+3]=0;_c.setHex(a.col).multiplyScalar(a.sh*1.35);const c=m.instanceColor.array;c[i*3]=_c.r;c[i*3+1]=_c.g;c[i*3+2]=_c.b}
  say(a,id,v=.5){if(!id||!this.au)return;const cp=this.camera.position,dx=a.x-cp.x,dz=a.z-cp.z,d=H(dx,dz),e=this.camera.matrixWorld.elements;SND.vol=v;SND.dist=d;SND.pan=d>1?clamp((dx*e[0]+dz*e[2])/d,-1,1)*.8:0;this.au.play(id,SND)}
  think(a,dt,i){if(a.dead){a.dead+=dt;a.am=damp(a.am,0,6,dt);a.v=0;a.ro=damp(a.ro,a.side*1.5,5,dt);a.y=damp(a.y,(this.world.heightAt(a.x,a.z))+a.k*(a.sp.radius||.2)*.35*Math.abs(S(a.ro)),8,dt);a.fo=1;if(a.dead>40)a.sink+=dt*.15;if(a.dead>46){a.dead=0;a.hp=a.sp.hp;a.sink=0;a.ro=0;a.x=a.hx;a.z=a.hz;a.y=a.pk?a.pk[1]:this.world.heightAt(a.x,a.z);a.st='idle';a.mad=0;a.hold=this.t+120}return}
    if(a.hold>this.t){if(H(a.x-this.px,a.z-this.pz)<60)a.hold=this.t+20;a.sink=1;return}if(a.hold){a.hold=0;a.sink=0}
    switch(a.sp.move){case'quad':this.quad(a,dt,i);break;case'bird':this.bird(a,dt,i);break;case'bat':this.bat(a,dt,i);break;case'crab':this.crab(a,dt,i);break;default:this.lizard(a,dt,i)}}
  /** would it like to go there: 0 fine .. 9 no */
  bad(a,x,z,l){const W=this.world,h=W.heightAt(x,z),y=a.y,r=a.sp.radius||.3;let s=0;if(a.sp.swims?h>1.6||h<-2.2:h<.75)s+=6;const st=Math.abs(h-y)/l;if(st>.75)s+=5;else if(st>.45)s+=1.5;if(!W.standAt(x,h+.15,z,r))s+=6;return s}
  /** heading that comes nearest to the wanted one and is free */
  way(a,want,l){let bh=want,bs=1e9;for(let k=0;k<9;k++){const h=want+(k&1?1:-1)*((k+1)>>1)*.5,s=this.bad(a,a.x+S(h)*l,a.z+C(h)*l,l)+this.bad(a,a.x+S(h)*l*.45,a.z+C(h)*l*.45,l*.45)*.7+Math.abs(wrap(h-want))*.8+Math.abs(wrap(h-a.h))*.25;if(s<bs){bs=s;bh=h}}this.ws=bs;return bh}
  step(a,dt,turn){const sp=a.sp;let e=wrap(a.want-a.h);const m=turn*dt;a.h+=clamp(e,-m,m);a.v=damp(a.v,a.tv*(1-Math.min(.75,Math.abs(e)*.55)),a.tv>a.v?3.2:4.5,dt);if(a.v<.02&&a.tv==0)a.v=0;a.x+=S(a.h)*a.v*dt;a.z+=C(a.h)*a.v*dt;
    /* the legs go exactly as far as the ground passes under them */const g=a.g=damp(a.g,smooth(sp.speed[0]*1.4,sp.speed[1]*.55,a.v),5,dt),k=a.k,st=lerp(sp.stride[0],sp.stride[1],g)*k,du=lerp(sp.duty[0],sp.duty[1],g),vm=st*.9,am=Math.min(1,a.v/vm);a.am=am<a.am?damp(a.am,am,7,dt):am;if(a.v>.01)a.ph=(a.ph+a.v*dt*du/(st*Math.max(.12,a.am)))%1024}
  ground(a,dt,l){const W=this.world,h=W.heightAt(a.x,a.z),f=W.heightAt(a.x+S(a.h)*l,a.z+C(a.h)*l),b=W.heightAt(a.x-S(a.h)*l,a.z-C(a.h)*l);let y=(f+b+h)/3,p=Math.atan2(f-b,2*l);if(a.sp.swims&&y<-.235*a.k){/* it lies in the water with its eyes out */y=-.235*a.k;p=0}a.y=damp(a.y,y,18,dt);a.pi=damp(a.pi,p,9,dt)}
  scared(a){const n=this.noise;return this.t-n.t<.5&&H(a.x-n.x,a.z-n.z)<n.r}
  quad(a,dt,i){const sp=a.sp,dx=a.x-this.px,dz=a.z-this.pz,d=H(dx,dz),al=sp.alert*this.crouch*(this.dark?.8:1),F=sp.fights;a.t-=dt;a.cd-=dt;
    const see=Math.abs(a.y-this.py)<9;if(a.st!='flee'&&a.st!='charge'){if(see&&d<al&&a.t<8||this.scared(a)){this.spook(a,dx,dz)}else if(see&&d<al*1.7){if(a.st!='alert'){a.st='alert';a.t=1.5+R()*2;a.tv=0}}}
    if(a.st=='idle'){a.tv=0;if(a.t<0){if(R()<.62){a.st='graze';a.t=5+R()*9}else this.roam(a)}a.tn=.0+.12*S(this.t*.7+a.seed*30);a.thy=.5*S(this.t*.31+a.seed*50)}
    else if(a.st=='graze'){a.tv=0;a.tn=sp.graze*(.93+.05*S(this.t*2.2+a.seed*9));a.thy=.25*S(this.t*.5+a.seed*20);/* now and then a step on */if(a.t<0){a.st=R()<.5?'idle':'graze';a.t=3+R()*7;if(R()<.6)this.roam(a)}else if((a.t%3.2)<.8&&a.want!=null){a.tv=sp.speed[0]*.32}}
    else if(a.st=='walk'){const tx=a.tx-a.x,tz=a.tz-a.z;a.tv=sp.speed[0];a.tn=.15+.05*S(a.ph*TAU*2);a.thy=0;if((i+this.f)%14==0)a.want=this.way(a,Math.atan2(tx,tz),2.2);if(tx*tx+tz*tz<1||a.t<0){a.st=R()<.7?'graze':'idle';a.t=4+R()*8}}
    else if(a.st=='alert'){a.tv=0;a.tn=-.12;a.thy=clamp(wrap(Math.atan2(-dx,-dz)-a.h),-1.1,1.1);if(d>al*2||a.t<0){a.st=d>al*1.7?'graze':'alert';a.t=d>al*1.7?4+R()*5:2;if(F&&d<al*1.5&&R()<.5)this.say(a,sp.voice,.4)}}
    else if(a.st=='flee'){a.tv=sp.speed[1]*(.8+.2*a.seed);a.tn=sp.hop?0:.32;a.thy=0;if((i+this.f)%9==0){let w=Math.atan2(dx,dz)+.35*S(this.t*.8+a.seed*9);const ox=a.hx-a.x,oz=a.hz-a.z;if(H(ox,oz)>30)w=lerp(w,w+wrap(Math.atan2(ox,oz)-w),.55);a.want=this.way(a,w,sp.hop?3:4.5);if(this.ws>5.5)a.stuck+=.2;else a.stuck=Math.max(0,a.stuck-.1)}
      /* a boar that cannot get away, or was hurt, turns round */if(F&&d<4)a.press=(a.press||0)+dt;else a.press=0;if(F&&see&&(a.mad>0||a.stuck>.7||a.press>1.4)&&d<13){a.st='charge';a.t=5;a.stuck=0;a.press=0;this.say(a,sp.voice,1)}else if(a.stuck>1.6){a.want=a.h+PI*.8;a.stuck=0}else if(d>al*2.6&&a.t<0||a.t<-9){a.st='alert';a.t=1.5+R()*2;a.hx=lerp(a.hx,a.x,.3);a.hz=lerp(a.hz,a.z,.3)}if(sp.id=='horse'&&(i+this.f)%16==0&&d<40)this.say(a,'hoof',.35)}
    else if(a.st=='charge'){a.tn=.55;a.thy=0;a.tv=a.cd>0?1.2:d<.8?0:F.speed;const w=Math.atan2(-dx,-dz);if(a.cd<=0)a.want=d>2.4?(i+this.f)%6==0?this.way(a,w,1.6):a.want:w;if(d<F.reach*a.k&&a.cd<=0&&see&&(d<1.2||Math.abs(wrap(w-a.h))<.8)){a.cd=1.7;a.nk=-.35;this.hurt(F.dmg,F.name);this.bites++;this.say(a,sp.voice,.9)}if(a.t<0||d>19||!see){a.st='flee';a.t=3;a.mad=0}}
    a.want??=a.h;this.step(a,dt,a.st=='flee'?3.4:a.st=='charge'?a.cd>0?2:4.2:1.5);if(a.v>.01||(i+this.f&15)==0)this.ground(a,a.v>.01?dt:dt*16,.45*a.k*(sp.hop?.3:1));this.head(a,dt)}
  head(a,dt){a.nk=damp(a.nk,a.tn,3.2,dt);a.hy=damp(a.hy,a.thy,3.5,dt)}
  roam(a){for(let q=0;q<5;q++){const e=R()*TAU,l=3+R()*11,x=a.hx+S(e)*l,z=a.hz+C(e)*l;if(this.bad(a,x,z,99)<1){a.st='walk';a.tx=x;a.tz=z;a.t=l/a.sp.speed[0]*2.5+3;a.want=Math.atan2(x-a.x,z-a.z);return}}a.t=2}
  /** one starts, all go */
  spook(a,dx,dz){if(a.sp.fights&&a.mad<=0&&R()<.4)this.say(a,a.sp.voice,.8);else if(a.sp.id=='horse')this.say(a,'snort',.7);for(const b of this.L)if(b.sp===a.sp&&b.isl===a.isl&&b.herd===a.herd&&!b.dead&&b.st!='flee'&&b.st!='charge'){b.st='flee';b.t=2.2+R()*2;b.want=Math.atan2(dx,dz)+(R()-.5)*.6;b.stuck=0}}
  lizard(a,dt,i){const sp=a.sp,W=this.world,dx=a.x-this.px,dz=a.z-this.pz,d=H(dx,dz),al=sp.alert*this.crouch,F=sp.fights,see=Math.abs(a.y-this.py)<4;a.t-=dt;a.cd-=dt;
    if(F&&see&&a.st!='lunge'&&a.cd<=0&&this.S.hp>0&&(d<al||a.mad>0&&d<11)){a.st='lunge';a.t=1.5;a.tn=1;this.say(a,sp.voice,.9)}else if(!F&&(see&&d<al||this.scared(a))&&a.st!='flee'){a.st='flee';a.t=1.2+R();a.want=Math.atan2(dx,dz)+(R()-.5)}
    if(a.st=='idle'){a.tv=0;a.tn=F?a.seed>.5?.42:0:.08*S(this.t*3+a.seed*40)*(S(this.t*.3+a.seed*9)>.6?1:0);a.thy=.6*S(this.t*.22+a.seed*30);if(a.t<0){a.t=8+R()*16;if(R()<.7)this.roam(a);if(a.st=='walk')a.t=6}}
    else if(a.st=='walk'){a.tv=sp.speed[0];a.tn=0;a.thy=0;const tx=a.tx-a.x,tz=a.tz-a.z;if((i+this.f)%20==0)a.want=this.way(a,Math.atan2(tx,tz),1.8);if(tx*tx+tz*tz<.6||a.t<0){a.st='idle';a.t=6+R()*18}}
    else if(a.st=='flee'){a.tv=sp.speed[1];a.tn=0;if((i+this.f)%8==0)a.want=this.way(a,Math.atan2(dx,dz),1.4);if(a.t<0){a.st='idle';a.t=3+R()*4}}
    else if(a.st=='lunge'){const w=Math.atan2(-dx,-dz);a.want=w;a.tv=a.t<1.15?F.speed*(a.t>.35?1:.25):0;a.tn=a.t>.5?1.15:.2;if(d<F.reach*a.k+.3&&a.cd<=0&&a.t<1.15&&see&&Math.abs(wrap(w-a.h))<.7){a.cd=2.6;a.tn=0;this.hurt(F.dmg,F.name);this.bites++;a.t=Math.min(a.t,.4)}if(a.t<0){a.cd=Math.max(a.cd,1.6);if(a.mad>0)a.mad-=1;if(d>9||a.mad<=0&&d>al*1.3){a.st='idle';a.t=4;a.tx=a.hx}else{a.st='lunge';a.t=1.9}}}
    a.want??=a.h;this.step(a,dt,a.st=='lunge'?5:2.2);if(a.v>.01||(i+this.f&15)==0){this.ground(a,a.v>.01?dt:dt*16,.4*a.k*(sp.swims?2:.6));}a.nk=damp(a.nk,a.tn,a.st=='lunge'?14:3,dt);a.hy=damp(a.hy,a.thy,2,dt)}
  crab(a,dt,i){const W=this.world,sp=a.sp,dx=a.x-this.px,dz=a.z-this.pz,d=H(dx,dz),al=sp.alert*this.crouch;a.t-=dt;if(d<al&&a.st!='flee'){a.st='flee';a.t=1.6+R();a.go=Math.atan2(dx,dz)+(R()-.5)*1.2;a.dir=R()<.5?1:-1}
    if(a.st=='idle'){a.tv=0;a.tn=.012*S(this.t*5+a.seed*40);if(a.t<0){a.st='run';a.t=.4+R()*1.6;const e=R()*TAU;a.go=H(a.hx-a.x,a.hz-a.z)>5?Math.atan2(a.hx-a.x,a.hz-a.z):e;a.dir=R()<.5?1:-1}}
    else if(a.st=='run'){a.tv=sp.speed[0]*(.7+a.seed);if(a.t<0){a.st='idle';a.t=1+R()*6}}else{a.tv=sp.speed[1];if(a.t<0){if(d<al*1.4){a.sink=Math.min(1,a.sink+dt*2.2);a.tv=0;if(a.sink>=1)a.t=-1}else if(a.sink>0)a.sink=Math.max(0,a.sink-dt*.6);else{a.st='idle';a.t=2+R()*3}}}
    if(a.tv>0||a.v>0){a.v=damp(a.v,a.tv,9,dt);const x=a.x+S(a.go)*a.v*dt,z=a.z+C(a.go)*a.v*dt,h=W.heightAt(x,z);if(h<-.12||h>2.2||(i+this.f&7)==0&&!W.standAt(x,h,z,.1)){a.go+=1.9}else{a.x=x;a.z=z}/* sideways: its side goes first */const w=wrap(a.go-a.dir*PI/2-a.h);a.h+=clamp(w,-7*dt,7*dt);a.am=Math.min(1,a.v/.12);a.ph=(a.ph+a.dir*a.v*dt*.55/(.07*a.k)+1024)%1024;a.y=W.heightAt(a.x,a.z)-a.sink*.05}else a.am=0;a.g=0;a.nk=a.tn}
  bird(a,dt,i){const sp=a.sp,W=this.world,dx=a.x-this.px,dz=a.z-this.pz,d=H(dx,dz),al=sp.alert*this.crouch;a.t-=dt;
    if(a.st=='idle'||a.st=='walk'){a.fly=false;a.fo=damp(a.fo,1,9,dt);a.ro=damp(a.ro,0,6,dt);a.pi=damp(a.pi,0,6,dt);if(d<al&&Math.abs(a.y-this.py)<6||this.scared(a)){this.off(a,dx,dz);return}
      if(a.st=='walk'){a.tv=sp.speed[0];const tx=a.tx-a.x,tz=a.tz-a.z;a.want=Math.atan2(tx,tz);if(tx*tx+tz*tz<.04||a.t<0){a.st='idle';a.t=3+R()*8}}else{a.tv=0;if(a.t<0){a.t=2+R()*7;a.thy=(R()-.5)*1.8;a.tn=sp.wades&&R()<.35?1.7:sp.wades&&R()<.5?.4:R()<.25?.45:0;if(!a.pk&&R()<.45)for(let q=0;q<4;q++){const e=R()*TAU,x=a.hx+S(e)*3,z=a.hz+C(e)*3,h=W.heightAt(x,z);if(sp.wades?h>-.42&&h<.1:h>.25&&h<1.6){a.st='walk';a.tx=x;a.tz=z;a.t=9;break}}else if(R()<.3)a.want=a.h+(R()-.5)*2.4}}
      a.want??=a.h;const g=a.g;this.step(a,dt,2.4);a.g=g;if(!a.pk)a.y=damp(a.y,W.heightAt(a.x,a.z),12,dt);a.nk=damp(a.nk,a.tn||0,5,dt);a.hy=damp(a.hy,a.thy,7,dt);return}
    /* in the air */a.fly=true;a.fo=damp(a.fo,0,8,dt);a.nk=damp(a.nk,0,4,dt);a.hy=damp(a.hy,0,4,dt);let tx,ty,tz,land=a.st=='land';
    if(land){tx=a.pk?a.pk[0]:a.hx;tz=a.pk?a.pk[2]:a.hz;ty=a.pk?a.pk[1]:W.heightAt(tx,tz);const q=H(tx-a.x,tz-a.z);if(H(tx-this.px,tz-this.pz)<al*1.3){a.st='fly';a.t=6+R()*8;land=false}else{if(q>9)ty+=3+q*.12;else ty+=q*.34;if(q<.55&&Math.abs(a.y-ty)<.7){a.x=damp(a.x,tx,8,dt);a.z=damp(a.z,tz,8,dt);a.y=damp(a.y,ty,9,dt);a.fo=damp(a.fo,1,10,dt);a.am=1;a.ph+=dt*sp.flap*1.4;a.v=damp(a.v,0,6,dt);if(q<.06&&Math.abs(a.y-ty)<.06){a.st='idle';a.x=tx;a.z=tz;a.y=ty;a.v=0;a.am=0;a.ph=0;a.t=2+R()*5}return}}}
    if(!land){const w=this.t*(a.spin||.4)+a.seed*TAU,r=lerp(sp.ring[0],sp.ring[1],a.seed);tx=a.hx+S(w)*r;tz=a.hz+C(w)*r;ty=Math.max(W.heightAt(a.hx,a.hz),0)+lerp(sp.high[0],sp.high[1],a.seed)+S(this.t*.5+a.seed*20)*1.5;if(a.t<0){a.st='land';a.t=20}}
    const ex=tx-a.x,ez=tz-a.z,q=H(ex,ez),V0=sp.speed[1]*(land?clamp(q/6,.16,1):1);a.want=Math.atan2(ex,ez);const e=wrap(a.want-a.h),m=(land&&q<6?4.5:1.9)*dt,tu=clamp(e,-m,m);a.h+=tu;a.v=damp(a.v,V0,2.4,dt);a.ro=damp(a.ro,clamp(-tu/dt*.42,-.8,.8),4,dt);a.x+=S(a.h)*a.v*dt;a.z+=C(a.h)*a.v*dt;const vy=clamp((ty-a.y)*1.3,-3.4,4.2);a.vy=damp(a.vy,vy,3,dt);a.y+=a.vy*dt;const gy=Math.max(0,W.heightAt(a.x,a.z))+.5;if(a.y<gy&&!land)a.y=damp(a.y,gy+1,4,dt);a.pi=damp(a.pi,clamp(a.vy*.09,-.4,.5)+(land&&q<4?.35:0),4,dt);
    /* flaps when it climbs or brakes, glides in between */const wk=clamp(.25+a.vy*.35+(land&&q<6?.7:0)+(S(this.t*.6+a.seed*40)>.1?.45:-.25),.06,1);a.am=damp(a.am,wk,3,dt);a.ph=(a.ph+dt*sp.flap*(.55+.55*a.am))%1024}
  off(a,dx,dz){a.st='fly';a.t=9+R()*14;a.want=a.h=Math.atan2(dx,dz)+(R()-.5)*.9;a.v=3;a.vy=3.4;a.am=1;a.spin=(R()<.5?-1:1)*a.sp.speed[1]/lerp(a.sp.ring[0],a.sp.ring[1],a.seed)*.8;this.say(a,'wingClap',.6);if(R()<.6)this.say(a,a.sp.voice,.45);for(const b of this.L)if(b!==a&&b.sp===a.sp&&(b.st=='idle'||b.st=='walk')&&!b.dead&&H(b.x-a.x,b.z-a.z)<7&&R()<.8){b.t=9+R()*12;b.st='fly';b.h=b.want=Math.atan2(dx,dz)+(R()-.5)*1.4;b.v=2.5;b.vy=3;b.am=1;b.spin=a.spin;this.say(b,'wingClap',.5)}}
  bat(a,dt,i){const B=a.box,w=this.t*(1.1+a.seed*.9)+a.seed*40,tx=a.hx+B[0]*S(w)*C(w*.37+a.seed*9),tz=a.hz+B[2]*C(w*.83)*S(w*.29+a.seed*5+1),by=a.by??=a.y,ty=by+B[1]*S(w*1.7);const vx=tx-a.x,vz=tz-a.z;a.x=damp(a.x,tx,3,dt);a.z=damp(a.z,tz,3,dt);a.y=damp(a.y,ty,3,dt);const h=Math.atan2(vx,vz),e=wrap(h-a.h);a.h+=clamp(e,-9*dt,9*dt);a.ro=damp(a.ro,clamp(-e*.8,-.8,.8),5,dt);a.fo=0;a.am=1;a.ph=(a.ph+dt*a.sp.flap)%1024}
  /* ---------- the hunter ---------- */
  /** something loud: everybody within r runs */
  scare(x,z,r=40){const n=this.noise;n.x=x;n.z=z;n.r=r;n.t=this.t}
  /** first animal between two points; t0: how far along counts. gives {a,t} from a shared object, or null */
  ray(p,q,rad=.07,t0=1){const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,l2=dx*dx+dz*dz||1e-9;let b=null,bt=t0;for(const a of this.L){if(a.dead||a.hold)continue;if(Math.abs(a.x-p.x)>9||Math.abs(a.z-p.z)>9)continue;const sp=a.sp,r=Math.max(.16,(sp.radius||.16)*a.k)+rad,hh=(HIGH[sp.id]||.4)*a.k,t=clamp(((a.x-p.x)*dx+(a.z-p.z)*dz)/l2,0,1);if(t>bt)continue;const x=p.x+dx*t-a.x,y=p.y+dy*t,z=p.z+dz*t-a.z;if(x*x+z*z<r*r&&y>a.y-.1&&y<a.y+hh+rad){bt=t;b=a}}if(!b)return null;HIT.a=b;HIT.t=bt;return HIT}
  /** a blade between two points in this frame of a swing. seen: a Set, so one blow counts once */
  blade(p,q,seen,dmg){for(const a of this.L){if(a.dead||a.hold||Math.abs(a.x-p.x)>4||Math.abs(a.z-p.z)>4||seen.has(a))continue;const h=this.ray(p,q,.28);if(h&&!seen.has(h.a)){seen.add(h.a);this.hit(h.a,dmg,p);return h.a}}return null}
  hit(a,dmg,from){if(a.dead)return false;a.hp-=dmg;a.mad=3;this.say(a,'hitHide',.8);const dx=a.x-(from?.x??this.px),dz=a.z-(from?.z??this.pz);if(a.hp<=0){a.dead=.001;a.side=R()<.5?-1:1;a.sink=0;if(a.fly)a.y=Math.max(a.y,0);this.say(a,a.sp.voice||'bodyFall',.8);this.say(a,'bodyFall',.7);this.kill?.(a.sp,a);if(a.sp.move=='quad'){const st=a.st;a.st='dead';this.spook(a,dx,dz);a.st=st}return true}
    if(a.sp.move=='quad'){this.spook(a,dx,dz);if(a.sp.fights){a.st='charge';a.t=6}}else if(a.sp.move=='bird'){if(!a.fly)this.off(a,dx,dz)}else if(a.sp.fights){a.st='lunge';a.t=1.5}return true}
}
const HIT={a:null,t:0},SND={vol:1,dist:0,pan:0},HIGH={horse:1.7,deer:1.15,boar:.95,hare:.35,croc:.45,iguana:.3,crab:.2,gull:.4,pelican:.9,heron:1.1,macaw:.4,bat:.3};
