// Anatomical hands with separate, jointed fingers. Built in the grip frame: F fingers, T thumb side, N palm side.
import { V, mixS, loft } from './human_mesh.js';
import { LAY } from './human_tex.js';
import { smooth, lerp, clamp } from './util.js';
export const FR={F:[0,-.9627,.2707],T:[0,.2707,.9627]}; // same axes as the weapon grip
const TAU=Math.PI*2,smn=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
// knuckle a(long F) b(along T) c(palmwards) , phalanx lengths, radius
const FI=[{n:'i',k:[.0920,.0300,-.0030],l:[.0430,.0255,.0215],r:.0088,sp:.05},{n:'f',k:[.0965,.0100,-.0045],l:[.0475,.0295,.0225],r:.0091,sp:.01},{n:'r',k:[.0920,-.0100,-.0035],l:[.0440,.0275,.0220],r:.0086,sp:-.03},{n:'p',k:[.0830,-.0285,-.0010],l:[.0340,.0210,.0195],r:.0076,sp:-.08}];
const TH={k:[.0260,.0250,.0075],d:[[.62,.62,.42],[.80,.42,.38],[.93,.25,.25]],l:[.0440,.0330,.0270],r:[.0125,.0098,.0082]};
const toW=(W,s,q)=>{const x=s==='L'?1:-1;return[W[0]-x*q[2],W[1]+FR.F[1]*q[0]+FR.T[1]*q[1],W[2]+FR.F[2]*q[0]+FR.T[2]*q[1]]};
/** joint positions for the rig: iA,iB,iC,fA,fB,fC,th,tB */
export function handJoints(W,s){const o={},j=(f,pre)=>{const F0=FI[f],k=F0.k.slice();const dir=rest(F0);let p=k;['A','B','C'].forEach((c,i)=>{o[pre+c+s]=toW(W,s,p);p=V.mad(p,dir[i],F0.l[i])})};j(0,'i');j(1,'f');j(2,'r');j(3,'p');o['th'+s]=toW(W,s,TH.k);const d=TH.d.map(V.nrm);o['tB'+s]=toW(W,s,V.mad(TH.k,d[0],TH.l[0]));return o}
const rest=f=>[[0,1,2].map(i=>[1,f.sp,.10][i]),[1,f.sp*.7,.20],[1,f.sp*.4,.30]].map(V.nrm);
/** glove:{slot,lay,ro,k} turns it into a fitted glove */
export function makeHand({out,b,s,W,S_,hi,fem,nails=1,glove=null}){if(glove)nails=0;const one=n=>[b(n+s),1],k=(fem?.90:1)*(glove?.k||1),seg=hi?9:6;
  // field pieces in local (F,T,N)
  const cap=(p,a,c,r0,r1)=>{const d=V.sub(c,a),q=V.sub(p,a);let t=clamp(V.dot(q,d)/V.dot(d,d),0,1);return V.len(V.mad(q,d,-t))-lerp(r0,r1,t)};
  const wr=[-.060,0,.001];const palm=p=>{let d=9;for(let i=0;i<4;i++){const f=FI[i];d=smn(d,cap(p,[.004,f.k[1]*.52,.0005],V.mad(f.k,[1,0,.12],-.004),.0120*k,(f.r+.0008)*k),.013)}d=smn(d,cap(p,wr,[.006,0,.001],.0185*k,.0185*k),.018);d=smn(d,cap(p,[.018,.020,.0065],[.056,.030,.0100],.0135*k,.0085*k),.014);d=smn(d,cap(p,[.026,-.022,.0060],[.066,-.026,.0045],.0118*k,.0085*k),.013);return d};
  const chain=(pts,rs)=>p=>{let d=9;for(let i=0;i<pts.length-1;i++)d=smn(d,cap(p,pts[i],pts[i+1],rs[i],rs[i+1]),.003);return d};
  const grad=(f,p)=>{const e=.0005;return V.nrm([0,1,2].map(i=>{const a=p.slice(),c=p.slice();a[i]+=e;c[i]-=e;return f(a)-f(c)}))};
  const snap=(M,f)=>{const n=[];M.p=M.p.map(p=>{let q=p,g;for(let i=0;i<3;i++){const d=f(q);g=grad(f,q);if(Math.abs(d)>.02)break;q=V.mad(q,g,-d)}n.push(grad(f,q));return q});return n};
  const vec=v=>{const x=s==='L'?1:-1;return[-x*v[2],FR.F[1]*v[0]+FR.T[1]*v[1],FR.F[2]*v[0]+FR.T[2]*v[1]]};
  const put=(M,n,c)=>{M.lp=M.p;M.p=M.p.map(p=>toW(W,s,p));M.n=n.map(vec);M.c=glove?c.map(q=>{const v=(q[0]+q[1])/2;return[v,v,v]}):c;M.x=M.p.map(()=>glove?[.35,.25,0,0]:[0,0,0,0]);out.emit(M,glove?{slot:glove.slot,lay:glove.lay??LAY.leather,ro:glove.ro??.55,sc:7}:{slot:S_.skin,lay:LAY.skin,ro:.56,sc:5})};
  // palm + wrist
  const pm=loft(hi?20:14,hi?12:8,(u,v)=>{const a=u*TAU,l=lerp(-.066,.106,v),hwT=lerp(.021,.040,smooth(-.01,.07,l))*(1-.35*smooth(.090,.106,l)),c=lerp(0,.001,v);return{p:[l+(v>.95?-.004*Math.abs(Math.cos(a)):0),Math.cos(a)*hwT,c+Math.sin(a)*(.018*(1-.45*smooth(.0,.1,l)))*(1-.6*smooth(.098,.106,l))],s:mixS(one('hand'),one('forearm'),smooth(.004,-.022,l)*.92),uv:[u*.12,l]}},{close:true});
  {const n=snap(pm,palm);const col=pm.p.map((p,i)=>{let kn=0,te=0;for(const f of FI){kn=Math.max(kn,Math.exp(-(((p[0]-f.k[0]+.002)/.009)**2)-((p[1]-f.k[1])/.007)**2)*(p[2]<0?1:0));}for(let i=0;i<3;i++){const y=(FI[i].k[1]+FI[i+1].k[1])/2;te=Math.max(te,Math.exp(-(((p[1]-y)/.0045)**2))*smooth(.045,.085,p[0]))}const pl=smooth(0,.008,p[2]);let v=1-.22*te;return[v*(1+.05*kn+.05*pl),v*(1-.14*kn-.03*pl),v*(1-.17*kn-.02*pl)]});put(pm,n,col)}
  const finger=(pts,rs,bones,isT)=>{const pal=isT?null:null,fl=chain(pts,rs),f=p=>smn(fl(p),palm(p),isT?.012:.0055);const st=[];const add=(i,t)=>st.push([i,t]);const n=pts.length-1;for(let i=0;i<n;i++){if(!i)add(0,isT?.05:.12);add(i,.5);if(i<n-1){if(hi)add(i,.84);add(i+1,.0);if(hi)add(i+1,.16)}else{add(i,.80);add(i,1)}}
    const rows=st.length+2;const M=loft(seg,rows-1,(u,v,iu,j)=>{const last=j>=st.length,[i,t]=last?[n-1,1]:st[j],A=pts[i],B=pts[i+1],d=V.nrm(V.sub(B,A));let e1=V.nrm(V.sub([0,1,0],V.mul(d,d[1])));const e2=V.cross(d,e1);const a=u*TAU;let r=lerp(rs[i],rs[i+1],t);let c=V.mix(A,B,t);if(last){const q=j===st.length?.55:1.0;c=V.mad(c,d,r*(q===1?.98:.82));r*=q===1?.02:.62}
      const p=V.add(c,V.add(V.mul(e1,Math.cos(a)*r),V.mul(e2,Math.sin(a)*r)));let bi=Math.min(bones.length-1,isT?(i===0?0:1):i);let s_=one(bones[bi]);if(t<.17){const prev=bi>0&&(isT?i===1:i>0)?one(bones[bi-1]):bi===0&&i===0?one('hand'):null;if(prev)s_=mixS(s_,prev,t<.01?.5:.2)}if(t>.8&&t<.9&&bi<bones.length-1&&!(isT&&i>=1))s_=mixS(s_,one(bones[bi+1]),.2);return{p,s:s_,uv:[u*.05,j*.01]}},{close:true});
    const nm=[];const tip=pts[n],dT=V.nrm(V.sub(pts[n],pts[n-1]));M.p=M.p.map((p,i)=>{const j=Math.floor(i/(seg+1));if(j<2){let q=p;for(let k=0;k<2;k++)q=V.mad(q,grad(f,q),-f(q));nm.push(grad(f,q));return q}if(j<st.length){nm.push(grad(fl,p));return p}nm.push(V.nrm(V.sub(p,V.mad(tip,dT,-.004))));return p});
    const back=isT?V.nrm([-.25,.55,-.8]):[0,0,-1];const c=M.p.map((p,i)=>{const j=Math.floor(i/(seg+1));let v=1,g=1,bl=1;if(j<2){v=.88}for(let q=1;q<n;q++){const w=Math.exp(-((V.len(V.sub(p,pts[q]))-rs[q])**2)/(.004**2));const bk=V.dot(nm[i],back)>.2;if(bk){v*=1-.10*w;g*=1-.07*w}else v*=1-.16*w}const l=V.dot(V.sub(p,tip),dT);if(nails&&l>-.0095&&l<.006&&V.dot(nm[i],back)>.45){return[1.22,1.08,1.02]}if(l>-.004){g*=.90;bl*=.88}return[v,v*g*.985,v*bl*.97]});
    put(M,nm,c)};
  FI.forEach((f,q)=>{const d=rest(f),pts=[V.mad(f.k,d[0],-.004)];let p=f.k;for(let i=0;i<3;i++){p=V.mad(p,d[i],f.l[i]*(fem?.95:1)*(i===2?.82:1));pts.push(p)}const r=f.r*k;finger(pts,[r*1.06,r*.99,r*.90,r*.74],[f.n+'A',f.n+'B',f.n+'C'])});
  const d=TH.d.map(V.nrm);const pts=[TH.k];let p=TH.k;for(let i=0;i<3;i++){p=V.mad(p,d[i],TH.l[i]*(i===2?.8:1));pts.push(p)}finger(pts,[TH.r[0]*k,TH.r[1]*k*1.05,TH.r[1]*k*.98,TH.r[2]*k*.92],['th','tB'],true)}
