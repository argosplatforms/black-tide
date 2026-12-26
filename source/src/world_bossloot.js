// What a captain kept round his arena: a hoard of chests of every make, set against the walls and between the wreckage where nobody fights, each one facing the ring.
// They stand sealed while he does. Places are felt for in the finished world, so they never end up in a wall, on a slope, in the way in or in the fighting circle (agent WORLD)
import { rng } from './util.js';
const TAU=Math.PI*2;
/* who, where, his ring, and what he hoarded: [tier, make]. 3 = has handles, carried home; 1 and 2 are opened where they stand */
const HOARD={
 ned:["Blackbeard's Haven",[[3,'ember'],[2,'garrison'],[2,'reliquary'],[2,'cairn'],[1,'smuggler'],[1,'garrison'],[1,'guild']]],
 widow:["Widow's Watch",[[3,'bone'],[2,'reliquary'],[2,'temple'],[2,'guild'],[1,'cairn'],[1,'smuggler'],[1,'temple']]],
 hale:['Fort Sovereign',[[3,'navy'],[2,'garrison'],[2,'guild'],[2,'garrison'],[1,'garrison'],[1,'smuggler'],[1,'guild']]],
 hangman:['Gallows Cay',[[3,'marauder'],[2,'garrison'],[2,'reliquary'],[2,'cairn'],[1,'smuggler'],[1,'cairn'],[1,'guild']]],
 tidecaller:["Kraken's Spine",[[3,'kraken'],[2,'clam'],[2,'reliquary'],[2,'temple'],[1,'clam'],[1,'temple'],[1,'cairn']]],
 crake:["Dead Man's Cove",[[3,'sea'],[2,'guild'],[2,'garrison'],[2,'reliquary'],[1,'smuggler'],[1,'guild'],[1,'cairn']],[48.3,2.6,-19.3,9.6]],
 king:['The Hollow',[[3,'royal'],[3,'star'],[2,'temple'],[2,'reliquary'],[2,'clam'],[2,'guild'],[1,'cairn'],[1,'temple'],[1,'clam']],[4.9,2.04,-62.6,8.6]]};
export function bossLoot(w){const out=w.bossLoot=[],log=w.bossLootLog={};
  for(const id in HOARD){const[isl,L,at]=HOARD[id],I=w.islands.find(i=>i.name==isl);if(!I)continue;const raid=(w.raids||[]).find(r=>(r.boss=='isolde'?'widow':r.boss)==id);let A=raid?.arena;
    if(!A&&at){const s=Math.sin(I.face),c=Math.cos(I.face);A={x:I.x+at[0]*c+at[2]*s,y:at[1],z:I.z-at[0]*s+at[2]*c,r:at[3]}}if(!A)continue;
    const R=rng(I.seed*131|0||9),bs=raid?.bossSpot||w.bossSpots?.[id],busy=[];for(const c of[...(raid?.chests||[]),...(w.chestSpots||[]),...(w.relics||[]),...(w.loot||[]),...(w.capPoints||[])])if(Math.abs(c.x-A.x)<30&&Math.abs(c.z-A.z)<30)busy.push([c.x,c.z,2.4]);for(const e of[...(raid?.entry||[]),...(raid?.guards||[])])busy.push([e.x,e.z,1.6]);for(const f of w.climbSrc.faces)if(Math.abs(f.x-A.x)<24&&Math.abs(f.z-A.z)<24){busy.push([f.x+f.nx*.7,f.z+f.nz*.7,1.4]);if(f.to)busy.push([f.to[0],f.to[2],1.2])}if(raid?.vault)busy.push([raid.vault.x,raid.vault.z,2.6]);if(id=='tidecaller')/* the broad steps up to the ring, and the way to the treasure room, stay free */for(const[u,v,r]of[[0,12,3.2],[0,-12,3.2],[12.4,0,2.6]]){const s=Math.sin(I.face),c=Math.cos(I.face);busy.push([I.x+u*c+v*s,I.z-u*s+v*c,r])}if(bs)busy.push([bs.x,bs.z,3]);
    const fl=(x,z,y)=>w.floorAt(x,z,y+.6),C=[];
    /** can a man walk there from the middle of the ring, or along it */
    const clear=(x0,z0,x1,z1,y)=>{const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.4);let h=y;for(let i=1;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n,f=w.floorAt(x,z,h);if(f>h+.5||f<h-1.2||!w.standAt(x,f+.02,z,.26))return null;h=f}return h};
    for(let q=A.r+.2;q<A.r+6.2;q+=.45)for(let i=0;i<72;i++){const a=i/72*TAU,s=Math.sin(a),c=Math.cos(a),x=A.x+s*q,z=A.z+c*q;let f=null;
        /* three ways to come to it: straight, or from the ring a little to either side */for(const e of[0,.3,-.3,.6,-.6]){const x0=A.x+Math.sin(a+e)*(A.r-1.2),z0=A.z+Math.cos(a+e)*(A.r-1.2),y0=fl(x0,z0,A.y);if(Math.abs(y0-A.y)>.8)continue;f=clear(x0,z0,x-s*1.05,z-c*1.05,y0);if(f!=null)break}if(f==null)continue;
        const y=w.floorAt(x,z,f+.1);if(Math.abs(y-f)>.4||!w.standAt(x,y+.02,z,.62))continue;let lo=y,hi=y;for(const[u,v]of[[.5,.32],[-.5,.32],[.5,-.32],[-.5,-.32]]){const g=w.floorAt(x+u*c+v*s,z-u*s+v*c,y+.1);lo=Math.min(lo,g);hi=Math.max(hi,g)}if(hi-lo>.24)continue;if(busy.some(b=>Math.hypot(b[0]-x,b[1]-z)<b[2]))continue;
        /* something at its back makes it a place */let back=0;for(const d of[.75,1.0,1.3,1.7])if(!w.standAt(x+s*d,y+.02,z+c*d,.12)){back=2-d;break}C.push({x,y:(lo+hi)/2,z,a,q,back,j:R()})}
    const got=[];for(const[tier,kind]of L){let b=null,bs_=-1e9;for(const p of C){let d=9;for(const g of got)d=Math.min(d,Math.hypot(g.x-p.x,g.z-p.z));if(d<1.9)continue;const v=Math.min(d,4.6)*.9+p.back*1.5+p.j*.9-(p.q-A.r)*.10;if(v>bs_){bs_=v;b=p}}if(!b)break;got.push(b);const rot=b.a+Math.PI+(b.j-.5)*.5;out.push({x:+b.x.toFixed(2),y:+b.y.toFixed(2),z:+b.z.toFixed(2),rot:+rot.toFixed(3),tier,kind,hb:id,isl,raid})}
    log[id]=[got.length,C.length]}
  /* every chest that the game puts out gets its hull now, switched off by its height, so nothing has to be rebuilt when one is opened or comes back */
  for(const c of[...(w.chestSpots||[]),...(w.raids||[]).flatMap(r=>r.chests||[]),...out]){if(c.swim)continue;c.col={x:c.x,z:c.z,hx:.50,hz:.31,rot:c.rot||0,y0:-999,y1:-998,ck:1};w.colliders.push(c.col)}
  w.surfDirty();return out}
