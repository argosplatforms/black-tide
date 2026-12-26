// The forge: heavy plates with real bevels, saw ridges, flared collars, torn cloth, horns, trophies and light for the wardrobe.
// forge(K) hangs these on a kit (human_wear_kit.js); the raw shapes come from detail.js, which knows nothing about bodies.
import { smooth, lerp, clamp, sat, noise2 } from './util.js';
import { V, mixS, normals, tube, ribbon, curve } from './human_mesh.js';
import * as D from './detail.js';
const PI=Math.PI,TAU=PI*2,D2=PI/180,{sin,cos,max,min,abs,pow,atan2,hypot}=Math;
/** broken edge: n cuts over s -1..1, returns 0..1 (1 = deepest). Sharp on grids whose columns fall on the cuts */
export const jag=(n,seed=1,even=0)=>{const R=D.dice(seed),T=[...Array(n+1).keys()].map(()=>even+(1-even)*R());return s=>{const x=(s*.5+.5)*n,i=clamp(Math.floor(x),0,n-1),f=x-i;return f<.5?lerp(T[i],0,f*2):lerp(0,T[i+1],f*2-1)}};
/** flat bevelled band along a path of {p,s,n}: outer slope, crown, inner slope, hard edges between them */
export function band(path,w,h,closed=false){const X=[[-1,-.7],[-.52,1],[-.52,1],[.52,1],[.52,1],[1,-.7]],F=[[-1,.8],[-1,.8],[0,1],[0,1],[1,.8],[1,.8]],M={p:[],s:[],n:[],uv:[],f:[]},n=path.length,m=closed?n+1:n;let L=0;for(let q=0;q<m;q++){const i=q%n,a=path[closed?(i-1+n)%n:max(0,i-1)].p,b=path[closed?(i+1)%n:min(n-1,i+1)].p,t=V.nrm(V.sub(b,a));let N=V.nrm(path[i].n);N=V.nrm(V.sub(N,V.mul(t,V.dot(N,t))));const B=V.cross(t,N);if(q)L+=V.len(V.sub(path[i].p,path[(i-1+n)%n].p));for(let j=0;j<6;j++){M.p.push(V.mad(V.mad(path[i].p,B,X[j][0]*w),N,X[j][1]*h));M.n.push(V.nrm(V.add(V.mul(B,F[j][0]),V.mul(N,F[j][1]))));M.s.push(path[i].s);M.uv.push([X[j][0]*w,L])}}
  for(let i=0;i<m-1;i++)for(const j of[0,2,4]){const a=i*6+j,b=a+1,c=a+6,d=c+1;M.f.push(a,b,c,b,d,c)}return M}
export function forge(K){const{one,hs,out,mt,gp,cx}=K;
  // ---- far away: a few triangles that stay when the merging of small things would eat the outline
  const far=out.far||(out.far={skip:[],I1:[],I2:[]});
  /** draw(): the full shape. coarse: a small mesh that stands for it in the second (and with big: third) level */
  K.keep=(draw,coarse,m,big)=>{const a=out.I.length;draw();far.skip.push(a,out.I.length);const b=out.I.length;out.emit(coarse,m);const t=out.I.splice(b);for(const i of t){far.I1.push(i);if(big)far.I2.push(i)}};
  const cone=(P,r,s)=>{const n=P.length,a=V.nrm(V.sub(P[1],P[0])),x=V.nrm(V.cross(a,abs(a[1])<.9?[0,1,0]:[1,0,0])),y=V.cross(a,x),M={p:[],n:[],s:[],uv:[],f:[]},mid=n>4?P[n>>1]:null,ring=(p,k)=>{for(let i=0;i<3;i++){const e=i/3*TAU,d=V.add(V.mul(x,cos(e)),V.mul(y,sin(e)));M.p.push(V.mad(p,d,k));M.n.push(d);M.s.push(s);M.uv.push([0,0])}};ring(P[0],r*1.1);if(mid)ring(mid,r*.72);const o=M.p.length;M.p.push(P[n-1]);M.n.push(a);M.s.push(s);M.uv.push([0,0]);for(let i=0;i<3;i++){const j=(i+1)%3;if(mid)M.f.push(i,j,i+3,j,j+3,i+3,i+3,j+3,o);else M.f.push(i,j,o)}return M};
  /** horn, tusk or long spike along world points; r root radius, rg rings of growth, fl flattening */
  K.horn=(P,r,s,m,{n=8,k=6,fl=1,rg=0,big=0,nf=[.3,.1,1],e=.8,cap=true}={})=>{const C=curve(P,n),sk=typeof s==='function'?s:()=>s;K.keep(()=>out.emit(tube(C.map((p,i)=>({p,s:sk(i/n),n:nf})),t=>r*pow(1-t,e)*(1+rg*sin(t*n*PI))+.0004,t=>(r*pow(1-t,e)*(1+rg*sin(t*n*PI))+.0004)*fl,k,{cap}),{sh:m.sh??(p=>1),...m}),cone(C,r,sk(0)),m,big)};
  /** row of short spikes that survive distance; q {p,n,s}, d direction */
  K.stud=(q,d,l,r,m,{k=5,fl=1,c,big=0}={})=>{if(c)K.riv(q,r*1.75,c);K.horn([V.mad(q.p,d,-r*.3),V.mad(q.p,d,l*.55),V.mad(q.p,d,l)],r,q.s,m,{n:3,k,fl,big,nf:q.n,e:.85,cap:false})};
  // ---- details from the smithy
  const conv=(d,s)=>{const M={p:[],n:[],s:[],uv:[],c:[],f:d.i},f=typeof s==='function'?s:()=>s;for(let i=0,j=0;i<d.p.length;i+=3,j+=2){const p=[d.p[i],d.p[i+1],d.p[i+2]];M.p.push(p);M.n.push([d.n[i],d.n[i+1],d.n[i+2]]);M.c.push([d.c[i],d.c[i+1],d.c[i+2]]);M.uv.push([d.u[j],d.u[j+1]]);M.s.push(f(p))}return M};
  /** set a detail on a surface point q {p,n,s}; up: which way its Y looks */
  K.det=(d,q,m,{k=1,up=[0,1,0],lift=0,s}={})=>out.emit(conv(D.place(d,D.frame(V.mad(q.p,q.n,lift),q.n,up),k),s||q.s),m);
  /** a detail already in world space */
  K.raw=(d,s,m)=>out.emit(conv(d,s),m);
  // ---- plates
  const loopOf=(nu,nv)=>{const L=[],w=nu+1;for(let i=0;i<nu;i++)L.push(i);for(let j=0;j<nv;j++)L.push(j*w+nu);for(let i=nu;i>0;i--)L.push(nv*w+i);for(let j=nv;j>0;j--)L.push(j*w);return L};
  /** forged plate on a kit grid: raised h, rim sloped over b metres, wall down to -th. rim: material of the slope (default: the same metal rubbed bright). rv:[radius,gap,mat,inset,sides] bd:[half width,mat,inset,sides] as in K.plate */
  K.bev=(M,m,{h=.0055,b=.008,th=.002,rim,rv,bd,closed=0,dome=0}={})=>{const{nu,nv}=M,w=nu+1;let lu=0,lv=0;for(let i=0;i<8;i++){lu+=V.len(V.sub(gp(M,i/8,.5).p,gp(M,(i+1)/8,.5).p));lv+=V.len(V.sub(gp(M,.5,i/8).p,gp(M,.5,(i+1)/8).p))}const iu=closed?0:min(.3,b/lu),iv=min(.32,b/lv),T={p:[],n:[],s:[],uv:[],f:M.f.slice(0,nu*nv*6),nu,nv};
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv,q=gp(M,lerp(iu,1-iu,u),lerp(iv,1-iv,v),h+dome*4*v*(1-v)*(closed?1:4*u*(1-u)));T.p.push(q.p);T.s.push(q.s);T.uv.push(M.uv[j*w+i])}normals(T);{let d=0;for(let i=0;i<T.n.length;i++)d+=V.dot(T.n[i],M.n[i]);if(d<0)T.n=T.n.map(n=>V.mul(n,-1))}if(closed)for(let j=0;j<=nv;j++){const a=j*w,e=a+nu,n=V.nrm(V.add(T.n[a],T.n[e]));T.n[a]=T.n[e]=n}
    const C=[0,0,0];for(const p of T.p)for(let k=0;k<3;k++)C[k]+=p[k]/T.p.length;const B={p:[],n:[],s:[],uv:[],f:[]},rings=closed?[[...Array(nu).keys()],[...Array(nu).keys()].map(i=>nv*w+i)]:[loopOf(nu,nv)];
    for(const L of rings){const l=L.length,o=B.p.length,put=f=>{for(let i=0;i<l;i++){const k=L[i];B.p.push(f(k));B.s.push(M.s[k]);B.uv.push([M.uv[k][0],M.uv[k][1]]);B.n.push([0,0,0])}},lip=k=>V.mad(M.p[k],M.n[k],h*.30);put(k=>T.p[k]);put(lip);put(lip);put(k=>V.mad(M.p[k],M.n[k],-th));for(const r of[0,2])for(let i=0;i<l;i++){const j=(i+1)%l,a=o+r*l+i,c=o+r*l+j,p=B.p[a],e=V.cross(V.sub(B.p[c],p),V.sub(B.p[a+l],p)),ref=r?V.sub(p,C):M.n[L[i]],g=V.dot(e,ref)<0?V.mul(e,-1):e;for(const q of[a,c,a+l,c+l])B.n[q]=V.add(B.n[q],g);B.f.push(a,c,a+l,c,c+l,a+l)}}B.n=B.n.map(V.nrm);
    const jobs=[];if(bd)for(const q of Array.isArray(bd[0])?bd:[bd])for(const sd of(q[3]||'a')==='a'?['all']:q[3].split(''))jobs.push([ribbon(K.side(T,sd,q[2],.0004),q[0],.0011,sd==='all'),q[1]]);if(rv)for(const sd of(rv[4]||'a')==='a'?['all']:rv[4].split(''))K.along(K.side(T,sd,rv[3],.0004),rv[1],q=>K.riv(q,rv[0],rv[2]),{closed:sd==='all'});
    out.emit(T,m);out.emit(B,rim||{...m,we:.82,sh:typeof m.sh==='number'?m.sh*1.25:m.sh||1.3});for(const j of jobs)out.emit(...j);T.uv=M.uv;return T};
  /** upright saw ridge along {p,n,s}: h height (number or fn t), n teeth, w half width at the root. lean pushes the teeth along the path */
  K.saw=(P,h,m,{teeth=0,w=.004,lean=.3,lo=.45,big=0}={})=>{const H=typeof h==='function'?h:()=>h,n=teeth?teeth*2:P.length-1,L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+V.len(V.sub(P[i].p,P[i-1].p)));const at=t=>{const d=t*L[L.length-1];let k=1;while(k<L.length-1&&L[k]<d)k++;const f=sat((d-L[k-1])/((L[k]-L[k-1])||1)),a=P[k-1],b=P[k];return{p:V.mix(a.p,b.p,f),n:V.nrm(V.mix(a.n,b.n,f)),s:f<.5?a.s:b.s,t:V.nrm(V.sub(b.p,a.p))}};const M={p:[],n:[],s:[],uv:[],f:[]};for(let i=0;i<=n;i++){const t=i/n,q=at(t),B=V.nrm(V.cross(q.t,q.n)),z=H(t)*(teeth?(i%2?1:lo):1),c=V.add(V.mad(q.p,q.n,z),V.mul(q.t,teeth&&i%2?lean*z:0));for(const e of[-1,1]){M.p.push(V.mad(V.mad(q.p,B,e*w),q.n,-.002),c);M.n.push(V.nrm(V.mad(V.mul(B,e),q.n,.35)),V.nrm(V.mad(V.mul(B,e),q.n,.7)));M.s.push(q.s,q.s);M.uv.push([t*L[L.length-1],0],[t*L[L.length-1],z])}if(i<n)for(const e of[0,2]){const a=i*4+e;M.f.push(a,a+1,a+4,a+1,a+5,a+4)}}
    if(big||teeth)K.keep(()=>out.emit(M,m),M,m,big);else out.emit(M,m)};
  /** gash in a plate: dark cut with a bright burr */
  K.scar=(M,u0,v0,u1,v1,w=.0030)=>{const P=[0,.5,1].map(t=>gp(M,lerp(u0,u1,t)+.02*sin(t*PI),lerp(v0,v1,t),.0062));out.emit(ribbon(P,w,.0006),mt('plate',3,{we:1,ro:.3,sh:1.5}));out.emit(ribbon(P.map(q=>({...q,p:V.mad(q.p,q.n,.0007)})),w*.5,.0003),mt('paint','dark',{ro:.9}))};
  // ---- neck
  /** standing guard round the neck, open at the front. h(s) height over the shoulders, fl how far it leans out, a half angle, c middle (180 = nape), cut(s) 0..1 broken edge */
  K.collar=({h=()=>.09,fl=.045,a=150,c=180,r=.098,zc=.068,nu=26,nv=4,o=.012,cut=()=>0,cd=.4,nk=.25,rz=1})=>{const top=cx.shTop[0],bk=(K.env.bulk||0)+o;return K.grid(nu,nv,(u,v)=>{const s=u*2-1,an=(c+s*a)*D2,lo=K.env.hood?.05:1,R=r+(K.env.neck||0)*.5,H=h(s)*lo*(1-cd*cut(s)*(v>.99?1:0)),x0=sin(an)*R,z0=zc+cos(an)*R*rz,tp=top(clamp(x0,-.2,.2),clamp(z0,-.03,.10)),y0=max(1.415+.03*(1-cos(an))*.5,tp>0?tp-.030:0)+bk-.004,q=pow(v,1.25);return{p:[sin(an)*(R+fl*lo*q),y0+H*v,zc+cos(an)*(R*rz+fl*lo*q)],s:mixS(one('chest'),one('neck'),nk*v),uv:[an*.1,v*.1]}},p=>[0,p[1]-.05,zc])};
  // ---- cloth
  /** torn strips from the waist, hung on the skirt chains. c middle and h half width in degrees, y0 y1, o distance */
  K.rags=({c,h,y0=1.0,y1=.62,o=.03,n=3,m,seed=1,rag=.35,lin,nv=5,fl=.05})=>{const Rr=D.dice(seed);for(let i=0;i<n;i++){const a0=c-h+2*h*i/n,w=2*h/n,L=(y0-y1)*(1-rag*Rr()),sk=(Rr()-.5)*.35,ph=Rr()*6,M=K.grid(2,nv,(u,v)=>{const k=smooth(.35,1,v),a=(a0+w*lerp(u,.5+sk,k*(.30+.5*(v>.95?1:0)))+(u-.5)*w*.10*(1-k))*D2,y=y0-L*v-(u===.5&&v>.95?.030:0),yb=max(y,.60),r=max(K.BR(max(y,.96),a)+.018,cx.RB.rs(yb,a,0,.045,.25))+o+fl*v*v*.6+.007*sin(v*7+ph)*v+.0015*(i%2),th=((a%TAU)+TAU)%TAU;return{p:[sin(a)*r,y,.045+cos(a)*r],s:cx.chS(th,sat((1-y)/.495)),uv:[a*.2,y]}},p=>[0,p[1],.045]);out.emit(M,{...m,sh:p=>(m.k||1)*lerp(1.02,.62,smooth(y0,y1,p[1]))*(.85+.3*noise2(p[0]*40+i*7,p[1]*18))})}};
  // ---- light
  /** glowing sliver or gem: closed patch about q, rx ry half sizes. pal channel ch */
  K.ember=(q,rx,ry,ch=7,{k=1.6,gl=.7,n=8,up=[0,1,0],bulge=.3}={})=>{const f=D.frame(q.p,q.n,up),M=K.grid(n,1,(u,v)=>{const a=u*TAU,x=cos(a)*rx*(1-v),y=sin(a)*ry*(1-v),z=min(rx,ry)*bulge*v+.0006;return{p:[0,1,2].map(j=>f.o[j]+f.x[j]*x+f.y[j]*y+f.z[j]*z),s:q.s,uv:[x,y]}},V.mad(q.p,q.n,-.05),{close:true});out.emit(M,mt('paint',ch,{ro:.35,gl,sh:k}))};
  /** chain along a path of {p,n,s}; r half link, w wire */
  K.chain=(P,r,w,m,{stud=0,k=6,s=3}={})=>{const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+V.len(V.sub(P[i].p,P[i-1].p)));const T=L[L.length-1],at=t=>{const d=t*T;let j=1;while(j<L.length-1&&L[j]<d)j++;return P[abs(L[j]-d)<abs(L[j-1]-d)?j:j-1]},near=p=>{let b=P[0],d=9;for(const q of P){const e=V.len(V.sub(q.p,p));if(e<d){d=e;b=q}}return b.s};K.raw(D.chainWrap(P.map(q=>q.p),{r,w,n:t=>at(t).n,stud,k,s}),near,m)};
  K.D=D;return K}
