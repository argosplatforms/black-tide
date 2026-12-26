/* What the hands of the player's ship do all day: who goes where, by which way, and how many of them.
   crewTick(dt,ctx) is hung on the ship; ctx={crew,SH,P,S,cam}. Everyone walks along sight lines between waypoints, so nobody walks into a mast. */
const {abs,min,max,hypot,atan2,exp,sin,cos,PI}=Math,wrap=a=>{a%=2*PI;return a>PI?a-2*PI:a<-PI?a+2*PI:a};
const NODES=[];{const add=(...p)=>NODES.push(p),two=(x,y,z)=>{add(x,y,z);add(-x,y,z)};
  for(const z of[-7.55,-4.6,-3.3,-1.9,-.6,.9,2.4,3.4,4.6,5.6,6.9,7.8])two(1.5,2.6,z);add(0,2.6,-7.4);add(0,2.6,-4.5);add(0,2.6,-.55);add(0,2.6,3.5);add(0,2.6,7.9);two(2.7,2.6,-4.95);two(2.2,2.6,7.95);two(2.7,4.8,-8.85);two(2.2,3.7,10.5);
  two(2.6,4.8,-10.3);two(1.5,4.8,-9.2);two(1.5,4.8,-11.4);add(0,4.8,-11.6);two(1.5,4.8,-13.4);two(2.3,4.8,-12.4);add(0,4.8,-14);two(1.2,3.7,10.9);two(1.5,3.7,12);two(1.0,3.7,13)}
/** waypoints and a walkable deck for any other class, from its layout */
export function deckOf(L){const D={ver:0,clear:(x,z,y,r)=>L.clear(x,z,y,r),move:(p,dx,dz,r,ship)=>L.move(p,dx,dz,r,ship),floor:(x,z,y,ship)=>L.deckHeight(x,z,y,ship),
    sight(a,b,r=.27){const L_=hypot(b[0]-a[0],b[2]-a[2]),n=max(1,Math.ceil(L_/.2));let y=a[1];for(let i=0;i<=n;i++){const t=i/n,x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t,h=L.deckHeight(x,z,y);if(h==null||abs(h-y)>.5||min(t,1-t)*L_>.45&&!L.clear(x,z,h,r-.05))return false;y=h}return abs(y-b[1])<.6}};
  D.nodes=()=>{const N=[],add=(x,y,z)=>{const h=L.deckHeight(x,z,y);if(h!=null&&abs(h-y)<.3&&L.clear(x,z,h,.22)&&!N.some(n=>abs(n[1]-h)<.5&&hypot(n[0]-x,n[2]-z)<.6))N.push([x,h,z])};
    for(const q of L.stairs)for(const e of[-1,1]){add(e*q.x,q.y0,q.z0+Math.sign(q.z0-q.z1)*.45);add(e*q.x,q.y1,q.z1+Math.sign(q.z1-q.z0)*.45);add(e*q.x,(q.y0+q.y1)/2,(q.z0+q.z1)/2)}
    const s=L.s;if(s.zq!=null)for(const d of[-.6,.6])add(0,s.main,s.zq+d);// the middle of every clear lane across the deck, a step at a time
    for(const l of L.lv)for(let z=l.z0+.4;z<l.z1-.2;z+=.7){const w=L.iw(l.y,z)-.3;let a=null;for(let x=-w;x<=w+.16;x+=.15){const h=x<=w?L.deckHeight(x,z,l.y):null,ok=h!=null&&abs(h-l.y)<.3&&L.clear(x,z,h,.24);if(ok&&a==null)a=x;if(!ok&&a!=null){const b=x-.15;if(b-a>2.2){add(a+.3,l.y,z);add(b-.3,l.y,z);add((a+b)/2,l.y,z);if(b-a>4.2){add(a*.72+b*.28,l.y,z);add(a*.28+b*.72,l.y,z)}}else add((a+b)/2,l.y,z);a=null}}}return N};return D}
export class CrewNav{constructor(deck){this.D=deck;this.ver=-1;this.N=null;this.E=[]}
  sync(){if(this.ver===this.D.ver)return;this.ver=this.D.ver;const N=this.N||=this.D.nodes?this.D.nodes():NODES;this.E=N.map(()=>[]);const g=!!this.D.nodes,E=this.E;for(let i=0;i<N.length;i++){const a=N[i],C=[];for(let j=g?0:i+1;j<N.length;j++){const d=hypot(a[0]-N[j][0],a[2]-N[j][2]);if(j!==i&&d<(g?3.1:4.2))C.push([j,d])}if(g)C.sort((p,q)=>p[1]-q[1]);
      for(const[j,d]of C){if(g&&E[i].length>7)break;if(g&&E[i].some(e=>e[0]===j)||!this.D.sight(a,N[j],g?.24:.27))continue;E[i].push([j,d]);E[j].push([i,d])}}}
  /** waypoints from a to b (both [x,y,z]), or null */
  path(a,b){this.sync();if(this.D.sight(a,b,.25))return[b.slice()];const N=this.N,n=N.length,ds=new Array(n).fill(1e9),pr=new Array(n).fill(-1),dn=new Uint8Array(n),end=new Array(n).fill(0);let near=-1,nd=1e9;
    for(let i=0;i<n;i++){const q=N[i],d=hypot(q[0]-a[0],q[2]-a[2]),e=hypot(q[0]-b[0],q[2]-b[2]);if(d<4.5&&this.D.sight(a,q,.2))ds[i]=d;if(abs(q[1]-a[1])<.7&&d<nd){nd=d;near=i}if(e<4.5&&this.D.sight(q,b,.2))end[i]=e+.001}
    if(ds.every(v=>v>1e8)&&near>=0)ds[near]=nd;let best=-1,bd=1e9;for(let k=0;k<n;k++){let i=-1,m=1e9;for(let j=0;j<n;j++)if(!dn[j]&&ds[j]<m){m=ds[j];i=j}if(i<0||m>=bd)break;dn[i]=1;if(end[i]&&m+end[i]<bd){bd=m+end[i];best=i}for(const[j,d]of this.E[i])if(m+d<ds[j]){ds[j]=m+d;pr[j]=i}}
    if(best<0)return null;const P=[b];for(let i=best;i>=0;i=pr[i])P.unshift(N[i]);let i=0;let from=a;while(i<P.length-1){if(this.D.sight(from,P[i+1],.25))P.splice(i,1);else from=P[i++]}return P}}
/** a rope being hauled: two points of it up at chest height, one hand over the other */
const _R=[0,0,0],_T=[0,0,0],BARS=[0,1,3,4],ss=x=>{x=max(0,min(1,x));return x*x*(3-2*x)};
/** both ends of the rope a station works, as it hangs now. rope={a:[foot],b:[head]} or {a,sq:{z,w,fw,hd,y,foot,e}} for the sheet of a square course */
const ropeEnds=(ship,r)=>{for(let i=0;i<3;i++)_R[i]=r.a[i];if(r.b){for(let i=0;i<3;i++)_T[i]=r.b[i];return}const q=r.sq,a=ship.sailTrim||0,k=.03+.97*(ship.uniforms?.uSet.value??1),x=q.e*(q.w*.94*(1-k)+q.fw*k),c=cos(a),n=sin(a);_T[0]=x*c+q.hd*n;_T[1]=q.y+(q.foot-q.y)*k;_T[2]=q.z-x*n+q.hd*c};
const local=(o,c,x,y,z)=>{const dx=x-c.pos.x,dz=z-c.pos.z,a=cos(c.yaw),b=sin(c.yaw);return o.set(dx*a-dz*b,y-c.pos.y,dx*b+dz*a)};
/** jobs, most pressing first. A job is {key,x,y,z,rot,pose,run} */
export function makeCrew(ship,deck){const nav=new CrewNav(deck),V3=ship.group.position.constructor,st=()=>ship.stations,M={trim:0,sail:0,set:null,tr:null,anc:null,ancT:0,aim:0,want:[]};let pool=[];if(deck.nodes)nav.sync();
  const job=(key,s,pose,run=3.2)=>{const j=pool.pop()||{};j.key=key;j.x=s.x;j.y=s.y;j.z=s.z;j.w=s.w||null;j.rope=s.rope||null;j.bar=-1;j.rot=s.rot;j.pose=pose;j.run=run;j.by=null;j.move=0;M.want.push(j);return j};
  return function tick(dt,{crew,SH,P,S,cam}){const T=st();dt=min(dt,.1);
    // what is going on aboard
    if(M.set===null){M.set=SH.set;M.anc=!!SH.anchor;M.tr=SH.trim||0}
    if(SH.set!==M.set||S.order!=null){if(SH.set!==M.set)M.sail=4.2;else if(M.sail<.6)M.sail=4.2;M.set=SH.set;S.order=null}M.sail=max(0,M.sail-dt);
    const rate=abs((SH.trim||0)-M.tr)/max(dt,.001);M.tr=SH.trim||0;if(rate>.045)M.trim=min(2.2,M.trim+dt*4);else M.trim=max(0,M.trim-dt);
    if(!!SH.anchor!==M.anc){M.anc=!!SH.anchor;M.ancT=1.2}M.ancT=max(0,M.ancT-dt);const busy=!SH.anchor&&!!ship.capstan&&(M.ancT>0||ship.anchorMoving),up=i=>!ship.masts?.[i]?.down,aim=P.crewAim&&P.on==='ship';
    for(const j of M.want)pool.push(j);M.want.length=0;
    if(aim){const G=ship.cannons;for(let i=0;i<G.length;i++){const g=G[i];if(g.side===P.side&&g.group.visible&&!g.low)if(T.guns[g.i])job('gun'+g.i,T.guns[g.i],'gunner',4.4)}}
    if(busy)for(let i=0;i<4;i++){const b=(ship.capstanA||0)+BARS[i]*PI/3,a=b+.36,c=ship.capstan,j=job('cap'+i,{x:c.x+sin(a)*1.18,y:c.y,z:c.z+cos(a)*1.18,rot:a-PI/2},'capstan',3.6);j.bar=b;j.move=ship.capstanOn?1:0}M.cv=dt>0?min(1.6,abs((ship.capstanA||0)-(M.ca??ship.capstanA??0))/dt*1.18):0;M.ca=ship.capstanA||0;
    if(M.sail>0)for(let i=0;i<T.halyards.length;i++)if(up(T.halyards[i].m??(i>>1)))job('hal'+i,T.halyards[i],'haul',3.8);
    if(M.trim>.6)for(let i=0;i<T.sheets.length;i++)if(up(T.sheets[i].m??(i>>1)))job('she'+i,T.sheets[i],'haul',3.4);
    if(T.pump&&SH.holes&&SH.holes.length)job('leak',T.pump,'haul',3.8);
    const helm=S.helm&&P.station!=='helm'?crew[3]:null;let lookout=null;for(const c of crew)if(c.lookout)lookout=c;
    if(P.on==='ship'&&(P.station==='sails'||P.station==='cannon'))for(let i=M.want.length;i--;){const j=M.want[i];if(hypot(j.x-P.pos.x,j.z-P.pos.z)<1.05&&abs(j.y-P.pos.y)<1){pool.push(j);M.want.splice(i,1)}}/* the captain has that rope */
    // keep whoever is already on a job, then send the nearest free hand
    for(const c of crew){c._n=null;if(c.no)for(const k in c.no)if((c.no[k]-=dt)<=0)delete c.no[k];if(c===helm)continue;if(c.job)for(const j of M.want)if(j.key===c.job){j.by=c;c._n=j;break}}
    for(const j of M.want){if(j.by)continue;let b=null,bd=1e9;for(const c of crew){if(c===helm||c._n||c===lookout&&j.key[0]!=='g'||c.no&&c.no[j.key])continue;const d=hypot(c.pos.x-j.x,c.pos.z-j.z)+abs(c.pos.y-j.y)*2;if(d<bd){bd=d;b=c}}if(!b)continue;b._n=j;j.by=b}
    for(let k=0;k<crew.length;k++){const c=crew[k];if(!c.set){nav.sync();c.set=1;if(!deck.clear(c.pos.x,c.pos.z,c.pos.y,.2)){let b=nav.N[0],m=1e9;for(const n of nav.N){const e=hypot(n[0]-c.pos.x,n[2]-c.pos.z);if(e<m&&deck.clear(n[0],n[2],n[1],.25)){m=e;b=n}}c.pos.set(b[0],b[1],b[2])}}let pose='free',ikL=null,ikR=null,face=null,whl=null,work=null,v=0,tx,ty,tz,run=1.25,key,rot=null,at='free',j=c._n,mov=0;
      if(c===helm){const w=ship.wheel.pos;tx=w[0];ty=w[1];tz=w[2];key='helm';rot=0;at='helm';run=2.6}
      else if(j){work=j.w;tx=work?work[0]:j.x;ty=j.y;tz=work?work[1]:j.z;key=j.key;rot=j.rot;at=j.pose;run=j.run;mov=j.move}
      else{if(c.job&&c.job[0]!=='i'){c.spot=null;c.wait=1+Math.random()*2}if(c.lookout){c.spot=T.lookout[deck.nodes?T.lookout.length-1:0]}else{c.wait-=dt;if(!c.spot||c.wait<=0){let n=0,s;do{s=T.idle[Math.random()*T.idle.length|0]}while(++n<12&&(crew.some(o=>o!==c&&o.spot===s)||c.no&&c.no['i'+T.idle.indexOf(s)]||!deck.clear(s.x,s.z,s.y,.2)));if(n<12){c.spot=s}else c.spot??=s;c.wait=14+Math.random()*26}}
        const s=c.spot;tx=s.x;ty=s.y;tz=s.z;rot=s.rot;at=s.act||'free';key='i'+T.idle.indexOf(s)}
      if(c.job!==key){c.job=key;c.path=null;c.near=0}
      const dx=tx-c.pos.x,dz=tz-c.pos.z,d=hypot(dx,dz),carry=at==='capstan';
      if(c.near&&(d<.6||carry&&d<1.0)){ // on the spot: settle exactly, then work
        const mx=((carry?M.cv||0:0)*1.15+1.5)*dt,q=min(1-exp(-(carry?20:7)*dt),mx/max(d,1e-4));c.pos.x+=dx*q;c.pos.z+=dz*q;c.r=work?.06:.2;face=rot;if(d<.2){pose=at;v=carry&&mov?M.cv||0:0}else v=mx/max(dt,1e-4)}
      else if(c.rest>0){c.rest-=dt;c.near=0}
      else{c.near=0;if(!c.path||c.pt!==undefined&&hypot(c.pt-tx,c.pz-tz)>.5){c.path=nav.path([c.pos.x,c.pos.y,c.pos.z],work?[j.x,ty,j.z]:[tx,ty,tz]);if(c.path&&work)c.path.push([tx,ty,tz]);c.wk=!!work;c.pt=tx;c.pz=tz;c.pi=0;if(!c.path){c.lost=(c.lost||0)+1;c.wait=0;if(!j&&c!==helm)c.spot=null;(c.no||(c.no={}))[key]=9;c.rest=c===helm||!j?.6:0}else c.lost=0}
        if(c.path){const w=c.path[c.pi],last=c.pi>=c.path.length-1,X=w[0]-c.pos.x,Z=w[2]-c.pos.z,L=hypot(X,Z);if(L<(last?.12:.22)){if(last){c.near=1;c.path=null}else c.pi++}else{let a=atan2(X,Z);
            // step round one another
            let slow=1;for(let i=0;i<=crew.length;i++){const o=i<crew.length?crew[i].pos:P.on==='ship'?P.pos:null;if(!o||o===c.pos)continue;const ox=o.x-c.pos.x,oz=o.z-c.pos.z,od=hypot(ox,oz);if(od>1.0||od<1e-3||abs(o.y-c.pos.y)>1)continue;const f=wrap(atan2(ox,oz)-a);if(abs(f)<1.1){a+=(f>=0?-1:1)*.75*(1-od/1.1);slow=min(slow,.35+od*.6)}}
            const turn=wrap(a-c.yaw);c.yaw+=turn*(1-exp(-9*dt));v=run*slow*max(.12,cos(min(1.4,abs(turn))))*(last?min(1,.35+L*1.3):1);const s=min(v*dt,L),ux=sin(a),uz=cos(a);const in_=last&&c.wk;if(in_){c.pos.x+=ux*s;c.pos.z+=uz*s}const h=in_?null:deck.move(c.pos,ux*s,uz*s,c.r=min(.24,(c.r??.24)+dt*.3),ship);if(h!=null)c.fl=h;
            c.st=(c.st||0)*.98+(hypot(c.pos.x-(c.lx??1e3),c.pos.z-(c.lz??1e3))<s*.25?dt:0);c.lx=c.pos.x;c.lz=c.pos.z;if(c.st>.7){c.st=0;c.path=null}}}}
      const fl=deck.floor(c.pos.x,c.pos.z,c.pos.y+.1,ship);if(fl!=null)c.pos.y+=(fl-c.pos.y)*(1-exp(-16*dt));
      if(face!=null)c.yaw+=wrap(face-c.yaw)*(1-exp(-7*dt));c.v+=(v-c.v)*(1-exp(-9*dt));
      const g=c.h.group;g.position.copy(c.pos);g.rotation.y=c.yaw;
      if(pose==='helm'&&ship.wheel.gripL){const q=ship.wheel.gripL(c.a||(c.a=new V3()),.12),r=abs(q.x)||.7,p=local(q,c,0,q.y,q.z);whl=c.wh||(c.wh={x:0,y:0,z:0,r:.7,spin:0});whl.x=p.x;whl.y=p.y;whl.z=p.z;whl.r=r;whl.spin=SH.sp2??SH.spin??0}
      else if(j&&pose==='capstan'&&(ship.capBars??1)>.6){const q=ship.capstan,y=c.pos.y+1.0,b=j.bar;ikL=local(c.a||(c.a=new V3()),c,q.x+sin(b)*1.34,y,q.z+cos(b)*1.34);ikR=local(c.b||(c.b=new V3()),c,q.x+sin(b)*1.0,y,q.z+cos(b)*1.0)}
      else if(j&&pose==='haul'&&j.rope){ropeEnds(ship,j.rope);const L=_T[1]-_R[1]||1,Lr=hypot(_T[0]-_R[0],L,_T[2]-_R[2])||1;c.hp=(c.hp??Math.random())+dt*.42;for(let k=0;k<2;k++){const q=(c.hp+k*.5)%1,dn=q<.6?ss(q/.6):1-ss((q-.6)/.4),lo=max(1.08,_R[1]-c.pos.y+.08),t=j.rope.sq?(.10+.36*(1-dn))/Lr:(c.pos.y+lo+.50*(1-dn)-_R[1])/L,h=_R[1]+L*t,o=q<.6?0:.05*sin(PI*(q-.6)/.4),x=_R[0]+(_T[0]-_R[0])*t-sin(rot)*o,z=_R[2]+(_T[2]-_R[2])*t-cos(rot)*o,v3=k?(c.b||(c.b=new V3())):(c.a||(c.a=new V3()));local(v3,c,x,h,z);if(k)ikR=v3;else ikL=v3}}
      const e=g.parent?g.parent.position:g.position,far=cam?hypot(e.x-cam.position.x,e.z-cam.position.z)>150:false;g.visible=!far;if(!far){const o=c.o||(c.o={grounded:true,lookYaw:0,lookPitch:0});o.speed=c.v;o.pose=pose;o.ikL=ikL;o.ikR=ikR;o.wheel=whl;o.seatH=.45;c.h.update(dt,o)}}}}
