// The dead dig themselves out. The clip (a keyed act, so hits, parries and the next blow blend out of it like out of any other), and the ground that lets them go:
// real sand (sand.js) bulges, cracks, is thrown aside and slides back into the hole; where there are no grains to move, a mound of earth or a broken floor stands in.
import * as THREE from 'three';
import { track, mirror } from './human_clips.js';
import { addTrack } from './human_act.js';
const { PI, sin, cos, min, max, hypot, exp } = Math, R = Math.random, sat = x => x < 0 ? 0 : x > 1 ? 1 : x, sm = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) };
/** seconds. hand/hand2 break through, head: his face is out, free: he can be hit from here on, knee: one foot on the ground, up: he stands, dur: ready to fight */
export const RISE = { dur: 3.0, hand: .55, slam: .80, hand2: .92, head: 1.22, free: 1.34, knee: 1.92, up: 2.36 };
// key notation as everywhere: h hips off the standing height, feet [x,z,y,pitch,yaw], hands in group space. Under the ground the legs hang straight below him
const leg = (y, o = 0) => ({ lf: [.10, -.04 + o, .104 + y, .5, .1], rf: [-.10, -.10 + o, .104 + y, .7, -.1] });
const U = [.05, 1, .10], FL = [0, -.30, .95], PALM = [-1, 0, 0], PALM_L = [1, 0, 0];
const K = [
  { t: 0, h: [0, -2.15, -.06], hr: [.10, .12, 0], sp: [.15, 0, 0], hd: [.55, 0, 0], ...leg(-2.15), rh: [-.20, .02, .06], rp: [-.9, -.3, -.4], rsp: 0, rc: .75, ro: [...U, ...PALM], lh: [.22, -.30, .04], lp: [.9, -.3, -.4], lsp: 0, lc: .7, lo: [...U, ...PALM_L], j: 0, ey: 1 },
  { t: .44, h: [0, -2.02, -.04], ...leg(-2.02), rh: [-.19, -.06, .08], lh: [.22, -.34, .04] },
  { t: .56, h: [0, -1.74, -.05], ...leg(-1.76), sp: [.08, 0, .10], rh: [-.17, .60, .08], rc: .0, hit: 1 },
  { t: .64, h: [0, -1.73, -.04], rh: [-.21, .62, .12], rc: .55 },
  { t: .71, rh: [-.20, .60, .15], rc: .10 },
  { t: .82, h: [.01, -1.74, -.02], ...leg(-1.76), sp: [.14, 0, 0], rh: [-.29, .17, .47], ro: [...FL, ...PALM], rc: .12, lh: [.20, .02, .10], hit: 1 },
  { t: .94, h: [0, -1.72, -.02], ...leg(-1.74), sp: [.10, 0, -.10], rc: .45, lh: [.19, .60, .12], lc: .02, hit: 1 },
  { t: 1.06, h: [0, -1.64, .0], ...leg(-1.66), lh: [.30, .15, .50], lo: [...FL, ...PALM_L], lc: .15, hr: [.20, .05, 0], sp: [.30, 0, 0], hd: [.55, 0, 0], hit: 1 },
  { t: 1.20, h: [0, -1.40, .03], ...leg(-1.42), hr: [.26, 0, .04], sp: [.46, .05, .04], hd: [.30, .10, 0], rp: [-.95, .35, -.35], lp: [.95, .35, -.35], lc: .5, rc: .5, j: .5, ey: .2 },
  { t: 1.36, h: [.02, -1.18, .05], ...leg(-1.20), hr: [.30, -.05, .05], sp: [.52, -.10, .06], hd: [-.35, -.10, .18], j: 1, ey: 0, hit: 1 },
  { t: 1.52, h: [.03, -1.14, .06], ...leg(-1.16), sp: [.58, .06, -.04], hd: [-.25, .30, -.14], j: .6 },
  { t: 1.74, h: [-.03, -.80, .10], hr: [.46, .10, -.05], sp: [.44, .10, -.04], hd: [-.40, 0, 0], lf: [.15, .10, -.52, .2, .1], rf: [-.12, -.24, -.70, .9, -.1], rh: [-.29, .13, .46], lh: [.29, .13, .48] },
  { t: 1.92, h: [-.02, -.52, .12], hr: [.40, .12, -.03], sp: [.42, .06, 0], hd: [-.38, -.08, 0], lf: [.17, .40, .11, 0, .18], rf: [-.14, -.22, .05, 1.05, -.12], rh: [-.32, .12, .40], lh: [.17, .56, .50], lo: [0, -.65, .75, 1, 0, 0], lc: .4, j: .3, hit: 1 },
  { t: 2.12, h: [.0, -.40, .16], hr: [.38, .06, 0], sp: [.40, .02, 0], hd: [-.30, 0, .05], rh: [-.32, .40, .28], rp: [-.8, -.4, -.5], rsp: .3, rc: .35, ro: 0 },
  { t: 2.36, h: [.01, -.13, .10], hr: [.18, 0, 0], sp: [.30, -.08, .04], hd: [-.02, -.10, .06], lf: [.16, .30, .104, 0, .16], rf: [-.15, -.10, .12, .30, -.2], rh: [-.36, .78, .16], rsp: .6, lh: [.32, .80, .18], lo: 0, lp: [.8, -.4, -.5], lsp: .6, j: 0 },
  // the sand is shaken off: shoulders one way, head the other
  { t: 2.47, h: [.0, -.10, .08], sp: [.24, .30, .08], hd: [.12, -.42, -.16], rh: [-.44, .92, .10], lh: [.40, .86, .20] },
  { t: 2.58, sp: [.22, -.32, -.08], hd: [.10, .46, .18], rh: [-.38, .84, .22], lh: [.46, .94, .06] },
  { t: 2.69, sp: [.18, .22, .06], hd: [.05, -.30, -.10], j: .4 },
  { t: 2.80, h: [0, -.06, .05], sp: [.12, -.08, -.02], hd: [-.12, .10, .04], rh: [-.32, .86, .14], lh: [.32, .86, .14], j: .7 },
  { t: 3.0, h: [0, -.03, .02], hr: [.03, 0, 0], sp: [.08, 0, 0], hd: [-.05, 0, 0], lf: [.14, .14, .104, 0, .18], rf: [-.14, -.08, .104, 0, -.22], rh: [-.30, .86, .12], lh: [.30, .86, .12], rc: .3, lc: .3, j: .1 }];
const T0 = track(K), T1 = T0.map(k => ({ ...k, v: mirror(k.v) }));
addTrack('digOut', { T: T0, dur: RISE.dur }); addTrack('digOutL', { T: T1, dur: RISE.dur });

/* ================= the ground ================= */
const N = 72, SZ = 3.4, CS = SZ / (N - 1);
let heapG = null, holeG = null;
function heapGeo() { if (heapG) return heapG; const nr = 9, na = 26, P = [0, 0, 0], C = [.36, .33, .30], S = [-1, 0, 0, 0], I = []; for (let r = 1; r <= nr; r++) for (let a = 0; a < na; a++) { const q = r / nr, A = a / na * 2 * PI, w = .82 + .22 * sin(A * 3 + 1) * .5 + .14 * sin(A * 7 + r), x = sin(A) * q * w, z = cos(A) * q * w; let y = q < .34 ? -.03 + .16 * sm(.12, .34, q) : .13 * (1 - sm(.36, 1, q)); y *= 1 + .5 * sin(A * 5 + r * 2.1) * (q < .95 ? 1 : 0); if (r === nr) y = -.05; const k = q < .30 ? .42 + q : .80 + .10 * sin(A * 11 + r * 3); P.push(x, y, z); C.push(k, k * .985, k * .96); S.push(-1, 0, 0, 0); const o = 1 + (r - 1) * na + a, n = 1 + (r - 1) * na + (a + 1) % na; if (r === 1) I.push(0, o, n); else I.push(o - na, o, n - na, n - na, o, n) } heapG = new THREE.BufferGeometry(); heapG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); heapG.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); heapG.setAttribute('aSplat', new THREE.Float32BufferAttribute(S, 4)); heapG.setIndex(I); heapG.computeVertexNormals(); return heapG }
/** a hole broken through a floor: black in the middle, splintered at the edge */
let holeM = null, slabG = null, slabM = null;
function holeMesh() { if (!holeG) { const na = 18, P = [0, 0, 0], I = []; for (let a = 0; a < na; a++) { const A = a / na * 2 * PI, r = .50 + .10 * ((a * 7) % 5) / 4 + (a % 2 ? .10 : 0); P.push(sin(A) * r, 0, cos(A) * r); I.push(0, 1 + a, 1 + (a + 1) % na) } holeG = new THREE.BufferGeometry(); holeG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); holeG.setIndex(I); holeM = new THREE.MeshBasicMaterial({ color: 0x050403, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); slabG = new THREE.BoxGeometry(.34, .07, .22); slabM = new THREE.MeshStandardMaterial({ color: 0x6d655a, roughness: .95 }) } return new THREE.Mesh(holeG, holeM) }

/** the ground around one of them. c: {scene, sand(), mat, au, fx, dist(p)} kind 'sand' | 'crack'. tick(t,dt) while he rises, then rest(dt) until it returns true */
export class Grave {
  constructor(c, x, y, z, kind) {
    Object.assign(this, { c, x, y, z, kind, q: null, m: null, age: 0, ev: 0, a0: R() * 6.28, seed: R() * 9 });
    if (kind === 'sand') {
      const s = c.sand(), u = c.mat.userData.dig; let slot = -1; for (let i = 0; i < 3; i++) if (!s.P[i]) { slot = i; break } if (slot < 0) for (let i = 0; i < 3; i++) { const q = s.P[i]; if (q.grave && q.grave.done > 6) { q.grave.free(); slot = i; break } }
      if (slot >= 0 && u && c.flat(x, y, z) && !s.P.some(q => q && hypot(q.x - x, q.z - z) < 4.9)) { s.slot = slot; this.q = s.open(x, z); this.q.grave = this; this.s = s; const Q = this.q; this.ns = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const dx = (i - N / 2) * CS, dz = (j - N / 2) * CS, a = Math.atan2(dx, dz) + this.seed, r = hypot(dx, dz); this.ns[j * N + i] = .55 + .45 * Math.abs(sin(a * 2.5 + sin(r * 9 + this.seed) * .5)) } }
      else { this.m = new THREE.Mesh(heapGeo(), c.mat); this.m.receiveShadow = true; this.m.position.set(x, y - .02, z); this.m.rotation.y = this.a0; this.m.scale.set(.5, .01, .5); c.scene.add(this.m) }
    } else { this.m = holeMesh(); this.m.position.set(x, y + .012, z); this.m.rotation.y = this.a0; this.m.scale.setScalar(.05); c.scene.add(this.m); this.sl = []; for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(slabG, slabM), a = i * 1.047 + R() * .4; b.position.set(x + sin(a) * .5, y - .06, z + cos(a) * .5); b.rotation.set(0, a, 0); b.scale.setScalar(.7 + R() * .6); b.castShadow = true; b.visible = false; b._a = a; b._r = .62 + R() * .34; b._t = .3 + R() * .5; c.scene.add(b); this.sl.push(b) } }
  }
  /** push the grains: up by d around the middle (r metres), more along the furrows */
  _push(d, r, r0 = 0) { const { q, ns } = this, H = q.H, B = q.B, k = N / 2, w = Math.ceil((r + .05) / CS); for (let j = max(1, k - w | 0); j < min(N - 1, k + w); j++)for (let i = max(1, k - w | 0); i < min(N - 1, k + w); i++) { const e = hypot((i - k) * CS, (j - k) * CS); if (e > r || e < r0) continue; const o = j * N + i, g = cos(e / r * PI / 2); H[o] = min(B[o] + (r > .8 ? .24 : .20), H[o] + d * g * g * ns[o]) } q.hot = 2.5 }
  _dig(d, r, ox = 0, oz = 0, deep = .42) { const q = this.q, H = q.H, B = q.B, k = N / 2, w = Math.ceil((r + hypot(ox, oz)) / CS); for (let j = k - w | 0; j < k + w; j++)for (let i = k - w | 0; i < k + w; i++) { const e = hypot((i - k) * CS - ox, (j - k) * CS - oz); if (e > r) continue; const o = j * N + i; H[o] = max(B[o] - deep, H[o] - d * (1 - e / r * .6)) } q.hot = 2.5 }
  /** what he pushed aside runs back under his feet */
  _fill(dt) { const q = this.q, H = q.H, B = q.B, k = N / 2, w = Math.ceil(.62 / CS), a = 1 - exp(-5 * dt); for (let j = k - w | 0; j < k + w; j++)for (let i = k - w | 0; i < k + w; i++) { const e = hypot((i - k) * CS, (j - k) * CS); if (e > .62) continue; const o = j * N + i, t = B[o] - .05 + .05 * sm(.3, .62, e); if (H[o] < t) H[o] += (t - H[o]) * a; else if (e < .42) H[o] += (B[o] + .02 - H[o]) * a } q.hot = 2.5 }
  _throw(n, v, up, a = null) { const { x, y, z } = this, s = this.s || this.c.sand(); if (this.q && n > 12) { this.q.load += n * .006; const A = a ?? R() * 6.28; s.toss(this.q, { x: x + sin(A) * .16, y: y + .12, z: z + cos(A) * .16 }, sin(A) * v, up, cos(A) * v) } s.spray(x, y + .05, z, n, v, 0, up * .7, 0) }
  _snd(n, vol, rate) { this.c.au.play(n, { vol: vol * .9, rate, dist: this.c.dist(this) }) }
  /** t: his clip time; fires each moment once */
  tick(t, dt) {
    const at = (i, T) => this.ev === i && t >= T && (this.ev++, true), sand = this.kind === 'sand', { x, y, z } = this;
    if (at(0, .02)) this._snd(sand ? 'dig' : 'hitWood', .45, .6); if (at(1, .30)) { this._snd(sand ? 'dig' : 'hitWood', .4, .8); if (!sand) this.c.fx.dust(_v.set(x, y + .1, z), .5) }
    if (at(2, RISE.hand)) { this._snd('dig', .9, .85); if (sand) this._throw(70, 1.5, 2.4); else this.c.fx.splinters?.(_v.set(x, y + .1, z), _u.set(0, 1, 0), 10); this.c.fx.dust(_v.set(x, y + .15, z), .6) }
    if (at(3, RISE.slam)) { this._snd('stepSand', .8, .7) } if (at(4, RISE.hand2)) { this._snd('dig', .8, 1); if (sand) this._throw(60, 1.4, 2.2) } if (at(5, RISE.hand2 + .13)) this._snd('stepSand', .8, .8);
    if (at(6, RISE.head)) { this._snd('dig', 1, .7); if (sand) { this._throw(110, 1.3, 1.9); this._throw(60, 1.1, 1.4) } this.c.fx.dust(_v.set(x, y + .3, z), 1); this.c.groan?.(this) }
    if (at(7, 1.5)) { if (sand) this._throw(70, 1.2, 1.1); this._snd('stepSand', .7, .6) } if (at(8, RISE.knee)) { this._snd('stepSand', .9, .7); if (sand) this._throw(46, 1.1, .9) } if (at(9, 2.36)) this._snd('stepSand', .6, .9); if (at(10, 2.45)) { this._snd('stepSand', .5, 1.4); this.shake = .4 }
    // sand runs off him: grains from the shoulders while he comes up, and when he shakes himself
    if (sand && t > 1.15 && t < 2.9 && (this.g = (this.g || 0) - dt) < 0) { this.g = this.shake > 0 ? .016 : .045; const hy = this.top(t), s = this.s || this.c.sand(), a = R() * 6.28; s.spray(x + sin(a) * .2, y + hy, z + cos(a) * .2, this.shake > 0 ? 5 : 3, this.shake > 0 ? 1.7 : .35, 0, .1, 0) } if (this.shake > 0) this.shake -= dt;
    if (this.q) { const m = this.mir ? -1 : 1, Y = this.yaw || 0, sx = (x, z) => x * cos(Y) + z * sin(Y), sz = (x, z) => -x * sin(Y) + z * cos(Y); if (t < RISE.hand) this._push(dt * .34 * sm(0, .15, t), .60); else if (t < 1.1) { this._push(dt * .20, .62, .22); if (t < .80) this._dig(dt * 1.5, .15, sx(-.18 * m, .10), sz(-.18 * m, .10), .1); else if (t > .9) this._dig(dt * 1.6, .16, sx(.19 * m, .12), sz(.19 * m, .12), .1) } else if (t < 1.8) { this._dig(dt * .85, .30); this._push(dt * .30, .98, .36) } else if (t < 2.5) this._fill(dt) }
    else if (sand) { const k = sm(0, .55, t) * .45 + sm(.9, 1.7, t) * .55; this.m.scale.set(.55 + .45 * k, .05 + 1.05 * k, .55 + .45 * k) }
    else { this.m.scale.setScalar(.05 + .22 * sm(.1, .5, t) + .78 * sm(.55, 1.3, t)); for (const b of this.sl) { const k = sat((t - b._t - .2) / .45); b.visible = k > 0; if (k > 0) { const r = .3 + b._r * k * .9; b.position.set(x + sin(b._a) * r, y + .03 + .55 * k * (1 - k) * 2, z + cos(b._a) * r); b.rotation.set(k * 5.2 * (b._t > .5 ? 1 : -1) * (1 - k * .05), b._a, k * .3) } } }
  }
  top(t) { return .1 + 1.45 * sm(1.1, 2.4, t) }
  /** afterwards: it stays a while, then the ground closes. true when nothing is left */
  rest(dt) { this.done = (this.done || 0) + dt; const t = this.done; if (this.gone) return true; if (t < 16) return false; if (this.q) { const q = this.q, k = 1 - exp(-dt * .55); if ((this.sk = (this.sk || 0) - dt) < 0) { this.sk = .05; for (let i = 0; i < q.H.length; i++)q.H[i] += (q.B[i] - q.H[i]) * (1 - exp(-.05 * .55)); this.s.skin(q) } if (t > 25) { this.free(); return true } return false } if (this.kind === 'sand') { this.m.scale.y = 1.1 * (1 - sm(16, 22, t)) + .001; if (t > 22) { this.free(); return true } return false } const k = 1 - sm(16, 19, t); this.m.scale.setScalar(k + .001); for (const b of this.sl) { b.scale.multiplyScalar(k > .02 ? 1 - dt * .6 : .01) } if (t > 19.5) { this.free(); return true } return false }
  free() { if (this.gone) return; this.gone = 1; if (this.q) { const i = this.s.P.indexOf(this.q), u = this.c.mat.userData.dig; if (i >= 0) { this.s.P[i] = null; if (u) u.value[i].w = 0 } this.q.m.removeFromParent(); this.q.geo.dispose(); this.q.grave = null; this.q = null } this.m?.removeFromParent(); if (this.sl) for (const b of this.sl) b.removeFromParent() }
}
const _v = new THREE.Vector3(), _u = new THREE.Vector3();
