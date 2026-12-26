// Laying one ship against another on the grapple lines: one law from the first pull to the fenders. A spring that is exactly damped enough never overshoots,
// so there is no moment where the speed jumps. Plain numbers, no scene.
const {min,max,abs,sin,cos,hypot,PI}=Math,clamp=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{a%=2*PI;return a>PI?a-2*PI:a<-PI?a+2*PI:a};
/** one step of a critically damped spring from x to 0. o[k] is its speed. returns the new x. t: how long it takes about, vm: top speed */
export const damped=(x,o,k,t,vm,dt)=>{const w=2/t,q=w*dt,e=1/(1+q+.48*q*q+.235*q*q*q),m=vm*t,c=clamp(x,-m,m),a=(o[k]+w*c)*dt,n=x-c+(c+a)*e;o[k]=(o[k]-w*a)*e;return n};
/** where the hauled ship e belongs beside the still one b: decided once, kept until the lines go */
export function berth(e,b,gap){const dx=e.pos.x-b.pos.x,dz=e.pos.z-b.pos.z,c=cos(b.h),n=sin(b.h),x=dx*c-dz*n,z=dx*n+dz*c;return{s:x>0?1:-1,z:clamp(z,-5,5),r:abs(wrap(e.h-b.h))<PI/2?0:PI,gap,x,l:z,a:0,vx:0,vz:0,va:0,t:0,far:hypot(x,z),near:0}}
/** one frame of hauling. q from berth(), pull: metres a second the hands manage, w: 0..1 how much of it b has to move. Returns q; q.at is true once she lies on the fenders */
const D={dx:0,dz:0,dh:0,bx:0,bz:0,bh:0};
export function haul(q,e,b,dt,pull,w){q.t+=dt;const c=cos(b.h),n=sin(b.h),dx=e.pos.x-b.pos.x,dz=e.pos.z-b.pos.z,x=dx*c-dz*n,z=dx*n+dz*c,X=q.s*q.gap,ex=x-X,ez=z-q.z,ea=wrap(e.h-b.h-q.r);
  /* the lines come taut first, then she starts to come */const up=min(1,q.t/2.6),k=up*up*(3-2*up),vm=max(.05,pull*k);
  // she turns early, so that her side and not her bow comes in; until she lies parallel she is kept a little off
  const off=q.s*min(9,abs(sin(ea))*10)*clamp(abs(ex)/14,0,1),nx=damped(ex-off,q,'vx',1.9,vm,dt)+off,nz=damped(ez,q,'vz',2.3,vm*.8,dt),na=damped(ea,q,'va',2.0,.34*k+.001,dt);
  const lx=X+nx-x,lz=q.z+nz-z;D.dx=lx*c+lz*n;D.dz=-lx*n+lz*c;D.dh=na-ea;e.pos.x+=D.dx*(1-w);e.pos.z+=D.dz*(1-w);b.pos.x-=D.dx*w;b.pos.z-=D.dz*w;e.h+=D.dh;
  q.left=hypot(nx,nz);q.v=hypot(q.vx,q.vz);q.dh=D.dh;q.near=q.left<7?1:0;q.at=q.left<.4&&abs(na)<.06&&q.v<.5||q.left<.7&&q.t>40;return q}
