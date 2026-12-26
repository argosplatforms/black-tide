// The register of weapons: one entry for each, and everything that differs from weapon to weapon but is no mesh stands here. Hanging, drawing, swinging, the weight of a blow and
// the choice of sounds all read it. The grips stay in ARM_GRIPS (arms.js, measured on the meshes) and the holds in RAW (human_holds.js); an entry shows them under one name.
//
// To add a weapon: a mesh builder in MK and a line in ARMS_* (arms.js), then
//   registerWeapon('falchion',{like:'cutlass',gripPrimary:{p:[0,0,0],axis:[0,1,0],up:[1,0,0],r:.017},staggerPower:1.1,sheathMount:{p:.11,gr:.09}})
// What is left out comes from `like`. It is then drawn along its sheath, blended, kept off body and cloak, and heard, like the others.
import { ARM_GRIPS, geo } from './arms.js';
/* kind   blade | gun | relic | throw        style  the chain of blows in human_swords.js
 * draw   seconds: hand to the hilt, out of the sheath, to the hold (put away: the same backwards)
 * two    left fist: how far below the right one (m), and the least when the arm runs out
 * heft   how heavy it sounds and moves in the hand     staggerPower  how hard it throws people about     bite  how long a blow stands still in what it hits     cut  chance that a killing blow takes something off
 * poise  how much of a man's stand one plain blow takes (1 = he is on his knees); a big one takes 1.6 times that. From .3 on it also fells anybody under half his strength (stagger.js)
 * audio  swing and hit families of audio.js
 * mount  at: 'hip' | 'back' | 'sling' | 'sash' | 'none'. side 1 left hip, -1 right hip.  o: the grip on the body (bind pose, m)  y: the way the point goes  x: the way the edge looks
 *        p pivot along the blade  gr room for the guard  sk how heavy it hangs (1 a sword, less = slower)  dm its damping
 *        loop: no sheath but a ring round it there (r its radius, hl the length below)  gy: where on the haft the hand takes it
 *        back only: tilt from upright (rad), ch: [mouth, depth] of the channel that holds it, trav: how far the arm pulls it along its axis before it may turn */
const B=(o)=>({kind:'blade',heft:1,staggerPower:1,bite:1,style:'cutlass',...o});
const W={
 dagger:B({poise:.05,cut:0.12,style:'dagger',heft:.45,staggerPower:.65,bite:.6,audio:'knife',draw:[.14,.11,.18],mount:{at:'hip',o:[.226,.985,.150],y:[.03,-.90,-.40],p:.10,gr:.058}}),
 shortsword:B({poise:.08,cut:0.22,style:'short',heft:.7,staggerPower:.8,bite:.75,audio:'sword',draw:[.14,.13,.20],mount:{at:'hip',o:[.234,.990,.158],y:[.07,-.66,-.74],p:.10,gr:.078}}),
 cutlass:B({poise:.13,cut:0.5,audio:'sword',draw:[.15,.15,.22],mount:{at:'hip',o:[.240,1.000,.178],y:[.10,-.62,-.72],p:.10,gr:.086}}),
 sabre:B({poise:.11,cut:0.55,style:'sabre',heft:.85,staggerPower:.95,bite:.95,audio:'sword',draw:[.15,.15,.22],mount:{at:'hip',o:[.240,1.003,.182],y:[.10,-.60,-.73],p:.11,gr:.092}}),
 rapier:B({poise:.07,cut:0.1,style:'rapier',heft:.7,staggerPower:.75,bite:.85,audio:'rapier',draw:[.15,.17,.22],mount:{at:'hip',o:[.238,1.006,.180],y:[.09,-.58,-.79],p:.12,gr:.090}}),
 cudgel:B({poise:.24,cut:0,style:'cudgel',heft:1,staggerPower:1.1,bite:1.1,audio:'blunt',draw:[.14,.11,.18],two:[.125,.095],mount:{at:'hip',side:-1,loop:.085,r:.034,hl:.47,gy:.015,o:[-.268,.835,-.125],y:[.03,.99,.02],x:[.3,0,.95],p:.085}}),
 /* the two heavy ones hang on the right of his back, over whatever he wears: hilt up beside the shoulder, flat against him */
 greatsword:B({poise:.5,cut:0.9,style:'heavy',heft:1.8,staggerPower:1.75,bite:1.65,audio:'great',draw:[.18,.20,.27],two:[.155,.105],mount:{at:'back',tilt:.49,o:[-.205,1.585],p:.10,ch:[.655,.372],trav:.405}}),
 axe:B({poise:.55,cut:0.75,style:'axe',heft:1.7,staggerPower:1.4,bite:1.4,audio:'axe',draw:[.18,.18,.26],two:[.235,.150],mount:{at:'back',tilt:.46,o:[-.115,1.410],p:-.10,gy:-.20,ch:[.51,.33],trav:.38}}),
 flintlock:{kind:'gun',long:false,heft:.8,audio:'pistol'},duelling:{kind:'gun',long:false,heft:.8,audio:'duel'},
 blunderbuss:{kind:'gun',long:true,heft:1.3,audio:'blunder'},rifle:{kind:'gun',long:true,heft:1.3,audio:'rifle'},volley:{kind:'gun',long:true,heft:1.3,audio:'volley'},harpoon:{kind:'gun',long:true,heft:1.3,audio:'rifle'},mortar:{kind:'gun',long:true,heft:1.3,audio:'mortar'},
 trident:{kind:'relic',heft:1.4,two:[-.40,-.15],audio:'rapier'},jelly:{kind:'relic',heft:1.2,audio:'staff'},conch:{kind:'relic',heft:.6,audio:'blunt'},eye:{kind:'relic',heft:.6,audio:'staff'},lantern:{kind:'relic',heft:.6,audio:'staff'},doll:{kind:'relic',heft:.6,audio:'knife'},
 grenade:{kind:'throw',heft:.6},smoke:{kind:'throw',heft:.6},bottle:{kind:'throw',heft:.6},bait:{kind:'throw',heft:.6},grapple:{kind:'throw',heft:.6}};
/** what has no sheath: stuck in the sash (p fist, b thumb side, e knuckles, a: where the hand has it when it is clear; hip space), or on a sling across the back */
const SASH={gun:{at:'sash',p:[-.085,1.045,.215],b:[.62,.52,-.58],e:[.55,-.80,.10],a:[-.300,1.090,.400],draw:[.13,.09,.15]},other:{at:'sash',p:[-.235,.925,.010],b:[.05,.93,.36],e:[.05,-.36,.93],a:[-.335,1.010,.260],draw:[.13,.08,.16]}},SLING={at:'sling',draw:[.18,.16,.20]};
const DEF={kind:'relic',heft:.6,staggerPower:1,bite:1,style:'cutlass',audio:'sword'};
const R=new Map(),HOOK=[];
class Weapon{constructor(id,c){this.id=id;Object.assign(this,DEF,c);const m=this.mount;if(m){m.T=this.draw;m.back=m.at==='back'}else{this.mount=this.kind==='gun'?this.long?SLING:SASH.gun:SASH.other;this.draw??=this.mount.draw}}
 /** right fist and left fist: {p,axis,up,r} on the mesh */
 get gripPrimary(){return ARM_GRIPS[this.id]?.main||null}
 get gripSecondary(){return ARM_GRIPS[this.id]?.off||null}
 /** from the fist to the point, or along the barrel from grip to muzzle (m) */
 get bladeLength(){const D=this.kind==='gun'?null:geo(this.id,null);return D?.tip?Math.hypot(D.tip.x,D.tip.y):0}
 get barrelLength(){const g=ARM_GRIPS[this.id];return g?.barrel&&g.muzzle?g.muzzle[0]*g.barrel[0]+g.muzzle[1]*g.barrel[1]:0}
 /** weapon space */
 get edgeForwardAxis(){return ARM_GRIPS[this.id]?.main.up||[1,0,0]}
 get sheathMount(){return this.mount}
 /** the way it comes out, in weapon space: hilt first */
 get sheathExtractionAxis(){const g=ARM_GRIPS[this.id];return g?.barrel?[-g.barrel[0],-g.barrel[1],0]:[0,this.mount.loop!==undefined?1:-1,0]}
 get audioProfile(){return{family:this.audio,heft:this.heft}}}
for(const k in W)R.set(k,new Weapon(k,W[k]));
/** the entry of a weapon (a cutlass for null: what everybody has by birth) */
export const weapon=id=>R.get(id||'cutlass');
export const weaponIds=()=>[...R.keys()];
/** fn(id,entry,cfg) hears of every weapon that is registered later: human_holds.js takes hold, spring and grips from there */
export const onWeapon=fn=>{HOOK.push(fn)};
/** cfg: gripPrimary, gripSecondary, sheathMount, staggerPower, audioProfile {family,heft}, draw, two, style, bite, hold (an entry like RAW), spring; like: id to take the rest from */
export function registerWeapon(id,cfg={}){const L=R.get(cfg.like||'cutlass'),{like,gripPrimary,gripSecondary,sheathMount,audioProfile,hold,spring,bladeLength,barrelLength,edgeForwardAxis,sheathExtractionAxis,...c}=cfg,own=L.kind==='blade';
 if(gripPrimary||!ARM_GRIPS[id])ARM_GRIPS[id]={...ARM_GRIPS[L.id],...(gripPrimary?{main:{...ARM_GRIPS[L.id].main,...gripPrimary}}:{}),...(gripSecondary!==undefined?{off:gripSecondary}:{})};if(edgeForwardAxis)ARM_GRIPS[id].main={...ARM_GRIPS[id].main,up:edgeForwardAxis};
 const e=new Weapon(id,{kind:L.kind,long:L.long,heft:audioProfile?.heft??L.heft,staggerPower:L.staggerPower,bite:L.bite,poise:L.poise,style:L.style,cut:L.cut,audio:audioProfile?.family||L.audio,draw:L.draw,two:L.two,...(own||sheathMount?{mount:{...(own?L.mount:{}),...sheathMount}}:{}),...c});
 R.set(id,e);for(const f of HOOK)f(id,e,{like:L.id,hold,spring});return e}
