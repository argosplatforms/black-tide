// Extra joints used only by dressed-up characters: shoulder plates that ride half-way between collar bone and arm, and cloak columns.
import * as THREE from 'three';
import { clamp, smooth, sat, noise2 } from './util.js';import { SK_TOP } from './human_dress.js';import { pressSet, press, cover, covers } from './human_back.js';
export const CKN=7,CKR=8;export const chainB=(c,r)=>'ck'+c+r;
export const EXT=['pauL','pauR','palL','palR',...[...Array(CKN*CKR).keys()].map(i=>chainB(Math.floor(i/CKR),i%CKR))];
export const EPR={pauL:'shoulderL',pauR:'shoulderR',palL:'shoulderL',palR:'shoulderR'};
for(let c=0;c<CKN;c++)for(let r=0;r<CKR;r++)EPR[chainB(c,r)]=r?chainB(c,r-1):'chest';
/** bind positions for the extra joints; cols from the cloak builder */
export function extBind(bp,cols){const o={};for(const s of['L','R'])o['pau'+s]=o['pal'+s]=bp['upper_arm'+s];for(let c=0;c<CKN;c++)for(let r=0;r<CKR;r++)o[chainB(c,r)]=cols?cols[c][r]:[0,1.3,-.08];return o}
const V3=THREE.Vector3,Q=THREE.Quaternion,a=new V3(),b=new V3(),c=new V3(),d=new V3(),q=new Q(),q1=new Q(),q2=new Q(),I=new Q(),Y=new V3(0,1,0);
/** shoulder plates: swing of the upper arm, limited and eased. rest: unit vector shoulder->elbow at bind */
export function pauldrons(h,B,BI,rest,X,W,dt){const S=h.pS||(h.pS=[new Q(),new Q(),new Q(),new Q()]);for(let i=0;i<2;i++){const s=i?'R':'L',u=B[BI['upper_arm'+s]],r=rest[s];a.copy(r).applyQuaternion(u.quaternion);const ang=Math.acos(clamp(a.dot(r),-1,1));q.setFromUnitVectors(r,a);const f=ang<.01?0:Math.min(ang*.58,.30+ang*.30,.90)/ang,g=ang<.01?0:Math.min(ang*.86,.45+ang*.52)/ang;
    q1.copy(I).slerp(q,f);q2.copy(I).slerp(q,g);const k=dt>0?1-Math.exp(-26*dt):1;S[i].slerp(q1,k);S[i+2].slerp(q2,k);const p=B[BI['pau'+s]],l=B[BI['pal'+s]];p.quaternion.copy(S[i]);l.quaternion.copy(S[i+2]);
    const up=smooth(.7,2.2,ang),x=i?-1:1;p.position.copy(u.position);l.position.copy(u.position);p.position.x+=x*.026*up;p.position.y+=.020*up;l.position.y+=.008*up;l.position.x+=x*.006*up}}
// ---------------------------------------------------------------- cloth
const NN=CKN*(CKR+1),R1=CKR+1,id=(c,r)=>c*R1+r,TRI=[],LINK=[]; // LINK: a,b,stiffness,kind
for(let c=0;c<CKN;c++)for(let r=0;r<=CKR;r++){if(r<CKR)LINK.push([id(c,r),id(c,r+1),1]);if(c<CKN-1){LINK.push([id(c,r),id(c+1,r),.85]);if(r<CKR){LINK.push([id(c,r),id(c+1,r+1),.35],[id(c+1,r),id(c,r+1),.35]);TRI.push(id(c,r),id(c,r+1),id(c+1,r),id(c+1,r),id(c,r+1),id(c+1,r+1))}}if(r<CKR-1)LINK.push([id(c,r),id(c,r+2),.10]);if(c<CKN-2)LINK.push([id(c,r),id(c+2,r),.13])}
// heavy cloth: the air it feels is limited (VM, m/s), its own swing dies quickly (DB, 1/s, against the body it hangs from) and it never rises past LIFT of its length
const VM=2.7,DB=4.2,LIFT=.50,RHO=1.2,CD=1.05,CL=.25,CF=.045,gn=(x,y)=>noise2(x+40,y+7)*2-1,CP=new Float32Array(22*8),bx=new V3(),by=new V3(),bz=new V3(),mm=new THREE.Matrix4();
const frame=(o,y,x)=>{by.copy(y).normalize();bx.copy(x).addScaledVector(by,-x.dot(by)).normalize();bz.crossVectors(bx,by);mm.makeBasis(bx,by,bz);return o.setFromRotationMatrix(mm)};
// the weave as plain number lists: nothing is made while it runs
const NL=LINK.length,LA=Int16Array.from(LINK,k=>k[0]*3),LB=Int16Array.from(LINK,k=>k[1]*3),LS=Float32Array.from(LINK,k=>k[2]),L0=Uint8Array.from(LINK,k=>k[0]%R1===0?0:1),L1=Uint8Array.from(LINK,k=>k[1]%R1===0?0:1),NT=TRI.length,TV=Int16Array.from(TRI,k=>k*3),TR=Float32Array.from({length:NT/3},(_,i)=>(TRI[i*3]%R1+TRI[i*3+1]%R1+TRI[i*3+2]%R1)/3),TC=Uint8Array.from({length:NT/3},(_,i)=>TRI[i*3]/R1|0);
/** what the cloth lies on: bone to bone, radius at both ends. The first two are whatever hangs at his belts */
const CAP_=BI=>[[BI.hips,BI.chest,.162,.182],[BI.chest,BI.neck,.182,.097],[BI.upper_armL,BI.forearmL,.074,.064],[BI.upper_armR,BI.forearmR,.074,.064],[BI.thighL,BI.shinL,.138,.108],[BI.thighR,BI.shinR,.138,.108],[BI.shinL,BI.footL,.114,.092],[BI.shinR,BI.footR,.114,.092],[BI.footL,BI.toeL,.078,.066],[BI.footR,BI.toeR,.078,.066]];
let CA=null,CB=null,CR=null,NC=0;const SKT=9,HANG=2,LEG=(HANG+4)*8,HP=1/60;
const put=(v,k,gp,cy,sy,sz)=>{const x=v.x*sz,z=v.z*sz;CP[k]=gp.x+x*cy+z*sy;CP[k+1]=gp.y+v.y*sz;CP[k+2]=gp.z-x*sy+z*cy};
/** push the point (x,y,z) out of the capsules from m on; the way out in po, returns 1 if it was inside */
const po=new Float64Array(3);const inside=(x,y,z,m,end)=>{let dp=0;po[0]=po[1]=po[2]=0;for(;m<end;m+=8){const r0=CP[m+6];if(r0<=0)continue;const ax=CP[m],ay=CP[m+1],az=CP[m+2],vx=CP[m+3]-ax,vy=CP[m+4]-ay,vz=CP[m+5]-az;let qx=x-ax,qy=y-ay,qz=z-az,w=(qx*vx+qy*vy+qz*vz)/(vx*vx+vy*vy+vz*vz+1e-9);w=w<0?0:w>1?1:w;const R=r0+(CP[m+7]-r0)*w;qx-=vx*w;qy-=vy*w;qz-=vz*w;const l2=qx*qx+qy*qy+qz*qz;if(l2<R*R){const l=Math.sqrt(l2)||1e-5,e=(R-l)/l;qx*=e;qy*=e;qz*=e;x+=qx;y+=qy;z+=qz;po[0]+=qx;po[1]+=qy;po[2]+=qz;dp=1}}return dp};
/** A real sheet: 7 x 9 particles held at the collar, position-based stretch / shear / bend, pushed by the air triangle by triangle
 *  (pressure across the cloth, lift, a little skin drag; the cloth's own speed counts as wind), colliding with body capsules, what hangs at the belt and the ground.
 *  Simulated in the space the character walks in, so running, stopping, turning and falling all come out of the motion itself. mass: kg/m2 */
export class Cloak{constructor(cols,{mass=.6}={}){this.m=mass;const P=this.p=new Float32Array(NN*3),r=this.r=new Float32Array(NN*3);this.o=new Float32Array(NN*3);this.f=new Float32Array(NN*3);this.w=new Float32Array(NN);this.pin=new Float32Array(CKN*6);this.M=new Float32Array(NN*3);this.g={x:0,y:0,z:0,w:0,par:null};this.on=false;this.hp=HP;
    cols.forEach((k,c)=>k.forEach((p,j)=>r.set(p,id(c,j)*3)));P.set(r);const D=(i,j)=>Math.hypot(r[i*3]-r[j*3],r[i*3+1]-r[j*3+1],r[i*3+2]-r[j*3+2]);this.L=new Float32Array(LINK.length);LINK.forEach(([i,j],k)=>this.L[k]=D(i,j));this.T=new Float32Array(NN);for(let c=0;c<CKN;c++)for(let j=1;j<=CKR;j++)this.T[id(c,j)]=this.T[id(c,j-1)]+D(id(c,j),id(c,j-1));
    const ar=new Float32Array(NN);for(let i=0;i<TRI.length;i+=3){const[A,B,C]=[TRI[i],TRI[i+1],TRI[i+2]];a.set(r[B*3]-r[A*3],r[B*3+1]-r[A*3+1],r[B*3+2]-r[A*3+2]);b.set(r[C*3]-r[A*3],r[C*3+1]-r[A*3+1],r[C*3+2]-r[A*3+2]);const s=a.cross(b).length()/6;for(const v of[A,B,C])ar[v]+=s}for(let i=0;i<NN;i++)this.w[i]=1/(ar[i]*mass);
    // bind frames of the bones
    this.q=[];for(let c=0;c<CKN;c++)for(let j=0;j<CKR;j++){this._ax(r,c,j);this.q.push(frame(new Q(),a,b).invert())}this.t=0}
  _ax(P,c,j){const i=id(c,j)*3,n=i+3,l=id(Math.max(0,c-1),j)*3,k=id(Math.min(CKN-1,c+1),j)*3;a.set(P[n]-P[i],P[n+1]-P[i+1],P[n+2]-P[i+2]);b.set(P[k]-P[l]+P[k+3]-P[l+3],P[k+1]-P[l+1]+P[k+4]-P[l+4],P[k+2]-P[l+2]+P[k+5]-P[l+5])}
  /** where the cut of the cloak puts particle i, on the chest as it is now, in the room: into T at k */
  _rest(i,T,k,W,X,BP,hd,gp,cy,sy,sz){const r=this.r,B=BP[hd];c.set(r[i*3]-B.x,r[i*3+1]-B.y,r[i*3+2]-B.z).applyQuaternion(W[hd]).add(X[hd]);const x=c.x*sz,z=c.z*sz;T[k]=gp.x+x*cy+z*sy;T[k+1]=gp.y+c.y*sz;T[k+2]=gp.z-x*sy+z*cy}
  /** the body as capsules, in the same frame */
  _body(h,B,BI,X,W,BP,gp,cy,sy,sz){if(!CA){const L=CAP_(BI);CA=L.map(k=>k[0]);CB=L.map(k=>k[1]);CR=L.map(k=>[k[2],k[3]]);NC=(HANG+L.length+SKT)*8}
    const th=Math.max(0,(h.G.thick||.02)-.02),pk=th,ct=h.coat?.012:0;CP[6]=CP[14]=0;
    if(h.hol&&h.hR&&h.shM&&h.hH.back){/* it lies under the cloak: cover() in human_back.js. While it is drawn or put away the blade itself lifts the cloth */const s=h.ds?h.ds.s:-1;if(h.inHand&&h.hol===h.arm&&s>1.6&&s<2.96&&h.arm.tip){const hb=BI.handR,e=h.arm.group.matrix.elements,t=h.arm.tip;a.set(e[4]*.10+e[12],e[5]*.10+e[13],e[6]*.10+e[14]).applyQuaternion(W[hb]).add(X[hb]);put(a,0,gp,cy,sy,sz);a.set(e[0]*t.x+e[4]*t.y+e[8]*t.z+e[12],e[1]*t.x+e[5]*t.y+e[9]*t.z+e[13],e[2]*t.x+e[6]*t.y+e[10]*t.z+e[14]).applyQuaternion(W[hb]).add(X[hb]);put(a,3,gp,cy,sy,sz);CP[6]=CP[7]=.040*sz}}else if(h.hol&&h.hR&&h.shM){/* the sheath (or the haft in its loop) as it swings this moment */const e=h.shM.matrix.elements,lp=h.hR.loop,y0=lp?(h.hR.hl>.6?-.35:-.24):h.hR.y0,y1=lp?(h.hR.hl>.6?.56:.30):h.hR.y0+h.hR.len,s=h.hH&&h.hH.back?2:0;for(let i=0;i<2;i++){const y=i?y1:y0;a.set(e[4]*y+e[12],e[5]*y+e[13],e[6]*y+e[14]).applyQuaternion(W[s]).add(X[s]);put(a,i*3,gp,cy,sy,sz)}const ro=(h.hol.id==='greatsword'?.066:lp?.050:.056)*sz;CP[6]=CP[7]=ro}
    else if(h.armed&&!h.noScab){const sq=B[BI.scab].quaternion;b.copy(BP[BI.scab]).sub(BP[BI.hips]);a.copy(SC0).applyQuaternion(sq).add(b).applyQuaternion(W[0]).add(X[0]);put(a,0,gp,cy,sy,sz);a.copy(SC1).applyQuaternion(sq).add(b).applyQuaternion(W[0]).add(X[0]);put(a,3,gp,cy,sy,sz);CP[6]=.054*sz;CP[7]=.046*sz}
    for(let k=0;k<CA.length;k++){const m=(k+HANG)*8;put(X[CA[k]],m,gp,cy,sy,sz);put(X[CB[k]],m+3,gp,cy,sy,sz);const x=k<2?pk:k>3&&k<6?ct+th*.5:th*.3;CP[m+6]=(CR[k][0]+x)*sz;CP[m+7]=(CR[k][1]+(k===1?th*.4:x))*sz}
    // the tails of his coat, as they swing: the cloak lies over them
    const N=h.sa?h.sa.length:0;for(let j=0;j<SKT;j++){const m=(j+HANG+CA.length)*8;if(!h.coat||!N){CP[m+6]=0;continue}const f=(N>>1)-2+j*.5,i=f|0,o=(i+1)%N,g=f-i,q=(f+.5)/N*6.283185,sn=Math.sin(q),cs=Math.cos(q),wa=(h.sa[i]*2+h.sa[o]*.5+h.sa[(i+N-1)%N]*.5)/3,wb=(h.sa[o]*2+h.sa[(o+1)%N]*.5+h.sa[i]*.5)/3,w=wa+(wb-wa)*g+(g>0?.10*Math.max(0,Math.min(wa,wb)):0),hy=BP[0].y,hz=BP[0].z;a.set(sn*.17,SKY-hy,.045+cs*.15-hz);b.set(sn*Math.sin(w),-Math.cos(w),cs*Math.sin(w));d.copy(a).addScaledVector(b,.05).applyQuaternion(W[0]).add(X[0]);put(d,m,gp,cy,sy,sz);d.copy(a).addScaledVector(b,.46).applyQuaternion(W[0]).add(X[0]);put(d,m+3,gp,cy,sy,sz);const fl=h.G.flare||0;CP[m+6]=(.050+fl*.6)*sz;CP[m+7]=(.062+fl+.055*Math.max(0,Math.min(1,w)))*sz}}
  step(h,B,BI,X,W,BP,dt,t){const G=h.group,gp=G.position,yw=G.rotation.y,sz=h.sz||1,cy=Math.cos(yw),sy=Math.sin(yw),hd=BI.chest,P=this.p,O=this.o,g=this.g,pin=this.pin,TL=this.T;
    for(let i=0;i<CKN*3;i++)pin[i]=pin[i+CKN*3];for(let c=0;c<CKN;c++)this._rest(id(c,0),pin,CKN*3+c*3,W,X,BP,hd,gp,cy,sy,sz);
    const rs=!this.on||dt===0||Math.hypot(gp.x-g.x,gp.y-g.y,gp.z-g.z)>Math.max(.55,dt*16)||g.par!==G.parent;if(rs){for(let i=0;i<NN;i++)this._rest(i,P,i*3,W,X,BP,hd,gp,cy,sy,sz);O.set(P);for(let i=0;i<CKN*3;i++)pin[i]=pin[i+CKN*3];this.hp=HP}
    // it turns with him for the most part, and what it does beyond his own motion is what gets damped
    let bvx=0,bvy=0,bvz=0;if(!rs){let dy=yw-g.w;dy-=Math.round(dy/6.283185)*6.283185;if(Math.abs(dy)>1e-4){const c0=Math.cos(dy*.6),s0=Math.sin(dy*.6);for(let A=0;A<2;A++){const Q_=A?O:P;for(let k=0;k<NN*3;k+=3){const x=Q_[k]-gp.x,z=Q_[k+2]-gp.z;Q_[k]=gp.x+x*c0+z*s0;Q_[k+2]=gp.z-x*s0+z*c0}}}const id_=dt>0?1/dt:0;bvx=(gp.x-g.x)*id_;bvy=(gp.y-g.y)*id_;bvz=(gp.z-g.z)*id_}
    this.on=true;g.x=gp.x;g.y=gp.y;g.z=gp.z;g.w=yw;g.par=G.parent;by.set(0,1,0).applyQuaternion(W[hd]);const upr=smooth(.35,.90,by.y),wet=h.inW||0;
    // wind of the place, turned into the frame the character lives in
    let wx=h.wnd?h.wnd.x:0,wz=h.wnd?h.wnd.z:0;const pe=G.parent&&G.parent.matrixWorld.elements;if(pe&&(wx||wz)){const y=Math.atan2(pe[8],pe[10]),c0=Math.cos(y),s0=Math.sin(y),x=wx*c0-wz*s0;wz=wx*s0+wz*c0;wx=x}
    if(wet>.01){wx*=1-wet;wz*=1-wet}{const gu=1+.18*gn(t*.30,h.G.key?3:1)+.05*gn(t*1.1,9),gd=.16*gn(t*.22,21),cg=Math.cos(gd),sg=Math.sin(gd),x=(wx*cg+wz*sg)*gu;wz=(-wx*sg+wz*cg)*gu;wx=x}
    /* wind from the side stirs the cloth, it does not hold it out on one side of him; from the front it goes back, as it should */{const f=wx*sy+wz*cy,l=(wx*cy-wz*sy)*.38;wx=f*sy+l*cy;wz=f*cy-l*sy}
    this._body(h,B,BI,X,W,BP,gp,cy,sy,sz);const prs=pressSet(h,W,X,gp,cy,sy,sz);if(covers())/* the collar is sewn to the outside of it as well */for(let c=0;c<CKN;c++)cover(pin,null,CKN*3+c*3);
    const cheap=(h.forceLod??0)>1||h.dist>13,n=rs?0:Math.min(3,Math.max(1,Math.ceil(dt*60-.15))),hh=Math.min(dt,.05)/n,F=this.f,bxp=gp.x,bzp=gp.z,gr=9.81*(1-.86*wet);
    for(let s=1;s<=n;s++){this.t+=hh;const T=this.t,u=s/n,ih=1/hh,rt=Math.min(1.8,hh/this.hp),ip=1/this.hp;F.fill(0);
      if(!cheap||this.t%.05<.026){const k1=cheap?2:1;for(let i=0;i<NT;i+=3){const A=TV[i],B_=TV[i+1],C=TV[i+2],row=TR[i/3],col=TC[i/3];const cx=(P[A]+P[B_]+P[C])/3,cz=(P[A+2]+P[B_+2]+P[C+2])/3;
          let ux=wx-(P[A]-O[A]+P[B_]-O[B_]+P[C]-O[C])*ip/3,uy=-(P[A+1]-O[A+1]+P[B_+1]-O[B_+1]+P[C+1]-O[C+1])*ip/3,uz=wz-(P[A+2]-O[A+2]+P[B_+2]-O[B_+2]+P[C+2]-O[C+2])*ip/3;let U=Math.sqrt(ux*ux+uy*uy+uz*uz);if(U<.05)continue;
          // the body shelters what hangs close behind it, and sheds eddies that travel down the cloth
          const hx=ux/U,hz=uz/U,dx=cx-bxp,dz=cz-bzp,al=dx*hx+dz*hz,la=Math.abs(dx*hz-dz*hx),sh=1-.42*(al>0?1:0)*smooth(.30,.08,la)*smooth(.95,.25,al)*(row<4?1:.75);const f=.21*U/.42,ph=6.283*(f*T-row*.23)+col*.55,ed=Math.min(U,VM)*(.03+.012*row)*Math.min(1,U/5),e1=Math.sin(ph)+.6*Math.sin(ph*1.73+1.1)+.5*Math.sin(T*2.3+col*1.7+row*.9)*Math.sin(T*.83+col*.61),e2=Math.cos(ph*.83+2)*.6+.5*Math.sin(T*1.9+col*1.1-row*.7)*Math.sin(T*.71+col*.43+2);
          {const k=VM*Math.tanh(U/VM)/U;ux*=k;uy*=k;uz*=k;U*=k}ux=ux*sh-hz*ed*e1;uz=uz*sh+hx*ed*e1;uy+=ed*.55*e2;U=Math.sqrt(ux*ux+uy*uy+uz*uz);
          const ex=P[B_]-P[A],ey=P[B_+1]-P[A+1],ez=P[B_+2]-P[A+2],gx=P[C]-P[A],gy=P[C+1]-P[A+1],gz=P[C+2]-P[A+2];let nx=ey*gz-ez*gy,ny=ez*gx-ex*gz,nz=ex*gy-ey*gx;const l=Math.sqrt(nx*nx+ny*ny+nz*nz);if(l<1e-7)continue;nx/=l;ny/=l;nz/=l;const Ar=l*.5,un=ux*nx+uy*ny+uz*nz,q=.5*RHO*Ar*k1/3,cs=un/U;
          const pn=q*CD*Math.abs(un)*un,lf=q*CL*U*U*cs*(1-cs*cs),tf=q*CF*U,fx=nx*(pn+lf)+(ux-nx*un)*tf,fy=ny*(pn+lf)+(uy-ny*un)*tf,fz=nz*(pn+lf)+(uz-nz*un)*tf;
          F[A]+=fx;F[A+1]+=fy;F[A+2]+=fz;F[B_]+=fx;F[B_+1]+=fy;F[B_+2]+=fz;F[C]+=fx;F[C+1]+=fy;F[C+2]+=fz}}
      // the way each particle came, measured over the last step and carried on over this one, however long either was
      const dr=Math.exp(-(DB+5*wet)*hh),pw=1-Math.exp(-16*hh);for(let c=0;c<CKN;c++)for(let j=0;j<=CKR;j++){const i=id(c,j),k=i*3;if(!j){for(let e=0;e<3;e++){O[k+e]=P[k+e];const p0=pin[c*3+e];P[k+e]=p0+(pin[CKN*3+c*3+e]-p0)*u}continue}const im=this.w[i];for(let e=0;e<3;e++){const b_=(e?e===1?bvy:bvz:bvx)*hh;let v=b_+((P[k+e]-O[k+e])*rt-b_)*dr,ac=clamp(F[k+e]*im,-40,40)*hh*hh;if(e===1)ac-=gr*hh*hh;const vm=6*hh;v=clamp(v,b_-vm,b_+vm);O[k+e]=P[k+e];P[k+e]+=v+ac}
          // the cut of the collar holds the first row
          if(j===1){this._rest(i,pt,0,W,X,BP,hd,gp,cy,sy,sz);for(let e=0;e<3;e++)P[k+e]+=(pt[e]-P[k+e])*pw}}
      this.hp=hh;const it=cheap?2:5;for(let q=0;q<it;q++){for(let k=0;k<NL;k++){const p0=L0[k],p1=L1[k];if(!p0&&!p1)continue;const i=LA[k],j=LB[k],st=LS[k],x=P[j]-P[i],y=P[j+1]-P[i+1],z=P[j+2]-P[i+2],l=Math.sqrt(x*x+y*y+z*z)||1e-6,L=this.L[k]*sz,e=(l-L)/l*st/(p0+p1);if(st<.2&&l>L)continue;const m=p0*e,m1=p1*e;P[i]+=x*m;P[i+1]+=y*m;P[i+2]+=z*m;P[j]-=x*m1;P[j+1]-=y*m1;P[j+2]-=z*m1}
        // never longer than the cloth between a particle and its collar point
        for(let c=0;c<CKN;c++){const o=id(c,0)*3;for(let j=1;j<=CKR;j++){const k=o+j*3,x=P[k]-P[o],y=P[k+1]-P[o+1],z=P[k+2]-P[o+2],l=Math.sqrt(x*x+y*y+z*z),L=TL[id(c,j)]*sz*1.01;if(l>L){const e=L/l;P[k]=P[o]+x*e;P[k+1]=P[o+1]+y*e;P[k+2]=P[o+2]+z*e}}}
        if(q===it-1||q===it-3){
          // the cloth between two threads: what would come up through the middle of a square moves its corners
          if(!cheap)for(let c=0;c<CKN-1;c++)for(let j=2;j<=CKR;j++){const k=id(c,j)*3,m=k+R1*3,x=(P[k]+P[m])/2,y=(P[k+1]+P[m+1])/2,z=(P[k+2]+P[m+2])/2;for(let w=0;w<2;w++)if(inside(x,y,z,w?LEG:0,w?NC:8)>0){for(let e=0;e<3;e++){P[k+e]+=po[e];P[m+e]+=po[e]}break}}
          for(let i=0;i<NN;i++){const j=i%R1;if(j===0)continue;const k=i*3;
          // it hangs from the shoulders: never above them, never round the front
          if(upr>.01){const o=k-j*3,top=P[o+1]-(j>1?LIFT*upr-1.15*(1-upr):.2*upr-1.1*(1-upr))*TL[i]*sz;if(P[k+1]>top){P[k+1]=top;if(O[k+1]<top-.02)O[k+1]=top-.02}const x=P[k]-gp.x,z=P[k+2]-gp.z,f=x*sy+z*cy,lm=(.10+1.5*(1-upr))*sz;if(f>lm){P[k]-=sy*(f-lm);P[k+2]-=cy*(f-lm)}}
          if(inside(P[k],P[k+1],P[k+2],0,NC)>0){P[k]+=po[0];P[k+1]+=po[1];P[k+2]+=po[2];/* cloth rubs on cloth */O[k]+=(P[k]-O[k])*.12;O[k+1]+=(P[k+1]-O[k+1])*.12;O[k+2]+=(P[k+2]-O[k+2])*.12}
          if(prs)press(P,O,k);
          const fy=gp.y+.025;if(P[k+1]<fy&&wet<.5){P[k+1]=fy;O[k]+=(P[k]-O[k])*.5;O[k+2]+=(P[k+2]-O[k+2])*.5}}}}}
    // bones sit on the particles and take the slope of the sheet
    const M=this.M,k0=1/sz;for(let k=0;k<NN*3;k+=3){const x=(P[k]-gp.x)*k0,z=(P[k+2]-gp.z)*k0;M[k]=x*cy-z*sy;M[k+1]=(P[k+1]-gp.y)*k0;M[k+2]=x*sy+z*cy}
    for(let c=0;c<CKN;c++){q2.copy(W[hd]);d.copy(X[hd]);for(let j=0;j<CKR;j++){const bn=B[CKB(BI,c,j)],i=id(c,j)*3;this._ax(M,c,j);frame(q,a,b).multiply(this.q[c*CKR+j]);q1.copy(q2).invert();bn.position.set(M[i]-d.x,M[i+1]-d.y,M[i+2]-d.z).applyQuaternion(q1);bn.quaternion.copy(q1).multiply(q);q2.copy(q);d.set(M[i],M[i+1],M[i+2])}}}}
const CI=new Int16Array(CKN*CKR).fill(-1),CKB=(BI,c,j)=>{const k=c*CKR+j;return CI[k]<0?CI[k]=BI[chainB(c,j)]:CI[k]};
const SKY=SK_TOP-.01,pt=new Float32Array(3),SC0=new V3(.05,-.08,-.03),SC1=new V3(.135,-.45,-.52);

// ---------------------------------------------------------------- hoods
const hq=new Q(),he=new THREE.Euler(),HS=(o,i,to,k,d,dt)=>{o[i+6]=clamp(o[i+6]+((to-o[i])*k-o[i+6]*d)*dt,-9,9);o[i]+=o[i+6]*dt};
/** the slack at the back of a hood (tail0, tail1) and its brow (fe0): hangs down whatever the head does, trails when he turns, starts and stops, stirs in the wind.
 *  hw: head in the room of the body; awx, awz: air against him; acx, acz: how he speeds up */
export function hoodSway(h,B,BI,hw,dt,t,v,awx,awz,acx,acz){let S=h.hoS;if(!S)S=h.hoS={x:new Float32Array(12),y:0,p:0,on:false};const x=S.x,d=Math.min(dt,.033);he.setFromQuaternion(hw,'YXZ');const yw=he.y+h.group.rotation.y,p=he.x,dead=h.dead>0||h.sta==='down'?1:0;let dy=S.on&&dt>0?yw-S.y:0;dy-=Math.round(dy/6.283185)*6.283185;const w=dt>0?clamp(dy/dt,-7,7):0,pw=S.on&&dt>0?clamp((p-S.p)/dt,-6,6):0;S.y=yw;S.p=p;S.on=true;
  const wd=clamp(Math.hypot(awx,awz)*.030,0,.30),g=Math.sin(t*1.9)*.6+Math.sin(t*3.7+1)*.4,st=Math.sin(12.566371*(h.ph||0))*clamp(v/5,0,1);
  // slack: x swings back and forth, z to the sides, y drags behind a turn
  const tx=clamp(-p*.80,-.55,.45)-clamp(-awz*.065,-.12,.42)*-1+clamp(acz*.030,-.22,.22)+wd*.18*g+.07*st,tz=clamp(w*.085,-.42,.42)-clamp(awx*.020,-.18,.18)+wd*.16*Math.sin(t*2.3+2)+dead*.1,tr=clamp(-pw*.030,-.12,.12)+.030*st+wd*.10*g;
  if(dt<=0){x.fill(0);x[0]=tx;x[2]=tz}else{HS(x,0,tx,70,8.5,d);HS(x,1,x[0]*.55+x[6]*-.03,95,9,d);HS(x,2,tz,62,7.5,d);HS(x,3,x[2]*.6,85,8,d);HS(x,4,tr,160,15,d);HS(x,5,clamp(-w*.016,-.09,.09),130,14,d)}
  B[BI.tail0].quaternion.setFromEuler(he.set(clamp(x[0],-.34,.60),0,clamp(x[2],-.45,.45)));B[BI.tail1].quaternion.setFromEuler(he.set(clamp(x[1],-.30,.55),0,clamp(x[3],-.45,.45)));B[BI.fe0].quaternion.setFromEuler(he.set(clamp(x[4],-.10,.12),clamp(x[5],-.10,.10),0))}
