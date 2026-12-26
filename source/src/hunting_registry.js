// HuntingRegistry: everything about the hunt that is a number. One entry per animal: how hard it is, where it can be hurt, what it notices, how it fights, what it leaves.
// wildlife.js moves them, hunting.js skins them, hunting_jobs in hunting.js ask for them. Change a number here and nothing else.
//
//   registerPrey({ id:'goat', name:'goat', tier:2,       // 1 easy  2 quick  3 needs stealth or a good shot  4 it hunts back
//     hp:30, alert:14,                                   // alert: metres at which a man who walks upright is too near
//     sense:{ run:1.3, low:.5, still:.8, smell:1.4, blind:.5, aim:2.5 },   // times alert when he runs, crouches, stands; when the wind blows from him; from behind. aim: seconds a gun may point at it
//     spot:{ head:[y,z,r,times], heart:[y,z,r,times] },  // metres on an animal of size 1, nose along +z; the head follows the neck
//     piv:[z,y,k],                                       // where the neck bends and how much of the bend reaches the head
//     armour:{ skull:.35 },                              // share of a ball that gets through the forehead. scales: the back of a crocodile. shell: crabs
//     clean:1, fair:2,                                   // hits for three stars, hits for two. More than that is one star
//     skin:{ verb:'Skin', t:2.6 },                       // seconds with the knife: 1.2 small .. 3 a horse or a crocodile
//     loot:[ ['deer_leather',1,'*'], ['venison',[1,3]], ['antlers',1,.3] ] })   // item, how many, '*' = the pelt with its stars | a chance
export const ITEMS={}, HuntingRegistry=new Map();
/** something that comes off an animal. p: price of one (a pelt: at two stars). heal/voodoo: eaten or used from the inventory. look: icon in goods.js */
export const registerSpoil=(id,n,p,look,col,d,o={})=>{ITEMS[id]={id,n,p,look,col,d,...o}};
const SENSE={run:1.3,low:.5,still:.85,smell:1,blind:1,aim:99},NONE={hp:20,alert:10,tier:1,sense:SENSE,spot:{},armour:{},clean:1,fair:2,loot:[]};
export function registerPrey(o){if(!o.id)throw new Error('prey without an id');for(const l of o.loot||[])if(!ITEMS[l[0]])throw new Error('prey '+o.id+': no spoil named '+l[0]);const p={...NONE,name:o.id,...o,sense:{...SENSE,...o.sense}};HuntingRegistry.set(o.id,p);return p}
export const preyOf=id=>HuntingRegistry.get(id)||NONE;
/* ---------- what they leave ---------- */
registerSpoil('crab_meat','Crab meat',4,'meat',0xf0b8a0,'Sweet, and worth the pinch.',{heal:8});registerSpoil('chitin','Chitin shell',5,'shell',0xb8623a,'Ground up it makes good white paint.',{pelt:1});
registerSpoil('reptile_hide','Reptile hide',11,'hide',0x6f8a42,'Small scales that grip. Knife makers like it.',{pelt:1});registerSpoil('tail_meat','Tender tail meat',6,'meat',0xe8c8a8,'Tastes like chicken. Everybody says so.',{heal:12});
registerSpoil('feathers','Seabird feathers',5,'feather',0xe8e8e4,'For pillows, quills and bad hats.',{pelt:1});registerSpoil('poultry','Poultry meat',5,'meat',0xe8b890,'A bit fishy. It was a sea bird.',{heal:10});registerSpoil('pouch','Pelican pouch',34,'pouch',0xe0a050,'Waterproof and it stretches. Rare in one piece.');
registerSpoil('soft_pelt','Soft pelt',7,'hide',0xb89468,'Warm and light. Ends up inside gloves.',{pelt:1});registerSpoil('game_meat','Game meat',6,'meat',0xb86048,'Lean. Good in a stew.',{heal:14});
registerSpoil('exotic_feathers','Exotic feathers',15,'feather',0xd03a2a,'Red, blue and yellow. Sold one by one in the capital.',{pelt:1});registerSpoil('plumes','Vibrant plumes',36,'plume',0x2a7ad0,'Long tail feathers. A hat maker will pay whatever you say.');registerSpoil('heron_plumes','Heron plumes',15,'plume',0xf4f4f0,'Long, white and useless. That is fashion.',{pelt:1});
registerSpoil('membrane','Bat wing membrane',9,'wing',0x4a3a40,'Thin as paper. It does not tear.',{pelt:1});registerSpoil('guano','Guano',7,'sack',0xc8c0a0,'An alchemy reagent. It gives voodoo back, if you can swallow it.',{voodoo:18});
registerSpoil('deer_leather','Supple leather',16,'hide',0x9a6438,'Soft and strong. Maps, gloves, drums.',{pelt:1});registerSpoil('venison','Venison',9,'meat',0x9a3028,'The best meat in these islands.',{heal:24});registerSpoil('antlers','Stag antlers',30,'antler',0xc8a878,'Four points. For over the fireplace.');registerSpoil('antlers_great','Great stag antlers',70,'antler',0xe0c8a0,'Eight points. You do not see these twice.');
registerSpoil('heavy_hide','Heavy hide',24,'hide',0x6a4028,'Thick enough for a saddle.',{pelt:1});registerSpoil('sinew','Sinew',10,'sinew',0xe0d0b0,'Dried and twisted it holds a mast.');
registerSpoil('boar_hide','Thick boar hide',25,'hide',0x4a382c,'A cutlass slides off it. Mostly.',{pelt:1});registerSpoil('tusks','Ivory tusks',28,'tusk',0xf0e6cc,'He was very proud of them.');registerSpoil('pork','Prime pork',11,'meat',0xd88070,'Three days of breakfast.',{heal:28});
registerSpoil('croc_leather','Armored crocodile leather',54,'hide',0x4a5630,'The finest leather there is. The last owner was against it.',{pelt:1});registerSpoil('croc_teeth','Crocodile teeth',9,'teeth',0xf4ecd8,'Sailors wear one for luck. The crocodile had sixty.');registerSpoil('swamp_meat','Swamp meat',8,'meat',0xd0a888,'Chewy. It chews back.',{heal:18});
/* ---------- tier 1: easy ---------- */
registerPrey({id:'crab',name:'crab',tier:1,hp:3,alert:3.4,sense:{run:1.3,low:.55},spot:{},armour:{shell:.08},skin:{verb:'Clean',t:1.2},loot:[['chitin',1,'*'],['crab_meat',[1,2]]]});
registerPrey({id:'iguana',name:'iguana',tier:1,hp:12,alert:6,sense:{run:1.35,low:.5,still:.6},spot:{head:[.13,.42,.10,2.5]},piv:[.2,.1,.55],skin:{verb:'Skin',t:1.6},loot:[['reptile_hide',1,'*'],['tail_meat',1]]});
registerPrey({id:'gull',name:'gull',tier:1,hp:4,alert:5.5,sense:{run:1.9,low:.5,still:.7,aim:2.6},spot:{head:[.25,.2,.06,2]},piv:[.09,.19,1],skin:{verb:'Pluck',t:1.2},loot:[['feathers',1,'*'],['poultry',1]]});
registerPrey({id:'pelican',name:'pelican',tier:1,hp:8,alert:6,sense:{run:1.9,low:.5,still:.7,aim:3},spot:{head:[.8,.3,.12,2]},piv:[.14,.46,1],skin:{verb:'Pluck',t:1.4},loot:[['feathers',2,'*'],['poultry',2],['pouch',1,.22]]});
/* ---------- tier 2: quick ---------- */
registerPrey({id:'hare',name:'hare',tier:2,hp:8,alert:14,sense:{run:1.45,low:.42,still:.5},spot:{head:[.25,.23,.07,2]},piv:[.09,.16,1],skin:{verb:'Skin',t:1.5},loot:[['soft_pelt',1,'*'],['game_meat',1]]});
registerPrey({id:'heron',name:'heron',tier:2,hp:8,alert:10,sense:{run:1.7,low:.48,still:.6,aim:4},spot:{head:[1.05,.19,.09,2]},piv:[.11,.69,1],skin:{verb:'Pluck',t:1.5},loot:[['heron_plumes',1,'*'],['poultry',1]]});
registerPrey({id:'macaw',name:'macaw',tier:2,hp:4,alert:8,sense:{run:1.5,low:.5,still:.7,aim:3.5},spot:{head:[.26,.11,.06,2]},piv:[.05,.17,1],skin:{verb:'Pluck',t:1.4},loot:[['exotic_feathers',1,'*'],['plumes',1,.35]]});
registerPrey({id:'bat',name:'bat',tier:2,hp:2,alert:0,spot:{},skin:{verb:'Clean',t:1.2},loot:[['membrane',1,'*'],['guano',1,.6]]});
/* ---------- tier 3: stealth or a good shot ---------- */
registerPrey({id:'deer',name:'deer',tier:3,hp:62,alert:18,sense:{run:1.4,low:.42,still:.6,smell:1.5},spot:{head:[1.31,.64,.17,3],heart:[.72,.2,.17,2.4]},piv:[.27,.76,1],clean:1,fair:2,skin:{verb:'Skin',t:2.4},loot:[['deer_leather',1,'*'],['venison',[1,3]],['antlers',1,.3],['antlers_great',1,.06]]});
registerPrey({id:'horse',name:'horse',tier:3,hp:130,alert:9,sense:{run:1.6,low:.18,still:.45,blind:.5},spot:{head:[1.7,1.31,.22,2.2],heart:[1.05,.4,.22,2]},piv:[.52,1.22,1],kick:{dmg:20,reach:2.3,kb:11,name:'a horse'},clean:2,fair:3,skin:{verb:'Skin',t:3},loot:[['heavy_hide',1,'*'],['sinew',[1,2]],['game_meat',3]]});
/* ---------- tier 4: dangerous ---------- */
registerPrey({id:'boar',name:'boar',tier:4,hp:95,alert:8,sense:{run:1.3,low:.55,smell:1.3},spot:{head:[.5,.72,.23,1],heart:[.5,.22,.20,2.2]},piv:[.3,.6,1],armour:{skull:.35},fights:{dmg:18,reach:1.4,speed:9.2,wind:.95,kb:9,name:'a wild boar'},clean:2,fair:4,skin:{verb:'Skin',t:2.8},loot:[['boar_hide',1,'*'],['tusks',1,.55],['pork',[2,3]]]});
registerPrey({id:'croc',name:'crocodile',tier:4,hp:120,alert:5.5,sense:{run:1.3,low:.7},spot:{head:[.27,1.05,.17,2.6]},piv:[.72,.18,.12],armour:{scales:.5,belly:1.9},fights:{dmg:16,reach:1.9,speed:8,roll:4,kb:3,name:'a crocodile'},clean:2,fair:5,skin:{verb:'Skin',t:3},loot:[['croc_leather',1,'*'],['croc_teeth',[2,5]],['swamp_meat',[1,2]]]});
/* ---------- pelts ---------- */
export const GRADE=[null,{n:'Damaged',s:'\u2605',p:.4},{n:'Good',s:'\u2605\u2605',p:1},{n:'Pristine',s:'\u2605\u2605\u2605',p:2}];
/** stars for an animal as it was brought down. a.hits: blows and shots (all the balls of one shot are one), a.wnd: what went into it */
export function pelt(a){const p=preyOf(a.sp.id),w=a.wnd||{},n=Math.max(1,a.hits||1),m=a.beast?4:1,big=p.tier>2;
  if(w.blast)return 1;if(w.shot)return big&&n<=p.fair*m?2:1;
  if(n<=1||n<=p.clean*m&&w.weak)return 3;return n<=Math.max(2,p.fair)*m?2:1}
const some=n=>Array.isArray(n)?n[0]+Math.random()*(n[1]-n[0]+1)|0:n;
/** what the knife brings: [[key, how many],..]. A pelt's key carries its stars: 'deer_leather*3' */
export function spoils(a){const L=[],q=pelt(a);for(const[id,n,c]of preyOf(a.sp.id).loot){const k=some(n);if(c==='*')L.push([id+'*'+q,k]);else if(c==null||a.beast||Math.random()<c)L.push([id,k])}return L}
export const read=key=>{const[i,q]=key.split('*'),it=ITEMS[i];if(!it)return null;const g=q?GRADE[+q]:null;return{...it,key,q:+q||0,name:it.n+(g?' '+g.s:''),worth:Math.max(1,Math.round(it.p*(g?.p??1)))}};
