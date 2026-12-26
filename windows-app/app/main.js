'use strict';
/* Black Tide for Windows. A window round the game that lives on the site:
   - every start asks the site for the newest game (at most a few seconds), keeps a copy on disk and plays that
   - site asleep, slow or no internet: plays the last copy at once and goes on fetching in the background
   The page keeps the site's own address, so saves and the shared world work the same way in every version. */
const { app, BrowserWindow, protocol, net, shell, Menu, powerSaveBlocker } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const SITE = (!app.isPackaged && process.env.BT_SITE) || 'https://black-tide-ay5b.onrender.com';
const HOST = new URL(SITE).host, SCHEME = new URL(SITE).protocol.slice(0, -1), WAIT = 1500;

// the real graphics card, not the one built into the processor
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
if (process.platform === 'win32') app.commandLine.appendSwitch('use-angle', 'd3d11');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setAppUserModelId('com.blacktide.game');
if (!app.requestSingleInstanceLock()) { app.quit(); return }

let win = null, page = null;          // page: {ver, html}
const file = () => path.join(app.getPath('userData'), 'game.html');
const verOf = s => /<meta name="bt-server"[^>]*data-v="([0-9a-f]+)"/.exec(s.slice(0, 4000))?.[1] || null;
const good = s => s.length > 1e6 && !!verOf(s) && /<\/html>\s*$/i.test(s);   // never a "waking up" or error page
const log = (...a) => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'log.txt'), new Date().toISOString() + ' ' + a.join(' ') + '\n') } catch {} };

/** the copy that came with this exe, dressed as the server dresses it, so it counts as the same version */
function packed() { const s = fs.readFileSync(path.join(__dirname, 'game.html'), 'utf8'), v = crypto.createHash('sha1').update(s).digest('hex').slice(0, 10); return { ver: v, html: s.replace(/<head[^>]*>/i, h => h + `<meta name="bt-server" content="/ws" data-v="${v}">`) } }
/** the newer of the copy from the site and the copy in the exe */
function onDisk() {
  try { const p = path.join(__dirname, 'game.html'), f = file(); const s = fs.readFileSync(f, 'utf8'); if (good(s) && fs.statSync(f).mtimeMs > builtAt()) return { ver: verOf(s), html: s } } catch {}
  return packed();
}
const builtAt = () => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8')).builtAt || 0 } catch { return 0 } };

/** asks the site. -> a new page, or null when ours is the newest. Throws when the site does not answer */
async function ask(have, ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await net.fetch(SITE + '/', { headers: { 'If-None-Match': `"${have}"` }, signal: c.signal, cache: 'no-store', bypassCustomProtocolHandlers: true });
    if (r.status === 304) return null;
    if (r.status !== 200) throw new Error('site says ' + r.status);
    const html = await r.text(); if (!good(html)) throw new Error('not the game page');
    if (verOf(html) === have) return null;
    const f = file(); fs.writeFileSync(f + '.new', html); fs.renameSync(f + '.new', f); return { ver: verOf(html), html };
  } finally { clearTimeout(t) }
}
const TELL = `(()=>{if(document.getElementById('btUp'))return;const d=document.createElement('div');d.id='btUp';d.textContent='A new version is ready. Press F5 to load it.';d.style.cssText='position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:99999;padding:10px 18px;background:#14110dee;color:#f2e6c8;border:1px solid #b8935a;border-radius:4px;font:16px Georgia,serif;pointer-events:none';document.body.appendChild(d);setTimeout(()=>d.remove(),15000)})()`;

function open() {
  win = new BrowserWindow({ width: 1600, height: 900, show: false, backgroundColor: '#0b0d10', title: 'BLACK TIDE', autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false, devTools: !app.isPackaged } });
  win.maximize(); win.show();
  const w = win.webContents;
  w.on('will-prevent-unload', e => e.preventDefault());
  w.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' } });
  w.on('will-navigate', (e, u) => { if (new URL(u).host !== HOST) e.preventDefault() });
  w.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F11' || (i.key === 'Enter' && i.alt)) { win.setFullScreen(!win.isFullScreen()); e.preventDefault() }
    else if (i.key === 'F5') { e.preventDefault(); w.loadURL(SITE + '/') }
  });
  // the page says once which chip draws it; keep that, so a slow game can be explained
  w.on('console-message', (e, _l, m) => { const t = String(e?.message ?? m ?? ''); if (t.startsWith('BLACK TIDE graphics:')) log(t) });
  w.on('render-process-gone', (_, d) => { log('page gone', d.reason); if (d.reason !== 'clean-exit') w.loadURL(SITE + '/') });
  // saves go to the disk every few seconds and when the window closes, not whenever Chromium feels like it
  const flush = () => { try { w.session.flushStorageData() } catch {} }, beat = setInterval(flush, 5000);
  win.on('close', flush); win.on('closed', () => { clearInterval(beat); win = null });
  w.loadURL(SITE + '/');
}
app.on('child-process-gone', (_, d) => { if (d.type === 'GPU') log('graphics process gone', d.reason) });
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } });
app.on('window-all-closed', () => app.quit());
app.whenReady().then(async () => {
  Menu.setApplicationMenu(null); powerSaveBlocker.start('prevent-display-sleep');
  { const g = app.getGPUFeatureStatus(); log('graphics features: webgl2', g.webgl2, 'compositing', g.gpu_compositing, 'raster', g.rasterization) }
  page = onDisk(); let next = null;
  let asked = Date.now();
  protocol.handle(SCHEME, async req => {
    const u = new URL(req.url);
    if (u.host !== HOST || (u.pathname !== '/' && u.pathname !== '/index.html')) return net.fetch(req, { bypassCustomProtocolHandlers: true });
    // a reload (F5) asks the site again, so it brings a version that came out while he was playing
    if (!next && Date.now() - asked > 5000) { asked = Date.now(); try { next = await ask(page.ver, 6000) } catch (e) { log('reload:', e.message) } }
    if (next) { page = next; next = null }
    return new Response(page.html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  });
  const had = page.ver, first = ask(had, 120000).then(p => { if (p) next = p; log(p ? 'updated ' + had + ' -> ' + p.ver : 'newest already ' + had); return true }, e => { log('site not reached:', e.message, 'playing', had); return true });
  const early = await Promise.race([first, new Promise(r => setTimeout(r, WAIT, false))]);
  open();
  if (!early) first.then(() => { if (next && win) win.webContents.executeJavaScript(TELL).catch(() => {}) });
});
