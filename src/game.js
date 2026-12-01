/* =========================================================================
   JUEGO: ajustes, entrada, sesiones, HUD, resultados, modo carrera, bucle
   ========================================================================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const LS = {
  get(k, d) { try { const v = localStorage.getItem('f1gp_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('f1gp_' + k, JSON.stringify(v)); } catch (e) { } },
  del(k) { try { localStorage.removeItem('f1gp_' + k); } catch (e) { } },
};
const DEF_SETTINGS = { mirror: true, vscOn: true, touchSteer: 'slide', tiltSens: 0.5, music: 0.5, manual: false, steerSpeed: 0.5, deadzone: 0.1, steerCurve: 1.4, rumble: true, fx2: true, vol: 0.8, eng: 0.8, fx: 0.8, voice: true, quality: 'high', line: 'full', brakeAssist: true, units: 'kmh', cam: 'chase', comm: 'text', name: 'Juan Pérez', num: 7, radio: true };
const SET = Object.assign({}, DEF_SETTINGS, LS.get('settings', {}));
const saveSettings = () => { LS.set('settings', SET); applySettings(); };
function applySettings() {
  AUDIO.musicVol = SET.music; AUDIO.vol.master = SET.vol; AUDIO.vol.engine = SET.eng; AUDIO.vol.fx = SET.fx; AUDIO.voice = SET.voice; AUDIO.setVolumes();
  setQuality(SET.quality); onResize();
}
const fmtT = (t, plus) => { if (!fin(t) || t <= 0) return '—'; const m = Math.floor(t / 60), s = t - m * 60; return (plus ? '+' : '') + (m ? m + ':' + (s < 10 ? '0' : '') + s.toFixed(3) : s.toFixed(3)); };
const toast = (txt) => { const t = $('#toast'); t.textContent = txt; t.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = 0, 1800); };
const teamById = (id, list) => (list || TEAMS).find(t => t.id === id);
const shuffle = (a, r) => { r = r || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------------- ENTRADA (controles configurables) ---------------- */
// algunos navegadores (vistas previas integradas) bloquean el joystick y tiran error: nunca debe frenar el juego
function safePads() { try { return navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch (e) { return []; } }
const ACTIONS = [
  ['accel', 'Acelerar'], ['brake', 'Frenar / marcha atrás'], ['left', 'Girar a la izquierda'], ['right', 'Girar a la derecha'],
  ['drs', 'Abrir DRS'], ['ers', 'ERS Overtake'], ['up', 'Subir marcha (caja manual)'], ['down', 'Bajar marcha (caja manual)'],
  ['box', 'Pedir / cancelar box'], ['cam', 'Cambiar cámara'], ['look', 'Mirar atrás (mantener)'], ['reset', 'Volver a la pista'],
  ['compPrev', 'Box: neumático anterior'], ['compNext', 'Box: neumático siguiente'], ['engMode', 'Modo de motor (ahorro / normal / ataque)'], ['ersMode', 'Modo de ERS (recarga / normal / ataque / vuelta rápida)'], ['photo', 'Modo foto'], ['stratA', 'Radio: aceptar opción A'], ['stratB', 'Radio: elegir opción B'], ['replay', 'Repetición instantánea'], ['mirror', 'Espejo retrovisor sí / no'], ['radio', 'Radio del equipo sí / no'],
  ['tower', 'Tabla compacta / completa'], ['mute', 'Silenciar'], ['pause', 'Pausa'],
];
// secciones de la pantalla de controles (las acciones se muestran en este orden)
const ACTION_GROUP = {};
[['🏎 Manejo', ['accel', 'brake', 'left', 'right', 'up', 'down', 'drs', 'ers', 'reset']],
['🔧 Box y estrategia', ['box', 'compPrev', 'compNext', 'engMode', 'ersMode', 'stratA', 'stratB']],
['📷 Cámara y pantalla', ['cam', 'look', 'mirror', 'tower', 'photo', 'replay']],
['⏸ General', ['pause', 'mute']]].forEach(([g, ids]) => ids.forEach(id => ACTION_GROUP[id] = g));
{ const order = Object.keys(ACTION_GROUP); ACTIONS.sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99)); }
const DEF_KEYS = { accel: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], drs: ['Space', ''], ers: ['ShiftLeft', ''], up: ['KeyE', ''], down: ['KeyQ', ''], box: ['KeyP', ''], cam: ['KeyC', ''], look: ['KeyB', ''], reset: ['KeyR', ''], tower: ['Tab', ''], mute: ['KeyM', ''], pause: ['Escape', ''], compPrev: ['Comma', ''], compNext: ['Period', ''], mirror: ['KeyV', ''], radio: ['KeyT', ''], engMode: ['KeyF', ''], ersMode: ['KeyG', ''], photo: ['KeyH', ''], stratA: ['KeyY', ''], stratB: ['KeyN', ''], replay: ['KeyX', ''] };
const DEF_PAD = { accel: 'b7', brake: 'b6', left: 'a0-', right: 'a0+', drs: 'b0', ers: 'b1', up: 'b5', down: 'b4', box: 'b2', cam: 'b3', look: 'b10', reset: 'b8', tower: '', mute: '', pause: 'b9', compPrev: 'b14', compNext: 'b15', mirror: 'b16', radio: 'b13', engMode: 'b12', ersMode: 'b11', photo: '', stratA: '', stratB: '', replay: 'b17' };
function binds() { SET.keys = Object.assign({}, DEF_KEYS, SET.keys || {}); SET.pad = Object.assign({}, DEF_PAD, SET.pad || {}); if (!SET.padV16) { SET.padV16 = true; if (SET.pad.ersMode === 'a3-') SET.pad.ersMode = 'b11'; if (SET.pad.tower === 'b11' && SET.pad.ersMode === 'b11') SET.pad.tower = ''; } /* v1.6: el stick derecho queda para mirar */ if (!SET.padV19) { SET.padV19 = true; if (SET.pad.mirror === 'b12') { SET.pad.mirror = 'b16'; SET.pad.engMode = 'b12'; } if (SET.pad.mute === 'b16') SET.pad.mute = ''; } return SET; }
binds();
const keyAct = code => { for (const [a] of ACTIONS) if (SET.keys[a] && SET.keys[a].includes(code)) return a; return null; };
const KEYNAME = c => !c ? '—' : c.startsWith('Key') ? c.slice(3) : c.startsWith('Digit') ? c.slice(5) : c.startsWith('Numpad') ? 'Num ' + c.slice(6) :
  ({ Comma: ',', Period: '.', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espacio', ShiftLeft: 'Shift izq.', ShiftRight: 'Shift der.', ControlLeft: 'Ctrl izq.', ControlRight: 'Ctrl der.', AltLeft: 'Alt', AltRight: 'Alt der.', Escape: 'Esc', Enter: 'Enter', Tab: 'Tab', Backspace: '⌫', CapsLock: 'Bloq Mayús' }[c] || c);
/* Tipos de joystick: DualSense (PS5), DualShock 4 (PS4), Xbox, Switch Pro y genéricos */
function padType(id) {
  id = String(id || '').toLowerCase();
  if (/dualsense|054c.{0,24}(0ce6|0df2)/.test(id)) return 'ps5';
  if (/xbox|xinput|microsoft|045e/.test(id)) return 'xbox';
  if (/nintendo|pro controller|joy-con|057e/.test(id)) return 'nin';
  if (/dualshock|playstation|sony|054c|wireless controller/.test(id)) return 'ps4';
  return 'gen';
}
const PAD_LABEL = { ps5: 'DualSense (PS5)', ps4: 'DualShock 4 (PS4)', xbox: 'Control de Xbox', nin: 'Switch Pro Controller', gen: 'Joystick genérico' };
const GLYPH = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', '↑', '↓', '←', '→', 'Xbox'],
  ps5: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→', 'PS', 'Panel táctil'],
  ps4: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', '↑', '↓', '←', '→', 'PS', 'Panel táctil'],
  nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS', '↑', '↓', '←', '→', 'Home', 'Captura'],
  gen: ['1', '2', '3', '4', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', '↑', '↓', '←', '→', 'Guía'],
};
const GCOL = { xbox: ['#3fb950', '#f85149', '#3b82f6', '#eab308'], ps5: ['#7aa2ff', '#ff6b7a', '#ff8fd0', '#3fd6a0'], ps4: ['#7aa2ff', '#ff6b7a', '#ff8fd0', '#3fd6a0'], nin: [], gen: [] };
const curPadType = () => INPUT.padType || 'xbox';
function padGlyph(c, type) {
  if (!c) return '<span class="pg none">—</span>';
  type = type || curPadType();
  const std = !INPUT.padObj || INPUT.padObj.mapping === 'standard' || type !== 'gen';
  if (c[0] === 'b') {
    const i = +c.slice(1), G = GLYPH[type] || GLYPH.gen, t = std ? (G[i] || 'Botón ' + (i + 1)) : 'Botón ' + (i + 1);
    const col = i < 4 && GCOL[type][i], round = i < 4 || i === 10 || i === 11;
    const dpad = i >= 12 && i <= 15 ? ' dp' : '';
    return `<span class="pg${round ? ' rd' : ''}${dpad}"${col ? ` style="color:${col};border-color:${col}"` : ''}>${t}</span>`;
  }
  const ax = +c.slice(1, -1), dir = c.slice(-1), stick = ax < 2 ? (type === 'xbox' ? 'LS' : type === 'gen' ? 'Stick izq.' : type === 'nin' ? 'LS' : 'L') : (type === 'xbox' ? 'RS' : type === 'gen' ? 'Stick der.' : type === 'nin' ? 'RS' : 'R');
  const arrow = ax % 2 === 0 ? (dir === '+' ? '→' : '←') : (dir === '+' ? '↓' : '↑');
  return `<span class="pg rd">${stick} ${arrow}</span>`;
}
const PADNAME = c => padGlyph(c);
const PADTEXT = c => padGlyph(c).replace(/<[^>]+>/g, '');

const INPUT = { keys: {}, touch: {}, pad: null, capture: null, padPrev: {}, dev: 'kb', padType: null, padIdx: -1, nav: { t: 0, dir: null, prev: {} } };
function setDevice(dev, type) {
  const changed = dev !== INPUT.dev || (dev === 'pad' && type !== INPUT.padType);
  if (!changed) return;
  const announce = dev === 'pad' && type !== INPUT.padType;
  INPUT.dev = dev; if (dev === 'pad') INPUT.padType = type;
  const b = document.body; ['dev-kb', 'dev-pad', 'pad-ps5', 'pad-ps4', 'pad-xbox', 'pad-nin', 'pad-gen'].forEach(c => b.classList.remove(c));
  b.classList.add('dev-' + dev); if (dev === 'pad') b.classList.add('pad-' + type);
  if (announce) toast('🎮 ' + PAD_LABEL[type] + ' detectado · controles adaptados');
  refreshHints();
  if (APP.screen === 'controls') renderControls();
}
// texto del control asignado a una acción según el dispositivo en uso
function bindLabel(a) {
  if (INPUT.dev === 'pad') return padGlyph(SET.pad[a]);
  const k = (SET.keys[a] || []).find(Boolean); return k ? `<kbd>${KEYNAME(k)}</kbd>` : '<kbd>—</kbd>';
}
function refreshHints() {
  document.querySelectorAll('[data-act]').forEach(el => el.innerHTML = bindLabel(el.dataset.act));
  const pb = document.getElementById('pause-binds');
  const comb = INPUT.dev === 'pad' && SET.pad.left === 'a0-' && SET.pad.right === 'a0+';
  if (pb) pb.innerHTML = ACTIONS.map(([a, n]) => `<div><span>${a === 'left' && comb ? 'Girar' : n}</span>${a === 'left' && INPUT.dev === 'pad' && SET.pad.left === 'a0-' && SET.pad.right === 'a0+' ? padGlyph('a0-').replace('←', '← →') : bindLabel(a)}</div>`).filter((x, k) => !(INPUT.dev === 'pad' && ACTIONS[k][0] === 'right' && SET.pad.left === 'a0-' && SET.pad.right === 'a0+')).join('');
  const nv = document.getElementById('pad-nav');
  if (nv) nv.innerHTML = INPUT.dev === 'pad' ? `${padGlyph('b0')} Elegir &nbsp; ${padGlyph('b1')} Volver &nbsp; <span class="pg dp">✥</span> Moverse &nbsp; ${padGlyph('b9')} Pausa` : '';
}
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  const k = e.code;
  if (INPUT.capture) { e.preventDefault(); captureKey(k); return; }
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k) || keyAct(k)) e.preventDefault();
  if (INPUT.keys[k]) return;
  INPUT.keys[k] = true;
  if (INPUT.dev !== 'kb') setDevice('kb');
  onAction(keyAct(k));
  // saltear la presentación con cualquier tecla
  if (APP.intro && APP.race && APP.race.state === 'grid') APP.intro.t = APP.intro.dur;
});
addEventListener('keyup', e => { INPUT.keys[e.code] = false; });
addEventListener('blur', () => { INPUT.keys = {}; });
function onAction(a) {
  AUDIO.init();
  if (!a) return;
  if (APP.state === 'race') {
    const p = APP.race && APP.race.player;
    if (a === 'pause') togglePause();
    else if (a === 'cam') cycleCam();
    else if (a === 'box') toggleBox();
    else if (a === 'reset') resetPlayer();
    else if (a === 'mute') { AUDIO.on = !AUDIO.on; AUDIO.setVolumes(); toast(AUDIO.on ? '🔊 Sonido' : '🔇 Silencio'); }
    else if (a === 'tower') $('#tower').classList.toggle('compact');
    else if ((a === 'compPrev' || a === 'compNext') && APP.prompt) answerPrompt(a === 'compPrev' ? 'a' : 'b');
    else if (a === 'stratA' || a === 'stratB') answerPrompt(a === 'stratA' ? 'a' : 'b');
    else if (a === 'ersMode' && p) { p.ersMode = ((p.ersMode == null ? 1 : p.ersMode) + 1) % 4; toast('ERS: ' + ERS_NAMES[p.ersMode] + ' · ' + ERS_DESC[p.ersMode]); AUDIO.click(); }
    else if (a === 'photo') openPhoto();
    else if (a === 'engMode' && p) { p.engMode = ((p.engMode == null ? 1 : p.engMode) + 1) % 3; toast('Motor: ' + ['🟢 Ahorro', '🟡 Normal', '🔴 Ataque'][p.engMode]); AUDIO.click(); }
    else if (a === 'replay' && typeof openReplay === 'function') openReplay();
    else if (a === 'compPrev' || a === 'compNext') { const L = 'SMHIW', i = L.indexOf(APP.boxComp || 'M'); setBoxComp(L[(i + (a === 'compNext' ? 1 : 4)) % 5]); toast('Box: ' + COMPOUNDS[APP.boxComp].name); }
    else if (a === 'mirror') { SET.mirror = !SET.mirror; saveSettings(); toast(SET.mirror ? 'Espejo retrovisor activado' : 'Espejo retrovisor desactivado'); }
    else if (a === 'radio') { SET.radio = !SET.radio; saveSettings(); toast(SET.radio ? '📻 Radio del equipo activada' : '📻 Radio del equipo desactivada'); }
    else if ((a === 'up' || a === 'down') && p && p.manual) p.shiftReq = a === 'up' ? 1 : -1;
  } else if (APP.state === 'paused' && a === 'pause') togglePause();
  else if (APP.state === 'photo' && (a === 'pause' || a === 'photo')) closePhoto();
}
addEventListener('keydown', e => { if (APP.state === 'race' && /^Digit[1-5]$/.test(e.code) && !keyAct(e.code)) setBoxComp('SMHIW'[+e.code.slice(5) - 1]); });
const held = a => (SET.keys[a] || []).some(k => k && INPUT.keys[k]);
const ERS_NAMES = ['🔋 Recarga', '⚡ Normal', '🔥 Ataque', '🏁 Vuelta rápida'], ERS_DESC = ['no despliega y recarga en recta', 'despliegue equilibrado', 'más potencia, gasta el doble', 'todo en una vuelta (clasificación)'];
const PAD_HOLD = new Set(['accel', 'brake', 'left', 'right', 'drs', 'ers', 'look']);
// v1.6: stick derecho para mirar alrededor (vuelve solo al centro al soltarlo)
function freeLookTick(dt) {
  const p = INPUT.dev === 'pad' ? (INPUT.padObj || null) : null;
  let x = 0, y = 0;
  if (p && p.axes && p.axes.length >= 4 && SET.freeLook !== false) {
    const dz = Math.max(0.15, SET.deadzone || 0.1), f = v => Math.abs(v) < dz ? 0 : (v - Math.sign(v) * dz) / (1 - dz);
    x = f(p.axes[2] || 0); y = f(p.axes[3] || 0);
  }
  const k = Math.min(1, dt * (x || y ? 9 : 6));
  CAM.freeYaw = (CAM.freeYaw || 0) + (x * Math.PI * (CAM.mode === 'chase' || CAM.mode === 'far' ? 0.62 : 0.6) - (CAM.freeYaw || 0)) * k;
  CAM.freePitch = (CAM.freePitch || 0) + (-y * 0.45 - (CAM.freePitch || 0)) * k;
}
function padValue(p, code) {
  if (!code || !p) return 0;
  if (code[0] === 'b') { const b = p.buttons[+code.slice(1)]; return b ? (b.value || (b.pressed ? 1 : 0)) : 0; }
  const ax = p.axes[+code.slice(1, -1)] || 0, dz = SET.deadzone;
  const v = code.endsWith('+') ? ax : -ax;
  return v > dz ? (v - dz) / (1 - dz) : 0;
}
function readInput() {
  const T = INPUT.touch;
  const kSteer = (held('right') || T.right ? 1 : 0) - (held('left') || T.left ? 1 : 0);
  let thr = held('accel') || T.gas ? 1 : 0, brk = held('brake') || T.brake ? 1 : 0, steer = kSteer;
  if (SET.touchSteer !== 'buttons' && T.analog && !kSteer) steer = Math.sign(T.analog) * Math.pow(Math.abs(T.analog), 1.3);
  let drs = held('drs') || !!T.drs, ot = held('ers') || !!T.ers, look = held('look');
  const pads = safePads();
  const p0 = activePad(pads);
  for (const p of p0 ? [p0] : []) {
    INPUT.pad = p;
    const P = SET.pad;
    const st = padValue(p, P.right) - padValue(p, P.left);
    if (Math.abs(st) > 0.001) steer = Math.sign(st) * Math.pow(Math.abs(st), SET.steerCurve);
    const a = padValue(p, P.accel), b = padValue(p, P.brake);
    if (a > 0.03) thr = Math.max(thr, a); if (b > 0.03) brk = Math.max(brk, b);
    if (padValue(p, P.drs) > 0.5) drs = true; if (padValue(p, P.ers) > 0.5) ot = true; if (padValue(p, P.look) > 0.5) look = true;
    const prev = INPUT.padPrev;
    for (const [act] of ACTIONS) {
      if (PAD_HOLD.has(act) || !P[act]) continue;
      const on = padValue(p, P[act]) > 0.5; if (on && !prev[act]) onAction(act); prev[act] = on;
    }
    break;
  }
  CAM.lookBack = look && APP.state === 'race';
  return { thr, brk, steer, drs, ot };
}
// el joystick que se está usando (el último que tocó algo); si cambia el tipo, cambian los glifos
function padActive(p) { if (!p) return false; for (const b of p.buttons) if (b.pressed || b.value > 0.35) return true; for (const a of p.axes) if (Math.abs(a) > 0.45) return true; return false; }
function activePad(pads) {
  pads = pads || safePads();
  for (let i = 0; i < pads.length; i++) { const p = pads[i]; if (p && padActive(p) && (i !== INPUT.padIdx || INPUT.dev !== 'pad' || p.id !== INPUT.padId)) { INPUT.padIdx = i; INPUT.padObj = p; INPUT.padId = p.id; setDevice('pad', padType(p.id)); break; } }
  let p = pads[INPUT.padIdx]; if (!p) { p = pads.find(Boolean) || null; if (p) INPUT.padIdx = pads.indexOf(p); }
  INPUT.padObj = p; return p;
}
// navegación de menús con el joystick (cruceta / stick, ✕/A elige, ○/B vuelve)
function navTargets() {
  const scr = [...document.querySelectorAll('#screens .screen:not(.hidden)')], top = scr.find(s => s.classList.contains('overlay')) || scr[0];
  if (!top) return [];
  return [...top.querySelectorAll('button:not([disabled]), .card, .drv, input[type=range], select, summary, [data-go]')].filter(e => { if (e.offsetParent === null) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; });
}
function navMove(dir) {
  const els = navTargets(); if (!els.length) return;
  let cur = INPUT.nav.el; if (!cur || !els.includes(cur)) { navFocus(els.find(e => e.classList.contains('cta')) || els[0]); return; }
  const r0 = cur.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
  let best = null, bs = 1e9;
  for (const e of els) {
    if (e === cur) continue; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, dx = x - cx, dy = y - cy;
    const main = dir === 'r' ? dx : dir === 'l' ? -dx : dir === 'd' ? dy : -dy, side = dir === 'r' || dir === 'l' ? Math.abs(dy) : Math.abs(dx);
    if (main < 4) continue; const sc = main + side * 2.2; if (sc < bs) { bs = sc; best = e; }
  }
  if (best) { navFocus(best); AUDIO.click && AUDIO.click(); }
}
function navFocus(e) {
  if (INPUT.nav.el) INPUT.nav.el.classList.remove('pfocus');
  INPUT.nav.el = e; if (!e) return; e.classList.add('pfocus');
  try { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (x) { }
}
function navBack() {
  if (APP.state === 'podium') { endPodium(); return; }
  if (APP.screen === 'pause') { togglePause(); return; }
  const scr = document.querySelector('#screens .screen:not(.hidden)'); if (!scr) return;
  const b = scr.querySelector('.back'); if (b) b.click();
}
function pollPadMenu(dt) {
  if (INPUT.capture || APP.state === 'photo') return;
  const p = activePad(); if (!p) return;
  const N = INPUT.nav, prev = N.prev, bt = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
  const press = i => { const on = bt(i), was = prev[i]; prev[i] = on; return on && !was; };
  // presentación / podio: cualquier botón para saltear
  if (APP.intro && APP.race && APP.race.state === 'grid' && (press(0) || press(1) || press(9))) { APP.intro.t = APP.intro.dur; return; }
  const inMenu = APP.state !== 'race';
  if (!inMenu) { [0, 1, 12, 13, 14, 15].forEach(i => prev[i] = bt(i)); return; }
  if (APP.state === 'podium') { if (press(0) || press(1) || press(9)) endPodium(); return; }
  if (APP.state === 'replay') { if (press(0)) replayCmd('play'); if (press(1) || press(9)) replayCmd('exit'); if (press(14)) replayCmd('back'); if (press(15)) replayCmd('fwd'); if (press(3)) replayCmd('cam'); if (press(4)) replayCmd('prev'); if (press(5)) replayCmd('next'); return; }
  if (APP.state === 'paused' && press(9)) { togglePause(); return; }
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
  const dir = bt(12) || ay < -0.6 ? 'u' : bt(13) || ay > 0.6 ? 'd' : bt(14) || ax < -0.6 ? 'l' : bt(15) || ax > 0.6 ? 'r' : null;
  if (dir) {
    const el = N.el;
    if (el && el.tagName === 'INPUT' && el.type === 'range' && (dir === 'l' || dir === 'r')) {
      if (dir !== N.dir || N.t <= 0) { el.value = clamp(+el.value + (dir === 'r' ? 0.05 : -0.05), +el.min, +el.max); el.dispatchEvent(new Event('input')); N.t = N.dir === dir ? 0.08 : 0.3; }
    } else if (dir !== N.dir || N.t <= 0) { navMove(dir); N.t = N.dir === dir ? 0.13 : 0.38; }
    N.t -= dt; N.dir = dir;
  } else { N.dir = null; N.t = 0; }
  if (press(0)) { const e = N.el; if (e && navTargets().includes(e)) { e.click(); setTimeout(() => { if (!navTargets().includes(N.el)) navFocus(null); refreshHints(); }, 60); } else navMove('d'); }
  if (press(1)) { navFocus(null); navBack(); }
  if (press(4) || press(5)) { const seg = N.el && N.el.closest('.seg'); if (seg) { const bs = [...seg.querySelectorAll('button')], i = bs.indexOf(N.el), j = clamp(i + (bt(5) ? 1 : -1), 0, bs.length - 1); navFocus(bs[j]); bs[j].click(); } }
}
function rumble(strong, weak, ms) {
  if (!SET.rumble) return;
  const p = INPUT.padObj || INPUT.pad; try { if (p && p.vibrationActuator) p.vibrationActuator.playEffect('dual-rumble', { duration: ms || 120, strongMagnitude: strong, weakMagnitude: weak }); } catch (e) { }
}
// --- captura de teclas para reasignar ---
function captureKey(code) {
  const c = INPUT.capture; INPUT.capture = null;
  if (code !== 'Escape') {
    const val = code === 'Backspace' || code === 'Delete' ? '' : code;
    if (val) for (const [a] of ACTIONS) SET.keys[a] = (SET.keys[a] || []).map(k => k === val ? '' : k); // sin conflictos
    SET.keys[c.action][c.slot] = val;
    saveSettings();
  }
  renderControls();
}
function pollPadCapture() {
  const c = INPUT.capture; if (!c || c.slot !== 'pad') return;
  const pads = safePads();
  for (const p of pads) {
    if (!p) continue;
    let code = null;
    p.buttons.forEach((b, i) => { if (!code && (b.pressed || b.value > 0.6) && !(c.base && c.base['b' + i])) code = 'b' + i; });
    p.axes.forEach((v, i) => { if (!code && Math.abs(v) > 0.65 && Math.abs(c.baseAx[i] || 0) < 0.3) code = 'a' + i + (v > 0 ? '+' : '-'); });
    if (code) { INPUT.capture = null; for (const [a] of ACTIONS) if (SET.pad[a] === code) SET.pad[a] = ''; SET.pad[c.action] = code; saveSettings(); renderControls(); }
  }
}
function renderControls() {
  const el = $('#controls-body'); if (!el) return;
  const cap = INPUT.capture;
  let h = `<table class="keys binds"><tr><th>Acción</th><th>Tecla 1</th><th>Tecla 2</th><th>Joystick${INPUT.padType ? ' · ' + PAD_LABEL[INPUT.padType] : ''}</th></tr>`;
  let grp = '';
  for (const [a, name] of ACTIONS) {
    const g = ACTION_GROUP[a] || 'Otros';
    if (g !== grp) { grp = g; h += `<tr class="grp"><td colspan="4">${g}</td></tr>`; }
    const k = SET.keys[a] || ['', ''];
    const cell = (slot, txt) => `<button class="bind${cap && cap.action === a && cap.slot === slot ? ' wait' : ''}" data-a="${a}" data-s="${slot}">${cap && cap.action === a && cap.slot === slot ? (slot === 'pad' ? 'Tocá un botón…' : 'Presioná una tecla…') : txt}</button>`;
    h += `<tr><td>${name}</td><td>${cell(0, KEYNAME(k[0]))}</td><td>${cell(1, KEYNAME(k[1]))}</td><td>${cell('pad', PADNAME(SET.pad[a]))}</td></tr>`;
  }
  h += `</table><p class="mut" style="font-size:13px">Hacé clic en una casilla y presioná la tecla o el botón del joystick. <b>Esc</b> cancela, <b>Retroceso</b> borra. Si la tecla ya estaba usada, se quita de la otra acción.</p>`;
  el.innerHTML = h;
  const o = $('#controls-opts'); o.innerHTML = '';
  o.append(
    optGroup('Manejo',
      hint(segOpt('Caja de cambios', [[false, 'Automática'], [true, 'Manual']], SET.manual, v => { SET.manual = v; saveSettings(); if (APP.race && APP.race.player) APP.race.player.manual = v; }), 'Manual: cambiás vos con las teclas de subir y bajar marcha.'),
      hint(rangeOpt('Velocidad de giro (teclado)', SET.steerSpeed, v => { SET.steerSpeed = v; saveSettings(); }), 'Qué tan rápido gira el volante con las flechas.')),
    optFold('🎮 Ajustes del joystick', false,
      hint(rangeOpt('Zona muerta del stick', SET.deadzone, v => { SET.deadzone = clamp(v, 0, 0.5); saveSettings(); }), 'Subila si el auto gira solo sin tocar el stick.'),
      segOpt('Respuesta del stick', [[1, 'Lineal'], [1.4, 'Suave'], [2, 'Muy suave']], SET.steerCurve, v => { SET.steerCurve = v; saveSettings(); }),
      segOpt('Vibración', [[true, 'Sí'], [false, 'No']], SET.rumble, v => { SET.rumble = v; saveSettings(); })),
  );
  const pads = safePads().filter(Boolean);
  const ap = INPUT.padObj || pads[0];
  $('#pad-status').innerHTML = pads.length ? `🎮 <b>${PAD_LABEL[ap ? padType(ap.id) : 'gen']}</b> conectado <span class="mut">(${(ap ? ap.id : '').slice(0, 48)})</span> · los botones se muestran con los símbolos de tu control` : '🎮 No hay joystick detectado (conectalo y tocá un botón). Se aceptan DualSense, DualShock 4, Xbox, Switch Pro y genéricos.';
  el.querySelectorAll('.bind').forEach(b => b.onclick = () => {
    AUDIO.click();
    const slot = b.dataset.s === 'pad' ? 'pad' : +b.dataset.s;
    const pads2 = safePads().filter(Boolean);
    const base = {}, baseAx = {}; if (pads2[0]) { pads2[0].buttons.forEach((bb, i) => base['b' + i] = bb.pressed); pads2[0].axes.forEach((v, i) => baseAx[i] = v); }
    INPUT.capture = { action: b.dataset.a, slot, base, baseAx };
    renderControls();
  });
}

const IS_TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const IS_PHONE = IS_TOUCH && Math.min(screen.width, screen.height) < 820;
// pantalla completa: en Android y iPad usa la API del navegador; en el iPhone Safari no la permite para páginas,
// así que la única forma es abrirlo como app desde la pantalla de inicio (eso ya lo abre sin barras)
const IS_STANDALONE = (() => { try { return navigator.standalone === true || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; } })();
const IS_IOS = /iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1 && !document.documentElement.requestFullscreen);
const FS_API = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function goFullscreen(fromButton) {
  if (IS_STANDALONE) return;
  if (/iPhone|iPod/.test(navigator.userAgent)) { if (fromButton) showFullscreenHelp(); return; } // el iPhone no tiene pantalla completa para páginas
  try {
    const el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen;
    if (rq && !isFullscreen()) {
      const pr = rq.call(el);
      if (pr && pr.then) pr.then(() => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }).catch(() => { if (fromButton) showFullscreenHelp(); });
      return;
    }
    if (rq && isFullscreen() && fromButton) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  } catch (e) { }
  if (fromButton) showFullscreenHelp();
}
function showFullscreenHelp() {
  const m = $('#modal'); m.classList.remove('hidden');
  m.innerHTML = `<div class="panel"><h2>⛶ Pantalla completa</h2>
    <p>${IS_IOS ? 'El iPhone no deja que una página web se ponga en pantalla completa desde Safari.' : 'Este navegador no deja poner la página en pantalla completa.'} La forma de jugar sin las barras del navegador es abrirlo <b>como app</b>:</p>
    <ol style="line-height:1.6;padding-left:20px">
      <li>Tocá el botón <b>Compartir</b> ${IS_IOS ? '(el cuadrado con la flecha hacia arriba)' : 'o el menú ⋮ del navegador'}.</li>
      <li>Elegí <b>${IS_IOS ? 'Agregar a pantalla de inicio' : 'Agregar a la pantalla principal / Instalar app'}</b> y confirmá.</li>
      <li>Abrí el juego desde el ícono nuevo: se abre ocupando toda la pantalla.</li>
    </ol>
    <div class="actions"><button class="cta" id="fs-ok">Entendido</button></div></div>`;
  $('#fs-ok').onclick = () => { m.classList.add('hidden'); m.innerHTML = ''; AUDIO.click(); };
}
function updateFsButton() {
  const b = $('#fs-btn'); if (!b) return;
  b.classList.toggle('hidden', !IS_TOUCH || IS_STANDALONE);
  const out = FS_API && isFullscreen();
  b.innerHTML = `<span>⛶</span>${out ? 'Salir' : 'Pantalla'}`; b.title = out ? 'Salir de pantalla completa' : (FS_API && !IS_IOS ? 'Pantalla completa' : 'Pantalla completa (cómo jugar sin barras)');
}
document.addEventListener('fullscreenchange', updateFsButton); document.addEventListener('webkitfullscreenchange', updateFsButton);
function applyTouchMode() {
  const m = SET.touchSteer;
  $('#t-btns').classList.toggle('hidden', m !== 'buttons');
  $('#t-slide').classList.toggle('hidden', m !== 'slide');
  $('#t-tiltinfo').classList.toggle('hidden', m !== 'tilt');
}
function enableTilt() {
  // iOS pide permiso (tiene que ser dentro de un toque del usuario)
  try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().catch(() => { }); } catch (e) { }
}
addEventListener('deviceorientation', e => {
  if (SET.touchSteer !== 'tilt' || e.beta == null) return;
  const ang = (screen.orientation && screen.orientation.angle != null) ? screen.orientation.angle : (window.orientation || 0);
  // en horizontal, girar el celular como un volante cambia beta
  let v = (ang === 90 ? e.beta : ang === 270 || ang === -90 ? -e.beta : e.gamma);
  const k = 18 + (1 - SET.tiltSens) * 22;
  INPUT.touch.analog = clamp(v / k, -1, 1);
});
function setupTouch() {
  if (IS_TOUCH) { document.body.classList.add('touch'); $('#touch').classList.remove('hidden'); }
  if (IS_STANDALONE) document.body.classList.add('standalone');
  updateFsButton();
  $('#fs-btn').onclick = () => { AUDIO.click(); goFullscreen(true); };
  const bind = (id, key) => {
    const el = $(id);
    const on = e => { e.preventDefault(); INPUT.touch[key] = true; AUDIO.init(); el.classList.add('down'); }, off = e => { e.preventDefault(); INPUT.touch[key] = false; el.classList.remove('down'); };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
  };
  bind('#t-left', 'left'); bind('#t-right', 'right'); bind('#t-gas', 'gas'); bind('#t-brake', 'brake'); bind('#t-drs', 'drs'); bind('#t-ers', 'ers');
  const tap = (id, f) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); AUDIO.init(); f(); });
  tap('#t-pause', togglePause); tap('#t-cam', cycleCam); tap('#t-box', toggleBox);
  tap('#t-ersm', () => { onAction('ersMode'); const pl = APP.race && APP.race.player; if (pl) $('#t-ersm').textContent = '⚡' + 'RNAQ'[pl.ersMode]; });
  tap('#t-comp', () => { const order = 'SMHIW', i = order.indexOf(APP.boxComp || 'H'); setBoxComp(order[(i + 1) % 5]); });
  // volante deslizante: el dedo se mueve en horizontal desde donde tocó
  const sl = $('#t-slide'), knob = $('#t-knob'); let sid = null, x0 = 0;
  sl.addEventListener('pointerdown', e => { e.preventDefault(); sid = e.pointerId; x0 = e.clientX; try { sl.setPointerCapture(sid); } catch (err) { } knob.style.left = (e.clientX - sl.getBoundingClientRect().left) + 'px'; knob.style.top = (e.clientY - sl.getBoundingClientRect().top) + 'px'; knob.classList.add('on'); AUDIO.init(); });
  sl.addEventListener('pointermove', e => { if (e.pointerId !== sid) return; const range = Math.max(50, innerWidth * 0.09); INPUT.touch.analog = clamp((e.clientX - x0) / range, -1, 1); knob.style.transform = `translate(calc(-50% + ${INPUT.touch.analog * range}px),-50%)`; });
  const up = e => { if (e.pointerId !== sid) return; sid = null; INPUT.touch.analog = 0; knob.classList.remove('on'); knob.style.transform = 'translate(-50%,-50%)'; };
  sl.addEventListener('pointerup', up); sl.addEventListener('pointercancel', up);
  applyTouchMode(); applyTouchLayout();
  // en celular: calidad baja la primera vez, tabla compacta
  if (IS_PHONE && !SET.mobileInit) { SET.mobileInit = true; SET.quality = 'low'; SET.fx2 = false; saveSettings(); }
  if (IS_TOUCH) $('#tower').classList.add('compact');
  const checkRot = () => { $('#rotate').classList.toggle('on', IS_TOUCH && innerHeight > innerWidth * 1.05 && (APP.state === 'race' || APP.state === 'paused')); };
  addEventListener('resize', checkRot); setInterval(checkRot, 1000);
}
/* ---------------- APP / PANTALLAS ---------------- */
const APP = { state: 'menu', race: null, cfg: null, menuRace: null, t0: performance.now(), paused: false, screenStack: [] };
function show(id) {
  if (INPUT.nav && INPUT.nav.el) navFocus(null);
  $$('#screens .screen').forEach(s => s.classList.add('hidden'));
  if (id) $('#s-' + id).classList.remove('hidden');
  APP.screen = id;
}
function goMenu() {
  try { cleanupPodium(); } catch (e) { }
  APP.state = 'menu'; APP.race = null; $('#hud').classList.add('hidden');
  try { speechSynthesis && speechSynthesis.cancel && speechSynthesis.cancel(); } catch (e) { }
  if (APP.worldIsMenu && APP.menuRace) { show('menu'); return; } // viniendo de un submenú: nada que recargar
  show(null); withLoader('Volviendo al menú', [['Preparando el escenario…', () => setupMenuScene()]]).then(() => show('menu'));
}
$$('[data-go]').forEach(b => b.addEventListener('click', () => {
  AUDIO.init(); AUDIO.click();
  const g = b.dataset.go; APP.subBack = null;
  if (g === 'quick') openSetup('race', 'track');
  else if (g === 'tt') openSetup('tt');
  else if (g === 'career') openCareer();
  else if (g === 'settings') { APP.settingsBack = 'menu'; renderSettings(); show('settings'); }
  else if (g === 'controls') { renderControls(); show('controls'); }
  else if (g === 'replays') { show('replays'); renderReplays(); }
  else if (g === 'album') { show('album'); renderAlbum(); }
  else if (g === 'challenges') { show('challenges'); renderChallenges(); }
  else if (g === 'garage') { show('garage'); renderLiveryEditor(); }
  else if (g === 'scenarios') { show('scen'); renderScenarios(); }
  else if (g === 'training') openSetup('train');
  else if (g === 'online') { show('online'); renderOnline(); }
  else if (g === 'director') openSetup('director');
  else if (g === 'lic') { show('lic'); renderLicenses(); }
  else if (g === 'ach') { show('ach'); renderAch(); }
}));
$$('.back').forEach(b => b.addEventListener('click', () => {
  AUDIO.click();
  if (b.dataset.to === 'menu') return goMenu();
  if (APP.screen === 'online' && NET.role) { if (NET.role === 'host' && NET.players.length > 1 && !confirm('Si salís se cierra la sala para todos. ¿Salir?')) return; netLeave(); }
  if (APP.subBack && APP.screen === APP.subBack.from) { const to = APP.subBack.to; APP.subBack = null; if (to === 'settings') renderSettings(); return show(to); } // abierto desde Ajustes: volver a Ajustes
  if (APP.screen === 'settings' && APP.settingsBack === 'pause') return show('pause');
  if (APP.screen === 'career' && CAREER.step && CAREER.step !== 'start') { CAREER.step = 'start'; return renderCareerStart(); }
  goMenu();
}));

/* ---------------- OPCIONES (UI genérica) ---------------- */
const QDESC = { low: '60% resolución, sin sombras ni reflejos, poca vegetación', mid: 'resolución nativa, sombras 1K, reflejos', high: 'sombras 2K, árboles con sombra, todo el público', ultra: 'supersampling, sombras 4K, +60% vegetación, +50% público, más partículas' };
function scMode() { if (!SET.scMode) SET.scMode = SET.vscOn === false ? 'off' : 'sc'; return SET.scMode; }
function scModeOpt() {
  const el = segOpt('Neutralización (accidentes)', [['sc', '🚓 Safety Car físico'], ['vsc', '👻 VSC (auto fantasma)'], ['off', 'Ninguna']], scMode(), v => { SET.scMode = v; SET.vscOn = v !== 'off'; saveSettings(); });
  el.title = 'Safety Car físico: un auto real que podés chocar y no se puede adelantar (+10 s). VSC: un auto fantasma gris que marca el delta; si lo pasás, +5 s.';
  return el;
}
// reglas por partida: cada preset ajusta varias opciones de una vez (después se pueden cambiar sueltas)
const RULE_PRESETS = {
  arcade: { ico: '🕹', name: 'Arcade', txt: 'Sin daños ni trompos por choques. Solo se sancionan los límites de pista. Frenado asistido, sin desgaste ni fallas.', set: { damage: 'off', failures: 'off', wear: 'off', formation: false, wind: false } },
  normal: { ico: '🏁', name: 'Normal', txt: 'Todas las sanciones, daños solo visuales, desgaste acelerado y sin fallas mecánicas.', set: { damage: 'visual', failures: 'off', wear: 'fast', formation: false, wind: true } },
  sim: { ico: '🎯', name: 'Simulación', txt: 'Como la F1 de verdad: daños realistas, todas las sanciones, desgaste real y fallas raras.', set: { damage: 'real', failures: 'rare', wear: 'real', formation: true, wind: true } },
};
function rulesPicker(cur, onPick) {
  const d = document.createElement('div'); d.className = 'rules-pick';
  d.innerHTML = '<label>Reglas de la partida</label><div class="rules-row"></div><p class="rules-txt"></p>';
  const row = d.querySelector('.rules-row'), txt = d.querySelector('.rules-txt');
  const draw = v => { txt.textContent = (RULE_PRESETS[v] || RULE_PRESETS.sim).txt; row.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.r === v)); };
  for (const [k, r] of Object.entries(RULE_PRESETS)) {
    const b = document.createElement('button'); b.dataset.r = k; b.innerHTML = `<span>${r.ico}</span>${r.name}`;
    b.onclick = () => { AUDIO.click(); draw(k); onPick(k, r.set); }; row.appendChild(b);
  }
  draw(cur || 'sim'); return d;
}
function segOpt(label, values, cur, onSet) {
  const d = document.createElement('div'); d.className = 'opt';
  d.innerHTML = `<label>${label}</label><div class="seg"></div>`;
  const seg = d.querySelector('.seg');
  values.forEach(([v, txt]) => {
    const b = document.createElement('button'); b.textContent = txt; if (v === cur) b.classList.add('on');
    b.onclick = () => { seg.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); AUDIO.click(); onSet(v); };
    seg.appendChild(b);
  });
  return d;
}
function rangeOpt(label, cur, onSet) {
  const d = document.createElement('div'); d.className = 'opt';
  d.innerHTML = `<label>${label}</label><input type="range" min="0" max="1" step="0.05" value="${cur}">`;
  d.querySelector('input').oninput = e => onSet(+e.target.value);
  return d;
}
function textOpt(label, cur, onSet, type) {
  const d = document.createElement('div'); d.className = 'opt';
  d.innerHTML = `<label>${label}</label><input type="${type || 'text'}" value="${cur}">`;
  d.querySelector('input').oninput = e => onSet(e.target.value);
  return d;
}
/* ---------------- PESTAÑAS Y GRUPOS (menús ordenados) ---------------- */
// agrega una línea de ayuda debajo del nombre de la opción
function hint(el, txt) { const l = el.querySelector('label'); if (l && txt) { const sm = document.createElement('small'); sm.className = 'hint'; sm.textContent = txt; l.appendChild(sm); } return el; }
// grupo con título; los elementos vacíos (null/false) se ignoran
function optGroup(title, ...els) {
  const g = document.createElement('div'); g.className = 'og';
  if (title) { const h = document.createElement('h4'); h.textContent = title; g.appendChild(h); }
  for (const e of els.flat()) if (e) g.appendChild(e);
  return g;
}
// grupo que se abre y se cierra (para opciones avanzadas)
function optFold(title, open, ...els) {
  const d = document.createElement('details'); d.className = 'og fold'; if (open) d.open = true;
  d.innerHTML = `<summary>${title}</summary>`; for (const e of els.flat()) if (e) d.appendChild(e);
  return d;
}
// pestañas: tabs = [[id, 'Texto', () => [elementos]]]; recuerda la última pestaña abierta por clave
function tabsUI(host, key, tabs, cur) {
  host.innerHTML = ''; host.classList.add('tabs-host');
  const bar = document.createElement('div'); bar.className = 'tabbar'; bar.setAttribute('role', 'tablist');
  const pane = document.createElement('div'); pane.className = 'tabpane';
  host.append(bar, pane);
  APP.tabs = APP.tabs || {};
  const sel = id => {
    const t = tabs.find(x => x[0] === id) || tabs[0]; APP.tabs[key] = t[0];
    bar.querySelectorAll('button').forEach(b => { const on = b.dataset.t === t[0]; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    pane.innerHTML = ''; for (const e of [t[2]()].flat()) if (e) pane.appendChild(e);
    const sc = host.closest('.panel'); if (sc && sc.scrollTop > bar.offsetTop) sc.scrollTop = Math.max(0, bar.offsetTop - 8);
  };
  for (const [id, txt] of tabs) { const b = document.createElement('button'); b.dataset.t = id; b.setAttribute('role', 'tab'); b.innerHTML = txt; b.onclick = () => { AUDIO.click(); sel(id); }; bar.appendChild(b); }
  sel(cur || APP.tabs[key] || tabs[0][0]);
  return { sel };
}
function linkBtn(txt, fn) { const b = document.createElement('button'); b.className = 'linkbtn'; b.innerHTML = txt; b.onclick = () => { AUDIO.click(); fn(); }; return b; }

function renderSettings() {
  const o = $('#settings-opts');
  const qName = { low: 'Baja', mid: 'Media', high: 'Alta', ultra: 'Ultra' };
  tabsUI(o, 'settings', [
    ['drive', '🏎 Manejo', () => [
      optGroup('Ayudas',
        hint(segOpt('Asistencia de frenado', [[true, 'Sí'], [false, 'No']], SET.brakeAssist, v => { SET.brakeAssist = v; saveSettings(); if (APP.race) APP.race.opts.brakeAssist = v || APP.race.rules === 'arcade'; }), 'Frena solo si llegás demasiado rápido a una curva.'),
        hint(segOpt('Línea ideal', [['off', 'No'], ['corners', 'Curvas'], ['full', 'Completa']], SET.line, v => { SET.line = v; saveSettings(); }), 'Marca en el piso por dónde ir y dónde frenar.'),
        hint(segOpt('Largada', [[true, 'Con embrague'], [false, 'Automática']], SET.clutch !== false, v => { SET.clutch = v; saveSettings(); }), 'Con embrague: mantenés las vueltas del motor en la zona verde y salís cuando se apagan las luces.'),
        hint(segOpt('Pit stop', [[true, 'Interactivo'], [false, 'Automático']], SET.pitGame !== false, v => { SET.pitGame = v; saveSettings(); if (APP.race) APP.race.opts.pitGame = v; }), 'Interactivo: frenás en la marca y salís con la luz verde.')),
      optGroup('Carrera',
        hint(scModeOpt(), 'Qué pasa cuando hay un accidente grave.')),
    ]],
    ['screen', '🖥 Pantalla', () => [
      optGroup('Gráficos',
        hint(segOpt('Calidad gráfica', [['low', 'Baja'], ['mid', 'Media'], ['high', 'Alta'], ['ultra', 'Ultra']], SET.quality, v => { SET.quality = v; saveSettings(); setQuality(v); toast('Calidad ' + qName[v] + ' · ' + QDESC[v] + (APP.state === 'menu' ? '' : ' (vegetación y público: al cargar el próximo circuito)')); }), 'Si el juego va trabado, bajala.'),
        hint(segOpt('Resolución dinámica', [[true, 'Sí'], [false, 'No']], SET.dynRes !== false, v => { SET.dynRes = v; saveSettings(); }), 'Baja un poco la resolución cuando el dispositivo no da más. Recomendado.'),
        hint(segOpt('Efectos de pantalla', [[true, 'Sí'], [false, 'No']], SET.fx2, v => { SET.fx2 = v; saveSettings(); }), 'Desenfoque de velocidad, gotas en la lente y destellos.')),
      optGroup('En carrera',
        segOpt('Cámara inicial', CAM_MODES.map(m => [m, CAM_NAMES[m]]), SET.cam, v => { SET.cam = v; saveSettings(); }),
        segOpt('Estilo de HUD', [['classic', 'Clásico'], ['wheel', 'Pantalla del volante']], SET.hudStyle || 'classic', v => { SET.hudStyle = v; saveSettings(); }),
        segOpt('Espejo retrovisor', [[true, 'Sí'], [false, 'No']], SET.mirror, v => { SET.mirror = v; saveSettings(); }),
        segOpt('Unidades', [['kmh', 'km/h'], ['mph', 'mph']], SET.units, v => { SET.units = v; saveSettings(); })),
    ]],
    ['sound', '🔊 Sonido', () => [
      optGroup('Volumen',
        rangeOpt('General', SET.vol, v => { SET.vol = v; saveSettings(); }),
        rangeOpt('Motor', SET.eng, v => { SET.eng = v; saveSettings(); }),
        rangeOpt('Efectos', SET.fx, v => { SET.fx = v; saveSettings(); }),
        rangeOpt('Música del menú', SET.music, v => { SET.music = v; saveSettings(); })),
      optGroup('Voces',
        hint(segOpt('Radio con voz', [[true, 'Sí'], [false, 'No']], SET.voice, v => { SET.voice = v; saveSettings(); }), 'Tu ingeniero te habla por radio.'),
        hint(segOpt('Comentarista', [['off', 'No'], ['text', 'Texto'], ['voice', 'Texto y voz']], SET.comm || 'text', v => { SET.comm = v; saveSettings(); }), 'Relata lo que pasa en la carrera.')),
    ]],
    ['input', '🎮 Controles', () => [
      optGroup('Control (joystick)',
        hint(segOpt('Mirar con el stick derecho', [[true, 'Sí'], [false, 'No']], SET.freeLook !== false, v => { SET.freeLook = v; saveSettings(); }), 'Mové la cámara para mirar a los costados.'),
        linkBtn('⌨️ Cambiar teclas y botones →', () => { APP.subBack = { from: 'controls', to: 'settings' }; renderControls(); show('controls'); })),
      optGroup('Pantalla táctil',
        hint(segOpt('Dirección', [['slide', 'Deslizar'], ['buttons', 'Botones'], ['tilt', 'Inclinar']], SET.touchSteer, v => { SET.touchSteer = v; if (v === 'tilt') enableTilt(); saveSettings(); applyTouchMode(); renderSettings(); }), 'Deslizar el dedo, tocar flechas o inclinar el celular.'),
        SET.touchSteer === 'tilt' ? rangeOpt('Sensibilidad de inclinación', SET.tiltSens, v => { SET.tiltSens = v; saveSettings(); }) : null,
        linkBtn('✋ Mover y agrandar los botones táctiles →', () => openTouchEditor())),
    ]],
    ['me', '👤 Perfil', () => [
      optGroup('Piloto',
        hint(textOpt('Tu nombre', SET.name, v => { SET.name = v.slice(0, 24) || 'Jugador'; saveSettings(); }), 'Aparece en el online y en los resultados.'),
        textOpt('Tu número', SET.num, v => { SET.num = clamp(parseInt(v) || 7, 2, 99); saveSettings(); }, 'number'),
        APP.settingsBack !== 'pause' ? linkBtn('🎨 Mi auto y casco →', () => { APP.subBack = { from: 'garage', to: 'settings' }; show('garage'); renderLiveryEditor(); }) : null),
    ]],
  ]);
}

/* ---------------- MINIATURAS DE CIRCUITO ---------------- */
const TRACK_CACHE = {};
function getTrack(id) { if (!TRACK_CACHE[id]) TRACK_CACHE[id] = buildTrack(TRACKS.find(t => t.id === id)); return TRACK_CACHE[id]; }
// vista previa liviana (solo los puntos de control, sin construir todo el circuito)
const PREVIEW = {};
function trackPreview(td) {
  if (TRACK_CACHE[td.id]) return TRACK_CACHE[td.id];
  if (PREVIEW[td.id]) return PREVIEW[td.id];
  const sc = td.scale || 1, raw = catmullClosed(td.pts.map(p => [p[0] * sc, -p[1] * sc]), 8);
  const x = raw.map(p => p[0]), z = raw.map(p => p[1]); let L = 0;
  for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  return PREVIEW[td.id] = { x, z, N: raw.length, L, bb: { x0: Math.min(...x), x1: Math.max(...x), z0: Math.min(...z), z1: Math.max(...z) } };
}
// media general: 60% piloto + 40% auto
const overall = (d, tm) => Math.round(d.skill * 0.6 + carOVR(tm) * 0.4);
function drawTrackThumb(cv, T, opts) {
  const g = cv.getContext('2d'), W = cv.width = cv.clientWidth * 2 || 300, H = cv.height = cv.clientHeight * 2 || 180;
  const bb = T.bb, s = Math.min((W - 20) / (bb.x1 - bb.x0), (H - 20) / (bb.z1 - bb.z0));
  const ox = (W - (bb.x1 - bb.x0) * s) / 2, oz = (H - (bb.z1 - bb.z0) * s) / 2;
  const P = i => [ox + (T.x[i] - bb.x0) * s, oz + (T.z[i] - bb.z0) * s];
  g.clearRect(0, 0, W, H); g.lineJoin = 'round';
  g.beginPath(); for (let i = 0, st = T.N > 600 ? 3 : 1; i <= T.N; i += st) { const p = P(i % T.N); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }
  g.closePath(); g.strokeStyle = '#000'; g.lineWidth = 9; g.stroke(); g.strokeStyle = (opts && opts.color) || '#e8e8e8'; g.lineWidth = 4; g.stroke();
  const p0 = P(0); g.fillStyle = '#e10600'; g.fillRect(p0[0] - 3, p0[1] - 7, 6, 14);
}

/* ---------------- CONFIGURACIÓN DE CARRERA RÁPIDA ---------------- */
const QS = Object.assign({ track: 'arg', driver: 'col', laps: 5, weather: 'dry', tod: 'auto', diff: 'normal', grid: 'quali', wear: 'fast', damage: 'real', tyre: 'auto', formation: false, failures: 'rare', setup: { wing: 0, diff: 0, susp: 0 } }, LS.get('quick', {}));
if (!QS.v23) { QS.v23 = true; QS.formation = false; } // largada con semáforo por defecto
function ovrBar(label, v) { const p = clamp((v - 60) / 40, 0, 1) * 100, c = v >= 92 ? '#22c55e' : v >= 86 ? '#a3e635' : v >= 81 ? '#facc15' : '#f97316'; return `<div class="ovrrow"><span>${label}</span><div class="ovrbar"><i style="width:${p}%;background:${c}"></i></div><b>${v}</b></div>`; }
function renderCarInfo() {
  const el = $('#car-info'); if (!el) return;
  const d = DRIVERS.find(x => x.id === QS.driver), tm = teamById(d.team);
  el.innerHTML = `<div class="ci-head" style="border-color:${tm.c1}"><div><div class="mut" style="font-size:12px">${tm.name}</div><b>${d.name}</b></div><div class="ci-ovr"><small>OVR</small>${overall(d, tm)}</div></div>
   <div class="ci-cols"><div><h4>Piloto · ${d.skill}</h4>${ovrBar('Ritmo', d.skill)}${ovrBar('Consistencia', Math.round(60 + d.cons * 40))}${ovrBar('Agresividad', Math.round(60 + d.agr * 40))}</div>
   <div><h4>Auto · OVR ${carOVR(tm)}</h4>${ovrBar('Motor', tm.pe)}${ovrBar('Aerodinámica', tm.pa)}${ovrBar('Chasis', tm.pc)}</div></div>`;
}
function openSetup(mode, tab) {
  APP.setupMode = mode;
  $('#setup-title').textContent = mode === 'tt' ? 'Contrarreloj' : mode === 'train' ? '🎓 Entrenamiento de frenada' : mode === 'director' ? '🎧 Director de equipo · elegí tu equipo' : 'Carrera rápida';
  const tl = $('#track-list'); tl.innerHTML = '';
  TRACKS.slice().sort((a, b) => CALENDAR_ORDER.indexOf(a.id) - CALENDAR_ORDER.indexOf(b.id)).forEach(td => {
    const T = trackPreview(td), best = LS.get('tt_' + td.id, null);
    const c = document.createElement('div'); c.className = 'card' + (QS.track === td.id ? ' sel' : '');
    c.innerHTML = `<canvas></canvas><div class="t">${flagHTML(td.id)} ${td.gp.replace('Gran Premio de la ', 'GP ').replace('Gran Premio de ', 'GP ')}</div><div class="s">${td.name} · ${(T.L / 1000).toFixed(2)} km${best ? ' · ⏱ ' + fmtT(best.t) : ''}</div>`;
    c.onclick = () => { QS.track = td.id; $$('#track-list .card').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); AUDIO.click(); if (APP.setupMode === 'tt' && APP.ghostOptsDraw) APP.ghostOptsDraw(); setupSummary(); };
    tl.appendChild(c); requestAnimationFrame(() => drawTrackThumb(c.querySelector('canvas'), T));
  });
  const dl = $('#driver-list'); dl.innerHTML = '';
  DRIVERS.slice().sort((a, b) => TEAMS.findIndex(t => t.id === a.team) - TEAMS.findIndex(t => t.id === b.team)).forEach(d => {
    const tm = teamById(d.team);
    const el = document.createElement('div'); el.className = 'drv' + (QS.driver === d.id ? ' sel' : '');
    el.innerHTML = `<div class="bar" style="background:${tm.c1}"></div><div class="n">${d.num}</div><div style="flex:1">${d.short}<small>${tm.name}</small></div><div class="ovr" title="OVR: piloto ${d.skill} · auto ${carOVR(tm)}">${overall(d, tm)}</div>`;
    el.onclick = () => { QS.driver = d.id; $$('#driver-list .drv').forEach(x => x.classList.remove('sel')); el.classList.add('sel'); AUDIO.click(); renderCarInfo(); setupSummary(); };
    dl.appendChild(el);
  });
  renderCarInfo();
  const o = $('#setup-opts'); o.innerHTML = '';
  const info = html => { const i = document.createElement('p'); i.className = 'mut og-info'; i.innerHTML = html; return i; };
  QS.setup = QS.setup || { wing: 0, diff: 0, susp: 0 };
  const weather = () => optGroup('Condiciones',
    segOpt('Clima', [['dry', '☀️ Seco'], ['cloudy', '☁️ Nublado'], ['light', '🌦 Lluvia'], ['heavy', '⛈ Tormenta'], ...(mode === 'race' ? [['variable', '🔀 Variable']] : [])], QS.weather, v => QS.weather = v),
    segOpt('Horario', [['auto', 'Auto'], ['day', 'Día'], ['sunset', 'Atardecer'], ['night', 'Noche'], ['dusk', 'Atardecer → noche']], QS.tod, v => QS.tod = v),
    mode === 'race' ? hint(segOpt('Viento', [[true, 'Sí'], [false, 'No']], QS.wind !== false, v => QS.wind = v), 'Con viento de frente o de cola cambia la velocidad en las rectas.') : null);
  const carSetup = open => optFold('🔧 Puesta a punto del auto', open,
    hint(segOpt('Alerones', [[-1, 'Poca carga'], [0, 'Medio'], [1, 'Mucha carga']], QS.setup.wing, v => QS.setup.wing = v), 'Poca carga: más rápido en recta. Mucha: más agarre en curva.'),
    hint(segOpt('Diferencial', [[-1, 'Abierto'], [0, 'Medio'], [1, 'Cerrado']], QS.setup.diff, v => QS.setup.diff = v), 'Abierto: gira más. Cerrado: más tracción al salir.'),
    hint(segOpt('Suspensión', [[-1, 'Blanda'], [0, 'Media'], [1, 'Dura']], QS.setup.susp, v => QS.setup.susp = v), 'Blanda: mejor sobre pianos. Dura: más agarre.'),
    mode === 'race' ? segOpt('Neumático inicial', [['auto', 'Auto'], ['S', 'Blando'], ['M', 'Medio'], ['H', 'Duro'], ['I', 'Inter'], ['W', 'Lluvia']], QS.tyre, v => QS.tyre = v) : null);
  if (mode === 'director') {
    if (!['sim', 'random', 'back'].includes(QS.grid)) QS.grid = 'sim';
    if (![5, 8, 12, 20].includes(QS.laps)) QS.laps = 8;
    o.append(info('No manejás: elegí un piloto y vas a dirigir a él y a su compañero desde el muro. Decidís cuándo paran, qué gomas ponen, el modo del motor y las órdenes de equipo.'),
      optGroup('Carrera',
        segOpt('Vueltas', [[5, '5'], [8, '8'], [12, '12'], [20, '20']], QS.laps, v => QS.laps = v),
        segOpt('Largada', [['sim', 'Simular quali'], ['random', 'Aleatoria'], ['back', 'Desde el fondo']], QS.grid, v => QS.grid = v)),
      weather(), carSetup(false));
  }
  if (mode === 'race') {
    const eras = [['modern', 'Actual'], ['60s', 'Leyendas 60s'], ['80s', 'Turbo 80s'], ['90s', 'V10 90s']]; if (protoUnlocked()) eras.push(['proto', '🚀 Prototipos del futuro']); else if (QS.era === 'proto') QS.era = 'modern';
    o.append(
      rulesPicker(QS.rules || 'sim', (k, set) => { QS.rules = k; Object.assign(QS, set); const pn = $('#s-setup .st-pane[data-pane=opts]'), y = pn.scrollTop; openSetup(mode, 'opts'); pn.scrollTop = y; }),
      optGroup('Carrera',
        segOpt('Vueltas', [[3, '3'], [5, '5'], [8, '8'], [12, '12'], [20, '20']], QS.laps, v => QS.laps = v),
        hint(segOpt('Largada', [['weekend', 'Fin de semana'], ['quali', 'Clasificar'], ['sim', 'Simular quali'], ['random', 'Aleatoria'], ['back', 'Desde el fondo']], QS.grid, v => { QS.grid = v; const pn = $('#s-setup .st-pane[data-pane=opts]'), y = pn.scrollTop; openSetup(mode, 'opts'); pn.scrollTop = y; }), 'Fin de semana: prácticas, clasificación Q1-Q3 y carrera.'),
        QS.grid === 'weekend' ? segOpt('Sprint', [[false, 'No'], [true, 'Sí']], !!QS.sprint, v => QS.sprint = v) : null,
        segOpt('Dificultad de la IA', [['easy', 'Fácil'], ['normal', 'Normal'], ['hard', 'Difícil'], ['legend', 'Leyenda']], QS.diff, v => QS.diff = v),
        hint(segOpt('Época', eras, QS.era || 'modern', v => QS.era = v), 'Autos y pilotos de otras épocas (vos corrés con tu piloto).')),
      weather(), carSetup(false),
      optFold('⚖️ Reglamento y realismo', false,
        QS.rules === 'arcade' ? null : hint(segOpt('Daños', [['off', 'No'], ['visual', 'Visuales'], ['real', 'Realistas']], QS.damage, v => QS.damage = v), 'Realistas: un choque fuerte te puede dejar afuera.'),
        segOpt('Desgaste de neumáticos', [['off', 'No'], ['fast', 'Acelerado'], ['real', 'Realista']], QS.wear, v => QS.wear = v),
        segOpt('Fallas mecánicas', [['off', 'No'], ['rare', 'Raras'], ['often', 'Frecuentes']], QS.failures || 'rare', v => QS.failures = v),
        hint(scModeOpt(), 'Qué pasa cuando hay un accidente grave.'),
        segOpt('Vuelta de formación', [[true, 'Sí'], [false, 'No']], QS.formation !== false, v => QS.formation = v),
        segOpt('Punto por vuelta rápida', [[false, 'No (2025)'], [true, 'Sí (2019-2024)']], !!QS.flPoint, v => QS.flPoint = v)),
    );
  }
  if (mode === 'tt') o.append(optGroup('Fantasma', ghostOpts()), weather(), carSetup(true));
  if (mode === 'train') o.append(info('Hay conos naranjas donde conviene empezar a frenar en cada curva fuerte. Después de cada curva te decimos si frenaste <b>tarde</b>, <b>temprano</b> o <b>justo</b>, y la velocidad de paso. Sin rivales ni cronómetro de récord.'), weather(), carSetup(true));
  $('#st-driver-t').textContent = mode === 'director' ? '🎧 Equipo' : '🧑‍✈️ Piloto';
  setupTab(tab || APP.stTab || 'track');
  setupSummary();
  $('#driver-pick').classList.toggle('hidden', false);
  show('setup');
}
// pestañas de la configuración (Circuito · Piloto · Opciones)
function setupTab(t) {
  APP.stTab = t;
  $$('#s-setup .st-tabs button').forEach(b => { const on = b.dataset.st === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  $$('#s-setup .st-pane').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== t));
  const pn = $(`#s-setup .st-pane[data-pane=${t}]`); if (pn) pn.scrollTop = 0;
  if (t === 'track') { const sel = $('#track-list .card.sel'); if (sel && pn) requestAnimationFrame(() => { const r = sel.getBoundingClientRect(), pr = pn.getBoundingClientRect(); if (r.bottom > pr.bottom - 80) pn.scrollTop += r.top - pr.top - pr.height / 2 + r.height / 2; }); }
  if (t === 'driver') { const sel = $('#driver-list .drv.sel'); if (sel && pn) requestAnimationFrame(() => { const r = sel.getBoundingClientRect(), pr = pn.getBoundingClientRect(); if (r.bottom > pr.bottom - 80) pn.scrollTop += r.top - pr.top - pr.height / 2 + r.height / 2; }); }
}
$$('#s-setup .st-tabs button').forEach(b => b.onclick = () => { AUDIO.click(); setupTab(b.dataset.st); });
function setupSummary() {
  const td = TRACKS.find(t => t.id === QS.track), d = DRIVERS.find(x => x.id === QS.driver), m = APP.setupMode;
  const tName = td ? td.gp.replace('Gran Premio de la ', 'GP ').replace('Gran Premio de ', 'GP ') : '';
  const dName = d ? (m === 'director' ? teamById(d.team).name : d.short) : '';
  $('#st-track').textContent = tName; $('#st-driver').textContent = dName;
  const wx = { dry: '☀️', cloudy: '☁️', light: '🌦', heavy: '⛈', variable: '🔀' }[QS.weather] || '';
  const r = RULE_PRESETS[QS.rules || 'sim'] || RULE_PRESETS.sim;
  const opt = m === 'race' ? `${QS.laps} vueltas · ${r.ico} ${r.name}` : m === 'director' ? `${QS.laps} vueltas` : m === 'tt' ? 'Vueltas libres' : 'Práctica';
  $('#st-opts').textContent = opt + ' · ' + wx;
  const e = x => String(x).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]);
  $('#st-sum').innerHTML = `${td ? flagHTML(td.id) + ' <b>' + e(tName) + '</b>' : ''} · ${e(dName)}<br><span class="mut">${e(opt)} · ${wx}</span>`;
}
$('#s-setup .panel').addEventListener('click', ev => { if (ev.target.closest('#setup-opts')) setTimeout(setupSummary, 0); });
$('#setup-go').onclick = () => {
  AUDIO.init(); AUDIO.click(); if (IS_TOUCH) goFullscreen(); if (SET.touchSteer === 'tilt') enableTilt(); LS.set('quick', QS);
  const drv = DRIVERS.find(d => d.id === QS.driver);
  const cfg = {
    kind: 'quick', rules: APP.setupMode === 'race' ? (QS.rules || 'sim') : 'sim', track: QS.track, laps: QS.laps, weather: QS.weather, tod: QS.tod, diff: QS.diff, wear: QS.wear, damage: QS.damage, tyre: QS.tyre,
    teams: TEAMS.map(t => Object.assign({}, t, { reliability: 0.8, pitCrew: 0.4 + (t.perf - 78) / 40 })), drivers: DRIVERS.map(d => Object.assign({}, d)), playerId: drv.id,
  };
  // carrera de leyendas: autos y pilotos ficticios de otra época (vos manejás con tu piloto)
  if (QS.era === 'proto' && APP.setupMode === 'race' && protoUnlocked()) cfg.era = 'proto';
  else if (QS.era && QS.era !== 'modern' && QS.era !== 'proto' && APP.setupMode !== 'tt' && APP.setupMode !== 'director') { const f = eraField(QS.era, cfg.drivers.find(d => d.id === drv.id), TEAMS.findIndex(t => t.id === drv.team)); cfg.teams = f.teams; cfg.drivers = f.drivers; cfg.era = QS.era; }
  if (APP.challengeNext) { APP.challenge = APP.challengeNext; APP.challengeNext = null; } else APP.challenge = null;
  APP.challengeRetry = null;
  if (APP.challenge && APP.setupMode === 'race') {
    // las condiciones del desafío no se pueden cambiar en la pantalla de configuración
    const C = APP.challenge.C; Object.assign(cfg, { track: APP.challenge.track, laps: C.laps, weather: C.weather, tod: C.tod || 'auto' });
    QS.grid = C.grid; QS.era = C.era || 'modern';
    if (C.driver && C.driver !== cfg.playerId) { cfg.playerId = C.driver; }
    if (C.era && C.era !== 'modern') { const f = eraField(C.era, cfg.drivers.find(d => d.id === cfg.playerId), TEAMS.findIndex(t => t.id === DRIVERS.find(d => d.id === cfg.playerId).team)); cfg.teams = f.teams; cfg.drivers = f.drivers; cfg.era = C.era; } else { delete cfg.era; cfg.teams = TEAMS.map(t => Object.assign({}, t, { reliability: 0.8, pitCrew: 0.4 + (t.perf - 78) / 40 })); cfg.drivers = DRIVERS.map(d => Object.assign({}, d)); }
  }
  APP.weekend = null;
  if (APP.setupMode === 'director') { cfg.mode = 'race'; cfg.director = true; cfg.gridMode = QS.grid; startSession(cfg); }
  else if (APP.setupMode === 'tt') { cfg.mode = 'tt'; startSession(cfg); }
  else if (APP.setupMode === 'train') { cfg.mode = 'tt'; cfg.training = true; startSession(cfg); }
  else if (QS.grid === 'weekend') { APP.weekend = { stage: 'fp', sprint: !!QS.sprint, laps: cfg.laps, bonus: 0, pool: null, elimQ1: [], elimQ2: [], obj: {} }; cfg.mode = 'quali'; cfg.next = 'race'; cfg.practice = true; startSession(cfg); }
  else if (QS.grid === 'quali') { cfg.mode = 'quali'; cfg.next = 'race'; startSession(cfg); }
  else { cfg.mode = 'race'; cfg.gridMode = QS.grid; startSession(cfg); }
};

const DIFF = { easy: 0.90, normal: 0.95, hard: 0.975, legend: 1.0 };
function weatherVals(w) { return { dry: [0, false], cloudy: [0, false], light: [0.4, false], heavy: [0.85, false], variable: [0, true] }[w] || [0, false]; }

/* ---------------- SESIONES ---------------- */
function simQualiTimes(cfg, T, race) {
  const diff = DIFF[cfg.diff] || 0.95;
  const [rain] = weatherVals(cfg.weather);
  const rng = Math.random;
  const k = (1 + rain * 0.14) * (cfg.era && ERAS[cfg.era] ? ERAS[cfg.era].lapK : 1);
  const raw = cfg.drivers.filter(d => d.team).map(d => {
    const tm = cfg.teams.find(t => t.id === d.team);
    const sk = driverSkillF(diff, d.skill);
    const p = teamPerf(tm); const pf = (p.power - 1) * 0.35 + (p.aero - 1) * 0.3 + (p.grip - 1) * 0.6;
    return { d, t: T.refLap * 0.99 / sk * (1 - pf) };
  });
  // las diferencias entre autos son las que se ven en carrera (antes eran ~1,7 veces más grandes:
  // la pole era casi imposible con un auto de punta y con uno del fondo se clasificaba demasiado adelante)
  const med = raw.map(x => x.t).sort((a, b) => a - b)[raw.length >> 1] || T.refLap;
  return raw.map(({ d, t }) => ({ id: d.id, t: (med + (t - med) * 0.6) * k + rng() * 0.45 * (1.2 - d.cons) })).sort((a, b) => a.t - b.t);
}
function startSession(cfg) {
  const td = TRACKS.find(t => t.id === cfg.track);
  // el modo carrera no hereda un fin de semana o un desafío que quedó a medias en otro modo
  if (cfg.kind === 'career' || cfg.kind === 'scenario') { if (cfg.kind === 'career') APP.weekend = null; APP.challenge = null; APP.challengeNext = null; APP.challengeRetry = null; }
  APP.state = 'loading'; show(null); $('#hud').classList.add('hidden');
  withLoader(td.gp, [
    ['Cargando ' + td.name + '…', () => { getTrack(cfg.track); }],
    [cfg.mode === 'race' ? 'Ubicando los autos en la grilla…' : 'Preparando la sesión…', () => { startSessionNow(cfg); }],
    ['Calentando neumáticos…', () => { if (APP.race) { try { syncCars(APP.race, 0, CAM.mode, APP.race.player); } catch (e) { } } gfxWarmup(); }],
  ]);
}
function startSessionNow(cfg) {
  AUDIO.init(); APP.worldIsMenu = false;
  if (cfg.kind === 'online') cfg.playerId = cfg.me; else APP.online = false;
  APP.cfg = cfg;
  const T = getTrack(cfg.track);
  const [rain, variable] = weatherVals(cfg.weather);
  let tod = cfg.tod === 'auto' || !cfg.tod ? (T.def.night ? 'night' : 'day') : cfg.tod;
  const dusk = tod === 'dusk'; if (dusk) tod = 'night'; // atardecer → noche: se arma de noche y arranca con luz de atardecer
  const mode = cfg.mode;
  const baseCloud = tod === 'night' ? 0.25 : (T.def.sky === 'cloudy' ? 0.5 : T.def.sky === 'desert' ? 0.12 : 0.32);
  const race = new Race({ track: T, mode, laps: mode === 'race' ? cfg.laps : 999, diff: DIFF[cfg.diff] || 0.95, rain, variable, weatherMode: cfg.weather || 'dry', baseCloud, wear: cfg.wear, damage: cfg.damage, rules: cfg.rules || 'sim', vsc: scMode() !== 'off', scMode: scMode(), formation: cfg.kind === 'quick' ? QS.formation !== false : cfg.formation !== false, failures: cfg.kind === 'quick' ? (QS.failures || 'rare') : (cfg.failures || 'rare'), wind: cfg.kind === 'quick' ? QS.wind !== false : cfg.wind !== false, flPoint: cfg.kind === 'quick' ? !!QS.flPoint : !!cfg.flPoint, puRisk: cfg.puRisk || 0, wetStartSC: true, brakeAssist: SET.brakeAssist || cfg.rules === 'arcade', ambient: tod === 'night' ? 22 : 27, netRole: cfg.kind === 'online' ? cfg.net : null, clutch: SET.clutch !== false && cfg.kind !== 'scenario' && cfg.rules !== 'arcade', pitGame: SET.pitGame !== false });
  race.teamOrder = cfg.teams.map(t => t.id);
  APP.race = race; APP.T = T;
  buildWorld(T, { tod, dusk, rain: race.rain, wet: race.wetness, cloudy: race.cloud > 0.6, teams: cfg.teams }); APP.duskMsg = false;
  try { race.setObstacles(GFX.obstacles || []); } catch (e) { console.warn('obstáculos', e); }
  if (GFX.wxBase) GFX.wxBase.last = null; updateWeatherVisuals(race.cloud, race.rain);
  if (GFX.fx && GFX.fx.rain && race.wind) GFX.fx.rain.wind = [Math.sin(race.wind.dir) * race.wind.v * 0.8, Math.cos(race.wind.dir) * race.wind.v * 0.8];
  const startTyre = (pos) => rain > 0.6 ? 'W' : rain > 0.2 ? 'I' : (pos < 10 ? (Math.random() < 0.6 ? 'S' : 'M') : (Math.random() < 0.5 ? 'M' : 'H'));
  if (mode === 'race') {
    const drivers = cfg.drivers.filter(d => d.team);
    for (const d of drivers) race.addCar(d, cfg.teams.find(t => t.id === d.team), d.id === cfg.playerId);
    // orden de grilla
    let order;
    if (cfg.gridOrder) order = cfg.gridOrder.map(id => race.cars.find(c => c.driver.id === id)).filter(Boolean);
    else if (cfg.gridMode === 'random') order = shuffle(race.cars.slice());
    else {
      const q = simQualiTimes(cfg, T, race); order = q.map(x => race.cars.find(c => c.driver.id === x.id));
      if (cfg.gridMode === 'back') { order = order.filter(c => !c.isPlayer); order.push(race.player); }
    }
    for (const c of race.cars) if (!order.includes(c)) order.push(c);
    order.forEach((c, k) => { c.tyre = startTyre(k); });
    if (cfg.tyre && cfg.tyre !== 'auto') race.player.tyre = cfg.tyre;
    else { const sp = order.indexOf(race.player); race.player.tyre = rain > 0.6 ? 'W' : rain > 0.2 ? 'I' : race.lifeLaps('S') * 0.9 >= cfg.laps ? 'S' : sp < 10 ? 'M' : (race.lifeLaps('H') * 0.9 >= cfg.laps ? 'H' : 'M'); }
    race.setupGrid(order);
    APP.boxComp = rain > 0.2 ? 'I' : 'H';
    APP.intro = { t: 0, dur: 10, card: -1 };
    if (cfg.kind !== 'scenario') {
      showMsg(flagHTML(T.def.id) + ' ' + T.def.gp, `${cfg.laps} vueltas · ${T.def.name} · presioná una tecla para saltar`, 5000);
      setTimeout(() => { if (APP.race === race) AUDIO.announce(`Bienvenidos al ${T.def.gp}. ${cfg.laps} vueltas por delante. Los pilotos ya están en la grilla.`); }, 600);
    }
  } else {
    const d = cfg.drivers.find(x => x.id === cfg.playerId);
    const c = race.addCar(d, cfg.teams.find(t => t.id === d.team), true);
    c.tyre = rain > 0.6 ? 'W' : rain > 0.2 ? 'I' : 'S';
    race.setupRolling(c, T.L - 420, 55);
    c.lapStart = race.time; c.secStart = race.time;
    if (mode === 'tt') { const imp = QS.ghostSrc === 'imp' ? LS.get('ghostImp_' + T.def.id, null) : null; APP.ghost = cfg.training ? null : (imp || LS.get('ghost_' + T.def.id, null)); setupGhost(c); }
    showMsg(cfg.training ? '🎓 ENTRENAMIENTO DE FRENADA' : mode === 'tt' ? 'CONTRARRELOJ' : 'CLASIFICACIÓN', cfg.training ? 'Frená en los conos naranjas · te decimos cómo te fue en cada curva' : 'Vuelta de salida — cruzá la línea para iniciar', 3000);
  }
  CAM.mode = SET.cam; CAM.init = false; CAM.dir = null;
  if (mode !== 'race') APP.intro = null;
  race.player.manual = !!SET.manual; race.player.steerRate = 0.6 + SET.steerSpeed * 0.8;
  race.player.setup = Object.assign({ wing: 0, diff: 0, susp: 0 }, QS.setup || {});
  if (cfg.era && ERAS[cfg.era]) { const E = ERAS[cfg.era].perf; for (const c of race.cars) { c.perf.aero *= E.aero; c.perf.power *= E.power; c.perf.grip *= E.grip; c.eraK = Math.sqrt(E.grip * (0.55 + 0.45 * E.aero)); } }
  if (APP.weekend && APP.weekend.bonus && cfg.mode !== 'quali' || (APP.weekend && APP.weekend.bonus && !cfg.practice)) race.player.perf.grip *= 1 + APP.weekend.bonus;
  if (SET.livery && SET.livery.on) race.player.driver = Object.assign({}, race.player.driver, { livery: SET.livery, num: SET.livery.num || race.player.driver.num });
  if (SET.helmet && SET.helmet.on) race.player.driver = Object.assign({}, race.player.driver, { helmet: SET.helmet });
  replayReset(race, cfg);
  APP.prompt = null; APP.promptCool = {}; hidePrompt();
  if (race.player.manual) setTimeout(() => toast('Caja manual: ' + KEYNAME(SET.keys.up[0]) + ' sube / ' + KEYNAME(SET.keys.down[0]) + ' baja'), 3000);
  LIFE.u.excite.value = 0.6;
  cleanupPodium(); APP.fireworks = 0; APP.slowmo = 0; APP.trapS = null; APP.holdAsked = false; APP.holdOrder = null; APP.orderLet = null;
  // HUD de tiempos limpio en cada sesión (antes quedaban los sectores de la clasificación)
  document.querySelectorAll('#h-sectors i').forEach(x => x.className = ''); $('#h-last').textContent = '—'; $('#h-best').textContent = '—'; $('#h-time').textContent = '0:00.000'; const hd = $('#h-delta'); if (hd) { hd.textContent = ''; hd.className = ''; } APP.delta = null;
  APP.wreckShown = false; APP.wreckT = null;
  APP.dir = null; APP.gapHist = []; COMM.q = []; COMM.until = 0; const cm = $('#comm'); if (cm) cm.classList.remove('on');
  if (mode !== 'quali' || !APP.qualiLaps || !APP.qualiLaps.length) APP.qInterviewed = false;
  if (cfg.puLoss && race.player) race.player.perf.power *= 1 - cfg.puLoss;
  APP.state = 'race'; APP.paused = false; APP.finishedShown = false; APP.dnfT = null; APP.simRest = false; APP.podium = null; APP.verdicts = []; APP.qualiPending = false; APP.coolT = 0; APP.radioState = {};
  race.timeScale = 1;
  show(null); $('#hud').classList.remove('hidden');
  $('#h-delta').classList.toggle('hidden', mode === 'race');
  $('#tower').classList.toggle('hidden', mode !== 'race');
  $('#boxsel').classList.toggle('hidden', mode !== 'race');
  buildMinimap(T); setBoxComp(APP.boxComp || 'H', true);
  hudLights(0);
  if (mode === 'race' && cfg.kind !== 'scenario') setTimeout(() => radio(`Radio check. ${cfg.laps} vueltas hoy. Largás P${race.player.startPos}. ¡Vamos!`), 900);
  APP.train = null;
  if (mode === 'race' && cfg.kind !== 'scenario' && race.state === 'grid') { try { buildGridCeremony(race); } catch (e) { } }
  if (cfg.kind === 'scenario') setupScenario(race, cfg);
  if (cfg.training) setupTraining(race);
  if (cfg.kind === 'online') netSetupRace(race, cfg);
  telReset(); endDirector(); if (cfg.director) setupDirector(race); APP.poleCounted = false;
  if (cfg.license) setupLicense(race, cfg); else APP.lic = null;
}
function restartSession() { const cfg = APP.cfg; if (APP.online) return; if (cfg) { if (APP.challengeRetry && cfg.kind === 'quick') { APP.challenge = APP.challengeRetry; APP.challengeRetry = null; } cfg.gridOrder = cfg.gridOrderOriginal || cfg.gridOrder; startSession(cfg); } }

/* ---------------- FANTASMA (contrarreloj) ---------------- */
function setupGhost(car) {
  APP.ghostRec = []; APP.ghostMesh = null;
  if (APP.ghost) {
    const m = makeCarMesh(car.team, car.driver);
    m.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.32; o.material.depthWrite = false; } });
    m.userData.blob = null; GFX.scene.add(m); APP.ghostMesh = m; GFX.world.add(m);
  }
}
function updateGhost(race, car) {
  if (race.mode !== 'tt') return;
  const t = race.time - car.lapStart;
  if (car.lap >= 1) { if (!APP.ghostRec.length || t - APP.ghostRec[APP.ghostRec.length - 1][0] >= 0.05) APP.ghostRec.push([+t.toFixed(3), +car.x.toFixed(2), +(car.y || 0).toFixed(2), +car.z.toFixed(2), +car.h.toFixed(3)]); }
  const g = APP.ghost, m = APP.ghostMesh;
  if (g && m && g.f && g.f.length > 1) {
    const fr = g.f; let i = Math.min(fr.length - 1, Math.floor(t / 0.05));
    while (i > 0 && fr[i][0] > t) i--; while (i < fr.length - 1 && fr[i + 1][0] <= t) i++;
    const a = fr[i], b = fr[Math.min(fr.length - 1, i + 1)], u = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 0;
    m.visible = car.lap >= 1;
    m.position.set(lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)); m.rotation.y = a[4] + wrapAngle(b[4] - a[4]) * u;
    // delta contra el fantasma: tiempo del fantasma al mismo s
    APP.delta = null; if (car.lap >= 1 && g.s && g.s.length > 2 && car.s > 30 && car.s < race.T.L - 30) { let j = 0; const s = car.s; while (j < g.s.length - 1 && g.s[j + 1][1] < s) j++; APP.delta = t - g.s[j][0]; }
  }
}

/* ---------------- BOXES / CONTROLES EN CARRERA ---------------- */
function setBoxComp(c, silent) {
  APP.boxComp = c; const r = APP.race;
  const tc = $('#t-comp'); if (tc) { tc.textContent = c; tc.style.color = COMPOUNDS[c].color; }
  $$('#boxsel button').forEach(b => b.classList.toggle('on', r && r.player && r.player.boxReq && b.dataset.c === c));
  $$('#boxsel button').forEach(b => b.style.borderColor = b.dataset.c === c ? COMPOUNDS[c].color : '');
  if (r && r.player && r.player.boxReq) { r.player.boxReq = c; }
  if (!silent) toast('Neumático para el box: ' + COMPOUNDS[c].name);
}
$$('#boxsel button').forEach(b => b.addEventListener('click', () => { const r = APP.race; if (!r) return; APP.boxComp = b.dataset.c; if (r.player.boxReq === b.dataset.c) r.player.boxReq = null; else r.player.boxReq = b.dataset.c; setBoxComp(b.dataset.c, true); toast(r.player.boxReq ? `📢 Box esta vuelta: ${COMPOUNDS[b.dataset.c].name}` : 'Parada cancelada'); }));
function toggleBox() {
  const tb = $('#t-box'); setTimeout(() => { const r2 = APP.race; if (tb && r2 && r2.player) tb.classList.toggle('on', !!r2.player.boxReq); }, 0);
  const r = APP.race; if (!r || r.mode !== 'race' || !r.player || r.player.finished) return;
  const p = r.player; if (p.pit) return;
  p.boxReq = p.boxReq ? null : APP.boxComp; setBoxComp(APP.boxComp, true);
  toast(p.boxReq ? `📢 Box esta vuelta: ${COMPOUNDS[p.boxReq].name}` : 'Parada cancelada');
  if (p.boxReq) radio('Entendido, te esperamos en boxes. Gomas ' + COMPOUNDS[p.boxReq].name.toLowerCase() + '.');
}
function resetPlayer() {
  const r = APP.race; if (!r || !r.player || r.player.pit) return;
  const p = r.player;
  if (p.speed > 6) { toast('Frená para volver a la pista (R)'); return; }
  r.resetPlayer(p); toast(r.mode !== 'race' && p.lap >= 1 ? '↺ De vuelta en la pista · esta vuelta no cuenta' : '↺ De vuelta en la pista');
}
function cycleCam() { const i = CAM_MODES.indexOf(CAM.mode); CAM.mode = CAM_MODES[(i + 1) % CAM_MODES.length]; CAM.init = false; const el = $('#h-cam'); el.textContent = '🎥 ' + CAM_NAMES[CAM.mode]; el.style.opacity = 1; clearTimeout(el.h); el.h = setTimeout(() => el.style.opacity = 0, 1500); }
function togglePause() {
  $('#p-restart').classList.toggle('hidden', !!APP.online); $('#p-replay').classList.toggle('hidden', !!APP.online); $('#p-photo').classList.toggle('hidden', !!APP.online);
  if (APP.state === 'race' && APP.online) toast('🌐 Online la carrera sigue: mientras estés en pausa, tu auto lo maneja la IA');
  if (APP.state === 'race') { APP.state = 'paused'; show('pause'); refreshHints(); navFocus(null); speechSynthesis && speechSynthesis.pause && speechSynthesis.pause(); }
  else if (APP.state === 'paused') { APP.state = 'race'; show(null); speechSynthesis && speechSynthesis.resume && speechSynthesis.resume(); }
}
$('#p-resume').onclick = () => togglePause();
$('#p-replay').onclick = () => openReplay();
$('#p-photo').onclick = () => openPhoto();
$('#p-tel').onclick = () => openTelemetry();
$('#p-restart').onclick = () => { show(null); restartSession(); };
$('#p-settings').onclick = () => { APP.settingsBack = 'pause'; renderSettings(); show('settings'); };
$('#p-quit').onclick = () => {
  const r = APP.race;
  if (APP.online) { if (NET.role === 'host' && NET.players.length > 1 && !confirm('Sos el host: si abandonás se termina la carrera para todos. ¿Abandonar?')) return; netLeave(); return goMenu(); }
  if (r && r.mode === 'race' && APP.cfg.kind === 'career') {
    // abandonar en carrera de campeonato = abandono
    r.player.retired = true; r.player.retireReason = 'Abandonó';
    APP.state = 'race'; show(null); APP.simRest = true;
  } else if (r && r.mode === 'quali' && APP.weekend && (APP.cfg.practice || /^q[123]$/.test(APP.weekend.stage))) { APP.state = 'race'; show(null); showQualiResults(); } // fin de semana: termina solo esta sesión (antes salteaba Q1-Q3 y la sprint)
  else if (r && r.mode === 'quali' && APP.cfg.next === 'race') { APP.state = 'race'; show(null); endQuali(true); }
  else goMenu();
};

/* ---------------- MENSAJES / RADIO ---------------- */
function showMsg(big, small, ms, color) {
  const el = $('#h-msg'); el.innerHTML = `<div class="m" style="${color ? 'color:' + color : ''}">${big}${small ? '<small>' + small + '</small>' : ''}</div>`;
  clearTimeout(showMsg.h); showMsg.h = setTimeout(() => el.innerHTML = '', ms || 2000);
}
function radio(txt, speak) {
  if (!SET.radio && speak !== true) return;
  const b = $('#h-radio'); $('#h-radiotxt').textContent = txt; b.classList.remove('hidden');
  clearTimeout(radio.h); radio.h = setTimeout(() => b.classList.add('hidden'), 5500);
  if (speak !== false) AUDIO.say(txt);
}
function ticker(txt, color) {
  const el = $('#ticker'); if (!el) return;
  const now = performance.now(); if (now - (ticker.last || 0) < 2500) return; ticker.last = now;
  el.innerHTML = `<span style="border-left:4px solid ${color || '#e10600'}">${txt}</span>`; el.classList.add('on');
  clearTimeout(ticker.h); ticker.h = setTimeout(() => el.classList.remove('on'), 3200);
}
function flash() { const f = $('#flash'); if (!f) return; f.style.transition = 'none'; f.style.opacity = 0.45; requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; }); }
function hudLights(n, show) {
  const el = $('#h-lights'); el.classList.toggle('hidden', !show);
  el.querySelectorAll('i').forEach((l, k) => l.classList.toggle('on', k < n));
  if (GFX.lights) GFX.lights.forEach((pair, k) => pair.forEach(m => m.material.color.set(k < n ? '#ff1a1a' : '#2a0505')));
}

/* ---------------- EVENTOS DE LA SIMULACIÓN ---------------- */
function handleEvents(race) {
  const p = race.player;
  for (const e of race.events) {
    switch (e.type) {
      case 'light': hudLights(e.n, true); AUDIO.beep(620, 0.25, 0.18); break;
      case 'go': comment('¡Se apagan las luces y arranca la carrera!', 1); hudLights(0, false); showMsg('¡LUCES FUERA!', '', 1500, '#22c55e'); LIFE.u.excite.value = 1; AUDIO.announce('¡Y se apagan las luces!'); break;
      case 'overtake': {
        if (e.pos <= 10 || Math.abs(e.pos - p.pos) <= 3) ticker(`${e.car.driver.short} pasa a ${e.victim.driver.short} · P${e.pos}`, e.car.team.c1);
        if (e.pos <= 3 && race.time - race.goT > 20) comment(e.pos === 1 ? `¡Cambio de líder! ${e.car.driver.short} se pone adelante de ${e.victim.driver.short}.` : `${e.car.driver.short} pasa a ${e.victim.driver.short} y sube al P${e.pos}.`, e.pos === 1 ? 2 : 1);
        let dmin = 1e9; for (const st of LIFE.stands) dmin = Math.min(dmin, Math.hypot(st.x - e.car.x, st.z - e.car.z)); if (dmin < 200) LIFE.u.excite.value = Math.min(1, LIFE.u.excite.value + 0.5);
        break;
      }
      case 'impact': {
        const fx = GFX.fx; const n = Math.min(40, 6 + e.v * 3);
        for (let k = 0; k < n; k++) emit(fx.sparks, e.x, (e.car.y || 0) + 0.3, e.z, (Math.random() - 0.5) * 10 + e.car.vx * 0.6, Math.random() * 5, (Math.random() - 0.5) * 10 + e.car.vz * 0.6, 0.4 + Math.random() * 0.5);
        if (e.v > 7) for (let k = 0; k < Math.min(10, e.v * 0.6); k++) emit(fx.smoke, e.x + (Math.random() - 0.5) * 1.5, (e.car.y || 0) + 0.4, e.z + (Math.random() - 0.5) * 1.5, e.car.vx * 0.2 + (Math.random() - 0.5) * 3, 0.5 + Math.random(), e.car.vz * 0.2 + (Math.random() - 0.5) * 3, 1.2 + Math.random(), 1.3);
        if (e.v > 6) for (let k = 0; k < 8; k++) emit(fx.debris, e.x, (e.car.y || 0) + 0.4, e.z, (Math.random() - 0.5) * 8 + e.car.vx * 0.5, 2 + Math.random() * 4, (Math.random() - 0.5) * 8 + e.car.vz * 0.5, 1.2);
        const involved = e.car === p || e.other === p;
        if (involved) { AUDIO.impact(e.v); CAM.shake = Math.min(1, e.v * 0.05); rumble(Math.min(1, e.v / 12), 0.6, 200 + e.v * 20); if (e.v > 4 && SET.fx2) flash(); }
        else { const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < 120) AUDIO.impact(e.v * 30 / (d + 30)); }
        break;
      }
      case 'shift': if (e.car === p) { AUDIO.shift(); if (!e.up && p.rpm > 8000 && Math.random() < 0.6) AUDIO.pop(1 + (Math.random() * 3 | 0)); } break;
      case 'pos': if (race.state === 'run' && race.time - race.goT > 3) { if (e.to < e.from) showMsg(`P${e.to}`, '▲ posición ganada', 1200, '#22c55e'); else showMsg(`P${e.to}`, '▼ posición perdida', 1200, '#ff6b6b'); } break;
      case 'sector': {
        const cls = e.overall ? 'p' : e.pb ? 'g' : 'y';
        const s = $$('#h-sectors i'); if (e.n === 0) s.forEach(x => x.className = ''); s[e.n].className = cls;
        break;
      }
      case 'lap': onPlayerLap(race, e); break;
      case 'fastest': if (race.mode === 'race' && e.car.lapTimes.length > 0 && race.time - race.goT > 30) { showMsg('⏱ VUELTA RÁPIDA', `${e.car.driver.short} · ${fmtT(e.t)}`, 1800, '#c084fc'); comment(`Vuelta más rápida para ${e.car.driver.short}: ${fmtT(e.t)}.`); } break;
      case 'lastLap': { const L0 = (race.order || [])[0]; if (L0) comment(`Última vuelta. ${L0.driver.short} lidera${race.order[1] ? ` con ${Math.max(0, (race.order[1].gap || 0) - (L0.gap || 0)).toFixed(1)} s sobre ${race.order[1].driver.short}` : ''}.`, 1); }
        showMsg('ÚLTIMA VUELTA', '', 1800, '#fff'); radio('Última vuelta. ¡Dale todo lo que tenés!'); break;
      case 'chequered': if (e.car !== p) showMsg(raceFlagHTML('chk') + ' BANDERA A CUADROS', `Gana ${e.car.driver.short}`, 2500); AUDIO.cheer(); break;
      case 'finish': onPlayerFinish(race); break;
      case 'pitIn': if (e.car.pit && e.car.pit.dt) { showMsg('⚖ STOP & GO', 'Parás 10 s en tu box · no se cambian gomas ni se repara nada', 2500, '#ff8a00'); } else showMsg('PIT LANE', 'Limitador de velocidad', 1500, '#38bdf8'); break;
      case 'pitStop': { const d = Math.hypot(e.car.x - GFX.camera.position.x, e.car.z - GFX.camera.position.z); if (d < 120) AUDIO.airGuns(clamp(30 / (d + 10), 0.1, 1)); if (e.t > 4.2 && e.car !== p) comment(`Parada lenta para ${e.car.driver.short}: ${e.t.toFixed(1)} s detenido.`); else if (e.car.pos <= 3 && e.car !== p) comment(`${e.car.driver.short} entra a boxes desde el P${e.car.pos}.`); }
        if (e.car === p && e.sg) setTimeout(() => showMsg('⚖ STOP & GO · 10 s', 'Nadie toca el auto', 2500, '#ff8a00'), 10);
        else if (e.car === p) setTimeout(() => showMsg(`PARADA ${e.t.toFixed(1)} s`, `${COMPOUNDS[e.car.pit ? e.car.pit.comp : e.car.tyre].name}${e.car.wing > 0.05 ? ' + alerón nuevo' : ''}`, 2200, '#38bdf8'), 10); break;
      case 'pitOut': setBoxComp(APP.boxComp, true); radio(`Buena parada. Salís P${p.pos}. Cuidá los neumáticos la primera vuelta.`); break;
      case 'damage': if (e.car === p && e.parts && e.parts.length) showMsg(e.heavy ? '💥 ACCIDENTE' : '⚠ DAÑO', e.parts.join(' · '), e.heavy ? 3200 : 2200, e.heavy ? '#ff3b30' : '#ff8a00');
        if (e.car === p && e.heavy && e.parts.length) { APP.radioState.dmg = race.time; radio(/rueda/.test(e.parts[0]) ? '¡Perdimos la rueda! Abandono, estacioná donde puedas.' : 'Golpe muy fuerte. ' + e.parts.join(', ') + '. Box, box, box.', true); break; }
        if (race.time - (APP.radioState.dmg || -99) > 15) { APP.radioState.dmg = race.time; radio(e.wing > 0.5 ? 'Daño importante en el alerón delantero, vas a perder agarre. Entrá a boxes con P y lo cambiamos, o seguí si preferís arriesgar.' : 'Vemos algo de daño en el alerón. El auto está bien, podés seguir.'); } break;
      case 'debris': spawnDebris(e.car, e.part); break;
      case 'formation':
        if (e.on) { const lead = race.fOrder && race.fOrder[0] === p; showMsg('VUELTA DE FORMACIÓN · todavía no es la largada', lead ? 'Vas primero: marcás vos el ritmo y el resto te sigue · al volver a la grilla se encienden las luces' : 'Seguí la fila, calentá gomas y frenos · al volver a la grilla se encienden las luces', 5000, '#ffd400'); setTimeout(() => { if (APP.race === race && race.state === 'formation') { APP.prompt = null; askPrompt('skipf', 'Vuelta de formación en curso. ¿Querés saltearla e ir directo a la grilla?', 'Saltear', 'Hacer la vuelta', () => { if (race.state === 'formation') race.endFormation(); }, () => { }, 20); } }, 4500); }
        else { flash(); showMsg('GRILLA FORMADA', 'Atento a las luces…', 2200, '#fff'); }
        break;
      case 'jumpStart': if (e.car === p) { showMsg('⚠ SALIDA EN FALSO', 'Te moviste antes de que se apaguen las luces · +5 s', 3000, '#ff4d4d'); radio('¡Salida en falso! Nos van a dar cinco segundos.'); } break;
      case 'formationPass': if (e.car === p) { showMsg('⚠ NO SE ADELANTA', `Devolvé el lugar a ${e.other.driver.short} o te penalizan`, 2500, '#ff8a00'); } break;
      case 'fuelOut': if (e.car === p) { showMsg('⛽ SIN COMBUSTIBLE', 'El auto se apaga…', 3500, '#ff4d4d'); radio('¡Nos quedamos sin nafta! Lo siento, se terminó.', true); APP.dnfT = performance.now() + 4000; } break;
      case 'failure': if (e.car === p) {
        const F = { gearbox: ['FALLA DE CAJA', 'Perdiste 7ª y 8ª marcha', 'Problema de caja: no tenés séptima ni octava. Manejá con lo que hay.'], hyd: ['FALLA HIDRÁULICA', 'Dirección pesada · sin DRS', 'Perdemos presión hidráulica: la dirección va a estar lenta y no hay DRS.'], mguk: ['FALLA DEL MGU-K', 'Sin ERS · menos potencia', 'Se murió el MGU-K: sin batería eléctrica, vas a perder tiempo en las rectas.'], brakes: ['FALLA DE FRENOS', 'Frenada más débil · tira a un lado', 'Problema en los frenos traseros. Frená antes y con cuidado.'] }[e.type];
        showMsg('🔧 ' + F[0], F[1], 3500, '#ff8a00'); radio(F[2], true); } break;
      case 'blueIgnored': if (e.car === p) { showMsg(raceFlagHTML('b') + ` BANDERA AZUL IGNORADA ${Math.min(e.n, 3)}/3`, e.n >= 3 ? 'Penalización de 5 s' : 'A la tercera te penalizan', 2500, '#38bdf8'); } break;
      case 'teamOrderDone': if (e.by === p) radio(`${e.car.driver.short} te dejó pasar. ¡Aprovechalo!`); else if (e.car === p) radio('Gracias por dejarlo pasar, buen trabajo de equipo.'); break;
      case 'wheelOff': {
        spawnWheel(e.car, e.wheel, e.kmh);
        if (e.car === p) { showMsg('¡PERDISTE UNA RUEDA!', 'Abandono obligatorio · se terminó la carrera', 4000, '#ff3b30'); radio('¡Se salió la rueda! Estacioná el auto, se terminó la carrera para nosotros.', true); rumble(1, 1, 700); }
        else { const dd = Math.hypot(e.car.x - p.x, e.car.z - p.z); if (dd < 300) ticker(`${raceFlagHTML('y')} ¡${e.car.driver.short} perdió una rueda!`, '#ffd400'); }
        break;
      }
      case 'heavyHit': {
        const cm = GFX.cars.get(e.car);
        if (cm) { const u = cm.userData, k = Math.min(1, e.kmh / 170); u.hopV = Math.max(u.hopV, 1 + k * 4.5); u.hopRollV += (Math.random() - 0.5) * 3.5 * k + e.side * 2 * k; u.hopPitchV += (e.zone === 'front' ? 2.5 : e.zone === 'rear' ? -2.5 : (Math.random() - 0.5) * 2) * k; }
        spawnParts(e.car, 'shards', e.kmh);
        if (e.nose) spawnParts(e.car, 'nose', e.kmh);
        if (e.rwing) spawnParts(e.car, 'rw', e.kmh);
        for (let k = 0; k < 6 + e.kmh / 12; k++) emit(GFX.fx.smoke, e.car.x + (Math.random() - 0.5) * 2, (e.car.y || 0) + 0.4, e.car.z + (Math.random() - 0.5) * 2, e.car.vx * 0.2 + (Math.random() - 0.5) * 4, 0.6 + Math.random(), e.car.vz * 0.2 + (Math.random() - 0.5) * 4, 1.6 + Math.random(), 1.5);
        if (e.car === p) {
          AUDIO.impact(Math.min(30, e.kmh / 4)); CAM.shake = 1; rumble(1, 1, 500); if (SET.fx2) flash();
          // cámara lenta un instante en los golpes grandes
          if (e.kmh > 85 && !APP.finishedShown) { race.timeScale = 0.3; APP.slowmo = performance.now() + 1300; }
        }
        break;
      }
      case 'red':
        if (e.on) { $('#vsc').classList.remove('hidden'); showMsg(raceFlagHTML('r') + ' BANDERA ROJA', 'Carrera neutralizada · bajá a velocidad de seguridad', 4000, '#ff3b30'); radio('¡Bandera roja, bandera roja! Varios autos accidentados. Bajá mucho la velocidad, no se adelanta.'); AUDIO.announce && AUDIO.announce('Bandera roja'); }
        else { showMsg(raceFlagHTML('g') + ' SE REANUDA LA CARRERA', '¡Bandera verde!', 2500, '#22c55e'); radio('Pista despejada. ¡Verde, verde, verde! A fondo.'); setTimeout(() => $('#vsc').classList.add('hidden'), 400); }
        break;
      case 'meatball': if (e.car === p) { showMsg(raceFlagHTML('mb') + ' BANDERA NEGRA Y NARANJA', 'Daño peligroso: entrá a boxes (2 vueltas)', 3500, '#ff8a00'); radio('Bandera negra y naranja. El auto no es seguro, box esta vuelta o nos descalifican.'); } break;
      case 'scIn': showMsg('SAFETY CAR ENTRA ESTA VUELTA', 'Preparate para la relargada · todavía no se adelanta', 3000, '#ffd400'); radio('Safety car in this lap. Calentá gomas y prepará la relargada, no pases hasta la línea.'); break;
      case 'vsc':
        if (e.silent) break;
        if (e.sc) {
          if (e.on) { $('#vsc').classList.remove('hidden'); showMsg('🚓 SAFETY CAR', 'Prohibido adelantar · formá fila detrás del auto de seguridad', 3500, '#ffd400'); radio('Safety car, safety car. No adelantes a nadie y alcanzá la fila. Si querés parar, es el momento.'); }
          else { showMsg(raceFlagHTML('g') + ' ¡RELARGADA!', 'El Safety Car entró a boxes · ¡verde!', 2500, '#22c55e'); radio('Safety car adentro. ¡Verde, verde, verde!'); setTimeout(() => $('#vsc').classList.add('hidden'), 400); }
          break;
        }
        if (e.on) { $('#vsc').classList.remove('hidden'); showMsg('VIRTUAL SAFETY CAR', race.ghostSC ? 'Quedate detrás del auto fantasma gris (delta) · prohibido adelantar' : 'Respetá el delta · prohibido adelantar', 3000, '#ffd400'); radio('VSC, VSC. Bajá el ritmo y respetá el delta. Si querés parar, es buen momento.'); }
        else { showMsg('VSC TERMINADO', raceFlagHTML('g') + ' ¡Bandera verde!', 2000, '#22c55e'); radio('Termina el VSC. ¡Verde, verde, vamos!'); setTimeout(() => $('#vsc').classList.add('hidden'), 400); }
        break;
      case 'investigation':
        if (e.car === p) { radio({ limits: 'Ojo, nos están investigando por límites de pista.', collision: 'Los comisarios están mirando el toque. Esperamos la decisión.', crash: '¿Estás bien? Los comisarios están evaluando el accidente.', vsc: 'Te pasaste del delta del VSC, lo están investigando.' }[e.kind] || 'Estamos bajo investigación.'); }
        else if (e.kind !== 'limits') ticker(`🔍 Investigación: ${e.car.driver.short} · ${e.label}`, '#a3a3a3');
        break;
      case 'verdict':
        if (e.car === p) {
          APP.verdicts.push({ text: e.text, result: e.result, until: performance.now() + 5000 });
          if (e.result === 'pen') { showMsg(`PENALIZACIÓN +${e.secs} s`, e.text.replace(/^\+\d+ s · /, '') + (e.sl ? ` · ${e.sl} punto${e.sl > 1 ? 's' : ''} de superlicencia` : ''), 3000, '#ff4d4d'); radio(`Nos dieron ${e.secs} segundos de penalización. ${e.text.replace(/^\+\d+ s · /, '')}.`); }
          else if (e.result === 'dt') { showMsg('⚖ STOP & GO 10 s', e.text.replace('STOP & GO 10 s · ', '') + ' · 3 puntos de superlicencia', 4000, '#ff4d4d'); radio('Nos dieron un stop and go de diez segundos. Tenés que entrar a boxes en las próximas tres vueltas. Apretá box cuando quieras.'); }
          else if (e.result === 'dsq') { showMsg(raceFlagHTML('k') + ' DESCALIFICADO', e.text.replace('DESCALIFICADO · ', ''), 4500, '#ff4d4d'); radio('Bandera negra. Nos descalificaron, entrá a boxes.'); APP.dnfT = performance.now() + 5000; }
          else if (e.result === 'warn') { showMsg((/3\/3/.test(e.text) ? raceFlagHTML('bw') + ' ' : '⚠ ') + 'LÍMITES DE PISTA', e.text, 2000, '#ffd400'); if (/3\/3/.test(e.text)) radio('Bandera blanca y negra. Una más y te penalizan.'); }
          else if (e.result === 'deleted') { showMsg('TIEMPO BORRADO', 'Límites de pista', 2200, '#ff6b6b'); if (race.mode === 'quali' && APP.qualiPending) { APP.qualiPending = false; APP.qualiLaps = APP.qualiLaps || []; APP.qualiLaps.push(Infinity); setTimeout(() => showQualiResults(), 1500); } if (race.mode === 'tt') APP.ttPending = null; }
          else if (e.result === 'ok') { showMsg('✔ SIN ACCIÓN', e.text, 1800, '#22c55e'); }
        } else if (e.result === 'pen' || e.result === 'dsq' || e.result === 'dt') { ticker(`⚖ ${e.car.driver.short}: ${e.text}`, '#b91c1c'); if (e.result !== 'pen' || e.secs >= 10) comment(`Sanción para ${e.car.driver.short}: ${e.text.toLowerCase()}.`); }
        break;
      case 'giveBack': if (e.car === p) { showMsg('DEVOLVÉ LA POSICIÓN', e.victim ? `Dejá pasar a ${e.victim.driver.short} (10 s)` : 'Tenés 10 segundos', 3000, '#ffd400'); radio(`Ganaste la posición fuera de pista. Devolvela${e.victim ? ' a ' + e.victim.driver.short : ''} o nos sancionan.`); } break;
      case 'crashHit': showMsg('💥 ¡ACCIDENTE!', `Golpe a ${Math.round(e.kmh)} km/h · los comisarios evalúan los daños`, 3500, '#ff4d4d'); CAM.shake = 1; rumble(1, 1, 700); break;
      case 'tlWarn': showMsg('⚠ LÍMITES DE PISTA', `Advertencia ${e.n} de 3`, 1600, '#ffd400'); if (e.n === 3) radio('Última advertencia por límites de pista. Otra más y te penalizan.'); break;
      case 'penalty':
        if (e.car === p) { showMsg(`PENALIZACIÓN +${e.s} s`, e.why, 2600, '#ff4d4d'); radio(`Nos dieron ${e.s} segundos de penalización por ${e.why}.`); }
        else ticker(`⚖ ${e.car.driver.short}: +${e.s} s (${e.why})`, '#b91c1c');
        break;
      case 'blue': showMsg(raceFlagHTML('b') + ' BANDERA AZUL', `Dejá pasar a ${e.car.driver.short}`, 2000, '#38bdf8'); break;
      case 'bigCrash': if (e.car !== p) comment(`¡Accidente fuerte de ${e.car.driver.short}! ${e.dsq ? 'Los comisarios lo descalifican.' : 'Se terminó su carrera.'}`, 2);
        if (e.car === p && !e.dsq) { showMsg('💥 ABANDONO', `Daño irreparable · ${Math.round(e.kmh)} km/h`, 4500, '#ff4d4d'); radio('El auto está destruido, se terminó la carrera para nosotros.'); APP.dnfT = performance.now() + 5000; } break;
      case 'retire': if (e.car === p && !p.dsq && race.mode === 'race' && APP.dnfT == null && !APP.simRest) { showMsg('💥 ABANDONO', e.why, 4000, '#ff4d4d'); APP.dnfT = performance.now() + 4500; break; }
        if (e.car !== p) comment(`Abandono de ${e.car.driver.short}: ${String(e.why || '').toLowerCase()}.`);
        ticker(`${raceFlagHTML('y')} Abandono de ${e.car.driver.short} (${e.why})`, '#ffd400'); showMsg('ABANDONO', `${e.car.driver.short} · ${e.why}`, 2000, '#aaa'); break;
      case 'aqua': if (e.car === p) { showMsg('💧 AQUAPLANING', 'Charco: el auto flota · no frenes ni gires de golpe', 1400, '#38bdf8'); rumble(0.5, 1, 350); CAM.shake = Math.max(CAM.shake, 0.35); } break;
      case 'blister': if (e.car === p) { showMsg('⚠ AMPOLLAS EN LOS NEUMÁTICOS', 'Gomas recalentadas: pierden agarre y se gastan más rápido', 2600, '#f59e0b'); radio('Tenemos ampollas en las gomas. Menos derrapes, cuidá la temperatura o vas a perder ritmo.'); } break;
      case 'flatspot': if (e.car === p) { showMsg('⚠ PLANO EN EL NEUMÁTICO', 'Bloqueaste la rueda: vibración y menos agarre hasta cambiar gomas', 2600, '#f59e0b'); radio('Vemos un plano en la delantera por el bloqueo. Va a vibrar; si empeora, entramos.'); } break;
      case 'wxMiss': radio('Buenas noticias: esa nube pasó de largo. Por ahora no llueve, seguimos con lisos.'); comment('La lluvia que mostraba el radar pasó de largo.'); break;
      case 'wxSoon': comment(`El radar muestra lluvia en unos ${Math.max(1, Math.round(e.secs / 60))} minutos (${e.prob}%).`);
        radio(e.secs <= 60 ? `Lluvia inminente, en menos de un minuto.${e.heavy ? ' Va a llover fuerte.' : ''} Pensá en los intermedios.` : `El radar muestra lluvia en unos ${Math.round(e.secs / 60)} minutos. Probabilidad ${e.prob} por ciento.`); break;
      case 'rainStart': comment(e.part ? `Empieza a llover, pero solo en el sector ${e.sec}.` : 'Empieza a llover en todo el circuito.', 1); if (e.part) { radio(`Llueve en el sector ${e.sec}. El resto del circuito sigue seco por ahora: ojo al entrar a esa zona.`); break; } radio(e.heavy ? 'Empieza a llover fuerte. Cuidado con el agarre y pensá en los intermedios.' : 'Empiezan a caer gotas en algunos sectores. Atento al agarre.'); break;
      case 'rainStop': radio('Paró de llover. La pista se va a ir secando de a poco; cuando aparezca la línea seca, lisos.'); break;
      case 'limits': showMsg('VUELTA INVALIDADA', 'Límites de pista', 1500, '#ff6b6b'); break;
      case 'reset': break;
      case 'launch': if (e.car === p) { const t = { perfect: ['🚀 ¡LARGADA PERFECTA!', '#22c55e'], good: ['👍 Buena largada', '#eab308'], bog: ['😬 SE AHOGÓ EL MOTOR', '#60a5fa'], spin: ['🔥 PATINARON LAS RUEDAS', '#ef4444'] }[e.q]; if (t) showMsg(t[0], e.q === 'perfect' || e.q === 'good' ? 'Vueltas justas al soltar el embrague' : e.q === 'bog' ? 'Pocas vueltas al soltar el embrague' : 'Demasiadas vueltas al soltar el embrague', 1800, t[1]); if (e.q === 'perfect') rumble(0.4, 0.8, 300); try { achEvent('launch', { q: e.q }); } catch (x) { } } break;
      case 'pitRelease': if (e.car === p) { if (e.unsafe) { achEvent('unsafe'); showMsg('⚠ SUELTA INSEGURA', 'Saliste antes de la luz verde · +5 s', 2500, '#ef4444'); radio('¡Esperá la luz verde! Nos van a sancionar por la suelta insegura.'); } else if (!e.auto) { const r = e.react; showMsg(r < 0.25 ? '⚡ ¡SALIDA RELÁMPAGO!' : 'Salida del box', 'Reacción ' + r.toFixed(2) + ' s', 1600, r < 0.25 ? '#22c55e' : r < 0.6 ? '#eab308' : '#ff9f43'); try { achEvent('pitReact', { r }); } catch (x) { } } } break;
    }
  }
}
function onPlayerLap(race, e) {
  try { telLap(race, e); statsLap(race, e); } catch (x) { }
  if (APP.lic) return;
  try { tvLapCompare(race, race.player); } catch (x) { }
  const p = race.player;
  if (race.mode === 'race') {
    showMsg(fmtT(e.t), e.pb ? 'Mejor vuelta personal' : `Vuelta ${e.lap}`, 1600, race.fastest.car === p && race.fastest.t === e.t ? '#c084fc' : e.pb ? '#22c55e' : '#ffd400');
    { const o = race.order || race.cars, a = o[p.pos - 2], b = o[p.pos]; (APP.gapHist = APP.gapHist || []).push({ lap: e.lap, t: e.t, ga: a && a.gap != null && p.gap != null ? p.gap - a.gap : null, gb: b && b.gap != null && p.gap != null ? b.gap - p.gap : null, na: a ? a.driver.short : '', nb: b ? b.driver.short : '' }); }
    engineerLapRadio(race);
  } else {
    const valid = e.valid;
    showMsg(fmtT(e.t), valid ? (e.pb ? '¡Mejor vuelta!' : 'Vuelta completada') : 'Vuelta inválida', 2200, valid ? (e.pb ? '#c084fc' : '#ffd400') : '#ff6b6b');
    if (race.mode === 'tt' && APP.train) { trainLapSummary(); return; }
    if (race.mode === 'tt') {
      const key = 'tt_' + race.T.def.id, best = LS.get(key, null);
      if (e.pending) showMsg(fmtT(e.t), '🔍 Vuelta en revisión por límites de pista…', 3000, '#ffd400');
      if (valid && !e.pending && (!best || e.t < best.t - 1e-4)) {
        LS.set(key, { t: e.t, d: p.driver.short });
        // guardar fantasma (cuadros + mapa s->t para delta)
        const fr = APP.ghostRec.filter(f => f[0] <= e.t + 0.1);
        if (fr.length < 10) { APP.ghostRec = []; return; }
        const sm = []; for (const f of fr) { const i = locate(race.T, f[1], f[3], null); sm.push([f[0], i * DS]); }
        const mono = []; for (const x of sm) { if (x[1] > race.T.L - 40 && x[0] < 10) continue; if (!mono.length || x[1] >= mono[mono.length - 1][1]) mono.push(x); }
        APP.ghost = { t: e.t, f: fr, s: mono };
        LS.set('ghost_' + race.T.def.id, APP.ghost);
        if (!APP.ghostMesh) setupGhost(p);
        radio(best ? `¡Nuevo récord! Mejoraste por ${(best.t - e.t).toFixed(3)} segundos.` : '¡Primer tiempo registrado! Ahora tenés un fantasma para batir.'); if (best) achEvent('ttRecord');
      }
      if (valid && !e.pending && APP.codeChal && APP.codeChal.track === race.T.def.id && QS.ghostSrc === 'imp' && !APP.codeChal.won && e.t < APP.codeChal.t) { APP.codeChal.won = true; showMsg('🔗 ¡LE GANASTE!', `Mejoraste el ${fmtT(APP.codeChal.t)} de ${APP.codeChal.who}`, 3500, '#22c55e'); radio(`¡Le ganaste a ${APP.codeChal.who}! Mandale tu tiempo.`); achEvent('codeWin'); }
      APP.ghostRec = []; APP.delta = null;
    } else if (race.mode === 'quali') {
      if (e.pending) { APP.qualiPending = true; showMsg(fmtT(e.t), '🔍 Vuelta en revisión por límites de pista…', 3000, '#ffd400'); return; }
      APP.qualiLaps = APP.qualiLaps || []; APP.qualiLaps.push(valid ? e.t : Infinity);
      setTimeout(() => showQualiResults(), 1200);
    }
  }
}
/* ---------- Radio de estrategia: el ingeniero propone, vos elegís (A / B) ---------- */
function hidePrompt() { const el = $('#prompt'); if (el) el.classList.add('hidden'); }
function askPrompt(id, text, a, b, onA, onB, secs) {
  const race = APP.race; if (!race || APP.prompt) return false;
  APP.promptCool = APP.promptCool || {}; if ((APP.promptCool[id] || -1e9) > race.time) return false;
  APP.prompt = { id, a, b, onA, onB, until: performance.now() + (secs || 14) * 1000 };
  const el = $('#prompt'); el.classList.remove('hidden');
  el.innerHTML = `<div class="pt">📻 ${text}</div><div class="pb"><button data-k="a"><span data-act="stratA"></span>${INPUT.dev === 'pad' ? padGlyph('b14') : ''} ${a}</button><button data-k="b"><span data-act="stratB"></span>${INPUT.dev === 'pad' ? padGlyph('b15') : ''} ${b}</button></div>`;
  el.querySelectorAll('button').forEach(bt => bt.onclick = () => answerPrompt(bt.dataset.k));
  refreshHints(); radio(text);
  return true;
}
function answerPrompt(k) {
  const P = APP.prompt; if (!P) return; APP.prompt = null; hidePrompt(); AUDIO.click();
  try { (k === 'a' ? P.onA : P.onB)(); } catch (e) { }
}
function strategyTick(race) {
  const p = race.player; if (!p || p.finished || p.retired || race.mode !== 'race' || race.state !== 'run') return;
  if (APP.prompt && performance.now() > APP.prompt.until) { const id = APP.prompt.id; APP.prompt = null; hidePrompt(); APP.promptCool[id] = race.time + 30; }
  if (APP.prompt || p.pit || p.boxReq) return;
  const cool = (id, s) => APP.promptCool[id] = race.time + s, L = race.T.refLap, lapsLeft = race.laps - p.lap + 1 - p.s / race.T.L;
  const box = c => { APP.boxComp = c; setBoxComp(c, true); if (!p.boxReq) toggleBox(); };
  const C = COMPOUNDS[p.tyre], wet = race.wetness;
  const best = ['S', 'M', 'H'].filter(k => race.lifeLaps(k) * 0.92 >= lapsLeft)[0] || 'H';
  // lluvia / pista que se seca
  if (!C.wet && wet > 0.36) { const w = wet > 0.72 ? 'W' : 'I'; if (askPrompt('wet', `La pista está mojada (${Math.round(wet * 100)}%). Plan A: box por ${COMPOUNDS[w].name.toLowerCase()}. Plan B: aguantar con lisos.`, 'Box ' + COMPOUNDS[w].name, 'Aguantar', () => box(w), () => cool('wet', L))) return cool('wet', L * 0.5); }
  if (C.wet && wet < 0.16 && lapsLeft > 1.2) { if (askPrompt('dry', 'Se forma la línea seca. Plan A: box por lisos. Plan B: una vuelta más con estos.', 'Box ' + COMPOUNDS[best].name, 'Una vuelta más', () => box(best), () => cool('dry', L))) return; }
  // parada barata bajo Safety Car / VSC
  if (race.vsc && !race.vsc.red && p.wear > 0.3 && lapsLeft > 2 && !C.wet) { if (askPrompt('sc', `${race.vsc.sc ? 'Safety Car' : 'VSC'} en pista: parada barata. Plan A: entramos por ${COMPOUNDS[best].name.toLowerCase()}. Plan B: quedarnos afuera y ganar posiciones.`, 'Box ahora', 'Quedarnos', () => box(best), () => cool('sc', 60))) return; }
  // desgaste
  if (!C.wet && p.wear > 0.55 && lapsLeft > 1.5 && race.wearMode !== 'off') { if (askPrompt('tyre', `Gomas al ${Math.round(p.wear * 100)}%. Plan A: box esta vuelta por ${COMPOUNDS[best].name.toLowerCase()}. Plan B: estirar ${Math.min(3, Math.floor(lapsLeft))} vueltas más.`, 'Box ' + COMPOUNDS[best].name, 'Estirar', () => box(best), () => cool('tyre', L * 3))) return; }
  // combustible
  if (p.fuel != null) { const need = Math.max(0, lapsLeft) * race.T.L * 0.00034; if (p.fuel < need * 0.985 && p.engMode !== 0) { if (askPrompt('fuel', 'Venimos justos de combustible. Plan A: modo Ahorro. Plan B: seguir así y arriesgar.', 'Modo ahorro', 'Seguir así', () => { p.engMode = 0; toast('Motor: 🟢 Ahorro'); }, () => cool('fuel', L * 2))) return; } }
  // órdenes de equipo
  const mate = race.cars.find(c => c !== p && c.team.id === p.team.id && !c.retired && !c.finished && !c.pit);
  if (mate && lapsLeft > 1.5) {
    const gap = (mate.progress - p.progress) / Math.max(20, p.speed);
    const role = APP.cfg && APP.cfg.status;
    if (gap < 0 && gap > -1.0 && mate.bestLap + (role === 'p2' ? 0.05 : 0.25) < p.bestLap && p.lap >= 3 && role !== 'p1') {
      if (askPrompt('order', `${mate.driver.short} viene más rápido atrás tuyo. ¿Lo dejás pasar?`, 'Dejarlo pasar', 'No, me quedo', () => { APP.orderLet = { mate, until: race.time + 25 }; radio('Gracias. Dejalo pasar en la próxima recta.'); }, () => { radio('Recibido… el equipo no está contento.'); }, 12)) return cool('order', L * 3);
    }
    if (gap > 0 && gap < 1.0 && p.bestLap + (role === 'p1' ? 0.05 : 0.25) < mate.bestLap && p.lap >= 3 && role !== 'p2') {
      if (askPrompt('order2', `Sos más rápido que ${mate.driver.short}. ¿Pedimos que te deje pasar?`, 'Que me deje pasar', 'Lo paso en pista', () => { mate.letBy = p; mate.letByUntil = race.time + 25; radio(`${mate.driver.short} te va a dejar pasar.`); }, () => radio('Entendido, a pelearla.'), 12)) return cool('order2', L * 3);
    }
    if (lapsLeft < 3 && gap > 0 && gap < 1.5 && !APP.holdAsked) {
      APP.holdAsked = true;
      askPrompt('hold', `Últimas vueltas: el equipo pide mantener posiciones con ${mate.driver.short}.`, 'Mantengo', 'Quiero pelear', () => { APP.holdOrder = mate; }, () => radio('Bajo tu responsabilidad…'), 12);
    }
  }
  if (APP.holdOrder && APP.holdOrder.progress < p.progress && !APP.holdOrder.retired) { radio('¡Desobedeciste la orden del equipo! Vamos a hablar después de la carrera.'); APP.holdOrder = null; }
  if (APP.orderLet && APP.orderLet.mate.progress > p.progress) { radio('Gracias por dejarlo pasar, buen trabajo de equipo.'); APP.orderLet = null; }
}
function engineerLapRadio(race) {
  const p = race.player, R = APP.radioState, o = race.order || race.cars;
  if (p.finished) return;
  const lapsLeft = race.laps - p.lap + 1;
  const ahead = o[p.pos - 2], behind = o[p.pos];
  // neumáticos
  if (!p.boxReq && !p.pit) {
    const wet = race.wetness, isWet = COMPOUNDS[p.tyre].wet;
    if (false && !isWet && wet > 0.4 && R.wetCall !== p.pits) { R.wetCall = p.pits; return radio(`La pista está muy mojada. Box, box. Ponemos ${wet > 0.72 ? 'lluvia extrema' : 'intermedios'}.`), APP.boxComp = wet > 0.72 ? 'W' : 'I', setBoxComp(APP.boxComp, true); }
    if (false && isWet && wet < 0.15 && lapsLeft > 1 && R.dryCall !== p.pits) { R.dryCall = p.pits; APP.boxComp = 'M'; setBoxComp('M', true); return radio('La pista se secó. Es momento de los lisos: box para medios.'); }
    const lifeLeft = (1 - p.wear) * race.lifeLaps(p.tyre);
    if (false && p.wear > 0.62 && lapsLeft > 1.3 && R.tyreCall !== p.pits) {
      R.tyreCall = p.pits; const opts = ['S', 'M', 'H'].filter(k => race.lifeLaps(k) * 0.92 >= lapsLeft); const best = opts[0] || 'H'; APP.boxComp = best; setBoxComp(best, true);
      return radio(`Los neumáticos están al ${Math.round(p.wear * 100)} por ciento. Box esta vuelta, ponemos ${COMPOUNDS[best].name.toLowerCase()}s. Apretá P.`);
    }
    if (race.laps >= 5 && race.wetness < 0.1 && p.usedCompounds.size < 2 && lapsLeft <= 3 && lapsLeft > 1 && race.wearMode !== 'off' && R.ruleCall !== lapsLeft) {
      R.ruleCall = lapsLeft; return radio('Recordá que tenés que usar dos compuestos distintos. Tenés que parar antes del final.');
    }
  }
  if (lapsLeft === 1) return;
  if ((p.lap % 2 === 0) && ahead && ahead.gap != null && p.gap != null) {
    const ga = race.intervalTo(p, ahead), gb = behind ? race.intervalTo(behind, p) : NaN;
    if (ga > 0 && ga < 30) radio(`Gap a ${ahead.driver.short}: ${ga.toFixed(1)} segundos.${gb < 1.5 ? ` ${behind.driver.short} está a ${(gb).toFixed(1)} atrás, cuidado.` : ''}`);
  } else if (p.lap === 2) radio(`Buen arranque. Estás P${p.pos}. Mantené el ritmo.`);
}
function onPlayerFinish(race) {
  const p = race.player; p.autopilot = true;
  const pos = p.pos;
  AUDIO.cheer(); LIFE.u.excite.value = 1;
  if (pos <= 3) { APP.fireworks = 10; AUDIO.announce(pos === 1 ? `¡${p.driver.short} gana el ${race.T.def.gp}!` : `${p.driver.short} termina en el podio.`); }
  showMsg(pos === 1 ? '🏆 ¡GANASTE!' : `${raceFlagHTML('chk')} P${pos}`, pos <= 3 ? '¡Al podio!' : 'Carrera terminada', 4000, pos === 1 ? '#ffd400' : '#fff');
  const msgs = { 1: '¡¡Ganamos!! ¡Increíble, increíble trabajo! ¡Sos un fenómeno!', 2: '¡P2! ¡Podio! Gran carrera, de verdad.', 3: '¡P3, al podio! Bien hecho.' };
  radio(msgs[pos] || (pos <= 10 ? `P${pos}. Sumamos puntos, buen trabajo.` : `P${pos}. Hoy no se pudo, vamos a analizar los datos.`));
  APP.finishedShown = true; APP.coolT = 0;
  race.timeScale = 1;
}

/* ---------------- ESCOMBROS ---------------- */
const DEBRIS = [];
/* ---------- piezas que vuelan en los choques (ruedas, trompa, alerones, fibra de carbono) ---------- */
const FLY = [];
function flyPart(obj, x, y, z, vx, vy, vz, opt) {
  if (!GFX.world) return;
  obj.position.set(x, y, z); GFX.world.add(obj);
  FLY.push(Object.assign({ obj, v: new THREE.Vector3(vx, vy, vz), av: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14), g: y - 0.2, r: 0.05, rest: false, wheel: false, t: 0 }, opt || {}));
  // límite: se borran primero las piezas más viejas que ya quedaron quietas
  while (FLY.length > 90) { const k = FLY.findIndex(f => f.rest); const f = FLY.splice(k >= 0 ? k : 0, 1)[0]; f.obj.parent && f.obj.parent.remove(f.obj); }
}
function stepFly(dt) {
  if (!dt) return;
  for (let i = FLY.length - 1; i >= 0; i--) {
    const f = FLY[i], o = f.obj;
    if (o.parent !== GFX.world) { FLY.splice(i, 1); continue; }
    if (f.rest) continue;
    f.t += dt; f.v.y -= 9.8 * dt; o.position.addScaledVector(f.v, dt);
    if (f.wheel) {
      // la rueda rueda en la dirección en que va y al final se cae de costado
      const hs = Math.hypot(f.v.x, f.v.z);
      if (o.position.y <= f.g + f.r + 0.01 && hs > 1.5) { o.rotation.y = Math.atan2(f.v.x, f.v.z); f.spin += hs / f.r * dt; f.inner.rotation.x = f.spin; o.rotation.z *= 0.9; }
      else { o.rotation.x += f.av.x * dt; o.rotation.z += f.av.z * dt * 0.5; f.inner.rotation.x += f.av.y * dt; }
      if (hs < 1.5 && o.position.y <= f.g + f.r + 0.01) { o.rotation.z += (Math.PI / 2 - o.rotation.z) * Math.min(1, dt * 3); o.rotation.x *= 0.9; f.r += (0.2 - f.r) * Math.min(1, dt * 3); }
    } else { o.rotation.x += f.av.x * dt; o.rotation.y += f.av.y * dt; o.rotation.z += f.av.z * dt; }
    if (o.position.y < f.g + f.r) {
      o.position.y = f.g + f.r;
      if (f.v.y < -1.5) {
        f.v.y *= f.wheel ? -0.45 : -0.3; f.v.x *= 0.75; f.v.z *= 0.75; f.av.multiplyScalar(0.6);
        if (GFX.fx && f.t > 0.05) { emit(GFX.fx.dust, o.position.x, f.g + 0.2, o.position.z, 0, 0.6, 0, 0.8, f.wheel ? 0.8 : 0.4); if (!f.wheel) emit(GFX.fx.sparks, o.position.x, f.g + 0.05, o.position.z, f.v.x * 0.5, 1.5, f.v.z * 0.5, 0.25); }
        if (f.wheel && APP.race && APP.race.player) { const p = APP.race.player, dd = Math.hypot(p.x - o.position.x, p.z - o.position.z); if (dd < 90) AUDIO.impact(4 * 30 / (dd + 30)); }
      } else {
        f.v.y = 0; const fr = Math.max(0, 1 - dt * (f.wheel ? 0.5 : 3.5)); f.v.x *= fr; f.v.z *= fr; f.av.multiplyScalar(f.wheel ? 1 : 0.85);
        if (!f.wheel) { o.rotation.x *= 0.85; o.rotation.z *= 0.85; }
        if (Math.hypot(f.v.x, f.v.z) < 0.15 && (!f.wheel || Math.abs(o.rotation.z - Math.PI / 2) < 0.05)) f.rest = true;
      }
    }
  }
}
function clearFly() { for (const f of FLY) f.obj.parent && f.obj.parent.remove(f.obj); FLY.length = 0; }
const carWorld = (car, lx, ly, lz) => { const s = Math.sin(car.h), c = Math.cos(car.h); return [car.x + lx * c + lz * s, (car.y || 0) + ly, car.z - lx * s + lz * c]; };
function spawnWheel(car, wi, kmh) {
  const cm = GFX.cars.get(car); if (!cm || !GFX.world) return;
  const W = cm.userData.wheels[wi], front = wi < 2, lx = wi % 2 ? -0.84 : 0.84, lz = front ? 1.75 : -1.65;
  const grp = new THREE.Group(), inner = W.w.clone(true); grp.add(inner);
  // un pedazo de brazo de suspensión colgando
  const arm = new THREE.Mesh(BOX, cm.userData.M.carbon); arm.scale.set(0.5, 0.04, 0.05); arm.position.x = -Math.sign(lx) * 0.3; inner.add(arm);
  const [x, y, z] = carWorld(car, lx, 0.38, lz), out = Math.min(10, 2.5 + kmh / 25), up = Math.min(9, 2.5 + kmh / 28);
  const s = Math.sin(car.h), c = Math.cos(car.h), ox = lx > 0 ? c : -c, oz = lx > 0 ? -s : s;
  flyPart(grp, x, y, z, car.vx * 0.75 + ox * out + (Math.random() - 0.5) * 3, up, car.vz * 0.75 + oz * out + (Math.random() - 0.5) * 3, { wheel: true, inner, spin: 0, r: front ? 0.36 : 0.37, g: (car.y || 0), av: new THREE.Vector3((Math.random() - 0.5) * 10, 18 + Math.random() * 10, (Math.random() - 0.5) * 8) });
  for (let k = 0; k < 14; k++) emit(GFX.fx.sparks, x, y, z, (Math.random() - 0.5) * 8 + car.vx * 0.5, Math.random() * 4, (Math.random() - 0.5) * 8 + car.vz * 0.5, 0.5);
  for (let k = 0; k < 5; k++) emit(GFX.fx.smoke, x, y, z, (Math.random() - 0.5) * 2, 0.6, (Math.random() - 0.5) * 2, 1.4, 1.1);
}
function spawnParts(car, kind, kmh) {
  if (!GFX.world) return;
  const cm = GFX.cars.get(car), M = cm ? cm.userData.M : null;
  const c1 = M ? M.main : new THREE.MeshStandardMaterial({ color: car.team.c1 }), c2 = M ? M.second : new THREE.MeshStandardMaterial({ color: car.team.c2 }), carbon = M ? M.carbon : new THREE.MeshStandardMaterial({ color: '#16171a' });
  const sp = Math.min(1, (kmh || 60) / 150), V = () => (Math.random() - 0.5) * (4 + sp * 8), g = car.y || 0;
  const throwIt = (obj, lz, up, r) => { const [x, y, z] = carWorld(car, (Math.random() - 0.5) * 1.2, 0.5, lz); flyPart(obj, x, y, z, car.vx * 0.7 + V(), up + Math.random() * 3 * sp, car.vz * 0.7 + V(), { g, r: r || 0.05 }); };
  if (kind === 'nose') {
    const nose = new THREE.Group(); const cone = new THREE.Mesh(BOX, c1); cone.scale.set(0.32, 0.2, 1.3); nose.add(cone);
    const fw = new THREE.Mesh(BOX, c2); fw.scale.set(1.7, 0.04, 0.42); fw.position.set(0, -0.1, 0.45); nose.add(fw);
    for (const sx of [-0.85, 0.85]) { const ep = new THREE.Mesh(BOX, carbon); ep.scale.set(0.03, 0.25, 0.5); ep.position.set(sx, 0, 0.45); nose.add(ep); }
    nose.rotation.y = car.h; throwIt(nose, 2.4, 2 + sp * 4, 0.12);
  } else if (kind === 'rw' || kind === 'fw') {
    const wing = new THREE.Group(); const pl = new THREE.Mesh(BOX, kind === 'rw' ? c2 : c2); pl.scale.set(kind === 'rw' ? 1.0 : 0.8, 0.05, 0.32); wing.add(pl);
    const ep = new THREE.Mesh(BOX, carbon); ep.scale.set(0.03, kind === 'rw' ? 0.5 : 0.22, 0.5); ep.position.x = 0.5; wing.add(ep);
    throwIt(wing, kind === 'rw' ? -2.3 : 2.5, 2 + sp * 3, 0.06);
  }
  // fibra de carbono y pintura en pedazos
  const n = kind === 'shards' ? Math.round(6 + sp * 14) : 4;
  for (let k = 0; k < n; k++) {
    const m = new THREE.Mesh(BOX, k % 3 ? carbon : (k % 2 ? c1 : c2)); m.scale.set(0.08 + Math.random() * 0.35, 0.025, 0.06 + Math.random() * 0.25);
    throwIt(m, (Math.random() - 0.5) * 4, 1.5 + Math.random() * 3, 0.02);
  }
}
function spawnDebris(car, part) { spawnParts(car, part === 'rw' ? 'rw' : 'fw', 80); }
/* ---------------- HUD ---------------- */
function buildMinimap(T) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 220;
  const g = cv.getContext('2d'), bb = T.bb, s = Math.min(190 / (bb.x1 - bb.x0), 190 / (bb.z1 - bb.z0));
  const ox = (220 - (bb.x1 - bb.x0) * s) / 2, oz = (220 - (bb.z1 - bb.z0) * s) / 2;
  APP.mm = { cv, s, ox, oz, bb };
  g.lineJoin = 'round'; g.beginPath();
  for (let i = 0; i <= T.N; i += 2) { const k = i % T.N, x = ox + (T.x[k] - bb.x0) * s, z = oz + (T.z[k] - bb.z0) * s; i ? g.lineTo(x, z) : g.moveTo(x, z); }
  g.closePath(); g.strokeStyle = '#000'; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#ddd'; g.lineWidth = 4; g.stroke();
  // DRS
  for (const z of T.drs) { g.beginPath(); for (let s0 = z.a; ; s0 += 6) { const ss = s0 % T.L, i = Math.floor(ss / DS); g.lineTo(ox + (T.x[i] - bb.x0) * s, oz + (T.z[i] - bb.z0) * s); if (Math.abs(ss - z.b) < 7 || s0 - z.a > T.L) break; } g.strokeStyle = '#22c55e'; g.lineWidth = 3; g.stroke(); }
  const i0 = 0; g.fillStyle = '#e10600'; g.fillRect(ox + (T.x[i0] - bb.x0) * s - 2, oz + (T.z[i0] - bb.z0) * s - 6, 4, 12);
}
function drawMinimap(race) {
  const cv = $('#minimap'), g = cv.getContext('2d'), M = APP.mm; if (!M) return;
  g.clearRect(0, 0, 220, 220); g.drawImage(M.cv, 0, 0);
  const cars = race.cars.slice().sort((a, b) => a.isPlayer - b.isPlayer);
  for (const c of cars) {
    const x = M.ox + (c.x - M.bb.x0) * M.s, z = M.oz + (c.z - M.bb.z0) * M.s;
    g.beginPath(); g.arc(x, z, c.isPlayer ? 6 : 4, 0, 7); g.fillStyle = c.team.c1; g.fill();
    g.lineWidth = c.isPlayer ? 2.5 : 1; g.strokeStyle = c.isPlayer ? '#fff' : '#000'; g.stroke();
  }
  if (race.sc) { g.beginPath(); g.arc(M.ox + (race.sc.x - M.bb.x0) * M.s, M.oz + (race.sc.z - M.bb.z0) * M.s, 5, 0, 7); g.fillStyle = '#ffb020'; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke(); }
  if (APP.ghostMesh && APP.ghostMesh.visible) { const gm = APP.ghostMesh.position; g.beginPath(); g.arc(M.ox + (gm.x - M.bb.x0) * M.s, M.oz + (gm.z - M.bb.z0) * M.s, 4, 0, 7); g.fillStyle = 'rgba(255,255,255,.5)'; g.fill(); }
}
function buildLeds() { const l = $('#leds'); l.innerHTML = ''; for (let i = 0; i < 15; i++) { const e = document.createElement('i'); l.appendChild(e); } }
buildLeds();
const HUDC = { t: 0 };
function updateHUD(race, dt) {
  const p = race.player; if (!p) return;
  const kmh = p.speed * 3.6, sp = SET.units === 'mph' ? kmh * 0.621 : kmh;
  $('#h-speed').textContent = Math.round(sp); $('#h-unit').textContent = SET.units === 'mph' ? 'mph' : 'km/h';
  $('#d-gear').textContent = p.pit && p.pit.phase === 'stop' ? 'N' : p.reverse ? 'R' : (race.state !== 'run' && race.mode === 'race' ? 'N' : p.gear);
  // LEDs
  const leds = $('#leds').children, frac = clamp((p.rpm - 9000) / 3300, 0, 1), n = Math.round(frac * 15);
  for (let i = 0; i < 15; i++) leds[i].className = i < n ? (frac > 0.97 ? 'b' : i < 5 ? 'g' : i < 10 ? 'r' : 'b') : '';
  $('#ers-fill').style.width = (p.ers * 100).toFixed(0) + '%';
  $('#ers-mode').textContent = p.ot && p.ers > 0 ? 'OVERTAKE' : ['RECARGA', 'NORMAL', 'ATAQUE', 'HOTLAP'][p.ersMode == null ? 1 : p.ersMode] + (p.brake > 0.2 ? ' ↺' : p.throttle > 0.9 && p.ers > 0 && p.ersMode ? ' ⚡' : '');
  const drs = $('#drs'); drs.className = p.drsOpen ? 'open' : p.drsAvail ? 'avail' : '';
  $('#tow').className = p.tow > 0.2 ? 'on' : ''; $('#lim').className = p.pit ? 'on' : '';
  // tiempos
  const lapT = race.state === 'run' && p.lap >= 1 ? race.time - p.lapStart : 0;
  $('#h-time').textContent = p.finished ? fmtT(p.lastLap) : fmtT(lapT) === '—' ? '0:00.000' : fmtT(lapT);
  if (race.mode !== 'race' && APP.delta != null && fin(APP.delta)) { const d = $('#h-delta'); d.textContent = (APP.delta >= 0 ? '+' : '') + APP.delta.toFixed(3); d.className = APP.delta < 0 ? 'neg' : 'pos'; }
  if (race.vsc) { const v = $('#vsc'); v.classList.remove('hidden'); v.classList.toggle('over', !!p.vscOver); v.classList.toggle('red', !!race.vsc.red); v.firstElementChild.textContent = race.vsc.red ? 'ROJA' : race.vsc.sc ? 'SC' : 'VSC'; $('#vsc-txt').textContent = race.vsc.sc ? (p.vscOver ? '¡ADELANTASTE AL SAFETY CAR! VOLVÉ ATRÁS' : race.sc && race.sc.leaving ? 'SAFETY CAR ENTRA A BOXES' : 'SAFETY CAR · PROHIBIDO ADELANTAR') : p.vscOver ? (race.ghostSC ? 'PASASTE EL DELTA · QUEDATE DETRÁS DEL FANTASMA' : 'BAJÁ LA VELOCIDAD') : (race.vsc.red ? 'BANDERA ROJA · ' : 'VIRTUAL SAFETY CAR ') + Math.max(0, Math.ceil(race.vsc.until - race.time)) + ' s'; } else $('#vsc').classList.add('hidden');
  {
    // bandera que está viendo el piloto (puesto de comisarios siguiente / personal)
    const f = typeof flagForCar === 'function' ? flagForCar(race, p) : null, el = $('#flag-hud');
    if (el) { if (f !== APP.hudFlag) { APP.hudFlag = f; if (f) el.innerHTML = raceFlagHTML(f) + '<span>BANDERA ' + RACE_FLAG_NAME[f] + '</span>'; el.className = f ? 'f-' + f : 'hidden'; } }
  }
  {
    const st = $('#stewards'), now = performance.now(); APP.verdicts = (APP.verdicts || []).filter(v => v.until > now);
    const pend = (race.inv || []).filter(v => v.car === p && !v.done);
    let h = '';
    for (const v of pend) h += `<div class="inv"><span class="spin"></span>BAJO INVESTIGACIÓN · ${v.label}</div>`;
    for (const v of APP.verdicts) h += `<div class="ver ${v.result}">${v.result === 'ok' ? '✔' : v.result === 'warn' ? '⚠' : v.result === 'deleted' ? '✖' : '⚖'} ${v.text}</div>`;
    if (p.giveBack) h += `<div class="ver warn">↩ Devolvé la posición · ${Math.max(0, Math.ceil(p.giveBack.until - race.time))} s</div>`;
    if (p.dtPen && !p.dtPen.served && !p.retired) h += `<div class="ver dsq">⚖ STOP & GO pendiente · entrá a boxes antes de terminar la vuelta ${p.dtPen.by} (${Math.max(0, p.dtPen.by - p.lap + 1)} vuelta${p.dtPen.by - p.lap ? 's' : ''})${p.boxReq ? ' · ✔ box pedido' : ' · apretá ' + bindLabel('box')}</div>`;
    if (p.boxReq && !p.pit && race.mode === 'race' && race.state === 'run') { let dp = race.T.pitIn - p.s; if (dp < 0) dp += race.T.L; if (dp < 500) h += `<div class="ver ${p.speed * 3.6 > 230 && dp < 250 ? 'dsq' : 'warn'}">🅿 Entrada a boxes en ${Math.round(dp)} m · entrá a menos de 230 km/h (límite ${Math.round(PIT_LIMIT * 3.6)} km/h en el pit lane)</div>`; }
    if (st.innerHTML !== h) st.innerHTML = h;
  }
  HUDC.t -= dt; if (HUDC.t > 0) return; HUDC.t = 0.2;
  {
    const W = race.wx, el = $('#wx'); if (W && el) {
      const mm = s => s < 60 ? Math.max(10, Math.round(s / 10) * 10) + ' s' : Math.round(s / 60) + ' min';
      let h;
      const wl = race.wetAt ? race.wetAt(p.s) : race.wetness, part = race.rainFront && race.rainFront.cover < 0.9;
      if (race.rain >= 0.08) { const st = W.nextStop(race.time); h = `🌧 ${race.rain > 0.6 ? 'Lluvia fuerte' : 'Lluvia'}${part ? ' en parte del circuito' : ''} · acá ${Math.round(wl * 100)}% mojado${part ? ` (promedio ${Math.round(race.wetness * 100)}%)` : ''}${st ? ` · para en ~${mm(st.in)}` : ''}`; }
      else { const fc = W.nextRain(race.time), FW = race.fakeWx, ic = race.cloud < 0.35 ? '☀️' : race.cloud < 0.7 ? '⛅' : '☁️'; h = `${ic} Nubes ${Math.round(race.cloud * 100)}%${fc ? ` · 🌧 en ~${mm(fc.in)} (${fc.prob}%)` : FW && FW.active ? ` · 🌧 en ~${mm(Math.max(20, FW.t + 150 - race.time))} (${FW.prob}%)` : ''}${race.wetness > 0.04 ? ` · pista ${Math.round(wl * 100)}% mojada` : ''}`; }
      if (race.wind && race.wind.v > 0.5) { const dt2 = Math.sin(race.wind.dir) * Math.sin(p.h) + Math.cos(race.wind.dir) * Math.cos(p.h); h += ` · 💨 ${Math.round(race.wind.v * 3.6)} km/h ${dt2 > 0.5 ? 'de cola' : dt2 < -0.5 ? 'de frente' : 'cruzado'}`; }
      if (el.textContent !== h) el.textContent = h;
    }
  }
  const pt = $('#penalty-tag'); pt.classList.toggle('hidden', !(p.penalty > 0) && !(p.dtPen && !p.dtPen.served)); pt.textContent = (p.penalty > 0 ? '+' + p.penalty + ' s penalización' : '') + (p.dtPen && !p.dtPen.served ? (p.penalty > 0 ? ' · ' : '') + 'STOP & GO' : '') + (p.tl ? ` · límites ${Math.min(p.tl, 3)}/3` : '') + (p.slp ? ` · superlicencia +${p.slp}` : '');
  $('#h-posn').textContent = race.mode === 'race' ? 'P' + p.pos : (race.mode === 'tt' ? 'TT' : APP.cfg && APP.cfg.practice ? 'FP' : APP.weekend && /^q/.test(APP.weekend.stage) ? APP.weekend.stage.toUpperCase() : 'Q');
  $('#h-posof').textContent = race.mode === 'race' ? '/' + race.cars.length : '';
  $('#h-lap').textContent = race.state === 'formation' ? 'VUELTA DE FORMACIÓN' : race.state === 'lights' ? 'LARGADA · ESPERÁ LAS LUCES' : race.mode === 'race' ? (p.finished ? 'TERMINADO' : `VUELTA ${Math.max(1, Math.min(p.lap, race.laps))}/${race.laps}`) : (p.lap < 1 ? 'VUELTA DE SALIDA' : 'VUELTA ' + p.lap) + (p.validLap === false ? ' · ❌' : '');
  $('#h-last').textContent = fmtT(p.lastLap); $('#h-best').textContent = fmtT(p.bestLap);
  if (SET.hudStyle === 'wheel') {
    const wh = $('#wheelhud'), fr = clamp((p.rpm - 9000) / 3300, 0, 1), n = Math.round(fr * 15);
    if (!wh.firstChild) wh.innerHTML = '<div class="wl">' + '<i></i>'.repeat(15) + '</div><div class="wg"><div class="wl1"><span id="wh-pos"></span><span id="wh-lap"></span></div><b id="wh-gear"></b><div class="wl1"><span id="wh-spd"></span><span id="wh-dl"></span></div></div><div class="wb"><span id="wh-mode"></span><span id="wh-ers"></span><span id="wh-fuel"></span><span id="wh-drs">DRS</span></div>';
    [...wh.querySelector('.wl').children].forEach((x, k) => x.className = k < n ? (k < 5 ? 'g' : k < 10 ? 'r' : 'b') : '');
    $('#wh-gear').textContent = $('#d-gear').textContent; $('#wh-spd').textContent = Math.round(sp) + ' km/h'; $('#wh-pos').textContent = $('#h-posn').textContent;
    $('#wh-lap').textContent = $('#h-time').textContent; $('#wh-dl').textContent = APP.delta != null && fin(APP.delta) ? (APP.delta >= 0 ? '+' : '') + APP.delta.toFixed(2) : (p.lastLap ? fmtT(p.lastLap) : '');
    $('#wh-mode').textContent = ['SAVE', 'STD', 'PUSH'][p.engMode == null ? 1 : p.engMode]; $('#wh-ers').textContent = 'ERS ' + Math.round(p.ers * 100) + '% ' + ['R', 'N', 'A', 'Q'][p.ersMode == null ? 1 : p.ersMode];
    if (p.fuel != null && race.mode === 'race') { const per = race.T.L * 0.00034, left = Math.max(0, race.laps - p.lap + 1 - p.s / race.T.L); $('#wh-fuel').textContent = 'FUEL ' + ((p.fuel - left * per) / per >= 0 ? '+' : '') + ((p.fuel - left * per) / per).toFixed(1); } else $('#wh-fuel').textContent = '';
    $('#wh-drs').className = p.drsOpen ? 'on' : p.drsAvail ? 'av' : '';
  }
  // neumáticos
  const C = COMPOUNDS[p.tyre];
  const comp = $('#ti-comp'); comp.textContent = C.id; comp.style.borderColor = C.color; comp.style.color = C.color;
  $('#ti-name').textContent = C.name; $('#ti-wear').textContent = Math.round(p.wear * 100) + '%';
  $('#ti-temp').textContent = Math.round(p.temp) + '°C · frenos ' + Math.round(p.btF || 0) + '°';
  { const fu = $('#ti-fuel'); if (fu) { if (p.fuel != null && race.mode === 'race') { const per = race.T.L * 0.00034, left = Math.max(0, race.laps - p.lap + 1 - p.s / race.T.L), marg = (p.fuel - left * per) / per; fu.innerHTML = `⛽ ${p.fuel.toFixed(1)} kg <b style="color:${marg < 0 ? '#ef4444' : marg < 0.3 ? '#f59e0b' : '#22c55e'}">${marg >= 0 ? '+' : ''}${marg.toFixed(1)} v</b> · ${['🟢 AHORRO', '🟡 NORMAL', '🔴 ATAQUE'][p.engMode == null ? 1 : p.engMode]} <span data-act="engMode">${bindLabel('engMode')}</span>`; } else fu.textContent = ''; } }
  const life = (1 - p.wear) * race.lifeLaps(p.tyre); $('#ti-life').textContent = race.wearMode === 'off' ? 'Desgaste desactivado' : `Vida ≈ ${life > 50 ? '∞' : life.toFixed(1)} vueltas`;
  const tcol = (() => { const d = p.temp - C.opt; return d < -15 ? '#3b82f6' : d > 15 ? '#ef4444' : d > 8 ? '#f59e0b' : '#22c55e'; })();
  for (let i = 0; i < 4; i++) { const el = $('#tw' + i), dT = (p.tw ? p.tw[i] : p.temp) - C.opt; el.style.background = dT < -15 ? '#3b82f6' : dT > 15 ? '#ef4444' : dT > 8 ? '#f59e0b' : dT < -7 ? '#60a5fa' : '#22c55e'; el.style.opacity = 1 - p.wear * 0.65; el.title = Math.round(p.tw ? p.tw[i] : p.temp) + '°C'; if (p.wheelOff && p.wheelOff[i]) { el.style.background = '#111'; el.style.opacity = 0.4; } }
  $('#wingdmg').style.background = p.wing > 0.5 ? '#ef4444' : p.wing > 0.15 ? '#f59e0b' : '#22c55e';
  if (p.punct >= 0) { const el = $('#tw' + [0, 1, 2, 3][p.punct]); if (el) { el.style.background = '#ef4444'; el.style.opacity = 1; } }
  { const parts = []; if (p.wing > 0.15) parts.push('Al. del. ' + Math.round(p.wing * 100) + '%'); if (p.rw > 0.15) parts.push('Al. tras. ' + Math.round(p.rw * 100) + '%'); if (Math.abs(p.susp) > 0.1) parts.push('Suspensión'); if (p.punct >= 0) parts.push('PINCHAZO'); if (p.eng > 0.15) parts.push('Motor ' + Math.round(p.eng * 100) + '%'); if (p.blister > 0.05) parts.push('Ampollas ' + Math.round(p.blister * 100) + '%'); if (p.flat > 0.05) parts.push('Plano ' + Math.round(p.flat * 100) + '%');
    const dl = $('#ti-dmg'); if (dl) { dl.textContent = parts.length ? '⚠ ' + parts.join(' · ') : ''; } }
  $$('#boxsel button').forEach(b => b.classList.toggle('on', !!p.boxReq && b.dataset.c === p.boxReq));
  // torre
  if (race.mode === 'race') {
    const o = race.order || race.cars, leader = o[0];
    let html = '';
    o.forEach((c, k) => {
      let g;
      if (c.retired) g = 'OUT';
      else if (race.state !== 'run') g = '';
      else if (k === 0) g = c.finished ? '🏁' : 'Líder';
      else if (leader && leader.progress - c.progress > race.T.L && !c.finished) g = '+' + Math.floor((leader.progress - c.progress) / race.T.L) + 'V';
      else { const prev = o[k - 1]; const iv = race.intervalTo(c, prev); g = c.finished ? '🏁' : (fin(iv) && iv >= 0 ? '+' + iv.toFixed(1) : '—'); }
      const near = Math.abs(k + 1 - p.pos) <= 2 || k < 3;
      html += `<div class="r${c.isPlayer ? ' me' : ''}${c.retired ? ' out' : ''}${near ? ' near' : ''}"><span class="p">${k + 1}</span><span class="c" style="background:${c.team.c1}"></span><span>${c.driver.short.slice(0, 3).toUpperCase()}</span><span class="g">${c.pit ? '<span class="pit">PIT</span>' : g}</span><span class="t" style="color:${COMPOUNDS[c.tyre].color}">${c.tyre}</span></div>`;
    });
    $('#tower').innerHTML = html;
  }
}

/* ---------- v26: vibración según el piso (pianos, pasto, grava, bloqueos, planos, aquaplaning) ---------- */
function launchPitHUD(race, p) {
  const lm = $('#launch'), pg = $('#pitgame'); if (!lm || !pg) return;
  const showL = race.state === 'lights' && race.opts.clutch && race.mode === 'race' && !p.autopilot;
  lm.classList.toggle('hidden', !showL);
  if (showL) { const r = p.launchRpm || 0; lm.querySelector('.lm-fill').style.height = (r * 100).toFixed(1) + '%'; lm.querySelector('.lm-fill').style.background = r < 0.5 ? '#60a5fa' : r > 0.84 ? '#ef4444' : r >= 0.6 && r <= 0.78 ? '#22c55e' : '#eab308'; }
  const P = p.pit, showP = !!(P && P.phase === 'stop' && race.opts.pitGame && !P.dt && !p.autopilot);
  pg.classList.toggle('hidden', !showP);
  if (showP) {
    const done = P.serviced || P.stopT <= 0, k = done ? 1 : clamp(1 - P.stopT / (P.stop0 || 1), 0, 1);
    pg.className = done ? 'go' : '';
    pg.querySelector('.pg-bar i').style.width = (k * 100).toFixed(0) + '%';
    pg.querySelector('.pg-t').textContent = done ? '🟢 ¡VAMOS! Acelerá' : (P.armed ? '🔴 Esperá la luz verde…' : '🔴 Soltá el acelerador y esperá');
  }
}
function rumbleTick(p, dt) {
  if (!SET.rumble || !p || p.speed < 3) return;
  const R = APP.rmb = APP.rmb || { t: 0, k: false }; R.t -= dt; if (R.t > 0) return; R.t = 0.08;
  let s = 0, w = 0; const vk = Math.min(1, p.speed / 50);
  if (p.surface === 'kerb') { R.k = !R.k; s = (R.k ? 0.5 : 0.08) * vk; w = 0.6 * vk; }
  else if (p.surface === 'gravel') { s = (0.45 + Math.random() * 0.35) * vk; w = 0.5; }
  else if (p.surface === 'grass') { s = 0.12 * vk; w = (0.3 + Math.random() * 0.2) * vk; }
  if (p.lock > 0) { w = Math.max(w, 0.85); s = Math.max(s, 0.2); }
  if (p.flat > 0.05) s = Math.max(s, Math.min(0.75, p.flat * 1.5) * vk);
  if (p.aquaT > 0) w = Math.max(w, 0.45);
  if (p.limiter) w = Math.max(w, 0.2);
  if (p.under > 0.3 && p.speed > 20) w = Math.max(w, 0.25 * p.under);
  if (s > 0.02 || w > 0.02) rumble(s, w, 110);
}
/* ---------- v26: director de TV (la cámara sigue las batallas, el líder o a vos) ---------- */
function directorTarget(race, dt) {
  const D = APP.dir = APP.dir || { car: null, t: 0 };
  D.t -= dt;
  if (!D.car || D.car.retired || D.t <= 0) {
    const o = race.order || race.cars; let best = null, score = -1;
    for (let k = 1; k < o.length; k++) {
      const a = o[k - 1], b = o[k]; if (a.retired || b.retired || a.pit || b.pit || a.finished) continue;
      const gap = (a.progress - b.progress) / Math.max(20, b.speed);
      if (gap > 0 && gap < 1.0) { const sc = (1.2 - gap) * (a.isPlayer || b.isPlayer ? 2 : 1) * (k < 5 ? 1.5 : 1); if (sc > score) { score = sc; best = b; } }
    }
    if (!best || Math.random() < 0.2) best = Math.random() < 0.5 || !race.player || race.player.retired ? (o.find(c => !c.retired) || race.player) : race.player;
    if (best !== D.car) CAM.init = false;
    D.car = best; D.t = 6 + Math.random() * 5;
    const el = $('#h-cam'); if (el && best) { el.textContent = '🎥 ' + best.driver.short + (race.mode === 'race' ? ' · P' + best.pos : ''); el.style.opacity = 1; clearTimeout(el.h); el.h = setTimeout(() => el.style.opacity = 0, 2200); }
  }
  return D.car || race.player;
}
/* ---------- v26: comentarista (texto en pantalla y, si se elige, voz) ---------- */
const COMM = { q: [], until: 0, last: 0 };
function comment(txt, prio) {
  if ((SET.comm || 'text') === 'off' || !txt) return;
  const now = performance.now();
  if (!prio && now - COMM.last < 3500 && COMM.q.length) return;
  if (COMM.q.length > 3) COMM.q.shift();
  COMM.q.push({ txt, prio: prio || 0 }); COMM.last = now;
}
function commTick(race, dt) {
  const el = $('#comm'); if (!el) return;
  const now = performance.now();
  if (now < COMM.until) return;
  if (!COMM.q.length) { el.classList.remove('on'); return; }
  const c = COMM.q.shift();
  el.innerHTML = `<span>🎙 ${c.txt}</span>`; el.classList.add('on'); COMM.until = now + 4600;
  if (SET.comm === 'voice' && c.prio >= 1 && AUDIO.announce) AUDIO.announce(c.txt);
}
/* ---------- v26: ceremonia antes de la largada (presentación de la grilla) ---------- */
function introCards(race, I) {
  const k = I.t < 3.2 ? 0 : I.t < 6.6 ? 1 : 2; if (k === I.card) return; I.card = k;
  const el = $('#tvg'), o = race.cars.slice().sort((a, b) => a.startPos - b.startPos), p = race.player, T = race.T;
  const row = c => `<div class="tv-r"><span><b>${c.startPos}</b> ${natFlagHTML(c.driver.nat)} ${c.driver.name}</span><b style="border-left:4px solid ${c.team.c1};padding-left:6px">${c.team.name}</b></div>`;
  let h;
  if (k === 0) { const w = race.wind; h = `<div class="tv-h">${flagHTML(T.def.id)} ${T.def.gp}</div><div class="tv-r"><span>${T.def.name}</span><b>${race.laps} vueltas</b></div><div class="tv-r"><span>${race.rain > 0.08 ? '🌧 Lluvia' : race.cloud > 0.6 ? '☁️ Nublado' : '☀️ Seco'} · ${Math.round(race.ambient())}°C</span><b>💨 ${w ? Math.round(w.v * 3.6) : 0} km/h</b></div>`; if (AUDIO.fanfare) AUDIO.fanfare(0.45); }
  else if (k === 1) h = `<div class="tv-h">🏁 PRIMERAS FILAS</div>${o.slice(0, 4).map(row).join('')}`;
  else h = `<div class="tv-h">TU LARGADA</div>${row(p)}<div class="tv-r"><span>Neumático</span><b style="color:${COMPOUNDS[p.tyre].color}">${COMPOUNDS[p.tyre].name}</b></div>${APP.cfg && APP.cfg.objective ? `<div class="tv-r"><span>🎯 ${APP.cfg.objective}</span></div>` : ''}`;
  el.innerHTML = h; el.classList.add('on'); TVG.until = performance.now() + 3400; clearTimeout(TVG.h);
}
/* ---------- v26: modo foto (cámara libre, filtros, guardar en el álbum) ---------- */
const PH = { on: false };
function openPhoto() {
  if (APP.online) return toast('El modo foto no está disponible online');
  const race = APP.race; if (!race || !(APP.state === 'race' || APP.state === 'paused')) return;
  PH.prev = APP.state; APP.state = 'photo'; show(null); $('#hud').classList.add('hidden'); hidePrompt();
  const cam = GFX.camera, dir = new THREE.Vector3(); cam.getWorldDirection(dir);
  PH.pos = cam.position.clone(); PH.yaw = Math.atan2(dir.x, dir.z); PH.pitch = Math.asin(clamp(dir.y, -1, 1)); PH.fov = cam.fov; PH.roll = 0;
  PH.center = race.player ? new THREE.Vector3(race.player.x, race.player.y || 0, race.player.z) : PH.pos.clone();
  PH.filter = PH.filter || 'none'; PH.bright = PH.bright || 1; PH.vig = PH.vig != null ? PH.vig : 0.35;
  const ui = $('#photo-ui'); ui.classList.remove('hidden');
  ui.innerHTML = `<div class="ph-top"><b>📷 MODO FOTO</b><span class="mut">${INPUT.dev === 'pad' ? 'Stick izq.: mover · Stick der.: mirar · LB/RB: bajar/subir' : 'WASD: mover · Flechas: mirar · Q/E: bajar/subir · Z/X: zoom'}</span></div>
   <div class="ph-bar"><div class="opts" id="ph-opts"></div><div class="ph-btns"><button id="ph-hide" title="Ocultar o mostrar el panel">▾</button><button id="ph-save" class="cta">Guardar foto 💾</button><button id="ph-exit">Salir ✕</button></div></div>`;
  const o = $('#ph-opts');
  const fovR = rangeOpt('Zoom', clamp((90 - PH.fov) / 80, 0, 1), v => PH.fov = 90 - v * 80);
  const brR = rangeOpt('Exposición', (PH.bright - 0.6) / 0.9, v => { PH.bright = 0.6 + v * 0.9; applyPhotoFilter(); });
  const vgR = rangeOpt('Viñeta', PH.vig, v => { PH.vig = v; applyPhotoFilter(); });
  const rlR = rangeOpt('Inclinación', 0.5, v => PH.roll = (v - 0.5) * 0.8);
  o.append(fovR, brR, vgR, rlR, segOpt('Filtro', [['none', 'Normal'], ['vivid', 'Vívido'], ['bw', 'Blanco y negro'], ['sepia', 'Retro'], ['cold', 'Frío'], ['warm', 'Cálido']], PH.filter, v => { PH.filter = v; applyPhotoFilter(); }));
  $('#ph-save').onclick = () => savePhoto(); $('#ph-exit').onclick = () => closePhoto(); $('#ph-hide').onclick = () => { const b = $('#ph-opts'); b.classList.toggle('hidden'); $('#ph-hide').textContent = b.classList.contains('hidden') ? '▴' : '▾'; };
  applyPhotoFilter(); PH.on = true; toast('📷 Modo foto · la carrera está en pausa');
}
function photoCSS() { const f = { none: '', vivid: 'saturate(1.6) contrast(1.12)', bw: 'grayscale(1) contrast(1.15)', sepia: 'sepia(0.85) contrast(1.05)', cold: 'hue-rotate(-12deg) saturate(1.1) brightness(1.02)', warm: 'sepia(0.3) saturate(1.3) hue-rotate(-8deg)' }[PH.filter] || ''; return (f + ` brightness(${PH.bright.toFixed(2)})`).trim(); }
function applyPhotoFilter() { const c = GFX.renderer && GFX.renderer.domElement; if (c) c.style.filter = PH.on || APP.state === 'photo' ? photoCSS() : ''; const v = $('#photo-vig'); if (v) { v.style.opacity = APP.state === 'photo' ? PH.vig : 0; } }
function closePhoto() {
  if (APP.state !== 'photo') return; PH.on = false; $('#photo-ui').classList.add('hidden');
  const c = GFX.renderer && GFX.renderer.domElement; if (c) c.style.filter = ''; const v = $('#photo-vig'); if (v) v.style.opacity = 0;
  CAM.init = false; GFX.camera.fov = PH.fov; GFX.camera.updateProjectionMatrix();
  if (PH.prev === 'paused') { APP.state = 'paused'; show('pause'); } else { APP.state = 'race'; show(null); $('#hud').classList.remove('hidden'); }
}
function updatePhoto(dt) {
  const k = c => INPUT.keys[c], pad = activePad(safePads()), cam = GFX.camera;
  let mf = (k('KeyW') ? 1 : 0) - (k('KeyS') ? 1 : 0), ms = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0), mu = (k('KeyE') ? 1 : 0) - (k('KeyQ') ? 1 : 0);
  let ly = (k('ArrowLeft') ? 1 : 0) - (k('ArrowRight') ? 1 : 0), lp = (k('ArrowUp') ? 1 : 0) - (k('ArrowDown') ? 1 : 0);
  if (k('KeyZ')) PH.fov = Math.max(10, PH.fov - dt * 25); if (k('KeyX')) PH.fov = Math.min(90, PH.fov + dt * 25);
  if (pad) { const ax = i => { const v = pad.axes[i] || 0; return Math.abs(v) > 0.15 ? v : 0; }; mf -= ax(1); ms += ax(0); ly -= ax(2); lp -= ax(3); const b = i => pad.buttons[i] && pad.buttons[i].pressed; if (b(5)) mu += 1; if (b(4)) mu -= 1; if (b(1) && !PH.b1) { PH.b1 = true; closePhoto(); return; } PH.b1 = b(1); if (b(0) && !PH.b0) savePhoto(); PH.b0 = b(0); }
  PH.yaw += ly * dt * 1.4; PH.pitch = clamp(PH.pitch + lp * dt * 1.1, -1.3, 1.3);
  const fx = Math.sin(PH.yaw), fz = Math.cos(PH.yaw), sp = 9 * dt;
  PH.pos.x += (fx * mf - fz * ms) * sp; PH.pos.z += (fz * mf + fx * ms) * sp; PH.pos.y += mu * sp;
  // no alejarse demasiado del auto (como en los juegos de F1)
  const off = PH.pos.clone().sub(PH.center); if (off.length() > 45) PH.pos.copy(PH.center).add(off.setLength(45));
  const gy = GFX.groundY ? GFX.groundY(PH.pos.x, PH.pos.z) : 0; if (PH.pos.y < gy + 0.3) PH.pos.y = gy + 0.3;
  cam.position.copy(PH.pos);
  cam.lookAt(PH.pos.x + Math.sin(PH.yaw) * Math.cos(PH.pitch), PH.pos.y + Math.sin(PH.pitch), PH.pos.z + Math.cos(PH.yaw) * Math.cos(PH.pitch));
  if (PH.roll) cam.rotateZ(PH.roll);
  if (Math.abs(cam.fov - PH.fov) > 0.05) { cam.fov = PH.fov; cam.updateProjectionMatrix(); }
  if (GFX.sky) GFX.sky.position.copy(cam.position);
}
function savePhoto() {
  try {
    const race = APP.race; GFX.renderer.render(GFX.scene, GFX.camera); achEvent('photo');
    const src = GFX.renderer.domElement, W = 1280, H = Math.round(1280 * src.height / Math.max(1, src.width));
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    try { g.filter = photoCSS() || 'none'; } catch (e) { }
    g.drawImage(src, 0, 0, W, H); g.filter = 'none';
    if (PH.vig > 0.01) { const gr = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${(PH.vig * 0.85).toFixed(2)})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = 'bold 18px Arial'; g.fillText('F1 · ' + race.T.def.gp, 18, H - 20);
    const img = c.toDataURL('image/jpeg', 0.88);
    idbPut('album', { id: Date.now(), date: Date.now(), gp: race.T.def.gp, track: race.T.def.id, img, podium: [], me: 0, photo: true });
    const a = document.createElement('a'); a.href = img; a.download = 'F1_foto_' + race.T.def.id + '_' + Date.now() + '.jpg'; document.body.appendChild(a); a.click(); a.remove();
    flash(); AUDIO.click(); toast('📷 Foto guardada en el álbum y descargada');
  } catch (e) { toast('No se pudo guardar la foto'); }
}

/* ---------- v26: escenarios (situaciones de carrera con medallas) ---------- */
const SCENARIOS = [
  { id: 'mon_hold', name: 'Resistir en Mónaco', track: 'mon', laps: 3, driver: 'pia', pos: 1, me: ['H', 0.72], rival: ['lec', 2, 'S', 0.05], gaps: [0, 0.7], desc: 'Liderás con duras gastadas (72%). Leclerc viene a 0,7 s con blandas nuevas. En Mónaco casi no se puede pasar… ¿aguantás?', medals: [1, 2, 3] },
  { id: 'lvg_duel', name: 'Duelo en Las Vegas', track: 'lvg', laps: 3, driver: 'nor', pos: 2, rival: ['ver', 1, 'M', 0.45], me: ['S', 0.25], gaps: [0, 0.5], desc: 'Últimas 3 vueltas. Estás a medio segundo de Verstappen y tus gomas están mejor. Rectas largas y DRS: ¡a buscarlo!', medals: [1, 2, 3] },
  { id: 'gbr_back', name: 'Remontada en Silverstone', track: 'gbr', laps: 5, driver: 'ham', pos: 15, me: ['S', 0], others: ['H', 0.6], desc: 'Paraste tarde por blandas nuevas y saliste P15. Todos los demás van con duras gastadas. Recuperá todo lo que puedas.', medals: [5, 8, 10] },
  { id: 'ita_tow', name: 'Rebufo en Monza', track: 'ita', laps: 4, driver: 'lec', pos: 4, me: ['M', 0.3], gaps: [0, 0.6, 1.2, 2.2], desc: 'Estás P4 a 1 s del podio en el templo de la velocidad. Usá el rebufo y el DRS en las rectas.', medals: [2, 3, 4] },
  { id: 'jpn_wing', name: 'Alerón roto en Suzuka', track: 'jpn', laps: 4, driver: 'rus', pos: 3, me: ['M', 0.35], wing: 0.5, desc: 'Tocaste a alguien en la largada y el alerón delantero quedó dañado (50%). ¿Parás a cambiarlo o aguantás?', medals: [3, 5, 8] },
  { id: 'sgp_fuel', name: 'Nafta justa en Singapur', track: 'sgp', laps: 4, driver: 'ant', pos: 1, me: ['M', 0.4], fuelK: 0.93, gaps: [0, 1.6], desc: 'Liderás, pero calculamos mal la nafta: te falta un 7%. Usá el modo Ahorro, levantá antes de frenar… y que no te pasen.', medals: [1, 2, 99], mustFinish: true },
  { id: 'arg_home', name: 'Debut en casa', track: 'arg', laps: 5, driver: 'col', pos: 10, me: ['M', 0.2], desc: 'Gálvez explota de gente. Largás P10 en Buenos Aires con medios usados. ¡Sumá puntos frente a tu público!', medals: [6, 8, 10] },
  { id: 'bel_wet', name: 'Diluvio en Spa', track: 'bel', laps: 3, driver: 'alo', pos: 8, me: ['W', 0.2], others: ['W', 0.3], weather: 'heavy', desc: 'Llueve muchísimo en Spa. Con experiencia y cuidado se ganan posiciones: los charcos no perdonan.', medals: [3, 5, 8] },
  { id: 'bra_mix', name: 'Gomas equivocadas en Interlagos', track: 'bra', laps: 4, driver: 'bor', pos: 2, me: ['S', 0.3], others: ['I', 0.2], weather: 'light', desc: 'Empezó a llover y te quedaste afuera con lisos. Todos los demás ya pusieron intermedios. ¿Parás o arriesgás?', medals: [2, 4, 7] },
  { id: 'aze_sc', name: 'Relargada en Bakú', track: 'aze', laps: 4, driver: 'sai', pos: 6, me: ['S', 0.1], others: ['H', 0.5], sc: true, desc: 'Safety Car en pista y vos con blandas nuevas. Prepará la relargada: la recta de Bakú es enorme.', medals: [2, 4, 6] },
  { id: 'hun_hold', name: 'Defensa en Hungría', track: 'hun', laps: 4, driver: 'alb', pos: 7, me: ['H', 0.55], others: ['M', 0.25], gaps: [0, 1.5, 3, 4.5, 6, 7.5, 9, 9.6], desc: 'Estás en zona de puntos con duras viejas y el pelotón con medios viene a tu caza. Defendé cada curva.', medals: [7, 9, 10] },
  { id: 'abu_title', name: 'Final en Abu Dabi', track: 'abu', laps: 3, driver: 'pia', pos: 3, rival: ['nor', 2, 'M', 0.3], me: ['M', 0.3], gaps: [0, 1.2, 2.0], desc: 'Para ser campeón tenés que terminar adelante de Norris, que está justo delante tuyo. Tres vueltas para la gloria.', medals: [1, 2, 3], beat: 'nor' },
];
const MEDAL = { gold: '🥇', silver: '🥈', bronze: '🥉' };
function renderScenarios() {
  const el = $('#scen-body'), best = LS.get('scen', {});
  el.innerHTML = `<p class="mut">Situaciones de carrera a mitad de camino: elegí una, cumplí el objetivo y ganá la medalla. Oro, plata o bronce según cómo termines.</p><div class="scen">${SCENARIOS.map(s => { const td = TRACKS.find(t => t.id === s.track), dr = DRIVERS.find(x => x.id === s.driver); const m = s.medals; return `<div class="box"><div style="display:flex;justify-content:space-between;align-items:center"><b>${flagHTML(s.track)} ${s.name}</b><span class="medal">${MEDAL[best[s.id]] || '▫️'}</span></div><div class="mut" style="font-size:13px">${td.name} · ${s.laps} vueltas · ${dr ? dr.name : ''}</div><div style="font-size:14px">${s.desc}</div><div class="mut" style="font-size:12px">${s.beat ? `🥇 ganar · 🥈 terminar delante de ${DRIVERS.find(x => x.id === s.beat).short} · 🥉 top ${m[2]}` : `🥇 P${m[0]} · 🥈 P${m[1]}${m[2] < 99 ? ' · 🥉 P' + m[2] : ' · 🥉 terminar'}`}${s.mustFinish ? ' (sin quedarte sin nafta)' : ''}</div><button class="cta" data-s="${s.id}">Jugar ▶</button></div>`; }).join('')}</div>`;
  el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { AUDIO.init(); AUDIO.click(); startScenario(SCENARIOS.find(s => s.id === b.dataset.s)); });
}
function startScenario(sc) {
  const drv = DRIVERS.find(d => d.id === sc.driver) || DRIVERS[0];
  const cfg = { kind: 'scenario', scenario: sc.id, track: sc.track, laps: sc.laps, weather: sc.weather || 'dry', tod: 'auto', diff: 'normal', wear: 'fast', damage: 'real', tyre: 'auto', formation: false, wind: true,
    teams: TEAMS.map(t => Object.assign({}, t, { reliability: 0.95, pitCrew: 0.4 + (t.perf - 78) / 40 })), drivers: DRIVERS.map(d => Object.assign({}, d)), playerId: drv.id, mode: 'race', failures: 'off' };
  const T = getTrack(sc.track), q = simQualiTimes(cfg, T).map(x => x.id).filter(id => id !== drv.id && !(sc.rival && id === sc.rival[0]));
  const order = q.slice(); const put = (id, pos) => order.splice(Math.min(order.length, pos - 1), 0, id);
  if (sc.rival && sc.rival[1] < sc.pos) { put(sc.rival[0], sc.rival[1]); put(drv.id, sc.pos); } else { put(drv.id, sc.pos); if (sc.rival) put(sc.rival[0], sc.rival[1]); }
  cfg.gridOrder = order; cfg.gridOrderOriginal = order; APP.weekend = null; APP.challenge = null;
  startSession(cfg);
}
function setupScenario(race, cfg) {
  const sc = SCENARIOS.find(s => s.id === cfg.scenario); if (!sc) return;
  const T = race.T, order = race.cars.slice().sort((a, b) => a.startPos - b.startPos), gapOf = k => sc.gaps && sc.gaps[k] != null ? sc.gaps[k] : (sc.gaps ? sc.gaps[sc.gaps.length - 1] + (k - sc.gaps.length + 1) * 1.15 : k * 1.15);
  const span = gapOf(order.length - 1) * 52 + 60, s0 = Math.min(T.L * 0.85, Math.max(T.L * 0.3, span + 120));
  APP.intro = null; race.state = 'run'; race.formationDone = true; race.goT = race.time - 150; race.lightsOn = 0;
  order.forEach((c, k) => {
    const s = s0 - gapOf(k) * 52, p = sampleAt(T, s), lat = clamp(T.rl[p.i], -T.hw[p.i] + 1.5, T.hw[p.i] - 1.5);
    c.place(s, lat, Math.min(p.vp * 0.8, 55)); c.lap = 1; c.prevS = c.s; c.progress = c.s; c.lapHigh = 1; c.lapStart = race.time - c.s / T.L * T.refLap * 1.03; c.secStart = race.time; c.validLap = false; c.sector = c.s < T.L / 3 ? 0 : c.s < 2 * T.L / 3 ? 1 : 2;
    let ty = sc.others || null; if (c.isPlayer) ty = sc.me; else if (sc.rival && c.driver.id === sc.rival[0]) ty = [sc.rival[2], sc.rival[3]];
    if (ty) { c.tyre = ty[0]; c.wear = ty[1]; } else { c.tyre = COMPOUNDS[c.tyre].wet === COMPOUNDS[(sc.me || ['M'])[0]].wet ? c.tyre : (sc.me || ['M'])[0]; c.wear = 0.3 + Math.random() * 0.25; }
    c.temp = COMPOUNDS[c.tyre].opt; c.tw = c.tw.map(() => c.temp); c.btF = 520; c.btR = 460;
    c.usedCompounds.add(c.tyre); c.usedCompounds.add(c.tyre === 'H' ? 'M' : 'H');
    c.fuel = (race.laps + 0.2) * T.L * 0.00034 * 1.05 + 0.6;
  });
  const p = race.player;
  if (sc.wing) { p.wing = sc.wing; p.damage = Math.max(p.damage, sc.wing * 0.5); }
  if (sc.fuelK) p.fuel = (race.laps - p.s / T.L + 0.05) * T.L * 0.00034 * sc.fuelK;
  for (const c of race.cars) c.drsEligible = false;
  if (sc.sc) race.startVSC();
  hudLights(0, false);
  const m = sc.medals; setTimeout(() => { if (APP.race === race) { showMsg('📜 ' + sc.name, sc.beat ? `🥇 ganar · 🥈 terminar delante de ${(DRIVERS.find(x => x.id === sc.beat) || { short: sc.beat }).short} · 🥉 top ${m[2]}` : `🥇 P${m[0]} · 🥈 P${m[1]}${m[2] < 99 ? ' · 🥉 P' + m[2] : ' · 🥉 terminar'}`, 6500, '#ffd400'); radio(sc.desc); } }, 300);
}
function scenarioResult(race, res) {
  const sc = SCENARIOS.find(s => s.id === APP.cfg.scenario); if (!sc) return;
  const me = res.find(r => r.car.isPlayer), pos = me && !me.car.retired && !me.car.dsq && !(sc.mustFinish && me.car.fuelOut) ? me.pos : 99, m = sc.medals;
  let medal = null;
  if (sc.beat) { const r = res.find(x => x.car.driver.id === sc.beat); const ahead = pos < 99 && (!r || r.car.retired || r.pos > pos); medal = pos === 1 ? 'gold' : ahead ? 'silver' : pos <= m[2] ? 'bronze' : null; }
  else medal = pos <= m[0] ? 'gold' : pos <= m[1] ? 'silver' : pos <= m[2] ? 'bronze' : null;
  const best = LS.get('scen', {}), rank = { gold: 3, silver: 2, bronze: 1 };
  const improved = medal && (!best[sc.id] || rank[medal] > rank[best[sc.id]]); if (improved) { best[sc.id] = medal; LS.set('scen', best); }
  if (medal) achEvent('scen', { id: sc.id, medal });
  const box = document.createElement('div'); box.className = 'box'; box.style.marginBottom = '12px';
  box.innerHTML = `<h3>📜 ${sc.name}</h3><div style="font-size:20px">${medal ? `${MEDAL[medal]} ¡Medalla de ${{ gold: 'oro', silver: 'plata', bronze: 'bronce' }[medal]}!${improved ? ' <span class="mut">(nuevo récord)</span>' : ''}` : '❌ Sin medalla esta vez'}</div>`;
  const b = $('#res-body'); b.insertBefore(box, b.firstChild);
}
/* ---------- v26: entrenamiento de frenada ---------- */
function brakeZones(T) {
  const N = T.N, out = [];
  for (const c of T.corners) {
    let i = c.i, minV = T.vp[c.i];
    for (let k = 0; k < 200; k++) { const j = (c.i - k + N) % N; if (T.vp[j] > minV + 1 && T.vp[(j - 1 + N) % N] <= T.vp[j] + 0.01) i = j; if (T.vp[j] >= T.vp[(j - 1 + N) % N] - 0.001 && k > 5 && T.vp[j] > minV + 20) { i = j; break; } }
    const drop = T.vp[i] - minV;
    if (drop > 18) out.push({ bs: i * DS, apex: c.s, vIn: T.vp[i], vMin: minV, n: T.corners.indexOf(c) + 1 });
  }
  return out;
}
function setupTraining(race) {
  const T = race.T, zones = brakeZones(T);
  APP.train = { zones, armed: null, res: [], lapRes: [] };
  const grp = new THREE.Group(); GFX.world.add(grp); APP.train.grp = grp;
  const coneG = new THREE.ConeGeometry(0.32, 0.75, 12); coneG.translate(0, 0.375, 0);
  const coneM = new THREE.MeshStandardMaterial({ color: '#ff6a00', roughness: 0.6 }), bandM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
  const band = new THREE.CylinderGeometry(0.2, 0.24, 0.12, 12); band.translate(0, 0.42, 0);
  for (const z of zones) for (const side of [-1, 1]) {
    for (const ds of [0, -25, -50]) { const q = sampleAt(T, z.bs + ds), o2 = T.hw[q.i] + 0.6; const m = new THREE.Mesh(coneG, coneM); m.position.set(q.x + q.nx * side * o2, q.y, q.z + q.nz * side * o2); m.scale.setScalar(ds ? 0.7 : 1.1); m.castShadow = true; grp.add(m); if (!ds) { const b = new THREE.Mesh(band, bandM); b.position.copy(m.position); b.scale.setScalar(1.1); grp.add(b); } }
  }
  radio(`Entrenamiento de frenada: ${zones.length} curvas con conos. Frená justo al pasar el cono grande con banda blanca.`);
}
function trainTick(race, p) {
  const A = APP.train; if (!A || !A.zones.length || race.state !== 'run') return;
  const T = race.T, fwd = (a, b) => { let d = (b - a) % T.L; if (d < 0) d += T.L; return d; };
  if (!A.armed) { for (const z of A.zones) { const d = fwd(p.s, z.bs); if (d < 260 && d > 30) { A.armed = { z, brakeS: null, vMin: 1e9 }; break; } } }
  const Z = A.armed; if (!Z) return;
  if (p.brake < 0.1) Z.rel = true; // si venías frenando de la curva anterior, cuenta la próxima frenada
  if (Z.brakeS == null && Z.rel && p.brake > 0.3) Z.brakeS = p.s;
  if (fwd(Z.z.bs, p.s) < fwd(Z.z.bs, Z.z.apex) + 40) Z.vMin = Math.min(Z.vMin, p.speed);
  const past = fwd(Z.z.apex, p.s);
  if (past > 15 && past < T.L / 2) {
    let txt, col, sc;
    if (Z.brakeS == null) { txt = 'No frenaste'; col = '#ef4444'; sc = 0; }
    else { let diff = Z.brakeS - Z.z.bs; if (diff > T.L / 2) diff -= T.L; if (diff < -T.L / 2) diff += T.L; const a = Math.abs(diff);
      if (a <= 8) { txt = '¡Frenada perfecta!'; col = '#22c55e'; sc = 3; } else if (diff > 0) { txt = `Frenaste ${Math.round(a)} m tarde`; col = a > 25 ? '#ef4444' : '#f59e0b'; sc = a > 25 ? 0 : 1; } else { txt = `Frenaste ${Math.round(a)} m temprano`; col = a > 30 ? '#ef4444' : '#f59e0b'; sc = a > 30 ? 0 : 1; } }
    const vk = Math.round(Z.vMin * 3.6), ik = Math.round(Z.z.vMin * 3.6);
    showMsg(`Curva ${Z.z.n}: ${txt}`, `Velocidad mínima ${vk} km/h · ideal ~${ik} km/h`, 2200, col);
    A.res.push(sc); A.lapRes.push(sc); A.armed = null;
  }
}
function trainLapSummary() {
  const A = APP.train; if (!A) return;
  const n = A.lapRes.length, pts = A.lapRes.reduce((a, b) => a + b, 0), perf = A.lapRes.filter(x => x === 3).length;
  if (n) radio(`Vuelta terminada: ${perf} de ${n} frenadas perfectas. Puntaje ${pts} de ${n * 3}.`);
  A.lapRes = [];
}
/* ---------- v26: fantasmas para compartir (exportar / importar) ---------- */
function importGhostText(txt) {
  try { const G = JSON.parse(txt); const ok = G && G.kind === 'f1ghost' && TRACKS.some(t => t.id === G.track) && Array.isArray(G.f) && G.f.length > 10 && Array.isArray(G.s) && fin(+G.t);
      if (!ok) throw new Error('formato');
      const clean = { t: +G.t, who: String(G.who || 'Amigo').slice(0, 24), f: G.f.filter(x => Array.isArray(x) && x.length >= 5).map(x => x.slice(0, 5).map(Number)), s: G.s.filter(x => Array.isArray(x) && x.length >= 2).map(x => [+x[0], +x[1]]) };
      if (!clean.f.every(x => x.every(fin))) throw new Error('datos');
      LS.set('ghostImp_' + G.track, clean); QS.track = G.track; QS.ghostSrc = 'imp'; LS.set('quick', QS); toast(`Fantasma importado: ${fmtT(clean.t)} de ${clean.who} en ${TRACKS.find(t => t.id === G.track).name}`); return true; } catch (e) { toast('Ese archivo no es un fantasma válido'); return false; }
}

function ghostOpts() {
  const d = document.createElement('div'); d.className = 'opt';
  const draw = () => {
    const id = QS.track, mine = LS.get('ghost_' + id, null), imp = LS.get('ghostImp_' + id, null);
    d.innerHTML = `<label>Fantasma</label><div class="mut" style="font-size:13px">Tuyo: ${mine ? fmtT(mine.t) : '—'} · Importado: ${imp ? fmtT(imp.t) + (imp.who ? ' (' + imp.who + ')' : '') : '—'}</div>`;
    d.append(segOpt('Correr contra', [['mine', 'Mi mejor vuelta'], ['imp', 'Fantasma importado']], QS.ghostSrc || 'mine', v => { QS.ghostSrc = v; LS.set('quick', QS); }));
    const row = document.createElement('div'); row.className = 'row2';
    row.innerHTML = '<button id="gh-exp">⬇ Exportar mi fantasma</button><button id="gh-imp">⬆ Importar fantasma</button>';
    d.append(row);
    const row2 = document.createElement('div'); row2.className = 'row2'; row2.innerHTML = '<button id="gh-share" class="cta">🔗 Desafiar a un amigo</button><button id="gh-paste">📥 Pegar desafío</button>'; d.append(row2);
    row2.querySelector('#gh-share').onclick = () => shareChallenge(QS.track); row2.querySelector('#gh-paste').onclick = () => pasteChallenge();
    if (APP.codeChal && APP.codeChal.track === QS.track && QS.ghostSrc === 'imp') { const m = document.createElement('div'); m.className = 'mut'; m.style.marginTop = '6px'; m.innerHTML = `🔗 Desafío de <b>${APP.codeChal.who.replace(/[<>&]/g, '')}</b>: ${fmtT(APP.codeChal.t)} — ¡ganale!`; d.append(m); }
    row.querySelector('#gh-exp').onclick = () => { const g = LS.get('ghost_' + QS.track, null); if (!g) return toast('Todavía no tenés una vuelta guardada en este circuito'); const blob = new Blob([JSON.stringify({ v: 1, kind: 'f1ghost', track: QS.track, t: g.t, who: SET.name, f: g.f, s: g.s })], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `fantasma_${QS.track}_${g.t.toFixed(3)}.f1ghost`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('Fantasma exportado: pasáselo a un amigo'); };
    row.querySelector('#gh-imp').onclick = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.f1ghost,.json,application/json'; inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { if (importGhostText(r.result)) openSetup('tt'); }; r.readAsText(f); }; inp.click(); };
  };
  draw(); APP.ghostOptsDraw = draw;
  return d;
}

/* ---------------- RESULTADOS ---------------- */
function classify(race) {
  // orden final: terminados por llegada, luego no terminados por progreso (estimando su tiempo), luego abandonos
  const done = race.finishOrder.filter(c => !c.dsq).sort((a, b) => (b.lapsDone - a.lapsDone) || (a.finishTime - b.finishTime));
  const rest = race.cars.filter(c => !c.finished && !c.retired).sort((a, b) => b.progress - a.progress);
  const out = race.cars.filter(c => (c.retired && !c.finished) || c.dsq).sort((a, b) => (a.dsq - b.dsq) || (b.progress - a.progress));
  const win = done[0] || rest[0];
  const total = race.laps * race.T.L;
  for (const c of rest) {
    // tiempo proyectado
    const avg = Math.max(20, (c.progress + race.T.L) / Math.max(1, race.time - race.goT));
    const remain = total - c.progress;
    c.projected = race.time - race.goT + remain / avg + c.penalty;
    c.lapsDone = Math.min(race.laps, c.lap - 1);
  }
  rest.sort((a, b) => a.projected - b.projected);
  const list = [...done, ...rest, ...out];
  const res = list.map((c, k) => {
    const t = c.finished ? c.finishTime : c.projected;
    const winT = win ? (win.finished ? win.finishTime : win.projected) : 0;
    let gap;
    const lapsBehind = c.retired ? 0 : Math.max(0, race.laps - (c.finished ? c.lapsDone : race.laps));
    if (c.dsq) gap = 'DSQ · ' + (c.retireReason || '').replace('Descalificado · ', '');
    else if (c.retired) gap = 'ABANDONO' + (c.retireReason ? ' · ' + c.retireReason : '');
    else if (k === 0) gap = fmtT(t);
    else if (c.finished && c.lapsDone < race.laps) gap = `+${race.laps - c.lapsDone} V`;
    else gap = fmtT(t - winT, true);
    return { car: c, pos: k + 1, gap, best: c.bestLap, pits: c.pits, pts: c.retired ? 0 : (APP.cfg && APP.cfg.sprint ? [8, 7, 6, 5, 4, 3, 2, 1][k] || 0 : (POINTS[k] || 0)), grid: c.startPos };
  });
  // punto extra por la vuelta rápida (si se eligió el reglamento 2019-2024): solo si termina entre los 10 primeros
  if (race.flPoint && !(APP.cfg && APP.cfg.sprint) && race.fastest.car) { const r = res.find(x => x.car === race.fastest.car); if (r && r.pos <= 10 && !r.car.retired && !r.car.dsq) { r.pts += 1; r.fl = true; } }
  return res;
}
function finishRaceNow() {
  const race = APP.race; if (!race) return;
  if (APP.online) { if (NET.role === 'host' && !NET.results) netFinishRace(race); return; }
  if (APP.state === 'podium' || APP.state === 'results') return; // ya terminó: no saltear ni duplicar la ceremonia
  if (!APP.podium && race.mode === 'race' && !(APP.cfg && APP.cfg.sprint)) { startPodium(race); return; }
  const res = classify(race);
  APP.state = 'results'; APP.lastResults = res;
  try { statsRace(res, race, APP.cfg); } catch (e) { }
  if (APP.cfg && APP.cfg.director) endDirector();
  const cfg = APP.cfg;
  if (cfg.kind === 'career') { if (cfg.sprint) careerApplySprint(res, race); else careerApplyRace(res, race); }
  let html = `<table class="std"><tr><th>Pos</th><th>Piloto</th><th>Equipo</th><th>Tiempo</th><th>Mejor vuelta</th><th>Largó</th><th>Paradas</th><th>Pts</th></tr>`;
  for (const r of res) {
    const c = r.car, delta = r.grid - r.pos;
    html += `<tr class="${c.isPlayer ? 'me' : ''}"><td><b>${r.pos}</b></td><td><span class="tb" style="background:${c.team.c1}"></span>${c.driver.name}</td><td class="mut">${c.team.name}</td><td>${r.gap}${c.penalty ? ` <small style="color:#ff6b6b">(+${c.penalty} s)</small>` : ''}${c.isPlayer && c.slp ? ` <small style="color:#f59e0b" title="Puntos de superlicencia">SL +${c.slp}</small>` : ''}</td><td style="${race.fastest.car === c ? 'color:#c084fc;font-weight:700' : ''}">${fmtT(r.best)}${r.fl ? ' <small>+1</small>' : ''}</td><td>${r.grid} <small style="color:${delta > 0 ? '#22c55e' : delta < 0 ? '#ef4444' : '#888'}">${delta > 0 ? '▲' + delta : delta < 0 ? '▼' + (-delta) : ''}</small></td><td>${r.pits}</td><td><b>${r.pts || ''}</b></td></tr>`;
  }
  html += '</table>';
  const me = res.find(r => r.car.isPlayer);
  $('#res-title').innerHTML = `${flagHTML(race.T.def.id)} ${race.T.def.gp} — ${me ? (me.car.retired ? 'Abandono' : 'Terminaste P' + me.pos) : 'Resultados'}`;
  $('#res-body').innerHTML = html;
  const acts = $('#res-actions'); acts.innerHTML = '';
  const btn = (t, f, cta) => { const b = document.createElement('button'); b.textContent = t; if (cta) b.className = 'cta'; b.onclick = () => { AUDIO.click(); f(); }; acts.appendChild(b); };
  if (cfg.kind === 'scenario') { scenarioResult(race, res); btn('Escenarios', () => { goMenu(); setTimeout(() => { show('scen'); renderScenarios(); }, 50); }); btn('Reintentar ↺', () => { show(null); restartSession(); }, true); }
  else if (cfg.kind === 'career') btn('Continuar ▶', () => { openHub(); }, true);
  else if (cfg.sprint && APP.weekend) { btn('Menú principal', goMenu); btn('Ir a la carrera principal ▶', () => { const W = APP.weekend; W.stage = 'race'; startSession(Object.assign({}, cfg, { sprint: false, laps: W.laps, gridOrder: W.grid, gridOrderOriginal: W.grid })); }, true); }
  else { btn('Menú principal', goMenu); btn('Revancha ↺', () => { show(null); restartSession(); }, true); }
  if (cfg.sprint) { const t = $('#res-title'); t.innerHTML = '🏁 Sprint — ' + t.innerHTML; }
  checkChallenge(race, res);
  if (me && !me.car.retired && me.pos <= 3 && !cfg.sprint && cfg.kind !== 'career') $('#res-body').appendChild(interviewBox('race', me.pos));
  show('results');
}
function showQualiResults() {
  const race = APP.race; if (!race || race.mode !== 'quali') return;
  if (APP.cfg.practice) return showPracticeResults();
  if (APP.weekend && /^q[123]$/.test(APP.weekend.stage)) return showQSegment();
  const cfg = APP.cfg, T = race.T;
  const ai = APP.qualiAI || (APP.qualiAI = simQualiTimes(cfg, T, race).filter(x => x.id !== cfg.playerId));
  const myBest = Math.min(...APP.qualiLaps);
  const list = ai.concat([{ id: cfg.playerId, t: myBest }]).sort((a, b) => a.t - b.t);
  APP.qualiOrder = list.map(x => x.id);
  APP.state = 'results';
  let html = `<table class="std"><tr><th>Pos</th><th>Piloto</th><th>Equipo</th><th>Tiempo</th><th>Gap</th></tr>`;
  list.forEach((x, k) => {
    const d = cfg.drivers.find(dd => dd.id === x.id), tm = cfg.teams.find(t => t.id === d.team);
    html += `<tr class="${x.id === cfg.playerId ? 'me' : ''}"><td><b>${k + 1}</b></td><td><span class="tb" style="background:${tm.c1}"></span>${d.name}</td><td class="mut">${tm.name}</td><td>${fin(x.t) ? fmtT(x.t) : 'Sin tiempo'}</td><td>${k && fin(x.t) ? fmtT(x.t - list[0].t, true) : ''}</td></tr>`;
  });
  html += '</table>';
  const myPos = list.findIndex(x => x.id === cfg.playerId) + 1;
  $('#res-title').textContent = `Clasificación — ${myPos === 1 ? '🥇 ¡POLE POSITION!' : 'Largás P' + myPos}`;
  $('#res-body').innerHTML = html;
  const acts = $('#res-actions'); acts.innerHTML = '';
  const btn = (t, f, cta) => { const b = document.createElement('button'); b.textContent = t; if (cta) b.className = 'cta'; b.onclick = () => { AUDIO.click(); f(); }; acts.appendChild(b); };
  btn('Intentar otra vuelta', () => { APP.state = 'race'; show(null); });
  btn('Ir a la carrera ▶', () => endQuali(false), true);
  if (myPos <= 3 && !APP.qInterviewed) { APP.qInterviewed = true; $('#res-body').appendChild(interviewBox('quali', myPos, k => { const S = CAREER.save; if (cfg.kind === 'career' && S) { S.rep = clamp(S.rep + (k === 1 ? 1 : 0.5), 0, 100); saveCareer(); } })); }
  show('results');
  if (myPos === 1) { radio('¡Pole position! ¡Qué vuelta, qué vuelta!'); if (!APP.poleCounted) { APP.poleCounted = true; achEvent('pole'); } }
}
/* ---------- Fin de semana completo: práctica con objetivos, Q1/Q2/Q3 con eliminación, sprint ---------- */
function showPracticeResults() {
  const race = APP.race, cfg = APP.cfg, W = APP.weekend, T = race.T;
  const ai = APP.qualiAI || (APP.qualiAI = simQualiTimes(cfg, T, race).filter(x => x.id !== cfg.playerId));
  const target = ai.map(x => x.t).sort((a, b) => a - b)[9] * 1.01, laps = APP.qualiLaps || [];
  W.obj.laps = laps.length >= 3; W.obj.pace = laps.some(t => fin(t) && t <= target); W.obj.clean = laps.some(fin);
  W.bonus = (W.obj.laps + W.obj.pace + W.obj.clean) * 0.004;
  APP.state = 'results';
  const row = (ok, t) => `<tr><td style="font-size:20px">${ok ? '✅' : '⬜'}</td><td>${t}</td></tr>`;
  $('#res-title').textContent = 'Práctica libre — programa de pruebas';
  $('#res-body').innerHTML = `<table class="std">${row(W.obj.laps, 'Completá 3 vueltas (tenés ' + laps.length + ')')}${row(W.obj.pace, 'Bajá de ' + fmtT(target) + ' (ritmo de top 10)')}${row(W.obj.clean, 'Una vuelta limpia, sin límites de pista')}</table>
    <p>Cada objetivo cumplido le da al equipo datos del auto: <b>+${(W.bonus * 100).toFixed(1)}% de agarre</b> para la clasificación y la carrera.</p><p class="mut">Mejor vuelta: ${fmtT(Math.min(...laps.filter(fin), Infinity))}</p>`;
  const acts = $('#res-actions'); acts.innerHTML = '';
  const btn = (t, f, cta) => { const b = document.createElement('button'); b.textContent = t; if (cta) b.className = 'cta'; b.onclick = () => { AUDIO.click(); f(); }; acts.appendChild(b); };
  btn('Seguir practicando', () => { APP.state = 'race'; show(null); });
  btn('Ir a la clasificación (Q1) ▶', () => { W.stage = 'q1'; W.pool = cfg.drivers.filter(d => d.team).map(d => d.id); APP.qualiLaps = []; APP.qualiAI = null; startSession(Object.assign({}, cfg, { practice: false })); }, true);
  show('results');
}
function showQSegment() {
  const race = APP.race, cfg = APP.cfg, W = APP.weekend, T = race.T, seg = W.stage, si = +seg[1];
  const cut = seg === 'q1' ? 15 : seg === 'q2' ? 10 : 99;
  const ai = APP.qualiAI || (APP.qualiAI = simQualiTimes(cfg, T, race).filter(x => x.id !== cfg.playerId && W.pool.includes(x.id)).map(x => ({ id: x.id, t: x.t * (1 - 0.0025 * (si - 1)) })));
  const myBest = Math.min(...(APP.qualiLaps || []), Infinity);
  const list = ai.concat([{ id: cfg.playerId, t: myBest }]).sort((a, b) => a.t - b.t);
  const myPos = list.findIndex(x => x.id === cfg.playerId) + 1;
  APP.state = 'results';
  let html = `<table class="std"><tr><th>Pos</th><th>Piloto</th><th>Equipo</th><th>Tiempo</th></tr>`;
  list.forEach((x, k) => { const dd = cfg.drivers.find(q => q.id === x.id), tm = cfg.teams.find(t => t.id === dd.team); html += `<tr class="${x.id === cfg.playerId ? 'me' : ''}" style="${k >= cut ? 'opacity:.55;background:rgba(239,68,68,.12)' : ''}"><td><b>${k + 1}</b></td><td><span class="tb" style="background:${tm.c1}"></span>${dd.name}${k >= cut ? ' <span style="color:#ef4444">eliminado</span>' : ''}</td><td class="mut">${tm.name}</td><td>${fin(x.t) ? fmtT(x.t) : 'Sin tiempo'}</td></tr>`; });
  $('#res-title').textContent = `${seg.toUpperCase()} — ${cut < 99 ? (myPos <= cut ? 'P' + myPos + ' · pasás a ' + (seg === 'q1' ? 'Q2' : 'Q3') : 'P' + myPos + ' · quedás eliminado') : (myPos === 1 ? '🥇 ¡POLE POSITION!' : 'Largás P' + myPos)}`;
  $('#res-body').innerHTML = html + `<p class="mut">${cut < 99 ? 'Al terminar la sesión quedan eliminados del ' + (cut + 1) + '° para atrás.' : 'Q3: se define la pole entre los 10 mejores.'}</p>`;
  const acts = $('#res-actions'); acts.innerHTML = '';
  const btn = (t, f, cta) => { const b = document.createElement('button'); b.textContent = t; if (cta) b.className = 'cta'; b.onclick = () => { AUDIO.click(); f(); }; acts.appendChild(b); };
  btn('Intentar otra vuelta', () => { APP.state = 'race'; show(null); });
  btn(`Terminar ${seg.toUpperCase()} ▶`, () => { if (seg === 'q3' && myPos === 1 && !APP.poleCounted) { APP.poleCounted = true; achEvent('pole'); } endQSegment(list, cut); }, true);
  show('results');
}
function endQSegment(list, cut) {
  const W = APP.weekend, cfg = APP.cfg, ids = list.map(x => x.id);
  if (W.stage === 'q3') return finishWeekendQuali(ids.concat(W.elimQ2, W.elimQ1));
  if (W.stage === 'q1') W.elimQ1 = ids.slice(15); else W.elimQ2 = ids.slice(10);
  const out = ids.indexOf(cfg.playerId) >= cut;
  W.pool = ids.slice(0, cut);
  if (out) {
    // eliminado: el resto de la clasificación se simula
    let pool = W.pool.slice(); const sim = () => shuffle(pool.slice(), Math.random).sort((a, b) => (cfg.drivers.find(d => d.id === b).skill || 80) - (cfg.drivers.find(d => d.id === a).skill || 80) + (Math.random() - 0.5) * 8);
    if (W.stage === 'q1') { const q2 = sim(); W.elimQ2 = q2.slice(10); pool = q2.slice(0, 10); }
    return finishWeekendQuali(sim().concat(W.elimQ2, W.elimQ1));
  }
  W.stage = W.stage === 'q1' ? 'q2' : 'q3'; APP.qualiLaps = []; APP.qualiAI = null;
  APP.state = 'race'; show(null); showMsg(W.stage.toUpperCase(), W.stage === 'q2' ? 'Quedan 15 · eliminan 5' : 'Top 10 · ¡a buscar la pole!', 3000, '#ffd400');
}
function finishWeekendQuali(order) {
  const W = APP.weekend, cfg = APP.cfg;
  W.grid = order.filter((id, k) => order.indexOf(id) === k);
  if (cfg.kind === 'career' && CAREER.save) { CAREER.save.gridOrder = W.grid; saveCareer(); }
  if (W.sprint) { W.stage = 'sprint'; startSession(Object.assign({}, cfg, { mode: 'race', practice: false, sprint: true, laps: Math.max(2, Math.round(W.laps / 3)), gridOrder: W.grid, gridOrderOriginal: W.grid })); }
  else { W.stage = 'race'; startSession(Object.assign({}, cfg, { mode: 'race', practice: false, sprint: false, laps: W.laps, gridOrder: W.grid, gridOrderOriginal: W.grid })); }
}
function endQuali(skipped) {
  const cfg = APP.cfg, race = APP.race;
  let order = APP.qualiOrder;
  if (!order || skipped) { const ai = APP.qualiAI || simQualiTimes(cfg, race.T, race).filter(x => x.id !== cfg.playerId); const my = APP.qualiLaps && APP.qualiLaps.length ? Math.min(...APP.qualiLaps) : Infinity; order = ai.concat([{ id: cfg.playerId, t: my }]).sort((a, b) => a.t - b.t).map(x => x.id); }
  APP.qualiAI = null; APP.qualiLaps = null; APP.qualiOrder = null;
  const rcfg = Object.assign({}, cfg, { mode: 'race', gridOrder: order, gridOrderOriginal: order });
  if (cfg.kind === 'career') { CAREER.save.gridOrder = order; saveCareer(); }
  startSession(rcfg);
}

/* ---------------- ESCENA DEL MENÚ ---------------- */
function setupMenuScene() {
  const ids = TRACKS.map(t => t.id); const id = APP.menuTrack || ids[(Math.random() * ids.length) | 0]; APP.menuTrack = id;
  const T = getTrack(id);
  buildWorld(T, { tod: T.def.night ? 'night' : 'sunset', rain: 0 }); APP.worldIsMenu = true;
  const r = new Race({ track: T, mode: 'race', laps: 1 }); r.teamOrder = TEAMS.map(t => t.id);
  const cars = DRIVERS.map(d => r.addCar(d, teamById(d.team), false));
  r.setupGrid(shuffle(cars)); APP.menuRace = r;
  syncCars(r, 0, 'chase', null);
}

/* =========================================================================
   MODO CARRERA (piloto / escudería)
   ========================================================================= */
const CAREER = { save: LS.get('career', null), step: 'start', tmp: {} };
// partidas viejas guardaban el año como temporada: pasarlo a número de temporada (1, 2...)
if (CAREER.save && CAREER.save.season >= 2000) {
  const off = 2024, S0 = CAREER.save; S0.season -= off;
  (S0.results || []).forEach(r => { if (r.season >= 2000) r.season -= off; });
  (S0.history || []).forEach(h => { if (h.season >= 2000) h.season -= off; });
  S0.log = (S0.log || []).map(l => l.replace(/temporada (\d{4})/g, (m, y) => 'temporada ' + (y - off)));
  LS.set('career', S0);
}
function saveCareer() { LS.set('career', CAREER.save); }
function openCareer() { CAREER.step = 'start'; renderCareerStart(); show('career'); }
function renderCareerStart() {
  const b = $('#career-body'), S = CAREER.save;
  b.innerHTML = `
  ${S ? `<div class="box" style="margin-bottom:14px;display:flex;align-items:center;gap:14px"><div class="grow" style="flex:1"><b>Partida guardada</b><div class="mut">${S.type === 'driver' ? 'Piloto' : 'Escudería'} · ${S.player.name} · Temporada ${S.season} · Fecha ${Math.min(S.round + 1, S.calendar.length)}/${S.calendar.length}</div></div><button class="cta" id="c-cont">Continuar ▶</button></div>` : ''}
  <div class="grid2">
    <div class="box"><div class="big-num">🧑‍✈️</div><h3 style="color:#fff;font-size:22px;text-transform:none;letter-spacing:0">Carrera de piloto</h3><p class="mut">Arrancás en un equipo chico. Ganale a tu compañero, sumá reputación y recibí ofertas de los equipos grandes. ¿Llegás a campeón del mundo?</p><button id="c-driver" class="cta">Nueva carrera de piloto</button></div>
    <div class="box"><div class="big-num">🏭</div><h3 style="color:#fff;font-size:22px;text-transform:none;letter-spacing:0">Mi escudería</h3><p class="mut">Sos dueño y piloto. Manejá el presupuesto, desarrollá motor, aerodinámica y chasis, mejorá los boxes y fichá a tu compañero. Creá tu propio equipo o tomá uno existente.</p><button id="c-team" class="cta">Nueva escudería</button></div>
  </div>`;
  if (S) $('#c-cont').onclick = () => openHub();
  $('#c-driver').onclick = () => { if (S && !confirm('Esto reemplaza la partida guardada. ¿Seguir?')) return; CAREER.step = 'driver'; renderNewDriver(); };
  $('#c-team').onclick = () => { if (S && !confirm('Esto reemplaza la partida guardada. ¿Seguir?')) return; CAREER.step = 'team'; renderNewTeam(); };
}
function commonCareerOpts(tmp) {
  const d = document.createElement('div'); d.className = 'opts';
  d.append(
    textOpt('Nombre del piloto', tmp.name, v => tmp.name = v.slice(0, 24)),
    textOpt('Número', tmp.num, v => tmp.num = clamp(parseInt(v) || 7, 2, 99), 'number'),
    segOpt('Fechas por temporada', [[6, '6'], [10, '10'], [16, '16'], [24, '24 (completa)']], tmp.rounds, v => tmp.rounds = v),
    segOpt('Vueltas por carrera', [[3, '3'], [5, '5'], [8, '8'], [12, '12']], tmp.laps, v => tmp.laps = v),
    segOpt('Dificultad IA', [['easy', 'Fácil'], ['normal', 'Normal'], ['hard', 'Difícil'], ['legend', 'Leyenda']], tmp.diff, v => tmp.diff = v),
    segOpt('Clima', [['real', 'Realista (aleatorio)'], ['dry', 'Siempre seco']], tmp.weather, v => tmp.weather = v),
    segOpt('Sprints', [['none', 'No'], ['some', 'Algunas fechas'], ['all', 'Todas las fechas']], tmp.sprints || 'some', v => tmp.sprints = v),
    segOpt('Punto por vuelta rápida', [[false, 'No (2025)'], [true, 'Sí (2019-2024)']], !!tmp.flPoint, v => tmp.flPoint = v),
  );
  tmp.sprints = tmp.sprints || 'some';
  // calendario: el real (al azar según las fechas elegidas) o uno a medida
  const calBox = document.createElement('div'); calBox.className = 'cal-box';
  const drawCal = () => {
    calBox.innerHTML = '';
    calBox.append(segOpt('Calendario', [['real', 'Real (según las fechas)'], ['custom', 'Elegir circuitos y orden']], tmp.calMode || 'real', v => { tmp.calMode = v; drawCal(); }));
    if (tmp.calMode !== 'custom') return;
    tmp.cal = tmp.cal || CALENDAR_ORDER.filter(id => TRACKS.some(t => t.id === id));
    const all = CALENDAR_ORDER.filter(id => TRACKS.some(t => t.id === id)), on = tmp.cal, off = all.filter(id => !on.includes(id));
    const list = document.createElement('div'); list.className = 'cal-list';
    const row = (id, k) => { const td = TRACKS.find(t => t.id === id), r = document.createElement('div'); r.className = 'row' + (k < 0 ? ' off' : ''); r.innerHTML = `<b style="width:26px">${k < 0 ? '—' : k + 1}</b>${flagHTML(id)}<span class="grow">${td.gp}</span>${k >= 0 ? '<button data-a="up">▲</button><button data-a="dn">▼</button><button data-a="x">✕</button>' : '<button data-a="add">＋ Agregar</button>'}`;
      r.querySelectorAll('button').forEach(b => b.onclick = () => { const a = b.dataset.a; AUDIO.click();
        if (a === 'add') on.push(id); else if (a === 'x') { if (on.length > 2) on.splice(k, 1); else toast('El calendario necesita al menos 2 carreras'); } else { const j = k + (a === 'up' ? -1 : 1); if (j >= 0 && j < on.length) [on[k], on[j]] = [on[j], on[k]]; }
        drawCal(); }); return r; };
    on.forEach((id, k) => list.appendChild(row(id, k))); off.forEach(id => list.appendChild(row(id, -1)));
    const info = document.createElement('div'); info.className = 'mut'; info.style.fontSize = '13px'; info.textContent = `${on.length} carreras en el calendario (reemplaza "Fechas por temporada").`;
    calBox.append(info, list);
  };
  drawCal(); d.append(calBox);
  return d;
}
function renderNewDriver() {
  const tmp = CAREER.tmp = { name: SET.name, num: SET.num, rounds: 10, laps: 5, diff: 'normal', weather: 'real', team: 'wil' };
  const b = $('#career-body'); b.innerHTML = '<h3>Tu piloto</h3>';
  b.appendChild(commonCareerOpts(tmp));
  const h = document.createElement('h3'); h.textContent = 'Ofertas para tu primer contrato'; b.appendChild(h);
  const wrap = document.createElement('div'); b.appendChild(wrap);
  const offers = TEAMS.filter(t => t.rep <= 80);
  const draw = () => {
    wrap.innerHTML = '';
    offers.forEach(t => {
      const o = document.createElement('div'); o.className = 'offer'; o.style.outline = tmp.team === t.id ? '2px solid var(--red)' : '';
      const mate = DRIVERS.filter(d => d.team === t.id).sort((a, b) => b.skill - a.skill)[0];
      o.innerHTML = `<div class="bar" style="background:${t.c1}"></div><div class="grow"><b>${t.name}</b><div class="mut">Rendimiento ${t.perf} · Compañero: ${mate.name} · Objetivo: ${expectation(t.perf)}</div></div><button>${tmp.team === t.id ? '✔ Elegido' : 'Elegir'}</button>`;
      o.querySelector('button').onclick = () => { tmp.team = t.id; AUDIO.click(); draw(); };
      wrap.appendChild(o);
    });
  };
  draw();
  const go = document.createElement('button'); go.className = 'cta'; go.textContent = 'Firmar contrato y empezar ▶'; go.style.marginTop = '12px';
  go.onclick = () => { CAREER.save = newCareer('driver', tmp); saveCareer(); openHub(); };
  b.appendChild(go);
}
const PALETTE = [['#e10600', '#ffffff'], ['#111111', '#ffd400'], ['#0057b8', '#ffd700'], ['#6a1b9a', '#00e5ff'], ['#00a86b', '#111111'], ['#ff6f00', '#1a237e'], ['#f5f5f5', '#0aa1dd'], ['#7cfc00', '#222222']];
function renderNewTeam() {
  const tmp = CAREER.tmp = { name: SET.name, num: SET.num, rounds: 10, laps: 5, diff: 'normal', weather: 'real', own: true, teamName: 'Pampa Racing', col: 0, take: 'alp', mate: 'f2e' };
  const b = $('#career-body'); b.innerHTML = '<h3>Dueño y piloto</h3>';
  b.appendChild(commonCareerOpts(tmp));
  const area = document.createElement('div'); b.appendChild(area);
  const draw = () => {
    area.innerHTML = '';
    area.appendChild(segOpt('Equipo', [[true, 'Crear el mío (11° equipo)'], [false, 'Comprar uno existente']], tmp.own, v => { tmp.own = v; draw(); }));
    if (tmp.own) {
      area.appendChild(textOpt('Nombre del equipo', tmp.teamName, v => tmp.teamName = v.slice(0, 22)));
      const pc = document.createElement('div'); pc.className = 'opt'; pc.innerHTML = '<label>Colores</label><div class="seg"></div>';
      PALETTE.forEach((p, k) => { const bt = document.createElement('button'); bt.style.background = `linear-gradient(135deg,${p[0]} 55%,${p[1]} 55%)`; bt.style.width = '38px'; bt.style.height = '28px'; if (k === tmp.col) bt.classList.add('on'); bt.onclick = () => { tmp.col = k; draw(); }; pc.querySelector('.seg').appendChild(bt); });
      area.appendChild(pc);
      const h = document.createElement('h3'); h.textContent = 'Elegí a tu compañero (pilotos libres)'; area.appendChild(h);
      FREE_AGENTS.forEach(d => {
        const o = document.createElement('div'); o.className = 'offer'; o.style.outline = tmp.mate === d.id ? '2px solid var(--red)' : '';
        o.innerHTML = `<div class="grow"><b>#${d.num} ${d.name}</b> <span class="mut">${d.nat} · ${d.age} años</span><div class="mut">Ritmo ${d.skill} · Consistencia ${Math.round(d.cons * 100)} · Sueldo ${d.salary} M/temporada</div></div><button>${tmp.mate === d.id ? '✔' : 'Fichar'}</button>`;
        o.querySelector('button').onclick = () => { tmp.mate = d.id; draw(); };
        area.appendChild(o);
      });
      const p = document.createElement('p'); p.className = 'mut'; p.textContent = 'Equipo nuevo: auto lento (rendimiento 76) y presupuesto de 90 M. Hay que construir desde abajo.'; area.appendChild(p);
    } else {
      TEAMS.forEach(t => {
        const o = document.createElement('div'); o.className = 'offer'; o.style.outline = tmp.take === t.id ? '2px solid var(--red)' : '';
        o.innerHTML = `<div class="bar" style="background:${t.c1}"></div><div class="grow"><b>${t.name}</b><div class="mut">Rendimiento ${t.perf} · Presupuesto ${t.budget} M · Objetivo: ${expectation(t.perf)}</div></div><button>${tmp.take === t.id ? '✔' : 'Elegir'}</button>`;
        o.querySelector('button').onclick = () => { tmp.take = t.id; draw(); };
        area.appendChild(o);
      });
    }
    const go = document.createElement('button'); go.className = 'cta'; go.textContent = 'Fundar escudería y empezar ▶'; go.style.marginTop = '12px';
    go.onclick = () => { CAREER.save = newCareer('team', tmp); saveCareer(); openHub(); };
    area.appendChild(go);
  };
  draw();
}
function expectation(perf) { return perf >= 91 ? 'Pelear el campeonato' : perf >= 86 ? 'Podios' : perf >= 82 ? 'Puntos seguido' : 'Algún punto'; }
function expectedPos(perf) { return perf >= 91 ? 3 : perf >= 86 ? 6 : perf >= 82 ? 10 : 13; }
function newCareer(type, tmp) {
  const teams = TEAMS.map(t => Object.assign({}, t, { pe: t.pe || t.perf, pa: t.pa || t.perf, pc: t.pc || t.perf, reliability: clamp(0.72 + (t.perf - 78) / 80, 0.6, 0.95), pitCrew: clamp(0.4 + (t.perf - 78) / 40, 0.2, 0.9), money: t.budget, lv: { eng: 0, aero: 0, chas: 0, rel: 0, pit: 0 } }));
  const drivers = DRIVERS.map(d => Object.assign({}, d)).concat(FREE_AGENTS.map(d => Object.assign({}, d, { team: null })));
  const short = (tmp.name.trim().split(/\s+/).pop() || 'Jugador');
  const me = { id: 'you', name: tmp.name, short, num: tmp.num, skill: 84, agr: 0.6, cons: 0.85, nat: 'ARG', age: 21, team: null, isYou: true };
  let myTeam;
  if (type === 'driver') myTeam = tmp.team;
  else if (tmp.own) {
    const p = PALETTE[tmp.col];
    const t = { id: 'you_t', name: tmp.teamName || 'Mi Equipo', short: 'YOU', c1: p[0], c2: p[1], c3: p[1], perf: 76, pe: 76, pa: 76, pc: 76, budget: 90, money: 90, rep: 50, reliability: 0.7, pitCrew: 0.3, lv: { eng: 0, aero: 0, chas: 0, rel: 0, pit: 0 }, own: true };
    teams.push(t); myTeam = t.id;
    const mate = drivers.find(d => d.id === tmp.mate); mate.team = t.id;
  } else myTeam = tmp.take;
  if (!tmp.own || type === 'driver') {
    // reemplazar al piloto más débil del equipo
    const out = drivers.filter(d => d.team === myTeam).sort((a, b) => a.skill - b.skill)[0];
    out.team = null;
  }
  me.team = myTeam; drivers.push(me);
  const cal = tmp.calMode === 'custom' && tmp.cal && tmp.cal.length >= 2 ? tmp.cal.slice() : pickCalendar(tmp.rounds);
  const S = {
    type, season: 1, round: 0, calendar: cal, weatherPlan: cal.map(() => tmp.weather === 'dry' ? 'dry' : pickWeather()),
    teams, drivers, player: me, myTeam, laps: tmp.laps, diff: tmp.diff, weatherMode: tmp.weather,
    pts: {}, tpts: {}, results: [], rep: type === 'driver' ? 45 : 60, contract: type === 'driver' ? 2 : 99, history: [], log: [],
    phase: 'weekend', gridOrder: null, mateSalary: type === 'team' ? (drivers.find(d => d.team === myTeam && !d.isYou) || {}).salary || 3 : 0,
    customCal: tmp.calMode === 'custom' && tmp.cal ? tmp.cal.slice() : null, sprintMode: tmp.sprints || 'some', flPoint: !!tmp.flPoint,
  };
  careerMigrate(S);
  if (type === 'driver') S.salary = salaryFor(teams.find(t => t.id === myTeam), 2);
  S.log.unshift(type === 'driver' ? `Firmaste con ${teams.find(t => t.id === myTeam).name} por 2 temporadas.` : `Arranca la aventura de ${teams.find(t => t.id === myTeam).name}.`);
  return S;
}
// elige N fechas del calendario real manteniendo el orden (Australia primero, Abu Dabi al final)
function pickCalendar(n) {
  const real = CALENDAR_ORDER.filter(id => id !== 'arg' && TRACKS.some(t => t.id === id));
  if (n >= real.length) return real.slice(0, n);
  const keep = new Set(shuffle(real.slice(1, -1)).slice(0, n - 2)); keep.add(real[0]); keep.add(real[real.length - 1]);
  return real.filter(id => keep.has(id));
}
function pickWeather() { const r = Math.random(); return r < 0.62 ? 'dry' : r < 0.78 ? 'cloudy' : r < 0.88 ? 'light' : r < 0.94 ? 'variable' : 'heavy'; }
const WEATHER_TXT = { dry: '☀️ Seco', cloudy: '☁️ Nublado', light: '🌦 Lluvia', heavy: '⛈ Tormenta', variable: '🔀 Variable' };

function openHub(tab) {
  APP.state = 'menu'; APP.race = null; $('#hud').classList.add('hidden');
  if (!APP.worldIsMenu) { show(null); withLoader('Volviendo al campeonato', [['Preparando el escenario…', () => setupMenuScene()]]).then(() => openHub(tab)); return; }
  const S = CAREER.save; if (!S) return goMenu();
  careerMigrate(S);
  const me = S.drivers.find(d => d.isYou), team = S.teams.find(t => t.id === me.team);
  $('#hub-title').textContent = `${S.type === 'driver' ? '🧑‍✈️' : '🏭'} ${team.name} · Temporada ${S.season}`;
  $('#hub-money').innerHTML = S.type === 'team' ? `<b style="color:${team.money < 0 ? '#ef4444' : '#22c55e'}">💰 ${team.money.toFixed(1)} M</b>` : `<span class="mut">Reputación</span> <b>${Math.round(S.rep)}</b>`;
  const tabs = [['weekend', S.phase === 'season_end' ? '🏆 Fin de temporada' : '🏁 Fin de semana'], ['standings', '📊 Campeonato'], ['team', S.type === 'team' ? '🔧 Desarrollo' : '👥 Equipo'], ['calendar', '📅 Calendario']];
  CAREER.tab = tab || CAREER.tab || 'weekend';
  const tb = $('#hub-tabs'); tb.innerHTML = '';
  tabs.forEach(([k, t]) => { const b = document.createElement('button'); b.textContent = t; if (k === CAREER.tab) b.classList.add('on'); b.onclick = () => { AUDIO.click(); openHub(k); }; tb.appendChild(b); });
  const body = $('#hub-body'); body.innerHTML = '';
  ({ weekend: hubWeekend, standings: hubStandings, team: S.type === 'team' ? hubDev : hubTeam, calendar: hubCalendar })[CAREER.tab](body, S, me, team);
  show('hub');
  if (S.press && S.phase === 'weekend') setTimeout(() => showPress(S), 250);
}
function careerCfg(S, mode) {
  const td = S.calendar[S.round];
  return {
    kind: 'career', track: td, laps: S.laps, weather: S.weatherPlan[S.round], tod: 'auto', diff: S.diff, wear: S.wear || 'fast', damage: 'real', tyre: S.startTyre || 'auto', formation: S.formation === true,
    teams: S.teams.map(t => { const o = Object.assign({}, t, { perfNow: (t.pe + t.pa + t.pc) / 3 }); if (t.id === S.drivers.find(x => x.isYou).team) { const mk = ((S.morale == null ? 60 : S.morale) - 50); o.pitCrew = clamp((t.pitCrew || 0.5) + mk / 1000, 0.1, 1); o.reliability = clamp((t.reliability || 0.75) + mk / 2000, 0.5, 0.99); } return o; }), drivers: S.drivers.filter(d => d.team), playerId: 'you', mode,
    flPoint: !!S.flPoint, objective: S.obj && S.obj.round === S.round ? S.obj.label : '', status: careerStatus(S), puRisk: puState(S).risk, puLoss: puState(S).loss,
  };
}
function hubWeekend(body, S, me, team) {
  if (S.phase === 'season_end') return hubSeasonEnd(body, S, me, team);
  if (S.ban) return hubBanned(body, S, me, team);
  if (!S.obj || S.obj.round !== S.round || S.obj.season !== S.season) { S.obj = makeObjective(S, me, team); saveCareer(); }
  const isSprint = (S.sprints || []).includes(S.round);
  const td = TRACKS.find(t => t.id === S.calendar[S.round]), T = getTrack(td.id);
  const w = S.weatherPlan[S.round];
  body.innerHTML = `<div class="grid2"><div class="box gp-card"><canvas></canvas><div><div class="mut">Fecha ${S.round + 1} de ${S.calendar.length}${isSprint ? ' · ⚡ fin de semana con sprint' : ''}</div><h3>${flagHTML(td.id)} ${td.gp}</h3><div>${td.name} · ${td.city}</div><div style="margin-top:6px"><span class="pill">${(T.L / 1000).toFixed(2)} km</span><span class="pill">${S.laps} vueltas</span><span class="pill">Pronóstico: ${WEATHER_TXT[w]}</span>${td.night ? '<span class="pill">🌙 Nocturna</span>' : ''}</div></div></div>
  <div class="box"><h3>Sesiones</h3><div class="col">
   ${S.gridOrder ? `<div>✅ Clasificación terminada: largás <b>P${S.gridOrder.indexOf('you') + 1}</b>${S.gridPen ? ` <span style="color:#ef4444">(+${S.gridPen} puestos de sanción en la carrera)</span>` : ''}</div>` : `<button id="w-quali" class="cta">⏱ Clasificación (manejar)</button><button id="w-qsim">Simular clasificación</button>`}
   ${isSprint ? (S.sprintDone ? '<div>✅ Sprint terminada</div>' : `<button id="w-sprint" class="${S.gridOrder ? 'cta' : ''}" ${S.gridOrder ? '' : 'disabled'}>⚡ Sprint (${sprintLaps(S)} vueltas)</button><button id="w-ssim" ${S.gridOrder ? '' : 'disabled'}>Simular sprint</button>`) : ''}
   <button id="w-race" class="${S.gridOrder && (!isSprint || S.sprintDone) ? 'cta' : ''}" ${S.gridOrder && (!isSprint || S.sprintDone) ? '' : 'disabled'}>🏁 Carrera</button>
  </div><div id="w-opts" style="margin-top:10px"></div></div></div>
  <div class="grid2" style="margin-top:14px"><div class="box"><h3>Objetivo de la temporada</h3><div>${expectation((team.pe + team.pa + team.pc) / 3)} <span class="mut">(terminar ~P${expectedPos((team.pe + team.pa + team.pc) / 3)} o mejor)</span></div><h3>🎯 Objetivo de esta carrera</h3><div>${S.obj.label} <span class="mut">(${S.obj.reward})</span></div><h3>Tu campeonato</h3><div>${posInStandings(S, 'you')}° con <b>${S.pts.you || 0}</b> puntos · superlicencia ${slTotal(S)}/12 · rol: ${STATUS_TXT[careerStatus(S)]}</div></div>
  <div class="box"><h3>Novedades</h3><div class="mut" style="font-size:14px">${S.log.slice(0, 6).map(l => '• ' + flagsInText(l)).join('<br>')}</div></div></div>
  <div class="grid2" style="margin-top:14px"><div class="box" id="w-pu"></div><div class="box" id="w-extra"></div></div>`;
  requestAnimationFrame(() => drawTrackThumb(body.querySelector('canvas'), T, { color: team.c1 }));
  hubPU($('#w-pu'), S); hubExtra($('#w-extra'), S, me, team);
  const sp = $('#w-sprint'); if (sp) sp.onclick = () => { if (!S.gridOrder) return; const cfg = careerCfg(S, 'race'); cfg.sprint = true; cfg.laps = sprintLaps(S); cfg.gridOrder = S.gridOrder; cfg.gridOrderOriginal = S.gridOrder; startSession(cfg); };
  const ss = $('#w-ssim'); if (ss) ss.onclick = () => { if (!S.gridOrder) return; const r = quickSimResult(S, true, false); careerApplySimSprint(S, r); openHub('weekend'); };
  { const wo = $('#w-opts'); if (wo) wo.append(
      segOpt('Neumático de largada', [['auto', 'Auto (estrategia)'], ['S', 'Blando'], ['M', 'Medio'], ['H', 'Duro'], ['I', 'Inter'], ['W', 'Lluvia']], S.startTyre || 'auto', v => { S.startTyre = v; saveCareer(); }),
      segOpt('Desgaste', [['fast', 'Acelerado'], ['real', 'Realista']], S.wear || 'fast', v => { S.wear = v; saveCareer(); }),
      segOpt('Vuelta de formación', [[false, 'No'], [true, 'Sí']], S.formation === true, v => { S.formation = v; saveCareer(); })); }
  const q = $('#w-quali'); if (q) q.onclick = () => { const cfg = careerCfg(S, 'quali'); cfg.next = 'race'; startSession(cfg); };
  const qs = $('#w-qsim'); if (qs) qs.onclick = () => { const cfg = careerCfg(S, 'race'); const T2 = getTrack(cfg.track); S.gridOrder = simQualiTimes(cfg, T2).map(x => x.id); saveCareer(); openHub('weekend'); };
  $('#w-race').onclick = () => { if (!S.gridOrder || (isSprint && !S.sprintDone)) return; const cfg = careerCfg(S, 'race'); const go = applyGridPen(S.gridOrder, S.gridPen || 0); cfg.gridOrder = go; cfg.gridOrderOriginal = go; startSession(cfg); };
}
function posInStandings(S, id) { const arr = S.drivers.filter(d => d.team || S.pts[d.id]).map(d => d.id).sort((a, b) => (S.pts[b] || 0) - (S.pts[a] || 0)); return arr.indexOf(id) + 1; }
function hubStandings(body, S) {
  const ds = S.drivers.filter(d => d.team || S.pts[d.id]).sort((a, b) => (S.pts[b.id] || 0) - (S.pts[a.id] || 0));
  const ts = S.teams.slice().sort((a, b) => (S.tpts[b.id] || 0) - (S.tpts[a.id] || 0));
  let h = '<div class="grid2"><div><h3>Pilotos</h3><table class="std"><tr><th>#</th><th>Piloto</th><th>Equipo</th><th>Pts</th></tr>';
  ds.forEach((d, k) => { const t = S.teams.find(x => x.id === d.team) || { c1: '#555', name: '—' }; h += `<tr class="${d.isYou ? 'me' : ''}"><td>${k + 1}</td><td><span class="tb" style="background:${t.c1}"></span>${d.name}</td><td class="mut">${t.name}</td><td><b>${S.pts[d.id] || 0}</b></td></tr>`; });
  h += '</table></div><div><h3>Constructores</h3><table class="std"><tr><th>#</th><th>Equipo</th><th>Pts</th></tr>';
  ts.forEach((t, k) => { h += `<tr class="${t.id === S.drivers.find(d => d.isYou).team ? 'me' : ''}"><td>${k + 1}</td><td><span class="tb" style="background:${t.c1}"></span>${t.name}</td><td><b>${S.tpts[t.id] || 0}</b></td></tr>`; });
  body.innerHTML = h + '</table></div></div>';
}
function hubCalendar(body, S) {
  let h = '<table class="std"><tr><th>Fecha</th><th>Gran Premio</th><th>Clima</th><th>Tu resultado</th><th>Ganador</th></tr>';
  S.calendar.forEach((id, k) => {
    const td = TRACKS.find(t => t.id === id), r = S.results.find(x => x.round === k && x.season === S.season);
    h += `<tr class="${k === S.round ? 'me' : ''}"><td>${k + 1}</td><td>${flagHTML(td.id)} ${td.gp}</td><td>${k >= S.round ? WEATHER_TXT[S.weatherPlan[k]] : ''}</td><td>${r ? (r.banned ? '🚫 Suspendido' : r.pos ? 'P' + r.pos : 'Abandono') : ''}${(S.sprints || []).includes(k) ? ' <span class="mut">⚡</span>' : ''}</td><td>${r ? r.winner : ''}</td></tr>`;
  });
  body.innerHTML = h + '</table>';
}
function hubTeam(body, S, me, team) {
  const mate = S.drivers.find(d => d.team === team.id && !d.isYou);
  const myR = S.results.filter(r => r.season === S.season);
  let beat = 0; myR.forEach(r => { if (r.pos && (!r.matePos || r.pos < r.matePos)) beat++; });
  const perf = (team.pe + team.pa + team.pc) / 3;
  body.innerHTML = `<div class="grid2"><div class="box"><h3>${team.name}</h3><div>Rendimiento del auto: <b>${perf.toFixed(1)}</b> (${rankOf(S, team)}° de ${S.teams.length})</div><div>Motor ${team.pe.toFixed(1)} · Aero ${team.pa.toFixed(1)} · Chasis ${team.pc.toFixed(1)}</div><div>Fiabilidad ${(team.reliability * 100).toFixed(0)}% · Boxes ${(team.pitCrew * 100).toFixed(0)}%</div><h3>Contrato</h3><div>${S.contract} temporada(s) restantes · sueldo ${(S.salary || 0).toFixed(1)} M por temporada · ganado ${(S.earn || 0).toFixed(1)} M</div>${S.preOffer && S.preOffer.signed ? `<div style="color:#22c55e">✍ Precontrato firmado con ${S.teams.find(t => t.id === S.preOffer.team).name} para la próxima temporada</div>` : ''}<h3>Superlicencia</h3><div>${slTotal(S)} de 12 puntos <span class="mut">(con 12 te suspenden una carrera; cada punto vence a las 12 fechas)</span></div></div>
  <div class="box"><h3>Duelo con tu compañero</h3><div class="big-num">${beat} - ${myR.length - beat}</div><div class="mut">vs ${mate ? mate.name : '—'} (${mate ? S.pts[mate.id] || 0 : 0} pts)</div><div class="mut">Clasificación: ${S.h2h.q[0]} - ${S.h2h.q[1]} · Carrera: ${S.h2h.r[0]} - ${S.h2h.r[1]} · Rol: <b>${STATUS_TXT[careerStatus(S)]}</b></div><h3>Tu nivel</h3><div>Reputación ${Math.round(S.rep)}/100 · Ritmo ${me.skill.toFixed(1)} · Moral del equipo ${Math.round(S.morale)}/100</div><p class="mut">Ganarle a tu compañero y superar el objetivo del equipo sube tu reputación. Con reputación alta te llaman los equipos grandes al final de la temporada.</p></div></div>`;
}
function rankOf(S, team) { const p = t => (t.pe + t.pa + t.pc) / 3; return S.teams.slice().sort((a, b) => p(b) - p(a)).indexOf(team) + 1; }
const UPG = [['eng', 'Motor', 'Más potencia en rectas', 'pe'], ['aero', 'Aerodinámica', 'Más carga: curvas rápidas y frenada', 'pa'], ['chas', 'Chasis', 'Agarre mecánico y menos desgaste', 'pc'], ['rel', 'Fiabilidad', 'Menos abandonos por roturas', null], ['pit', 'Boxes', 'Paradas más rápidas', null]];
const upgCost = l => 4 + l * 2.5;
function hubDev(body, S, me, team) {
  const mate = S.drivers.find(d => d.team === team.id && !d.isYou);
  let h = `<div class="grid2"><div class="box"><h3>Desarrollo del auto (efecto desde la próxima carrera)</h3><div id="dev-focus"></div>`;
  UPG.forEach(([k, name, desc]) => {
    const l = team.lv[k], cost = upgCost(l);
    h += `<div class="upg"><div><b>${name}</b><div class="mut" style="font-size:13px">${desc}</div></div><div class="lvl">${[...Array(10)].map((_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div><button data-up="${k}" ${l >= 10 || team.money < cost ? 'disabled' : ''}>${l >= 10 ? 'MÁX' : cost.toFixed(1) + ' M'}</button></div>`;
  });
  h += `</div><div class="box"><h3>Estado</h3><div>Rendimiento: <b>${((team.pe + team.pa + team.pc) / 3).toFixed(1)}</b> (${rankOf(S, team)}° de ${S.teams.length})</div><div>Motor ${team.pe.toFixed(1)} · Aero ${team.pa.toFixed(1)} · Chasis ${team.pc.toFixed(1)}</div><div>Fiabilidad ${(team.reliability * 100).toFixed(0)}% · Boxes ${(team.pitCrew * 100).toFixed(0)}%</div>
  <h3>Finanzas por carrera</h3><div class="mut" style="font-size:14px">Patrocinio base ~${sponsorBase(team).toFixed(1)} M + 0,4 M por punto + premio por resultado.<br>Sueldo de ${mate ? mate.name : 'tu compañero'}: ${S.mateSalary} M por temporada.</div>
  <h3>Compañero</h3><div>${mate ? `#${mate.num} ${mate.name} · ritmo ${mate.skill}` : '—'}</div><p class="mut" style="font-size:13px">Podés cambiar de compañero al final de la temporada.</p></div></div>`;
  body.innerHTML = h;
  { const f = $('#dev-focus'); if (f) { f.append(segOpt('Foco del desarrollo', [['now', 'Auto de este año'], ['next', 'Auto del año que viene']], S.focus || 'now', v => { S.focus = v; saveCareer(); toast(v === 'next' ? 'Cada mejora rinde la mitad ahora, pero se guarda un 80% extra para la próxima temporada' : 'Las mejoras rinden todo en este auto'); })); const bk = S.bank || {}; const tot = (bk.pe || 0) + (bk.pa || 0) + (bk.pc || 0); if (tot > 0) { const i = document.createElement('div'); i.className = 'mut'; i.style.fontSize = '13px'; i.textContent = `Guardado para el auto nuevo: motor +${(bk.pe || 0).toFixed(1)} · aero +${(bk.pa || 0).toFixed(1)} · chasis +${(bk.pc || 0).toFixed(1)}`; f.append(i); } } }
  body.querySelectorAll('[data-up]').forEach(b => b.onclick = () => {
    const k = b.dataset.up, l = team.lv[k], cost = upgCost(l); if (team.money < cost) return;
    team.money -= cost; team.lv[k]++;
    const def = UPG.find(u => u[0] === k);
    if (def[3]) { if (S.focus === 'next') { team[def[3]] += 0.55; S.bank = S.bank || {}; S.bank[def[3]] = (S.bank[def[3]] || 0) + 0.95; } else team[def[3]] += 1.15; }
    if (k === 'rel') team.reliability = Math.min(0.98, team.reliability + 0.03);
    if (k === 'pit') team.pitCrew = Math.min(1, team.pitCrew + 0.07);
    S.log.unshift(`Mejora de ${def[1].toLowerCase()} (nivel ${team.lv[k]}).`);
    AUDIO.beep(880, 0.12, 0.15); saveCareer(); openHub('team');
  });
}
function sponsorBase(team) { return 2 + (team.rep || 50) * 0.05; }
function careerApplyRace(res, race) {
  const S = CAREER.save; if (!S || S.phase !== 'weekend') return;
  careerMigrate(S);
  const myTeamId = S.drivers.find(d => d.isYou).team;
  res.forEach(r => {
    const id = r.car.driver.id; S.pts[id] = (S.pts[id] || 0) + r.pts; S.tpts[r.car.team.id] = (S.tpts[r.car.team.id] || 0) + r.pts;
  });
  const me = res.find(r => r.car.isPlayer), mate = res.find(r => !r.car.isPlayer && r.car.team.id === myTeamId);
  const team = S.teams.find(t => t.id === myTeamId), perf = (team.pe + team.pa + team.pc) / 3;
  const exp = expectedPos(perf), pos = me.car.retired ? 21 : me.pos;
  S.results.push({ season: S.season, round: S.round, track: race.T.def.id, pos: me.car.retired ? 0 : me.pos, grid: me.grid, matePos: mate && !mate.car.retired ? mate.pos : 99, winner: res[0].car.driver.short, pts: me.pts });
  // reputación y ritmo del jugador (afecta la simulación de clasificación)
  const dRep = (exp - pos) * 1.1 + (mate && pos < mate.pos ? 2 : -1) + (pos === 1 ? 4 : 0);
  S.rep = clamp(S.rep + dRep, 0, 100);
  const meD = S.drivers.find(d => d.isYou); meD.skill = clamp(meD.skill + (pos <= exp ? 0.35 : 0.1), 75, 99);
  S.log.unshift(`[[flag:${race.T.def.id}]] ${race.T.def.gp}: ${me.car.retired ? 'abandono' : 'P' + me.pos}${me.pts ? ` (+${me.pts} pts)` : ''}. Ganó ${res[0].car.driver.short}.`);
  careerAfterRace(S, res, race, me, mate, exp);
  // finanzas (escudería)
  if (S.type === 'team') {
    const myPts = res.filter(r => r.car.team.id === myTeamId).reduce((a, r) => a + r.pts, 0);
    const best = Math.min(...res.filter(r => r.car.team.id === myTeamId && !r.car.retired).map(r => r.pos), 21);
    const prize = best <= 3 ? 3 : best <= 10 ? 1.2 : 0.3;
    const inc = sponsorBase(team) + myPts * 0.4 + prize - S.mateSalary / S.calendar.length - 1.0;
    team.money += inc; team.rep = clamp((team.rep || 50) + (exp - best) * 0.4, 20, 99);
    S.log.unshift(`Finanzas: ${inc >= 0 ? '+' : ''}${inc.toFixed(1)} M (patrocinio, premios y costos).`);
  }
  // desarrollo de los equipos de IA
  for (const t of S.teams) {
    if (S.type === 'team' && t.id === myTeamId) continue;
    const k = (t.budget || 100) / 120;
    for (const a of ['pe', 'pa', 'pc']) t[a] = clamp(t[a] + (Math.random() * 0.8 - 0.25) * k * (t.focus === 'next' ? 0.45 : 1), 70, 99);
    if (t.focus === 'next') t.nextBonus = (t.nextBonus || 0) + 0.25 * k;
  }
  S.round++; S.gridOrder = null; S.sprintDone = false; S.gridPen = 0;
  if (S.round >= S.calendar.length) seasonEnd(S);
  saveCareer();
}
function seasonEnd(S) {
  S.phase = 'season_end';
  const ds = S.drivers.filter(d => S.pts[d.id]).sort((a, b) => (S.pts[b.id] || 0) - (S.pts[a.id] || 0));
  const ts = S.teams.slice().sort((a, b) => (S.tpts[b.id] || 0) - (S.tpts[a.id] || 0));
  const myPos = posInStandings(S, 'you');
  S.history.push({ season: S.season, champ: ds[0] ? ds[0].name : '—', champTeam: ts[0] ? ts[0].name : '—', myPos, myPts: S.pts.you || 0 });
  if (ds[0] && ds[0].isYou) S.rep = clamp(S.rep + 15, 0, 100);
  try { const myT = S.drivers.find(d => d.isYou).team; achEvent('champ', { driver: !!(ds[0] && ds[0].isYou), team: S.type === 'team' && ts[0] && ts[0].id === myT }); } catch (e) { }
  // ofertas
  const myTeam = S.drivers.find(d => d.isYou).team;
  S.offers = [];
  if (S.type === 'driver') {
    S.contract--;
    for (const t of S.teams) {
      if (t.id === myTeam) continue;
      const need = (t.rep || 60) - 25;
      if (S.rep >= need && Math.random() < 0.75) S.offers.push({ team: t.id, years: 1 + ((Math.random() * 3) | 0) });
    }
    S.offers.sort((a, b) => { const p = id => { const t = S.teams.find(x => x.id === id); return t.pe + t.pa + t.pc; }; return p(b.team) - p(a.team); });
    S.offers = S.offers.slice(0, 4);
    for (const o of S.offers) o.salary = salaryFor(S.teams.find(t => t.id === o.team), o.years);
    // precontrato firmado en la mitad de la temporada: es la única opción (ya diste tu palabra)
    if (S.preOffer && S.preOffer.signed) S.offers = [Object.assign({ pre: true }, S.preOffer)];
  } else {
    const myC = ts.findIndex(t => t.id === myTeam) + 1;
    const prize = Math.max(8, 70 - myC * 6);
    const team = S.teams.find(t => t.id === myTeam); team.money += prize;
    S.log.unshift(`Premio por el ${myC}° puesto de constructores: ${prize} M.`);
  }
}
function hubSeasonEnd(body, S, me, team) {
  const h = S.history[S.history.length - 1];
  const ds = S.drivers.filter(d => S.pts[d.id]).sort((a, b) => (S.pts[b.id] || 0) - (S.pts[a.id] || 0));
  let html = `<div class="grid2"><div class="box"><h3>Campeón · Temporada ${S.season}</h3><div class="big-num">${ds[0] && ds[0].isYou ? '🏆 ¡VOS!' : '🏆'}</div><div style="font-size:22px;font-weight:900">${h.champ}</div><div class="mut">Constructores: ${h.champTeam}</div><h3>Tu temporada</h3><div>${h.myPos}° con ${h.myPts} puntos</div></div><div class="box">`;
  if (S.type === 'driver') {
    html += `<h3>Mercado de pilotos</h3>`;
    const canStay = !(S.preOffer && S.preOffer.signed) && (S.contract > 0 || S.rep >= ((team.rep || 60) - 30));
    // sin renovación ni ofertas: el equipo te da un último año con sueldo bajo (antes no quedaba ningún botón y la partida se trababa)
    const lastChance = !canStay && !S.offers.length && !(S.preOffer && S.preOffer.signed);
    html += `<div class="offer"><div class="bar" style="background:${team.c1}"></div><div class="grow"><b>Seguir en ${team.name}</b><div class="mut">${S.preOffer && S.preOffer.signed ? 'Ya firmaste con otro equipo para la próxima temporada' : S.contract > 0 ? `Contrato vigente (${S.contract} año/s)` : canStay ? 'Te ofrecen renovar 2 años' : lastChance ? 'Última oportunidad: 1 año con sueldo reducido' : 'No te renuevan el contrato'}</div></div><button data-off="stay" ${canStay || lastChance ? '' : 'disabled'}>Quedarme</button></div>`;
    S.offers.forEach((o, k) => { const t = S.teams.find(x => x.id === o.team); html += `<div class="offer"><div class="bar" style="background:${t.c1}"></div><div class="grow"><b>${t.name}</b>${o.pre ? ' <span style="color:#22c55e">· precontrato firmado</span>' : ''}<div class="mut">Rendimiento ${((t.pe + t.pa + t.pc) / 3).toFixed(1)} · ${o.years} año/s · sueldo ${(o.salary || salaryFor(t, o.years)).toFixed(1)} M/temporada · Objetivo: ${expectation((t.pe + t.pa + t.pc) / 3)}</div></div><button data-off="${k}">${o.pre ? 'Cambiar de equipo' : 'Firmar'}</button></div>`; });
    if (!S.offers.length) html += '<p class="mut">Ningún otro equipo te hizo una oferta esta vez. Subí tu reputación.</p>';
  } else {
    html += `<h3>Mercado: compañero para la próxima temporada</h3>`;
    const free = S.drivers.filter(d => !d.team && !d.isYou).sort((a, b) => b.skill - a.skill).slice(0, 6);
    const mate = S.drivers.find(d => d.team === team.id && !d.isYou);
    html += `<div class="offer"><div class="grow"><b>Mantener a ${mate ? mate.name : '—'}</b><div class="mut">Ritmo ${mate ? mate.skill : '-'}</div></div><button data-mate="keep">Mantener</button></div>`;
    free.forEach(d => { const sal = d.salary || Math.max(1.5, (d.skill - 76) * 0.8); html += `<div class="offer"><div class="grow"><b>${d.name}</b><div class="mut">Ritmo ${d.skill} · Sueldo ${sal.toFixed(1)} M</div></div><button data-mate="${d.id}">Fichar</button></div>`; });
  }
  html += '</div></div>';
  body.innerHTML = html;
  body.querySelectorAll('[data-off]').forEach(b => b.onclick = () => {
    const v = b.dataset.off, meD = S.drivers.find(d => d.isYou);
    if (v === 'stay') { if (S.contract <= 0) { const last = !S.offers.length && S.rep < ((team.rep || 60) - 30); S.contract = last ? 1 : 2; S.salary = salaryFor(team, S.contract) * (last ? 0.6 : 1 + S.rep / 400); if (last) S.log.unshift('El equipo te da una última oportunidad: 1 año con sueldo reducido.'); } }
    else {
      const o = S.offers[+v]; const newT = o.team;
      const out = S.drivers.filter(d => d.team === newT).sort((a, b) => a.skill - b.skill)[0]; out.team = meD.team; // intercambio de asientos
      meD.team = newT; S.contract = o.years; S.salary = o.salary || salaryFor(S.teams.find(t => t.id === newT), o.years); S.log.unshift(`¡Fichaste por ${S.teams.find(t => t.id === newT).name}! Sueldo ${S.salary.toFixed(1)} M por temporada.`);
    }
    S.preOffer = null;
    newSeason(S);
  });
  body.querySelectorAll('[data-mate]').forEach(b => b.onclick = () => {
    const v = b.dataset.mate;
    if (v !== 'keep') {
      const old = S.drivers.find(d => d.team === team.id && !d.isYou); if (old) old.team = null;
      const nd = S.drivers.find(d => d.id === v); nd.team = team.id; S.mateSalary = nd.salary || Math.max(1.5, (nd.skill - 76) * 0.8); team.money -= S.mateSalary * 0.3;
      S.log.unshift(`Fichaste a ${nd.name}.`);
    }
    newSeason(S);
  });
}
function newSeason(S) {
  careerMigrate(S);
  S.season++; S.round = 0; S.pts = {}; S.tpts = {}; S.phase = 'weekend'; S.gridOrder = null; S.sprintDone = false; S.gridPen = 0;
  S.calendar = S.customCal && S.customCal.length >= 2 ? S.customCal.slice() : pickCalendar(S.calendar.length); S.weatherPlan = S.calendar.map(() => S.weatherMode === 'dry' ? 'dry' : pickWeather());
  S.sprints = makeSprints(S);
  // regresión a la media + cambio de reglamento
  const myT = S.drivers.find(d => d.isYou).team;
  for (const t of S.teams) for (const a of ['pe', 'pa', 'pc']) t[a] = clamp(t[a] * 0.85 + 86 * 0.15 + (Math.random() - 0.5) * 3 + (t.nextBonus || 0) * 0.33 + (t.id === myT && S.bank ? (S.bank[a] || 0) : 0), 70, 99);
  for (const t of S.teams) { t.nextBonus = 0; t.focus = 'now'; }
  if (S.bank && Object.keys(S.bank).length) S.log.unshift('El auto nuevo estrena todo lo que desarrollamos durante el año pasado.');
  S.bank = {}; S.focus = 'now'; S.h2h = { q: [0, 0], r: [0, 0] }; S.pu = newPU(S); S.preOffer = null; S.obj = null;
  aiMarket(S);
  // pilotos envejecen / mejoran
  for (const d of S.drivers) if (!d.isYou) d.skill = clamp(d.skill + (d.age < 26 ? 0.8 : d.age > 35 ? -0.8 : 0) + (Math.random() - 0.5), 70, 98), d.age++;
  S.log.unshift(`¡Comienza la temporada ${S.season}!`);
  saveCareer(); CAREER.tab = 'weekend'; openHub('weekend');
}

/* ---------------- v26: modo carrera ampliado ---------------- */
const STATUS_TXT = { p1: 'Piloto 1 (prioridad del equipo)', p2: 'Piloto 2 (el equipo prioriza a tu compañero)', eq: 'Igualdad con tu compañero' };
const ROOKIES = [['Mateo Ferraro', 'ITA'], ['Lucas Brandt', 'GER'], ['Tomás Aguirre', 'ARG'], ['Kai Whitlock', 'GBR'], ['Hugo Lemaire', 'FRA'], ['Daniel Okafor', 'GBR'], ['Ren Takeda', 'JPN'], ['Nico Vasconcelos', 'BRA'], ['Emil Lindqvist', 'FIN'], ['Pablo Saura', 'ESP'], ['Jack Morrow', 'AUS'], ['Sebastián Roldán', 'MEX']];
function careerMigrate(S) {
  if (!S) return;
  if (S.sl == null) S.sl = []; if (S.gIdx == null) S.gIdx = (S.season - 1) * 30 + S.round;
  if (S.morale == null) S.morale = 60; if (!S.h2h) S.h2h = { q: [0, 0], r: [0, 0] };
  if (!S.pu) S.pu = newPU(S); if (S.focus == null) S.focus = 'now'; if (!S.bank) S.bank = {};
  if (S.sprintMode == null) S.sprintMode = 'none'; if (!S.sprints) S.sprints = makeSprints(S);
  if (S.earn == null) S.earn = 0; if (S.salary == null && S.type === 'driver') { const me = S.drivers.find(d => d.isYou); S.salary = salaryFor(S.teams.find(t => t.id === me.team), 2); }
  if (S.gridPen == null) S.gridPen = 0;
}
function salaryFor(team, years) { return Math.max(1, 1.2 + ((team && team.rep) || 60) * 0.045 + (years || 1) * 0.15); }
function makeSprints(S) { const n = S.calendar.length, m = S.sprintMode || 'none'; return m === 'all' ? S.calendar.map((_, k) => k) : m === 'some' ? S.calendar.map((_, k) => k).filter(k => k % 4 === 2) : []; }
function sprintLaps(S) { return Math.max(2, Math.round(S.laps / 3)); }
function slTotal(S) { return (S.sl || []).filter(e => S.gIdx - e.idx < 12).reduce((a, e) => a + e.pts, 0); }
function careerStatus(S) {
  if (!S || S.type === 'team') return 'p1';
  const h = S.h2h || { q: [0, 0], r: [0, 0] }, me = h.q[0] + h.r[0], mt = h.q[1] + h.r[1];
  return me + mt >= 4 && me - mt >= 3 ? 'p1' : me + mt >= 4 && mt - me >= 3 ? 'p2' : 'eq';
}
// unidad de potencia: 4 motores y 4 cajas por temporada; pasarse = puestos de sanción en la grilla
function newPU(S) { return { eng: 1, gb: 1, engAge: 0, gbAge: 0, max: 4 }; }
function puLife(S) { return Math.max(2, Math.round(S.calendar.length / 4)); }
function puState(S) {
  if (!S || !S.pu) return { loss: 0, risk: 0 };
  const L = puLife(S), oe = Math.max(0, S.pu.engAge - L), og = Math.max(0, S.pu.gbAge - L);
  return { loss: Math.min(0.035, oe * 0.007), risk: oe * 0.35 + og * 0.3, life: L };
}
function hubPU(el, S) {
  if (!el) return; const P = S.pu, L = puLife(S), st = puState(S);
  const bar = (age) => `<div class="pu-bar">${[...Array(Math.max(L + 2, 4))].map((_, k) => `<i class="${k < age ? (k >= L + 1 ? 'bad' : k >= L ? 'warn' : 'on') : ''}"></i>`).join('')}</div>`;
  el.innerHTML = `<h3>🔧 Unidad de potencia</h3>
   <div>Motor <b>${P.eng}/${P.max}</b> · ${P.engAge} carrera(s) de uso <span class="mut">(vida útil ~${L})</span></div>${bar(P.engAge)}
   <div>Caja de cambios <b>${P.gb}/${P.max}</b> · ${P.gbAge} carrera(s)</div>${bar(P.gbAge)}
   ${st.loss > 0 ? `<div style="color:#f59e0b">Motor gastado: −${(st.loss * 100).toFixed(1)}% de potencia y más riesgo de rotura</div>` : ''}${st.risk > 0 && !st.loss ? '<div style="color:#f59e0b">Caja gastada: más riesgo de rotura</div>' : ''}
   <div class="row2" style="margin-top:8px"><button id="pu-eng">Motor nuevo${P.eng >= P.max ? ' (−10 puestos)' : ''}</button><button id="pu-gb">Caja nueva${P.gb >= P.max ? ' (−5 puestos)' : ''}</button></div>
   <p class="mut" style="font-size:12px">Por reglamento hay ${P.max} motores y ${P.max} cajas por temporada. Usar uno más te manda atrás en la grilla de la próxima carrera.</p>`;
  const go = (k) => { const over = P[k] >= P.max, pen = k === 'eng' ? 10 : 5;
    if (over && !confirm(`Ya usaste los ${P.max} permitidos: vas a largar ${pen} puestos más atrás. ¿Seguir?`)) return;
    P[k]++; P[k + 'Age'] = 0; if (over) { S.gridPen = (S.gridPen || 0) + pen; S.log.unshift(`${k === 'eng' ? 'Motor' : 'Caja'} nuevo fuera del cupo: ${pen} puestos de sanción en la grilla.`); } else S.log.unshift(`Montamos ${k === 'eng' ? 'un motor' : 'una caja'} nuevo/a (${P[k]}/${P.max}).`);
    AUDIO.click(); saveCareer(); openHub('weekend'); };
  $('#pu-eng').onclick = () => go('eng'); $('#pu-gb').onclick = () => go('gb');
}
function applyGridPen(order, pen) {
  if (!pen || !order) return order;
  const o = order.slice(), i = o.indexOf('you'); if (i < 0) return o;
  o.splice(i, 1); o.splice(Math.min(o.length, i + pen), 0, 'you'); return o;
}
// objetivo de cada carrera: cumplirlo da reputación (y plata si sos dueño)
function makeObjective(S, me, team) {
  const perf = (team.pe + team.pa + team.pc) / 3, exp = expectedPos(perf), mate = S.drivers.find(d => d.team === team.id && !d.isYou);
  const near = S.drivers.filter(d => d.team && d.team !== team.id && !d.isYou).map(d => ({ d, t: S.teams.find(t => t.id === d.team) })).sort((a, b) => Math.abs((a.t.pe + a.t.pa + a.t.pc) / 3 - perf) - Math.abs((b.t.pe + b.t.pa + b.t.pc) / 3 - perf))[0];
  const opts = [{ type: 'pos', target: exp, label: `Terminar P${exp} o mejor` }, { type: 'gain', target: 3, label: 'Ganar al menos 3 posiciones desde la largada' }, { type: 'clean', label: 'Terminar sin sanciones de los comisarios' }];
  if (mate) opts.push({ type: 'mate', who: mate.id, label: `Terminar adelante de tu compañero (${mate.short})` });
  if (near) opts.push({ type: 'beat', who: near.d.id, label: `Terminar adelante de ${near.d.short} (${near.t.name})` });
  const o = opts[(S.season * 7 + S.round * 3) % opts.length];
  return Object.assign(o, { round: S.round, season: S.season, reward: S.type === 'team' ? '+3 reputación y +1,5 M' : '+3 reputación y premio de 0,3 M' });
}
function checkObjective(S, res, me) {
  const o = S.obj; if (!o || o.round !== S.round) return null;
  const pos = me.car.retired ? 99 : me.pos, find = id => res.find(r => r.car.driver.id === id);
  if (o.type === 'pos') return pos <= o.target;
  if (o.type === 'gain') return !me.car.retired && me.grid - me.pos >= o.target;
  if (o.type === 'clean') return !me.car.retired && !(me.car.penalty > 0) && !me.car.dsq;
  if (o.type === 'mate' || o.type === 'beat') { const r = find(o.who); return !me.car.retired && (!r || r.car.retired || r.pos > me.pos); }
  return null;
}
// todo lo que pasa después de cada carrera del campeonato
function careerAfterRace(S, res, race, me, mate, exp) {
  const meCar = me.car, team = S.teams.find(t => t.id === meCar.team.id);
  // duelo con el compañero (clasificación y carrera)
  if (mate) {
    if (me.grid < mate.grid) S.h2h.q[0]++; else S.h2h.q[1]++;
    if (!meCar.retired && (mate.car.retired || me.pos < mate.pos)) S.h2h.r[0]++; else if (!mate.car.retired) S.h2h.r[1]++;
  }
  // superlicencia: los puntos vencen a las 12 fechas; con 12 te suspenden una carrera
  S.gIdx++;
  if (meCar.slp > 0) { S.sl.push({ pts: meCar.slp, idx: S.gIdx }); S.log.unshift(`Superlicencia: +${meCar.slp} punto(s) (${slTotal(S)}/12).`); }
  S.sl = S.sl.filter(e => S.gIdx - e.idx < 12);
  if (slTotal(S) >= 12) { S.ban = true; S.sl = []; S.log.unshift('🚫 Llegaste a 12 puntos de superlicencia: te suspenden la próxima carrera.'); }
  // objetivo de la carrera
  const ok = checkObjective(S, res, me);
  if (ok === true) { S.rep = clamp(S.rep + 3, 0, 100); if (S.type === 'team') team.money += 1.5; else S.earn = (S.earn || 0) + 0.3; S.morale = clamp(S.morale + 3, 0, 100); S.log.unshift(`🎯 Objetivo cumplido: ${S.obj.label}.`); }
  else if (ok === false) { S.rep = clamp(S.rep - 1, 0, 100); S.morale = clamp(S.morale - 2, 0, 100); S.log.unshift(`🎯 Objetivo no cumplido: ${S.obj.label}.`); }
  // unidad de potencia
  S.pu.engAge++; S.pu.gbAge++;
  // sueldo (piloto)
  if (S.type === 'driver') S.earn = (S.earn || 0) + (S.salary || 0) / S.calendar.length;
  // en la mitad de la temporada: algunos equipos ya piensan en el auto del año que viene; te puede llegar un precontrato
  if (S.round + 1 === Math.ceil(S.calendar.length * 0.6)) {
    for (const t of S.teams) if (!(S.type === 'team' && t.id === team.id) && ((t.pe + t.pa + t.pc) / 3 < 84 || Math.random() < 0.25)) { t.focus = 'next'; }
    S.log.unshift('Mitad de temporada: varios equipos chicos ya pasan a desarrollar el auto del año que viene.');
    if (S.type === 'driver' && !S.preOffer) {
      const better = S.teams.filter(t => t.id !== team.id && (t.pe + t.pa + t.pc) > (team.pe + team.pa + team.pc) && S.rep >= (t.rep || 60) - 22).sort(() => Math.random() - 0.5)[0];
      if (better) { S.preOffer = { team: better.id, years: 2, salary: salaryFor(better, 2) * 1.1, signed: false }; S.log.unshift(`📞 ${better.name} te ofrece un precontrato para la próxima temporada.`); }
    }
  }
  // conferencia de prensa (se responde en el hub)
  S.press = makePress(S, me, mate, exp);
}
function careerApplySprint(res, race) {
  const S = CAREER.save; if (!S || S.phase !== 'weekend') return; careerMigrate(S);
  res.forEach(r => { const id = r.car.driver.id; S.pts[id] = (S.pts[id] || 0) + r.pts; S.tpts[r.car.team.id] = (S.tpts[r.car.team.id] || 0) + r.pts; });
  const me = res.find(r => r.car.isPlayer);
  if (me && me.car.slp > 0) { S.sl.push({ pts: me.car.slp, idx: S.gIdx }); }
  S.sprintDone = true; S.pu.engAge += 0.5; S.pu.gbAge += 0.5;
  S.log.unshift(`⚡ Sprint de ${race.T.def.gp}: ${me && !me.car.retired ? 'P' + me.pos : 'abandono'}${me && me.pts ? ` (+${me.pts} pts)` : ''}. Ganó ${res[0].car.driver.short}.`);
  saveCareer();
}
function careerApplySimSprint(S, list) {
  for (const r of list) { S.pts[r.id] = (S.pts[r.id] || 0) + r.pts; const d = S.drivers.find(x => x.id === r.id); if (d && d.team) S.tpts[d.team] = (S.tpts[d.team] || 0) + r.pts; }
  const me = list.find(r => r.id === 'you'); S.sprintDone = true; S.pu.engAge += 0.5; S.pu.gbAge += 0.5;
  S.log.unshift(`⚡ Sprint simulada: ${me ? (me.dnf ? 'abandono' : 'P' + me.pos) : '—'}${me && me.pts ? ` (+${me.pts} pts)` : ''}.`); saveCareer();
}
// resultado rápido sin manejar (sprint simulada o fecha de suspensión)
function quickSimResult(S, sprint, withoutYou) {
  const cfg = careerCfg(S, 'race'), T = getTrack(cfg.track), q = simQualiTimes(cfg, T), grid = S.gridOrder || q.map(x => x.id);
  let rows = q.map(x => ({ id: x.id, t: x.t * (1 + (Math.random() - 0.5) * 0.014) + grid.indexOf(x.id) * (sprint ? 0.12 : 0.06) + (x.id === 'you' && withoutYou ? 0.9 : 0), dnf: Math.random() < (sprint ? 0.02 : 0.045) }));
  rows.sort((a, b) => (a.dnf - b.dnf) || (a.t - b.t));
  return rows.map((r, k) => ({ id: r.id, pos: k + 1, dnf: r.dnf, pts: r.dnf ? 0 : (sprint ? [8, 7, 6, 5, 4, 3, 2, 1][k] || 0 : POINTS[k] || 0) }));
}
function hubBanned(body, S, me, team) {
  const td = TRACKS.find(t => t.id === S.calendar[S.round]);
  body.innerHTML = `<div class="box"><h3>🚫 Suspendido · ${flagHTML(td.id)} ${td.gp}</h3><p>Llegaste a 12 puntos de superlicencia y los comisarios te suspenden esta carrera. Corre el piloto de reserva de ${team.name}: sus puntos son para el equipo, no para vos.</p><p class="mut">Después de cumplir la fecha, tus puntos de superlicencia vuelven a cero.</p><button class="cta" id="ban-go">Simular la fecha ▶</button></div>`;
  $('#ban-go').onclick = () => {
    const list = quickSimResult(S, false, true);
    for (const r of list) { const d = S.drivers.find(x => x.id === r.id); if (!d || !d.team) continue; if (r.id !== 'you') S.pts[r.id] = (S.pts[r.id] || 0) + r.pts; S.tpts[d.team] = (S.tpts[d.team] || 0) + r.pts; }
    const w = S.drivers.find(x => x.id === list[0].id), res = list.find(r => r.id === 'you');
    S.results.push({ season: S.season, round: S.round, track: td.id, pos: 0, grid: 0, matePos: 99, winner: w ? w.short : '—', pts: 0, banned: true });
    S.log.unshift(`${td.gp}: suspendido. El reserva terminó ${res && !res.dnf ? 'P' + res.pos : 'afuera'}. Ganó ${w ? w.short : '—'}.`);
    S.ban = false; S.gIdx++; S.round++; S.gridOrder = null; S.sprintDone = false; S.gridPen = 0;
    if (S.round >= S.calendar.length) seasonEnd(S);
    saveCareer(); openHub('weekend');
  };
}
// precontrato de mitad de temporada y otras novedades del equipo
function hubExtra(el, S, me, team) {
  if (!el) return;
  let h = '<h3>📰 Mercado y equipo</h3>';
  if (S.preOffer && !S.preOffer.signed) { const t = S.teams.find(x => x.id === S.preOffer.team); h += `<div class="offer"><div class="bar" style="background:${t.c1}"></div><div class="grow"><b>Precontrato: ${t.name}</b><div class="mut">Para la próxima temporada · ${S.preOffer.years} años · ${S.preOffer.salary.toFixed(1)} M/temporada · rendimiento ${((t.pe + t.pa + t.pc) / 3).toFixed(1)}</div></div><button id="pre-yes" class="cta">Firmar</button><button id="pre-no">Rechazar</button></div>`; }
  else if (S.preOffer && S.preOffer.signed) h += `<div style="color:#22c55e">✍ Firmaste con ${S.teams.find(x => x.id === S.preOffer.team).name} para la próxima temporada.</div>`;
  const others = S.teams.filter(t => t.focus === 'next').map(t => t.name);
  h += `<div class="mut" style="font-size:13px;margin-top:6px">${others.length ? 'Ya trabajan en el auto del año que viene: ' + others.join(', ') + '.' : 'Todos los equipos siguen desarrollando el auto de este año.'}</div>`;
  h += `<div style="margin-top:6px">Moral del equipo: <b>${Math.round(S.morale)}/100</b> <span class="mut">(afecta las paradas en boxes y la fiabilidad)</span></div>`;
  el.innerHTML = h;
  const y = $('#pre-yes'), n = $('#pre-no');
  if (y) y.onclick = () => { S.preOffer.signed = true; S.morale = clamp(S.morale - 8, 0, 100); S.log.unshift(`✍ Firmaste un precontrato con ${S.teams.find(x => x.id === S.preOffer.team).name}. Tu equipo actual no está contento.`); saveCareer(); openHub('weekend'); };
  if (n) n.onclick = () => { S.log.unshift('Rechazaste el precontrato. Tu equipo valora la lealtad.'); S.preOffer = { team: S.preOffer.team, signed: false, rejected: true, years: 0, salary: 0 }; S.preOffer = null; S.morale = clamp(S.morale + 4, 0, 100); S.preDone = true; saveCareer(); openHub('weekend'); };
}
// mercado de pilotos de la IA al final de la temporada: retiros, novatos y cambios de equipo
function aiMarket(S) {
  const me = S.drivers.find(d => d.isYou), myT = me.team;
  for (const d of S.drivers.filter(x => !x.isYou && x.team && x.age >= 38)) {
    if (Math.random() < 0.55) { const t = d.team; d.team = null; d.retiredCareer = true; const fa = S.drivers.filter(x => !x.team && !x.isYou && !x.retiredCareer).sort((a, b) => b.skill - a.skill)[0];
      let nd = fa; if (!nd || Math.random() < 0.5) { const used = new Set(S.drivers.map(x => x.name)), pick = ROOKIES.find(r => !used.has(r[0])); if (pick) { nd = { id: 'rk' + S.season + '_' + S.drivers.length, name: pick[0], short: pick[0].split(' ').pop(), num: 30 + S.drivers.length % 60, skill: 78 + Math.random() * 6, agr: 0.6, cons: 0.8, nat: pick[1], age: 19 + (Math.random() * 3 | 0), team: null }; S.drivers.push(nd); } }
      if (nd) { nd.team = t; S.log.unshift(`👋 Se retira ${d.name}. Su lugar en ${S.teams.find(x => x.id === t).name} lo ocupa ${nd.name}.`); } else d.team = t; }
  }
  // 2-3 cambios de equipo entre pilotos de la IA (en modo escudería tu compañero no se toca)
  const pool = () => S.drivers.filter(x => !x.isYou && x.team && !(S.type === 'team' && x.team === myT));
  for (let k = 0; k < 2 + (Math.random() < 0.5 ? 1 : 0); k++) {
    const P = pool(); if (P.length < 4) break;
    const a = P[(Math.random() * P.length) | 0], cand = P.filter(x => x.team !== a.team && Math.abs(x.skill - a.skill) < 5); if (!cand.length) continue;
    const b = cand[(Math.random() * cand.length) | 0]; const ta = a.team; a.team = b.team; b.team = ta;
    S.log.unshift(`🔁 Mercado: ${a.name} pasa a ${S.teams.find(x => x.id === a.team).name} y ${b.name} a ${S.teams.find(x => x.id === b.team).name}.`);
  }
}
// conferencia de prensa después de cada carrera
function makePress(S, me, mate, exp) {
  const pos = me.car.retired ? 0 : me.pos, mateAhead = mate && !mate.car.retired && (pos === 0 || mate.pos < pos);
  let q, A;
  if (pos === 1) { q = '¡Ganaste! ¿Cómo se siente?'; A = [['Es mérito de todo el equipo, el auto fue perfecto.', 6, 1], ['Vamos por el campeonato, nadie nos para.', 1, 3], ['Ganamos, pero el auto todavía tiene problemas que hay que resolver.', -5, 2]]; }
  else if (pos && pos <= 3) { q = `P${pos} y al podio. ¿Te quedás conforme?`; A = [['Un gran resultado para el equipo.', 5, 1], ['No: yo vine a ganar.', -1, 3], ['Con un auto mejor hoy ganábamos.', -6, 1]]; }
  else if (!pos) { q = 'Abandono. ¿Qué pasó?'; A = [['Fue mi culpa, le pido disculpas al equipo.', 5, -1], ['El auto no me dejó pelear.', -7, 1], ['Son carreras: la próxima será mejor.', 1, 0]]; }
  else if (pos <= exp) { q = `P${pos}, por encima de lo esperado. ¿El secreto?`; A = [['La estrategia y las paradas fueron excelentes.', 5, 1], ['Manejé por encima del auto.', -2, 3], ['Tranquilidad y cero errores.', 2, 1]]; }
  else { q = `P${pos}, por debajo de lo esperado.${mateAhead ? ` Y tu compañero terminó adelante.` : ''}`; A = [['Hay que trabajar más, empezando por mí.', 4, 0], [mateAhead ? 'Mi compañero tuvo mejor estrategia, no mejor ritmo.' : 'Al auto le falta ritmo.', -5, 1], ['No vamos a entrar en pánico.', 1, 0]]; }
  return { q, a: A.map(([t, m, r]) => ({ t, m, r })) };
}
function showPress(S) {
  const P = S.press; if (!P || APP.screen !== 'hub') return;
  const m = $('#modal'); m.classList.remove('hidden');
  m.innerHTML = `<div class="panel"><h2>🎤 Conferencia de prensa</h2><div class="press-q">«${P.q}»</div><div class="press-a">${P.a.map((a, k) => `<button data-k="${k}">${a.t}</button>`).join('')}</div><p class="mut" style="font-size:13px;margin-top:10px">Tus respuestas cambian la moral del equipo (paradas y fiabilidad) y tu reputación.</p></div>`;
  m.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    const a = P.a[+b.dataset.k]; S.morale = clamp(S.morale + a.m, 0, 100); S.rep = clamp(S.rep + a.r, 0, 100);
    S.log.unshift(`🎤 «${a.t}» (moral ${a.m >= 0 ? '+' : ''}${a.m}, reputación ${a.r >= 0 ? '+' : ''}${a.r})`);
    S.press = null; saveCareer(); m.classList.add('hidden'); m.innerHTML = ''; AUDIO.click(); openHub(CAREER.tab);
  });
  try { navFocus(m.querySelector('button')); } catch (e) { }
}
/* entrevista corta después de la clasificación o de la carrera (también en carrera rápida) */
function interviewBox(kind, pos, onPick) {
  const Q = kind === 'quali' ? (pos === 1 ? ['¡Pole position! ¿Cómo fue la vuelta?', [['Puse todo, cada curva al límite.', 'Puse todo, cada curva al límite. ¡Mañana a ganar!'], ['El auto estuvo increíble.', 'El equipo me dio un auto increíble.'], ['Todavía se puede mejorar.', 'Contento, pero todavía se puede mejorar.']]] : [`P${pos} en la grilla. ¿Conforme?`, [['Sí, es una buena posición.', 'Es una buena posición para largar.'], ['Esperaba la pole.', 'Esperaba la pole, hay revancha en la carrera.'], ['La carrera es otra historia.', 'La carrera es otra historia: hay que tener paciencia.']]])
    : [pos === 1 ? '¡Ganaste! Unas palabras para la gente.' : `¡Podio! P${pos}. ¿Qué te deja la carrera?`, [['¡Gracias a todos los que vinieron!', '¡Gracias a todos los que vinieron!'], ['Fue durísimo, pero valió la pena.', 'Fue una carrera durísima, pero valió la pena.'], ['Dedicado al equipo.', 'Este resultado es para el equipo.']]];
  const d = document.createElement('div'); d.className = 'box'; d.style.marginTop = '12px';
  d.innerHTML = `<h3>🎤 Entrevista</h3><div class="press-q">«${Q[0]}»</div><div class="press-a">${Q[1].map((a, k) => `<button data-k="${k}">${a[0]}</button>`).join('')}</div>`;
  d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const a = Q[1][+b.dataset.k]; d.innerHTML = `<h3>🎤 Entrevista</h3><div class="press-q">«${a[1]}»</div>`; AUDIO.click(); if (onPick) onPick(+b.dataset.k); });
  return d;
}

/* ---------------- ALMACENAMIENTO: repeticiones y álbum en IndexedDB (en este navegador/dispositivo) ---------------- */
const IDB = { db: null };
function idb() {
  return new Promise((res, rej) => {
    if (IDB.db) return res(IDB.db);
    try {
      const rq = indexedDB.open('f1gp3d', 1);
      rq.onupgradeneeded = () => { const db = rq.result; for (const s of ['replays', 'album']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); };
      rq.onsuccess = () => res(IDB.db = rq.result); rq.onerror = () => rej(rq.error); rq.onblocked = () => rej(new Error('IndexedDB bloqueada'));
      setTimeout(() => rej(new Error('IndexedDB no responde')), 4000); // algunos navegadores (modo privado) nunca contestan
    } catch (e) { rej(e); }
  });
}
const idbReq = (store, mode, fn) => idb().then(db => new Promise((res, rej) => { const tx = db.transaction(store, mode), st = tx.objectStore(store), r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); }));
const idbPut = (store, obj) => idbReq(store, 'readwrite', st => st.put(obj));
const idbAll = store => idbReq(store, 'readonly', st => st.getAll());
const idbDel = (store, id) => idbReq(store, 'readwrite', st => st.delete(id));

/* ---------------- REPETICIONES ---------------- */
// se graban los últimos 2 minutos de todos los autos (15 cuadros por segundo) mientras corrés
const RPL = { frames: [], hz: 15, acc: 0, max: 15 * 120, K: 14, meta: null };
function replayReset(race, cfg) {
  RPL.frames = []; RPL.acc = 0;
  RPL.meta = { track: race.T.def.id, gp: race.T.def.gp, tod: cfg && cfg.tod, rain: race.rain, date: Date.now(), drivers: race.cars.map(c => ({ id: c.driver.id, name: c.driver.name, short: c.driver.short, num: c.driver.num, isPlayer: c.isPlayer, team: { id: c.team.id, name: c.team.name, c1: c.team.c1, c2: c.team.c2, c3: c.team.c3, perf: c.team.perf } })) };
}
function recordReplay(race, dt) {
  if (race.state !== 'run' && race.state !== 'formation') return;
  RPL.acc += dt; if (RPL.acc < 1 / RPL.hz) return; RPL.acc = 0;
  const n = race.cars.length, K = RPL.K, f = new Float32Array(n * K + 6);
  race.cars.forEach((c, i) => { const o = i * K; f[o] = c.x; f[o + 1] = c.y || 0; f[o + 2] = c.z; f[o + 3] = c.h; f[o + 4] = c.steer || 0; f[o + 5] = c.wheelRot || 0; f[o + 6] = c.wing || 0; f[o + 7] = c.rw || 0; f[o + 8] = c.noseOff ? 1 : 0;
    f[o + 9] = c.wheelOff ? (c.wheelOff[0] | c.wheelOff[1] << 1 | c.wheelOff[2] << 2 | c.wheelOff[3] << 3) : 0; f[o + 10] = c.podL || 0; f[o + 11] = c.podR || 0; f[o + 12] = c.speed || 0; f[o + 13] = c.retired ? 1 : 0; });
  const o = n * K, sc = race.sc; f[o] = sc ? 1 : 0; if (sc) { f[o + 1] = sc.x; f[o + 2] = sc.y || 0; f[o + 3] = sc.z; f[o + 4] = sc.h; } f[o + 5] = race.time;
  RPL.frames.push(f); if (RPL.frames.length > RPL.max) RPL.frames.shift();
}
const RV = { on: false, t: 0, speed: 1, playing: true, focus: 0, cam: 'tv', frames: null, back: null, saved: false, meta: null };
function openReplay(frames, meta, saved) {
  if (APP.online && !saved) return toast('La repetición no está disponible online');
  const fr = frames || RPL.frames, race = APP.race;
  if (!race || !fr || fr.length < 10) { toast('Todavía no hay nada para repetir'); return; }
  Object.assign(RV, { on: true, frames: fr, meta: meta || RPL.meta, t: saved ? 0 : Math.max(0, fr.length - 1 - RPL.hz * 15), playing: true, speed: 1, back: APP.state, saved: !!saved, cam: 'tv' });
  RV.focus = Math.max(0, race.cars.indexOf(race.player));
  APP.state = 'replay'; show(null); $('#hud').classList.add('hidden'); $('#replay-ui').classList.remove('hidden'); hidePrompt();
  renderReplayUI(); try { speechSynthesis.cancel(); } catch (e) { }
}
function closeReplay() {
  RV.on = false; $('#replay-ui').classList.add('hidden');
  if (RV.saved) { APP.race = null; goMenu(); return; }
  for (const [c, m] of GFX.cars) { const u = m.userData; for (const w of u.wheels) w.holder.visible = true; }
  if (RV.back === 'paused') { APP.state = 'paused'; show('pause'); } else APP.state = RV.back === 'results' ? 'results' : 'race';
  if (APP.state === 'results') show('results');
  $('#hud').classList.remove('hidden');
}
function renderReplayUI() {
  const el = $('#replay-ui'), race = APP.race, c = race && race.cars[RV.focus];
  const dur = RV.frames.length / RPL.hz, cur = RV.t / RPL.hz;
  el.innerHTML = `<div class="rp-top">🎬 REPETICIÓN · ${c ? c.driver.short : ''} · cámara ${({ tv: 'TV', chase: 'persecución', heli: 'helicóptero', orbit: 'órbita', onboard: 'a bordo' })[RV.cam]}</div>
   <input id="rp-slider" type="range" min="0" max="${RV.frames.length - 1}" step="1" value="${Math.round(RV.t)}">
   <div class="rp-bar"><button data-r="back">⏪ 5 s</button><button data-r="play">${RV.playing ? '⏸' : '▶'}</button><button data-r="fwd">5 s ⏩</button>
   <button data-r="speed">${RV.speed}×</button><button data-r="cam">🎥 Cámara</button><button data-r="prev">◀ Auto</button><button data-r="next">Auto ▶</button>
   ${RV.saved ? '' : '<button data-r="save">💾 Guardar</button>'}<button data-r="export">⬇ Exportar</button><button data-r="exit" class="cta">✕ Salir</button>
   <span class="rp-t">${cur.toFixed(1)} / ${dur.toFixed(1)} s</span></div>
   <div class="mut rp-help">${INPUT.dev === 'pad' ? padGlyph('b0') + ' play/pausa · ' + padGlyph('b14') + padGlyph('b15') + ' adelantar/atrasar · ' + padGlyph('b3') + ' cámara · ' + padGlyph('b4') + padGlyph('b5') + ' auto · ' + padGlyph('b1') + ' salir' : '<kbd>Espacio</kbd> play/pausa · <kbd>←</kbd><kbd>→</kbd> adelantar/atrasar · <kbd>C</kbd> cámara · <kbd>,</kbd><kbd>.</kbd> auto · <kbd>Esc</kbd> salir'}</div>`;
  el.querySelectorAll('button').forEach(b => b.onclick = () => replayCmd(b.dataset.r));
  $('#rp-slider').oninput = e => { RV.t = +e.target.value; };
}
function replayCmd(k) {
  const n = APP.race ? APP.race.cars.length : 1;
  if (k === 'play') RV.playing = !RV.playing;
  else if (k === 'back') RV.t = Math.max(0, RV.t - RPL.hz * 5);
  else if (k === 'fwd') RV.t = Math.min(RV.frames.length - 1, RV.t + RPL.hz * 5);
  else if (k === 'speed') RV.speed = { 1: 0.5, 0.5: 0.25, 0.25: 2, 2: 1 }[RV.speed] || 1;
  else if (k === 'cam') { const L = ['tv', 'chase', 'onboard', 'heli', 'orbit']; RV.cam = L[(L.indexOf(RV.cam) + 1) % L.length]; }
  else if (k === 'prev') RV.focus = (RV.focus + n - 1) % n;
  else if (k === 'next') RV.focus = (RV.focus + 1) % n;
  else if (k === 'save') saveReplay();
  else if (k === 'export') exportReplay(RV.frames, RV.meta);
  else if (k === 'exit') return closeReplay();
  AUDIO.click(); renderReplayUI();
}
addEventListener('keydown', e => {
  if (APP.state !== 'replay') return;
  const m = { Space: 'play', ArrowLeft: 'back', ArrowRight: 'fwd', KeyC: 'cam', Comma: 'prev', Period: 'next', Escape: 'exit', KeyX: 'exit' }[e.code];
  if (m) { e.preventDefault(); e.stopPropagation(); replayCmd(m); }
}, true);
function updateReplay(dt) {
  const race = APP.race, F = RV.frames; if (!race || !F) return;
  if (RV.playing) { RV.t += dt * RPL.hz * RV.speed; if (RV.t >= F.length - 1) { RV.t = F.length - 1; RV.playing = false; renderReplayUI(); } }
  const i0 = Math.floor(RV.t), i1 = Math.min(F.length - 1, i0 + 1), a = RV.t - i0, A = F[i0], B = F[i1], K = RPL.K;
  const sl = $('#rp-slider'); if (sl && document.activeElement !== sl) sl.value = Math.round(RV.t);
  const tt = document.querySelector('#replay-ui .rp-t'); if (tt) tt.textContent = `${(RV.t / RPL.hz).toFixed(1)} / ${(F.length / RPL.hz).toFixed(1)} s`;
  race.cars.forEach((c, i) => {
    const m = GFX.cars.get(c); if (!m || A.length < (i + 1) * K) return; m.visible = true;
    const o = i * K, u = m.userData, lerpA = (x, y) => x + wrapAngle(y - x) * a;
    m.visible = true; m.position.set(lerp(A[o], B[o], a), lerp(A[o + 1], B[o + 1], a), lerp(A[o + 2], B[o + 2], a)); m.rotation.y = lerpA(A[o + 3], B[o + 3]);
    const mask = A[o + 9] | 0;
    u.wheels.forEach((w, k) => { w.w.rotation.x = lerp(A[o + 5], B[o + 5], a); if (w.front) w.holder.rotation.y = -A[o + 4] * 0.35; w.holder.visible = !((mask >> k) & 1); });
    u.fwL.visible = u.fwR.visible = A[o + 6] < 0.97 && !A[o + 8]; u.rwing.visible = A[o + 7] < 0.85; u.flap.visible = A[o + 7] < 0.6;
    u.podL.scale.set(1 - A[o + 10] * 0.35, 1 - A[o + 10] * 0.3, 1); u.podR.scale.set(1 - A[o + 11] * 0.35, 1 - A[o + 11] * 0.3, 1);
    u.body.rotation.set(0, 0, 0); u.body.position.y = 0;
  });
  const o = race.cars.length * K;
  if (GFX.scMesh) { GFX.scMesh.visible = A[o] > 0.5; if (GFX.scMesh.visible) { GFX.scMesh.position.set(A[o + 1], A[o + 2], A[o + 3]); GFX.scMesh.rotation.y = A[o + 4]; } }
  if (GFX.ghMesh) GFX.ghMesh.visible = false;
  // cámara
  const m = GFX.cars.get(race.cars[RV.focus]); if (!m) return;
  const p = m.position, h = m.rotation.y, fx = Math.sin(h), fz = Math.cos(h), cam = GFX.camera, T = race.T;
  RV.ang = (RV.ang || 0) + dt * 0.35;
  let fov = 55;
  if (RV.cam === 'tv') { let best = GFX.tvCams[0], bd = 1e18; for (const tc of GFX.tvCams) { const d = (tc.x - p.x) ** 2 + (tc.z - p.z) ** 2; if (d < bd) { bd = d; best = tc; } } cam.position.set(best.x, best.y, best.z); fov = clamp(1800 / Math.max(Math.sqrt(bd), 10), 8, 60); }
  else if (RV.cam === 'chase') cam.position.set(p.x - fx * 7, p.y + 2.3, p.z - fz * 7);
  else if (RV.cam === 'onboard') { cam.position.set(p.x - fx * 0.5, p.y + 1.32, p.z - fz * 0.5); cam.lookAt(p.x + fx * 20, p.y + 0.9, p.z + fz * 20); fov = 72; }
  else if (RV.cam === 'heli') cam.position.set(p.x - fx * 30, p.y + 38, p.z - fz * 30);
  else cam.position.set(p.x + Math.sin(RV.ang) * 8, p.y + 2.4, p.z + Math.cos(RV.ang) * 8);
  if (RV.cam !== 'onboard') cam.lookAt(p.x, p.y + 0.5, p.z);
  if (Math.abs(cam.fov - fov) > 0.1) { cam.fov = fov; cam.updateProjectionMatrix(); }
  if (GFX.sky) GFX.sky.position.copy(cam.position);
  if (GFX.sun) { GFX.sun.position.set(p.x + GFX.sunDir.x * 150, p.y + GFX.sunDir.y * 150, p.z + GFX.sunDir.z * 150); GFX.sun.target.position.copy(p); }
}
function packReplay(frames) { const len = frames[0].length, buf = new Float32Array(len * frames.length); frames.forEach((f, k) => buf.set(f, k * len)); return { len, buf }; }
function unpackReplay(len, buf) { const fr = []; for (let k = 0; k + len <= buf.length; k += len) fr.push(buf.subarray(k, k + len)); return fr; }
async function saveReplay() {
  try {
    const { len, buf } = packReplay(RV.frames), meta = RV.meta;
    const all = (await idbAll('replays')) || []; all.sort((a, b) => a.id - b.id); while (all.length >= 10) await idbDel('replays', all.shift().id);
    await idbPut('replays', { id: Date.now(), date: Date.now(), gp: meta.gp, track: meta.track, meta, hz: RPL.hz, len, data: buf.buffer.slice(0) });
    toast('💾 Repetición guardada (Menú → Repeticiones)');
  } catch (e) { toast('No se pudo guardar: ' + (e && e.message || e)); }
}
function exportReplay(frames, meta) {
  try {
    const { len, buf } = packReplay(frames), bytes = new Uint8Array(buf.buffer); let bin = ''; for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    const blob = new Blob([JSON.stringify({ v: 1, hz: RPL.hz, len, meta, data: btoa(bin) })], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `repeticion_${(meta.gp || 'gp').replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.f1rep`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('⬇ Repetición exportada como archivo .f1rep');
  } catch (e) { toast('No se pudo exportar'); }
}
async function watchReplayRecord(rec) {
  const meta = rec.meta, T = getTrack(meta.track);
  await withLoader('Cargando repetición', [['Armando el circuito…', () => { buildWorld(T, { tod: meta.tod === 'night' || meta.tod === 'sunset' ? meta.tod : meta.tod === 'dusk' ? 'sunset' : 'day', rain: meta.rain || 0, teams: meta.drivers.map(d => d.team) }); APP.worldIsMenu = false; }],
    ['Preparando autos…', () => {
      const r = new Race({ track: T, mode: 'race', laps: 1 }); r.teamOrder = [];
      meta.drivers.forEach(d => r.addCar({ id: d.id, name: d.name, short: d.short, num: d.num, skill: 85 }, d.team, d.isPlayer));
      r.setupGrid(r.cars.slice()); APP.race = r; APP.menuRace = null; syncCars(r, 0, 'chase', r.player);
    }]]);
  openReplay(unpackReplay(rec.len, new Float32Array(rec.data)), meta, true);
}
async function renderReplays() {
  const el = $('#replays-body'); el.innerHTML = '<p class="mut">Cargando…</p>';
  let list = []; try { list = (await idbAll('replays')) || []; } catch (e) { }
  list.sort((a, b) => b.id - a.id);
  el.innerHTML = `<p class="mut" style="font-size:13px">Las repeticiones se guardan <b>en este navegador</b> (IndexedDB, hasta 10). Para pasarlas a otro dispositivo usá <b>Exportar</b> y después <b>Importar</b> el archivo .f1rep. En carrera: tecla <kbd>${KEYNAME(SET.keys.replay[0])}</kbd> o el menú de pausa para ver la repetición instantánea.</p>
   <div class="rp-list">${list.map(r => `<div class="rp-item"><div><b>${flagHTML(r.track)} ${r.gp}</b><div class="mut">${new Date(r.date).toLocaleString('es-AR')} · ${(unpackReplay(r.len, new Float32Array(r.data)).length / r.hz).toFixed(0)} s</div></div><div><button data-w="${r.id}" class="cta">▶ Ver</button><button data-x="${r.id}">⬇</button><button data-d="${r.id}">🗑</button></div></div>`).join('') || '<p>No hay repeticiones guardadas todavía.</p>'}</div>
   <label class="btnlike">📂 Importar archivo .f1rep<input id="rp-import" type="file" accept=".f1rep,.json" hidden></label>`;
  el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => watchReplayRecord(list.find(r => r.id == b.dataset.w)));
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { const r = list.find(r => r.id == b.dataset.x); exportReplay(unpackReplay(r.len, new Float32Array(r.data)), r.meta); });
  el.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { await idbDel('replays', +b.dataset.d); renderReplays(); });
  $('#rp-import').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()), bin = atob(j.data), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      await idbPut('replays', { id: Date.now(), date: j.meta.date || Date.now(), gp: j.meta.gp, track: j.meta.track, meta: j.meta, hz: j.hz, len: j.len, data: u8.buffer }); toast('Repetición importada'); renderReplays(); }
    catch (err) { toast('Archivo inválido'); }
  };
}

/* ---------------- ÁLBUM DE FOTOS DEL PODIO ---------------- */
function snapPodium(race, res) {
  try {
    GFX.renderer.render(GFX.scene, GFX.camera);
    const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d');
    g.drawImage(GFX.renderer.domElement, 0, 0, 640, 360);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 300, 640, 60); g.fillStyle = '#ffd400'; g.font = 'bold 20px Arial'; g.fillText('🏆 ' + race.T.def.gp, 14, 324);
    g.fillStyle = '#fff'; g.font = '15px Arial'; g.fillText(`1. ${res[0].car.driver.name}   2. ${res[1].car.driver.short}   3. ${res[2].car.driver.short}`, 14, 347);
    const myPos = res.findIndex(r => r.car.isPlayer) + 1;
    idbPut('album', { id: Date.now(), date: Date.now(), gp: race.T.def.gp, track: race.T.def.id, img: c.toDataURL('image/jpeg', 0.82), podium: res.map(r => r.car.driver.short), me: myPos, season: CAREER.save && APP.cfg && APP.cfg.kind === 'career' ? CAREER.save.season : null }).catch(() => { });
  } catch (e) { }
}
async function renderAlbum() {
  const el = $('#album-body'); el.innerHTML = '<p class="mut">Cargando…</p>';
  let list = []; try { list = (await idbAll('album')) || []; } catch (e) { }
  list.sort((a, b) => b.id - a.id);
  el.innerHTML = `<p class="mut" style="font-size:13px">Cada podio se fotografía solo y queda guardado en este navegador.</p><div class="album">${list.map(p => `<figure><img src="${p.img}" alt=""><figcaption>${flagHTML(p.track)} ${p.gp}${p.season ? ' · Temporada ' + p.season : ''}<br><span class="mut">${new Date(p.date).toLocaleDateString()}${p.me ? ' · terminaste P' + p.me : ''}</span> <button data-d="${p.id}">🗑</button></figcaption></figure>`).join('') || '<p>Todavía no hay fotos. ¡Subite a un podio!</p>'}</div>`;
  el.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { await idbDel('album', +b.dataset.d); renderAlbum(); });
  el.querySelectorAll('img').forEach(im => im.onclick = () => { const w = window.open(); if (w) w.document.write(`<img src="${im.src}" style="max-width:100%">`); });
}

/* ---------------- GRÁFICOS DE TV ---------------- */
const TVG = { t: 0, until: 0, cool: {} };
function tvGraphic(html, secs, key, cool) {
  const now = performance.now(); if (now < TVG.until || (TVG.cool[key] || 0) > now) return false;
  const el = $('#tvg'); el.innerHTML = html; el.classList.add('on'); TVG.until = now + secs * 1000; TVG.cool[key] = now + (cool || 30) * 1000;
  clearTimeout(TVG.h); TVG.h = setTimeout(() => el.classList.remove('on'), secs * 1000); return true;
}
function tvTick(race, dt) {
  if (race.mode !== 'race' || race.state !== 'run') return;
  const T = race.T;
  // trampa de velocidad: el punto más rápido del circuito
  if (APP.trapS == null) { let bi = 0; for (let i = 0; i < T.N; i++) if (T.vp[i] > T.vp[bi]) bi = i; APP.trapS = bi * DS; APP.trap = new Map(); }
  for (const c of race.cars) { if (c.retired) continue; const prev = c.trapPrev == null ? c.s : c.trapPrev; let d0 = prev - APP.trapS, d1 = c.s - APP.trapS; if (d0 < 0 && d1 >= 0 && d1 < 50) { const v = Math.round(c.speed * 3.6); if (v > (APP.trap.get(c) || 0)) APP.trap.set(c, v); } c.trapPrev = c.s; }
  if ((TVG.t += dt) < 1) return; TVG.t = 0;
  const o = race.order || race.cars, lead = o[0];
  // batalla
  for (let k = 1; k < Math.min(o.length, 12); k++) {
    const a = o[k - 1], b = o[k]; if (a.retired || b.retired || a.pit || b.pit || a.finished) continue;
    const gap = (a.progress - b.progress) / Math.max(20, b.speed);
    if (gap > 0 && gap < 0.45 && race.time - race.goT > 30) { if (tvGraphic(`<div class="tv-h">⚔ BATALLA POR P${k}</div><div class="tv-b"><span style="border-color:${a.team.c1}">${a.driver.short}</span> <b>${gap.toFixed(2)} s</b> <span style="border-color:${b.team.c1}">${b.driver.short}</span></div>`, 5, 'battle' + k, 45)) return; }
  }
  // probabilidad de victoria (ritmo, diferencia, gomas y vueltas que quedan)
  if (lead && lead.lap >= 2 && race.laps - lead.lap >= 1) {
    const left = Math.max(0.5, race.laps - lead.lap + 1 - lead.s / race.T.L), live = o.filter(c => !c.retired).slice(0, 6);
    const sc = live.map(c => { const gapL = Math.max(0, (c.gap || 0) - (lead.gap || 0)) + c.penalty - lead.penalty; const pace = fin(c.bestLap) && fin(lead.bestLap) ? c.bestLap - lead.bestLap : 0; return { c, w: Math.exp(-gapL / (left * 1.6 + 1.5) - pace * 0.9 - c.wear * 0.8) }; });
    const sum = sc.reduce((a, x) => a + x.w, 0) || 1; sc.sort((a, b) => b.w - a.w);
    if (tvGraphic(`<div class="tv-h">🏆 PROBABILIDAD DE VICTORIA</div>${sc.slice(0, 4).map(x => `<div class="tv-r"><span style="border-left:4px solid ${x.c.team.c1};padding-left:6px">${x.c.driver.short}</span><b>${Math.round(x.w / sum * 100)}%</b></div><div class="tv-bar"><i style="width:${Math.round(x.w / sum * 100)}%;background:${x.c.team.c1}"></i></div>`).join('')}`, 6, 'winp', 100)) return;
  }
  // ritmo: vos contra el de adelante (promedio de las últimas vueltas)
  { const p = race.player, a = p && o[p.pos - 2];
    if (p && a && !p.retired && !a.retired && p.lapTimes.length >= 2 && a.lapTimes.length >= 2) {
      const avg = c => { const l = c.lapTimes.slice(-3); return l.reduce((x, y) => x + y, 0) / l.length; }, d = avg(p) - avg(a);
      if (tvGraphic(`<div class="tv-h">📈 RITMO · ÚLTIMAS VUELTAS</div><div class="tv-r"><span>${p.driver.short}</span><b>${fmtT(avg(p))}</b></div><div class="tv-r"><span>${a.driver.short} (P${a.pos})</span><b>${fmtT(avg(a))}</b></div><div class="tv-r"><span>${d < 0 ? 'Sos más rápido' : 'Sos más lento'}</span><b style="color:${d < 0 ? '#22c55e' : '#ef4444'}">${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2)} s/v</b></div>`, 6, 'pace', 90)) return;
    }
    // gráfico de la diferencia vuelta a vuelta
    const H = (APP.gapHist || []).filter(x => x.ga != null && fin(x.ga) && x.ga >= 0 && x.ga < 40);
    if (H.length >= 3) {
      const mx = Math.max(1, ...H.map(x => x.ga)), w = 200, h = 60, pts = H.map((x, i) => `${(i / (H.length - 1) * w).toFixed(1)},${(h - x.ga / mx * (h - 6) - 3).toFixed(1)}`).join(' ');
      if (tvGraphic(`<div class="tv-h">📉 DIFERENCIA CON ${H[H.length - 1].na.toUpperCase()}</div><svg width="${w}" height="${h}" style="display:block;margin:4px 0"><polyline points="${pts}" fill="none" stroke="#38bdf8" stroke-width="2.5"/></svg><div class="tv-r"><span>Vuelta ${H[0].lap} → ${H[H.length - 1].lap}</span><b>${H[0].ga.toFixed(1)} → ${H[H.length - 1].ga.toFixed(1)} s</b></div>`, 6, 'gapchart', 110)) return;
    }
  }
  // trampa de velocidad cada tanto
  if (lead && lead.lap >= 2 && APP.trap.size > 3) {
    const top = [...APP.trap.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3);
    if (tvGraphic(`<div class="tv-h">🚀 TRAMPA DE VELOCIDAD</div>${top.map(([c, v], k) => `<div class="tv-r"><span>${k + 1}. ${c.driver.short}</span><b>${v} km/h</b></div>`).join('')}`, 6, 'trap', 120)) return;
  }
}
function tvLapCompare(race, p) {
  if (!p.lastLap || !fin(p.lastLap) || race.mode === 'tt') return;
  const bestS = [0, 1, 2].map(n => Math.min(...race.cars.map(c => c.bestSec[n]).filter(fin)));
  const rows = p.sectors.map((t, n) => { const dl = t - bestS[n]; return `<div class="tv-r"><span>S${n + 1} ${t.toFixed(3)}</span><b style="color:${dl <= 0.0005 ? '#c084fc' : dl < 0.2 ? '#22c55e' : '#facc15'}">${dl <= 0.0005 ? 'MEJOR' : '+' + dl.toFixed(3)}</b></div>`; }).join('');
  TVG.until = 0; tvGraphic(`<div class="tv-h">⏱ TU VUELTA ${fmtT(p.lastLap)}</div>${rows}<div class="tv-r mut"><span>vs. mejores sectores de la sesión</span></div>`, 6, 'lapcmp', 0);
}

/* ---------------- DESAFÍOS SEMANALES ---------------- */
const CHALLENGES = [
  { txt: gp => `Ganá el ${gp} largando último`, grid: 'back', weather: 'dry', laps: 5, check: (p, res) => p.pos === 1 },
  { txt: gp => `Subite al podio del ${gp} bajo la lluvia`, grid: 'sim', weather: 'light', laps: 5, check: (p) => p.pos <= 3 },
  { txt: gp => `Top 5 en el ${gp} sin ninguna penalización`, grid: 'sim', weather: 'dry', laps: 5, check: (p, res, c) => p.pos <= 5 && !c.penalty && !c.dsq },
  { txt: gp => `Ganá el ${gp} con el Alpine de Colapinto`, grid: 'sim', weather: 'dry', laps: 4, driver: 'col', check: (p) => p.pos === 1 },
  { txt: gp => `Remontá: largá último y terminá top 10 en el ${gp}`, grid: 'back', weather: 'variable', laps: 6, check: (p) => p.pos <= 10 },
  { txt: gp => `Marcá la vuelta rápida en el ${gp} de noche`, grid: 'sim', weather: 'dry', laps: 5, tod: 'night', check: (p, res, c, race) => race.fastest && race.fastest.car === c },
  { txt: gp => `Ganá el ${gp} con autos turbo de los 80`, grid: 'sim', weather: 'dry', laps: 4, era: '80s', check: (p) => p.pos === 1 },
  { txt: gp => `Terminá el ${gp} con tormenta sin abandonar`, grid: 'sim', weather: 'heavy', laps: 4, check: (p, res, c) => !c.retired && !c.dsq },
];
// la semana arranca el lunes (antes cambiaba el sábado aunque el cartel decía lunes)
function weekSeed() { const d = new Date(), m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); return m.getFullYear() * 10000 + (m.getMonth() + 1) * 100 + m.getDate(); }
function weeklyChallenges() {
  const seed = weekSeed(), rnd = mulberry32(seed), pick = shuffle([...CHALLENGES.keys()], rnd).slice(0, 3);
  return pick.map((ci, k) => { const tr = TRACKS[(rnd() * TRACKS.length) | 0]; return { seed, k, ci, track: tr.id, gp: tr.gp, C: CHALLENGES[ci], txt: CHALLENGES[ci].txt(tr.gp) }; });
}
function renderChallenges() {
  const el = $('#chal-body'), list = weeklyChallenges(), done = LS.get('chal_' + list[0].seed, []);
  const d = new Date(), next = new Date(d); next.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  el.innerHTML = `<p class="mut">Tres desafíos nuevos cada semana. Se renuevan el ${next.toLocaleDateString('es-AR')}.</p>` + list.map(ch => `<div class="chal ${done.includes(ch.k) ? 'done' : ''}"><div class="cf">${flagHTML(ch.track)}</div><div><b>${ch.txt}</b><div class="mut">${ch.C.laps} vueltas${ch.C.era ? ' · ' + ERAS[ch.C.era].name : ''}</div></div><div>${done.includes(ch.k) ? '✅ Completado' : `<button class="cta" data-c="${ch.k}">Jugar ▶</button>`}</div></div>`).join('');
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
    const ch = list[+b.dataset.c], C = ch.C;
    Object.assign(QS, { track: ch.track, grid: C.grid, weather: C.weather, laps: C.laps, tod: C.tod || 'auto', era: C.era || 'modern' }); if (C.driver) QS.driver = C.driver;
    APP.challengeNext = ch; openSetup('race'); toast('🎯 Desafío: ' + ch.txt);
  });
}
function checkChallenge(race, res) {
  const ch = APP.challenge; if (!ch || !race.player) return;
  const me = res.find(r => r.car === race.player); if (!me) return;
  const ok = ch.C.check(me, res, race.player, race);
  const key = 'chal_' + ch.seed, done = LS.get(key, []);
  if (ok && !done.includes(ch.k)) { done.push(ch.k); LS.set(key, done); achEvent('weekly'); }
  const t = $('#res-title'); t.innerHTML = (ok ? '🎯✅ ¡Desafío completado! · ' : '🎯❌ Desafío no cumplido · ') + t.innerHTML;
  APP.challenge = null; if (!ok) APP.challengeRetry = ch; // la revancha sigue valiendo para el desafío
}

/* ---------------- EDITOR DE LIVERY Y CASCO ---------------- */
function renderLiveryEditor() {
  SET.livery = Object.assign({ on: false, c1: '#1e88e5', c2: '#ffffff', c3: '#ff1744', pattern: 'stripes', num: 43 }, SET.livery || {});
  SET.helmet = Object.assign({ on: false, c1: '#ffffff', c2: '#1e88e5', pattern: 'stripe' }, SET.helmet || {});
  const L = SET.livery, H = SET.helmet, el = $('#garage-body');
  const col = (lab, obj, k) => `<label class="colopt">${lab} <input type="color" data-o="${obj}" data-k="${k}" value="${(obj === 'L' ? L : H)[k]}"></label>`;
  el.innerHTML = `<div class="lv-grid"><div>
    <h3>Auto</h3><div id="lv-opts"></div>${col('Principal', 'L', 'c1')}${col('Secundario', 'L', 'c2')}${col('Detalles', 'L', 'c3')}
    <label class="colopt">Número <input type="number" min="1" max="99" id="lv-num" value="${L.num}"></label>
    <h3>Casco</h3><div id="hm-opts"></div>${col('Color 1', 'H', 'c1')}${col('Color 2', 'H', 'c2')}
    <p class="mut" style="font-size:12px">Se aplica a tu auto en carrera rápida, contrarreloj y modo carrera. Los rivales mantienen sus colores.</p>
  </div><div><h3>Vista previa</h3><div id="lv-prev"></div><div id="hm-prev"></div></div></div>`;
  const lo = $('#lv-opts'), ho = $('#hm-opts');
  lo.append(segOpt('Usar mi livery', [[false, 'No'], [true, 'Sí']], L.on, v => { L.on = v; save(); }), segOpt('Diseño', [['stripes', 'Franjas'], ['fade', 'Degradé'], ['arrow', 'Flechas'], ['plain', 'Liso']], L.pattern, v => { L.pattern = v; save(); }));
  ho.append(segOpt('Usar mi casco', [[false, 'No'], [true, 'Sí']], H.on, v => { H.on = v; save(); }), segOpt('Diseño', [['stripe', 'Franja'], ['half', 'Mitades'], ['stars', 'Estrellas'], ['flames', 'Llamas'], ['plain', 'Liso']], H.pattern, v => { H.pattern = v; save(); }));
  function save() { saveSettings(); preview(); }
  function preview() {
    const tm = TEAMS[0], tex = liveryTexture(tm, { num: L.num, livery: L }), ht = helmetTexture(tm, H);
    const a = $('#lv-prev'), b = $('#hm-prev'); a.innerHTML = ''; b.innerHTML = '';
    const c1 = document.createElement('canvas'); c1.width = 512; c1.height = 128; c1.getContext('2d').drawImage(tex.image, 0, 0, 512, 128); a.appendChild(c1);
    const c2 = document.createElement('canvas'); c2.width = 256; c2.height = 128; c2.getContext('2d').drawImage(ht.image, 0, 0); b.appendChild(c2);
  }
  el.querySelectorAll('input[type=color]').forEach(i => i.oninput = () => { (i.dataset.o === 'L' ? L : H)[i.dataset.k] = i.value; save(); });
  $('#lv-num').oninput = e => { L.num = clamp(+e.target.value || 1, 1, 99); save(); };
  preview();
}

/* ---------------- CEREMONIA DE PODIO ---------------- */
function startPodium(race) {
  const res = classify(race).filter(r => !r.car.retired).slice(0, 3);
  if (res.length < 3) { APP.podium = { done: true }; finishRaceNow(); return; }
  APP.state = 'podium'; APP.podium = { t: 0, res };
  $('#hud').classList.add('hidden'); $('#vsc').classList.add('hidden'); $('#flag-hud').classList.add('hidden'); APP.hudFlag = undefined;
  const T = race.T, p = sampleAt(T, 40), grp = new THREE.Group(); GFX.world.add(grp); APP.podium.grp = grp;
  grp.position.set(p.x, p.y, p.z); grp.rotation.y = Math.atan2(p.tx, p.tz) + Math.PI / 2;
  const tops = ['#d4af37', '#c0c0c0', '#cd7f32'], hts = [1.8, 1.2, 0.8], xs = [0, -4.2, 4.2];
  for (const [c, m] of GFX.cars) m.visible = false;
  res.forEach((r, k) => {
    const block = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: '#1d1f26', roughness: 0.5 })); block.scale.set(3.8, hts[k], 6.4); block.position.set(xs[k], hts[k] / 2, 0); grp.add(block);
    const top = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: tops[k], roughness: 0.25, metalness: 0.8 })); top.scale.set(3.9, 0.08, 6.5); top.position.set(xs[k], hts[k] + 0.04, 0); grp.add(top);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (cx, w, h) => { cx.fillStyle = tops[k]; cx.font = 'bold 110px Arial Black, Arial'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(k + 1, 64, 70); }), transparent: true }));
    num.position.set(xs[k], hts[k] / 2, 3.22); grp.add(num);
    const m = GFX.cars.get(r.car); if (m) { m.visible = true; m.userData.podium = { x: xs[k], y: hts[k] + 0.08 }; }
    // el piloto sin casco, parado delante de su auto (el ganador con los brazos arriba)
    const drv = makePerson(r.car.team.c1, k === 0, SKIN[(r.car.driver.num * 7) % SKIN.length]); drv.position.set(xs[k], hts[k] + 0.08, 2.35); drv.scale.setScalar(1.05); grp.add(drv);
  });
  LIFE.u.excite.value = 1; AUDIO.cheer(); APP.fireworks = 9;
  const n = r => r.car.driver.short;
  clearTimeout(showMsg.h); $('#podium-txt').classList.remove('hidden'); $('#podium-txt').innerHTML = `<div class="m podium"><div style="font-size:22px;letter-spacing:2px">🏆 PODIO · ${T.def.gp.toUpperCase()}</div><div class="pod"><span>2. ${natFlagHTML(res[1].car.driver.nat)} ${n(res[1])}</span><b>1. ${natFlagHTML(res[0].car.driver.nat)} ${n(res[0])}</b><span>3. ${natFlagHTML(res[2].car.driver.nat)} ${n(res[2])}</span></div><div style="font-size:14px;margin:4px 0">🎺 Ceremonia de premiación · bandera de ${res[0].car.driver.name} y de ${res[0].car.team.name}</div><small>Tocá o presioná una tecla para ver los resultados</small></div>`;
  setTimeout(() => { if (APP.state === 'podium' && AUDIO.fanfare) AUDIO.fanfare(0.6); }, 1800);
  AUDIO.announce(`${n(res[0])} gana el ${T.def.gp}, con ${n(res[1])} segundo y ${n(res[2])} tercero.`);
  const skip = () => { if (APP.state === 'podium') endPodium(); };
  setTimeout(() => { addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true }); }, 1200);
}
function updatePodium(dt) {
  const P = APP.podium; P.t += dt;
  const grp = P.grp; grp.updateMatrixWorld();
  for (const [c, m] of GFX.cars) { const u = m.userData.podium; if (!u) continue; const v = new THREE.Vector3(u.x, u.y, 0).applyMatrix4(grp.matrixWorld); m.position.copy(v); m.rotation.y = grp.rotation.y + Math.PI / 2 + Math.sin(P.t * 0.4 + u.x) * 0.15; }
  // cámara siempre sobre el asfalto (en callejeros angostos no se va detrás de las vallas)
  const cam = GFX.camera, c0 = grp.position, T = APP.race.T, q = sampleAt(T, 40), lat = Math.min(15, T.wl[q.i] - 1.4);
  const along = Math.sin(P.t * 0.22) * 6;
  cam.position.set(q.x - q.nx * lat + q.tx * along, q.y + 2.6 + Math.sin(P.t * 0.3) * 0.5, q.z - q.nz * lat + q.tz * along);
  cam.lookAt(c0.x, c0.y + 1.4, c0.z); const fov = lat < 9 ? 74 : 52; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  cam.rotateX(fov > 60 ? 0.2 : 0.13); // mirar un poco más arriba: el cartel de arriba tapaba la cabeza del ganador
  if (GFX.sky) GFX.sky.position.copy(cam.position);
  if (GFX.sun) { GFX.sun.position.set(c0.x + GFX.sunDir.x * 150, c0.y + GFX.sunDir.y * 150, c0.z + GFX.sunDir.z * 150); GFX.sun.target.position.copy(c0); }
  if (APP.fireworks > 0) { APP.fireworks -= dt; if (Math.random() < dt * 2.5) fireworkBurst(c0.x + (Math.random() - 0.5) * 60, c0.y + 30 + Math.random() * 20, c0.z + (Math.random() - 0.5) * 60); }
  // confeti / champán
  if (Math.random() < dt * 30) emit(GFX.fx.spray, c0.x + (Math.random() - 0.5) * 6, c0.y + 3.2, c0.z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 4 + Math.random() * 3, (Math.random() - 0.5) * 3, 1.2);
  if (!P.snap && P.t > 2.6) { P.snap = true; snapPodium(APP.race, P.res); }
  if (P.t > 11) endPodium();
}
/* ---------- Auto destruido o abandono: el jugador elige qué hacer (como en el juego oficial) ---------- */
function repairPlayer(race) {
  const p = race.player, T = race.T;
  Object.assign(p, { retired: false, retireReason: '', crippled: false, wheelOff: [0, 0, 0, 0], noseOff: false, wing: 0, rw: 0, susp: 0, punct: -1, eng: 0, damage: 0, podL: 0, podR: 0, fireUntil: 0, fuelOut: false, spinT: 0, wStuckT: 0, meatball: null, wear: 0 });
  p.vx = p.vz = 0; p.yawRate = 0; p.pit = null; p.boxReq = null;
  race.setupRolling(p, T.L - 420, 40); p.lapStart = race.time; p.secStart = race.time; p.prevS = p.s; p.validLap = true;
  for (const [c, m] of GFX.cars) if (c === p) { for (const w of m.userData.wheels) w.holder.visible = true; }
  APP.wreckShown = false; APP.wreckT = null;
}
function showWreckMenu(race, why) {
  if (APP.wreckShown || !race || !race.player || APP.state !== 'race') return;
  APP.wreckShown = true; APP.dnfT = null; hidePrompt(); APP.prompt = null;
  const p = race.player, cfg = APP.cfg, mode = race.mode;
  APP.state = 'results';
  $('#res-title').textContent = p.dsq ? '🏴 Descalificado' : '💥 ' + (why || 'Tu auto quedó fuera de combate');
  $('#res-body').innerHTML = `<p style="font-size:16px">${p.retireReason || why || 'El auto no puede seguir.'}</p><p class="mut">${mode === 'race' ? 'Podés ver cómo termina la carrera, reintentarla desde la largada o volver al menú.' : 'Podés volver a boxes con el auto reparado y seguir, reintentar la sesión desde cero o volver al menú.'}</p>`;
  const acts = $('#res-actions'); acts.innerHTML = '';
  const btn = (t, f, cta) => { const b = document.createElement('button'); b.textContent = t; if (cta) b.className = 'cta'; b.onclick = () => { AUDIO.click(); f(); }; acts.appendChild(b); };
  if (APP.online) { btn('Seguir mirando la carrera 👀', () => { APP.state = 'race'; show(null); CAM.mode = 'dir'; }, true); btn('Salir de la sala', () => { netLeave(); goMenu(); }); show('results'); return; }
  if (mode === 'race') btn('Ver el resto de la carrera ⏩', () => { APP.state = 'race'; show(null); APP.simRest = true; }, true);
  else {
    btn('Reparar y volver a pista 🔧', () => { repairPlayer(race); APP.state = 'race'; show(null); showMsg('🔧 AUTO REPARADO', 'Salís de boxes · vuelta de salida', 2500, '#22c55e'); }, true);
    if (mode === 'quali' && cfg.next === 'race') btn('Terminar la sesión ▶', () => { show(null); if ((APP.qualiLaps || []).some(fin) || APP.weekend) { APP.state = 'race'; showQualiResults(); } else endQuali(true); });
  }
  btn('Reintentar sesión ↺', () => { show(null); APP.wreckShown = false; restartSession(); });
  btn(cfg.kind === 'career' ? 'Volver al campeonato' : 'Menú principal', () => { APP.wreckShown = false; if (cfg.kind === 'career') { APP.race = null; openHub(); } else goMenu(); });
  show('results'); try { navFocus(null); } catch (e) { }
}
function cleanupPodium() {
  const P = APP.podium;
  if (P && P.grp) P.grp.parent && P.grp.parent.remove(P.grp);
  for (const [c, m] of GFX.cars) { m.visible = true; delete m.userData.podium; }
  const el = $('#podium-txt'); el.classList.add('hidden'); el.innerHTML = '';
}
function endPodium() {
  const P = APP.podium; if (!P || P.done || APP.state !== 'podium') return; P.done = true;
  cleanupPodium(); APP.state = 'race'; finishRaceNow();
}
/* ---------------- BUCLE PRINCIPAL ---------------- */
let lastT = performance.now();
function onResize() {
  const r = GFX.renderer; if (!r) return;
  r.setSize(innerWidth, innerHeight, false); GFX.camera.aspect = innerWidth / innerHeight; GFX.camera.updateProjectionMatrix();
}
addEventListener('resize', onResize);
function loop(now) {
  requestAnimationFrame(loop);
  if (INPUT.capture) pollPadCapture();
  const rawDt = Math.max(0, (now - lastT) / 1000), dt = Math.min(0.05, rawDt); lastT = now;
  dynResTick(rawDt, !document.hidden && (APP.state === 'race' || APP.state === 'menu' || APP.state === 'podium' || APP.state === 'replay'));
  try { pollPadMenu(dt); } catch (e) { }
  const race = APP.race;
  if ((APP.state === 'race' || APP.state === 'paused' || APP.state === 'results') && race) {
    const p = race.player;
    // online: aunque estés en pausa o mirando el menú de abandono, la carrera sigue para todos
    if (APP.online && APP.state !== 'race' && APP.state !== 'replay') {
      if (!p.finished && !p.retired && !p.autopilot) { p.autopilot = true; p.netPauseAuto = true; } p.input = { thr: 0, brk: 0, steer: 0, drs: false, ot: false };
      if (APP.intro && race.state === 'grid') { APP.intro.t += dt; if (APP.intro.t >= APP.intro.dur) { APP.intro = null; race.start(); } }
      netUpdate(race, rawDt); handleEvents(race); netTick(race, dt);
    } else if (APP.online && p.netPauseAuto) { p.netPauseAuto = false; if (!p.finished && !p.retired) p.autopilot = false; }
    if (APP.state === 'race') {
      // simular rápido el resto de la carrera (abandono, o ya cruzaste la meta)
      if (APP.simRest && race.mode === 'race' && APP.state === 'race' && !APP.online) {
        const t0 = performance.now(), limit = race.goT + race.laps * race.T.refLap * 2.2 + 120;
        while (performance.now() - t0 < 30 && race.state !== 'done' && race.time < limit) { race.update(1 / 30); race.events.length = 0; }
        const lead = race.order && race.order[0], frac = lead ? clamp((lead.lap - 1 + lead.s / race.T.L) / race.laps, 0, 1) : 1;
        $('#h-msg').innerHTML = `<div class="m">⏩ Simulando el resto de la carrera… <small>${Math.round(frac * 100)}%</small></div>`;
        if (race.state === 'done' || race.time >= limit) { APP.simRest = false; $('#h-msg').innerHTML = ''; finishRaceNow(); return; }
      }
      p.input = readInput();
      const ts = race.timeScale || 1;
      if (APP.intro && race.state === 'grid') { APP.intro.t += dt; if (APP.intro.t >= APP.intro.dur) { APP.intro = null; CAM.init = false; race.start(); TVG.until = 0; $('#tvg').classList.remove('on'); } }
      if (APP.online) netUpdate(race, rawDt); else race.update(dt * ts);
      rumbleTick(p, dt);
      if (p.flat > 0.05 && p.speed > 15) CAM.shake = Math.max(CAM.shake, p.flat * 0.12 * Math.min(1, p.speed / 60));
      commTick(race, dt);
      if (APP.fireworks > 0) { APP.fireworks -= dt; if (Math.random() < dt * 2.2) { const st = LIFE.stands[(Math.random() * LIFE.stands.length) | 0] || { x: p.x, z: p.z }; fireworkBurst(st.x + (Math.random() - 0.5) * 60, (p.y || 0) + 45 + Math.random() * 30, st.z + (Math.random() - 0.5) * 60); } }
      handleEvents(race);
      updateGhost(race, p);
      if ((APP.stratT = (APP.stratT || 0) + dt) > 1) { APP.stratT = 0; try { strategyTick(race); } catch (e) { } }
      // fin de carrera
      if (race.mode === 'race' && race.state === 'done' && !APP.online) finishRaceNow();
      else if (race.mode === 'race' && APP.finishedShown && !APP.online && (APP.coolT += dt) > 6) APP.simRest = true;
      if (APP.finishedShown && race.state !== 'done' && !APP.online) { race.timeScale = 3; }
      if (APP.online) netTick(race, dt);
      if (APP.dnfT != null && race.mode === 'race') { if (performance.now() >= APP.dnfT) { APP.dnfT = null; showWreckMenu(race, p.dsq ? 'Descalificado' : 'Abandono'); } }
      // auto destruido o parado sin poder seguir (también en clasificación y contrarreloj)
      if (!p.finished && !APP.simRest && !APP.wreckShown && race.state === 'run') {
        const dead = p.retired || p.crippled || (p.wheelOff && p.wheelOff.some(Boolean)) || p.fuelOut || (p.damage > 0.9 && p.eng > 0.9);
        if (dead) { if (APP.wreckT == null) APP.wreckT = performance.now() + (race.mode === 'race' ? 4500 : 2500); else if (performance.now() > APP.wreckT) showWreckMenu(race, p.retired ? 'Abandono' : 'Auto destruido'); }
        else APP.wreckT = null;
      }
      if (APP.train) trainTick(race, p);
      if (APP.lic) licenseTick(race, p);
      if (APP.dir) directorTick(race, dt);
      telRecord(race, p, dt);
      particlesFor(race, dt); stepFly(dt * (race.timeScale || 1)); recordReplay(race, dt * (race.timeScale || 1)); try { tvTick(race, dt); } catch (e) { }
      if (APP.slowmo && performance.now() > APP.slowmo) { APP.slowmo = 0; if (race.timeScale < 1) race.timeScale = 1; }
      // tormenta: rayos y truenos
      if (race.rain > 0.7 && Math.random() < dt / 14) {
        const b = $('#bolt'); b.style.transition = 'none'; b.style.opacity = 0.75; if (GFX.hemi) GFX.hemi.intensity += 1.4;
        setTimeout(() => { b.style.opacity = 0.1; }, 70); setTimeout(() => { b.style.opacity = 0.55; }, 140);
        setTimeout(() => { b.style.transition = 'opacity .5s'; b.style.opacity = 0; if (GFX.hemi) GFX.hemi.intensity -= 1.4; }, 220);
        AUDIO.thunder(0.4 + Math.random() * 2.5);
      }
    }
    if (CAM.mode === 'cockpit' || CAM.mode === 'helmet') attachSteeringWheel(p);
    document.body.classList.toggle('cam-helmet', CAM.mode === 'helmet' && APP.state === 'race');
    document.body.classList.toggle('hud-wheel', SET.hudStyle === 'wheel');
    syncCars(race, dt, CAM.mode, p); updateSafetyCars(race, dt); updateDryLine(race); try { updateAmbient(race, APP.state === 'race' ? dt * (race.timeScale || 1) : 0); } catch (e) { }
    freeLookTick(dt);
    if (APP.intro && race.state === 'grid') { introCamera(race, APP.intro.t, APP.intro.dur); introCards(race, APP.intro); } else updateCamera(CAM.mode === 'dir' ? directorTarget(race, dt) : (APP.dirFollow || p), dt, race.T);
    updatePuddles(race); updateWindsocks(race, now / 1000);
    updateLife(APP.state === 'race' ? dt : 0, race, p);
    updateGarages(race, APP.state === 'race' ? dt : 0);
    const rainHere = race.rainAt ? race.rainAt(p.s) : race.rain;
    updateLens(APP.state === 'race' ? dt : 0, rainHere, p.speed, CAM.mode);
    if (SET.fx2) { $('#fxv').style.opacity = clamp((p.speed - 45) / 50, 0, 1) * (isTvCam(CAM.mode) ? 0 : 0.85); } else $('#fxv').style.opacity = 0;
    updateRacingLine(race.T, p, race.mode === 'race' && race.state !== 'run' ? 'off' : SET.line);
    stepFX(APP.state === 'race' ? dt : 0, GFX.camera, rainHere, race.player ? (race.player.y || 0) : null);
    updateHUD(race, dt);
    try { launchPitHUD(race, p); } catch (e) { }
    drawMinimap(race);
    if (GFX.dusk) {
      // la noche cae a lo largo de la carrera (cerrada al ~75%)
      const lead = race.order && race.order[0], k = race.mode === 'race' ? (race.state === 'run' || race.state === 'done' ? clamp(((lead ? lead.progress : 0) / (race.laps * race.T.L)) * 1.35, 0, 1) : 0) : clamp(race.time / 480, 0, 1);
      updateDusk(k); if (GFX.dusk.lit && !APP.duskMsg) { APP.duskMsg = true; comment('Se encienden los reflectores: cae la noche sobre el circuito.'); }
    }
    updateWeatherVisuals(race.cloud, race.rain);
    if (GFX.roadMat) { const w = race.wetAt ? race.wetAt(p.s) : race.wetness; GFX.roadMat.roughness = lerp(0.92, 0.25, w); GFX.roadMat.metalness = lerp(0, 0.3, w); }
    try { AUDIO.update(race, p, GFX.camera, dt, APP.state !== 'race', false); AUDIO.updateExtra(race, p, GFX.camera, dt, APP.state !== 'race'); AUDIO.musicTick(false); } catch (e) { }
  } else if (APP.state === 'photo' && race) {
    updatePhoto(dt); updateLife(0, race, race.player); updatePuddles(race); stepFX(0, GFX.camera, race.rainAt && race.player ? race.rainAt(race.player.s) : race.rain, null);
  } else if (APP.state === 'replay' && race) {
    updateReplay(dt); updateLife(dt, race, null); stepFX(0, GFX.camera, race.rain, null); updateDryLine(race);
  } else if (APP.state === 'podium' && race) {
    updatePodium(dt); updateLife(dt, race, race.player); stepFX(dt, GFX.camera, race.rain, race.player ? (race.player.y || 0) : null);
    try { AUDIO.updateExtra(race, race.player, GFX.camera, dt, true); AUDIO.update(race, race.player, GFX.camera, dt, true, false); } catch (e) { }
  } else if (APP.menuRace) {
    const t = (now - APP.t0) / 1000;
    const c = APP.menuRace.cars[0];
    orbitCamera(APP.menuRace.T, t, { x: c.x, y: c.y, z: c.z });
    stepFX(0, GFX.camera, 0);
    try { AUDIO.update(null, null, GFX.camera, dt, false, true); AUDIO.updateExtra(null, null, GFX.camera, dt, true); AUDIO.musicTick(true); } catch (e) { }
    updateLife(dt, APP.menuRace, c);
    $('#fxv').style.opacity = 0; updateLens(0, 0, 0, 'chase');
  }
  if (GFX.renderer) GFX.renderer.render(GFX.scene, GFX.camera);
  const mirrorOn = SET.mirror && !IS_TOUCH && race && APP.state === 'race' && race.state === 'run' && !isTvCam(CAM.mode) && !CAM.lookBack && !APP.intro && race.player && !race.player.retired;
  document.body.classList.toggle('mirror-on', !!mirrorOn);
  if (mirrorOn) renderMirror(race.player); else { const mi = $('#mirror'); if (mi) mi.style.display = 'none'; }
}
function particlesFor(race, dt) {
  const fx = GFX.fx; if (!fx) return;
  const cam = GFX.camera.position, M = GFX.fxMul || 1, R = () => Math.random() - 0.5;
  for (const c of race.cars) {
    if (c.retired) continue;
    const d2 = (c.x - cam.x) ** 2 + (c.z - cam.z) ** 2; if (d2 > 260 * 260) continue;
    const far = d2 > 120 * 120 ? 0.4 : 1, m = M * far;
    const fx_ = Math.sin(c.h), fz_ = Math.cos(c.h), rx = fz_, rz = -fx_, y = c.y || 0, v = c.speed;
    // humo de largada: las gomas patinan al soltar el embrague
    if (race.mode === 'race' && race.state === 'run' && race.time - race.goT < 1.6 && v > 0.5 && v < 28 && c.throttle > 0.6 && Math.random() < dt * 45 * m) { const sd = Math.random() < 0.5 ? 0.85 : -0.85; emit(fx.smoke, c.x - fx_ * 1.6 + rx * sd, y + 0.3, c.z - fz_ * 1.6 + rz * sd, R() * 2, 0.6 + Math.random() * 0.6, R() * 2, 1.2 + Math.random() * 0.8, 1.2); }
    // chispas del plank: en la compresión a alta velocidad y en los pianos (salen hacia atrás, cortas y brillantes)
    if (v > 62 && Math.random() < (c.kerbT > 0 ? 0.9 : 0.1 + (c.longG < -1.5 ? 0.25 : 0)) * dt * 60 * m) for (let k = 0; k < 4; k++) emit(fx.sparks, c.x - fx_ * 1.0 + rx * R() * 0.8, y + 0.04, c.z - fz_ * 1.0 + rz * R() * 0.8, c.vx * 0.82 + R() * 4, Math.random() * 2.2, c.vz * 0.82 + R() * 4, 0.18 + Math.random() * 0.3);
    // motor dañado: humo oscuro que se aclara y se agranda
    if (c.eng > 0.3 && v > 3 && Math.random() < c.eng * dt * 45 * m) emit(fx.engSmoke, c.x - fx_ * 2.4 + R() * 0.3, y + 0.85, c.z - fz_ * 2.4 + R() * 0.3, c.vx * 0.15 + R() * 1.2, 0.6 + Math.random(), c.vz * 0.15 + R() * 1.2, 2.2 + Math.random(), 1 + c.eng);
    if (c.eng > 0.75 && Math.random() < dt * 6) emit(fx.sparks, c.x - fx_ * 2.3, y + 0.7, c.z - fz_ * 2.3, R() * 3, 1 + Math.random() * 2, R() * 3, 0.35);
    if (c.punct >= 0 && v > 15 && Math.random() < dt * 40 * m) { const sx = c.punct % 2 ? 0.84 : -0.84, sz = c.punct < 2 ? 1.75 : -1.65; emit(fx.sparks, c.x + fx_ * sz + rx * sx, y + 0.05, c.z + fz_ * sz + rz * sx, c.vx * 0.7 + R() * 3, Math.random() * 2, c.vz * 0.7 + R() * 3, 0.3); }
    // sin rueda: la punta de eje y el fondo arrastrándose (chispas y polvo)
    if (c.wheelOff && v > 2) for (let wi = 0; wi < 4; wi++) if (c.wheelOff[wi] && Math.random() < dt * 60 * m) {
      const sx = wi % 2 ? -0.84 : 0.84, sz = wi < 2 ? 1.75 : -1.65; const [wx, wy, wz] = carWorld(c, sx, 0.05, sz);
      emit(fx.sparks, wx, wy, wz, c.vx * 0.6 + R() * 4, Math.random() * 2.5, c.vz * 0.6 + R() * 4, 0.35);
      if (Math.random() < 0.3) emit(fx.smoke, wx, wy + 0.2, wz, R(), 0.4, R(), 1.0, 0.7);
    }
    // fuego después de un golpe brutal
    if (c.fireUntil > race.time) {
      const [fx0, fy0, fz0] = carWorld(c, 0, 0.8, -1.4);
      for (let q = 0; q < 2; q++) if (Math.random() < dt * 40) emit(fx.fire, fx0 + R() * 0.6, fy0 + Math.random() * 0.3, fz0 + R() * 0.6, R() * 0.8, 1.5 + Math.random() * 1.5, R() * 0.8, 0.45 + Math.random() * 0.35, 1 + Math.random());
      if (Math.random() < dt * 20) emit(fx.engSmoke, fx0, fy0 + 0.8, fz0, R(), 1.5, R(), 2.5, 1.8);
    }
    // humo y marcas solo con ruedas bloqueadas o derrape lateral real (no por doblar al límite a alta velocidad)
    const sliding = Math.abs(c.vr || 0) > 2.8 && v < 60, locked = c.lock > 0.25;
    const asphalt = c.surface === 'asphalt' || c.surface === 'kerb';
    const wetC = race.wetAt ? race.wetAt(c.s) : race.wetness;
    if ((locked || sliding) && v > 8 && asphalt && wetC < 0.5) addSkid(c); else c.skidPrev = null;
    if ((locked || sliding) && v > 10 && asphalt && wetC < 0.5 && Math.random() < dt * 55 * m) {
      // bloqueo: humo de la rueda delantera; derrape: de las traseras
      const fr = locked ? 1.7 : -1.6, side = Math.random() < 0.5 ? 0.85 : -0.85;
      emit(fx.smoke, c.x + fx_ * fr + rx * side, y + 0.3, c.z + fz_ * fr + rz * side, c.vx * 0.3 + R() * 1.5, 0.4 + Math.random() * 0.5, c.vz * 0.3 + R() * 1.5, 1.4 + Math.random() * 0.8, locked ? 0.8 : 1.1);
    }
    // tierra / pasto: polvo marrón y piedritas
    if ((c.surface === 'gravel' || c.surface === 'grass') && v > 6 && Math.random() < dt * 50 * m) {
      const gr = c.surface === 'gravel';
      emit(fx.dust, c.x - fx_ * 1.8 + R() * 1.4, y + 0.3, c.z - fz_ * 1.8 + R() * 1.4, c.vx * 0.25 + R() * 2, 0.5 + Math.random(), c.vz * 0.25 + R() * 2, gr ? 1.6 : 0.9, gr ? 1.2 : 0.7);
      if (gr && Math.random() < 0.6) emit(fx.debris, c.x - fx_ * 1.6, y + 0.2, c.z - fz_ * 1.6, c.vx * 0.4 + R() * 3, 1.5 + Math.random() * 2.5, c.vz * 0.4 + R() * 3, 0.8, 0.5);
    }
    // mojado: cortina de agua detrás (alerón trasero) + spray de cada rueda trasera
    if (wetC > 0.15 && v > 15) {
      const amt = wetC * dt * 80 * Math.min(1.4, v / 70) * m * (c.aquaT > 0 ? 2.5 : 1);
      for (let q = 0; q < amt; q++) {
        if (Math.random() > amt - q) break;
        const side = Math.random() < 0.5 ? 0.9 : -0.9, hi = Math.random() < 0.4;
        emit(fx.spray, c.x - fx_ * (hi ? 3.0 : 2.0) + rx * (hi ? R() * 0.9 : side), y + (hi ? 0.9 + Math.random() * 0.5 : 0.25), c.z - fz_ * (hi ? 3.0 : 2.0) + rz * (hi ? R() * 0.9 : side), c.vx * 0.6 + R() * 2, (hi ? 1.2 : 0.6) + Math.random(), c.vz * 0.6 + R() * 2, 0.8 + Math.random() * 0.6, hi ? 1.3 : 0.8);
      }
    }
  }
}

/* ---------------- PANTALLA DE CARGA ---------------- */
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
function loader(on, title, step, pct) {
  const L = $('#loader'); if (!L) return;
  if (on) {
    L.classList.remove('hide'); L.style.display = '';
    if (title != null) $('#ld-title').textContent = title;
    if (step != null) $('#ld-step').textContent = step;
    if (pct != null) $('#ld-fill').style.width = pct + '%';
    if (window.__ldTips && title != null) $('#ld-tip').textContent = __ldTips[(Math.random() * __ldTips.length) | 0];
  } else { $('#ld-fill').style.width = '100%'; setTimeout(() => L.classList.add('hide'), 150); }
}
// si algo falla mientras carga, mostrarlo en pantalla en vez de quedar "cargando" para siempre
function loadError(step, err) {
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const webgl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
  let msg = `No se pudo completar: "${step}".`;
  if (!webgl) msg += isIOS
    ? ' Este visor no permite gráficos 3D (WebGL). En iPhone, la vista previa de la app Archivos no puede correr juegos: abrí el juego desde Safari con una dirección web (por ejemplo subiéndolo a Netlify Drop o GitHub Pages).'
    : ' Tu navegador no tiene gráficos 3D (WebGL) activados. Probá con Chrome, Edge, Brave o Safari actualizados.';
  else msg += ' Detalle técnico: ' + (err && err.message ? err.message : err);
  loader(true, 'No se pudo iniciar', msg, 100); const st = $('#ld-step'); st.style.color = '#ff8a80'; st.style.whiteSpace = 'normal';
  $('#ld-fill').style.background = '#b91c1c';
}
async function withLoader(title, steps) {
  loader(true, title, steps[0][0], 5); await nextFrame();
  for (let k = 0; k < steps.length; k++) {
    loader(true, null, steps[k][0], 10 + 85 * k / steps.length); await nextFrame();
    try { steps[k][1](); } catch (err) { loadError(steps[k][0], err); throw err; }
  }
  loader(true, null, '¡Listo!', 100); await nextFrame(); loader(false);
}
/* ---------------- INICIO ---------------- */
async function boot() {
  if (!window.THREE) { loader(true, 'Error', 'No se pudo cargar la librería 3D (three.js). Necesitás conexión a internet la primera vez. Revisá la conexión y recargá.', 12); $('#ld-step').style.color = '#ff6b6b'; return; }
  show(null);
  // ¿el navegador puede hacer 3D? (la vista previa de Archivos del iPhone, por ejemplo, no puede)
  { let ok = false; try { const c = document.createElement('canvas'); ok = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { } if (!ok) { loadError('Iniciando motor gráfico…', null); return; } }
  await withLoader('Cargando', [
    ['Iniciando motor gráfico…', () => { initRenderer($('#gl')); applySettings(); setupTouch(); }],
    ['Generando circuitos y trazadas…', () => { }],
    ['Construyendo el escenario: tribunas, público y vegetación…', () => { setupMenuScene(); }],
    ['Preparando autos y efectos…', () => { gfxWarmup(); }],
  ]);
  show('menu');
  setTimeout(() => { try { checkChallengeLink(); } catch (e) { } }, 300);
  addEventListener('hashchange', () => { try { checkChallengeLink(); } catch (e) { } });
  // primer clic habilita el audio
  // intentar arrancar el audio ya; si el navegador lo bloquea, arranca con el primer toque o tecla
  AUDIO.init();
  const unlock = () => { AUDIO.init(); if (AUDIO.ctx && AUDIO.ctx.state === 'running') { $('#snd').classList.add('hidden'); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); removeEventListener('touchstart', unlock); } };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock); addEventListener('touchstart', unlock);
  setTimeout(() => { if (!AUDIO.ctx || AUDIO.ctx.state !== 'running') $('#snd').classList.remove('hidden'); }, 400);
  if (window.speechSynthesis) speechSynthesis.getVoices();
  requestAnimationFrame(loop);
}
boot();
$('#ctl-reset').onclick = () => { SET.keys = JSON.parse(JSON.stringify(DEF_KEYS)); SET.pad = Object.assign({}, DEF_PAD); saveSettings(); renderControls(); toast('Controles restaurados'); };

addEventListener('gamepadconnected', e => { try { INPUT.padIdx = e.gamepad.index; INPUT.padObj = e.gamepad; setDevice('pad', padType(e.gamepad.id)); } catch (x) { } });
addEventListener('gamepaddisconnected', e => { try { toast('🎮 Joystick desconectado'); if (INPUT.padIdx === e.gamepad.index) { INPUT.padIdx = -1; INPUT.padObj = null; setDevice('kb'); } if (APP.state === 'race') togglePause(); } catch (x) { } });
setTimeout(refreshHints, 0);
