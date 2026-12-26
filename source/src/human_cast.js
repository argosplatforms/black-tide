// Who is who: faces, colours, builds and clothes of the named people, the seven bosses and the special ranks.
// human.js asks this file whenever a role is not one of the ordinary ones.
import { HIDDEN, marineX, burnedX, cultX } from './human_cast_items.js';
import { addLooks } from './human_dress.js';
import { hideItems } from './human_wear.js';
hideItems(HIDDEN);
/** CD[id]={look:{..face entry for the tailor}, pal, outfit, tints, age, scar, tat, eyes, build:[broad,limb,belly], wet, burn, glow, sz, tris} */
export const CD={
 ines:{look:{f:{fem:1,w:.95,jaw:.98,chin:.98,chinL:.8,noseL:1.10,hook:.6,noseW:.90,gaunt:1.35,cheek:1.12,hood:.6,lips:.95,mouthW:.96,nl:1.4,browY:-.0008},h:'bun',b:0,ov:{hair:'bun',brows:'straight'}},pal:{skin:0xc09070,hair:0x5d564e},age:.80,eyes:0x5a6a6a,build:[-.02,-.04,.01,.4],
  outfit:{head:'lo_blacktricorn',body:'x_ines_coat',legs:'lo_breeches',feet:'ad_hessians',back:'x_ines_keys',face:'lo_spectacles'},tints:{legs:0x3b352c}},
 marisol:{look:{f:{fem:1,w:.98,jaw:.98,gaunt:1.6,noseL:1.14,noseW:1.10,hook:1.2,cheek:1.26,chinL:.8,chinP:.5,hood:.55,lips:.9,mouthW:1.08,nl:2,neck:.80},h:'long',b:0,ov:{hair:'long',brows:'thin'}},pal:{skin:0x8a5636,hair:0xb9b4a8},age:1,eyes:0x9ab0b0,build:[-.05,-.10,.01,.3],
  outfit:{head:'x_mari_scarf',body:'x_mari_body',legs:'x_mari_skirt',feet:'lo_shoes',hands:'lo_rings'}},
 nell:{look:{f:{fem:1,w:1.04,fat:.22,jaw:.98,chin:.96,chinL:-.3,nl:.5,noseL:.92,noseP:.4,noseW:1.02,tip:1.1,cheek:1.18,gaunt:.35,lips:1.45,mouthW:1.08,eye:1.13,cleft:.4},h:'bun',b:0,ov:{hair:'waves',brows:'natural'}},pal:{skin:0xdba586,hair:0x7a3114},age:.34,eyes:0x3f6a3a,build:[.02,.0,.03,.3],
  outfit:{body:'x_nell_body',legs:'x_nell_skirt',feet:'lo_shoes'}},
 osric:{look:{f:{w:1.0,jaw:1.02,chin:1.06,brow:1.12,browY:.0010,noseL:1.06,noseW:1.06,tip:.5,cheek:1.16,gaunt:1.0,mouthW:1.12,eye:1.07,ear:1.12},h:'short',b:4,ov:{hair:'windswept',beard:'chops',brows:'heavy',bl:1.2,recede:.5}},pal:{skin:0xd09a7a,hair:0xa8481a},age:.5,scar:6,eyes:0x3c7a9a,build:[-.01,.03,0],stumps:['r','p'],
  outfit:{head:'x_osric_goggles',body:'x_osric_body',legs:'ni_trousers',feet:'cap_boots',hands:null},tints:{legs:0x4a4034,feet:0x2a1f18}},
 colette:{look:{f:{fem:1,w:.945,jaw:.90,chin:.88,nl:.3,chinP:.4,chinL:.2,noseL:.96,noseW:.82,noseP:.6,tip:.9,cheek:1.26,gaunt:.95,lips:1.6,mouthW:.93,eye:1.12,tilt:1.3,browY:.0018},h:'bun',b:0,ov:{hair:'bun',brows:'arched'}},pal:{skin:0xe0b094,hair:0x2a1712},age:.30,eyes:0x5a7a4a,build:[-.04,-.05,0,.45],
  outfit:{head:'x_col_hat',body:'x_col_coat',legs:'lo_breeches',feet:'cq_boots',hands:'x_col_gloves'},tints:{legs:0x2a1a26,feet:0x1a1014}},
 bastien:{look:{f:{w:1.05,fat:.75,jaw:1.10,chin:1.08,chinL:-.1,noseW:1.12,noseL:1.03,hook:.4,cheek:1.10,gaunt:.15,lips:1.2,hood:.4,neck:1.10},h:'short',b:0,ov:{hair:'sidepart',beard:'moustache',brows:'natural'}},pal:{skin:0xc08a60,hair:0x14100e},age:.45,eyes:0x4a3018,build:[.09,.05,.17],shine:1,
  outfit:{body:'x_bast_coat',legs:'lo_breeches',feet:'lo_shoes',hands:'x_bast_rings'},tints:{legs:0x3b2430}},
 salvo:{look:{f:{w:.97,jaw:1.0,chin:1.02,chinL:.4,noseL:1.13,hook:.9,noseW:.95,cheek:1.14,gaunt:1.05,mouthW:1.06,eye:1.05},h:'short',b:0,ov:{hair:'slick',beard:'handlebar',brows:'arched'}},pal:{skin:0xc9966e,hair:0x181310},age:.40,eyes:0x33200f,build:[-.03,-.03,0],
  outfit:{body:'x_salvo_body',legs:'x_salvo_apron',feet:'lo_shoes',back:'x_salvo_bow'}},
 tobias:{look:{f:{w:1.05,jaw:1.14,chin:1.10,brow:1.32,noseW:1.16,noseL:1.05,hook:.5,cheek:1.12,gaunt:.7,neck:1.12,hood:.5},h:'short',b:2,ov:{hair:'crop',beard:'long',brows:'heavy',bl:1.3,bd:2.2}},pal:{skin:0xb67a56,hair:0x8f8a80},age:.92,eyes:0x5f7f90,build:[.10,.13,.05],
  outfit:{head:'x_tob_cap',body:'x_tob_body',legs:'ir_poleyns',feet:'cap_boots'},tints:{legs:0x5a5040,feet:0x33241a}},
 bo:{look:{f:{fem:1,w:1.06,fat:.8,jaw:1.06,chin:1.02,noseW:1.34,noseL:.98,lips:1.6,cheek:1.18,gaunt:.15,eye:1.09,neck:.95},h:'bald',b:0,ear:1,ov:{hair:'bald',brows:'natural'}},pal:{skin:0x5a351f,hair:0x1a1512},age:.55,eyes:0x24140a,build:[.12,.10,.13,.1],
  outfit:{head:'x_bo_wrap',body:'x_bo_body',legs:'x_bo_skirt',feet:'lo_shoes',hands:'lo_rings'}},
 // ---- bosses
 crake:{boss:1,look:{f:{w:1.04,jaw:1.18,chin:1.12,brow:1.40,noseW:1.14,noseL:1.04,hook:.6,gaunt:1.45,cheek:1.18,hood:.4,lips:.7},h:'long',b:2,ov:{hair:'locs',beard:'long',brows:'heavy',bl:1.35,bd:1.2}},pal:{skin:0x6f8c80,hair:0x26331f,shirt:0x5a6450,white:0xb9b8a0},age:.9,wet:1,build:[.12,.13,.03],sz:1.20,
  outfit:{head:'x_crake_hat',body:'x_crake_coat',legs:'lo_breeches',feet:'cap_boots'},tints:{legs:0x2f342c,feet:0x1a1a16}},
 widow:{boss:1,look:{f:{fem:1,w:.955,jaw:.92,chin:.90,nl:.4,noseL:1.03,noseW:.84,hook:.25,cheek:1.30,gaunt:1.25,lips:1.6,mouthW:.96,eye:1.12,tilt:1.4,browY:-.0004,hood:.25},h:'long',b:0,ov:{hair:'long',brows:'arched'}},pal:{skin:0xd8b8a4,hair:0x5c0f12},age:.30,scar:2,eyes:0x7a8a90,build:[-.04,-.04,0,.45],sz:1.03,
  outfit:{head:'x_wid_hat',body:'x_wid_coat',legs:'ni_trousers',feet:'cq_boots',hands:'x_col_gloves',back:'lo_halfcape'},tints:{legs:0x141216,feet:0x120e10,hands:0x5a0e14,back:0x100e12}},
 hale:{boss:1,look:{f:{w:.975,jaw:1.06,chin:1.10,chinL:.6,brow:1.12,noseL:1.13,hook:.95,noseW:.93,cheek:1.14,gaunt:1.3,lips:.85,hood:.3},h:'wig',b:0,ov:{hair:'greyswept',beard:'none',brows:'straight',burns:.05}},pal:{skin:0xcf9c80,hair:0xd8d4c8,white:0xf0ebdd},age:.85,scar:3,eyes:0x7a98a8,build:[.03,.02,0],sz:1.07,
  outfit:{head:'ad_bicorne',body:'ad_dresscoat',shoulders:'ad_epaulettes',hands:'ad_gloves',legs:'ad_breeches',feet:'ad_hessians',back:'ad_cape'}},
 ned:{boss:1,look:{f:{w:1.06,jaw:1.16,chin:1.12,brow:1.45,noseW:1.22,noseL:.98,gaunt:1.35,cheek:1.15,mouthW:1.18,lips:.7},h:'long',b:2,ov:{hair:'locs',beard:'forked',brows:'heavy',bl:1.35,bd:1.3}},pal:{skin:0x3a2a22,hair:0x100c0a,shirt:0x2a201a},age:.9,burn:1,glow:[2.4,.62,.05],build:[.13,.15,.02],sz:1.16,
  outfit:{head:'x_ned_hat',body:'x_ned_coat',legs:'lo_breeches',feet:'cap_boots',face:'x_ned_beard'},tints:{legs:0x1a1410,feet:0x0e0b0a}},
 hangman:{boss:1,look:{f:{w:1.0,neck:1.2},h:'bald',b:0,ov:{hair:'bald',brows:'heavy'}},pal:{skin:0x8f9478,hair:0x201a14},age:.8,wet:.5,build:[.19,.24,.15],sz:1.48,
  outfit:{head:'x_hang_hood',body:'x_hang_body',legs:'ir_poleyns',feet:'cap_boots'},tints:{legs:0x3a342c,feet:0x1a1410}},
 tidecaller:{boss:1,look:{f:{w:.98,gaunt:1.4},h:'bald',b:0,ov:{hair:'bald',brows:'thin'}},pal:{skin:0x7f9a90,hair:0x201a14},age:.9,glow:[.1,1.5,1.4],build:[-.02,-.03,0],sz:1.13,
  outfit:{head:'x_tide_hood',body:'x_tide_robe',legs:'x_tide_skirt',feet:'ni_softboots',hands:'ni_wraps'}},
 king:{boss:1,look:{f:{w:1.02,jaw:1.18,chin:1.12,brow:1.55,noseL:1.14,noseW:1.10,hook:.8,gaunt:1.6,cheek:1.25,lips:.5,hood:.5},h:'long',b:2,ov:{hair:'long',beard:'full',brows:'heavy',bl:1.35,bd:1.3}},pal:{skin:0x7c9688,hair:0xa8ac98,white:0xb9b8a0},age:1,wet:1,build:[.12,.12,0],sz:1.67,
  outfit:{head:'x_king_crown',body:'dr_cuirass',shoulders:'dr_carapace',hands:'dr_gauntlets',legs:'dr_chausses',feet:'dr_sabatons',back:'dr_cloak',face:'x_king_beard'}}};
export const CAST_IDS=Object.keys(CD).filter(k=>!CD[k].boss),BOSS_IDS=Object.keys(CD).filter(k=>CD[k].boss);
for(const k in CD)addLooks(k,[{hat:'none',...CD[k].look}]);
// ---------------------------------------------------------------- ranks
const coat={as:'navy',sash:0};
addLooks('marine',[{f:{w:.98,jaw:1.08,noseL:1.08,gaunt:.7,brow:1.05},h:'wig',b:0,hat:'tricorn',...coat},{f:{w:1.03,jaw:1.12,noseW:1.12,brow:1.2,gaunt:.5},h:'queue',b:0,hat:'none',hatY:.05,...coat,ov:{hair:'tied',beard:'moustache',brows:'heavy'}},{f:{w:.99,jaw:1.02,chin:1.05,noseL:1.12,hook:.7,gaunt:1.0},h:'wig',b:0,burns:.05,hat:'tricorn',epa:1,...coat}]);
addLooks('burned',[{f:{w:1.02,brow:1.35,jaw:1.12,noseW:1.15,gaunt:1.4,hook:.5},h:'bald',b:0,hat:'bandana',as:'pirate',v:0,ov:{hair:'bald',brows:'thin'}},{f:{w:.98,gaunt:1.6,noseL:.9,cheek:1.15},h:'long',b:0,hat:'wide',plume:0,as:'pirate',v:1,ov:{hair:'locs',beard:'goatee',brows:'thin'}},{f:{w:1.05,jaw:1.18,brow:1.3,noseW:1.2,gaunt:.8},h:'bald',b:0,hat:'none',as:'crew',v:0,stripe:0,ov:{hair:'bald',brows:'thin'}}]);
addLooks('cultist',[{f:{w:1,gaunt:1.2},h:'bald',b:0,hat:'none',as:'crew',v:1,stripe:0,novest:1,nocol:1,ov:{hair:'bald',brows:'thin'}},{f:{w:.98,gaunt:1.3},h:'bald',b:0,hat:'none',as:'crew',v:1,stripe:0,novest:1,nocol:1,ov:{hair:'bald',brows:'thin'}},{f:{fem:1,w:.98,gaunt:1.1,cheek:1.1},h:'long',b:0,hat:'none',hatY:.05,as:'crew',v:1,stripe:0,novest:1,nocol:1,ov:{hair:'long',brows:'thin'}}]);
addLooks('skeleton',[{f:{},h:'bald',b:0,hat:'none'},{f:{},h:'bald',b:0,hat:'none'},{f:{},h:'bald',b:0,hat:'none'}]);
const NC=['neck','arms','hands','head','hat','queue','legs','feet','shirt','vest','coat','straps','sash','belt','scab','baldric','medal','plate','kerchief','pouch','pistols'];
/** ranks built in one go like ordinary townsfolk, plus extra pieces. n = how many variants */
export const RANKS={marine:{n:3,parts:NC.filter(x=>x!=='pistols'),x:marineX,armed:1},burned:{n:3,parts:NC.filter(x=>x!=='pouch'),x:burnedX,armed:1,burn:.8},cultist:{n:3,parts:['neck','arms','hands','head','legs','feet','shirt','belt','scab'],x:cultX,armed:1},skeleton:{n:3,bones:1,armed:1,wet:.6}};
/** colours over the ordinary palette; r = the character's own dice */
export function castPal(role,c,r){const pk=a=>a[Math.floor(r()*a.length)],D=CD[role];if(D){Object.assign(c,D.pal);return}
  if(role==='marine')Object.assign(c,{coat:0x182a4c,lining:0xb02a24,vest:0xe0d8c4,breeches:0xe0d8c4,hat:0x0f1014,boots:0x100d0b,hair:pk([0xb9b2a4,0x4a2c17,0x2a1b12]),trim:0xd9ae4a,white:0xeee8da,accent:0xb02a24,stock:0xe6dfcf,leather:0x1c1613});
  if(role==='burned')Object.assign(c,{skin:pk([0x3a2a22,0x442e24,0x2e2320]),hair:0x120e0c,shirt:pk([0x3a3028,0x4a3a2a,0x2a2420]),breeches:pk([0x241d18,0x2e2620]),vest:pk([0x1c1410,0x2a1a12]),leather:0x1e1510,accent:pk([0x5a1a0e,0x2a1c14,0x6a2a10]),hat:0x14100e,metal:0x6a625a,trim:0x5a4a2c,boots:0x120e0c,white:0x6a5e4e});
  if(role==='cultist')Object.assign(c,{skin:pk([0x9aa694,0x8a9c8c]),hair:pk([0x20261e,0x3a3a34]),coat:pk([0x17383e,0x1e2f3a,0x26322a]),vest:pk([0x0f2228,0x15262e]),shirt:0x5a5a4a,breeches:0x20262a,trim:pk([0x8a7a4a,0x6f7a4a]),accent:pk([0x9a4a2e,0x5a6a4a]),leather:0x2a2018,white:0xcfc4a6,boots:0x1a1814,metal:0x7a6a50});
  if(role==='skeleton')Object.assign(c,{skin:0xb8a888,hair:0x2a261e,shirt:pk([0x7a7460,0x6a6a5a,0x857a62]),breeches:pk([0x3a3a34,0x4a3f30,0x2f3a3a]),coat:pk([0x26343c,0x3a2420,0x2a3024]),vest:0x33241a,lining:0x2a2018,leather:0x2e2218,accent:pk([0x5a1f1a,0x2f4a4a,0x5a4a22]),hat:pk([0x1e1c1a,0x2a2018]),metal:0x7a5238,trim:0x7a6a3a,boots:0x211914,white:pk([0xc9bd9c,0xb8ad90,0xd2c8ac]),stock:0x9a937e})}
/** uniforms of the finished material */
export function castMat(role,u,r){const D=CD[role],R=RANKS[role];const eg=(a)=>u.uEg.value.set(...a);if(D){u.uFA.value.y=D.age??.4;u.uFA.value.z=D.scar||0;u.uFC.value.x=D.tat||0;u.uFC.value.w=D.age>.6&&!D.boss?.35:0;{const q=D.build||[0,0,0];u.uBd.value.set(q[0],q[1],q[2],q[3]||0)};u.uDirt.value=D.boss?.45:role==='colette'||role==='bastien'?.10:.28;if(D.shine)u.uFB.value.y=1.3;if(D.burn)u.uEm.value.set(D.burn,D.burn,0,0);if(D.glow)eg(D.glow);if(D.eyes!=null)u.eyes=D.eyes}
  else if(R){if(R.burn){u.uEm.value.set(R.burn,R.burn*.8,0,0);eg([2.2,.55,.05])}if(role==='cultist'){eg([.1,1.4,1.2]);u.uFB.value.z=1}if(role==='marine')u.uDirt.value=.18;if(role==='skeleton')u.uBd.value.set(0,0,0,0)}}
/** palette entry 16 for the ranks: what glows on them */
export const glowPal={burned:0xff6a18,cultist:0x46f0d8,skeleton:0x3cf0b0};
