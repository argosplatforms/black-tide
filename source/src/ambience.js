// What a place says by itself: caves, forts, taverns, ruins, your own ship, and two ships made fast. Rare, quiet, never the same twice in a row, never on a beat.
/* ZONES is the registry. A new place is one entry:
     name:{ when(e) => is it here (asked from the top, first yes wins), draft: 0..1 low cave wind, rock: true = floors sound of living rock,
            ev:[{ bank:[ids], every:[from,to] seconds, db:[from,to] loudness (0 = a cannon beside you), pass: it flies past from one ear to the other, n:[from,to] how many at once }] }
   e: {cave 0..1, room (name of the room or ''), kind (of the zone of the map or ''), on 'land'|'ship'|'other', tied, night 0..1, storm 0..1, swim} */
import {BANKS} from './soundbank.js';
const R=Math.random,rnd=([a,b])=>a+(b-a)*R(),amp=d=>Math.pow(10,d/20);
const OLD=/tavern|casino|eel|den|lodging|warehouse|cooper|chapel/i,FORT=/fort|cave|crypt|vault|temple|hold|jail|watch|lookout|magazine/i;
const BATS={bank:['bats'],every:[9,22],db:[-15,-10],pass:1},DRIP={bank:['drip'],every:[2.4,8],db:[-25,-17],n:[1,2]};
export const ZONES={
  cave:{when:e=>e.cave>.5,draft:1,rock:true,ev:[BATS,{bank:['rockSettle','timberSettle','rockSettle'],every:[7,16],db:[-20,-14]},DRIP]},
  tavern:{when:e=>OLD.test(e.room),ev:[{bank:['timberSettle','creak'],every:[7,16],db:[-20,-15]}]},
  fort:{when:e=>FORT.test(e.room),draft:.35,rock:true,ev:[{bank:['timberSettle','rockSettle','ropeSettle'],every:[7,16],db:[-20,-14]},{...DRIP,every:[6,17]}]},
  house:{when:e=>!!e.room,ev:[{bank:['timberSettle'],every:[14,34],db:[-24,-19]}]},
  tied:{when:e=>e.tied&&e.on!='land'&&!e.swim,ev:[{bank:['timberSettle','ropeSettle'],every:[8,18],db:[-19,-18]}]},
  ship:{when:e=>e.on!='land'&&!e.swim,ev:[{bank:['timberSettle','ropeSettle','creak'],every:[12,28],db:[-25,-20]}]},
  ruin:{when:e=>/ruin|shrine|cave|wreck/.test(e.kind),ev:[{...BATS,when:e=>e.night>.45,every:[13,30],db:[-18,-13]},{bank:['timberSettle','ropeSettle'],every:[9,20],db:[-22,-16]}]},
  fortYard:{when:e=>/fort/.test(e.kind),rock:true,ev:[{bank:['timberSettle','ropeSettle'],every:[10,24],db:[-22,-17]}]}};
export class Ambience{
  /** foley: his feet are told when the floor is living rock */
  constructor(au,foley=null){this.au=au;this.foley=foley;this.T=0;this.zone='';this.due=new Map();this.last=-9;this.o={vol:1,pan:0,at:0,to:undefined};this.sq={on:false,n:0,t:-99}}
  /** a few times a second is enough. dt: seconds since the last call */
  tick(dt,e){this.T+=dt;let id='';for(const k in ZONES)if(ZONES[k].when(e)){id=k;break}
    const Z=ZONES[id];if(id!=this.zone){this.zone=id;this.au.setScene?.({draft01:Z?.draft||0});if(this.foley)this.foley.rock=!!Z?.rock;
      if(Z)for(const v of Z.ev)this.due.set(v,Math.max(this.due.get(v)||0,this.T+rnd(v.every)*(.35+.5*R())))}// coming in never sets anything off, going in and out does not either
    /* squalls: thunder comes once or twice in each, see thunder() */if(e.storm>.6)this.sq.on=true;else if(e.storm<.3&&this.sq.on){this.sq.on=false;this.sq.n=0}
    if(!Z)return;for(const v of Z.ev){if(this.T<this.due.get(v))continue;if(v.when&&!v.when(e)){this.due.set(v,this.T+rnd(v.every));continue}if(this.T-this.last<1.3&&v.bank[0]!='drip')continue;this.fire(v);this.due.set(v,this.T+rnd(v.every))}}
  fire(v){const o=this.o,n=v.n?Math.round(rnd(v.n)):1;let at=0;for(let i=0;i<n;i++){const id=v.bank[R()*v.bank.length|0],q=BANKS[id];if(!q)continue;const p=R()<.5?-1:1;o.vol=amp(rnd(v.db))/(q.l*q.gain);o.pan=v.pass?p*(.55+.45*R()):R()*1.7-.85;o.to=v.pass?-o.pan*(.5+.5*R()):undefined;o.at=at;at+=.4+R()*.9;this.au.play(id,o);if(id!='drip')this.last=this.T}o.to=undefined;o.at=0}
  /** the first iron of the volley goes into her side */
  bite(k=1){this.au.play('hookBite',{vol:.75*k})}
  /** the two ships are made fast: iron, rope, fenders, once. After that only the rare settling of `tied` */
  lock(k=1){const a=this.au;a.play('hookBite',{vol:.7*k});a.play('ropeCinch',{vol:.8*k,at:.07});a.play('fenderThud',{vol:.62*k,at:.42});this.last=this.T;for(const v of ZONES.tied.ev)this.due.set(v,this.T+rnd(v.every))}
  /** the sky has flashed. One or two of all the flashes of a squall are heard: late, far and low */
  thunder(){const s=this.sq;if(s.n>=2||this.T-s.t<55||s.n&&R()<.6)return false;s.n++;s.t=this.T;this.au.play('thunderFar',{vol:.75+R()*.2,at:2.2+R()*2.6,pan:R()*1.4-.7});return true}
}
