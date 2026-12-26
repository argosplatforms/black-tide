// What moving bodies sound like. Listens to the exact contact events of a figure (h.onEv: feet, hands, strokes; and the weapon events of the same callback) and turns them into sound:
// ground, weight and speed for the feet, his clothes far below them, steel and wood where it belongs. No timers: if nothing touches anything, nothing sounds.
import {DEF} from './sounds.js';
import {weapon} from './weapon_registry.js';
import {isFem} from './human_dress.js';
const sat=x=>x<0?0:x>1?1:x,lerp=(a,b,t)=>a+(b-a)*t;
/* loudness targets, as the catalogue counts it (a cannon beside you is 1). cloth follows the feet: 18 dB under a walk, 14 under a run, 12 on a landing */
const L={walk:.066,run:.132,sprint:.166,crouch:.015,shift:.014,scuff:.044,jump:.08,skid:.09,dodge:.1,hand:.05,foot:.036,stroke:.075,kick:.022,grip:.03,whoosh:1};
const db=d=>Math.pow(10,d/20),CW=db(-18),CR=db(-14),CS=db(-12.5),CB=db(-12);
/** the clothes: [soft one for each step, big one for landings and hard stops] */
const WEAR={cloth:['cloth','clothBig'],hide:['hide','hideBig'],mail:['cloth','mailBig'],plate:['hide','plateBig']}/* plates and rings speak when he lands or stops hard, not with every step: that sounded like bones */;
const BODY={cq:'plate',ir:'plate',dr:'plate',co:'mail',lb:'hide',ni:'hide'},ROLE={drowned:'hide',brute:'hide',navy:'cloth'};
const HARD=/^(deck|wood|dock|room|stone|rock|metal|roof)$/,GRAB=['grabRock','grabWood','grabRope','grabRock'];
/* weapons: how heavy the grip, what the draw is made of */
const GUNS=/^(flintlock|duelling|blunderbuss|rifle|volley|harpoon)$/,SCAB=/^(dagger|shortsword|rapier|sabre|cutlass|greatsword)$/;
/* the loading motion (human_load.js, LOADING): what is heard at which part of it. Third number: how long the sound itself takes until it strikes */
const LOAD=[[.03,'cloth',0,.016],[.11,'pouch',0,.05],[.315,'powderPour',0,.075],[.375,'loadBall',0,.05],[.47,'ramTap',.05,.1],[.585,'ramTap',.05,.115],[.80,'frizzen',.028,.07],[.885,'cock',.075,.085]];
/** what a blow meets on this man: marines and bosses wear steel, pirates leather */
const armourOf=h=>{const m=matOf(h);return h.foe?.boss||h.role=='navy'?'plate':m=='cloth'&&!/skeleton|drowned/.test(h.role||'')?'hide':m};
const femOf=h=>isFem(h.role==='drowned'?'pirate':h.role,h.variant);
const DEATH=f=>{const h=f.h||{},r=f.role||h.role||'';return/skelet|bones/.test(r+(h.role||''))?'dieBones':/drown|ghost|wraith/.test(r+(h.role||''))?'dieDrowned':f.boss||f.bm||/brute|heavy/.test(h.role||'')?'dieHeavy':femOf(h)?'dieF':r=='navy'||h.role=='navy'||f.law?'dieNavy':'diePirate'};
export function matOf(h){const o=h.outfit,b=o&&o.body;if(b)return BODY[b.slice(0,2)]||'cloth';return ROLE[h.role]||'cloth'}
/** env: {camera, scene, surf(x,y,z,deck) -> ground name for anybody, mySurf() -> for the captain, me: his figure} */
export class Foley{
  constructor(au,env){this.au=au;this.env=env;this.o={vol:1,rate:1,dist:0,pan:0,at:0,side:0,walk:false,grp:undefined,dry:false};this.R=Math.random;this.L=[];this.rock=false}
  /** play n at loudness l (absolute), and forget the options at once: one object for every call */
  p(n,l,rate=1,at=0,F=null,grp){const d=DEF[n];if(!d||l<.0015)return;const o=this.o;o.vol=l/d[2];o.rate=rate;o.at=at;o.dist=F?F.d:0;o.pan=F?F.pan:0;o.grp=grp;this.au.play(n,o)}
  s(surf,l,walk,side,rate,at,F,grp){const o=this.o;o.vol=l/(walk?.15:.3);o.rate=rate;o.at=at;o.dist=F?F.d:0;o.pan=F?F.pan:0;o.side=side;o.walk=walk;o.grp=grp;this.au.step(surf,o)}
  /** the captain. Both hooks may be there: onStep only counts until the first real event */
  me(h){const F={h,me:true,d:0,pan:0,k:1,of:0,mat:'cloth',id:'',ev:false};h._ear=this.F=F;this.keep(F);h.onWpn=()=>{};/* the weapon events come through onEv as well: nobody needs to play them a second time */h.onStep=i=>{if(!F.ev)this.ev(F,'step',i,this.env.speed(),this.env.crouch?.()?1:0)};h.onEv=(k,i,v,x)=>{if(!F.ev&&k[0]!='w')F.ev=true;this.ev(F,k,i,v,x)};return F}
  /** anybody else: quieter, by distance, and only the nearest few are heard (the group has 6 voices) */
  hook(h){if(h._ear)this.keep(h._ear);if(h.onEv||h.onStep)return;const F={h,me:false,d:0,pan:0,k:1,of:0,mat:'cloth',id:'',ev:false};h._ear=F;this.keep(F);h.onStep=i=>{if(!F.ev)this.ev(F,'step',i,h.v??h.spd??3,0)};h.onEv=(k,i,v,x)=>{if(!F.ev&&k[0]!='w')F.ev=true;this.ev(F,k,i,v,x)}}
  /** an old call site of the captain: speaks only while no event has ever come */
  old(k,i,v,x){if(this.F&&!this.F.ev)this.ev(this.F,k,i,v,x)}
  /** where he is from the ear: metres and left/right */
  where(F){const h=F.h,g=h.group,c=this.env.camera;if(!g||!g.visible||!g.parent)return false;const a=g.matrixWorld.elements,e=c.matrixWorld.elements,x=a[12]-e[12],y=a[13]+1-e[13],z=a[14]-e[14],d=Math.sqrt(x*x+y*y+z*z);if(!(d<34))return false;F.d=d;F.pan=d<.6?0:Math.max(-.9,Math.min(.9,(x*e[0]+y*e[1]+z*e[2])/d));F.k=.62/(1+Math.pow(d/7,1.7));return true}
  ground(F){if(F.me){const s=this.env.mySurf();return s=='stone'&&this.rock?'rock':s}const a=F.h.group.matrixWorld.elements,s=this.env.surf(a[12],a[13],a[14],F.h.group.parent!==this.env.scene);return s=='stone'&&this.rock?'rock':s}
  /** how deep the foot goes in: to the ankle it splashes, to the shin and the knee it wades */
  wet(F,S){if(S!='water'||!this.env.depth)return S;const a=F.h.group.matrixWorld.elements;return this.env.depth(a[12],a[13],a[14])>.24?'wade':S}
  keep(F){if(!F.in){F.in=true;this.L.push(F)}}
  /** every frame, after the figures: loading a gun goes with the hands, a falling body with the ground it meets. Two numbers per figure, nothing is made */
  tick(dt){const L=this.L,live=this.env.live();for(let i=L.length-1;i>=0;i--){const F=L[i],h=F.h;if(!F.me&&!h.group.parent){F.in=false;L[i]=L[L.length-1];L.pop();continue}
      const o=h.hd,u=o&&o.rl>=0&&o.rd>0?o.rl/o.rd:-1;if(u<0)F.ru=0;else{const u0=F.ru||0;F.ru=u;if(live&&u>u0&&(F.me||this.where(F)&&F.d<11))for(let k=0;k<LOAD.length;k++){const q=LOAD[k],m=Math.max(.001,q[0]-q[2]/o.rd);if(u0<m&&u>=m)this.p(q[1],q[3]*F.k,1,0,F,k<2?2:3)}}
      const f=h.sta==='die'?h.fall:null;if(!f||f.asleep||!(dt>0)){if(!f)F.fo=null;continue}const y=f.X[1]+(f.follow?h.group.position.y:0);if(F.fo!==f){F.fo=f;F.fy=y;F.fv=0;F.fn=0;F.ft=0;continue}
      const v=(F.fy-y)/dt;F.fy=y;F.ft+=dt;if(v>F.fv)F.fv=Math.min(v,14);else if(F.fv>1.1&&v<F.fv*.45){const q=F.fv;F.fv=0;if(live&&F.fn<2&&F.ft>.08){F.fn++;this.thud(F,q)}}}}
  /** a body meets the ground at v metres a second */
  thud(F,v){if(!F.me&&!this.where(F))return;const S=this.ground(F),l=lerp(.09,.4,sat((v-1)/6))*(F.me?1:Math.min(1,F.k*1.5));this.p('bodyFall',l,lerp(1.1,.88,sat(v/8)),0,F,3);this.s(this.wet(F,S),l*.4,false,1,.86,.02,F,3);this.p((WEAR[F.mat]||WEAR.cloth)[1],l*.25,1,.05,F,2)}
  /** something out of a dead hand, or a piece of him, comes down */
  drop(g,kind,v){const T=this.D??={h:{group:g},d:0,pan:0,k:1};T.h.group=g;if(v<1.2||!this.where(T))return;const a=g.matrixWorld.elements,S=this.env.surf(a[12],a[13]+.05,a[14],false),l=Math.min(1,v*.17)*Math.min(1,T.k*1.5);
    if(kind==='weapon')this.p(HARD.test(S)||g.parent!==this.env.scene?'weaponDrop':'weaponSoft',.2*l,1,0,T,3);else if(kind)this.p('knock',.1*l,.8,0,T,3);else this.p('gorePiece',.17*l,1,0,T,3)}
  /** he dies. Once for each man, whoever killed him and however often it is reported; whatever he was saying stops. quiet: somebody else has made the noise already */
  death(f,quiet){if(!f||f.hasPlayedDeathSound)return;f.hasPlayedDeathSound=true;const h=f.h;this.au.hush?.(h);if(quiet||!h||!this.env.live())return;const T=this.E??={h,d:0,pan:0,k:1};T.h=h;const g=h.group,e=this.env.camera.matrixWorld.elements,a=g.matrixWorld.elements,x=a[12]-e[12],y=a[13]+1-e[13],z=a[14]-e[14],d=Math.sqrt(x*x+y*y+z*z);if(d>70)return;
    const n=DEATH(f),o=this.o;o.vol=n=='dieDrowned'?.8:.66;o.rate=1;o.at=.03;o.dist=Math.max(0,d-4);o.pan=d<.6?0:Math.max(-.9,Math.min(.9,(x*e[0]+y*e[1]+z*e[2])/d));o.grp=undefined;o.who=h;this.au.play(n,o);o.who=null;o.at=0}
  /** the captain himself */
  deathMe(){const h=this.env.me();this.au.hush?.(h);this.au.play(femOf(h)?'dieF':'diePirate',{vol:.7,rate:1.03,who:h})}
  ev(F,k,side,v,x){if(!this.env.live())return;if(!F.me&&!this.where(F))return;const h=F.h;v=+v||0;x=+x||0;if(h.outfit!==F.of){F.of=h.outfit;F.mat=matOf(h)}
    if(k[0]=='w'&&k.charCodeAt(1)<91){this.arm(F,k,v,x);return}
    const K=F.k,g=F.me?undefined:1,cg=2,W=WEAR[F.mat]||WEAR.cloth;
    switch(k){
      case'step':{const cr=x>0,run=!cr&&v>2.9,sp=v>5.4;let l=cr?L.crouch:v<2.9?L.walk*lerp(.62,1,sat((v-.6)/1.6)):sp?L.sprint:lerp(.1,L.run,sat((v-2.9)/2));l*=K;const S=this.ground(F);
        this.s(this.wet(F,S),l,!run,side,cr?.93:sp?.97:run?1:lerp(.95,1.03,sat(v/2.9)),0,F,g);
        if(run&&this.R()<(sp?.7:.35))this.p(HARD.test(S)?'scuffHard':S=='water'?'splashSmall':'scuffSoft',(S=='water'?.5:1)*L.scuff*(sp?1.2:.8)*K,1,.05,F,g);
        if(cr||!F.me&&F.d>12)return;
        this.p(W[0],l*(run?sp?CS:CR:CW),run?1.08:.92,run?.05:.09,F,cg);return}
      case'shift':this.s(this.ground(F),L.shift*K,true,side,1,0,F,g);return;
      case'jump':{const S=this.ground(F);this.p('takeoff',L.jump*K,1,0,F,g);this.s(S,.07*K,false,side,1.08,0,F,g);this.p(W[0],L.jump*CB*1.2*K,1.1,.04,F,cg);return}
      case'land':{const a=sat((x-1.5)/8.5),l=lerp(.075,.3,a*a*.5+a*.5)*K,S=this.ground(F);this.s(S,l*.85,false,side,lerp(1.02,.86,a),0,F,g);
        if(a>.12)this.p(x>12?'landHard':'land',l*(x>12?1.4:.9),lerp(1.12,.92,a),0,F,g);if(a>.3){this.p(HARD.test(S)?'scuffHard':S=='water'?'splash':'scuffSoft',l*.3,1,.04,F,g);this.s(S,l*.4,false,side^1,1.05,.07,F,g)}
        this.p(W[1],Math.max(.012*K,l*CB),1,.03,F,cg);return}
      case'pivot':case'stop':{const S=this.ground(F),l=L.skid*lerp(.5,1.15,sat((v-2)/5))*K;this.p(HARD.test(S)?'skidHard':'skidSoft',l,k=='stop'?.94:1.06,0,F,g);this.s(S,l*.7,false,side,1,.01,F,g);this.p(W[1],l*CB*1.1,1.05,.06,F,cg);return}
      case'dodge':{const S=this.ground(F);this.p('dodge',L.dodge*K,1,0,F,g);this.s(S,.1*K,false,0,1.03,0,F,g);this.p(HARD.test(S)?'skidHard':'skidSoft',.045*K,1.1,.16,F,g);this.p(W[1],L.dodge*CB*1.5*K,1.12,.05,F,cg);return}
      case'hand':this.p(GRAB[x]||'grabRock',L.hand*(x==3?1.25:1)*K,1,0,F,g);if(F.me||F.d<8)this.p(W[0],L.hand*CW*1.6*K,1,.06,F,cg);return;
      case'foot':this.s(x==0?'stone':x==3?this.ground(F):'wood',L.foot*(x==2?.5:1)*K,true,side,1.12,0,F,g);if(x==2)this.p('grabRope',L.foot*.6*K,1.15,0,F,g);return;
      case'stroke':this.p('swim',(x==2?.45:x==1?.55:1)*L.stroke*lerp(.7,1.15,sat(v/3.5))*K,x==1?.72:1,0,F,g);return;
      case'kick':if(x==1)this.p('swim',L.kick*.6*K,.6,0,F,g);else this.p('splashSmall',L.kick*lerp(.7,1.3,sat(v/3))*K,1,0,F,g);return}}
  /** the weapon: 1 the hand settles on the grip, 2 the air, and the hit itself comes from hit() */
  arm(F,k,v,x){const id=F.h.arm?.id||'cutlass',gun=GUNS.test(id),scab=SCAB.test(id),K=F.k,g=3,near=F.me||F.d<9;
    switch(k){
      case'wReach':if(near)this.p('cloth',.012*K,1.15,0,F,2);return;
      case'wDraw':F.dr=1;if(gun){this.p('holster',.06*K,1.08,0,F,g);this.p('cock',.05*K,1,.16,F,g)}else if(!scab)this.p('gripShift',.07*K,v>1.4?.88:1,0,F,g);else this.p('draw',(v>1.4?.13:.11)*K,x>.03?Math.max(.75,Math.min(1.5,.14/x))*(v>1.4?.92:1):1.4,0,F,g);return;
      case'wIn':F.dr=2;if(scab)this.p('sheathe',.085*K,x>.03?Math.max(.65,Math.min(1.7,.23/x)):1.6,0,F,g);return;
      case'wSeat':if(!scab)this.p('holster',.06*K,v>1.4?.88:1,0,F,g);else if(F.dr!=2)this.p('knock',.03*K,1,0,F,2);F.dr=0;return;
      case'wWind':F.wd=true;if(near)this.p(v>1.4?'gripBig':'grip',L.grip*lerp(.8,1.5,sat((v-.45)/1.35))*K,v>1.4?.95:1.05,0,F,2);return;
      case'wSwing':{F.sw=true;const o=this.o,ref=id=='greatsword'?.125:id=='axe'?.115:id=='dagger'?.08:.095;o.vol=(F.me?lerp(.42,.7,sat((v-.45)/1.35)):.55*Math.min(1,K*1.6));o.rate=Math.max(.86,Math.min(1.16,Math.pow(ref/Math.max(.04,x||ref),.35)));o.at=0;o.dist=F.d;o.pan=F.pan;o.grp=undefined;this.au.swing(id,o);return}
      case'wKnock':this.p('knock',.032*sat(x)*K,v>1.4?.88:1.04,0,F,2);return}}
  /** has this figure ever sent the air of its own blows? then the old call in main.js is not needed */
  sees(h){return !!h?._ear?.sw}
  /** the grip before a blow, for figures that send no event for it */
  wind(h,id){const F=h?._ear;if(!F||F.wd||!F.me&&(!this.where(F)||F.d>9))return;const v=weapon(id)?.heft??1;this.p(v>1.4?'gripBig':'grip',L.grip*lerp(.8,1.5,sat((v-.45)/1.35))*F.k,1,0,F,2)}
  /** a blow or a ball meets somebody. id: weapon, h: his figure, w: heavy 0..1, mine, crit, dead, dist */
  hit(id,h,{mine=true,crit=false,dead=false,big=false,dist=0,pan=0,shot=false,wet=false}={}){const F=this.T??={d:0,pan:0};F.d=mine?0:dist;F.pan=pan;const v=mine?1:.5,m=h?armourOf(h):'cloth',bone=h&&/skeleton/.test(h.role||''),heavy=id=='greatsword'||id=='axe'||big,o=this.o;o.rate=1;o.at=0;o.dist=F.d;o.pan=pan;o.grp=undefined;
    const cover=m=='plate'?.55:m=='mail'?.75:1;o.vol=.72*v*cover;if(shot)this.p('fleshBlunt',.34*v*cover,1.12,0,F);else this.au.hit(id,bone?'bone':'flesh',o);
    if(!bone)this.p(m=='plate'?'hitPlate':m=='mail'?'hitMail':m=='hide'?'hitHide':'hitCloth',(m=='plate'?.34:m=='mail'?.26:.15)*v*(shot?.7:1),1,0,F);
    if(wet)this.p('hitWater',.2*v,1,0,F);
    if(mine){if(dead||big&&crit)this.p('subBig',.42,1,0,F);else this.p('subHit',heavy?.26:.14,heavy?.88:1.08,0,F);if(crit)this.p('critHit',.3,1,.004,F)}else if(heavy)this.p('subHit',.1,1,0,F)}
  /** steel stopped: perfect is a parry (ring and shimmer, little weight), else a plain guard (weight, no ring) */
  guard(perfect,f){const F=null;if(perfect){this.p('parry',.5,1,0,F);this.p('shimmer',.17,1,.012,F);this.p('subHit',.1,1.2,0,F)}else{this.p('block',f?.boss?.5:.42,f?.boss?.86:1,0,F);this.p('subHit',f?.boss?.3:.15,1,0,F);this.p('gripBig',.05,1,.03,F,2)}}
  /** I am hit: his weapon on what I wear */
  struck(f){const h=this.env.me(),m=matOf(h),id=f?.h?.arm?.id||'cutlass';this.p('fleshBlunt',m=='plate'?.16:.26,f?.boss?.88:1,0,null);this.p(m=='plate'?'hitPlate':m=='mail'?'hitMail':m=='hide'?'hitHide':'hitCloth',m=='plate'?.34:m=='mail'?.27:.18,1,0,null);this.p('subHit',f?.boss?.3:.16,1,0,null)}
}
