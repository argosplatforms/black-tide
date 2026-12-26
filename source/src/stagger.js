// A man beaten off his feet: heavy steel wears down his stand (poise in weapon_registry.js), and when that is gone he goes down on his knees for a few seconds and can be finished from the front.
// Bosses never kneel. The pose is a driven one (human_fin_kneel.js), so nothing else of the figure has to know about it. The others in a shared world are told with the message finishers use already;
// whoever has an older version does not know the word and passes over it.
import { evalT, kit, VN } from './human_clips.js';
import { FALL, RISE, HOLD } from './human_fin_kneel.js';
const { max, min, sin } = Math, REST = 5.5, SAY = 'kneel', NO = { speed: 0, grounded: true, pose: 'free', _fin: true, lookYaw: 0, lookPitch: 0 };
/** seconds he stays down before he starts to get up; who needs more to be brought there */
export const STAGGER = { hold: 2.7, weak: .45, back: 3, decay: .16, heavy: 1.6, tough: { brute: 1.5, officer: 1.25, burned: 1.2 } };
/** C: what finish.js was given */
export function makeStagger(C) {
  const { S } = C, out = {};
  const can = f => f.hp > 0 && !f.boss && !f.bm && !f.kn && !f.ctl && !f.dn && !f.air && !f.hop && !f.swim && !f.yield && !f.civ && !f.ally && !f.mate && !f.rival && !f.h.sta && !f.h.down && !(f.scr && f.scr.k == 'boat') && !!f.h.drive;
  /** a blow of weapon entry W has landed (he lives). heavy: a finisher of a chain or a held one. True when it brought him down */
  out.blow = (f, W, heavy) => { const p = W?.poise || 0; if (!p || !can(f) || f.knR > S.t) return false; const n = f.h.npc?.a?.id, q = STAGGER.tough[n] || 1; f.ps = max(0, (f.ps || 0) - max(0, S.t - (f.psT ?? S.t) - STAGGER.back) * STAGGER.decay) + p * (heavy ? STAGGER.heavy : 1) / q; f.psT = S.t;
    if (f.ps < .999 && !(p >= .3 && f.hp < f.max * STAGGER.weak)) return false; out.down(f, STAGGER.hold, true); return true };
  /** on his knees for sec. tell: the others see it too */
  out.down = (f, sec = STAGGER.hold, tell = false) => { if (!can(f)) return; f.ps = 0; f.wind = 0; f.v = 0; f.kx = f.kz = 0; f.sw1 = 0; f.kn = { t: 0, T: sec, v: new Float32Array(VN), up: -1, s: 0 }; f.stun = max(f.stun || 0, sec + 1.5); evalT(FALL, 0, f.kn.v); f.h.drive(f.kn.v, {}); f.h.drv.fn = Q => ground(f.h, Q);
    if (tell && C.Net.on && f.nk) C.Net.event('fn', [SAY, f.nk, Math.round(sec * 10)], { near: 160 }) };
  /** knees and toes on the floor, whatever the pose says */
  const ground = (h, Q) => { h._ground(Q, 0); const T = kit(); T.fk(Q, 0, T.NP); let m = 0; for (const s of ['L', 'R']) m = max(m, .058 - T.X[T.I[s].s].y); if (m > 0) Q.h.y += m };
  /** one frame of it. True while he is down there and nothing else of him has to be thought about */
  out.tick = (f, dt, hp) => { const k = f.kn; if (!k) return false; if (f.ctl === 'fin') return false; if (hp !== undefined) f.hp = max(.01, hp);
    if (f.hp <= 0 || f.ctl || f.air || f.hop || f.swim || f.yield || f.h.sta || !f.h.drv) { out.off(f); return false }
    out.pose(f, dt); f.kx = f.kz = 0; f.v = 0; f.wind = 0; f.stun = max(f.stun || 0, .25); if (!f.kn) { f.cd = max(f.cd || 0, .7); return false } return true };
  out.pose = (f, dt) => { const k = f.kn; k.t += dt; if (k.up < 0 && k.t > .84 + k.T && f.ctl !== 'fin') k.up = 0;
    if (k.up >= 0) { k.up += dt; evalT(RISE, min(k.up, .94), k.v); if (k.up > .94) { f.h.update(dt, NO); out.off(f); return } }
    else if (k.t < .84) { evalT(FALL, k.t, k.v); if (!k.s && k.t > .46) { k.s = 1; const w = C.worldOf(f); C.au.play('bodyFall', { vol: .32, rate: 1.3, dist: w.distanceTo(C.camera.position) }); C.fx.dust(w) } }
    else { evalT(HOLD, .5, k.v); /* he breathes, and would like to fall over */const a = k.t; k.v[6] += .05 * sin(a * 3.4); k.v[8] += .045 * sin(a * 1.3); k.v[9] += .06 * sin(a * 3.4 + .5); k.v[10] += .08 * sin(a * .9); k.v[2] += .012 * sin(a * 1.7) }
    f.h.update(dt, NO) };
  /** his own man again */
  out.off = f => { if (!f.kn) return; f.kn = null; f.knR = S.t + REST; if (f.h.drv && !f.h.sta) f.h.release() };
  /** a finisher takes him over: his figure is driven by that now */
  out.taken = f => { f.kn = null; f.knR = S.t + REST };
  /** from the wire: [word, his key, tenths of a second] */
  out.heard = (q, f) => { if (q[0] !== SAY) return false; if (f && f.h) out.down(f, max(.5, min(5, (+q[2] || 27) / 10))); return true };
  return out }
