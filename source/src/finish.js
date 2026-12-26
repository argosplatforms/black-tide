// Finishing a man: who, where, with what; one state machine that always ends; the camera; and what the others see of it online.
// The motion of both bodies is human_pair.js. main.js hands in the few things of the game this needs (C); nothing here is kept between two finishers but the last one used.
import { clamp, lerp, smooth, damp, angDiff } from './util.js';
import { makeStagger } from './stagger.js';
const { sin, cos, PI, hypot, abs, max, min, atan2 } = Math;
/** a captain drawn 1.38 times as big: only what still reaches him */
const BIG = new Set(['runthrough', 'behead', 'flurry', 'bootpush', 'gutshot']);
export function makeFinish(C) {
  const { P, S, T, K, V } = C, ST = makeStagger(C), R = Math.random, tmp = V(), F_ = { all: () => [...(C.HUM.FINISHERS || []), ...cutsNow()] };
  const cutsNow = () => { const A = C.arm(); return S.wep == 0 && C.CUTP[A.id] > .4 && T.gore > 0 ? C.HUM.cutFinishers || [] : [] };
  // ---------------------------------------------------------------- who, and which
  /** he looks at me */
  F_.facing = f => abs(angDiff(f.yaw, atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z))) <= 1.95;
  /** heavy steel brings a man to his knees: stagger.js */
  F_.stagger = ST; F_.kneeling = ST.tick;
  F_.arms = (fr, kneel = false) => { const A = C.arm(), g = A.slot == 1; return C.HUM.finishersFor ? C.HUM.finishersFor(A.slot < 2 ? A.id : null, { gun: g ? A.id : null, stealth: P.crouch, front: fr, kneel, off: !!C.offArm() }) : C.HUM.FINISHERS || [] };
  const big = f => (f.h.group.scale.x || 1) > 1.15;
  const pool = f => { const fr = F_.facing(f) && !P.crouch, ends = fr && !f.kn && !f.boss && !f.civ && !big(f) && C.arm().slot == 0 && f.hp <= f.max * .25, kn = fr && (f.kn || ends) ? F_.arms(true, true) : []; if (kn.length && f.kn) return kn; /* nothing of that kind for what he holds: the man is up again before it starts */const L = [...kn, ...F_.arms(fr), ...(P.crouch ? [] : cutsNow())]; return big(f) ? L.filter(d => BIG.has(d.id)) : L };
  const free = () => !(P.fin || P.on === undefined || P.station || P.captive || P.swim || P.carry || P.leap || P.cl || P.zip || P.fun || S.hp <= 0 || P.ground === false);
  /** can this one be finished at all, wherever he stands */
  const ripe = f => { if (f.on !== P.on || f.hp <= 0 || f.dn || f.ally || f.ctl || f.air || f.hop || f.sprawl > 0 || f.swim || f.yield || f.hexed || f.mate || f.rival || f.bm || f.h.sta) return false; if (f.kn && !P.crouch && C.arm().slot < 2) return !!pool(f).length;
    if (f.boss && f.hp > f.max * .28) return false;
    if (F_.facing(f) && (P.crouch || f.civ || C.arm().slot > 1 || !(f.hp <= f.max * .25 || f.stun > .25 && f.hp <= f.max * .5) || !F_.arms(true).length)) return false; return true };
  F_.can = () => { if (!free()) return null; const L = [];
    for (const f of C.foes) { const dx = P.pos.x - f.pos.x, dz = P.pos.z - f.pos.z, d = hypot(dx, dz); if (d > 2.3 || abs(P.pos.y - f.pos.y) > .8 || !ripe(f)) continue; const a = d > .35 ? abs(angDiff(P.body, atan2(-dx, -dz))) : 0; L.push([d + max(0, a - .5) * .55, f]) }
    L.sort((a, b) => a[0] - b[0]); for (const [, f] of L.slice(0, 2)) if (slot(f)) return f; return null };
  const memo = {};
  const slot = f => { if (memo.f === f && S.t - memo.t < .2 && S.t >= memo.t && memo.w === S.wep && memo.c === P.crouch) return memo.ok; memo.f = f; memo.t = S.t; memo.w = S.wep; memo.c = P.crouch; const L = pool(f); return memo.ok = !!L.length && (!!spot(f, L.find(d => d.id === memo.d) || L[0]) || L.some(d => { const o = !!spot(f, d); if (o) memo.d = d.id; return o })) };
  // ---------------------------------------------------------------- where
  /** where the captain has to stand for move d: every step of both must have floor and room, level enough for a foot, as little walking and turning as can be. {x,z,a,c} or null */
  function spot(f, d) {
    const on = f.on, Q = C.shipOf(on), W = C.world, fr = !!d.front, B = atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z), dl = angDiff(B, f.yaw + (fr ? PI : 0)), D = C.HUM.apartOf ? C.HUM.apartOf(d, f.h) : d.dist, ft = d.foot || { a: [[0, 0]], v: [[0, 0]], fall: [0, .6] };
    const clear = (x, y, z, r) => Q ? Q.clear ? Q.clear(x, z, y, r) : true : !W.standAt || W.standAt(x, y, z, r); let best = null, bs = 1e9;
    for (const k of [.35, 0, .7, 1, -.35, 1.35, -.8, 1.8]) {
      const a = B + dl * k + (abs(dl) < .25 && k ? k * .9 : 0), s = sin(a), c = cos(a), at = (x, z, off) => [f.pos.x + x * c + (z + off) * s, f.pos.z - x * s + (z + off) * c];
      let pen = 0, bad = false, y0 = f.pos.y, first = null;
      for (let i = 0; i < ft.a.length; i++) { const [x, z] = at(ft.a[i][0], ft.a[i][1], -D), y = C.floorOn(on, x, z, y0 + .4); if (y == null || abs(y - f.pos.y) > .42 || !clear(x, y, z, .25)) { bad = true; break } if (!i) first = [x, z, y]; pen = max(pen, abs(y - f.pos.y) * 1.1) }
      if (bad) continue;
      /* stairs, kerbs, a rail between them: a slope is fine, a step is not */{ let p0 = null; for (let i = 0; i <= 8 && !bad; i++) { const [x, z] = at(0, -D * (1 - i / 6), 0), y = C.floorOn(on, x, z, y0 + .4); if (y == null || p0 != null && abs(y - p0) > .11) { if (i < 7) bad = true; else pen += .3 } p0 = y } if (bad) continue } const mv = hypot(first[0] - P.pos.x, first[1] - P.pos.z); if (mv > 1.75) continue;
      if (mv > .5) { const mx = (first[0] + P.pos.x) / 2, mz = (first[1] + P.pos.z) / 2, my = C.floorOn(on, mx, mz, max(first[2], P.pos.y) + .35); if (my == null || abs(my - P.pos.y) > .5 || !clear(mx, my, mz, .22)) continue }
      for (let i = 1; i < ft.v.length; i++) { const [x, z] = at(ft.v[i][0], ft.v[i][1], 0), y = C.floorOn(on, x, z, y0 + .4); if (y == null || abs(y - y0) > .45 || !clear(x, y, z, .2)) { bad = true; break } } if (bad) continue;
      { const [x, z] = at(ft.fall[0], ft.fall[1], 0), y = C.floorOn(on, x, z, y0 + .4); if (y == null || y > y0 + .5 || !clear(x, y ?? y0, z, .15)) pen += .45; else if (y < y0 - .5) pen += .12 }
      for (const o of C.foes) if (o !== f && o.hp > 0 && o.on === on && hypot(o.pos.x - first[0], o.pos.z - first[1]) < .5) pen += .4;
      const q = abs(dl * k) * .30 + abs(dl * (1 - k)) * .10 + mv * .35 + pen; if (q < bs) { bs = q; best = { x: first[0], z: first[1], y: first[2], a, c: q, pen } } }
    return best }
  F_.spot = spot;
  // ---------------------------------------------------------------- start
  /** no room for any of them, or none fits what he carries: one short hard blow with what is in his hand */
  function blow(f) { const dx = f.pos.x - P.pos.x, dz = f.pos.z - P.pos.z, l = hypot(dx, dz) || 1, A = C.arm(), n = { nx: dx / l, nz: dz / l, kb: .35, stun: 1 }, sty = A.slot == 0 && C.HUM.styleOf?.(A.id); P.body = atan2(dx, dz); f.stun = max(f.stun || 0, 1); P.block = false; P.atkT = .45; P.atkCd = .6; let hit = .12;
    if (sty) { C.cap.setWeapon(true); const W = C.cap.swing(sty, 'riposte'); hit = W?.hit?.[0] ?? .12; C.au.play('swing', { vol: .6 }) } else C.cap.attack?.(A.slot == 1 ? 'shoot' : 'stab');
    C.after(hit, () => { if (f.hp > 0 && !f.ctl && C.foes.includes(f)) { if (A.slot == 1) C.bang(C.muz(), false); C.hitFoe(f, f.hp + 5, { ...n, ...(sty ? { cut: C.cutGuess(f) } : { kind: 'shot' }) }); C.setStop(.08) } }) }
  F_.start = f => {
    if (P.fin || !f || f.hp <= 0 || f.ctl) return; C.guide('finish'); if (f.civ || f.law) C.crime(P.crouch ? 1 : 2, f);
    if (!C.HUM.startPair) { C.hitFoe(f, f.hp + 5, { stun: 1 }); return }
    let L = pool(f); const want = P._ff; P._ff = null; if (want) L = [...L.filter(d => d.id === want), ...L.filter(d => d.id !== want)]; else { const rest = L.filter(d => d.id != P._lf); if (rest.length) L = rest; const grim = L.filter(d => !d.funny), a = grim.length && R() < .72 ? grim : L, n = R() * a.length | 0; L = [...a.slice(n), ...a.slice(0, n), ...L.filter(d => !a.includes(d))] }
    // the first that has all the room it wants, else the one that wants least
    let d = null, sp = null; for (const q of L) { const s = spot(f, q); if (!s) continue; if (!sp || s.pen < sp.pen - .2) { sp = s; d = q } if (want || s.pen < .3) break }
    if (!sp) { blow(f); return }
    /* one that is done on a kneeling man: the first blow, at his legs, brings him down there, then it follows. Only the key for it does this, never a plain swing */
    if (d.kneel && !f.kn) { if (F_.wait > S.t) return; F_.wait = S.t + .9; const A = C.arm(), sty = C.HUM.styleOf?.(A.id); P.body = atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z); P.block = false; P.atkT = .3; P.atkCd = .8; if (sty) { C.cap.setWeapon(true); const W = C.cap.swing(sty, 'riposte'); C.stopSwing(); C.au.play('swing', { vol: .6 }); f.stun = max(f.stun || 0, 1.2); f.wind = 0;
        C.after(W?.hit?.[0] ?? .14, () => { if (f.hp <= 0 || f.ctl || !C.foes.includes(f)) return; ST.down(f, 1.6, true); C.au.play('kick', { vol: .7 }); C.after(.66, () => { if (P.fin || f.hp <= 0 || f.ctl || S.hp <= 0 || !C.foes.includes(f)) return; if (hypot(f.pos.x - P.pos.x, f.pos.z - P.pos.z) > 2.6) return; P._ff = f.kn ? d.id : null; F_.start(f) }) }); return } }
    P._lf = d.id; if (f.kn && !d.kneel) ST.off(f); const vv = f.v > .3 ? [sin(f.yaw) * f.v, cos(f.yaw) * f.v] : null; Object.assign(f, { ctl: 'fin', out: true, dn: 1, wind: 0, v: 0, kx: 0, kz: 0, yield: false });
    P.crouch0 = P.crouch; P.block = false; P.hug = null; P.buf = P.dash = P.dashS = P.lunge = P.atkT = P.wvB = P.rip = P.ripT = 0; P.dashDir = undefined; P.vx = P.vy = P.vz = P.speed = 0; C.stopSwing();
    const run = C.HUM.startPair(C.cap, f.h, d.id, { at: sp, floor: (x, z, y) => C.floorOn(f.on, x, z, y + .35), floorAt: C.flOf(f.on), solid: C.soOf(f.on), off: d.off ? C.offArm() : null, gore: T.gore > 0, crouch: P.crouch, vv });
    P.fin = { f, d, c: run, run, on: P.on, a: sp.a, t: 0, el: 0, lmb: P.lmb, x: P.pos.x, z: P.pos.z, side: 1, az: 1.1 }; P.inv = max(P.inv || 0, .3); C.goreInit(); C.lose(f); aim(P.fin);
    if (C.Net.on) C.Net.event('fn', [d.id, f.nk || 0, C.onRefOf(f.on), Math.round(sp.a * 1000), Math.round(sp.x * 100), Math.round(sp.z * 100), P.crouch ? 1 : 0], { near: 160 }) };
  // ---------------------------------------------------------------- every frame
  F_.tick = dt => {
    const F = P.fin; if (!F) return; const { f, d, run } = F;
    // whatever else happens to him, this never outlives it
    if (S.hp <= 0 || P.on !== F.on || !C.foes.includes(f) && !run.killed || hypot(P.pos.x - F.x, P.pos.z - F.z) > .9 || F.el > (d.dur || 3) + 2.5) { F_.stop(); return }
    F.el += dt; if (f.kn && run.phase === 'go') ST.pose(f, dt); run.update(dt); if (f.kn && run.phase !== 'go') ST.taken(f); F.t = run.t; P.inv = max(P.inv || 0, .3); P.vx = P.vy = P.vz = P.speed = 0;
    P.pos.set(run.A.x, run.A.y, run.A.z); P.body = run.A.yaw; F.x = P.pos.x; F.z = P.pos.z; f.pos.set(run.V.x, run.V.y, run.V.z); f.yaw = run.V.yaw; f.gy = f.pos.y; C.cap.group.rotation.x = 0; crowd(F, dt);
    for (const e of run.events) juice(e, f, C.cap, F.a, true);
    if (run.drops && !F.dr) { F.dr = 1; C.parts?.add(run.drops, { parent: C.parOf(f) || undefined }) }
    if (run.killed && !F.k) { F.k = 1; C.setStop(.07); C.dmgNum(C.worldOf(f).add(tmp.set(0, 2, 0)), 0, { txt: d.funny ? 'Humiliated' : 'Finished', num: '#ffd37a' }); f.last = C.Net.id; C.reward(f, { fin: 1 }); if (!f.net) f.hp = 0 /* everybody is told at once */ }
    if (!P.lmb) F.lmb = false;
    if (run.done) { end(); return }
    if (F.k && run.released && d.stamps && F.t >= d.stamps.exit && (K.KeyW || K.KeyA || K.KeyS || K.KeyD || K.Space || P.lmb && !F.lmb)) { run.cancel(); end() } };
  /** back in the player's hands. Everything the move touched is put right here and nowhere else */
  function end() { const F = P.fin; if (!F) return; const { f, run } = F; P.fin = null; const y = C.floorOn(P.on, P.pos.x, P.pos.z, P.pos.y + .3); if (y != null && abs(y - P.pos.y) < .6) P.pos.y = y; C.settle(); P.crouch = P.crouch0 && S.hp > 0; P.inv = .3; P.atkCd = max(0, min(P.atkCd || 0, .1)); P.drawT = max(P.drawT || 0, 4);
    f.ctl = null; if (F.k) { late(f); f.hp = min(f.hp, 0); f.dead = max(f.dead || 0, .6); f.fd = !(run.released || f.h.sta == 'die' || f.h.fall) } else { f.dn = 0; f.out = false; f.stun = max(f.stun || 0, .8); if (C.Net.on) C.Net.event('fn', [0, f.nk || 0], { near: 160 }) } }
  /** broken off from outside: he dies, is carried away, the man is gone */
  F_.stop = () => { const F = P.fin; if (!F) return; const { f, run } = F, px = P.pos.x, py = P.pos.y, pz = P.pos.z; if (f.kn) ST.off(f); run.cancel(); const fell = run.released; end(); P.pos.set(px, py, pz); C.settle(1);
    // struck dead already but still upright: he goes down by himself
    if (F.k && !fell) { f.fd = false; f.dn = 0; f.hp = 0; try { C.dieOf(f, { nx: sin(F.a), nz: cos(F.a), kind: 'stab' }) } catch (e) { console.error('fin', e) } } };
  /** the others give them room and wait their turn */
  function crowd(F, dt) { const f = F.f; for (const o of C.foes) { if (o === f || o.hp <= 0 || o.on !== f.on || o.ctl || o.net || o.air || o.hop || o.bm) continue; const mx = (P.pos.x + f.pos.x) / 2, mz = (P.pos.z + f.pos.z) / 2, dx = o.pos.x - mx, dz = o.pos.z - mz, d = hypot(dx, dz); if (d > 2.2 || abs(o.pos.y - P.pos.y) > 1.4) continue; if (o.mad && !(o.wind > 0)) o.cd = max(o.cd || 0, .45); if (d < 1.55 && d > .01) { const q = min(1.55 - d, 1) * 3.2 * dt; C.foeStep(o, dx / d * q, dz / d * q, 0) } } }
  /** what a moment of it sounds and looks like. mine: I am in it, so the lens and the clock take part */
  function juice(e, f, who, a, mine) { const T_ = C.T.gore, w = e.point ? V().copy(e.point) : C.worldOf(f).add(tmp.set(0, 1.2, 0)), dir = e.dir ? V().copy(e.dir) : V(sin(a), .3, cos(a)), far = mine ? {} : { dist: w.distanceTo(C.camera.position) }, snd = (n, v, r) => C.au.play(n, { vol: v, ...(r ? { rate: r } : {}), ...far });
    if (mine) { if (e.hs) C.setStop(e.hs); if (e.sh) C.shake(e.sh); if (e.fov) C.punch(e.fov); if (e.type == 'deck') C.ground(C.arm(), 1) }
    if (e.res) { for (const q of (e.res.drops || []).slice(0, 14)) C.gore.spray(V().copy(q.p), V().copy(q.d), 6 * T_, 3.4, C.parOf(f)); C.parts?.add(e.res.pieces, { parent: C.parOf(f) || undefined }); snd('hurt', .8); if (mine) C.shake(.4) }
    if (e.type == 'shot') { if (mine) { const oa = e.off && C.offArm(); C.bang(oa?.group.parent ? oa.group.localToWorld(V().copy(oa.muzzle)) : C.muz(), false) } else { const p = who.muzzleWorld?.(V()) || w; C.fx.smokePuff(p); C.fx.hitSpark(p); C.au.play('cannonFar', { vol: .5, rate: 1.8, ...far }) } C.bleed(w, dir, 1.4, f) }
    else if (e.type == 'cut') { snd('fleshChop', .8); snd('goreTear', .5) } else if (e.type == 'grab') snd('stepWood', .5, .7);
    else if (e.type == 'stab' || e.type == 'slash') { C.bleed(w, dir, (e.blood ?? .7) * 1.5, f); snd(e.type == 'stab' ? 'fleshStab' : 'fleshCut', .8); if (!e.quiet) snd('hurt', .6) }
    else if (e.type == 'crack') { snd('bone', .9); if (e.blood) C.bleed(w, dir, e.blood, f) } else if (e.type == 'bonk') snd('hitWood', .8, 1.5); else if (e.type == 'kick') { snd('kick', .8); if (e.blood) C.bleed(w, dir, e.blood, f) } else if (e.type == 'hit') { snd('parry', .8); C.fx.hitSpark(w) } else if (e.type == 'drop') { snd('bodyFall', .6); C.fx.dust(C.worldOf(f)) } else if (e.type == 'deck' && !mine) { snd('hitWood', .7, .7); C.fx.dust(w) } }
  // ---------------------------------------------------------------- camera
  const cam = { w: 0, yaw: 0, tx: 0, ty: 0, tz: 0, sep: 1, z: 1 };
  /** which side to look from: the hand that does it, unless a wall is there; and no further round than need be from where the player looks now */
  function aim(F) { const v = F.d.view || [1.05, .08], h = C.hd(), m = V(lerp(P.pos.x, F.f.pos.x, .6), P.pos.y + 1.3, lerp(P.pos.z, F.f.pos.z, .6)); let b = null, bs = 1e9; C.l2w(P.on, m, m); const D = 3.6;
    for (const [q, c] of [[v[0], 0], [-v[0], .55], [v[0] * .6, .5], [-v[0] * .6, .8], [.15, 1.1]]) { const y = F.a + h + q, r = C.rayClip(m.x, m.y, m.z, -sin(y) * cos(.1), .1, -cos(y) * cos(.1), D), s = c + (D - r) * .9 + abs(angDiff(P.yaw, y)) * .22; if (s < bs) { bs = s; b = q } } F.az = b; F.pit = v[1] ?? .08 }
  /** the lens for this frame, or null when the player has it to himself. o: what the player's own camera would do {yaw,pit,dist,up,side}, tp its target (world), changed in place */
  F_.cam = (dt, tp, o) => { const F = P.fin, c = cam; if (!F && c.w <= 0) return null; { /* a long way round takes longer: never faster than a head can turn */const y = F ? F.a + C.hd() + F.az : c.yaw, T_ = clamp(abs(angDiff(o.yaw, y)) / 2.7, .42, 1.15); c.w = clamp(c.w + (F ? dt : -dt) / T_, 0, 1) } if (F) { const a = P.pos, b = F.f.pos, H = C.hd(), g = F.run.V; tmp.set(lerp(a.x, b.x, .5), lerp(a.y, F.run.released ? a.y : g.y, .5), lerp(a.z, b.z, .5)); C.l2w(P.on, tmp, tmp); const k = c.on ? 1 - Math.exp(-14 * dt) : 1; c.tx = lerp(c.tx, tmp.x, k); c.ty = lerp(c.ty, tmp.y, k); c.tz = lerp(c.tz, tmp.z, k); c.sep = damp(c.on ? c.sep : .9, min(2.6, hypot(a.x - b.x, a.z - b.z)), 6, dt); const s = Math.sign(F.az) || 1; c.yaw = F.a + H + F.az + s * min(.35, F.t * .10); c.pit = F.pit; c.z = max(1, F.f.h.group.scale.x || 1); c.on = true }
    if (c.w <= 0) { c.on = false; return null } const w = c.w * c.w * (3 - 2 * c.w); tp.set(lerp(tp.x, c.tx, w), lerp(tp.y, c.ty, w), lerp(tp.z, c.tz, w)); return { w, yaw: o.yaw + angDiff(o.yaw, c.yaw) * w, pit: lerp(o.pit, c.pit, w), dist: lerp(o.dist, (2.65 + c.sep * .62) * (.6 + .4 * c.z), w), up: lerp(o.up, 1.18 * c.z, w), side: lerp(o.side, 0, w) } };
  // ---------------------------------------------------------------- online: the same move, played by another captain's figure and his man
  const shows = [], wait = []; F_.shows = shows;
  /** he belongs to another captain's game and the word of his death is still on its way: he stays down here meanwhile */
  const late = f => { if (f.net && C.Net.on && !wait.some(w => w.f === f)) { f.ctl = 'fin'; wait.push({ f, t: 2.5 }) } };
  F_.wire = () => { C.Net.hear('@fn', (q, id) => { if (!Array.isArray(q)) return; const r = C.remotes.get(id), f = q[1] && C.FS()?.get(String(q[1])); if (!f || !f.h) return; if (ST.heard(q, f)) return; const old = shows.find(m => m.f === f);
      if (!q[0]) { if (old && old.id === id && !old.k) drop(old, true); return }
      if (old || f.hp <= 0 || f.dn || f.ctl) return; const D = (C.HUM.FINISHERS || []).find(d => d.id === q[0]), n = q.slice(3, 6).map(Number); if (!D || n.some(x => !Number.isFinite(x))) return;
      const at = { a: n[0] / 1000, x: n[1] / 100, z: n[2] / 100 }; if (hypot(at.x - f.pos.x, at.z - f.pos.z) > 3.2) { at.x = f.pos.x - sin(at.a) * D.dist; at.z = f.pos.z - cos(at.a) * D.dist }
      if (f.kn && !D.kneel) ST.off(f); else if (!f.kn && D.kneel) ST.down(f); Object.assign(f, { ctl: 'fin', out: true, dn: 1, wind: 0, v: 0 }); const m = { id, r, f, D, a: at.a, t: 0, k: false, run: null, mine: !f.net }; const ok = r && !r.off && r.h.group.visible && r.h.group.parent === f.h.group.parent && !r.show && f.h.group.visible;
      if (ok) try { m.off = D.off ? C.makeArm('flintlock') : null; m.run = C.HUM.startPair(r.h, f.h, D.id, { at, floor: (x, z, y) => C.floorOn(f.on, x, z, y + .35), floorAt: C.flOf(f.on), solid: C.soOf(f.on), off: m.off, gore: T.gore > 0, crouch: !!q[6] }); r.show = m; C.goreInit() } catch (e) { console.error('fn', e); m.run = null }
      shows.push(m) }) };
  function drop(m, free_) { const i = shows.indexOf(m); if (i >= 0) shows.splice(i, 1); if (m.r?.show === m) m.r.show = null; m.run?.cancel(); m.off?.group.removeFromParent(); const f = m.f; f.ctl = null; if (free_ && !m.k) { f.dn = 0; f.out = false; if (m.mine) f.stun = max(f.stun || 0, .8); return } f.hp = min(f.hp, 0); f.dead = max(f.dead || 0, .6); late(f); f.fd = !(m.run?.released || f.h.sta == 'die' || f.h.fall) }
  /** after the others have been placed for this frame */
  F_.showTick = dt => { for (const w of [...wait]) { const f = w.f; w.t -= dt; if (f.net && w.t > 0 && C.foes.includes(f)) { f.h.update(dt, { speed: 0, grounded: true, pose: f.fd ? 'finished' : 'dead', lookYaw: 0, lookPitch: 0 }); continue } wait.splice(wait.indexOf(w), 1); f.ctl = null; if (f.net && C.foes.includes(f)) { f.hp = 1; C.hitFoe(f, 400, { dot: 1 }) } }
    for (const m of [...shows]) { const { f, run, D } = m; m.t += dt; const gone = !C.remotes.has(m.id) || m.r?.off;
      if (gone && !m.k || !C.foes.includes(f)) { drop(m, true); continue } if (gone) { drop(m); continue }
      if (run) { if (f.kn && run.phase === 'go') ST.pose(f, dt); run.update(dt); if (f.kn && run.phase !== 'go') ST.taken(f); f.pos.set(run.V.x, run.V.y, run.V.z); f.yaw = run.V.yaw; f.gy = f.pos.y; for (const e of run.events) juice(e, f, m.r.h, m.a, false); if (run.drops && !m.dr) { m.dr = 1; C.parts?.add(run.drops, { parent: C.parOf(f) || undefined }) } }
      if (!m.k && (run ? run.killed : m.t > D.kill + .3)) { m.k = true; f.last = m.id; f.kd = 'stab'; f.hp = 0 /* he is mine: from here on everybody is told */ }
      if (run ? run.done : m.t > D.kill + .35) { if (!run) { f.ctl = null; f.dn = 0; f.hp = 0; try { C.dieOf(f, { nx: sin(m.a), nz: cos(m.a), kind: 'stab', by: f }) } catch (e) { } const i = shows.indexOf(m); shows.splice(i, 1); continue } drop(m) } } };
  return F_ }
