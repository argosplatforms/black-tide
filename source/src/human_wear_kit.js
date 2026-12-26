// Armourer's bench: grids, plates with rolled edges, rivets, straps, shoulder shells, helmets, cloaks. All in the same bind space as the tailor.
import * as THREE from 'three';
import { smooth, lerp, clamp, sat, noise2, fbm, rng } from './util.js';
import { V, mixS, normals, clip, relax, off, borders, hem, loft, tube, ribbon, curve, prim, Radial, folds } from './human_mesh.js';
import { HO } from './human_tex.js';
import { chainB, CKN, CKR, EPR } from './human_wear_rig.js';
import { makeHand } from './human_hand.js';
import { forge, band } from './human_wear_forge.js';
const PI=Math.PI,TAU=PI*2,D2=PI/180,{sin,cos,max,min,abs,pow,exp,atan2,hypot}=Math;
export const pw=(x,...k)=>{for(let i=0;i<k.length-2;i+=2)if(x<k[i+2])return lerp(k[i+1],k[i+3],sat((x-k[i])/(k[i+2]-k[i])));return k[k.length-1]};
export const WS=['head','body','shoulders','hands','legs','feet','back','face'];
export const KIND={black:{lay:14,ro:.36,me:.95,sc:2.1,we:.20},iron:{lay:14,ro:.50,me:.92,sc:2.2,we:.38,pa:-.34},bronze:{lay:14,ro:.38,me:.93,sc:1.7,we:.40,pa:.16},wet:{lay:3,ro:.33,me:0,sc:3,we:.30,wr:.55},rag:{lay:1,ro:.82,me:0,sc:3,we:.45,wr:.9},plate:{lay:14,ro:.40,me:.95,sc:2.4,we:.22},brass:{lay:5,ro:.33,me:.92,sc:3,we:.2},engr:{lay:15,ro:.44,me:.9,sc:1},leather:{lay:3,ro:.56,me:0,sc:3.2,we:.15},linen:{lay:2,ro:.86,me:0,sc:3},wool:{lay:1,ro:.88,me:0,sc:3},
  bone:{lay:16,ro:.58,me:0,sc:4,we:.1},shell:{lay:17,ro:.40,me:0,sc:4},mail:{lay:18,ro:.44,me:.85,sc:5},quilt:{lay:19,ro:.85,me:0,sc:2.6,wr:.35},crust:{lay:20,ro:.8,me:0,sc:4},braid:{lay:11,ro:.5,me:.5,sc:1},stitch:{lay:9,ro:.8,me:0,sc:1},belt:{lay:10,ro:.55,me:0,sc:1},felt:{lay:6,ro:.9,me:0,sc:3.2,wr:.35},hair:{lay:4,ro:.65,me:0,sc:1},paint:{lay:13,ro:.5,me:0,sc:1},wood:{lay:4,ro:.7,me:0,sc:.35}};
export function kit(cx,it,env){const{out,B,bp,b:b_,hs,RT,RB,H,TA,torS,at,aw,legRad,shTop,chS,setup:su,S_,A}=cx,si=16+WS.indexOf(it.slot)*8,R=rng(it.id.length*131+it.id.charCodeAt(2)*7+3),bare=it.id.endsWith('__'),b=n=>bare&&EPR[n]?b_(n.startsWith('ck')?'chest':EPR[n]):b_(n),
    // ranks are built on the plain skeleton, without shoulder-plate joints and cloak columns: half the arm's swing comes from collar bone and arm together
    one=n=>{if(bare&&EPR[n]){const s=n.slice(-1);return n.startsWith('pau')?[b_('shoulder'+s),.5,b_('upper_arm'+s),.5]:n.startsWith('pal')?[b_('shoulder'+s),.25,b_('upper_arm'+s),.75]:[b_('chest'),1]}return[b_(n),1]},K={cx,env,R,out,b,one,hs,bp};
  const mt=K.mt=(k,ch=0,x)=>({...KIND[k],slot:typeof ch==='number'?si+ch:S_[ch],...x});const E=K.E=(M,m)=>{out.emit(M,m);return M};
  const limb=new Set([...A.armSet.L,...A.armSet.R,...A.legSet.L,...A.legSet.R]);
  const tw=K.tw=p=>{const s=torS(p),o=[];let w=0;for(let i=0;i<s.length;i+=2)if(!limb.has(s[i])){o.push(s[i],s[i+1]);w+=s[i+1]}if(!w)return one('chest');for(let i=1;i<o.length;i+=2)o[i]/=w;return o};
  // smoothed torso radius
  if(!su.BR){const ny=32,na=64,T=[];for(let j=0;j<ny;j++)for(let i=0;i<na;i++)T.push(RT.rs(.88+j*.02,i/na*TAU));for(let q=0;q<2;q++){const o=T.slice();for(let j=0;j<ny;j++)for(let i=0;i<na;i++){const g=(a,c)=>o[clamp(a,0,ny-1)*na+(c+na)%na];T[j*na+i]=(g(j,i)*4+g(j-1,i)*2+g(j+1,i)*2+g(j,i-1)*2+g(j,i+1)*2+g(j-1,i-1)+g(j+1,i+1)+g(j-1,i+1)+g(j+1,i-1))/16}}
    su.BR=(y,th)=>{const v=clamp((y-.88)/.02,0,ny-1.001),u=((th/TAU)%1+1)%1*na,j=v|0,i=u|0,f=u-i,g=v-j,t=(a,c)=>T[a*na+c%na];return lerp(lerp(t(j,i),t(j,i+1),f),lerp(t(j+1,i),t(j+1,i+1),f),g)}}
  if(!su.BQ)su.BQ=(y,th)=>{const r=su.BR(y,th),w=smooth(1.20,1.29,y)*(1-smooth(1.37,1.44,y)),q=abs(sin(th));return w>0&&q>.75?lerp(r,max(r,.170/q),w*smooth(.75,.86,q)):r};const BR=K.BR=su.BQ,SR=K.SR=(y,th)=>max(BR(y,th)+.012,env.shell?env.shell.rs(clamp(y,.96,1.44),th):0);
  K.surf=(y,th,o,f=BR)=>{const r=f(y,th)+o;return[sin(th)*r,y,.045+cos(th)*r]};
  const orient=K.orient=(M,ref)=>{let d=0;for(let i=0;i<M.p.length;i+=3){const c=typeof ref==='function'?ref(M.p[i]):ref;d+=V.dot(M.n[i],V.sub(M.p[i],c))>0?1:-1}if(d<0)M.n=M.n.map(n=>[-n[0],-n[1],-n[2]]);return M};
  const grid=K.grid=(nu,nv,fn,ref=[0,1.2,.045],o)=>{const M=loft(nu,nv,fn,o);M.nu=nu;M.nv=nv;return orient(M,ref)};
  /** point on a grid */
  const gp=K.gp=(M,u,v,o=0)=>{const x=clamp(u,0,1)*M.nu,y=clamp(v,0,1)*M.nv,i=min(M.nu-1,x|0),j=min(M.nv-1,y|0),f=x-i,g=y-j,k=j*(M.nu+1)+i,m=k+M.nu+1,P=M.p,N=M.n;const n=V.nrm(V.mix(V.mix(N[k],N[k+1],f),V.mix(N[m],N[m+1],f),g));return{p:V.mad(V.mix(V.mix(P[k],P[k+1],f),V.mix(P[m],P[m+1],f),g),n,o),n,s:mixS(mixS(M.s[k],M.s[k+1],f),mixS(M.s[m],M.s[m+1],f),g)}};
  const lens=M=>{let u=0,v=0;for(let i=0;i<8;i++){u+=V.len(V.sub(gp(M,i/8,.5).p,gp(M,(i+1)/8,.5).p));v+=V.len(V.sub(gp(M,.5,i/8).p,gp(M,.5,(i+1)/8).p))}return[max(u,.01),max(v,.01)]};
  /** path along one side ('b' v=0,'t','l','r') or 'all', inset d metres */
  const side=K.side=(M,w,d=0,o=0,n)=>{const[a,c]=lens(M),iu=d/a,iv=d/c,P=[];const go=(f,k)=>{for(let i=0;i<=k;i++)P.push(gp(M,...f(i/k),o))};const nu=n||M.nu,nv=n||M.nv,U=t=>lerp(iu,1-iu,t),W=t=>lerp(iv,1-iv,t);
    if(w==='b')go(t=>[U(t),iv],nu);else if(w==='t')go(t=>[U(t),1-iv],nu);else if(w==='l')go(t=>[iu,W(t)],nv);else if(w==='r')go(t=>[1-iu,W(t)],nv);else{go(t=>[U(t),iv],nu);P.pop();go(t=>[1-iu,W(t)],nv);P.pop();go(t=>[U(1-t),1-iv],nu);P.pop();go(t=>[iu,W(1-t)],nv);P.pop()}return P};
  /** domed rivet, sunk slightly */
  const riv=K.riv=(q,r,m)=>{const n=q.n,x=V.nrm(V.cross(n,abs(n[1])<.9?[0,1,0]:[1,0,0])),y=V.cross(n,x),k=r>.0052?7:5,M={p:[],s:[],n:[],uv:[],f:[]},rows=r>.0052?[[1,-.1,.35],[.72,.42,.8]]:[[1,-.1,.45]];for(const[a,h,ny]of rows)for(let i=0;i<k;i++){const c=cos(i/k*TAU),s=sin(i/k*TAU),d=V.add(V.mul(x,c),V.mul(y,s));M.p.push(V.add(q.p,V.add(V.mul(d,a*r),V.mul(n,h*r))));M.n.push(V.nrm(V.add(V.mul(d,1-ny*.6),V.mul(n,ny))));M.s.push(q.s);M.uv.push([c*r,s*r])}M.p.push(V.mad(q.p,n,r*.62));M.n.push(n);M.s.push(q.s);M.uv.push([0,0]);
    const t=M.p.length-1;for(let j=0;j<rows.length;j++)for(let i=0;i<k;i++){const a=j*k+i,c=j*k+(i+1)%k;if(j<rows.length-1)M.f.push(a,c,a+k,c,c+k,a+k);else M.f.push(a,c,t)}out.emit(M,m)};
  /** evenly spaced along a path */
  const along=K.along=(P,gap,fn,{closed=false,off:o0=.5}={})=>{const L=[0],n=closed?P.length+1:P.length;for(let i=1;i<n;i++)L.push(L[i-1]+V.len(V.sub(P[i%P.length].p,P[i-1].p)));const T=L[n-1],c=max(1,Math.round(T/gap));let k=1;for(let i=0;i<(o0===0&&!closed?c+1:c);i++){const d=(i+o0)/c*T;while(k<n-1&&L[k]<d)k++;const f=sat((d-L[k-1])/(L[k]-L[k-1]||1)),a=P[k-1],e=P[k%P.length];fn({p:V.mix(a.p,e.p,f),n:V.nrm(V.mix(a.n,e.n,f)),s:f<.5?a.s:e.s,t:V.nrm(V.sub(e.p,a.p))},i,c)}};
  /** steel: sheet + turned edge + rolled bead + bands + rivets.  e:[radius,mat,sides] bd:[halfwidth,mat,inset,sides] rv:[radius,gap,mat,inset,sides] */
  const plate=K.plate=(M,m,{e,bd,rv,th=.003}={})=>{const S=x=>x===undefined||x==='all'?['all']:x.split('');const jobs=[];
    if(e)for(const w of S(e[2]))jobs.push(e[4]?[tube(side(M,w,0,-e[0]*.35),e[0],e[0],e[3]||5,{closed:w==='all',cap:w!=='all'}),e[1]]:[band(side(M,w,0,-e[0]*.1),e[0]*1.12,e[0]*.95,w==='all'),e[1]]);
    if(bd)for(const B_ of Array.isArray(bd[0])?bd:[bd])for(const w of S(B_[3]))jobs.push([ribbon(side(M,w,B_[2],.0004),B_[0],.0011,w==='all'),B_[1]]);
    if(rv)for(const w of S(rv[4]))along(side(M,w,rv[3],.0004),rv[1],q=>riv(q,rv[0],rv[2]),{closed:w==='all'});
    out.emit(th?hem(M,th):M,m);for(const j of jobs)out.emit(...j);return M};
  /** torso plate: angles in degrees around c, y0/y1/am profiles, o(y,th,s,v) offset */
  K.torso=({c=0,am,y0,y1,o,nu=20,nv=12,f=BR,w=tw,wm=1})=>grid(nu,nv,(u,v)=>{const s=u*2-1,y=lerp(y0(s),y1(s),v),th=(c+s*am(y,s))*D2,p=K.surf(y,th,o(y,th-c*D2,s,v),f);return{p,s:w(p),uv:[(c+s*am(y,s))*D2*.19,y]}},[0,1.2,.045]);
  /** flat strap along points {p,s,n} */
  const strap=K.strap=(P,w,h,m,bk)=>{out.emit(tube(P,w,h,4),m);if(bk){const k=clamp(Math.round(bk[0]*(P.length-1)),1,P.length-2),q=P[k],t=V.nrm(V.sub(P[k+1].p,P[k-1].p));out.emit(cx.buckle(V.mad(q.p,q.n,h*1.4),q.n,t,bk[1],q.s),bk[2])}};
  K.pts=(a,n,s,nf)=>curve(a,n).map((p,i,A_)=>({p,s:typeof s==='function'?s(p,i/n):s,n:nf?nf(p,i/n):V.nrm([p[0],0,p[2]-.045])}));
  /** over-the-shoulder strap, front to back */
  K.overShoulder=(sx,x0,x1,o,w,h,m,bk,y0=1.38,y1=1.38)=>{const P=[];for(let i=0;i<=12;i++){const t=i/12;const x=lerp(x0,x1,t)*sx;let p,n;if(t<.25){const y=lerp(y0,1.455,t/.25),th=atan2(x,.12);p=K.surf(y,th,o);n=V.nrm([sin(th),.4+t*3,cos(th)])}else if(t>.75){const y=lerp(1.455,y1,(t-.75)/.25),th=PI-atan2(x,.12);p=K.surf(y,th,o);n=V.nrm([sin(th),.4+(1-t)*3,cos(th)])}else{const z=lerp(.115,-.030,(t-.25)/.5);p=[x,max(1.40,shTop[0](x,z)-.030)+o,z];n=[.12*sx,1,(z-.04)*4]}P.push({p,s:tw(p),n:V.nrm(n)})}
    for(let q=0;q<2;q++)for(let i=1;i<12;i++)P[i].p=V.mix(P[i].p,V.mul(V.add(P[i-1].p,P[i+1].p),.5),.5);strap(P,w,h,m,bk);return P};
  /** tapering spike / tooth: base point, direction, length, radius */
  K.spike=(p,d,l,r,s,m,{bend=[0,0,0],k=4,flat=1,n}={})=>{const P=[0,.4,.75,1].map(t=>({p:V.add(V.mad(p,d,l*t),V.mul(bend,t*t)),s,n:n||[.3,.1,1]}));out.emit(tube(P,t=>r*pow(1-t,.75)+.0002,t=>(r*pow(1-t,.75)+.0002)*flat,k,{cap:false}),m)};
  // ---- shoulders. sx=+1 left. v in 0..1 runs from the neck, over the deltoid, down the arm
  const PF=[[-.078,.079],[-.030,.081],[.028,.066],[.068,.030],[.086,-.022],[.092,-.080],[.094,-.130]],pfc=curve(PF.map(p=>[p[0],p[1],0]),24);
  const prof=v=>{const x=v*24,i=clamp(Math.floor(x),0,23);return V.mix(pfc[i],pfc[i+1],x-i)};
  /** o(v,f)->extra offset; A wrap half-angle deg fn(v); bone name(s) */
  const SB=(sx,n)=>one(n+(sx>0?'L':'R'));
  K.shell=(sx,{v0=0,v1=1,A_=()=>80,o=()=>0,bone='pau',nu=14,nv=5,bk=0,zc=.012,rz=.080,k=1,vf})=>{const s=SB(sx,bone),S=bp.upper_armL,bk_=bk+(env.bulk||0);return grid(nu,nv,(u,q)=>{const fs=u*2-1,v=vf?vf(fs,lerp(v0,v1,q),q):lerp(v0,v1,q),a=prof(v-.01),c=prof(v+.01),t=V.nrm(V.sub(c,a)),N=[-t[1],t[0],0],P=prof(v),f=fs*A_(v,fs)*D2,h=o(v,f,q,fs)+bk_,r=.078;if(N[0]*1+N[1]<0)N[0]*=-1,N[1]*=-1;
      const x=S[0]+(P[0]-N[0]*r+N[0]*(r*k*cos(f)+h*cos(f*.8))),y=S[1]+(P[1]-N[1]*r+N[1]*(r*k*cos(f)+h*cos(f*.8)));return{p:[x*sx,y,S[2]-.009+zc+(rz*k+h)*sin(f)],s,uv:[f*.085,v*.24]}},p=>[sx*.19,p[1]-.03,.02])};
  // ---- arms and legs
  K.arm=(s,t0,nu,nv,prof_,rigid)=>{const M=cx.armRing(s,t0,0,0,nu,prof_,nv);M.nu=nu;M.nv=nv;const S=bp['upper_arm'+s],E_=bp['forearm'+s],W=bp['hand'+s];if(rigid)M.s=M.s.map(()=>one(rigid+s));return orient(M,p=>{const a=p[1]>E_[1]?S:E_,c=a===S?E_:W,d=V.sub(c,a),t=V.dot(V.sub(p,a),d)/V.dot(d,d);return V.mad(a,d,t)})};
  K.legC=(s,y)=>{const F=bp['foot'+s],N=bp['shin'+s],T=bp['thigh'+s];if(y<N[1]){const t=(y-F[1])/(N[1]-F[1]);return[lerp(F[0],N[0],t),lerp(F[2]+.004,N[2],t)]}const t=(y-N[1])/(T[1]-N[1]);return[lerp(N[0],T[0],t),lerp(N[2],T[2],t)]};
  K.leg=(s,y,a,o)=>{const c=K.legC(s,y),r=legRad[s].rs(clamp(y,.12,.78),a,c[0],c[1],.35)+o;return[c[0]+sin(a)*r,y,c[1]+cos(a)*r]};
  /** shell round the lower/upper leg, angles deg (0 front) */
  K.legPlate=(s,{a=80,y0,y1,o,bone='shin',nu=10,nv=6,c=0,am})=>grid(nu,nv,(u,v)=>{const q=u*2-1,y=lerp(typeof y0==='function'?y0(q):y0,typeof y1==='function'?y1(q):y1,v),an=(c+q*(am?am(v):a))*D2;return{p:K.leg(s,y,an,typeof o==='function'?o(y,q,v,an):o),s:one(bone+s),uv:[an*.06,y]}},p=>{const c=K.legC(s,p[1]);return[c[0],p[1],c[1]]});
  K.glove=(s,m,k,ro,wr)=>{if(env.wide){/* up the sleeve of a coat: nothing hollow at the wrist */const M=K.arm(s,1.6,14,3,(u,v)=>[lerp(2.01,1.50,v),.0058]);M.s=M.p.map((p,i)=>i<15?mixS(one('forearm'+s),one('hand'+s),.6):one('forearm'+s));out.emit(M,m)}return makeHand({out,b,s,W:bp['hand'+s],S_,hi:true,fem:cx.fem,glove:{slot:m.slot,lay:m.lay,ro,k}})};
  K.calf=(y0,y1)=>{for(const s of['L','R']){const M=K.legPlate(s,{a:180,y0,y1,o:y=>.0065+.002*sin(y*160),nu:18,nv:8});M.s=M.p.map(p=>mixS(one('shin'+s),one('thigh'+s),smooth(.50,.58,p[1])));out.emit(M,mt('linen',0,{sh:.75}))}};
  // ---- cloth cut from the body: slv arm parameter, y0 hem, nk neckline fn(p)>0 keep, o(p,s,t) offset
  K.cloth=({slv,y0=.965,nk=p=>1.485-p[1],o,m,hem:h=.008,cut,rel=0})=>{let s=clip(TA,(p,q)=>{const t=at(p,q);return t>-1?slv-t:9});s=clip(s,(p,q)=>aw(q)>.5?9:p[1]-y0);s=clip(s,(p,q)=>aw(q)>.3?1:nk(p));if(cut)s=clip(s,cut);if(rel)s=relax(s,rel,.5);s=off(s,(p,q)=>o(p,q,at(p,q)));if(m)out.emit(hem(s,h),m);return s};
  K.armFold=(p,t)=>{const E_=bp[p[0]>0?'forearmL':'forearmR'],a=atan2(p[0]-E_[0],p[2]-E_[2]);return .5*sin(t*26+cos(a+.6)*2.2)*exp(-(((t-1)/.42)**2))+folds(a*1.1+7*Math.sign(p[0]),t*5.5,1.2)};
  // ---- head
  const D=H.D,G=H.G;K.head=(a,e,th)=>{const d=[sin(a)*cos(e),sin(e),cos(a)*cos(e)],o=[0,.028,-.012];let t=.18;for(let i=0;i<16;i++){const q=D(...V.mad(o,d,t));t-=q*.9;if(abs(q)<2e-4)break}const p=V.mad(o,d,t),n=V.nrm(V.mix(G(...p),d,.5)),q=V.mad(p,n,th);return{p:[q[0],q[1]+HO[1],q[2]+HO[2]],n}};
  /** convex skull bowl: smoother than the head itself */
  K.bowl=({e0,o=()=>0,nu=30,nv=9,rx=.0905,ry=.108,rz=.112,peak=0,cz=-.010,cy=.022,s=hs})=>{const f=K.bw=(a,e,h=0)=>{const c=cos(e),q=sin(e),z=cos(a)*c;const k=o(a,e)+h;return[sin(a)*c*(rx+k),HO[1]+cy+q*(ry+k)+peak*pow(max(0,q),6),HO[2]+cz+z*(rz+k)]};const M=grid(nu,nv,(u,v)=>{const a=u*TAU,e=lerp(typeof e0==='function'?e0(a):e0,PI/2,v);return{p:f(a,e),s,uv:[a*.095,e*.1]}},[0,HO[1],HO[2]],{close:true});for(let i=0;i<=nu;i++)M.n[nv*(nu+1)+i]=[0,1,0];return M};
  /** ring path at elevation e(a) */
  K.bring=(e,h,n=30)=>{const P=[];for(let i=0;i<n;i++){const a=i/n*TAU,q=typeof e==='function'?e(a):e,p=K.bw(a,q,h);P.push({p,s:hs,n:V.nrm([sin(a)*cos(q),sin(q)*.8,cos(a)*cos(q)])})}return P};
  K.feW=t=>t<.25?hs:t<.62?mixS(hs,one('fe0'),smooth(.25,.55,t)):mixS(one('fe0'),one('fe1'),smooth(.62,.92,t));
  /** ostrich plume along control points (world) */
  K.plume=(C0,w0,m,q,{n=22,face=[.55,.2,.8],W=K.feW,k=1}={})=>{const C=curve(C0,n),w=t=>w0*pow(sin(PI*min(1,.10+t*.90)),.7);for(const sd of[-1,1]){const M=loft(3,n*2,(u,v,i,j)=>{const t=v,x=min(n-1,Math.floor(t*n)),f=t*n-x,p=V.mix(C[x],C[x+1],f),T=V.nrm(V.sub(C[x+1],C[x])),Bn=V.nrm(V.cross(T,face)),N=V.cross(Bn,T),a=u*sd,ww=w(t)*(1-.10*u*(j%2)),dr=u*u*(.012+.014*t);return{p:V.add(V.add(p,V.mul(Bn,a*ww)),V.add(V.mul(N,-dr),V.mul(T,u*.020+.004*sin(j*2.3)*u))),s:W(t),uv:[t*1.6+u*.04,u*.10]}});M.x=M.p.map((_,i)=>{const u=(i%4)/3;return[0,0,.18+.82*u*u,.55*u]});out.emit(M,{...m,sh:p=>k*(.85+.4*noise2(p[0]*160,p[2]*160+p[1]*90))})}
    if(q)out.emit(tube(C.map((p,i)=>({p,s:W(i/n),n:[1,.2,0]})),t=>.0021*(1-t*.7),.0021,4),q)};
  // ---- sea growth
  K.barnacle=(q,r,m,sh=1)=>{const n=q.n,x=V.nrm(V.cross(n,abs(n[1])<.9?[0,1,0]:[1,0,0])),y=V.cross(n,x),pr=[[1.1,-.4],[.85,.35],[.52,.85],[.30,.70],[0,.25]],k=5;const M=loft(k,4,(u,v,i,j)=>{const a=u*TAU,[c,h]=pr[j],w=1+.16*(i%2)*(j<3?1:0);return{p:V.add(q.p,V.add(V.mul(n,h*r),V.add(V.mul(x,cos(a)*c*r*w),V.mul(y,sin(a)*c*r*w)))),s:q.s,uv:[u*r*4,v*r]}},{close:true});orient(M,V.mad(q.p,n,r*.1));out.emit(M,{...m,sh:p=>sh*(V.dot(V.sub(p,q.p),n)>r*.6?.55:1)})};
  K.coral=(q,l,r,m,dep=3,sd=1)=>{const R_=rng(sd*77+5),go=(p,d,l,r,k)=>{const P=[];let c=p,e=d;const n=3;for(let i=0;i<=n;i++){P.push({p:c,s:q.s,n:[.3,.2,1]});e=V.nrm(V.add(e,[(R_()-.5)*.5,(R_()-.5)*.35+.08,(R_()-.5)*.5]));c=V.mad(c,e,l/n)}out.emit(tube(P,t=>r*(1-.35*t)*(1+.15*sin(t*17)),t=>r*(1-.35*t),5,{cap:true}),{...m,sh:p=>.85+.35*R_()});if(k>0)for(let i=0;i<(k>1?3:2);i++)go(V.mix(P[1].p,P[3].p,R_()),V.nrm(V.add(e,[(R_()-.5)*1.7,(R_()-.5)*1.1,(R_()-.5)*1.7])),l*.66,r*.66,k-1)};go(q.p,q.n,l,r,dep-1)};
  K.weed=(q,L,w,m,s2)=>{const a=atan2(q.n[0],q.n[2]),ph=R()*6,k=.6+R()*.6;const M=loft(1,6,(u,v)=>{const x=(u-.5)*2*w*(1-v*.7)*(1+.3*sin(v*9+ph)),z=.004+.014*sin(v*2.4)+.006*sin(v*11+ph);return{p:[q.p[0]+cos(a)*(x+.010*sin(v*6+ph))+sin(a)*z,q.p[1]-v*L,q.p[2]-sin(a)*x+cos(a)*z],s:s2?mixS(q.s,s2,v):q.s,uv:[u*w*2,v*L]}});orient(M,[0,q.p[1],.045]);out.emit(M,{...m,sh:k})};
  // ---- cloaks: cloth columns simulated in human_wear_rig
  K.cloak=({mid=180,half=62,y1=.36,flare=.17,xm=.130,m,lin,ragged=0,nu=26,nv=15,yk=1,fold=.020,edge,tears})=>{const C=[...Array(CKN).keys()].map(i=>i/(CKN-1)*2-1),bk=env.wide?.030:.014,an=s=>{const th=(mid+s*half)*D2,back=max(0,-cos(th)),x0=sin(th)*.20;let ra=lerp(.10,SR(1.37,th)+bk,smooth(.1,.75,back)),x=clamp(sin(th)*max(ra,.13),-xm,xm),z=.045+cos(th)*ra;let y=1.375;const tp=max(1.40,shTop[0](x,clamp(z,-.03,.10))-.030)+(env.bulk||0)+(env.wide?.034:.020);y=lerp(tp,1.385,smooth(.35,.9,back));if(!yk&&back>.12){const r2=max(ra,SR(min(y,1.44),th)+bk+(env.wide?.012:.014));x=clamp(sin(th)*r2,-xm-.02,xm+.02);z=.045+cos(th)*r2}return[x,y,z]};
    const bot=s=>{const th=(mid+s*half*1.12)*D2,r=.19+flare+(.02*(1-abs(s)));return[sin(th)*r,y1,.045+cos(th)*r]},pos=(s,v)=>{const a=an(s),c=bot(s),p=V.mix(a,c,v),th=(mid+s*half)*D2,bl=.045*sin(PI*pow(v,.7)),q=[p[0]+sin(th)*bl,p[1],p[2]+cos(th)*bl];if(q[1]>1.0&&q[2]<.06){const t=atan2(q[0],q[2]-.045),r=hypot(q[0],q[2]-.045),m=min(SR(min(q[1],1.44),t)+(env.wide?.026:.024)+.030*smooth(.09,.17,abs(q[0])),.27)+(abs(q[0])>.10?.006:0);if(r<m){q[0]*=m/r;q[2]=.045+(q[2]-.045)*m/r}}return q};
    const cols=C.map(s=>[...Array(CKR+1).keys()].map(r=>pos(s,r/CKR)));out.ck={cols};
    const W=(s,v)=>{const x=(s+1)/2*(CKN-1),i=min(CKN-2,x|0),f=x-i,q=clamp(v,0,.9999)*CKR,r=q|0,g=smooth(.55,1,q-r);const nm=c=>{let w=[b(chainB(c,r)),1];if(r<CKR-1&&g>0)w=mixS(w,[b(chainB(c,r+1)),1],g*.5);if(r>0){const h=smooth(.45,0,q-r);w=mixS(w,[b(chainB(c,r-1)),1],h*.5)}return w};const w=mixS(nm(i),nm(i+1),f);return v<.10?mixS(one('chest'),w,smooth(0,.10,v)):w};
    const Y=yk?3:0,Nk=s=>{const th=(mid+s*(half>70?half*1.7:148))*D2,r=.076+(env.neck||0);return[sin(th)*r*1.05,1.487-.030*max(0,cos(th)),.076+cos(th)*r+.02*max(0,cos(th))]};
    // torn: some columns are left open from a point downwards, the strips between them end at different heights
    const TR=tears&&(()=>{const R=rng(tears.seed*97+5),c=new Map(),e=[];for(let k=0;k<tears.n;k++)c.set(clamp(1+Math.floor((k+.2+.6*R())/tears.n*(nu-2)),1,nu-2),lerp(tears.v0,.88,R()*R()));for(let i=0;i<=nu;i++)e.push(R()*(i%2?1:.4));return{c,e}})(),open_=M=>{if(!TR)return M;const g=[];for(let j=0,k=0;j<nv;j++)for(let i=0;i<nu;i++,k+=6){const t=TR.c.get(i);if(t===undefined||(j+.5)/nv<t)for(let q=0;q<6;q++)g.push(M.f[k+q])}M.f=g;return M};
    const f=ins=>(u,v,i,j)=>{let s=u*2-1,p,w;if(TR)for(const[c,d]of[[i,1],[i-1,-1]]){const t=TR.c.get(c);if(t!==undefined&&v>=t)s+=d/nu*(1-sat((v-t)/(1-t)*1.2))}if(Y&&j<=Y){const t=j/max(1,Y),a=Nk(s),c=an(s);p=V.mix(a,c,t);const tp=max(1.40,shTop[0](clamp(p[0],-.2,.2),clamp(p[2],-.03,.11))-.030)+(env.bulk||0)+.014;if(t>.2)p[1]=max(p[1],min(tp,1.52));p[1]+=.010*sin(PI*t);w=one('chest')}else{const q=(j-Y)/(nv-Y);p=pos(s,q);const th=(mid+s*half)*D2,F=fold*smooth(0,.35,q)*(.6*sin(s*8.5+1)+.4*sin(s*15+2))+.006*sin(s*23)*q;p=[p[0]+sin(th)*F,p[1]-(ragged?ragged*q*q*(.5+.5*sin(s*21)+.6*noise2(s*13,3)):0)-(TR?tears.drop*smooth(.6,1,q)*(1.4*TR.e[i]-.4):0),p[2]+cos(th)*F];w=W(s,q)}return{p:V.sub(p,V.mul(V.nrm([p[0],0,p[2]-.045]),ins)),s:w,uv:[u*.75,v*1.15]}};
    const O_=open_(grid(nu,nv,f(0),p=>[0,p[1]-.05,.06]));if(lin)out.emit(open_(grid(nu,nv,f(.006),p=>[0,p[1]-.05,.06])),lin);else hem(O_,.004);const M_=O_;out.emit(M_,m);
    if(edge){for(const w of['l','r'])out.emit(ribbon(side(O_,w,.012,.0012),.009,.0012),edge);out.emit(ribbon(side(O_,'t',.014,.0012),.009,.0012),edge)}if(lin)for(const w of['l','r','t'])out.emit(tube(side(O_,w,0,-.003),.0045,.0045,4,{cap:false}),m);return O_};
  return forge(K)}
