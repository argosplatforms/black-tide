/* Black Tide server: one small process that hands out the game file at / and relays multiplayer at /ws, on the same port.
 *   node server.js            then open http://localhost:8080
 * Settings (environment variables, all optional):
 *   PORT (8080)   GAME_FILE (path of the .html)   MAX_PLAYERS (8 per room)   MAX_ROOMS (30)
 * Nothing is written to disk. No accounts. IP addresses are only counted in memory while connected.
 *
 * How it thinks: a room is a table of small rows of whole numbers ("p3" = player 3, "s3" = his ship, "n0" = NPC ship, "f12" = foot enemy).
 * Owners send whole rows; every client gets only the numbers that changed since the last thing HE was sent, near things often, far things
 * rarely. A slow client is simply skipped for a tick and catches up with one frame. Late joiners get everything because nothing was sent yet. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { WebSocketServer } = require('ws');

const num = (k, d) => { const n = Number(process.env[k]); return Number.isFinite(n) && n > 0 ? n : d };
const PORT = num('PORT', 8080), MAX_PLAYERS = Math.min(16, num('MAX_PLAYERS', 8)), MAX_ROOMS = num('MAX_ROOMS', 30), MAX_PER_IP = num('MAX_PER_IP', 24);
const PROTO = 2, TICK = 50, GRACE = num('GRACE_MS', 15000), KEEP_ROOM = num('KEEP_ROOM_MS', 10 * 60000), BEAT = num('BEAT_MS', 10000), HOST_SILENT = 4000;
const MAX_MSG = 24 * 1024, MAX_BLOB = 6 * 1024, MAX_EVENT = 2 * 1024, MAX_ROW = 20, MAX_ENTS = 240, MAX_FACTS = 600;

/* ---------- the game file ---------- */
const FILE = [process.env.GAME_FILE, 'game.html', 'index.html', 'black-tide.html', '../black-tide.html'].filter(Boolean).map(f => path.resolve(__dirname, f)).find(f => fs.existsSync(f));
let page = null;
function loadPage() {
  if (!FILE) return null;
  const m = fs.statSync(FILE); if (page && page.m === m.mtimeMs && page.size === m.size) return page;
  let html = fs.readFileSync(FILE, 'utf8'); const ver = crypto.createHash('sha1').update(html).digest('hex').slice(0, 10);
  const tag = `<meta name="bt-server" content="/ws" data-v="${ver}">`;   // this tag is how the game knows it may connect
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, h => h + tag) : tag + html;
  const raw = Buffer.from(html);
  page = { m: m.mtimeMs, size: m.size, ver, raw, gz: zlib.gzipSync(raw, { level: 9 }), br: zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }) };
  console.log(`Game file ${FILE} (${(raw.length / 1e6).toFixed(1)} MB, ${(page.br.length / 1e6).toFixed(1)} MB on the wire), version ${ver}`);
  return page;
}
const text = (res, code, s, type = 'text/plain') => { res.writeHead(code, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(s) };
/* ---------- the Windows app: made by GitHub from this repo, kept under its Releases ---------- */
const APP_URL = process.env.APP_URL || 'https://github.com/argosplatforms/black-tide/releases/download/windows-app/BlackTide-Setup.exe';
let appOk = 0;
async function download(res) {
  if (Date.now() - appOk > 600000) try { const r = await fetch(APP_URL, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(6000) }); appOk = r.status < 400 ? Date.now() : 0 } catch (e) { appOk = 0 }
  if (!appOk) return text(res, 503, 'The Windows download is not up yet. Try again a little later. You can play in the browser meanwhile.');
  res.writeHead(302, { Location: APP_URL, 'Cache-Control': 'no-store' }); res.end();
}
const server = http.createServer((req, res) => {
  const p = req.url.split('?')[0];
  if (req.method !== 'GET' && req.method !== 'HEAD') return text(res, 405, 'GET only');
  if (p === '/health') { let n = 0; for (const r of rooms.values()) n += r.players.size; return text(res, 200, JSON.stringify({ ok: true, rooms: rooms.size, players: n, version: page && page.ver, up: Math.round(process.uptime()) }), 'application/json') }
  if (p === '/download') return download(res);
  if (p !== '/' && p !== '/index.html' && p !== '/play') return text(res, 404, 'Nothing here');
  let g; try { g = loadPage() } catch (e) { g = page }                    // the file is re-read when it changes, no restart needed
  if (!g) return text(res, 500, 'The game file is missing. Put it next to server.js and name it game.html');
  const tag = `"${g.ver}"`, h = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ETag: tag, Vary: 'Accept-Encoding', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
  if ((req.headers['if-none-match'] || '').includes(tag)) { res.writeHead(304, h); return res.end() }
  const ae = String(req.headers['accept-encoding'] || ''); let b = g.raw;
  if (/\bbr\b/.test(ae)) { b = g.br; h['Content-Encoding'] = 'br' } else if (/\bgzip\b/.test(ae)) { b = g.gz; h['Content-Encoding'] = 'gzip' }
  h['Content-Length'] = b.length; res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : b);
});

/* ---------- rooms ---------- */
const rooms = new Map(), ips = new Map();
/* metres per unit of the first two numbers of a row, and how far away each kind still matters */
const KIND = { p: { u: 4, near: 200, mid: 600, far: 1e9 }, s: { u: .05, near: 300, mid: 700, far: 1e9 }, n: { u: .05, near: 300, mid: 700, far: 1e9 }, f: { u: 4, near: 70, mid: 130, far: 170 } };
const GAP = [0, 180, 900, 2500];                                               // least ms between updates: near, mid, far
const goodRow = r => r.length > 2 && r.length <= MAX_ROW + 1 && r.every((x, i) => i === 0 || Number.isInteger(x) && x > -1e8 && x < 1e8);
const isObj = o => o !== null && typeof o === 'object';
const safeKey = k => typeof k === 'string' && k.length > 0 && k.length <= 48 && /^[\w:.\- ']+$/.test(k);

/* A player's lasting number is made from a secret only his browser knows, so nobody can pretend to be somebody else's friend or own his island */
const pubOf = (key, room) => { const mk = s => 'c' + crypto.createHash('sha1').update('blacktide:' + s).digest('hex').slice(0, 9); let p = mk(key), n = 1; const L = [...room.players.values()].map(q => q.pub); while (L.includes(p)) p = mk(key + '#' + n++); return p };
const CAP_MIN = num('CAP_MIN_MS', 15000), PLACE = /^(main|home:[a-z0-9]{2,12})$/;
class Room {
  constructor(code) { this.code = code; this.t0 = Date.now(); this.players = new Map(); this.rows = new Map(); this.blobs = new Map(); this.facts = new Map(); this.host = 0; this.next = 1; this.empty = 0 }
  now() { return Date.now() - this.t0 }
  live() { return [...this.players.values()].filter(p => p.ws) }
  all(m, but) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p !== but) p.raw(s) }
  pos(id) { const r = this.rows.get('p' + id); return r ? [r.v[0] * 4, r.v[1] * 4] : null }
  /** the host is whoever has been here longest, is connected and is looking at the game */
  pickHost() {
    const L = this.live(), c = this.players.get(this.host); if (c && c.ws && !c.hidden) return;
    const n = L.find(p => !p.hidden) || (c && c.ws ? c : L[0]); const id = n ? n.id : 0; if (id === this.host) return;
    const old = this.host; this.host = id; if (!n) return;
    n.hostAt = Date.now(); n.lastEnts = Date.now(); const mv = [];
    for (const [k, r] of this.rows) if (r.kind === 'n' || r.kind === 'f' && (r.own === old || !this.players.has(r.own))) { r.own = id; mv.push(k) }
    for (const k of mv) n.sent.delete(k); if (mv.length) this.flush(n, mv);  // the new host gets every one of them in full, however far away
    this.all(['H', id]); if (mv.length) this.all(['a', id, mv]);
  }
  drop(p) {
    if (this.players.get(p.id) !== p) return; this.players.delete(p.id);
    for (const k of ['p' + p.id, 's' + p.id]) this.rows.delete(k); for (const k of this.blobs.keys()) if (k.startsWith('p' + p.id + ':')) this.blobs.delete(k);
    this.all(['-', p.id]); this.pickHost();
    const mv = []; for (const [k, r] of this.rows) if (r.own === p.id && this.host) { r.own = this.host; mv.push(k) } if (mv.length) { const h = this.players.get(this.host); for (const k of mv) h.sent.delete(k); this.flush(h, mv); this.all(['a', this.host, mv]) }
    if (!this.players.size) { this.empty = Date.now(); this.host = 0; for (const [k, r] of this.rows) if (r.kind === 'f') { this.rows.delete(k); this.blobs.delete(k) } }
  }
  /** send p what changed for him. `force` = list of keys that ignore distance */
  flush(p, force) {
    if (!p.ws || p.ws.bufferedAmount > 65536) return;                      // slow line: skip, the next frame carries the sum
    const t = this.now(), me = this.pos(p.id), out = [], gone = [], sh = p.sent;
    for (const [k, last] of sh) if (!this.rows.has(k)) { sh.delete(k); if (!last.hid) gone.push(k) }
    for (const k of force || this.rows.keys()) {
      const r = this.rows.get(k); if (!r || !force && r.own === p.id) continue; const K = KIND[r.kind]; let L = sh.get(k);
      const o = r.kind === 'n' || force ? null : this.players.get(r.own);   // somebody on another map does not exist for him
      let d = 0; if (o && o.place !== p.place) d = r.kind === 'p' ? 5e8 : Infinity; else if (me && !force) d = Math.hypot(r.v[0] * K.u - me[0], r.v[1] * K.u - me[1]); else if (!me && !force && r.kind === 'f') continue;
      if (d > K.far * (L && !L.hid ? 1.12 : 1)) { if (L && !L.hid) { L.hid = 1; L.v = []; gone.push(k) } continue }
      if (L && L.n === r.n) continue;                                      // nothing new from the owner
      if (L && !L.hid && t - L.t < GAP[d < K.near ? 0 : d < K.mid ? 1 : d < 4e8 ? 2 : 3]) continue;
      if (!L || L.hid) sh.set(k, L = { v: [], t: 0, n: 0, idle: 0 });
      let mask = 0; const vals = []; for (let i = 0; i < r.v.length; i++) if (r.v[i] !== L.v[i]) { mask |= 1 << i; vals.push(r.v[i]) }
      L.n = r.n; const age = Math.max(0, t - r.t);
      if (!mask) { if (!L.idle) out.push([k, age, 0]); L.idle = r.t; continue }   // stopped: say so once, remember when, so motion restarts crisply
      const row = [k, age, mask, ...vals]; if (L.idle) row.push(Math.max(age, t - L.idle));
      L.idle = 0; L.t = t; L.v = r.v; out.push(row);
    }
    if (out.length || gone.length) p.raw(JSON.stringify(gone.length ? ['s', t, out, gone] : ['s', t, out]));
  }
}
function getRoom(code) { let r = rooms.get(code); if (!r) { if (rooms.size >= MAX_ROOMS) return null; rooms.set(code, r = new Room(code)) } return r }

/* ---------- one player ---------- */
class Bucket { constructor(rate, burst) { this.r = rate; this.b = this.n = burst; this.t = Date.now() } take(k = 1) { const t = Date.now(); this.n = Math.min(this.b, this.n + (t - this.t) / 1000 * this.r); this.t = t; if (this.n < k) return false; this.n -= k; return true } }
class Player {
  constructor(id, tok) { this.id = id; this.tok = tok; this.pub = ''; this.place = 'main'; this.chat = new Bucket(1, 6); this.ws = null; this.sent = new Map(); this.hidden = false; this.hostAt = 0; this.lastEnts = Date.now(); this.timer = null }
  raw(s) { const w = this.ws; if (!w || w.readyState !== 1) return; if (w.bufferedAmount > 1 << 20) return w.terminate(); this.tx = (this.tx || 0) + s.length; w.send(s) }
}
const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MSG, perMessageDeflate: false });
server.on('upgrade', (req, sock, head) => {
  sock.on('error', () => { });
  const no = (c, m) => { sock.write(`HTTP/1.1 ${c} ${m}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); sock.destroy() };
  if (req.url.split('?')[0] !== '/ws') return no(404, 'Not Found');
  const ip = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || sock.remoteAddress || '').split(',')[0].trim(), c = ips.get(ip) || 0;
  if (c >= MAX_PER_IP) return no(429, 'Too Many Requests');
  wss.handleUpgrade(req, sock, head, ws => { ips.set(ip, (ips.get(ip) || 0) + 1); ws.on('close', () => { const n = (ips.get(ip) || 1) - 1; n > 0 ? ips.set(ip, n) : ips.delete(ip) }); connect(ws) });
});
function connect(ws) {
  let me = null, room = null, bad = 0; ws.alive = 2; const msgs = new Bucket(70, 160), bytes = new Bucket(48 * 1024, 160 * 1024), evs = new Bucket(40, 90), facts = new Bucket(15, 60);
  const say = m => ws.readyState === 1 && ws.send(JSON.stringify(m)), refuse = (code, why) => { say(['!', code, why]); ws.close(4000, code) };
  const strike = () => { if (++bad > 40) ws.close(1008, 'bad messages') };
  const wait = setTimeout(() => { if (!me) ws.close(4001, 'no hello') }, 8000);
  ws.on('pong', () => ws.alive = 2); ws.on('error', () => { });
  ws.on('message', (data, bin) => {
    ws.alive = 2; if (bin) return strike(); if (!msgs.take() || !bytes.take(data.length)) return strike();
    let m; try { m = JSON.parse(data) } catch (e) { return strike() } if (!Array.isArray(m)) return strike();
    try { if (!me) { if (m[0] === 'j') join(m[1]); else strike() } else if (!handle(m)) strike() } catch (e) { strike() }
  });
  ws.on('close', () => {
    clearTimeout(wait); if (!me || me.ws !== ws) return; me.ws = null; const p = me, r = room;
    if (p.bye) return r.drop(p); p.timer = setTimeout(() => r.drop(p), GRACE); r.pickHost();   // a short drop keeps his place and his number
  });
  function join(o) {
    if (!isObj(o)) return strike(); if (o.v !== PROTO) return refuse('version', 'Reload the page to get the current version');
    const code = String(o.room || '').toUpperCase(); if (!/^[A-Z0-9]{2,12}$/.test(code)) return refuse('room', 'Room codes are 2 to 12 letters or digits');
    if (typeof o.tok !== 'string' || o.tok.length < 8 || o.tok.length > 64) return refuse('token', 'Bad token');
    const r = getRoom(code); if (!r) return refuse('busy', 'The server has too many rooms open');
    let p = [...r.players.values()].find(q => q.tok === o.tok);
    if (p) { clearTimeout(p.timer); const old = p.ws; p.ws = null; if (old) old.terminate() }
    else { if (r.players.size >= MAX_PLAYERS) return refuse('full', 'That room is full'); p = new Player(r.next++, o.tok); p.pub = pubOf(typeof o.key === 'string' && o.key.length >= 12 && o.key.length <= 64 ? o.key : o.tok, r); r.players.set(p.id, p); r.empty = 0; r.all(['+', p.id], p); r.blobs.set('p' + p.id + ':u', p.pub); r.all(['b', 'p' + p.id + ':u', p.pub], p) }
    clearTimeout(wait); me = p; room = r; p.ws = ws; p.sent.clear(); p.hidden = !!o.hid; p.bye = false; r.pickHost();
    if (PLACE.test(o.pl)) setPlace(o.pl); say(['w', { id: p.id, pub: p.pub, t: r.now(), epoch: r.t0, host: r.host, room: code, max: MAX_PLAYERS, ver: page && page.ver, stale: !!(o.ver && page && o.ver !== page.ver), peers: [...r.players.keys()].filter(i => i !== p.id), own: [...r.rows].filter(([, q]) => q.kind === 'f' || q.kind === 'n').map(([k, q]) => [k, q.own]), blobs: [...r.blobs], facts: [...r.facts].map(([k, f]) => [k, f.v, f.by]) }]);
    r.flush(p);
  }
  function setPlace(pl) { if (me.place === pl) return; me.place = pl; const k = 'p' + me.id + ':pl'; pl === 'main' ? room.blobs.delete(k) : room.blobs.set(k, pl); room.all(['b', k, pl === 'main' ? null : pl], me) }
  function handle(m) {
    const r = room, now = r.now();
    switch (m[0]) {
      case 'u': {                                                        // ['u', time, rows, gone]
        if (!Array.isArray(m[2])) return false; const t = Number.isFinite(m[1]) ? Math.min(now, Math.max(now - 400, Math.round(m[1]))) : now; let ok = true;
        for (const q of m[2]) {
          if (!Array.isArray(q) || typeof q[0] !== 'string' || !/^[psnf]\d{1,6}$/.test(q[0]) || !goodRow(q)) { ok = false; continue }
          const k = q[0], kind = k[0]; let c = r.rows.get(k);
          if (kind === 'p' || kind === 's') { if (k.slice(1) !== String(me.id)) { ok = false; continue } }
          else { if (c ? c.own !== me.id : kind === 'n' && r.host !== me.id) continue; if (!c && r.rows.size > MAX_ENTS) continue; me.lastEnts = Date.now() }
          if (!c) { r.rows.set(k, c = { kind, own: me.id, n: 0 }); if (kind === 'n' || kind === 'f') r.all(['a', me.id, [k]], me) }
          c.v = q.slice(1); c.t = t; c.n++;
        }
        if (Array.isArray(m[3])) for (const k of m[3]) { const c = r.rows.get(k); if (c && c.own === me.id && c.kind === 'f') { r.rows.delete(k); r.blobs.delete(k) } }
        return ok }
      case 'b': {                                                        // ['b', key, object]  rarely changing details
        const k = m[1]; if (typeof k !== 'string' || JSON.stringify(m[2] ?? null).length > MAX_BLOB) return false;
        if (/:(u|pl)$/.test(k)) return false;                               // these two only the server writes
        if (!(new RegExp(`^p${me.id}:[a-z]{1,3}$`).test(k))) { if (!/^[nf]\d{1,6}$/.test(k)) return false; const c = r.rows.get(k); if (c ? c.own !== me.id : k[0] === 'n' && r.host !== me.id) return true; if (!r.blobs.has(k) && r.blobs.size > MAX_ENTS + 64) return true }
        if (m[2] == null) r.blobs.delete(k); else r.blobs.set(k, m[2]); r.all(['b', k, m[2] ?? null], me); return true }
      case 'e': {                                                        // ['e', type, data, to, range]  to: 0 everyone, -1 the host, or a player number
        if (typeof m[1] !== 'string' || m[1].length > 12 || JSON.stringify(m[2] ?? null).length > MAX_EVENT) return false; if (!evs.take()) return true;
        if (m[1] === 'ch') { const d = m[2]; if (!Array.isArray(d) || !/^[gwc]$/.test(d[0]) || typeof d[1] !== 'string' || d[1].length > 200 || d.length > 2) return false; if (!me.chat.take()) return say(['e', 'ch', ['x', 'You are talking too fast'], me.id]), true }
        if (m[1] === 'ro' || m[1] === 'rn') {                                // dice are thrown here, so both sides can trust them
          const d = m[2], q = m[1] === 'rn' ? r.players.get(m[3] | 0) : 0, hi = Math.min(1000000, Math.max(2, (Array.isArray(d) ? d[1] : 0) | 0)); if (!Array.isArray(d) || typeof d[0] !== 'string' || d[0].length > 24 || m[1] === 'rn' && !q || m[1] === 'ro' && !me.chat.take()) return false;
          const o = JSON.stringify(['e', m[1], [d[0], hi, crypto.randomInt(hi)], me.id]); if (q) { me.raw(o); if (q !== me) q.raw(o) } else for (const x of r.players.values()) x.raw(o); return true }
        const s = JSON.stringify(['e', m[1], m[2] ?? null, me.id]), to = m[3] | 0;
        if (to) { const q = r.players.get(to === -1 ? r.host : to); if (q && q !== me && !(m[1] === 'hu' && q.place !== me.place)) q.raw(s); return true }
        const rg = Number(m[4]) || 0, a = rg && r.pos(me.id); for (const q of r.players.values()) { if (q === me || rg && q.place !== me.place) continue; const b = a && r.pos(q.id); if (b && Math.hypot(a[0] - b[0], a[1] - b[1]) > rg) continue; q.raw(s) } return true }
      case 'o': {                                                        // ['o', key, value, claim, seconds]  facts the room shares; a claim is first come, first served
        const k = m[1]; if (!safeKey(k) || JSON.stringify(m[2] ?? null).length > 400) return false; if (!facts.take()) return say(['o', k, null, 0, 1]), true;
        const f = r.facts.get(k), v = m[2], no = () => (say(['o', k, f ? f.v : null, f ? f.by : 0]), true); let t0 = Date.now();
        if (k.startsWith('cap:') || k.startsWith('try:')) {                  // islands: in your own name only, and taking one from somebody needs time on the spot
          if (v != null && (!isObj(v) || v.o !== me.pub)) return no(); if (v == null && f && f.v.o !== me.pub) return no();
          if (k[0] === 't') { if (f && f.v.o === me.pub) t0 = f.t0; else if (f && v != null) return no() }
          else if (v != null && f && f.v.o !== me.pub && !m[3]) { const q = r.facts.get('try:' + k.slice(4)); if (!q || q.v.o !== me.pub || Date.now() - q.t0 < CAP_MIN) return no() } }
        if (k.startsWith('pty:') && v != null && !(isObj(v) && Array.isArray(v.m) && v.m.length <= MAX_PLAYERS && (f ? f.v.m : v.m).concat(v.m).some(q => Array.isArray(q) && q[0] === me.pub))) return no();
        if (m[3] && f) { say(['o', k, f.v, f.by]); return true }
        if (m[2] == null) r.facts.delete(k); else { if (!f && r.facts.size >= MAX_FACTS) return true; const s = Number(m[4]); r.facts.set(k, { v: m[2], by: me.id, t0, end: s > 0 ? Date.now() + Math.min(s, 86400) * 1000 : 0 }) }
        r.all(['o', k, m[2] ?? null, me.id]); return true }
      case 'l': if (!PLACE.test(m[1])) return false; setPlace(m[1]); return true;   // which map he is on: 'main' or 'home:<player>'
      case 'p': say(['p', Number(m[1]) || 0, now]); return true;
      case 'h': me.hidden = !!m[1]; r.pickHost(); return true;            // a hidden tab stops running, so it must not be host
      case 'x': me.bye = true; ws.close(1000); return true;
    }
    return false;
  }
}
/* ---------- clockwork ---------- */
setInterval(() => { for (const r of rooms.values()) for (const p of r.players.values()) r.flush(p) }, TICK);
setInterval(() => {
  const t = Date.now();
  for (const [code, r] of rooms) {
    for (const [k, f] of r.facts) if (f.end && f.end < t) { r.facts.delete(k); r.all(['o', k, null, 0]) }
    const h = r.players.get(r.host); if (h && h.ws && r.live().length > 1 && r.rows.has('n0') && t - h.lastEnts > HOST_SILENT) { h.hidden = true; r.pickHost(); h.hidden = false }   // frozen host
    if (!r.players.size && t - r.empty > KEEP_ROOM) rooms.delete(code);
  }
}, 1000);
setInterval(() => { for (const ws of wss.clients) { if (--ws.alive <= 0) ws.terminate(); else ws.ping() } }, BEAT);
process.on('uncaughtException', e => console.error('Unexpected:', e));
const stop = () => { for (const ws of wss.clients) ws.close(1012, 'restarting'); server.close(); setTimeout(() => process.exit(0), 400) }; process.on('SIGTERM', stop); process.on('SIGINT', stop);
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Close the other copy, or start with another PORT.` : e); process.exit(1) });
try { loadPage() } catch (e) { console.error(e) } if (!FILE) console.warn('No game file found. Put it next to server.js and name it game.html');
server.listen(PORT, '0.0.0.0', () => console.log(`Black Tide is up: http://localhost:${PORT}`));
