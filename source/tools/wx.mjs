import {Weather,SPELLS} from '../src/weather.js';
let seed=1;const R=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
let all={fine:0,grey:0,rain:0,n:0},minGap=1e9,maxGap=0,maxRain=0,minRain=1e9,bolts=[],mx=0,first=1e9;const ev=[];
for(let run=0;run<5;run++){seed=run*7919+11;const S={storm:0,stormT:0,wx:0},W=new Weather(R);W.fresh(S);const dt=1/20;let c={fine:0,grey:0,rain:0},wet=0,since=0,had=false,b=0;const N=20*3600/dt;
for(let i=0;i<N;i++){const t=i*dt;const p=S.storm;W.step(S,dt);mx=Math.max(mx,Math.abs(S.storm-p)/dt);const k=S.storm>.3?'rain':S.storm>.2?'grey':'fine';c[k]+=dt;if(W.bolt(t,S.storm))b++;
 if(k=='rain'){if(!wet){if(had){minGap=Math.min(minGap,since);maxGap=Math.max(maxGap,since)}else first=Math.min(first,t);had=true;b=0;W.top=0}wet+=dt;W.top=Math.max(W.top,S.storm);since=0}else{if(wet){maxRain=Math.max(maxRain,wet);minRain=Math.min(minRain,wet);if(W.top>.7)bolts.push(b);wet=0}since+=dt}}
const T=20*3600;console.log('run',run,'fine',(c.fine/T*100).toFixed(1)+'%','grey',(c.grey/T*100).toFixed(1)+'%','rain',(c.rain/T*100).toFixed(1)+'%');for(const k in c)all[k]+=c[k];all.n+=T}
console.log('100 h: fine',(all.fine/all.n*100).toFixed(1),'grey',(all.grey/all.n*100).toFixed(1),'rain',(all.rain/all.n*100).toFixed(1));
console.log('dry gap min',(minGap/60).toFixed(1),'max',(maxGap/60).toFixed(1),'min; rain',minRain.toFixed(0),'-',maxRain.toFixed(0),'s; first rain after',(first/60).toFixed(1),'min; flashes per squall avg',(bolts.reduce((a,b)=>a+b,0)/bolts.length).toFixed(2),'max',Math.max(...bolts),'of',bolts.length,'; fastest change',mx.toFixed(3),'/s');
