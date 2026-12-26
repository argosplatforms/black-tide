// Work kept out of the frame.
//  1. JOBS: one queue on this thread. Whatever is heavy but not urgent runs here in slices, a few milliseconds a frame, less when the frame is already late.
//  2. FORGE: a second thread. It runs a copy of this same script and builds the bodies and clothes of people, so nobody is ever sewn together in the middle of a frame.
/* the text of the running script; only the element is kept, the text is read once when the thread starts */
const EL=typeof document!=='undefined'&&document.currentScript||null;
export const inForge=!!globalThis.__btForge;
const now=()=>performance.now();
// ---------------------------------------------------------------- 1. the queue
const Q=[[],[],[]];
export const JOBS={spent:0,worst:0,
  /** f: a function, or a generator that yields where it can be interrupted. pri 0 = soon, 1 = normal, 2 = whenever there is room */
  add(f,pri=1){Q[pri].push(f);return f},
  get size(){return Q[0].length+Q[1].length+Q[2].length},
  /** ms: what this frame can spare. A plain function runs whole, so keep those short */
  run(ms){const t0=now();for(let p=0;p<3;p++){const q=Q[p];while(q.length){if(now()-t0>=ms)return;const f=q[0];try{if(typeof f==='function'){q.shift();const g=f();if(g&&typeof g.next==='function')q.unshift(g)}else if(f.next().done)q.shift()}catch(e){if(q[0]===f)q.shift();console.error('job',e)}}}},
  /** all of it, now (loading screen) */
  flush(){while(this.size)this.run(1e9)}};
// ---------------------------------------------------------------- 2. the other thread
/* a page without a page: the shared modules draw a few pictures when they load, and nobody looks at them over there */
const STAGE=`self.__btForge=1;self.window=self;{const c=new Proxy(function(){},{get:(t,k)=>k==='getImageData'||k==='createImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(4*Math.max(1,(w||x)*(h||y)))}):k===Symbol.toPrimitive?()=>0:c,set:()=>true,apply:()=>c}),e=()=>({getContext:()=>c,width:1,height:1,style:{},dataset:{},children:[],classList:{toggle(){},add(){},remove(){},contains(){return false}},appendChild(){},append(){},remove(){},addEventListener(){},querySelector:()=>e(),querySelectorAll:()=>[],setAttribute(){},set innerHTML(v){}});self.document={createElement:e,createElementNS:e,getElementById:e,addEventListener(){},querySelector:e,querySelectorAll:()=>[],head:e(),body:e(),documentElement:e(),fonts:{load(){},ready:Promise.resolve(),add(){}}};self.localStorage??={getItem(){return null},setItem(){},removeItem(){}};self.innerWidth=self.innerHeight=1}\ntry{`;
/* wk: the threads, each {w,up,job}. How many: half of what the machine has, four at the most; each is a copy of the script with its own memory */
let wk=[],seq=0,put=null,dead=false,url=null;const want=new Map(),L=[[],[],[]];
const COUNT=()=>{const n=navigator.hardwareConcurrency||4,m=navigator.deviceMemory||8;return m<4?1:n>=12?4:n>=8?3:n>=4?2:1};
const next=()=>{for(const q of L){const j=q.shift();if(j)return j}return null};
const feed=()=>{for(const t of wk){if(!t.up||t.job)continue;const j=next();if(!j)return;t.job=j;t.w.postMessage({id:j.id,k:j.k,a:j.a})}};
const end=(j,ok)=>{want.delete(j.key);for(const f of j.f)f(ok)};
function drop(t,why){try{t.w.terminate()}catch(e){}wk=wk.filter(x=>x!==t);const j=t.job;t.job=null;if(j)end(j,false);if(wk.length){feed();return}if(dead)return;dead=true;FORGE.up=false;console.warn('no second thread:',why);const A=[...want.values()];for(const q of L)q.length=0;for(const j of A)end(j,false)}
export const FORGE={up:false,ms:0,n:0,
  get on(){return wk.length>0&&!dead},
  get idle(){return !want.size},
  get threads(){return wk.length},
  /** recv(k,args,data): what to do with a finished piece on this thread */
  start(recv){put=recv;const src=globalThis.__btSrc||EL?.textContent;if(wk.length||dead||!src||typeof Worker==='undefined')return false;
    try{url=URL.createObjectURL(new Blob([STAGE,src,'\n}catch(e){if(e!==self.__btStop)throw e}'],{type:'text/javascript'}));for(let i=COUNT();i--;)this._one();return true}catch(e){dead=true;console.warn('no second thread:',e.message);return false}},
  _one(){const t={w:new Worker(url),up:false,job:null};wk.push(t);
      t.w.onmessage=({data:d})=>{if(d.up){t.up=FORGE.up=true;if(url&&wk.every(x=>x.up)){URL.revokeObjectURL(url);url=null}feed();return}if(d.fail){drop(t,d.fail);return}const j=t.job;t.job=null;if(j&&j.id===d.id){let ok=!d.err;if(ok){FORGE.ms+=d.ms;FORGE.n++;try{put(j.k,j.a,d.o)}catch(e){ok=false;console.error('forge',e)}}else console.warn('forge',j.key,d.err);end(j,ok)}feed()};
      t.w.onerror=e=>{e.preventDefault?.();drop(t,e.message||'error')}},
  /** ask for one piece. pri 0 = he is about to see it. Resolves true when it is here, false when it has to be made the old way */
  ask(k,a,key,pri=1){let j=want.get(key);if(!j){if(!this.on)return Promise.resolve(false);j={id:++seq,k,a,key,pri,f:[]};want.set(key,j);L[pri].push(j)}else if(pri<j.pri){const q=L[j.pri],i=q.indexOf(j);if(i>=0){q.splice(i,1);j.pri=pri;L[pri].push(j)}}const p=new Promise(r=>j.f.push(r));feed();return p},
  /** nothing left to sew: the threads and their memory (over 100 MB each) go; whatever is asked for after that is made the old way. keep: so many stay for now */
  close(keep=0){const go=()=>{if(!wk.length)return;if(this.idle){for(const t of wk.splice(keep))try{t.w.terminate()}catch(e){}if(!wk.length){this.up=false;dead=true}}else setTimeout(go,2000)};setTimeout(go,2000)},
  /** give a waiting piece back to this thread (loading screen: all threads eat from the same list) */
  take(pri=2){for(let p=2;p>=0;p--){if(p>pri)continue;const j=L[p].pop();if(j)return j}return null},done:end,asked:key=>want.has(key),waits:pri=>{let n=0;for(const j of want.values())if(j.pri<=pri)n++;return n}};
/** the other side. make(k,args) -> plain data; buffers: list for the hand-over */
export function forgeMain(ready,make){const T=v=>{const s=new Set();const w=o=>{if(!o||typeof o!=='object')return;if(ArrayBuffer.isView(o)){s.add(o.buffer);return}for(const k in o)w(o[k])};w(v);return[...s]};
  self.onmessage=({data:d})=>{const t=now();try{const o=make(d.k,d.a);postMessage({id:d.id,o,ms:now()-t},T(o))}catch(e){postMessage({id:d.id,err:String(e?.stack||e).slice(0,400)})}};
  ready().then(()=>postMessage({up:1}),e=>postMessage({fail:String(e?.stack||e).slice(0,400)}));
  /* nothing below this line of the script belongs to a thread without a screen */self.__btStop=new Error('forge');throw self.__btStop}
