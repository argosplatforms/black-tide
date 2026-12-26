// Vegetation + rocks: geometry, atlas, foliage material (agent LAND)
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, noise2, fbm, lerp, clamp, smooth } from './util.js';
import { patch } from './world_mats.js';
const A=2048,PI=Math.PI;
/* atlas cells in 1024 space (x0,y0,x1,y1); v grows downwards = tip of the leaf at y1 */
export const C={frond:[4,4,252,1020],bark:[262,4,380,1020],fern:[388,4,508,508],banana:[516,516,636,1020],leaf:[516,4,1020,508],grass:[644,520,1020,764],flower:[644,772,888,1016],dry:[388,520,508,1020],coco:[900,780,1010,1010],blade:[548,560,604,1000],
 sprig:[1028,4,1276,508],pinna:[1284,4,1532,508],grape:[1540,4,1788,508],fig:[1796,4,2044,508],flame:[1028,516,1276,764],frang:[1284,516,1532,764],rough:[1540,516,1660,1020],smoothb:[1668,516,1788,1020],litter:[1796,516,2044,764],
 w0:[1028,772,1148,1020],w1:[1156,772,1276,1020],w2:[1284,772,1404,1020],w3:[1412,772,1532,1020],g0:[1796,772,1916,892],g1:[1924,772,2044,892],g2:[1796,900,1916,1020],g3:[1924,900,2044,1020]};
export function foliageAtlas(){
  const c=document.createElement('canvas');c.width=A*2;c.height=A;const x=c.getContext('2d',{willReadFrequently:true}),R=rng(77);x.scale(A/1024,A/1024);x.lineCap='round';
  const hsl=(h,s,l)=>`hsl(${h},${s}%,${l}%)`;
  // pinnate frond with separate tapering leaflets
  const frond=(b,n,hue,dead,ang)=>{const[x0,y0,x1,y1]=b,cx=(x0+x1)/2,H=y1-y0,W=(x1-x0)/2-2;
    for(let pass=0;pass<2;pass++)for(let i=0;i<n;i++){const t=(i+R()*.5)/n,s=i%2?1:-1;if(dead&&R()<.25)continue;const y=y0+H*(.07+t*.9);
      const L=W*Math.pow(Math.sin(PI*Math.min(1,.16+t*.86)),b===C.frond?.72:.55)*(.86+R()*.16),a=ang*(1-t*.45)+(R()-.5)*.12,dy=Math.min(L*Math.tan(a),y1-3-y),w=H*(b===C.frond?.0036:.0065)*(1.25-t*.5)*(b===C.fern?2.2:1);
      const l=(dead?38:24)+R()*13+(pass?5:-4);x.fillStyle=dead?hsl(34+R()*10,42,l+8):hsl(hue-6+R()*18,52,l);
      x.beginPath();x.moveTo(cx,y-w);x.quadraticCurveTo(cx+s*L*.5,y+dy*.35-w*1.2,cx+s*L,y+dy);x.quadraticCurveTo(cx+s*L*.45,y+dy*.45+w*1.1,cx,y+w);x.fill();
      x.strokeStyle=dead?'rgba(90,60,25,.5)':`hsla(${hue-14},50%,${l+16}%,.65)`;x.lineWidth=.8;x.beginPath();x.moveTo(cx,y);x.quadraticCurveTo(cx+s*L*.5,y+dy*.4,cx+s*L*.94,y+dy*.95);x.stroke()}
    const g=x.createLinearGradient(0,y0,0,y1);g.addColorStop(0,dead?'#8a6a3c':'#8c8a3c');g.addColorStop(1,dead?'#a5824c':'#5f7d2e');x.fillStyle=g;x.beginPath();x.moveTo(cx-5,y0);x.lineTo(cx+5,y0);x.lineTo(cx+.8,y1-6);x.lineTo(cx-.8,y1-6);x.fill()};
  frond(C.frond,84,88,false,.80);frond(C.dry,90,40,true,.8);frond(C.fern,64,96,false,.35);
  // bark: ringed palm trunk
  {const[x0,y0,x1,y1]=[256,0,384,1024];x.fillStyle='#8a7a63';x.fillRect(x0,y0,128,1024);for(let i=0;i<2600;i++){x.fillStyle=R()<.5?`rgba(50,38,26,${R()*.28})`:`rgba(205,190,160,${R()*.26})`;x.fillRect(x0+R()*128,R()*1024,1.2,4+R()*16)}
   for(let y=0;y<1024;y+=19+R()*9){const o=R()*4;x.strokeStyle='rgba(42,30,20,.6)';x.lineWidth=2.6;x.beginPath();x.moveTo(x0,y);x.bezierCurveTo(x0+40,y+o+3,x0+90,y-o,x1,y);x.stroke();x.strokeStyle='rgba(206,186,150,.22)';x.lineWidth=1.8;x.beginPath();x.moveTo(x0,y+3);x.bezierCurveTo(x0+40,y+o+6,x0+90,y-o+3,x1,y+3);x.stroke()}}
  // broadleaf spray
  const leafAt=(px,py,a,L,W,h,s,l)=>{x.save();x.translate(px,py);x.rotate(a);x.fillStyle=hsl(h,s,l);x.beginPath();x.moveTo(0,0);x.bezierCurveTo(L*.3,-W,L*.75,-W*.8,L,0);x.bezierCurveTo(L*.75,W*.8,L*.3,W,0,0);x.fill();x.fillStyle='rgba(255,255,190,.10)';x.beginPath();x.moveTo(0,0);x.bezierCurveTo(L*.3,-W,L*.75,-W*.8,L,0);x.fill();x.strokeStyle=hsl(h-10,s-8,l+13);x.lineWidth=1.1;x.beginPath();x.moveTo(0,0);x.lineTo(L*.95,0);x.stroke();x.restore()};
  const spray=(b,n,rad,L0,flower)=>{const cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;for(let i=0;i<n;i++){const k=i/n,r=rad*Math.sqrt(1-k*.96)*(.75+R()*.32),a=R()*7,px=cx+Math.cos(a)*r*.80,py=cy+Math.sin(a)*r*.80;const L=L0*(.75+R()*.5);
     leafAt(px,py,a+(R()-.5)*1.7,L,L*.24,88+R()*24,42+R()*14,15+k*20+R()*8)}
    if(flower)for(let i=0;i<70;i++){const a=R()*7,r=rad*Math.sqrt(R())*.95,px=cx+Math.cos(a)*r,py=cy+Math.sin(a)*r;for(let j=0;j<4;j++)leafAt(px,py,a+j*1.57+R()*.4,11,6,322+R()*14,68,46+R()*18)}};
  spray(C.leaf,900,212,36,false);/* bougainvillea: paper bracts in ragged tufts, a few leaves behind */{const b=C.flower,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;for(let pass=0;pass<2;pass++)for(let i=0;i<(pass?88:34);i++){const a=R()*7,r=108*Math.sqrt(R())*(.52+.48*Math.sin(a*5+1)),X=cx+Math.cos(a)*r,Y=cy+Math.sin(a)*r;if(!pass){leafAt(X,Y,a+(R()-.5),26,8,92+R()*16,44,20+R()*10);continue}const h=318+R()*16,l=38+R()*20,t=R()*7;for(let j=0;j<3;j++)leafAt(X,Y,t+j*2.09,11,5.4,h,66,l+j*4);x.fillStyle='#f6ecc8';x.fillRect(X-1.4,Y-1.4,2.8,2.8)}}
  // banana leaf
  {const[x0,y0,x1,y1]=C.banana,cx=(x0+x1)/2,H=y1-y0;for(let i=0;i<150;i++){const t=i/150,s=i%2?1:-1,y=y0+H*(.05+t*.92),L=57*Math.pow(Math.sin(PI*Math.min(1,.1+t*.88)),.5),l=26+R()*7;if(R()<.09)continue;x.fillStyle=hsl(88+R()*8,52,l);x.beginPath();x.moveTo(cx,y-5);x.lineTo(cx+s*L,y+9);x.lineTo(cx+s*L,y+15);x.lineTo(cx,y+5);x.fill()}x.fillStyle='#a9b45c';x.beginPath();x.moveTo(cx-4,y0);x.lineTo(cx+4,y0);x.lineTo(cx,y1-10);x.fill()}
  // grass: root at y0, tips toward y1
  {const[x0,y0,x1,y1]=C.grass;for(let i=0;i<150;i++){const px=lerp(x0+50,x1-50,R()),h=(y1-y0)*(.45+R()*.52),b=(R()-.5)*84,w=2.4+R()*2.2,l=26+R()*22;const g=x.createLinearGradient(0,y0,0,y0+h);g.addColorStop(0,hsl(78,40,l*.55));g.addColorStop(1,hsl(66+R()*22,46,l+8));x.fillStyle=g;x.beginPath();x.moveTo(px-w,y0);x.quadraticCurveTo(px-w*.6+b*.2,y0+h*.6,px+b,y0+h);x.quadraticCurveTo(px+w+b*.25,y0+h*.55,px+w,y0);x.fill()}}
  x.fillStyle='#6b4f2c';x.fillRect(892,772,132,252);
  /* ---- the second half: sprigs with single leaves on a twig, root at the top edge, tip at the bottom ---- */
  const twig=(b,o)=>{const[x0,y0,x1,y1]=b,cx=(x0+x1)/2,H=y1-y0,W=(x1-x0)/2;x.save();x.beginPath();x.rect(x0-2,y0-2,x1-x0+4,H+4);x.clip();const wob=t=>cx+Math.sin(t*5+o.ph)*W*.10;x.strokeStyle=o.stem||'#5d4a30';for(const[side,t0,l]of o.side||[]){x.lineWidth=2.4;x.beginPath();x.moveTo(wob(t0),y0+H*t0);x.quadraticCurveTo(wob(t0)+side*W*.3,y0+H*(t0+l*.3),wob(t0)+side*W*.55,y0+H*(t0+l));x.stroke()}
    x.lineWidth=4;x.beginPath();x.moveTo(cx,y0);for(let t=0;t<=1;t+=.1)x.lineTo(wob(t),y0+H*t*.93);x.stroke();const N=o.n;for(let pass=0;pass<2;pass++)for(let i=0;i<N;i++){const t=.05+.9*((i+R()*.7)/N);let px=wob(t),py=y0+H*t*.92,s=i%2?1:-1;if(o.side&&R()<.45){const q=o.side[R()*o.side.length|0],k=.25+R()*.75;px=wob(q[1])+q[0]*W*.55*k;py=y0+H*(q[1]+q[2]*k);s=R()<.5?1:-1}
      const L=o.L*(.7+R()*.45)*(1-.25*t),a=PI/2-s*(o.a||.9)*(1.05-t*.6)+(R()-.5)*.5;o.leaf(px,py,a,L,pass)}x.restore()};
  const shade=(X,Y,a,f)=>{x.save();x.translate(X,Y);x.rotate(a);f();x.restore()};
  /* a proper leaf: two halves in different light, a pale rib, side veins */
  const leaf=(px,py,a,L,w,h,s,l,tip=.75)=>shade(px,py,a,()=>{for(const q of[-1,1]){x.fillStyle=hsl(h,s,l+(q>0?5:-3));x.beginPath();x.moveTo(0,0);x.bezierCurveTo(L*.25,q*w*1.05,L*tip,q*w,L,0);x.lineTo(0,0);x.fill()}x.strokeStyle=hsl(h-12,s-6,l+13);x.lineWidth=1.3;x.beginPath();x.moveTo(0,0);x.lineTo(L*.94,0);x.stroke();x.lineWidth=.6;x.globalAlpha=.55;for(let i=1;i<5;i++)for(const q of[-1,1]){x.beginPath();x.moveTo(L*i*.17,0);x.lineTo(L*(i*.17+.13),q*w*.62*Math.sin(PI*(i*.17+.1)));x.stroke()}x.globalAlpha=1});
  const SD=[[-1,.12,.42],[1,.22,.42],[-1,.42,.36],[1,.52,.34]];
  twig(C.sprig,{n:58,L:66,ph:1,side:SD,leaf:(X,Y,a,L,p)=>leaf(X,Y,a,L,L*.24,84+R()*22,44+R()*10,(p?25:16)+R()*9,.8)});
  twig(C.fig,{n:74,L:52,ph:3,side:SD,a:1,leaf:(X,Y,a,L,p)=>leaf(X,Y,a,L,L*.27,98+R()*18,42+R()*10,(p?21:13)+R()*8,.62)});
  twig(C.grape,{n:26,L:58,ph:2,side:SD,stem:'#6a3a28',leaf:(X,Y,a,L,p)=>shade(X,Y,a,()=>{const r=L*.5,h=78+R()*24,l=(p?28:18)+R()*8,red=R()<.10;x.fillStyle=red?hsl(24,60,36):hsl(h,42,l);x.beginPath();x.ellipse(r,0,r,r*.92,0,0,7);x.fill();x.fillStyle=red?hsl(18,55,30):hsl(h,42,l-5);x.beginPath();x.ellipse(r,0,r,r*.92,0,0,PI);x.fill();x.strokeStyle='rgba(158,96,62,.55)';x.lineWidth=1.4;x.beginPath();x.moveTo(0,0);x.lineTo(r*1.9,0);x.stroke();x.lineWidth=.8;for(let i=1;i<4;i++)for(const q of[-1,1]){x.beginPath();x.moveTo(r*i*.4,0);x.lineTo(r*(i*.4+.4),q*r*.62);x.stroke()}})});
  twig(C.pinna,{n:22,L:96,ph:0,a:1.05,side:[[-1,.2,.4],[1,.3,.4]],leaf:(X,Y,a,L,p)=>shade(X,Y,a,()=>{const h=80+R()*18,l=(p?27:18)+R()*8;x.strokeStyle=hsl(h-10,34,l);x.lineWidth=1.3;x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(L*.5,L*.05,L,L*.12);x.stroke();for(let i=1;i<17;i++){const t=i/17,q=10*Math.sin(PI*(.12+t*.8));for(const s of[-1,1]){x.fillStyle=hsl(h+R()*8,46,l+R()*8);x.beginPath();x.ellipse(L*t,L*.12*t*t+s*q*.55,2.6,q*.62,s*-.25,0,7);x.fill()}}})});
  /* flower sprays */
  const petal=(X,Y,r,n,f,c)=>{for(let j=0;j<n;j++)shade(X,Y,j/n*2*PI+R()*.2,()=>{x.fillStyle=f(j);x.beginPath();x.ellipse(r*.58,0,r*.52,r*.30,.25,0,7);x.fill()});if(c){x.fillStyle=c;x.beginPath();x.arc(X,Y,r*.22,0,7);x.fill()}};
  {const b=C.flame,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;for(let i=0;i<20;i++){const a=R()*7,r=80*Math.sqrt(R());leaf(cx+Math.cos(a)*r*.6,cy+Math.sin(a)*r*.6,a,46,8,86,44,20+R()*9)}for(let i=0;i<46;i++){const a=R()*7,r=96*Math.sqrt(R());petal(cx+Math.cos(a)*r,cy+Math.sin(a)*r,13+R()*7,5,()=>hsl(4+R()*18,86,38+R()*16),hsl(42,90,55))}}
  {const b=C.frang,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;for(let i=0;i<17;i++){const a=i*.37*2.4+R()*.4;leaf(cx+Math.cos(a)*10,cy+Math.sin(a)*10,a,88+R()*22,17,92+R()*14,44,(i<8?17:25)+R()*7,.7)}for(let i=0;i<15;i++){const a=R()*7,r=44*Math.sqrt(R());petal(cx+Math.cos(a)*r,cy+Math.sin(a)*r,15+R()*4,5,()=>hsl(48,40,84+R()*8),hsl(44,92,58))}}
  /* bark: furrowed with plates and moss, and pale with rings and lichen */
  {const[x0,y0,x1,y1]=C.rough,w=x1-x0,H=y1-y0;x.fillStyle='#6f5b45';x.fillRect(x0-3,y0-3,w+6,H+6);x.save();x.beginPath();x.rect(x0-3,y0-3,w+6,H+6);x.clip();for(let i=0;i<130;i++){const X=x0+R()*w,Y=y0+R()*H,l=26+R()*70,v=R();x.fillStyle=v<.5?`rgba(38,27,18,${.25+R()*.4})`:`rgba(168,146,118,${.12+R()*.3})`;x.beginPath();x.moveTo(X,Y);x.quadraticCurveTo(X+4+R()*5,Y+l*.5,X+(R()-.5)*6,Y+l);x.quadraticCurveTo(X-2-R()*3,Y+l*.5,X,Y);x.fill()}for(let i=0;i<24;i++){x.fillStyle=`rgba(${70+R()*40|0},${95+R()*35|0},40,${.10+R()*.22})`;x.beginPath();x.ellipse(x0+R()*w,y0+R()*H,5+R()*14,9+R()*26,0,0,7);x.fill()}x.restore()}
  {const[x0,y0,x1,y1]=C.smoothb,w=x1-x0,H=y1-y0;x.fillStyle='#a2998a';x.fillRect(x0-3,y0-3,w+6,H+6);x.save();x.beginPath();x.rect(x0-3,y0-3,w+6,H+6);x.clip();for(let y=0;y<H;y+=16+R()*30){x.strokeStyle=`rgba(70,60,50,${.25+R()*.3})`;x.lineWidth=1+R()*1.6;x.beginPath();x.moveTo(x0,y0+y);x.bezierCurveTo(x0+w*.3,y0+y+5*R(),x0+w*.7,y0+y-5*R(),x1,y0+y);x.stroke()}for(let i=0;i<90;i++){const v=R();x.fillStyle=v<.4?`rgba(215,212,198,${.15+R()*.3})`:v<.75?`rgba(84,72,58,${.10+R()*.25})`:`rgba(120,140,86,${.1+R()*.25})`;x.beginPath();x.ellipse(x0+R()*w,y0+R()*H,2+R()*12,2+R()*9,R()*3,0,7);x.fill()}x.restore()}
  /* litter: fallen leaves and twigs seen from above */
  {const b=C.litter,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;for(let i=0;i<13;i++){const a=R()*7,r=80*Math.sqrt(R());x.strokeStyle=hsl(28,28,20+R()*18);x.lineWidth=1.6+R()*1.8;x.beginPath();x.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);x.lineTo(cx+Math.cos(a)*r+(R()-.5)*76,cy+Math.sin(a)*r+(R()-.5)*76);x.stroke()}for(let i=0;i<46;i++){const a=R()*7,r=100*Math.sqrt(R()),v=R();leaf(cx+Math.cos(a)*r,cy+Math.sin(a)*r,R()*7,20+R()*16,5+R()*3,v<.6?26+R()*14:v<.85?46:80,42,(v<.6?22:28)+R()*14)}}
  /* wild flowers, standing: stalks from the top edge (root) down to the heads */
  const wild=(b,n,head,lf)=>{const[x0,y0,x1,y1]=b,w=x1-x0,H=y1-y0;for(let i=0;i<(lf||16);i++){const X=x0+w*(.2+.6*R()),l=H*(.25+R()*.4),t=(R()-.5)*50;x.strokeStyle=hsl(82+R()*20,42,22+R()*14);x.lineWidth=2+R()*2.6;x.beginPath();x.moveTo(X,y0);x.quadraticCurveTo(X+t*.2,y0+l*.6,clamp(X+t,x0+4,x1-4),y0+l);x.stroke()}for(let i=0;i<n;i++){const X=x0+w*(.25+.5*R()),tX=x0+w*(.12+.76*(i+R()*.6)/n),tY=y0+H*(.52+.38*R());x.strokeStyle=hsl(88,38,28);x.lineWidth=2;x.beginPath();x.moveTo(X,y0);x.quadraticCurveTo(X,y0+(tY-y0)*.6,tX,tY);x.stroke();head(tX,tY)}};
  wild(C.w0,8,(X,Y)=>petal(X,Y,13,9,()=>hsl(48,20,88+R()*8),hsl(44,88,50)));wild(C.w1,8,(X,Y)=>petal(X,Y,12,6,()=>hsl(46+R()*6,92,50+R()*10),hsl(30,80,40)));
  wild(C.w2,7,(X,Y)=>{for(let j=0;j<16;j++){x.fillStyle=hsl(262+R()*26,52,48+R()*20);x.beginPath();x.ellipse(X+(R()-.5)*9*(1-j/20),Y+8-j*4.2,4.6,3.4,R()*3,0,7);x.fill()}});wild(C.w3,6,(X,Y)=>petal(X,Y,17,5,()=>hsl(350+R()*18,78,46+R()*14),hsl(48,90,60)));
  /* low leaves seen from above: clover, dock, creeping vine with a bloom, fern tuft */
  const top=(b,f)=>{const cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;x.save();x.beginPath();x.rect(b[0]-1,b[1]-1,b[2]-b[0]+2,b[3]-b[1]+2);x.clip();f(cx,cy);x.restore()};
  top(C.g0,(cx,cy)=>{for(let i=0;i<24;i++){const a=i*2.4,r=50*Math.sqrt(i/24),X=cx+Math.cos(a)*r,Y=cy+Math.sin(a)*r,h=96+R()*14,l=22+R()*13,t=R()*7;for(let j=0;j<3;j++)shade(X,Y,t+j*2.09,()=>{x.fillStyle=hsl(h,46,l);x.beginPath();x.ellipse(5.4,0,5.2,4.8,0,0,7);x.fill();x.strokeStyle=hsl(h-10,34,l+16);x.lineWidth=1.1;x.beginPath();x.arc(4.6,0,2.6,-1,1);x.stroke()});if(i%7==3){x.fillStyle='#e8dcd8';x.beginPath();x.arc(X+4,Y,4.4,0,7);x.fill();x.fillStyle='#c8a0ac';x.beginPath();x.arc(X+4,Y+1,2.4,0,7);x.fill()}}});
  top(C.g1,(cx,cy)=>{for(let i=0;i<11;i++)leaf(cx,cy,i*2.4,56-i*2.4,13,88+R()*16,42,19+i*1.5+R()*5,.7)});
  top(C.g2,(cx,cy)=>{x.strokeStyle='#6a5236';x.lineWidth=2.4;for(let i=0;i<4;i++){const a=i*1.6+.4;x.beginPath();x.moveTo(cx,cy);x.quadraticCurveTo(cx+Math.cos(a+.5)*28,cy+Math.sin(a+.5)*28,cx+Math.cos(a)*56,cy+Math.sin(a)*56);x.stroke()}for(let i=0;i<30;i++){const a=(i%4)*1.6+.4+(R()-.5)*.5,r=8+R()*46;leaf(cx+Math.cos(a)*r,cy+Math.sin(a)*r,a+(i%2?1:-1)*1.1,16+R()*7,8,96+R()*14,44,24+R()*11,.55)}for(let i=0;i<3;i++){const a=i*2.2+1;petal(cx+Math.cos(a)*34,cy+Math.sin(a)*34,10,5,()=>hsl(312,50,66),'#f4e8d0')}});
  top(C.g3,(cx,cy)=>{for(let i=0;i<9;i++)shade(cx,cy,i*.7+R()*.2,()=>{const L=54+R()*5,h=92+R()*14,l=22+R()*9;x.strokeStyle=hsl(h,30,l);x.lineWidth=1.4;x.beginPath();x.moveTo(0,0);x.lineTo(L,0);x.stroke();for(let j=2;j<15;j++)for(const s of[-1,1]){const t=j/15,q=11*(1-t)+2;x.fillStyle=hsl(h,46,l+R()*7);x.beginPath();x.moveTo(L*t-2,0);x.lineTo(L*t+4,s*q);x.lineTo(L*t+2.6,0);x.fill()}})});
  const im=x.getImageData(0,0,A*2,A),d=im.data;
  // bleed average leaf colour into empty texels so mips have no dark halo
  const reg=Object.entries(C).filter(([k])=>k!='blade').map(([k,b])=>b).map(b=>b.map(v=>v*A/1024|0));for(const[a,b,e,f]of reg){let r=0,g=0,bl=0,n=0;for(let y=b;y<f;y+=3)for(let X=a;X<e;X+=3){const k=(y*A*2+X)*4;if(d[k+3]>200){r+=d[k];g+=d[k+1];bl+=d[k+2];n++}}r/=n;g/=n;bl/=n;const p=8;
    for(let y=Math.max(0,b-p);y<Math.min(A,f+p);y++)for(let X=Math.max(0,a-p);X<Math.min(A*2,e+p);X++){const k=(y*A*2+X)*4,q=d[k+3];if(q<250){const w=q/255;d[k]=d[k]*w+r*(1-w);d[k+1]=d[k+1]*w+g*(1-w);d[k+2]=d[k+2]*w+bl*(1-w)}}}
  const t=new THREE.DataTexture(new Uint8Array(d.buffer),A*2,A);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;t.onUpdate=()=>{t.image.data=null};return t}

/* growable triangle soup with sway attribute (bend, flutter, phase) */
export class Geo{constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.s=[];this.i=[]}
  v(p,n,u,c,s){this.p.push(...p);this.n.push(...n);this.u.push(...u);this.c.push(...c);this.s.push(...s);return this.p.length/3-1}
  quad(a,b,c,d){this.i.push(a,b,c,a,c,d)}
  done(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setAttribute('aSway',new THREE.Float32BufferAttribute(this.s,3));g.setIndex(this.i);return g}}
export const V=(x,y,z)=>new THREE.Vector3(x,y,z),uvc=(b,u,v)=>[lerp(b[0],b[2],u)/2048,lerp(b[1],b[3],v)/1024];
/** arched leaf strip. cols: cross section half-steps ; droops outwards */
export function leafStrip(G,o,dir,elev,L,W,droop,cell,{seg=7,cols=2,fold=.6,tint=[1,1,1],bend=1,ph=0,flut=1,twist=0,up=0}={}){
  const fx=Math.sin(dir),fz=Math.cos(dir),side=V(fz,0,-fx);let p=o.clone(),rows=[];
  for(let i=0;i<=seg;i++){const t=i/seg,a=elev-droop*Math.pow(t,1.25),T=V(fx*Math.cos(a),Math.sin(a),fz*Math.cos(a)),N=V(-fx*Math.sin(a),Math.cos(a),-fz*Math.sin(a));if(i)p=p.clone().addScaledVector(T,L/seg);
    const row=[];for(let j=-cols;j<=cols;j++){const q=j/cols,aq=Math.abs(q),w=W*(cols>1?Math.sin(aq*1.25)/Math.sin(1.25):aq),drop=fold*W*aq*aq*(.35+.65*t)+0;
      const S=side.clone().applyAxisAngle(T,twist*t);const pt=p.clone().addScaledVector(S,Math.sign(q)*w).addScaledVector(N,-drop);
      const nn=N.clone().addScaledVector(S,q*fold*1.1).add(V(0,up,0)).normalize();const sh=.62+.38*Math.min(1,t*2.2)-.10*(1-aq);
      row.push(G.v(pt.toArray(),nn.toArray(),uvc(cell,.5+q*.5,t),[tint[0]*sh,tint[1]*sh,tint[2]*sh],[bend,t*t*flut,ph]))}
    if(i)for(let j=0;j<cols*2;j++)G.quad(rows[i-1][j],row[j],row[j+1],rows[i-1][j+1]);rows.push(row)}return p}
/** leaf cards scattered on clumps, normals point outward from the crown for fluffy shading */
function clump(G,R,cx,cy,cz,rx,ry,n,size,cell,cen,tint=1,flut=1,bend=.6){
  for(let i=0;i<n;i++){const y=1-2*((i+.5)/n)*.80,a=i*2.39996+R()*.5,r=Math.sqrt(1-y*y),N=V(Math.cos(a)*r,y,Math.sin(a)*r),p=V(cx+N.x*rx*.82,cy+N.y*ry*.82,cz+N.z*rx*.82);
    const f=N.clone().lerp(V(R()-.5,R()-.2,R()-.5),.45).normalize();let X=V(0,1,0).cross(f);if(X.lengthSq()<.01)X=V(1,0,0);X.normalize().applyAxisAngle(f,R()*6.28);const Y=f.clone().cross(X),s=size*(.8+R()*.45)*.5;
    const b=[];const dn=smooth(-1,.9,(p.y-cen.y)/(ry*1.6)),sh=(.42+.62*dn)*tint*(.9+R()*.2);
    for(const[u,v]of[[0,0],[1,0],[1,1],[0,1]]){const q=p.clone().addScaledVector(X,(u-.5)*2*s).addScaledVector(Y,(v-.5)*2*s).addScaledVector(f,-s*.28*((u-.5)*(u-.5)+(v-.5)*(v-.5))*4*.5);const nn=q.clone().sub(cen).multiply(V(1/rx,1/ry,1/rx)).normalize().lerp(V(0,1,0),.22).normalize();
      b.push(G.v(q.toArray(),nn.toArray(),uvc(cell,u,v),[sh,sh,sh],[bend,flut*.35,R()*6]))}G.quad(b[0],b[1],b[2],b[3])}}
function stem(G,a,b,r0,r1,seg,sway){const d=b.clone().sub(a).normalize(),X=V(1,0,.01).addScaledVector(d,-d.x).normalize(),Z=X.clone().cross(d);let pr;for(let i=0;i<2;i++){const row=[];for(let j=0;j<=seg;j++){const an=j/seg*2*PI,n=X.clone().multiplyScalar(Math.cos(an)).addScaledVector(Z,Math.sin(an)),q=(i?b:a).clone().addScaledVector(n,i?r1:r0);row.push(G.v(q.toArray(),n.toArray(),uvc(C.bark,j/seg,i*.3),[.62,.58,.52],[i?sway:0,0,0]))}if(pr)for(let j=0;j<seg;j++)G.quad(pr[j],row[j],row[j+1],pr[j+1]);pr=row}}
export function bushGeo(seed,hi,flower){const G=new Geo(),R=rng(seed),cen=V(0,-.15,0);clump(G,R,0,.42,0,.78,.62,hi?20:7,hi?.95:1.5,flower?C.flower:C.leaf,cen,1.02,1,.25);clump(G,R,.5,.25,.35,.5,.42,hi?8:3,hi?.8:1.2,flower?C.flower:C.leaf,cen,.95,1,.2);return G.done()}
export function fernGeo(seed,hi){const G=new Geo(),R=rng(seed),n=hi?11:5;for(let i=0;i<n;i++)leafStrip(G,V(0,.02,0),i/n*2*PI+R()*.4,1.05-R()*.5,.85+R()*.35,.17,1.5,C.fern,{seg:hi?5:2,cols:1,fold:.3,ph:R()*6,bend:.1,up:.8});return G.done()}
export function bananaGeo(seed,hi){const G=new Geo(),R=rng(seed);stem(G,V(0,-.3,0),V(.05,1.7,0),.16,.09,hi?7:4,.3);for(let i=0;i<9;i++)leafStrip(G,V(.05,1.65,0),i*2.4+R()*.3,1.35-(i/9)*.9,1.9+R()*.5,.36,1.5,C.banana,{seg:hi?7:4,cols:hi?2:1,fold:.35,ph:R()*6,bend:.4,up:.4,twist:(R()-.5)*.6});return G.done()}
/** hanging vine curtain: origin at the top, 6 m long */
export function vineGeo(seed,hi){const G=new Geo(),R=rng(seed),n=hi?6:3;for(let i=0;i<n;i++){const ox=(i/(n-1)-.5)*1.7+(R()-.5)*.2,oz=(R()-.5)*.35,L=2.6+R()*3.4,m=hi?Math.round(L*3.4):Math.round(L*1.3),ph=R()*6;let pr=null;for(let j=0;j<=m;j++){const t=j/m,y=-L*t,x=ox+Math.sin(t*5+ph)*.10,z=oz+Math.cos(t*4+ph)*.08,b=t*t*L*.22;if(hi){const row=[-1,1].map(s=>G.v([x+s*.018,y,z],[0,0,1],uvc(C.bark,.5+s*.2,t),[.35,.42,.2],[b,0,ph]));if(pr)G.quad(pr[0],pr[1],row[1],row[0]);pr=row}
      if(j){const s=(hi?.30:.5)*(1.1-t*.45)*(.8+R()*.4),a=R()*6.28,q=[];const X=V(Math.cos(a),.15,Math.sin(a)).normalize(),Y=V(-Math.sin(a)*.35,-1,Math.cos(a)*.35).normalize(),sh=.34+.36*R();for(const[u,v]of[[0,0],[1,0],[1,1],[0,1]]){const p=V(x,y,z).addScaledVector(X,(u-.5)*2*s).addScaledVector(Y,(v-.4)*1.7*s);q.push(G.v(p.toArray(),V(p.x-ox,.35,p.z-oz+.12).normalize().toArray(),uvc(C.leaf,u,v),[sh*.9,sh,sh*.75],[b,.25,ph]))}G.quad(q[0],q[1],q[2],q[3])}}}return G.done()}
/** one blade: two bent faces and a tip */
export function blade(G,x,z,a,H,W,lean,c0,c1,ph,b=0,thin=false){const sx=Math.cos(a)*W,sz=-Math.sin(a)*W,lx=Math.sin(a)*lean,lz=Math.cos(a)*lean,P=(thin?[[-1,0,1],[1,0,1],[0,1,0]]:[[-1,0,1],[1,0,1],[1,.55,.8],[-1,.55,.8],[0,1,0]]).map(([s,t,w])=>{const c=c0.map((v,i)=>lerp(v,c1[i],t));return G.v([x+sx*s*w+lx*t*t,H*t*(1-.18*lean/H)-.03,z+sz*s*w+lz*t*t],[lx*.4,1,lz*.4],uvc(C.blade,s*.5+.5,t),c,[b*t,t*t*.6,ph])});thin?G.i.push(P[0],P[1],P[2]):G.i.push(P[0],P[1],P[2],P[0],P[2],P[3],P[3],P[2],P[4])}
export function grassGeo(seed,hi=true){const G=new Geo(),R=rng(seed),n=hi?9:5;for(let i=0;i<n;i++){const a=i*2.4+R(),r=.05+.2*Math.sqrt(i/n),g=.75+R()*.5;blade(G,Math.sin(a)*r,Math.cos(a)*r,a+(R()-.5)*.8,.26+R()*.26,hi?.021:.036,.06+R()*.2,[.34*g,.36*g,.22*g],[1.0*g,.92*g,.55*g],i,0,!hi)}return G.done()}
/* ---- the richer half of the jungle ---- */
const tinted=(g,t)=>{const c=g.attributes.color.array;for(let i=0;i<c.length;i+=3){c[i]*=t[0];c[i+1]*=t[1];c[i+2]*=t[2]}return g};
export const redBush=(seed,hi)=>tinted(bushGeo(seed,hi,true),[1.25,.95,.22]);
/** big heart leaves on long stalks */
export function taroGeo(seed,hi){const G=new Geo(),R=rng(seed),n=hi?9:5;for(let i=0;i<n;i++)leafStrip(G,V(Math.sin(i*2.4)*.07,0,Math.cos(i*2.4)*.07),i*2.4+R()*.4,1.35-(i/n)*.75,.85+R()*.45,.30,2.1,C.banana,{seg:hi?5:3,cols:1,fold:.3,ph:R()*6,bend:.25,up:.7,tint:[.78,.95,.7]});return G.done()}
/** stiff grey-green swords in a rosette */
export function aloeGeo(seed,hi){const G=new Geo(),R=rng(seed),n=hi?17:9;for(let i=0;i<n;i++)leafStrip(G,V(0,-.03,0),i*2.4+R()*.2,.25+1.1*i/n,.62+R()*.3,.075,.35,C.blade,{seg:hi?3:2,cols:1,fold:-.6,ph:R()*6,bend:.03,flut:.1,up:.5,tint:[.85,1.0,1.05]});return G.done()}
/** creeping ground cover: a low mat of leaves */
export function creepGeo(seed,hi){const G=new Geo(),R=rng(seed),n=hi?13:6,s=hi?.36:.55;for(let i=0;i<n;i++){const a=i*2.4,r=Math.sqrt(i/n)*1.05,x=Math.sin(a)*r,z=Math.cos(a)*r,y=.05+.16*(1-r)*R()+.03*(i%3),t=R()*6,ux=Math.sin(t),uz=Math.cos(t),sh=.55+.35*R(),tl=(R()-.5)*.5,b=[];for(const[u,v]of[[-1,-1],[1,-1],[1,1],[-1,1]])b.push(G.v([x+(u*ux+v*uz)*s,y+u*tl*s,z+(u*uz-v*ux)*s],[tl*-ux,1,tl*-uz],uvc(C.leaf,u*.5+.5,v*.5+.5),[sh,sh,sh*.9],[.02,.12,t]));G.quad(...b)}return G.done()}
/** chest-high reeds */
export function reedGeo(seed,hi){const G=new Geo(),R=rng(seed),n=hi?13:7;for(let i=0;i<n;i++){const a=i*2.4+R(),r=.05+.38*Math.sqrt(i/n),g=.75+R()*.45;blade(G,Math.sin(a)*r,Math.cos(a)*r,a+(R()-.5),.8+R()*.75,hi?.022:.042,.12+R()*.42,[.36*g,.36*g,.24*g],[1.05*g,.95*g,.62*g],i,.2,!hi)}return G.done()}
/** weed the tide left behind */
export function kelpGeo(seed){const G=new Geo(),R=rng(seed);for(let i=0;i<11;i++){const x0=(R()-.5)*.7,z0=(R()-.5)*.3;let a=R()*6,x=x0,z=z0;const W=.022+R()*.016,c=i%3?[.34,.20,.09]:[.20,.21,.09],row=[];for(let j=0;j<=4;j++){const w=W*(j==4?.3:1),y=.02+.035*Math.abs(Math.sin(j*1.7+i));row.push([-1,1].map(s=>G.v([x+Math.cos(a)*s*w,y,z-Math.sin(a)*s*w],[0,1,0],uvc(C.blade,s*.5+.5,j/4),c,[0,.02,i])));if(j)G.quad(row[j-1][0],row[j][0],row[j][1],row[j-1][1]);a+=(R()-.5)*1.7;x+=Math.sin(a)*.1;z+=Math.cos(a)*.1}}return G.done()}
/** bamboo clump */
export function bambooGeo(seed,hi,far){const G=new Geo(),R=rng(seed),n=hi?11:far?4:7;for(let i=0;i<n;i++){const a=i*2.4,r=.12+Math.sqrt(i/n)*.75,x=Math.sin(a)*r,z=Math.cos(a)*r,H=5+R()*3.4,q=V(x*1.9+(R()-.5)*.8,H,z*1.9+(R()-.5)*.8),sh=.8+R()*.4;const v0=G.p.length/3;stem(G,V(x,-.4,z),q,far?.09:.06,.03,hi?6:3,.5);for(let j=v0;j<G.p.length/3;j++){G.c[j*3]=.72*sh;G.c[j*3+1]=.86*sh;G.c[j*3+2]=.32*sh}for(let j=0;j<(hi?7:far?2:3);j++){const t=.42+.58*j/(hi?6:far?1:2),p=V(x,0,z).lerp(q,t).setY(H*t),s=(hi?.62:far?1.5:1.0)*(1.15-t*.3),e=R()*6;const X=V(Math.sin(e),.2,Math.cos(e)),b=[];for(const[u,v]of[[-1,-1],[1,-1],[1,1],[-1,1]])b.push(G.v([p.x+X.x*u*s,p.y+v*s*.75-Math.abs(u)*.1,p.z+X.z*u*s],[X.x*u*.4,.8,X.z*u*.4],uvc(C.leaf,u*.5+.5,v*.5+.5),[.82,.95,.62],[t*.7,.35,e]));G.quad(...b)}}return G.done()}
/** plane-cut boulder: crisp facets, slight erosion noise */
export function rockGeo(seed,det=5,cuts=16,sq=.8){const R=rng(seed);let g=new THREE.IcosahedronGeometry(1,det);g.deleteAttribute('uv');g.deleteAttribute('normal');g=mergeVertices(g,1e-4);const p=g.attributes.position,pl=[];for(let i=0;i<cuts;i++){const y=1-2*(i+.5)/cuts,a=i*2.4+R(),r=Math.sqrt(1-y*y);pl.push([V(Math.cos(a)*r+(R()-.5)*.5,y+(R()-.5)*.4,Math.sin(a)*r+(R()-.5)*.5).normalize(),.60+R()*.28])}
  const v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);for(const[n,d]of pl){const e=v.dot(n)-d;if(e>0)v.addScaledVector(n,-e*.94)}
    const f=fbm(v.x*3+v.y*2.1+seed,v.z*3-v.y*1.7+9,3)-.5;v.multiplyScalar(1+f*.22);v.y*=sq;p.setXYZ(i,v.x,v.y,v.z)}
  g=toCreasedNormals(g,.6);const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++){const y=g.attributes.position.getY(i),s=.62+.38*smooth(-.55,.15,y);c[i*3]=c[i*3+1]=c[i*3+2]=s}g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));return g}

/** plants shaken by someone moving through them: x,z,start time,strength */
export const uRus={value:[0,1,2,3].map(()=>new THREE.Vector4(1e6,0,-99,0))};
const SW=`{float am=.55+uStorm*1.6;vec3 ip=vec3(0.);
#ifdef USE_INSTANCING
ip=instanceMatrix[3].xyz;
#endif
float ph=dot(ip.xz,vec2(.071,.053));float gust=.6+.4*sin(uTime*.37+ip.x*.02+ip.z*.017);
vec3 wd=vec3(uWind.x,0.,uWind.y)*(sin(uTime*1.05+ph)*.09+.10*gust)*am*aSway.x*KB;
wd+=vec3(sin(uTime*1.35+aSway.z*1.7+ph*2.),.5*sin(uTime*1.7+aSway.z),cos(uTime*1.15+aSway.z*2.1+ph))*.035*am*aSway.x*KB;float fl=sin(uTime*2.1+aSway.z+ph*3.)*.075+sin(uTime*4.7+aSway.z*2.+position.x)*.022;
#ifdef USE_INSTANCING
#ifdef RUSTLE
for(int i=0;i<4;i++){float ra=uTime-uRus[i].z;if(ra<1.6){vec2 rd=ip.xz-uRus[i].xy;float rq=dot(rd,rd);if(rq<7.3){float rw=(1.-rq/7.3)*uRus[i].w*exp(-ra*2.3)*min(ra*14.,1.)*(.25+max(position.y,0.));rw=min(rw,1.2);wd+=vec3(sin(ra*23.+rd.x*3.+position.y*2.),.35*sin(ra*31.+position.x*4.),cos(ra*19.+rd.y*3.+position.y*2.))*rw*.34;}}}
#endif
mat3 im=mat3(instanceMatrix);float s2=dot(im[0],im[0]);wd=transpose(im)*wd/s2;
#endif
transformed+=wd;transformed.y+=fl*aSway.y*am*1.7;transformed.xz+=vec2(fl,-fl)*aSway.y*am*.8;FADE}
`;
const FADEG=`
#ifdef USE_INSTANCING
{float dc=distance(cameraPosition.xz,ip.xz);transformed*=1.-smoothstep(FD0,FD1,dc);}
#endif
`;
export function foliageMat(tex,kb,fade){
  const vs='#define RUSTLE\n'+SW.replaceAll('KB',kb.toFixed(2)).replace('FADE',fade?FADEG.replace('FD0',(fade*.72).toFixed(1)).replace('FD1',fade.toFixed(1)):'');
  const m=patch(new THREE.MeshStandardMaterial({map:tex,alphaTest:.42,side:THREE.DoubleSide,vertexColors:true,roughness:.86,envMapIntensity:.42}),'fol'+kb+'_'+(fade||0),{uniforms:{uRus},vpars:'attribute vec3 aSway;uniform vec4 uRus[4];flat varying float vTn;',pars:'flat varying float vTn;float bkF=0.;',vert:vs+'\n#ifdef USE_INSTANCING\nvTn=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*43758.5);\n#else\nvTn=.5;\n#endif\n',
    map:`vec4 fx=texture2D(map,vMapUv);{vec2 q=vMapUv*vec2(${A*2}.,${A}.);float l=.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))+1e-6);fx.a*=1.+max(l,0.)*.22;diffuseColor*=fx;/* no two trees the same green; the odd one turning */float bk=max(step(.1255,vMapUv.x)*step(vMapUv.x,.1875),step(.751,vMapUv.x)*step(vMapUv.x,.8745)*step(.5,vMapUv.y));diffuseColor.rgb*=mix(mix(vec3(.80,.90,.78),vec3(1.16,1.08,.86),vTn),vec3(.86+.24*vTn),bk);fx.a=mix(fx.a,1.,bk);bkF=bk;}`,
    normB:'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;',norm:`if(vMapUv.x>.1255&&vMapUv.x<.1875||vMapUv.x>.751&&vMapUv.x<.8745&&vMapUv.y>.5){/* bark stands out: height from its own light and dark */float hB=dot(fx.rgb,vec3(.4))*.055;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hB)*r1+dFdy(hB)*r2));vec3 nU=inverseTransformDirection(normal,viewMatrix);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.105,.03)*(1.+fx.g),smoothstep(.45,1.1,nU.y+.30*sin(vWP.y*2.3+vWP.x*2.)+.25*sin(vWP.z*3.1+vWP.y))*.5);}`,
    // light leaking through the leaves when looking toward the sun
    emis:`{vec3 vd=normalize(vWP-cameraPosition);float ao=smoothstep(.15,.9,vColor.g);float tr=(pow(max(dot(vd,uSunDir),0.),3.)*.62+.085)*ao*(1.-bkF);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.15,.45)*uSunCol*tr*(1.-uNight*.9)*.8;}`});
  const d=new THREE.MeshDepthMaterial({map:tex,alphaTest:.42,side:THREE.DoubleSide});
  d.onBeforeCompile=s=>{Object.assign(s.uniforms,{});s.uniforms.uTime=m.userData.g.uTime;s.uniforms.uStorm=m.userData.g.uStorm;s.uniforms.uWind=m.userData.g.uWind;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aSway;uniform float uTime,uStorm;uniform vec2 uWind;').replace('#include <begin_vertex>','#include <begin_vertex>\n'+vs.replace('#define RUSTLE\n','').replace(/\n#ifdef USE_INSTANCING\n\{float dc[\s\S]*?#endif/,''))};
  d.customProgramCacheKey=()=>'fold'+kb;m.userData.depth=d;return m}
