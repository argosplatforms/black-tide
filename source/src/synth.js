// Drawing tools for every synthesised sound in the game. Generators add into a Float32Array and yield often, so work can be spread over frames.
import {lerp,clamp,rng} from './snd_math.js';
export const TAU=Math.PI*2,num=(x,d)=>Number.isFinite(x)?x:d;
/* ---------- drawing helpers: generators that add into `o` (Float32Array at rate sr) and yield every CH samples ---------- */
export const CH=8191;
export const buf=(sr,s)=>new Float32Array(Math.ceil(sr*s));
/** noise through a state-variable filter whose cutoff glides f0 -> f1 with time constant k; attack a, exp decay d (or bell:dur) */
export function* noise(o,sr,R,{t=0,a=.001,d=.1,bell=0,amp=1,f0=1000,f1=f0,k=d,q=.7,type='lp',grain=0}){
  const s=t*sr|0,len=bell?bell:a+d*7,n=Math.min(o.length-s,len*sr|0);let lo=0,bd=0,g=0,h=0,G=1,gt=0,E=1;const ed=Math.exp(-1/(d*sr)),K=1/q,T=type=='lp'?0:type=='bp'?1:2;
  for(let i=0;i<n;i++){const x=i/sr;
    if(!(i&31)){const f=Math.min(sr*.45,bell?f1+(f0-f1)*Math.pow(Math.cos(Math.PI*Math.min(1,x/bell)),2):f1+(f0-f1)*Math.exp(-x/k));g=Math.tan(Math.PI*f/sr);h=1/(1+g*(g+K))}
    if(grain&&--gt<=0){gt=sr/grain*(.3+R()*1.4);G=.15+R()*R()*1.7}
    if((i&CH)==CH)yield;const v=R()*2-1,hp=(v-lo-(g+K)*bd)*h,b=g*hp+bd,l=g*b+lo;bd=g*hp+b;lo=g*b+l;
    let e;if(bell){e=Math.sin(Math.PI*i/n);e*=e}else if(x<a)e=x/a;else{e=E;E*=ed}
    if(i+s>=0)o[i+s]+=amp*e*G*(T==0?l:T==1?b*K:hp)}}
/** sine with exponential pitch glide */
export function* tone(o,sr,{t=0,a=.002,d=.2,amp=1,f0=200,f1=f0,k=.05,drive=0}){const s=t*sr|0,n=Math.min(o.length-s,(a+d*7)*sr|0);let p=0,E=1,q=f0-f1;const ed=Math.exp(-1/(d*sr)),qd=Math.exp(-1/(k*sr)),w=TAU/sr,td=drive?1/Math.tanh(drive):1;
  for(let i=0;i<n;i++){const x=i/sr;if((i&CH)==CH)yield;p+=w*(f1+q);q*=qd;let e;if(x<a)e=x/a;else{e=E;E*=ed}let v=Math.sin(p);if(drive)v=Math.tanh(v*drive*(1+.25*v))*td;o[i+s]+=amp*v*e}}
/** struck object: list of [freq,amp,decay] ringing modes (recursive sines, cheap) */
export function* modes(o,sr,t,amp,L,soft=.0006){const s=t*sr|0;for(const [f,A,d] of L){if(f>sr*.46)continue;const n=Math.min(o.length-s,d*7*sr|0),w=TAU*f/sr,r=Math.exp(-1/(d*sr)),c=2*r*Math.cos(w),r2=r*r;
  let y1=0,y2=-Math.sin(w)/r;const at=soft*sr;for(let i=0;i<n;i++){const y=i?c*y1-r2*y2:0;if(i){y2=y1;y1=y}else{y2=-Math.sin(w)/r;y1=0}o[i+s]+=amp*A*y*(i<at?i/at:1)}if(n>3000)yield}}
/** run excitation x through parallel resonators [freq,bandwidth,gain], add to o */
export function* formants(o,x,sr,L,amp=1){for(const [f,bw,g] of L){const r=Math.exp(-Math.PI*bw/sr),c=2*r*Math.cos(TAU*f/sr),r2=r*r,k=(1-r)*2;let a=0,b=0;for(let i=0;i<x.length;i++){const y=k*x[i]+c*a-r2*b;b=a;a=y;o[i]+=amp*g*y}yield}}
/** stick-slip friction: jittered impulse train, rate(u)/env(u) over 0..1 */
export function stick(sr,R,dur,rate,env){const x=buf(sr,dur),n=x.length;let i=0;while(i<n){const u=i/n,e=env(u)*(.5+R()*.8);x[i]+=e;if(i+2<n)x[i+2]-=e*.6;for(let j=0;j<40&&i+j<n;j++)x[i+j]+=(R()-.5)*e*.25*(1-j/40);i+=Math.max(8,sr/rate(u)*(.82+R()*.36)|0)}return x}
/** remove DC, optional saturation, fade edges, normalise */
export function done(o,sr,{peak=.9,drive=0,hp=24,fade=.06}={}){let l=0,m=0;const a=1-Math.exp(-TAU*hp/sr),n=o.length,f=Math.max(64,Math.min(n*.3,fade*sr))|0;
  for(let i=0;i<n;i++){l+=(o[i]-l)*a;let v=o[i]-l;o[i]=v;v=Math.abs(v);if(v>m)m=v}
  if(drive){for(let i=0;i<n;i++)o[i]=Math.tanh(o[i]/m*drive);m=Math.tanh(drive)}
  const k=m>0?peak/m:0;for(let i=0;i<n;i++)o[i]*=k*(i>n-f?(n-i)/f:1)*(i<16?i/16:1);return o}
/* ---------- gull: harmonic voice with moving formants ---------- */
// one cry: pitch leaps up, hangs, then falls away ("kyee-ow"); 2nd/3rd harmonic dominate as in real herring gulls
function* cry(o,sr,R,t,dur,f,amp,{rough=.3,up=.7,end=.62,open=1}={}){const s=t*sr|0,n=Math.min(o.length-s,dur*sr|0),H=8,g=new Float32Array(H+1),gT=new Float32Array(H+1);let p=R()*6,nz=0;
  const fl=24+R()*14,ph=R()*6,hang=.45+R()*.15;
  for(let i=0;i<n;i++){const u=i/n,x=i/sr;if((i&2047)==2047)yield;
    let c=u<.16?lerp(up,1,Math.sin(u/.16*Math.PI/2)):u<hang?lerp(1,.93,(u-.16)/(hang-.16)):lerp(.93,end,Math.pow((u-hang)/(1-hang),.8));
    c*=1+.012*Math.sin(TAU*fl*x+ph)+.006*Math.sin(TAU*7*x);const w=f*c;
    if(!(i&63)){const F1=lerp(1500,1950,Math.sin(Math.PI*Math.min(1,u*1.25)))*open,F2=3000*open;for(let h=1;h<=H;h++){const q=w*h,A=Math.exp(-Math.pow((q-F1)/520,2))+.3*Math.exp(-Math.pow((q-F2)/600,2))+.05/h;gT[h]=h*w>sr*.45?0:A}if(!i)g.set(gT)}
    p+=TAU*w/sr;let v=0;for(let h=1;h<=H;h++){g[h]+=(gT[h]-g[h])*.02;v+=g[h]*Math.sin(p*h+h*.7)}
    nz+=((R()*2-1)-nz)*.35;                                                             // breath + throaty rattle at the start and the break
    const rg=rough*(Math.exp(-u*9)+.6*Math.exp(-Math.pow((u-hang-.1)/.12,2)));v*=1-rg*(.5+.5*Math.sin(p*.5));v+=nz*.13*(1-u);
    o[i+s]+=amp*v*Math.min(1,u/.07)*Math.pow(1-u,.55)}}
export function* gull(R,sr,kind){const o=buf(sr,[3.7,2.5,2.4,2.7,3.2][kind]),f=(k=1)=>(790+R()*120)*k;let t=.02;const b=f();
  if(kind==0){for(let i=0;i<2;i++){yield* cry(o,sr,R,t,.5+R()*.06,b*(.94+i*.05),.75,{end:.6});t+=.62;yield}for(let i=0;i<7;i++){const d=.2-.006*i;yield* cry(o,sr,R,t,d,b*(1.12-.028*i),.95-.09*i,{rough:.4,up:.78});t+=d+.075+i*.004;yield}}
  else if(kind==1){for(let i=0;i<4;i++){yield* cry(o,sr,R,t,.36+R()*.07,b*(1.04-.03*i)*(.98+R()*.04),[.8,1,.8,.5][i],{end:.58});t+=.5+R()*.05;yield}}
  else if(kind==2){for(let i=0;i<6;i++){yield* cry(o,sr,R,t,.13+R()*.02,b*(1.15-.03*i),[.6,.9,1,.85,.65,.45][i],{rough:.55,up:.85,end:.74});t+=.215+i*.006;yield}yield* cry(o,sr,R,t+.12,.46,b*.96,.5,{end:.6})}
  else if(kind==3){yield* cry(o,sr,R,t,.74,b*.92,.85,{end:.66,rough:.2});t+=.9;yield;yield* cry(o,sr,R,t,.42,b*1.05,.9);t+=.55;yield;yield* cry(o,sr,R,t,.44,b,.55)}
  else{for(let i=0;i<3;i++){yield* cry(o,sr,R,t,.33,b*(1.06-.03*i),.95-.1*i);t+=.46;yield}t-=.12;for(let i=0;i<4;i++){yield* cry(o,sr,R,t,.25,b*1.17*(1-.025*i),.34,{open:1.05});t+=.34;yield}}
  let l=0,q=0;const D=[.083,.151,.237].map(x=>x*sr|0);                                  // air absorption and a soft scatter off the water
  for(let i=0;i<o.length;i++){l+=(o[i]-l)*.55;q+=(l-q)*.75;o[i]=q}yield;
  const w=o.slice();for(let i=0;i<o.length;i++){for(let k=0;k<3;k++)if(i>=D[k])o[i]+=w[i-D[k]]*[.13,.09,.06][k]}
  return done(o,sr,{hp:420,fade:.2})}
/* ---------- more drawing tools ---------- */
/** voice: a glottal pulse train with a pitch line `f` (points), morphing from vowel A to vowel B */
export function* vox(o,sr,R,{t=0,dur=.4,f=[130,150,90],A,B=A,amp=1,breath=.15,rough=0,att=.05,rel=1.15,jit=.02}){const n=dur*sr|0,x=buf(sr,dur+.08),L=f.length-1;let p=0,l=0;
  for(let i=0;i<n;i++){if((i&CH)==CH)yield;const u=i/n,q=u*L,k=q|0,w=q-k,F=(f[k]+(f[Math.min(L,k+1)]-f[k])*w*w*(3-2*w))*(1+jit*(R()-.5)*2);p+=F/sr;const c=p%1,g=c<.6?Math.sin(Math.PI*c/.6)*c*2.2:0,s=g-l;l=g;const e=Math.min(1,u/att)*Math.pow(1-u,rel);
    x[i]=e*(s*5*(1-rough*(.5+.5*Math.sin(p*Math.PI))*(.6+.4*R()))+(R()-.5)*breath*(1+u))}yield;
  const a=buf(sr,dur+.08);yield* formants(a,x,sr,A,3);let b=a;if(B!==A){b=buf(sr,dur+.08);yield* formants(b,x,sr,B,3)}const s=t*sr|0;for(let i=0;i<a.length&&i+s<o.length;i++){const u=Math.min(1,i/n);o[i+s]+=amp*(a[i]*(1-u)+b[i]*u)}}
const vw=(L,k=1)=>L.map(([f,b,g])=>[f*k,b*k,g]);
export const AH=(k)=>vw([[700,95,1],[1120,110,2.2],[2450,180,2.4],[3300,250,1.4]],k),OH=k=>vw([[470,80,1],[850,90,1.7],[2400,180,1.1],[3200,250,.5]],k),EE=k=>vw([[310,70,1],[2150,140,2.8],[2950,200,2.2]],k),UH=k=>vw([[600,90,1],[1000,110,1.6],[2350,180,1.5],[3250,250,.8]],k),OO=k=>vw([[330,70,1],[750,80,.9],[2250,160,.4]],k);
/** two-operator FM, for glass, magic and odd metal */
export function* fm(o,sr,{t=0,a=.003,d=.3,amp=1,f0=400,f1=f0,k=.1,r=1.41,ix=3,ixd=d,vib=0,vf=6}){const s=t*sr|0,n=Math.min(o.length-s,(a+d*6)*sr|0);let p=0,q=0,E=1,g=f0-f1,I=ix;const ed=Math.exp(-1/(d*sr)),gd=Math.exp(-1/(k*sr)),id=Math.exp(-1/(ixd*sr));
  for(let i=0;i<n;i++){if((i&CH)==CH)yield;const x=i/sr,f=(f1+g)*(1+vib*Math.sin(TAU*vf*x));g*=gd;I*=id;q+=TAU*f*r/sr;p+=TAU*f/sr;let e;if(x<a)e=x/a;else{e=E;E*=ed}o[i+s]+=amp*e*Math.sin(p+I*Math.sin(q))}}
/** plucked string (Karplus-Strong) with decay time d and brightness 0..1 */
export function* ks(o,sr,R,{t=0,f=110,d=1,amp=1,bright=.5,body=0}){const s=t*sr|0,n=Math.min(o.length-s,d*4*sr|0),P=sr/f-.5,L=P|0,fr=P-L,Z=L+3,b=new Float32Array(Z),at=k=>b[(w+Z-k)%Z],loss=Math.exp(-1/(f*d));let l=0,w=0,e=0;for(let i=0;i<Z;i++){l+=((R()*2-1)-l)*(.15+.8*bright);b[i]=l;e+=l*l}const N=.35/Math.sqrt(e/Z+1e-9);
  let q=0;for(let i=0;i<n;i++){if((i&CH)==CH)yield;const m=at(L+1),y=.5*(at(L)*(1-fr)+m*fr+m*(1-fr)+at(L+2)*fr);b[w]=y*loss;w=(w+1)%Z;q+=(y-q)*.12;o[i+s]+=amp*N*(y+body*q)*(i>n-400?(n-i)/400:1)}}
/** blown brass or shell horn: harmonics that open up with loudness */
export function* horn(o,sr,R,{t=0,dur=.6,f=220,amp=1,bright=.6,bend=0,H=11,att=.06,air=.02}){const s=t*sr|0,n=Math.min(o.length-s,dur*sr|0),P=new Float32Array(H+1);H=Math.min(H,sr*.42/f|0);let nz=0,p=0;for(let i=0;i<n;i++){if((i&2047)==2047)yield;const x=i/sr,e=Math.min(1,x/att)*Math.min(1,(dur-x)/.09),F=f*(1-.03*Math.exp(-x/.04)+bend*x/dur)*(1+.004*Math.sin(TAU*5*x)*Math.min(1,x*3));p+=TAU*F/sr;if(!(i&31))for(let h=1;h<=H;h++)P[h]=Math.exp(-(h-1)*(1.15-bright*e*.85))*(h==1?.7:1);let v=0;for(let h=1;h<=H;h++)v+=P[h]*Math.sin(p*h);nz+=((R()*2-1)-nz)*.3;o[i+s]+=amp*e*(v*.4+nz*air*3)}}
/** loudness: loudest 50 ms, bass counted less as the ear does */
export function loud(o,sr){let l=0,m=0,e=0;const a=1-Math.exp(-TAU*130/sr),W=.05*sr|0;for(let i=0;i<o.length;i++){l+=(o[i]-l)*a;const v=o[i]-l*.75;e+=v*v;if(i%W==W-1){if(e>m)m=e;e=0}}return Math.sqrt(Math.max(m,e)/W)}
/* layers: closures (o,sr,R) => generator, so that a sound is written as a list */
export const N=p=>(o,sr,R)=>noise(o,sr,R,p),T=p=>(o,sr)=>tone(o,sr,p),M=(t,amp,L,soft)=>(o,sr)=>modes(o,sr,t,amp,L,soft),FM=p=>(o,sr)=>fm(o,sr,p),K=p=>(o,sr,R)=>ks(o,sr,R,p),V=p=>(o,sr,R)=>vox(o,sr,R,p),H=p=>(o,sr,R)=>horn(o,sr,R,p),
 /** friction (creaks, hinges, rope under load) */
 F=(t,dur,rate,env,L,amp=1)=>function*(o,sr,R){const x=stick(sr,R,dur,rate,env),y=buf(sr,dur+.3);y.set(x);const z=buf(sr,dur+.3);yield* formants(z,y,sr,L,3*amp);const s=t*sr|0;for(let i=0;i<z.length&&i+s<o.length;i++)o[i+s]+=z[i]},
 /** many small things in a row */
 Z=(n,f)=>function*(o,sr,R){for(let i=0;i<n;i++){const l=f(i,R);if(l)yield* l(o,sr,R);if(i%6==5)yield}},
 /** bubbles and drops */
 BUB=(n,t0,t1,fa,fb,amp=.2,p=1.3)=>Z(n,(i,R)=>{const f=fa+R()*R()*(fb-fa);return T({t:t0+Math.pow(R(),p)*(t1-t0),a:.002,d:.007+R()*.016,amp:amp*R(),f0:f,f1:f*(1.3+R()*.3),k:.02})});
export const jit=(R,a)=>1+(R()*2-1)*a;
export const wood=(R,f,k=1)=>[[f,1,.05*k],[f*1.58*jit(R,.04),.7,.04*k],[f*2.41*jit(R,.05),.45,.028*k],[f*3.7*jit(R,.05),.3,.018*k],[f*5.3*jit(R,.06),.18,.011*k]];
export const steel=(R,f,k=1)=>{const L=[];for(const [m,a,d] of [[1,.7,.34],[1.483,1,.42],[2.12,.8,.3],[2.83,.7,.22],[3.71,.5,.16],[4.62,.35,.1]]){const q=f*m*jit(R,.012);L.push([q,a,d*k*jit(R,.2)],[q*(1.003+R()*.004),a*.6,d*.8*k])}return L};
export const coinM=(R,f,k=1)=>[[f,1,(.075+R()*.09)*k],[f*1.006,.6,.07*k],[f*1.52,.75,.06*k],[f*2.17,.6,.04*k],[f*2.9,.35,.02*k]],glass=(R,f,k=1)=>[[f,1,.16*k],[f*2.32*jit(R,.02),.6,.1*k],[f*4.25*jit(R,.02),.35,.05*k]],stone=(R,f)=>[[f,1,.014],[f*1.93,.7,.01],[f*3.4,.5,.007]],
 chime=(f,k=1)=>[[f,1,.42*k],[f*1.002,.6,.5*k],[f*2,.5,.26*k],[f*3.01,.28,.15*k],[f*4.03,.14,.09*k],[f*5.4,.08,.04*k]];
export const hz=m=>440*2**((m-69)/12);
export function* table(A){const n=2048,t=new Float32Array(n+1);for(let h=1;h<A.length;h++){for(let i=0;i<=n;i++)t[i]+=A[h]*Math.sin(TAU*h*i/n+h*h*.4);if(h%5==0)yield}return t}
