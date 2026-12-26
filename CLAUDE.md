# BLACK TIDE: engineering, art and extension guide

A third-person pirate game in Three.js. One self-contained `game.html`, played on the site (Render) and in the Windows app (Electron, built by GitHub).

## Where things are
| Path | What |
|---|---|
| `source/src/*.js` | the game. `main.js` = loop, player, ships, quests; `human*.js` = people; `world*.js` = islands; `ship*.js` = ships; `net*.js` + `server.js` = shared world |
| `source/page.html` | the page: HUD, menus, styles |
| `source/brand/` | crest, lettering, icons, and the scripts that draw them (`crest.py`, `word.py`) |
| `source/build.mjs` | `cd source && npm install && npm run build` writes `game.html` (website and app, no debug menu) and `source/black-tide.html` (with debug menu) |
| `game.html` | the built game. Never edit by hand |
| `source/src/showcase.js` | debug only: F7 goes round every animal, statue and landmark, `.` `,` next and back |
| `source/src/anim_debug.js` | debug only: `[` a tenth of the speed, `]` full speed, `P` stop and one picture further, `\` lines (bones, sockets, the edge's path, hulls), F9 finishers |
| `server.js` | hands out the page, runs the shared world, `/download`, `/play`, `/health` |
| `windows-app/`, `.github/workflows/windows-app.yml` | the app and its installer. Rebuilt only when these change |

A push to `main` puts the game live: Render serves the new `game.html`, and the app fetches it at its next start or with F5.

## Rules that are never broken
**Brand**
- The name is BLACK TIDE. No subtitle.
- Crest and lettering come from `source/brand`. The exe, its installer and the page icon use the same crest.

**Installer**
- `BlackTide-Setup.exe` always lets the player choose drive and folder (`oneClick:false`, `allowToChangeInstallationDirectory:true`). Never a silent install to C:.

**Camera and dialogue**
- Weapon and clothes shops show the captain himself, standing in the shop (`shopFig`), no second figure.
- Talking to anybody never zooms or changes the view: quest givers, vendors, shopkeepers, tavern keepers, encounters.
- Quests are offered with `Accept` and `Decline`.

**Weapons and bodies**
- Weapons are drawn and put away only by their own key. No timers.
- A weapon does not turn until it has left its sheath along the sheath's axis (extraction >= 1.0). Putting away: line up first, then slide in.
- Greatsword and two-handed axe hang bare (no sheath, no strap) and flush on the right upper back, UNDER the cloak (`human_back.js`: `cover()` keeps the cloth outside). The right arm draws over the shoulder along the blade.
- No swing, however heavy, staggers anybody: a hit is a short flinch (`stun` 0.14 s at most), the last blow of a chain has no lock. Only the finisher on E brings a man to his knees (`finish.js`).
- With a one-handed weapon out, the other arm hangs relaxed at the side, never on the hip.
- Cutting edges lead the swing (dot > 0.92).
- Hands, gauntlets, cloaks, sails and buildings do not pass through each other.

**Moving**
- Nothing is climbed, vaulted or leaped over by itself. Only Space does it (`spaceMove`, `gapLeap`).
- W is a real walk (2.5 m/s, `GT` in `human_move.js`), Shift a sprint. Running costs breath only while somebody is after him (`P.hunted`); with a weapon out in a fight W is quicker.
- One way to swim, no fast swimming.
- He lands just inside the nearest rail of a ship (`landOn`), and tops out of a ladder over its outer edge.

**World**
- Mostly sunny: 80 to 85 % clear, storms rare and short.
- No lifeless ships except the beached wreck and the Lantern's bow. Invaders come on real ships, the undead dig themselves out.
- Real money only ever buys looks.
- Plain chests stay where they are, open, when emptied. Rare kinds have handles and are carried off and turned in (`RARE` in `main.js`).
- Fish never above the water and never in the shallows.
- Every hull is solid from outside for crates in the air (`hullBounce`).

**Speed**
- No garbage per frame in loops; reuse vectors, pool objects.
- No blocking work in play: heavy jobs go to `JOBS` or `FORGE` (`forge.js`), pictures are baked on the graphics card without reading them back.
- Shaders: many small ones, handed over early with `kick()` (`util.js`). One big shader with many branches took 39 s to build on Windows.
- `later()` in `main.js` makes everything ready behind the title, a small fixed share of every picture (never a share of the whole picture time: that feeds itself and the title stutters). New meshes that are in the scene by then are covered by themselves.
- Runs on the dedicated graphics card. The picture is never made blurry to save time; effects get simpler instead.

**Sound**
- Nothing loops that a player would notice as a loop. Every sound has several variants from a shuffle bag, with a little change in pitch and filter.
- Nodes stop and disconnect. One death sound per death.

**Shared world**
- Messages of older versions must still be understood. Raise `PROTO` in `net.js` only when that is impossible.
- Saves of older versions must load.

## How to work on it
- `main.js` and `human.js` have very long lines. Change them with small scripts and exact anchors, then `node --check --input-type=module < file`.
- The version label is `BUILD` in `source/src/tune.js`; it shows on the title screen. Raise it with every push.
- Player-facing text is plain, short English.

## How to add new features seamlessly
Everything below is one entry in one table. The game picks it up by itself: shops, wardrobe, sounds, sheathing, saves. A wrong entry throws at start with its name.

### A weapon: `weapon_registry.js`
1. Mesh: a builder in `MK` and a line in `ARMS_*` (`arms.js`). Grip at the origin, blade along +y, cutting edge along +x, metres.
2. Entry; whatever is left out comes from `like`:
```js
registerWeapon('falchion', { like:'cutlass',
  gripPrimary:{ p:[0,0,0], axis:[0,1,0], up:[1,0,0], r:.017 },   // r = radius of the haft: the fingers close to it
  sheathMount:{ p:.11, gr:.09 },                                 // at: 'hip' | 'back' | 'sling' | 'sash'
  staggerPower:1.1, cut:.5, draw:[.15,.15,.22],
  audioProfile:{ family:'sword', heft:1 } })                     // knife sword rapier axe great blunt staff
```
Drawing along the sheath, hanging, cloth clearance, swing and hit sounds follow from it. `rig_contract.js` (`LIMIT`) keeps knees, elbows, wrists and trunk inside human limits and runs last, for everybody.

### Clothes, armor, hoods: `gear_registry.js`
```js
registerGear({ id:'red_hood', slot:'head', set:'loose', tier:3, name:'Crimson hood', price:500, like:'pha_hood', mat:{ main:0x5a1010 } })
registerGear({ id, slot, set, tier, name, price, desc, mat:{ main, second, leather, metal, trim, accent },
  clip:{ hood:1, hair:'none', hands:'glove', cloak:'full', bulk, thick, flare },   // what gives way to what
  build(K){ /* shared builders in human_wear_fit.js */ } })
registerSet({ id, name, desc, wear:{ head:'..', body:'..', hands:'..', legs:'..', feet:'..' } })
```
Style: short belted tunics over plate legs or chaps, not knee-long coat skirts. Hoods are deep and close to the face, the face in shadow. Gloves follow all five fingers. About 50k triangles for a whole set close up.

### A face: `gear_registry.js`
```js
registerFace({ id, name, shape:{ jaw, cheek, noseW, fem }, look:{ skin, eyes, hair, hairColor, beard, brows, scar, build, age } })
```

### A sound: `soundbank.js`, `snd_more.js`
1. New drawing (only if no existing one fits), one line in `snd_more.js`: `S(id, variants, rate, loudness, echo, seconds, (R,v)=>[layers])`, then `python3 source/tools/gen_snd.py source/src` (it makes `snd_code.js`; set `BT` to the folder that holds `node_modules`).
2. How it plays:
```js
registerBank({ id:'wolf', src:['groan','drownedMoan'], rate:.8, pitch:.1, filter:.1, gain:1, vary:.1,
  dist:{ ref:20, max:90, lowpass:[9000,400,10] }, bus:'world', limit:1, gap:3 })   // bus: feet others cloth fight voice world ui
```
At least 4 variants for anything heard often. A swing peaks when the blade is fastest: 50 to 70 ms after the blow starts.

### A place with its own air (cave, tavern, ruin): `ambience.js`
One entry in `ZONES`: `{ when:e=>..., draft, rock, ev:[{ bank:['bats'], every:[9,22], db:[-15,-10], pass:1 }] }`. Events come at random times, never as a loop.

### Blows and executions: `human_swords.js`, `human_fin.js`, `stagger.js`
```js
// planes D H W R (from the right), b h d V (from the left), O down, U up, or { w, u, arc }
registerChain('glaive', { like:'heavy', blows:[
  { cut:'W', t:[woundUp,hitFrom,hitTo,sweepEnd,nextFrom,length], two:true, f:'R', step:.6, th:[-112,92], snd:.29 }, ...], dash:{...}, heavy:{...} })
registerWeapon('glaive', { like:'greatsword', style:'glaive', poise:.45 })   // poise: not used by plain blows
registerExecution({ id:'x', name:'..', front:1, kneel:1, arms:['axe'], two:['axe'], dur:2.4, kill:1.0, dist:1.1,
  events:[[1.0,'slash',{ limb:'neck', blood:1, slow:1 }]], a:[..], v:[..], W:[..], rel:{ t:1.1, kind:'fall' } })
```
`snd` = when the steel is fastest, minus .03 s. The next blow starts where the last one ended. `human_edge.js` turns the cutting edge into the path by itself. Reload stages: `LOADING` in `human_load.js`; the sounds in `foley.js` (`LOAD`) stand at the same times, change both.

### An edge to grab: `ledge_registry.js`
```js
registerLedge({ kind:'awning', on:world, a:[x,y,z], b:[x,y,z], out:[nx,nz] })   // or line:[[x,y,z],..] with out or mid:[x,z]
// kind: roof sill trim awning balcony beam wall gunwale rail bowsprit plank.  foot:false = boots swing free
```
In builders `k.ledge(a,b,nx,nz,kind)`, for ships `shipLedges(climb,{ rail, half, z0, z1, gate })`. Tiled roofs and flat tops get theirs by themselves. Nothing that is not registered can be grabbed. No floor behind the edge = nothing to pull up onto.

### Weather: `weather.js`
```js
registerSpell('drizzle', { w:30, storm:[.4,.45], sec:[90,150], rain:true, lead:['grey',30,50], say:'A light rain' })
```
w = how often. storm: up to .2 fine, .25 grey, over .3 rain (needs `rain:true`), over .6 lightning. Rain is 180 s at most, then 12 to 20 dry minutes.

### A building or prop that costs nothing: `world_batch.js`, `cull.js`
Fixed parts go into the world's Batch with a key from `LAY`/`INL`: no mesh and no material of its own. Many equal things: one InstancedMesh. A thing that moves or can be taken may be its own mesh; `cull.js` hides it when it is small and far (`mesh.userData.far=true` keeps it). Lamps: `lamp()` plus a glowing material and a halo, never `new PointLight`.

### An encounter: `encounters.js`, scenes in `enc_scenes.js`
```js
registerEncounter({ id:'toll', title:'The Toll', where:['plain'], weight:1, cooldown:80,        // beach town plain sea island; minutes
  cast:[{ id:'m', role:'pirate', name:'The toll keeper', at:[0,-.85], face:0, prog:'halt' }],   // metres from the middle; prog = PROG in human_folk.js
  props:[{ kind:'toll', at:[0,0] }], call:['m','HALT!'], lines:[['m','The rope is official.']], prompt:'Talk to the toll keeper', talker:'m',
  offer:{ text:['Five gold to pass.'], accept:'Pay', decline:'Later', more:[['fight','Draw your sword']] },
  on:{ accept:{ cost:5, xp:45, say:[['m','He paid!']], leave:'stay' }, decline:{ say:[['m','They always say later.']] }, fight:{ fight:['m'], reward:{ gold:30 } } } })
```
Outcome: `say cost gold xp goods crate steps reward fight leave again f(E)`. One at a time, 6 to 12 minutes apart, set up out of sight.

### A quest: `quests.js`, on-foot ones in `foot_quests.js`
```js
registerQuest({ id:'f7', who:'bo', pre:['k1'], t:'Name', say:[..], end:[..], gold:200, xp:350,
  steps:[{ type:'go', id:'f7a', mark:{ kind:'overlook', isl:'The Tangle', i:0 }, t:'Go up', see:'What you say there' }] })
```
On-foot steps: `go`, `search{r,hint}`, `light{n}`, `den{n,role,name}`, `hunt{id}`; all older step types work too. The window with Accept and Decline, tracker, compass and chart come by themselves. Never a camera move, never a "while you were away" window: elapsed time comes silently from `worldclock.js`.

### A ship part: `ship_addons.js`
```js
registerShipSlot({ id:'gear', name:'Deck gear', view:{ t:[1.6,3.4,-4.6], r:3.4, yaw:-.75, pitch:.42 }, none:{ name:'Clear decks', desc:'..' } })
registerShipAddon({ id:'temple', slot:'lanterns', name:'Temple lanterns', desc:'..', price:1250, lvl:6, stats:{ range:12 },
  col:[[x,z,r,deckY]], clear:{ mast:1 },            // what it may touch on purpose
  build({ C, kit, q, put }, ship){ C.use('gold').lathe(..) } })   // C = the carver's bench; replace:1 gives an old id a new shape
```
A piece that would hit a mast, yard, sail or bowsprit is left off and named in the console. `ship_sailcheck.js` keeps yards and sails out of the masts and rigging for every class: a new class gives its masts, yards and shrouds there.

### Animals: `wildlife.js`, `wildlife_rig.js`, `wildlife_shader.js`, `wildlife_detail.js`, `wildlife_looks.js`
```js
registerAnimal({ id:'goat', body:'deer', move:'quad', biome:['plains'], herd:[3,5], size:[.9,1.1], speed:[1,8], alert:14, hp:30, graze:1.6 })
HOMES['Skull Isle'].push(['goat', 4])
LOOKS.goat = { skin:'fur', k:[cells per metre, depth, tint, blotches], mk:[blotch size, share with patches, share with white socks, spots], glow, lid }
```
Bodies in `BODIES` (rig); feathers, claws, jaws, eyes in detail (`M.sk(z,angle)` gives a point on the skin: put things there, never at guessed numbers). Three weights from the same builder (`makeBody(f,0|1|2)`): below 25 m, 75 m, 140 m. All movement is in the vertex shader. A kill calls `qEvent('hunt',{id})`, a skin `qEvent('skin',{id,isl,clean})`.
Fish, rays, turtles: `reef_life.js`.

### Old stone: `relic.js`, `living_stone.js`
```js
relic(k,{ r:1.6, h:4, runes:[[x,y,z,ry,w,h]], eyes:[[x,y,z,size]], moss:[[x,y,z,size]], vines:[[x,y,z,length]], cracks:[[x0,y0,z0,x1,y1,z1]], roost:[[x,y,z]],
  turn:{ at:[x,y,z], geo:monolithG({id,h,seed,mouth}), key:'cut', s:1, max:.7 } })      // a head that grinds round to look
k.add('cut', figureG({ id, robe|coat, hood, crown, beard, hair, tricorn, arms:[[side,[elbow],[hand],[finger dir],[palm],curl]] }), { s: height/10 })
```
Called inside any builder; built at the end with dice of its own. Colour, moss and dirt are in the shape (`tint`): give no `c`.

### Things left lying about: `poi_dress.js`
One line in `THINGS`: `{ id, r, w, on:[kinds of landmark], build(k,R){} }`. Lies on the slope by itself, never on a path or a stand point, never solid.

### Prey, weak spots, pelts, loot: `hunting_registry.js`
```js
registerSpoil('goat_hide', 'Goat hide', 12, 'hide', 0xb0a080, 'What the player reads', { pelt:1 })      // price at two stars. heal:n / voodoo:n = can be used. look: LOOK in goods.js
registerPrey({ id:'goat', name:'goat', tier:2, hp:30, alert:14,                                          // alert: metres at which it notices a man who walks
  sense:{ run:1.3, low:.5, still:.8, smell:1.4, blind:.5, aim:2.5 },                                     // times alert: running, crouched, standing, upwind, from behind. aim: seconds a gun may point at it
  spot:{ head:[y,z,r,times], heart:[y,z,r,times] }, piv:[z,y,k], armour:{ skull|scales|shell|belly },   // damage; piv: where the neck bends
  fights:{ dmg, reach, speed, wind, kb, name }, clean:1, fair:2,                                         // hits for three stars, hits for two
  skin:{ verb:'Skin', t:2 }, loot:[['goat_hide',1,'*'], ['game_meat',[1,2]], ['tusks',1,.3]] })         // '*' = the pelt with its stars, a number = a chance
```
Every number of the hunt stands there and nowhere else. `WildlifeDirector.hit(a,dmg,from,{ k:'ball|shot|blade|blast', z, shot, heavy, above })` is the only way to hurt an animal; `a.say_` tells main.js what to show. The kill is `fallen()`, ready for the knife when `a.down`. Skinning: `skinPose/skinHands` in main.js, pose `skn` in `human_poses.js`; hit or dodge drops it at once. What he carries is `S.game`, sold in the tab Your hunt. Feathers, hair, knife glint, bundle: `hunt_fx.js`.

### A hunting job: `hunting.js`; its keeper's stall: `hunting_huts.js`
```js
job('h_x1','kate',['k1'],'Name',[says],[end],[skin('hare',3,'Skull Isle','what to do',{clean:1})],gold,{ gear:['id'], n:'..' })
```
Animals with names: `BEASTS`. Clothes that cannot be bought: `registerGear({..., earn:'where from'})`.

### Land, landmarks, centrepieces, secrets: `island_land.js`, `island_landmarks.js`, `props_pro.js`, `soul_lantern.js`, `cave_life.js`
```js
LANDS['X'] = { dir, top, roll, parts:[[u0,v0,u1,v1,R]], hills, cliffs, coves, pools, trails, wild, keep }   // u away from the middle, v sideways
registerLandmark({ id:'cairn', r:2, name:'Cairn', build(A,o){ /* A.k, A.g(x,z) */ return { spot:[0,-2] } } })
SPOTS['Skull Isle'].push({ id:'my_cairn', kind:'cairn', at:[70,4], name:'The Lonely Cairn' })               // quests find it in world.landmarks
registerProp({ id:'obelisk', r:1.6, build(k,g,o){} });  CENTRES['Port Haven'].push({ id:'obelisk', at:[12,30], near:8 })
SECRETS.push({ id:'x', from:'landmark id', r:[14,24], gold:140 })                                            // seen only in the light of the Lantern of Souls
TRACES.push({ in:'hall', kind:'camp', name, note })                                                          // what explorers left in a cave
```
Docks, shops, chests, quest spots and spawn points of an island never move: old saves and the shared world stand on them. New land goes on the free side.

### A boss arena or a cave room: `arena_sets.js`, `cave_sides.js`
`ARENA_SETS.push({ isl, at, r, gallery:{ a, d, L, h, key, run, front }, cover, hoard })`: raised gallery with stairs, cover pillars, fire bowls and chests; it finds its own free place. A side chamber with walkway and rope ladder is one entry in `SIDES`.
