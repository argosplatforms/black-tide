// The worker's end: draws whatever it is asked for and hands the samples over without copying.
import {draw} from './snd_draw.js';
onmessage=e=>{const{id,kind,n,v,sr}=e.data;let r=null;try{const g=draw(kind,n,v,sr);let q;do q=g.next();while(!q.done);r=q.value}catch(x){}
  const ch=r?r[0].map(c=>c.byteLength==c.buffer.byteLength?c:c.slice()):null;postMessage({id,ch,sr:r?r[1]:0},ch?ch.map(c=>c.buffer):[])};
