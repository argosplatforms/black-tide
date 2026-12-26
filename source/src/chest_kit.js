// What the treasure chests are made of: a small workshop for bevelled boards, bent straps, ropes, rivets and coins, and the one material they all share.
// One draw per part: every piece carries its own material number, seed, size and place in the board, so the shader can lay grain along the plank and wear on its edges.
import * as THREE from 'three';
const{sin,cos,abs,max,min,hypot,PI,round}=Math;
export const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export const rnd=s=>()=>(s=(s*16807)%2147483647)/2147483647;
/** material numbers in the shader */
export const WOOD=0,IRON=1,TRIM=2,VELVET=3,LEATHER=4,ROPE=5,GEM=6,GLOW=7,FLESH=8,BONE=9,STONE=10,LACQUER=11,SKY=12,CHAR=13,BURLAP=14,PAINT=15,SEABED=16;
/** which export material each number belongs to */
export const GROUP=['Wood','Metal','Trim','Interior','Wood','Wood','Trim','Trim','Trim','Trim','Wood','Wood','Wood','Wood','Interior','Wood','Trim'];
/** a surface. w weather 0..1 (salt, rust, verdigris, moss), g glow, d drawing on it, v how much pieces differ */
export const mt=(id,c,o={})=>({id,c,w:.35,g:0,d:0,v:.10,...o});
const RGB={};const rgb=c=>RGB[c]??=(()=>{const k=new THREE.Color(c);return[Math.sqrt(k.r)*255,Math.sqrt(k.g)*255,Math.sqrt(k.b)*255]})();
const cr3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nr=a=>{const l=hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
/** smooth curve through points, n steps */
export const curve=(p,n)=>{const o=[],k=p.length-1,at=i=>p[max(0,min(k,i))];for(let j=0;j<=n;j++){const u=j/n*k,i=min(k-1,u|0),t=u-i,a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),q=[];for(let x=0;x<3;x++)q.push(.5*(2*b[x]+(c[x]-a[x])*t+(2*a[x]-5*b[x]+4*c[x]-d[x])*t*t+(3*b[x]-a[x]-3*c[x]+d[x])*t*t*t));o.push(q)}return o};
/** frames along points. up: one vector, or one per point (the outside of a strap) */
export const frames=(P,up,closed)=>{const n=P.length,F=[];let l=0,U=null;for(let i=0;i<n;i++){const a=closed?P[(i-1+n-1)%(n-1)]:P[max(0,i-1)],b=closed?P[(i+1)%(n-1)]:P[min(n-1,i+1)],t=nr([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);if(i)l+=hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],P[i][2]-P[i-1][2]);
  let u=up?(Array.isArray(up[0])?up[i]:up):U||(abs(t[1])<.8?[0,1,0]:[1,0,0]);const d=dt(u,t);u=nr([u[0]-t[0]*d,u[1]-t[1]*d,u[2]-t[2]*d]);U=u;F.push({p:P[i],t,u,b:cr3(t,u),l})}return F};
export class Kit{
  constructor(seed=1,o={}){this.P=[];this.N=[];this.C=[];this.M=[];this.L=[];this.S=[];this.I=[];this.R=rnd(seed*7919+13);this.lid=o.lid?32:0;this.uv=o.uv?[]:null;this.ch=[];this.n=0;this.X=null;this.rep=null;this.z=1}
  /** pieces made in f are turned and moved together. p place, r euler, s size */
  at(p,r,s,f){const m=new THREE.Matrix4().compose(V(...(p||[0,0,0])),new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r||[0,0,0]))),Array.isArray(s)?V(...s):V(s||1,s||1,s||1)),o=this.X,z=this.z;this.X=o?o.clone().multiply(m):m;{const e=this.X.elements;this.z=max(hypot(e[0],e[1],e[2]),hypot(e[4],e[5],e[6]),hypot(e[8],e[9],e[10]))}f(this);this.X=o;this.z=z;return this}
  begin(m,b=0,S=null){const c=rgb(m.c),v=1+(this.R()-.5)*2*m.v,k=Math.sqrt(v);this.c=[min(255,c[0]*k),min(255,c[1]*k),min(255,c[2]*k),m.w*255];this.m=[m.id+this.lid,round(this.R()*255),round(m.g*255),m.d];this.s=S?[S[0]*this.z,S[1]*this.z,S[2]*this.z,b*this.z]:[0,0,0,0];this.v0=this.n;this.i0=this.I.length;this.mid=m.id;this.mc=m.c}
  vert(x,y,z,a,b,c,l0,l1,l2,u=0,v=0){if(this.X){const e=this.X.elements,X=e[0]*x+e[4]*y+e[8]*z+e[12],Y=e[1]*x+e[5]*y+e[9]*z+e[13],Z=e[2]*x+e[6]*y+e[10]*z+e[14],A=e[0]*a+e[4]*b+e[8]*c,B=e[1]*a+e[5]*b+e[9]*c,D=e[2]*a+e[6]*b+e[10]*c;x=X;y=Y;z=Z;a=A;b=B;c=D}
    const l=hypot(a,b,c)||1;this.P.push(x,y,z);this.N.push(a/l,b/l,c/l);this.C.push(this.c[0],this.c[1],this.c[2],this.c[3]);this.M.push(this.m[0],this.m[1],this.m[2],this.m[3]);this.L.push(l0*this.z,l1*this.z,l2*this.z);this.S.push(this.s[0],this.s[1],this.s[2],this.s[3]);if(this.uv)this.uv.push(u*this.z,v*this.z);return this.n++}
  tri(a,b,c){this.I.push(a,b,c)}
  /** one flat piece of cloth on the texture sheet */
  chart(){{/* every face looks the way its corners look, whatever turned or mirrored it */const I=this.I,P=this.P,N=this.N;for(let i=this.i0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2],u=P[c]-P[a],v=P[c+1]-P[a+1],w=P[c+2]-P[a+2];if((y*w-z*v)*(N[a]+N[b]+N[c])+(z*u-x*w)*(N[a+1]+N[b+1]+N[c+1])+(x*v-y*u)*(N[a+2]+N[b+2]+N[c+2])<0){const q=I[i+1];I[i+1]=I[i+2];I[i+2]=q}}}
    if(this.uv)this.ch.push({v0:this.v0,v1:this.n,i0:this.i0,i1:this.I.length,m:this.mid,rep:this.rep&&this.rep+':'+this.mc});this.v0=this.n;this.i0=this.I.length}
  /** bevelled board or strap along frames. hy half thickness (towards u), hz half width, b bevel. o.k(i) size at i */
  loft(F,hy,hz,b,m,o={}){const n=F.length,len=F[n-1].l,y=hy,z=hz,sc=o.k||(()=>1);this.begin(m,b,[len/2,hy,hz]);
    const Q=[[y,z-b,1,0],[y,-(z-b),1,0],[y-b,-z,0,-1],[-(y-b),-z,0,-1],[-y,-(z-b),-1,0],[-y,z-b,-1,0],[-(y-b),z,0,1],[y-b,z,0,1],[y,z-b,1,0]],per=[0];for(let i=1;i<9;i++)per.push(per[i-1]+hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]));
    const ring=(f,k,off,sh,cn)=>{const v=this.n;for(let j=0;j<9;j++){const q=Q[j],U=(sh?Math.sign(q[0])*max(0,min(abs(q[0]),y-b)):q[0])*k,B=(sh?Math.sign(q[1])*max(0,min(abs(q[1]),z-b)):q[1])*k,N=cn?[f.t[0]*cn,f.t[1]*cn,f.t[2]*cn]:[f.u[0]*q[2]+f.b[0]*q[3],f.u[1]*q[2]+f.b[1]*q[3],f.u[2]*q[2]+f.b[2]*q[3]];
        this.vert(f.p[0]+f.t[0]*off+f.u[0]*U+f.b[0]*B,f.p[1]+f.t[1]*off+f.u[1]*U+f.b[1]*B,f.p[2]+f.t[2]*off+f.u[2]*U+f.b[2]*B,N[0],N[1],N[2],f.l+off-len/2,U,B,f.l+(cn?cn*b*.5:0),per[j])}return v};
    const R=[[ring(F[0],sc(0),0,1,-1),1]];for(let i=0;i<n;i++)R.push([ring(F[i],sc(i),i==0?b:i==n-1?-b:0,0,0),0]);R.push([ring(F[n-1],sc(n-1),0,1,1),1]);
    for(let i=1;i<R.length;i++){const e=R[i-1][1]||R[i][1];for(let j=0;j<8;j++){const a=R[i-1][0]+j,c=R[i][0]+j;if(e&&j%2){if(R[i-1][1])this.tri(a,c+1,c);else this.tri(a,a+1,c)}else{this.tri(a,c+1,c);this.tri(a,a+1,c+1)}}}
    this.chart();
    for(const e of[0,1]){const f=F[e?n-1:0],k=sc(e?n-1:0),s=e?1:-1,v=this.n;for(const[a,c]of[[1,1],[1,-1],[-1,-1],[-1,1]]){const U=a*(y-b)*k,B=c*(z-b)*k;this.vert(f.p[0]+f.u[0]*U+f.b[0]*B,f.p[1]+f.u[1]*U+f.b[1]*B,f.p[2]+f.u[2]*U+f.b[2]*B,f.t[0]*s,f.t[1]*s,f.t[2]*s,s*len/2,U,B,B,U)}if(e){this.tri(v,v+2,v+1);this.tri(v,v+3,v+2)}else{this.tri(v,v+1,v+2);this.tri(v,v+2,v+3)}this.chart()}
    return this}
  /** bevelled box w,h,d; the grain runs along its longest side unless g says 'x' 'y' 'z'. o: b bevel, r turn, bow outward bend, seg, u thickness side */
  box(w,h,d,m,p,o={}){const g=o.g||(w>=h&&w>=d?'x':h>=d?'y':'z'),b=min(o.b??.008,min(w,h,d)*.45),n=o.seg||(o.bow?2:1),L=g=='x'?w:g=='y'?h:d,t=g=='x'?[1,0,0]:g=='y'?[0,1,0]:[0,0,1],u=o.u||(g=='z'?[1,0,0]:[0,0,1]);
    const H=a=>abs(a[0])*w/2+abs(a[1])*h/2+abs(a[2])*d/2,bb=cr3(t,u),F=[];for(let i=0;i<=n;i++){const s=(i/n-.5)*L,q=(o.bow||0)*(1-(2*i/n-1)**2);F.push({p:[t[0]*s+u[0]*q,t[1]*s+u[1]*q,t[2]*s+u[2]*q],t,u,b:bb,l:s+L/2})}
    return this.at(p,o.r,1,()=>this.loft(F,H(u),H(bb),b,m))}
  /** round bar, rope or arm. r radius or r(t) */
  tube(P,r,m,seg=8,o={}){const cl=o.closed;if(cl)P=[...P,P[0]];const F=frames(P,o.up,cl),n=F.length,rr=typeof r=='function'?r:()=>r,len=F[n-1].l;this.begin(m);const R0=rr(.5);
    for(let i=0;i<n;i++){const f=F[i],t=i/(n-1),q=rr(t);for(let j=0;j<=seg;j++){const a=j/seg*2*PI,c=cos(a),s=sin(a),x=f.u[0]*c+f.b[0]*s,y=f.u[1]*c+f.b[1]*s,z=f.u[2]*c+f.b[2]*s;this.vert(f.p[0]+x*q,f.p[1]+y*q,f.p[2]+z*q,x,y,z,f.l,c*q,s*q,f.l,j/seg*2*PI*R0)}}
    const v=this.v0,k=seg+1;for(let i=1;i<n;i++)for(let j=0;j<seg;j++){const a=v+(i-1)*k+j,c=a+k;this.tri(a,c,c+1);this.tri(a,c+1,a+1)}this.chart();
    if(!cl&&o.caps!==0)for(const e of[0,1]){const f=F[e?n-1:0],q=rr(e);if(q<.003)continue;const s=e?1:-1,w=this.n;this.vert(f.p[0]+f.t[0]*q*.35*s,f.p[1]+f.t[1]*q*.35*s,f.p[2]+f.t[2]*q*.35*s,f.t[0]*s,f.t[1]*s,f.t[2]*s,e*len,0,0,0,0);for(let j=0;j<=seg;j++){const a=j/seg*2*PI,c=cos(a),g=sin(a);this.vert(f.p[0]+(f.u[0]*c+f.b[0]*g)*q,f.p[1]+(f.u[1]*c+f.b[1]*g)*q,f.p[2]+(f.u[2]*c+f.b[2]*g)*q,f.t[0]*s*.6+(f.u[0]*c+f.b[0]*g)*.7,f.t[1]*s*.6+(f.u[1]*c+f.b[1]*g)*.7,f.t[2]*s*.6+(f.u[2]*c+f.b[2]*g)*.7,e*len,c*q,g*q,c*q,g*q)}for(let j=1;j<=seg;j++)e?this.tri(w,w+j,w+j+1):this.tri(w,w+j+1,w+j);this.chart()}
    return this}
  ring(R,r,m,p,rot,su=18,sv=7,arc=2*PI,o={}){const P=[],cl=arc>6.28,n=su;for(let i=0;i<(cl?n:n+1);i++){const a=i/n*arc+(o.a0||0);P.push([cos(a)*R*(o.sx||1),sin(a)*R*(o.sy||1),0])}return this.at(p,rot,1,()=>this.tube(P,r,m,sv,{closed:cl,up:[0,0,1]}))}
  /** turned on a lathe round y. pts [[r,y]..] from the bottom outside up and in; a doubled point makes a hard edge */
  lathe(pts,m,p,r,seg=12,o={}){return this.at(p,r,o.s||1,()=>{this.begin(m);const n=pts.length;let L=0;const mr=max(...pts.map(z=>z[0])),NR=pts.map((q,i)=>{const a=pts[max(0,i-1)],b=pts[min(n-1,i+1)],same=i&&a[0]==q[0]&&a[1]==q[1],nx=i<n-1&&b[0]==q[0]&&b[1]==q[1],A=same?q:a,B=nx?q:b,x=B[1]-A[1],y=-(B[0]-A[0]),l=hypot(x,y)||1;return[x/l,y/l]});
    for(let i=0;i<n;i++){const q=pts[i];if(i)L+=hypot(q[0]-pts[i-1][0],q[1]-pts[i-1][1]);for(let j=0;j<=seg;j++){const a=j/seg*2*PI,c=cos(a),s=sin(a),k=o.f?o.f(a,i/(n-1)):1;this.vert(q[0]*c*k,q[1],q[0]*s*k,NR[i][0]*c,NR[i][1],NR[i][0]*s,q[0]*c*k,q[1],q[0]*s*k,j/seg*2*PI*mr,L)}}
    const v=this.v0,k=seg+1;for(let i=1;i<n;i++){if(pts[i][0]==pts[i-1][0]&&pts[i][1]==pts[i-1][1])continue;for(let j=0;j<seg;j++){const a=v+(i-1)*k+j,c=a+k;if(pts[i][0]>1e-5)this.tri(a,c,c+1);if(pts[i-1][0]>1e-5)this.tri(a,c+1,a+1)}}this.chart()})}
  /** ball or anything grown from one. f(p) moves the point of the unit ball */
  ball(r,m,p,o={}){const su=o.su||12,sv=o.sv||8;return this.at(p,o.r,o.s||1,()=>{this.begin(m);const v=this.n,k=su+1,R=typeof r=='number'?[r,r,r]:r,Q=[];for(let i=0;i<=sv;i++)for(let j=0;j<=su;j++){const t=i/sv*PI*(o.half?.5:1),a=j/su*2*PI,q=[sin(t)*cos(a),cos(t),sin(t)*sin(a)];if(o.f)o.f(q);Q.push([q[0]*R[0],q[1]*R[1],q[2]*R[2]])}
    const N=Q.map(()=>[0,0,0]);const add=(a,b,c)=>{const A=Q[a],B=Q[b],D=Q[c],n=cr3([B[0]-A[0],B[1]-A[1],B[2]-A[2]],[D[0]-A[0],D[1]-A[1],D[2]-A[2]]);for(const x of[a,b,c]){N[x][0]+=n[0];N[x][1]+=n[1];N[x][2]+=n[2]}},T=[];for(let i=1;i<=sv;i++)for(let j=0;j<su;j++){const a=(i-1)*k+j,c=a+k;if(i<sv||o.half)T.push([a,c+1,c]);if(i>1)T.push([a,a+1,c+1])}for(const t of T)add(...t);
    for(let i=0;i<=sv;i++){const a=N[i*k],b=N[i*k+su];for(let x=0;x<3;x++)a[x]=b[x]=a[x]+b[x];if(i==0||i==sv&&!o.half){const s=[0,0,0];for(let j=0;j<=su;j++)for(let x=0;x<3;x++)s[x]+=N[i*k+j][x];for(let j=0;j<=su;j++)N[i*k+j]=s}}
    {let o_=0;for(let i=0;i<Q.length;i++)o_+=dt(N[i],Q[i]);if(o_<0)for(const n of new Set(N))for(let x=0;x<3;x++)n[x]=-n[x]}const mr=max(...R);for(let i=0;i<Q.length;i++){const n=nr(N[i]),q=Q[i];this.vert(q[0],q[1],q[2],n[0],n[1],n[2],q[0],q[1],q[2],(i%k)/su*2*PI*mr,(i/k|0)/sv*PI*mr*(o.half?.5:1))}for(const t of T)this.tri(v+t[0],v+t[1],v+t[2]);this.chart()})}
  /** nail head: p place, n direction */
  rivet(p,n,r,m,o={}){const q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),V(...n).normalize()),e=new THREE.Euler().setFromQuaternion(q);this.rep='rivet'+m.id;this.lathe([[r,-.003],[r*.78,r*.50],[0,r*.72]],m,p,[e.x,e.y,e.z],o.seg||6);this.rep=null;return this}
  /** a cut plate: outline in x,y (any star shape round o.c), its back on z=0 and t thick */
  plate(O,t,m,p,r,o={}){return this.at(p,r,o.s||1,()=>{const n=O.length,b=min(o.b??.004,t*.8),cx=o.c||[0,0];let A=0;for(let i=0;i<n;i++){const a=O[i],c=O[(i+1)%n];A+=a[0]*c[1]-a[1]*c[0]}if(A<0)O=[...O].reverse();
    const N=O.map((q,i)=>{const a=O[(i-1+n)%n],c=O[(i+1)%n];return nr([c[1]-a[1],-(c[0]-a[0]),0])});this.begin(m);const v=this.n,dz=o.dome||0;
    this.vert(cx[0],cx[1],t+dz,0,0,1,cx[0],cx[1],t,cx[0],cx[1]);for(let i=0;i<=n;i++){const O_=O[i%n],w=N[i%n],q=[O_[0]-w[0]*b,O_[1]-w[1]*b],k=dz?.35:.12;this.vert(q[0],q[1],t,w[0]*k,w[1]*k,1,q[0],q[1],t,q[0],q[1])}for(let i=0;i<=n;i++){const q=O[i%n],w=N[i%n];this.vert(q[0],q[1],t-b,w[0],w[1],.35,q[0],q[1],t-b,q[0],q[1])}
    for(let i=0;i<n;i++){this.tri(v,v+1+i,v+2+i);const a=v+1+i,c=a+n+1;this.tri(a,c,c+1);this.tri(a,c+1,a+1)}this.chart();/* its edge */const e=this.n;let L=0;for(let i=0;i<=n;i++){const q=O[i%n],w=N[i%n];if(i)L+=hypot(q[0]-O[i-1][0],q[1]-O[i-1][1]);for(const z of[t-b,0])this.vert(q[0],q[1],z,w[0],w[1],z?.35:0,q[0],q[1],z,L,z)}for(let i=0;i<n;i++){const a=e+i*2;this.tri(a,a+1,a+3);this.tri(a,a+3,a+2)}this.chart()})}
  /** flat faces, each with its own normal. T [[a,b,c],..] */
  facets(T,m,p,r,s){return this.at(p,r,s,()=>{this.begin(m);for(const[a,b,c]of T){const n=nr(cr3([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[c[0]-a[0],c[1]-a[1],c[2]-a[2]])),u=nr([b[0]-a[0],b[1]-a[1],b[2]-a[2]]),w=cr3(n,u);for(const q of[a,b,c]){const d=[q[0]-a[0],q[1]-a[1],q[2]-a[2]];this.vert(q[0],q[1],q[2],n[0],n[1],n[2],q[0],q[1],q[2],dt(d,u),dt(d,w))}this.tri(this.n-3,this.n-2,this.n-1);this.chart()}})}
  /** a cut stone looking towards +z */
  gem(rx,ry,m,p,r,k=8){const T=[],a=i=>(i+.5)/k*2*PI,A=i=>[cos(a(i))*rx,sin(a(i))*ry,0],B=i=>[cos(a(i))*rx*.62,sin(a(i))*ry*.62,min(rx,ry)*.55];for(let i=0;i<k;i++){T.push([A(i),A(i+1),B(i+1)],[A(i),B(i+1),B(i)]);if(i>0&&i<k-1)T.push([B(0),B(i),B(i+1)])}return this.facets(T,m,p,r)}
  /** five sided crystal along y */
  shard(r,h,m,p,rot){const T=[],k=5,A=(i,q,y)=>[cos(-i/k*2*PI)*r*q,y,sin(-i/k*2*PI)*r*q];for(let i=0;i<k;i++)T.push([A(i,1,0),A(i+1,.86,h*.68),A(i,.86,h*.68)],[A(i,1,0),A(i+1,1,0),A(i+1,.86,h*.68)],[A(i,.86,h*.68),A(i+1,.86,h*.68),[0,h,0]]);return this.facets(T,m,p,rot)}
  coin(p,r,m,R=.026,t=.006){this.rep='coin'+m.id;this.lathe([[R,-t/2],[R*.97,t/2],[R*.97,t/2],[0,t/2]],m,p,r,8);this.rep=null;return this}
  /** a flat face p0..p3 looking along n; inside walls, linings */
  quad(a,b,c,d,n,m){this.begin(m);const l=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),h=hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2]);[[a,0,0],[b,l,0],[c,l,h],[d,0,h]].forEach(([p,u,v])=>this.vert(p[0],p[1],p[2],n[0],n[1],n[2],u,v,0,u,v));const v=this.n-4;this.tri(v,v+1,v+2);this.tri(v,v+2,v+3);this.chart();return this}
  /** a flat many sided face, c its middle */
  fan(O,c,n,m){this.begin(m);const v=this.n,u=nr([O[1][0]-O[0][0],O[1][1]-O[0][1],O[1][2]-O[0][2]]),w=cr3(n,u),A=p=>{const d=[p[0]-c[0],p[1]-c[1],p[2]-c[2]];this.vert(p[0],p[1],p[2],n[0],n[1],n[2],d[2],d[1],d[0],dt(d,u),dt(d,w))};A(c);O.forEach(A);A(O[0]);for(let i=1;i<=O.length;i++)this.tri(v,v+i,v+i+1);this.chart();return this}
  /** a free sheet of nu by nv steps, f(u,v) its place. side +1 or -1: which way it looks */
  sheet(nu,nv,f,m,side=1,o={}){this.begin(m);const v0=this.n,k=nu+1,Q=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)Q.push(f(i/nu,j/nv));const e=.5/nu,h=.5/nv;let L=0;const W=[0];for(let i=1;i<=nu;i++){const j=(nv>>1)*k,a=Q[j+i-1],b=Q[j+i];W.push(W[i-1]+hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]))}
    for(let j=0;j<=nv;j++){if(j){const a=Q[(j-1)*k+(nu>>1)],b=Q[j*k+(nu>>1)];L+=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])}for(let i=0;i<=nu;i++){const p=Q[j*k+i],jv=max(.02,min(.98,j/nv)),a=f(max(0,i/nu-e),jv),b=f(min(1,i/nu+e),jv),c=f(i/nu,max(0,j/nv-h)),d=f(i/nu,min(1,j/nv+h)),n=cr3([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[d[0]-c[0],d[1]-c[1],d[2]-c[2]]);this.vert(p[0],p[1],p[2],n[0]*side,n[1]*side,n[2]*side,W[i],L,0,W[i],L)}}
    for(let j=1;j<=nv;j++)for(let i=0;i<nu;i++){const a=v0+(j-1)*k+i,c=a+k;this.tri(a,c,c+1);this.tri(a,c+1,a+1)}this.chart();return this}
  /** any function of place, on everything so far */
  bend(f){const P=this.P;for(let i=0;i<P.length;i+=3){const q=f(P[i],P[i+1],P[i+2]);P[i]=q[0];P[i+1]=q[1];P[i+2]=q[2]}return this}
  geo(floor){if(floor)for(let i=1;i<this.P.length;i+=3)if(this.P[i]<0)this.P[i]=0;const g=new THREE.BufferGeometry(),A=(n,a,s,u)=>g.setAttribute(n,new THREE.BufferAttribute(a,s,u));A('position',new Float32Array(this.P),3);A('normal',new Float32Array(this.N),3);A('aC',new Uint8Array(this.C),4,true);A('aM',new Uint8Array(this.M),4,false);A('aL',new Float32Array(this.L),3);A('aS',new Float32Array(this.S),4);g.setIndex(new THREE.BufferAttribute(this.n>65535?new Uint32Array(this.I):new Uint16Array(this.I),1));g.computeBoundingSphere();g.computeBoundingBox();
    if(this.uv)g.userData={uv:this.uv,ch:this.ch};return g}
}
/* ---------------------------------------------------------------- the material */
export const T={value:0};
export const PARS=`
float ch1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float cn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(ch1(i),ch1(i+vec3(1,0,0)),f.x),mix(ch1(i+vec3(0,1,0)),ch1(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch1(i+vec3(0,0,1)),ch1(i+vec3(1,0,1)),f.x),mix(ch1(i+vec3(0,1,1)),ch1(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec2 ch2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
vec2 cvo(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)),r=g+ch2(n+g)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(sqrt(a),sqrt(b)-sqrt(a));}
float cseg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
/* a row of cut signs: p in cells */
float crune(vec2 p,float s){vec2 c=floor(p),f=fract(p)-.5;f.y*=1.35;float d=9.;for(int i=0;i<4;i++){vec2 a=ch2(c*3.1+float(i)*7.7+s),b=ch2(c*5.3+float(i)*3.1+s+2.);a=(floor(a*vec2(2.99,3.99))/vec2(2.,3.)-.5)*vec2(.52,.92);b=(floor(b*vec2(2.99,3.99))/vec2(2.,3.)-.5)*vec2(.52,.92);if(dot(a-b,a-b)<.02)b.y+=.4;d=min(d,cseg(f,a,b));}return d;}
/* skull over crossed bones, p in units of its height */
float cskull(vec2 p){float x=abs(p.x);float h=length(vec2(p.x*.92,p.y-.16))-.30;h=min(h,max(x-.17,abs(p.y+.17)-.12));h=max(h,-(length(vec2(x-.125,p.y-.11))-.085));h=max(h,-(length(vec2(x*1.3,p.y+.055))-.045));h=max(h,-max(abs(fract(p.x*13.+.5)-.5)-.16,p.y+.17));
 vec2 q=vec2(x,p.y);float b=min(cseg(q,vec2(-.0,-.24),vec2(.52,-.50))-.045,cseg(q,vec2(0.,-.24),vec2(.50,.02))-.045);b=min(b,length(q-vec2(.55,-.47))-.07);b=min(b,length(q-vec2(.50,-.56))-.07);b=min(b,length(q-vec2(.54,.0))-.07);b=min(b,length(q-vec2(.49,.08))-.07);b=max(b,-(length(vec2(p.x*.92,p.y-.13))-.36));b=max(b,-max(x-.21,abs(p.y+.17)-.17));return min(h,b);}
float canchor(vec2 p){float x=abs(p.x),d=abs(length(p-vec2(0.,.40))-.085)-.03;d=min(d,max(x-.038,abs(p.y+.04)-.36));d=min(d,max(x-.20,abs(p.y-.24)-.032));float a=length(p-vec2(0.,-.06));d=min(d,max(abs(a-.36)-.042,p.y+.17));d=min(d,cseg(vec2(x,p.y),vec2(.31,-.24),vec2(.40,-.08))-.045);return min(d,cseg(vec2(x,p.y),vec2(.31,-.24),vec2(.20,-.13))-.04);}
float cfb(vec3 p){return cn(p)*.55+cn(p*2.1+3.)*.28+cn(p*4.3+7.)*.17;}
vec3 csky(vec3 P,vec3 v,float t){vec3 c=vec3(.012,.010,.040);float a=cfb(P*4.+v*.9+vec3(0.,t*.05,0.)),b=cfb(P*5.5+v*1.6+vec3(t*.04,4.,0.));c+=vec3(.34,.07,.62)*pow(a,2.6)*2.1+vec3(.03,.40,.55)*pow(b,3.)*2.2+vec3(.95,.38,.22)*pow(max(0.,a*b*1.9-.32),2.)*3.;
 for(int i=0;i<3;i++){float s=18.+float(i)*15.;vec3 p=P*s+v*(2.+float(i)*4.)+float(i)*9.1,q=floor(p),f=fract(p)-.5;float r=ch1(q);vec3 o=(vec3(ch1(q+1.7),ch1(q+3.1),ch1(q+5.3))-.5)*.7;float d=length(f-o),k=step(.80,r)*(1.-smoothstep(.0,.20,d))*(.55+.45*sin(t*(1.+r*3.)+r*40.));c+=mix(vec3(.75,.86,1.),vec3(1.,.82,.55),ch1(q+9.))*k*(2.2-float(i)*.35);}return c;}
float sst(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
/* L place in the piece (x along it), S its half size and bevel, O place in the chest, vw towards the eye, nd facing, fo size of a pixel in metres */
void chest(vec3 L,vec4 S,vec3 O,vec3 N,vec4 C,vec4 M,vec3 vw,float nd,float fo,float uT,float uG,out vec3 al,out float ro,out float me,out vec3 em,out float H,out float ao){
 float id=floor(M.x+.5);bool top=id>31.5;if(top)id-=32.;float s=M.y*.247,g=M.z/255.,dc=floor(M.w+.5),w=C.a;vec3 c=C.rgb*C.rgb;float fine=1.-sst(.0022,.0075,fo),mid=1.-sst(.006,.022,fo);
 al=c;ro=.7;me=0.;em=vec3(0.);H=0.;ao=1.;
 vec3 q=S.xyz-abs(L);float b=max(S.w,.0005),e=S.x>0.?max(min(q.x,q.y),min(max(q.x,q.y),q.z)):1.,ed=(e-b*.5)/b;
 float n1=cn(O*9.+s),n2=cn(O*31.+s*2.),low=top?1.:O.y;
 if(id<.5||id>14.5&&id<15.5){ // wood, bare or painted
  float wv=cn(vec3(L.x*4.5,L.yz*8.)+s);vec3 p=vec3(L.x*2.4+s*3.,L.yz*40.+wv*3.4+s*5.);float gr=cn(p),fi=cn(p*vec3(3.2,4.3,4.3)),cr=sst(.60,.80,cn(p*vec3(.8,1.7,1.7)+7.))*mid;
  vec2 kp=vec2(L.x-(fract(s*3.7)-.5)*S.x*1.5,(S.y>S.z?L.y:L.z)-(fract(s*7.3)-.5)*max(S.y,S.z)*.9);float kn=fract(s*5.9)>.45&&S.x>.12?length(kp*vec2(.55,1.)):9.,kr=1.-sst(.004,.030,kn);
  gr=mix(gr,cn(p*vec3(1.8,2.3,2.3)+3.),.42*mid);gr=mix(gr,.5+.5*sin(min(kn,.2)*520.),kr*.65);vec3 bare=id<1.?c:vec3(.26,.165,.09);
  vec3 wd=bare*(.50+.86*gr)*mix(1.,.80+.42*fi,fine);wd=mix(wd,wd*vec3(1.16,.96,.78),n1*.6);wd*=1.-.62*cr;wd*=1.-.5*(1.-sst(.004,.013,kn));
  float qs=min(q.x,S.y>S.z?q.y:q.z),gv=S.x>0.?sst(0.,b*1.05,qs):1.;
  float wr=S.x>0.?(1.-sst(.35,1.9,ed+(n2-.5)*2.6))*.75:0.;vec3 raw=bare*1.35+vec3(.085,.065,.042);wd=mix(wd,raw*(.7+.5*gr),wr);
  al=wd;ro=.80-.10*gr;H=.0011*gr*mid+.0005*fi*fine-.0016*cr;
  if(id>1.){float pm=sst(.40,.47,cn(vec3(L.x*7.,L.yz*30.)+s)*.50+gr*.22+n1*.28+(ed<3.?.05*(ed-3.):0.)+.20-.10*w);vec3 pc=c*(.80+.28*gr);al=mix(wd,pc,pm);ro=mix(ro,.52,pm);H+=.0007*pm;}
  if(dc>.5&&dc<1.5&&N.y+N.z>.8){vec2 u=vec2(O.x+.105,(O.y-O.z)*.707+.200)/.275;float d=cskull(u),wp=sst(.34,.52,cn(vec3(O.x*26.,O.y*9.,0.))*.6+gr*.4+.12);al=mix(al,vec3(.70,.66,.56)*(.72+.4*gr),(1.-sst(-.006,.012,d))*wp*.90);}
  if(dc>1.5&&dc<2.5&&N.z>.4){vec2 u=vec2(abs(O.x)-.205,O.y-.165)/.215;float d=canchor(u);al=mix(al,vec3(.80,.77,.68)*(.75+.35*gr),(1.-sst(-.006,.014,d))*sst(.30,.46,gr*.5+n2*.5+.10)*.92);}
  if(dc>3.5&&dc<4.5&&abs(N.y)<.6&&!top){vec2 u=vec2((abs(N.z)>.5?O.x:O.z)/.066,(O.y-.106)/.074);float d=u.y>0.&&u.y<4.?crune(u,3.):9.;float k=1.-sst(.055,.115,d);al*=1.-.75*k;H-=.0035*k;em+=vec3(.10,1.,.52)*(1.-sst(.025,.085,d))*g*uG*3.0;em+=vec3(.03,.42,.22)*exp(-max(d,0.)*9.)*g*uG*.35;}
  if(!top){float y=low/.115+(n1-.5)*1.5+(n2-.5)*.7,sa=w*(1.-sst(.75,1.45,y))*sst(.12,.62,y),da=w*(1.-sst(.15,.75,y));al=mix(al,mix(al*1.5+.02,vec3(.50,.47,.40)*(.62+.6*gr),.40),sa*.80);ro=mix(ro,.93,sa);al*=1.-.55*da;ro=mix(ro,.30,da);}
  ao=mix(.30,1.,gv);
 }else if(id<1.5){ // wrought iron
  vec2 u=(abs(L.x)>S.x-.001&&S.x>0.?L.yz:L.xz+L.yy*.7);vec2 v=cvo(u*40.+s*9.);float dn=v.x*v.x;H=.0016*dn*mid;float wr=S.x>0.?1.-sst(.3,1.7,ed+(n2-.5)*1.2):.35*n2;al=c*(.92+.72*n2)*(.82+.4*dn);al=mix(al,c*2.3+vec3(.16,.155,.15),wr*.62);ro=mix(.50,.30,wr)+.12*n1;me=.85;
  float ru=sst(.50,.74,cn(O*13.+s)*.62+cn(O*52.)*.38+(w-.5)*.42+(low<.09?.09:0.));al=mix(al,mix(vec3(.17,.062,.022),vec3(.36,.15,.052),cn(O*95.)),ru*.90);me=mix(me,.18,ru);ro=mix(ro,.86,ru);H-=.0006*ru*cn(O*160.)*fine;
  ao=S.x>0.?mix(.55,1.,sst(-.4,.2,ed)):1.;
 }else if(id<2.5){ // brass, bronze, gold
  vec2 u=(abs(L.x)>S.x-.001&&S.x>0.?L.yz:L.xz+L.yy*.7);vec2 v=cvo(u*46.+s*7.);float dn=v.x*v.x;H=.0010*dn*mid;float wr=S.x>0.?1.-sst(.3,1.8,ed+(n2-.5)):.45*n2+.2;float li=S.x>0.&&min(S.y,S.z)<.02&&max(S.y,S.z)>.012?(1.-sst(.0004,.0016,abs(e-b-.0035)))*(1.-sst(.0010,.0032,fo)):0.;H-=.0016*li;
  al=c*(.72+.38*n2)*(.88+.25*dn);al*=1.-.55*li;float ta=sst(.45,.75,cn(O*17.+s*4.)*.7+n1*.3+w*.10)*(1.-wr*.7)*min(1.,.25+w*3.);al=mix(al,al*vec3(.42,.36,.30),ta*.85);ro=.27+.10*n2+.24*ta;me=.92;al=mix(al,min(c*1.35+.05,vec3(1.)),wr*.55);ro=mix(ro,.22,wr*.7);
  float ve=sst(.52,.70,cn(O*15.+s*2.)*.6+cn(O*49.)*.4+(w-.52)*.75);al=mix(al,mix(vec3(.030,.115,.090),vec3(.125,.310,.235),cn(O*70.)),ve*.92);me=mix(me,.18,ve);ro=mix(ro,.80,ve);
  if(dc>3.5&&dc<4.5){vec2 z=vec2(L.x/.045,L.z/.045+.5);float d=crune(z,s),k=1.-sst(.05,.12,d);al*=1.-.6*k;H-=.002*k;em+=vec3(.10,1.,.52)*(1.-sst(.03,.09,d))*g*uG*2.6;}
 }else if(id<3.5){ // velvet
  float f=pow(1.-nd,2.5);al=c*(.42+.40*n1+.22*n2)+c*f*1.5;ro=.95;H=.0012*n1;
 }else if(id<4.5){ // leather
  vec2 v=cvo((L.xz+L.yy)*190.);float pb=v.y*fine;al=c*(.62+.5*n2)*(.88+.25*pb);H=.0004*pb;float st=S.x>0.?(1.-sst(.0008,.0016,abs(e-b-.004)))*step(.35,fract(L.x*62.)):0.;al=mix(al,vec3(.62,.50,.32),st*.85*mid);H+=.0009*st;al=mix(al,c*1.9+.03,S.x>0.?(1.-sst(.4,1.6,ed+(n2-.5)*1.4))*.45:0.);ro=.56-.12*n1;
 }else if(id<5.5){ // laid rope
  float r=length(L.yz),a=atan(L.z,L.y),k=.115/max(r,.004),st=abs(sin(a*1.5+L.x*k*3.4+s)),fb=cn(vec3(a*7.+L.x*k*20.,L.x*240.,s));al=c*(.36+.78*sqrt(st))*mix(1.,.72+.5*fb,fine);al=mix(al,al*vec3(.55,.62,.50),w*.6*n1);H=r*.30*sqrt(st)*mid+.0005*fb*fine;ro=.92;
 }else if(id<6.5){ // cut stones
  float f=pow(1.-nd,2.);al=c*.55;ro=.06;me=.05;em=c*(.10+.55*f+.35*pow(cn(O*60.+vw*6.),3.))+c*g*(.9+.35*sin(uT*2.1+s*6.));
 }else if(id<7.5){al=vec3(0.);ro=1.;em=c*(1.+3.*g)*(.82+.18*sin(uT*2.6+s*9.))*(dc>.5?uG:1.);
 }else if(id<8.5){ // wet and alive
  float sp=sst(.55,.72,cn(O*42.+s));al=c*(.55+.75*n2)*(1.-.35*sp);al+=c*.35*pow(1.-nd,3.);ro=.24+.22*n2;H=.0018*n2+.0007*cn(O*120.)*fine;
 }else if(id<9.5){ // bone, shell, barnacle
  float cv=cn(O*26.+s),k=(1.-sst(0.,.035,cvo(O.xy*24.+O.zz*17.+s).y))*.7;al=c*(.62+.5*cv);al*=1.-k*vec3(.35,.45,.55);al=mix(al,vec3(.20,.13,.07),(1.-sst(.30,.62,cv+n2*.4))*.55);ro=.55+.2*n2;H=.0012*cv-.0008*k+.0005*cn(O*140.)*fine;
 }else if(id<10.5){ // cut stone
  float a=cfb(O*12.+s*3.),sp=cn(O*150.);vec2 v=cvo((abs(N.y)>.6?O.xz:abs(N.x)>.6?O.zy:O.xy)*9.+s);float ck=(1.-sst(0.,.075,v.y))*sst(.40,.52,n1);al=c*(.55+.75*a)*mix(1.,.80+.4*sp,fine);al*=1.-.55*ck;float wr=S.x>0.?1.-sst(.2,2.2,ed+(n2-.5)*2.4):0.;al=mix(al,c*1.35+.03,wr*.55);ro=.90;H=.005*a*mid-.0014*ck*mid+.0007*sp*fine-.003*wr*n2;
  float ms=w*sst(.40,.66,cn(O*11.+4.)*.65+n2*.35+max(0.,N.y)*.22+(low<.05?.12:0.)-.10);al=mix(al,mix(vec3(.055,.085,.025),vec3(.15,.20,.055),cn(O*90.)),ms*.85);H+=.002*ms*n2;
  if(dc>4.5&&dc<5.5&&!top&&N.y<.6){float x=abs(N.z)>.5?O.x:O.z,t=x/.074;vec2 u=vec2(fract(t)-.5,(O.y-.205)/.074);float r=length(u),an=atan(u.y,u.x)/6.2832,sw=abs(fract(r*4.6-an)-.5),d=max(.18-sw,r-.43);d=min(d,abs(abs(u.y)-.62)-.055);float k=1.-sst(-.03,.02,d);H-=.006*k;al=mix(al,vec3(.045,.15,.115),k*.75);}
  ao=S.x>0.?mix(.45,1.,sst(-.5,.9,ed)):1.;
 }else if(id<11.5){ // lacquer
  float v=cvo(vec2(L.x*15.,(L.y+L.z)*46.)+s).y,ck=(1.-sst(0.,.055,v))*mid*step(.40,n1)*(1.-g);al=c*(.82+.30*n1);al*=1.-.35*ck;ro=.17+.09*n2;H=-.0004*ck;float wr=S.x>0.?1.-sst(.45,1.35,ed+(n2-.5)*2.4):0.;
  if(dc>2.5&&dc<3.5&&!top&&abs(N.y)<.5){float x=abs(N.z)>.5?O.x:O.z;vec2 u=vec2(x/.062,(O.y-.055)/.021);float d=9.;for(int i=0;i<2;i++){float rw=floor(u.y)-float(i),cx=fract(u.x+mod(rw,2.)*.5)-.5,r=length(vec2(cx*2.,(u.y-rw)*.68));if(r<1.02&&d>8.)d=min(abs(r-.95),min(abs(r-.66),abs(r-.37)));}float lim=.115+.030*sin(x*21.+1.)+.012*sin(x*47.);float k=(1.-sst(.05,.10,d))*step(O.y,lim)*step(.05,O.y);k=max(k,1.-sst(.0018,.0035,abs(O.y-lim)));k*=sst(.22,.36,n2+.12);al=mix(al,vec3(.95,.62,.20),k);me=.85*k;ro=mix(ro,.30,k);H+=.0008*k;}
  al=mix(al,vec3(.20,.11,.055)*(.7+.6*n2),wr*.8);ro=mix(ro,.7,wr);ao=S.x>0.?mix(.40,1.,sst(0.,b,min(q.x,S.y>S.z?q.y:q.z))):1.;
  if(!top){float sa=w*(1.-sst(.4,1.2,low/.08+(n1-.5)*1.4));al=mix(al,vec3(.42,.38,.32),sa*.45);ro=mix(ro,.8,sa);}
 }else if(id<12.5){al=vec3(.004);ro=.12;em=csky(O,vw,uT);float f=pow(1.-nd,3.);em+=vec3(.42,.30,1.1)*f*1.3;
 }else if(id<13.5){ // burned through, not yet cold
  float cw=S.y>S.z?L.y:L.z,cu=S.y>S.z?L.z:L.y;vec2 v=cvo(vec2(L.x*19.,cw*30.+cu*30.)+s*3.);float ck=1.-sst(0.,.16,v.y),gr=cn(vec3(L.x*6.,L.yz*60.)+s);al=mix(vec3(.022,.019,.018),vec3(.075,.068,.064),gr*(1.-ck));float as=1.-sst(.2,1.8,ed+(n2-.5)*2.);al=mix(al,vec3(.27,.25,.235),as*.62);H=-.004*ck*mid+.001*gr;ro=.78-.25*(1.-min(v.x,1.));float ht=g*sst(.40,.72,cn(O*7.+vec3(0.,-uT*.10,0.)))*(.72+.28*sin(uT*1.9+O.x*9.));em=mix(vec3(1.,.10,.01),vec3(1.,.34,.05),ht)*ck*ck*ck*ht*2.1;ao=S.x>0.?mix(.35,1.,sst(0.,b,min(q.x,S.y>S.z?q.y:q.z))):1.;
 }else if(id<14.5){ // sackcloth
  float a=sin(L.x*620.),d=sin((S.y>S.z?L.y:L.z)*620.);if(S.x<=0.){a=sin(O.x*620.+O.y*300.);d=sin(O.z*620.+O.y*300.);}float k=.5+.25*(a+d)*fine;al=c*(.55+.55*k)*(.70+.6*n1);H=.0008*k*fine+.003*n1;ro=.96;
 }else{ // sand, weed and grit grown fast
  float a=cfb(O*30.+s);al=c*(.5+.9*a);H=.004*a;ro=.75;}
 al=clamp(al,0.,1.);ao*=top?1.:mix(.62,1.,sst(-.01,.10,O.y));
}
vec3 cbump(vec3 P,vec3 N,float H,float fd){vec3 sx=dFdx(P),sy=dFdy(P),r1=cross(sy,N),r2=cross(N,sx);float d=dot(sx,r1)*fd;vec3 g=sign(d)*(dFdx(H)*r1+dFdy(H)*r2);return normalize(abs(d)*N-g);}
`;
export const VP=`attribute vec4 aC,aM,aS;attribute vec3 aL;flat varying vec4 kM,kS;varying vec4 kC;varying vec3 kL,kO,kN,kW;`;
export const FP=`flat varying vec4 kM,kS;varying vec4 kC;varying vec3 kL,kO,kN,kW;uniform float uT,uG;`;
let M=null;
/** the shared material, in five steps of glow: 0 full, 4 dead */
export function mats(){if(M)return M;M=[];for(let i=0;i<5;i++){const m=new THREE.MeshStandardMaterial({roughness:.7,metalness:.5});m.name='M_Chest';const G={value:[1,.62,.32,.12,0][i]};
  m.onBeforeCompile=s=>{s.uniforms.uT=T;s.uniforms.uG=G;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+VP).replace('#include <begin_vertex>','#include <begin_vertex>\nkM=aM;kS=aS;kC=aC;kL=aL;kO=position;kN=normal;kW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+FP+PARS).replace('#include <color_fragment>',`vec3 kv=normalize(cameraPosition-kW),kE;float kR,kX,kH,kA;{vec3 fw=fwidth(kO);chest(kL,kS,kO,normalize(kN),kC,kM,kv,clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),max(fw.x,max(fw.y,fw.z)),uT,uG,diffuseColor.rgb,kR,kX,kE,kH,kA);}diffuseColor.rgb*=mix(1.,kA,.75);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=kR;').replace('#include <metalnessmap_fragment>','float metalnessFactor=kX;').replace('#include <normal_fragment_maps>','normal=cbump(-vViewPosition,normal,kH,faceDirection);').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=kE;').replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=kA;reflectedLight.indirectSpecular*=kA;')};
  m.customProgramCacheKey=()=>'btChest';M.push(m)}return M}
