/* Which chip draws the picture, in plain words. Said once in the console (the Windows app writes that line into its log) and shown in the settings. */
const HINT={software:'Your graphics card is not in use, so the game runs slowly. Turn on hardware acceleration in your browser and start again.',
  integrated:'This is the small chip inside your processor. If this computer has a graphics card, choose it: Windows Settings, System, Display, Graphics, then High performance for this game or browser.'};
/** 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 (0x2484) Direct3D11 vs_5_0 ps_5_0, D3D11)' -> 'NVIDIA GeForce RTX 3070' */
export function cardName(raw){let s=String(raw||'').trim();const m=/^ANGLE \((.*)\)$/.exec(s);if(m){const p=m[1].split(', ');s=p.length>2?p.slice(1,-1).join(', '):p[p.length-1]}
  return s.replace(/\s*\(0x[0-9a-f]+\)/ig,'').replace(/\s*(Direct3D\w*|OpenGL).*$/i,'').replace(/^ANGLE Metal Renderer:\s*/,'').replace(/\((R|TM)\)/ig,'').replace(/\/PCIe.*$/,'').replace(/\s+/g,' ').trim()||'Unknown'}
/** software | integrated | card | unknown */
export function cardKind(raw){const s=String(raw||'').replace(/\((R|TM)\)/ig,'').replace(/\s+/g,' ');if(!s)return'unknown';if(/swiftshader|llvmpipe|softpipe|basic render|software/i.test(s))return'software';
  if(/nvidia|geforce|quadro|\brtx\b|\bgtx\b/i.test(s))return'card';if(/intel/i.test(s))return/\barc\b.*\b[ab]\d{3}/i.test(s)?'card':'integrated';if(/radeon/i.test(s))return/\b(rx|pro|r9|r7|r5|hd|vii)\b/i.test(s)&&!/vega \d+ graphics|\d{3}m\b/i.test(s)?'card':/graphics/i.test(s)?'integrated':'card';return'unknown'}
let info=null;
export function gpuInfo(r){if(info)return info;let raw='';try{const g=r.getContext(),x=g.getExtension('WEBGL_debug_renderer_info');raw=String(g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER)||'')}catch(e){}const kind=cardKind(raw);info={raw,name:cardName(raw),kind,hint:HINT[kind]||''};console.log('BLACK TIDE graphics: '+info.name+' ['+kind+'] '+raw);return info}
