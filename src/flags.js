/* =========================================================================
   BANDERAS dibujadas (Windows no muestra los emojis de banderas: salen letras)
   ========================================================================= */
const TRACK_CC = { aus: 'AU', chn: 'CN', jpn: 'JP', bhr: 'BH', sau: 'SA', mia: 'US', can: 'CA', mon: 'MC', esp: 'ES', aut: 'AT', gbr: 'GB', bel: 'BE', hun: 'HU', ned: 'NL', ita: 'IT', mad: 'ES', aze: 'AZ', sgp: 'SG', usa: 'US', mex: 'MX', bra: 'BR', lvg: 'US', qat: 'QA', abu: 'AE', por: 'PT', arg: 'AR' };
function drawFlag(g, cc, w, h) {
  const R = (c, x, y, ww, hh) => { g.fillStyle = c; g.fillRect(x, y, ww, hh); };
  const H3 = (a, b, c) => { R(a, 0, 0, w, h / 3); R(b, 0, h / 3, w, h / 3 + 1); R(c, 0, 2 * h / 3, w, h / 3 + 1); };
  const V3 = (a, b, c) => { R(a, 0, 0, w / 3 + 1, h); R(b, w / 3, 0, w / 3 + 1, h); R(c, 2 * w / 3, 0, w / 3 + 1, h); };
  const circ = (c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  const star = (c, x, y, r, n) => { g.fillStyle = c; g.beginPath(); for (let k = 0; k < (n || 5) * 2; k++) { const a = -Math.PI / 2 + k * Math.PI / (n || 5), rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  const union = (x, y, ww, hh) => { // Union Jack simplificada
    g.save(); g.beginPath(); g.rect(x, y, ww, hh); g.clip(); R('#012169', x, y, ww, hh);
    g.strokeStyle = '#fff'; g.lineWidth = hh * 0.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + ww, y + hh); g.moveTo(x + ww, y); g.lineTo(x, y + hh); g.stroke();
    g.strokeStyle = '#c8102e'; g.lineWidth = hh * 0.07; g.stroke();
    R('#fff', x, y + hh * 0.38, ww, hh * 0.24); R('#fff', x + ww * 0.42, y, ww * 0.16, hh); R('#c8102e', x, y + hh * 0.43, ww, hh * 0.14); R('#c8102e', x + ww * 0.45, y, ww * 0.1, hh); g.restore(); };
  switch (cc) {
    case 'IT': V3('#009246', '#ffffff', '#ce2b37'); break;
    case 'AR': H3('#74acdf', '#ffffff', '#74acdf'); circ('#f6b40e', w / 2, h / 2, h * 0.12); break;
    case 'ES': R('#aa151b', 0, 0, w, h); R('#f1bf00', 0, h / 4, w, h / 2); R('#aa151b', w * 0.22, h * 0.36, w * 0.1, h * 0.28); break;
    case 'AT': H3('#ed2939', '#ffffff', '#ed2939'); break;
    case 'HU': H3('#ce2939', '#ffffff', '#477050'); break;
    case 'NL': H3('#ae1c28', '#ffffff', '#21468b'); break;
    case 'BE': V3('#000000', '#fdda24', '#ef3340'); break;
    case 'MX': V3('#006847', '#ffffff', '#ce1126'); circ('#8c6b3b', w / 2, h / 2, h * 0.13); break;
    case 'MC': R('#ce1126', 0, 0, w, h / 2); R('#ffffff', 0, h / 2, w, h / 2); break;
    case 'JP': R('#ffffff', 0, 0, w, h); circ('#bc002d', w / 2, h / 2, h * 0.3); break;
    case 'PT': R('#da291c', 0, 0, w, h); R('#046a38', 0, 0, w * 0.4, h); circ('#ffe900', w * 0.4, h / 2, h * 0.2); circ('#da291c', w * 0.4, h / 2, h * 0.12); break;
    case 'GB': union(0, 0, w, h); break;
    case 'AU': R('#012169', 0, 0, w, h); union(0, 0, w / 2, h / 2); star('#fff', w * 0.25, h * 0.75, h * 0.13, 7); for (const [x, y] of [[0.75, 0.25], [0.65, 0.5], [0.85, 0.45], [0.75, 0.8]]) star('#fff', w * x, h * y, h * 0.07, 7); break;
    case 'US': for (let k = 0; k < 13; k++) R(k % 2 ? '#ffffff' : '#b22234', 0, k * h / 13, w, h / 13 + 1); R('#3c3b6e', 0, 0, w * 0.4, h * 7 / 13); for (let a = 0; a < 4; a++) for (let b = 0; b < 5; b++) circ('#fff', w * (0.04 + b * 0.08), h * (0.07 + a * 0.12), h * 0.025); break;
    case 'CA': R('#ffffff', 0, 0, w, h); R('#d80621', 0, 0, w / 4, h); R('#d80621', w * 3 / 4, 0, w / 4, h);
      g.fillStyle = '#d80621'; g.beginPath(); const cx = w / 2, cy = h / 2, s = h * 0.36; [[0, -1], [0.25, -0.55], [0.55, -0.7], [0.45, -0.2], [0.8, -0.1], [0.55, 0.15], [0.6, 0.35], [0.1, 0.3], [0.08, 0.75], [-0.08, 0.75], [-0.1, 0.3], [-0.6, 0.35], [-0.55, 0.15], [-0.8, -0.1], [-0.45, -0.2], [-0.55, -0.7], [-0.25, -0.55]].forEach(([x, y], k) => k ? g.lineTo(cx + x * s, cy + y * s) : g.moveTo(cx + x * s, cy + y * s)); g.closePath(); g.fill(); break;
    case 'BR': R('#009c3b', 0, 0, w, h); g.fillStyle = '#ffdf00'; g.beginPath(); g.moveTo(w / 2, h * 0.1); g.lineTo(w * 0.92, h / 2); g.lineTo(w / 2, h * 0.9); g.lineTo(w * 0.08, h / 2); g.closePath(); g.fill(); circ('#002776', w / 2, h / 2, h * 0.22); R('#fff', w * 0.38, h * 0.47, w * 0.24, h * 0.05); break;
    case 'CN': R('#de2910', 0, 0, w, h); star('#ffde00', w * 0.17, h * 0.27, h * 0.15); for (const [x, y] of [[0.33, 0.1], [0.4, 0.2], [0.4, 0.35], [0.33, 0.45]]) star('#ffde00', w * x, h * y, h * 0.05); break;
    case 'SA': R('#006c35', 0, 0, w, h); R('#ffffff', w * 0.25, h * 0.32, w * 0.5, h * 0.12); R('#ffffff', w * 0.3, h * 0.62, w * 0.42, h * 0.05); break;
    case 'BH': case 'QA': { const c = cc === 'BH' ? '#ce1126' : '#8a1538'; R(c, 0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 0); const n = cc === 'BH' ? 5 : 9; for (let k = 0; k <= n * 2; k++) g.lineTo(k % 2 ? w * 0.36 : w * 0.25, k * h / (n * 2)); g.lineTo(0, h); g.closePath(); g.fill(); break; }
    case 'AE': R('#00732f', 0, 0, w, h / 3); R('#ffffff', 0, h / 3, w, h / 3); R('#000000', 0, 2 * h / 3, w, h / 3 + 1); R('#ff0000', 0, 0, w * 0.25, h); break;
    case 'SG': R('#ef3340', 0, 0, w, h / 2); R('#ffffff', 0, h / 2, w, h / 2); circ('#fff', w * 0.18, h * 0.25, h * 0.15); circ('#ef3340', w * 0.22, h * 0.25, h * 0.14); for (let k = 0; k < 5; k++) star('#fff', w * (0.27 + 0.06 * Math.cos(k * 1.26)), h * (0.25 + 0.09 * Math.sin(k * 1.26)), h * 0.035); break;
    case 'AZ': H3('#0092bc', '#e4002b', '#00af66'); circ('#fff', w * 0.47, h / 2, h * 0.12); circ('#e4002b', w * 0.5, h / 2, h * 0.1); star('#fff', w * 0.58, h / 2, h * 0.06, 8); break;
    case 'FR': V3('#002395', '#ffffff', '#ed2939'); break;
    case 'DE': H3('#000000', '#dd0000', '#ffce00'); break;
    case 'FI': R('#ffffff', 0, 0, w, h); R('#002f6c', w * 0.28, 0, w * 0.18, h); R('#002f6c', 0, h * 0.38, w, h * 0.24); break;
    case 'NZ': R('#00247d', 0, 0, w, h); union(0, 0, w / 2, h / 2); for (const [x, y] of [[0.75, 0.25], [0.68, 0.48], [0.84, 0.42], [0.75, 0.78]]) { star('#fff', w * x, h * y, h * 0.075); star('#cc142b', w * x, h * y, h * 0.05); } break;
    case 'TH': R('#a51931', 0, 0, w, h); R('#f4f5f8', 0, h / 6, w, h * 4 / 6); R('#2d2a4a', 0, h / 3, w, h / 3); break;
    default: R('#888', 0, 0, w, h);
  }
}
const FLAG_URL = {};
function flagURL(trackId) {
  const cc = TRACK_CC[trackId] || trackId; if (FLAG_URL[cc]) return FLAG_URL[cc];
  const c = document.createElement('canvas'); c.width = 60; c.height = 40; drawFlag(c.getContext('2d'), cc, 60, 40);
  return FLAG_URL[cc] = c.toDataURL();
}
const flagHTML = trackId => `<img class="flag" src="${flagURL(trackId)}" alt="">`;
// textos guardados con emoji (partidas viejas) -> imagen
function flagsInText(s) { return String(s).replace(/\[\[flag:(\w+)\]\]/g, (m, id) => flagHTML(id)).replace(/([\u{1F1E6}-\u{1F1FF}]{2})/gu, m => { const t = TRACKS.find(x => x.flag === m); return t ? flagHTML(t.id) : ''; }); }

/* ---------- Banderas de carrera (FIA) ---------- */
const RACE_FLAG_NAME = { g: 'VERDE', y: 'AMARILLA', yy: 'DOBLE AMARILLA', r: 'ROJA', b: 'AZUL', w: 'BLANCA', k: 'NEGRA', bw: 'BLANCA Y NEGRA', mb: 'NEGRA Y NARANJA', oil: 'PISTA RESBALADIZA', chk: 'A CUADROS', vsc: 'VSC' };
function drawRaceFlag(g, f, w, h) {
  const R = (c, x, y, ww, hh) => { g.fillStyle = c; g.fillRect(x, y, ww, hh); };
  switch (f) {
    case 'g': R('#12a150', 0, 0, w, h); break;
    case 'y': case 'yy': R('#ffd400', 0, 0, w, h); break;
    case 'r': R('#e1251b', 0, 0, w, h); break;
    case 'b': R('#1e7fe0', 0, 0, w, h); break;
    case 'w': R('#f4f4f4', 0, 0, w, h); break;
    case 'k': R('#0b0b0b', 0, 0, w, h); break;
    case 'bw': R('#f4f4f4', 0, 0, w, h); g.fillStyle = '#0b0b0b'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(0, h); g.closePath(); g.fill(); break;
    case 'mb': R('#0b0b0b', 0, 0, w, h); g.fillStyle = '#ff7a00'; g.beginPath(); g.arc(w / 2, h / 2, h * 0.3, 0, 7); g.fill(); break;
    case 'oil': for (let k = 0; k < 6; k++) R(k % 2 ? '#e1251b' : '#ffd400', k * w / 6, 0, w / 6 + 1, h); break;
    case 'chk': { const n = 8, m = Math.round(n * h / w); for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) R((a + b) % 2 ? '#0b0b0b' : '#f4f4f4', a * w / n, b * h / m, w / n + 1, h / m + 1); break; }
    default: R('#888', 0, 0, w, h);
  }
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = Math.max(1, w / 60); g.strokeRect(0, 0, w, h);
}
const RFLAG_URL = {};
function raceFlagURL(f) { if (RFLAG_URL[f]) return RFLAG_URL[f]; const c = document.createElement('canvas'); c.width = 60; c.height = 40; drawRaceFlag(c.getContext('2d'), f, 60, 40); return RFLAG_URL[f] = c.toDataURL(); }
const raceFlagHTML = f => `<img class="flag rf" src="${raceFlagURL(f)}" alt="">`;

const NAT_CC = { ARG: 'AR', AUS: 'AU', BRA: 'BR', CAN: 'CA', ESP: 'ES', FIN: 'FI', FRA: 'FR', GBR: 'GB', GER: 'DE', ITA: 'IT', JPN: 'JP', MEX: 'MX', MON: 'MC', NED: 'NL', NZL: 'NZ', THA: 'TH', USA: 'US', CHN: 'CN', BEL: 'BE', AUT: 'AT', HUN: 'HU', POR: 'PT' };
const natFlagHTML = nat => NAT_CC[nat] ? flagHTML(NAT_CC[nat]) : '';
