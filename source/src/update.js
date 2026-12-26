/* Newer versions of the game, and where the Windows app is. The page carries the version the site gave it (meta bt-server, data-v); /health names the one the site has now. */
const own=()=>document.querySelector('meta[name=bt-server]')?.dataset.v||null,web=/^https?:$/.test(location.protocol);
let next=null,busy=0;
export const UPD={
  /** inside the Windows app */
  app:/Electron\//.test(navigator.userAgent),
  exe:(own()&&web?location.origin:'https://black-tide-ay5b.onrender.com')+'/download',
  /** /play always comes straight from the site: the app keeps a copy of the plain address and would show that one again */
  go(){location.replace(this.app?'/play'+location.search:location.pathname+location.search)},
  async ask(){if(!own()||busy)return next;busy=1;try{const v=(await(await fetch('/health',{cache:'no-store'})).json()).version;next=v&&v!==own()?v:null}catch(e){}busy=0;return next},
  /** found: tell him. playing(): never reload under somebody's hands. On the title screen, untouched, it goes by itself, once per version */
  watch(found,playing){if(!own())return;let hands=false;for(const k of['pointerdown','keydown'])addEventListener(k,()=>{hands=true},{capture:true,once:true});
    const look=async()=>{const v=await this.ask();if(!v)return;found(v);let b='1';try{b=sessionStorage.getItem('bt_upd')}catch(e){}if(!hands&&!playing()&&b!==v){try{sessionStorage.setItem('bt_upd',v)}catch(e){return}this.go()}};look();setInterval(look,120000)}};
