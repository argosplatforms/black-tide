// The world goes on by itself. Everything here is worked out from the shared clock (Net.clock(): seconds since 1970, the same for everybody) and one seed:
// where the trading ships are, what things cost, who won which skirmish, what people talk about, who is at work and who is in the tavern.
// Nothing is stored or sent, so an hour away, a week away or another player give the same world. S.lastAt is only used to pick news you have not heard. No window, no message.
import { clamp, lerp, smooth } from './util.js';
const SEED=7741;let now=()=>Date.now()/1000,DAY=5400,last=0,W=null;const PI2=Math.PI*2;
/** ctx: {now, dayMin, lastAt, world} */
export function init(c){now=c.now||now;DAY=(c.dayMin||90)*60;last=c.lastAt||0;W=c.world;return WC}
/* ---- dice that fall the same for everybody ---- */
export function hash(...a){let h=SEED^0x9e3779b9;for(const q of a){const s=String(q);for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);h^=h>>>13;h=Math.imul(h,0x5bd1e995)}h^=h>>>15;h=Math.imul(h,0x2c1b3c6d);h^=h>>>12;return(h>>>0)/4294967296}
/** a row of dice for one matter in one stretch of time */
export function dice(...a){let n=0;return()=>hash(...a,n++)}
export const day=(t=now())=>Math.floor(t/DAY),slot=(part=1,t=now())=>Math.floor(t/(DAY*part));
/* ---- trade routes: every merchant has her own round of the three big ports ---- */
/* lanes stay clear of the harbours, the small islands are left to the pilot of the ship */
const PORTS=[['Port Haven',0,0,120],['Saint Orlane',760,-330,165],['The Tangle',-760,380,140]],CARGO_={'Port Haven':['rum','timber','tobacco'],'Saint Orlane':['silk','coffee','spice'],'The Tangle':['sugar','spice','gems']};
const LEG=.34,LAY=.10;/* days at sea from port to port, days in port */
/** where the merchant called n is on her round. u 0..1 along the leg, port = lying there */
export function leg(n,t=now()){const L=LEG+LAY,q=t/DAY/L+hash('round',n)*30,k=Math.floor(q),f=(q-k)*L,dir=hash('way',n)<.5?1:2,a=(((k*dir)%3)+3)%3,b=(a+dir)%3;return{from:PORTS[a][0],to:PORTS[b][0],u:clamp((f-LAY)/LEG,0,1),port:f<LAY,good:CARGO_[PORTS[a][0]][Math.floor(hash('hold',n,k)*3)],k,A:PORTS[a],B:PORTS[b]}}
const lane=(q,u,o)=>{const{A,B}=q,dx=B[1]-A[1],dz=B[2]-A[2],d=Math.hypot(dx,dz),r0=(A[3]+190)/d,r1=1-(B[3]+190)/d,k=lerp(r0,Math.max(r0,r1),u),h_=hash('lane',q.k,A[0])-.5,s=(A[1]&&B[1]?(h_<0?-330:330):h_*170)*Math.sin(Math.PI*clamp(k,0,1));/* the long way round Port Haven, not through it */o.x=A[1]+dx*k-dz/d*s;o.z=A[2]+dz*k+dx/d*s;return o};
/** where she should be now, and where she is heading */
export function at(n,o={}){const q=leg(n);return lane(q,q.port?0:q.u,o)}
export function heading(n,o={}){const q=leg(n);return lane(q,Math.min(1,(q.port?0:q.u)+.30),o)}
/* ---- skirmishes: every quarter of a day two sides meet at one of the small islands ---- */
const SIDE={navy:'the navy',pirate:'pirates',drowned:'the drowned'},NAMES={navy:'marines',pirate:'pirates',drowned:'dead men'};
export function skirmish(k){const L=(W?.islands||[]).filter(i=>!i.isHub);if(!L.length)return null;const r=dice('skirmish',k),i=L[r()*L.length|0],p=Object.keys(SIDE),a=p[r()*3|0],b=p.filter(q=>q!=a)[r()*2|0],w=r()<.5;return{k,isl:i.name,win:w?a:b,lose:w?b:a,t:k*DAY*.25}}
const memo=new Map(),recent=n=>{const k=slot(.25),key=n+k;if(memo.has(key))return memo.get(key);if(memo.size>120)memo.clear();let g=0,L=[];for(let j=0;j<8;j++){const s=skirmish(k-j);if(s&&s.isl==n)L.push(s)}memo.set(key,L);return L};
/** one man more or less in a camp after the last fights there: -1, 0 or 1 */
export function men(isl,role){let g=0;const side=/drowned|skeleton/.test(role)?'drowned':role=='navy'?'navy':'pirate';for(const s of recent(isl)){if(s.win==side)g++;if(s.lose==side)g--}return clamp(g,-1,1)}
/* ---- prices: a slow swing, a full hold that came in, a fight that keeps ships away ---- */
/** what a price is multiplied with. In steps of ten minutes, so it stands still while you count your money */
export function market(isl,g){const t=now(),q=Math.floor(t/600)*600,key='m'+isl+g+q;if(memo.has(key))return memo.get(key);const d=q/DAY,p=hash('swing',isl,g)*PI2,s=3+hash('len',isl,g)*4;let m=1+.13*Math.sin(d/s*PI2+p)+.07*Math.sin(d/1.7*PI2+p*3);
  for(const n of TRADERS){const l=leg(n,q);if(l.port)continue;/* she has just unloaded over there */const prev=leg(n,q-DAY*(LEG+LAY));if(prev.to==isl&&prev.good==g)m-=.12*(1-l.u);if(l.from==isl&&l.good==g)m+=.06*(1-l.u)}
  m+=.05*recent(isl).length;m=clamp(m,.7,1.4);memo.set(key,m);return m}
let TRADERS=['Rosalind'];export const traders=L=>{TRADERS=L.filter(Boolean);memo.clear()};
/* ---- what people say ---- */
const GN={rum:'rum',sugar:'sugar',coffee:'coffee',tobacco:'tobacco',timber:'timber',spice:'spice',silk:'silk',gems:'gems'};
const cap1=s=>s[0].toUpperCase()+s.slice(1);
/** one line of gossip that is true right now. n: which one of the hour's lines. What happened since you were last here comes first */
export function news(n=Math.random()*6|0){const h=slot(.25),r=dice('news',h,n),L=[];const s=skirmish(h-(r()*3|0));const fresh=last&&s&&s.t>last;
  if(s)L.push(`${cap1(SIDE[s.win])} beat ${SIDE[s.lose]} at ${s.isl}. Fewer ${NAMES[s.lose]} there now, for a while.`,`There was shooting at ${s.isl} again. ${cap1(SIDE[s.win])} won. The gulls won too.`);
  const T=TRADERS[r()*TRADERS.length|0],l=T&&leg(T);if(l)L.push(l.port?`The ${T} is loading ${GN[l.good]} in ${l.from}. She sails for ${l.to} next.`:`The ${T} left ${l.from} with ${GN[l.good]}. ${l.to} is waiting for it.`);
  let b=null;for(const p of PORTS)for(const g in GN){const m=market(p[0],g);if(!b||Math.abs(m-1)>Math.abs(b[2]-1))b=[p[0],g,m]}if(b)L.push(b[2]<1?`${cap1(GN[b[1]])} is cheap in ${b[0]} this week. Too much of it came in.`:`They pay silly money for ${GN[b[1]]} in ${b[0]} this week.`);
  return fresh&&n%2==0?L[r()*2|0]:L[r()*L.length|0]}
/* ---- a day in town. h: hour of the day 0..24 ---- */
const HOURS={hammer:[7,19],cook:[5,21],sweep:[6,18],read:[8,22],talk:[8,23],sitDrink:[11,2],cards:[12,3],fiddle:[17,2],lean:[7,1],sleep:[21,8]};
const inH=([a,b],h)=>a<b?h>=a&&h<b:h>=a||h<b;
/** is somebody who does this still at it at this hour? People who serve you are always there. id shifts it by up to an hour, so they do not all go at once */
export function atWork(act,h,id=0){const q=HOURS[act];if(!q)return true;return inH(q,(h+hash('late',id)*1.6-.8+24)%24)}
/** how full the streets are: 1 at noon, a quarter in the dead of night */
export const crowd=h=>lerp(.25,1,smooth(5,8,h)*(1-smooth(20.5,23.5,h)));
/** where townspeople go at this hour: 'work', 'tavern' or 'home' */
export function wants(h,id=0){const q=(h+hash('wants',id)*1.8-.9+24)%24;return q>=22||q<5.5?'home':q>=17.5?hash('thirst',id)<.62?'tavern':'work':'work'}
export const WC={hash,dice,day,slot,leg,at,heading,skirmish,men,market,news,atWork,crowd,wants,traders,get day_(){return DAY}};
