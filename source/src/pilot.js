// Sea sense: how far any point on the water is from ground a keel would touch, safe routes round islands, and what a helmsman should do next.
const SQ=Math.SQRT2,wrap=a=>{a%=6.283185307;return a>Math.PI?a-6.283185307:a<-Math.PI?a+6.283185307:a};
class Chart{
  constructor(cx,cz,half,cell){this.x0=cx-half;this.z0=cz-half;this.c=cell;this.n=Math.ceil(2*half/cell);const N=this.n*this.n;this.d=new Float32Array(N);this.row=0;this.ok=false}
  /** fills a few rows; call until ready */
  work(W,ms){if(this.ok)return true;const t=performance.now(),{n,c,x0,z0,d}=this;while(this.row<n){const j=this.row++,z=z0+(j+.5)*c;for(let i=0;i<n;i++){const x=x0+(i+.5)*c;d[j*n+i]=W.groundAt(x,z)>KEEL?0:1e6}if(performance.now()-t>ms)return false}
    // docks, piles and rocks standing in the water
    for(const b of W.colliders||[]){if((b.y1??9)<-.5||(b.y0??0)>1.5)continue;const R=b.r??Math.hypot(b.hx,b.hz),i0=Math.max(0,((b.x-R-x0)/c)|0),i1=Math.min(n-1,((b.x+R-x0)/c)|0),j0=Math.max(0,((b.z-R-z0)/c)|0),j1=Math.min(n-1,((b.z+R-z0)/c)|0),cs=Math.cos(b.rot||0),sn=Math.sin(b.rot||0);if(i1<0||j1<0||i0>=n||j0>=n)continue;
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=x0+(i+.5)*c-b.x,z=z0+(j+.5)*c-b.z;if(b.r!=null?Math.hypot(x,z)<b.r+c*.5:Math.abs(x*cs-z*sn)<b.hx+c*.5&&Math.abs(x*sn+z*cs)<b.hz+c*.5)d[j*n+i]=0}}
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i;let v=d[k];if(!v)continue;if(i)v=Math.min(v,d[k-1]+c);if(j){v=Math.min(v,d[k-n]+c);if(i)v=Math.min(v,d[k-n-1]+c*SQ);if(i<n-1)v=Math.min(v,d[k-n+1]+c*SQ)}d[k]=v}
    for(let j=n;j--;)for(let i=n;i--;){const k=j*n+i;let v=d[k];if(!v)continue;if(i<n-1)v=Math.min(v,d[k+1]+c);if(j<n-1){v=Math.min(v,d[k+n]+c);if(i<n-1)v=Math.min(v,d[k+n+1]+c*SQ);if(i)v=Math.min(v,d[k+n-1]+c*SQ)}d[k]=v}
    this.ok=true;this.g=new Float32Array(n*n);this.p=new Int32Array(n*n);this.s=new Uint32Array(n*n);this.mark=0;return true}
  has(x,z){const m=this.c*2;return x>this.x0+m&&z>this.z0+m&&x<this.x0+this.n*this.c-m&&z<this.z0+this.n*this.c-m}
  at(x,z){const n=this.n,u=(x-this.x0)/this.c-.5,v=(z-this.z0)/this.c-.5,i=Math.max(0,Math.min(n-2,Math.floor(u))),j=Math.max(0,Math.min(n-2,Math.floor(v))),a=Math.max(0,Math.min(1,u-i)),b=Math.max(0,Math.min(1,v-j)),k=j*n+i,d=this.d;return(d[k]*(1-a)+d[k+1]*a)*(1-b)+(d[k+n]*(1-a)+d[k+n+1]*a)*b}
  /** all water a hull can reach from here: a Uint8 mask over cells */
  reach(x,z,need){const n=this.n,m=new Uint8Array(n*n),q=[];let s=this.near(x,z,need);if(!s)return m;let k=(((s.z-this.z0)/this.c)|0)*n+(((s.x-this.x0)/this.c)|0);m[k]=1;q.push(k);while(q.length){k=q.pop();const i=k%n,j=(k/n)|0;for(const[a,b]of N4){const u=i+a,v=j+b;if(u<0||v<0||u>=n||v>=n)continue;const w=v*n+u;if(!m[w]&&this.d[w]>=need){m[w]=1;q.push(w)}}}return m}
  near(x,z,need,mask,maxR=400){const n=this.n,c=this.c,ci=Math.floor((x-this.x0)/c),cj=Math.floor((z-this.z0)/c);let b=null,bd=1e9;for(let r=0;r<maxR/c;r++){if(b&&r*c>bd+c)break;for(let j=cj-r;j<=cj+r;j++)for(let i=ci-r;i<=ci+r;i+=(j===cj-r||j===cj+r)?1:Math.max(1,2*r)){if(i<0||j<0||i>=n||j>=n)continue;const k=j*n+i;if(this.d[k]<need||mask&&!mask[k])continue;const X=this.x0+(i+.5)*c,Z=this.z0+(j+.5)*c,e=Math.hypot(X-x,Z-z);if(e<bd){bd=e;b={x:X,z:Z}}}}return b}
  sight(ax,az,bx,bz,need){const L=Math.hypot(bx-ax,bz-az),m=Math.ceil(L/6);for(let i=1;i<m;i++){const t=i/m;if(this.at(ax+(bx-ax)*t,az+(bz-az)*t)<need)return false}return true}
  path(ax,az,bx,bz,need,want=46){const{n,c,d,g,p,s}=this,cell=(x,z)=>Math.max(0,Math.min(n-1,((z-this.z0)/c)|0))*n+Math.max(0,Math.min(n-1,((x-this.x0)/c)|0)),A=cell(ax,az),B=cell(bx,bz),bi=B%n,bj=(B/n)|0,m=++this.mark,H=[],F=[];
    const push=(k,f)=>{let i=H.length;H.push(k);F.push(f);while(i){const q=(i-1)>>1;if(F[q]<=f)break;H[i]=H[q];F[i]=F[q];i=q}H[i]=k;F[i]=f},pop=()=>{const r=H[0],k=H.pop(),f=F.pop(),L=H.length;if(L){let i=0;for(;;){let q=2*i+1;if(q>=L)break;if(q+1<L&&F[q+1]<F[q])q++;if(F[q]>=f)break;H[i]=H[q];F[i]=F[q];i=q}H[i]=k;F[i]=f}return r},h=k=>{const i=Math.abs(k%n-bi),j=Math.abs(((k/n)|0)-bj);return c*(Math.max(i,j)+(SQ-1)*Math.min(i,j))};
    // s holds mark*2 (open) or mark*2+1 (closed)
    g[A]=0;p[A]=-1;s[A]=m*2;push(A,h(A));let ok=false,cnt=0;while(H.length&&cnt++<160000){const k=pop();if(s[k]===m*2+1)continue;s[k]=m*2+1;if(k===B){ok=true;break}const i=k%n,j=(k/n)|0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){if(!a&&!b)continue;const u=i+a,v=j+b;if(u<0||v<0||u>=n||v>=n)continue;const w=v*n+u;if(s[w]===m*2+1)continue;const q=d[w];if(w!==B&&q<need){if(q<=0||Math.hypot((u+.5)*c+this.x0-ax,(v+.5)*c+this.z0-az)>60)continue}const near=q<want?(want-q)/want:0,step=c*(a&&b?SQ:1)*(1+near*near*5+(q<need?12:0)),f=g[k]+step;if(s[w]!==m*2||f<g[w]){g[w]=f;p[w]=k;s[w]=m*2;push(w,f+h(w))}}}
    if(!ok)return null;const P=[];for(let k=B;k>=0;k=p[k])P.push({x:this.x0+(k%n+.5)*c,z:this.z0+(((k/n)|0)+.5)*c});P.reverse();P[0]={x:ax,z:az};P[P.length-1]={x:bx,z:bz};
    const Q=[P[0]];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+60);while(j>i+1&&!this.sight(P[i].x,P[i].z,P[j].x,P[j].z,Math.max(need,Math.min(26,this.at(P[i].x,P[i].z),this.at(P[j].x,P[j].z)))))j--;Q.push(P[j]);i=j}return Q}
}
const N4=[[1,0],[-1,0],[0,1],[0,-1]],KEEL=-3.4;
export class Pilot{
  constructor(world){this.w=world;const E=world.edge||{x:0,z:0,r:900};this.main=new Chart(E.x,E.z,E.r+60,8);this.home=null;this.hk=''}
  /** a little work each frame until both charts are drawn. key changes when the home island is rebuilt */
  tick(ms,key){this.main.work(this.w,ms);const h=this.w.home;if(h&&key!=null&&key!==this.hk){this.hk=key;this.hn=new Chart(h.x,h.z,Math.max(260,(h.edge?.r||190)+40),5)}if(this.hn&&this.main.ok&&this.hn.work(this.w,ms)){this.home=this.hn;this.hn=null}}
  finish(key){for(let i=0;i<3;i++)this.tick(1e9,key)}
  on(x,z){return this.home?.has(x,z)?this.home:this.main.ok&&this.main.has(x,z)?this.main:null}
  /** metres to the nearest ground that would stop a hull; a big number when unknown */
  clear(x,z){const c=this.on(x,z);return c?c.at(x,z):200}
  /** water left ahead on this heading before there is less than need metres of room */
  room(x,z,h,need=12,far=170){const s=Math.sin(h),c=Math.cos(h);for(let r=8;r<=far;r+=Math.max(6,r*.12))if(this.clear(x+s*r,z+c*r)<need)return r;return far}
  /** the best heading near the wanted one that keeps off the ground; o={h,room} */
  steer(o,x,z,h,want,need=16,far=150){const r0=this.room(x,z,want,need,far);if(r0>=far){o.h=want;o.room=this.room(x,z,h,need*.75,far);return o}let bh=want,bs=1e9;for(let k=0;k<17;k++){const a=want+(k&1?1:-1)*((k+1)>>1)*.36,r=this.room(x,z,a,need,far),s=(1-r/far)*4.2+Math.abs(wrap(a-want))*.55+Math.abs(wrap(a-h))*.42;if(s<bs){bs=s;bh=a}}o.h=bh;o.room=this.room(x,z,h,need*.75,far);return o}
  /** the nearest water with this much room, or null */
  safe(x,z,need){const c=this.on(x,z);if(!c)return{x,z};return c.at(x,z)>=need?{x,z}:c.near(x,z,need)}
  path(a,b,need){const c=this.on(a.x,a.z);if(!c||!c.has(b.x,b.z))return[{x:a.x,z:a.z},{x:b.x,z:b.z}];return c.path(a.x,a.z,b.x,b.z,need)}
  /** where a ship can lie closest to somebody ashore: {x,z,h} with h along the shore, reachable from the ship */
  alongside(p,ship,need){const c=this.on(p.x,p.z);if(!c||!c.has(ship.x,ship.z))return null;const m=c.reach(ship.x,ship.z,Math.min(need,14)),q=c.near(p.x,p.z,need,m,520);if(!q)return null;const e=8,gx=c.at(q.x+e,q.z)-c.at(q.x-e,q.z),gz=c.at(q.x,q.z+e)-c.at(q.x,q.z-e);let h=Math.atan2(gx,gz)+Math.PI/2;const to=Math.atan2(q.x-ship.x,q.z-ship.z);if(Math.abs(wrap(h-to))>Math.PI/2)h+=Math.PI;return{x:q.x,z:q.z,h:wrap(h)}}
}
/** length of what is left of a route from a point heading for waypoint i */
export const left=(P,i,x,z)=>{let L=Math.hypot(P[i].x-x,P[i].z-z);for(;i<P.length-1;i++)L+=Math.hypot(P[i+1].x-P[i].x,P[i+1].z-P[i].z);return L};
