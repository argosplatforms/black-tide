// Climbing + multi-level ground: hold queries (ledges, faces, beams), walkable surfaces, solid tests, wall hugging, vaults (agent WORLD)
import { lerp, clamp, noise2 } from './util.js';
import { registerLedge, LEDGES } from './ledge_registry.js';
const KEY=(i,j)=>(i+2048)*4096+j+2048;
/** cell bins over anything with an x/z extent; rebuilt lazily */
class Bins{
  constructor(S){this.S=S;this.m=new Map()}
  clear(){this.m.clear()}
  box(o,x0,x1,z0,z1){const S=this.S;for(let j=Math.floor(z0/S);j<=Math.floor(z1/S);j++)for(let i=Math.floor(x0/S);i<=Math.floor(x1/S);i++){const k=KEY(i,j);const l=this.m.get(k);l?l.push(o):this.m.set(k,[o])}}
  at(x,z){return this.m.get(KEY(Math.floor(x/this.S),Math.floor(z/this.S)))}
}
const EMPTY=[],_seen=new Set();let stamp=0;const N_=[0,0,0],NB=[0,0,0],X_=[0,0,0],XB=[0,0,0];
/**
 * Holds. All y are absolute (or ship-local for ship.climb).
 *  ledges {ax,ay,az,bx,by,bz,nx,nz,kind}      hand line, (nx,nz) points away from the wall
 *  faces  {x,z,y0,y1,w,nx,nz,kind,x1?,z1?,w1?,to?} strip you can climb anywhere on; x1/z1/w1 = centre and width at y1 when it leans; to = [x,y,z] where you step off at the top
 *  beams  {a,b,r,sag?,kind?}                  walk along the top
 */
export class Climb{
  constructor({ledges=[],faces=[],beams=[],hay=[],viewpoints=[]}={},env=null){this.ledges=ledges;this.faces=faces;this.beams=beams;this.hay=hay;this.viewpoints=viewpoints;this.env=env;this.dirty=true;this.n=-1;this.L=new Bins(3);this.B=new Bins(3)}
  _sync(){const n=this.ledges.length+this.faces.length*7919+this.beams.length*104729;if(!this.dirty&&n===this.n)return;this.dirty=false;this.n=n;const L=this.L,B=this.B,e=.15;L.clear();B.clear();
    for(const l of this.ledges){l.t=0;L.box(l,Math.min(l.ax,l.bx)-e,Math.max(l.ax,l.bx)+e,Math.min(l.az,l.bz)-e,Math.max(l.az,l.bz)+e)}
    for(const f of this.faces){f.t=1;const r=Math.max(f.w,f.w1||0)/2,x1=f.x1??f.x,z1=f.z1??f.z;L.box(f,Math.min(f.x,x1)-r,Math.max(f.x,x1)+r,Math.min(f.z,z1)-r,Math.max(f.z,z1)+r)}
    for(const b of this.beams){const r=Math.max(b.r,.2)+.1;B.box(b,Math.min(b.a[0],b.b[0])-r,Math.max(b.a[0],b.b[0])+r,Math.min(b.a[2],b.b[2])-r,Math.max(b.a[2],b.b[2])+r)}}
  /** one more hand line, without sorting all the others again. Called by registerLedge() */
  addLedge(l){this.ledges.push(l);if(this.dirty||this.n<0)return l;l.t=0;const e=.15;this.L.box(l,Math.min(l.ax,l.bx)-e,Math.max(l.ax,l.bx)+e,Math.min(l.az,l.bz)-e,Math.max(l.az,l.bz)+e);this.n++;return l}
  /** visit every ledge/face whose cells lie within r */
  _each(x,z,r,fn){this._sync();this._each0(x,z,r,fn)}
  _each0(x,z,r,fn){const S=3;_seen.clear();for(let j=Math.floor((z-r)/S);j<=Math.floor((z+r)/S);j++)for(let i=Math.floor((x-r)/S);i<=Math.floor((x+r)/S);i++){const l=this.L.m.get(KEY(i,j));if(l)for(const o of l)if(!_seen.has(o)){_seen.add(o);fn(o)}}}
  /** closest point of hold o to (x,y,z), written to out[0..2] */
  _pt(o,x,y,z,out){if(o.t===0){const dx=o.bx-o.ax,dz=o.bz-o.az,q=dx*dx+dz*dz,t=q>1e-6?clamp(((x-o.ax)*dx+(z-o.az)*dz)/q,0,1):.5;out[0]=o.ax+dx*t;out[1]=o.ay+(o.by-o.ay)*t;out[2]=o.az+dz*t}
    else{const h=clamp(y,o.y0,o.y1),k=(h-o.y0)/Math.max(.01,o.y1-o.y0),cx=lerp(o.x,o.x1??o.x,k),cz=lerp(o.z,o.z1??o.z,k),w=Math.max(.02,lerp(o.w,o.w1??o.w,k)/2-.12),tx=o.nz,tz=-o.nx,s=clamp((x-cx)*tx+(z-cz)*tz,-w,w);out[0]=cx+tx*s;out[1]=h;out[2]=cz+tz*s}return out}
  /** where you stand after pulling up over this hold, or null */
  topOf(o,p){if(o.t===1){if(p[1]<o.y1-1.0)return null;if(o.to)return{x:o.to[0],y:o.to[1],z:o.to[2]}}const E=this.env;if(!E)return o.t===0?{x:p[0]-o.nx*.4,y:p[1],z:p[2]-o.nz*.4}:null;const y=o.t===1?o.y1:p[1];
    for(const d of[.42,.62,.85]){const x=p[0]-o.nx*d,z=p[2]-o.nz*d,f=E.floorAt(x,z,y+.4);if(f>y-1.25&&f<y+.95&&!E.solidAt(x,f+.75,z)&&!E.solidAt(x,f+1.6,z))return{x,y:f,z}}return null}
  _grab(o,p){return{type:o.kind,src:o.t===1?'face':'ledge',ref:o,point:{x:p[0],y:p[1],z:p[2]},normal:{x:o.nx,y:0,z:o.nz},top:this.topOf(o,p)}}
  /**
   * best grab for someone whose FEET are at (x,y,z) heading dir (radians, forward = sin,cos) within r metres.
   * opts: lo/hi = allowed hold height above the feet (default .75..2.75), want = favourite height (1.9), any = ignore facing.
   * -> {type,src:'ledge'|'face'|'surface'|'rock',ref,point,normal,top:{x,y,z}|null} | null ; hands go to point, body hangs .35 out along normal
   */
  near(x,y,z,dir,r=1.1,opts=EMPTY){const lo=opts.lo??.75,hi=opts.hi??2.75,want=opts.want??1.9,only=opts.only,any=opts.any,fx=Math.sin(dir),fz=Math.cos(dir),p=N_,bp=NB,S=3;let b=null,bs=1e9;this._sync();stamp++;
    for(let j=Math.floor((z-r)/S),j1=Math.floor((z+r)/S);j<=j1;j++)for(let i=Math.floor((x-r)/S),i1=Math.floor((x+r)/S);i<=i1;i++){const l=this.L.m.get(KEY(i,j));if(l)for(let k=0;k<l.length;k++){const o=l[k];if(o.q===stamp)continue;o.q=stamp;if(only&&o.kind!==only)continue;const f=o.nx*fx+o.nz*fz;if(!any&&f>-.2)continue;this._pt(o,x,y+want,z,p);const dy=p[1]-y;if(dy<lo||dy>hi)continue;const dx=p[0]-x,dz=p[2]-z,d=Math.hypot(dx,dz);if(d>r||(!any&&dx*fx+dz*fz<-.3))continue;const s=d+Math.abs(dy-want)*.35+(1+f)*.35;if(s<bs){bs=s;b=o;bp[0]=p[0];bp[1]=p[1];bp[2]=p[2]}}}
    if(b)return this._grab(b,bp);return opts.noProbe||!this.env?null:this.env.probe(x,y,z,dir,r,lo,hi)}
  /**
   * next hold while hanging on grab g. mx = -1..1 (screen left..right facing the wall), my = -1..1 (down..up).
   */
  next(g,mx,my,reach=1.4){const n=g.normal,P=g.point,rx=n.z,rz=-n.x,l=Math.hypot(mx,my)||1,ux=mx/l,uy=my/l,tx=P.x+rx*ux*.75,ty=P.y+uy*1.15,tz=P.z+rz*ux*.75,p=X_,bp=XB;let b=null,bs=1e9;
    this._each(P.x,P.z,reach,o=>{if(o.nx*n.x+o.nz*n.z<-.35)return;this._pt(o,tx,ty,tz,p);const dx=p[0]-P.x,dy=p[1]-P.y,dz=p[2]-P.z,s=dx*rx+dz*rz;if(Math.hypot(dx,dz)>reach||Math.abs(dy)>1.95)return;const pr=s*ux+dy*uy;if(pr<.16)return;const c=Math.hypot(p[0]-tx,p[1]-ty,p[2]-tz)+(Math.hypot(dx,dy,dz)-pr)*.8;if(c<bs){bs=c;b=o;bp[0]=p[0];bp[1]=p[1];bp[2]=p[2]}});
    // nothing within arm's reach above: a leap, straight up or nearly, as far as he can throw himself
    let far=0;if(!b&&uy>.5)far=1,this._each(P.x,P.z,1.3,o=>{if(o.nx*n.x+o.nz*n.z<.3)return;this._pt(o,P.x,P.y+2.3,P.z,p);const dx=p[0]-P.x,dy=p[1]-P.y,dz=p[2]-P.z,s=dx*rx+dz*rz,h=Math.hypot(dx,dz);if(dy<1.6||dy>2.85||h>1.25||s*ux<-.3)return;const c=Math.abs(dy-1.95)+h*1.2;if(c<bs){bs=c;b=o;bp[0]=p[0];bp[1]=p[1];bp[2]=p[2]}});
    if(!b)return null;const G=this._grab(b,bp);if(far)G.far=1;return G}
  /** highest beam top at or below y within side metres of its axis -> {y,x,z,t,d,dir,b} */
  beamAt(x,y,z,side=.24,hw=.16){this._sync();const l=this.B.at(x,z);let r=null;if(l)for(const b of l){const A=b.a,C=b.b,dx=C[0]-A[0],dz=C[2]-A[2],q=dx*dx+dz*dz,t=q>1e-6?((x-A[0])*dx+(z-A[2])*dz)/q:0;if(t<-.02||t>1.02)continue;const cx=A[0]+dx*t,cz=A[2]+dz*t,d=Math.hypot(x-cx,z-cz);if(d>Math.max(b.r,hw,side*.8))continue;const h=lerp(A[1],C[1],t)-(b.sag||0)*4*t*(1-t)+b.r;if(h<=y&&(!r||h>r.y))r={y:h,x:cx,z:cz,t,d,dir:Math.atan2(dx,dz),b}}return r}
  /** low obstacle straight ahead you can vault: {x,y,z,h,depth,nx,nz,land:{x,y,z},hop} ; hop = you may also stop on top */
  rail(x,y,z,dir){return this.env?this.env.rail(x,y,z,dir):null}
}
/* ================= the world's surfaces ================= */
/** surf records: t 0 flat/ramp (hx,hz,y at -hz,y2 at +hz) 1 pitched roof (hx=half length,hz=run,y=eave,tn,hip) 2 disc/cone (r,y,tn) 3 height map (rocks) */
export function installSurfaces(world,W0,{heightAt,rockD}){
  const S=4,F=new Bins(S),C=new Bins(S),surf=W0.surf;let fn=-1,cn=-1,dirty=true;
  const sync=()=>{if(!dirty&&fn===surf.length+world.floors.length*9973&&cn===world.colliders.length)return;dirty=false;fn=surf.length+world.floors.length*9973;cn=world.colliders.length;F.clear();C.clear();
    const ob=(B,o,hx,hz,e=0)=>{const c=Math.abs(o.c??1),s=Math.abs(o.s??0),X=hx*c+hz*s+e,Z=hx*s+hz*c+e;B.box(o,o.x-X,o.x+X,o.z-Z,o.z+Z)};
    for(const f of world.floors)ob(F,f,f.hx,f.hz);for(const f of surf)f.t===2?F.box(f,f.x-f.r,f.x+f.r,f.z-f.r,f.z+f.r):f.t===3?F.box(f,f.x0,f.x0+f.n*f.cs,f.z0,f.z0+f.m*f.cs):ob(F,f,f.hx,f.hz);
    for(const c of world.colliders){if(c.hx){c._c=Math.cos(c.rot||0);c._s=Math.sin(c.rot||0);const X=c.hx*Math.abs(c._c)+c.hz*Math.abs(c._s)+.05,Z=c.hx*Math.abs(c._s)+c.hz*Math.abs(c._c)+.05;C.box(c,c.x-X,c.x+X,c.z-Z,c.z+Z)}else C.box(c,c.x-c.r-.05,c.x+c.r+.05,c.z-c.r-.05,c.z+c.r+.05)}};
  const hm=(f,x,z,A)=>{const u=(x-f.x0)/f.cs,v=(z-f.z0)/f.cs;if(u<0||v<0||u>=f.n||v>=f.m)return NaN;const i=u|0,j=v|0,a=u-i,b=v-j,o=j*(f.n+1)+i,p=A[o],q=A[o+1],r=A[o+f.n+1],s=A[o+f.n+2];const h=(p+(q-p)*a)*(1-b)+(r+(s-r)*a)*b;if(h===h)return h;let S=0,W=0;const t=(e,w)=>{if(e===e){S+=e*w;W+=w}};t(p,(1-a)*(1-b));t(q,a*(1-b));t(r,(1-a)*b);t(s,a*b);return W>.3?S/W:NaN}; // NaN outside the rock
  const top=(f,x,z)=>{if(f.t===3)return hm(f,x,z,f.H);const dx=x-f.x,dz=z-f.z;if(f.t===2){const d=dx*dx+dz*dz;return d>f.r*f.r?NaN:f.y+(f.tn?(f.r-Math.sqrt(d))*f.tn:0)}const lx=Math.abs(dx*f.c-dz*f.s),lz=dx*f.s+dz*f.c;if(lx>f.hx||Math.abs(lz)>f.hz)return NaN;if(f.t!==1)return lerp(f.y,f.y2,(lz/f.hz+1)*.5);
    let b=f.hz-Math.abs(lz);if(f.th){const q=b/f.hz;if(lx>f.hx*(1-.228*q*q))return NaN;return f.y+b*f.tn-.12*Math.sin(q*3.1416)}if(f.hip)b=Math.min(b,f.hx-lx);b*=f.tn;return f.y+(f.cap&&b>f.cap?f.cap:b)};
  world.lastSurf=null;
  /** highest walkable surface no more than .55 above y. If the way is blocked by rising ground or rock the return value is above y+.55: treat it as a wall */
  const floorAt=world.floorAt=(x,z,y)=>{sync();const Y=y+.55,t=heightAt(x,z);let h=t,wall=-1e9;world.lastSurf=null;const l=F.at(x,z);
    if(l)for(let i=0;i<l.length;i++){const f=l[i];if(f.on===false)continue;const q=top(f,x,z);if(!(q>h))continue;if(q<=Y){h=q;world.lastSurf=f}else if(f.t===3&&hm(f,x,z,f.L)<Y+1.05)wall=Math.max(wall,q)}
    const b=climb.beamAt(x,Y,z,.34);if(b&&b.y>h){h=b.y;world.lastSurf=b.b}
    if(rockD){const r=rockTop(x,Y,z,h);if(r===Infinity)wall=Math.max(wall,Y+1.5);else if(r>h){h=r;world.lastSurf='rock'}if(wall<-1e8&&h>-3&&h>Y-1.2&&!rockD.out(x,h+1.4,z)&&rockD(x,h+1.4,z)<-.04)wall=Y+1.5}
    return wall>Y?wall:h};
  /** first rock surface below Y in the cave massif; Infinity when Y is already inside it */
  function rockTop(x,Y,z,h){if(rockD.out(x,Y,z)&&rockD.out(x,h,z))return-1e9;Y=Math.min(Y,45.9);let d=rockD(x,Y,z);if(d<0)return Infinity;let y=Y;for(let i=0;i<70&&y>h;i++){y-=Math.max(.05,Math.min(d*.6,2));d=rockD(x,y,z);if(d<=.03)return y+.02}return-1e9}
  const rockAt=(x,y,z)=>{if(heightAt(x,z)>y)return true;if(rockD&&rockD(x,y,z)<0)return true;sync();const l=F.at(x,z);if(l)for(const f of l)if(f.t===3&&hm(f,x,z,f.H)>y&&hm(f,x,z,f.L)<y)return true;return false};
  world.rockAt=rockAt;
  const inC=(c,x,z,e=0)=>{const X=x-c.x,Z=z-c.z;return c.hx?Math.abs(X*c._c-Z*c._s)<c.hx+e&&Math.abs(X*c._s+Z*c._c)<c.hz+e:X*X+Z*Z<(c.r+e)*(c.r+e)};
  /** inside a wall, building, roof space, rock or terrain. min: ignore colliders thinner than this (camera: .3) */
  const solidAt=world.solidAt=(x,y,z,min=0)=>{if(rockAt(x,y,z))return true;const l=C.at(x,z);if(l)for(const c of l)if(y<(c.y1??999)&&y>(c.y0??-99)&&(c.hx?Math.max(c.hx,c.hz):c.r)>=min&&inC(c,x,z))return true;const f=F.at(x,z);if(f)for(const s of f)if(s.t===1&&y>s.y-.1&&y<top(s,x,z)-.12)return true;return false};
  /** 0..1 fraction of the segment that is clear (camera boom, sight lines) */
  world.clearTo=(ax,ay,az,bx,by,bz,min=.3)=>{const L=Math.hypot(bx-ax,by-ay,bz-az),n=Math.max(2,Math.ceil(L/.22));for(let i=1;i<=n;i++){const k=i/n;if(solidAt(lerp(ax,bx,k),lerp(ay,by,k),lerp(az,bz,k),min))return(i-1)/n}return 1};
  /** can a person (r .34, 1.7 tall) stand here */
  world.standAt=(x,y,z,r=.3)=>{sync();const l=C.at(x,z);if(l)for(const c of l)if(y<(c.y1??999)-.25&&y+1.6>(c.y0??-99)&&inC(c,x,z,r))return false;for(let j=-1;j<2;j+=2)for(const q of[C.at(x+j*r,z),C.at(x,z+j*r)])if(q&&q!==l)for(const c of q)if(y<(c.y1??999)-.25&&y+1.6>(c.y0??-99)&&inC(c,x,z,r))return false;return !rockAt(x,y+.8,z)&&!rockAt(x,y+1.55,z)};
  const grabS=(x,y,z,fx,fz,ty,tx,tz,src,kind)=>({type:kind,src,ref:null,point:{x,y:Math.min(ty,y),z},normal:{x:-fx,y:0,z:-fz},top:{x:tx,y:ty,z:tz}});
  /** the free edges of one built surface: crates, blocks, quays, floors without a rail, round towers. What has a wall on it or a floor beside it is no edge */
  const known=new WeakSet();const edges=f=>{let n=0;const real=(x,y,z,nx,nz)=>floorAt(x+nx*.32,z+nz*.32,y-.05)<y-.42&&!solidAt(x+nx*.34,y-.25,z+nz*.34)&&!solidAt(x-nx*.25,y+.7,z-nz*.25);
    const E=(a,b,nx,nz,kind)=>{let k=0;for(const t of[.2,.5,.8])if(real(lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t),nx,nz))k++;if(k>1&&Math.hypot(b[0]-a[0],b[2]-a[2])>.25){registerLedge({kind,on:climb,a,b,out:[nx,nz],auto:1}).of=f;n++}};
    if(f.a&&f.b){/* a beam */if(f.sag||f.r<.07)return 0;const dx=f.b[0]-f.a[0],dz=f.b[2]-f.a[2],l=Math.hypot(dx,dz);if(l>.3)for(const s of[-1,1]){const nx=s*dz/l,nz=-s*dx/l,q=p=>[p[0]+nx*f.r,p[1]+f.r,p[2]+nz*f.r];registerLedge({kind:'beam',on:climb,a:q(f.a),b:q(f.b),out:[nx,nz],auto:1}).of=f;n++}return n}
    const kind=f.tag==='tile'||f.tag==='thatch'?'roof':f.tag==='cloth'?'awning':'wall';
    if(f.t===2){if(f.tn>1)return 0;const N=10;for(let i=0;i<N;i++){const a=i/N*6.2832,b=(i+1)/N*6.2832,m=(a+b)/2,q=a=>[f.x+Math.sin(a)*f.r,f.y,f.z+Math.cos(a)*f.r];E(q(a),q(b),Math.sin(m),Math.cos(m),kind)}return n}
    if(!f.hx||f.t>0)return 0;const c=f.c??1,s=f.s??0,W=(lx,lz,y)=>[f.x+lx*c+lz*s,y,f.z-lx*s+lz*c],y2=f.y2??f.y;for(const k of[-1,1]){const y=k<0?f.y:y2;E(W(-f.hx,k*f.hz,y),W(f.hx,k*f.hz,y),k*s,k*c,kind);E(W(k*f.hx,-f.hz,f.y),W(k*f.hx,f.hz,y2),k*c,-k*s,kind)}return n};
  const env={floorAt,solidAt,
    /** no authored hold: feel for the edge of any surface (crates, walls, rocks), then for bare rock */
    probe(x,y,z,dir,r,lo,hi){const g=this.feel(x,y,z,dir,r,lo,hi);if(!g||world.climbRock)return g;if(g.src==='rock')return null;/* a cliff you can only step onto, not scale */
      if(g.type==='cliff'){if(g.top.y-y>1.45)return null;const n=g.normal,b=floorAt(g.point.x+n.x*.30,g.point.z+n.z*.30,y+.1);return b<g.top.y-.34?g:null/* a slope is no edge */}
      // something built: its edges are entered in the registry the first time a hand feels for them, and only what is in there holds
      const s=g.surf;if(!s||known.has(s))return null;known.add(s);if(!edges(s))return null;return climb.near(x,y,z,dir,r,{lo,hi,noProbe:1})},
    feel(x,y,z,dir,r,lo,hi){const fx=Math.sin(dir),fz=Math.cos(dir);for(let d=.3;d<=r+.31;d+=.15){const X=x+fx*d,Z=z+fz*d,f=floorAt(X,Z,y+hi-.55);if(f>=y+lo&&f<=y+hi&&world.standAt(X+fx*.12,f,Z+fz*.12,.2)&&!solidAt(x,f+.9,z)){floorAt(X,Z,f+.02);const G=grabS(X-fx*.1,f,Z-fz*.1,fx,fz,f,X+fx*.15,Z+fz*.15,'surface',world.lastSurf==='rock'||world.lastSurf&&world.lastSurf.t===3||!world.lastSurf?'cliff':'edge');G.surf=G.type==='edge'?world.lastSurf:null;return G}}
      for(let d=.2;d<=r;d+=.12){const X=x+fx*d,Z=z+fz*d,h=y+1.6;if(!rockAt(X,h,Z))continue;const e=.35;let nx=0,nz=0;for(let i=0;i<8;i++){const a=i*.7854,s=Math.sin(a),c=Math.cos(a);if(!rockAt(X+s*e,h,Z+c*e)){nx+=s;nz+=c}}const n=Math.hypot(nx,nz);if(n<.5){nx=-fx;nz=-fz}else{nx/=n;nz/=n}return{type:'cliff',src:'rock',ref:null,point:{x:X-fx*.08,y:h,z:Z-fz*.08},normal:{x:nx,y:0,z:nz},top:null}}return null},
    rail(x,y,z,dir){sync();const fx=Math.sin(dir),fz=Math.cos(dir),hit=(X,Z)=>{const l=C.at(X,Z);let h=-9;if(l)for(const c of l)if((c.y0??-99)<y+.7&&(c.y1??99)>y+.4&&inC(c,X,Z))h=Math.max(h,c.y1??99);return h};
      for(let d=.2;d<=1.15;d+=.1){let X=x+fx*d,Z=z+fz*d,h=hit(X,Z);if(h<0&&h<y)continue;let mh=h,q=d;for(;q<d+1.35;q+=.1){const e=hit(x+fx*q,z+fz*q);if(e<y)break;mh=Math.max(mh,e)}const k=mh-y;if(k<.45||k>1.3)return null;const hop=q-d>.35;if(q>=d+1.3)return null;const lx=x+fx*(q+.4),lz=z+fz*(q+.4),f=floorAt(lx,lz,y+.2);if(!world.standAt(lx,f,lz,.22))return null;return{x:X,y:mh,z:Z,h:k,depth:q-d,nx:-fx,nz:-fz,land:{x:lx,y:f,z:lz},hop}}return null}};
  const climb=world.climb=new Climb({ledges:W0.ledges,faces:W0.faces,beams:W0.beams},env);
  /** Every roof can be caught by its edge. Most builders lay a hand line along the eaves, some forgot the gable ends or the whole roof: what is missing is added here, once, from the surface itself.
   *  Without it he hung on the string course or the window sill below and there was nothing above to reach for */
  let en=0,fn0=0;const roofs=new WeakSet(),sync0=climb._sync.bind(climb);climb._sync=()=>{const nf=world.floors.length;if(en>surf.length||fn0>nf){const all=new Set(surf);for(const f of world.floors)all.add(f);for(const b of W0.beams)all.add(b);const L=W0.ledges;let k=0;for(let i=0;i<L.length;i++)if(!L[i].of||all.has(L[i].of))L[k++]=L[i];L.length=k;climb.dirty=true;en=-1}fn0=nf;if(en!==surf.length){en=surf.length;sync0();const add=[],q=[0,0,0];
      for(let i=0;i<surf.length;i++){const f=surf[i];if(roofs.has(f))continue;roofs.add(f);if(f.on===false||f.t>1||f.t===0&&f.tag!=='tile'&&f.tag!=='thatch'||!f.hx||f.hz<.45||f.hx<.45)continue;
        const W=(lx,lz,y)=>[f.x+lx*f.c+lz*f.s,y,f.z-lx*f.s+lz*f.c],E=(a,b,nx,nz)=>{const A=W(...a),B=W(...b);if(Math.hypot(B[0]-A[0],B[2]-A[2])>.6)add.push({ax:A[0],ay:A[1],az:A[2],bx:B[0],by:B[1],bz:B[2],nx:nx*f.c+nz*f.s,nz:-nx*f.s+nz*f.c,of:f})},e=.04;
        if(f.t===1){for(const s of[-1,1])E([-f.hx+e,s*f.hz,f.y],[f.hx-e,s*f.hz,f.y],0,s);const rise=f.hz*f.tn,cp=f.cap&&f.cap<rise?f.cap:rise,zb=f.hz-cp/f.tn;for(const s of[-1,1])if(f.hip)E([s*f.hx,-f.hz+e,f.y],[s*f.hx,f.hz-e,f.y],s,0);else if(!f.th)for(const k of[-1,1])E([s*f.hx,k*f.hz,f.y+.02],[s*f.hx,k*Math.max(.05,zb),f.y+cp],s,0)}
        else{const Y=z=>lerp(f.y,f.y2,(z/f.hz+1)*.5);for(const s of[-1,1]){E([-f.hx+e,s*f.hz,Y(s*f.hz)],[f.hx-e,s*f.hz,Y(s*f.hz)],0,s);E([s*f.hx,-f.hz+e,Y(-f.hz)],[s*f.hx,f.hz-e,Y(f.hz)],s,0)}}}
      for(const l of add){let has=false,open=0;for(const t of[.25,.5,.75]){const x=lerp(l.ax,l.bx,t),y=lerp(l.ay,l.by,t),z=lerp(l.az,l.bz,t);climb._each0(x,z,.5,o=>{if(o.t===1||o.nx*l.nx+o.nz*l.nz<.7)return;climb._pt(o,x,y,z,q);if(Math.abs(q[1]-y)<.40&&Math.hypot(q[0]-x,q[2]-z)<.45)has=true});
          // room for him outside, and something to stand on inside
          if(!solidAt(x+l.nx*.36,y-.6,z+l.nz*.36)&&!solidAt(x+l.nx*.36,y-1.3,z+l.nz*.36)&&y-heightAt(x,z)>1)open++}if(!has&&open>1)registerLedge({kind:'roof',on:climb,a:[l.ax,l.ay,l.az],b:[l.bx,l.by,l.bz],out:[l.nx,l.nz],auto:1}).of=l.of}}sync0()};
  /** nearest flat wall to put your back to: {x,z,nx,nz,ax,az,bx,bz,ca,cb,h}; a/b are the wall's ends (a = your left with your back to it), ca/cb true where that end is a real corner you can peek round */
  world.hugAt=(x,y,z,r=1.1)=>{sync();let b=null,bd=r;_seen.clear();for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const l=C.at(x+i*r,z+j*r);if(l)for(const c of l){if(_seen.has(c))continue;_seen.add(c);if(!c.hx||(c.y1??99)<y+1.45||(c.y0??-9)>y+.5)continue;const X=x-c.x,Z=z-c.z,lx=X*c._c-Z*c._s,lz=X*c._s+Z*c._c;
        for(let k=0;k<4;k++){const ax=k<2,s=k%2?1:-1,h=ax?c.hz:c.hx,o=(ax?lx:lz)*s-(ax?c.hx:c.hz),u=ax?lz:lx;if(h<.55||o<-.12||Math.abs(u)>h+.15)continue;const d=Math.max(0,o);if(d<bd){bd=d;b={c,ax,s,h,u:clamp(u,-h,h)}}}}}
    if(!b)return null;const{c,ax,s,h,u}=b,W=(p,q)=>({x:c.x+p*c._c+q*c._s,z:c.z-p*c._s+q*c._c}),at=q=>ax?W(s*c.hx,q):W(q,s*c.hz),n=ax?{x:s*c._c,z:-s*c._s}:{x:s*c._s,z:s*c._c};let P=at(u),A=at(-h),B=at(h);const tx=-n.z,tz=n.x;if((B.x-A.x)*tx+(B.z-A.z)*tz<0){const t=A;A=B;B=t}
    const open=(E,q)=>{const X=E.x+q*tx*.45,Z=E.z+q*tz*.45;return!solidAt(X-n.x*.15,y+1.1,Z-n.z*.15)&&!solidAt(X+n.x*.3,y+1.1,Z+n.z*.3)};
    return{x:P.x,z:P.z,nx:n.x,nz:n.z,ax:A.x,az:A.z,bx:B.x,bz:B.z,ca:open(A,-1),cb:open(B,1),h:(c.y1??99)-y}};
  /** colliders whose box comes within r of (x,z): the same objects as world.colliders, from the grid. The returned array is reused by the next call */
  const NC=[];world.collidersNear=(x,z,r=.6)=>{sync();NC.length=0;const i0=Math.floor((x-r)/S),i1=Math.floor((x+r)/S),j0=Math.floor((z-r)/S),j1=Math.floor((z+r)/S);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const l=C.m.get(KEY(i,j));if(l)for(const c of l)if(i0===i1&&j0===j1||!NC.includes(c))NC.push(c)}return NC};
  world.surfDirty=()=>{dirty=true;climb.dirty=true};world._surfTop=top;return climb}
/** rasterise a rock mesh (already placed: M = its world matrix) into a top/bottom height map */
export function heightMap(g,M){const p=g.attributes.position,n=p.count,e=M.elements,X=new Float32Array(n),Y=new Float32Array(n),Z=new Float32Array(n);let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,a0=1e9,a1=-1e9;for(let i=0;i<n;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i),x=X[i]=e[0]*a+e[4]*b+e[8]*c+e[12],y=Y[i]=e[1]*a+e[5]*b+e[9]*c+e[13],z=Z[i]=e[2]*a+e[6]*b+e[10]*c+e[14];if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z;if(y<a0)a0=y;if(y>a1)a1=y}
  const w=Math.max(x1-x0,z1-z0);if(w<1.5||a1-a0<.8)return null;const cs=clamp(w/36,.22,.6),N=Math.ceil((x1-x0)/cs),K=Math.ceil((z1-z0)/cs),W=N+1,H=new Float32Array(W*(K+1)).fill(NaN),L=new Float32Array(W*(K+1)).fill(NaN),ix=g.index?g.index.array:null,m=ix?ix.length:n;
  for(let t=0;t<m;t+=3){const a=ix?ix[t]:t,b=ix?ix[t+1]:t+1,c=ix?ix[t+2]:t+2,ax=X[a],az=Z[a],bx=X[b],bz=Z[b],cx=X[c],cz=Z[c],D=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);if(Math.abs(D)<1e-9)continue;const i0=Math.ceil((Math.min(ax,bx,cx)-x0)/cs-.02),i1=Math.floor((Math.max(ax,bx,cx)-x0)/cs+.02),j0=Math.ceil((Math.min(az,bz,cz)-z0)/cs-.02),j1=Math.floor((Math.max(az,bz,cz)-z0)/cs+.02);
    for(let j=Math.max(0,j0);j<=Math.min(K,j1);j++)for(let i=Math.max(0,i0);i<=Math.min(N,i1);i++){const x=x0+i*cs-ax,z=z0+j*cs-az,u=(x*(cz-az)-(cx-ax)*z)/D,v=((bx-ax)*z-x*(bz-az))/D;if(u<-.03||v<-.03||u+v>1.03)continue;const y=Y[a]+(Y[b]-Y[a])*u+(Y[c]-Y[a])*v,o=j*W+i;if(!(H[o]>=y))H[o]=y;if(!(L[o]<=y))L[o]=y}}
  return{t:3,x0,z0,cs,n:N,m:K,H,L,x:(x0+x1)/2,z:(z0+z1)/2,y:a0}}
/* ================= going over things ================= */
/** What lies ahead that a man can put his hand on and go over, for people on land and on a deck. E: {top(x,z,y) -> height of whatever blocks him there, Infinity for a wall, floor(x,z,y) -> ground or null, stand(x,y,z,r), wet(x,z,f)}
 *  -> {x,y,z of the near edge, a the way over, d how far off it is, h, depth, hl, hr: [height, distance] of the edge before his left and right hand, lands: [{s past the far edge, f height against his feet}], side: 1 when only his right has room (legs go right, left hand on top), -1 the other way round, tight: neither has much} */
export function vaultProbe(E,x,y,z,a,o={}){const see=o.see||1.5,maxD=o.depth||2.3,maxH=o.h||1.22;
  const go=(a,see)=>{const s=Math.sin(a),c=Math.cos(a),at=(q,l=0)=>[x+s*q+c*l,z+c*q-s*l];
    // the ground he runs on may rise and fall by itself
    const edge=(l,lim)=>{let b=y,q=.10;for(;q<=lim;q+=.07){const[X,Z]=at(q,l),t=E.top(X,Z,b);if(t>b+.30){let lo=q-.07,hi=q;for(let i=0;i<4;i++){const m=(lo+hi)/2,[U,W]=at(m,l);E.top(U,W,b)>b+.30?hi=m:lo=m}return{d:hi,b,t}}const f=E.floor(X,Z,b+.05);if(f==null||f<b-.55)return null;if(f>b-.5&&f<b+.35)b=f}return null};
    return{s,c,at,edge,e:edge(0,see)}};
  let G=go(a,see),e=G.e;if(!e||e.t===Infinity)return null;
  // how the edge lies: feel for it before either shoulder; slantwise he turns a little towards it
  let L=G.edge(.24,see+.4),R=G.edge(-.24,see+.4),an=L&&R?Math.atan2(L.d-R.d,.48):0;if(Math.abs(an)>.96)an=0;if(Math.abs(an)>.38){const a2=a-Math.sign(an)*(Math.abs(an)-.30),H=go(a2,see+.2);if(H.e&&H.e.t!==Infinity){a=a2;G=H;e=H.e;L=G.edge(.24,see+.5);R=G.edge(-.24,see+.5)}}
  const{at}=G,d=e.d,b=e.b;/* the ground goes on rising or falling behind it as it did before it */const sl=(()=>{const[X,Z]=at(Math.max(-.2,d-1.1)),f=E.floor(X,Z,y+.3);return f==null?0:Math.max(-.6,Math.min(.6,(b-f)/(d-Math.max(-.2,d-1.1)+.001)))})(),k=Math.abs(sl)>.05?sl:0;let hm=0,q=d+.03,far=0,gap=0;for(;q<=d+maxD+.6;q+=.07){const[X,Z]=at(q),t=E.top(X,Z,b);if(t===Infinity){if(!far)return null;break}if(t>b+k*(q-d)+.30){if(far&&q-far>.50)break;hm=Math.max(hm,t);far=q;gap=0}else if((gap+=.07)>.55)break}
  const depth=far-d+.035,h=hm-y;if(h<.30||hm-b>maxH||h>maxH+.42||h<(hm-b)-.75)return null;const deep=depth>maxD;
  // nothing over the top, on either side of him?
  const block=l=>{for(let u=d-.1;u<=far+.35;u+=.25){const[X,Z]=at(u,l);if(E.hit(X,hm+.45,Z)||E.hit(X,hm+.95,Z))return true}return false};if(block(0))return null;const bl=block(.38),br=block(-.38);if(bl&&br)return null;const wl=bl||block(.66),wr=br||block(-.66);
  const lands=[];let pf=null;if(!deep)for(let s=.10;s<=2.75;s+=.12){const[X,Z]=at(far+s);const f=E.floor(X,Z,Math.max(b,pf??-99)+.10);if(f==null)break;const t=E.top(X,Z,f);if(t>f+.30||E.hit(X,f+1.3,Z))break;if(pf!=null&&f>pf+.34)break;/* lower is a drop behind it, that is allowed */pf=f;if(s>=.42&&f-y>-2.6&&f-b<.45&&f-y<1.1&&!E.wet?.(X,Z,f)&&E.stand(X,f,Z,.27))lands.push({s,f:f-y})}
  // room to stop on top
  let up=null;if(depth>.75){const[X,Z]=at(d+Math.min(.62,depth-.30)),f=E.floor(X,Z,hm+.05);if(f!=null&&Math.abs(f-hm)<.20&&E.stand(X,f,Z,.20))up={s:Math.min(.62,depth-.30),f:f-y}}
  const tp=(l,g)=>{if(!g||g.t===Infinity)return null;const[X,Z]=at(g.d+Math.min(.16,depth*.45),l),t=E.top(X,Z,b);return t===Infinity||t<b+.30?null:[t-y,g.d]},[X,Z]=at(d);
  return{x:X,y:hm,z:Z,a,d,h,depth,hl:tp(.24,L),hr:tp(-.24,R),lands,up,side:wl===wr?0:wl?1:-1,tight:wl&&wr}}
/** the same questions, asked of a deck. L: her solids (axis-aligned boxes and rounds), all in her own space */
export function deckEnv(sh,L){const hx=(c,x,z,e=0)=>c.hx?Math.abs(x-c.x)<c.hx+e&&Math.abs(z-c.z)<c.hz+e:(x-c.x)*(x-c.x)+(z-c.z)*(z-c.z)<(c.r+e)*(c.r+e),fl=(x,z,y)=>{const f=sh.floorAt(x,z,y);return f==null||f<-50?null:f};
  return{top(x,z,y){let h=-99;for(const c of L){if(c.part&&!sh.mine||!hx(c,x,z))continue;const y0=c.y0??-99,y1=c.y1??99;if(y0>y+.85||y1<y+.28)continue;if(y1>y+1.5)return Infinity;h=Math.max(h,y1)}const f=fl(x,z,y+.72);return f==null?h:f>y+1.30?Infinity:Math.max(h,f)},floor:fl,
    stand(x,y,z,r){for(const c of L)if(y<(c.y1??99)-.25&&y+1.6>(c.y0??-99)&&hx(c,x,z,r))return false;for(let i=0;i<4;i++){const f=fl(x+(i<2?(i?r:-r):0),z+(i<2?0:i>2?r:-r),y);if(f==null||Math.abs(f-y)>.36)return false}return true},hit:(x,y,z)=>L.some(c=>y>(c.y0??-99)&&y<(c.y1??99)&&hx(c,x,z)),wet:()=>false}}
/** the same questions, asked of the land */
export function landEnv(world){return{top(x,z,y){let h=-99;for(const c of world.collidersNear(x,z,.02)){const X=x-c.x,Z=z-c.z,co=Math.cos(c.rot||0),si=Math.sin(c.rot||0);if(c.hx?Math.abs(X*co-Z*si)>c.hx||Math.abs(X*si+Z*co)>c.hz:X*X+Z*Z>c.r*c.r)continue;const y0=c.y0??-99,y1=c.y1??999;if(y0>y+.85||y1<y+.28)continue;if(y1>y+1.5)return Infinity;h=Math.max(h,y1)}
    const f=world.floorAt(x,z,y+.72);if(f>y+1.30)return Infinity;return Math.max(h,f)},floor:(x,z,y)=>world.floorAt(x,z,y),stand:(x,y,z,r)=>world.standAt(x,y,z,r),hit:(x,y,z)=>world.solidAt(x,y,z),wet:(x,z,f)=>f<.05&&world.heightAt(x,z)<-.25}}
