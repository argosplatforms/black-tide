// Where the captains wait. Each place is a floor to fight on, a ring that belongs to the one who holds it, and, where a relic lies, a shrine built round it
import * as THREE from 'three';
import { TS } from './world_mats.js';
import { rng, lerp, smooth, noise2 } from './util.js';
import { pbox, lantern, coil, barrel } from './world_kit.js';
const PI=Math.PI,TAU=PI*2,memo={},once=(n,f)=>memo[n]??=f(),S=Math.sin,C=Math.cos;
/** paving in rings: rows of [r0,r1,count,colours] */
const pave=(k,mat,y,rows,{gap=.035,rise=.02,seed=1}={})=>{const R=rng(seed),T=TS[mat]||2.4;rows.forEach(([r0,r1,n,cs],w)=>{const by={};for(let i=0;i<n;i++){const o=(w%2)*.5,g0=gap/Math.max(r0,.6),g1=gap/r1,a=(i+o)/n*TAU,b=(i+1+o)/n*TAU,h=y+(R()-.5)*rise,m=(a+b)/2,A=[[S(a+g0)*r0,C(a+g0)*r0],[S(b-g0)*r0,C(b-g0)*r0],[S(b-g1)*r1,C(b-g1)*r1],[S(a+g1)*r1,C(a+g1)*r1],[S(m)*r1/C((b-a)/2)*.998,C(m)*r1/C((b-a)/2)*.998]],P=by[cs[(R()*cs.length)|0]]??=[[],[]],u=R()*9,ca=C(m),sa=S(m),V=(p,yy)=>{P[0].push(p[0],yy,p[1]);P[1].push((p[0]*ca-p[1]*sa)/T+u,(p[0]*sa+p[1]*ca)/T)};
      const I=r0<.05?[[0,3,4],[0,4,2]]:[[0,3,4],[0,4,2],[0,2,1]];for(const t of I)for(const q of t)V(A[q],h);
      for(const[p,q]of[[3,4],[4,2],[0,3],[2,1],[1,0]]){V(A[q],h);V(A[p],h);V(A[p],h-.12);V(A[q],h);V(A[p],h-.12);V(A[q],h-.12)}}
    for(const c in by){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(by[c][0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute(by[c][1],2));g.computeVertexNormals();k.add(mat,g,{c:+c})}})};
const ringG=(k,r,w,y,c,seg=64)=>k.add('glow',new THREE.RingGeometry(r-w/2,r+w/2,seg).rotateX(-PI/2),{p:[0,y,0],c});
/** a flat line drawn on the floor */
const ink=(k,mat,a,b,w,y,c)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]);k.add(mat,new THREE.PlaneGeometry(w,L).rotateX(-PI/2),{p:[(a[0]+b[0])/2,y,(a[1]+b[1])/2],r:[0,Math.atan2(b[0]-a[0],b[1]-a[1]),0],c})};
const star=(k,mat,y,n,R0,R1,c,rot=0)=>{for(let i=0;i<n;i++){const a=i/n*TAU+rot;for(const s of[0,1]){const b=a+(s?1:-1)*PI/n,g=new THREE.BufferGeometry(),p=[[0,0],[S(a)*R1,C(a)*R1],[S(b)*R0,C(b)*R0]],f=s?[0,1,2]:[0,2,1],P=[],U=[];for(const j of f){P.push(p[j][0],y,p[j][1]);U.push(p[j][0]/2,p[j][1]/2)}g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.computeVertexNormals();if(g.attributes.normal.getY(0)<0){for(const q of[g.attributes.position,g.attributes.uv]){const z=q.itemSize;for(let e=0;e<z;e++){const t=q.array[z+e];q.array[z+e]=q.array[2*z+e];q.array[2*z+e]=t}}g.computeVertexNormals()}k.add(mat,g,{c:s?c[0]:c[1]})}}};
const rag=(w,h,n,seed)=>{const g=new THREE.PlaneGeometry(w,h,8,n),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=.5-p.getY(i)/h,x=p.getX(i),t=noise2(x*2.3+seed,seed*3);if(v>.98)p.setY(i,p.getY(i)+t*h*.38);p.setZ(i,.16*S(x*1.7+v*4+seed)*(.25+v))}g.computeVertexNormals();return g};
const candle=(X,x,y,z,h,c=0xe8dcc0)=>{const k=X.k;k.add('cloth',once('cd',()=>new THREE.CylinderGeometry(.05,.06,1,7).translate(0,.5,0)),{p:[x,y,z],s:[1,h,1],c});k.add('glow',once('cdf',()=>new THREE.ConeGeometry(.024,.1,6)),{p:[x,y+h+.05,z],c:0xffc05a})};
/** a line of points as one bent spar */
const spar=(k,mat,P,r0,r1,c,seg=8)=>{for(let i=0;i+1<P.length;i++){const t=i/(P.length-1),u=(i+1)/(P.length-1);k.rod(mat,P[i],P[i+1],lerp(r0,r1,t),{seg,r2:lerp(r0,r1,u),c,cap:i==P.length-2?1:0})}};

export const ARENA={
/* ---------- Jonah Crake and the Drowned Lantern ---------- */
wreck(X,I,o){const{k,g,T,R}=X,Y=2.6,cx=48.3,cz=-19.3,a=Math.atan2(cx,cz),gl=0x57e6c8;
  k.at(cx,Y,cz,a,()=>{X.keep(0,0,17.5);X.keep(0,15,7);
    // the deck of a first-rate, laid out in rings with a compass in the middle
    pave(k,'planks',.05,[[2.6,4.6,16,[0x8f7a5c,0x9d8767,0x7d6a50]],[4.6,6.8,24,[0x8f7a5c,0x9d8767,0x7d6a50]],[6.8,9,32,[0x86725a,0x9d8767,0x75634c]],[9,11.2,40,[0x7d6a50,0x8f7a5c,0x6b5a46]]],{seed:4});
    pave(k,'stone',.055,[[0,2.55,16,[0x3c4a4c]]],{gap:.0,rise:.0});star(k,'gold',.075,4,.62,2.35,[0xd9a441,0x8a6424]);star(k,'gold',.07,4,.5,1.5,[0xb8863a,0x6e5020],PI/4);ringG(k,2.6,.07,.08,gl);ringG(k,11.25,.09,.07,gl,96);
    // ribs of the ship standing round it, bent over the ring
    for(let i=0;i<14;i++){const b=.52+i*(TAU-1.04)/13+PI,s=S(b),c=C(b),back=Math.abs(((b-0)%TAU+PI)%TAU-PI)<.62;if(back)continue;const br=i%4==2?.62:1,H=8.6+(i%3)*.8,P=[[15.2,-1],[15.6,1.6],[15.4,4.2],[14.2,6.6],[12,8.4],[9.6,9.2]].slice(0,br<1?4:6).map(([r,y])=>[s*r,y*H/9,c*r]);spar(k,'timber',P,.44,.17,i%2?0x4d4236:0x5a4d3f);k.round(s*15.5,c*15.5,.5,-1,4.5);
      if(br==1){const e=P[5];k.rod('metal',e,[e[0],e[1]-2.1,e[2]],.02,{seg:4,c:0x22201d});k.at(e[0],e[1]-2.55,e[2],b,()=>{k.box('metal',.3,.05,.3,0,.45,0,{c:0x2a2622});k.box('metal',.3,.05,.3,0,0,0,{c:0x2a2622});k.add('glow',once('lb',()=>new THREE.OctahedronGeometry(.13)),{p:[0,.22,0],s:[1,1.5,1],c:gl});for(const u of[-1,1])for(const v of[-1,1])k.rod('metal',[u*.13,0,v*.13],[u*.13,.45,v*.13],.012,{seg:3,c:0x2a2622})});T.halo(e[0],e[1]-2.3,e[2],2.6,0x0f4038)}
      else for(let j=0;j<4;j++)k.add('rock',once('brn',()=>new THREE.DodecahedronGeometry(.16,0)),{p:[s*(15.1+R()*.2),.5+j*.6,c*(15.1+R()*.2)],s:.6+R()*.8,c:0x9aa8a0})}
    // rail between the ribs, so the sea stays outside
    for(let i=0;i<26;i++){const b=PI+.62+i*(TAU-1.24)/25;if(Math.abs(((b)%TAU+PI)%TAU-PI)<.5)continue;const s=S(b),c=C(b);k.rod('timber',[s*14.9,-.5,c*14.9],[s*14.9,.7+.25*S(i*3),c*14.9],.09,{seg:6,c:0x5a4d3f,cap:1})}
    // oars for headstones: one for each hand of the watch
    for(let i=0;i<11;i++){const b=PI+.85+i*.42,r=13.1;if(Math.abs((b%TAU+PI)%TAU-PI)<.6)continue;k.at(S(b)*r,0,C(b)*r,b,()=>{k.rod('timber',[0,-.4,0],[.08,1.9,0],.045,{seg:6,c:0x8f7d64});k.box('planks',.22,.7,.05,.1,2.1,0,{c:0x8f7d64,r:[0,0,-.04]});k.rod('rope',[-.35,1.25,0],[.45,1.3,0],.03,{seg:4});k.rod('timber',[-.38,1.25,.0],[.48,1.3,0],.035,{seg:5,c:0x6b5a48})})}
    // the bow of the Broken Maid, driven in on end, is his chapel
    X.hull(0,-1.4,11.6,0,{L:13,B:5.6,H:9.2,deck:null,holes:.60,c:0x6b5d4c},()=>{});
    k.at(0,0,15.2,0,()=>{for(const[r,h]of[[3.3,.24],[2.7,.48],[2.1,.72]]){k.add('stone',new THREE.CylinderGeometry(r,r+.1,h+.6,12),{p:[0,(h-.6)/2,0],c:0x5d6a68});k.disc(0,0,r*.97,h);k.floor(0,0,r*.72,r*.72,h);k.floor(0,0,r*.92,r*.38,h);k.floor(0,0,r*.38,r*.92,h)}
      // a stern lantern off a three-decker: brass posts, a crown and a green fire that is never out
      const y=.72,bs=0xa87c34;k.at(0,y,.35,0,()=>{for(let i=0;i<8;i++){const b=(i+.5)/8*TAU;if(i==3||i==4)continue;k.rod('gold',[S(b)*1.25,0,C(b)*1.25],[S(b)*1.55,3.6,C(b)*1.55],.075,{seg:7,c:bs});const d=(i+1.5)/8*TAU;if(i!=2)for(const q of[.9,1.8,2.7])k.rod('gold',[S(b)*(1.25+q*.083),q,C(b)*(1.25+q*.083)],[S(d)*(1.25+q*.083),q,C(d)*(1.25+q*.083)],.025,{seg:4,c:bs})}
        k.add('gold',new THREE.CylinderGeometry(1.35,1.45,.22,8),{p:[0,.05,0],c:0x7a5a28});k.add('gold',new THREE.CylinderGeometry(1.75,1.62,.26,8),{p:[0,3.7,0],c:bs});k.add('gold',new THREE.LatheGeometry([[1.75,0],[1.6,.25],[1.0,.75],[.62,1.0],[.66,1.2],[.4,1.45],[.2,1.9],[.28,2.05],[.16,2.3],[0,2.75]].map(q=>new THREE.Vector2(...q)),16),{p:[0,3.82,0],c:bs});for(let i=0;i<8;i++){const b=(i+.5)/8*TAU;k.add('gold',once('fin',()=>new THREE.ConeGeometry(.1,.5,6)),{p:[S(b)*1.7,4.05,C(b)*1.7],c:0xd9a441})}
        for(const[r,h,c,e]of[[.5,2.3,0x1f8f78,0],[.32,1.8,0x57e6c8,.1],[.16,1.2,0xd8fff2,.2]])k.add('glow',once('fl'+r,()=>{const q=new THREE.SphereGeometry(1,14,12),p=q.attributes.position;for(let i=0;i<p.count;i++){const v=(p.getY(i)+1)/2,m=Math.pow(1-v,.55)*1.15;p.setXYZ(i,p.getX(i)*m+.25*S(v*5)*v,v,p.getZ(i)*m)}q.computeVertexNormals();return q}),{p:[0,.55+e,.5],s:[r,h,r],c});
        k.round(0,.45,.9,-.5,3)});T.halo(0,y+1.9,.8,9,0x1a6a58);T.halo(0,y+1.6,.8,4,0x3aa890);k.lamp(0,y+2,-1.2,2.4);
      // the relic, on a capstan head before the fire
      k.add('timber',new THREE.CylinderGeometry(.3,.38,.75,10),{p:[0,y+.36,-1.05],c:0x6d5a48});k.add('timber',new THREE.CylinderGeometry(.5,.44,.13,12),{p:[0,y+.78,-1.05],c:0x8d7a63});T.relicAt('lantern',0,y+.88,-1.05);k.round(0,-1.05,.48,-.5,y+.8);for(const s of[-1,1])T.torch(s*2.6,.24,-1.6,1.5)});
    for(const s of[-1,1]){k.rod('metal',[s*1.5,5.0,15.2],[s*5.2,6.2,12.4],.05,{seg:5,c:0x2a2622});for(let i=0;i<9;i++)candle(X,s*(3.7+(i%3)*.33),.0,13.6+(i/3|0)*.4,.16+.05*((i*5)%4),0xcfe0d4)}
    // masts down across the back, with what is left of the topsails
    for(const[s,l,h]of[[-1,-7,12],[1,8,10.5]]){k.rod('timber',[s*9.5,-1,16.5],[s*9.5+l*.35,h,18],.4,{seg:9,r2:.2,c:0x5d4d3d,cap:1});const m=[s*9.5+l*.27,h*.78,17.7];k.rod('timber',[m[0]-3.4,m[1]-.6,m[2]],[m[0]+3.4,m[1]+.5,m[2]],.14,{seg:7,c:0x5d4d3d});k.add('cloth',rag(5.6,4.6,8,s*2+4),{p:[m[0],m[1]-2.3,m[2]-.15],r:[0,0,.16],c:0x7f8a84});k.round(s*9.5,16.6,.5,-1,6)}
    coil(k,5.8,.02,11.6,.42);coil(k,-5.6,.02,12,.38);barrel(k,-6.6,0,11.6,1.05);
    X.chest(-4.6,.05,14.6,2.6,3,'Beside the great lantern Crake will not leave');
    X.boss.crake={...X.P3(0,.05,7.4),rot:X.rt(PI),r:11,isl:I.name}})},

/* ---------- Black Ned's burnt yard ---------- */
fort(X,I){const{k,T,R}=X,Y=9.6,em=0xff6a1c;k.at(0,Y,-27,0,()=>{
    pave(k,'stone',.04,[[3.1,5.6,18,[0x4a433c,0x3b352f,0x57504a]],[5.6,8.2,28,[0x4a433c,0x3b352f,0x57504a]],[8.2,10.8,36,[0x3b352f,0x2f2a26,0x4a433c]]],{gap:.06,rise:.05,seed:9});pave(k,'stone',.045,[[0,3,14,[0x191614]]],{gap:0,rise:0});
    // his mark, cut in the hearth and still hot: a skull over crossed blades
    const l=(x0,z0,x1,z1,w=.14)=>ink(k,'glow',[x0,z0],[x1,z1],w,.075,em);const el=(x,z,rx,rz,n=16,w=.12)=>{for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;l(x+S(a)*rx,z+C(a)*rz,x+S(b)*rx,z+C(b)*rz,w)}};
    for(const s of[-1,1]){l(s*2.2,-2.0,-s*2.2,1.9,.2);l(s*2.35,-1.5,s*1.7,-2.2,.14);k.add('glow',new THREE.CircleGeometry(.36,16).rotateX(-PI/2),{p:[s*.5,.08,-.35],c:em})}el(0,-.45,1.25,1.15);for(const x of[-.45,-.15,.15,.45])l(x,.75,x,1.3,.12);l(-.7,1.3,.7,1.3);
    // cracks that never cooled
    for(let i=0;i<11;i++){let a=i/11*TAU+.2,r=3.2;const n=3+(i%3);for(let j=0;j<n;j++){const b=a+(R()-.5)*.34,q=r+1.1+R()*1.3;if(q>10.6)break;l(S(a)*r,C(a)*r,S(b)*q,C(b)*q,.10-.015*j);a=b;r=q}}ringG(k,3.05,.1,.075,em);T.halo(0,.5,0,8,0x4a1604);
    // two masts burning like candles, black sails on their yards
    for(const s of[-1,1]){const x=s*9.6,z=-12.6;spar(k,'timber',[[x,-1,z],[x+s*.1,5,z],[x+s*.35,10.5,z]],.42,.24,0x1a1512,9);k.round(x,z,.5,-1,7);k.rod('timber',[x-2.7,7.7,z+.1],[x+2.7,8.2,z+.1],.15,{seg:7,c:0x1a1512,cap:1});k.add('cloth',rag(4.6,4.8,9,s+7),{p:[x,5.5,z+.25],r:[0,0,.09],c:0x100d0c});for(const u of[-2.4,2.5])X.flames.push(Object.assign(k.pt(x+u,8.0+u*.08,z+.1),{s:.9}));X.flames.push(Object.assign(k.pt(x+s*.35,10.5,z),{s:2.4}));T.halo(x+s*.3,11.2,z,9,0x8a3408);k.lamp(x,8.5,z+2,2.2)}
    k.lamp(0,3.4,0,1.2)})},

/* ---------- the Widow's Vigil ---------- */
watch(X,I){const{k,T,R}=X,Y=13;k.at(-17,Y,-27,0,()=>{
    pave(k,'stone',.04,[[0,2.2,10,[0xcfc6b4]],[2.2,4.4,18,[0xb9ae9a,0xc9bfad,0xa89e8c]],[4.4,6.8,26,[0xb9ae9a,0xc9bfad,0xa89e8c]],[6.8,9.2,34,[0xa89e8c,0xb9ae9a,0x978d7c]],[9.2,11.2,42,[0x978d7c,0xa89e8c,0x857b6c]]],{gap:.05,rise:.04,seed:21});
    // a web inlaid in black
    const n=12,bk=0x0b090a;for(let i=0;i<n;i++){const a=i/n*TAU;ink(k,'cloth',[S(a)*.3,C(a)*.3],[S(a)*11,C(a)*11],.09,.075,bk);const b=(i+1)/n*TAU;for(const r of[1.6,3.1,4.8,6.6,8.6,10.7]){const m=(a+b)/2,q=r*.86;ink(k,'cloth',[S(a)*r,C(a)*r],[S(m)*q,C(m)*q],.07,.078,bk);ink(k,'cloth',[S(m)*q,C(m)*q],[S(b)*r,C(b)*r],.07,.078,bk)}}
    k.add('glow',new THREE.CircleGeometry(.34,20).rotateX(-PI/2),{p:[0,.085,0],s:[1,1,1.5],c:0x9a1020});k.add('glow',new THREE.CircleGeometry(.2,16).rotateX(-PI/2),{p:[0,.085,.62],c:0x9a1020});
    // six masts and the rigging she wove between them
    const M=[.62,1.55,2.45,3.72,4.35,5.62],top=[],hub=[0,8.2,0];for(const a of M){const s=S(a),c=C(a),r=12.6,P=[s*(r+.5),-1,c*(r+.5)],E=[s*(r-.7),9.6+S(a*5)*.8,c*(r-.7)];k.rod('timber',P,E,.24,{seg:8,r2:.13,c:0x2f2724,cap:1});k.round(s*(r+.3),c*(r+.3),.32,-1,6);top.push(E);
      k.at(E[0],E[1]-2.6,E[2],a+PI,()=>{k.rod('timber',[-1.5,1.9,0],[1.5,1.9,0],.07,{seg:5,c:0x2f2724});k.add('cloth',rag(2.6,5.2,8,a*3),{p:[0,-.7,.06],c:0x0d0b0c})})}
    const sag=(a,b,d,w=.024)=>{let p=a;for(let j=1;j<=5;j++){const t=j/5,q=[lerp(a[0],b[0],t),lerp(a[1],b[1],t)-d*4*t*(1-t),lerp(a[2],b[2],t)];k.rod('rope',p,q,w,{seg:4,c:0x2a2422});p=q}};
    top.forEach((e,i)=>{sag(e,hub,1.1,.035);const f=top[(i+1)%M.length];sag(e,f,1.3);for(const t of[.3,.55,.8]){const A=[lerp(e[0],0,t),lerp(e[1],hub[1],t)-1.1*4*t*(1-t),lerp(e[2],0,t)],B=[lerp(f[0],0,t),lerp(f[1],hub[1],t)-1.1*4*t*(1-t),lerp(f[2],0,t)];sag(A,B,.35);
        const L=.8+((i*7+t*10)%3)*.45;k.rod('rope',A,[A[0],A[1]-L,A[2]],.012,{seg:3,c:0x2a2422});k.add('metal',once('jar',()=>new THREE.TorusGeometry(.13,.018,5,14).rotateX(PI/2)),{p:[A[0],A[1]-L,A[2]],c:0x2a2622});k.add('glow',once('jgl',()=>new THREE.SphereGeometry(.12,10,8)),{p:[A[0],A[1]-L-.13,A[2]],s:[1,1.25,1],c:0xffa94a});T.halo(A[0],A[1]-L-.1,A[2],1.7,0x5a2a08)}});
    // three hundred candles, one for every night of the first year
    for(let i=0;i<70;i++){const a=i*2.399,b=a%TAU;if(b<.98&&b>.05)continue;candle(X,S(a)*(11.6+(i%5)*.24),0,C(a)*(11.6+(i%5)*.24),.14+.09*((i*7)%5))}for(let i=0;i<12;i++){const a=(i+.5)/12*TAU;T.halo(S(a)*11.9,.4,C(a)*11.9,1.8,0x4a2208)}k.lamp(0,5.5,0,1.8)})},

/* ---------- Hale's parade ground ---------- */
sovereign(X,I){const{k,T}=X,Y=6.2,W=0xe6dcc6,N=0x2b4560,G=0xb8a888;k.at(0,Y,3,0,()=>{
    pave(k,'stone',.04,[[2.9,4.8,20,[G,0xc6b796,0xa99a7b]],[4.8,6.8,28,[W,0xdcd0b6]],[6.8,8.8,36,[G,0xc6b796,0xa99a7b]],[8.8,9.5,56,[N,0x35526e]]],{gap:.03,rise:.012,seed:33});pave(k,'stone',.042,[[0,2.85,16,[N]]],{gap:0,rise:0});star(k,'stone',.066,8,.7,2.5,[0xf4ead2,0xb8a47c]);star(k,'gold',.074,4,.42,2.75,[0xf0c054,0x9a7430],0);ringG(k,2.85,.08,.07,0xb08830);
    // colours of every ship he has struck, and the guns that struck them
    for(let i=0;i<10;i++){const a=(i+.5)/10*TAU+.0,r=10.35,s=S(a),c=C(a);if(c>.94)continue;k.at(s*r,0,c*r,a+PI,()=>{k.box('stone',.62,.5,.62,0,.2,0,{c:0xcabd9e});k.rod('timber',[0,.3,0],[0,6.6,0],.075,{seg:7,r2:.05,c:0xdfd3b8});k.add('gold',once('spr',()=>new THREE.ConeGeometry(.1,.42,6)),{p:[0,6.8,0],c:0xe8b850});k.rod('timber',[-.72,6.1,.08],[.72,6.1,.08],.04,{seg:5,c:0xdfd3b8});const cl=i%2?0x1d3a5c:0x9a2a2a,q=new THREE.PlaneGeometry(1.3,4.1,6,9),p=q.attributes.position;for(let j=0;j<p.count;j++){const v=.5-p.getY(j)/4.1,x=p.getX(j);if(v>.99)p.setY(j,p.getY(j)+Math.abs(x)*.9-.2);p.setZ(j,.12*S(x*3+v*5+i)*v)}q.computeVertexNormals();k.add('cloth',q,{p:[0,4.05,.14],c:cl});k.add('gold',once('crn',()=>new THREE.RingGeometry(.24,.32,20)),{p:[0,4.7,.26],c:0xe8b850});for(const y of[5.85,3.3])k.add('cloth',new THREE.PlaneGeometry(1.3,.1),{p:[0,y,.24],c:0xe8b850});k.round(0,0,.34,-1,3)})}
    // the bench where he reads the sentence
    k.lamp(0,4,-4,1)})},

/* ---------- the Hangman's round ---------- */
gallows(X,I){const{k,T,R}=X,Y=3.2;k.at(0,Y,-26,0,()=>{
    pave(k,'stone',.05,[[2.4,4.6,13,[0x5f594f,0x6d665b,0x514b43]],[4.6,7,26,[0x5f594f,0x6d665b,0x514b43]],[7,9.4,39,[0x514b43,0x5f594f,0x46413a]],[9.4,11.2,52,[0x46413a,0x514b43,0x3c3832]]],{gap:.07,rise:.05,seed:13});
    // the trap in the middle, thirteen names round it
    pave(k,'planks',.055,[[0,2.35,13,[0x4d4030,0x5a4a38]]],{gap:.03,rise:0});for(const s of[-1,1])k.box('metal',4.2,.03,.16,0,.07,s*1.0,{c:0x24211e});for(let i=0;i<13;i++){const a=i/13*TAU,s=S(a),c=C(a);for(let j=0;j<4;j++)ink(k,'metal',[s*(3-.0)+c*(j*.22-.33),c*3-s*(j*.22-.33)],[s*3.9+c*(j*.22-.33),c*3.9-s*(j*.22-.33)],.05,.09,0x1c1a18)}
    // the last lamp each of them saw
    for(const[x,z]of[[-8,9],[8,9],[-8,-9],[8,-9],[-3,9],[3,-9]]){const h=8.7,L=2.4+((x*3+z)%3)*.3;k.rod('rope',[x,h,z],[x,h-L,z],.02,{seg:4});lantern(k,x,h-L-.35,z,1.6,1);T.halo(x,h-L-.4,z,3,0x4a5a20);k.lamp(x,h-L-1,z,.8)}
    for(const s of[-1,1])for(const e of[-1,1]){for(let i=0;i<4;i++){k.at(s*12.5+(i-1.5)*.7,0,e*6+(i%2)*.4,0,()=>k.rod('timber',[0,-.4,0],[(R()-.5)*.3,1.8+R()*1.1,(R()-.5)*.3],.08,{seg:5,r2:.02,c:0x4d4030}))}}
    // the crows know the hour
    for(let i=0;i<9;i++){const x=-9+i*2.2+R(),z=i%2?9:-9;k.at(x,8.95,z,R()*6,()=>{k.add('cloth',once('crw',()=>{const q=new THREE.SphereGeometry(.13,8,6);q.scale(1,.9,1.9);return q}),{p:[0,.14,0],r:[-.5,0,0],c:0x0b0b0e});k.add('cloth',once('crh',()=>new THREE.SphereGeometry(.075,7,5)),{p:[0,.32,.17],c:0x0b0b0e});k.add('metal',once('crb',()=>new THREE.ConeGeometry(.025,.12,5).rotateX(PI/2)),{p:[0,.32,.28],c:0x2a2824})})}k.lamp(0,4.5,0,1.1)})},

/* ---------- the Tidecaller's circle ---------- */
volcano(X,I){const{k,T,g}=X,Y=11.5,gl=0x35e0c0;k.at(0,Y,0,0,()=>{
    /* the ring stands on a foundation of its own: a drum of dressed stone down into the rock, a kerb, and broad steps where the crater floor falls away before it and behind it */
    {const c1=0x4d5f60,c2=0x5a6d6c,c3=0x384648;k.add('stone',once('tdr',()=>new THREE.CylinderGeometry(11.55,12.0,5,72,1,true).translate(0,-2.52,0)),{c:c1});k.add('stone',once('tdk',()=>new THREE.CylinderGeometry(11.78,11.78,.34,72,1,true).translate(0,-.19,0)),{c:c2});k.add('stone',once('tdt',()=>new THREE.RingGeometry(10.15,11.78,72,1).rotateX(-PI/2).translate(0,-.018,0)),{c:c3});k.add('stone',once('tdb',()=>new THREE.CircleGeometry(10.3,64).rotateX(-PI/2).translate(0,-.03,0)),{c:c3});
      for(const e of[1,-1]){k.flat(0,e*9.9,4.9,1.4,0,0,'stone');k.flat(0,e*11.2,2.6,.62,0,0,'stone');const z1=11.6,n=8,rise=.2,run=.42;let m=1;while(m<n&&-m*rise>g(0,e*(z1+m*run))-Y+.06)m++;for(let i=1;i<=m;i++){const y=-i*rise,z=z1+(i-1)*run;k.add('stone',pbox(-2.05-.05*i,2.05+.05*i,y-1.7,y,Math.min(e*(z-.05),e*(z+run)),Math.max(e*(z-.05),e*(z+run)),TS.stone,'x',i*.7),{c:i%2?c1:c2})}
        k.at(0,-m*rise,e*(z1+m*run/2),e>0?PI:0,()=>k.flat(0,0,2.05,m*run/2+.06,0,m*rise,'stone'));for(const s of[-1,1]){k.solid(s*3.6,e*11.2,1.4,.5,-5,-.12);k.solid(s*2.3,e*(z1+m*run/2),.16,m*run/2,-5,-m*rise-.05)}}}
    pave(k,'stone',.03,[[2.2,4.4,16,[0x4d5f60,0x5a6d6c,0x425254]],[4.4,6.9,24,[0x4d5f60,0x5a6d6c,0x425254]],[7.1,10.2,30,[0x425254,0x4d5f60,0x384648]]],{gap:.05,rise:.02,seed:17});
    // the sea answers him even up here: a well of light and the water that climbs out of it
    k.add('pool',new THREE.CircleGeometry(2.05,40).rotateX(-PI/2),{p:[0,.06,0]});T.halo(0,1.5,0,7,0x0c4a3e);
    /* two and two, never before the door of the treasure room (it lies at +x) */for(const[i,a]of[[1,.98],[2,2.16],[4,4.71]]){const s=S(a)*11.4,c=C(a)*11.4;k.at(s,0,c,a+PI,()=>{k.add('stone',pbox(-.55,.55,-1,3.4+(i%2)*.7,-.3,.3,TS.stone,'y',i),{r:[-.06,0,0],c:0x5a6d6c});for(let j=0;j<4;j++)k.add('glow',once('gly'+j,()=>[new THREE.TorusGeometry(.16,.03,5,14),new THREE.TorusGeometry(.17,.03,5,10,3.6),new THREE.BoxGeometry(.34,.05,.03),new THREE.TorusGeometry(.09,.03,5,10)][j]),{p:[0,.8+j*.58,.33-.06*(.8+j*.58)],c:gl});k.round(0,0,.55,-1,3)});T.halo(s*.96,1.6,c*.96,2.6,0x0c4a3e)}})},

/* ---------- the Conch that called ships down ---------- */
shoal(X,I){const{k,g,T}=X,p=I.pads[0],s0=S(I.face),c0=C(I.face),px=p[0]*c0-p[1]*s0,pz=p[0]*s0+p[1]*c0,a=p[4]-I.face,pk=0xf2c9b4;X.keep(px,pz,11);
  k.at(px,1.25,pz,a,()=>{
    pave(k,'plaster',.03,[[5.4,6.5,30,[0xe8dccb,0xd9cbb8]],[7.4,8.5,40,[0xe8dccb,0xd9cbb8]],[9.4,10.3,50,[0xe8dccb,0xd9cbb8]]],{gap:.06,rise:.02,seed:41});for(const r of[5.2,7.1,9.1])ringG(k,r,.07,.05,0x3ad0c8);
    // a shell as big as a chapel
    const shell=(()=>{const n=150,m=22,P=[],U=[],Ix=[],turns=4.6;for(let i=0;i<=n;i++){const t=i/n,th=t*turns*TAU,e=Math.pow(t,1.55),r=.05+e*1.75,H=-6.2*Math.pow(t,1.15),tr=.05+e*1.62;for(let j=0;j<=m;j++){const b=j/m*TAU,sp=1+(.34*Math.pow(Math.max(0,S(b*1+ .9)),6)*Math.max(0,S(th*4)))*(t>.35?1:.3),q=tr*sp,rr=r+q*C(b)*(t>.93?1+(t-.93)*5:1),y=H+q*S(b)*1.18;P.push(S(th)*rr,y,C(th)*rr);U.push(i*.22,j/m*3)}}for(let i=0;i<n;i++)for(let j=0;j<m;j++){const A=i*(m+1)+j,B=A+m+1;Ix.push(A,B,A+1,B,B+1,A+1)}const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));G.setIndex(Ix);G.computeVertexNormals();return G})();
    const inn=shell.clone();{const q=inn.index.array;for(let i=0;i<q.length;i+=3){const t=q[i];q[i]=q[i+1];q[i+1]=t}inn.computeVertexNormals()}
    const pose={p:[0,7.6,-7.4],r:[.10,2.55,.16],s:1.12};k.add('plaster',shell,{...pose,c:pk});k.add('plaster',inn,{...pose,c:0xff9a88});k.round(0,-7.4,3.3,-1,5);T.halo(0,2.2,-4.6,6,0x8a3a34);T.halo(0,2.4,-4.4,2.6,0xff9a78);k.lamp(0,2.6,-3.6,2);
    // coral grown into gateposts
    for(let i=0;i<9;i++){const b=.75+i*(TAU-1.5)/8,r=9.6+(i%2)*.7;if(Math.abs(b-PI)<.45)continue;T.coral(S(b)*r,0,C(b)*r,2.6+(i%3)*1.1,[0xd8506a,0xe0803a,0x2ab0a4,0x8a54c8][i%4],i+61);k.round(S(b)*r,C(b)*r,.4,-1,2)}
    for(let i=0;i<30;i++){const b=i*2.4,r=8.8+(i%4)*.5;k.add('plaster',once('shl',()=>{const q=new THREE.SphereGeometry(1,8,5,0,TAU,0,PI/2);q.scale(1,.45,1.15);return q}),{p:[S(b)*r,.02,C(b)*r],s:.13+.05*(i%3),r:[0,i,0],c:i%3?0xf4e6da:0xf0b8a4})}
    for(const s of[-1,1]){k.at(s*3.1,0,2.6,0,()=>{T.crystal(0,0,0,1.0,0x35e0d8,5)})}})},

/* ---------- the Eye, and what is wound round it ---------- */
serpent(X,I){const{k,T}=X,p=I.pads[0],a=p[4]-I.face,s0=S(I.face),c0=C(I.face),px=p[0]*c0-p[1]*s0,pz=p[0]*s0+p[1]*c0,gd=0xffb030,sk=new THREE.Color(.62,.86,.60);X.keep(px,pz,14);X.keep(px+S(a)*10,pz+C(a)*10,11);X.keep(px-S(a)*10,pz-C(a)*10,11);
  k.at(px,p[3],pz,a,()=>{
    // a serpent of stone, three turns of it, asleep round the temple with its chin on the roof
    const P=[[6.6,.5,1.6],[7.4,.7,-2],[7.2,.8,-7],[5.4,1,-12.4],[0,1.2,-14.2],[-5.4,1.4,-12.6],[-7.2,1.7,-8],[-7,2.6,-4],[-4.6,4.6,-1.2],[-6.4,6.6,-5],[-4.2,7.4,-9.6],[1.6,7.4,-10.6],[4.6,7.5,-7.6],[3.2,8.6,-4.6],[.6,9.6,-3.2],[0,9.2,-1.0],[0,8.7,.4]];
    X.rockTube(k,P,t=>1.02*(.12+.88*smooth(0,.16,t))*(t>.86?1-(t-.86)*1.6:1),{seed:91,seg:110,ring:14,c:sk});
    for(const[x,z,r]of[[7.2,0,1],[7.4,-4,1],[6.8,-9,1],[3,-13.6,1.1],[-3,-13.6,1.1],[-6.8,-10.5,1],[-7.2,-6,1]])k.round(x,z,r,-2,1.9);
    // the head: brow, jaw, tongue, and two lamps for eyes
    k.at(0,8.55,1.1,0,()=>{X.rockMass(k,0,.05,0,1.05,.62,1.5,{seed:92,seg:24,rough:.12,strata:.2,c:sk});X.rockMass(k,0,-.55,.1,.8,.28,1.25,{seed:93,seg:18,rough:.1,strata:.2,c:sk});for(const s of[-1,1]){k.add('glow',once('sey',()=>new THREE.SphereGeometry(.24,14,10)),{p:[s*.78,.28,.62],s:[.7,.8,1],c:gd});k.add('metal',once('spu',()=>new THREE.BoxGeometry(.05,.36,.09)),{p:[s*.94,.28,.66],c:0x050505});T.halo(s*.95,.3,.8,2.4,0x8a5208);X.rockTube(k,[[s*.6,.55,.5],[s*.95,.85,0],[s*1.05,1.3,-.7]],t=>.2*(1-t*.8),{seed:94+s,seg:8,ring:7,c:sk});k.add('plaster',once('fng',()=>new THREE.ConeGeometry(.09,.62,8).rotateX(PI)),{p:[s*.38,-.42,1.25],c:0xeee4cc})}
      for(const s of[-1,1])spar(k,'glow',[[0,-.42,1.3],[0,-.5,2.0],[s*.22,-.75,2.5]],.05,.015,0xc03028,5)});k.lamp(0,7.6,3,1.4);
    // inside: the eye on the wall looks at the eye on the stand
    k.at(0,2.85+.66,-11.05,0,()=>{for(const[w,h,z,c]of[[3.0,1.35,0,0x8a5a10],[2.7,1.15,.02,0xffb030]]){const sh=new THREE.Shape();sh.moveTo(-w,0);sh.quadraticCurveTo(0,h*1.9,w,0);sh.quadraticCurveTo(0,-h*1.9,-w,0);k.add('glow',new THREE.ShapeGeometry(sh,20),{p:[0,0,z],c})}k.add('glow',new THREE.CircleGeometry(1.0,30),{p:[0,0,.04],c:0xd87a10});const q=new THREE.Shape();q.moveTo(0,.95);q.quadraticCurveTo(.42,0,0,-.95);q.quadraticCurveTo(-.42,0,0,.95);k.add('cloth',new THREE.ShapeGeometry(q,14),{p:[0,0,.06],c:0x040302});for(let i=0;i<22;i++){const b=i/22*TAU;k.rod('gold',[S(b)*(2.0+Math.abs(S(b))*1.15),C(b)*1.45,.03],[S(b)*(2.3+Math.abs(S(b))*1.5),C(b)*1.75,.03],.03,{seg:4,c:0xe0a840})}T.halo(0,0,.6,6,0x8a5208)});
    for(let i=0;i<16;i++){const b=i/16*TAU;ink(k,'glow',[S(b)*1.6,-9.6+C(b)*1.6],[S(b)*2.3,-9.6+C(b)*2.3],.08,.74,gd)}for(const s of[-1,1])for(let i=0;i<8;i++)candle(X,s*(2.0+(i%2)*.3),.72,-10.9+(i>>1)*.42,.15+.07*((i*5)%4),0xd8b070);X.gold(-2.9,.71,-10.7,.8);X.gold(2.9,.71,-10.6,.75);k.lamp(0,2.8,-8.6,1.6);
    // fire bowls down the steps
    for(const s of[-1,1])for(const z of[7.6,13.4])X.brazier(s*4.4,X.g?-.02:0,z,1.15)})},

/* ---------- the Drowned King ---------- */
hollow(X,I){const{k,T}=X}
};
