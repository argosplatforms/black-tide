/* Rules that several players share. No game code and no drawing in here; everything also works alone.
 *   Caps    who owns an island, how far a landing has got, who earns from it
 *   Duel    ask, accept, count down, fight to the last breath, nobody dies
 *   Crew    a party of up to eight with a leader
 *   Pipes   a private line between two players for a mini-game, with dice the server throws */
const cl=(x,a,b)=>x<a?a:x>b?b:x,str=(s,n=24)=>typeof s=='string'?s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,n):'';
class Hooks{h={};on(h){Object.assign(this.h,h);return this}say(k,...a){try{this.h[k]?.(...a)}catch(e){console.error('rules '+k,e)}}}

/* fact cap:<island> = {o: owner's lasting number, n: his name, c: crew id or 0, g: his colour, t: since (seconds), x: extra}
 * fact try:<island> = {o,n,k 0..1}: somebody is raising his colours there. It fades by itself when he stops */
export class Caps extends Hooks{
  /** o: {crew:()=>crewId|0, name:()=>string, col:()=>number, need: seconds on the spot} */
  constructor(net,o={}){super();Object.assign(this,{net,o,need:o.need||120,p:null,acc:0,at:new Map()});
    net.once.on('cap:',(k,v,by,isNew)=>{const i=k.slice(4),was=this.was.get(i),r=this._ok(v);this.was.set(i,r);if(isNew&&(was?.o!==r?.o))this.say('change',i,r?this.owner(i):null,was||null);if(isNew&&was&&this._ours(was)&&r&&!this._ours(r))this.say('lost',i,r.n)});
    net.once.on('try:',(k,v)=>{const i=k.slice(4),r=v&&this._ok(v);if(!r||!this._ours(this.was.get(i))||this._ours(r))return;const t=net.clock();if(t-(this.at.get(i)||-1e9)>60)this.say('attack',i,r.n,cl(+v.k||0,0,1));this.at.set(i,t)})}
  was=new Map()
  _ok(v){return v&&typeof v=='object'&&typeof v.o=='string'?{o:v.o.slice(0,40),n:str(v.n)||'Captain',c:typeof v.c=='string'?v.c:0,g:v.g|0,t:+v.t||0,x:v.x}:null}
  _ours(r){return !!r&&(r.o===this.net.pub||!!r.c&&r.c===(this.o.crew?.()||0))}
  /** null, or {id,name,crew,col,since,mine,ours,peer} */
  owner(isl){const r=this._ok(this.net.once.get('cap:'+isl));return r?{id:r.o,name:r.n,crew:r.c,col:r.g,since:r.t,extra:r.x,mine:r.o===this.net.pub,ours:this._ours(r),peer:this.net.byPub(r.o)}:null}
  /** every island that pays me: names */
  ours(){const L=[];for(const k of this.net.once.m.keys())if(k.startsWith('cap:')&&this._ours(this._ok(this.net.once.get(k))))L.push(k.slice(4));return L}
  _rec(x){return{o:this.net.pub,n:this.o.name?.()||'Captain',c:this.o.crew?.()||0,g:this.o.col?.()|0,t:Math.round(this.net.clock()),...(x!==undefined?{x}:{})}}
  /** Call every frame with the island whose spot I stand on, or null. s: {foes: enemies left on the spot, rivals: other players on it who are not my crew}
   *  -> null, or {isl,k 0..1,left seconds,state:'ours'|'taking'|'contested'|'cleared first',owner} for the bar at the top of the screen */
  tick(isl,s,dt){const N=this.net,p=this.p;
    if(!isl){if(p&&(p.k-=dt/this.need*2)<=0||p&&!p.k)this._stop();return null}
    const ow=this.owner(isl);if(ow?.ours){if(p?.isl==isl)this._stop();return{isl,k:1,left:0,state:'ours',owner:ow}}
    if(p&&p.isl!=isl)this._stop();const q=this.p??={isl,k:0,s:0};let st='taking';if(s?.foes>0)st='foes';else if(s?.rivals>0)st='contested';else q.k=Math.min(1,q.k+dt/this.need);
    const m=N.once.get('try:'+isl);if(m&&m.o!==N.pub&&m.c&&m.c===(this.o.crew?.()||0)&&+m.k>q.k)q.k=cl(+m.k,0,.99);   // crew mates raise one flag together
    if((q.s-=dt)<=0&&(!m||m.o===N.pub)){q.s=3;N.once.set('try:'+isl,{o:N.pub,n:this.o.name?.()||'Captain',c:this.o.crew?.()||0,k:Math.round(q.k*100)/100},12)}
    if(q.k>=1&&!q.w){q.w=1;this.take(isl).then(y=>{q.w=0;if(!y)q.k=.9;else{this._stop();this.say('taken',isl,this.owner(isl),ow)}})}
    return{isl,k:q.k,left:Math.ceil((1-q.k)*this.need),state:st,owner:ow}}
  _stop(){const p=this.p;this.p=null;if(p&&this.net.once.get('try:'+p.isl)?.o===this.net.pub)this.net.once.set('try:'+p.isl,null)}
  /** the game keeps its own clock on the spot: say how far I am, so the owner hears of it (null when I stop) */
  show(isl,k){const N=this.net,p=this.p;if(!isl||p&&p.isl!=isl){if(p)this._stop();if(!isl)return}const q=this.p??={isl,k:0,s:0};q.k=k;const t=N.clock();if(t-q.s>=3){q.s=t;N.once.set('try:'+isl,{o:N.pub,n:this.o.name?.()||'Captain',c:this.o.crew?.()||0,k:Math.round(k*100)/100},12)}}
  /** somebody else at work there: {name,k} or null */
  attempt(isl){const v=this.net.once.get('try:'+isl);return v&&v.o!==this.net.pub?{name:str(v.n)||'Captain',k:cl(+v.k||0,0,1),ours:!!v.c&&v.c===(this.o.crew?.()||0)}:null}
  /** make it mine now (tick does this by itself). Resolves true when the room agrees */
  async take(isl,x){const N=this.net,k='cap:'+isl,r=this._rec(x);if(!this.owner(isl))return N.once.claim(k,r);if(!N.live){N.once.set(k,r);return true}N.once.set(k,r);await new Promise(q=>setTimeout(q,Math.min(1200,200+N.ping*2)));return this.owner(isl)?.mine||false}
  /** change the extra data others see (guards, gear) */
  put(isl,x){const o=this.owner(isl);if(o?.mine)this.net.once.set('cap:'+isl,{...this.net.once.get('cap:'+isl),c:this.o.crew?.()||0,x})}
  give(isl){if(this.owner(isl)?.mine)this.net.once.set('cap:'+isl,null)}
  /** my saved islands on joining a room. conflict(isl,owner): somebody else holds it there */
  async bring(names,x,conflict){for(const n of names){const y=this.owner(n)?.mine||await this.net.once.claim('cap:'+n,this._rec(x?.(n)));if(!y)conflict?.(n,this.owner(n))}}
  /** gold earned since the last call, whole numbers. rate(isl,owner) = gold a minute. A crew's island pays every member who is here an equal part */
  income(dt,rate,crewHere=1){let g=0;for(const i of this.ours()){const o=this.owner(i);g+=rate(i,o)/(o.crew&&o.crew===(this.o.crew?.()||0)?Math.max(1,crewHere):1)}this.acc+=g*cl(dt,0,5)/60;const w=Math.floor(this.acc);this.acc-=w;return w}
}

/* ['du',[op,x]] straight to the other: ask, yes, no, lost, away, busy */
export class Duel extends Hooks{
  st='';id=null;t=0;
  constructor(net,o={}){super();this.net=net;this.o=o;net.hear('@du',(d,id)=>this._got(d,id));net.hear('leave',p=>{if(p.id==this.id)this._end(this.st=='fight',"left")})}
  /** is this player fair game for me because of a duel? */
  with(id){return this.st=='fight'&&this.id===id}
  get busy(){return this.st=='count'||this.st=='fight'}
  _tx(op,x){this.net.event('du',[op,x||0],{to:this.id})}
  ask(id){if(this.busy)return'You are in a duel already';if(!this.net.peers.has(id))return'He is not here';const why=this.o.can?.(id);if(why)return why;this.id=id;this.st='asked';this.t=30;this._tx('ask');return''}
  answer(yes){if(this.st!='offer')return;if(yes){const why=this.o.can?.(this.id);if(why){this._tx('no');this.st='';this.say('note',why);return}this._tx('yes');this._go()}else{this._tx('no');this.st=''}}
  _go(){this.st='count';this.t=3.999;this.n=0;this.say('start',this.id)}
  _got(d,id){if(!Array.isArray(d))return;const op=d[0];if(op=='ask'){if(this.busy||this.st=='offer'&&this.id!=id){this.net.event('du',['busy',0],{to:id});return}if(this.st=='asked'&&this.id==id){this._tx('yes');this._go();return}this.id=id;this.st='offer';this.t=30;this.say('offer',id)}
    else if(id!=this.id)return;else if(op=='yes'&&this.st=='asked')this._go();else if((op=='no'||op=='busy')&&this.st=='asked'){this.st='';this.say('note',op=='no'?'He turned the duel down':'He is busy')}else if(op=='lost'&&this.busy)this._end(true);else if(op=='away'&&this.busy)this._end(false,'far')}
  _end(won,why=''){if(!this.st)return;const b=this.busy,id=this.id;this.st='';this.id=null;if(b)this.say('end',won,id,why)}
  /** damage from him while I have hp left -> the damage that may land. It never takes the last point; then I have lost */
  hurt(d,hp){if(hp-d>1)return d;this._tx('lost');this._end(false);return Math.max(0,hp-1)}
  quit(){if(this.busy){this._tx('lost');this._end(false,'gave up')}}
  /** dist: metres between us */
  tick(dt,dist=0){if(!this.st)return;this.t-=dt;if(this.st=='count'){const n=Math.ceil(this.t-1);if(n!=this.n&&n>=0){this.n=n;this.say('count',n)}if(this.t<=1)this.st='fight',this.far=0}else if(this.st=='fight'){this.far=dist>45?(this.far||0)+dt:0;if(this.far>4){this._tx('away');this._end(false,'far')}}else if(this.t<=0){this.st='';this.say('note','No answer')}}
}

/* fact pty:<crew id> = {l: leader's number, m: [[number,name],...]}. The leader writes it. ['cr',[op,crew id,x]] carries invitations */
export class Crew extends Hooks{
  id=0;offer=null;
  constructor(net,o={}){super();this.net=net;this.o=o;net.hear('@cr',(d,id)=>this._got(d,id));net.once.on('pty:',(k,v,by,isNew)=>{const i=k.slice(4),me=net.pub;if(v&&this._has(v,me)){if(!this.id||this.id==i){const a=this.names;this.id=i;this.keep={id:i,l:v.l,m:v.m};const b=this.names;this.say('change',b,a)}}else if(i==this.id&&net.on){this.id=0;if(v)this.keep=null;this.say('change',[],null);this.say('note',v?'You are no longer in the crew':'The crew has broken up')}});
    net.hear('fresh',()=>{const k=this.keep;if(k&&k.l===net.pub&&!net.once.has('pty:'+k.id))setTimeout(()=>{if(!this.id&&net.live){this.id=k.id;this._write(k.m,k.l)}},400)});net.hear('status',s=>{if(s=='solo'){const h=this.id;this.id=0;this.offer=this.keep=null;if(h)this.say('change',[],null)}})}
  _me(){return str(this.o.name?.())||'Captain'}  _has(v,u){return Array.isArray(v?.m)&&v.m.some(q=>q?.[0]===u)}
  get rec(){const v=this.id?this.net.once.get('pty:'+this.id):null;return v&&Array.isArray(v.m)?v:null}
  get names(){return this.members.map(m=>m.name)}
  /** [{id lasting number,name,me,lead,peer (undefined when away)}] */
  get members(){const v=this.rec;return v?v.m.slice(0,8).filter(q=>Array.isArray(q)&&typeof q[0]=='string').map(q=>({id:q[0],name:str(q[1])||'Captain',me:q[0]===this.net.pub,lead:q[0]===v.l,peer:this.net.byPub(q[0])})):[]}
  get here(){return this.members.filter(m=>m.me||m.peer).length||1}
  get leader(){return !!this.rec&&this.rec.l===this.net.pub}
  has(id){const p=this.net.peers.get(id);return !!p&&!!this.rec&&this._has(this.rec,this.net.pubOf(p))}
  _write(m,l){this.net.once.set('pty:'+this.id,m.length?{l,m}:null)}
  invite(id){const N=this.net;if(!N.on)return'You are in single player';if(!N.peers.has(id))return'Nobody of that name is here';if(this.has(id))return'Already in your crew';if((this.rec?.m.length||1)>=8)return'The crew is full';if(!this.id){this.id=N.pub+Math.random().toString(36).slice(2,6);this._write([[N.pub,this._me()]],N.pub)}N.event('cr',['inv',this.id,this._me()],{to:id});return''}
  answer(yes){const o=this.offer;this.offer=null;if(!o)return;if(yes&&this.id)this.leave();this.net.event('cr',[yes?'yes':'no',o.crew,this._me()],{to:o.from})}
  _got(d,id){const N=this.net;if(!Array.isArray(d)||typeof d[1]!='string')return;const p=N.peers.get(id),u=N.pubOf(p),v=this.rec;if(!p)return;
    if(d[0]=='inv'){if(this.offer||this.id==d[1])return;this.offer={crew:d[1].slice(0,24),from:id,t:N.clock()};this.say('offer',id,this.id?1:0)}
    else if(d[1]!=this.id||!v)return;
    else if(d[0]=='yes'||d[0]=='add'){const who=d[0]=='add'&&Array.isArray(d[2])?[str(d[2][0],40),str(d[2][1])]:[u,str(d[2])||'Captain'];if(d[0]=='add'&&!this._has(v,u))return;if(v.l===N.pub){if(v.m.length<8&&!this._has(v,who[0]))this._write([...v.m,who],v.l)}else{const L=N.byPub(v.l);if(L)N.event('cr',['add',this.id,who],{to:L.id});else this._write([...v.m,who],N.pub)}}
    else if(d[0]=='no')this.say('note',N.nameOf(id)+' said no');
    else if(d[0]=='bye'&&v.l===N.pub)this._write(v.m.filter(q=>q[0]!==u),v.l)}
  leave(){const v=this.rec;if(!v){this.id=0;return}const N=this.net,rest=v.m.filter(q=>q[0]!==N.pub),n=rest.find(q=>N.byPub(q[0]))||rest[0],i=this.id;this.id=0;this.keep=null;N.once.set('pty:'+i,rest.length>1?{l:v.l===N.pub?n[0]:v.l,m:rest}:null);this.say('change',[],null)}
  kick(pub){const v=this.rec;if(v&&v.l===N_(this)&&pub!==v.l)this._write(v.m.filter(q=>q[0]!==pub),v.l)}
  lead(pub){const v=this.rec;if(v&&v.l===N_(this)&&this._has(v,pub))this._write(v.m,pub)}
  /** now and then: when the leader is gone the first who is here takes over; who is away for five minutes is struck off; a crew of one is none */
  tick(dt){if((this.s=(this.s||0)-dt)>0)return;this.s=2;const v=this.rec,N=this.net;if(this.offer&&N.clock()-this.offer.t>30)this.offer=null;if(!v)return;const L=this.members;if(!L.find(m=>m.lead&&(m.me||m.peer))){this.gone=(this.gone||0)+2;if(this.gone>8&&L.find(m=>m.me||m.peer)?.me)this._write(v.m,N.pub)}else this.gone=0;
    if(this.leader){const A=this.aw??=new Map();for(const m of L){if(m.me||m.peer)A.delete(m.id);else{const t=(A.get(m.id)||0)+2;A.set(m.id,t);if(t>300)this._write(v.m.filter(q=>q[0]!==m.id),v.l)}}}}
}
const N_=c=>c.net.pub;

/* ['gm',[game id, op, x]]: ask {name,stake}, yes, no, msg, end */
export class Pipes extends Hooks{
  constructor(net,o={}){super();this.net=net;this.o=o;this.m=new Map();net.hear('@gm',(d,id)=>this._got(d,id));net.hear('@rn',(d,id)=>{const p=Array.isArray(d)&&this.m.get(d[0]);if(p&&(id==p.peer||id==net.id)){const w=p._w.shift();if(w)w(d[2]|0);else p._r.push(d[2]|0)}});net.hear('leave',p=>{for(const q of[...this.m.values()])if(q.peer==p.id)this._shut(q,'left')})}
  /** Challenge somebody. Resolves to the line, or null when he says no, is busy or does not answer in 30 s */
  game(id,name,stake=0,opt){const N=this.net;if(!N.peers.has(id))return Promise.resolve(null);const g=Math.random().toString(36).slice(2,12);return new Promise(r=>{const p=this._mk(g,id,str(name,20),Math.max(0,Math.round(+stake||0)),0,opt);p._ask=v=>{p._ask=null;clearTimeout(to);if(!v)this.m.delete(g);r(v?p:null)};const to=setTimeout(()=>p._ask?.(false),31000);N.event('gm',[g,'ask',{n:p.name,s:p.stake,o:opt}],{to:id})})}
  _mk(id,peer,name,stake,seat,opt){const N=this.net,S=this,p={id,peer,name,stake,seat,opt,open:true,who:N.nameOf(peer),_w:[],_r:[],_q:[],_f:null,
      /** anything small and plain */
      send(x){if(p.open)N.event('gm',[id,'msg',x],{to:peer})},
      /** what he sends. Nothing is lost when this is set late */
      on(f){p._f=f;while(p._q.length)f(p._q.shift())},onClose:null,
      /** a number 0..max-1 thrown by the server; both sides get the same one. The one in turn calls roll(max), the other calls roll() and waits */
      roll(max){return new Promise(r=>{if(p._r.length)return r(p._r.shift());p._w.push(r);if(max){if(N.linked)N.event('rn',[id,max],{to:peer});else{const v=Math.random()*max|0;N.event('rn',[id,max,v],{to:peer});N.fire('rn',[id,max,v],N.id)}}})},
      close(){if(p.open){N.event('gm',[id,'end',0],{to:peer});S._shut(p,'')}}};this.m.set(id,p);return p}
  _shut(p,why){if(!p.open)return;p.open=false;this.m.delete(p.id);p._ask?.(false);try{p.onClose?.(why)}catch(e){console.error(e)}}
  _got(d,id){if(!Array.isArray(d)||typeof d[0]!='string'||d[0].length>16)return;const[g,op,x]=d,p=this.m.get(g);
    if(op=='ask'){if(p||this.offer||this.m.size>3||!x){this.net.event('gm',[g,'no',0],{to:id});return}this.offer={g,from:id,name:str(x.n,20)||'game',stake:cl(Math.round(+x.s||0),0,1e6),opt:x.o};const o=this.offer;setTimeout(()=>{if(this.offer===o)this.answer(false)},30000);this.say('offer',this.offer)}
    else if(!p||p.peer!=id)return;else if(op=='yes')p._ask?.(true);else if(op=='no')p._ask?.(false);else if(op=='msg')p._f?p._f(x):p._q.length<50&&p._q.push(x);else if(op=='end')this._shut(p,'closed')}
  answer(yes){const o=this.offer;this.offer=null;if(!o)return;this.net.event('gm',[o.g,yes?'yes':'no',0],{to:o.from});if(yes)this.say('start',this._mk(o.g,o.from,o.name,o.stake,1,o.opt))}
}
