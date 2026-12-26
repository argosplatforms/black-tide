// Debug only: a camera that goes round everything that was given a new body, one after the other. Not in the website or the app.
//   F7 or the button in the debug menu: on and off.   ] next   [ back   \ a quarter of the speed   J frightens the animal it is looking at
//   Each animal is visited where it lives; every old stone and every landmark where it stands.
import { HOMES, BiomeWildlifeRegistry } from './wildlife.js';
import { clamp, lerp } from './util.js';
const H=Math.hypot,S=Math.sin,C=Math.cos;
/** x: {world, camera, wild(), say(t), play()} */
export function makeShowcase(x){let on=false,i=0,t=0,L=null,slow=false,a=null,ax=0,ay=0,az=0,w8=0;
  const list=()=>{const l=[];for(const[id]of BiomeWildlifeRegistry){const h=Object.entries(HOMES).find(([,v])=>v.some(q=>q[0]==id))?.[0]||'Port Haven';l.push({k:'animal',id,isl:h,n:id[0].toUpperCase()+id.slice(1)})}const seen=new Set();for(const s of x.world.stones||[]){const n=s.id.replace(/[-\d.]+$/,'');if(seen.has(n))continue;seen.add(n);const e=s.runes[0]?.[3]??s.turn?.ry??0;l.push({k:'stone',x:s.x,y:s.y,z:s.z,r:Math.max(3.2,Math.min(12,(s.r-6)*1.3)),f:e,isl:s.isl,n:'Stone: '+n})}for(const m of x.world.landmarks||[])l.push({k:'place',x:m.cx,y:x.world.heightAt(m.cx,m.cz)+1,z:m.cz,r:m.r+4,f:Math.atan2(m.stand.x-m.cx,m.stand.z-m.cz),isl:m.isl,n:m.name});return l};
  const go=d=>{L??=list();i=(i+d+L.length)%L.length;t=0;a=null;w8=0;x.say((i+1)+' of '+L.length+': '+L[i].n+', '+L[i].isl)};
  const put=(X,Y,Z,f,d,h,dt)=>{const px=X+S(f)*d,pz=Z+C(f)*d,g=Math.max(x.world.heightAt(px,pz),0)+.35;x.camera.position.set(px,Math.max(g,Y+h),pz);x.camera.lookAt(X,Y,Z);x.camera.updateMatrixWorld()};
  return{get on(){return on},get k(){return slow?.25:1},toggle(){on=!on;if(on)go(0);else{slow=false;x.say('Showcase off')}return on},next:()=>on&&go(1),back:()=>on&&go(-1),slow(){slow=!slow;x.say(slow?'Quarter speed':'Normal speed')},
    key(e){if(e.code=='F7'){e.preventDefault();this.toggle();return true}if(e.code=='Backslash'){this.slow();return true}if(!on)return false;if(e.code=='BracketRight')go(1);else if(e.code=='BracketLeft')go(-1);else if(e.code=='KeyJ'&&a)x.wild().scare(a.x,a.z,30);else return false;return true},
    /** after the game has set its own camera. real: seconds on the clock, not slowed */
    cam(real){if(!on)return;t+=real;const q=L[i];if(q.k!='animal'){put(q.x,q.y,q.z,q.f+.55*S(t*.22)+(t>12?(t-12)*.12:0),q.r*(1.25+.25*C(t*.3)),1.1+.8*S(t*.25),real);if(t>18)go(1);return}
      const w=x.wild(),I=x.world.islands.find(k=>k.name==q.isl);if(a&&(a.dead||a.isl!=q.isl||!w.L.includes(a)))a=null;if(!a){w8+=real;const f=w.L.filter(b=>b.sp.id==q.id&&!b.dead&&!b.hold&&(b.isl==q.isl||q.isl==null));if(f.length){a=f[0];ax=a.x;ay=a.y;az=a.z;t=0}else{put(I.x,Math.max(0,x.world.heightAt(I.x,I.z))+4,I.z,w8*.3,26,9,real);if(w8>14)go(1);return}}
      const sz=({horse:2.1,deer:1.5,boar:1.3,croc:2.2,pelican:1.1,heron:1.2,hare:.6,iguana:.9,macaw:.6,gull:.6,crab:.35,bat:.7})[q.id]||1,k=1-Math.exp(-real*7);ax=lerp(ax,a.x,k);ay=lerp(ay,a.y,k);az=lerp(az,a.z,k);put(ax,ay+sz*.42,az,t*.35+.6,sz*(a.fly?3.6:2.3),sz*.45,real);if(t>9&&!q.f){q.f=1;w.scare(a.x,a.z,30)}if(t>17){q.f=0;go(1)}}}}
