// npm install && npm run build   ->  ../game.html (the website and the app) and black-tide.html (the same with the debug menu, for playing at home)
import { build } from 'esbuild';
import { readFileSync as rd, writeFileSync as wr } from 'node:fs';
const b64 = f => rd(f).toString('base64');
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', loader: { '.glb': 'binary' }, outfile: 'dist.js', logLevel: 'warning' });
const fonts = [['IM Fell English SC', 'im-fell-english-sc/files/im-fell-english-sc-latin-400-normal'], ['IM Fell English', 'im-fell-english/files/im-fell-english-latin-400-normal'], ['IM Fell English', 'im-fell-english/files/im-fell-english-latin-400-italic']]
  .map(([fam, p]) => `@font-face{font-family:'${fam}';font-style:${p.includes('italic') ? 'italic' : 'normal'};src:url(data:font/woff2;base64,${b64('node_modules/@fontsource/' + p + '.woff2')}) format('woff2')}\n`).join('');
const put = (s, k, v) => s.replace(k, () => v), pic = (f, t) => `data:${t};base64,` + b64('brand/' + f);
let h = rd('page.html', 'utf8');
h = put(h, '/*FONTS*/', fonts); h = put(h, '/*GAME*/', rd('dist.js', 'utf8').replaceAll('</script', '<\\/script'));
h = put(h, '/*CREST*/', pic('crest.svg', 'image/svg+xml')); h = put(h, '/*WORD*/', pic('word.webp', 'image/webp')); h = put(h, '/*ICON*/', pic('icon-32.png', 'image/png'));
wr('black-tide.html', h);
wr('../game.html', put(h, '<head>', '<head><meta name="bt-public" content="1">'));
console.log((h.length / 1024 | 0) + ' KB');
