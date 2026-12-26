/* The galleon's decks as numbers: floors, stairs, rails and guns you bump into, and a mover that keeps feet on planks.
   Nothing here touches the GPU. All in ship-local metres: +Z bow, +X port, waterline y=0 */
const {abs,min,max,hypot,sign}=Math,lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const STEP=.5,BODY=1.65;
export function makeDeck(K){const{half,railY,ZQ,ZF,MAIN,QD,FC,GATE,GX,PW,HATCH}=K;
  const iw=(y,z)=>max(0,min(half(y+.05,z),half(min(y+1.1,railY(z)),z))-.2);
  /** stairs: x centre on both sides, half width, foot and head */
  const stairs=[{x:2.7,hw:.6,z0:-5.4,y0:MAIN,z1:ZQ,y1:QD},{x:2.2,hw:.6,z0:8.4,y0:MAIN,z1:ZF,y1:FC}];
  const fixed=[],box=(x,z,hx,hz,y0,y1,kind)=>fixed.push({x,z,hx,hz,y0,y1,kind}),pair=(x,...a)=>{box(x,...a);box(-x,...a)};
  // hand rails up both sides of every stair, the walls the stairs lean against, balustrades
  for(const t of stairs)for(const d of[-t.hw-.04,t.hw+.04])pair(t.x+d,(t.z0+t.z1)/2,.045,abs(t.z0-t.z1)/2,t.y0,t.y1+.9,'rail');
  box(0,ZQ-.2,4.3,.2,MAIN,QD-.12,'wall');box(0,ZF+.2,4.2,.2,MAIN,FC-.12,'wall');
  box(0,ZQ-.05,2.06,.09,QD,QD+.95,'rail');pair(3.72,ZQ-.05,.38,.09,QD,QD+.95,'rail');box(0,ZF+.05,1.56,.08,FC,FC+.82,'rail');pair(3.12,ZF+.05,.28,.08,FC,FC+.82,'rail');
  // posts of the entry ports
  for(const s of[-1,1])for(const d of[-1,1])fixed.push({x:s*(GX-.2),z:GATE.z+d*(GATE.hw+.06),hx:.24,hz:.07,y0:MAIN,y1:3.95,kind:'post'});
  for(const c of K.solids)fixed.push(c);
  const D={iw,stairs,col:fixed.slice(),fixed,
    /** put the movable things in: guns run out, masts standing, cargo */
    set(list){D.col.length=0;for(const c of fixed)D.col.push(c);for(const c of list)D.col.push(c);D.ver++;return D.col},ver:0};
  const gate=(x,z,m=0)=>abs(z-GATE.z)<GATE.hw-m&&abs(x)<=GX+.03;
  /** highest floor at x,z no more than .62 above y; the highest of all without y; null over the water */
  D.floor=(x,z,y,ship)=>{const a=abs(x),Y=y==null?1e9:y+.62;let h=null;
    if(z>=ZQ&&z<=ZF){if(a<=iw(MAIN,z)||gate(x,z)){h=MAIN+.015;for(const q of HATCH)if(a<q[2]+.07&&abs(z-q[1])<q[3]+.07)h=MAIN+.17}
      for(const t of stairs){const lo=min(t.z0,t.z1),hi=max(t.z0,t.z1);if(z>=lo&&z<=hi&&abs(a-t.x)<=t.hw+.02){const v=lerp(t.y0,t.y1,(z-t.z0)/(t.z1-t.z0));if(v<=Y&&(h==null||v>h||v>h-.3))h=v}}
      if(h!=null&&h>Y)h=null}
    else if(z<ZQ&&z>-16.45&&a<=iw(QD,z)&&QD<=Y)h=QD+.015;else if(z>ZF&&z<15.6&&a<=iw(FC,z)&&FC<=Y)h=FC+.015;
    if(h==null&&ship&&ship.plankAt)h=ship.plankAt(x,z);return h};
  const deckOf=(y,z)=>z<ZQ?QD:z>ZF?FC:y>FC+.4&&z<-5.3?max(MAIN,min(y,QD)):MAIN;
  const hit=(c,y)=>c.y1>y+.3&&c.y0<y+BODY;
  const push=(p,r,y)=>{for(let k=0;k<3;k++){let any=0;for(let i=0;i<D.col.length;i++){const c=D.col[i];if(!hit(c,y))continue;const ax=p.x-c.x,az=p.z-c.z;
      if(c.hx!=null){const qx=clamp(ax,-c.hx,c.hx),qz=clamp(az,-c.hz,c.hz),ex=ax-qx,ez=az-qz,d2=ex*ex+ez*ez;if(d2>=r*r)continue;any=1;if(d2>1e-8){const d=Math.sqrt(d2);p.x+=ex/d*(r-d);p.z+=ez/d*(r-d)}else{const mx=c.hx+r-abs(ax),mz=c.hz+r-abs(az);if(mx<mz)p.x+=(ax<0?-1:1)*mx;else p.z+=(az<0?-1:1)*mz}}
      else{const d=hypot(ax,az),m=c.r+r;if(d>=m)continue;any=1;if(d<1e-4)p.x+=m;else{p.x+=ax/d*(m-d);p.z+=az/d*(m-d)}}}if(!any)break}};
  const q={x:0,z:0};
  /** walk p {x,y,z} by dx,dz: slides along walls and guns, climbs stairs, never goes through a rail. Returns the floor under the feet; set p.y yourself */
  D.move=(p,dx,dz,r=.32,ship)=>{const n=max(1,Math.ceil(hypot(dx,dz)/.1));let h=null;for(let i=0;i<n;i++){const ox=p.x,oz=p.z;q.x=ox+dx/n;q.z=oz+dz/n;const y=p.y;push(q,r,y);
      const w=max(.05,iw(deckOf(y,q.z),q.z)-r-.05);
      if(abs(q.x)>w){const s=sign(q.x),low=y>MAIN-.9&&y<MAIN+1.6,on=low&&abs(q.z-GATE.z)<GATE.hw+.05,pk=on&&ship&&ship.plankAt?ship.plankAt(s*max(abs(q.x),GX+.2),clamp(q.z,GATE.z-PW,GATE.z+PW)):null;
        if(on){const was=abs(ox)>w+.12,lim=GATE.hw-(was?r*.7:r*.85);q.z=clamp(q.z,GATE.z-lim,GATE.z+lim);if(pk!=null){if(abs(q.x)>GX)q.z=clamp(q.z,GATE.z-PW+.08,GATE.z+PW-.08)}else if(abs(ox)>GX+.02&&D.floor(ox,oz,y,ship)!=null){q.x=ox;q.z=oz}else q.x=s*min(abs(q.x),GX-.05)}else q.x=s*w}
      q.z=clamp(q.z,-15.98,14.95);
      let f=D.floor(q.x,q.z,y,ship);if(f==null||f-y>STEP){let g=D.floor(q.x,oz,y,ship);if(g!=null&&g-y<=STEP){q.z=oz;f=g}else if((g=D.floor(ox,q.z,y,ship))!=null&&g-y<=STEP){q.x=ox;f=g}else{q.x=ox;q.z=oz;f=D.floor(ox,oz,y,ship);if(f==null)f=y}}
      p.x=q.x;p.z=q.z;h=f}return h};
  /** room for a body of radius r standing at x,z on the deck at height y */
  D.clear=(x,z,y,r=.3)=>{const h=D.floor(x,z,y);if(h==null||abs(h-y)>.35)return false;if(abs(x)>iw(deckOf(y,z),z)-r)return false;for(const c of D.col){if(!hit(c,y))continue;const ax=x-c.x,az=z-c.z;if(c.hx!=null){const ex=ax-clamp(ax,-c.hx,c.hx),ez=az-clamp(az,-c.hz,c.hz);if(ex*ex+ez*ez<r*r)return false}else if(hypot(ax,az)<c.r+r)return false}return true};
  /** a straight walk from a to b [x,y,z] without touching anything */
  D.sight=(a,b,r=.27)=>{const L=hypot(b[0]-a[0],b[2]-a[2]),n=max(1,Math.ceil(L/.12));let y=a[1];for(let i=0;i<=n;i++){const t=i/n,x=lerp(a[0],b[0],t),z=lerp(a[2],b[2],t),h=D.floor(x,z,y);if(h==null||h-y>STEP||y-h>STEP)return false;y=h;if(!D.clear(x,z,y,r))return false}return abs(y-b[1])<.6};
  return D}
