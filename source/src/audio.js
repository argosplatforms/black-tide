// The sound engine. Everything is synthesised: sounds.js holds the catalogue, synth.js the tools, music.js the tunes, foley.js what moving bodies sound like.
/* All drawing happens in a worker from the moment the page loads (snd_work.js, carried as text in snd_code.js), before anybody can press Play. Where workers are not allowed the page draws in slices of a few ms.
   Nothing is ever drawn at the moment it is played: a sound that is not there yet is asked for and played late (within .35 s) or not at all. */
/* API (all safe before start(), all silent on unknown names):
   au.play(name,{vol,rate,dist,pan,at})      one-shot. `at` = seconds from now
   au.step(surface,{vol,rate,dist,pan,who,side,walk})  footstep, left and right in turn unless side says which (0 left, 1 right); walk: the soft one. wood deck, dock, room, sand, wet, stone, grass, dirt, water, metal, roof, rug
   au.duck(db,seconds)                       the sea and the music step back for a moment
   au.hit(kind,surface,opts)                 a blade or fist meeting something. kind: knife rapier sword axe great blunt fist; surface: flesh steel wood stone sand
   au.swing(kind,opts) / au.gun(id,opts)     by weapon id from combat.js
   au.hold(name,level,opts)                  a loop you call every frame with 0..1; 0 stops it. beam, capstan, chain, reel, rope, luff, fire, fuse, charge, soulHum, roulette, slotReel, tavern
   au.loop(name,opts) -> {set(opts),stop(fade)}
   au.setScene({sea01,wind01,storm01,night01,town01,speed01,paused, beach01,jungle01,tavern01,fire01,under01,luff01,rain01,land01,battle01,place})   place: open room hall cave */
/* WHERE EACH NAME BELONGS (call sites in main.js that still borrow another sound)
   shootGun/bang: au.gun(A.id)            melee swing: au.swing(sw.A.id)      strike: au.hit(A.id,'flesh') ; parry 'parry', blocked 'block', armour au.hit(id,'steel'), wall au.hit(id,'wood'|'stone')
   footstep: au.step(...)                 jump 'jump'  land 'land'|'landHard'  roll 'roll'  into water 'dive'  stroke 'swim'  head up 'surface'  sit 'sit'  stand 'stand'  clothes 'cloth'  ladder 'ladder'
   reload: 'cock' 'powder' 'loadBall' 'ramrod' 'cock'   empty 'dryFire'   ball past the ear 'whiz'   ball on stone 'ricochet'   draw 'draw'  away 'sheathe'
   finishers: cut fleshChop+goreTear, stab fleshStab, slash fleshCut, crack bone, bonk conchBonk, kick kick, grab cloth, drop bodyFall, limb leaves goreTear, limb lands gorePiece, drip bloodDrip
   people: hurt hurtF grunt, deaths only through Foley.death: diePirate dieNavy dieHeavy dieF dieBones dieDrowned, shout laugh confused drown drownedMoan cheer groan
   ship guns: 'cannon' (dist picks cannonFar by itself), deck guns 'swivel' 'mortar', shells 'explode', 'grenade' 'smokeBomb' 'fuse'
   chain shot: leaves 'chainShot', hits 'chainHit', mast 'mastCrack' then 'mastFall' (crash at 2.15 s), rope 'ropeSnap', sail 'sailRip', hull 'hitWood' 'hullBreach', ramming 'ram'
   sails: catch the wind 'sailFill', drop 'sail', take in 'sailFurl', flapping hold('luff',k), sheets 'ropePull' 'pulley', wheel 'wheel'
   anchor: hold('capstan',1) while it is worked, hold('chain',1) while it runs, 'anchorDrop' (splash at .58 s), 'anchorSet' on the bottom, 'anchorUp' when home
   harpoon: 'harpoon' 'harpoonHit' hold('reel',1)   crates: 'crateGrab' 'crateDrop' 'crateBreak'   plank 'plank'   repair 'hammer' 'saw'   pump 'pump'   leak 'leak'   dig 'dig'   well 'wellDrop'
   trident: 'tridentStab' 'tridentWave', victim 'confused' then 'puddle'   Eye: hold('beam',1) while firing, small 'voidBolt'   lantern: 'soul' 'soulHit'   conch: 'conchCone' 'conchBonk'   jelly: 'jellyShock' 'jellyZap'   doll: 'doll'   'curse' 'charge' 'heal' 'relicGet'
   things: coin coinOne coins purse chest chestClose doorOpen doorClose gate unlock bottleBreak paper leather steelUp scissors shark kraken tentacle snake
   interface: ui uiHover uiOpen uiClose uiTab uiToggle uiNo uiBuy uiEquip uiType   news: questNew questStep questDone questFail levelup discover islandTaken islandLost alarm raidHorn duelStart
   people online: chatPing whisperPing crewPing partyJoin partyLeave summon   bar: pour gulp mug mugDown cork pipe eat */
import {rng,clamp,lerp,sat} from './snd_math.js';
import {num,CH} from './synth.js';
import {DEF,LOOP,loop} from './sounds.js';
import {BANKS,registerBank,useCatalogue,gotSound,deal,carry,dull} from './soundbank.js';
import {SONGS,part,note,bankLoad,bankReady,voice} from './music.js';
import {weapon} from './weapon_registry.js';
import {draw,IR} from './snd_draw.js';
import CODE from './snd_code.js';
/* today's calls that borrowed another sound at a silly speed: [name, slowest rate, fastest rate, what it should have been, its rate] */
const ALIAS=[['cannonFar',1.7,9,'pistol',1],['cannonFar',1.3,1.7,'blunderbuss',1],['swing',.35,.62,'swingGreat',1],['swing',1.18,9,'swingKnife',1],['splash',.4,.75,'splashBig',1],['splash',1.3,9,'splashSmall',1],['thunder',.3,.62,'curse',1],['cannon',1.2,9,'grenade',1],['cannon',.3,.82,'explode',1],['bell',1.15,9,'bellOne',1],['stepWood',1.5,9,'ladder',1],['stepSand',1.5,9,'rustle',1]];
const SURF={wood:'stepWood',deck:'stepWood',dock:'stepDock',room:'stepRoom',interior:'stepRoom',sand:'stepSand',wet:'stepWet',stone:'stepStone',grass:'stepGrass',dirt:'stepDirt',water:'stepWater',metal:'stepMetal',roof:'stepRoof',rug:'stepRug',rock:'stepRock',wade:'stepWade'};
const KIND=k=>k&&weapon(k)?.audio||k;
const AIR={knife:'swingKnife',rapier:'swingRapier',sword:'swing',axe:'swingAxe',great:'swingGreat',blunt:'swingBlunt',staff:'swingStaff',fist:'cloth',kick:'cloth'};
const HIT={bone:{knife:'bone',rapier:'bone',sword:'bone',axe:'bone',great:'bone',blunt:'bone',staff:'bone',fist:'punch',kick:'kick'},flesh:{knife:'fleshStab',rapier:'fleshStab',sword:'fleshCut',axe:'fleshChop',great:'fleshChop',blunt:'fleshBlunt',staff:'fleshBlunt',fist:'punch',kick:'kick'},steel:{knife:'clashThin',rapier:'clashThin',sword:'clash',axe:'clashHeavy',great:'clashHeavy',blunt:'block',staff:'block',fist:'block',kick:'block'},wood:{knife:'bladeWood',rapier:'bladeWood',sword:'bladeWood',axe:'axeWood',great:'axeWood',blunt:'axeWood',staff:'crateDrop',fist:'crateDrop',kick:'kick'},stone:{blunt:'land',staff:'land',fist:'punch',kick:'land'},sand:{}};
const GUN={flintlock:'pistol',duelling:'duel',blunderbuss:'blunderbuss',rifle:'rifle',volley:'volley',harpoon:'harpoon',mortar:'mortar',swivel:'swivel',cannon:'cannon'};
const LOOPV={beam:.42,capstan:.32,chain:.4,reel:.22,rope:.24,luff:.12,fire:.3,fuse:.2,charge:.3,soulHum:.26,roulette:.26,slotReel:.26,tavern:.3,under:.3},LINK={beam:['beamStart','beamStop'],chain:[null,null]};
const CHIME={levelup:[.38,9],bell:[.35,7],coin:[.55,.5],coins:[.6,.8],quest:[.4,6],discover:[.4,9],ui:[.6,.05],party:[.5,4],chatPing:[.5,2],crewPing:[.5,2],whisperPing:[.6,2]};
const UIB=/^(ui|levelup|quest|chatPing|whisperPing|crewPing|party|discover|win$|lose$|push$)/,BIG=/^(cannon|explode|grenade|thunder|mortar|swivel|ram|hullBreach|mastFall|kraken|tridentWave|volley|blunderbuss)$/;
/* ---- who shares a bus, how many may sound at once, how much their pitch wanders. The quietest of the group gives way when it is full ---- */
const G={feet:0,others:1,cloth:2,fight:3,voice:4,world:5,ui:6},BUS=['foley','foley','foley','combat','voice','world','ui'],LIM=[7,6,5,14,5,14,5];
const DUCK={hookBite:[3,.06],fenderThud:[4,.08],cannon:[6,.1],explode:[6,.1],grenade:[6,.1],mortar:[6,.1],ram:[6,.1],hullBreach:[5,.1],mastFall:[4,.1],kraken:[5,.1],thunder:[4,.1],volley:[6,.09],blunderbuss:[6,.09],rifle:[5,.08],pistol:[4.5,.08],duel:[4,.07],swivel:[5,.09],subBig:[6,.1],critHit:[4,.07],parry:[4.5,.08],block:[3,.06],clashHeavy:[3.5,.07],fleshChop:[3.5,.07],bone:[3,.06],landHard:[4,.08],tridentWave:[5,.1]};
/** seconds before the same sound may start again: two of the same in one frame are only louder, not better */
const GAP={draw:.3,sheathe:.3,land:.09,landHard:.2,dodge:.2,subHit:.04,subBig:.15,critHit:.08,shimmer:.2,parry:.06,block:.05,jump:.2};
const FEET=/^(step|skid|scuff|takeoff|land|dodge|jump$|grab|ladder|roll$|rustle)/,CLO=/^(cloth|hide|mail|plate|knock|grip)/,VOX=/^(hurt|hurtF|die\w*|grunt|shout|laugh|confused|drown|drownedMoan|cheer|groan)$/,
  FIGHT=/^(swing|clash|parry|block|shimmer|flesh|punch|kick|bone|blade|axeWood|hit(Cloth|Hide|Mail|Plate|Water)|sub|crit|pistol|duel|blunder|rifle|volley|gunTail|dryFire|cock|powder|ramrod|loadBall|whiz|ricochet|draw$|sheathe|steelUp|gore|bodyFall|cannon|swivel|mortar|explode|grenade)/;
useCatalogue(DEF,n=>{const ui=UIB.test(n);return{g:ui?G.ui:VOX.test(n)?G.voice:CLO.test(n)?G.cloth:FEET.test(n)?G.feet:FIGHT.test(n)?G.fight:G.world,ui,big:BIG.test(n),still:ui||/[bB]ell|islandTaken|islandLost|relicGet/.test(n),bird:n=='gull'||n=='bird'||n=='parrot',chime:CHIME[n],duck:DUCK[n],...(GAP[n]?{gap:GAP[n]}:{}),echo:/^(cannon|swivel|explode|grenade|volley|blunderbuss)$/.test(n),tail:/^(pistol|duel|blunderbuss|volley|swivel)$/.test(n)}});
export {registerBank};const INFO=BANKS;
/* drawn first, every variant: all that a body and a blade do. Then one of everything else; a sound that has been used gets the rest of its variants */
const STEPS=['stepWood','stepSand','stepStone','stepGrass','stepDirt','stepDock','stepRoom','stepWet','stepWater','stepRug','stepRoof'],
  FIRST=['ui','uiOpen','uiClose',...STEPS.slice(0,4),...STEPS.slice(0,4).map(n=>n+'W'),'cloth','swing','jump','land','fleshCut','clash'],
  SOON=[...STEPS.slice(4),...STEPS.slice(4).map(n=>n+'W'),'clothBig','takeoff','dodge','skidSoft','skidHard','scuffSoft','scuffHard','grip','gripBig','knock','draw','sheathe','swingKnife','swingRapier','swingAxe','swingGreat','swingBlunt','block','parry','shimmer','subHit','subBig','critHit','hitCloth','hitHide','hitMail','hitPlate','fleshStab','fleshChop','fleshBlunt','bone','bodyFall','hurt','pistol','gunTail','cannon','cannonFar','hitWood','splash','splashSmall','hide','hideBig','mail','mailBig','plate','plateBig','grabRock','grabWood','grabRope','landHard','swim','clashThin','clashHeavy','bladeWood','punch','whiz','blunderbuss','rifle','duel','coin','uiTab','uiBuy','uiEquip','uiNo','creak','wheel','sail','sailFill','hurtF','grunt','diePirate','dieNavy','dieHeavy','dieF','weaponDrop','gripShift','holster','pouch','powderPour','ramTap','frizzen','stepRock','stepRockW','stepWade','stepWadeW','timberSettle','ropeSettle','hookBite','ropeCinch','fenderThud'],
  LONG=/^(cannon|cannonFar|creak|sail|sailFill|wheel|splash|rifle|blunderbuss|clashHeavy|die\w+|hitWood|coin|shimmer|timberSettle|ropeSettle|hookBite|ropeCinch|fenderThud)$/; // big ones: their other variants wait for the first use, to spare memory
const NOW=()=>performance.now(),NONE=Object.freeze({});
/** one listener for every source there will ever be */
function ENDED(){const v=this._v,au=this._au;this._v=this._au=null;this.onended=null;this.disconnect();if(v){au._off(v);v.src=null;const P=au.pool[v.g];if(P.length<LIM[v.g]+3)P.push(v);else{v.f.disconnect();v.a.disconnect();v.s.disconnect();v.p.disconnect();au.made--}}}
export class Audio{
  constructor(){this.ctx=null;this.b={};this.jobs=[];this.out=new Map();this.wait=[];this.live=[];this.pool=LIM.map(()=>[]);this.cnt=LIM.map(()=>0);this.made=0;this.drop=0;this.loops={};this.foot={};this.lb={};this._used={};this._asked={};this.dkT=-9;this.dkD=0;this.vol=.8;this.music=true;this.jamOn=false;this.R=rng((Date.now()&0xffffff)|1);this.maxSlice=0;
    this.sc={sea01:.4,wind01:.2,storm01:0,night01:0,town01:0,speed01:0,beach01:0,jungle01:0,tavern01:0,fire01:0,under01:0,luff01:0,rain01:-1,draft01:0,land01:.3,battle01:0,place:'open',paused:false};
    if(globalThis.document&&!globalThis.__noSound)this.prepare()}
  /** start drawing now, long before there is a context: the page has nothing better to do with its second core while it loads */
  prepare(){if(this.prep)return;this.prep=true;this._hire();this._queue()}
  _hire(){try{const u=URL.createObjectURL(new Blob([CODE],{type:'text/javascript'})),w=new Worker(u),end=()=>{if(this.wk!==w)return false;this.wk=null;try{w.terminate()}catch(e){}URL.revokeObjectURL(u);return true},bad=()=>{if(!end())return;this.noWk=true;const back=[...this.out.values()];this.out.clear();this.jobs.unshift(...back);this._wake()};let rest=0;
      w.onmessage=e=>{const d=e.data,j=this.out.get(d.id);if(!j)return;this.out.delete(d.id);if(d.ch)this._got(j,d.ch,d.sr);this._feed();
        clearTimeout(rest);if(!this.jobs.length&&!this.out.size)rest=setTimeout(()=>{if(!this.jobs.length&&!this.out.size)end()},8000)}; // all done: send him home, he holds 40 MB. The next job hires another
      w.onerror=bad;w.onmessageerror=bad;this.wk=w;if(!this.heard)setTimeout(()=>setTimeout(()=>{if(!this.heard)bad()},3000),20000)}catch(e){this.wk=null;this.noWk=true}}
  /** call after a user gesture; safe to call again. An (Offline)AudioContext may be injected for tests */
  start(inject){try{
    if(this.ctx){if(this.ctx.state=='suspended')this.ctx.resume?.()?.catch?.(()=>{});return}
    const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!inject&&!AC)return;
    const c=inject||new AC({latencyHint:'interactive'});this._graph(c);this.ctx=c;this.born=NOW();this.inj=!!inject;if(!inject)c.resume?.()?.catch?.(()=>{});if(!this.prep){this.prep=true;this._queue()}for(const k in IR)this._ir(k,k=='open');this._mix(.01);this._warm();
    if(!inject){this._wake();this.tm=setInterval(()=>{try{this._music();this._life()}catch(e){}},300);
      globalThis.document?.addEventListener('visibilitychange',()=>{const p=document.hidden?c.suspend():c.resume();p?.catch?.(()=>{})})}
  }catch(e){this.ctx=null;this.err=e}}
  /*  foley, combat, voice, world -> sfx, rev, jam -> comp -> make ->|
      amb -> adk, mus -> mdk (both step back on a heavy blow) -> bed ->| water (lowpass) -> limit -> clip -> duck -> out     ui -> out  */
  _graph(c){const g=v=>{const n=c.createGain();n.gain.value=v;return n},cmp=(t,r,k,a,l)=>{const q=c.createDynamicsCompressor();q.threshold.value=t;q.ratio.value=r;q.knee.value=k;q.attack.value=a;q.release.value=l;return q},N=this.n={sfx:g(1),foley:g(1),combat:g(1),voice:g(1),world:g(1),adk:g(1),mdk:g(1),amb:g(1),mus:g(0),jam:g(1.05),ui:g(1),rev:g(1),bed:g(.62),make:g(.62),duck:g(1),out:g(0)};
    N.comp=cmp(-16,3.2,12,.007,.24);N.limit=cmp(-4,16,3,.0015,.12);N.water=c.createBiquadFilter();N.water.type='lowpass';N.water.frequency.value=20000;N.water.Q.value=.4;
    const s=N.clip=c.createWaveShaper(),m=new Float32Array(2049);for(let i=0;i<2049;i++){const x=(i/1024-1),a=Math.abs(x);m[i]=Math.sign(x)*(a<.6?a:.6+.35*Math.tanh((a-.6)/.35))}s.curve=m; // last-resort soft ceiling below .95
    for(const k of['foley','combat','voice','world'])N[k].connect(N.sfx);N.sfx.connect(N.comp);N.jam.connect(N.comp);N.comp.connect(N.make);N.make.connect(N.water);N.amb.connect(N.adk);N.adk.connect(N.bed);N.mus.connect(N.mdk);N.mdk.connect(N.bed);N.bed.connect(N.water);N.water.connect(N.limit);N.limit.connect(s);s.connect(N.duck);N.duck.connect(N.out);N.ui.connect(N.out);N.out.connect(c.destination);
    N.cv={};const dry=c.createBiquadFilter();dry.type='highpass';dry.frequency.value=190;N.rev.connect(dry);for(const k in IR){const cv=c.createConvolver(),i=g(k=='open'?1:0);cv.normalize=false;dry.connect(i);i.connect(cv);cv.connect(N.comp);N.cv[k]={i,cv}}
    const ms=g(.4);N.mus.connect(ms);const mr=g(1);ms.connect(mr);mr.connect(N.rev);this.amb={}}
  _queue(){for(const n of FIRST)for(let v=0;v<DEF[n][0];v++)this._ask(n,v);
    for(const n of ['sea','lap','wind'])this._askLoop(n);for(const n of SOON)this._ask(n,0);bankLoad(this,['gtr','fid','reed','flu']);
    for(const n of ['wash','gale'])this._askLoop(n);for(const n of SOON)if(!LONG.test(n))for(let v=1;v<DEF[n][0];v++)this._ask(n,v);for(const n in DEF)this._ask(n,0);this._wake()}
  /** ask for one drawing; front: somebody is waiting for it. A job is {id,kind,n,v,sr,then} */
  _put(id,kind,n,v,front,sr=0){const J=this.jobs;if(this._asked[id]){if(front){const i=J.findIndex(j=>j.id==id);if(i>0)J.unshift(J.splice(i,1)[0])}return}this._asked[id]=1;const j={id,kind,n,v,sr};front?J.unshift(j):J.push(j);this._wake()}
  _ask(n,v,front){this._put(n+'#'+v,'s',n,v,front)}
  _askLoop(n,front){this._put('~'+n,'l',n,0,front)}
  _askNote(k,m){this._put('m'+k+m,'m',k,m)}
  _ir(k,front){this._put('ir'+k,'r',k,0,front,this.ctx.sampleRate)}
  _got(j,ch,sr){this.heard=1;const b=this._buf(ch,sr);if(j.kind=='s'){(this.b[j.n]??=[])[j.v]=b;gotSound(j.n,j.v,b);this._ready(j.n)}else if(j.kind=='l'){this.lb[j.n]=b;this._loopReady(j.n)}else if(j.kind=='m')this.bank[j.n+j.v]=b;else if(this.n?.cv[j.n])this.n.cv[j.n].cv.buffer=b}
  /** two jobs at a time are with the worker, so that something urgent never waits long */
  _feed(){while(this.wk&&this.jobs.length&&this.out.size<2){const j=this.jobs.shift();this.out.set(j.id,j);this.wk.postMessage({id:j.id,kind:j.kind,n:j.n,v:j.v,sr:j.sr})}}
  _buf(ch,sr){const b=this.ctx?this.ctx.createBuffer(ch.length,ch[0].length,sr):new AudioBuffer({numberOfChannels:ch.length,length:ch[0].length,sampleRate:sr});ch.forEach((c,i)=>b.copyToChannel?b.copyToChannel(c,i):b.getChannelData(i).set(c));return b}
  /** no worker: draw for a few ms, then give the frame back */
  _work(ms){const t0=NOW();while(this.jobs.length){const j=this.jobs[0];j.it??=draw(j.kind,j.n,j.v,j.sr);const a=NOW();let r;try{r=j.it.next()}catch(e){r={done:true};this.err=e}
      const z=NOW();if(z-a>this.maxSlice)this.maxSlice=z-a;if(r.done){this.jobs.splice(this.jobs.indexOf(j),1);j.it=null;if(r.value)this._got(j,r.value[0],r.value[1])}if(z-t0>=ms)break}return this.jobs.length}
  _wake(){if(!this.wk&&!this.noWk&&this.prep&&this.jobs.length&&!this.inj&&globalThis.Worker&&globalThis.document&&!globalThis.__noSound)this._hire();if(this.wk){this._feed();return}if(this.inj||this.pumping||!this.jobs.length||!this.prep||!globalThis.document)return;this.pumping=true;setTimeout(()=>this._pump(),0)}
  _pump(){if(this.wk){this.pumping=false;this._feed();return}const hot=!this.ctx||this.wait.length||this.jobs.length>240;if(this._work(hot?3.5:1.8)&&this.ctx?.state!='closed')setTimeout(()=>this._pump(),hot?5:14);else this.pumping=false}
  _loopReady(n){if(!this.ctx)return;this._mix(.8,true);const L=this.loops;for(const q in L)if(L[q].n==n&&!L[q].src)L[q].go()}
  _ready(k){const w=this.wait;for(let i=w.length-1;i>=0;i--)if(w[i].k==k){const q=w.splice(i,1)[0];if(this.ctx.currentTime-q.t<.35)this.play(q.n,q.o)}}
  setScene(s){if(!s)return;const o=this.sc;let ch=false;for(const k in o)if(s[k]!==undefined){const a=o[k],v=k=='paused'?!!s[k]:k=='place'?(IR[s[k]]?s[k]:'open'):sat(num(+s[k],a));if(typeof v=='number'?Math.abs(v-a)>.008||v!=a&&(v==0||v==1):v!=a){o[k]=v;ch=true}}if(ch)try{this._mix('paused' in s?.12:.7)}catch(e){}}
  setVolume(v){this.vol=sat(num(+v,this.vol));try{this._mix(.05)}catch(e){}}
  setVoices(v){this.vox=sat(num(+v,1))}
  setMusicVolume(v){this.mv=sat(num(+v,1));try{this._mix(.2)}catch(e){}}
  setMusic(b){this.music=!!b;if(!b)this.tune=null;try{this._mix(.5)}catch(e){}}
  _mix(k,ambOnly){const c=this.ctx;if(!c)return;const s=this.sc,t=c.currentTime,to=(p,v)=>p.setTargetAtTime(v,t,k),A=this.amb,calm=1-s.storm01*.6,rain=s.rain01<0?s.storm01:s.rain01,ins=s.place=='open'?1:s.place=='cave'?.3:.38,dry=1-s.under01;
    const L={sea:(.035+.085*s.sea01+.08*s.storm01*s.sea01)*ins,lap:.065*s.sea01*(1-s.storm01)*(1-.6*s.speed01)*ins,surf:.2*s.beach01*ins*(1+.5*s.storm01)*(1-Math.min(1,s.town01*1.6))/* the swash of a beach in the middle of a town sounded like somebody breathing out, again and again */,wash:.14*s.speed01**1.4*ins,wind:(.015+.19*s.wind01)*(1-.35*s.speed01)*ins*(1-.9*Math.min(1,s.town01*1.6))+.05*s.speed01*s.wind01,gale:.46*s.storm01**1.6*ins,rain:.32*rain**1.3*(ins<1?.45:1),draft:.42*s.draft01,rig:.11*s.wind01*s.speed01*ins+.06*s.storm01**2*s.sea01*ins,luff:.3*s.luff01,
      town:0,/* eight seconds of voices, round and round: gone. The town speaks through the people and trades in it, see _life() */tavern:.27*s.tavern01,night:.075*s.night01*Math.max(s.town01,s.jungle01*.8)*calm*ins,jungle:.18*s.jungle01*calm*(1-.35*s.night01)*ins,fire:.2*s.fire01,under:.4*s.under01};
    for(const n in L){const v=L[n]*(n=='under'?1:dry);if(!A[n]){if(v<.002)continue;if(!this.lb[n]){this._askLoop(n);continue}const q=c.createBufferSource(),g=c.createGain();q.buffer=this.lb[n];q.loop=true;g.gain.value=0;q.connect(g);g.connect(n=='under'?this.n.out:this.n.amb);q.start(0,q.buffer.duration*this.R());A[n]=g}to(A[n].gain,v)}
    if(ambOnly)return;to(this.n.mus.gain,this.music&&!this.jamOn?.43*(this.mv??.7)*(1-.65*s.storm01):0);to(this.n.duck.gain,s.paused?.1:1);to(this.n.out.gain,this.vol**1.4);to(this.n.water.frequency,20000*(520/20000)**Math.min(1,s.under01));
    const pl=s.place=='open'&&s.tavern01>.4?'room':s.place;if(pl!=this._pl){this._pl=pl;for(const q in this.n.cv)this.n.cv[q].i.gain.setTargetAtTime(q==pl?1:0,t,.15)}}
  /* chimes that sit on top of every little message: quieter, and never twice in a row. [loudness, seconds before it may ring again] */
  /** opts: vol 0..1, rate, dist metres (fades and dulls), pan -1..1, at seconds from now */
  play(name,opts){try{const o=opts||NONE;if(o.rate)for(let i=0;i<ALIAS.length;i++){const a=ALIAS[i];if(a[0]==name&&o.rate>=a[1]&&o.rate<a[2])return this._play(a[3],o,a[4])}this._play(name,o,o.rate)}catch(e){this.err=e}}
  step(surface,o=NONE){const n=SURF[surface]||'stepWood',w=o.who||'me',f=o.side!=null?o.side&1:this.foot[w]=((this.foot[w]|0)+1)&1;try{this._play(o.walk?n+'W':n,o,o.rate,f)}catch(e){this.err=e}}
  swing(kind,o){this.play(AIR[KIND(kind)]||'swing',o)}
  gun(id,o){this.play(GUN[id]||'pistol',o)}
  hit(kind,surface,o){const k=KIND(kind),s=HIT[surface]?surface:'flesh';this.play(HIT[s][k]||(s=='sand'?'bladeSand':s=='stone'?'bladeStone':'fleshCut'),o)}
  /** the next variant out of the bank's shuffled bag, see soundbank.js */
  _pick(q,ft){return deal(q,ft,this.R)}
  _play(n,o,rate,foot){const c=this.ctx,q=INFO[n];if(!c||c.state=='closed'||!q||globalThis.document?.hidden||c.state=='suspended'&&!this.inj&&NOW()-this.born>1500)return;const s=this.sc,t0=c.currentTime,l=q.l*q.gain;
    let vol=num(o.vol,1);if(q.g==G.voice&&this.vox!=null)vol*=this.vox*1.25;if(q.bird&&(s.night01>.55||s.storm01>.75))return;
    const g=o.grp??q.g;if(t0>=q.last&&t0-q.last<q.gap&&!(o.at>0))return;
    if(q.chime){if(t0>=q.ch&&t0-q.ch<q.chime[1])return;q.ch=t0;vol*=q.chime[0]}
    const dist=clamp(num(o.dist,0),0,5000);if(q.far&&dist>q.far[0]&&this.b[q.far[1]])return this._play(q.far[1],o,rate);if(q.limit&&q.on>=q.limit)return;
    const w=dist?carry(q,dist):1;if(!w)return;/* everything carries only so far: a fight over the horizon is somebody else's */
    const big=q.big;vol=(q.chime?Math.min(vol,1.5*q.chime[0]):clamp(vol,0,1.5))*w*q.gain;if(vol*q.l<.0012)return;
    const b=this._pick(q,foot??2);if(!b){const k=q.its[0][0];if(this.wait.length<24)this.wait.push({n,k,o:{...o},t:t0});this._ask(k,0,true);return}
    if(!this._used[n]){this._used[n]=1;for(const[k,v]of q.its)this._ask(k,v)}
    q.last=t0;const at=Math.max(0,num(o.at,0))+(big?Math.min(1.6,dist/343):0),pan=clamp(num(o.pan,0),-1,1),lp=dist?dull(q,dist):0,R=this.R;
    const v=this._fire(b,g,vol*(q.still?1:1-q.vary+R()*2*q.vary),vol*q.l,clamp(num(rate,1)*q.rate,.25,4)*(q.still?1:1+(R()*2-1)*q.pitch),lp,pan,(q.send??q.rev)*(1+Math.min(1.5,dist/120)),t0+at,big,q.still,q);if(!v)return;
    v.who=o.who||null;if(o.to!=null&&v.p.pan){/* it passes by */v.pd=true;v.p.pan.setValueAtTime(pan*.85,t0+at);v.p.pan.linearRampToValueAtTime(clamp(num(o.to,0),-1,1)*.85,t0+at+v.len)}
    if(q.duck&&!o.dry&&vol>.25&&dist<30)this.duck(q.duck[0]*Math.min(1,.5+vol*.6),q.duck[1]);
    if(o.dry||s.under01||vol<.05)return;
    if(q.tail&&dist<90){const T=this._pick(BANKS.gunTail,2),k=s.place=='open'?.35+.65*s.land01:.8;if(T)this._fire(T,G.fight,vol*k*(big?1.3:1),vol*k*.2,(big?.78:1)*(1+(this.R()-.5)*.14),lp||6500,pan*.4,.12,t0+at+.05,false,false)}
    if(q.echo&&vol>.25&&s.land01>.05&&this.b.cannonFar?.[0]&&!(this._echo>t0)){this._echo=t0+.12;this._fire(this.b.cannonFar[0],G.fight,.10*s.land01*vol,.03*vol,.92+this.R()*.1,620,-pan||((this.R()<.5?-1:1)*.6),0,t0+at+.34+this.R()*.35,false,true)}}
  /** a strip: filter, level, place, send. Made once, wired once, used for the rest of the game; only the source itself is new each time, that is how the browser wants it */
  _strip(g){const c=this.ctx,f=c.createBiquadFilter(),a=c.createGain(),s=c.createGain(),p=c.createStereoPanner?.()||c.createGain();f.Q.value=.3;f.connect(a);a.connect(p);p.connect(this.n[BUS[g]]);a.connect(s);s.gain.value=0;s.connect(this.n.rev);this.made++;return{g,f,a,s,p,src:null,big:false,w:0,t0:0,len:1,on:false,dirty:false}}
  _warm(){for(let g=0;g<LIM.length;g++)while(this.pool[g].length<LIM[g])this.pool[g].push(this._strip(g))}
  _fire(b,g,vol,w,rate,lp,pan,send,at,big,still,q){const c=this.ctx,t=c.currentTime;
    if(this.cnt[g]>=LIM[g]){let V=null,m=1e9;for(let i=0;i<this.live.length;i++){const v=this.live[i];if(v.g!=g)continue;const k=v.w*Math.max(.04,1-(t-v.t0)/v.len)*(v.big?3:1);if(k<m){m=k;V=v}}if(!V||m>w*(big?3:1)){this.drop++;return false}this._kill(V)}
    const v=this.pool[g].pop()||this._strip(g),src=c.createBufferSource(),F=v.f;src.buffer=b;src.playbackRate.value=rate;
    if(lp){F.type='lowpass';F.frequency.value=lp}else if(still||big){F.type='lowpass';F.frequency.value=20000}else{F.type='highshelf';const k=(this.R()*2-1)*(q?q.filter:.1);F.frequency.value=2600*(1-k);F.gain.value=k*18} // no two alike
    if(v.dirty){v.a.gain.cancelScheduledValues(0);v.a.gain.setValueAtTime(vol,t);v.dirty=false}else v.a.gain.value=vol;if(v.p.pan){if(v.pd){v.p.pan.cancelScheduledValues(0);v.pd=false}v.p.pan.value=pan*.85}v.q=q||null;if(q)q.on++;v.s.gain.value=send;
    v.src=src;v.big=big;v.w=w;v.t0=at;v.len=b.duration/rate;v.on=true;this.cnt[g]++;this.live.push(v);src._v=v;src._au=this;src.onended=ENDED;src.connect(F);src.start(at);return v}
  _off(v){if(!v.on)return;v.on=false;this.cnt[v.g]--;if(v.q){v.q.on--;v.q=null}v.who=null;const L=this.live,i=L.indexOf(v);if(i>=0){L[i]=L[L.length-1];L.pop()}}
  /** a hole for the heavy blow: the sea goes down by db and is back within a quarter of a second, the music goes half as far. Slopes, no steps */
  duck(db=4,hold=.08){const c=this.ctx;if(!c)return;const t=c.currentTime;if(t<this.dkT&&db<=this.dkD+.1)return;this.dkT=t+hold;this.dkD=db;for(let i=0;i<2;i++){const q=i?this.n.mdk.gain:this.n.adk.gain;q.cancelScheduledValues(t);q.setTargetAtTime(Math.pow(10,-(i?db*.5:db)/20),t,.012);q.setTargetAtTime(1,t+hold*.8,.055)}}
  _kill(v){this._off(v);const t=this.ctx.currentTime;v.dirty=true;v.a.gain.cancelScheduledValues(t);v.a.gain.setTargetAtTime(0,t,.012);try{v.src.stop(t+.07)}catch(e){}}
  /** whoever this is, he says no more: his voice stops within a few hundredths of a second */
  hush(who,g=G.voice){if(who)for(let i=this.live.length-1;i>=0;i--){const v=this.live[i];if(v&&v.who===who&&v.g==g)this._kill(v)}}
  /** a loop that you own. {set({vol,rate,dist,pan}),stop(fade)} ; beam plays its own start and stop */
  loop(name,o={}){const au=this,key=o.key||name,c=this.ctx;if(!c||!LOOP[name])return{set(){},stop(){}};if(this.loops[key])return this.loops[key].set(o),this.loops[key];const L={n:name,o:{vol:1,rate:1,fade:name=='beam'?.2:.06,...o},src:null,
      go(){const s=L.src=c.createBufferSource(),g=L.g=c.createGain(),f=L.f=c.createBiquadFilter(),p=L.p=c.createStereoPanner?.();s.buffer=au.lb[name];s.loop=true;g.gain.value=0;f.type='lowpass';f.frequency.value=17000;s.connect(f);f.connect(g);g.connect(p||au.n.sfx);p?.connect(au.n.sfx);s.start(0,s.buffer.duration*au.R());L.set({})},
      set(q){Object.assign(L.o,q);if(!L.src)return;const t=c.currentTime,d=Math.max(0,num(L.o.dist,0));L.g.gain.setTargetAtTime((LOOPV[name]??.3)*5*sat(num(L.o.vol,1))/(1+Math.pow(d/30,1.4)),t,L.o.fade);L.src.playbackRate.setTargetAtTime(clamp(num(L.o.rate,1),.3,3),t,.08);L.f.frequency.setTargetAtTime(clamp(17000*Math.exp(-d/70),400,17000),t,.1);L.p?.pan.setTargetAtTime(clamp(num(L.o.pan,0),-1,1)*.85,t,.08)},
      stop(fade=.09){if(au.loops[key]!==L)return;delete au.loops[key];const k=LINK[name]?.[1];if(k)au.play(k,{vol:L.o.vol,dist:L.o.dist,pan:L.o.pan});if(L.src){const t=c.currentTime,q=[L.src,L.f,L.g,L.p];L.g.gain.cancelScheduledValues(t);L.g.gain.setTargetAtTime(0,t,fade);L.src.stop(t+fade*7);L.src.onended=()=>{for(const n of q)n?.disconnect()}}}};
    this.loops[key]=L;const k=LINK[name]?.[0];if(k)this.play(k,{vol:L.o.vol,dist:L.o.dist,pan:L.o.pan});if(this.lb[name])L.go();else this._askLoop(name,true);return L}
  /** per-frame form: level 0 stops, anything above starts or adjusts. opts.key tells two of the same apart */
  hold(name,level,o={}){try{const key=o.key||name,L=this.loops[key];if(!(level>.01)){if(L)L.stop(o.fade);return}if(L){if(Math.abs((L.o.vol||0)-level)>.02||o.rate!=null||o.dist!=null)L.set({...o,vol:level})}else this.loop(name,{...o,vol:level})}catch(e){this.err=e}}
  stopLoops(){for(const k in this.loops)this.loops[k].stop()}
  /** small sounds of a living place, a few a minute */
  _life(){const s=this.sc,R=this.R,c=this.ctx;if(!c||c.state!='running'||s.paused||s.under01>.3)return;const p=(n,v,d)=>this.play(n,{vol:v,dist:d,pan:R()*1.8-.9,rate:.92+R()*.16});
    if(s.jungle01>.2){if(R()<.05*s.jungle01&&s.night01<.5)p(R()<.8?'bird':R()<.6?'parrot':'monkey',.7,14+R()*40);if(R()<.03*s.jungle01&&s.night01>.4)p('frog',.8,10+R()*25)}
    if(s.tavern01>.3&&R()<.07)p(['mug','mugDown','laugh','sit','coinOne','mug','groan','cheer'][R()*(R()<.12?8:6)|0],.5,8+R()*10);
    if(s.town01>.35&&s.storm01<.6){if(R()<.030)p(s.night01>.5?'laugh':['hammer','crateDrop','doorClose','hammer','saw','laugh','coins'][R()*7|0],.55,28+R()*45)}
    if(s.fire01>.4&&R()<.03)p('fuse',.4,5)}
  /** background music: a tune or half of one, thinly scored, then a long breath of plain sea */
  _music(ahead=1.8){const c=this.ctx,s=this.sc;if(!c||!this.music||this.jamOn||s.paused||(c.state!='running'&&!this.inj)){this.tune=null;return}if(!bankReady(this,['gtr','fid','reed','flu']))return;const R=this.R;
    let S=this.tune;if(!S){const slow=s.night01>.5||s.storm01>.4,L=SONGS.map((q,i)=>i).filter(i=>i!=this._lastTune&&(slow?SONGS[i].slow:true)),i=L.length?L[R()*L.length|0]:2,leads=['fiddle','flute','squeezebox'];this._lastTune=i;const a=R()*3|0,half=part(i,'guitar').len/4,short=R()<.45;S=this.tune={i,t:(this._rest||c.currentTime+2.5),e:SONGS[i].e*(SONGS[i].slow?1.02:1.1),pos:{},end:half*(short?2:4),half,a:leads[a],b:leads[(a+1+(R()*2|0))%3]};if(S.t<c.currentTime)S.t=c.currentTime+1}
    const to=(c.currentTime+ahead-S.t)/S.e;for(const inst of ['guitar',S.a,S.b]){const P=part(S.i,inst);let k=S.pos[inst]|0;while(k<P.ev.length&&P.ev[k].t<Math.min(to,S.end)){const q=P.ev[k++],h=q.t/S.half|0,mine=inst=='guitar'||(h%2==0?inst==S.a:inst==S.b)||(h==3&&inst!='squeezebox');if(!mine)continue;const g=this._mg??=(()=>{const l=c.createGain();l.gain.value=.9;l.connect(this.n.mus);return l})();note(this,q.k,q.m,S.t+q.t*S.e+R()*.008,q.d*S.e,q.v*(inst=='guitar'?.62:inst=='squeezebox'?.75:.6)*(.92+R()*.16),g)}S.pos[inst]=k}
    if(to>S.end+2){this._rest=S.t+S.end*S.e+18+R()*26;this.tune=null}}
}
export const NAMES=Object.keys(DEF),LOOPS=Object.keys(LOOP);
export const _test={BANKS,DEF,LOOP,loop,voice,INFO,G,LIM,SURF};
