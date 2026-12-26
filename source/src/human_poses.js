// What people do when they are not fighting: seats, bars, cards, ship's work and music. Loops written as body vectors (see human_clips.js); h.seatH = height of the seat.
import * as THREE from 'three';
import { sat, lerp, smooth } from './util.js';
import { NEWP, GAIT } from './human_clips.js';
import { prop } from './human_props.js';
const PI=Math.PI,TAU=PI*2,sin=Math.sin,cos=Math.cos;
const sd=h=>h._sd??(h._sd=h.r()*20),HIP=.905;
/** pelvis on the seat, feet flat, a slow shift of weight */
const seat=(h,t,v,o=0)=>{const s=sd(h),b=sin(t*1.4+s),w=sin(t*.23+s);v[0]=.012*w;v[1]=(h.seatH??.46)+.085-HIP;v[2]=-.07;v[3]=-.05+o;v[4]=.05*w;v[5]=.015*w;v[6]=.10+.010*b;v[7]=-.04*w;v[9]=-.02;v[10]=.30*sin(t*.31+s)*sat(sin(t*.17+s)*2);v.set([.145,.104,.375+.02*w,0,.16,0],12);v.set([-.150,.104,.315-.02*w,0,-.20,0],18);return b};
const L=24,R=40;
const lap=(S,o,k,y,z=.235,x=.150)=>S(o,[k*x,y,z],[k*.9,.05,-.6],.22,[k*-.10,-.30,.95],[-k*.93,.30,.12]);
/** 0..1..0: raise the cup now and then */
const sip=(t,s,T=7.5)=>{const c=((t+s)/T)%1;return smooth(.06,.17,c)*smooth(.36,.26,c)};
const cup=(S,rest,u,mouth)=>{const m=mouth||[-.045,1.560,.225],a=.05*sin(PI*u);S(R,[lerp(rest[0],m[0],u)-a,lerp(rest[1],m[1],u),lerp(rest[2],m[2],u)+a],[-.9,-.75,-.1],.80,[.62,lerp(-.05,.10,u),.78],[lerp(-.02,.20,u),lerp(1,.80,u),lerp(.05,-.56,u)],u)};
Object.assign(NEWP,{
 sit(h,t,v,g,S){const b=seat(h,t,v),y=(h.seatH??.46)+.205;lap(S,L,1,y+.004*b);lap(S,R,-1,y+.004*b,.265)},
 sitDrink(h,t,v,g,S){const b=seat(h,t,v),s=h.seatH??.46,u=sip(t,sd(h));v[6]-=.10*u;v[9]-=.24*u;v[10]*=1-u;lap(S,L,1,s+.205+.004*b);cup(S,[-.185,s+.285,.300],u)},
 cards(h,t,v,g,S){const s=h.seatH??.46,c=((t+sd(h))/5.2)%1,pk=smooth(.30,.38,c)*smooth(.52,.46,c),ly=smooth(.46,.54,c)*smooth(.74,.66,c);seat(h,t,v,.02);v[6]=.20;v[9]=.20*(1-ly);v[10]=.18*sin(t*.7)*(1-pk);S(L,[.095,s+.475,.385],[.9,-.6,-.1],.62,[-.70,.42,.58],[-.12,.90,-.42]);S(R,[lerp(lerp(-.175,.030,pk),-.120,ly),lerp(lerp(s+.37,s+.565,pk),s+.33,ly),lerp(lerp(.345,.375,pk),.460,ly)],[-.9,-.6,-.2],lerp(.35,.55,pk),[.45,lerp(-.35,.25,pk),.85],[.55,.80,-.15])},
 bar(h,t,v,g,S){const b=sin(t*1.3+sd(h)),u=sip(t,sd(h),9);v[0]=-.03;v[1]=-.055;v[2]=-.03;v[3]=.10-.06*u;v[4]=-.10;v[5]=.03;v[6]=.20-.14*u+.008*b;v[7]=.12;v[9]=-.16-.18*u;v[10]=.35*sin(t*.27+sd(h))*(1-u);v.set([.13,.104,.02,0,.22,0],12);v.set([-.13,.104,-.10,.10,-.30,0],18);S(L,[.030,1.105,.445],[.95,-.30,.05],.30,[-.92,.02,.38],[.05,.95,.10]);cup(S,[-.200,1.150,.430],u)},
 lean(h,t,v,g,S){const b=sin(t*1.35+sd(h));v[1]=-.045;v[2]=-.105;v[3]=-.10;v[6]=.05+.012*b;v[9]=.06;v[10]=.35*sin(t*.33+sd(h));v.set([.110,.104,.110,0,.16,0],12);v.set([-.115,.355,-.155,.55,-.10,0],18);S(L,[-.125,1.225+.004*b,.232],[.9,-.6,.1],.35,[-.93,.12,.34],[.05,.55,-.83]);S(R,[.125,1.180+.004*b,.222],[-.9,-.6,.1],.35,[.93,.12,.34],[-.05,.95,.30])},
 haul(h,t,v,g,S){const c=t*2.6+sd(h),a=.5+.5*cos(c),f=k=>{const q=((c/TAU+(k>0?0:.5))%1+1)%1,dn=q<.6?smooth(0,.6,q):1-smooth(.6,1,q);return[q<.6?.0:.05*sin(PI*(q-.6)/.4),lerp(1.74,1.16,dn),lerp(.33,.27,dn)-(q<.6?0:.04)]};const l=f(1),r=f(-1);v[1]=-.085-.035*sin(c*2);v[2]=-.045;v[3]=.02;v[4]=.10*sin(c);v[6]=-.02+.06*sin(c*2);v[7]=.16*sin(c);v[9]=-.32;v.set([.155,.104,.14,0,.20,0],12);v.set([-.16,.104,-.13,0,-.45,0],18);S(L,[.014+l[0],l[1],l[2]],[.9,-.8,-.2],.95,[-.45,.35,.82],[0,1,.05]);S(R,[-.014-r[0],r[1],r[2]],[-.9,-.8,-.2],.95,[.45,.35,.82],[0,1,.05])},
 capstan(h,t,v,g,S){const c=cos(TAU*h.ph)*h.wm,w=h.wm;v[1]=-.10;v[2]=.0;v[3]=.20+.12*w;v[4]=-.09*c;v[6]=.12;v[7]=.11*c;v[9]=-.24;g(h,GAIT.capstan(h.v),.62,.075,.10,-.05,-.08);const z=.500+.012*sin(TAU*2*h.ph)*w;S(L,[.180,1.150,z],[.8,-.8,-.2],.85,[-.05,.35,.93],[-1,0,-.02]);S(R,[-.180,1.150,z],[-.8,-.8,-.2],.85,[.05,.35,.93],[1,0,-.02])},
 gunner(h,t,v,g,S){const b=sin(t*1.2+sd(h)),a=sin(t*.6+sd(h));v[1]=-.19;v[2]=-.02;v[3]=.20;v[4]=.10;v[6]=.24+.01*b;v[7]=-.08;v[9]=-.30;v[10]=.10*a;v.set([.17,.104,.20,0,.18,0],12);v.set([-.17,.104,-.17,.22,-.50,-.2],18);S(L,[.155,1.000,.460+.015*a],[.9,-.5,-.2],.25,[-.30,-.20,.93],[-.75,.62,-.10]);S(R,[-.300,.985,.110],[-.7,-.2,-.9],.75,[-.10,-.62,.78],[.30,.75,.60])},
 lookout(h,t,v,g,S){const b=sin(t*1.25+sd(h)),y=.55*sin(t*.22+sd(h)),u=smooth(-.15,.10,sin(t*.13+sd(h)));v[1]=-.018;v[3]=.01;v[4]=y*.25;v[6]=.02+.01*b;v[7]=y*.35;v[9]=-.05;v[10]=y*.45;v.set([.13,.104,.06,0,.25,0],12);v.set([-.13,.104,-.06,0,-.30,0],18);S(R,[lerp(-.060,-.085,u),lerp(1.560,1.590,u),lerp(.300,.170,u)],[-.95,-.35,-.05],lerp(.80,.06,u),[lerp(.70,.93,u),lerp(.10,.20,u),lerp(.70,.30,u)],[lerp(-.02,.12,u),lerp(.02,.05,u),lerp(1,-.99,u)],1);h.lkU=1-u;S(L,lerp(0,1,u)>.5?[.235,1.02,.05]:[.06,1.535,.42],[.95,-.3,-.35],.5,[-.5,.1,.85],[-.2,.95,-.1],u>.5?0:1)}
});
GAIT.capstan=v=>.95+.18*v;
/** music. Everything is held against the chest, so it plays standing or on a stool */
const stand=(h,t,v,bt)=>{const s=sd(h);if(h.seated){seat(h,t,v);v[10]=0;const tp=Math.max(0,sin(bt*TAU));v[21]=-.22*tp;v[19]=.104}else{v[0]=.018*sin(bt*PI);v[1]=-.022-.010*Math.abs(sin(bt*PI));v[5]=.02*sin(bt*PI);v.set([.125,.104,.05,0,.22,0],12);const tp=Math.max(0,sin(bt*TAU));v.set([-.125,.104,-.03,-.20*tp,-.28,0],18);v[6]=.03}};
NEWP['play:fiddle']=(h,t,v,g,S)=>{const bt=t*1.9;stand(h,t,v,bt);const q=sin(bt*PI*2)*.72+sin(bt*PI*4+.6)*.28,u=.5+.5*q;v[7]+=.04*q;v[9]=.10;v[10]=.42;v[11]=.20;v[5]+=.02*q;S(L,[.395,1.375,.330],[.35,-1,.10],.60,[-.45,.52,.72],[-.20,.82,-.50],1);S(R,[lerp(-.020,-.300,u),lerp(1.440,1.315,u),lerp(.405,.300,u)],[-.8,-.75,-.2],.55,[lerp(.05,-.05,u),-.72,.69],[.84,.40,-.12],1)};
NEWP['play:squeeze']=(h,t,v,g,S)=>{const bt=t*1.6;stand(h,t,v,bt);const q=.5+.5*sin(bt*PI),x=lerp(.135,.265,q);h.sqX=x;v[9]=.12;v[10]=.15*sin(t*.5);v[7]+=.05*sin(bt*PI);for(const k of[1,-1])S(k>0?L:R,[k*x,1.115+.012*sin(bt*PI*2),.335],[k*.95,-.55,-.2],.55,[-k*.30,.25,.92],[-k*.25,.95,-.10],1)};
NEWP['play:drum']=(h,t,v,g,S)=>{const bt=t*2.1;stand(h,t,v,bt);const f=p=>{const q=((bt*2+p)%1+1)%1;return q<.30?Math.pow(q/.30,2)*0:Math.sin(PI*(q-.30)/.70)};const a=Math.floor(bt*2)%2?1:0,l=a?.35*f(0):f(0),r=a?f(0):.35*f(0);v[9]=.18;v[10]=.12*sin(t*.6);v[6]+=.02*l;const up=h.seated?.13:0,fz=h.seated?.05:0;S(L,[.195,1.075+up+.085*l,.300+fz],[.95,-.5,-.35],.80,[-.35,-.55,.76],[-.45,lerp(-.30,.42,l),.80],1);S(R,[-.195,1.075+up+.085*r,.300+fz],[-.95,-.5,-.35],.80,[.35,-.55,.76],[.45,lerp(-.30,.42,r),.80],1)};
NEWP['play:flute']=(h,t,v,g,S)=>{const bt=t*1.3;stand(h,t,v,bt);const q=sin(bt*PI);v[9]=.02+.02*q;v[10]=.16;v[11]=-.10;v[4]+=.04*q;v[7]+=.05*q;S(L,[-.115,1.500,.270],[.45,-1,.25],.42,[-.55,.30,-.78],[.12,.97,-.20],1);S(R,[-.305,1.475,.235],[-.65,-.95,-.15],.45,[.05,.42,.91],[.97,-.12,.10],1)};
// ---------------------------------------------------------------- swimming a crate home
/** the box against his hands: half width, how far the palms sit below its top edge and in front of its near face */
const CR={h:.31,py:.105,pz:.135};
/** chest on a floating crate, hands on its sides, head up. Frog kick: draw up and out, turn the feet out, whip together, glide. The surface lies about 1.32 above the group */
NEWP.swimCrate=(h,t,v,g,S)=>{const w=smooth(.15,1.3,h.v),dt=Math.min(.05,Math.max(0,t-(h.fkT??t)));h.fkT=t;h.fkP=((h.fkP??0)+dt*lerp(.50,.80,w))%1;const c=h.fkP,b=sin(t*1.7),up=smooth(.02,.34,c)*(1-smooth(.42,.58,c)),wh=smooth(.42,.53,c)*(1-smooth(.60,.98,c)),k=w*up,sg=w*(wh-.45*up);
  const p=lerp(.50,1.20,w)+.05*k-.03*w*wh;v[0]=0;v[1]=lerp(-.03,.205,w)+.012*b-.030*k+.018*sg;v[2]=lerp(-.215,-.43,w)+.030*sg;v[3]=p;v[4]=0;v[5]=.012*sin(t*.9);v[6]=lerp(.10,.06,w)-.05*k;v[7]=0;v[9]=-lerp(.58,1.08,w)-.05*k;v[10]=.18*sin(t*.5)*(1-.5*w);
  for(const s of[1,-1]){const o=s>0?56:61,f=(s>0?12:18)+3;// treading: slow circles, one after the other
    const a=t*2.3+(s>0?0:PI),out=smooth(.10,.40,c)*(1-smooth(.47,.62,c)),kn=smooth(.0,.33,c)*(1-smooth(.415,.545,c)),th=smooth(.05,.34,c)*(1-smooth(.43,.60,c)),ft=smooth(.22,.38,c)*(1-smooth(.52,.64,c));v[o]=1;
    v[o+1]=lerp(-.62+.24*sin(a),lerp(.10,-1.02,th),w);v[o+2]=lerp(.24+.10*cos(a),lerp(.045,.62,out),w);v[o+3]=s*lerp(.30,lerp(.04,.62,ft),w);v[o+4]=lerp(.92+.34*cos(a),lerp(.10,1.80,kn),w);v[f]=lerp(.45+.2*sin(a),lerp(1.12,-.22,ft),w)}
  const C=h.crC||(h.crC=new THREE.Vector3());C.set(0,1.100+.010*b+.008*sg,lerp(.640,.775,w)-.018*sg);
  for(const s of[1,-1])S(s>0?L:R,[s*(CR.h+.030),C.y+CR.h-CR.py,C.z-CR.h+CR.pz],[s*.85,-.45,-.30],.16,[-s*.10,.12,.98],[-s*.16,.97,-.10]);v[74]=v[75]=.06;v[66]=.10+.14*w*up};
const cA=new THREE.Vector3(),cB=new THREE.Vector3();
/** world position of the middle of the crate he holds, for pose 'swimCrate' and for carrying it on foot: taken from where his two palms really are */
export function crateHold(h,o,K){const sw=(h.nw.swimCrate||0)>.5,at=(s,q)=>{const b=h.bones[K.I[s].h];b.updateWorldMatrix(true,false);return q.copy(K.GRIP[s].p).applyMatrix4(b.matrixWorld)};at('L',cA);at('R',cB);o.addVectors(cA,cB).multiplyScalar(.5);const e=h.group.matrixWorld.elements,l=Math.hypot(e[8],e[10])||1,f=sw?CR.h-CR.pz:.085;o.x+=e[8]/l*f;o.z+=e[10]/l*f;o.y+=sw?CR.py-CR.h:.03;return o}
// ---------------------------------------------------------------- what they hold while they do it
const M4=THREE.Matrix4,V3=THREE.Vector3;
/** [prop, 'R'|'L'|'C'(chest, model space), position, rotation] */
const SET={sitDrink:[['mug','R']],bar:[['mug','R']],cards:[['cards','L',[0,.02,.0],[0,PI/2,0]]],lookout:[['spyglass','R',[0,0,0],[0,0,0]]],
 'play:fiddle':[['fiddle','C',[.075,1.462,.115],'fid'],['bow','R']],'play:squeeze':[['squeeze','C',[0,0,0]],['squeeze','C',[0,0,0]],['squeezeB','C',[0,0,0]]],'play:drum':[['drum','C',[0,.945,.345],[.16,0,0]],['stick','L'],['stick','R']],'play:flute':[['flute','C',[-.012,1.545,.205],'flu']]};
const aim=(m,y,z,p)=>{const Y=new V3(...y).normalize(),Z=new V3(...z);Z.addScaledVector(Y,-Z.dot(Y)).normalize();return m.makeBasis(new V3().crossVectors(Y,Z),Y,Z).setPosition(...p)};
const _e=new THREE.Euler();
/** the right things in his hands for this pose; w = how far he is into it */
export function handProps(h,pose,w,K){const n=SET[pose]&&w>.5?pose:null;if(h.hpN!==n){if(h.hp)for(const q of h.hp)q.removeFromParent();h.hp=null;h.hpN=n;if(n){h.hpC??={};h.hp=h.hpC[n]||(h.hpC[n]=SET[n].map(([id,at,p,r])=>{const m=prop(id);m.matrixAutoUpdate=false;const M=m.matrix;if(at==='C'){const c=K.BP[2];if(r==='fid')aim(M,[.78,-.10,.62],[-.10,.93,.28],p);else if(r==='flu')aim(M,[.97,.05,-.10],[0,.3,1],p);else{M.makeRotationFromEuler(_e.set(...(r||[0,0,0])));M.setPosition(...p)}M.elements[12]-=c.x;M.elements[13]-=c.y;M.elements[14]-=c.z}else{M.copy(at==='L'?K.GML:K.GRIP.M);if(p){const Q=new M4().makeRotationFromEuler(_e.set(...r));Q.setPosition(...p);M.multiply(Q)}}m.userData.at=at;return m}));for(const m of h.hp){h.bones[m.userData.at==='C'?2:K.I[m.userData.at].h].add(m);m.matrixWorldNeedsUpdate=true}}}
  if(n==='play:squeeze'){const c=K.BP[2],x=(h.sqX||.2)-.055,y=1.115-c.y,z=.335-c.z,[a,b,m]=h.hp;a.matrix.makeRotationY(0).setPosition(x-c.x,y,z);b.matrix.makeRotationY(PI).setPosition(-x-c.x,y,z);m.matrix.makeScale(2*x,1,1).setPosition(-c.x,y,z);for(const q of h.hp)q.matrixWorldNeedsUpdate=true}
  if(n==='play:drum'){const m=h.hp[0].matrix,c=K.BP[2];m.elements[13]=.945+(h.seated?.13:0)-c.y;m.elements[14]=.345+(h.seated?.05:0)-c.z;h.hp[0].matrixWorldNeedsUpdate=true}
  if(n==='lookout')h.hp[0].visible=(h.lkU||0)>.5}
export const PLACED=Object.keys(SET);

/** down on one knee at a chest. h.chs: k 0..1 how far down, L R where his hands belong (his own space), u how far the lid is up, inn how deep he reaches in, m 'lift' | 'lock' | 'tug', t seconds */
NEWP.chest=(h,t,v,g,S)=>{const c=h.chs;if(!c)return;const k=c.k,u=c.u||0,n=c.inn||0,b=sin(t*1.7)*.006,lk=c.m==='lock'?1:0,T=c.m==='tug'?1:0,tg=T?sin(c.t*7.5):0,w=smooth(.15,.95,k),q=c.L&&c.R?sat((.62-(c.L[1]+c.R[1])*.5)/.5):0;
  v[0]=.015*k+.02*n;v[1]=lerp(-.014,-.45-.08*T+.075*u*(1-n),k);v[2]=k*(-.09+.08*T+.07*n-.05*tg-.03*u);v[3]=k*(.26+.22*T-.10*u+.14*n-.08*tg);v[4]=-.10*n;v[6]=k*(.40+.20*T-.20*u+.30*n+.10*q*(1-u)+b-.10*tg);v[7]=.16*n-.05*lk;v[9]=k*(.16-.10*u+.10*n+.10*lk);v[10]=.06*lk;
  const st=sin(PI*k);v.set([.155,.104+.05*st,lerp(-.02,.27-.16*T,k),0,.16,0],12);v.set([-.145,lerp(.104,.170,k)+.02*st,lerp(.02,-.37,k),.98*k,-.12,-.86*k],18);
  if(!c.L)return;const P=(a,r)=>[lerp(r[0],a[0],w),lerp(r[1],a[1],w),lerp(r[2],a[2],w)],l=P(c.L,[.30,.84,.10]),r=P(c.R,[-.30,.84,.10]),j=lk?sin(c.t*19)*.5+sin(c.t*31)*.3:0;
  if(c.m==='skn'){/* skinning. tw: 1 reaching across it .. -1 the cut drawn through, pr: weight on the blade, up: the hide coming away in the left hand, rol: he holds the bundle up */
    const q=c.tw||0,pr=c.pr||0,up=c.up||0,ro=c.rol||0;v[7]+=(.17*q)*k;v[10]+=.13*q*k;v[8]+=-.05*q*k;v[6]+=(.10*pr+.07*Math.max(0,q)-.22*ro)*k;v[9]+=(.09*pr-.12*ro)*k;v[1]-=.03*pr*k;v[3]+=.05*pr*k;v[4]+=.04*q*k;
    S(24,l,[.85,-.45,-.35],lerp(.55,.30,ro),[lerp(-.20,-.45,up),lerp(-.62,.10,Math.max(up*.7,ro)),lerp(.75,.80,ro)],[lerp(.55,.80,up),lerp(.75,.40,up),lerp(.35,-.25,up)]);
    S(40,r,[-.92,-.30,-.30],.92,[lerp(.22,.34,q*.5+.5),lerp(-.62,-.40,q*.5+.5)-.12*pr,.74],[-.58,lerp(.66,.76,pr),.42]);v[74]=v[75]=.10*k;return}
  if(c.m==='tug'){S(24,l,[.9,.1,-.4],1,[-.12,-.95,.25],[.1,.25,.95]);S(40,r,[-.9,.1,-.4],1,[.12,-.95,.25],[-.1,.25,.95]);return}
  // left: under the lip while it lifts, flat on the rim while the right one is inside
  const f=Math.max(n,lk);S(24,l,[.8,-.55,-.4],lerp(.38,.16,f),[lerp(-.12,-.35,f),lerp(.30+.45*u,-.25,f),lerp(.95,.88,f)],[lerp(1,-.95,f),lerp(.05,.05,f),lerp(.1,-.3,f)]);
  if(c.m==='ham'){const q=c.sw||0;S(40,r,[-.90,-.35,-.35],.85,[.30,lerp(-.55,.25,q),.80],[lerp(.10,-.05,q),lerp(.42,.96,q),lerp(.90,-.12,q)])}else if(lk)S(40,r,[-.85,-.55,-.3],.70,[.40,.12+.06*j,.90],[.10+.30*j,.95,-.10]);
  else S(40,r,[-.8,-.45,-.4],lerp(.38,lerp(.12,.75,c.gr||0),n),[lerp(.12,.10,n),lerp(.30+.45*u,-.92,n),lerp(.95,.38,n)],[lerp(-1,.75,n),lerp(.05,.20,n),lerp(.1,.55,n)]);v[74]=v[75]=.06*k};
