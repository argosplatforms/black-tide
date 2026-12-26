// The one screen that explains a loss: what happened, what it cost, where you wake up, and what you can do about it.
const D=document,esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const CSS=`#loss{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:radial-gradient(ellipse at center,rgba(8,5,4,.62),rgba(5,3,2,.94) 78%);opacity:0;pointer-events:none;transition:opacity .7s}#loss.on{opacity:1;pointer-events:auto}
#loss .b{width:min(560px,88vw);text-align:center;padding:34px 40px 32px;background:rgba(17,14,11,.94);border:1px solid rgba(224,172,77,.45);border-radius:12px;box-shadow:0 24px 70px rgba(0,0,0,.6);transform:translateY(12px);transition:transform .7s}#loss.on .b{transform:none}
#loss h1{font:400 clamp(38px,4.6vw,58px)/1 "IM Fell English SC",Georgia,serif;color:#f6e3b4;margin:0 0 8px}#loss.red h1{color:#ff9b86}#loss p{font:400 20px/1.35 "IM Fell English",Georgia,serif;color:#e9dcc0;margin:0 0 16px}
#loss dl{display:grid;grid-template-columns:1fr auto;gap:9px 20px;margin:0 0 22px;padding:14px 0;border-top:1px solid rgba(224,172,77,.28);border-bottom:1px solid rgba(224,172,77,.28);text-align:left;font:400 19px/1.25 "IM Fell English",Georgia,serif;color:#f3ead6}#loss dd{margin:0;color:#ffd37a;text-align:right}#loss dd.g{color:#a9e29a}
#loss .a{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}#loss button{min-height:48px;padding:9px 22px 11px;border-radius:8px;border:1px solid rgba(224,172,77,.5);background:rgba(255,236,190,.07);color:#f3ead6;font:400 19px/1.1 "IM Fell English SC",Georgia,serif;cursor:pointer}#loss button.m{background:#e0ac4d;color:#1c1209}#loss button:hover{filter:brightness(1.14)}#loss button:focus-visible{outline:2px solid #fff;outline-offset:2px}#loss button[disabled]{opacity:.4;cursor:default}#loss small{display:block;margin-top:14px;font:400 16px/1.3 "IM Fell English",Georgia,serif;color:#cdbd9a}
@media(prefers-reduced-motion:reduce){#loss,#loss .b{transition:none}}`;
let el=null,cur=null;addEventListener('keydown',e=>{if(lossKey(e))e.stopImmediatePropagation()},true);
export const lossOpen=()=>!!cur;
/** o={title,why,rows:[[label,value,good]],acts:[{t,f,m,off}],note,red}. Enter or Space presses the main button */
export function lossShow(o){if(!el){const s=D.createElement('style');s.textContent=CSS;D.head.appendChild(s);el=D.createElement('div');el.id='loss';el.setAttribute('role','dialog');D.body.appendChild(el)}
  cur=o;o.at=performance.now();el.className=o.red?'red':'';el.innerHTML=`<div class="b"><h1>${esc(o.title)}</h1><p>${esc(o.why||'')}</p>${o.rows?.length?`<dl>${o.rows.map(([a,b,g])=>`<dt>${esc(a)}</dt><dd class="${g?'g':''}">${esc(b)}</dd>`).join('')}</dl>`:''}<div class="a">${o.acts.map((a,i)=>`<button data-i="${i}" class="${a.m?'m':''}" ${a.off?'disabled':''}>${esc(a.t)}</button>`).join('')}</div>${o.note?`<small>${esc(o.note)}</small>`:''}</div>`;
  el.querySelectorAll('button').forEach(b=>b.onclick=()=>press(+b.dataset.i));requestAnimationFrame(()=>el.classList.add('on'));return el}
function press(i){const a=cur?.acts[i];if(!a||a.off)return;lossHide();a.f?.()}
export function lossHide(){cur=null;el?.classList.remove('on')}
/** true when the key was used */
export function lossKey(e){if(!cur)return false;e.preventDefault();if(performance.now()-cur.at<700)return true;if(e.code==='Space'||e.code==='Enter'){const i=cur.acts.findIndex(a=>a.m&&!a.off);if(i>=0)press(i)}else if(/^Digit[1-9]$/.test(e.code))press(+e.code[5]-1);return true}
