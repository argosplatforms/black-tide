/* Debug panel. Sliders come from tune.js META; actions are passed in by main.js, so this file knows nothing about the game. */
import {T,DEF,META,BUILD,diff,apply,save,canSend} from './tune.js';
import {$} from './ui.js';
const fmt=(v,st)=>(+v).toFixed(st>=1?0:st>=.1?1:st>=.01?2:3);
export function makeDebug(A){let statT=0,tab='Combat';const inputs={};
  const count=()=>{const n=Object.keys(diff()).length;$('dN').textContent=n?n+' changed from default':'All defaults';$('dbg').classList.toggle('dirty',!!n)};
  const row=(g,k)=>{const[d,lo,hi,st,l]=META[g][k],r=document.createElement('div');r.className='dr';r.dataset.k=(k+' '+l+' '+g).toLowerCase();r.innerHTML=`<label for="t_${k}">${l}</label><input type="range" id="t_${k}" min="${lo}" max="${hi}" step="${st}"><input class="dv" id="v_${k}" inputmode="decimal" aria-label="${l} value"><button class="dx" title="Reset to ${d}" aria-label="Reset ${l}">&#8634;</button>`;
    const[,s,n,x]=r.children;const put=v=>{T[k]=v;s.value=v;n.value=fmt(v,st);r.classList.toggle('ch',Math.abs(v-DEF[k])>1e-9);A.changed(k,v);count()};s.oninput=()=>put(+s.value);n.onchange=()=>put(isFinite(+n.value)?+n.value:DEF[k]);n.onfocus=()=>n.select();x.onclick=()=>put(DEF[k]);inputs[k]=()=>{s.value=T[k];n.value=fmt(T[k],st);r.classList.toggle('ch',Math.abs(T[k]-DEF[k])>1e-9)};return r};
  const show=()=>{const q=$('dq').value.trim().toLowerCase();for(const b of $('dtabs').children)b.classList.toggle('on',!q&&b.dataset.t==tab);for(const s of $('drows').children){const act=s.dataset.g=='Actions';let any=0;for(const r of s.children)if(r.dataset?.k!==undefined){const v=!q||r.dataset.k.includes(q);r.hidden=!v;any|=v}s.hidden=q?!any:s.dataset.g!=tab;if(act&&q)s.hidden=true}};
  const say=(t,bad)=>{$('dmsg').textContent=t;$('dmsg').classList.toggle('bad',!!bad)};
  const text=()=>JSON.stringify({game:'Black Tide',build:BUILD,tweaks:diff(),note:$('dnote').value.trim()},null,1);
  const copy=async()=>{const t=text();try{await navigator.clipboard.writeText(t);return true}catch(e){const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();const ok=document.execCommand?.('copy');a.remove();return !!ok}};
  const sync=()=>{for(const k in inputs)inputs[k]();for(const k in DEF)A.changed(k,T[k]);count()};
  return{sync,
    init(){const tabs=['Actions',...Object.keys(META)];$('dtabs').innerHTML=tabs.map(t=>`<button data-t="${t}">${t}</button>`).join('');$('dtabs').onclick=e=>{const t=e.target.dataset.t;if(t){tab=t;$('dq').value='';show()}};$('dq').oninput=show;
      const act=document.createElement('section');act.dataset.g='Actions';for(const[h,list]of A.actions){const d=document.createElement('div');d.className='da';const t=document.createElement('h4');t.textContent=h;d.appendChild(t);for(const[l,f]of list){const b=document.createElement('button');b.textContent=typeof l=='function'?l():l;b.onclick=()=>{const m=f();if(typeof l=='function')b.textContent=l();if(typeof m=='string')say(m)};d.appendChild(b)}act.appendChild(d)}
      const tm=document.createElement('div');tm.className='dr';tm.innerHTML='<label for="dTime">Time of day</label><input type="range" id="dTime" min="0" max="24" step=".1"><span class="dv" id="dTimeV"></span>';act.appendChild(tm);const st=document.createElement('div');st.className='dr';st.innerHTML='<label for="dStorm">Storm</label><input type="range" id="dStorm" min="0" max="1" step=".05"><span class="dv"></span>';act.appendChild(st);$('drows').appendChild(act);
      for(const g in META){const s=document.createElement('section');s.dataset.g=g;for(const k in META[g])s.appendChild(row(g,k));$('drows').appendChild(s)}
      $('dTime').oninput=()=>A.setTime($('dTime').value/24);$('dStorm').oninput=()=>A.setStorm(+$('dStorm').value);
      $('dClose').onclick=()=>A.close();$('dReset').onclick=()=>{apply({});sync();say('Back to defaults. Press Save to keep it that way.')};
      $('dSave').onclick=async()=>{say('Saving');const r=await save($('dnote').value);say(r=='cloud'?'Saved. Claude can read this from the project chat; just say "apply my tweaks".':'Saved in this browser. Use Copy and paste it to Claude to have it built in.')};
      $('dCopy').onclick=async()=>say(await copy()?'Copied. Paste it to Claude to have it built in.':'Copy was blocked here',0);
      $('dSend').onclick=()=>{if(!this.room)return;const r=this.room.sendToClaudeSession(JSON.parse(text()));Promise.resolve(r).then(()=>say('Sent to your Claude chat. Press send there.'),()=>say('Could not reach your chat. Use Copy.',1))};
      sync();show()},
    open(){show();sync();say('');$('dTime').value=A.getTime()*24;$('dStorm').value=A.getStorm();canSend().then(r=>{this.room=r;$('dSend').hidden=!r})},
    tick(dt){if((statT-=dt)>0)return;statT=.4;$('dstat').textContent=A.stats();const h=A.getTime()*24;$('dTimeV').textContent=(h|0)+':'+String(h%1*60|0).padStart(2,'0');if(document.activeElement!==$('dTime'))$('dTime').value=h}}}
