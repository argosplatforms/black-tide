// Shanties: six original tunes, five instruments that each play their own part off one shared clock, and free play on the number keys.
import {rng,clamp,lerp,sat} from './snd_math.js';
import {CH,buf,noise,tone,modes,done,table,ks,hz,TAU,wood} from './synth.js';
/* ================= the tunes, written by hand: C to B is the low octave, c to b the high one, digits are eighths, z is silence ================= */
const DEG={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const mel=(s,sh='')=>s.split('|').map(b=>{const o=[];b.replace(/([\^_=]?)([A-Ga-gz])([,']*)(\d*)/g,(_,x,n,k,l)=>{let m=0;if(n!='z'){const U=n.toUpperCase();m=60+DEG[U]+(n!=U?12:0)+(x=='^'?1:x=='_'?-1:x=='='?0:sh.includes(U)?1:0);for(const q of k)m+=q==','?-12:12}o.push([m,+l||1])});return o});
const chord=s=>{const [,n,a,q]=/^([A-G])([#b]?)(.*)$/.exec(s),r=DEG[n]+(a=='#'?1:a=='b'?-1:0);return{r,t:q[0]=='m'?[0,3,7]:q=='7'?[0,4,10]:[0,4,7]}};
const S=(name,sh,e,bar,plan,A,cA,B,cB,o={})=>({name,sh,e,bar,plan,sec:{A:{m:mel(A,sh),c:cA.split(' ').map(chord)},B:{m:mel(B,sh),c:cB.split(' ').map(chord)}},...o});
export const SONGS=[
 S('The Cheapest Ship in Haven','F',.182,6,'AABB','E2B BAG|F2D DEF|G2B BAG|E3 B3|e2B BAG|F2A AGF|GFE DEF|E6','Em D G Em Em D C Em','e2f gfe|d2B BAB|c2B ABc|B3 B2A|G2A BAG|F2G AFD|EFG FED|E6','Em G Am Em C D D Em',{about:'Quick and cheerful. Good for leaving port.',root:64}),
 S('Give It Back, Jonah','',.205,8,'AABB','A2A2 c2BA|G2E2 E4|A2A2 c2d2|e6 z2|e2e2 d2cB|c2A2 G2E2|A2c2 B2G2|A6 z2','Am C F C C C G Am','e2e2 g2e2|d2B2 G4|c2c2 e2c2|B2G2 E4|A2A2 c2e2|d2c2 B2d2|c2A2 B2G2|A6 z2','C G Am Em F G Em Am',{about:'A stamping song. Everyone shouts the second half.',root:69}),
 S('The Red Widow','F',.29,6,'AABB','B4 e2|d3 c B2|A4 G2|F6|G4 A2|B3 A G2|F2 E2 ^D2|E6','Em G Am B7 C G B7 Em','g4 f2|e3 f g2|f2 d2 B2|B6|c4 B2|A3 B c2|B2 A2 F2|E6','Em C D G Am Am B7 Em',{about:'A slow waltz for a bad night.',root:64,slow:1}),
 S("Nell's Short Measures",'F',.172,6,'AABB','G2B dBG|c2e dBG|A2c BAG|F3 D3|G2B dBG|c2e edc|BAG AFD|G6','G C Am D G C D G','g2d BdG|e2c A3|f2d cAF|G2A B3|g2d BdG|e2c Ace|dcB AFD|G6','G Am D G G C D G',{about:'A jig. Gets faster the more you have had.',root:67}),
 S('Haul Her Home','FC',.215,8,'AABB','D2F2 A3B|A2F2 D4|E2E2 G2FE|F6 z2|D2F2 A3B|d2B2 A4|B2A2 F2E2|D6 z2','D D A D D G A D','d3c B2A2|B2G2 G4|A3G F2E2|F2D2 D4|G2G2 B2d2|A2F2 D2F2|E2G2 F2E2|D6 z2','G G D Bm G D A D',{about:'A capstan song. Pull on the long notes.',root:62}),
 S('Black Tide','',.29,6,'AABB','D3 A2G|F2G A3|B2A G2E|FEC D3|D3 A2B|c2B A2G|F2A GFE|D6','Dm F G Dm Dm F C Dm','d3 c2B|A2B G3|A2G F2E|F2G A3|d3 e2d|c2B A3|G2F E2C|D6','Dm G F F Dm Am C Dm',{about:'The old one. Nobody knows who wrote it.',root:62,slow:1})];
export const INSTRUMENTS=[{id:'fiddle',name:'Fiddle',pose:'play:fiddle'},{id:'squeezebox',name:'Squeezebox',pose:'play:squeeze'},{id:'drum',name:'Drum',pose:'play:drum'},{id:'flute',name:'Flute',pose:'play:flute'},{id:'guitar',name:'Guitar',pose:'play:guitar'}];
const alias={squeeze:'squeezebox',accordion:'squeezebox',concertina:'squeezebox',bodhran:'drum',violin:'fiddle',lute:'guitar'},norm=i=>alias[i]||i;
/** diatonic scale of a song as pitch classes */
const scaleOf=s=>[0,2,4,5,7,9,11].map(p=>{const n='CDEFGAB'[[0,2,4,5,7,9,11].indexOf(p)];return s.sh.includes(n)?p+1:p}).map(x=>x%12).sort((a,b)=>a-b);
const up=(m,n,sc)=>{let k=m;while(n>0){k++;if(sc.includes(((k%12)+12)%12))n--}while(n<0){k--;if(sc.includes(((k%12)+12)%12))n++}return k};
const near=(c,m)=>{let b=m,d=99;for(const t of c.t)for(let o=-1;o<9;o++){const x=c.r+t+12*o;if(Math.abs(x-m)<d){d=Math.abs(x-m);b=x}}return b};
/** place a chord root into a range */
const at=(p,lo)=>{let m=p%12;while(m<lo)m+=12;return m};
/* ================= the parts: each instrument reads the same page its own way ================= */
const cache={};
/** all notes of one instrument for one whole round: {len, ev:[{t,d,m,v,k}]} in eighths */
export function part(i,inst){const key=i+inst;if(cache[key])return cache[key];const s=SONGS[i],sc=scaleOf(s),ev=[],R=rng(i*97+inst.length*13+inst.charCodeAt(0)),B=s.bar,add=(t,m,d,v,k)=>ev.push({t,m,d,v,k});let T=0;
  [...s.plan].forEach((q,p)=>{const X=s.sec[q],again=p&&s.plan[p-1]==q;for(let b=0;b<X.m.length;b++,T+=B){const c=X.c[b],last=b==X.m.length-1,strong=x=>x==0||x==(B==6&&!s.slow?3:B==8?4:0);let x=0;
    if(inst=='fiddle')for(const [m,l] of X.m[b]){if(m){if(l>=2&&!s.slow&&(x+b+p)%5==0)add(T+x-.18,up(m,1,sc),.2,.4,'fid');add(T+x,m,l*(l>2?.96:.9),strong(x)?.95:.78,'fid');if(again&&l>=3){const h=near(c,m-(m>69?8:5));if(h>=55)add(T+x,h,l*.94,.42,'fid')}else if(again&&l==2&&R()<.35){ev.pop();add(T+x,m,.92,.85,'fid');add(T+x+1,m,.9,.66,'fid')}}x+=l}
    else if(inst=='flute')for(const [m,l] of X.m[b]){if(m){let h=m+12;if(again){h=up(m,2,sc)+(m<69?12:0);if(l>1||strong(x))h=near(c,h)}while(h>93)h-=12;if(l>=2&&(x+b)%3==0)add(T+x-.14,up(h,1,sc),.16,.42,'flu');add(T+x,h,l*.95,strong(x)?.85:.7,'flu')}x+=l}
    else if(inst=='squeezebox'){const r=at(c.r,43),tri=[at(c.r+c.t[0],55),at(c.r+c.t[1],55),at(c.r+c.t[2],55)],off=B==8?[2,6]:s.slow?[2,4]:[2,5],bs=B==8?[0,4]:s.slow?[0]:[0,3];bs.forEach((o,k)=>add(T+o,k&&!last?r+(c.t[2]==10?4:7)-(r>47?12:0):r,B==8?1.6:s.slow?2.6:1.5,.62,'reed'));if(!last)for(const o of off)for(const n of tri)add(T+o,n,s.slow?1.5:.75,.3,'reed');else for(const n of tri)add(T+(s.slow?2:1),n,B-2.4,.3,'reed');
      for(const [m,l] of X.m[b]){if(m)add(T+x,m,l*.93,again?.5:.42,'reed');x+=l}if(again&&!last)add(T,near(c,79),B*.95,.12,'reed')}
    else if(inst=='guitar'){const r=at(c.r,40),n=[r,near(c,r+7),near(c,r+12),near(c,r+16),near(c,r+19),near(c,r+24)],bas=at(c.r+7,38);
      if(last)[0,1,2,3,4,5].forEach((k,j)=>add(T+j*.09,n[k],B,.62,'gtr'));
      else if(s.slow)[0,2,3,4,3,2].forEach((k,j)=>add(T+j,n[k],Math.min(2.6,B-j+.1),j?.46:.8,'gtr'));
      else if(B==6)for(const [o,v] of [[0,1],[2,.55],[3,.8],[5,.55]]){if(o%3==0)add(T+o,o?bas:r,2.4,.8,'gtr');[2,3,4,5].forEach((k,j)=>add(T+o+j*.05*(o%2?1:-1)+(o%2?0:.15),n[k],o%3?.9:1.4,v*(o%3?.42:.3),'gtr'))}
      else{add(T,r,3.4,.85,'gtr');add(T+4,bas,3.4,.8,'gtr');for(const o of again?[2,3,6,7]:[2,6,7])[2,3,4,5].forEach((k,j)=>add(T+o+(o%2?.15-j*.05:j*.05),n[k],o%2?.8:1.6,o%2?.26:.42,'gtr'))}
      if(again&&!last)for(const [m,l] of X.m[b]){if(m&&strong(x))add(T+x,m,l,.4,'gtr');x+=l}}
    else if(inst=='drum'){const L=(o,v)=>add(T+o,0,1,v,'dl'),H=(o,v)=>add(T+o,0,1,v,'dh'),K=(o,v)=>add(T+o,0,1,v,'dt');
      if(last&&q!=s.plan[p+1]){L(0,1);for(let o=B/2;o<B;o+=.5)H(o,.35+.5*(o-B/2)/(B/2));K(B-.5,.8)}
      else if(s.slow){L(0,.85);H(2,.4);H(4,.45);if(b%2)K(5,.3)}
      else if(B==6){L(0,1);H(1,.28);H(2,.45);L(3,.75);H(4,.3);H(5,.5);if(again){K(2.5,.3);K(5.5,.35)}if(b%4==3){H(3.5,.45);H(4.5,.5)}}
      else{L(0,1);H(2,.55);H(3,.35);L(4,.85);L(5,.4);H(6,.7);if(again){K(1,.3);K(3.5,.3);K(7,.45)}if(b%4==3){H(6.5,.5);H(7,.6);H(7.5,.65)}}}}});
  ev.sort((a,b)=>a.t-b.t);return cache[key]={len:T,ev:ev.map(q=>q.t<0?{...q,t:0}:q)}}
/* ================= the instruments themselves, one long note at a time ================= */
export const BASE={gtr:[40,45,50,55,60,65,71],reed:[43,49,55,61,67,73,79],fid:[55,60,65,70,75,80],flu:[67,72,77,82,88],dl:[0],dh:[0],dt:[0]};
export function* voice(kind,m,R,sr){const f=hz(m);
  if(kind[0]=='d'){const o=buf(sr,kind=='dl'?.9:.4),n=noise;if(kind=='dl'){yield* tone(o,sr,{a:.002,d:.16,amp:1,f0:128,f1:74,k:.04,drive:1.5});yield* modes(o,sr,0,.4,[[118,1,.1],[189,.6,.07],[263,.35,.05]]);yield* n(o,sr,R,{d:.012,amp:.7,f0:1800,f1:500})}else if(kind=='dh'){yield* tone(o,sr,{a:.001,d:.055,amp:.8,f0:240,f1:165,k:.02});yield* modes(o,sr,0,.5,[[212,1,.05],[338,.7,.035],[470,.5,.025],[690,.3,.015]]);yield* n(o,sr,R,{d:.01,amp:.9,f0:3200,f1:900})}else{yield* modes(o,sr,0,.7,wood(R,620,.5));yield* n(o,sr,R,{d:.006,amp:.9,f0:4200,q:1,type:'bp'})}return done(o,sr,{hp:45,fade:.1})}
  if(kind=='gtr'){const o=buf(sr,3);yield* ks(o,sr,R,{f,d:m<50?1.5:m<62?1.05:.7,amp:1,bright:.62,body:.35});yield* ks(o,sr,R,{f:f*1.0012,d:m<50?1.1:.8,amp:.35,bright:.4,t:.002});yield* modes(o,sr,0,.05,[[104,1,.09],[203,.8,.06],[390,.4,.03]]);yield* noise(o,sr,R,{d:.004,amp:.12,f0:3000,q:1,type:'bp'});return done(o,sr,{hp:60,fade:.8})}
  const d=4,o=buf(sr,d),n=o.length,H=Math.min(20,sr*.42/f|0),A=[0];
  for(let h=1;h<=H;h++){const q=h*f,g=(c,w)=>Math.exp(-(((q-c)/w)**2));A.push(kind=='reed'?(h%2?1:.62)/h**.95*Math.exp(-q/3400)*(1+.6*g(900,350)):kind=='flu'?[0,1,.42,.2,.07,.035,.015][h]||.004/h:(1/h)*(.3+g(290,70)*.7+g(470,130)+.75*g(1050,320)+.9*g(2500,700)+.25*g(3700,800)))}
  const Tb=yield* table(A);yield;let p=0,p2=.3,p3=.6,nz=0,bz=0,ph=R()*6;for(let i=0;i<n;i++){if((i&CH)==CH)yield;const x=i/sr,late=Math.min(1,Math.max(0,x-.22)*2.6),vb=kind=='reed'?0:kind=='flu'?.0036*late*Math.sin(TAU*5*x+ph):.0062*late*Math.sin(TAU*(5.3+.25*Math.sin(x*1.7))*x+ph),F=f*(1+vb-(kind=='fid'?.012*Math.exp(-x/.03):0));p+=F/sr;p-=p|0;let a=p*2048,j=a|0,v=Tb[j]+(Tb[j+1]-Tb[j])*(a-j);nz+=((R()*2-1)-nz)*(kind=='flu'?.25:.35);bz+=(nz-bz)*.03;
    if(kind=='reed'){p2+=f*1.0034/sr;p2-=p2|0;a=p2*2048;j=a|0;v+=.75*(Tb[j]+(Tb[j+1]-Tb[j])*(a-j));p3+=f*.9972/sr;p3-=p3|0;a=p3*2048;j=a|0;v+=.35*(Tb[j]+(Tb[j+1]-Tb[j])*(a-j));v+=nz*.03}
    else if(kind=='fid'){const sc=Math.exp(-x/.035);v=v*(.9+.1*Math.sin(TAU*.5*x+1))*(1-.5*sc)+(nz-bz)*(.085+1.1*sc)}
    else v=v*(1+.1*late*Math.sin(TAU*5*x+ph+.6))+(nz-bz)*(.16+.9*Math.exp(-x/.028));o[i]=v}
  return done(o,sr,{hp:kind=='fid'?150:80,fade:.4})}
const SHAPE={gtr:[.002,.35],reed:[.03,.07],fid:[.035,.08],flu:[.03,.07],dl:[.001,.3],dh:[.001,.2],dt:[.001,.2]},LEVEL={gtr:.62,reed:.3,fid:.36,flu:.34,dl:.85,dh:.5,dt:.36},KIND={fiddle:'fid',squeezebox:'reed',drum:'dl',flute:'flu',guitar:'gtr'};
const NEED={fiddle:['fid'],squeezebox:['reed'],drum:['dl','dh','dt'],flute:['flu'],guitar:['gtr']};
/** buffers shared by the band and the background music. au = the Audio engine */
export function bankLoad(au,kinds){au.bank??={};for(const k of kinds)for(const m of BASE[k])if(!(k+m in au.bank)){au.bank[k+m]=null;au._askNote(k,m)}}
export const bankReady=(au,kinds)=>kinds.every(k=>BASE[k].every(m=>au.bank?.[k+m]));
/** play one note into `out`; returns {stop(t)} */
export function note(au,k,m,t,d,v,out){const L=BASE[k];let b=L[0];if(k[0]!='d')for(const x of L)if(Math.abs(x-m)<Math.abs(b-m))b=x;const B=au.bank?.[k+b];if(!B)return null;const c=au.ctx,s=c.createBufferSource(),g=c.createGain(),[a,q]=SHAPE[k];s.buffer=B;s.playbackRate.value=k[0]=='d'?1+(v-.5)*.05:2**((m-b)/12);v*=LEVEL[k];
  t=Math.max(t,c.currentTime);const G=g.gain;if(a<.005)G.setValueAtTime(v,t);else{G.setValueAtTime(0,t);G.linearRampToValueAtTime(v,t+a)}const stop=x=>{try{G.cancelScheduledValues(x);G.setTargetAtTime(0,x,q);s.stop(x+q*6)}catch(e){}};if(k!='gtr'&&k[0]!='d')G.setTargetAtTime(v*.8,t+a,.25);s.connect(g);g.connect(out);s.start(t);if(d<1e3){const e=Math.max(t+a+.01,t+d-.02);if(a<.005)G.setValueAtTime(v,e);G.setTargetAtTime(0,e,q);s.stop(t+d+q*6)}else s.stop(t+3.9);s.onended=()=>{s.disconnect();g.disconnect()};return{stop}}
/* ================= the band ================= */
const LOOK=.34;
export const Jam={
 au:null,me:null,others:new Map(),_song:0,_off:null,range:42,
 /** seconds, the same for everyone. Replace with the network clock: Jam.clock=()=>Net.clock() */
 clock:()=>performance.now()/1000,
 /** my place in the world, {x,y,z}, so that others fade with distance. Replace: Jam.ear=()=>camera.position */
 ear:()=>null,
 /** called with (state|null) when what I play changes, and with (n,down,oct) for free notes: send these on */
 onChange:null,onNote:null,
 songs:SONGS.map(s=>({name:s.name,about:s.about})),instruments:INSTRUMENTS,
 init(au){if(au)this.au=au;const a=this.au;if(!a?.ctx)return false;if(!this.tm){this.tm=setInterval(()=>{try{this._tick()}catch(e){}},70)}return true},
 state(){const m=this.me;return m?{inst:m.inst,song:m.free?-1:m.song,start:m.start}:null},
 /** start playing. inst: fiddle, squeezebox, drum, flute, guitar. Joins a tune already being played within earshot, at the right bar */
 start(inst,song){inst=norm(inst);if(!KIND[inst]||!this.init())return null;if(this.me)this._end(this.me);bankLoad(this.au,NEED[inst]);const j=this._nearest();this.me=this._player(inst);if(song==null&&j)song=j.song;return this.song(song??this._song)},
 stop(){if(!this.me)return;this._end(this.me);this.me=null;this._flag();this.onChange?.(null)},
 /** change tune (wraps round). Someone nearby playing the same one sets the time */
 song(i){const n=SONGS.length;i=((i|0)%n+n)%n;this._song=i;const m=this.me;if(!m)return null;this._hush(m);const j=this._nearest(i);m.song=i;m.free=false;m.start=j?j.start:Math.round((this.clock()+.5)*100)/100;m.last=-1;this._flag();const s=this.state();this.onChange?.(s);return s},
 next(){return this.song(this._song+1)},
 /** stop the tune and let the number keys play: 1 to 8 are the scale of the chosen tune */
 free(on=true){const m=this.me;if(!m)return;if(!on)return void this.song(this._song);if(m.free)return;this._hush(m);m.free=true;this.onChange?.(this.state())},
 /** note n 1..8, oct -1..1. The first one switches to free play */
 note(n,down=true,oct=0){const m=this.me;if(!m)return false;if(!m.free){if(!down)return false;this.free()}this._free(m,n,down,oct);this.onNote?.(n,down,oct);return true},
 /** hand it keydown and keyup events while playing; true when the key was used. Digits play, Shift lifts an octave */
 key(e){if(!this.me)return false;const k=/^(Digit|Numpad)([1-8])$/.exec(e.code||'');if(!k)return false;if(e.repeat)return true;const n=+k[2];if(e.type=='keydown'){(this._held??={})[n]=e.shiftKey?1:0;return this.note(n,true,e.shiftKey?1:0)}return this.note(n,false,this._held?.[n]||0)||true},
 /** another player. inst null or false ends him. song -1 is free play; pos is {x,y,z} and may be live */
 remote(id,inst,song,start,pos){if(!inst){const o=this.others.get(id);if(o){this._end(o);this.others.delete(id);this._flag()}return}inst=norm(inst);if(!KIND[inst]||!this.init())return;let o=this.others.get(id);if(o&&o.inst!=inst){this._end(o);o=null}if(!o){bankLoad(this.au,NEED[inst]);o=this._player(inst);this.others.set(id,o)}o.pos=pos||o.pos;const fr=song<0;song=clamp(song|0,0,SONGS.length-1);if(fr!=o.free||(!fr&&(song!=o.song||Math.abs(start-o.start)>.02))){this._hush(o);o.free=fr;o.song=song;o.start=+start||0;o.last=-1}this._flag()},
 remoteNote(id,n,down=true,oct=0){const o=this.others.get(id);if(o)this._free(o,n,down,oct)},
 clear(){for(const id of [...this.others.keys()])this.remote(id,null);this.stop()},
 /** for the hands and the feet: {beat 0..1, bar 0..1, on} of my tune, or of player id */
 phase(id){const m=id==null?this.me:this.others.get(id);if(!m||m.free)return{beat:0,bar:0,on:!!m?.holdN};const s=SONGS[m.song],x=(this.clock()-m.start)/s.e;if(x<0)return{beat:0,bar:0,on:false};const b=s.bar==8?2:s.slow?2:3;return{beat:(x/b)%1,bar:(x/s.bar)%1,on:true}},
 _player(inst){const a=this.au,c=a.ctx,g=c.createGain(),f=c.createBiquadFilter(),p=c.createStereoPanner?.(),r=c.createGain();g.gain.value=0;f.type='lowpass';f.frequency.value=16000;r.gain.value=.22;g.connect(f);f.connect(p||a.n.jam);p?.connect(a.n.jam);f.connect(r);r.connect(a.n.rev);return{inst,song:0,start:0,last:-1,free:false,g,f,p,r,live:[],hold:{},holdN:0,pos:null}},
 _hush(m){const t=this.au.ctx.currentTime;for(const n of m.live)n.stop(t+.01);m.live.length=0;for(const k in m.hold){m.hold[k]?.stop(t);delete m.hold[k]}m.holdN=0},
 _end(m){this._hush(m);setTimeout(()=>{for(const n of [m.g,m.f,m.p,m.r])n?.disconnect()},900)},
 _flag(){this.au.jamOn=!!this.me||[...this.others.values()].some(o=>(o.vol??1)>.05)},
 _nearest(song){let b=null,d=this.range;const e=this.ear();for(const o of this.others.values()){if(o.free||song!=null&&o.song!=song)continue;const q=e&&o.pos?Math.hypot(e.x-o.pos.x,e.z-o.pos.z):0;if(q<d){d=q;b=o}}return b},
 _free(m,n,down,oct){const c=this.au.ctx,id=n+'/'+oct;if(!down){m.hold[id]?.stop(c.currentTime);if(m.hold[id]){delete m.hold[id];m.holdN--}return}if(m.hold[id])return;m.g.gain.setTargetAtTime(m.vol??1,c.currentTime,.01);let k=KIND[m.inst],p=0,v=.85;if(m.inst=='drum'){k=['dl','dh','dt','dl','dh','dt','dl','dh'][n-1];v=[1,.9,.9,.6,.5,.5,.8,.7][n-1]}else{const s=SONGS[this._song],sc=scaleOf(s);p=up(s.root,n-1,sc)+12*oct+(m.inst=='flute'?12:m.inst=='guitar'&&s.root>64?-12:0)}const q=note(this.au,k,p,c.currentTime,1e4,v,m.g);if(q){m.hold[id]=q;m.holdN++}},
 _tick(){const a=this.au,c=a.ctx;if(c.state!='running'&&!a.inj)return;const now=this.clock(),t=c.currentTime,raw=t-now;this._off=this._off==null||Math.abs(raw-this._off)>.06?raw:this._off+(raw-this._off)*.08;const e=this.ear();
   for(const m of this.me?[this.me,...this.others.values()]:this.others.values()){let v=1,dx=0;if(m!==this.me&&m.pos&&e){const d=Math.hypot(e.x-m.pos.x,e.z-m.pos.z);v=d>this.range*1.6?0:1/(1+(d/14)**1.8);if(m.p)m.p.pan.setTargetAtTime(clamp((m.pan??0),-1,1),t,.1);m.f.frequency.setTargetAtTime(clamp(16000*Math.exp(-d/38),700,16000),t,.1)}m.vol=v;m.g.gain.setTargetAtTime(v*.8,t,.06);if(m.free||v<=0)continue;
     const P=part(m.song,m.inst),s=SONGS[m.song],n=P.ev.length,L=P.len*s.e,x0=now-.04,x1=now+LOOK;let cy=Math.max(0,Math.floor((x0-m.start)/L));for(;;cy++){const T0=m.start+cy*L;if(T0>x1)break;for(let i=0;i<n;i++){const q=P.ev[i],tt=T0+q.t*s.e,id=cy*n+i;if(tt>x1)break;if(tt<x0||id<=m.last)continue;m.last=id;const z=note(a,q.k,q.m,tt+this._off,q.d*s.e,q.v,m.g);if(z)m.live.push(z)}}if(m.live.length>40)m.live.splice(0,m.live.length-40)}
   this._flag()}
};
