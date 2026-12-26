/* How heavy things on a ship move: springs that ease in and settle, guns on their tackles, masts that go by the board, flags on their halyards.
   Pure numbers, shared by the player's galleon (ship.js) and every other class (ship_class.js). */
import * as THREE from 'three';
const {min,max,abs,sin,cos,exp,hypot,PI}=Math,sat=x=>x<0?0:x>1?1:x,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{x=sat((x-a)/(b-a));return x*x*(3-2*x)};
export {smooth as sstep};
/** a value on a damped spring. w: how quick, z: 1 no overshoot, .7 a little. step() returns true while it still moves */
export class Spr{constructor(x=0,w=6,z=1){this.x=this.to=x;this.v=0;this.w=w;this.z=z}
  snap(x){this.x=this.to=x;this.v=0;return this}
  step(dt){const d=this.to-this.x;if(abs(d)<1e-5&&abs(this.v)<1e-4){if(d||this.v){this.x=this.to;this.v=0;return true}return false}dt=min(dt,.25);const n=Math.ceil(dt/.017),h=dt/n;for(let i=0;i<n;i++){this.v+=((this.to-this.x)*this.w*this.w-2*this.z*this.w*this.v)*h;this.x+=this.v*h}return true}}
/** one gun on its tackles. go: 0..1 where the recoil wants it, run: 0 hauled in, 1 run out */
export class Tackle{constructor(on){this.rk=0;this.go=0;this.on=!!on;this.run=on?1:0;this.lid=on?1:0;this.t=0;this.delay=0}
  show(on,delay=0){if(on===this.on)return;this.on=on;this.delay=delay;this.t=0}
  now(on){this.on=!!on;this.run=this.lid=on?1:0;this.delay=0}
  /** true if anything moved. The lid swings first and the gun follows; the other way round when it comes in */
  step(dt){let m=false;const g=smooth(0,1,this.go);if(abs(g-this.rk)>1e-4){this.rk+=(g-this.rk)*(1-exp(-dt*(g>this.rk?24:16)));if(abs(g-this.rk)<=1e-4)this.rk=g;m=true}
    if(this.on?this.run<1||this.lid<1:this.run>0||this.lid>0){if(this.delay>0){this.delay-=dt;return m}m=true;if(this.on){this.lid=min(1,this.lid+dt/.55);if(this.lid>.55)this.run=min(1,this.run+dt/1.0)}else{this.run=max(0,this.run-dt/.9);if(this.run<.35)this.lid=max(0,this.lid-dt/.6)}}return m}
  /** how far inboard the carriage stands, 0..1 */
  get back(){return max(this.rk,1-smooth(0,1,this.run))}
  /** lid angle 0 shut .. 1 open, with a small drop and bounce as it lands */
  get lidk(){const k=this.lid;return this.on?smooth(0,.8,k)-.06*sin(PI*sat((k-.8)/.2)):smooth(0,1,k)}}
const _q=new THREE.Quaternion(),_e=new THREE.Euler(0,0,0,'ZYX'),_p=new THREE.Vector3(),_1=new THREE.Vector3(1,1,1),_t=new THREE.Matrix4();
/** a mast going over the side: it parts at y=brk, leans, comes down on the rail, rolls its yards flat, dips its head in the water, hangs there by the
    shrouds and at last slides off and sinks. o={z,brk,cx,cy (where it lies on the rail),len (break to truck),spin}. A turns with the mast, B is for the gaff, which does not roll */
export class Fall{constructor(o,dir,rock,say){this.o=o;this.dir=dir<0?-1:1;this.rock=rock;this.say=say;this.t=0;this.th=0;this.w=0;this.ph=0;this.s=0;this.dn=0;this.vs=0;this.Dc=hypot(o.cx,o.cy-o.brk);this.thR=Math.atan2(o.cx,o.cy-o.brk);this.done=false;this.snap=false;this.hit=false;this.sw=0}
  step(dt){const o=this.o,R=this.rock;if(this.done)return;this.t+=dt;const n=max(1,Math.ceil(dt/.017)),h=min(dt,.25)/n;for(let k=0;k<n;k++){
      if(this.ph===0){this.w+=(16/(o.len*.62)*(sin(this.th)+.075)-this.w*.10)*h;this.th+=this.w*h;if(this.th>=this.thR){this.th=this.thR;this.ph=1;R.vr-=this.dir*min(.34,this.w*.3)*min(1,4.6/o.hb);this.w*=-.14;this.say?.('rail')}}
      else{const Lh=max(2,o.len-this.Dc+this.s),tw=Math.acos(clamp((.15-o.cy)/Lh,-1,1));
        if(this.t<11){const d=this.th-tw;this.w+=(d<0?1.9*sat(.25-d*1.2):-7*d)*h;this.w*=1-(d<0?.5:3.2)*h;this.th+=this.w*h;if(this.th<this.thR){this.th=this.thR;this.w=abs(this.w)*.2}if(d>=0&&!this.hit){this.hit=true;this.say?.('water');R.vr+=this.dir*.06}this.s+=(o.len*.05-this.s)*h*.35}
        else{this.vs=min(3.4,this.vs+.8*h);this.s+=this.vs*h;this.th+=(min(tw,2.5)-this.th)*h*1.5;if(this.s>this.Dc*.95){this.snap=true;this.dn+=this.vd*h;this.vd=min(5,this.vd+1.3*h)}if(this.dn>9+o.wide||this.t>30)this.done=true}
        this.sw=min(1,this.sw+h*.4)}}}
  vd=0;
  /** 0..1: how far gone the stays are. They thin out as they part instead of vanishing */
  get part(){return smooth(.05,.24,this.th)}
  pose(A,B){const o=this.o,d=this.dir,th=this.th+(this.hit?.022*this.sw*sin(this.t*1.35):0),cs=cos(th),sn=sin(th);let bx=0,by=o.brk;if(this.ph){const g=this.Dc-this.s;bx=d*o.cx-d*sn*g;by=o.cy-cs*g-this.dn}
    for(let k=0;k<2;k++){const M=k?B:A;if(!M)continue;_e.set(0,k?0:-d*o.spin*smooth(0,1.3,this.th),-d*th);_q.setFromEuler(_e);_p.set(bx,by,o.z);M.compose(_p,_q,_1).multiply(_t.makeTranslation(0,-o.brk,-o.z))}}}
/** the yards, the boom and how full the cloth is: two springs, heavy enough to swing a touch past and come back */
export class Trim{constructor(a){this.a=new Spr(a,5.2,.82);this.d=new Spr(1,4,1);this.l=a<0?-1:1;this.k=this.l}
  /** the canvas always lies to one side: with the wind dead aft it stays where it was, and it swings through the middle only when she goes about */
  step(dt){const x=this.a.step(dt),y=this.d.step(dt);let z=false;if(this.a.to>.03)this.l=1;else if(this.a.to<-.03)this.l=-1;if(this.k!==this.l){this.k=this.l>0?min(1,this.k+dt/.8):max(-1,this.k-dt/.8);z=true}return x||y||z}
  snap(){this.l=this.a.x<-.03?-1:this.a.x>.03?1:this.l;this.k=this.l}
  get lee(){return sin(this.k*PI/2)}}
/** the yards can swing this far before they lie on the lee shrouds; what the game asks for (up to .85) is spread over it */
export const BRACE=.54,braced=a=>clamp(a,-.85,.85)*BRACE/.85;
/** how far cloth stands off the mast it hangs in front of, in the frame of the braced yards. G: half width between the foremost shrouds at the head and at the foot, their z, mast radius; H: radius and height of the top platform, how far ahead the stay runs at the head and how much more for each metre down (the belly folds round it). z0: mast axis.
    The belly may go as far forward as it likes; backward it stops at the wood and at the lee shrouds, and lies against them. ship_sailcheck.js has the same in numbers */
export const SAILG=/*glsl*/`attribute vec4 aG,aH;
float grd(vec3 p,float D,float z0,float cell,float x,float v,float yh){if(aH.y<=0.)return max(D,-.03);float s=sin(uYaw),c=cos(uYaw),l=p.x*c-(p.z-z0)*s,d=p.x*s+(p.z-z0)*c,m=max(D,-.02-.3*x*x*4.*v*(1.-v)),h=cell*.5;
 m=max(m,aG.w-.6*max(0.,abs(l)-aG.w-h)-d);
 if(aG.x>0.){float e=s<0.?-1.:1.,X=mix(aG.x,aG.y,v),ls=e*X*c-aG.z*s,ds=X*abs(s)+aG.z*c+.18;m=max(m,ds-.9*max(0.,abs(l-ls)-h)-d);}
 float k=clamp((aH.y+1.3-p.y)/.6,0.,1.)*step(aH.y-.6,p.y);if(k>0.)m=max(m,mix(m,aH.x+.06-.8*max(0.,abs(l)-aH.x*.5-h)-d,k));float zr=aH.z+aH.w*(yh-p.y);if(aH.z<90.)m=min(m,max(0.,max(zr*c-.12+.9*max(0.,abs(l+zr*s)-h),aG.w)-d));return m;}
`;
/** which side the boom and the jibs lie, -1..1: eases through the middle instead of flicking across */
export const leeOf=a=>sin(clamp(a*5.2,-PI/2,PI/2));
/** colours struck: the flag comes down its halyard and gathers, the white one goes up. k 0..1 -> {h gathered 0..1, w white 0..1} */
export class Strike{constructor(){this.k=0;this.to=0;this.h=0;this.w=0}set(b,now){this.to=b?1:0;if(now){this.k=this.to;this.out()}}out(){const k=this.k;this.w=k>.5?1:0;this.h=k<.5?smooth(.02,.46,k):1-smooth(.54,.98,k)}step(dt){if(this.k===this.to)return false;this.k=this.to>this.k?min(1,this.k+dt/3.4):0;this.out();return true}}
/** rudder angle from the helm if the game tells us, else from how fast she is turning */
export class Rudder{constructor(){this.s=new Spr(0,3.4,.9);this.set=null;this.h=null}
  step(dt,h){if(this.set==null){if(this.h!=null&&dt>.001){let d=h-this.h;d-=2*PI*Math.round(d/(2*PI));const r=d/dt;this.s.to=abs(r)>2?0:clamp(r*3.2,-1,1)}this.h=h}else this.s.to=clamp(this.set,-1,1);return this.s.step(dt)}
  get a(){return this.s.x*.55}}
