/* The head of the ship: bowsprit stepped in its bitts, jib-boom, cap and striker, knee, cheeks, trailboards and head rails.
   One set of joinery for all eleven hulls; ship.js and ship_class.js say how big and where, and turn the shapes into their own meshes. Ship-local: +Z bow, +X port */
import { Carve,add,sub,dot,cross,nrm,lp,sp,bez,spiral } from './ship_carve.js';
const {sin,cos,abs,min,max,PI,hypot,sqrt}=Math,mix=(a,b,t)=>a+(b-a)*t,cl=(x,a,b)=>x<a?a:x>b?b:x,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const RISE={cutter:.2,sloop:.25,xebec:.27,schooner:.34,brig:.4,frigate:.46};
/** the line of the bowsprit. o: {cls,half,railY,zb,bw,deck,k (beam/4.4),reach,small}. at(z) = height of its middle, t = 0..1 along the old length (0 is 3.1 m inside the bow, 1 the end of the jib-boom) */
export function bowAxis(o){const k=o.k,q=sqrt(k),r=o.railY(o.bw+.6),zr=o.zb(r),m=RISE[o.cls]??.5,c=1/hypot(1,m),R0=.30*q,Ay=r+.085+R0/c+.06*k,at=z=>Ay+(z-zr)*m,z0=o.bw-(o.small?2.2:3.1),z1=o.bw+o.reach*(m>.35?.93:1);
  const zh=max(o.bw-(o.small?1.75:3.0)*1,min(zr-1.1*k-.5,zr-(Ay-R0*.95/c-o.deck-.16)/m)),bs=t=>{const z=mix(z0,z1,t);return[0,at(z),z]},tc=.62,ta=.47,Rb=z=>R0*mix(1,.66,cl((z-zr)/(mix(z0,z1,tc)-zr),0,1)),Rc=R0*.66,Rj=t=>q*mix(.128,.062,cl((t-ta)/(1-ta),0,1)),T=[0,m*c,c],U=[0,c,-m*c],of=Rc+.128*q+.012,ot=t=>of+(1-cl((t-ta)/(tc-ta),0,1))*(Rb(mix(z0,z1,ta))-Rc);
  const A={k,q,m,T,U,at,bs,z0,z1,zr,zh,th:(zh-z0)/(z1-z0),rail:r,deck:o.deck,R0,Rb,Rc,Rj,tc,ta,/** middle of the jib-boom */jb:t=>add(bs(t),U,ot(t)),/** the top of whichever spar carries t: stays and tacks make fast here */
    top:t=>t<tc+.004?add(bs(t),U,Rb(mix(z0,z1,t))+.01):add(bs(t),U,ot(t)+Rj(t)),under:t=>add(bs(t),U,-Rb(mix(z0,z1,t)))};
  A.bittZ=zh+.16*q;A.bittH=at(A.bittZ)+R0/c+.42*q;
  /* the walk: y over z along boards that lie clear of spar, cap and jib-boom. Steps lead up from the middle of the foredeck, over the heel and between the bitts */
  {const zt=z=>(z-z0)/(z1-z0),P=[],zs=A.bittZ-.20*q,ze=mix(z0,z1,.965),jt=t=>{const p=add(bs(t),U,ot(t)+Rj(t)+.10*q);return[p[2],p[1]]};for(let i=0;i<=10;i++){const t=mix(zt(zs),ta-.045,i/10),p=add(bs(t),U,Rb(mix(z0,z1,t))+.055*q);P.push([p[2],p[1]])}for(let i=0;i<=12;i++)P.push(jt(mix(ta+.015,.965,i/12)));
    const y=z=>{if(z<=P[0][0])return P[0][1];for(let i=1;i<P.length;i++)if(z<=P[i][0]){const a=P[i-1],b=P[i];return mix(a[1],b[1],(z-a[0])/(b[0]-a[0]))}return P.at(-1)[1]},hw=z=>mix(.40,.29,cl((z-zs)/(ze-zs),0,1))*max(q,.86);
    const zc=A.bittZ,hz=.45*q,rise=y(zs)-o.deck,n=max(1,Math.ceil(rise/.36)-1),run=.29*max(q,.9),st=[];for(let i=0;i<n;i++)st.push({z1:zs-.06-i*run,z0:zs-.06-(i+1)*run,y:o.deck+rise*(n-i)/(n+1)});
    A.walk={P,y,hw,z0:P[0][0]-.06,z1:P.at(-1)[0],st,zc,hz,/** height to stand on, or null */at(x,z){const a=x<0?-x:x;if(z>=this.z0&&z<=this.z1&&a<=hw(z)+.07)return y(z);if(a<=hw(zs)+.07)for(const q_ of st)if(z>q_.z0-.03&&z<=q_.z1+.01)return q_.y;return null}}}
  /** what feet and shoulders meet on deck */
  A.boxes=[{x:0,z:A.bittZ,hx:R0+.30*q,hz:.2*q,y0:o.deck,y1:A.bittH-.05},{x:0,z:(A.bittZ+zr)/2,hx:R0+.02,hz:(zr-A.bittZ)/2,y0:o.deck,y1:at((A.bittZ+zr)/2)+R0}];return A}
/** the frame figureheads are carved in: galleon metres, put where this ship carries hers */
const frame=o=>{const f=o.fig,g=(y,z,x=0)=>[x*f,o.fy+(y-2.6)*f,o.fz+(z-17.1)*f];return{f,g,zf:Y=>{/* front of the knee at ship height Y */const y=2.6+(Y-o.fy)/f,t=cl((y+.6)/4.85,0,1),yy=max(-2,y),e=max(0,(5-yy)/7),G=17-1.6*e-4.6*e**4+.12+1.35*t**2.4,b=o.zb(Y);return mix(b+.12*f,max(b+.1*f,o.fz+(G-17.1)*f),sm(-.4,1.9,y))}}};
const die=t=>.14+.86*sm(-.04,.42,t); // aft ends fine away into the planking
const RAIL=[[-.05,-.085],[.028,-.085],[.052,-.062],[.03,-.032],[.058,0],[.058,.04],[.04,.056],[.045,.085],[-.05,.085]].map(p=>[p[0]*1.05,p[1]*1.05]),RIB=[[-.05,-.045],[.035,-.045],[.055,-.02],[.055,.02],[.035,.045],[-.05,.045]],CHK=[[-.09,-.075],[.055,-.075],[.085,-.05],[.05,-.02],[.09,.015],[.09,.05],[.065,.075],[-.09,.075]];
/** centre lines of the head timbers, port side: main and middle rail, upper and lower cheek. n points each */
export function headLines(o,n=16){const{f,g,zf}=frame(o),{half,railY,zb}=o,r=railY(o.bw+.6),zr=zb(r),w=.085*f,hull=(y,z)=>half(y,min(z,zb(y)-.03));
  const rail=(back,dy,E,out,dip)=>{const z=zr-back*f,y=railY(z)-dy*f,x=hull(y,z)+.03*f,dx=(hull(y,z)-hull(y,z-.3))/.3,a=[x,y,z],L=E[2]-z,b=[x+dx*L*.36+out*f,y-dip*f,z+L*.38],c=[E[0]+.34*f,E[1]-.52*f,E[2]-L*.27];const P=bez(a,b,c,E,n);for(const p of P)if(p[2]<zb(p[1])-.02)p[0]=max(p[0],half(p[1],p[2])+.045*f);return P};
  const cheek=(ya,yb,back)=>{const P=[],z0=zb(ya)-back*f,y1=g(yb,0)[1],z1=zf(y1)-.02*f,ys=g(ya,0)[1];for(let i=0;i<=n;i++){const t=i/n,z=mix(z0,z1,t),y=mix(ys,y1,t*t*(1.5-.5*t)),h=z<zb(y)?half(y,z):0;P.push([hypot(max(0,h),w*1.0)+.01,y,z])}return P};
  return{main:rail(1.75,.30,g(4.50,18.0,.15),.10,.40),mid:rail(1.45,1.02,g(3.86,17.86,.12),.06,.34),up:cheek(3.34,3.50,1.5),low:cheek(2.72,2.92,1.3)}}
/** all of it. Returns the Carve; rope(P,r,kind) is called for every line, kind 'hemp' | 'tar' */
export function head(o,rope){const A=bowAxis(o),C=new Carve(),{f,g,zf}=frame(o),{half,railY,zb}=o,{k,q,T,U,at,bs,zr,zh,R0,Rb,Rc,Rj,tc,ta,jb}=A,X=[1,0,0],rich=k>.78,seg=rich?14:11,z2t=z=>(z-A.z0)/(A.z1-A.z0),ax=z=>[0,at(z),z],Tn=v=>add([0,0,0],T,v);
  const ringP=(c,rx,ry,n=12,a0=0,tu=1,pitch=0,oy=0)=>[...Array(Math.round(n*tu)+1)].map((_,i)=>{const a=a0+i/n*2*PI;return add(add([c[0]+cos(a)*rx,c[1],c[2]],U,oy+sin(a)*ry),T,pitch*i/n)});
  // ---- bowsprit: square where it is stepped, eased to round before the stem, long taper to the cap
  const zc=mix(A.z0,A.z1,tc),zs=[],za=zh-.02;for(const t of[0,.05,.5,.62,.8,1])zs.push(mix(za,zr-.55*k,t));for(let i=1;i<=7;i++)zs.push(mix(zr-.55*k,zc+.02,i/7));
  C.use('spar').tube(zs.map(ax),t=>Rb(mix(za,zc,t)),16,{sh:(a,t)=>{const z=mix(za,zc,t),s=1-sm(zh+(zr-zh)*.35,zh+(zr-zh)*.72,z);if(s<.001)return 1;const c=max(abs(cos(a)),abs(sin(a))),sq=min(.93/c,1.16);return mix(1,sq,s)}});
  // heel tenon, fid and the step it stands on
  C.use('oak').box(add(ax(zh),T,-.09*q),[R0*.5,R0*.55,.1*q],X,U,.015);
  const hb=at(zh)-R0*.95/T[2],st=hb-A.deck;if(st>.05)C.use('oak').box([0,A.deck+st*.5,zh+.2*q],[R0*1.02,st*.5+.02,.3*q],X,[0,1,0],.03);
  // ---- bitts: two posts with carved heads, a cross piece behind the heel and one under the chin, standards bracing them forward
  const bx=R0+.135*q,bz=A.bittZ,bh=A.bittH-A.deck,pw=.115*q;
  C.mir(()=>{C.use('oak').box([bx,A.deck+(bh-.26*q)/2,bz],[pw,(bh-.26*q)/2,pw],X,[0,1,0],.022);C.box([bx,A.bittH-.235*q,bz],[pw*.78,.05*q,pw*.78],X,[0,1,0],.01);
    C.sweep([[bx,A.bittH-.21*q,bz],[bx,A.bittH-.15*q,bz],[bx,A.bittH-.05*q,bz],[bx,A.bittH,bz]],[[-1,-.7],[-.7,-1],[.7,-1],[1,-.7],[1,.7],[.7,1],[-.7,1],[-1,.7]].map(p=>[p[0]*pw*1.12,p[1]*pw*1.12]),{up:[0,0,1],sc:t=>[.86,1,1,.66][Math.round(t*3)]});
    C.use('iron').sweep([[bx,A.bittH-.36*q,bz],[bx,A.bittH-.31*q,bz]],[[-1,-1],[1,-1],[1,1],[-1,1]].map(p=>[p[0]*(pw+.008),p[1]*(pw+.008)]),{up:[0,0,1]});
    // standard knee: arm along the deck, throat, arm up the post
    const kn=min(.62*q,(zr-bz)*.45),kh=min(bh*.55,.62*q);C.use('oak').sweep(bez([bx,A.deck+.055*q,bz+pw+kn],[bx,A.deck+.075*q,bz+pw+kn*.25],[bx,A.deck+kh*.35,bz+pw+.05*q],[bx,A.deck+kh,bz+pw+.03*q],8),[[-.06,-.075],[.06,-.075],[.06,.055],[.045,.075],[-.045,.075],[-.06,.055]].map(p=>[p[0]*q,p[1]*q]),{sc:t=>.72+.62*sin(t*PI)});
    C.use('iron');for(const h of[.25,.6])C.ball([bx+pw*0+.062*q,A.deck+.09*q,bz+pw+kn*h],.02*q,X,6);C.ball([bx+pw+.004,A.deck+bh*.42,bz],.026*q,X,6)});
  const cy=at(bz)+R0/T[2]-.045*q;C.use('oak').box([0,cy,bz-.0],[bx+pw+.13*q,.06*q,.075*q],X,[0,1,0],.022);
  C.mir(()=>C.use('iron').lathe([bx+pw+.10*q,cy+.03*q,bz],[0,1,0],[[.018,0],[.018,.06],[.03,.075],[.0001,.09]].map(p=>[p[0]*q,p[1]*q+.03*q]),8));
  // ---- where it leaves the ship: knightheads either side, a hollowed chock on the stem head
  const kz=[.42,.5,.6,.7,.8,.9,1,1.1].map(d=>zr-d*k).find(z=>half(railY(z)-.34*k,z)>R0+.36*k)??zr-1.15*k,kx=R0+.12*k,ky=railY(kz),kt=at(kz)+R0*.95;
  C.mir(()=>{C.use('oak').box([kx,(ky-.32*k+kt)/2,kz],[.095*k,(kt-ky+.32*k)/2,.13*k],X,[0,1,0],.02);C.sweep([0,.05,.13,.2].map(h=>[kx,kt+h*k,kz]),[[-1,-.8],[-.8,-1],[.8,-1],[1,-.8],[1,.8],[.8,1],[-.8,1],[-1,.8]].map(p=>[p[0]*.108*k,p[1]*.145*k]),{up:[0,0,1],sc:t=>[.84,1.05,1.0,.55][Math.round(t*3)]});C.use('gold').lathe([kx+.10*k,kt-.12*k,kz],X,[[.07,0],[.07,.012],[.045,.02],[.03,.032],[.0001,.036]].map(p=>[p[0]*k,p[1]*k]),10)});
  C.use('oak').box([0,A.rail+.05*k+.05,zr-.14*k],[R0+.16*k,.07*k+.03,.17*k],X,[0,1,0],.03);
  // ---- iron hoops, wooldings between wooden rings
  const hoop=(z,w=.05,R)=>{const r=R??Rb(z);C.use('iron').lathe(add(ax(z),T,-w*q),T,[[r*.97,0],[r+.014*q,.004],[r+.014*q,w*2*q-.004],[r*.97,w*2*q]],seg)};
  const wold=(z,n=5)=>{const r=Rb(z),w=.040*q;C.use('oak');for(const e of[-1,1])C.lathe(add(ax(z),T,e*(n/2*w+.03*q)-.018*q),T,[[r*.98,0],[r+.026*q,.004],[r+.026*q,.032*q],[r*.98,.036*q]],seg);rope(ringP(add(ax(z),T,-n/2*w),r+.012*q,r+.012*q,10,0,n,w),.021*q,'hemp')};
  hoop(zh+.62*q,.035,R0*1.13);hoop(zr+.42*k);const zcp=zc-.08;const wz=[.30,.62].map(t=>mix(zr+.6*k,zcp-.7*k,t));if(rich)wz.push(mix(zr+.6*k,zcp-.7*k,.97));{const lim=mix(A.z0,A.z1,ta)-.30*q,g0=min(zc-1.2*k,g(4,17.62)[2])+.42*k;wz.forEach((z,i)=>{if(z<lim&&z>g0||z>mix(A.z0,A.z1,ta)+.75*q&&z<mix(A.z0,A.z1,tc-.06)-.45*k)wold(z,i?5:6)})}
  // ---- gammoning: turns over the spar and down through the slot in the knee, frapped in the middle, stop cleats ahead of it
  {const gz=min(zc-1.2*k,g(4,17.62)[2]),n=rich?8:6,ys=g(3.94,0)[1],r=Rb(gz)+.02*q,d=.046*q;for(let i=0;i<n;i++){const u=i-(n-1)/2,c=ax(gz-.10*k+u*d*1.05),bz2=g(0,17.5)[2]+u*d*.8,P=[[-.075*f,ys,bz2]];for(let j=0;j<=8;j++){const a=PI*(1.06-j/8*1.12);P.push(add([cos(a)*r,c[1],c[2]],U,sin(a)*r))}P.push([.075*f,ys,bz2]);rope(P,.024*q,'hemp')}
    const mid=mix(ys,at(gz)-r,.55);for(let i=0;i<4;i++){const y=mid+(i-1.5)*.045*q,w=n*d*.5+.03*q,P=[];const cz=mix(g(0,17.5)[2],gz-.1*k,.55);for(let j=0;j<=12;j++){const a=j/12*2*PI;P.push([cos(a)*mix(.085*f,r,.55),y,cz+sin(a)*w])}rope(P,.02*q,'hemp')}
    C.use('oak');for(const a of[.55,1.57,2.6]){const p=add(add([cos(a)*r*.99,at(gz)+.0,gz],U,sin(a)*r*.99),T,n*d*.5+.05*q);C.box(p,[.035*q,.03*q,.10*q],nrm(cross([cos(a),sin(a)*U[1],sin(a)*U[2]],T)),nrm([cos(a),sin(a)*U[1],sin(a)*U[2]]),.012)}}
  // ---- the walk along the top: three long boards on bearers, cleats for the feet, posts and two ropes a side
  {const W=A.walk,L=W.P.map(p=>[0,p[1],p[0]]),n=L.length,th=.028*max(q,.8);C.use('oak');for(const e of[-1,0,1])C.sweep(L.map(p=>[e*W.hw(p[2])*.675,p[1]-th*.5,p[2]]),[[-1,-1],[1,-1],[1,1],[-1,1]].map(p=>[p[0]*.305*.40*max(q,.86),p[1]*th*.5]),{up:[0,1,0],sc:t=>1});
    const len=W.z1-W.z0-.1,nc=Math.round(len/.42),dir=z=>{const a=W.y(z+.1)-W.y(z-.1),l=hypot(a,.2);return[0,a/l,.2/l]};for(let i=0;i<=nc;i++){const z=W.z0+.1+len*i/nc,d=dir(z),u=[0,d[2],-d[1]];C.box(add([0,W.y(z),z],u,.014),[W.hw(z),.016,.026],X,u,.006);if(i%3===1){const t=z2t(z),b=t<ta?bs(t):jb(t),r=(t<ta?Rb(z):Rj(t));const y0=b[1]+r*.6,y1=W.y(z)-th;if(y1>y0+.01)C.box([0,(y0+y1)/2,z],[W.hw(z)*.92,(y1-y0)/2+.01,.05],X,[0,1,0],.012)}}
    // steps up from the foredeck, between two stringers
    {const w=W.hw(W.z0),a=W.st[0],b=W.st.at(-1);for(const q_ of W.st)C.box([0,q_.y-.022,(q_.z0+q_.z1)/2],[w,.022,(q_.z1-q_.z0)/2+.02],X,[0,1,0],.01);for(const e of[-1,1])C.sweep([[e*(w+.02),A.deck+.03,b.z0-.05],[e*(w+.02),W.y(W.z0)-.07,a.z1+.05]],[[-.025,-.10],[.025,-.10],[.025,.06],[-.025,.06]],{up:[0,1,0]})}
    const zp=[],zf=max(A.bittZ+.55*q,zr-1.1*k),np=max(3,Math.round((W.z1-zf)/1.7));for(let i=0;i<=np;i++)zp.push(mix(zf,W.z1-.10,i/np));const H=.92*max(q,.86);for(const e of[-1,1]){C.use('iron');const tp=[],md=[];for(const z of zp){const x=e*(W.hw(z)-.005),y=W.y(z);C.lathe([x,y-.05,z],[0,1,0],[[.017,0],[.015,H*.5],[.014,H],[.027,H+.015],[.027,H+.04],[.0001,H+.06]],6);tp.push([x,y+H-.01,z]);md.push([x,y+H*.5,z])}
      for(const Q of[tp,md]){const R_=[];for(let i=0;i<Q.length-1;i++)for(let j=0;j<4;j++){const u=j/4,a=Q[i],b=Q[i+1];R_.push([mix(a[0],b[0],u),mix(a[1],b[1],u)-.075*4*u*(1-u),mix(a[2],b[2],u)])}R_.push(Q.at(-1));rope(R_,.0135,'hemp')}}}
  // ---- bees, cap, jib-boom
  const cpc=add(bs(tc),U,(Rc*-1.0+ (dot(sub(jb(tc),bs(tc)),U)+.128*q))/2),cw=Rc+.075*q,ch=(Rc*2+.27*q)/2+.055*q,RR=[];for(let i=0;i<4;i++)for(let j=0;j<=2;j++){const a=i*PI/2+j/2*PI/2,sx=i===0||i===3?1:-1,sy=i<2?1:-1,b=.075*q;RR.push([sx*(cw-b)+cos(a)*b,sy*(ch-b)+sin(a)*b])}
  C.use('oak').sweep([-.13,-.10,.10,.13].map(d=>add(cpc,T,d*q)),RR,{up:U,sc:t=>[.93,1,1,.93][Math.round(t*3)]});C.use('iron').sweep([-.05,.05].map(d=>add(cpc,T,d*q)),RR.map(p=>[p[0]*1.05,p[1]*1.025]),{up:U});
  C.mir(()=>{const c=add(bs(tc-.052),U,Rc*.35);c[0]=Rc+.045*q;C.use('oak').box(c,[.04*q,.085*q,.42*k],X,U,.02);C.use('iron');for(const d of[-.2,.16])C.lathe(add([c[0]+.036*q,c[1],c[2]],T,d*k),X,[[.05,0],[.05,.012],[.02,.02],[.0001,.022]].map(p=>[p[0]*q,p[1]*q]),9)});
  const tj=[...Array(9)].map((_,i)=>mix(ta,1,i/8));C.use('jib').tube(tj.map(jb),u=>Rj(mix(ta,1,u))*(u>.985?.9:1),rich?11:8);C.use('gold').ball(add(jb(1),T,.03*q),Rj(1)*1.28,T,8);
  {const t0=ta+.022,c=bs(t0),j=jb(t0),m=dot(sub(j,c),U),R=Rb(mix(A.z0,A.z1,t0)),J=Rj(t0),oval=(d,e)=>{const P=[];for(let i=0;i<=20;i++){const a=-PI/2+i/20*2*PI,s=sin(a),u=s>0?m+s*(J+e):s*(R+e),w=(s>0?mix(R,J,min(1,s*.9+.25)):R)+e;P.push(add(add([cos(a)*w,c[1],c[2]],U,u),T,d))}return P};
    // saddle, strap and crupper lashing hold its heel down
    C.use('oak').box(add(add(c,U,R+.02*q),T,.02),[J*1.15,.045*q,.24*q],X,U,.015);C.use('iron').sweep(oval(.20*q,.012*q),[[-.045,-.012],[.045,-.012],[.045,.012],[-.045,.012]].map(p=>[p[0]*q,p[1]*q]),{up:T,caps:0});for(let i=0;i<4;i++)rope(oval(-.10*q+i*.045*q,.022*q),.02*q,'hemp')}
  for(const t of[.82,.965]){C.use('iron').lathe(add(jb(t),T,-.03*q),T,[[Rj(t)*.95,0],[Rj(t)+.012*q,.004],[Rj(t)+.012*q,.055*q],[Rj(t)*.95,.06*q]],9);C.ball(add(jb(t),U,-Rj(t)-.02*q),.026*q,T,6)}
  // ---- striker, martingale, bobstays, shrouds, foot ropes
  const eye=(p,r=.022)=>C.use('iron').ball(p,r*q,T,6),heart=(p,d,r=.075)=>{d=nrm(d);C.use('oak').lathe(add(p,X,-.03*q),X,[[r*.35,0],[r*.9,.004],[r,.018],[r,.042],[r*.9,.056],[r*.35,.06]].map(v=>[v[0]*q,v[1]*q]),9);eye(p,.03)};
  const sA=add(add(cpc,U,-ch*.96),T,.02),SL=1.55*k,sB=add(sA,[0,-.985,.17],SL);C.use('jib').tube([0,.08,.5,.9,1].map(t=>lp(sA,sB,t)),t=>q*mix(.062,.034,t),9);C.use('iron').tube([lp(sA,sB,.95),lp(sA,sB,1),add(sB,[0,-.985,.17],.16*q),add(sB,[0,-.985,.17],.26*q)],t=>q*[.042,.044,.026,.002][Math.round(t*3)],8);for(const t of[.62,.92])C.lathe(lp(sA,sB,t),[0,-.985,.17],[[.03,0],[.056,.006],[.056,.03],[.03,.036]].map(p=>[p[0]*q,p[1]*q]),9);C.use('iron').lathe(add(sA,[0,1,0],-.0),[0,-1,0],[[.03,-.04],[.085,-.02],[.085,.05],[.05,.07]].map(p=>[p[0]*q,p[1]*q]),9);
  const mt=lp(sA,sB,.96),mu=lp(sA,sB,.66),tip=add(jb(.99),U,-Rj(1));rope([tip,mt],.017*q,'tar');rope([add(jb(.82),U,-Rj(.82)),mu],.015*q,'tar');
  const hullPt=(y,z)=>[half(y,z)+.015,y,z];
  for(const s of[-1,1]){const h=hullPt(railY(zr-2.0*k)-.62*k,zr-2.0*k),h2=hullPt(railY(zr-1.75*k)-.5*k,zr-1.75*k);rope([mt,[s*h[0],h[1],h[2]]],.016*q,'tar');const a=add(bs(.555),U,-Rc*.2);rope([[s*Rc*1.05,a[1],a[2]],[s*h2[0],h2[1],h2[2]]],.022*q,'tar');
    // foot ropes with stirrups
    const F=(t0,t1,sg,dx)=>[...Array(11)].map((_,i)=>{const t=i/10,p=jb(mix(t0,t1,t));return[s*(dx*sin(t*PI)+Rj(.8)*.8),p[1]-sg*4*t*(1-t)*(1-.25*(2*t-1)**2)-Rj(.8)*.3,p[2]]});const P=F(tc+.012,.955,.62*k,.17*k);rope(P,.013*q,'tar');for(const i of[3,5,7]){const p=jb(mix(tc+.012,.955,i/10));rope([[s*Rj(.8)*.9,p[1],p[2]],P[i]],.010*q,'tar')}}
  C.mir(()=>{for(const[y,z]of[[railY(zr-2.0*k)-.62*k,zr-2.0*k],[railY(zr-1.75*k)-.5*k,zr-1.75*k]]){const h=hullPt(y,z),e=.05,n=nrm([1,0,-(half(y,z+e)-half(y,z-e))/(2*e)]),d=nrm(cross([0,1,0],n));C.use('iron').box(add(h,n,.0),[.022*q,.10*q,.045*q],n,[0,1,0],.01);C.ball(add(h,n,.03*q),.028*q,n,6)}});
  const stem=y=>[0,y,zf(y)];/* both pass ahead of the figure */for(const[t,y,r]of[[.560,.30,.028],[.604,.06,.028]]){const a=A.under(t),b=stem(o.main*y),d=nrm(sub(b,a)),p=add(b,d,-.42*q),p2=add(p,d,.22*q);rope([a,p],r*q,'tar');heart(p,d);heart(p2,d);for(const s of[-1,1])rope([add(p,X,s*.022*q),add(p2,X,s*.022*q)],.010*q,'hemp');rope([p2,add(b,d,.02)],r*q,'tar');C.use('iron').box(add(b,[0,0,1],-.05*f),[.105*f,.05*q,.12*f],X,[0,1,0],.012);const c=ax(mix(A.z0,A.z1,t));C.lathe(add(c,T,-.05*q),T,[[Rb(c[2])*.96,0],[Rb(c[2])+.02*q,.01],[Rb(c[2])+.02*q,.09*q],[Rb(c[2])*.96,.10*q]],seg)}
  // collars and hearts where the stays come down, a fairlead board for the jib tackles
  for(const t of[.34]){const p=A.top(t),d=nrm(o.stay?sub(o.stay,p):[0,.42,-.9]);heart(add(p,d,.07*q),d,.10);heart(add(p,d,.30*q),d,.085);const c=bs(t),r=Rb(c[2])+.02*q;for(const e of[-.03,.03])rope(ringP(add(c,T,e*q),r,r,12),.024*q,'tar')}
  {const c=add(bs(.27),U,Rb(bs(.27)[2])+.03*q);C.use('oak').box(c,[.40*k,.04*q,.085*q],X,U,.018);C.mir(()=>{C.use('iron');for(const x of[.2,.32])C.lathe(add([x*k,c[1],c[2]],U,-.05*q),U,[[.02,0],[.034,.006],[.034,.094],[.02,.10]].map(p=>[p[0]*q,p[1]*q]),7)})}
  if(o.fig)work(o,C,A,rope);return Object.assign(C,{A})}
/* ---- knee, cheeks, trailboards, rails ---- */
function work(o,C,A,rope){const{f,g,zf}=frame(o),{half,railY,zb}=o,{k,q}=A,H=headLines(o,12),w=.085*f,bone=o.rot,G=bone?'bone':'gold',topY=g(4.25,0)[1],y0=-.6*o.main/2.6;
  // cutwater and knee: a thin blade with a rounded front edge
  C.use('wale');{const n=18;C.mir(()=>{const R=[];for(let i=0;i<=n;i++){const y=mix(y0,topY,i/n),a=min(zb(y)-.06,zf(y)-.1),b=zf(y);R.push([[w,y,a],[w*.98,y,mix(a,b-.12*f,.5)],[w*.92,y,b-.12*f],[w*.62,y,b-.035*f],[0,y,b]])}C.sheet(R,p=>[p[0]>.01?1:0,0,p[0]<w*.7?1:.1],()=>1)})}
  // capping along the top, ending in the scroll the figure leans on
  C.use('trim').sweep([[0,topY+.02*f,zb(topY)-.05],[0,topY+.02*f,mix(zb(topY),zf(topY),.6)],[0,topY+.03*f,zf(topY)-.02*f]],[[-.11,-.05],[.11,-.05],[.125,-.02],[.10,0],[.115,.03],[.08,.05],[-.08,.05],[-.115,.03],[-.10,0],[-.125,-.02]].map(p=>[p[0]*f,p[1]*f]));
  C.mir(()=>{
    C.use('trim').sweep(H.main,RAIL.map(p=>[p[0]*f,p[1]*f]),{sc:t=>(1.25-.55*t)*die(t)});C.sweep(H.mid,RAIL.map(p=>[p[0]*f,p[1]*f]),{sc:t=>(1.1-.5*t)*die(t)});
    C.use('wale').sweep(H.up,CHK.map(p=>[p[0]*f,p[1]*f]),{sc:t=>(1.12-.42*t)*die(t)});C.sweep(H.low,CHK.map(p=>[p[0]*f,p[1]*f]),{sc:t=>(1.18-.40*t)*die(t)});
    // gilt beads on the hollows only
    C.use(G);const bead=(P,x,y,r,s)=>{const F=C.fr(P);C.tube(F.map((a,i)=>add(add(a.p,a.s,x*f*s(i/(F.length-1))),a.u,y*f*s(i/(F.length-1)))),t=>r*f*s(t),4,{caps:0})};bead(H.main,.045,-.033,.017,t=>(1.25-.55*t)*die(t));bead(H.up,.066,-.021,.019,t=>(1.12-.42*t)*die(t));bead(H.low,.066,-.021,.019,t=>(1.18-.4*t)*die(t));
    // scrolls: end of the main rail, noses of the cheeks
    const e=[0,0,1],u=[0,1,0],n=[1,0,0],E=H.main.at(-1);C.volute([E[0]+.02*f,E[1]+.135*f,E[2]-.005*f],e,u,n,.15*f,1.55,.040*f,{a0:-PI/2,n:20,seg:7});
    for(const P of[H.up,H.low]){const p=P.at(-1);C.volute([p[0]+.035*f,p[1]+.085*f,p[2]-.035*f],e,u,n,.105*f,1.4,.032*f,{a0:-PI/2,n:16,seg:6})}
    // head timbers
    C.use('trim');const at=(P,t)=>{const x=t*(P.length-1),i=min(P.length-2,Math.floor(x));return lp(P[i],P[i+1],x-i)},near=(P,z)=>{for(let i=0;i<P.length-1;i++)if(P[i+1][2]>=z)return lp(P[i],P[i+1],(z-P[i][2])/(P[i+1][2]-P[i][2]));return P.at(-1)};
    const za=zb(H.main[6][1])+.02*f,ze=H.mid.at(-1)[2]-.12*f;for(let i=0;i<4;i++){const z=mix(za,ze,i/3),a=near(H.main,z-.03*f),b=near(H.mid,z),c=near(H.up,min(z-.04*f,H.up.at(-1)[2]-.05*f));if(b[2]<zb(b[1])-.4*f)continue;const P=sp([add(a,[0,.03*f,0]),add(lp(a,b,.5),[.045*f,0,0]),b,add(lp(b,c,.5),[.03*f,0,0]),c],10);C.sweep(P,RIB.map(p=>[p[0]*f,p[1]*f]),{up:[0,0,1],sc:t=>1-.25*t})}
    // trailboard: painted ground, one running stem, leaves turning off it to either side, a rose at the root
    const T=[],x=w+.012*f,zU=t=>near(H.up,t),zA=max(zb(g(3.2,0)[1])+.10*f,H.low[2][2]),zB=min(H.up.at(-1)[2],H.low.at(-1)[2]+.18*f)-.14*f,lo=z=>near(H.low,min(z,H.low.at(-1)[2]))[1]+.075*f+max(0,z-H.low.at(-1)[2])*1.1,hi=z=>near(H.up,z)[1]-.075*f;
    C.use('trim');C.sheet([0,.33,.66,1].map(t=>{const z=mix(zA-.04*f,zB+.1*f,t);return[[x,lo(z)-.03*f,z],[x,hi(z)+.03*f,z]]}),[1,0,0],()=>.8);
    C.use(G);const S=[];for(let i=0;i<=20;i++){const t=i/20,z=mix(zA+.1*f,zB,t),a=lo(z),b=hi(z);S.push([x+.018*f,mix(a,b,.5+.24*sin(t*2.4*PI)),z])}C.tube(S,t=>.022*f*(1-.45*t),5);
    for(let i=0;i<6;i++){const j=2+Math.round(i*3),p=S[min(20,j)],s=i%2?1:-1,z=p[2],room=max(.05*f,s>0?hi(z)-p[1]:p[1]-lo(z));C.leaf([x+.008*f,p[1],z],[0,s*.8,.62],[1,0,0],min(.26*f,room*1.35+.03*f),.13*f,{lobes:2,curl:.10,bend:-.25,th:.2})}
    C.lathe([x,mix(lo(zA),hi(zA),.5),zA+.03*f],[1,0,0],[[.085,0],[.085,.012],[.06,.03],[.045,.018],[.03,.04],[.0001,.046]].map(p=>[p[0]*f,p[1]*f]),14);
    // bolster round the hawse hole is ship.js work. Grated platform between the rails
  });
  if(k>.78){const zS=zb(topY+.25*f)+.03,zE=g(0,17.62)[2],ry=z=>{const P=H.main;for(let i=0;i<P.length-1;i++)if(P[i+1][2]>=z)return mix(P[i][1],P[i+1][1],(z-P[i][2])/(P[i+1][2]-P[i][2]));return P.at(-1)[1]},yp=z=>max(topY+.10*f,ry(z)+.0*f),rx=z=>{const P=H.main;for(let i=0;i<P.length-1;i++)if(P[i+1][2]>=z)return mix(P[i][0],P[i+1][0],(z-P[i][2])/(P[i+1][2]-P[i][2]));return .1};
    C.use('raw');for(let z=zS+.06*f;z<zE;z+=.24*f){const x=rx(z)-.03*f;C.box([0,yp(z)-.03*f,z],[x,.025*f,.03*f],[1,0,0],[0,1,0],.006)}
    C.mir(()=>{for(let x=.19*f;x<1.1*f;x+=.115*f){let z=zE;while(z>zS&&rx(z)-.05*f<x)z-=.05*f;if(z-zS<.18*f)continue;C.sweep([0,.25,.5,.75,1].map(t=>{const Z=mix(zS,z,t);return[x,yp(Z)+.012*f,Z]}),[[-.028,-.018],[.028,-.018],[.028,.018],[-.028,.018]].map(p=>[p[0]*f,p[1]*f]))}})}}
