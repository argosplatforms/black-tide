/* Multiplayer core. The game never talks to a transport directly.
 *   Net.auto()          connect when this page came from our server (does nothing anywhere else)      Net.connect('ws'|'tabs'|'online')
 *   Net.publish(state)  absolute state of MY captain + ship, call ~15 times a second, last one wins
 *   Net.event(t,d,o)    one-off moments (shot, hit). o: {to:id|'host', near:metres}      Net.onEvent(type,data,fromId)
 *   Net.peers           id -> peer; peer.s latest plain state; Net.view(id) the smooth one for drawing
 *   Net.once  Net.acts  shared facts and fight moments, see netplay.js      new EntitySync(Net,'f'|'n',hooks)
 * Authority: every client owns his own captain, ship and hull. The HOST owns NPC ships (and foot enemies nobody else spawned). On our server
 * the server names the host and hands the job on by itself; between tabs it is the lowest id. */
import {PlayerState,ShipState,Track,Once,Acts,KINDS,onCode,onRef} from './netplay.js';
export {EntitySync,POSES,FLAGS,SHIPF} from './netplay.js';
export {Caps,Duel,Crew,Pipes} from './netrules.js';
export const PROTO=1,WIRE=2;const rid=()=>Math.random().toString(36).slice(2,10),pnow=()=>performance.now();
class Tabs{constructor(n){this.id=rid();this.c=new BroadcastChannel('blacktide');this.c.onmessage=e=>{const m=e.data;if(m.to&&m.to!=this.id)return;if(m.k=='p')n.recv(m.id,m.s);else if(m.k=='e')n.fire(m.t,m.d,m.id);else if(m.k=='x')n.drop(m.id)};this.h=()=>this.close();addEventListener('pagehide',this.h)}
  pub(s){this.c.postMessage({k:'p',id:this.id,s})}ev(t,d,to){this.c.postMessage({k:'e',id:this.id,t,d,to:to||undefined})}close(){removeEventListener('pagehide',this.h);try{this.c.postMessage({k:'x',id:this.id});this.c.close()}catch(e){}}}
const ROOMEV=['nt','sm','ch','rn','cr','du','gm','fx','ro','shot','hit','cap','dmg','die','sw','gn','cs','bl','ac','hu','fn','_r','_o'];
class Room{constructor(n,room){this.r=room;this.id=null;this.u=[room.onPeers(ch=>{for(const p of ch.peers){if(p.sameTab){this.id=p.peer;continue}if(p.kind=='viewer'&&p.presence?.g)n.recv(p.peer,p.presence.g)}for(const p of ch.left)n.drop(p.peer)}),...ROOMEV.map(t=>room.on(t,m=>{if(!m.sameTab&&(!m.data?._to||m.data._to==this.id))n.fire(t,m.data?._to?m.data.d:m.data,m.peer)},()=>{}))]}
  pub(s){this.r.presence({g:s}).catch(()=>{})}ev(t,d,to){this.r.emit(t,to?{_to:to,d}:d).catch(()=>{})}close(){this.u.forEach(f=>f());this.r.presence({g:null}).catch(()=>{})}}

/* our own server. Reconnects by itself; the server keeps our number for 15 s, so a hiccup is invisible to the others */
const cleanRoom=r=>String(r||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,12);
class WS{
  constructor(n,o){Object.assign(this,{n,url:o.url,room:o.room,ver:o.ver,tok:(globalThis.crypto?.randomUUID?.()||rid()+rid()+rid()),id:null,hostId:null,off:0,rtt:0,jit:0,up:0,down:0,_u:0,_d:0,tries:0,sent:{},raws:new Map(),pings:[],ready:false,dead:false});
    this.vis=()=>{this.send(['h',document.hidden?1:0]);if(!document.hidden&&!this.ready&&!this.dead){clearTimeout(this.rt);this.open()}};this.hide=()=>{this.send(['x'])};document.addEventListener('visibilitychange',this.vis);addEventListener('pagehide',this.hide);
    this.pt=setInterval(()=>this.ping(),2000);this.st=setInterval(()=>{this.up=this._u/1024;this.down=this._d/1024;this._u=this._d=0},1000)}
  open(){if(this.dead||this.w&&this.w.readyState<2)return;return this.first=new Promise(done=>{const w=this.w=new WebSocket(this.url);let said=0;const fin=v=>{if(!said){said=1;done(v)}};const to=setTimeout(()=>{fin(false);try{w.close()}catch(e){}},9000);this.n.status(this.tries?'reconnecting':'connecting');
    w.onopen=()=>{this.send(['j',{v:WIRE,key:secret(),pl:this.n.place,room:this.room,tok:this.tok,ver:this.ver,hid:document.hidden?1:0}])};w.onmessage=e=>{this._d+=e.data.length;let m;try{m=JSON.parse(e.data)}catch(x){return}if(m[0]=='w'){clearTimeout(to);this.welcome(m[1]);fin(true)}else this.got(m)};
    w.onclose=()=>{clearTimeout(to);if(this.w!==w)return;this.ready=false;fin(false);if(this.dead)return;const d=Math.min(15000,400*2**this.tries++)*(.7+Math.random()*.6);this.n.status('reconnecting',Math.round(d));this.rt=setTimeout(()=>this.open(),d);if(!this.gt)this.gt=setTimeout(()=>this.n._alone(),16000)};w.onerror=()=>{}})}
  send(m){const w=this.w;if(!w||w.readyState!=1||!this.ready&&m[0]!='j')return false;if(w.bufferedAmount>65536&&m[0]=='u')return false;const s=JSON.stringify(m);this._u+=s.length;w.send(s);return true}
  clock(){return pnow()+this.off}
  ping(n=0){this.send(['p',Math.round(pnow()*10)/10]);if(n>0)setTimeout(()=>this.ping(n-1),160)}
  welcome(o){const N=this.n,fresh=this.id!=='p'+o.id,anew=fresh||this.epoch!==o.epoch;this.ready=true;this.tries=0;clearTimeout(this.gt);this.gt=0;if(this.epoch&&this.epoch!==o.epoch){N._cut();for(const s of N.syncs.values())for(const e of s.it.values())e.tr=e.mine?null:new Track(s.kind)}this.epoch=o.epoch;this.id='p'+o.id;this.pid=o.id;this.lasting=o.pub||this.id;this.max=o.max;this.sent={};this.raws.clear();if(fresh||!this.sync||Math.abs(o.t-pnow()-this.off)>1500)this.off=o.t-pnow();this.sync=1;this.pings=[];
    N.hostId='p'+o.host;N.owners.clear();for(const[k,i]of o.own)N.owners.set(k,'p'+i);N.blobs.clear();for(const[k,b]of o.blobs)N.blobs.set(k,b);
    const L=new Set(o.peers.map(i=>'p'+i));for(const k of[...N.peers.keys()])if(!L.has(k))N.drop(k);for(const s of N.syncs.values()){for(const[k,e]of[...s.it]){const w=N.owners.get(k);if(e.mine&&!w)N.blob(k,e.meta||null);else if(!w){if(s.kind=='n'){if(o.host==o.id)s._own(k,this.id)}else s._gone(k,null)}}for(const[k,w]of N.owners)if(k[0]==s.kind)s._own(k,w);for(const[k,b]of o.blobs)if(k[0]==s.kind&&/^.\d+$/.test(k))s._meta(k,b)}
    N.once._all(o.facts.map(([k,v,by])=>[k,v,'p'+by]));for(const p of N.peers.values())p.dirty=1;this.ping(5);if(anew)N._emit('fresh');N.status('online');if(o.stale)N.status('stale')}
  got(m){const N=this.n;switch(m[0]){
    case's':{const t=m[1];for(const q of m[2])this.row(q,t);if(m[3])for(const k of m[3]){this.raws.delete(k);const s=N.syncs.get(k[0]);s?._gone(k,null);N.npcRows.delete(k)}break}
    case'e':N.fire(m[1],m[2],'p'+m[3]);break;
    case'b':{const k=m[1];m[2]==null?N.blobs.delete(k):N.blobs.set(k,m[2]);if(k[0]=='p'){const p=N.peers.get(k.split(':')[0]);if(p){p.dirty=1;p.rev[k.split(':')[1]]=(p.rev[k.split(':')[1]]|0)+1}}else N.syncs.get(k[0])?._meta(k,m[2]);break}
    case'o':N.once._set(m[1],m[2],'p'+m[3]);break;
    case'a':for(const k of m[2]){N.owners.set(k,'p'+m[1]);N.syncs.get(k[0])?._own(k,'p'+m[1])}break;
    case'H':{const was=N.host;N.hostId='p'+m[1];if(N.host!=was)N.onHost(N.host);break}
    case'-':N.drop('p'+m[1]);for(const k of N.blobs.keys())if(k.startsWith('p'+m[1]+':'))N.blobs.delete(k);break;
    case'p':{const r=pnow()-m[1];if(!(r>=0&&r<2e4))break;const L=this.pings;this.jit+=(Math.abs(r-(this.rtt||r))-this.jit)*.2;L.push([r,m[2]+r/2-pnow()]);if(L.length>8)L.shift();this.rtt=[...L].sort((a,b)=>a[0]-b[0])[L.length>>1][0];const b=L.reduce((a,b)=>b[0]<a[0]?b:a)[1],d=b-this.off;this.off+=Math.abs(d)>250||L.length<6?d:cl(d,-12,12);break}   // the quickest answer tells the time best
    case'!':this.dead=m[1]!='busy';N.status(m[1],m[2]);break}}
  row(q,t){const k=q[0],mask=q[2];let r=this.raws.get(k);r=r?r.slice():[];let j=3;for(let i=0;i<20;i++)if(mask&1<<i)r[i]=q[j++];this.raws.set(k,r);const at=t-q[1],hold=j<q.length?t-q[j]:0,N=this.n;
    if(k[0]=='p'||k[0]=='s')N._track('p'+k.slice(1),k[0],r,at,hold);else{N.syncs.get(k[0])?._row(k,r,at,hold);if(k[0]=='n'){N.npcRows.set(k,r);const h=N.peers.get(N.hostId);if(h)h.dirty=1}}}
  pub(s){const w=s.o&&s.s?[s.s[0],s.s[1]]:s.wp,on=s.on??(s.o?'s'+this.id:0),rows=[];if(s.s)rows.push(['s'+this.pid,...ShipState.pack({x:s.s[0],z:s.s[1],h:s.s[2],v:s.s[3],sail:s.s[4],dmg:s.s[5],wheel:s.s[6],flags:s.s[7]})]);rows.push(['p'+this.pid,...PlayerState.pack({...s,on},w)]);
    if(s.npc&&this.n.host&&!this.n.syncs.has('n'))s.npc.forEach((n,i)=>rows.push(['n'+i,...ShipState.pack({x:n[0],z:n[1],h:n[2],v:n[3],sail:n[4],hull:n[5],flags:n[6]})]));this.rows(rows);
    const t=pnow();if(t-(this.bt||0)<400&&!(s.ar&&s.ar.id!==this.arm))return;this.bt=t;this.arm=s.ar?.id;for(const[k,b]of Object.entries(PlayerState.blobs(s))){const j=JSON.stringify(b);if((this.sent[k]??'null')!==j&&this.send(['b',this.id+':'+k,b]))this.sent[k]=j}}
  rows(r,gone){return this.send(gone?.length?['u',Math.round(this.clock()),r,gone]:['u',Math.round(this.clock()),r])}
  ev(t,d,to,near){this.send(['e',t,d,to=='host'?-1:to?+String(to).slice(1):0,near||0])}
  close(){this.send(['x']);this.dead=true;this.ready=false;clearTimeout(this.rt);clearTimeout(this.gt);clearInterval(this.pt);clearInterval(this.st);document.removeEventListener('visibilitychange',this.vis);removeEventListener('pagehide',this.hide);try{this.w?.close()}catch(e){}}}
const cl=(x,a,b)=>x<a?a:x>b?b:x,valid=s=>s&&s.v===PROTO&&Array.isArray(s.p)&&!s.p.some(x=>!isFinite(x));

/** where the game lives on the web: a copy opened from disk goes online there */
const HOMEPORT='https://black-tide-ay5b.onrender.com';
export const Net={t:null,mode:'solo',state:'solo',note:'',peers:new Map(),blobs:new Map(),owners:new Map(),syncs:new Map(),npcRows:new Map(),hostId:null,onEvent(){},onJoin(){},onLeave(){},onHost(){},onStatus(){},_n:0,tx:0,rx:0,
  get on(){return !!this.t},get linked(){return this.mode=='ws'},get live(){return this.mode=='ws'&&!!this.t?.ready},get id(){return this.t?.id||'me'},get pid(){return this.t?.pid??onCode('s'+this.id)},
  get host(){if(!this.t||!this.t.id)return true;if(this.linked)return this.hostId==this.t.id;for(const k of this.peers.keys())if(k<this.t.id)return false;return true},
  get hostState(){if(this.linked)return this.peers.get(this.hostId);let b=null;for(const[k,p]of this.peers)if(!b||k<b[0])b=[k,p];return b?.[1]},
  /** {url,room,ver} when this page came from our server or ?server=wss://… is given, else null */
  server(){if(typeof location=='undefined')return null;const q=new URLSearchParams(location.search),m=document.querySelector('meta[name=bt-server]'),s=q.get('server');if(!m&&!s)return null;return{url:s&&/^wss?:\/\//.test(s)?s:(location.protocol=='https:'?'wss://':'ws://')+location.host+m.content,room:cleanRoom(q.get('room'))||'HAVEN',ver:s?null:m?.dataset.v}},
  /** at the start of play: on our own server you are online unless you chose to be alone last time; a file from disk is single player */
  auto(){const o=store('bt_off');return this.server()?o!='1'?this.connect('ws'):Promise.resolve(false):o=='0'?this.goOnline().then(q=>q.ok):Promise.resolve(false)},
  /** the address the player typed last, or the one this page came from */
  get address(){const s=this.server();return store('bt_server')||(s&&!/^null/.test(location.origin)?location.origin:HOMEPORT)},
  /** 'black-tide.onrender.com', 'https://x/?room=ANNE' or 'wss://x/ws' -> {url,room,http} or null */
  parse(a){try{a=String(a||'').trim();if(!a)return null;if(!/^[a-z]+:\/\//i.test(a))a=(/^(localhost|[\d.]+)(:|\/|$)/.test(a)?'http://':'https://')+a;const u=new URL(a),sec=/^(https|wss):$/.test(u.protocol);if(!/^(https?|wss?):$/.test(u.protocol)||!u.host)return null;return{url:(sec?'wss://':'ws://')+u.host+'/ws',room:cleanRoom(u.searchParams.get('room')),http:(sec?'https://':'http://')+u.host}}catch(e){return null}},
  /** Join the shared world now, with everything you have. url: a server address, or nothing for the page's own / the last one. -> {ok,why} */
  async goOnline(url,room){if(this.live&&!url)return{ok:true};const own=this.server(),q=url||!own?this.parse(url||store('bt_server')||HOMEPORT):null;if(!q&&!own)return{ok:false,why:'Type the address of a server first'};this.waking=1;if(q)try{fetch(q.http+'/health',{mode:'no-cors',cache:'no-store'}).catch(()=>{})}catch(e){}   // a sleeping server starts to wake
    const s={...own,...q};s.room=cleanRoom(room)||q?.room||own?.room||'HAVEN';if(q)s.ver=null;let ok=await this.connect('ws',s);const t=this.t;for(let i=0;!ok&&i<150&&t&&this.t===t&&!t.dead;i++){await new Promise(r=>setTimeout(r,500));ok=t.ready}this.waking=0;if(ok){store('bt_off','0');if(url)store('bt_server',String(url).trim())}else if(this.t===t&&t){const w=this.state=='connecting'||this.state=='reconnecting'?'No answer from that server':this.text();this.close();return{ok:false,why:w}}return{ok:!!ok,why:ok?'':this.why||'No answer from that server'}},
  /** Back to single player, on the spot. Everything stays as it is */
  goOffline(){store('bt_off','1');this.close();return{ok:true}},
  /** one plain sentence about the connection */
  text(){const n=this.peers.size;return{solo:'Single player',connecting:this.waking?'Waking the server. This can take a minute':'Connecting',reconnecting:this.waking?'Waking the server. This can take a minute':'Lost the line, trying again',online:this.linked?n?`Online with ${n} other${n==1?'':'s'}`:'Online':'Joined with your other tabs',stale:'Online. A newer version is ready: press F5 to load it',full:'That world is full',version:'Reload the page to play together',busy:'The server is busy',room:'That room code does not work'}[this.state]||this.state},
  _hear:new Map(),
  /** many listeners: hear('join'|'leave'|'status'|'fresh'|'@<event type>', f). An event type that is heard no longer reaches onEvent */
  hear(t,f){const L=this._hear.get(t)||[];L.push(f);this._hear.set(t,L)},_emit(t,...a){for(const f of this._hear.get(t)||[])try{f(...a)}catch(e){console.error('net '+t,e)}},
  /** my lasting number, the same every time I join. pubOf(peer) for others. byPub(pub) -> peer or undefined */
  get pub(){return this.linked?this.t?.lasting||'me':this.t?this.t.id:'me'},pubOf(p){return p&&(this.linked?this.blobs.get(p.id+':u')||p.id:p.id)},byPub(u){for(const p of this.peers.values())if(this.pubOf(p)===u)return p},nameOf(id){return id==this.id?'':String(this.peers.get(id)?.s?.n||'Captain').slice(0,24)},
  /** which map I am on. Players see each other, hear each other nearby and hit each other only on the same one */
  place:'main',setPlace(pl){if(pl===this.place||!/^(main|home:[a-z0-9]{2,12})$/.test(pl))return;this.place=pl;this.t?.send?.(['l',pl])},placeOf(p){return this.linked?this.blobs.get(p.id+':pl')||'main':p.s?.pl||'main'},
  shareUrl(){const s=this.server(),r=this.t?.room||s?.room||'HAVEN',b=s?location.origin+location.pathname:this.parse(this.address)?.http;return b?b+(r=='HAVEN'?'':'?room='+r):''},
  async connect(kind,o){this.close();try{if(kind=='tabs')this.t=new Tabs(this);else if(kind=='ws'){const s={...this.server(),...o};if(!s.url)return false;s.room=cleanRoom(s.room)||'HAVEN';this.mode='ws';const t=this.t=new WS(this,s);const r=await t.open();if(!r&&t.dead){const q=/^HAVEN(\d?)$/.exec(s.room);if(this.state=='full'&&q&&(+q[1]||1)<9)return this.connect('ws',{...s,room:'HAVEN'+((+q[1]||1)+1)});this.close(true)}return r}else if(kind=='online'){const r=await window.claude?.use?.('room');if(!r)return false;this.t=new Room(this,r)}this.mode=kind;this.status('online');return !!this.t}catch(e){this.t=null;this.mode='solo';return false}},
  close(quiet){const t=this.t;if(t?.dead)this.why=this.text();t?.close();this.t=null;for(const s of this.syncs.values())s.clear(true);this.mode='solo';this._cut();this.hostId=null;this.blobs.clear();this.owners.clear();this.npcRows.clear();if(t)this.once._all([]);if(t&&!quiet)this.status('solo')},
  /* cut off for good: carry on alone, everything is mine until the server answers again */
  _alone(){this._cut();this.hostId=this.id;for(const s of this.syncs.values())s.clear(true);this.onHost(true)},
  _cut(){for(const k of[...this.peers.keys()])this.drop(k)},
  /** solo, connecting, online, reconnecting, stale (a newer game file is up), full, version, room, busy */
  status(s,note=''){this.state=s;this.note=note;try{this.onStatus(s,note)}catch(e){}this._emit('status',s,note)},
  publish(s){if(this.t){this.tx++;this.t.pub(s)}},event(t,d,o){if(this.t){this.tx++;const to=o?.to=='host'&&!this.linked?(this.host?null:this.hostState?.id):o?.to;if(to==this.id||o?.to=='host'&&this.host)return this.fire(t,d,this.id);this.t.ev(t,d,to,o?.near)}},
  rows(r,gone){if(!this.t)return;if(this.linked)return this.t.rows(r,gone);this.t.ev('_r',[r,gone||[]])},blob(k,b){if(this.linked)this.t.send(['b',k,b]);else if(this.t)this.t.ev('_r',[[],[],[[k,b]]])},fact(k,v,claim,sec){this.t?.send?.(['o',k,v,claim?1:0,sec||0])},
  /** seconds since 1970 on the server's clock: drive waves, sun and weather from this and everyone sees the same sea */
  clock(){return this.linked&&this.t.epoch?(this.t.epoch+this.t.clock())/1000:Date.now()/1000},clockMs(){return this.linked?this.t.clock():pnow()},get ping(){return Math.round(this.t?.rtt||0)},
  stats(){const t=this.t||{};return{mode:this.mode,state:this.state,room:t.room||'',id:this.id,host:this.host,players:this.peers.size+1,ping:this.ping,jitter:Math.round(t.jit||0),up:+(t.up||0).toFixed(1),down:+(t.down||0).toFixed(1)}},
  readout(){if(!this.on)return'';const s=this.stats();return s.state!='online'&&s.state!='stale'?s.state:`${s.room||s.mode}  ${s.players} aboard${this.linked?`  ${s.ping} ms`:''}${s.host?'  host':''}`},
  _half:new Map(),_peer(id){let p=this.peers.get(id)||this._half.get(id);if(!p){const self=this;p={id,tr:{},rev:{},_s:null,dirty:1,seen:pnow(),v:{ship:{}},get s(){if(self.linked&&this.dirty){this.dirty=0;this._s=self._plain(this)}return this._s||{p:[0,0,0]}},set s(x){this._s=x}};this._half.set(id,p)}return p},
  _track(id,kind,row,t,hold){if(id==this.id)return;const p=this._peer(id);p.tr[kind]??=new Track(kind);p.tr[kind].heard(cl(this.clockMs()-t,0,1200));p.tr[kind].push(row,t,hold);p.dirty=1;p.seen=pnow();this.rx++;if(!this.peers.has(id)&&p.tr.p){this._half.delete(id);this.peers.set(id,p);this.onJoin(p);this._emit('join',p)}},
  _blob(p,k){return this.linked?this.blobs.get(p.id+':'+k):null},
  /* the latest state in the plain form that the game publishes */
  _plain(p){const s=PlayerState.unpack(p.tr.p.last,{v:PROTO}),i=this._blob(p,'id'),h=this._blob(p,'sh');s.n=typeof i?.n=='string'?i.n:'Captain';s.l=i?.l|0;s.il=Array.isArray(i?.il)?i.il:[];s.c=Array.isArray(h?.c)?h.c:[];s.o=s.on=='s'+p.id?1:0;if(s.on&&!s.o){s.wx=p.tr.p.last[0]*4;s.wz=p.tr.p.last[1]*4}for(const k of['ar','lk','of'])s[k]=this._blob(p,k)||null;s.fit=h?.fit||null;s.mt=+h?.mt||0;s.cl=typeof h?.cl=='string'?h.cl:'';for(const k of['mu','hm'])s[k]=this._blob(p,k)||null;if(p.tr.s){const q=ShipState.unpack(p.tr.s.last);s.s=[q.x,q.z,q.h,q.v,q.sail,q.dmg,q.wheel,q.flags]}
    if(p.id==this.hostId&&this.npcRows.size){s.npc=[];for(const[k,r]of this.npcRows){const q=ShipState.unpack(r);s.npc[+k.slice(1)]=[q.x,q.z,q.h,q.v,q.sail,q.hull,q.flags]}}return s},
  /** smooth state for drawing this frame: {on,p,b,r,pose,flags,h,ly,lp,n,l,c,il,ar,lk,of,fit, ship:{x,z,h,v,sail,dmg,wheel,flags}|null}. The same object each time */
  view(id,dt=.016){const p=this.peers.get(id);if(!p?.tr.p||this.placeOf(p)!=this.place)return null;const now=this.clockMs(),v=p.v,r=p.tr.p.sample(now,dt);if(!r)return null;PlayerState.unpack(r,v);const s=p.s;for(const k of['n','l','c','il','ar','lk','of','fit','cl','mu','hm'])v[k]=s[k];v.o=v.on=='s'+id?1:0;v.wx=r[0]*4;v.wz=r[1]*4;const q=p.tr.s?.sample(now,dt);v.ship=q?ShipState.unpack(q,p._sh??={}):null;v.age=now-p.tr.p.at;return v},
  recv(id,s){if(!valid(s))return;this.rx++;let p=this.peers.get(id);if(!p){p=this._peer(id);p.s=s;this._half.delete(id);this.peers.set(id,p);this.onJoin(p);this._emit('join',p);if(this.syncs.size)for(const y of this.syncs.values()){const m=[];for(const[k,e]of y.it)if(e.mine)m.push([k,e.meta||null]);if(m.length)this.t.ev('_r',[[],[],m])}if(this.host)for(const[k,f]of this.once.m)this.event('_o',[k,f.v])}p.s=s;p.seen=pnow();
    try{(p.tr.p??=new Track('p')).push(PlayerState.pack({...s,on:s.on??(s.o?'s'+id:0)},s.o&&s.s?[s.s[0],s.s[1]]:s.wp),p.seen);if(Array.isArray(s.s))(p.tr.s??=new Track('s')).push(ShipState.pack({x:s.s[0],z:s.s[1],h:s.s[2],v:s.s[3],sail:s.s[4],dmg:s.s[5],wheel:s.s[6],flags:s.s[7]}),p.seen)}catch(e){}},
  fire(t,d,id){this.rx++;try{if(t=='_o'){if(Array.isArray(d)&&typeof d[0]=='string')this.once._set(d[0],d[1],id);return}
    if(t=='_r'){if(!Array.isArray(d))return;for(const[k,b]of d[2]||[]){this.owners.set(k,id);this.blobs.set(k,b);this.syncs.get(k[0])?._meta(k,b)}for(const q of d[0]||[]){const k=q[0];this.owners.set(k,id);const s=this.syncs.get(k[0]);if(s&&q.every((x,i)=>!i||isFinite(x))){const e=s.it.get(k);if(e?.mine&&!(id<this.id))continue;if(e&&e.own!=id)s._own(k,id);s._row(k,q.slice(1),pnow())}}for(const k of d[1]||[])this.syncs.get(k[0])?._gone(k,null);return}
    if(t=='dmg'){if(Array.isArray(d))this.syncs.get(String(d[0])[0])?._hit(d[0],d[1],d[2],id);return}if(t=='die'){if(Array.isArray(d)){const s=this.syncs.get(String(d[0])[0]);if(s&&s.owner(d[0])==id)s._gone(d[0],d[1]||{},true)}return}
    if(this.acts._fire(t,d,id))return;if(this._hear.get('@'+t)){this._emit('@'+t,d,id);return}this.onEvent(t,d,id)}catch(e){console.error('net event',t,e)}},
  drop(id){const p=this.peers.get(id);if(p){this.peers.delete(id);this.onLeave(p);this._emit('leave',p);if(!this.linked&&this.t&&this.host)for(const s of this.syncs.values())for(const[k,e]of s.it)if(e.own==id)s._own(k,this.id)}},
  prune(){const n=pnow();if(this.mode=='tabs')for(const[k,p]of this.peers)if(n-p.seen>6000)this.drop(k)}};
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k)||'';localStorage.setItem(k,v)}catch(e){return''}};
/* made once per browser. Only the server sees it; others see a number made from it */
let sec_='';const secret=()=>{if(sec_)return sec_;sec_=store('bt_key');if(sec_.length<12){sec_=(globalThis.crypto?.randomUUID?.()||rid()+rid()+rid()).slice(0,40);store('bt_key',sec_)}return sec_};
Net.once=new Once(Net);Net.acts=new Acts(Net);
