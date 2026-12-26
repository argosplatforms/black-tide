// The Lantern of Lost Souls as a lamp: L lights it and puts it out. It burns ghost green in the hand, or at the belt while he holds something else, and it shows what the dead left behind:
// footprints that lead somewhere, runes on the ground, small lights that go ahead of him and whisper, and at the end of the way a chest nobody else can see.
//
//   SECRETS.push({ id:'fang_point', from:'serpent_lookout', r:[14,24] })     // from: a landmark (island_landmarks.js); the way and its end are found by itself, r = how far off
//   SECRETS.push({ id:'under_the_hall', path:[[x,y,z],...] })                // or drawn by hand, world metres
//   gold: what lies in it (100)
//
// One draw call for all of it, one lamp of the pool that is there already (light.js), nothing at all while it is out.
import * as THREE from 'three';
import { rng, clamp, lerp, damp, smooth, G } from './util.js';
import { makeChest } from './chests.js';
import { lanternPro } from './props_pro.js';
import { registerBank } from './soundbank.js';
import { CH } from './world_places.js';
const PI=Math.PI,TAU=PI*2,S=Math.sin,C=Math.cos,H=Math.hypot,R=Math.random,STEP=.72,WISPS=6;
export const SECRETS=[
 {id:'bonewatch',from:'skull_lookout',r:[13,26],gold:140},{id:'fang_point',from:'serpent_arch',r:[14,24],gold:140},{id:'nine_widows',from:'gallows_stones',r:[13,22],gold:160},{id:'silent_battery',from:'black_battery',r:[14,24],gold:140},
 {id:'rum_mill',from:'rum_mill',r:[13,22],gold:120},{id:'old_north_watch',from:'haven_tower',r:[14,26],gold:120},{id:'pilgrims',from:'orlane_arch',r:[14,26],gold:160},{id:'herons',from:'tangle_lookout',r:[12,22],gold:150},{id:'widows_fold',from:'widow_fold',r:[13,22],gold:130},
 {id:'hollow_king',cave:['hall','grotto'],gold:260},{id:'hollow_den',cave:['hall','den'],gold:220}];
const VS=`attribute vec4 aP,aD;uniform vec3 uPos;uniform float uK,uTime;varying vec2 vU;varying vec3 vD;
void main(){vU=uv*2.-1.;float d=distance(aP.xyz,uPos),k=uK;vec3 c=aP.xyz;float s=aP.w;
 if(aD.x<2.5){k*=smoothstep(10.5,3.5,d)*(.75+.25*sin(uTime*2.+aD.z*17.));float a=aD.y,sa=sin(a),ca=cos(a);vec2 q=position.xy*s;q.x*=aD.x<.5?.5:1.;vec3 w=c+vec3(q.x*ca+q.y*sa,.045,-q.x*sa+q.y*ca);if(k<.01)w=vec3(0.,-9e3,0.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}
 else{k*=aD.y;vec4 p=viewMatrix*vec4(c,1.);p.xy+=position.xy*s;if(k<.01)p.z=9e3;gl_Position=projectionMatrix*p;}
 vD=vec3(aD.x,aD.z,k);}`;
const FS=`uniform float uTime;varying vec2 vU;varying vec3 vD;float h(float n){return fract(sin(n*91.7)*43758.5);}
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
void main(){float a=0.;vec3 c=vec3(.30,1.,.78);
 if(vD.x<.5){vec2 p=vU;float s=length((p-vec2(.02,.22))/vec2(.52,.46)),e=length((p-vec2(-.03,-.58))/vec2(.40,.26));float m=min(s,e);a=smoothstep(1.08,.72,m)*.8+exp(-m*m*1.6)*.28;}
 else if(vD.x<2.5){vec2 p=vU*1.25;float n=vD.y*37.,m=9.;for(int i=0;i<5;i++){float f=float(i);vec2 A=vec2(floor(h(n+f)*3.)-1.,floor(h(n+f+7.)*4.)-1.5)*vec2(.42,.42),B=vec2(floor(h(n+f+13.)*3.)-1.,floor(h(n+f+29.)*4.)-1.5)*vec2(.42,.42);if(dot(A-B,A-B)<.05)B.y+=.5;m=min(m,seg(p,A,B));}m=min(m,seg(p,vec2(0.,-.8),vec2(0.,.8)));float r=abs(length(vU)-.93);a=smoothstep(.07,.03,m)+exp(-m*9.)*.5+smoothstep(.05,.015,r)*.8;c=mix(c,vec3(.55,.95,1.),.35);}
 else{float r=length(vU);a=exp(-r*r*26.)*1.6+pow(max(0.,1.-r),2.4)*.45;a*=.8+.2*sin(uTime*7.+vD.y*40.);c=mix(c,vec3(.8,1.,.95),exp(-r*r*30.));}
 a*=vD.z;if(a<.004)discard;gl_FragColor=vec4(vD.x<2.5?c*min(a,1.)*.8:c*a*1.5,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export class SoulLantern{
  /** x: {scene, world, mood, S, P, au, camera, cap:()=>figure, own:()=>bool, held:()=>bool, toast(text,kind), reward(gold,secret), save()} */
  constructor(x){Object.assign(this,x);this.on=false;this.k=0;this.t=0;this.wt=4;this.pos=new THREE.Vector3();this.lamp=[0,-99,0,0,0x46e8b8,1,1];this.sw=0;this.sv=0;this.T=[];
    try{registerBank({id:'whisper',src:['groan','drownedMoan','soul'],rate:1.45,pitch:.16,filter:.3,gain:.5,vary:.3,bus:'voice',limit:2,gap:2})}catch(e){}
    const st=[],add=(x,y,z,s,ty,a,sd)=>st.push(x,y,z,s,ty,a,sd,0);for(const q of SECRETS){const p=this.way(q);if(!p)continue;const n=p.length,e=p[n-1];for(let i=1;i<n-1;i++){const a=Math.atan2(p[i+1][0]-p[i-1][0],p[i+1][2]-p[i-1][2]),sd=i%2?.13:-.13;add(p[i][0]+C(a)*sd,p[i][1],p[i][2]-S(a)*sd,.17,0,a,i%7*.13);if(i%9==4)add(p[i][0]+C(a)*.75,p[i][1],p[i][2]-S(a)*.75,.34,1,a,(i*.37+q.id.length*.11)%1)}
      for(let i=0;i<7;i++){const b=i/7*TAU;add(e[0]+S(b)*1.55,e[1],e[2]+C(b)*1.55,.36,1,b,(i*.21+q.id.length*.07)%1)}this.T.push({q,p,e,n,chest:null,k:0,open:0,wait:0})}
    const n=st.length/8,N=n+WISPS,g=new THREE.InstancedBufferGeometry(),b=new THREE.PlaneGeometry(2,2);g.index=b.index;g.setAttribute('position',b.attributes.position);g.setAttribute('uv',b.attributes.uv);const A=new Float32Array(N*4),D=new Float32Array(N*4);for(let i=0;i<n;i++)for(let j=0;j<4;j++){A[i*4+j]=st[i*8+j];D[i*4+j]=st[i*8+4+j]}this.n0=n;for(let i=n;i<N;i++){A[i*4+3]=.16;D[i*4]=3;D[i*4+2]=(i-n)/WISPS}
    this.aP=new THREE.InstancedBufferAttribute(A,4).setUsage(THREE.DynamicDrawUsage);this.aD=new THREE.InstancedBufferAttribute(D,4).setUsage(THREE.DynamicDrawUsage);g.setAttribute('aP',this.aP);g.setAttribute('aD',this.aD);g.instanceCount=N;
    this.u={uPos:{value:this.pos},uK:{value:0},uTime:G.uTime};this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:this.u,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));this.mesh.name='what the dead left';this.mesh.frustumCulled=false;this.mesh.renderOrder=6;this.mesh.visible=false;this.scene.add(this.mesh);
    this.W=Array.from({length:WISPS},(_,i)=>({x:0,y:-50,z:0,s:i*1.7}));
    /* the little lantern for the belt */const iron=new THREE.MeshStandardMaterial({color:0x4a3a22,roughness:.45,metalness:.8}),glow=new THREE.MeshBasicMaterial({color:new THREE.Color(.5,2.2,1.6)}),L=this.belt=new THREE.Group();lanternPro({add(k,geo,o){const m=new THREE.Mesh(geo,k=='metal'?iron:glow);m.position.set(...o.p);if(Array.isArray(o.s))m.scale.set(...o.s);else m.scale.setScalar(o.s||1);L.add(m)},lamp(){}},0,-.17,0,.62,0);L.name='soul lantern';L.visible=false;this.addLamp=this.mood?.addLamp?.(this.lamp)}
  /** where a secret way runs: from the landmark, over ground a man can walk, to a quiet spot */
  way(q){const W=this.world,rn=rng(q.id.split('').reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)>>>0);const line=(a,b,y0,bend)=>{const L=H(b[0]-a[0],b[1]-a[1]),n=Math.max(6,Math.round(L/STEP)),P=[];let y=y0;const nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;for(let i=0;i<=n;i++){const t=i/n,w=S(t*PI)*bend,x=lerp(a[0],b[0],t)+nx*w,z=lerp(a[1],b[1],t)+nz*w,f=W.floorAt(x,z,y+.5);if(!(Math.abs(f-y)<.75)||f<.35||!W.standAt(x,f,z,.26))return null;y=f;P.push([x,f,z])}return P};
    if(q.path){const P=[];for(let i=1;i<q.path.length;i++){const a=q.path[i-1],b=q.path[i],n=Math.max(1,Math.round(H(b[0]-a[0],b[2]-a[2])/STEP));for(let j=0;j<n;j++)P.push(a.map((v,e)=>lerp(v,b[e],j/n)))}P.push(q.path.at(-1));return P}
    if(q.cave){const I=W.islands.find(i=>i.name=='The Hollow'),a=CH.find(c=>c.id==q.cave[0]),b=CH.find(c=>c.id==q.cave[1]);if(!I)return null;for(let i=0;i<160;i++){const c=i<80?b:a,e=rn()*TAU,d=.25+rn()*.45,f=rn()*TAU,x0=I.x+c.x+S(e)*c.rx*d,z0=I.z+c.z+C(e)*c.rz*d,x1=I.x+c.x+S(f)*c.rx*.72,z1=I.z+c.z+C(f)*c.rz*.72;if(H(x1-x0,z1-z0)<7||(W.spotsOf?.['The Hollow']||[]).some(n=>H(n.x-x1,n.z-z1)<4)||(W.camps||[]).some(n=>H(n.x-x1,n.z-z1)<4))continue;const y=W.floorAt(x0,z0,I.under?W.heightAt(x0,z0)+.5:W.heightAt(x0,z0)+.5),P=line([x0,z0],[x1,z1],y,(rn()-.5)*3);if(P&&W.standAt(x1,P.at(-1)[1],z1,.7))return P}return null}
    const m=W.landmarks?.find(m=>m.id==q.from);if(!m)return null;const s=m.stand||m;let best=null,bs=-1;for(let i=0;i<260;i++){const e=rn()*TAU,d=lerp(q.r[0],q.r[1],rn()),x=s.x+S(e)*d,z=s.z+C(e)*d,h=W.heightAt(x,z);if(h<1.1||!W.standAt(x,h,z,.8)||Math.abs(W.heightAt(x+.6,z)-W.heightAt(x-.6,z))+Math.abs(W.heightAt(x,z+.6)-W.heightAt(x,z-.6))>.7)continue;const P=line([s.x,s.z],[x,z],s.y,(rn()-.5)*7);if(!P)continue;/* the best end is one with something round it */let c=0;for(const o of W.collidersNear(x,z,5))c++;const v=Math.min(6,c)+d*.1;if(v>bs){bs=v;best=P}}return best}
  toggle(){if(!this.own()){this.toast('You have no lantern for this. The dead keep one in a wreck, they say');return false}this.on=!this.on;this.au?.play('soul',{vol:.4,rate:this.on?1.35:.8});this.au?.play('frizzen',{vol:.25});if(this.on)this.toast('The Lantern of Lost Souls is lit');return true}
  hang(){const c=this.cap?.(),g=c?.group;if(!g)return false;if(this.g!==g||!this.hip?.parent){this.g=g;this.hip=null;g.traverse(o=>{if(!this.hip&&o.isBone&&o.name=='hips')this.hip=o})}if(!this.hip)return false;if(this.belt.parent!==this.hip)this.hip.add(this.belt);return true}
  update(dt,time){if(this.on&&(!this.own()||this.S.hp<=0))this.on=false;const land=this.P.on=='land',live=this.on;this.k=damp(this.k,live?1:0,live?3:6,dt);const L=this.lamp;if(this.k<.01){if(this.mesh.visible){this.mesh.visible=false;this.belt.visible=false;L[3]=0;L[1]=-99}return}
    this.t+=dt;const P=this.P,held=this.held(),px=P.wx??P.pos.x,pz=P.wz??P.pos.z,b=this.belt;let hung=false;if(!held&&(hung=this.hang())){b.visible=true;b.position.set(.205,-.02,.055);/* it swings with his step */const w=Math.min(1,(P.speed||0)/6),a=S(time*7.4)*.22*w+.03*S(time*1.7);this.sv+=((a-this.sw)*60-this.sv*5)*Math.min(dt,.04);this.sw+=this.sv*Math.min(dt,.04);b.rotation.set(this.sw,0,this.sw*.5)}else b.visible=false;
    const at=this.at?.(held?null:hung?b:null,this.pos);if(!at)this.pos.set(px,P.pos.y+1.1,pz);L[0]=this.pos.x;L[1]=this.pos.y+.1;L[2]=this.pos.z;L[3]=1.75*this.k;this.u.uK.value=this.k*(land?1:.0);this.mesh.visible=land;if(!land)return;
    /* the nearest way that has not been walked to its end */let T=null,td=1e9,ti=0;for(const q of this.T){if(q.open||this.S.found['soul:'+q.q.id])continue;if(Math.abs(q.e[0]-px)>70||Math.abs(q.e[2]-pz)>70)continue;for(let i=0;i<q.n;i+=2){const d=H(q.p[i][0]-px,q.p[i][2]-pz)+Math.abs(q.p[i][1]-P.pos.y)*2;if(d<td){td=d;T=q;ti=i}}}
    const near=T&&td<26,A=this.aP.array,D=this.aD.array;for(let i=0;i<WISPS;i++){const w=this.W[i],o=(this.n0+i)*4;let tx,ty,tz;const s=w.s+this.t*(.5+i*.07);if(near&&i<4){const j=Math.min(T.n-1,ti+2+i*3+Math.floor(this.t*1.1+i)%4),q=T.p[j];tx=q[0]+S(s*2.1)*.35;ty=q[1]+.9+.3*S(s*1.6);tz=q[2]+C(s*1.9)*.35}else{const r=1.5+.5*S(s*.7);tx=px+S(s)*r;ty=P.pos.y+1.35+.45*S(s*1.3);tz=pz+C(s)*r}if(H(w.x-tx,w.z-tz)>30||w.y<-40){w.x=tx;w.y=ty;w.z=tz}const k=near&&i<4?1.6:2.6;w.x=damp(w.x,tx,k,dt);w.y=damp(w.y,ty,k,dt);w.z=damp(w.z,tz,k,dt);A[o]=w.x;A[o+1]=w.y;A[o+2]=w.z;A[o+3]=.13+.05*S(s*3);D[o+1]=near||i>3?1:.35}
    this.aP.clearUpdateRanges();this.aP.addUpdateRange(this.n0*4,WISPS*4);this.aP.needsUpdate=true;this.aD.clearUpdateRanges();this.aD.addUpdateRange(this.n0*4,WISPS*4);this.aD.needsUpdate=true;
    if((this.wt-=dt)<0){this.wt=near?4+R()*6:14+R()*18;WH.vol=near?lerp(.34,.16,clamp(td/26,0,1)):.10;WH.pan=R()*1.4-.7;this.au?.play('whisper',WH)}
    /* the chest at the end comes up for him, and only while the light is on it */
    if(T){const d=H(T.e[0]-px,T.e[2]-pz);if(!T.chest&&d<7&&Math.abs(T.e[1]-P.pos.y)<3){T.chest=makeChest('bone');T.chest.position.set(T.e[0],T.e[1]-1.1,T.e[2]);const a=T.p[T.n-3];T.chest.rotation.y=Math.atan2(a[0]-T.e[0],a[2]-T.e[2]);this.scene.add(T.chest);this.au?.play('bell',{vol:.3,rate:.7});this.toast('Something comes up out of the ground')}
      if(T.chest){T.k=Math.min(1,T.k+dt*.8);T.chest.position.y=T.e[1]-1.1*(1-smooth(0,1,T.k))-.03;if(T.k>=1&&d<1.5){T.wait+=dt;if(T.wait>.5){T.open=.001;this.S.found['soul:'+T.q.id]=1;this.au?.play('chest',{vol:.7,rate:.85});this.reward(T.q.gold||100,T);this.save?.()}}}}
    for(const q of this.T)if(q.open&&q.open<9){q.open+=dt;const l=q.chest?.lid;if(l)l.rotation.x=-1.75*smooth(0,.7,q.open);if(q.open>5)q.chest.position.y-=dt*.35;if(q.open>=8.6){q.chest.removeFromParent();q.chest=null;q.open=9}}}
}
const WH={vol:.2,pan:0};
