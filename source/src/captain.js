// The heads behind the helms of the other ships. A captain first makes up his mind where he would like to point (cruise, close in, circle, haul off, lay alongside, run),
// then tries a fan of courses in his mind, each as the ship would really turn, and takes the best one that hits neither ground nor hull. Plain numbers, no scene.
const {sin,cos,abs,min,max,hypot,atan2,PI}=Math,TAU=PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,sat=x=>x<0?0:x>1?1:x,wrap=a=>{a%=TAU;return a>PI?a-TAU:a<-PI?a+TAU:a};
const T=11,ST=1,FAN=[0,.14,-.14,.30,-.30,.50,-.50,.75,-.75,1.05,-1.05,1.45,-1.45,2.0,-2.0,2.7,-2.7];
/** quick to the helm or not: radians a second at full rudder */
export const agile=len=>clamp(.235-.0021*(len||33),.13,.19);
/** a man of his own: how close he likes it, how evenly he steers, which way round */
const mind=(e,R)=>e.ai||(e.ai={R:({hunter:58,navy:74,ghost:54}[e.style]||68)+R()*20,a:R()*TAU,b:R()*TAU,c:R()*TAU,sd:0,ph:'close',t:0,n:20,bold:R(),t0:R()*50});
/** centre line of a hull in three points against another's: smallest gap in metres */
const gapAt=(x,z,h,L,W,o,ox,oz,oh)=>{const s=sin(h)*L*.33,c=cos(h)*L*.33,S=sin(oh)*o.L*.33,C=cos(oh)*o.L*.33,dx=x-ox,dz=z-oz,far=hypot(dx,dz);if(far>(L+o.L)*.5+34)return far-(L+o.L)*.5;let m=1e9;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const g=hypot(dx+s*i-S*j,dz+c*i-C*j);if(g<m)m=g}return m-(W+o.W)*.5-L*.10-o.L*.10};
/** where he would like to go. X: the ship he is after {x,z,h,v,W}. Returns {h, sail, near: how close he means to come} */
export function wish(e,dt,X,d,o,R){const A=mind(e,R);A.t+=dt;A.t0+=dt;const px=e.pos.x,pz=e.pos.z,t=A.t0,ve=max(3,o.full||10),hurt=e.hull/e.max;
  // aim at where she will be, and not quite there: the middle of his circle wanders
  const lead=clamp(d/ve*.45,0,5),mx=X.x+sin(X.h)*X.v*lead+9*sin(t*.071+A.a),mz=X.z+cos(X.h)*X.v*lead+9*cos(t*.053+A.b),dx=mx-px,dz=mz-pz,D=hypot(dx,dz)||1,to=atan2(dx,dz);
  if(!A.sd)A.sd=wrap(to-e.h)>0?1:-1;
  let rad=A.R*(1+.17*sin(t*.113+A.b)+.10*sin(t*.271+A.c))+(e.cd>4?9:0)+(o.W||9)*.6;
  if(A.t>A.n){A.t=0;const p=A.ph;/* a turn or so round her, then off for a breath, and in again, perhaps the other way about */
    if(p==='circle'){A.ph=o.board&&A.bold>.55&&R()<.5?'board':'haul';A.n=A.ph==='board'?26:6+R()*6+(hurt<.4?6:0);A.off=(1.75+R()*.5)}
    else{if(p==='haul'&&R()<.5)A.sd=-A.sd;A.ph='circle';A.n=28+R()*34;A.R=clamp(A.R+(R()-.5)*22,50,96)}}
  if(A.ph==='close'&&D<rad+28){A.ph='circle';A.t=0;A.n=26+R()*30;/* he goes round the way that costs him least */A.sd=wrap(to-e.h)>0?1:-1}
  if(A.ph!=='close'&&D>rad+120){A.ph='close';A.t=0;A.n=1e9}
  if(A.ph==='board'){if(!o.board||D>95){A.ph='circle';A.t=0;A.n=20}else{const same=cos(e.h-X.h)>=0?1:-1,rx=cos(X.h),rz=-sin(X.h),s=(px-X.x)*rx+(pz-X.z)*rz>0?1:-1,w=(o.W+X.W)*.5+4,L=X.v*1.2+13,gx=X.x+rx*s*w+sin(X.h)*L*same,gz=X.z+rz*s*w+cos(X.h)*L*same;return{h:atan2(gx-px,gz-pz),sail:clamp((X.v*same+2+hypot(X.x+rx*s*w-px,X.z+rz*s*w-pz)*.12)/ve,.25,1),near:1.5}}}
  if(A.ph==='haul')return{h:to-A.sd*A.off,sail:1,near:9};
  if(A.ph==='close')return{h:to-A.sd*clamp(.55-(D-150)/500,.10,.5),sail:1,near:9};
  // round her: along the circle, pulled in or pushed out, carried with her own way
  const k=clamp((D-rad)/(e.cd<2&&D<160?62:44),-.95,1.2),a=to-A.sd*(PI/2-k),u=max(.4,1-X.v/ve*.45);let vx=sin(a)*u+sin(X.h)*X.v/ve,vz=cos(a)*u+cos(X.h)*X.v/ve;
  if(hypot(vx,vz)<.25){vx=sin(a);vz=cos(a)}
  let c=atan2(vx,vz);/* guns run out and she is in reach: he swings the nearer side to bear */
  if(e.cd<1.6&&D<150){const b=atan2(X.x-px,X.z-pz),l=wrap(b-PI/2-c),r=wrap(b+PI/2-c),q=abs(l)<abs(r)?l:r;if(abs(q)<1.3)c+=q*.75}
  return{h:c+.07*sin(t*.31+A.c),sail:clamp(.62+D/260+(X.v/ve)*.3,.6,1),near:9}}
/** run for it, not in a straight line */
export const flee=(e,dt,X,R)=>{const A=mind(e,R);A.t0+=dt;return atan2(e.pos.x-X.x,e.pos.z-X.z)+.42*sin(A.t0*.16+A.a)+.18*sin(A.t0*.37+A.b)};
/** a course nobody draws with a ruler */
export const drift=(e,dt,R)=>{const A=mind(e,R);A.t0+=dt;return .055*sin(A.t0*.13+A.a)+.035*sin(A.t0*.29+A.b)};
/** the choice. me: {x,z,h,v,wheel,L,W,rate,full}; want, sail, near (metres he keeps from a hull); obs: [{x,z,h,v,om,L,W,near?}]; clear(x,z) metres to the ground; ground: what he needs of it; edge {x,z,r}
    returns {h: course to steer, k: sail 0..1, cap: speed not to pass, hit: seconds to trouble, dodge} */
export function choose(me,want,sail,near,obs,clear,ground,edge,last){const O=[];for(const o of obs){const r=hypot(o.x-me.x,o.z-me.z);if(r<(me.L+o.L)*.5+(me.v+abs(o.v)+7)*T*.9)O.push(o)}
  const v0=max(me.v,2.2),here=clear(me.x,me.z),need=min(ground,max(5,here-1));let best=null,bs=1e9;
  // the straight wish first: when it is clean there is nothing to think about
  for(let q=0;q<2;q++){for(let n=0;n<FAN.length;n++){const c=want+FAN[n],dv=abs(wrap(c-me.h)),spd=q?max(2,v0*.5):min(me.full,v0+2.5*sail);let x=me.x,z=me.z,h=me.h,v=v0,w=me.wheel||0,pen=0,hit=T+1,brk=false;
      for(let t=ST;t<=T;t+=ST){const e=wrap(c-h),tw=clamp(e*1.6,-1,1);w+=clamp(tw-w,-.75*ST,.75*ST);const dh=w*me.rate*sat(v/3)*ST;h+=abs(dh)>abs(e)&&abs(e)<.12?e:dh;v+=(spd-v)*.16*ST;x+=sin(h)*v*ST;z+=cos(h)*v*ST;const f=1-t/T*.62,g=clear(x,z);
        if(g<need){pen+=9*f;if(hit>T)hit=t;if(g<need*.45){pen+=(T-t)*1.6;brk=true}}else if(g<need+12)pen+=.35*f*(1-(g-need)/12);
        if(edge){const r=hypot(x-edge.x,z-edge.z)-edge.r;if(r>-60)pen+=sat((r+60)/60)*.8*f}
        for(const o of O){const oh=o.h+(o.om||0)*min(t,5),mh=o.h+(o.om||0)*min(t,5)*.5,ox=o.x+sin(mh)*o.v*t,oz=o.z+cos(mh)*o.v*t,G=gapAt(x,z,h,me.L,me.W,o,ox,oz,oh),nr=o.near??near;
          if(G<1){pen+=11*f+(1-G)*.25;if(hit>T)hit=t}else if(G<nr)pen+=2.6*f*(1-G/nr)*(1-G/nr);
          // across her bows is rude and dangerous; behind her is the way
          if(o.v>2&&G<44){const ax=x-ox,az=z-oz,fw=ax*sin(oh)+az*cos(oh),sd=abs(ax*cos(oh)-az*sin(oh));if(fw>o.L*.4&&fw<o.L*.5+o.v*4.5&&sd<14&&!o.prey)pen+=.5*f}}
        if(brk)break}
      const s=pen+abs(FAN[n])*1.05+dv*.10+(q?.55:0)+(last!=null?abs(wrap(c-last))*.16:0)+(FAN[n]>0?.015:0);if(s<bs){bs=s;best={h:c,k:q?min(sail,.42):sail,hit,cap:1e9,dodge:n>0||q>0}}
      if(!n&&!q&&pen<.05)return best}if(bs<2.4)break}
  if(best.hit<=T)best.cap=max(1.6,(best.hit-1)*.85);if(here<60)best.cap=min(best.cap,max(2.6,here*.15));return best}
/** what the man at the wheel does with it: looks ahead of the swing, so he meets her in time */
export const helm=(h,want,om)=>clamp(wrap(want-h)*1.55-om*3.0,-1,1);
