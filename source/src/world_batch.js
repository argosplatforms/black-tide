// Static batching for the whole world: one shared layered material, cells that cull on their own, and parts sorted by how big they look (agent WORLD)
import * as THREE from 'three';
const HEX=new Map(),_c=new THREE.Color(),_v=new THREE.Vector3(),_n=new THREE.Matrix3();
const col=c=>{if(c===undefined)return null;if(c&&c.isColor)return[c.r,c.g,c.b];let q=HEX.get(c);if(!q){_c.set(c);HEX.set(c,q=[_c.r,_c.g,_c.b])}return q};
/** key -> layer of the shared outdoor / indoor material */
export const LAY={plaster:0,timber:1,planks:2,stone:3,tile:4,thatch:5,cloth:6,metal:7,rope:8,gold:9,lamp:10,glass:11,brick:12,coral:13,ashlar:14,slate:15,copper:16,cut:17,wreckp:2};
export const INL={iplanks:2,itimber:1,iplaster:12,iprop:13,ishine:14,ipale:15,ipolish:16,itile:17,ilamp:18,ibrick:19,icoral:20,iashlar:21,icut:22};
/* thin things seen from both sides get a second skin, so the material itself can drop back faces */
const DUP={cloth:1,thatch:1,wreckp:1};
export const matOf=k=>LAY[k]!==undefined?'uber':INL[k]!==undefined?'iuber':k;
const cyls=new Map();
const boxOf=g=>{let b=g._bb;if(!b){g.computeBoundingBox();const q=g.boundingBox;b=g._bb=[(q.min.x+q.max.x)/2,(q.min.y+q.max.y)/2,(q.min.z+q.max.z)/2,q.max.x-q.min.x,q.max.y-q.min.y,q.max.z-q.min.z]}return b};
/** drop-in for util's Builder: keeps recipes and writes the final arrays once */
export class Batch{
  constructor(){this.b={};this.n=0}
  add(key,geo,o={}){const m=o.m||new THREE.Matrix4().compose(new THREE.Vector3(...(o.p||[0,0,0])),new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r||[0,0,0]))),typeof o.s==='object'?new THREE.Vector3(...o.s):new THREE.Vector3().setScalar(o.s??1));
    (this.b[key]??=[]).push({k:key,g:geo,m,c:col(o.c),L:o.L|0,su:o.su||1,sv:o.sv||1});this.n++;return this}
  rod(key,a,b,r=.02,o={}){const ax=a[0],ay=a[1],az=a[2];let dx=b[0]-ax,dy=b[1]-ay,dz=b[2]-az;const L=Math.hypot(dx,dy,dz)||1e-5;dx/=L;dy/=L;dz/=L;const q=((o.r2??r)/(r||1e-4)).toFixed(2),seg=o.seg??5,id=q+'|'+seg+(o.cap?'c':'');let g=cyls.get(id);if(!g)cyls.set(id,g=new THREE.CylinderGeometry(+q,1,1,seg,1,!o.cap));
    /* any two axes across the rod will do; keep them steady so neighbouring rods match */let ux,uy,uz;if(Math.abs(dy)<.999){const l=Math.hypot(dx,dz);ux=dz/l;uy=0;uz=-dx/l}else{ux=1;uy=0;uz=0;const d=dx;ux-=d*dx;uy-=d*dy;uz-=d*dz;const l=Math.hypot(ux,uy,uz);ux/=l;uy/=l;uz/=l}const wx=uy*dz-uz*dy,wy=uz*dx-ux*dz,wz=ux*dy-uy*dx;
    const m=new THREE.Matrix4().set(ux*r,dx*L,wx*r,ax+dx*L/2,uy*r,dy*L,wy*r,ay+dy*L/2,uz*r,dz*L,wz*r,az+dz*L/2,0,0,0,1);(this.b[key]??=[]).push({k:key,g,m,c:col(o.c),L:o.L|0,su:o.ur??1,sv:L*(o.uv??1)});this.n++;return this}
  /** everything as one mesh per material (small groups, things that come and go) */
  build(M,{cast=true,receive=true}={}){const G=new THREE.Group(),S={};for(const k in this.b)(S[matOf(k)]??=[]).push(...this.b[k]);for(const k in S){if(!M[k])console.warn('Batch: no material',k);const m=meshOf(S[k].filter(r=>r.L!=2),k,M);m.castShadow=cast;m.receiveShadow=receive;G.add(m)}return G}
}
/* these take their pattern from where they are, or have none */
const NOUV=new Set(['rock','crag','glow']),QC=v=>Math.min(65535,Math.max(0,v*16384+.5));
/** s: how big it looks (root of its two longest sides), and where its middle is */
export function sizeOf(r,out){const b=boxOf(r.g),e=r.m.elements,x=b[3]*Math.hypot(e[0],e[1],e[2]),y=b[4]*Math.hypot(e[4],e[5],e[6]),z=b[5]*Math.hypot(e[8],e[9],e[10]);const lo=Math.min(x,y,z);out[0]=e[0]*b[0]+e[4]*b[1]+e[8]*b[2]+e[12];out[1]=e[1]*b[0]+e[5]*b[1]+e[9]*b[2]+e[13];out[2]=e[2]*b[0]+e[6]*b[1]+e[10]*b[2]+e[14];out[3]=Math.sqrt(lo==x?y*z:lo==y?x*z:x*y);return out}
/* loose triangles share their corners again (kept on the source, so each shape is welded once). Spores and drops are round, whatever their facets say */
const weld=(g,key)=>{const a=g.attributes,n=a.position.count;if(g.index||n<36)return g;const id=NOUV.has(key)?'_wn':'_w';if(g[id])return g[id];const P=a.position.array,N=a.normal.array,U=NOUV.has(key)?null:a.uv?.array,C=a.color?.array,cs=a.color?.itemSize||3,M=new Map(),I=new Uint32Array(n),p=[],q=[],u=[],c=[],soft=key=='glow'&&n==60;let m=0;for(let i=0;i<n;i++){const k=Math.round(P[i*3]*4096)+','+Math.round(P[i*3+1]*4096)+','+Math.round(P[i*3+2]*4096)+(soft?'':','+Math.round(N[i*3]*200)+','+Math.round(N[i*3+1]*200)+','+Math.round(N[i*3+2]*200))+(U?','+Math.round(U[i*2]*2048)+','+Math.round(U[i*2+1]*2048):'');let j=M.get(k);if(j===undefined){M.set(k,j=m++);p.push(P[i*3],P[i*3+1],P[i*3+2]);if(soft)q.push(P[i*3],P[i*3+1],P[i*3+2]);else q.push(N[i*3],N[i*3+1],N[i*3+2]);if(U)u.push(U[i*2],U[i*2+1]);if(C)for(let e=0;e<cs;e++)c.push(C[i*cs+e])}I[i]=j}
  const w=new THREE.BufferGeometry();w.setAttribute('position',new THREE.Float32BufferAttribute(p,3));w.setAttribute('normal',new THREE.Float32BufferAttribute(q,3));if(U)w.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));if(C)w.setAttribute('color',new THREE.Float32BufferAttribute(c,cs));w.setIndex(new THREE.BufferAttribute(I,1));return g[id]=w};
/** final geometry of a list of recipes. The two shared materials use packed attributes: colour (square root) + layer in aC, 16 bit normals */
export function geoOf(R,mat,cuts){const U=mat=='uber'||mat=='iuber',T=mat=='uber'?LAY:INL;let nv=0,ni=0;for(const r of R){if(!r.g.attributes.normal)r.g.computeVertexNormals();const g=r.g=weld(r.g,r.k);const n=g.attributes.position.count,i=g.index?g.index.count:n,d=U&&DUP[r.k]?2:1;nv+=n*d;ni+=i*d}
  const P=new Float32Array(nv*3),N=new Int16Array(nv*4),UV=NOUV.has(mat)?null:new Float32Array(nv*2),C=U?new Uint8Array(nv*4):cuts?new Uint16Array(nv*4).fill(16384):new Float32Array(nv*4).fill(1),I=nv>65535?new Uint32Array(ni):new Uint16Array(ni);let v=0,q=0,x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9,ci=0,rn=0;const B=[],pk=cuts?QC:v=>v;
  for(const r of R){if(cuts&&rn===cuts[ci]){B.push([q,x0,y0,z0,x1,y1,z1]);x0=y0=z0=1e9;x1=y1=z1=-1e9;ci++}rn++;const g=r.g,a=g.attributes,p=a.position.array,no=a.normal.array,uv=a.uv?.array,vc=!r.c&&a.color?a.color.array:null,cs=a.color?.itemSize||3,n=a.position.count,e=r.m.elements,ix=g.index?.array;_n.getNormalMatrix(r.m);const f=_n.elements,L=U?T[r.k]:0,c=r.c,cr=c?Math.sqrt(Math.min(1,c[0]))*255:255,cg=c?Math.sqrt(Math.min(1,c[1]))*255:255,cb=c?Math.sqrt(Math.min(1,c[2]))*255:255,h0=c&&!U?pk(c[0]):0,h1=c&&!U?pk(c[1]):0,h2=c&&!U?pk(c[2]):0;
    const ds=U&&DUP[r.k]?2:1;for(let d=0;d<ds;d++){const sg=d?-1:1,v0=v;for(let i=0;i<n;i++,v++){const X=p[i*3],Y=p[i*3+1],Z=p[i*3+2],x=e[0]*X+e[4]*Y+e[8]*Z+e[12],y=e[1]*X+e[5]*Y+e[9]*Z+e[13],z=e[2]*X+e[6]*Y+e[10]*Z+e[14];P[v*3]=x;P[v*3+1]=y;P[v*3+2]=z;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;
        const nx=no[i*3],ny=no[i*3+1],nz=no[i*3+2];let a0=f[0]*nx+f[3]*ny+f[6]*nz,a1=f[1]*nx+f[4]*ny+f[7]*nz,a2=f[2]*nx+f[5]*ny+f[8]*nz;const l=sg/(Math.sqrt(a0*a0+a1*a1+a2*a2)||1);
        N[v*4]=a0*l*32767;N[v*4+1]=a1*l*32767;N[v*4+2]=a2*l*32767;if(U){if(vc){C[v*4]=Math.sqrt(Math.min(1,Math.max(0,vc[i*cs])))*255;C[v*4+1]=Math.sqrt(Math.min(1,Math.max(0,vc[i*cs+1])))*255;C[v*4+2]=Math.sqrt(Math.min(1,Math.max(0,vc[i*cs+2])))*255}else{C[v*4]=cr+.5;C[v*4+1]=cg+.5;C[v*4+2]=cb+.5}C[v*4+3]=L}
        else if(vc){C[v*4]=pk(vc[i*cs]);C[v*4+1]=pk(vc[i*cs+1]);C[v*4+2]=pk(vc[i*cs+2])}else if(c){C[v*4]=h0;C[v*4+1]=h1;C[v*4+2]=h2}
        if(uv&&UV){UV[v*2]=uv[i*2]*r.su;UV[v*2+1]=uv[i*2+1]*r.sv}}
      const m=ix?ix.length:n;if(d)for(let i=0;i<m;i+=3){I[q++]=v0+(ix?ix[i]:i);I[q++]=v0+(ix?ix[i+2]:i+2);I[q++]=v0+(ix?ix[i+1]:i+1)}else for(let i=0;i<m;i++)I[q++]=v0+(ix?ix[i]:i)}}
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(N,4,true));if(UV)G.setAttribute('uv',new THREE.BufferAttribute(UV,2));G.setAttribute(U?'aC':'color',U?new THREE.BufferAttribute(C,4):new THREE.BufferAttribute(C,4,!!cuts));G.setIndex(new THREE.BufferAttribute(I,1));G.index.bytes=I.BYTES_PER_ELEMENT;if(cuts){B.push([q,x0,y0,z0,x1,y1,z1]);G.userData.cuts=B;return G}
  G.boundingBox=new THREE.Box3(new THREE.Vector3(x0,y0,z0),new THREE.Vector3(x1,y1,z1));G.boundingSphere=new THREE.Sphere(new THREE.Vector3((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),Math.hypot(x1-x0,y1-y0,z1-z0)/2);return G}
export function meshOf(R,k,M){const m=new THREE.Mesh(geoOf(R,k),M[k]);m.name=k;m.matrixAutoUpdate=false;return m}
const NOCAST=new Set(['beam','net','sign','sign2','map','pool','ray','fall','glow','isign','csign','hsign','bsign']),LATE=new Set(['ray','pool','fall']);
/* tiers: [largest looked-at size, how far it is drawn, casts]. At these distances the largest of each tier is about three pixels tall on a full HD screen */
const TIER=[[.15,46,0],[.40,118,1],[1.25,330,1],[1e9,1500,1]],ITIER=[[.26,15,0],[1e9,0,0]],LODN=105;
/** where parts wait until the whole world is known; then one mesh per cell, material and tier */
export class Statics{
  constructor(M,root){this.M=M;this.P=new Map();this.list=[];this.g=new THREE.Group();this.g.name='statics';root.add(this.g);/* nothing in here ever moves */this.g.updateMatrixWorld=()=>{};this.cells=[]}
  /** regions: [{x,z,r,cell}] ; cell 0 = the whole region is one cell */
  regions(L){this.L=L;this.memo=new Map()}
  key(x,z){const a=Math.floor(x/4),b=Math.floor(z/4),h=a*4096+b;let k=this.memo.get(h);if(k!==undefined)return k;let bi=0,bd=1e9;const L=this.L;for(let i=0;i<L.length;i++){const d=Math.hypot(x-L[i].x,z-L[i].z)-L[i].r;if(d<bd){bd=d;bi=i}}const q=L[bi];k=q.cell?bi+':'+Math.floor((x-q.x)/q.cell+.5)+':'+Math.floor((z-q.z)/q.cell+.5):''+bi;this.memo.set(h,k);return k}
  put(b,far,cast=true,rooms=null){const o=[0,0,0,0];for(const key in b.b){const mat=matOf(key),U=mat=='uber';for(const r of b.b[key]){sizeOf(r,o);let t,cell,D,ca=cast;if(rooms){let bd=1e9,bi=0;for(let i=0;i<rooms.length;i++){const d=(rooms[i][0]-o[0])**2+(rooms[i][1]-o[2])**2;if(d<bd){bd=d;bi=i}}cell='room'+rooms.id+bi;t=o[3]<ITIER[0][0]?0:1;D=t?far:Math.min(far,ITIER[0][1]);ca=0}
        else{cell=this.key(o[0],o[2]);if(U||mat=='rock'){t=o[3]<TIER[0][0]?0:o[3]<TIER[1][0]?1:o[3]<TIER[2][0]?2:3;if(t==3&&far<=300)t=2;if(mat=='rock'&&t<2)t=1;if(r.L==1)t=4;else if(r.L==2)t=5;else if(t<3)t=Math.min(t,2);D=t==4?LODN:t>2?(far<=720?720:1500):TIER[t][1];ca=ca&&(t==4||t<4&&TIER[t][2])}else{t=6;D=Math.min(far,mat=='rock'||mat=='crag'||mat=='beam'?1500:mat=='fall'||mat=='pool'||mat=='flag'?600:260);ca=ca&&!NOCAST.has(mat)}}
        const id=cell+'|'+mat+'|'+t+(ca?'c':'')+(t>2||rooms?D:'');let q=this.P.get(id);if(!q)this.P.set(id,q={cell,mat,t,D,ca,R:[],in:!!rooms});q.R.push(r)}}}
  finish(){const by={};for(const q of this.P.values())(by[q.mat]??=[]).push(q);this.multi={};
    for(const mat in by){const L=by[mat],R=[],cuts=[];for(const q of L){for(const r of q.R)R.push(r);cuts.push(R.length)}cuts.pop();if(!this.M[mat])console.warn('Statics: no material',mat);const g=geoOf(R,mat,cuts.length?cuts:[-1]),C=g.userData.cuts;let i0=0;const parts=L.map((q,i)=>{const[e,x0,y0,z0,x1,y1,z1]=C[i],p={cell:q.cell+q.mat,t:q.t,D:q.D,ca:!!q.ca,s:i0,n:e-i0,x0,y0,z0,x1,y1,z1,x:(x0+x1)/2,y:(y0+y1)/2,z:(z0+z1)/2,r:Math.hypot(x1-x0,y1-y0,z1-z0)/2,on:false};i0=e;q.R=null;return p});
      for(const f of parts)if(f.t==5)f.near=parts.find(q=>q.t==4&&q.cell==f.cell);const m=this.multi[mat]=new Multi(g,this.M[mat],parts);m.name='all '+mat;if(LATE.has(mat))m.renderOrder=2;this.g.add(m)}
    this.P.clear();cyls.clear();THREE.Object3D.prototype.updateMatrixWorld.call(this.g,true)}
  /** show what is near enough; a part that is on stays on a little longer, so nothing blinks at the border */
  see(x,y,z){for(const k in this.multi){const m=this.multi[k];let any=false;const K=this.k||1;for(const q of m.parts){if(q.near)continue;const d=far3(q,x,y,z),D=q.t<3?q.D*K:q.D;q.on=d<(q.on?D*1.07:D);q.sh=q.ca&&(q.t!=1||d<26);if(q.on)any=true}for(const q of m.parts)if(q.near){q.on=!q.near.on;q.sh=q.ca;if(q.on)any=true}m.visible=any}}
}
export const far3=(q,x,y,z)=>{const dx=x<q.x0?q.x0-x:x>q.x1?x-q.x1:0,dy=y<q.y0?q.y0-y:y>q.y1?y-q.y1:0,dz=z<q.z0?q.z0-z:z>q.z1?z-q.z1:0;return Math.sqrt(dx*dx+dy*dy+dz*dz)};
const IDT=(()=>{const t=new THREE.DataTexture(new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),4,1,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;return t})(),ZERO=(()=>{const t=new THREE.DataTexture(new Uint32Array(64*64),64,64,THREE.RedIntegerFormat,THREE.UnsignedIntType);t.needsUpdate=true;return t})();
const _m=new THREE.Matrix4();
/** one geometry, many parts, one draw call: every part is tested against the view (and again against the light) and the survivors go out in a single multi draw.
 *  part {s,n: index range, x,y,z,r: sphere, on, ca: casts} . Uses three's batched path with one shared identity matrix */
export class Multi extends THREE.Mesh{
  constructor(geo,mat,parts){super(geo,mat);this.isBatchedMesh=true;this.parts=parts;this._matricesTexture=IDT;this._indirectTexture=ZERO;this._colorsTexture=null;this._multiDrawStarts=new Int32Array(parts.length);this._multiDrawCounts=new Int32Array(parts.length);this._multiDrawCount=0;this.frustumCulled=false;this.matrixAutoUpdate=false;this.receiveShadow=true;this.castShadow=parts.some(p=>p.ca);geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e5);this.P=new Float32Array(24)}
  raycast(){}
  cull(camera,sh){const e=_m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements,P=this.P;let k=0;for(let a=0;a<3;a++)for(let s=-1;s<2;s+=2){const x=e[3]+s*e[a],y=e[7]+s*e[4+a],z=e[11]+s*e[8+a],w=e[15]+s*e[12+a],l=1/Math.hypot(x,y,z);P[k++]=x*l;P[k++]=y*l;P[k++]=z*l;P[k++]=w*l}
    const S=this._multiDrawStarts,C=this._multiDrawCounts;let n=0,pe=-1;for(const q of this.parts){if(!q.on||sh&&!q.sh)continue;let ok=true;for(let i=0;i<24;i+=4){const a=P[i],b=P[i+1],c=P[i+2];if(a*q.x+b*q.y+c*q.z+P[i+3]<-.5*((a<0?-a:a)*(q.x1-q.x0)+(b<0?-b:b)*(q.y1-q.y0)+(c<0?-c:c)*(q.z1-q.z0))-.05){ok=false;break}}if(!ok)continue;/* neighbours in the buffer join up */if(q.s===pe)C[n-1]+=q.n;else{S[n]=q.s*this.geometry.index.bytes;C[n++]=q.n}pe=q.s+q.n}this._multiDrawCount=n}
  onBeforeRender(r,s,camera){this.cull(camera,false)}
  onBeforeShadow(r,o,c,shadowCamera){this.cull(shadowCamera,true)}
}
