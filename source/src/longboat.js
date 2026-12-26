// The boats a raider tows behind her: two of them, five men each. They follow in her wake, lie alongside while the men climb down, are rowed in, and run up on the sand.
import * as THREE from 'three';
import { Kit, rowboat } from './world_kit.js';
import { track } from './human_clips.js';
import { addTrack } from './human_act.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { PI, sin, cos, min, max, abs, hypot, atan2, exp } = Math, sat = x => x < 0 ? 0 : x > 1 ? 1 : x, sm = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, lerp = (a, b, k) => a + (b - a) * k, ang = (a, b) => { let d = (b - a) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d };
/* ---------------- at the oars, and sitting in the boat ---------------- */
const SEAT = -.495, FT = { lf: [.16, .44, .12, -.1, .1], rf: [-.16, .44, .12, -.1, -.1] }, O = [1, 0, 0, 0, -.2, 1], G = s => [s, 0, 0, 0, 1, 0];
const HR = (x, y, z, cu = .92) => ({ rh: [-x, y, z], rp: [-.45, -.95, -.45], rsp: 0, rc: cu, ro: [.25, -.95, .1, .95, .25, 0], lh: [x, y, z], lp: [.45, -.95, -.45], lsp: 0, lc: cu, lo: [-.25, -.95, .1, -.95, .25, 0] });
export const STROKE = 2.0;
addTrack('rowOar', { dur: STROKE, T: track([
  { t: 0, h: [0, SEAT, 0], hr: [.40, 0, 0], sp: [.34, 0, 0], hd: [-.36, 0, 0], ...FT, ...HR(.20, .74, .70) },
  { t: .10, h: [0, SEAT, .01], hr: [.42, 0, 0], sp: [.36, 0, 0], ...HR(.20, .86, .70), hit: 1 },
  { t: .55, h: [0, SEAT, -.02], hr: [-.02, 0, 0], sp: [.08, 0, 0], hd: [-.10, 0, 0], ...HR(.20, .90, .46), j: .2 },
  { t: .85, h: [0, SEAT, -.05], hr: [-.26, 0, 0], sp: [-.06, 0, 0], hd: [.08, 0, 0], ...HR(.19, .92, .16), j: .4 },
  { t: 1.0, hr: [-.24, 0, 0], sp: [.02, 0, 0], ...HR(.19, .78, .18), j: .1 },
  { t: 1.45, h: [0, SEAT, -.02], hr: [.12, 0, 0], sp: [.20, 0, 0], hd: [-.15, 0, 0], ...HR(.20, .74, .46), j: 0 },
  { t: 2.0, h: [0, SEAT, 0], hr: [.40, 0, 0], sp: [.34, 0, 0], hd: [-.36, 0, 0], ...HR(.20, .74, .70) }]) });
addTrack('boatSit', { dur: 4, T: track([
  { t: 0, h: [0, SEAT, 0], hr: [.16, 0, 0], sp: [.24, .08, 0], hd: [-.30, .10, 0], ...FT, rh: [-.23, .70, .40], rp: [-.9, -.2, -.5], rsp: 0, rc: .4, ro: [0, -.45, .9, 1, 0, 0], lh: [.24, .70, .40], lp: [.9, -.2, -.5], lsp: 0, lc: .4, lo: [0, -.45, .9, -1, 0, 0] },
  { t: 1.1, hr: [.18, .03, .03], sp: [.28, -.06, .03], hd: [-.34, -.25, .02] },
  { t: 2.3, hr: [.14, -.02, -.03], sp: [.22, .05, -.03], hd: [-.26, .30, 0] },
  { t: 3.2, hr: [.18, .0, .02], sp: [.27, .0, .02], hd: [-.32, .02, 0] },
  { t: 4, hr: [.16, 0, 0], sp: [.24, .08, 0], hd: [-.30, .10, 0] }]) });
/* ---------------- the boat ---------------- */
const Z = 1.25, SEATS = [[0, -.12, PI], [-.36, 1.16, 0], [.36, 1.16, 0], [-.36, -1.36, 0], [.36, -1.36, 0]], FL = .24;
let proto = null; function hull(M) { if (proto) return proto; const k = new Kit({ colliders: [] }); rowboat(k, 0, 0, 0, 0, { trim: 0x4a2f22, c: 0x9a7650, oars: false }); const g = k.b.build(M); g.scale.setScalar(Z); proto = g; g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } }); return g }
let oarG = null, oarM = null; function oar() { if (!oarG) { const a = new THREE.CylinderGeometry(.026, .032, 3.1, 6).rotateZ(PI / 2).translate(.82, 0, 0), b = new THREE.BoxGeometry(.72, .02, .16).translate(2.62, 0, 0), P = [], N = [], I = []; for (const g of [a, b]) { const n = P.length / 3; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (const i of g.index.array) I.push(i + n) } oarG = new THREE.BufferGeometry(); oarG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); oarG.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); oarG.setIndex(I); oarM = new THREE.MeshStandardMaterial({ color: 0xb99763, roughness: .85 }) } const m = new THREE.Mesh(oarG, oarM); m.castShadow = true; return m }
export class Longboat {
  /** c: the landing context. ship: {pos,h,v,ship} she belongs to; k: 0 1 */
  constructor(c, e, k) { this.c = c; this.e = e; this.k = k; this.ph = 'tow'; this.t = 0; this.st = k * .9; this.v = 0; this.g = hull(c.world.mats).clone(); this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.root.add(this.g); this.oars = [1, -1].map(s => { const p = new THREE.Group(); p.position.set(s * .98, .82, -.50); const o = oar(); if (s < 0) o.rotation.y = PI; p.add(o); this.root.add(p); return p }); c.scene.add(this.root); const h = e.h, d = -(e.ship.bounds.stern) + 6 + k * 7.6; this.x = e.pos.x - sin(h) * d; this.z = e.pos.z - cos(h) * d; this.h = h; this.y = 0; this.seats = SEATS.map(([x, z, yaw]) => ({ p: V(x, FL, z), yaw, f: null })); this.place(0) }
  world(p, o) { return this.root.localToWorld(o.copy(p)) }
  set(ph, o = {}) { this.ph = ph; this.t = 0; this.a = { x: this.x, z: this.z, h: this.h }; Object.assign(this, o); if (o.b) this.T = max(2.5, hypot(o.b.x - this.x, o.b.z - this.z) / 2.7 + 1.2); return this }
  get there() { return this.ph === 'slot' ? this.t > 5.2 : this.ph === 'row' || this.ph === 'back' ? this.t >= this.T : true }
  /** where she lies against the ship */
  slot(o) { const s = this.e.ship, b = s.bounds, z = (this.k ? -1 : 1) * min(5, b.len * .19) + (b.bow + b.stern) / 2; return s.group.localToWorld(o.set((this.sd || 1) * (this.c.halfWidth(z, s) + 1.42), 0, z)) }
  update(dt) {
    this.t += dt; const { e, c } = this, x0 = this.x, z0 = this.z; let h = this.h, stroke = false, kh = 3; if (this.ph === 'tow') { const s = sin(e.h), n = cos(e.h), q = this.lead || null, px = q ? q.x - sin(q.h) * 2.7 : e.pos.x + s * (e.ship.bounds.stern - .3), pz = q ? q.z - cos(q.h) * 2.7 : e.pos.z + n * (e.ship.bounds.stern - .3), dx = px - this.x, dz = pz - this.z, d = hypot(dx, dz) || 1, L = 4.6 + (q ? 0 : 1); if (d > L) { const k = (d - L) / d * min(1, dt * 4 + (d > L + 3 ? 1 : 0)); this.x += dx * k; this.z += dz * k } if (d > .5) h = atan2(dx, dz); kh = 1.4 }
    else if (this.ph === 'slot') { const q = this.slot(_a), k = sm(0, 5, this.t), b = e.ship.bounds; _b.set((this.sd || 1) * (b.beam / 2 + 5.5), 0, b.stern - 1); e.ship.group.localToWorld(_b); const u = 1 - k; this.x = u * u * this.a.x + 2 * u * k * _b.x + k * k * q.x; this.z = u * u * this.a.z + 2 * u * k * _b.z + k * k * q.z; h = k > .55 ? e.h : atan2(q.x - this.a.x, q.z - this.a.z); kh = 1.6 }
    else if (this.ph === 'row') { const k = sat(this.t / this.T), q = lerp(sm(0, 1, k), k, .72) + .006 * sin(this.st * PI) * (k < .95 ? 1 : 0); this.x = lerp(this.a.x, this.b.x, q); this.z = lerp(this.a.z, this.b.z, q); h = atan2(this.b.x - this.a.x, this.b.z - this.a.z); stroke = k < .93; kh = 1.8 }
    else if (this.ph === 'back') { const q = this.slot(_a), k = sat(this.t / this.T), u = lerp(sm(0, 1, k), k, .5); this.x = lerp(this.a.x, q.x, u); this.z = lerp(this.a.z, q.z, u); h = k > .86 ? e.h : atan2(q.x - this.a.x, q.z - this.a.z); stroke = k > .12 && k < .93; kh = 1.1 }
    this.h += ang(this.h, h) * (1 - exp(-kh * dt)); this.v = dt > 0 ? hypot(this.x - x0, this.z - z0) / dt : 0; const oars = this.seats[0].f || this.crew; if (stroke) this.st = (this.st + dt / STROKE) % 1; this.on = oars ? this.on === undefined ? 1 : min(1, this.on + dt) : max(0, (this.on ?? 0) - dt); this.rowing = stroke; this.place(dt)
  }
  place(dt) {
    const { c } = this, wy = c.wv ? c.wv(this.x, this.z) : 0, w2 = c.wv ? c.wv(this.x + sin(this.h) * 2, this.z + cos(this.h) * 2) : 0, g = c.world.heightAt(this.x + sin(this.h) * 1.6, this.z + cos(this.h) * 1.6), y = max(wy - .20, c.world.heightAt(this.x, this.z) - .02); this.y = dt ? lerp(this.y, y, 1 - exp(-4 * dt)) : y; const pt = clampA(-atan2(max(w2 - .2, g - .02) - this.y, 1.9)); this.pt = lerp(this.pt || 0, pt, dt ? 1 - exp(-3 * dt) : 1); this.rl = .035 * sin((this.t + this.k * 3) * 1.7) * (this.ph === 'beach' ? .2 : 1); this.root.position.set(this.x, this.y, this.z); this.root.rotation.set(this.pt, this.h, this.rl);
    const s = this.st * STROKE, on = this.on ?? 0, sw = s < .85 ? lerp(-.42, .24, sm(.05, .85, s)) : lerp(.24, -.42, sm(1.0, 2.0, s)), dip = s < .08 ? -.06 : s < .90 ? -.30 * sm(.04, .16, s) - .02 : lerp(-.30, .02, sm(.86, 1.02, s)); for (let i = 0; i < 2; i++) { const o = this.oars[i], k = i ? -1 : 1, r = this.rowing ? 1 : 0; o.userData.r = lerp(o.userData.r ?? 0, r, 1 - exp(-5 * (dt || .1))); const u = o.userData.r; o.rotation.set(0, k * lerp(1.42, sw, u), k * lerp(.03, dip, u)) } this.root.updateMatrixWorld(true)
  }
  /** the men in her sit where their places are */
  men(dt) { const c = this.c; for (let i = 0; i < 5; i++) { const s = this.seats[i], f = s.f; if (!f) continue; if (!c.foes.includes(f) || f.hp <= 0 || f.scr?.b !== this) { s.f = null; continue } this.world(s.p, f.pos); f.yaw = this.h + s.yaw; f.v = 0; f.gyT = -9; const g = f.h.group; g.position.copy(f.pos); g.rotation.set(0, f.yaw, 0); const n = i === 0 && this.rowing ? 'rowOar' : 'boatSit', D = n === 'rowOar' ? STROKE : 4; if (f.h.ac?.n !== n) f.h.act(n); f.scr.ph = ((f.scr.ph ?? i * 1.1) + dt) % 4; if (f.h.ac) f.h.ac.t = max(0, min(D - .05, (n === 'rowOar' ? this.st * STROKE : f.scr.ph)) - dt); f.stun = max(0, (f.stun || 0) - dt); f.h.update(dt, { speed: 0, grounded: true, pose: 'free', lookYaw: 0, lookPitch: 0 }) } }
  dispose() { this.root.removeFromParent(); for (const s of this.seats) s.f = null; this.gone = 1 }
}
const _a = V(), _b = V(), clampA = x => x < -.22 ? -.22 : x > .22 ? .22 : x;
