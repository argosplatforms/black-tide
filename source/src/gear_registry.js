// GearAndFaceRegistry. Everything that can be worn and every face in the barber's book is one entry in here. No imports: any file may register, before or after the start.
/** slots of an outfit */
export const SLOTS=['head','body','shoulders','hands','legs','feet','back','face'];
/** names of the eight palette channels; K.mt(kind, channel) in a builder takes the number, an entry the name */
export const CH={main:0,second:1,leather:2,metal:3,trim:4,accent:5,x1:6,x2:7};
export const GEAR=[],SETS={},SETINFO={},FACES=[];
const BY=new Map(),FBY=new Map(),subG=[],subF=[];
export const gear=id=>BY.get(id);export const face=id=>FBY.get(id);
/** called for every entry that comes later (the catalogue, the barber) */
export const onGear=f=>{subG.push(f)};export const onFace=f=>{subF.push(f)};
/** clip rules in words -> the flags the tailor reads */
const CLIP={hat:'hatY',hair:'hair',ears:'ears',hood:'hood',bulk:'bulk',thick:'thick',tailOut:'tailOut',boots:'top',flare:'flare'};
const rules=c=>{const r={};if(!c)return r;for(const k in c){const v=c[k];if(k==='beard'){if(!v)r.noBeard=1}else if(k==='tail'){if(!v)r.noQueue=1}else if(k==='hands'){if(v==='glove')r.gloves=1;else r.sleeve=1}else if(k==='ears')r.ears=v?1:0;else if(k==='cloak'){r.ext=1;if(v==='full')r.wide=1}else if(CLIP[k])r[CLIP[k]]=v;else throw Error('gear clip rule '+k)}return r};
/** registerGear({id, slot, set, tier 1-4, name, price?, desc?, mat|pal, clip?, parts?, build(K)|like, sell?})
 *  mat    {main:0x.., second:.., leather:.., metal:.., trim:.., accent:.., x1:.., x2:..} (pal: the same as a list)
 *  build  draws the piece with the armourer's bench K (human_wear_kit); like: id of a piece to copy in other colours, no code needed
 *  parts  what the tailor sews underneath (human_dress): shirt vest coat sash belt pistols feet ...
 *  clip   {hat: cut the hair above this height, ears:0, beard:0, tail:0, hair:'none', hood:1 collars lie down, hands:'glove'|'sleeve', cloak:'full'|'half', bulk, thick, flare: how far the skirts push a cloak out}
 *  price  gold the shop asks (else by tier and slot); sell:false keeps it out of the shops
 *  earn   'where it comes from': shown at the outfitter, cannot be bought (quest gift: { gear:['id'] }) */
export function registerGear(e){if(!e.id||!SLOTS.includes(e.slot))throw Error('gear '+e.id+': slot '+e.slot);if(BY.has(e.id))throw Error('gear '+e.id+' twice');const L=e.like&&BY.get(e.like);if(e.like&&(!L||L.slot!==e.slot))throw Error('gear '+e.id+' like '+e.like);
  const pal=e.pal||(L?L.pal.slice():[]);if(e.mat)for(const k in e.mat){if(CH[k]===undefined)throw Error('gear '+e.id+': colour '+k);pal[CH[k]]=e.mat[k]}
  const{mat,clip,like,set,...r}=e,o={...L,...r,...rules(clip),pal,style:set||e.style||'loose',tier:e.tier||1,name:e.name||e.id,tint:e.tint!==0&&e.tint!==false};BY.set(o.id,o);if(e.sell!==false)GEAR.push(o);for(const f of subG)f(o);return o}
/** registerSet({id, name, desc, wear:{slot:id,..}}) : a row under Sets at the outfitter; its price is the sum of its pieces less 15 % */
export function registerSet(s){for(const k in s.wear)if(s.wear[k]&&(!SLOTS.includes(k)||BY.get(s.wear[k])?.slot!==k))throw Error('set '+s.id+': '+k+' '+s.wear[k]);SETS[s.id]={...Object.fromEntries(SLOTS.map(k=>[k,null])),...s.wear};SETINFO[s.id]={id:s.id,name:s.name||s.id,desc:s.desc||'',order:s.order||0};return SETS[s.id]}
/** registerFace({id, name, shape, look}) : shape = numbers on the canonical head (FACE0 in human_head.js), look = what the barber puts on it to begin with (skin, eyes, hair, hairColor, beard, brows, scar, build, age) */
export function registerFace(f){if(!f.id||FBY.has(f.id))throw Error('face '+f.id);const o={id:f.id,name:f.name||f.id,shape:f.shape||{},look:f.look||{}};FBY.set(o.id,o);FACES.push(o);for(const g of subF)g(o);return o}
