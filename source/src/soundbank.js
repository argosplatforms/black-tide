// SoundBankRegistry: how every sound is dealt out. What a sound IS stands in sounds.js / snd_more.js (one S(...) line, drawn by the worker); how it is PLAYED stands here, one entry each.
/* registerBank({
     id        the name au.play(id) knows
     src       [names]  drawn sounds it deals from; left out: the sound of the same name. A bank can so be made of sounds that exist already, without drawing anything
     rate      1        plays slower or faster than drawn
     gain      1        on top of the loudness it was drawn at
     pitch     .05      no two alike: +- this much on speed and pitch
     filter    .1       +- this much on the brightness (moves the corner and the tilt of the filter)
     vary      .1       +- this much on the loudness
     dist      {ref,pow,max,lowpass:[near,far,from]}   half as loud at ref metres, pow 2 = inverse square, nothing at all from max on; the top goes from near Hz to far Hz between `from` m and .82 max
     far       [metres,id]  beyond that another bank speaks for it
     bus       feet others cloth fight voice world ui   (how many may sound at once is one number per bus, LIM in audio.js)
     limit     0        how many of this bank may sound at once (0: no limit of its own)
     gap       seconds before it may start again
     send      share for the room around you (echo); left out: as drawn
     still     true: always exactly the same, for signals
   })  A second call for the same id only changes what it names. Safe at any time, also after the game has started.
   The shuffle bag: every variant once before any comes back, and never the same twice in a row. Feet have a bag for the left and one for the right. */
import {clamp} from './snd_math.js';
export const BANKS={},USES={};
export const BUSES=['feet','others','cloth','fight','voice','world','ui'];
const PITCH=[.12,.12,.09,.06,.05,.045,0],GAPB=[.03,.035,.05,.012,.03,.012,0];
let DEFS={};
/** the catalogue, and with it one plain bank for each sound. more(name): what the engine knows about it already */
export function useCatalogue(DEF,more){DEFS=DEF;for(const id in DEF)registerBank({id,...more(id)});for(const b of SET)registerBank(b)}
export function registerBank(b){const id=b.id;let q=BANKS[id];const g=b.bus!=null?BUSES.indexOf(b.bus):b.g??q?.g??5;if(g<0)throw new Error('bank '+id+': no bus '+b.bus);
  if(!q)q=BANKS[id]={id,n:id,g,rate:1,gain:1,pitch:PITCH[g],filter:g<4?.12:.08,vary:g<2?.17:.1,dist:null,far:null,limit:0,gap:GAPB[g],send:null,still:false,big:false,ui:g==6,last:-9,ch:-99,on:0,bags:[null,null,null],its:null,b:[]};
  if(b.bus!=null&&b.pitch==null&&g!=q.g)q.pitch=PITCH[g];Object.assign(q,b);q.g=g;delete q.bus;
  if(!q.its||b.src){const L=[];for(const n of b.src||q.src||[id]){if(!DEFS[n])throw new Error('bank '+id+': nothing is drawn under the name '+n);for(let v=0;v<DEFS[n][0];v++)L.push([n,v])}q.its=L;q.variants=L.length;q.l=DEFS[L[0][0]][2];q.rev=DEFS[L[0][0]][3];q.b=L.map(([n,v])=>BANKS[n]&&n!=id?BANKS[n].b[v]:q.b[v]);q.bags[0]=q.bags[1]=q.bags[2]=null;L.forEach(([n,v],i)=>{const U=USES[n+'#'+v]??=[];if(!U.some(u=>u[0]==q&&u[1]==i))U.push([q,i])})}
  return q}
/** a drawing has arrived: into every bank that deals from it */
export function gotSound(n,v,buf){const U=USES[n+'#'+v];if(U)for(const[q,i]of U)if(q.its[i]&&q.its[i][0]==n&&q.its[i][1]==v)q.b[i]=buf}
/** the next card. ft: 0 left (even), 1 right (odd), 2 any. Returns the buffer, or null while nothing of it is drawn */
export function deal(q,ft,R){let B=q.bags[ft];if(!B){const o=[];for(let i=0;i<q.its.length;i++)if(ft==2||(i&1)==ft)o.push(i);B=q.bags[ft]={o,p:99,last:-1}}const L=B.o,m=L.length,all=q.b;
  for(let k=0;k<m*2+1;k++){if(B.p>=m){for(let i=m-1;i>0;i--){const j=R()*(i+1)|0,x=L[i];L[i]=L[j];L[j]=x}if(m>1&&L[0]==B.last){const j=1+(R()*(m-1)|0);L[0]=L[j];L[j]=B.last}B.p=0}const v=L[B.p++];if(all[v]&&(v!=B.last||k>=m)){B.last=v;return all[v]}}
  for(let i=0;i<all.length;i++)if(all[i])return all[i];return null}
/** loudness left at d metres, 0 = not to be heard at all */
export function carry(q,d){const D=q.dist;if(!D)return q.big?(d<400?1/(1+Math.pow(d/80,1.15)):0):d<260?1/(1+Math.pow(d/42,1.35)):0;if(d>=D.max)return 0;const e=(d/D.max-.82)/.18;return(1/(1+Math.pow(d/D.ref,D.pow??2)))*(e>0?1-e*e*(3-2*e):1)}
/** where the top is cut off at d metres; 0 = nothing cut */
export function dull(q,d){const L=q.dist&&q.dist.lowpass;if(!L)return d>8?clamp(17000*Math.exp(-d/(q.big?70:85)),q.big?300:420,17000):0;const a=L[2]||0;return d<=a?0:L[0]*Math.pow(L[1]/L[0],Math.min(1,(d-a)/(q.dist.max*.82-a)))}

/* ---- the table. Only what differs from plain ---- */
const GUN={ref:45,max:220,lowpass:[9000,330,22]},HULL={ref:38,max:220,lowpass:[8000,360,22]},ARM={ref:24,pow:2.1,max:150,lowpass:[13000,900,8]},NEAR={ref:9,max:60},VOICE={ref:14,pow:1.6,max:70};
const all=(ids,o)=>ids.split(' ').map(id=>({id,...o}));
export const SET=[
  // ship guns and what they hit: full force to 60 m, thunder behind the horizon to 180, nothing from 220 on
  {id:'cannon',dist:GUN,far:[75,'cannonFar'],pitch:.07},{id:'cannonFar',dist:{...GUN,lowpass:[2600,300,40]},pitch:.09},...all('swivel mortar explode',{dist:GUN,pitch:.07}),
  ...all('hitWood hullBreach ram mastCrack mastFall chainHit chainShot',{dist:HULL,pitch:.08}),...all('pistol duel blunderbuss volley rifle',{dist:ARM,pitch:.05}),
  // blades
  ...all('swing swingKnife swingRapier swingAxe swingGreat swingBlunt swingStaff',{pitch:.12,filter:.14,dist:{ref:7,max:45}}),
  ...all('fleshCut fleshStab fleshChop fleshBlunt bone punch kick hitCloth hitHide hitMail hitPlate bladeWood bladeStone bladeSand axeWood subHit clash clashThin clashHeavy',{pitch:.1,filter:.12,dist:{ref:16,pow:1.6,max:90}}),
  // hands
  {id:'draw',gap:.3,pitch:.08},{id:'sheathe',gap:.3,pitch:.08},{id:'gripShift',bus:'fight',gap:.25,pitch:.1},{id:'holster',bus:'fight',gap:.25,pitch:.1},{id:'pouch',bus:'cloth',pitch:.1},...all('powderPour ramTap frizzen',{bus:'fight',pitch:.07,dist:NEAR}),
  {id:'weaponDrop',bus:'fight',pitch:.1,limit:3,gap:.08,dist:{ref:12,max:70}},{id:'weaponSoft',bus:'fight',pitch:.1,limit:3,gap:.08,dist:{ref:12,max:70}},{id:'bodyFall',bus:'fight',pitch:.1,limit:4,gap:.05,dist:{ref:14,max:80}},
  // the last word. Only Foley.death plays these
  ...all('diePirate dieNavy dieHeavy dieF',{bus:'voice',pitch:.08,filter:.1,limit:2,gap:.09,dist:VOICE}),{id:'dieBones',bus:'voice',pitch:.1,limit:2,gap:.09,dist:VOICE},{id:'dieDrowned',src:['drownedMoan'],rate:1.3,gain:1,bus:'voice',pitch:.08,limit:2,gap:.09,dist:VOICE},
  // caves, forts, ships
  {id:'bats',bus:'world',send:.6,pitch:.12,limit:1,gap:4,dist:{ref:16,max:90}},{id:'drip',bus:'world',pitch:.1,limit:3,gap:.3,dist:{ref:14,max:80}},{id:'rockSettle',bus:'world',pitch:.14,limit:1,gap:3},{id:'timberSettle',bus:'world',pitch:.14,limit:1,gap:3},{id:'ropeSettle',bus:'world',pitch:.14,limit:1,gap:3},
  {id:'creak',limit:1,gap:2.5,pitch:.12},{id:'ropePull',limit:1,gap:.95},{id:'hookBite',bus:'fight',gap:1.6,limit:1},{id:'ropeCinch',bus:'world',gap:2,limit:1},{id:'fenderThud',bus:'world',gap:2,limit:1},{id:'thunderFar',bus:'world',gap:12,limit:1,pitch:.1},
  {id:'stepRock',send:.34},{id:'stepRockW',send:.3}];
