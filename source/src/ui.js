import {mark} from './chart.js';
const PI=Math.PI;
export const $=id=>document.getElementById(id);
const el=(h)=>{const d=document.createElement('div');d.innerHTML=h.trim();return d.firstChild};
export const UI={
  toastQ:[],
  toast(msg,kind=''){const t=el(`<div class="toast ${kind}">${msg}</div>`);$('toasts').appendChild(t);while($('toasts').children.length>4)$('toasts').firstChild.remove();setTimeout(()=>t.classList.add('out'),3200);setTimeout(()=>t.remove(),3900)},
  say(who,line){$('sub').innerHTML=`<b>${who}</b> ${line}`;$('sub').classList.add('on');clearTimeout(this._s);this._s=setTimeout(()=>$('sub').classList.remove('on'),2600+line.length*35)},
  prompt(list){const h=list.map(([k,t])=>`<span>${k?`<kbd>${k}</kbd>`:''}${t}</span>`).join('');if(h!==this._p){this._p=h;$('prompt').innerHTML=h}},
  objective(t,sub){const h=`<b>${t}</b>${sub?`<i>${sub}</i>`:''}`;if(h!==this._o){this._o=h;$('obj').innerHTML=h}},
  placeQ:[],/** true while one of the big lines is up */get placeOn(){return performance.now()<(this._pl||0)||this.placeQ.length>0},place(name,sub=''){const now=performance.now();if(now<(this._pl||0)||this.wait?.()){if(!(now<(this._pl||0))&&!this._pw)this._pw=setTimeout(()=>{this._pw=0;const q=this.placeQ.shift();if(q)this.place(...q)},900);if(this.placeQ.length<4&&this._pn!=name)this.placeQ.push([name,sub]);return}this._pl=now+3300;this._pn=name;$('place').innerHTML=`<b>${name}</b><i>${sub}</i>`;$('place').classList.remove('on');void $('place').offsetWidth;$('place').classList.add('on');setTimeout(()=>{const q=this.placeQ.shift();if(q)this.place(...q)},3350)},
  fade(cb){const f=$('fade');f.classList.add('on');setTimeout(()=>{cb();setTimeout(()=>f.classList.remove('on'),220)},380)},
  panel(html,onClose){$('panel').innerHTML='<button class="pBack" data-back aria-label="Back"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Back</button><button class="pX" data-close aria-label="Close"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 5l14 14M19 5 5 19" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg></button>'+html;$('panel').classList.add('on');this._pc=onClose;$('panel').querySelector('[data-close]').onclick=()=>this.closePanel();$('panel').querySelector('[data-back]').onclick=()=>{if(!this.back?.())this.closePanel()}},
  closePanel(){if(!$('panel').classList.contains('on'))return;$('panel').classList.remove('on');const c=this._pc;this._pc=null;c&&c()},
  /** paused: the menu is up while the world goes on, as it must with other people in it */
  paused:false,_po:false,get panelOpen(){return this.paused||this._po||$('panel').classList.contains('on')},set panelOpen(v){this._po=!!v},
};
export function drawCompass(cv,yaw,marks,wind){const c=cv.getContext('2d'),W=cv.width,H=cv.height,ppr=W/2.4;c.clearRect(0,0,W,H);
  const names={0:'N',45:'NW',90:'W',135:'SW',180:'S',225:'SE',270:'E',315:'NE'};   // yaw 0 = +Z = north, left (+x) = west
  const X=a=>{let d=(yaw-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return W/2+d*ppr};
  c.textAlign='center';c.textBaseline='middle';
  const fade=x=>Math.max(0,1-Math.pow(Math.abs(x-W/2)/(W/2),3));
  for(let d=0;d<360;d+=15){const x=X(d*Math.PI/180);if(x<0||x>W)continue;c.globalAlpha=fade(x);const n=names[d];
    if(n){c.fillStyle=d?'#f3ead6':'#e2574c';c.font=(n.length==1?'34px':'22px')+' "IM Fell English SC"';c.shadowColor='rgba(0,0,0,.8)';c.shadowBlur=6;c.fillText(n,x,22)}else{c.fillStyle='rgba(243,234,214,.7)';c.fillRect(x-1,16,2,12)}}
  c.shadowBlur=4;for(const m of marks){let x=X(m.a);const off=x<18||x>W-18;x=Math.min(W-18,Math.max(18,x));c.globalAlpha=off?.55:1;c.fillStyle=m.c;c.beginPath();
    if(m.t=='obj'){c.moveTo(x,42);c.lineTo(x+9,53);c.lineTo(x,64);c.lineTo(x-9,53)}else if(m.t=='ship'){c.moveTo(x-9,50);c.lineTo(x+9,50);c.lineTo(x+5,58);c.lineTo(x-5,58);c.closePath();c.moveTo(x,38);c.lineTo(x+7,48);c.lineTo(x,48)}else c.arc(x,52,4,0,7);
    c.fill();if(m.l){c.font='19px "IM Fell English"';c.fillText(m.l,x,78)}}
  c.globalAlpha=1;c.shadowBlur=0}
export const mapMark=(c,e,q)=>mark(c,e.ic,0,0,8.4*q,e.c);
export function drawMap(cv,img,size,px,pz,yaw,ents,range=260,near=null){const c=cv.getContext('2d'),R=cv.width/2,css=cv._w||(cv._w=cv.clientWidth||190),q=2*R/css*.72;if(Math.random()<.02)cv._w=0;c.save();c.clearRect(0,0,2*R,2*R);c.beginPath();c.arc(R,R,R-6,0,7);c.clip();c.imageSmoothingQuality='high';c.fillStyle='#17414f';c.fillRect(0,0,2*R,2*R);
  c.translate(R,R);const s=R/range;c.rotate(Math.PI+yaw);   // heading up; +x sits left when facing +z
  c.save();c.scale(1,1);c.imageSmoothingEnabled=true;c.drawImage(img,(-size/2-px)*s,(-size/2-pz)*s,size*s,size*s);if(near)c.drawImage(near.cv,(near.x-near.w/2-px)*s,(near.z-near.w/2-pz)*s,near.w*s,near.w*s);c.restore();
  for(const e of ents){let x=(e.x-px)*s,z=(e.z-pz)*s;const d=Math.hypot(x,z);if(d>R-12*q){if(!e.stick)continue;x*=(R-14*q)/d;z*=(R-14*q)/d}if(e.cone&&d<R-12){c.save();c.translate(x,z);c.rotate(-e.cone.a);c.fillStyle='rgba(255,214,120,.3)';c.beginPath();c.moveTo(0,0);c.arc(0,0,e.cone.r*s,PI/2-e.cone.w,PI/2+e.cone.w);c.closePath();c.fill();c.restore()}if(e.ping)for(let k=0;k<2;k++){const f=(e.ping*.55+k*.5)%1;c.strokeStyle=`rgba(240,198,103,${1-f})`;c.lineWidth=2.4*q;c.beginPath();c.arc(x,z,(7+f*19)*q,0,7);c.stroke()}c.fillStyle=e.c;c.save();c.translate(x,z);if(e.bang){const k=(e.big?1.32:1)*q,L=d>R-12*q;if(L&&e.big){c.save();c.rotate(Math.atan2(z,x));c.fillStyle='#ffc93e';c.beginPath();c.moveTo(15*q,0);c.lineTo(8*q,-6*q);c.lineTo(8*q,6*q);c.fill();c.restore()}c.rotate(-(Math.PI+yaw));c.beginPath();c.arc(0,0,8.6*k,0,7);c.fillStyle='#ffc93e';c.fill();c.lineWidth=1.8*k;c.strokeStyle='#1c1209';c.stroke();c.fillStyle='#1c1209';c.font=`${15*k}px "IM Fell English SC",Georgia,serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(e.bang,0,.6*k);c.restore();continue}if(e.ic){c.rotate(-(Math.PI+yaw));mark(c,e.ic,0,0,11.5*q,e.c);c.restore();continue}
    if(e.h!==undefined){c.rotate(-e.h);c.scale(q,q);c.beginPath();c.moveTo(0,10);c.lineTo(6,-8);c.lineTo(0,-4.5);c.lineTo(-6,-8);c.closePath();c.fill();if(e.me){c.lineWidth=1.6;c.strokeStyle='#17110a';c.stroke()}}else{c.beginPath();c.arc(0,0,(e.r||4)*q,0,7);c.fill()}c.restore()}
  c.restore();c.strokeStyle='rgba(243,234,214,.75)';c.lineWidth=2.5*q;c.beginPath();c.arc(R,R,R-5,0,7);c.stroke();c.strokeStyle='rgba(243,234,214,.3)';c.lineWidth=6;c.setLineDash([1.5,((2*Math.PI*(R-11))/36)-1.5]);c.beginPath();c.arc(R,R,R-11,0,7);c.stroke();c.setLineDash([])}
