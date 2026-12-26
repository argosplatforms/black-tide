// The second half of the catalogue (round 26): blades through air, dying voices, caves, ships lying alongside, the hands on a weapon, rock and wading steps, far thunder.
/* A new sound is one S(...) line here: S(name, variants, sample rate, loudness (a cannon beside you is 1), reverb send, seconds, (R,variant)=>[layers], {drive,hp,fade,lo,top}).
   Then run gen_snd.py. How it is dealt, how far it carries and which bus it uses is one entry in soundbank.js; without one it gets sensible defaults. */
import {lerp} from './snd_math.js';
import {CH,N,T,M,F,Z,V,BUB,AH,OH,EE,UH,OO,jit as J,wood,steel,stone,coinM} from './synth.js';
import {S,gait,nb,low,grit,thump,sinE,ROPE,BEAM,crackle} from './sounds.js';

/* ================= blades through air =================
   The ear is told when the steel gets fast, and the tip is fastest 50 to 65 ms after that (measured on every blow). So the air swells up to pk and dies away behind it: no whoosh arrives after the blow */
/** air pushed aside: loudness and pitch both follow the speed of the edge. pk: when it is fastest, tl: how it dies away, f0 slow air, f1 at full speed, f2 the wake */
const AIR=({t=0,pk=.055,tl=.05,f0=300,f1=1500,f2=400,q=2,amp=1,grain=0})=>function*(o,sr,R){let lo=0,bd=0,g=0,h=0,G=1,gt=0;const s=t*sr|0,n=Math.min(o.length-s,(pk+tl*7)*sr|0),K=1/q;
  for(let i=0;i<n;i++){const x=i/sr,u=x/pk,e=u<1?Math.pow(Math.sin(u*Math.PI/2),2.4):Math.exp(-(x-pk)/tl)*(1+.5*(x-pk)/tl);if((i&CH)==CH)yield;
    if(!(i&15)){const f=u<1?lerp(f0,f1,Math.pow(u,1.5)):f2+(f1-f2)*Math.exp(-(x-pk)/(tl*1.1));g=Math.tan(Math.PI*Math.min(.45,f/sr));h=1/(1+g*(g+K))}
    if(grain&&--gt<=0){gt=sr/grain*(.3+R()*1.4);G=.35+R()*R()*1.5}
    const v=R()*2-1,H=(v-lo-(g+K)*bd)*h,b=g*H+bd,l=g*b+lo;bd=g*H+b;lo=g*b+l;o[i+s]+=amp*e*G*b*K}};
const pk=R=>.052+R()*.012;
S('swingKnife',5,32000,.22,.03,.24,(R)=>{const p=pk(R)*.85;return[AIR({pk:p,tl:.022,f0:1300,f1:3500*J(R,.1),f2:1500,q:1.5}),AIR({pk:p*.95,tl:.014,f0:1800,f1:4100*J(R,.08),f2:2200,q:2.2,amp:.5})]},{lo:1050,top:4700});
S('swingRapier',5,32000,.24,.03,.28,(R)=>{const p=.03+R()*.008;return[AIR({pk:p,tl:.032,f0:1500,f1:3300*J(R,.1),f2:1700,q:4.5}),AIR({pk:p,tl:.022,f0:900,f1:2100*J(R,.1),f2:1100,q:2,amp:.45})]},{lo:800,top:5200});
S('swing',6,32000,.36,.04,.42,(R)=>{const p=pk(R),f=J(R,.12);return[AIR({pk:p,tl:.055,f0:480,f1:1650*f,f2:560,q:1.5}),AIR({pk:p,tl:.042,f0:760,f1:2150*f,f2:900,q:6,amp:.5}),AIR({pk:p*.9,tl:.03,f0:300,f1:760,f2:380,q:1.2,amp:.5})]},{lo:430,top:3000});
S('swingAxe',5,24000,.6,.05,.62,(R)=>{const p=pk(R)*1.08,f=J(R,.12);return[AIR({pk:p,tl:.085,f0:110,f1:560*f,f2:170,q:1.5,grain:46}),AIR({pk:p,tl:.06,f0:150,f1:330*f,f2:130,q:2.4,amp:1.1}),AIR({pk:p*1.05,tl:.04,f0:300,f1:820*f,f2:330,q:2.6,amp:.45}),T({t:.004,a:.05,d:.07,amp:.11,f0:62,f1:84,k:.1})]},{lo:42,top:950});
S('swingGreat',5,24000,.68,.06,.8,(R)=>{const p=pk(R)*1.12,f=J(R,.12);return[AIR({pk:p,tl:.12,f0:140,f1:640*f,f2:190,q:1.3,grain:34}),AIR({pk:p,tl:.095,f0:150,f1:900*f,f2:260,q:5,amp:.7}),AIR({pk:p,tl:.1,f0:120,f1:260*f,f2:140,q:2,amp:1.1}),T({t:0,a:.055,d:.1,amp:.13,f0:52,f1:72,k:.12})]},{lo:38,top:1080});
S('swingBlunt',5,24000,.34,.04,.4,(R)=>{const p=pk(R);return[AIR({pk:p,tl:.055,f0:200,f1:760*J(R,.12),f2:260,q:1.1}),AIR({pk:p,tl:.04,f0:400,f1:1300,f2:500,q:.9,amp:.3,grain:60})]},{lo:160,top:1900});
S('swingStaff',4,24000,.36,.04,.5,(R)=>{const p=pk(R);return[AIR({pk:p,tl:.075,f0:170,f1:820*J(R,.12),f2:260,q:3}),AIR({pk:p*1.1,tl:.06,f0:260,f1:1300,f2:420,q:3.4,amp:.6})]},{lo:130,top:2200});

/* ================= the hands on a weapon: leather, scabbard, cloth, grip. Nothing rings ================= */
const strap=(t,d,f,a)=>F(t,d,u=>85+60*u,sinE(1),[[430*f,75,1],[1050*f,130,.75],[1850*f,250,.35]],a);
const slide=(t,d,f0,f1,a,g=620)=>N({t,bell:d,amp:a,f0,f1,q:1.1,type:'bp',grain:g});
S('draw',5,32000,.22,.04,.42,(R)=>{const f=J(R,.12);return[strap(0,.07,f,.4),slide(.03,.24*J(R,.1),2100*f,3500*f,.8,700),slide(.03,.2,900*f,1500*f,.5,240),M(.0,.3,wood(R,330*f,.4),.001),M(.235,.16,[[1450*f,1,.011],[2350*f,.6,.008]],.001)]},{lo:220,top:5200});
S('sheathe',5,32000,.22,.04,.46,(R)=>{const f=J(R,.12);return[slide(0,.26,3300*f,1700*f,.8,640),slide(.02,.24,1300*f,760*f,.5,220),M(.245,.5,wood(R,300*f,.5),.001),thump(.245,.35,170*f,95,.02,.024,1),strap(.25,.09,f*.9,.35)]},{lo:120,top:5200});
S('gripShift',6,24000,.18,.03,.4,(R)=>{const f=J(R,.14);return[N({bell:.16,amp:.5,f0:700*f,f1:1700*f,q:.7,type:'bp',grain:150}),strap(.05,.12,f,.7),M(.13+R()*.03,.5,wood(R,270*f,.55),.001),thump(.13,.3,150*f,90,.018,.02,1),nb(.2,.01,.03,.35,900,600,1,300)]},{lo:110,top:4400});
S('holster',5,24000,.18,.03,.42,(R)=>{const f=J(R,.14);return[strap(0,.16,f*.9,.8),slide(.02,.18,1500*f,800*f,.5,260),thump(.17,.4,145*f,85,.02,.026,1),M(.17,.35,wood(R,240*f,.4),.002)]},{lo:90,top:3800});
/* loading a gun, each piece on its own, so that every one can wait for the hand */
S('pouch',4,24000,.13,.02,.34,(R)=>{const f=J(R,.14);return[strap(0,.1,f,.7),N({t:.04,bell:.2,amp:.6,f0:900*f,f1:1700*f,q:.8,type:'bp',grain:190}),M(.19,.25,wood(R,620*f,.25),.001)]},{lo:200,top:4200});
S('powderPour',4,24000,.13,.02,.36,(R)=>[N({t:.0,bell:.3*J(R,.12),amp:1,f0:3000,f1:4300*J(R,.1),q:.9,type:'bp',grain:760}),M(0,.2,wood(R,740*J(R,.1),.25),.001),grit(9,.04,.28,4200,.35)],{lo:500,top:6500});
S('ramTap',5,32000,.2,.03,.2,(R)=>{const f=J(R,.09);return[N({bell:.06,amp:.35,f0:1300,f1:2600*f,q:1.4,type:'bp'}),M(.05,.6,[[590*f,1,.017],[1390*f,.6,.011],[2300*f,.35,.007]],.0008),thump(.05,.5,165*f,105,.018,.018,1),nb(.05,.001,.01,.4,1700,900,1)]},{hp:70,top:5200});
S('frizzen',4,32000,.15,.02,.16,(R)=>{const f=J(R,.08);return[M(0,.6,[[1900*f,1,.006],[3200*f,.7,.005]],.0003),nb(0,.0006,.004,.8,3600*f,2400,1),M(.028,.6,[[1350*f,1,.008],[2700*f,.6,.005]],.0003),M(.028,.3,wood(R,430*f,.4))]},{hp:200,top:6500});
/** what falls out of a dead hand: two or three bounces, short, on boards */
S('weaponDrop',5,32000,.3,.08,.75,(R)=>{const f=J(R,.14),L=[];let t=0,a=1,s=.2+R()*.07;for(let i=0;i<4;i++){L.push(M(t,.3*a,steel(R,980*f*J(R,.06),.13),.0004),M(t,.6*a,wood(R,235*J(R,.1),.7)),thump(t,.5*a,170,95,.02,.026,1),nb(t,.0008,.007,.7*a,2600,1300,1));t+=s;s*=.52;a*=.5}return[...L,N({t:.05,bell:.4,amp:.12,f0:1900,f1:1100,q:1,type:'bp',grain:420})]},{hp:80,top:6000});
S('weaponSoft',4,24000,.2,.02,.4,(R)=>[thump(0,.8,135*J(R,.1),70,.03,.035,1.2),nb(0,.004,.04,.8,1500*J(R,.12),800,.8,700),M(.004,.12,steel(R,900*J(R,.1),.1),.001),grit(10,.03,.24,2700,.4)],{top:4200});

/* ================= dying ================= one of six for each kind of man, once. No two have the same shape: a cry cut off, a long fall, a choke, a gasp ================= */
const G=(t,dur,f,A,B,amp,o={})=>V({t,dur,f,A,B,amp,breath:.35,rough:.35,rel:1,...o}),gurg=(t,d,n,a)=>BUB(n,t,t+d,170,620,a,1),last=(t,f,k,a=.3)=>V({t,dur:.36,f:[f,f*.8],A:UH(k),amp:a,breath:2,rough:.7,att:.2});
const DIE=[(R,p,k)=>[G(0,.62,[p,p*1.45,p*1.25,p*.7],AH(k),UH(k),1,{rough:.5}),last(.66,p*.5,k)],
  (R,p,k)=>[G(0,1.15,[p*.95,p*1.12,p*.98,p*.8,p*.52],OH(k),OO(k),.95,{rough:.35,att:.09,rel:.8})],
  (R,p,k)=>[G(0,.2,[p*1.1,p*1.3,p],UH(k),OH(k),1,{rough:.3,rel:1.5}),G(.27,.75,[p*.75,p*.8,p*.6,p*.5],AH(k),UH(k),.6,{rough:.85,breath:.8}),gurg(.3,.65,16,.55)],
  (R,p,k)=>[V({t:0,dur:.24,f:[p*1.2,p*1.5],A:EE(k),B:AH(k),amp:.45,breath:2.2,rough:.2,att:.3}),G(.27,.7,[p*1.2,p*1.02,p*.7,p*.45],AH(k),OH(k),.9,{rough:.45})],
  (R,p,k)=>[G(0,.34,[p*1.25,p*1.55,p*1.3],AH(k),EE(k),1,{rough:.4,rel:1.2}),G(.4,.3,[p*.9,p*.85,p*.6],UH(k),UH(k),.55,{rough:.6}),last(.74,p*.45,k,.35)],
  (R,p,k)=>[G(0,.95,[p*.8,p*.92,p*1.15,p*.9,p*.55],UH(k),AH(k),.95,{rough:.65,att:.16,rel:.7}),gurg(.55,.4,7,.3)]];
const dying=(n,l,P,K,o,x)=>S(n,P.length,24000,l,.1,1.45,(R,v)=>[...DIE[(v+(o.off||0))%6](R,P[v],K[v]),...(x?.(R,v)||[])],{hp:60,drive:1.25,fade:.15,top:o.top||6200});
dying('diePirate',.5,[128,108,142,118,134,101],[.99,.94,1.03,.97,1.01,.92],{},(R)=>[N({bell:.08,amp:.12,f0:900,f1:1600,q:.8,type:'bp',grain:150})]);
dying('dieNavy',.46,[152,139,168,146,176,133],[1.05,1.02,1.09,1.04,1.1,1],{off:3,top:7000});
dying('dieHeavy',.6,[82,71,92,76,86,66],[.86,.83,.89,.85,.87,.81],{off:1,top:4600},(R)=>[T({t:.02,a:.06,d:.28,amp:.22,f0:74,f1:52,k:.3})]);
dying('dieF',.44,[238,214,262,226,248],[1.17,1.14,1.2,1.15,1.18],{off:4,top:7800});
S('dieBones',5,24000,.42,.08,1.05,(R)=>[crackle(9,0,.1,2100,.8),Z(13,(i,R)=>{const t=Math.pow(i/13,1.4)*.78*J(R,.15);return M(t,.75*(1-t*.9),[[(480+R()*520),1,.013],[(1050+R()*700),.8,.009],[(2100+R()*600),.4,.005]],.0004)}),N({t:0,bell:.6,amp:.35,f0:420,f1:240,q:2,type:'bp',grain:40})],{hp:120,top:5200});

/* ================= caves, forts, old timber ================= */
/** one bat, or two: quick leathery wings that come and go, and thin falling chirps that close up as it nears something */
S('bats',7,32000,.3,.42,1.9,(R,v)=>{const c=.42+R()*.4,L=[],w=11+R()*4,two=v%3==2;for(let k=0;k<(two?2:1);k++){const o=k*(.21+R()*.16),W=w*J(R,.1);for(let i=0;i<20;i++){const t=o+i/W*J(R,.05),g=Math.exp(-Math.pow((t-o-c)/.26,2));if(t>1.75||g<.03)continue;L.push(N({t,bell:.038+R()*.012,amp:2.4*g,f0:420*J(R,.12),f1:1250*J(R,.18),q:.9,type:'bp',grain:330}),nb(t+.03,.001,.006,.6*g,1900*J(R,.15),1200,1.4))}
    let t=o+.06,s=.12;while(t<o+c+.35){const g=.25+.75*Math.exp(-Math.pow((t-o-c)/.34,2)),f=(7600+R()*1500)*(k?.9:1);L.push(T({t,a:.0015,d:.0042,amp:.4*g,f0:f*1.22,f1:f*.66,k:.006}));t+=s*J(R,.12);s=Math.max(.022,s*.86)}}return L},{hp:260,fade:.2});
/** a drop into a still pool: a ping with a small upward bend, and the cave answers three times */
S('drip',7,24000,.11,.36,1.15,(R)=>{const f=1800+R()*1400,L=[];let a=1,t=0;const s=.13+R()*.09;for(let i=0;i<4;i++){L.push(T({t,a:.0012,d:.026*(1-i*.12),amp:a,f0:f*.86,f1:f*(1-i*.012),k:.007}),T({t:t+.004,a:.003,d:.012,amp:a*.35,f0:f*.47,f1:f*.62,k:.01}));t+=s*J(R,.03);a*=.42}return[nb(0,.0008,.004,.35,3000,2000,1),...L]},{hp:400,top:5200});
S('rockSettle',5,16000,.2,.4,2.6,(R)=>[T({t:0,a:.25,d:.4,amp:.13,f0:66*J(R,.12),f1:47,k:.6,drive:1.6}),N({t:.02,a:.3,d:.4,amp:2.6,f0:300,f1:130,k:.6,grain:22}),F(.1,.8,u=>17+16*u,sinE(1.2),[[150,40,1],[290,60,.7],[610,90,.3]],.55),Z(12,(i,R)=>M(.35+Math.pow(R(),1.3)*1.5,.24*(.3+R()),stone(R,620+R()*900),.0006)),grit(9,.4,1.8,1900,.2)],{hp:28,fade:.6});
/** old timber takes the weight: slow stick and slip, no two alike, dark */
S('timberSettle',7,16000,.2,.26,1.7,(R,v)=>{const d=.35+R()*.7,a=15+R()*15,k=J(R,.2)*.78,b=a*(.6+R()*.9);return[F(.02,d,u=>lerp(a,b,u)*(1+.2*Math.sin(u*9+v)),u=>Math.pow(Math.sin(Math.PI*u),1.6),BEAM(k),1),v%2?M(d*.9,.35,wood(R,130*k,1.3),.002):thump(d*.8,.25,96,60,.03,.05,1)]},{hp:60,top:2400,fade:.3});
S('ropeSettle',6,16000,.16,.12,1,(R)=>{const d=.22+R()*.3,k=J(R,.16);return[F(0,d,u=>34+22*u,sinE(1.5),ROPE(k*.85),.9),nb(.04,.05,.09,.35,700*k,480,.9,160),R()<.5&&M(d,.2,wood(R,260*k,.5),.002)]},{hp:110,top:2200,fade:.2});

/* ================= two ships made fast ================= the iron bites, the lines take the strain, the fenders take the hull. Once ================= */
S('hookBite',5,32000,.44,.1,.55,(R)=>{const f=J(R,.1);return[nb(0,.0005,.008,1.3,3300*f,1500,.9),M(0,.42,steel(R,760*f,.09),.0004),M(.003,1,wood(R,215*f,1)),thump(0,.7,170*f,84,.024,.045,1.7),crackle(5,.01,.09,2100,.7),M(.075+R()*.02,.35,wood(R,330*f,.5))]},{hp:50,top:6200});
S('ropeCinch',4,24000,.36,.06,.8,(R)=>{const f=J(R,.1);return[F(0,.4,u=>60+170*u*u,u=>Math.pow(u,.8)*(u>.94?(1-u)/.06:1),ROPE(f),1),N({bell:.38,amp:.5,f0:600*f,f1:1700*f,q:.9,type:'bp',grain:210}),thump(.39,.7,150*f,82,.025,.04,1.4),M(.39,.5,wood(R,240*f,.7),.001),nb(.4,.004,.03,.5,900,500,1)]},{hp:70,top:4200});
S('fenderThud',4,24000,.7,.14,1.3,(R)=>{const f=J(R,.08);return[thump(0,.95,118*f,52,.05,.12,1.9),M(.002,1.1,wood(R,96*f,2.2),.003),nb(0,.01,.05,1.1,480*f,220,.8,60),F(.06,.4,u=>48-20*u,u=>1-u,ROPE(.7*f),.35),thump(.2+R()*.05,.45,92*f,50,.05,.09,1.3),N({t:.12,a:.1,d:.16,amp:.35,f0:700,f1:320,q:.8,type:'bp',grain:90})]},{hp:28,top:2600,fade:.3});

/* ================= far thunder: no crack, no clap. It starts somewhere, rolls, and goes on after you stopped listening ================= */
S('thunderFar',4,12000,.5,.12,8.2,(R)=>{const L=[];let t=.05;for(let i=0;i<11;i++){const u=i/10,a=(u<.22?u/.22:Math.exp(-(u-.22)*2.6))*(.55+R()*.7);L.push(N({t,a:.16+R()*.22,d:.42+R()*.4,amp:a*4.6,f0:330*Math.exp(-u*.8)*J(R,.18),f1:105,k:.7,grain:9}));t+=.28+R()*.42}
  return[...L,T({t:.35,a:.5,d:1.3,amp:.2,f0:62*J(R,.08),f1:42,k:1.6,drive:1.8}),T({t:2.1+R(),a:.4,d:.9,amp:.12,f0:56,f1:40,k:1.2,drive:1.6})]},{drive:1.2,hp:30,top:460,fade:2});

/* ================= two more grounds ================= */
// living rock and fort stone: heavier than the paving of the town, dull, with grit that rolls away, and a room around it
gait('stepRock',.3,.34,.36,(R,k,t)=>[low(1.15,142*k,58,.028,.0014),nb(0,.0015,.013,1,1350*k,640,.8,500),M(.001,.3,stone(R,330*k),.001),nb(t,.006,.022,.5,1500*k,1000,.8,900),grit(11,.05,.28,2200,.42),R()<.4&&M(.12+R()*.1,.2,stone(R,900+R()*500),.0006)],
  (R,k,t)=>[low(.6,126*k,70,.024,.005),nb(0,.005,.018,.62,1000*k,560,.8,420),M(.004,.14,stone(R,300*k),.002),nb(t,.008,.022,.42,1300*k,900,.8,800),grit(6,.08,.28,2000,.3)],{top:4200});
// water to the shin or the knee: the leg pushes a wave, the foot never slaps
gait('stepWade',.05,.72,.74,(R,k,t)=>[low(.8,112*k,50,.05,.006),N({bell:.34,amp:1.1,f0:330*k,f1:880*k,q:.9,type:'bp',grain:70}),nb(t+.06,.05,.1,.6,1300*k,700,.7,150),BUB(16,.1,.6,300,1100,.4)],
  (R,k,t)=>[low(.4,98*k,52,.04,.012),N({bell:.42,amp:.9,f0:280*k,f1:680*k,q:.9,type:'bp',grain:56}),nb(t+.08,.07,.1,.4,900*k,560,.8,110),BUB(11,.14,.64,260,900,.36)],{top:3800});
