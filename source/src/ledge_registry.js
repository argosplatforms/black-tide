// Everything a hand may take hold of. One entry per edge, made by whoever builds the thing: roofs, sills, awnings, balconies, beams, ships.
// What is not in here cannot be grabbed: no bare walls, no air. Rock on the islands is felt for by itself (climb.js), and only where it really has an edge.
//
//   registerLedge({ kind:'awning', on:world, a:[x,y,z], b:[x,y,z], out:[nx,nz] })
//
//   kind   one of LEDGES below
//   on     what it belongs to: anything with a list `ledges` (the world while it is built, a Kit's world, a ship's climb). Its points are in that thing's own space, so a ship carries hers along
//   a, b   the two ends of the hand line, metres, on the outer upper edge. Or line:[[x,y,z],...] for a bent one
//   out    which way a man hangs: [x,z], away from the wall. Left out for a bent line: worked out from `mid` (a point inside, [x,z])
//   depth  how far he can reach over the edge to pull himself up (m), left out: from the kind
//   foot   false: nothing below for his boots, they swing. A number: a sill or beam that far below the hands to stand on. Left out: felt for when he hangs there
//   part   any name, for you
const {hypot,abs}=Math;
/** wall: his boots usually find one. depth: room to pull up. up: he may go over it */
export const LEDGES={
 roof:    {depth:.55,wall:1,snd:'stepStone'},  // eaves, gable ends, flat roofs
 sill:    {depth:.22,wall:1,snd:'stepStone'},  // window sills
 trim:    {depth:.20,wall:1,snd:'stepStone'},  // string courses, cornices, stone bands
 awning:  {depth:.60,wall:0,snd:'stepWood'},   // canopies of wood or cloth
 balcony: {depth:.50,wall:0,snd:'stepWood'},   // the floor of a balcony and its rail, tops of masts
 beam:    {depth:.30,wall:0,snd:'stepWood'},   // timber that stands out, lintels
 wall:    {depth:.45,wall:1,snd:'stepStone'},  // the top of a wall that stands free, crates, blocks
 gunwale: {depth:.70,wall:1,snd:'stepWood'},   // the edge of a ship or a boat
 rail:    {depth:.40,wall:0,snd:'stepWood'},   // rails inside a ship: quarterdeck, forecastle
 bowsprit:{depth:.40,wall:0,snd:'stepWood'},
 plank:   {depth:.40,wall:0,snd:'stepWood'}};
const OLD={eave:'roof',wallTop:'wall',ledge:'trim',caprail:'gunwale'};
export const ledgeKind=k=>LEDGES[k]?k:OLD[k]||null;
const bad=(o,s)=>{throw new Error('ledge '+(o.part||o.kind||'?')+': '+s)};
export function registerLedge(o){const kind=ledgeKind(o.kind),K=LEDGES[kind];if(!K)bad(o,'no kind '+o.kind);const T=o.on?.ledges;if(!T)bad(o,'on has no ledges');
  const L=o.line||[o.a,o.b];if(!L[0]||!L[1])bad(o,'two ends are needed');for(const p of L)if(!(p[0]===p[0]&&p[1]===p[1]&&p[2]===p[2]))bad(o,'a point is not a number');
  let first=null;for(let i=0;i<L.length-1;i++){const a=L[i],b=L[i+1],dx=b[0]-a[0],dz=b[2]-a[2],l=hypot(dx,dz);if(l<.02)continue;let nx,nz;if(o.out){[nx,nz]=o.out}else if(o.mid){nx=dz/l;nz=-dx/l;if((a[0]-o.mid[0])*nx+(a[2]-o.mid[1])*nz<0){nx=-nx;nz=-nz}}else bad(o,'out or mid is needed');const n=hypot(nx,nz);if(!(n>.5))bad(o,'out is no direction');
    const e={ax:a[0],ay:a[1],az:a[2],bx:b[0],by:b[1],bz:b[2],nx:nx/n,nz:nz/n,kind,depth:o.depth??K.depth};if(o.foot!==undefined)e.foot=o.foot;if(o.part)e.part=o.part;if(o.mi!==undefined)e.mi=o.mi;if(o.auto)e.auto=1;o.on.addLedge?o.on.addLedge(e):T.push(e);first??=e}
  return first}
/** the edge of a ship all round: from her own rail line. rail(z) height, half(y,z) half width there, gate: [z, half width] stays open */
export function shipLedges(on,{rail,half,z0,z1,gate,step=1.1}){const n=Math.max(4,Math.ceil((z1-z0)/step));for(const s of[-1,1]){let p=null;for(let i=0;i<=n;i++){const z=z0+(z1-z0)*i/n,y=rail(z),q=[s*(half(y,z)+.03),y+.10,z];if(p&&(!gate||abs((p[2]+z)/2-gate[0])>gate[1])&&abs(q[1]-p[1])<.8){const dx=q[0]-p[0],dz=z-p[2],l=hypot(dx,dz);registerLedge({kind:'gunwale',on,a:p,b:q,out:[s*abs(dz)/l,-s*dx/l*Math.sign(dz)],part:'gunwale'})}p=q}}}
