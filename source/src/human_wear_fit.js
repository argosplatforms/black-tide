// Fitted things every set shares: hoods that drape, articulated plate hands, cuffed gloves. Each takes the armourer's bench K (human_wear_kit) and materials.
import { smooth, lerp, clamp, sat, noise2 } from './util.js';
import { V, mixS, hem, tube, ribbon, borders } from './human_mesh.js';
import { HO } from './human_tex.js';
const PI=Math.PI,TAU=PI*2,D2=PI/180,{sin,cos,max,min,abs,pow,atan2,hypot}=Math,g2=(x,w)=>Math.exp(-((x/w)**2)),LR=['L','R'];
const pl=(x,...k)=>{for(let i=0;i<k.length-2;i+=2)if(x<k[i+2])return lerp(k[i+1],k[i+3],sat((x-k[i])/(k[i+2]-k[i])));return k[k.length-1]};
// ------------------------------------------------------------ hoods
// Lines across the cloth, from the rim (v=0) to the nape (v=1); in each the points run from the crown (s=0) down one side to the throat (s=1). Head space, metres.
const HL=[
 [0,   [0,.036,.166],[.036,.054,.142],[.0625,.004,.104],[.0560,-.052,.075],[.0420,-.096,.061],[.0110,-.137,.054]],
 [.12, [0,.100,.146],[.041,.088,.124],[.0680,.026,.079],[.0660,-.042,.054],[.0530,-.093,.043],[.0180,-.141,.040]],
 [.26, [0,.133,.078],[.047,.110,.070],[.0785,.046,.047],[.0775,-.030,.031],[.0620,-.093,.024],[.0260,-.147,.024]],
 [.45, [0,.147,-.018],[.054,.119,-.014],[.0895,.053,-.014],[.0935,-.018,-.016],[.0790,-.093,-.015],[.0470,-.154,.000]],
 [.70, [0,.108,-.114],[.046,.091,-.108],[.0790,.037,-.092],[.0860,-.030,-.080],[.0770,-.101,-.063],[.0600,-.161,-.030]],
 [.87, [.004,.012,-.166],[.040,.000,-.153],[.0650,-.046,-.128],[.0730,-.086,-.104],[.0745,-.126,-.076],[.0660,-.165,-.045]],
 [1,   [.012,-.158,-.186],[.030,-.136,-.163],[.0540,-.134,-.130],[.0680,-.147,-.099],[.0730,-.157,-.072],[.0680,-.169,-.050]]];
const cr4=(a,b,c,d,t)=>.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
const onLine=(L,s)=>{const t=min(.9999,abs(s))*5,i=t|0,f=t-i,P=j=>j<0?[-L[2][0],L[2][1],L[2][2]]:L[min(6,j+1)],a=P(i-1),b=P(i),c=P(i+1),d=P(i+2);const x=max(0,cr4(a[0],b[0],c[0],d[0],f));return[s<0?-x+(1-abs(s))*2*L[1][0]:x,cr4(a[1],b[1],c[1],d[1],f),cr4(a[2],b[2],c[2],d[2],f)]};
/** one fold: steep on one side, running out on the other, as cloth lies over itself */
const fold1=(x,w)=>{const k=x<0?w*.55:w*1.6;return Math.exp(-((x/k)**2))};
/** A cowl of real cloth: a narrow almond of an opening that lies along temple, cheek and jaw, a brow that comes forward and droops (lower on one side), slack that hangs from the back of the head
 *  and swings (bones tail0, tail1, fe0, see hoodSway in human_wear_rig), and a scarf of overlapping folds round the throat that runs out into a short mantle on the shoulders.
 *  m cloth, lin lining; droop: how far the brow hangs, tip: length of the slack, mantle: length on the shoulders, dag(a): extra length of its edge, st: channel of the hem's thread. Returns {H,C}. */
export function hood(K,{m,lin,droop=0,tip=1,mantle=1,dag=()=>0,seed=1,st=4,nu=48,nv=22,grow=1,lift=0,thread}={}){thread=thread||K.mt('stitch',st,{sh:.55});
  const hs=K.hs,nk=K.one('neck'),ch=K.one('chest'),t0=K.one('tail0'),t1=K.one('tail1'),fe=K.one('fe0'),D=K.cx.H.D,G=K.cx.H.G,flip=seed%2?1:-1;m={...m,lay:m.lay===1||m.lay===2?6:m.lay};
  const BF=[[-.66,.075,.0085],[-.40,.085,.0155],[-.13,.070,.0100],[.17,.090,.0165],[.47,.080,.0110],[.70,.060,.0070]],SF=[[.20,.032,.0065],[.325,.034,.0105],[.45,.030,.0085],[.575,.036,.0120]];
  const relief=(s,v)=>{const q=s*flip,k=abs(s);let f=0;for(const[c,w,h]of BF)f+=h*fold1(q-c*(1-.20*(v-.6))-.10*(v-.8)*(c>0?1:-1),w)*smooth(.46,.80,v)*(1-.35*smooth(.94,1,v));f-=.0045*smooth(.5,.8,v);
    const j=q>0?.028:-.012;for(const[c,w,h]of SF)f+=h*(q>0?1:.8)*fold1(v-c-j-.10*(k-.55),w)*smooth(.30,.58,k)*(1-smooth(.62,.80,v));f+=.0050*fold1(q+.24-.5*v,.07)*smooth(.02,.12,v)*(1-smooth(.22,.42,v))+.0040*fold1(q-.36+.3*v,.06)*(1-smooth(.20,.36,v));
    return f+.0050*(noise2(s*3.1+7*seed,v*5.3+2)-.5)+.0022*(noise2(s*9+3,v*13+seed)-.5)};
  const pt=(s,v)=>{let i=0;while(i<HL.length-2&&v>=HL[i+1][0])i++;const L=j=>onLine(HL[clamp(j,0,HL.length-1)],s),f=(v-HL[i][0])/(HL[i+1][0]-HL[i][0]),a=L(i-1),b=L(i),c=L(i+1),d=L(i+2),p=[0,1,2].map(q=>cr4(a[q],b[q],c[q],d[q],f));
    // the brow sinks, more on one side, and the slack at the back gets its length
    const k=1-abs(s),br=smooth(.20,0,v)*smooth(.35,.95,k);p[1]-=br*(.006+droop+.009*smooth(-.45,.45,s*flip));p[0]+=br*.006*flip;p[2]+=br*droop*.4;const tp=smooth(.86,1,v)*pow(max(0,k),3);p[1]-=tp*.040*(tip-1);p[2]-=tp*.022*(tip-1);p[0]*=grow;if(v<.3)p[2]+=(grow-1)*.10;return p};
  const sheet=(ins,dark)=>(u,v)=>{const s=u*2-1;let p=pt(s,v);const f=relief(s,v),o=V.nrm([p[0],(p[1]-.02)*(v<.3?1:.55),v<.3?.02:p[2]+.025]);p=V.mad(p,o,f*(ins?.6:1)-ins*smooth(0,.10,v));
    if(v>.16){for(let q=0;q<2;q++){const d=D(p[0],p[1],p[2]),w=.0085-(ins?.003:0);if(d<w)p=V.mad(p,G(p[0],p[1],p[2]),w-d)}}
    const k=1-abs(s),low=smooth(-.035,-.150,p[1])*smooth(.28,.60,v);let w=mixS(mixS(hs,nk,.62*low),ch,.30*smooth(.80,1,v)*smooth(-.11,-.17,p[1]));const sl=smooth(.72,.97,v)*smooth(.25,.80,k);w=mixS(w,t0,.72*sl);w=mixS(w,t1,.45*smooth(.90,1,v)*smooth(.6,.95,k));w=mixS(w,fe,.55*smooth(.17,0,v)*smooth(.35,.9,k));
    return{p:hwf(p),s:w,uv:[s*.17,v*.36],f}};
  const ref=[0,HO[1]-.01,HO[2]-.03],mk=(a,b,ins)=>{const F=sheet(ins),fs=[],M=K.grid(a,b,(u,v)=>{const r=F(u,v);fs.push(r.f);return r},ref);M.c=fs.map((f,i)=>{const v=((i/(a+1))|0)/b,e=lerp(.42,1.30,smooth(-.0065,.0120,f))*lerp(.80,1,smooth(0,.05,v));return[e,e,e]});return M};
  const H=mk(nu,nv,0),I=K.grid(nu>>1,nv>>1,sheet(.0048),ref);I.n=I.n.map(n=>V.mul(n,-1));
  K.keep(()=>K.out.emit(H,m),mk(18,9,0),m,1);const L={...lin,lay:6,ro:1,sh:p=>.015+.15*smooth(.080,.150,p[2]-HO[2])},J=K.grid(18,9,sheet(.015),ref);J.n=J.n.map(n=>V.mul(n,-1));K.keep(()=>K.out.emit(I,L),J,L,1);
  // a worn thread along the hem, missing here and there
  const E=[...Array(nu*2+1).keys()].map(i=>K.gp(H,i/nu/2,.028,.0010));for(const[a,b]of[[3,22],[25,51],[55,74],[79,94]])K.out.emit(ribbon(E.slice(a,min(b,E.length)),.0013,.0006),thread);
  // ---- the scarf of folds and the mantle
  const top=K.cx.shTop[0],bu=K.env.bulk||0,cl=bu+lift+(K.env.wide?.034:.022),ps=K.env.shoulders?1:0,PR=[0,.064,.07,.086,.15,.105,.22,.113,.29,.103,.37,.124,.45,.133,.52,.121,.61,.148,.70,.162,1,.198],PY=[0,1.536,.07,1.560,.15,1.557,.22,1.538,.29,1.526,.37,1.528,.45,1.507,.52,1.494,.61,1.494,.70,1.478,1,1.440];
  const cowl=(u,v)=>{const a=u*TAU,ca=cos(a),sa=sin(a),sd=abs(sa),fr=pow(max(0,ca),1.5),bk=max(0,-ca),in_=smooth(0,.10,v)*smooth(1,.72,v),vv=clamp(v+in_*(.075*sin(a+.7*flip)+.050*sin(a*2+2.1)+.020*sin(a*5+1)),0,1);
    let R=pl(vv,...PR),y=pl(vv,...PY);const roll=R-pl(vv,0,.066,.07,.086,.5,.126,1,.212);R+=fr*.55*roll+.5*bk*roll*0;y-=fr*pl(v,0,.006,.15,.020,.35,.050,.6,.076,1,.066)+bk*.014*(1-smooth(.5,1,v));y+=.006*sin(a*flip+.9)*in_;R+=.0045*(noise2(a*1.9+4,v*6)-.5)*in_*2+(.0065*fold1(((u*9+.3)%1)-.5,.16)+.004*sin(a*13+2))*smooth(.62,1,v);
    let x=sa*R*(1+.02*sd),z=.066+ca*R*(ca>0?.88:.90);if(v>.5){const k=smooth(.50,.74,v),g=top(clamp(x,-.22,.22),clamp(z,-.03,.10)),over=ps*.012*smooth(.115,.175,abs(x)),rest=(g>0?max(1.40,g-.030):1.40)+cl+over;const lie=smooth(.20,.80,sd);y=lerp(y,max(y,rest-.060*smooth(.72,1,v)*sd),k*lie);y=lerp(y,min(y,rest+.010),k*lie);y-=smooth(.62,1,v)*mantle*(.050+.050*bk+.034*fr)*(1-.35*sd)+smooth(.80,1,v)*dag(a);
      const Rb=K.SR(clamp(y,1.0,1.44),atan2(x,z-.045))+bu+lift+.018,rr=hypot(x,z-.045);if(rr<Rb&&abs(x)<.19&&y<1.475){const q=lerp(1,Rb/rr,k);x*=q;z=.045+(z-.045)*q}}
    const f=pl(vv,0,.45,.07,.95,.15,1.12,.22,.95,.29,.36,.37,1.05,.45,1.0,.52,.38,.61,1.08,.70,1,1,1);
    return{p:[x,y,z],s:mixS(mixS(mixS(mixS(nk,hs,.30*(1-smooth(0,.2,v))),ch,smooth(.14,.55,v)*.95),K.one(x>0?'pauL':'pauR'),(ps?.45:.30)*smooth(.12,.20,abs(x))*smooth(.55,.85,v)),nk,0),uv:[a*.19,v*.26],f}};
  const mc=(a,b)=>{const fs=[],M=K.grid(a,b,(u,v)=>{const r=cowl(u,v);fs.push(r.f);return r},p=>[0,p[1]-.10,.06],{close:true});M.c=fs.map(f=>{const e=lerp(.42,1.12,f);return[e,e,e]});return M},C=mc(52,19);
  K.keep(()=>K.plate(C,m,{th:.0035}),mc(22,8),m,1);const T=[...Array(105).keys()].map(i=>K.gp(C,i/104,.972,.0012));for(const[a,b]of[[0,31],[34,63],[66,104]])K.out.emit(ribbon(T.slice(a,b),.0013,.0006),thread);return{H,C}}
const hwf=p=>[p[0]+HO[0],p[1]+HO[1],p[2]+HO[2]];
// ------------------------------------------------------------ hands
const DG=[['i',.0088],['f',.0091],['r',.0086],['p',.0076]],F=[0,-.9627,.2707],T=[0,.2707,.9627];
const handFrame=(K,s)=>{const W=K.bp['hand'+s],sx=s==='L'?1:-1;return{W,sx,at:(a,b,c)=>[W[0]-sx*c,W[1]+F[1]*a+T[1]*b,W[2]+F[2]*a+T[2]*b],dir:(a,b,c)=>V.nrm([-sx*c,F[1]*a+T[1]*b,F[2]*a+T[2]*b])}};
const topAt=a=>pl(a,-.03,.0185,.006,.0185,.05,.0158,.085,.0140,.10,.0125),halfAt=a=>pl(a,-.03,.0190,.004,.0215,.035,.0335,.07,.0405,.10,.0405);
/** plate that lies on the back of the hand between a0 and a1 (metres from the wrist towards the knuckles) */
export const backPlate=(K,s,a0,a1,{o=.0022,lift=.0022,wrap=1,nu=10,nv=3,flute=0,cut=0}={})=>{const H=handFrame(K,s);return K.grid(nu,nv,(u,v)=>{const q=u*2-1,a=lerp(a1,a0,v)+cut*(1-q*q)*(1-v),h=halfAt(a)*wrap,t=topAt(a),e=pow(abs(q),3.2);let c=t*(1-.86*e)+o+lift*(1-v);if(flute)c+=flute*pow(.5+.5*cos((q*.97)*PI*4),2)*(1-e)*smooth(.0,.35,1-v);return{p:H.at(a,q*h*(1+.0*e)+.0008+(o+.0004)*Math.sign(q)*e,-c),s:mixS(K.one('hand'+s),K.one('forearm'+s),smooth(-.004,-.026,a)*.9),uv:[q*.04,a]}},H.at(.045,0,.012))};
/** small half shell on one finger bone. p0,p1 joints, t0..t1 along them */
const shell=(K,p0,p1,t0,t1,r,bk,w,m,{lift=.0012,dome=0,nu=6,nv=1,half=1.24,narrow=1}={})=>{const d=V.sub(p1,p0),l=V.len(d),e=V.mul(d,1/l),b=V.nrm(V.mad(bk,e,-V.dot(bk,e))),x=V.cross(e,b),M=K.grid(nu,nv,(u,v)=>{const an=(u*2-1)*half,t=lerp(t1,t0,v),R=r+lift*(1-v)+dome*sin(PI*v)*cos(an*.9);return{p:V.add(V.add(V.mad(p0,e,t*l),V.mul(b,cos(an)*R)),V.mul(x,sin(an)*(r*.985+.0003)*narrow)),s:w,uv:[an*.01,t*l]}},V.mad(V.mad(p0,e,(t0+t1)/2*l),b,-r*.5));K.out.emit(hem(M,.0009),m);return M};
/** Articulated hand of plate over a leather glove: three lames across the back, a cop on every knuckle that turns half with each bone, a lame on every finger bone.
 *  m plate, j joint cops (default m), rim edge of the back lames; fing 0 leaves the fingers in leather. No lame is wider than the finger under it, so closed fists never cross. */
export function plateHand(K,s,{m,j,rim,fing=1,lames=3,k=1.075,flute=.0016,studs}={}){j=j||m;const H=handFrame(K,s),fk=K.cx.fem?.9:1,bk=[H.sx,0,0],x=rim?{e:[.0016,rim,'b',4],th:.0014}:{th:.0014};
  const L=[[-.024,.010],[.000,.034],[.022,.080]].slice(3-lames);for(let i=0;i<L.length;i++){const last=i===L.length-1;K.plate(backPlate(K,s,L[i][0],L[i][1],{o:.0016+.0011*(L.length-1-i),lift:last?.0010:.0018,flute:last?flute:0,nv:last?4:2,nu:last?16:9,cut:.004}),m,x)}
  if(fing)for(const[n,r0]of DG){const A=K.bp[n+'A'+s],B=K.bp[n+'B'+s],C=K.bp[n+'C'+s],e=V.nrm(V.sub(C,B)),tip=V.mad(C,e,.0165),r=r0*fk*k,wA=K.one(n+'A'+s),wB=K.one(n+'B'+s),wC=K.one(n+'C'+s),w0=mixS(K.one('hand'+s),wA,.5),wAB=mixS(wA,wB,.5),wBC=mixS(wB,wC,.5);
    shell(K,B,C,.02,.92,r*.96+.0010,bk,wB,m);shell(K,C,tip,.02,1.0,r*.86+.0009,bk,wC,m,{lift:-.0010,nv:2});shell(K,A,B,.16,.92,r*1.05+.0010,bk,wA,m);
    const c=(p,q,rr,w,dome,h)=>{const d=V.nrm(V.sub(q,p));shell(K,V.mad(p,d,-h),V.mad(p,d,h),0,1,rr,bk,w,j,{lift:0,dome,nv:3,half:1.16})};c(A,B,r*1.06+.0030,w0,.0030,.0105);c(B,C,r*.99+.0014,wAB,.0026,.0078);c(C,tip,r*.90+.0011,wBC,.0021,.0066)}
  if(fing){const J0=K.bp['th'+s],J1=K.bp['tB'+s],d=V.nrm(V.sub(J1,J0)),e=H.dir(.88,.32,.32),b=H.dir(-.25,.55,-.8),r=.0110*fk*k,w0=K.one('th'+s),w1=K.one('tB'+s),M=V.mad(J1,e,.0310),E=V.mad(M,H.dir(.93,.25,.25),.0200);shell(K,J0,J1,.42,.94,r+.0012,b,w0,m,{nv:2,half:1.15});shell(K,J1,M,.10,.96,r*.96+.0010,b,w1,m,{half:1.15});shell(K,M,E,.04,.96,r*.84+.0010,b,w1,m,{lift:-.0010,nv:2,half:1.15});shell(K,V.mad(J1,d,-.009),V.mad(J1,e,.009),0,1,r+.0016,b,mixS(w0,w1,.5),j,{lift:0,dome:.0024,nv:3,half:1.12})}
  if(studs)knuckleStuds(K,s,studs)}
/** four low domes on the knuckles */
export function knuckleStuds(K,s,m,r=.0062,o=.0008){for(const[n,r0]of DG){const A=K.bp[n+'A'+s],sx=s==='L'?1:-1;K.riv({p:V.add(A,[sx*(r0*1.09+o),0,0]),n:[sx,0,0],s:mixS(K.one('hand'+s),K.one(n+'A'+s),.35)},r,m)}}
/** glove cuff that closes on the forearm: turned edge, seam, strap with a buckle. Short over coats and full shirt sleeves (env.wide), long otherwise */
export function gloveCuff(K,s,m,{t1=1.52,flare=.010,edge,stitch,strap,buckle,o=.0075,nu=20}={}){const wd=K.env.wide||K.env.puff,M=K.arm(s,1.6,nu,5,(u,v)=>[lerp(2.03,wd?1.84:t1,v),o+(wd?.006:0)*smooth(0,.6,v)+flare*pow(v,2.2)+.0009*sin(u*TAU*3+v*9)*(1-v)],'forearm');M.s=M.p.map((p,i)=>i<nu+1?mixS(K.one('forearm'+s),K.one('hand'+s),.55):K.one('forearm'+s));
  K.plate(M,m,{th:.0022,e:edge?[.0028,edge,'t',5]:undefined});if(stitch)K.out.emit(ribbon(K.side(M,'t',.0085,.0010),.0026,.0006),stitch);
  if(strap){const P=[];for(let i=0;i<=14;i++)P.push(K.gp(M,i/14*.999,wd?.30:.36,.0014));K.strap(P,.0075,.0017,strap,[s==='L'?.30:.75,.0095,buckle||strap])}return M}

// ------------------------------------------------------------ tunics and leg wear
/** cord or binding along every free edge of a cloth mesh */
export const piping=(K,M,r,m,keep)=>{for(const l of borders(M)){const q=(keep?l.filter(i=>keep(M.p[i])):l);if(q.length>6)K.out.emit(tube(q.map(i=>({p:V.mad(M.p[i],M.n[i],-.001),s:M.s[i],n:M.n[i]})),r,r*.9,4,{cap:false}),m)}};
/** one tail of a tunic: hangs from the belt over the thigh and goes with it. c, h middle and half width in degrees; y1 hem; cut: how much the hem rises at its corners */
export const tail=(K,{c,h,y0=1.035,y1=.745,o=.018,flare=.014,m,edge,er=.0034,nu=8,nv=6,cut=.012,skew=0,taper=.05,pleat=.004,th:tk=.0035,ex}={})=>{const cx=K.cx,M=K.grid(nu,nv,(u,v)=>{const s=u*2-1,k=1-v,a=(c+s*h*(1-taper*k))*D2,y=lerp(y0,y1+cut*s*s+skew*s,k),t=((a%TAU)+TAU)%TAU,r=max(K.BR(max(y,.97),a)+o,cx.RB.rs(max(y,.60),a,0,.045,.25)+o+.006)+flare*pow(k,1.3)+pleat*sin(a*17+c)*smooth(.05,.6,k);
  // half of it swings on the skirt's own joints, half is carried by the thigh below it
  const leg=mixS(K.one('thighL'),K.one('thighR'),smooth(.35,-.35,sin(a)*1.0)),w=mixS(cx.chS(t,sat((1-y)/.495)),leg,.55*smooth(.97,.80,y));return{p:[sin(a)*r,y,.045+cos(a)*r],s:w,uv:[a*.2,y]}},p=>[0,p[1],.045]);K.plate(M,m,{th:tk,...(edge?{e:[er,edge,'blr',4]}:{}),...ex});return M};
/** body and sleeves of a tunic, cut from the figure: slv sleeve (1 elbow, 2 wrist), v: depth of the neck opening, o distance */
export const tunicBody=(K,{m,slv=1.0,o=.016,v=1.30,w=.045,edge,er=.0034,y0=1.0,fold=.5})=>{const S=K.cloth({slv,y0,nk:p=>{const x=abs(p[0]),y=p[1];if(p[2]<.07)return 1.482-y;return y<v?1:min(1.482-y,x-w*pow(sat((y-v)/(1.46-v)),.8)-.002)},o:(p,q,t)=>o+(t>-1?.006+fold*.008*K.armFold(p,t):fold*.006*sin(atan2(p[0],p[2]-.045)*9+p[1]*14)*smooth(1.25,1.08,p[1])),m,hem:.006});if(edge)piping(K,S,er,edge,p=>p[1]>1.10||abs(p[0])>.24);return S};
/** leather leg guards over the trousers: closed from the knee down, open at the seat and the inside of the thigh, with a cut wing down the outside.
 *  straps [[y, buckle?],..]; wing width in metres (0 none) */
export function chaps(K,s,{m,edge,thread,buckle,strap,by=.475,o=.021,straps=[.70,.60],wing=.026,teeth=11,pants}){const sx=s==='L'?1:-1,ang=p=>{const c=K.legC(s,p[1]);return atan2(sx*(p[0]-c[0]),p[2]-c[1])},M=pants(K,{by,top:.965,o:p=>o+.003*sin(p[1]*60+ang(p)*2)*smooth(.62,.5,p[1])+.0025*noise2(p[0]*30,p[1]*22),h:.004,m,keep:p=>{if(p[0]*sx<.004)return-.02;const y=p[1],a=ang(p),t=smooth(.66,.88,y);return min((a+lerp(3.4,.75,t))*.08,(lerp(3.4,2.55,t)-a)*.08,.895+.055*sin(clamp(a,0,1.57))-y)}});piping(K,M,.0032,edge||m,p=>p[1]>by+.02);
  const bone=y=>mixS(K.one('thigh'+s),K.one('shin'+s),smooth(.565,.455,y));if(thread){const P=[...Array(15).keys()].map(i=>{const y=lerp(by+.03,.90,i/14),a=sx*70*D2;return{p:K.leg(s,min(y,.78),a,o+.0045).map((q,k)=>k===1?y:q),s:bone(y),n:dirs(a)}}).filter(q=>q.p[1]<.80);K.out.emit(ribbon(P,.0016,.0007),thread)}
  if(wing){const W=K.grid(teeth*2,2,(u,v,i)=>{const y=lerp(by+.025,.80,u),a=sx*98*D2,p=K.leg(s,min(y,.78),a,o+.001),d=(i&1?1:.48)*wing*(.65+.35*sin(PI*u));return{p:[p[0]+sx*d*v,y-(i&1?.010:0)*v,p[2]-.010*v],s:bone(y),uv:[u*.3,v*.03]}},p=>[p[0],p[1],p[2]-1]);K.out.emit(hem(W,.0025),m)}
  for(const y of straps){const P=[];for(let i=0;i<=18;i++){const a=i/18*TAU*.999;P.push({p:K.leg(s,y+.006*sin(a+1),a,o+.004),s:bone(y),n:dirs(a)})}K.strap(P,.0105,.0023,strap,[sx>0?.16:.84,.0125,buckle])}return M}
const dirs=a=>[sin(a),0,cos(a)];
