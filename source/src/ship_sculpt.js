/* Carved work for the ship: a small sparse distance-field sculptor (blended round cones, ellipsoids, boxes). The figureheads made with it are in ship_figs.js. */
import { Carve,mat } from './ship_carve.js';
export { MT,mat } from './ship_carve.js';
const {sin,cos,abs,sqrt,min,max,PI,hypot}=Math,mix=(a,b,t)=>a+(b-a)*t;
/** a sculpture: add primitives, then mesh(). Everything is blended with a smooth minimum of width k */
export class Sculpt{
  constructor(k=.06){this.P=[];this.k=k;this.m=mat('gold')}
  use(m,c){this.m=m&&m.c&&m.s?m:mat(m,c);return this}
  _p(o){o.h=o.h||this.H;o.k=o.k??this.k;o.m=o.m||this.m;this.P.push(o);return this}
  /** round cone a->b; o: {k blend, x:1 mirror in x, sub:1 carve, g:[count,depth] grooves around, w:[period,depth] rings along} */
  cap(a,b,r1,r2=r1,o={}){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2]||1e-9;const L=sqrt(L2),t=[d[0]/L,d[1]/L,d[2]/L];let u=abs(t[0])<.8?[1,0,0]:[0,1,0];const dt=u[0]*t[0]+u[1]*t[1]+u[2]*t[2];u=u.map((v,i)=>v-dt*t[i]);const n=hypot(...u);u=u.map(v=>v/n);
    const v=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]];return this._p({y:0,a,d,L2,L,r1,r2,u,v,l0:o.l0||0,sq:o.sq||1,...o})}
  /** tapering line through points, r = number | t=>radius */
  chain(P,r,o={}){const f=typeof r==='function'?r:()=>r,n=P.length-1;let l=0;for(let i=0;i<n;i++){this.cap(P[i],P[i+1],f(i/n),f((i+1)/n),{...o,ch:1,l0:l,k:i?.02+f(i/n)*.35:o.k});l+=hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1],P[i+1][2]-P[i][2])}return this}
  ell(c,r,e=[0,0,0],o={}){const[a,b,g]=e,A=cos(a),B=sin(a),C=cos(b),D=sin(b),E=cos(g),F=sin(g);return this._p({y:1,a:c,r:typeof r==='number'?[r,r,r]:r,R:[C*E,A*F+B*E*D,B*F-A*E*D,-C*F,A*E-B*F*D,B*E+A*F*D,D,-B*C,A*C],...o})}
  box(c,h,e=[0,0,0],b=.02,o={}){this.ell(c,h,e,{...o});const p=this.P.at(-1);p.y=2;p.b=b;return this}
  /** cell size for the primitives that follow; each size is meshed on its own grid, so put fine work (faces, hands) in a small one */
  h(v){this.H=v;return this}
  /** cut work that goes on top of the blended forms: scales, feathers, locks, leaves. Materials come from mat() */
  get C(){return this._C??=new Carve()}
  mesh(h0,sc,fine,raw){const q=this.P.length?this._mesh(h0,sc,fine,raw):null;if(!this._C)return q;const L=this._C.L,n0=q?q.n:0,n=n0+L.reduce((a,o)=>a+o.a.length,0),r={n,p:new Float32Array(n*3),nr:new Float32Array(n*3),c:new Float32Array(n*3),s:new Float32Array(n*4),u:new Float32Array(n*2)};if(q)for(const k in r)if(k!=='n')r[k].set(q[k]);
    let i=n0;for(const o0 of L){const o=typeof o0.m==='string'?{...o0,m:mat(o0.m)}:o0;r.p.set(o.p,i*3);r.nr.set(o.n,i*3);for(let j=0;j<o.a.length;j++,i++){const a=o.a[j];for(let k=0;k<3;k++)r.c[i*3+k]=o.m.c[k]*a;for(let k=0;k<4;k++)r.s[i*4+k]=o.m.s[k];r.u[i*2]=o.u[j*2]*2;r.u[i*2+1]=o.u[j*2+1]*.5}}return r}
  _mesh(h0=.045,sc=1.18,fine=sc,raw){const all=this.P.map(p=>new Pr(p,h0));for(const p of all){p.h*=p.h<.03?fine:sc;const q=p.y===0?(p.ch?Math.min(p.r1,p.r2)*1.15+.004:Math.min(p.r1,p.r2*1.6+.012))/Math.max(1,p.sq*.8):Math.min(p.hx,p.hy,p.hz)*1.3;if(!raw&&!p.sub&&p.h>q*1.75){let g=.0165;while(g*1.3<=q*1.75)g*=1.3;p.h=Math.min(p.h,g)}}const out=[];for(const h of new Set(all.map(p=>p.h)))out.push(skin(all.filter(p=>p.h===h),all,h));if(out.length===1)return out[0];const n=out.reduce((a,o)=>a+o.n,0),r={n};for(const[k,w]of[['p',3],['nr',3],['c',3],['s',4],['u',2]]){r[k]=new Float32Array(n*w);let q=0;for(const o of out){r[k].set(o[k],q);q+=o.n*w}}return r}
}
class Pr{constructor(p,h0){const a=p.a,y=p.y,d=p.d||[0,0,0],r=p.r||[1,1,1],u=p.u||a,v=p.v||a,R=p.R||[1,0,0,0,1,0,0,0,1];this.y=y;this.ch=p.ch;this.h=p.h||h0;this.x=!!p.x;this.sub=!!p.sub;this.k=+p.k*(p.sub?.55:p.ch?.5:p.k>.055?.55:.4);this.m=p.m;this.ax=+a[0];this.ay=+a[1];this.az=+a[2];this.dx=+d[0];this.dy=+d[1];this.dz=+d[2];this.L2=p.L2||1;this.L=p.L||1;this.r1=p.r1||0;this.r2=p.r2||0;this.l0=p.l0||0;this.sq=p.sq||1;
  this.ux=u[0];this.uy=u[1];this.uz=u[2];this.vx=v[0];this.vy=v[1];this.vz=v[2];this.gn=p.g?p.g[0]:0;this.ga=p.g?p.g[1]:0;this.wn=p.w?p.w[0]:0;this.wa=p.w?p.w[1]:0;this.tw=p.tw||0;this.gz=!!p.gz;this.hx=+r[0];this.hy=+r[1];this.hz=+r[2];this.b=p.b||0;this.R0=R[0];this.R1=R[1];this.R2=R[2];this.R3=R[3];this.R4=R[4];this.R5=R[5];this.R6=R[6];this.R7=R[7];this.R8=R[8];
  this.sym=this.x||a[0]===0&&(y===0?d[0]===0&&!p.g:!(p.R[1]||p.R[2]||p.R[3]||p.R[6]))}
  d(x,y,z){if(this.x&&x<0)x=-x;const X=x-this.ax,Y=y-this.ay,Z=z-this.az;
    if(this.y===0){let t=(X*this.dx+Y*this.dy+Z*this.dz)/this.L2;t=t<0?0:t>1?1:t;const a=X-this.dx*t,b=Y-this.dy*t,c=Z-this.dz*t;let q=a*a+b*b+c*c;const gn=this.gn,sq=this.sq;let U=0,V=0;if(gn>0||sq!==1){U=a*this.ux+b*this.uy+c*this.uz;V=a*this.vx+b*this.vy+c*this.vz}
      if(sq!==1){const W=q-U*U-V*V;q=sqrt(U*U+V*V*sq*sq+(W>0?W:0))/(sq>1?1+.3*(sq-1):1)}else q=sqrt(q);let r=this.r1+(this.r2-this.r1)*t;if(gn>0)r-=this.ga*r*(.5+.5*cos(Math.atan2(V,U)*gn+this.tw*(this.l0+t*this.L)));if(this.wn>0)r-=this.wa*(.5+.5*cos((this.l0+t*this.L)/this.wn*6.2832));return q-r}
    const a=X*this.R0+Y*this.R1+Z*this.R2,b=X*this.R3+Y*this.R4+Z*this.R5,c=X*this.R6+Y*this.R7+Z*this.R8;
    if(this.y===1){const u=a/this.hx,v=b/this.hy,w=c/this.hz,k0=sqrt(u*u+v*v+w*w);if(k0<1e-6)return-min(this.hx,this.hy,this.hz);const u1=u/this.hx,v1=v/this.hy,w1=w/this.hz;let d=k0*(k0-1)/sqrt(u1*u1+v1*v1+w1*w1);if(this.gn>0)d+=this.ga*(.5+.5*cos((this.gz?a:b)*this.gn));return d}
    const u=abs(a)-this.hx+this.b,v=abs(b)-this.hy+this.b,w=abs(c)-this.hz+this.b,U=u>0?u:0,V=v>0?v:0,W=w>0?w:0,mx=u>v?u>w?u:w:v>w?v:w;return sqrt(U*U+V*V+W*W)+(mx<0?mx:0)-this.b}}
function fld(L,x,y,z){let d=9;for(let i=0;i<L.length;i++){const p=L[i],q=p.d(x,y,z),k=p.k;if(p.sub){let h=k-abs(d+q);h=h>0?h/k:0;if(-q>d)d=-q;d+=h*h*k*.25}else{let h=k-abs(d-q);h=h>0?h/k:0;if(q<d)d=q;d-=h*h*k*.25}}return d}
const ED=[0,1,0,2,0,4,1,3,1,5,2,3,2,6,3,7,4,5,4,6,5,7,6,7];
/** surface nets on a sparse grid; symmetric groups are solved on one side and mirrored */
function skin(P,all,h){const sym=P.every(p=>p.sym),lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9];for(const p of P){if(p.sub)continue;const add=(x,y,z,r)=>{const v=[x,y,z];for(let i=0;i<3;i++){lo[i]=min(lo[i],v[i]-r);hi[i]=max(hi[i],v[i]+r);if(!i&&p.x){lo[0]=min(lo[0],-x-r);hi[0]=max(hi[0],r-x)}}};if(p.y===0){const q=Math.min(1,p.sq);add(p.ax,p.ay,p.az,p.r1/q);add(p.ax+p.dx,p.ay+p.dy,p.az+p.dz,p.r2/q)}else add(p.ax,p.ay,p.az,max(p.hx,p.hy,p.hz)*(p.y===2?1.5:1))}
    const O=lo.map(v=>v-1.5*h);if(sym)O[0]=-h/2;const Q=4,B0=Math.ceil((hi[0]-O[0]+2*h)/(Q*h)),B1=Math.ceil((hi[1]-O[1]+2*h)/(Q*h)),B2=Math.ceil((hi[2]-O[2]+2*h)/(Q*h)),NX=B0*Q+1,NY=B1*Q+1,NZ=B2*Q+1,S1=NX,S2=NX*NY,F=new Float32Array(NX*NY*NZ).fill(1),bl=[],hd=Q*h*.87,D=new Float32Array(P.length);
    for(let k=0;k<B2;k++)for(let j=0;j<B1;j++)for(let i=0;i<B0;i++){const x=O[0]+(i+.5)*Q*h,y=O[1]+(j+.5)*Q*h,z=O[2]+(k+.5)*Q*h;let m=9;for(let q=0;q<P.length;q++){D[q]=P[q].d(x,y,z);if(!P[q].sub&&D[q]<m)m=D[q]}
      if(m>hd*1.15+.02)continue;const L=P.filter((p,q)=>D[q]<max(m,0)+hd*2.1+p.k),d=fld(L,x,y,z);if(d<-hd*1.7-.02){for(let c=0;c<=Q;c++)for(let b=0;b<=Q;b++)for(let a=0;a<=Q;a++){const q=i*Q+a+(j*Q+b)*S1+(k*Q+c)*S2;if(F[q]===1)F[q]=-1}continue}bl.push({i:i*Q,j:j*Q,k:k*Q,L,A:P===all||all.length===P.length?L:all.filter(p=>!p.sub&&p.d(x,y,z)<max(m,0)+hd+.14)})}
    for(const{i,j,k,L}of bl)for(let c=0;c<=Q;c++)for(let b=0;b<=Q;b++)for(let a=0;a<=Q;a++){const I=i+a,J=j+b,K=k+c,q=I+J*S1+K*S2;if(F[q]===1||F[q]===-1)F[q]=fld(L,O[0]+I*h,O[1]+J*h,O[2]+K*h)||1e-7}
    const id=new Int32Array(NX*NY*NZ).fill(-1),VP=[],VN=[],VC=[],VS=[],e=h*.3,v=new Float64Array(8);
    for(const{i,j,k,L,A:LA}of bl)for(let c=0;c<Q;c++)for(let b=0;b<Q;b++)for(let a=0;a<Q;a++){const I=i+a,J=j+b,K=k+c,q=I+J*S1+K*S2;let neg=0;for(let t=0;t<8;t++){const w=F[q+(t&1)+(t>>1&1)*S1+(t>>2)*S2];v[t]=w;if(w<0)neg++}if(!neg||neg===8)continue;
      let x=0,y=0,z=0,m=0;for(let t=0;t<24;t+=2){const s=ED[t],r=ED[t+1];if(v[s]<0===v[r]<0)continue;const w=v[s]/(v[s]-v[r]);x+=mix(s&1,r&1,w);y+=mix(s>>1&1,r>>1&1,w);z+=mix(s>>2,r>>2,w);m++}x=O[0]+(I+x/m)*h;y=O[1]+(J+y/m)*h;z=O[2]+(K+z/m)*h;const mid=sym&&I===0;if(mid)x=0;
      let A=fld(L,x+e,y-e,z-e),B=fld(L,x-e,y-e,z+e),C=fld(L,x-e,y+e,z-e),E=fld(L,x+e,y+e,z+e),gx=mid?0:A-B-C+E,gy=-A-B+C+E,gz=-A+B-C+E,l=hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;const d=(A+B+C+E)/4,st=max(-h*.4,min(h*.4,d));x-=gx*st;y-=gy*st;z-=gz*st;
      let bd=9,bp=L[0];for(const p of L){if(p.sub)continue;const w=p.d(x,y,z);if(w<bd){bd=w;bp=p}}const o1=fld(LA,x+gx*.05,y+gy*.05,z+gz*.05)*20,o2=fld(LA,x+gx*.13,y+gy*.13,z+gz*.13)*7.7,ao=.26+.74*(.5*max(0,min(1,o1))+.5*max(0,min(1,o2)));id[q]=VP.length/3;VP.push(x,y,z);VN.push(gx,gy,gz);const M=bp.m;VC.push(M.c[0]*ao,M.c[1]*ao,M.c[2]*ao);VS.push(M.s[0],M.s[1],M.s[2],M.s[3])}
    const T=[];const quad=(a,b,c,d,f)=>{if(a<0||b<0||c<0||d<0)return;if(f)T.push(a,b,c,a,c,d);else T.push(a,c,b,a,d,c)};
    for(const{i,j,k}of bl)for(let c=0;c<Q;c++)for(let b=0;b<Q;b++)for(let a=0;a<Q;a++){const I=i+a,J=j+b,K=k+c;if(!I||!J||!K)continue;const q=I+J*S1+K*S2,f=F[q]<0;if(f!==F[q+1]<0)quad(id[q-S1-S2],id[q-S2],id[q],id[q-S1],f);if(f!==F[q+S1]<0)quad(id[q-1-S2],id[q-1],id[q],id[q-S2],f);if(f!==F[q+S2]<0)quad(id[q-1-S1],id[q-S1],id[q],id[q-1],f)}
    const m0=T.length,m=m0*(sym?2:1),o={n:m,p:new Float32Array(m*3),nr:new Float32Array(m*3),c:new Float32Array(m*3),s:new Float32Array(m*4),u:new Float32Array(m*2)},put=(i,q,g)=>{for(let k=0;k<3;k++){const w=k?1:g;o.p[i*3+k]=VP[q*3+k]*w;o.nr[i*3+k]=VN[q*3+k]*w;o.c[i*3+k]=VC[q*3+k]}for(let k=0;k<4;k++)o.s[i*4+k]=VS[q*4+k];o.u[i*2]=(VP[q*3]*g+VP[q*3+2])*.7;o.u[i*2+1]=VP[q*3+1]*.5};
    for(let i=0;i<m0;i+=3){put(i,T[i],1);put(i+1,T[i+1],1);put(i+2,T[i+2],1);if(sym){put(m0+i,T[i],-1);put(m0+i+1,T[i+2],-1);put(m0+i+2,T[i+1],-1)}}return o}
export { FIG } from './ship_figs.js';
