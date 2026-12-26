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
- Talking to anybody never zooms or changes the view: quest givers, vendors, shopkeepers, tavern keepers, encounters. (Round 2)
- Quests are offered with `Accept` and `Decline`. (Round 2)

**Weapons and bodies**
- Weapons are drawn and put away only by their own key. No timers.
- A weapon does not turn until it has left its sheath along the sheath's axis (extraction >= 1.0). Putting away: line up first, then slide in.
- Greatsword and two-handed axe hang on the right upper back, over the cloak.
- With a one-handed weapon out, the other arm hangs relaxed at the side, never on the hip.
- Cutting edges lead the swing (dot > 0.92). (Round 2)
- Hands, gauntlets, cloaks, sails and buildings do not pass through each other.

**World**
- Mostly sunny: 80 to 85 % clear, storms rare and short. (Round 2)
- No lifeless ships except the beached wreck and the Lantern's bow. Invaders come on real ships, the undead dig themselves out.
- Real money only ever buys looks.

**Speed**
- No garbage per frame in loops; reuse vectors, pool objects.
- No blocking work in play: heavy jobs go to `JOBS` or `FORGE` (`forge.js`), pictures are baked on the graphics card without reading them back.
- Shaders: many small ones, handed over early with `kick()` (`util.js`). One big shader with many branches took 39 s to build on Windows.
- `later()` in `main.js` makes everything ready behind the title. New meshes that are in the scene by then are covered by themselves.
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

*Climbing, wildlife, islands, encounters and quests, ship parts: their registries and recipes come with Round 2.*
