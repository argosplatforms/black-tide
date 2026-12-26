// Tiny mesh kernel for tailoring: meshes are {p:[[x,y,z]],s:[[bone,w,...]],n:[[..]],uv?:[[u,v]],f:[a,b,c,...]}
import { noise2, fbm, smooth, lerp, clamp } from './util.js';
export const V={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],mad:(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(a[0],a[1],a[2]),
  nrm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},mix:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};
export function mixS(a,b,t){const o=[];const put=(b_,w)=>{if(w<=0)return;for(let i=0;i<o.length;i+=2)if(o[i]===b_){o[i+1]+=w;return}o.push(b_,w)};
  for(let i=0;i<a.length;i+=2)put(a[i],a[i+1]*(1-t));for(let i=0;i<b.length;i+=2)put(b[i],b[i+1]*t);return o}
export const wt=(s,set)=>{let w=0;for(let i=0;i<s.length;i+=2)if(set.has(s[i]))w+=s[i+1];return w};
export function normals(M){const n=M.p.map(()=>[0,0,0]),f=M.f,p=M.p;for(let i=0;i<f.length;i+=3){const a=p[f[i]],b=p[f[i+1]],c=p[f[i+2]];const k=V.cross(V.sub(b,a),V.sub(c,a));for(let j=0;j<3;j++){const q=n[f[i+j]];q[0]+=k[0];q[1]+=k[1];q[2]+=k[2]}}
  M.n=n.map(V.nrm);return M}
export function sub(M,pred){const m=new Map(),R={p:[],s:[],n:[],f:[]};if(M.uv)R.uv=[];const id=i=>{let k=m.get(i);if(k===undefined){k=R.p.length;m.set(i,k);R.p.push(M.p[i].slice());R.s.push(M.s[i]);R.n.push(M.n[i]);if(M.uv)R.uv.push(M.uv[i])}return k};
  for(let i=0;i<M.f.length;i+=3){const a=M.f[i],b=M.f[i+1],c=M.f[i+2];if(pred(a,b,c))R.f.push(id(a),id(b),id(c))}return R}
export function tess(M,al=.6){const R={p:M.p.map(q=>q.slice()),s:M.s.slice(),n:M.n.slice(),f:[]},e=new Map();
  const mid=(a,b)=>{const k=a<b?a*65536+b:b*65536+a;let i=e.get(k);if(i!==undefined)return i;const A=M.p[a],B=M.p[b],m=V.mix(A,B,.5);const pa=V.dot(V.sub(m,A),M.n[a]),pb=V.dot(V.sub(m,B),M.n[b]);
    const q=[0,1,2].map(j=>m[j]-al*.5*(pa*M.n[a][j]+pb*M.n[b][j]));i=R.p.length;R.p.push(q);R.s.push(mixS(M.s[a],M.s[b],.5));R.n.push(V.nrm(V.add(M.n[a],M.n[b])));e.set(k,i);return i};
  for(let i=0;i<M.f.length;i+=3){const[a,b,c]=[M.f[i],M.f[i+1],M.f[i+2]],d=mid(a,b),g=mid(b,c),h=mid(c,a);R.f.push(a,d,h,d,b,g,h,g,c,d,g,h)}return normals(R)}
/** keep fn>0, cutting triangles exactly on the zero contour */
export function clip(M,fn){const d=M.p.map((q,i)=>{const v=fn(q,M.s[i],M.n[i]);return Math.abs(v)<1e-5?1e-5:v}),R={p:[],s:[],n:[],f:[]},m=new Map(),e=new Map();if(M.uv)R.uv=[];
  const id=i=>{let k=m.get(i);if(k===undefined){k=R.p.length;m.set(i,k);R.p.push(M.p[i].slice());R.s.push(M.s[i]);R.n.push(M.n[i]);if(M.uv)R.uv.push(M.uv[i])}return k};
  const cut=(a,b)=>{const k=a<b?a*65536+b:b*65536+a;let i=e.get(k);if(i!==undefined)return i;const t=d[a]/(d[a]-d[b]);i=R.p.length;R.p.push(V.mix(M.p[a],M.p[b],t));R.s.push(mixS(M.s[a],M.s[b],t));R.n.push(V.nrm(V.mix(M.n[a],M.n[b],t)));if(M.uv)R.uv.push([lerp(M.uv[a][0],M.uv[b][0],t),lerp(M.uv[a][1],M.uv[b][1],t)]);e.set(k,i);return i};
  for(let i=0;i<M.f.length;i+=3){const t=[M.f[i],M.f[i+1],M.f[i+2]],o=[];for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3];if(d[a]>0)o.push(id(a));if((d[a]>0)!==(d[b]>0))o.push(cut(a,b))}
    if(o.length>2)R.f.push(o[0],o[1],o[2]);if(o.length>3)R.f.push(o[0],o[2],o[3])}return R}
const nbrs=M=>{const N=M.p.map(()=>new Set());for(let i=0;i<M.f.length;i+=3){const a=M.f[i],b=M.f[i+1],c=M.f[i+2];N[a].add(b).add(c);N[b].add(a).add(c);N[c].add(a).add(b)}return N};
export function relax(M,it=2,k=.5,lock=null){const N=nbrs(M);for(let q=0;q<it;q++){M.p=M.p.map((p,i)=>{if(!N[i].size||(lock&&lock(p,M.s[i])))return p;const c=[0,0,0];for(const j of N[i]){c[0]+=M.p[j][0];c[1]+=M.p[j][1];c[2]+=M.p[j][2]}return V.mix(p,V.mul(c,1/N[i].size),k)})}return normals(M)}
export function off(M,fn){M.p=M.p.map((p,i)=>V.mad(p,M.n[i],typeof fn==='number'?fn:fn(p,M.s[i],M.n[i])));return normals(M)}
export function borders(M){const E=new Map();for(let i=0;i<M.f.length;i+=3)for(let j=0;j<3;j++){const a=M.f[i+j],b=M.f[i+(j+1)%3];E.set(a*65536+b,1)}
  const nx=new Map();for(const k of E.keys()){const a=Math.floor(k/65536),b=k%65536;if(!E.has(b*65536+a))nx.set(a,b)}
  const outs=[],has=new Set(nx.values());const walk=s=>{const l=[s];let c=s;while(nx.has(c)){const n=nx.get(c);nx.delete(c);l.push(n);c=n;if(c===s)break}outs.push(l)};
  for(const s of [...nx.keys()])if(nx.has(s)&&!has.has(s))walk(s);for(const s of [...nx.keys()])if(nx.has(s))walk(s);return outs}
/** turned-under hem: gives cloth edges visible thickness */
export function hem(M,d=.01){const B=borders(M),m=new Map();const id=i=>{let k=m.get(i);if(k===undefined){k=M.p.length;m.set(i,k);M.p.push(V.mad(M.p[i],M.n[i],-d));M.s.push(M.s[i]);M.n.push(M.n[i]);if(M.uv)M.uv.push(M.uv[i]);if(M.c)M.c.push(M.c[i]);if(M.x)M.x.push(M.x[i])}return k};
  for(const l of B)for(let i=0;i<l.length-1;i++){const a=l[i],b=l[i+1],A=id(a),C=id(b);M.f.push(b,a,A,b,A,C)}return M}
/** (nu+1)x(nv+1) grid; fn(u,v)->{p,s,uv?}. close welds u */
export function loft(nu,nv,fn,{close=false,flip=false}={}){const M={p:[],s:[],n:[],uv:[],f:[],q:[]};
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const o=fn(i/nu,j/nv,i,j);M.p.push(o.p);M.s.push(o.s);M.uv.push(o.uv||[i/nu,j/nv])}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;if(flip)M.f.push(a,b,c,b,d,c);else M.f.push(a,c,b,b,c,d);M.q.push(i,j,i,j)}
  normals(M);if(close)for(let j=0;j<=nv;j++){const a=j*(nu+1),b=a+nu;const n=V.nrm(V.add(M.n[a],M.n[b]));M.n[a]=n;M.n[b]=n}return M}
/** tube / ribbon along path of {p,s,n}. rw across surface, rh along surface normal. r may be fn(t) */
export function tube(path,rw,rh=rw,k=6,{closed=false,cap=true,us=1}={}){const n=path.length,M={p:[],s:[],n:[],uv:[],f:[]};let L=0;
  for(let i=0;i<n;i++){const a=path[closed?(i-1+n)%n:Math.max(0,i-1)].p,b=path[closed?(i+1)%n:Math.min(n-1,i+1)].p,t=V.nrm(V.sub(b,a));let N=path[i].n||[0,1,.001];N=V.nrm(V.sub(N,V.mul(t,V.dot(N,t))));const B=V.cross(t,N);if(i)L+=V.len(V.sub(path[i].p,path[i-1].p));
    const w=typeof rw==='function'?rw(i/(n-1)):rw,h=typeof rh==='function'?rh(i/(n-1)):rh;
    for(let j=0;j<=k;j++){const a=j/k*Math.PI*2;const c=Math.cos(a),s=Math.sin(a);M.p.push(V.mad(V.mad(path[i].p,B,c*w),N,s*h));M.n.push(V.nrm(V.mad(V.mul(B,c*h),N,s*w)));M.s.push(path[i].s);M.uv.push([j/k*(w+h)*3*us,L])}}
  const m=closed?n:n-1;for(let i=0;i<m;i++)for(let j=0;j<k;j++){const a=i*(k+1)+j,b=a+1,c=((i+1)%n)*(k+1)+j,d=c+1;M.f.push(a,b,c,b,d,c)}
  if(cap&&!closed)for(const i of[0,n-1]){const c=M.p.length;const o=i*(k+1);const t=V.nrm(V.sub(path[i].p,path[i?i-1:1].p));M.p.push(path[i].p);M.n.push(t);M.s.push(path[i].s);M.uv.push([0,0]);for(let j=0;j<k;j++)i?M.f.push(o+j,o+j+1,c):M.f.push(o+j+1,o+j,c)}return M}
/** flat woven braid: 5 columns, slightly domed; uv.x 0..1 across, uv.y metres*3 along */
export function ribbon(path,w,h=.0015,closed=false){const n=path.length,M={p:[],s:[],n:[],uv:[],f:[]},X=[[-1,-.4],[-.82,1],[0,1.25],[.82,1],[1,-.4]];let L=0;const m=closed?n+1:n;
  for(let q=0;q<m;q++){const i=q%n,a=path[closed?(i-1+n)%n:Math.max(0,i-1)].p,b=path[closed?(i+1)%n:Math.min(n-1,i+1)].p,t=V.nrm(V.sub(b,a));let N=V.nrm(path[i].n);N=V.nrm(V.sub(N,V.mul(t,V.dot(N,t))));const B=V.cross(t,N);if(q)L+=V.len(V.sub(path[i].p,path[(i-1+n)%n].p));
    for(const[x,y]of X){M.p.push(V.mad(V.mad(path[i].p,B,x*w),N,y*h));M.n.push(V.nrm(V.mad(N,B,x*.35)));M.s.push(path[i].s);M.uv.push([x*.5+.5,L*3])}}
  for(let i=0;i<m-1;i++)for(let j=0;j<4;j++){const a=i*5+j,b=a+1,c=a+5,d=c+1;M.f.push(a,b,c,b,d,c)}return M}
/** catmull-rom resample of control points [[x,y,z],...] */
export function curve(P,n){const o=[],m=P.length-1;for(let i=0;i<=n;i++){const t=i/n*m,k=Math.min(m-1,Math.floor(t)),f=t-k,a=P[Math.max(0,k-1)],b=P[k],c=P[k+1],d=P[Math.min(m,k+2)];
  o.push([0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*f+(2*a[j]-5*b[j]+4*c[j]-d[j])*f*f+(3*b[j]-a[j]-3*c[j]+d[j])*f*f*f)))}return o}
/** from a THREE geometry, rigid to skin s, xf(p)->p */
export function prim(g,s,m){if(m)g.applyMatrix4(m);const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,M={p:[],s:[],n:[],uv:[],f:[]};for(let i=0;i<P.count;i++){M.p.push([P.getX(i),P.getY(i),P.getZ(i)]);M.n.push([N.getX(i),N.getY(i),N.getZ(i)]);M.uv.push([U.getX(i)*.1,U.getY(i)*.1]);M.s.push(s)}
  if(g.index)for(let i=0;i<g.index.count;i++)M.f.push(g.index.getX(i));else for(let i=0;i<P.count;i++)M.f.push(i);return M}
/** outermost distance of mesh from vertical axis (cx,cz) at height y towards angle th (0=+z, +90deg=+x) */
export class Radial{constructor(M){this.t=[];for(let i=0;i<M.f.length;i+=3){const a=M.p[M.f[i]],b=M.p[M.f[i+1]],c=M.p[M.f[i+2]];this.t.push([a,b,c,Math.min(a[1],b[1],c[1]),Math.max(a[1],b[1],c[1])])}this.c=new Map()}
  segs(y){const k=Math.round(y*500);let r=this.c.get(k);if(r)return r;r=[];y=k/500+1e-5;for(const[a,b,c,lo,hi]of this.t){if(lo>y||hi<y)continue;const q=[];for(const[p,o]of[[a,b],[b,c],[c,a]])if((p[1]>y)!==(o[1]>y)){const t=(y-p[1])/(o[1]-p[1]);q.push(p[0]+(o[0]-p[0])*t,p[2]+(o[2]-p[2])*t)}if(q.length===4)r.push(q)}this.c.set(k,r);return r}
  r(y,th,cx=0,cz=.045){const dx=Math.sin(th),dz=Math.cos(th);let m=0;for(const q of this.segs(y)){const ax=q[0]-cx,az=q[1]-cz,ex=q[2]-q[0],ez=q[3]-q[1];const D=dx*ez-dz*ex;if(Math.abs(D)<1e-9)continue;const t=(ax*ez-az*ex)/D,u=(ax*dz-az*dx)/D;if(u>=-.001&&u<=1.001&&t>m)m=t}return m}
  /** convex-ish cloth radius: averaged support so bands bridge hollows */
  rs(y,th,cx=0,cz=.045,w=.18){let m=0;for(let i=-2;i<=2;i++)m=Math.max(m,this.r(y,th+i*w,cx,cz)*Math.cos(i*w));return(m+this.r(y,th,cx,cz))/2}}
export const folds=(x,y,a=1)=>a*(Math.abs(fbm(x,y,3)-.5)*2-.35);
/** output buffer */
export class Out{constructor(){this.P=[];this.N=[];this.C=[];this.U=[];this.J=[];this.W=[];this.M=[];this.X=[];this.I=[]}
  /** slot: number|fn(faceIndex,centroid), lay detail layer, sh shade/tint fn(p,n)->number|[r,g,b], ro roughness, me metal, sc uv tiles per metre */
  emit(M,{slot=0,lay=0,sh=null,ro=.8,me=0,sc=3,box=false,wr=null,we=0,pa=0,gl=0}={}){const mp=new Map(),uvs=box?null:M.uv;for(let i=0;i<M.f.length;i+=3){const t=[M.f[i],M.f[i+1],M.f[i+2]];let ax=0;const c=[0,1,2].map(j=>(M.p[t[0]][j]+M.p[t[1]][j]+M.p[t[2]][j])/3);
      if(!uvs){const n=[0,1,2].map(j=>Math.abs(M.n[t[0]][j]+M.n[t[1]][j]+M.n[t[2]][j]));ax=n[1]>n[0]*1.3&&n[1]>n[2]*1.3?1:n[0]>n[2]?0:2}
      const sl=typeof slot==='function'?slot(i/3,c):slot;let o=sl;if(typeof sl==='number')o={slot:sl,lay,ro,me};
      for(const v of t){const k=(v*4+ax)*128+o.slot;let id=mp.get(k);if(id===undefined){id=this.P.length/3;mp.set(k,id);const p=M.p[v],n=M.n[v];this.P.push(...p);this.N.push(...n);let s=typeof sh==='function'?sh(p,n):sh??1;if(typeof s==='number')s=[s,s,s];if(o.tint)s=s.map((x,j)=>x*o.tint[j]);if(M.c&&M.c[v])s=s.map((x,j)=>x*M.c[v][j]);this.C.push(...s);
        if(uvs)this.U.push(uvs[v][0]*sc,uvs[v][1]*sc);else this.U.push((ax===0?p[2]:p[0])*sc,(ax===1?p[2]:p[1])*sc);
        const w=[];for(let q=0;q<M.s[v].length;q+=2)w.push([M.s[v][q+1],M.s[v][q]]);w.sort((a,b)=>b[0]-a[0]);let W=0;for(let q=0;q<4;q++)W+=w[q]?w[q][0]:0;for(let q=0;q<4;q++){this.J.push(w[q]?w[q][1]:0);this.W.push(w[q]?w[q][0]/W:0)}
        this.M.push(o.lay??lay,o.slot,o.ro??ro,o.me??me);if(M.x&&M.x[v])this.X.push(...M.x[v]);else{const la=o.lay??lay;this.X.push(typeof wr==='function'?wr(p,n):wr??(la===1||la===2||la===7?.6:la===3?.30:0),typeof we==='function'?we(p,n):we,typeof pa==='function'?pa(p,n):pa,gl)}}this.I.push(id)}}return this}}
