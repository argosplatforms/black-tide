/* Carver's bench: small raw-triangle shapes with true edges (moulded sweeps, tapered timbers, volutes, leaves, scales, feathers, locks of hair).
   Everything is plain arrays, so the galleon, the ten other hulls and the figureheads can all use the same work. Nothing here touches the GPU. */
/** materials: [colour, roughness, metalness, kind (0 plain 1 wood grain 2 metal 3 bone 4 worn gilding 5 old paint), glow] */
export const MT={gold:[0xd3943a,.34,.9,2],brass:[0xb98a3e,.36,.9,2],bronze:[0x94602f,.42,.9,2],copper:[0xb0623a,.42,.9,2],iron:[0x3b3c42,.5,.82,2],black:[0x1b1b1f,.55,.6,2],silver:[0xc4cad4,.3,.95,2],
  oak:[0xb0906a,.8,0,1],dark:[0x6a4a33,.8,0,1],pale:[0xdcc298,.82,0,1],tar:[0x3b2d22,.85,0,1],red:[0x8c2420,.55,0,1],bone:[0xe4d8b8,.62,0,3],stone:[0x8d8c86,.9,0,3],cloth:[0xcdbf9f,.95,0,0],leather:[0x6b4327,.7,0,0],hemp:[0x84693f,.95,0,0],leaf:[0x4c7a35,.8,0,0],glow:[0xffb25a,.4,0,0,1.6],
  steel:[0x5c5f68,.40,.9,2],rust:[0x5a3423,.82,.35,2],old:[0xa99872,.74,0,3],verd:[0x2e8a76,.45,.7,2],krak:[0x6d3346,.42,.08,0],barn:[0xa8a28c,.88,0,3],weed:[0x33472b,.9,0,0],weed2:[0x4c5a2e,.9,0,0],rag:[0x1f1b1e,.95,0,0],blood:[0x6a1518,.92,0,0],sailc:[0xb9a987,.95,0,0],lamp:[0xffa040,.4,0,0,-1.6],dead:[0x8f8a78,.8,0,3],patch:[0xa27c4e,.85,0,1],patch2:[0x4a3526,.85,0,1],keg:[0x7d5636,.8,0,1],hole:[0x050404,1,0,0]};
const hx=c=>{const f=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)};return[f(c>>16&255),f(c>>8&255),f(c&255)]};
export const mat=(m,c)=>{const q=typeof m==='string'?MT[m]:m;return{c:hx(c??q[0]),s:[q[1],q[2],q[4]||0,q[3]]}};
const {sin,cos,abs,min,max,PI,hypot,sqrt}=Math,mix=(a,b,t)=>a+(b-a)*t;
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},lp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
/** smooth line through points */
export const sp=(P,n)=>{const o=[],m=P.length-1;for(let i=0;i<=n;i++){const t=i/n*m,k=min(m-1,Math.floor(t)),f=t-k,a=P[max(0,k-1)],b=P[k],c=P[k+1],d=P[min(m,k+2)];o.push([0,1,2].map(q=>.5*(2*b[q]+(c[q]-a[q])*f+(2*a[q]-5*b[q]+4*c[q]-d[q])*f*f+(3*b[q]-a[q]-3*c[q]+d[q])*f*f*f)))}return o};
/** cubic with handles: the fair curve of a head rail */
export const bez=(a,b,c,d,n)=>[...Array(n+1)].map((_,i)=>{const t=i/n,u=1-t;return[0,1,2].map(q=>u*u*u*a[q]+3*u*u*t*b[q]+3*u*t*t*c[q]+t*t*t*d[q])});
/** spiral in the plane of e (right) and f (up) */
export const spiral=(c,e,f,r,turns,n,a0=0,k=1.12)=>[...Array(n+1)].map((_,i)=>{const t=i/n,a=a0+t*turns*2*PI,q=r*(1-t/k);return add(add(c,e,cos(a)*q),f,sin(a)*q)});
export class Carve{
  constructor(){this.L=[];this.m=null;this.X=0;this.ao=1;this.sw=null}
  /** what fn makes hangs from height y and swings a little about it */
  hang(y,fn){const o=this.sw;this.sw=y;fn();this.sw=o;return this}
  use(m,ao=1){this.m=m;this.ao=ao;return this}
  /** what fn makes, and its mirror image across the keel */
  mir(fn){this.X++;fn();this.X--;return this}
  _t(p,n,u,ao){const m=this.m;let o=this.L.at(-1);if(!o||o.m!==m||o.sw!==this.sw||o.p.length>90000)this.L.push(o={m,sw:this.sw,p:[],n:[],u:[],a:[]});const P=o.p,N=o.n,U=o.u,A=o.a,g=this.ao;for(let i=0;i<3;i++){const a=p[i],b=n[i],c=u[i];P.push(a[0],a[1],a[2]);N.push(b[0],b[1],b[2]);U.push(c[0],c[1]);A.push(ao?ao[i]*g:g)}
    if(this.X)for(const i of[0,2,1]){const a=p[i],b=n[i],c=u[i];P.push(-a[0],a[1],a[2]);N.push(-b[0],b[1],b[2]);U.push(c[0],c[1]);A.push(ao?ao[i]*g:g)}}
  /** skin over rows of {p,n,u,a}; flips itself to agree with the normals */
  skin(R){for(let i=0;i<R.length-1;i++)for(let j=0;j<R[i].length-1;j++){const a=R[i][j],b=R[i][j+1],c=R[i+1][j],d=R[i+1][j+1];for(const T of[[a,b,c],[b,d,c]]){const g=cross(sub(T[1].p,T[0].p),sub(T[2].p,T[0].p));if(dot(g,g)<1e-14)continue;const s=dot(g,add(add(T[0].n,T[1].n),T[2].n))<0?[T[0],T[2],T[1]]:T;this._t(s.map(q=>q.p),s.map(q=>q.n),s.map(q=>q.u),s.map(q=>q.a??1))}}return this}
  /** frames along a line: tangent, side, up kept as level as they can be */
  fr(P,up=[0,1,0]){const n=P.length;let L=0;return P.map((p,i)=>{const t=nrm(sub(P[min(n-1,i+1)],P[max(0,i-1)]));let U=typeof up==='function'?up(i/(n-1),p):up;if(abs(dot(U,t))>.98)U=[0,.2,1];const s=nrm(cross(U,t)),u=cross(t,s);if(i)L+=hypot(...sub(p,P[i-1]));return{p,t,s,u,L}})}
  /** round or shaped bar. r t=>radius; o.sq side squash, o.sh (angle,t)=>radius factor, o.caps */
  tube(P,r,seg=8,o={}){const f=typeof r==='function'?r:()=>r,F=this.fr(P,o.up),n=P.length,sh=o.sh||(()=>1),sq=o.sq||1,at=(i,a)=>{const q=F[i],t=i/(n-1),R=f(t)*sh(a,t);return add(add(q.p,q.s,cos(a)*R*(typeof sq==='function'?sq(t):sq)),q.u,sin(a)*R)};
    const R=F.map((q,i)=>[...Array(seg+1)].map((_,j)=>{const a=j/seg*2*PI,p=at(i,a),e=.02,da=sub(at(i,a+e),at(i,a-e)),i0=max(0,i-1),i1=min(n-1,i+1),dl=sub(at(i1,a),at(i0,a));let N=nrm(cross(da,dl));if(dot(N,sub(p,q.p))<0)N=N.map(v=>-v);if(!isFinite(N[0])||hypot(...da)<1e-7)N=i?q.t:q.t.map(v=>-v);return{p,n:N,u:[j/seg*max(.2,6.28*f(0)),q.L],a:o.ao?o.ao(a,i/(n-1)):1}}));this.skin(R);
    if(o.caps!==0)for(const e of[0,n-1]){if(f(e?1:0)<.006)continue;const c=F[e],N=e?c.t:c.t.map(v=>-v),q=R[e];const uv=p=>[dot(sub(p,c.p),c.s),dot(sub(p,c.p),c.u)];for(let j=0;j<seg;j++){const T=e?[c.p,q[j].p,q[j+1].p]:[c.p,q[j+1].p,q[j].p];this._t(T,[N,N,N],T.map(uv))}}return this}
  /** moulding: closed profile [[side,up],..] run along P, crisp across, smooth along; o.sc t=>scale, o.up, o.caps */
  sweep(P,prof,o={}){const F=this.fr(P,o.up),n=P.length,m=prof.length,sc=o.sc||(()=>1);let ar=0;for(let j=0;j<m;j++){const a=prof[j],b=prof[(j+1)%m];ar+=a[0]*b[1]-a[1]*b[0]}const sg=ar>0?1:-1,at=(i,q)=>add(add(F[i].p,F[i].s,q[0]*sc(i/(n-1))),F[i].u,q[1]*sc(i/(n-1)));let w=0;
    const E=prof.map((a,j)=>{const b=prof[(j+1)%m],l=hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[1]-a[1])/l*sg,-(b[0]-a[0])/l*sg]});
    for(let j=0;j<m;j++){const a=prof[j],b=prof[(j+1)%m],N=E[j],p=E[(j+m-1)%m],q=E[(j+1)%m],na=N[0]*p[0]+N[1]*p[1]>.72?[N[0]+p[0],N[1]+p[1]]:N,nb=N[0]*q[0]+N[1]*q[1]>.72?[N[0]+q[0],N[1]+q[1]]:N,l=hypot(b[0]-a[0],b[1]-a[1]);
      this.skin(F.map((f,i)=>[[a,na,w],[b,nb,w+l]].map(([v,g,c])=>({p:at(i,v),n:nrm(add([f.s[0]*g[0],f.s[1]*g[0],f.s[2]*g[0]],f.u,g[1])),u:[c,f.L]}))));w+=l}
    if(o.caps!==0)for(const e of[0,n-1]){const f=F[e],N=e?f.t:f.t.map(v=>-v),q=prof.map(v=>at(e,v)),c=q.reduce((s,v)=>add(s,v,1/m),[0,0,0]);for(let j=0;j<m;j++){const a=q[j],b=q[(j+1)%m],k=dot(cross(sub(a,c),sub(b,c)),N)>0,T=k?[c,a,b]:[c,b,a];this._t(T,[N,N,N],T.map(p=>[dot(sub(p,c),f.s),dot(sub(p,c),f.u)]))}}return this}
  /** turned work [[r,h],..] standing at c along d */
  lathe(c,d,pr,seg=12){d=nrm(d);const s=nrm(cross(abs(d[1])>.9?[1,0,0]:[0,1,0],d)),u=cross(d,s),m=pr.length;let w=0;for(let i=0;i<m-1;i++){const a=pr[i],b=pr[i+1],l=hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;const E=k=>{if(k<0||k>m-2)return null;const a=pr[k],b=pr[k+1],l=hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[1]-a[1])/l,-(b[0]-a[0])/l]},e=E(i),J=(x)=>x&&x[0]*e[0]+x[1]*e[1]>.7?[e[0]+x[0],e[1]+x[1]]:e,na=J(E(i-1)),nb=J(E(i+1));
      this.skin([[a,na,w],[b,nb,w+l]].map(([v,g,k])=>[...Array(seg+1)].map((_,j)=>{const A=j/seg*2*PI,o=[s[0]*cos(A)+u[0]*sin(A),s[1]*cos(A)+u[1]*sin(A),s[2]*cos(A)+u[2]*sin(A)];return{p:add(add(c,o,v[0]),d,v[1]),n:nrm(add(o.map(q=>q*g[0]),d,g[1])),u:[j/seg*max(.3,6.28*pr[1][0]),k]}})));w+=l}return this}
  /** timber: a bevelled block, c centre, h half sizes, x,y axes; grain along the longest */
  box(c,h,x=[1,0,0],y=[0,1,0],b=.012){const z=cross(x,y),A=[x,y,z],L=h[0]>=h[1]&&h[0]>=h[2]?0:h[1]>=h[2]?1:2;b=min(b,...h.map(v=>v*.6));const pt=(s,ax)=>{let p=c;for(let i=0;i<3;i++)p=add(p,A[i],s[i]*(h[i]-(i===ax?0:b)));return p},uv=(p,ax)=>{const d=sub(p,c),o=[0,1,2].filter(i=>i!==L),q=ax===o[0]?o[1]:o[0];return ax===L?[dot(d,A[o[0]]),dot(d,A[o[1]])]:[dot(d,A[q]),dot(d,A[L])]};
    const Q=(P,N,ax)=>{const g=cross(sub(P[1],P[0]),sub(P[2],P[0]));if(dot(g,N)<0)P=P.slice().reverse();for(let i=1;i<P.length-1;i++){const T=[P[0],P[i],P[i+1]];this._t(T,[N,N,N],T.map(p=>uv(p,ax)))}};
    for(let a=0;a<3;a++)for(const s of[-1,1]){const i=(a+1)%3,j=(a+2)%3,f=(u,v)=>{const q=[0,0,0];q[a]=s;q[i]=u;q[j]=v;return pt(q,a)};Q([f(-1,-1),f(1,-1),f(1,1),f(-1,1)],A[a].map(v=>v*s),a)}
    for(let a=0;a<3;a++){const i=(a+1)%3,j=(a+2)%3;for(const s of[-1,1])for(const t of[-1,1]){const f=(e,ax)=>{const q=[0,0,0];q[a]=e;q[i]=s;q[j]=t;return pt(q,ax)};Q([f(-1,i),f(1,i),f(1,j),f(-1,j)],nrm(add(A[i].map(v=>v*s),A[j],t)),i)}}
    return this}
  /** carved leaf: from p along d, lying on a surface with normal n; rib raised, edge lobed, tip rolling out by curl */
  leaf(p,d,n,len,w,o={}){d=nrm(d);n=nrm(n);const s=nrm(cross(n,d)),N=o.n||6,lb=o.lobes||0,cv=o.curl??.25,th=o.th??.16,bend=o.bend||0,R=[],K=o.fine?[[-1,-.95],[-.62,.16],[-.30,-.02],[0,.60],[.30,-.02],[.62,.16],[1,-.95]]:[[-1,-.95],[-.55,.03],[0,.55],[.55,.03],[1,-.95]];for(let i=0;i<=N;i++){const t=i/N,W=w*.5*Math.pow(max(0,sin(PI*min(1,.12+t*.88))),.8)*(lb?.66+.48*Math.pow(abs(sin(t*lb*PI+.35)),.7):1)*(i===N?.02:1),z=cv*len*t*t*(1.1-.2*t),c=add(add(add(p,d,len*t),n,z+w*th),s,bend*len*t*t);R.push(K.map(([x,h])=>add(add(c,s,x*W),n,h*w*th*(.35+.65*sin(PI*min(1,t+.25))))))}
    return this.sheet(R,n,o.fine?(t,x)=>{const k=Math.round(x*6);return[.45,1,.5,1,.5,1,.45][k]*(.7+.3*t)}:0)}
  /** smooth sheet over rows of points, normals facing out; valleys come out darker */
  sheet(R,out,ao){const m=R.length-1;return this.skin(R.map((r,i)=>r.map((p,j)=>{const a=R[max(0,i-1)][j],b=R[min(m,i+1)][j],c=r[max(0,j-1)],d=r[min(r.length-1,j+1)];let N=nrm(cross(sub(d,c),sub(b,a)));const o=typeof out==='function'?out(p):out;if(dot(N,o)<0)N=N.map(v=>-v);const e=j===0||j===r.length-1;return{p,n:N,u:[j*.03,i*.05],a:ao?ao(i/m,j/(r.length-1)):e?.55:1}})))}
  /** round-nosed scale with a keel, root at p, pointing along d, lifted off the skin */
  scale(p,d,n,l,w,lift=.3){d=nrm(d);n=nrm(n);const s=nrm(cross(n,d)),q=(t,x,h)=>add(add(add(p,d,l*t),s,w*.5*x),n,h),R=[[q(0,-.7,-.02*l),q(0,0,.02*l),q(0,.7,-.02*l)],[q(.55,-1,l*lift*.42),q(.55,0,l*lift*.9),q(.55,1,l*lift*.42)],[q(.86,-.62,l*lift*.7),q(1,0,l*lift*.95),q(.86,.62,l*lift*.7)]];const S=(a,b,c,aa)=>{let g=cross(sub(b,a),sub(c,a));if(dot(g,n)<0){[b,c]=[c,b];[aa[1],aa[2]]=[aa[2],aa[1]];g=g.map(v=>-v)}const G=nrm(g),K=nrm(add(G,n,.35));this._t([a,b,c],[K,K,K],[[0,0],[.03,0],[0,.03]],aa)};
    S(R[0][0],R[0][1],R[1][0],[.4,.5,.75]);S(R[0][1],R[1][1],R[1][0],[.5,1,.75]);S(R[0][1],R[0][2],R[1][2],[.5,.4,.75]);S(R[0][1],R[1][2],R[1][1],[.5,.75,1]);S(R[1][0],R[1][1],R[2][0],[.75,1,.9]);S(R[1][1],R[2][1],R[2][0],[1,1,.9]);S(R[1][1],R[1][2],R[2][2],[1,.75,.9]);S(R[1][1],R[2][2],R[2][1],[1,.9,1]);return this}
  /** feather: bent blade with a raised quill, barbs cut as steps along the edge */
  feather(P,w,n,o={}){const F=this.fr(P,n),N=P.length-1,R=F.map((f,i)=>{const t=i/N,W=w*.5*(o.shape?o.shape(t):Math.pow(sin(PI*(.18+.74*t)),.6)*(i===N?.25:1));const q=(x,h)=>add(add(f.p,f.s,x*W),f.u,h*w);return[q(-1,-.05+(i%2)*.03),q(-.5,.02+(i%2)*.03),q(-.08,.05),q(0,.10*(1-.6*t)+.04),q(.08,.05),q(.5,.02+(i%2)*.03),q(1,-.05+(i%2)*.03)]});return this.sheet(R,F[N>>1].u,(t,x)=>(.62+.38*(1-abs(x*2-1)))*(.65+.35*t))}
  /** lock of hair or mane: flattened tapering coil with strands cut into it */
  lock(P,r,o={}){const g=o.g||4,seg=o.seg||10,d=o.d??.2,tw=o.tw||0;return this.tube(P,r,seg,{sq:o.sq||1.5,up:o.up,caps:o.caps??0,sh:(a,t)=>1-d*(.5+.5*cos(a*g+tw*t)),ao:(a,t)=>(.55+.45*(.5-.5*cos(a*g+tw*t)))*(.72+.28*min(1,t*3))})}
  ball(c,r,n=[0,0,1],seg=10,k=1){const m=seg>7?5:4;return this.lathe(c,n,[...Array(m+1)].map((_,i)=>{const a=i/m*PI;return[max(.0001,sin(a)*r),-cos(a)*r*k]}),seg)}
  /** half bead on a surface */
  bead(c,r,n,seg=6){return this.lathe(c,n,[[r,0],[r*.74,r*.62],[.0001,r*.9]],seg)}
  /** scroll with a rounded band and an eye, for the ends of rails and brackets */
  volute(c,e,f,n,r,turns,t0,o={}){const P=spiral(c,e,f,r,turns,o.n||22,o.a0||0);this.tube(P,t=>t0*(1-.62*t),o.seg||6,{up:n,sq:o.sq||1});return this.lathe(add(c,n,-t0*.2),n,[[r*.2,0],[r*.2,t0*.7],[r*.12,t0*1.15],[.0001,t0*1.3]],10)}
  count(){return this.L.reduce((a,o)=>a+o.p.length/9,0)}
}
