// Signs of people in the caves: cold camps with bedrolls, a lamp somebody left burning, and what they wrote down. Read them with E.
//   TRACES.push({ in:'hall', kind:'camp', name:'A cold camp', note:'...' })    in: a chamber of world_places.js (CH); the spot is found by itself: level, free, at the foot of the wall
import * as THREE from 'three';
import { rng, lerp } from './util.js';
import { crate, barrel, sack, coil, lantern } from './world_kit.js';
import { WOOD } from './world_build.js';
import { skull } from './world_town.js';
import { CH } from './world_places.js';
const TAU=Math.PI*2,S=Math.sin,C=Math.cos,memo={},once=(n,f)=>memo[n]??=f();
export const TRACES=[
 {in:'hall',kind:'camp',name:'A cold camp',note:'Day nine. Tobias went for water with the good lamp. We can see it burning, but he does not answer.'},
 {in:'grotto',kind:'camp',name:'A diver’s camp',note:'The pool is deeper than our line. Something down there has been polishing the coins.'},
 {in:'den',kind:'desk',name:'A smuggler’s ledger',note:'Forty casks in, thirty-one out. Nobody here admits to nine casks.'},
 {in:'shrine',kind:'grave',name:'The last page',note:'I came for the crown. I have decided to leave it where it is. If you are reading this, so should you.'},
 {in:'hall',kind:'grave',name:'Tobias',note:'His lamp was still warm.'}];
const roll=(k,x,z,ry,c)=>k.at(x,0,z,ry,()=>{k.add('cloth',once('brl',()=>{const g=new THREE.BoxGeometry(.72,.09,1.75,4,1,8),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+.02*S(p.getZ(i)*6)+.015*C(p.getX(i)*9));g.computeVertexNormals();return g}),{p:[0,.07,0],c});k.rod('cloth',[-.34,.16,-.8],[.34,.16,-.8],.11,{seg:9,c:0xc8b890,cap:1});k.add('cloth',once('blk',()=>new THREE.BoxGeometry(.8,.05,.9)),{p:[.05,.135,.35],r:[0,.12,0],c:0x6a4a3a})});
const paper=(k,x,y,z,ry=.3)=>{k.box('plaster',.24,.008,.32,x,y+.006,z,{r:[0,ry,0],c:0xe8dcb8});k.box('plaster',.24,.008,.32,x+.06,y+.013,z-.04,{r:[0,ry+.35,0],c:0xd8caa0});k.rod('timber',[x+.16,y+.02,z+.1],[x+.24,y+.05,z-.12],.006,{seg:4,c:0x2a2018})};
const KIND={
 camp(k,g,fl){for(let i=0;i<9;i++){const a=i/9*TAU;k.add('stone',once('cst',()=>new THREE.DodecahedronGeometry(.15,0)),{p:[S(a)*.55,.06,C(a)*.55],r:[a,a*2,0],c:0x7a7468})}k.add('cloth',once('ash',()=>new THREE.CircleGeometry(.5,14).rotateX(-Math.PI/2)),{p:[0,.03,0],c:0x24201e});for(let i=0;i<5;i++){const a=i*1.3;k.rod('timber',[S(a)*.4,.05,C(a)*.4],[-S(a)*.1,.14,-C(a)*.1],.045,{seg:6,c:0x1c1613,cap:1})}
  roll(k,-1.5,.2,.3,0x7a6a4a);roll(k,1.1,1.25,-1.0,0x5a6a58);crate(k,1.55,0,-.7,.62,.3);paper(k,1.5,.62,-.68);barrel(k,-1.2,0,-1.3,.8);sack(k,-.6,0,-1.4,.3);coil(k,.75,0,-1.35,.26);
  k.rod('timber',[2.05,-.2,-1.2],[1.95,2.05,-1.15],.06,{seg:6,c:WOOD.dark,cap:1});k.rod('timber',[1.98,1.9,-1.16],[1.5,2.0,-1.0],.035,{seg:5,c:WOOD.dark});lantern(k,1.52,1.72,-1.0,1.1,1.2);k.round(2,-1.18,.12,-.5,2);return[1.5,-.7]},
 desk(k){crate(k,-.55,0,0,.75,.06);crate(k,.55,0,.02,.75,-.05);k.box('planks',2.1,.07,.75,0,.79,0,{c:0x8a6a48});k.solid(0,0,1.05,.38,-.3,.83);paper(k,-.2,.83,.05);k.rod('cloth',[.55,.83,.1],[.55,.97,.1],.03,{seg:7,c:0xece0c0,cap:1});k.add('lamp',once('cdl',()=>new THREE.SphereGeometry(.018,6,6).scale(1,2,1)),{p:[.55,1.0,.1],c:0xffb850});k.lamp(.55,1.15,.1,.7);barrel(k,1.6,0,-.2,.9);barrel(k,1.75,0,.55,.85);barrel(k,-1.55,0,.1,.95);lantern(k,.0,.99,-.18,.9,.8);return[-.2,.05]},
 grave(k){for(let i=0;i<11;i++){const a=i/11*TAU;k.add('stone',once('cst',()=>new THREE.DodecahedronGeometry(.15,0)),{p:[S(a)*.42,.06,C(a)*.85],r:[a,a*3,1],s:1.1,c:0x8a8478})}k.box('timber',.09,1.25,.07,0,.55,-.95,{c:WOOD.grey,r:[.05,0,.06]});k.box('timber',.62,.09,.06,.0,.85,-.94,{c:WOOD.grey,r:[0,0,.1]});skull(k,.0,.1,-.45,.2,1.6);paper(k,.55,.02,.1,.8);lantern(k,.62,.17,-.5,1.05,.9);k.solid(0,-.95,.12,.08,-.3,1.1);return[.5,.1]}};
export function caveLife(X){const{world:w,k,flush,beginI,colliders}=X,I=w.islands.find(i=>i.name=='The Hollow');if(!I)return;const R=rng(77),k0=k.R,c0=colliders.length;k.R=rng(78);beginI(I);const L=(w.spotsOf??={})['The Hollow']??=[],log=w.caveLog=[],used=[];
  for(const t of TRACES){const c=CH.find(q=>q.id==t.in);let b=null,bs=-1e9;for(let i=0;i<700;i++){const a=R()*TAU,q=.35+R()*.6,x=I.x+c.x+S(a)*c.rx*q,z=I.z+c.z+C(a)*c.rz*q,y=w.heightAt(x,z);if(y<.35||w.solidD(x,y+1.2,z)<1.3||w.indoor(x,y+1.5,z)<.5||!w.standAt(x,y,z,1.5))continue;let lo=9,hi=-9;for(let e=0;e<6;e++){const h=w.heightAt(x+S(e)*1.6,z+C(e)*1.6);lo=Math.min(lo,h);hi=Math.max(hi,h)}if(hi-lo>.5||w.groundAt(x,z)>y+.05)continue;if(used.some(u=>Math.hypot(u[0]-x,u[1]-z)<6)||(w.camps||[]).some(u=>Math.hypot(u.x-x,u.z-z)<4.5)||(w.relics||[]).some(u=>Math.hypot(u.x-x,u.z-z)<6)||(w.chestSpots||[]).some(u=>Math.hypot(u.x-x,u.z-z)<2.6)||w.bossSpots?.king&&Math.hypot(w.bossSpots.king.x-x,w.bossSpots.king.z-z)<w.bossSpots.king.r+2)continue;const s=-Math.abs(w.solidD(x,y+1.2,z)-2.2)-(hi-lo)*2;if(s>bs){bs=s;b=[x,y,z]}}
    if(!b){log.push('no room for '+t.name);continue}used.push([b[0],b[2]]);const ry=Math.atan2(I.x+c.x-b[0],I.z+c.z-b[2]);k.at(b[0],b[1],b[2],ry,()=>{const n=KIND[t.kind](k)||[0,0],p=k.pt(n[0],0,n[1]);L.push({id:'note'+L.length,name:t.name,x:p.x,y:b[1],z:p.z,kind:'look',line:t.note});log.push(t.name+' at '+p.x.toFixed(0)+','+p.z.toFixed(0))})}
  for(let i=c0;i<colliders.length;i++)colliders[i].sd=1;flush('cave camps',240);k.R=k0;w.surfDirty()}
