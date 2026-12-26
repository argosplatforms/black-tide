// Diggable sand: a small height field laid over the beach where you dig. Grains slide until they rest at their natural slope,
// what the shovel lifts comes down as real grains and builds the heap beside the hole.
import * as THREE from 'three';
const N=72,SZ=3.4,CS=SZ/(N-1),TAN=.62,GR=9.8,MAXP=900,R=Math.random;
export class Sand{
  constructor(scene,world,mat){this.sc=scene;this.w=world;this.mat=mat;this.P=[];this.slot=0;this.g={n:0,p:new Float32Array(MAXP*3),v:new Float32Array(MAXP*3),k:new Float32Array(MAXP),l:new Float32Array(MAXP).fill(-1)};
    const ge=new THREE.BufferGeometry();ge.setAttribute('position',new THREE.BufferAttribute(this.g.p,3).setUsage(THREE.DynamicDrawUsage));this.pm=new THREE.PointsMaterial({color:0xc9ae7c,size:.028,sizeAttenuation:true});this.pts=new THREE.Points(ge,this.pm);this.pts.frustumCulled=false;this.pts.visible=false;scene.add(this.pts);this.gi=0}
  /** open (or return) the patch around x,z */
  open(x,z){for(const q of this.P)if(q&&Math.abs(q.x-x)<.9&&Math.abs(q.z-z)<.9)return q;const s=this.slot;this.slot=(s+1)%3;const old=this.P[s];if(old){old.m.removeFromParent();old.geo.dispose()}
    const H=new Float32Array(N*N),B=new Float32Array(N*N),x0=x-SZ/2,z0=z-SZ/2,pos=new Float32Array(N*N*3),nor=new Float32Array(N*N*3),col=new Float32Array(N*N*3).fill(1),sp=new Float32Array(N*N*4),id=[];
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const o=j*N+i,h=this.w.heightAt(x0+i*CS,z0+j*CS);H[o]=B[o]=h;pos[o*3]=x0+i*CS;pos[o*3+1]=h;pos[o*3+2]=z0+j*CS;sp[o*4]=-1;if(i<N-1&&j<N-1)id.push(o,o+N+1,o+1,o,o+N,o+N+1)}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.BufferAttribute(nor,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setAttribute('aSplat',new THREE.BufferAttribute(sp,4));geo.setIndex(id);const m=new THREE.Mesh(geo,this.mat);m.frustumCulled=false;m.receiveShadow=true;m.castShadow=false;this.sc.add(m);
    const q={x,z,x0,z0,H,B,geo,m,hot:2,load:0,slot:s};this.P[s]=q;this.skin(q);const u=this.mat.userData.dig;if(u)u.value[s].set(x,z,SZ/2-.07,1);return q}
  at(q,x,z){const i=(x-q.x0)/CS,j=(z-q.z0)/CS;if(i<0||j<0||i>N-1.001||j>N-1.001)return null;const a=i|0,b=j|0,u=i-a,v=j-b,o=b*N+a,H=q.H;return(H[o]*(1-u)+H[o+1]*u)*(1-v)+(H[o+N]*(1-u)+H[o+N+1]*u)*v}
  /** surface of dug sand, or null where nobody dug */
  floor(x,z){for(const q of this.P)if(q){const h=this.at(q,x,z);if(h!=null)return h}return null}
  /** the blade goes in at x,z pointing along yaw: cuts a bite and keeps it on the shovel */
  bite(q,x,z,yaw,depth=.17,w=.17){const c=Math.cos(yaw),s=Math.sin(yaw);let vol=0;for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const dx=q.x0+i*CS-x,dz=q.z0+j*CS-z,a=dx*s+dz*c,b=dx*c-dz*s,k=1-Math.max(Math.abs(a)/(w*1.15),Math.abs(b)/w);if(k<=0)continue;const o=j*N+i,d=depth*Math.min(1,k*2.6);if(q.B[o]-q.H[o]>1.05)continue;q.H[o]-=d;vol+=d}q.load+=vol;q.hot=2.5;this.spray(x,this.at(q,x,z)??0,z,18,.5,0,0,0)}
  /** throw what is on the shovel: from a point, with a velocity. The grains land and stay */
  toss(q,p,vx,vy,vz){const n=Math.min(260,60+q.load*18|0),each=q.load/n;q.load=0;for(let i=0;i<n;i++){const g=this.g,o=this.gi;this.gi=(o+1)%MAXP;const a=R()*6.28,r=Math.sqrt(R())*.1,k=.72+R()*.5;g.p[o*3]=p.x+Math.cos(a)*r;g.p[o*3+1]=p.y+R()*.06;g.p[o*3+2]=p.z+Math.sin(a)*r;g.v[o*3]=vx*k+(R()-.5)*.7;g.v[o*3+1]=vy*k+(R()-.5)*.5;g.v[o*3+2]=vz*k+(R()-.5)*.7;g.k[o]=each;g.l[o]=0}this.pts.visible=true}
  spray(x,y,z,n,sp,vx,vy,vz){const g=this.g;for(let i=0;i<n;i++){const o=this.gi;this.gi=(o+1)%MAXP;const a=R()*6.28;g.p[o*3]=x+Math.cos(a)*.05;g.p[o*3+1]=y+.03;g.p[o*3+2]=z+Math.sin(a)*.05;g.v[o*3]=vx+Math.cos(a)*sp*R();g.v[o*3+1]=vy+R()*sp*1.6;g.v[o*3+2]=vz+Math.sin(a)*sp*R();g.k[o]=0;g.l[o]=0}this.pts.visible=true}
  drop(q,x,z,vol){const i=Math.round((x-q.x0)/CS),j=Math.round((z-q.z0)/CS);if(i<2||j<2||i>N-3||j>N-3)return;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)q.H[(j+b)*N+i+a]+=vol*(a||b?(a&&b?.07:.12):.24);q.hot=2.5}
  relax(q){const H=q.H,lim=TAN*CS,ld=lim*1.414;let mv=0;for(let k=0;k<2;k++){const f=k?-1:1;for(let y=0;y<N-2;y++){const j=f>0?y+1:N-2-y;for(let x=0;x<N-2;x++){const i=f>0?x+1:N-2-x,o=j*N+i,h=H[o];for(const[d,l]of NB){const e=h-H[o+d]-(l?ld:lim);if(e>.0004){const m=e*.24;H[o]-=m;H[o+d]+=m;mv+=m}}}}}
    for(let i=0;i<N;i++)for(const o of[i,(N-1)*N+i,i*N,i*N+N-1])H[o]=q.B[o];return mv}
  skin(q){const p=q.geo.attributes.position.array,n=q.geo.attributes.normal.array,c=q.geo.attributes.color.array,H=q.H,B=q.B;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const o=j*N+i,e=i<1||j<1||i>N-2||j>N-2;p[o*3+1]=H[o]+(e?-.012:.004);const gx=(H[j*N+Math.min(N-1,i+1)]-H[j*N+Math.max(0,i-1)])/(2*CS),gz=(H[Math.min(N-1,j+1)*N+i]-H[Math.max(0,j-1)*N+i])/(2*CS),l=1/Math.hypot(gx,1,gz);n[o*3]=-gx*l;n[o*3+1]=l;n[o*3+2]=-gz*l;const d=B[o]-H[o],w=d>0?1-Math.min(.5,d*1.05):Math.max(.86,1+d*.5);c[o*3]=w;c[o*3+1]=w*(d>0?.985:1);c[o*3+2]=w*(d>0?.96:1)}
    for(const k of['position','normal','color'])q.geo.attributes[k].needsUpdate=true}
  update(dt){dt=Math.min(dt,.05);const g=this.g;if(this.pts.visible){let live=0;for(let o=0;o<MAXP;o++){if(g.l[o]<0)continue;live++;g.l[o]+=dt;g.v[o*3+1]-=GR*dt;const x=g.p[o*3]+=g.v[o*3]*dt,y=g.p[o*3+1]+=g.v[o*3+1]*dt,z=g.p[o*3+2]+=g.v[o*3+2]*dt;let f=null,Q=null;for(const q of this.P)if(q){f=this.at(q,x,z);if(f!=null){Q=q;break}}f??=this.w.heightAt(x,z);if(y<f){if(Q&&g.k[o])this.drop(Q,x,z,g.k[o]);g.l[o]=-1;g.p[o*3+1]=-999}else if(g.l[o]>4){g.l[o]=-1;g.p[o*3+1]=-999}}this.pts.geometry.attributes.position.needsUpdate=true;if(!live)this.pts.visible=false}
    for(const q of this.P)if(q&&q.hot>0){q.hot-=dt;const m=this.relax(q);if(m>.002)q.hot=Math.max(q.hot,.3);this.skin(q)}}
}
const NB=[[1,0],[-1,0],[N,0],[-N,0],[N+1,1],[N-1,1],[-N+1,1],[-N-1,1]];
