// What a body does on an edge: how it flies there, how it swings when it catches it, how it kicks off the wall, and what its boots find.
// main.js says where he goes; here is how. The pose reads h.hg (human_act.js, A.hang): numbers only, one record for each figure, nothing made anew.
import { clamp, lerp, smooth } from './util.js';
const {sin,cos,hypot,min,max,abs}=Math;
/** n counts catches. f l u: how fast he came in (to the wall, to his left, up). d: hands to body. wz: wall to body where the boots are, null: none there. fl fr: a sill or beam under each boot, null: plain wall */
const HG=h=>h.hg||(h.hg={n:0,f:0,l:0,u:0,big:0,d:.36,wz:.36,fl:null,fr:null,x:0,y:0,z:0,r:null,t:0});
/** he has got hold of it: his speed goes into the swing. H: how the ship lies, 0 on land */
export function caught(h,C,P,H=0){const g=HG(h),c=cos(H),n=sin(H),x=(P.vx||0)*c-(P.vz||0)*n,z=(P.vx||0)*n+(P.vz||0)*c,s=sin(C.yaw),k=cos(C.yaw);g.f=clamp(x*s+z*k,-3,6);g.l=clamp(x*k-z*s,-4,4);g.u=clamp(P.vy||0,-7,5);g.big=1;g.n++;g.r=null;C.v0=[x,P.vy||0,z];C.kick=0}
/** where the hold lies from him, for the reaching hands */
export const reachFor=C=>{const X=C.go.x-C.from.x,Z=C.go.z-C.from.z,c=cos(C.yaw),s=sin(C.yaw);return{dur:C.gd,dx:X*c-Z*s,dy:C.go.y-C.from.y,dz:X*s+Z*c}};
/** how long to the next hold; far up it is a kick off the wall */
export function leapTime(C){const dy=C.go.y-C.from.y,d=C.from.distanceTo(C.go);C.v0=null;C.kick=dy>.95?1:0;return C.kick?clamp(.34+.15*d,.44,.72):clamp(.20+.24*d,.28,.58)}
/** one step of the way there. A catch goes on with the speed he had; a kick gathers in the knees, then throws him up */
export function fly(C,p){const u=C.k,a=C.from,b=C.go;if(C.v0){const T=C.gd,u2=u*u,u3=u2*u,h1=u3-2*u2+u,e=3*u2-2*u3,m=(v,d)=>clamp(v*T,-abs(d)*3-.12,abs(d)*3+.12);p.set(lerp(a.x,b.x,e)+h1*m(C.v0[0],b.x-a.x),lerp(a.y,b.y,e)+h1*m(C.v0[1],b.y-a.y),lerp(a.z,b.z,e)+h1*m(C.v0[2],b.z-a.z));return}
  if(C.kick){const w=smooth(0,.16,u)*(1-smooth(.18,.34,u)),v=clamp((u-.24)/.72,0,1),e=v<=0?0:1-(1-v)*(1-v)*(1-.35*v),s=smooth(.22,.95,u),o=.16*sin(Math.PI*clamp((u-.25)/.7,0,1));p.set(lerp(a.x,b.x,s)-sin(C.yaw)*o,lerp(a.y,b.y,e)-.10*w,lerp(a.z,b.z,s)-cos(C.yaw)*o);return}
  const e=u*u*(3-2*u);p.set(lerp(a.x,b.x,e),lerp(a.y,b.y,e)+sin(e*Math.PI)*.04,lerp(a.z,b.z,e))}
/** there: what is left of it goes into the swing */
export function arrived(h,C){const g=HG(h);if(C.v0){C.v0=null;return}g.f=C.kick?1.7:.35;g.u=C.kick?1.5:.4;g.l=0;g.big=C.kick;g.n++;g.r=null;C.kick=0}
let F_=null,fy_=0,fx_=0,fz_=0,nx_=0,nz_=0,fb=9;const pt=[0,0,0];
const foot_=o=>{if(o.t!==0||o.nx*nx_+o.nz*nz_<.8||o.kind==='awning')return;F_._pt(o,fx_,fy_,fz_,pt);const q=pt[1]-fy_;if(q<-.38||q>.40||hypot(pt[0]-fx_,pt[2]-fz_)>.20)return;const e=abs(q);if(e<fb){fb=e;foot_.y=pt[1]}};
/** what the boots find at this place; asked again only when he has moved on. E: {solidAt} of the land, null on a ship */
export function feel(h,C,p,K,E,dt){const G=HG(h),g=C.g;if(!g)return;G.t-=dt;if(G.r===g.ref&&hypot(p.x-G.x,p.y-G.y,p.z-G.z)<.14&&G.t>0)return;G.r=g.ref;G.x=p.x;G.y=p.y;G.z=p.z;G.t=.5;G.d=.36;G.fl=G.fr=null;const n=g.normal,o=g.ref;
  if(o&&o.foot===false||!E){G.wz=null;if(!E)return}else{let w=null;for(let d=.16;d<.84&&w==null;d+=.06)if(E.solidAt(p.x-n.x*d,p.y+.62,p.z-n.z*d)||E.solidAt(p.x-n.x*d,p.y+.36,p.z-n.z*d))w=d-.03;G.wz=w==null?null:max(.30,w)}
  const wz=G.wz??.36;F_=K;nx_=n.x;nz_=n.z;fy_=p.y+.48;for(let i=0;i<2;i++){const s=i?-.15:.15;/* his left is +x of the body: along (cos yaw, -sin yaw) */fx_=p.x-n.x*wz+cos(C.yaw)*s;fz_=p.z-n.z*wz-sin(C.yaw)*s;fb=9;K._each0(fx_,fz_,.3,foot_);if(fb<9){const y=foot_.y-p.y;if(i)G.fr=y;else G.fl=y}}
  if(G.wz==null&&(G.fl!=null||G.fr!=null))G.wz=.40}
/** on a ship's side under her rail. railX: how far out the edge is that his hands lie on, |x|: where he hangs */
export function side(h,C,x,railX){const g=HG(h);g.wz=.33;g.fl=g.fr=null;g.d=clamp(abs(x)-railX,.22,.60);g.r=null}
/** the boards that spread the shrouds stand out from her side: he climbs round them, not through. -1, 0, 1 as if the player pressed A or D */
export function clearWay(C,s){const L=s.climb?.faces,g=C.x<0?-1:1;if(L)for(let i=0;i<L.length;i++){const f=L[i];if(f.part!=='shrouds'||f.side!==g||f.y0<-50)continue;const d=C.z-f.z,h=f.w/2+.95;if(abs(d)<h)return d<0?g:-g}return 0}
