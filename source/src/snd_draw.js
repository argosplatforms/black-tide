// Draws one sound of the catalogue. Runs in the worker (snd_work.js, shipped as text in snd_code.js), or in small slices in the page when a worker is not allowed.
import {rng} from './snd_math.js';
import {CH} from './synth.js';
import {DEF,LOOP,loop} from './sounds.js';
import './snd_more.js';
import {voice} from './music.js';
/* rooms: [seconds, decay, brightness, first echo at, how many echoes, loudness] */
export const IR={open:[1.7,4.2,.55,.018,7,.5],room:[.45,15,.75,.004,9,.62],hall:[1.3,5,.6,.012,9,.6],cave:[2.6,2.3,.4,.02,12,.65]};
/** kind: s sound (n name, v variant), l loop, r room (sr of the context), m note of an instrument. Returns [channels, sample rate] */
export function* draw(kind,n,v,sr){
  if(kind=='s'){const d=DEF[n];return[[yield* d[4](rng(n.length*977+n.charCodeAt(1)*31+v*7919+3),d[1],v)],d[1]]}
  if(kind=='l')return[yield* loop(n,rng(n.charCodeAt(0)*131+n.length)),LOOP[n][0]];
  if(kind=='m'){const q=n=='gtr'||n[0]=='d'?32000:24000;return[[yield* voice(n,v,rng(v*17+n.charCodeAt(0)),q)],q]}
  const [S,dk,br,pre,er,lv]=IR[n],N=sr*S|0,R=rng(8+n.length),ch=[];
  for(let q=0;q<2;q++){const o=new Float32Array(N);let l=0;for(let i=0;i<N;i++){if((i&CH)==CH)yield;const t=i/sr;l+=((R()*2-1)-l)*(.05+br*Math.exp(-t*dk));o[i]=(t<pre?0:1)*l*Math.exp(-t*dk)*Math.min(1,(S-t)*8)}
    for(let j=0;j<er;j++){const i=(pre+R()*(n=='room'?.035:.13))*sr|0;o[i]+=(R()-.5)*1.1}ch.push(o);yield}
  let e=0;for(const o of ch)for(const x of o)e+=x*x;const w=lv/Math.sqrt(e/2);for(const o of ch)for(let i=0;i<N;i++)o[i]*=w;return[ch,sr]}
