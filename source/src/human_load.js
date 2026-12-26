// Loading a gun, the left hand's part of it, in four stages: open and cant it (hand to the pouch), powder and ball, ramrod and priming, full cock and back to the fore-stock.
// One table for every gun; whatever has a barrel, a muzzle and a trigger in ARM_GRIPS can be loaded. The sounds (foley.js, LOAD) stand at the same parts of the motion: change both or neither.
import * as THREE from 'three';
import { Kit, armMaterial, tube } from './arms.js';
/** [part of the whole time, place, what goes on]. A place twice: the hand rests there */
export const LOADING=[[0,'hold'],[.10,'pouch'],[.145,'pouch'],[.28,'pour'],[.34,'pour'],[.375,'rim'],[.425,'rod'],[.47,'rim'],[.53,'rod'],[.585,'rim'],[.624,'stow'],[.762,'pan'],[.832,'pan'],[.862,'cock'],[.895,'cocked'],[.985,'hold'],[1,'hold']];
/** where a place is, in weapon space: [x,y] from the grip, or null for the pouch (that one hangs on him). g: entry of ARM_GRIPS */
export const placeOf=(n,g)=>{const m=g.muzzle,b=g.barrel,t=g.trigger,at=(r,d=0)=>[m[0]+b[0]*r+b[1]*d,m[1]+b[1]*r-b[0]*d];switch(n){
  case'pouch':return null;case'pour':return at(.07);case'rim':return at(.03);case'rod':return at(.120);case'stow':return at(-.10,.028);
  case'pan':return[t[0]+.003,t[1]+.060];case'cock':return[t[0]-.012,t[1]+.066];case'cocked':return[t[0]-.036,t[1]+.058];
  default:return g.off?[g.off.p[0],g.off.p[1]]:[.10,.02]}};
const P=new WeakMap();/** the same, remembered for each gun */
export const place=(n,g)=>{let o=P.get(g);if(!o)P.set(g,o={});let q=o[n];if(q===undefined)q=o[n]=placeOf(n,g);return q};
/** the pouch: left of the buckle, measured from the hips */
export const POUCH=[.140,.125,.215];
/** the ramrod is in his fist from here to there */
export const ROD=[.385,.640];
let GEO=null;const _q=new THREE.Quaternion(),_y=new THREE.Vector3(0,1,0),_d=new THREE.Vector3(),_p=new THREE.Vector3(),ONE=new THREE.Vector3(1,1,1);
/** o: state of the hold. at: place of the fist, weapon space, or null when it is out of his hand */
export function rodStep(h,o,at,g){let r=o.rod;const G=h.arm?.group;if(!at||!G){if(r&&r.visible)r.visible=false;return}
  if(!r){if(!GEO){const K=new Kit();K.add(tube([[0,-1,0],[0,-.5,0],[0,0,0]],.0042,3,7),{c:0x5a3a1e,t:2,ro:.5});K.add(tube([[0,-.012,0],[0,.004,0]],.0066,2,8),{c:0xb08a3a,t:1,ro:.35,me:1});GEO=K.geo()}r=o.rod=new THREE.Mesh(GEO,armMaterial());r.matrixAutoUpdate=false;r.castShadow=false;r.name='ramrod'}
  if(r.parent!==G)G.add(r);const b=g.barrel,m=g.muzzle,l=Math.max(.16,Math.min(.62,(m[0]*b[0]+m[1]*b[1])*.8));_d.set(b[0],b[1],0);_q.setFromUnitVectors(_y,_d);_p.set(at[0]+b[0]*.045,at[1]+b[1]*.045,0);ONE.set(1,l,1);r.matrix.compose(_p,_q,ONE);r.matrixWorldNeedsUpdate=true;r.visible=true}
