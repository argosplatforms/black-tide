// Two people, one deadly move, on any floor: how the captain gets to his man, how both roots travel, and how it always ends.
// go: he walks up on his own feet (the ordinary gait). clip: the shared move of human_fin.js, the last steps melting into it. Space: that of group.parent, for both.
// Used by the game for the captain (finish.js), by the game for what others are seen doing online, and by the tests.
import { playFinisher, FINISHERS, roomOf } from './human_fin.js';
import { clamp, damp } from './util.js';
const { sin, cos, PI, hypot, abs, max, min } = Math, ang = (a, b) => Math.atan2(sin(b - a), cos(b - a));
const her = (u, m) => u >= 1 ? 0 : 1 + u * u * (2 * u - 3) + m * u * (u - 1) * (u - 1);
/** where the attacker's root has to be for this move when the man stands at p and the pair lies along `a`: how far apart */
export const apartOf = (D, v) => D.dist + roomOf(v);
/** o: at {x,z,a} the attacker's spot and the way the pair faces (left out: straight at him from where he stands) · floor(x,z,y) -> height or null · solid(x,y,z) · off a pistol for the left · gore · crouch · vv [x,z] the way the man was walking · quick: no walk up */
export function startPair(a, v, id, o = {}) {
  const D = typeof id === 'object' ? id : FINISHERS.find(q => q.id === id), pa = a.group.position, pv = v.group.position, di = apartOf(D, v);
  const flo = (x, z, y) => { const h = o.floor ? o.floor(x, z, y) : y; return h == null || !(abs(h - y) < .7) ? y : h };
  const ax = o.at ? o.at.a : Math.atan2(pv.x - pa.x, pv.z - pa.z), s = sin(ax), k = cos(ax);
  const S = { x: o.at ? o.at.x : pv.x - s * di, z: o.at ? o.at.z : pv.z - k * di }, yA = ax, yV = ax + (D.front ? PI : 0);
  const R = { id: D.id, def: D, t: 0, T: 0, phase: 'go', a: ax, A: { x: pa.x, y: pa.y, z: pa.z, yaw: a.group.rotation.y, speed: 0 }, V: { x: pv.x, y: pv.y, z: pv.z, yaw: v.group.rotation.y }, events: [], drops: null, released: false, killed: false, done: false, c: null };
  const { A, V } = R; let ya = pa.y, yv = pv.y, sp = 0, dirx = 0, dirz = 0, vx = o.vv?.[0] || 0, vz = o.vv?.[1] || 0, r0 = null; const vmax = o.crouch ? 3.1 : 4.7;
  // where his root starts in this move: some begin a step nearer
  const put = () => { pa.set(A.x, A.y, A.z); a.group.rotation.y = A.yaw; pv.set(V.x, V.y, V.z); v.group.rotation.y = V.yaw };
  // a man on the move is not nailed down: he comes to a stop, and the spot moves with him
  const drift = dt => { if (!vx && !vz) return 0; const q = Math.exp(-10 * dt), x = vx * (1 - q) / 10, z = vz * (1 - q) / 10; vx *= q; vz *= q; if (hypot(vx, vz) < .05) vx = vz = 0; V.x += x; V.z += z; S.x += x; S.z += z; if (r0) { r0.vx += x; r0.vz += z } return hypot(vx, vz) };
  const begin = () => {
    R.phase = 'clip'; const dx = A.x - S.x, dz = A.z - S.z, d = hypot(dx, dz), T = clamp(d / 2.7, .16, .34), al = d > .01 ? max(0, -(dirx * dx + dirz * dz) / d) * sp : 0;
    r0 = { x: dx, z: dz, T, m: -min(3, al * T / max(d, .02)), ya: ang(yA, A.yaw), yv: ang(yV, V.yaw), vx: V.x, vz: V.z }; r0.Ta = max(T, abs(r0.ya) / 9); r0.Tv = max(.2, abs(r0.yv) / 8);
    R.c = playFinisher(a, v, D.id, { off: o.off, gore: o.gore, floorAt: o.floorAt || ((x, z, y) => (o.floor ? o.floor(x, z, max(y ?? yv, yv) + .1) : yv) ?? yv), solid: o.solid, place, ground: (w, x, z) => { const b = w ? yv : ya; return flo(x, z, b) - b } }) };
  const real = { x: 0, y: 0, z: 0, yaw: 0, ax: 0, ay: 0, az: 0, ayaw: 0 };
  function place(c) {
    const t = c.t, dt = c.dt || 0, p = c.a, q = c.v, h = her(t / r0.T, r0.m);
    A.x = S.x + p.x * k + p.z * s + r0.x * h; A.z = S.z - p.x * s + p.z * k + r0.z * h; A.yaw = yA + p.yaw + r0.ya * her(t / r0.Ta, 0);
    ya = dt ? damp(ya, flo(A.x, A.z, ya), 16, dt) : ya; A.y = ya + p.y;
    if (!c.released) { const fx = r0.vx, fz = r0.vz; V.x = fx + q.x * k + q.z * s; V.z = fz - q.x * s + q.z * k; V.yaw = ax + q.yaw + r0.yv * her(t / r0.Tv, 0); yv = dt ? damp(yv, flo(V.x, V.z, yv), 16, dt) : yv; V.y = yv + q.y }
    real.x = V.x; real.y = V.y; real.z = V.z; real.yaw = V.yaw; real.ax = A.x; real.ay = A.y; real.az = A.z; real.ayaw = A.yaw; c.real = real; c.dy = yv - ya; put() }
  R.update = dt => {
    if (R.done) return R; R.events = []; if (!(dt > 1e-6)) return R; R.T += dt; const vs = drift(dt);
    if (R.phase === 'go') {
      const dx = S.x - A.x, dz = S.z - A.z, d = hypot(dx, dz);
      if (o.quick || d < max(.36, sp * .15) || R.T > .75) begin();
      else {
        sp = min(vmax, sp + 30 * dt, d / dt); dirx = dx / d; dirz = dz / d; A.x += dirx * sp * dt; A.z += dirz * sp * dt; A.speed = sp; const w = 11 * dt, q = ang(A.yaw, yA), u = ang(V.yaw, yV);
        A.yaw += clamp(q * (1 - Math.exp(-16 * dt)), -w, w); if (!D.stealth) V.yaw += clamp(u * (1 - Math.exp(-9 * dt)), -6 * dt, 6 * dt);
        ya = A.y = damp(A.y, flo(A.x, A.z, A.y), 18, dt); yv = V.y = damp(V.y, flo(V.x, V.z, V.y), 18, dt); put();
        a.update(dt, { speed: sp, grounded: true, pose: o.crouch ? 'crouch' : 'free', ready: true, lookYaw: clamp(q, -1, 1), lookPitch: 0 }); v.update(dt, { speed: vs, grounded: true, pose: 'free', ready: true, lookYaw: 0, lookPitch: 0 }); return R } }
    const c = R.c; c.update(dt); R.t = c.t; A.speed = 0; R.events = c.events; R.released = c.released; if (c.t >= D.kill) R.killed = true; if (c.drops?.length) R.drops = c.drops; if (c.done) R.done = true; return R };
  /** let go of it, at any moment. Before the kill the man is free again and stands; after it he falls or lies as he is */
  R.cancel = () => { if (R.done) return; R.done = true; if (R.c) R.c.cancel() };
  return R }
