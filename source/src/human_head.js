// Sculpted heads: anatomical distance field -> landmark-aligned grid with slit lids and lips, eyes, ears, mouth. Head space = metres around HO.
import { smooth, lerp, clamp, sat } from './util.js';
import { V, mixS, loft, tube } from './human_mesh.js';
import { HO, EYE, EYER, LAY } from './human_tex.js';
import { growHair, growBeard, growBrows, hairDens, beardDens, npcStyle } from './human_hair.js';
const PI=Math.PI,TAU=PI*2,min=Math.min,max=Math.max,abs=Math.abs,sqrt=Math.sqrt,exp=Math.exp,pow=Math.pow;
const hyp=(a,b,c=0)=>sqrt(a*a+b*b+c*c),g1=(x,s)=>{x/=s;x*=x;return x>9?0:exp(-x)};
const smn=(a,b,k)=>{const h=k-abs(a-b);return h<=0?min(a,b):min(a,b)-h*h/k*.25},smx=(a,b,k)=>-smn(-a,-b,k);
const el=(x,y,z,a,b,c)=>{x/=a;y/=b;z/=c;const k0=sqrt(x*x+y*y+z*z);if(k0<1e-6)return -min(a,b,c);x/=a;y/=b;z/=c;return k0*(k0-1)/sqrt(x*x+y*y+z*z)};
const cp=(x,y,z,ax,ay,az,bx,by,bz,r0,r1)=>{const dx=bx-ax,dy=by-ay,dz=bz-az;x-=ax;y-=ay;z-=az;let t=(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz);t=t<0?0:t>1?1:t;x-=dx*t;y-=dy*t;z-=dz*t;return sqrt(x*x+y*y+z*z)-r0-(r1-r0)*t};
const pw=(x,...k)=>{if(x<k[0])return k[1]+(x-k[0]);for(let i=0;i<k.length-2;i+=2)if(x<k[i+2])return lerp(k[i+1],k[i+3],(x-k[i])/(k[i+2]-k[i]));return k[k.length-1]+(x-k[k.length-2])};
/** every number is a multiplier (1) or an offset (0) on the canonical adult head */
export const FACE0={w:1,jaw:1,chin:1,chinL:0,chinP:0,cleft:0,brow:1,browY:0,noseL:1,noseW:1,noseP:0,hook:0,tip:0,cheek:1,gaunt:.5,lips:1,mouthW:1,eye:1,tilt:0,hood:0,fem:0,neck:1,fat:0,ear:1,nl:1,asym:1};
export function headField(F){F={...FACE0,...F};const f=F.fem>.5?1:0,iw=1/F.w,fat=F.fat;
  const lk=clamp(1+.42*(F.lips-1)+.06*f,.8,1.32),yT=-.0380*F.noseL+.0030*f,yS=yT-.0112,yM=-.0738+(yS+.0507)*.45,yC=-.1195-.0055*F.chinL+.0118*f,yL=yM-.0168,zT=.1098+.0035*F.noseP-.0034*f+(F.noseL-1)*.020;
  const gx=(.0418-.0078*f)*F.jaw+.0050*fat,cx=(.0175-.0052*f)*F.chin,nW=F.noseW*(.92-.12*f),eS=F.eye*(1.13+.09*f),mW=.0252*F.mouthW*(1-.07*f);
  const yc=y=>pw(y,yC,-.1115,yM-.0112*lk,-.0802,yM,-.069,min(yS-.002,yM+.0088*lk),-.0602,yS,-.048,yT,-.0362,-.004,-.004),sx=y=>1+(nW-1)*smooth(-.012,yT,y)*smooth(yS-.008,yS+.002,y)+(F.mouthW-1)*g1(y-yM,.014);
  const can=p=>[p[0]*iw/sx(p[1]),yc(p[1])];
  const xin=EYE[0]-.0143*eS,xout=EYE[0]+.0140*eS,yin=EYE[1]-.0016-.0008*F.tilt,yout=EYE[1]+.0006+.0016*F.tilt+.0008*f,op=(f?1.02:.90)*(1-.20*F.hood);
  const lidU=a=>lerp(yin,yout,a)+.0045*eS*op*pow(max(0,4*a*(1-a)),.60)*(1+.10*(.5-a)),lidL=a=>lerp(yin,yout,a)-.0040*eS*(1-.12*F.hood)*pow(max(0,4*a*(1-a)),.72)*(1-.22*(.5-a));
  const neck=(x,y,z)=>{const k=F.neck*(.955+.10*fat);let d=cp(x*1.03,y,z,0,-.050,-.018,0,-.185,-.014,.0490*k,.0530*(.55+.45*k));
    d=smn(d,cp(x,y,z,.0530-.0065*f,-.028,-.018,.0125,-.190,.0300,.0064,.0076-.001*f),.022);d=smn(d,cp(x,y,z,.030-.006*f,-.153-.010*f,-.036,.085,-.228,-.042,.028-.005*f,.045),.04-.012*f);
    if(!f){d=smn(d,el(x,y+.1440,z-.0355,.0085,.0115,.0080),.014)}return d};
  // relief painted onto the front of the face: positive = outwards
  const relief=(X,x,y,z)=>{const fr=smooth(.030,.062,z);if(fr<=0||y>.075||y<-.125)return 0;const Y=yc(y),q=x/sx(y);let h=0;
    if(Y<-.040&&Y>-.105){const t=q/.0252,k=max(0,1-t*t),ym=-.0690-.0010*t*t+.0007*g1(q,.0045),yu=ym+.0078*pow(k,.78)-.0016*g1(q,.0034)-.0004,yl=ym-.0094*pow(k,.72);
      if(k>0){if(Y>=ym){const s=(Y-ym)/max(.0012,yu-ym);h+=F.lips*pow(k,.8)*(s<1?(.0044+.0006*f)*Math.sin(PI*(.16+.62*s)):(.0044+.0006*f)*Math.sin(PI*.78)*exp(-(s-1)*1.9));h+=F.lips*.0011*g1(q,.0048)*g1(Y-ym-.0022,.0026)}
        else{const s=(ym-Y)/max(.0012,ym-yl);h+=F.lips*pow(k,.8)*(s<1?(.0054+.0006*f)*Math.sin(PI*(.14+.62*s)):(.0054+.0006*f)*Math.sin(PI*.76)*exp(-(s-1)*2.1));h+=F.lips*.0006*g1(q-.0068,.0055)*g1(Y-ym+.0045,.0030)}
        h-=.0030*g1(Y-ym,.00125)*smooth(0,.25,k)}
      h-=.0009*g1(q-.0270,.0045)*g1(Y+.0702,.0046);h+=.0004*g1(q-.0345,.0070)*g1(Y+.0705,.0100);
      h-=.0010*g1(q,.0030)*smooth(-.0625,-.0590,Y)*smooth(-.0475,-.0510,Y);h+=.0007*g1(q-.0056,.0022)*smooth(-.0640,-.0595,Y)*smooth(-.0475,-.0510,Y);
      h-=.0024*g1(Y+.0868,.0042)*smooth(.022,.008,q);if(F.cleft)h-=.0016*F.cleft*g1(q,.0024)*g1(Y+.1010,.0075)}
    {const lx=.0190+.0150*sat((-.0400-Y)/.034)**1.1,s=q-lx,w=smooth(-.0350,-.0430,Y)*smooth(-.0790,-.0700,Y);h+=F.nl*w*(.0009*g1(s-.0055,.0065)-.0008*g1(s,.0026))}
    {const ex=x-EYE[0],cr=.0074*eS+.0012*f-21.7*ex*ex,yc_=EYE[1]+cr+.02*F.tilt*ex,w=smooth(.0175,.0135,abs(ex));h-=.0010*(1-.55*F.hood)*w*g1(y-yc_,.0014);h+=(.0006+.0016*F.hood)*w*g1(y-yc_-.0032+.0012*F.hood,.0026);
      const tx=lerp(0,1,sat((x-.0165)/.024)),ty=-.0105-.0062*tx-.0012;h-=(.0001+.0003*F.gaunt)*g1(y-ty,.0036)*smooth(.013,.0185,x)*smooth(.044,.034,x);h+=.0006*g1(y-ty-.0052,.0026)*g1(x-.0305,.010);h-=.0010*g1(hyp(x/(1)-.0172*nW,(y-yT+.0050)*.45),.0024)}
    if(!f)h+=.0011*g1(x-.0108,.0052)*g1(y-.0190,.0060);
    return h*fr};
  const A=.0010*F.asym;
  const D=(X,y,z)=>{X-=A*g1(y+.045,.035)*smooth(.05,.09,z);const x=abs(X)*iw;if(z>.04&&F.asym)y-=.00035*X/(abs(X)+.012)*F.asym*smooth(-.01,.02,y);
    // vault: long and narrow, a real forehead plane in front, temples pressed in
    let d=el(x,y-.0275,z+.0150,.0718-.0012*f,.0815,.0920);d=smn(d,el(x,y-.0360-.0020*f,z-.0215,.0600+.0015*f,.0560,.0705+.0032*f),.022+.006*f);
    d=smn(d,el(x,y+.028,z-.0230,.0500+.004*fat,.066,.0590),.024);
    if(d>.075&&y>-.03)return d-.036; // far away: a bound is enough
    // zygoma + arch, muzzle, mandible: small blends keep the planes readable
    const ck=F.cheek,ga=F.gaunt*(1-.34*f);d=smn(d,el(x-.0448+.0010*f,y+.0232,z-.0545,.0180,.0150*ck,.0196*(.35+.65*ck)),.024);d=smn(d,cp(x,y,z,.0550,-.0195,.0420,.0650,-.0085,.0040,.0042*ck,.0044),.027);
    d=smn(d,el(x,y-yM-.0080,z-.0585,.0290,.0290,.0378),.020);
    // lower face as one bevelled solid: flat side planes from cheekbone to jaw, sharp lower edge rising to the jaw angle
    if(y<.02&&y>-.17){const tt=(y-yC)/(-.018-yC),t=sat(tt),aw=pw(t,0,cx+.0125+.0010*f,.14,gx*.66+cx*.50+.0060+.0056*f,.42,gx+.0135-.0022*f,.62,gx*.42+.0375-.0030*ga-.0008*f,1,.0588),cz=pw(t,0,.0880,.2,.0895,.5,.0850,1,.0830),q=pw(t,0,1.75,.42,1.72,1,2.0),ex=x/aw,ez=z>.002?(z-.002)/(cz-.002):(.002-z)/.050,k0=pow(pow(ex,q)+pow(ez,q),1/q)+1e-6,g=hyp(pow(ex/k0,q-1)/aw,pow(ez/k0,q-1)/(z>.002?cz-.002:.050));
      let e=(k0-1)/g;const jl=yC-.0010+(.0310+.0050*f)*pow(sat((.0840-z)/.079),1.35);e=smx(e,(jl-y)*.90,.0085+.0065*f);e=smx(e,y-.004,.03);d=smn(d,e,.013)}
    d=smn(d,el(x-.0095*F.chin+.0085*f,y-yC-.0125,z-.0830-.0035*F.chinP+.0012*f,.0118*F.chin,.0124,.0140),.017+.007*f);
    if(!f)d=smn(d,el(x-gx-.0045,y-yC-.0640,z-.0190,.0060,.0250,.0170),.014);
    if(fat>.15){d=smn(d,el(x,y-yC-.0170,z-.0300,.0400,.0170+.0110*fat,.0420),.022);d=smn(d,el(x-.040,y+.054,z-.050,.014+.006*fat,.022,.018),.026)}
    d=smn(d,cp(x,y,z,.010,-.018,-.050,.014,-.135,-.034,.0375-.0035*f,.0325-.004*f),.024);if(y<-.045)d=smn(d,neck(x,y,z),.011);
    {const bu=.80-.55*min(1.3,ga)+.22*f;if(bu>.15)d=smn(d,el(x-.0350,y+.0500,z-.0570,.0190*(.7+.3*bu),.0250,.0205*(.55+.45*bu)),.020)}
    d=smn(d,el(x-.0470+.0030*ga,y+.0390,z-.0280,.0140,.0240,.0320),.022);
    // hollow under the cheekbone, temple
    d=smx(d,-el(x-.0790+.0045*ga,y+.0560,z-.0560,.0200,.0290,.0330),.020+.010*ga*(1-.35*f));
    d=smx(d,-el(x-.0835,y-.0190,z-.0480,.0195,.0270,.0260),.016);
    // brow ridge, orbit, eyeball under the lids
    const by=(f?.0172:.0160)+F.browY;if(!f)d=smn(d,cp(x,y,z,.0085,by+.0005,.0868+.0016*(F.brow-1),.0450,by-.0010,.0675,.0082*(.45+.55*F.brow),.0064*(.5+.5*F.brow)),.0095);else d=smn(d,cp(x,y,z,.012,by,.0835,.0440,by+.0012,.0670,.0070,.0062),.016);
    d=smx(d,-el(x-.0312,y-.0005,z-.0992,.0198,.0124,.0200),.0118);
    if(z>.05&&y>-.03&&y<.03)d=smn(d,hyp(x-EYE[0],y-EYE[1],z-EYE[2])-EYER-.0020,.0070);if(z>.04&&y<.01&&y>-.04)d=smn(d,el(x-.0305,y+.0160,z-.0728,.0165,.0080,.0072),.011);
    // nose
    if(z>.055&&y<.03){const hk=.0028*F.hook,tp=.0012*F.tip,rz=.0872-.0022*f;let n=cp(x*.94,y,z,0,.0095,rz,0,yT*.44,.0958+hk+.0012*F.noseP,.0044,.0042);n=smn(n,cp(x*.94,y,z,0,yT*.44,.0958+hk+.0012*F.noseP,0,yT*.90,zT-.0028,.0042,.0054),.007);
      n=smn(n,el(x-.0013,y-yT-tp,z-zT-.0006,.0061*(.7+.3*nW),.0062,.0078),.006);n=smn(n,cp(x,y,z,0,yT-.0070,zT-.0020,0,yS-.0005,.0930,.0029,.0034),.004);
      n=smn(n,cp(x,y,z,.0010,-.012,.0885,.0082*nW,yT-.0020,.0930,.0044,.0054),.007);n=smn(n,el(x-.0104*nW,y-yT+.0054,z-.0940,.0050,.0058,.0098),.0074);d=smn(d,n,.0080);
      d=smx(d,-el(x-.0067*nW,y-yS-.0004,z-.1015,.0031*(.5+.5*nW),.0046,.0066),.0022)}
    return d-relief(X,x,y,z)*(z>.03?1:0)};
  const G=(x,y,z,e=.0006)=>V.nrm([D(x+e,y,z)-D(x-e,y,z),D(x,y+e,z)-D(x,y-e,z),D(x,y,z+e)-D(x,y,z-e)]);
  const proj=(p,o=0,it=5)=>{let[x,y,z]=p,n;for(let i=0;i<it;i++){const d=D(x,y,z)-o;if(i<2||i===it-1)n=G(x,y,z);x-=n[0]*d;y-=n[1]*d;z-=n[2]*d;if(abs(d)<2e-4&&i>0)break}return{p:[x,y,z],n:n||G(x,y,z)}};
  const front=(x,y,z0=.135)=>{const mk=(Math.round(x*2e6)+1e6)*4e6+Math.round(y*2e6)+2e6,mv=FM.get(mk);if(mv!==undefined)return mv;let z=z0;for(let i=0;i<22;i++){const d=D(x,y,z);z-=d*.88;if(abs(d)<8e-5||z<.02)break}if(FM.size<6e3)FM.set(mk,z);return z},FM=new Map();
  return{D,G,proj,front,can,F,neck,L:{yT,yS,yM,yC,yL,lk,mW,xin,xout,yin,yout,lidU,lidL,eS,nW,zT,f}}}
const hw=p=>[p[0]+HO[0],p[1]+HO[1],p[2]+HO[2]];
/** the face itself. o:{out,b,S_,H,hi} -> skin grid, lids, lashes, eyes, mouth. dens:{hair(p),beard(cx,cy,p)} painted follicles; scalp:false drops triangles that hair hides */
export function makeFace(o){const{out,b,S_,hi,H,dens,cull,lash=1}=o,{D,G,F,L,front,can}=H,one=n=>[b(n),1],hs=one('head'),jw=one('jaw'),Q=hi?.80:.62,N=(n)=>max(1,Math.round(n*Q)),{yT,yS,yM,yC,mW}=L,f=L.f;
  // columns: half ring indices [nose, eye, temple, back]
  const c0=N(7),c1=c0+N(10),c2=c1+N(7),c3=c2+N(6),nu=c3*2,cm=N(11);
  const tI=Math.atan2(L.xin,front(L.xin*F.w,L.yin)),tO=Math.atan2(L.xout,front(L.xout*F.w,L.yout)),D2=PI/180,tN=12.8*D2*(.35+.65*L.nW),tMm=Math.atan2(mW,.0865);
  const map=(i,K)=>{for(let q=0;q<K.length-1;q++)if(i<=K[q+1][0]){const[a,A]=K[q],[c,C]=K[q+1];return lerp(A,C,(i-a)/(c-a))}return PI};
  const KE=[[0,0],[c0,tI],[c1,tO],[c2,95*D2],[c3,PI]],KN=[[0,0],[cm,tN],[c1,34*D2],[c2,95*D2],[c3,PI]],KM=[[0,0],[cm,tMm],[c1,36*D2],[c2,95*D2],[c3,PI]];
  const th=[KE,KN,KM].map(K=>[...Array(c3+1).keys()].map(i=>map(i,K)));
  const RW=[[.030,.0002,.1175,.1175,0],[.030,.045,.110,.106,3],[.030,.090,.077,.060,4],[.024,.090,.047,.030,4],[.016,.09,.0270,.010,4],[.004,.09,.0130,-.002,5],[-.0005,.09,-.0005,-.010,8],[-.008,.09,-.0125,-.018,5],[-.013,.09,yT*.76,-.030,5],[-.018,.09,yT-.001,-.036,5],[-.020,.09,yS-.0008,-.044,6],[-.040,.09,yM+.0078*L.lk,-.053,4],[-.060,.095,yM,-.060,4],[-.066,.1,yM-.0095*L.lk,-.066,4],[-.072,.1,L.yL-.001,-.070,3],[-.072,.095,yC+.011,-.078,4],[-.070,.075,yC-.001,-.088,4],[-.078,.045,yC-.0085,-.096,3],[-.105,.045,-.134,-.112,3],[-.150,.05,-.158,-.150,3],[-.205,.07,-.205,-.205,3]];
  const rows=[RW[0]];let je=0,jm=0,jA=0,jB=0;for(let i=1;i<RW.length;i++){const k=N(RW[i][4]);for(let j=1;j<=k;j++)rows.push(RW[i].map((v,c)=>lerp(RW[i-1][c],v,j/k)));if(i===5)jA=rows.length-1;if(i===6)je=rows.length-1;if(i===7)jB=rows.length-1;if(i===12)jm=rows.length-1}
  const NR=rows.length,mn=smooth;const half=i=>i<=c3?[i,1]:[nu-i,-1];
  const HC=H._c??={},gk=hi?'g':'l',NM=HC[gk+'n']??=[],AO=HC[gk+'a']??=[];const at=(j,i)=>{const r=rows[j],[k,s]=half(i),y=r[2],a=lerp(lerp(th[0][k],th[1][k],mn(-.012,-.028,y)),th[2][k],mn(yS,yM+.008,y))*s,q=Math.sin(a),c=Math.cos(a),w=.5+.5*c,yt=lerp(r[3],r[2],smooth(0,1,w)),dx=q*r[1],dy=yt-r[0],dz=c*r[1],l=hyp(dx,dy,dz)||1,X=dx/l,Y=dy/l,Z=dz/l;let t=.18;for(let n=0;n<18;n++){const d=D(X*t,r[0]+Y*t,Z*t);t-=d*(d>.006?.95:.8);if(abs(d)<1.2e-4)break}const tk=1-.13*smooth(-.162,-.200,r[0]+Y*t);return[X*t*tk,r[0]+Y*t,-.014+(Z*t+.014)*tk]};
  const M={p:[],s:[],n:[],f:[],x:[],uv:[]},hd=dens?.hair,bd=dens?.beard;
  const jawW=(p,low)=>{const x=abs(p[0]),y=p[1],z=p[2];if(y<-.152)return 0;let w=low?1:0;if(!low&&y>yM)w=x>mW*.94?.30*smooth(yS+.004,yM,y):0;else w=lerp(1,.40,smooth(mW*.94,.055,x));return w*smooth(-.004,.030,z)*smooth(-.152,-.114,y)};
  const nkW=(p,s)=>{const y=p[1]-.02*(1-smooth(-.005,.030,p[2]));let q=s;const a=smooth(-.088,-.142,y)*lerp(1-smooth(.034,.064,p[2]),1,smooth(-.132,-.156,p[1]));if(a>0)q=mixS(q,one('neck'),a);const c=smooth(-.150,-.200,p[1]);return c>0?mixS(q,one('chest'),c*.8):q};
  const put=(p,low,n,s,z=0)=>{const c=can(p);M.p.push(hw(p));M.n.push(NM[M.p.length-1]??=n||G(p[0],p[1],p[2],abs(p[0])<.0045?.0018:.0007));M.s.push(s||nkW(p,mixS(hs,jw,jawW(p,low))));M.x.push([hd?hd(p):0,bd?bd(c[0],c[1],p):0,z,1]);M.uv.push(c);return M.p.length-1};
  const g_=[],GC=HC[gk];if(GC)for(const r of GC)g_.push(r.slice());else{for(let j=0;j<NR;j++){const r=[];for(let i=0;i<nu;i++)r.push(at(j,i));g_.push(r)}HC[gk]=g_.map(r=>r.slice())}
  // open the lids: rows above and below the slit fan around the eyeball
  const lids={},sd=[1,-1];for(const s of sd){const cols=[];for(let k=c0;k<=c1;k++){const i=s>0?k:(nu-k)%nu,a=(k-c0)/(c1-c0),x=lerp(L.xin,L.xout,a)*F.w*s,yu=L.lidU(a),yl=L.lidL(a);cols.push({i,a});const S=(x,y)=>[x,y,front(x,y)];
      if(k===c0||k===c1){g_[je][i]=S(x,lerp(L.yin,L.yout,a));continue}
      const pu=g_[jA][i],pl=g_[jB][i];for(let j=jA+1;j<je;j++){const t=(je-j)/(je-jA);g_[j][i]=S(lerp(x,pu[0],t),lerp(yu,pu[1],pow(t,1.12)))}for(let j=je+1;j<jB;j++){const t=(j-je)/(jB-je);g_[j][i]=S(lerp(x,pl[0],t),lerp(yl,pl[1],pow(t,1.12)))}
      g_[je][i]=S(x,yu);cols[cols.length-1].lo=S(x,yl)}lids[s]=cols}
  const lidS=(s,p,t)=>mixS(one(s>0?'liL':'liR'),hs,t),id=[],loE=new Map(),loM=new Map();
  const eyeCol=new Map();for(const s of sd)for(const c of lids[s])if(c.lo)eyeCol.set(c.i,{s,...c});
  for(let j=0;j<NR;j++){const r=[];for(let i=0;i<nu;i++){const p=g_[j][i],k=half(i)[0];
      if(j===jm&&k<=cm){const x=mW*F.w*(k/cm)*half(i)[1],t=k/cm,y=yM-.0010*t*t+.0007*g1(abs(x),.0045);const q=[x,y,front(x,y)];if(k<cm){r.push(put(q,false,V.nrm(V.add(G(q[0],q[1]+.0014,q[2]),[0,-.25,0]))));loM.set(i,put(q,true,V.nrm(V.add(G(q[0],q[1]-.0014,q[2]),[0,.06,0]))))}else r.push(put(q,false));continue}
      const ec=eyeCol.get(i);if(ec&&j>jA&&j<=je){const t=(je-j)/(je-jA);r.push(put(p,false,null,lidS(ec.s,p,smooth(.34,1,t))));if(j===je)loE.set(i,put(ec.lo,false,null,hs))}else r.push(put(p,j>jm))}id.push(r)}
  const hid=i=>cull&&M.x[i][0]>.90&&cull(V.sub(M.p[i],HO));const hc=cull?M.p.map((_,i)=>hid(i)):null;
  for(let j=0;j<NR-1;j++)for(let i=0;i<nu;i++){const k=(i+1)%nu,lo=j===je?loE:j===jm?loM:null,a=lo?.get(i)??id[j][i],c=lo?.get(k)??id[j][k],d=id[j+1][i],e=id[j+1][k];if(hc&&hc[a]&&hc[c]&&hc[d]&&hc[e])continue;if((i+j)&1)M.f.push(a,d,c,c,d,e);else M.f.push(a,d,e,a,e,c)}
  const aoF=(h,n)=>{const a=D(h[0]+n[0]*.009,h[1]+n[1]*.009,h[2]+n[2]*.009)/.009,c=D(h[0]+n[0]*.022,h[1]+n[1]*.022,h[2]+n[2]*.022)/.022,k=clamp(.40*a+.60*c,0,1);return lerp(.70,1,k)*lerp(.66,1,smooth(-.165,-.118,h[1]+(h[2]<0?.03:0)))};
  M.c=M.p.map((p,i)=>{const v=AO[i]??=aoF(V.sub(p,HO),M.n[i]);return[v+(1-v)*.12,v+(1-v)*.04,v+(1-v)*.01]});out.emit(M,{slot:S_.skin,lay:LAY.skin,ro:.54,sc:1});
  // lid thickness, wet line, lashes, caruncle
  const RIM={slot:S_.skin,lay:LAY.skin,ro:.24,sc:4};
  for(const s of sd){const C=lids[s],n=C.length,E=[EYE[0]*F.w*s,EYE[1],EYE[2]],lb=one(s>0?'liL':'liR');
    const inn=p=>{const v=V.sub(p,E),l=V.len(v),q=V.mad(E,v,(EYER+.0001)/l),k=smooth(.0118,.0095,abs(p[0]-E[0]));return V.mix([p[0]-.0006*Math.sign(p[0]-E[0]),p[1]*.7+(E[1]-.0005)*.3,p[2]-.0032],q,k)};
    const U=C.map(c=>g_[je][c.i]),W=C.map(c=>c.lo||g_[je][c.i]);
    for(const up of[1,0]){const P=up?U:W,m={p:[],n:[],s:[],f:[],x:[],c:[],uv:[]};for(let i=0;i<n;i++)for(let k=0;k<3;k++){const p=P[i],q=k===0?p:k===1?V.mad(V.mix(p,inn(p),.42),V.nrm(V.sub(p,E)),.0002):inn(p);m.p.push(hw(q));m.n.push(V.nrm(V.add([0,up?-1:1,0],V.mul(V.nrm(V.sub(p,E)),k?.35:.9))));m.s.push(up?lb:hs);m.x.push([0,0,0,0]);m.uv.push([i*.01,k*.004]);m.c.push(up?[[.80,.62,.58],[.42,.26,.24],[.20,.10,.09]][k]:[[.94,.80,.78],[.92,.72,.72],[.50,.33,.33]][k])}
      for(let i=0;i<n-1;i++)for(let k=0;k<2;k++){const a=i*3+k;m.f.push(a,a+3,a+1,a+1,a+3,a+4)}out.emit(m,RIM);
      // lashes
      const len=(up?(f?.0056:.0036):(f?.0030:.0018))*lash,lm=loft((n-1)*2,2,(u,v)=>{const t=u*(n-1),i=min(n-2,Math.floor(t)),p=V.mix(P[i],P[i+1],t-i),o=V.nrm(V.sub(p,E)),e=pow(max(0,4*u*(1-u)),.35)*lerp(.75,1.12,u),d=V.nrm(V.add(o,[s*(u-.35)*.9,up?.10+v*.55:-.45,.25]));return{p:hw(V.mad(p,d,len*v*e)),s:up?lb:hs,uv:[u*.105,v*.004]}});lm.x=lm.p.map((_,i)=>[1,up?.35:.6,(up?(f?.60:.68):.86)+(up?.36:.14)*Math.floor(i/((n-1)*2+1))/2,0]);out.emit(lm,{slot:S_.dark,lay:LAY.hair,ro:.6,sc:1,sh:.6})}
    const fill={p:[],n:[],s:[],f:[],x:[],c:[],uv:[]},add=(A,col)=>{const o=fill.p.length;A.forEach((q,i)=>{fill.p.push(hw(q));fill.n.push([-s*.2,.15,1]);fill.s.push(hs);fill.x.push([0,0,0,0]);fill.uv.push([q[0]*3,q[1]*3]);fill.c.push(col[i>>1])});fill.f.push(o,o+1,o+2,o+1,o+3,o+2)};
    const kq=1;for(let i=0;i<kq;i++){const bz=q=>[q[0],q[1],q[2]+.0008];add([bz(inn(U[i])),bz(inn(W[i])),bz(inn(U[i+1])),bz(inn(W[i+1]))],[[.70,.47,.46],[.74,.56,.54]])}for(const i of[n-2]){const bz=q=>[q[0],q[1],q[2]-(i<n-2?.0010:0)];add([bz(inn(U[i])),bz(inn(W[i])),bz(inn(U[i+1])),bz(inn(W[i+1]))],[[.34,.24,.23],[.28,.18,.17]])}out.emit(fill,{...RIM,ro:.16});
    const ball=loft(hi?16:12,hi?7:6,(u,v)=>{const a=u*TAU,k=v*1.80,q=Math.sin(k),r=EYER*(1+.055*smooth(.66,.0,k));const wk=smooth(.62,.98,q),io=Math.cos(a)*s<0,wd=1+(io?.50:.24)*wk;return{p:hw([E[0]+Math.cos(a)*q*r*wd,E[1]+Math.sin(a)*q*r*(1-.25*wk*abs(Math.cos(a))),E[2]+Math.cos(k)*r-(io?0:.0034)*wk*abs(Math.cos(a))]),s:one(s>0?'eyL':'eyR'),uv:[Math.cos(a)*q,Math.sin(a)*q]}},{close:true,flip:true});ball.n=ball.p.map(p=>V.nrm(V.sub(p,hw(E))));ball.x=ball.p.map(()=>[0,0,s,0]);out.emit(ball,{slot:S_.white,lay:LAY.eye,ro:.06,sc:1})}
  // mouth: dark bag + two rows of teeth
  const gz=x=>max(front(x,yM),.03);{const bag=loft(10,5,(u,v)=>{const a=(u-.5)*2,x=a*mW*.96,up=v<.5,k=up?v*2:2-v*2,y=yM-.0010*a*a;return{p:hw([x*(1-.25*k),y+(up?.0004+.010*Math.sin(k*1.57)*(1-k*.4):-.0004-.010*Math.sin(k*1.57)*(1-k*.4)),gz(x)-.0010-k*.022]),s:mixS(hs,jw,up?0:1)}});out.emit(bag,{slot:S_.dark,lay:LAY.skin,ro:.5,sh:[1.6,.5,.45]});
    for(const up of[1,0]){const t=loft(12,2,(u,v)=>{const a=(u-.5)*2,x=a*.0185;return{p:hw([x,yM+(up?.0030-v*.0050:-.0034+v*.0046),gz(x)-.0060-.002*a*a+.0012*Math.sin(v*PI)]),s:mixS(hs,jw,up?0:1),uv:[u*.12,v*.03]}});out.emit(t,{slot:S_.white,lay:LAY.paint,ro:.22,sh:p=>{const q=abs(((p[0]/.0056)%1+1)%1-.5)*2;return[.86,.76,.58].map(c=>c*(.45+.55*pow(1-pow(q,8),1))*.8)}})}}
}
/** ears: helix, scapha, forked antihelix, concha, tragus, lobe */
export function makeEars(o){const{out,b,S_,hi,H,ring}=o,{F,L}=H,hs=[b('head'),1],k=F.ear*(L.f?.84:.93);
  const skx=(y,z)=>{let x=.085;for(let i=0;i<9;i++){const d=H.D(x,y,z);x-=d*.9;if(abs(d)<2e-4)break}return x};for(const s of[1,-1]){const nA=hi?16:13,nR=hi?8:6,HT=.0315*k,WD=.0178*k;
    const rim=a=>{const c=Math.cos(a),q=Math.sin(a);// a: 0 = back, +90 = top
      const up=smooth(-.3,.9,q),low=smooth(-.35,-1,q);return[c*WD*(1+.16*up)*(1+.04*low)-(c<0?-.0030*smooth(.6,-.2,q):0),q*HT*(1-.07*low)]};
    const ht=(p,q,r,a)=>{const c=Math.cos(a),si=Math.sin(a),front=smooth(.35,.95,-c),low=smooth(-.45,-.85,si);let h=0;const X=p/k,Y=q/k;
      h+=.0052*g1(r-.91,.09)*(1-.85*low)*(1-front*.55);h-=.0022*g1(r-.72,.09)*(1-low);
      const ah=g1(sqrt(((X+.0015)/.0092)**2+((Y+.0010)/.0145)**2)-1,.26);h+=.0058*ah*smooth(.9,.2,-c)*(1-low*.6);
      h-=.0072*smooth(1.0,.25,sqrt(((X+.0032)/.0085)**2+((Y+.0035)/.0112)**2));
      h+=.0045*g1(X+.0118,.0034)*g1(Y+.0040,.0050);h+=.0030*g1(X+.0040,.0045)*g1(Y+.0160,.0032);h+=.0022*g1(X+.0070,.0050)*g1(Y-.0035,.0022);h+=.0016*low*(1-r*.5);return h*k};
    const m=loft(nA,nR+2,(u,v,i,j)=>{const a=u*TAU,back=j>nR,r=back?[1.0,.62][j-nR-1]:[0,.16,.32,.46,.58,.70,.80,.90,1][Math.round(j*8/nR)],[rx,ry]=rim(a),p=rx*r,q=ry*r,h=back?(j===nR+1?-.0026:-.0060):ht(p,q,r,a),yy=-.0135+q-.05*p,zz=-.0010+p*-1*-1-.22*q+0;
      const z=-.0055-(-p)*-1*0-p-.20*q,sk_=back?0:skx(yy,z)+(r>.95?-.0004:.0007+.0012*(1-r)*0),out_=max(sk_,.0665*F.w+.0012+.33*max(0,p+WD*.75)+h*.92);return{p:hw([s*out_,yy,z]),s:hs,uv:[p,q+(back?.012*(j-nR):0)]}},{close:true,flip:s>0});
    const n=m.p.length;m.x=m.p.map(()=>[0,0,0,0]);m.c=m.p.map((_,ix)=>{const i=ix%(nA+1),j=Math.floor(ix/(nA+1));const a=i/nA*TAU,r=j>nR?1:[0,.16,.32,.46,.58,.70,.80,.90,1][Math.round(j*8/nR)],[rx,ry]=rim(a),X=rx*r/k,Y=ry*r/k,con=smooth(1.15,.35,sqrt(((X+.0032)/.0085)**2+((Y+.0035)/.0112)**2)),sc=g1(r-.72,.10)*smooth(-.4,.2,Math.sin(a));const v=(1-.58*con)*(1-.26*sc)*(j>nR?.75:1);return[v*1.10,v*(.88+.05*(1-con)),v*.84]});
    out.emit(m,{slot:S_.skin,lay:LAY.skin,ro:.50,sc:5});
    if(ring&&(s>0||L.f)){const P=[],c=[s*(.0665*F.w+.0062),-.0135-HT*.93-.0062,-.0055+HT*.19];for(let i=0;i<14;i++){const a=i/14*TAU;P.push({p:hw([c[0],c[1]+Math.sin(a)*.0070,c[2]+Math.cos(a)*.0070]),s:hs,n:[0,Math.sin(a),Math.cos(a)]})}out.emit(tube(P,.0010,.0010,5,{closed:true}),{slot:S_.trim,lay:LAY.metal,ro:.25,me:.95})}}}
/** called by the tailor for everyone who is not wearing a live look (townsfolk, crew, enemies). Captains carry their own head mesh, see human_face.js */
export function makeHead(o){const{face,st,H}=o;if(face.own)return{hs:[o.b('head'),1]};
  const S=npcStyle(face,st),top=st.hatY??.2,pf=!st.part||st.part==='face';
  const ctx={...o,top,mode:top<.12?'hat':'full'};
  if(pf){makeFace({...o,dens:{hair:hairDens(S.hair,S,H),beard:beardDens(S.beard,S)},cull:top>=.055&&top<.15?p=>p[1]>top+.012:null});if(!st.noEars)makeEars({...o,ring:st.earring});growBrows(ctx,S)}
  if(!st.part||st.part==='hair')growHair(ctx,S.hair,S);
  if(!st.part||st.part==='beard')growBeard(ctx,S.beard,S);
  return{hs:[o.b('head'),1]}}
