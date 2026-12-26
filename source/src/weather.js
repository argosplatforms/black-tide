/* The weather. One table of spells and one director that walks through it.
 *   registerSpell(id,{w,storm:[a,b],sec:[a,b],rain,lead:[id,a,b],say})
 *     w      how often it comes up, against the others. Spells with rain only stand in the hat once the dry time is over
 *     storm  how rough it gets, 0..1, one number out of this range: 0 clear, up to .2 small clouds, .25 grey, over .3 rain, over .6 lightning far off
 *     sec    how long it lasts. Rain: 180 s at most, the fades are part of it
 *     rain   true: at least DRY seconds without rain follow
 *     lead   [spell, a, b]: that spell comes first, for a to b seconds, so nobody is rained on out of a blue sky
 *     say    one short line when it begins
 * Shared world: the host walks through the table, S.stormT goes to everybody as it always has ('wx' in netTick), so older versions see the same sky.
 * Anything that wants a storm of its own (a boss, a quest) calls WEATHER.force(S,'squall',seconds); setting S.stormT and S.wx by hand works too. */
export const SPELLS={};
export function registerSpell(id,o){const bad=!(o.w>=0)?'w':!o.storm||o.storm[0]<0||o.storm[1]>1||o.storm[0]>o.storm[1]?'storm':!o.sec||!(o.sec[0]>0)||o.sec[0]>o.sec[1]?'sec':o.rain&&o.sec[1]>180?'sec (rain is 180 s at most)':!o.rain&&o.storm[1]>.28?'storm (over .28 it rains: set rain)':o.lead&&!SPELLS[o.lead[0]]?'lead':'';if(bad)throw new Error('weather '+id+': '+bad);SPELLS[id]={id,...o};return SPELLS[id]}
registerSpell('clear',{w:44,storm:[0,.03],sec:[240,480]});
registerSpell('breeze',{w:26,storm:[.05,.10],sec:[200,380]});
registerSpell('clouds',{w:22,storm:[.12,.18],sec:[180,320]});
registerSpell('grey',{w:14,storm:[.22,.25],sec:[80,150]});
registerSpell('shower',{w:95,storm:[.50,.60],sec:[90,165],rain:true,lead:['grey',30,55],say:'A shower is coming over'});
registerSpell('squall',{w:40,storm:[.92,1],sec:[90,160],rain:true,lead:['grey',35,60],say:'Storm coming in'});
/** seconds without rain after rain, and the same at the start of a session */
export const DRY=[720,1200],START=[600,960],RAINS=.3;
const rnd=(r,R)=>r[0]+(r[1]-r[0])*R();
/** the sky flashes about this often while it storms, at the same moments for everybody */
const SLOT=38,ODDS=.62;const hash=n=>{const h=Math.sin(n*127.1+3.7)*43758.5453;return h-Math.floor(h)};
export class Weather{
  /** R: a source of chance, 0..1 */
  constructor(R=Math.random){this.R=R;this.id='clear';this.next=null;this.dry=0;this.v=0;this.was=0;this.slot=null;this.wet=false}
  /** a session begins: always in fine weather */
  fresh(S){S.storm=S.stormT=0;this.v=0;this.was=0;this.next=null;this.wet=false;this.dry=rnd(START,this.R);this.id='clear';S.wx=rnd(SPELLS.clear.sec,this.R)}
  /** S.stormT: where the weather is going, S.storm: where it is, S.wx: seconds left of this spell. rain: 1 as in the table, 0 never rains. mine: this machine decides.
   *  -> a line to say, or '' */
  step(S,dt,{rain=1,mine=true,calm=false}={}){
    if(calm){if(S.stormT>.2)S.stormT=0;S.wx=Math.max(S.wx,30);this.next=null}
    S.wx-=dt;
    /* the dry time begins when the rain is over, whoever ordered it; a machine that only listens keeps count too, in case it is the host one day */
    if(S.stormT>RAINS||S.storm>RAINS){if(!this.wet){this.wet=true;this.dry=rnd(DRY,this.R)}}else{this.wet=false;this.dry-=dt}
    if(S.wx<0&&mine)this.pick(S,rain);
    let say='';if(S.stormT!==this.was){if(S.stormT>RAINS&&this.was<=RAINS)say=(S.stormT>.7?SPELLS.squall:SPELLS.shower).say;this.was=S.stormT}
    /* in and out like breath: the change itself starts and ends slowly. About 25 s from fine to pouring */
    const want=Math.max(-.045,Math.min(.045,(S.stormT-S.storm)*.14));this.v+=(want-this.v)*(1-Math.exp(-dt*.35));if(Math.abs(S.stormT-S.storm)<.002&&Math.abs(this.v)<.002){S.storm=S.stormT;this.v=0}else S.storm=Math.max(0,Math.min(1,S.storm+this.v*dt));
    return say}
  pick(S,rain){let q=this.next;this.next=null;if(!q){const ok=this.dry<=0&&rain>0,wt=s=>s.rain?ok?s.w*rain:0:s.w;let n=0;for(const k in SPELLS)n+=wt(SPELLS[k]);n*=this.R();for(const k in SPELLS)if((n-=wt(SPELLS[k]))<=0&&wt(SPELLS[k])>0){q=SPELLS[k];break}q??=SPELLS.clear;
      if(q.lead){const l=SPELLS[q.lead[0]];this.next=q;this.set(S,l,q.lead[1]+(q.lead[2]-q.lead[1])*this.R());return}}
    this.set(S,q,rnd(q.sec,this.R))}
  set(S,q,sec){this.id=q.id;S.stormT=Math.round(rnd(q.storm,this.R)*100)/100;S.wx=sec}
  /** a storm to order: force(S,'squall',150), or force(S,'clear') to end one */
  force(S,id,sec){const q=SPELLS[id];if(!q)throw new Error('no weather '+id);this.next=null;this.set(S,q,sec||rnd(q.sec,this.R))}
  /** clock: the same for everybody. true once for each flash; this.dir is where, all the way round */
  bolt(clock,storm){const s=Math.floor(clock/SLOT);if(s!==this.slot){this.slot=s;this.at=(s+.1+.8*hash(s+.5))*SLOT;this.on=hash(s)<ODDS&&clock<this.at}if(!this.on||clock<this.at)return false;this.on=false;this.dir=hash(s+.25)*6.2832;return storm>.6}
}
