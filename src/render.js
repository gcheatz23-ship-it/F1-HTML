/* =========================================================================
   RENDER 3D (three.js r128)
   ========================================================================= */
const GFX = { renderer: null, scene: null, camera: null, world: null, cars: new Map(), fx: null };

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = GFX.Q ? GFX.Q.aniso : 8;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.encoding = THREE.sRGBEncoding;
  return t;
}
function noiseFill(g, w, h, base, amp, n) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = (Math.random() - 0.5) * amp;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    const s = Math.random() * 2 + 0.5; g.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
}
const TEX = {};
function makeTextures() {
  if (TEX.asphalt) return;
  TEX.asphalt = canvasTex(512, 512, (g, w, h) => {
    noiseFill(g, w, h, '#55565a', 0.22, 26000);
    // marcas de goma en el centro
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(20,20,22,${Math.random() * 0.08})`; g.fillRect(w * 0.25 + Math.random() * w * 0.5, Math.random() * h, 6 + Math.random() * 30, 60 + Math.random() * 200); }
  });
  TEX.grass = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, '#ffffff', 0.35, 9000);
  });
  TEX.mow = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 0, w / 2, h); noiseFill.call(null, g, 0, 0, 'transparent', 0, 0); for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } });
  TEX.gravel = canvasTex(256, 256, (g, w, h) => noiseFill(g, w, h, '#c8b48a', 0.45, 16000));
  TEX.kerb = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#d81e1e'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#f4f4f4'; g.fillRect(0, h / 2, w, h / 2); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2); });
  TEX.wall = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#d7d7d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#b9b9b3'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 2, h); g.fillStyle = '#c63131'; g.fillRect(0, h - 10, w, 10); });
  TEX.tyres = canvasTex(128, 64, (g, w, h) => { const cols = ['#c62828', '#f4f4f4', '#1d4ed8', '#f4f4f4']; for (let i = 0; i < 4; i++) { g.fillStyle = cols[i]; g.fillRect(0, i * h / 4, w, h / 4); } g.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h); });
  TEX.fence = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(200,200,200,0.9)'; g.lineWidth = 1; for (let i = -64; i < 128; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); } g.fillStyle = '#888'; g.fillRect(0, 0, 3, h); });
  TEX.ads = ['VELOX', 'PIRELLO', 'AIRE·TEC', 'NOVA OIL', 'KRONOS', 'ZENITH', 'TURBOCOLA', 'AURA BANK', 'FALCO', 'ORBITA'].map((t, k) => canvasTex(512, 64, (g, w, h) => {
    const bg = ['#111', '#e10600', '#0b3d91', '#ffd400', '#0a7a3f', '#6a1b9a'][k % 6];
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = bg === '#ffd400' ? '#111' : '#fff'; g.font = 'bold 44px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let x = 128; x < w; x += 256) g.fillText(t, x, h / 2 + 2);
  }));
  TEX.crowd = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#333'; g.fillRect(0, 0, w, h); const c = ['#e53935', '#fdd835', '#1e88e5', '#fff', '#43a047', '#fb8c00', '#8e24aa', '#222']; for (let y = 2; y < h; y += 8) for (let x = 0; x < w; x += 5) { g.fillStyle = c[(Math.random() * c.length) | 0]; g.fillRect(x + Math.random() * 2, y + Math.random() * 2, 3, 4); g.fillStyle = '#e0b896'; g.fillRect(x + 0.5, y - 2, 2, 2); } });
  TEX.blob = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.65)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  TEX.blob.encoding = THREE.LinearEncoding;
  TEX.soft = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  TEX.grid = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); });
}

function initRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.outputEncoding = THREE.sRGBEncoding;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  GFX.renderer = r;
  GFX.camera = new THREE.PerspectiveCamera(65, 1, 0.1, 6000);
  GFX.scene = new THREE.Scene();
  makeTextures();
  return r;
}
// presets gráficos: cada escalón cambia de verdad resolución, sombras, vegetación, público, niebla y partículas
const QUALITY = {
  low: { pr: 0.6, shadow: 0, veg: 0.3, crowd: 0.35, stands: 0.5, city: 0.4, env: false, fog: 0.5, fx: 0.4, aniso: 1, treeShadow: false, extent: 50, exposure: 1.0 },
  mid: { pr: 1.0, shadow: 1024, veg: 0.6, crowd: 0.65, stands: 0.8, city: 0.7, env: true, fog: 0.75, fx: 0.75, aniso: 4, treeShadow: false, extent: 60, exposure: 1.03 },
  high: { pr: 1.5, shadow: 2048, veg: 1.0, crowd: 1.0, stands: 1.0, city: 1.0, env: true, fog: 1.0, fx: 1.0, aniso: 8, treeShadow: true, extent: 70, exposure: 1.05 },
  ultra: { pr: 2.0, shadow: 4096, veg: 1.6, crowd: 1.5, stands: 1.0, city: 1.35, env: true, fog: 1.35, fx: 1.4, aniso: 16, treeShadow: true, extent: 95, exposure: 1.08 },
};
function setQuality(q) {
  if (!QUALITY[q]) q = 'high';
  const Q = QUALITY[q]; GFX.quality = q; GFX.Q = Q; GFX.fxMul = Q.fx;
  const r = GFX.renderer; if (!r) return;
  const dpr = Math.max(1, window.devicePixelRatio || 1), phone = GFX.mobile = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  // en Ultra se renderiza a más resolución que la pantalla (supersampling) para bordes limpios; en celulares hay un techo más bajo
  GFX.basePR = phone ? ({ low: dpr >= 2 ? 0.75 : 0.6, mid: Math.min(dpr, 1), high: Math.min(dpr, 1.35), ultra: Math.min(dpr, 1.75) })[q]
    : (q === 'low' ? (dpr >= 2 ? 0.8 : 0.6) : q === 'mid' ? Math.min(dpr, 1) : q === 'high' ? Math.min(dpr, 1.5) : Math.min(dpr * 1.5, 2));
  GFX.dynScale = GFX.dynScale || 1;
  r.setPixelRatio(GFX.basePR * GFX.dynScale);
  // sombras: en celulares el mapa de sombras más chico (4096 en un celular es carísimo)
  const shadowSize = phone ? Math.min(Q.shadow, q === 'ultra' ? 2048 : 1024) : Q.shadow;
  r.shadowMap.enabled = Q.shadow > 0; r.toneMappingExposure = Q.exposure;
  r.shadowMap.type = phone && q !== 'ultra' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; // sombras suaves solo donde sobra potencia
  GFX.shadowSize = shadowSize;
  if (GFX.sun) { GFX.sun.castShadow = Q.shadow > 0; if (shadowSize && GFX.sun.shadow.mapSize.x !== shadowSize) { GFX.sun.shadow.mapSize.set(shadowSize, shadowSize); if (GFX.sun.shadow.map) { GFX.sun.shadow.map.dispose(); GFX.sun.shadow.map = null; } } }
  if (typeof onResize === 'function') try { onResize(); } catch (e) { }
}
const qv = k => (GFX.Q || QUALITY.high)[k];

/* ---------- geometría utilitaria ---------- */
function mergeGeos(list) {
  // list: [{geo, matrix}] -> BufferGeometry no indexada
  let n = 0; const parts = [];
  for (const { geo, m } of list) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); parts.push(g); n += g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
const M4 = (x, y, z, rx, ry, rz, sx, sy, sz) => {
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx || 1, sy || 1, sz || 1));
  return m;
};
const BOX = new THREE.BoxGeometry(1, 1, 1);

/* ---------- modelo de auto (formas suaves + livery pintada) ---------- */
// "loft": une secciones transversales redondeadas a lo largo del eje z
function loftGeo(secs, seg) {
  seg = seg || 20;
  const pos = [], uv = [], idx = [], z0 = secs[secs.length - 1].z, z1 = secs[0].z;
  secs.forEach((s, k) => {
    const n = s.n || 3.2;
    for (let j = 0; j <= seg; j++) {
      const a = j / seg * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      const ex = Math.sign(c) * Math.pow(Math.abs(c), 2 / n), ey = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n);
      const hy = sn < 0 ? s.h / 2 * (s.bot != null ? s.bot : 1) : s.h / 2;
      pos.push((s.x || 0) + ex * s.w / 2, s.y + ey * hy, s.z); uv.push(j / seg, (s.z - z0) / (z1 - z0));
    }
    if (k > 0) { const a0 = (k - 1) * (seg + 1), b0 = k * (seg + 1); for (let j = 0; j < seg; j++) idx.push(a0 + j, b0 + j, a0 + j + 1, a0 + j + 1, b0 + j, b0 + j + 1); }
  });
  // tapas
  for (const k of [0, secs.length - 1]) {
    const s = secs[k], ci = pos.length / 3; pos.push(s.x || 0, s.y, s.z); uv.push(0.5, k ? 0 : 1);
    const b0 = k * (seg + 1); for (let j = 0; j < seg; j++) k ? idx.push(ci, b0 + j + 1, b0 + j) : idx.push(ci, b0 + j, b0 + j + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function mergeIndexed(list) { return mergeGeos(list.map(({ geo, m }) => ({ geo, m: m || new THREE.Matrix4() }))); }
const CAR_GEO = {};
function buildCarGeometries() {
  if (CAR_GEO.body) return;
  const B = (x, y, z, sx, sy, sz, rx, ry, rz) => ({ geo: BOX, m: M4(x, y, z, rx, ry, rz, sx, sy, sz) });
  // monocasco + morro + cubierta de motor (una sola pieza suave, lleva la livery)
  CAR_GEO.body = loftGeo([
    { z: 2.80, w: 0.14, h: 0.09, y: 0.25, n: 2.4 }, { z: 2.45, w: 0.24, h: 0.16, y: 0.29, n: 2.6 }, { z: 1.85, w: 0.36, h: 0.25, y: 0.34, n: 3 },
    { z: 1.20, w: 0.52, h: 0.36, y: 0.40 }, { z: 0.65, w: 0.74, h: 0.48, y: 0.45, bot: 0.9 }, { z: 0.05, w: 0.80, h: 0.50, y: 0.46, bot: 0.9 },
    { z: -0.45, w: 0.80, h: 0.62, y: 0.52, bot: 0.8 }, { z: -1.15, w: 0.56, h: 0.58, y: 0.52 }, { z: -1.85, w: 0.32, h: 0.42, y: 0.48 }, { z: -2.25, w: 0.14, h: 0.24, y: 0.42, n: 2.5 },
  ], 24);
  // pontones (los dos), también con livery
  const pod = sx => loftGeo([
    { z: 0.95, x: sx * 0.62, w: 0.40, h: 0.30, y: 0.36, n: 5 }, { z: 0.60, x: sx * 0.66, w: 0.55, h: 0.44, y: 0.38, n: 4.5 }, { z: -0.30, x: sx * 0.66, w: 0.56, h: 0.42, y: 0.36, n: 4 },
    { z: -1.00, x: sx * 0.56, w: 0.40, h: 0.30, y: 0.30, n: 3.5 }, { z: -1.65, x: sx * 0.38, w: 0.16, h: 0.14, y: 0.22, n: 3 },
  ], 18);
  CAR_GEO.pods = mergeIndexed([{ geo: pod(1) }, { geo: pod(-1) }]);
  CAR_GEO.podP = mergeIndexed([{ geo: pod(1) }]); CAR_GEO.podN = mergeIndexed([{ geo: pod(-1) }]);
  // toma de aire sobre el piloto
  CAR_GEO.airbox = loftGeo([{ z: -0.22, w: 0.24, h: 0.30, y: 0.95, n: 2.6 }, { z: -0.55, w: 0.30, h: 0.34, y: 0.90 }, { z: -1.05, w: 0.18, h: 0.22, y: 0.78 }, { z: -1.35, w: 0.08, h: 0.1, y: 0.7 }], 16);
  // carbono: piso, difusor, aleta, alerones, halo, suspensión, espejos, bocas negras
  const haloCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.37, 0.70, -0.08), new THREE.Vector3(-0.35, 0.84, 0.30), new THREE.Vector3(0, 0.88, 0.56), new THREE.Vector3(0.35, 0.84, 0.30), new THREE.Vector3(0.37, 0.70, -0.08)]);
  const strut = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.88, 0.56), new THREE.Vector3(0, 0.76, 0.78), new THREE.Vector3(0, 0.66, 0.9)]);
  const wish = (x0, y0, z0, x1, y1, z1) => { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz); const m = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), new THREE.Vector3(dx, dy, dz), new THREE.Vector3(0, 1, 0)); m.scale(new THREE.Vector3(0.04, 0.025, L)); m.setPosition((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return { geo: BOX, m }; };
  CAR_GEO.carbon = mergeGeos([
    B(0, 0.08, -0.35, 1.45, 0.04, 3.9), B(0.74, 0.1, -0.4, 0.05, 0.1, 2.6), B(-0.74, 0.1, -0.4, 0.05, 0.1, 2.6),   // piso y bordes
    B(0, 0.2, -2.22, 1.0, 0.04, 0.55, 0.45, 0, 0),                                                       // difusor
    B(0, 0.84, -1.6, 0.04, 0.36, 0.95),                                                                   // aleta de tiburón
    B(0, 0.62, -2.28, 0.07, 0.5, 0.1),                                                                    // pilón del alerón trasero
    B(0, 0.38, -2.3, 0.9, 0.05, 0.18, -0.15, 0, 0),                                                       // beam wing
    wish(0.25, 0.42, 1.55, 0.78, 0.40, 1.75), wish(0.25, 0.30, 1.85, 0.78, 0.30, 1.75), wish(-0.25, 0.42, 1.55, -0.78, 0.40, 1.75), wish(-0.25, 0.30, 1.85, -0.78, 0.30, 1.75),
    wish(0.3, 0.45, -1.45, 0.76, 0.45, -1.65), wish(0.3, 0.30, -1.85, 0.76, 0.28, -1.65), wish(-0.3, 0.45, -1.45, -0.76, 0.45, -1.65), wish(-0.3, 0.30, -1.85, -0.76, 0.28, -1.65),
    B(0.46, 0.74, 0.62, 0.16, 0.07, 0.05), B(-0.46, 0.74, 0.62, 0.16, 0.07, 0.05), wish(0.3, 0.6, 0.55, 0.42, 0.72, 0.6), wish(-0.3, 0.6, 0.55, -0.42, 0.72, 0.6),
    B(0.62, 0.36, 0.97, 0.36, 0.24, 0.02), B(-0.62, 0.36, 0.97, 0.36, 0.24, 0.02),                         // bocas de los pontones
    B(0, 0.95, -0.21, 0.2, 0.22, 0.02),                                                                   // boca del airbox
    B(0, 0.62, 0.15, 0.5, 0.06, 0.75),                                                                    // borde del cockpit
    // detalles: bargeboards, tomas de freno, T-wing, cámaras, pitot, aletas del piso, escape
    B(0.5, 0.24, 1.2, 0.02, 0.22, 0.55), B(-0.5, 0.24, 1.2, 0.02, 0.22, 0.55), B(0.42, 0.2, 1.05, 0.02, 0.16, 0.35), B(-0.42, 0.2, 1.05, 0.02, 0.16, 0.35),
    B(0.6, 0.36, 1.75, 0.1, 0.2, 0.3), B(-0.6, 0.36, 1.75, 0.1, 0.2, 0.3), B(0.58, 0.38, -1.65, 0.1, 0.24, 0.32), B(-0.58, 0.38, -1.65, 0.1, 0.24, 0.32),
    B(0, 1.0, -1.98, 0.42, 0.018, 0.08, -0.1, 0, 0), B(0.2, 0.96, -1.98, 0.015, 0.06, 0.06), B(-0.2, 0.96, -1.98, 0.015, 0.06, 0.06),
    B(0.16, 1.02, -0.4, 0.05, 0.05, 0.15), B(-0.16, 1.02, -0.4, 0.05, 0.05, 0.15),
    B(0, 0.34, 2.98, 0.012, 0.012, 0.34),
    B(0.72, 0.15, 0.55, 0.02, 0.1, 0.5), B(-0.72, 0.15, 0.55, 0.02, 0.1, 0.5), B(0.66, 0.15, -0.2, 0.02, 0.08, 0.4), B(-0.66, 0.15, -0.2, 0.02, 0.08, 0.4),
    { geo: new THREE.CylinderGeometry(0.055, 0.065, 0.2, 10, 1, true), m: M4(0, 0.5, -2.36, Math.PI / 2, 0, 0) },
    B(0.25, 0.25, -2.2, 0.015, 0.2, 0.5, 0.45, 0, 0), B(-0.25, 0.25, -2.2, 0.015, 0.2, 0.5, 0.45, 0, 0), B(0, 0.25, -2.2, 0.015, 0.2, 0.5, 0.45, 0, 0),
  ]);
  CAR_GEO.halo = mergeGeos([{ geo: new THREE.TubeGeometry(haloCurve, 24, 0.035, 8, false), m: new THREE.Matrix4() }, { geo: new THREE.TubeGeometry(strut, 8, 0.035, 8, false), m: new THREE.Matrix4() }]);
  // color secundario: alerones y placas
  // alerón delantero en dos mitades (se pueden doblar y romper por separado) y alerón trasero aparte
  const fwHalf = sx => mergeGeos([B(sx * 0.48, 0, 0.12, 0.96, 0.025, 0.36), B(sx * 0.465, 0.06, 0, 0.93, 0.022, 0.24, 0.32, 0, 0), B(sx * 0.45, 0.12, -0.1, 0.9, 0.02, 0.2, 0.55, 0, 0), B(sx * 0.97, 0.07, 0.02, 0.03, 0.22, 0.62),
    B(sx * 0.72, 0.05, 0.05, 0.015, 0.1, 0.34), B(sx * 0.84, 0.05, 0.05, 0.015, 0.12, 0.38), B(sx * 0.9, 0.16, -0.12, 0.1, 0.015, 0.16)]); // aletas y canards
  CAR_GEO.fwL = fwHalf(1); CAR_GEO.fwR = fwHalf(-1);
  CAR_GEO.rwing = mergeGeos([B(0, 0, 0, 1.02, 0.05, 0.34, -0.12, 0, 0), B(0.52, -0.06, 0, 0.035, 0.52, 0.62), B(-0.52, -0.06, 0, 0.035, 0.52, 0.62)]);
  CAR_GEO.flap = mergeGeos([B(0, 0, 0, 1.0, 0.035, 0.2)]);
  CAR_GEO.helmet = new THREE.SphereGeometry(0.16, 14, 10); CAR_GEO.helmet.scale(1, 1, 1.12);
  // neumático redondeado (perfil girado) + llanta + franja del compuesto
  const tyre = (r, w) => { const pts = []; for (let k = 0; k <= 12; k++) { const a = -Math.PI / 2 + k / 12 * Math.PI; pts.push(new THREE.Vector2(r - 0.07 + Math.cos(a) * 0.07, Math.sin(a) * w / 2)); } pts.unshift(new THREE.Vector2(r * 0.62, -w / 2)); pts.push(new THREE.Vector2(r * 0.62, w / 2)); const g = new THREE.LatheGeometry(pts, 28); g.rotateZ(Math.PI / 2); return g; };
  CAR_GEO.wheelF = tyre(0.36, 0.32); CAR_GEO.wheelR = tyre(0.37, 0.40);
  CAR_GEO.rim = new THREE.TorusGeometry(0.27, 0.022, 6, 28); CAR_GEO.rim.rotateY(Math.PI / 2);
  CAR_GEO.hub = new THREE.CylinderGeometry(0.23, 0.23, 0.02, 20); CAR_GEO.hub.rotateZ(Math.PI / 2);
  CAR_GEO.disc = new THREE.CylinderGeometry(0.18, 0.18, 0.05, 16); CAR_GEO.disc.rotateZ(Math.PI / 2);
  CAR_GEO.light = mergeGeos([B(0, 0.42, -2.5, 0.12, 0.08, 0.04)]);
  // ruedas simples para los autos lejanos
  CAR_GEO.wheelFLo = new THREE.CylinderGeometry(0.36, 0.36, 0.32, 12, 1); CAR_GEO.wheelFLo.rotateZ(Math.PI / 2);
  CAR_GEO.wheelRLo = new THREE.CylinderGeometry(0.37, 0.37, 0.40, 12, 1); CAR_GEO.wheelRLo.rotateZ(Math.PI / 2);
  CAR_GEO.numPlane = new THREE.PlaneGeometry(0.34, 0.34);
}
function liveryTexture(team, driver) {
  const L = driver.livery; if (L) team = Object.assign({}, team, { c1: L.c1, c2: L.c2, c3: L.c3 });
  return canvasTex(1024, 256, (g, w, h) => {
    // u (x del canvas): 0 = costado derecho, .25 = arriba, .5 = costado izq., .75 = abajo · v (y): arriba = morro
    g.fillStyle = team.c1; g.fillRect(0, 0, w, h);
    if (L && L.pattern === 'fade') { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, team.c1); gr.addColorStop(1, team.c2); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    if (L && L.pattern === 'arrow') { g.fillStyle = team.c2; for (let y = -40; y < h; y += 70) { g.beginPath(); g.moveTo(0, y + 40); g.lineTo(w * 0.25, y); g.lineTo(w * 0.5, y + 40); g.lineTo(w * 0.5, y + 62); g.lineTo(w * 0.25, y + 22); g.lineTo(0, y + 62); g.fill(); } }
    if (L && (L.pattern === 'plain' || L.pattern === 'fade' || L.pattern === 'arrow')) g.globalAlpha = 0;
    g.fillStyle = team.c2; g.fillRect(w * 0.2, 0, w * 0.1, h);                     // franja superior
    g.fillRect(w * 0.0, h * 0.35, w * 0.06, h * 0.65); g.fillRect(w * 0.44, h * 0.35, w * 0.12, h * 0.65); g.fillRect(w * 0.94, h * 0.35, w * 0.06, h * 0.65); // laterales
    g.fillStyle = team.c3 || '#fff'; g.fillRect(w * 0.235, 0, w * 0.03, h); g.fillRect(w * 0.06, h * 0.35, w * 0.008, h * 0.65); g.fillRect(w * 0.432, h * 0.35, w * 0.008, h * 0.65);
    g.globalAlpha = 1;
    g.fillStyle = '#111'; g.fillRect(w * 0.62, 0, w * 0.26, h);                     // panza oscura
    // números y nombre del equipo en los costados
    const txt = (x, y, rot, str, size, col) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = col; g.font = `bold ${size}px Arial Black, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, 0, 0); g.restore(); };
    const nc = team.c1.toLowerCase() === '#e9ecf2' || team.c1.toLowerCase() === '#e6e6e6' ? '#111' : '#fff';
    txt(w * 0.03, h * 0.62, Math.PI / 2, driver.num, 46, nc); txt(w * 0.5, h * 0.62, -Math.PI / 2, driver.num, 46, nc);
    txt(w * 0.25, h * 0.86, 0, driver.num, 40, nc);
    txt(w * 0.03, h * 0.9, Math.PI / 2, team.short, 22, nc); txt(w * 0.5, h * 0.9, -Math.PI / 2, team.short, 22, nc);
  });
}
function helmetTexture(team, H) {
  return canvasTex(256, 128, (g, w, h) => {
    if (H) {
      g.fillStyle = H.c1; g.fillRect(0, 0, w, h); g.fillStyle = H.c2;
      if (H.pattern === 'stripe') { g.fillRect(0, h * 0.5, w, h * 0.12); g.fillRect(w * 0.7, 0, w * 0.06, h); }
      else if (H.pattern === 'stars') { for (let k = 0; k < 14; k++) { const x = (k * 37) % w, y = 12 + (k * 23) % (h - 24), r = 6 + (k % 3) * 2; g.beginPath(); for (let a = 0; a < 10; a++) { const rr = a % 2 ? r * 0.45 : r, an = a * Math.PI / 5 - Math.PI / 2; a ? g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr) : g.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } g.fill(); } }
      else if (H.pattern === 'flames') { for (let x = 0; x < w; x += 22) { g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + 4, h * 0.6, x + 11, h * 0.35); g.quadraticCurveTo(x + 14, h * 0.65, x + 22, h); g.fill(); } }
      else if (H.pattern === 'half') g.fillRect(0, h * 0.5, w, h * 0.5);
    } else {
    g.fillStyle = team.c3 || '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = team.c1; g.fillRect(0, h * 0.55, w, h * 0.45);
    g.fillStyle = team.c2; g.fillRect(0, h * 0.48, w, h * 0.07); g.fillRect(w * 0.7, 0, w * 0.06, h * 0.5);
    }
    // visera oscura al frente (u ≈ .25)
    g.fillStyle = '#0b0d12'; g.beginPath(); g.ellipse(w * 0.25, h * 0.44, w * 0.13, h * 0.09, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(120,160,255,.35)'; g.fillRect(w * 0.15, h * 0.4, w * 0.2, h * 0.02);
  });
}
const MAT = {};
const TYRE_TEX = {};
function tyreTex(comp) {
  if (TYRE_TEX[comp]) return TYRE_TEX[comp];
  return TYRE_TEX[comp] = canvasTex(512, 140, (g, w, h) => {
    g.fillStyle = '#202023'; g.fillRect(0, 0, w, h);
    // flancos (bordes de la textura) un poco más oscuros
    g.fillStyle = '#161618'; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12);
    // banda de rodadura: textura de goma + ranuras circunferenciales
    for (let k = 0; k < 900; k++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.08)'; g.fillRect(Math.random() * w, 14 + Math.random() * (h - 28), 2, 1); }
    for (const y of [48, 70, 92]) { g.fillStyle = '#0b0b0c'; g.fillRect(0, y - 2, w, 4); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, y + 2, w, 1); }
    if (comp === 'G') { for (const y of [34, 56, 84, 106]) { g.fillStyle = '#060607'; g.fillRect(0, y - 4, w, 8); } }
    if (comp === 'I' || comp === 'W') {
      g.strokeStyle = '#0b0b0c'; g.lineWidth = comp === 'W' ? 4 : 2.5; const step = comp === 'W' ? 22 : 32;
      for (let x = -20; x < w + 20; x += step) { g.beginPath(); g.moveTo(x, 22); g.lineTo(x + 12, 46); g.moveTo(x + 12, 94); g.lineTo(x, 118); g.stroke(); if (comp === 'W') { g.beginPath(); g.moveTo(x + 4, 58); g.lineTo(x + 10, 82); g.stroke(); } }
    }
  });
}
function carMaterials(team, driver) {
  // en celulares (salvo Ultra) la pintura sin barniz (clearcoat): se ve casi igual y es bastante más liviana de dibujar
  const lite = !!(GFX.mobile && GFX.quality !== 'ultra');
  const key = team.id + ':' + driver.num + (lite ? ':lite' : '') + (driver.livery ? JSON.stringify(driver.livery) : '') + (driver.helmet ? JSON.stringify(driver.helmet) : '');
  if (MAT[key]) return MAT[key];
  const std = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const PhysMat = o => { if (!lite) return new THREE.MeshPhysicalMaterial(o); const p = Object.assign({}, o); delete p.clearcoat; delete p.clearcoatRoughness; p.roughness = Math.max(0.22, p.roughness - 0.05); return new THREE.MeshStandardMaterial(p); };
  const liv = liveryTexture(team, driver);
  const mats = {
    main: PhysMat({ map: liv, roughness: 0.3, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 }),
    second: PhysMat({ color: team.c2, roughness: 0.35, metalness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
    carbon: std('#16171a', 0.38, 0.45), disc: new THREE.MeshStandardMaterial({ color: '#333', emissive: '#ff4a00', emissiveIntensity: 0, roughness: 0.6, metalness: 0.7 }),
    helmet: PhysMat({ map: helmetTexture(team, driver.helmet), roughness: 0.2, metalness: 0.1, clearcoat: 1 }),
    tyre: new THREE.MeshStandardMaterial({ color: '#ffffff', map: tyreTex('M'), roughness: 0.88, metalness: 0 }), rim: std('#2a2c30', 0.35, 0.9), hub: std('#121315', 0.5, 0.6),
    light: new THREE.MeshBasicMaterial({ color: '#330000' }),
  };
  mats.second.color.convertSRGBToLinear();
  MAT[key] = mats; return mats;
}
function makeCarMesh(team, driver) {
  buildCarGeometries();
  const M = carMaterials(team, driver);
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const add = (geo, mat, cast) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !!cast; body.add(m); return m; };
  add(CAR_GEO.body, M.main, true); const podP = add(CAR_GEO.podP, M.main, true), podN = add(CAR_GEO.podN, M.main, true); add(CAR_GEO.airbox, M.main, true);
  add(CAR_GEO.carbon, M.carbon, true);
  const era = team.era; if (!era) add(CAR_GEO.halo, M.carbon, true);
  const fwL = add(CAR_GEO.fwL, M.second, true); fwL.position.set(0, 0.09, 2.5); const fwR = add(CAR_GEO.fwR, M.second, true); fwR.position.set(0, 0.09, 2.5);
  const rwing = add(CAR_GEO.rwing, M.second, true); rwing.position.set(0, 0.98, -2.36);
  const helmet = add(CAR_GEO.helmet, M.helmet, false); helmet.position.set(0, 0.8, 0.2);
  const visor = new THREE.Object3D(); body.add(visor);
  const flap = add(CAR_GEO.flap, M.second, false); flap.position.set(0, 1.06, -2.46);
  const light = add(CAR_GEO.light, M.light, false);
  const wheels = [];
  const tyreBand = new THREE.MeshBasicMaterial({ color: '#ffd400' });
  for (const [x, z, f] of [[0.84, 1.75, 1], [-0.84, 1.75, 1], [0.82, -1.65, 0], [-0.82, -1.65, 0]]) {
    const holder = new THREE.Group(); holder.position.set(x, f ? 0.36 : 0.37, z); body.add(holder);
    const w = new THREE.Mesh(f ? CAR_GEO.wheelF : CAR_GEO.wheelR, M.tyre); w.castShadow = true; holder.add(w);
    const half = (f ? 0.16 : 0.2) * Math.sign(x);
    const ring = new THREE.Mesh(CAR_GEO.rim, tyreBand); ring.position.x = half + 0.002 * Math.sign(x); ring.scale.setScalar(f ? 1.06 : 1.08); w.add(ring);
    const hub = new THREE.Mesh(CAR_GEO.hub, M.hub); hub.position.x = half * 0.8; w.add(hub);
    const rim2 = new THREE.Mesh(CAR_GEO.rim, M.rim); rim2.scale.setScalar(0.85); rim2.position.x = half * 0.85; w.add(rim2);
    const disc = new THREE.Mesh(CAR_GEO.disc, M.disc); disc.position.x = -0.05 * Math.sign(x); holder.add(disc);
    wheels.push({ holder, w, front: f, disc });
  }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 6.0), new THREE.MeshBasicMaterial({ map: TEX.blob, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03; g.add(blob);
  // autos de época: los 60 sin alerones ni pontones (cigarro), los 80 con alerón trasero enorme, gomas con dibujo
  if (era === '60s') { fwL.visible = fwR.visible = rwing.visible = flap.visible = false; podP.visible = podN.visible = false; fwL.userData.hide = fwR.userData.hide = rwing.userData.hide = flap.userData.hide = true; body.children[0].scale.set(0.85, 1.05, 1.06); for (const w of wheels) w.w.scale.set(0.8, 1.06, 1.06); }
  if (era === '80s') { rwing.scale.set(1.15, 1.6, 1.3); rwing.position.y = 1.12; flap.position.y = 1.2; podP.scale.set(1.1, 1, 1); podN.scale.set(1.1, 1, 1); }
  if (era === '90s') { fwL.position.y = 0.06; fwR.position.y = 0.06; }
  // v1.5: de lejos el auto usa ruedas simples, sin casco ni detalles, y no proyecta sombra (33 → 14 piezas)
  // y bien de lejos, todo el auto es una sola pieza con los colores del equipo (1 llamada de dibujo en vez de 17)
  const lod = { far: false, hi: [], lo: [], sh: [], body, one: null };
  for (const W of wheels) { const lo = new THREE.Mesh(W.front ? CAR_GEO.wheelFLo : CAR_GEO.wheelRLo, M.tyre); lo.visible = false; W.holder.add(lo); lod.lo.push(lo); lod.hi.push(W.w, W.disc); }
  lod.hi.push(light);
  g.traverse(o => { if (o.isMesh && o.castShadow) lod.sh.push(o); });
  try { lod.one = carFarMesh(g, body, wheels, team, driver, [helmet, visor, light]); g.add(lod.one); } catch (e) { lod.one = null; }
  g.userData = { body, wheels, flap, light, helmet, visor, tyreBand, M, fwL, fwR, rwing, podL: podP, podR: podN, era, hopY: 0, hopV: 0, hopRoll: 0, hopRollV: 0, hopPitch: 0, hopPitchV: 0, lod };
  return g;
}

/* ---------- construcción del mundo ---------- */
function buildWorld(T, env) {
  const scene = GFX.scene;
  if (GFX.world) { scene.remove(GFX.world); GFX.world.traverse(o => { if (o.geometry && o.geometry !== BOX) o.geometry.dispose(); }); }
  for (const [, m] of GFX.cars) scene.remove(m); GFX.cars.clear();
  const W = new THREE.Group(); GFX.world = W; scene.add(W);
  const N = T.N, h = T.half;
  const wet = env.wet || 0;
  // cielo / luz
  const tod = env.tod || 'day';
  const skyCols = {
    day: ['#2f6fc9', '#c4dcf0', '#ffffff', 1.0], sunset: ['#26335f', '#f0955a', '#ffd2a0', 0.85], night: ['#03060f', '#0f1830', '#8899cc', 0.25],
  }[tod];
  let top = skyCols[0], hor = skyCols[1];
  if (env.cloudy && tod !== 'night') { top = '#7d8fa6'; hor = '#c9d0d8'; }
  if (env.rain > 0.2) { top = tod === 'night' ? '#05070c' : '#5b6672'; hor = tod === 'night' ? '#121722' : '#9aa3ab'; }
  GFX.sunDir = tod === 'sunset' ? new THREE.Vector3(-0.8, 0.12, 0.5).normalize() : tod === 'night' ? new THREE.Vector3(0.3, 0.55, -0.6).normalize() : new THREE.Vector3(-0.4, 0.85, 0.35).normalize();
  const cloud = env.rain > 0.5 ? 0.95 : env.rain > 0.2 ? 0.8 : env.cloudy ? 0.68 : tod === 'night' ? 0.25 : (T.def.sky === 'cloudy' ? 0.5 : T.def.sky === 'desert' ? 0.12 : 0.32);
  const sky = makeSky(W, { top, hor, sunDir: GFX.sunDir, sunCol: tod === 'sunset' ? '#ff9a4a' : tod === 'night' ? '#8899cc' : '#fff2cc', cloud,
    cloudCol: tod === 'sunset' ? '#ffc9a0' : tod === 'night' ? '#20283a' : env.rain > 0.2 ? '#8a9098' : '#ffffff', night: tod === 'night' });
  GFX.sky = sky;
  scene.fog = new THREE.Fog(new THREE.Color(hor), (env.rain > 0.5 ? 150 : 350) * qv('fog'), (env.rain > 0.5 ? 900 : 2600) * qv('fog'));
  const hemi = new THREE.HemisphereLight(tod === 'night' ? '#4a5a88' : '#dfefff', tod === 'night' ? '#1a1a1a' : '#4a5a3a', tod === 'night' ? 0.35 : env.rain > 0.2 ? 0.45 : 0.3); W.add(hemi); GFX.hemi = hemi;
  const sun = new THREE.DirectionalLight(tod === 'sunset' ? '#ffc08a' : tod === 'night' ? '#c8d4ff' : '#fff6e5', tod === 'night' ? 0.55 : env.rain > 0.2 ? 0.45 : env.cloudy ? 0.7 : 1.25);
  sun.castShadow = qv('shadow') > 0; sun.shadow.mapSize.set(GFX.shadowSize || qv('shadow') || 512, GFX.shadowSize || qv('shadow') || 512);
  const ex = qv('extent'), sc = sun.shadow.camera; sc.left = -ex; sc.right = ex; sc.top = ex; sc.bottom = -ex; sc.near = 1; sc.far = 400; sun.shadow.bias = -0.0006;
  W.add(sun); W.add(sun.target); GFX.sun = sun;
  let nightAmb = null, nightFl = null, nightLampM = null;
  if (tod === 'night') { const amb = new THREE.AmbientLight('#ffffff', 0.35); W.add(amb); nightAmb = amb; }
  // terreno
  const groundCol = new THREE.Color(T.def.urban ? '#8d8f8c' : (T.def.ground || '#4f8f3a'));
  groundCol.convertSRGBToLinear(); if (!T.def.urban) groundCol.multiplyScalar(T.def.desert ? 1.25 : 1.35);
  if (tod === 'night') groundCol.multiplyScalar(0.8);
  const bb = T.bb, pad = 700;
  const gx0 = bb.x0 - pad, gx1 = bb.x1 + pad, gz0 = bb.z0 - pad, gz1 = bb.z1 + pad;
  const res = 140;
  const tg = new THREE.PlaneGeometry(gx1 - gx0, gz1 - gz0, res, res); tg.rotateX(-Math.PI / 2); tg.translate((gx0 + gx1) / 2, 0, (gz0 + gz1) / 2);
  const tp = tg.attributes.position;
  const rnd = mulberry32(hashStr(T.def.id + 'terr'));
  const hills = [...Array(6)].map(() => ({ x: gx0 + rnd() * (gx1 - gx0), z: gz0 + rnd() * (gz1 - gz0), r: 300 + rnd() * 600, a: 20 + rnd() * 60 }));
  for (let k = 0; k < tp.count; k++) {
    const x = tp.getX(k), z = tp.getZ(k);
    // muestra más cercana (búsqueda gruesa)
    let bd = 1e18, bi = 0, minY = 1e9;
    for (let i = 0; i < N; i += 6) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } if (d < 2500 && T.y[i] < minY) minY = T.y[i]; }
    const d = Math.sqrt(bd);
    const baseY = Math.min(T.y[bi], minY); // bajo un puente el terreno queda al nivel de la ruta de abajo
    let far = 0; for (const hl of hills) { const q = Math.hypot(x - hl.x, z - hl.z) / hl.r; if (q < 1) far += hl.a * (1 - q * q) * (1 - q * q); }
    const f = smooth01(60, 260, d);
    tp.setY(k, lerp(baseY - 0.6, baseY + far * (T.def.urban ? 0.15 : 1), f));
  }
  tg.computeVertexNormals();
  const terrainY = (x, z) => {
    const fx = clamp((x - gx0) / (gx1 - gx0) * res, 0, res - 1e-4), fz = clamp((z - gz0) / (gz1 - gz0) * res, 0, res - 1e-4);
    const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, Y = (a, b) => tp.getY(b * (res + 1) + a);
    return u + v < 1 ? Y(ix, iz) + (Y(ix + 1, iz) - Y(ix, iz)) * u + (Y(ix, iz + 1) - Y(ix, iz)) * v
      : Y(ix + 1, iz + 1) + (Y(ix, iz + 1) - Y(ix + 1, iz + 1)) * (1 - u) + (Y(ix + 1, iz) - Y(ix + 1, iz + 1)) * (1 - v);
  };
  // tramos elevados (puentes): la ruta va sobre un terraplén de pasto; solo donde pasa la otra ruta por abajo hay un puente
  T.elev = new Float32Array(N); T.open = new Uint8Array(N);
  {
    for (let i = 0; i < N; i++) { const e = T.y[i] - 0.05 - terrainY(T.x[i], T.z[i]); T.elev[i] = e > 0.9 ? e : 0; }
    T.skL = new Float32Array(N); T.skR = new Float32Array(N);
    const nearCross = i => (T.bridges || []).some(br => sdist(T, i * DS, br.hi * DS) < 70);
    for (let i = 0; i < N; i++) if (T.elev[i] > 0.6) {
      for (const sd of [-1, 1]) {
        const edge = (sd > 0 ? T.wr[i] : T.wl[i]) + 0.6; let out = edge + T.elev[i] * 1.7 + 1.5;
        // ¿la ladera taparía otro tramo de pista? se acorta hasta casi un muro
        for (let l = edge; l <= out; l += 2) {
          const px = T.x[i] + T.nx[i] * sd * l, pz = T.z[i] + T.nz[i] * sd * l, dO = nearestOther(T, px, pz, i, 120);
          if (dO < 60) { const o = nearestOtherIdx(T, px, pz, i, 120); if (o >= 0 && dO < Math.max(T.wl[o], T.wr[o]) + 1.5) { out = Math.max(edge + 0.35, l - 2); break; } }
        }
        if (sd > 0) T.skR[i] = out; else T.skL[i] = out;
        if (out < edge + 1 && nearCross(i)) T.open[i] = 1; // cruce real: puente
      }
    }
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) if (T.open[i] === 1) for (const j of [i - 3, i + 3]) { const k = (j + N) % N; if (!T.open[k] && T.elev[k] > 0.6) T.open[k] = 2; }
  }
  // altura del suelo donde va gente, árboles, puestos: terreno, o la ladera del terraplén cerca de la ruta elevada
  const groundY = (x, z) => {
    let g = terrainY(x, z);
    const i = nearestIdx(T, x, z); if (i < 0) return g;
    const sl = (x - T.x[i]) * T.nx[i] + (z - T.z[i]) * T.nz[i], sd = sl > 0 ? 1 : -1;
    if (T.def.urban) { // veredas de los callejeros (mismo criterio que el armado de las veredas)
      const wall = sd > 0 ? T.wr[i] : T.wl[i], room = sd > 0 ? T.roomR[i] : T.roomL[i], pz = sd > 0 && (i * DS > T.pitIn - 20 || i * DS < T.pitOut + 20);
      if (!pz && room - wall >= 1 && Math.abs(sl) >= wall && Math.abs(sl) <= Math.min(wall + 5, room)) return T.y[i] + 0.15;
    }
    if (T.elev[i] < 0.6 || T.open[i]) return g;
    const lat = Math.abs(sl), edge = (sd > 0 ? T.wr[i] : T.wl[i]) + 0.6, out = (sd > 0 ? T.skR : T.skL)[i] || edge + 0.4;
    if (lat <= edge) return Math.max(g, T.y[i] - 0.05);
    if (lat >= out) return g;
    return Math.max(g, T.y[i] - 0.05 - (lat - edge) / Math.max(0.3, out - edge) * T.elev[i]);
  };
  GFX.terrainY = terrainY; GFX.groundY = groundY; T.groundY = groundY;
  {
    const cols = new Float32Array(tp.count * 3), c = new THREE.Color(), dry = new THREE.Color(T.def.urban ? '#c2c0ba' : T.def.desert ? '#d8bf8a' : '#9a9a50'), lush = new THREE.Color(T.def.urban ? '#5f8a4c' : T.def.desert ? '#b8955a' : '#2f6a2a');
    for (let k = 0; k < tp.count; k++) {
      const x = tp.getX(k), z = tp.getZ(k);
      const n = 0.5 + 0.25 * Math.sin(x * 0.011 + z * 0.007) + 0.15 * Math.sin(x * 0.031 - z * 0.023) + 0.1 * Math.sin(z * 0.05 + x * 0.002);
      c.set('#ffffff').lerp(n > 0.6 ? dry : lush, Math.abs(n - 0.5) * 1.1);
      cols[k * 3] = c.r; cols[k * 3 + 1] = c.g; cols[k * 3 + 2] = c.b;
    }
    // laderas empinadas: piedra (en la ciudad) o tierra y roca (en el campo) en vez de un color liso
    { const nrm = tg.attributes.normal, rock = new THREE.Color(T.def.urban ? '#7f776b' : T.def.desert ? '#a8875a' : '#7a6f55');
      for (let k = 0; k < tp.count; k++) { const st = smooth01(0.93, 0.7, nrm.getY(k)); if (st <= 0) continue; const x = tp.getX(k), z = tp.getZ(k), j = 0.85 + 0.15 * Math.sin(x * 0.27 + z * 0.19);
        cols[k * 3] = lerp(cols[k * 3], rock.r * j, st); cols[k * 3 + 1] = lerp(cols[k * 3 + 1], rock.g * j, st); cols[k * 3 + 2] = lerp(cols[k * 3 + 2], rock.b * j, st); } }
    tg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  GFX.groundCol = groundCol;
  const terrMat = new THREE.MeshStandardMaterial({ color: groundCol, map: T.def.urban ? TEX.asphalt : TEX.grass, roughness: 1, vertexColors: true });
  if (T.def.urban) { terrMat.map = TEX.asphalt.clone(); terrMat.map.needsUpdate = true; terrMat.map.repeat.set(300, 300); }
  TEX.grass.repeat.set(220, 220);
  const terr = new THREE.Mesh(tg, terrMat); terr.receiveShadow = true; W.add(terr);
  // ---- tiras a lo largo del circuito ----
  const strip = (fnL, fnR, yOff, mat, vScale, every) => {
    const pos = [], uv = [], idx = [];
    const step = every || 1; let row = 0;
    for (let i = 0; i <= N; i += step) {
      const k = i % N;
      const l = fnL(k), r = fnR(k);
      if (l == null) { row = -1; continue; }
      const y = T.y[k] + yOff;
      pos.push(T.x[k] + T.nx[k] * l, y + (l.y || 0), T.z[k] + T.nz[k] * l, T.x[k] + T.nx[k] * r, y, T.z[k] + T.nz[k] * r);
      uv.push(0, i * DS / vScale, 1, i * DS / vScale);
      const n = pos.length / 6 - 1;
      if (n > 0 && row >= 0) idx.push((n - 1) * 2, (n - 1) * 2 + 1, n * 2, n * 2, (n - 1) * 2 + 1, n * 2 + 1);
      row = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; W.add(m); return m;
  };
  const roadMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: TEX.asphalt, color: wet > 0.3 ? '#8a8a8f' : '#ffffff', roughness: lerp(0.92, 0.28, wet), metalness: lerp(0, 0.25, wet) });
  GFX.roadMat = roadMat;
  // asfalto: la textura repite cada 14 m
  strip(k => -T.hw[k], k => T.hw[k], 0, roadMat, 14);
  // salida de boxes: línea blanca que separa el carril de aceleración del resto de la pista
  {
    const lineMat = new THREE.MeshBasicMaterial({ color: '#f2f2f2' });
    strip(k => { const s = k * DS; const d = ((s - T.pitOut) % T.L + T.L) % T.L; return d < 180 ? T.hw[k] - 3.7 : null; }, k => { const s = k * DS; const d = ((s - T.pitOut) % T.L + T.L) % T.L; return d < 180 ? T.hw[k] - 3.5 : null; }, 0.012, lineMat, 1);
  }
  // veredas con cordón en los circuitos callejeros
  if (T.def.urban) {
    const walk = new THREE.MeshStandardMaterial({ color: '#b9b6ae', roughness: 0.9 });
    const pz = k => { const s = k * DS; return s > T.pitIn - 20 || s < T.pitOut + 20; };
    strip(k => T.roomL[k] - T.wl[k] < 1 ? null : -Math.min(T.wl[k] + 5, T.roomL[k]), k => -T.wl[k] - 0.1, 0.15, walk, 10); strip(k => pz(k) || T.roomR[k] - T.wr[k] < 1 ? null : T.wr[k] + 0.1, k => pz(k) ? null : Math.min(T.wr[k] + 5, T.roomR[k]), 0.15, walk, 10);
  }
  // goma depositada sobre la trazada
  const rubber = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  strip(k => T.rl[k] - 1.1, k => T.rl[k] + 1.1, 0.008, rubber, 10);
  // franjas de escape (pasto cortado / grava)
  const runoffMat = new THREE.MeshStandardMaterial({ color: groundCol.clone().multiplyScalar(1.05), map: TEX.mow, roughness: 1 });
  TEX.mow.repeat.set(1, 1);
  const gravelMat = new THREE.MeshStandardMaterial({ map: TEX.gravel, roughness: 1, color: '#e8dcc0' });
  const tarmacRun = new THREE.MeshStandardMaterial({ map: TEX.asphalt, color: T.def.street ? '#9a9a9a' : '#7a8a9a', roughness: 0.95 });
  if (T.def.street) {
    strip(k => -T.wl[k], k => -T.hw[k], -0.02, tarmacRun, 14); strip(k => T.hw[k], k => T.wr[k], -0.02, tarmacRun, 14);
  } else {
    strip(k => -Math.min(T.wl[k] + 2, T.roomL[k]), k => -T.hw[k], -0.03, runoffMat, 20); strip(k => T.hw[k], k => Math.min(T.wr[k] + 2, T.roomR[k]), -0.03, runoffMat, 20);
    strip(k => T.gravelL[k] ? -T.wl[k] + 1 : null, k => -T.hw[k] - 4, 0.0, gravelMat, 10);
    strip(k => T.gravelR[k] ? T.hw[k] + 4 : null, k => T.wr[k] - 1, 0.0, gravelMat, 10);
  }
  // líneas blancas de borde
  const lineMat = new THREE.MeshStandardMaterial({ color: '#f5f5f5', roughness: 0.6 });
  strip(k => -T.hw[k], k => -T.hw[k] + 0.25, 0.012, lineMat, 10); strip(k => T.hw[k] - 0.25, k => T.hw[k], 0.012, lineMat, 10);
  // pianos
  const kerbMat = new THREE.MeshStandardMaterial({ map: TEX.kerb, roughness: 0.7 });
  strip(k => T.kerb[k] ? -T.hw[k] - 1.3 : null, k => -T.hw[k], 0.03, kerbMat, 6);
  strip(k => T.kerb[k] ? T.hw[k] : null, k => T.hw[k] + 1.3, 0.03, kerbMat, 6);
  // línea ideal (colores dinámicos)
  GFX.rlMesh = buildRacingLineMesh(T, W);
  GFX.dryLine = buildDryLineMesh(T, W);
  // pit lane
  const pitMat = new THREE.MeshStandardMaterial({ map: TEX.asphalt, color: '#b8b8c0', roughness: 0.9 });
  const inPit = k => { const s = k * DS; return s > T.pitIn - 10 || s < T.pitOut + 10; };
  strip(k => inPit(k) ? T.hw[k] + 0.1 : null, k => inPit(k) ? T.pitLat + 4.5 : null, -0.01, pitMat, 14);
  // muros
  const wallMat = new THREE.MeshStandardMaterial({ map: TEX.wall, roughness: 0.8 });
  const wallStrip = (side, hgt, mat, fn, vS) => {
    const pos = [], uv = [], idx = [];
    let n = 0, prev = false;
    for (let i = 0; i <= N; i++) {
      const k = i % N; const d = fn(k);
      if (d == null) { prev = false; continue; }
      const x = T.x[k] + T.nx[k] * d * side, z = T.z[k] + T.nz[k] * d * side, y = T.y[k];
      pos.push(x, y - 0.5, z, x, y + hgt, z); uv.push(i * DS / vS, 0, i * DS / vS, 1);
      if (prev) idx.push((n - 1) * 2, n * 2, (n - 1) * 2 + 1, n * 2, n * 2 + 1, (n - 1) * 2 + 1);
      n++; prev = true;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = false; m.receiveShadow = true; m.userData.noObs = true; W.add(m); return m;
  };
  const dside = new THREE.MeshStandardMaterial({ map: TEX.wall, roughness: 0.8, side: THREE.DoubleSide });
  const pitZone = k => { const s = k * DS; return s > T.pitIn || s < T.pitOut; };
  wallStrip(-1, 1.1, dside, k => T.wl[k], 8);
  wallStrip(1, 1.1, dside, k => pitZone(k) ? null : T.wr[k], 8);
  // muro de pits y pared exterior del pit lane
  const pitWallZ = k => { const s = k * DS; return (s > T.pitIn + 30 || s < T.pitOut - 30) ? T.hw[k] + 2.5 : null; };
  wallStrip(1, 1.0, dside, pitWallZ, 8);
  const garZone = k => { let dd = k * DS - T.pitIn; if (dd < 0) dd += T.L; return dd > PIT_ENTRY - 3 && dd < PIT_ENTRY + PIT_BOX * 11 + 3; };
  wallStrip(1, 1.0, dside, k => pitZone(k) && !garZone(k) ? T.pitLat + 4.6 : null, 8);
  // vallas (catch fence)
  const fenceMat = new THREE.MeshBasicMaterial({ map: TEX.fence, transparent: true, side: THREE.DoubleSide, alphaTest: 0.3, color: tod === 'night' ? '#555' : '#bbb' });
  TEX.fence.repeat.set(1, 1);
  const fence = (side, fn) => { const m = wallStrip(side, 4.2, fenceMat, fn, 4); m.position.y = 0; return m; };
  fence(-1, k => T.roomL[k] > T.wl[k] + 0.8 ? T.wl[k] + 0.6 : null);
  fence(1, k => pitZone(k) || T.roomR[k] < T.wr[k] + 0.8 ? null : T.wr[k] + 0.6);
  // pared de neumáticos en exteriores de curva
  const tyreMat = new THREE.MeshStandardMaterial({ map: TEX.tyres, roughness: 0.9, side: THREE.DoubleSide });
  wallStrip(-1, 0.9, tyreMat, k => (T.ks[k] > 1 / 200 && !T.def.street) ? T.wl[k] - 0.4 : null, 4);
  wallStrip(1, 0.9, tyreMat, k => (T.ks[k] < -1 / 200 && !T.def.street && !pitZone(k)) ? T.wr[k] - 0.4 : null, 4);
  // carteles publicitarios sobre el muro
  for (let a = 0; a < 3; a++) {
    const ad = TEX.ads[a].clone(); ad.needsUpdate = true; ad.wrapS = THREE.RepeatWrapping; if (a % 2) ad.repeat.x = -1;
    const am = new THREE.MeshBasicMaterial({ map: ad, side: THREE.DoubleSide, color: tod === 'night' ? '#ccc' : '#fff' });
    wallStrip(a % 2 ? 1 : -1, 1.0, am, k => { const blk = Math.floor(k * DS / 120) % 3; return blk === a && !(a % 2 && pitZone(k)) ? (a % 2 ? T.wr[k] - 0.05 : T.wl[k] - 0.05) : null; }, 18).position.y = 0.06;
  }
  // línea de largada / grilla
  const startMat = new THREE.MeshBasicMaterial({ map: canvasTex(128, 32, (g, w, hh) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 8, y * 8, 8, 8); } }) });
  const sl = new THREE.Mesh(new THREE.PlaneGeometry(T.w, 1.6), startMat);
  const p0 = sampleAt(T, 0); sl.position.set(p0.x, p0.y + 0.02, p0.z); sl.rotation.set(-Math.PI / 2, 0, Math.atan2(p0.tx, p0.tz) + Math.PI / 2, 'YXZ');
  sl.rotation.order = 'YXZ'; sl.rotation.y = Math.atan2(p0.tx, p0.tz) + Math.PI / 2; sl.rotation.x = -Math.PI / 2; W.add(sl);
  const gm = new THREE.MeshBasicMaterial({ color: '#f0f0f0' });
  for (let k = 0; k < 22; k++) {
    const s = T.L - 14 - k * 8.5, lat = (k % 2 === 0 ? -1 : 1) * 2.6;
    const p = sampleAt(T, s + 2.6);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.25), gm);
    m.position.set(p.x + p.nx * lat, p.y + 0.015, p.z + p.nz * lat); m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(p.tx, p.tz); m.rotation.x = -Math.PI / 2; W.add(m);
  }
  // pórtico de largada con semáforo
  const gantry = new THREE.Group(); const gp = sampleAt(T, 12);
  gantry.position.set(gp.x, gp.y, gp.z); gantry.rotation.y = Math.atan2(gp.tx, gp.tz); W.add(gantry);
  const dark = new THREE.MeshStandardMaterial({ color: '#1d1f24', roughness: 0.6, metalness: 0.4 });
  const beam = new THREE.Mesh(BOX, dark); beam.scale.set(T.w + 8, 1.4, 0.8); beam.position.y = 7.5; gantry.add(beam);
  const gW = Math.max(T.w / 2 + 3.6, T.wl[gp.i] + 0.9, T.wr[gp.i] + 0.9); beam.scale.x = gW * 2 + 1.2; // los pilares van detrás de los muros
  for (const sx of [-1, 1]) { const post = new THREE.Mesh(BOX, dark); post.scale.set(0.6, 8, 0.6); post.position.set(sx * gW, 4, 0); gantry.add(post); }
  const adG = new THREE.Mesh(new THREE.PlaneGeometry(T.w + 7, 1.2), new THREE.MeshBasicMaterial({ map: TEX.ads[0] })); adG.position.set(0, 7.5, -0.42); adG.rotation.y = Math.PI; gantry.add(adG);
  GFX.lights = [];
  for (let k = 0; k < 5; k++) {
    const pod = new THREE.Mesh(BOX, dark); pod.scale.set(0.7, 1.6, 0.5); pod.position.set((k - 2) * 1.0, 6.2, -0.5); gantry.add(pod);
    const pair = [];
    for (const yy of [6.6, 6.0]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: '#2a0505' })); l.position.set((k - 2) * 1.0, yy, -0.78); gantry.add(l); pair.push(l); }
    GFX.lights.push(pair);
  }
  // tribunas
  const standMat = new THREE.MeshStandardMaterial({ map: TEX.crowd, roughness: 1 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#e8e8ea', roughness: 0.5, metalness: 0.3 });
  const placeStand = (s, side, len) => {
    const p = sampleAt(T, s), d = (side < 0 ? T.wl[p.i] : T.wr[p.i]) + 10;
    const g = new THREE.Group();
    g.position.set(p.x + p.nx * side * d, p.y, p.z + p.nz * side * d); g.rotation.y = Math.atan2(p.tx, p.tz) + (side > 0 ? Math.PI : 0); W.add(g);
    for (let r = 0; r < 6; r++) { const st = new THREE.Mesh(BOX, standMat); st.scale.set(len, 1.2, 2); st.position.set(0, 0.6 + r * 1.2, -(r * 2) * -1 * 1 + 0); st.position.z = r * 2 * (side > 0 ? 1 : -1) * -1; g.add(st); }
    const back = new THREE.Mesh(BOX, dark); back.scale.set(len, 9, 0.5); back.position.set(0, 4.5, 12.5 * (side > 0 ? 1 : -1) * -1); g.add(back);
    const roof = new THREE.Mesh(BOX, roofMat); roof.scale.set(len + 2, 0.3, 14); roof.position.set(0, 10, 6 * (side > 0 ? 1 : -1) * -1); roof.castShadow = true; g.add(roof);
    for (const xx of [-len / 2, 0, len / 2]) { const post = new THREE.Mesh(BOX, dark); post.scale.set(0.4, 10, 0.4); post.position.set(xx, 5, 12 * (side > 0 ? 1 : -1) * -1); g.add(post); }
  };
  // tribuna principal frente a boxes (lado izquierdo)
  buildStands(W, T, GFX.quality, tod, dark, roofMat);
  buildSpectators(W, T, GFX.quality, tod);
  // edificio de boxes
  const bp = sampleAt(T, 0);
  const pitB = new THREE.Group(); pitB.position.set(bp.x + bp.nx * (T.pitLat + 14), bp.y, bp.z + bp.nz * (T.pitLat + 14)); pitB.rotation.y = Math.atan2(bp.tx, bp.tz); W.add(pitB);
  const span = (T.L - T.pitIn) + T.pitOut;
  // edificio de boxes por tramos que siguen la curva de la recta (nunca invade la pista)
  const pbMat = new THREE.MeshStandardMaterial({ color: '#dfe3e8', roughness: 0.5, metalness: 0.2 }), glMat = new THREE.MeshStandardMaterial({ color: '#2a4a6a', roughness: 0.1, metalness: 0.8 });
  const pbClear = (x, z) => { let bd = 1e18, bi = 0; for (let i = 0; i < N; i += 2) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } const inP = bi * DS > T.pitIn - 30 || bi * DS < T.pitOut + 30; return Math.sqrt(bd) > (inP ? T.pitLat + 5 : Math.max(T.wl[bi], T.wr[bi]) + 2); };
  for (let s = T.pitIn - 50; s < T.L + T.pitOut + 50; s += 20) {
    const q = sampleAt(T, s), off = T.pitLat + 26; // detrás de los garajes
    const ok = [[-10, -9], [-10, 9], [10, -9], [10, 9], [0, 0]].every(([a2, o2]) => pbClear(q.x + q.tx * a2 + q.nx * (off + o2), q.z + q.tz * a2 + q.nz * (off + o2)));
    if (!ok) continue;
    const seg = new THREE.Mesh(BOX, pbMat); seg.scale.set(18, 9, 21); seg.position.set(q.x + q.nx * off, q.y + 4.5, q.z + q.nz * off); seg.rotation.y = Math.atan2(q.tx, q.tz); seg.castShadow = true; W.add(seg);
    const gl = new THREE.Mesh(BOX, glMat); gl.scale.set(18.2, 2.5, 21.05); gl.position.copy(seg.position); gl.position.y = q.y + 7; gl.rotation.y = seg.rotation.y; W.add(gl);
  }
  // garajes y mecánicos por equipo
  buildGarages(W, T, env.teams || TEAMS, tod);
  // vegetación y montañas
  const U = T.def.urban;
  if (U) buildCity(W, T, { tod, quality: GFX.quality });
  buildVegetation(W, T, terrainY, { x0: gx0 + 150, x1: gx1 - 150, z0: gz0 + 150, z1: gz1 - 150 }, U ? (GFX.quality === 'high' || GFX.quality === 'ultra' ? 'urban' : 'urbanlow') : GFX.quality, !!(T.def.desert || (U && U.palms)), tod);
  if (!U) buildMountains(W, T, hor, tod, !!T.def.desert);
  // terraplenes y puente (Suzuka): laderas de pasto a los costados de la ruta elevada y un puente corto donde cruza la otra
  if (T.elev.some(e => e > 0.6)) {
    const P = [], I = [], C = [], UV = [], gc = groundCol.clone(), push = (x, y, z, c, u, v) => { P.push(x, y, z); C.push(c.r, c.g, c.b); UV.push(u || 0, v || 0); return P.length / 3 - 1; };
    if (U) gc.set('#d6cfc1');
    const dirt = new THREE.Color('#6b6a55').convertSRGBToLinear();
    for (const sd of [-1, 1]) {
      let prev = null;
      for (let i = 0; i <= N; i++) {
        const k = i % N, ok = T.elev[k] > 0.4 && !T.open[k], uu = i * DS / 3;
        if (!ok) { prev = null; continue; }
        const edge = (sd > 0 ? T.wr[k] : T.wl[k]) + 0.6, top = T.y[k] - 0.04, out = Math.max(edge + 0.35, (sd > 0 ? T.skR : T.skL)[k] || edge + T.elev[k] * 1.7 + 1.5);
        const xo = T.x[k] + T.nx[k] * sd * out, zo = T.z[k] + T.nz[k] * sd * out;
        const a = push(T.x[k] + T.nx[k] * sd * edge, top, T.z[k] + T.nz[k] * sd * edge, gc, uu, 0);
        const by = terrainY(xo, zo) - 0.4;
        const b = push(xo, by, zo, U ? gc : gc.clone().lerp(dirt, 0.25), uu, Math.max(0.5, (top - by) / 3));
        if (prev) { if (sd > 0) I.push(prev[0], prev[1], a, a, prev[1], b); else I.push(prev[0], a, prev[1], prev[1], a, b); }
        prev = [a, b];
      }
    }
    if (I.length) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setIndex(I); geo.computeVertexNormals();
      // en la ciudad es un muro de contención de piedra; en el campo, una ladera de pasto
      const stone = U ? canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#4f4a43'; g.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) { const x = c * 52 + (r % 2 ? 26 : 0) - 26, y = r * 32; const v = 118 + ((r * 7 + c * 13) % 5) * 14; g.fillStyle = `rgb(${v},${v - 6},${v - 16})`; g.fillRect(x + 2, y + 2, 48, 28); } g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 400; k++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }, true) : null;
      const emb = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: stone })); emb.receiveShadow = true; W.add(emb);
    }
    // puente: losa bajo la ruta en la abertura y estribos de hormigón en cada punta
    const pm = new THREE.MeshStandardMaterial({ color: '#a3a39e', roughness: 0.85 });
    for (let i = 0; i < N; i++) {
      if (!T.open[i]) continue;
      if (i % 2 === 0) { const slab = new THREE.Mesh(BOX, pm); slab.scale.set(T.w + 3, 1.1, DS * 2.1); slab.position.set(T.x[i], T.y[i] - 0.6, T.z[i]); slab.rotation.y = Math.atan2(T.tx[i], T.tz[i]); slab.castShadow = true; W.add(slab); }
      for (const nb of [i - 1, i + 1]) {
        const k = (nb + N) % N; if (T.open[k] || T.elev[k] < 0.4) continue;
        const gy = Math.min(terrainY(T.x[k], T.z[k]), T.y[k] - T.elev[k]), h = T.y[k] - gy + 0.4, wd = Math.max(T.wl[k], T.wr[k]) * 2 + 2;
        const ab = new THREE.Mesh(BOX, pm); ab.scale.set(wd, h, 2.4); ab.position.set(T.x[k], gy + h / 2 - 0.6, T.z[k]); ab.rotation.y = Math.atan2(T.tx[k], T.tz[k]); ab.castShadow = true; W.add(ab);
      }
    }
  }
  for (const br of []) {
    const pm = new THREE.MeshStandardMaterial({ color: '#9a9a96', roughness: 0.8 });
    for (let k = -110; k <= 110; k += 6) {
      const i = ((br.hi + k) % N + N) % N, gy = terrainY(T.x[i], T.z[i]), top = T.y[i] - 0.3;
      if (top - gy < 2.5) continue;
      for (const sd of [-1, 1]) { const pl = new THREE.Mesh(BOX, pm); pl.scale.set(1.2, top - gy + 1, 1.2); pl.position.set(T.x[i] + T.nx[i] * sd * (T.hw[i] - 1), (top + gy) / 2 - 0.5, T.z[i] + T.nz[i] * sd * (T.hw[i] - 1)); W.add(pl); }
      const beam = new THREE.Mesh(BOX, pm); beam.scale.set(T.w + 2, 1.0, 1.4); beam.position.set(T.x[i], top - 0.6, T.z[i]); beam.rotation.y = Math.atan2(T.tx[i], T.tz[i]); W.add(beam);
    }
  }
  // carteles de frenada
  const boardTex = [150, 100, 50].map(n => canvasTex(64, 64, (g, w, hh) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); g.fillStyle = '#111'; g.font = 'bold 30px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 32, 34); }));
  for (const bbd of T.brakeBoards) {
    [150, 100, 50].forEach((dist, k) => {
      const s = bbd.i * DS + 70 - dist; const p = sampleAt(T, s);
      const side = bbd.right ? 1 : -1, d = (side > 0 ? T.wr[p.i] : T.wl[p.i]) - 0.15; // sobre el muro (antes 1,2 m adelante y se atravesaban)
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: boardTex[k], side: THREE.DoubleSide }));
      b.position.set(p.x + p.nx * side * d, p.y + 2.1, p.z + p.nz * side * d); b.rotation.y = Math.atan2(p.tx, p.tz); W.add(b);
    });
  }
  // torres de iluminación (noche)
  GFX.night = tod === 'night';
  if (tod === 'night') {
    const lampG = new THREE.SphereGeometry(1.4, 8, 6), lampM = new THREE.MeshBasicMaterial({ color: '#fff8e0' }); nightLampM = lampM;
    const poleM = new THREE.MeshStandardMaterial({ color: '#444' });
    const lamps = new THREE.Group(); W.add(lamps);
    for (let i = 0; i < N; i += 45) {
      const side = (i / 45) % 2 ? 1 : -1; const d = (side > 0 ? T.wr[i] : T.wl[i]) + 6;
      const x = T.x[i] + T.nx[i] * side * d, z = T.z[i] + T.nz[i] * side * d;
      const pole = new THREE.Mesh(BOX, poleM); pole.scale.set(0.5, 22, 0.5); pole.position.set(x, T.y[i] + 11, z); lamps.add(pole);
      const l = new THREE.Mesh(lampG, lampM); l.position.set(x - T.nx[i] * side * 2, T.y[i] + 22, z - T.nz[i] * side * 2); lamps.add(l);
    }
    roadMat.color.set(wet > 0.3 ? '#a0a0a6' : '#ffffff');
    // luz cálida general desde arriba simulando reflectores
    const fl = new THREE.HemisphereLight('#fff2d0', '#222', 0.55); W.add(fl); nightFl = fl;
  }
  // vida
  buildMarshals(W, T); buildSkyLife(W, T, tod, env.rain || 0);
  // efectos
  GFX.fx = buildFX(W);
  buildSkids(W);
  if (qv('env')) buildEnvMap(sky); else GFX.scene.environment = null;
  if (!GFX.scene.environment) hemi.intensity += tod === 'night' ? 0.2 : 0.35;
  // valores "despejados" para que el clima los vaya cambiando en vivo
  GFX.wxBase = { tod, top0: skyCols[0], hor0: skyCols[1], cloud0: tod === 'night' ? 0.25 : (T.def.sky === 'cloudy' ? 0.5 : T.def.sky === 'desert' ? 0.12 : 0.32),
    sun0: tod === 'night' ? 0.55 : 1.25, hemi0: hemi.intensity - (tod === 'night' ? 0 : env.rain > 0.2 ? 0.15 : 0),
    cloudCol0: tod === 'sunset' ? '#ffc9a0' : tod === 'night' ? '#20283a' : '#ffffff', sunCol0: tod === 'sunset' ? '#ff9a4a' : tod === 'night' ? '#8899cc' : '#fff2cc', last: null };
  // v1.4: carrera que empieza al atardecer y termina de noche (el mundo se arma de noche y se "aclara" al principio)
  GFX.dusk = null;
  if (env.dusk && tod === 'night') {
    const mats = [];
    W.traverse(o => { const m = o.material; for (const mm of Array.isArray(m) ? m : [m]) if (mm && mm.emissive && (mm.emissive.r + mm.emissive.g + mm.emissive.b) > 0.01 && !mats.some(x => x[0] === mm)) mats.push([mm, mm.emissiveIntensity]); });
    GFX.dusk = { k: -1, mats, hemi, hemiNight: hemi.intensity, hemiDusk: 0.3 + (GFX.scene.environment ? 0 : 0.35), amb: nightAmb, fl: nightFl, lampM: nightLampM, lit: false };
    updateDusk(0);
  }
  // cámaras de TV
  GFX.tvCams = [];
  for (let i = 0; i < N; i += 150) {
    const side = (i / 150) % 2 ? 1 : -1, d = (side > 0 ? T.wr[i] : T.wl[i]) + 8;
    GFX.tvCams.push({ s: i * DS, x: T.x[i] + T.nx[i] * side * d, y: T.y[i] + 6 + (i % 300 ? 3 : 0), z: T.z[i] + T.nz[i] * side * d });
  }
  buildPuddles(W, T); buildWindsocks(W, T);
  if (typeof buildAmbient === 'function') buildAmbient(W, T, env);
  try { GFX.obstacles = collectObstacles(W, T); } catch (e) { GFX.obstacles = []; console.warn('obstáculos', e); }
  try { mergeStatic(W); } catch (e) { console.warn('mergeStatic', e); }
  return W;
}
function terrainHeightApprox(geo, x, z, x0, z0, x1, z1, res) {
  const fx = (x - x0) / (x1 - x0) * res, fz = (z - z0) / (z1 - z0) * res;
  const ix = clamp(Math.round(fx), 0, res), iz = clamp(Math.round(fz), 0, res);
  return geo.attributes.position.getY(iz * (res + 1) + ix);
}

function buildRacingLineMesh(T, W) {
  const N = T.N, pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3), idx = [];
  for (let i = 0; i < N; i++) {
    const cx = T.rx[i], cz = T.rz[i], y = T.y[i] + 0.02;
    pos.set([cx - T.nx[i] * 0.35, y, cz - T.nz[i] * 0.35, cx + T.nx[i] * 0.35, y, cz + T.nz[i] * 0.35], i * 6);
    const j = (i + 1) % N; idx.push(i * 2, i * 2 + 1, j * 2, j * 2, i * 2 + 1, j * 2 + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false }));
  m.renderOrder = 2; W.add(m); return m;
}
// línea seca: cuando para la lluvia, la trazada se seca primero (franja más oscura y mate)
function buildDryLineMesh(T, W) {
  const N = T.N, pos = new Float32Array(N * 2 * 3), idx = [];
  for (let i = 0; i < N; i++) {
    const x = T.x[i] + T.nx[i] * T.rl[i], z = T.z[i] + T.nz[i] * T.rl[i], y = T.y[i] + 0.012;
    pos.set([x - T.nx[i] * 1.15, y, z - T.nz[i] * 1.15, x + T.nx[i] * 1.15, y, z + T.nz[i] * 1.15], i * 6);
    const j = (i + 1) % N; idx.push(i * 2, i * 2 + 1, j * 2, j * 2, i * 2 + 1, j * 2 + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#2b2b2e', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  m.renderOrder = 1; m.visible = false; W.add(m); return m;
}
function updateDryLine(race) {
  const m = GFX.dryLine; if (!m) return;
  const a = race && race.drying ? Math.min(1, race.wetness * 3) * 0.5 : 0;
  m.visible = a > 0.02; m.material.opacity = a;
}
function updateRacingLine(T, car, mode) {
  const m = GFX.rlMesh; if (!m) return;
  m.visible = mode !== 'off';
  if (!m.visible) return;
  const col = m.geometry.attributes.color, a = col.array, N = T.N;
  const v = car.speed, mu = Math.sqrt(Math.max(0.3, car.tyreGrip() / 1.73));
  a.fill(0);
  for (let k = -10; k < 160; k++) {
    const i = (car.idx + k + N) % N;
    const vt = T.vp[i] * mu;
    // ¿llegás frenando a tiempo?
    const d = Math.max(0, k * DS);
    const reach = Math.sqrt(Math.max(0, v * v - 2 * 30 * d));
    let r, g, b = 0;
    if (reach > vt * 1.04) { r = 1; g = 0.1; } else if (reach > vt * 0.93) { r = 1; g = 0.8; } else { r = 0.1; g = 0.95; b = 0.3; }
    if (mode === 'corners' && T.vp[i] > 80) { r = g = b = 0; }
    const fade = k < 0 ? 0 : Math.min(1, (160 - k) / 40);
    for (let q = 0; q < 2; q++) { a[(i * 2 + q) * 3] = r * fade; a[(i * 2 + q) * 3 + 1] = g * fade; a[(i * 2 + q) * 3 + 2] = b * fade; }
  }
  col.needsUpdate = true;
}

/* ---------- partículas: shader propio (crecen, rotan, se desvanecen, con niebla) ---------- */
const PFX_VS = `
attribute float aAge; attribute float aSeed; attribute float aSize;
uniform float uScale; uniform float uGrow; uniform float uFadeIn; uniform float uFadeOut;
varying float vA; varying float vSeed; varying float vAge;
#include <fog_pars_vertex>
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float a = clamp(aAge, 0.0, 1.0);
  vAge = a; vSeed = aSeed;
  vA = smoothstep(0.0, uFadeIn, a) * (1.0 - smoothstep(uFadeOut, 1.0, a)) * step(0.0, aAge) * step(aAge, 1.0);
  vA *= smoothstep(0.6, 3.5, -mvPosition.z); // no tapar la cámara con humo pegado al lente
  gl_PointSize = clamp(aSize * max(0.05, 1.0 + uGrow * a) * uScale / max(0.3, -mvPosition.z), 0.0, 900.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const PFX_FS = `
uniform vec3 uColor; uniform vec3 uColor2; uniform float uOpacity; uniform float uHot;
varying float vA; varying float vSeed; varying float vAge;
#include <fog_pars_fragment>
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float an = vSeed * 6.283 + vAge * (vSeed - 0.5) * 4.0;
  p = mat2(cos(an), -sin(an), sin(an), cos(an)) * p;
  float r = length(p) * 2.0;
  float a;
  if (uHot > 0.5) a = pow(max(0.0, 1.0 - r), 2.0);
  else {
    float lump = 0.72 + 0.28 * sin(p.x * 10.0 + vSeed * 31.0) * sin(p.y * 12.0 - vSeed * 17.0) + 0.12 * sin((p.x + p.y) * 23.0 + vSeed * 7.0);
    a = (1.0 - smoothstep(0.25, 1.0, r)) * lump;
  }
  vec3 col = mix(uColor, uColor2, vAge) * (uHot > 0.5 ? 1.0 : 0.9 + 0.2 * (0.5 - p.y));
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * vA * uOpacity);
  if (gl_FragColor.a < 0.004) discard;
  #include <encodings_fragment>
  #include <fog_fragment>
}`;
function buildFX(W) {
  const lin = c => new THREE.Color(c).convertSRGBToLinear();
  const mk = (n, o) => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3).fill(-9999), age = new Float32Array(n).fill(2), seed = new Float32Array(n), size = new Float32Array(n);
    for (let k = 0; k < n; k++) seed[k] = Math.random();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aAge', new THREE.BufferAttribute(age, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uScale: { value: 400 }, uGrow: { value: o.grow || 0 }, uFadeIn: { value: o.fadeIn == null ? 0.08 : o.fadeIn }, uFadeOut: { value: o.fadeOut == null ? 0.45 : o.fadeOut },
      uColor: { value: lin(o.c1) }, uColor2: { value: lin(o.c2 || o.c1) }, uOpacity: { value: o.op == null ? 1 : o.op }, uHot: { value: o.hot ? 1 : 0 },
    }]);
    const m = new THREE.ShaderMaterial({ uniforms, vertexShader: PFX_VS, fragmentShader: PFX_FS, transparent: true, depthWrite: false, fog: true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = o.order || 5; W.add(pts);
    return { pts, n, p, v: new Float32Array(n * 3), life: new Float32Array(n), max: new Float32Array(n).fill(1), age, size, base: o.size, grav: o.grav || 0, drag: o.drag || 0, head: 0, alive: 0 };
  };
  const fx = {
    sparks: mk(500, { size: 0.16, grow: -0.7, c1: '#fff4b0', c2: '#ff4a10', hot: true, add: true, grav: -9.5, fadeIn: 0.0, fadeOut: 0.6 }),
    smoke: mk(420, { size: 1.5, grow: 3.2, c1: '#e9e9ea', c2: '#c9cbd0', op: 0.42, grav: 0.7, drag: 1.6, fadeIn: 0.12, fadeOut: 0.35 }),
    dust: mk(320, { size: 1.4, grow: 2.6, c1: '#a08560', c2: '#c8b48d', op: 0.5, grav: 0.25, drag: 2.2, fadeIn: 0.06, fadeOut: 0.4 }),
    engSmoke: mk(220, { size: 0.8, grow: 4.5, c1: '#2a2a2c', c2: '#8a8a8e', op: 0.55, grav: 1.4, drag: 1.2, fadeIn: 0.05, fadeOut: 0.4 }),
    spray: mk(900, { size: 2.0, grow: 2.4, c1: '#e3e9f0', c2: '#cfd8e2', op: 0.2, grav: 0.2, drag: 2.6, fadeIn: 0.1, fadeOut: 0.3 }),
    splash: mk(500, { size: 0.16, grow: 1.6, c1: '#e8f0f8', op: 0.55, grav: -6, fadeIn: 0.0, fadeOut: 0.3 }),
    debris: mk(160, { size: 0.22, grow: 0, c1: '#1c1c1e', op: 1, grav: -9.8, fadeIn: 0.0, fadeOut: 0.85 }),
    fire: mk(260, { size: 0.7, grow: 1.4, c1: '#ffe27a', c2: '#ff3a0a', hot: true, add: true, grav: 3.5, drag: 1.5, fadeIn: 0.0, fadeOut: 0.3 }),
  };
  // lluvia: segmentos con velocidad y largo variables + viento
  const RN = 3200, rg = new THREE.BufferGeometry(), rp = new Float32Array(RN * 6), rc = new Float32Array(RN * 6);
  for (let k = 0; k < RN; k++) { const b = 0.55 + Math.random() * 0.45; rc[k * 6] = rc[k * 6 + 1] = rc[k * 6 + 2] = b * 0.35; rc[k * 6 + 3] = rc[k * 6 + 4] = rc[k * 6 + 5] = b; }
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('color', new THREE.BufferAttribute(rc, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#b9c6d4', vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false }));
  rain.frustumCulled = false; W.add(rain);
  const sp = new Float32Array(RN); for (let k = 0; k < RN; k++) sp[k] = 20 + Math.random() * 14;
  fx.rain = { mesh: rain, p: rp, n: RN, init: false, sp, wind: [(Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5] };
  return fx;
}
function emit(sys, x, y, z, vx, vy, vz, life, sizeMul) {
  if (!sys) return;
  const k = sys.head; sys.head = (sys.head + 1) % sys.n;
  sys.p[k * 3] = x; sys.p[k * 3 + 1] = y; sys.p[k * 3 + 2] = z;
  sys.v[k * 3] = vx; sys.v[k * 3 + 1] = vy; sys.v[k * 3 + 2] = vz; sys.life[k] = life; sys.max[k] = life; sys.age[k] = 0;
  sys.size[k] = sys.base * (sizeMul || 1) * (0.75 + Math.random() * 0.5);
}
function stepFX(dt, cam, rainAmt, groundY) {
  const fx = GFX.fx; if (!fx) return;
  const R = GFX.renderer, sc = R ? R.getDrawingBufferSize(new THREE.Vector2()).y * 0.5 / Math.tan((cam.fov || 60) * Math.PI / 360) : 400;
  for (const key of ['sparks', 'smoke', 'dust', 'engSmoke', 'spray', 'splash', 'debris', 'fire']) {
    const s = fx[key]; if (!s) continue; s.pts.material.uniforms.uScale.value = sc;
    const drag = s.drag ? Math.max(0, 1 - dt * s.drag) : 1;
    let any = false;
    for (let k = 0; k < s.n; k++) {
      if (s.life[k] <= 0) continue;
      s.life[k] -= dt;
      if (s.life[k] <= 0) { s.p[k * 3 + 1] = -9999; s.age[k] = 2; continue; }
      any = true;
      s.age[k] = 1 - s.life[k] / s.max[k];
      s.v[k * 3 + 1] += s.grav * dt;
      s.v[k * 3] *= drag; s.v[k * 3 + 2] *= drag; if (s.grav > 0) s.v[k * 3 + 1] *= drag;
      s.p[k * 3] += s.v[k * 3] * dt; s.p[k * 3 + 1] += s.v[k * 3 + 1] * dt; s.p[k * 3 + 2] += s.v[k * 3 + 2] * dt;
      // chispas y restos rebotan en el piso
      if ((key === 'sparks' || key === 'debris') && groundY != null && s.p[k * 3 + 1] < groundY + 0.03 && s.v[k * 3 + 1] < 0) { s.p[k * 3 + 1] = groundY + 0.03; s.v[k * 3 + 1] *= -0.35; s.v[k * 3] *= 0.7; s.v[k * 3 + 2] *= 0.7; }
    }
    if (any || s.alive) { s.pts.geometry.attributes.position.needsUpdate = true; s.pts.geometry.attributes.aAge.needsUpdate = true; s.pts.geometry.attributes.aSize.needsUpdate = true; }
    s.alive = any;
  }
  // lluvia alrededor de la cámara, con viento y salpicaduras en el piso
  const r = fx.rain; r.mesh.visible = rainAmt > 0.02;
  if (r.mesh.visible) {
    const n = Math.floor(r.n * Math.min(1, rainAmt * 1.2) * (GFX.fxMul || 1) / 1.4), p = r.p, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, wx = r.wind[0] * (0.5 + rainAmt), wz = r.wind[1] * (0.5 + rainAmt);
    const floor = groundY != null ? groundY : cy - 10;
    for (let k = 0; k < r.n; k++) {
      const o = k * 6;
      if (k >= n) { p[o + 1] = p[o + 4] = -9999; continue; }
      if (!r.init || p[o + 1] < Math.max(floor, cy - 12) || Math.abs(p[o] - cx) > 40 || Math.abs(p[o + 2] - cz) > 40 || p[o + 1] < -9000) {
        p[o] = cx + (Math.random() - 0.5) * 80; p[o + 2] = cz + (Math.random() - 0.5) * 80; p[o + 1] = cy + Math.random() * 30 - 4;
      }
      const v = r.sp[k] * dt;
      p[o] += wx * dt; p[o + 2] += wz * dt; p[o + 1] -= v;
      const L = r.sp[k] * 0.034; p[o + 3] = p[o] - wx * 0.034; p[o + 4] = p[o + 1] + L; p[o + 5] = p[o + 2] - wz * 0.034;
    }
    r.init = true; r.mesh.geometry.attributes.position.needsUpdate = true;
    if (dt > 0 && groundY != null && fx.splash) {
      const ns = rainAmt * dt * 320 * (GFX.fxMul || 1);
      for (let q = 0; q < ns; q++) { if (Math.random() > ns - q) break; const a = Math.random() * 6.283, d = 3 + Math.random() * 24; emit(fx.splash, cx + Math.cos(a) * d, floor + 0.04, cz + Math.sin(a) * d, (Math.random() - 0.5) * 0.8, 1.2 + Math.random() * 1.2, (Math.random() - 0.5) * 0.8, 0.18 + Math.random() * 0.12); }
    }
  }
}

/* ---------- Safety Car (físico) y su "sombra" del VSC ---------- */
function makeSafetyCar(ghost) {
  const g = new THREE.Group(), parts = [];
  const gm = ghost ? new THREE.MeshBasicMaterial({ color: '#9aa4ae', transparent: true, opacity: 0.3, depthWrite: false }) : null;
  const std = (c, o) => { if (ghost) return gm; const m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.3, metalness: 0.55 }, o || {})); m.color.convertSRGBToLinear(); return m; };
  const sideTex = canvasTex(512, 96, (cx, w, h) => { cx.fillStyle = '#c3c8ce'; cx.fillRect(0, 0, w, h); cx.fillStyle = '#e10600'; cx.fillRect(0, h * 0.66, w, h * 0.12); cx.fillStyle = '#111'; cx.font = 'bold 46px Arial Black, Arial'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('SAFETY CAR', w / 2, h * 0.38); });
  const silver = std('#c3c8ce'), sideM = ghost ? gm : new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.3, metalness: 0.5 }), glass = std('#101418', { roughness: 0.1, metalness: 0.9 }), dark = std('#18191c', { metalness: 0.2, roughness: 0.8 }), red = std('#e10600');
  const box = (m, sx, sy, sz, x, y, z, rx) => { const o = new THREE.Mesh(BOX, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); if (rx) o.rotation.x = rx; o.castShadow = !ghost; g.add(o); return o; };
  box([sideM, sideM, silver, silver, silver, silver].map(x => x), 1.95, 0.6, 4.6, 0, 0.55, 0).material = ghost ? gm : [sideM, sideM, silver, silver, silver, silver];
  box(silver, 1.86, 0.22, 1.5, 0, 0.9, 1.45, 0.12);            // capot
  box(glass, 1.62, 0.5, 2.0, 0, 1.08, -0.35);                   // habitáculo
  box(silver, 1.5, 0.07, 1.35, 0, 1.36, -0.4);                  // techo
  box(red, 1.98, 0.08, 4.62, 0, 0.36, 0);                       // franja baja
  box(dark, 1.75, 0.06, 0.32, 0, 1.02, -2.25);                  // alerón
  for (const sx of [-0.7, 0.7]) box(dark, 0.06, 0.2, 0.08, sx, 0.92, -2.25);
  box(dark, 1.32, 0.12, 0.3, 0, 1.45, -0.35);                   // barra de luces
  const lampMat = k => ghost ? new THREE.MeshBasicMaterial({ color: '#ffb020', transparent: true, opacity: 0.45, depthWrite: false }) : new THREE.MeshBasicMaterial({ color: k ? '#ffb020' : '#ffb020' });
  const lamps = [lampMat(0), lampMat(1)];
  const L1 = box(lamps[0], 0.48, 0.11, 0.24, -0.38, 1.53, -0.35), L2 = box(lamps[1], 0.48, 0.11, 0.24, 0.38, 1.53, -0.35);
  const gl = ghost ? gm : new THREE.MeshBasicMaterial({ color: '#16ff5a' }); box(gl, 0.18, 0.1, 0.2, 0, 1.53, -0.35);
  const hl = ghost ? gm : new THREE.MeshBasicMaterial({ color: '#fff7e0' }); for (const sx of [-0.68, 0.68]) box(hl, 0.42, 0.1, 0.05, sx, 0.72, 2.31);
  const tl = ghost ? gm : new THREE.MeshBasicMaterial({ color: '#ff2020' }); for (const sx of [-0.72, 0.72]) box(tl, 0.38, 0.08, 0.05, sx, 0.78, -2.31);
  const wheels = [], wg = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 18); wg.rotateZ(Math.PI / 2);
  for (const [x, z] of [[0.9, 1.45], [-0.9, 1.45], [0.9, -1.45], [-0.9, -1.45]]) { const w = new THREE.Mesh(wg, ghost ? gm : dark); w.position.set(x, 0.34, z); g.add(w); wheels.push(w); }
  if (!ghost) { const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5.2), new THREE.MeshBasicMaterial({ map: TEX.blob, transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03; g.add(blob); }
  g.userData = { wheels, L1, L2, lamps, ghost };
  return g;
}
function updateSafetyCars(race, dt) {
  const W = GFX.world; if (!W) return;
  if (!GFX.scMesh || GFX.scMesh.parent !== W) { GFX.scMesh = makeSafetyCar(false); W.add(GFX.scMesh); GFX.ghMesh = makeSafetyCar(true); W.add(GFX.ghMesh); }
  const t = performance.now() / 1000, blink = (t * 2.2) % 1 < 0.5;
  const sc = race && race.sc, m = GFX.scMesh; m.visible = !!sc;
  if (sc) {
    m.position.set(sc.x, sc.y || 0, sc.z); m.rotation.order = 'YXZ'; m.rotation.y = sc.h; { const pt = roadPitch(race.T, sc); if (pt) { m.position.y = pt.y; m.rotation.x = pt.pitch; } }
    const u = m.userData; for (const w of u.wheels) w.rotation.x = sc.wheelRot || 0;
    // luces naranjas alternadas; al entrar a boxes se apagan
    u.L1.visible = !sc.leaving && blink; u.L2.visible = !sc.leaving && !blink;
  }
  const gh = race && race.ghostSC, G = GFX.ghMesh; G.visible = !!(gh && race.vsc && !race.vsc.red);
  if (G.visible) {
    const T = race.T, q = sampleAt(T, gh.s), lat = q.rl * 0.6;
    G.position.set(q.x + q.nx * lat, q.y, q.z + q.nz * lat); G.rotation.y = Math.atan2(q.tx, q.tz);
    const u = G.userData; for (const w of u.wheels) w.rotation.x += (gh.speed || 0) * dt / 0.34;
    u.L1.visible = blink; u.L2.visible = !blink;
    // "sombra": titila un poco para que se note que no es real
    for (const mm of [u.wheels[0].material]) mm.opacity = 0.24 + Math.sin(t * 5) * 0.05;
  }
}

// altura y cabeceo del auto apoyado en sus dos ejes (en subidas y bajadas no se mete en el piso)
function roadPitch(T, c) {
  if (!T || !fin(c.s) || c.pit) return null;
  const dir = Math.cos(c.h - Math.atan2(T.tx[c.idx], T.tz[c.idx])) >= 0 ? 1 : -1;
  const yF = sampleAt(T, c.s + dir * 1.75).y, yR = sampleAt(T, c.s - dir * 1.65).y, yC = c.y || 0;
  const y = Math.max(yC, (yF * 1.65 + yR * 1.75) / 3.4);
  return { y, pitch: -Math.atan2(yF - yR, 3.4) };
}

/* ---------- v1.5: resolución dinámica: si el celular no llega, baja la resolución de a poco y la vuelve a subir cuando sobra ---------- */
const DYN = { ema: 1 / 60, t: 0, good: 0 };
function dynResTick(rawDt, active) {
  const r = GFX.renderer; if (!r || !GFX.basePR) return;
  if (!active || rawDt > 0.25 || (typeof SET !== 'undefined' && SET.dynRes === false)) { DYN.t = 0; DYN.good = 0; if (typeof SET !== 'undefined' && SET.dynRes === false && GFX.dynScale !== 1) { GFX.dynScale = 1; r.setPixelRatio(GFX.basePR); onResize(); } return; }
  DYN.ema += (rawDt - DYN.ema) * 0.05; DYN.t += rawDt;
  if (DYN.t < 2) return;
  if (DYN.ema > 1 / 45 && GFX.dynScale > 0.55) { GFX.dynScale = Math.max(0.55, GFX.dynScale * 0.85); DYN.t = 0; DYN.good = 0; r.setPixelRatio(GFX.basePR * GFX.dynScale); onResize(); }
  else if (DYN.ema < 1 / 55 && GFX.dynScale < 1) { DYN.good += rawDt; if (DYN.good > 5) { GFX.dynScale = Math.min(1, GFX.dynScale * 1.1); DYN.t = 0; DYN.good = 0; r.setPixelRatio(GFX.basePR * GFX.dynScale); onResize(); } }
  else DYN.good = 0;
}
/* ---------- v1.5: precarga: compilar los efectos y subir las texturas antes de largar (evita los tirones de la primera vuelta) ---------- */
function gfxWarmup() {
  const r = GFX.renderer; if (!r || !GFX.scene) return;
  try {
    r.compile(GFX.scene, GFX.camera);
    const seen = new Set();
    GFX.scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'envMap']) { const t = m[k]; if (t && t.isTexture && !t.isCubeTexture && !seen.has(t) && t.image) { seen.add(t); try { r.initTexture(t); } catch (e) { } } } });
    r.render(GFX.scene, GFX.camera);
  } catch (e) { }
}
/* ---------- v1.5: auto de una sola pieza para ver de lejos ---------- */
function carFarMesh(g, body, wheels, team, driver, skip) {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), parts = [], cols = [];
  const lv = driver && driver.livery && driver.livery.on ? driver.livery : null, c1 = new THREE.Color(lv ? lv.c1 : team.c1).convertSRGBToLinear();
  const wheelHi = new Set(); for (const W of wheels) { W.w.traverse(o => wheelHi.add(o)); wheelHi.add(W.disc); }
  body.traverse(o => {
    if (!o.isMesh || skip.includes(o) || wheelHi.has(o) || !o.geometry.attributes.normal) return;
    for (let q = o; q && q !== body; q = q.parent) if (!q.visible && !lowWheel(q)) return;
    const m = o.material; parts.push({ geo: o.geometry, m: new THREE.Matrix4().copy(inv).multiply(o.matrixWorld) });
    // las cubiertas también tienen textura (franja del compuesto): van negras, no del color del equipo
    cols.push(lowWheel(o) ? TYRE_FAR : m.map ? c1 : (m.color ? m.color.clone() : new THREE.Color('#222')));
  });
  function lowWheel(q) { return q.isMesh && (q.geometry === CAR_GEO.wheelFLo || q.geometry === CAR_GEO.wheelRLo); }
  const geo = mergeGeos(parts), n = geo.attributes.position.count, col = new Float32Array(n * 3);
  let o = 0; parts.forEach((p, k) => { const cnt = (p.geo.index ? p.geo.index.count : p.geo.attributes.position.count), c = cols[k]; for (let i = 0; i < cnt; i++, o++) { col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b; } });
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, CAR_FAR_MAT || (CAR_FAR_MAT = new THREE.MeshLambertMaterial({ vertexColors: true })));
  mesh.visible = false; mesh.userData.far = true; return mesh;
}
let CAR_FAR_MAT = null; const TYRE_FAR = new THREE.Color('#1b1c1f').convertSRGBToLinear();
/* ---------- v1.5: nivel de detalle de los autos según la distancia a la cámara ---------- */
function carLOD(m, u) {
  const L = u.lod; if (!L || !GFX.camera) return;
  const cp = GFX.camera.position, dx = m.position.x - cp.x, dz = m.position.z - cp.z, d2 = dx * dx + dz * dz;
  const nearD = GFX.mobile ? 30 : 45, farD = GFX.mobile ? 38 : 58; // en una pantalla chica el detalle se pierde antes
  const far = L.far ? d2 > nearD * nearD : d2 > farD * farD;
  if (far !== L.far) {
    L.far = far; for (const o of L.hi) o.visible = !far; for (const o of L.lo) o.visible = far; for (const o of L.sh) o.castShadow = !far;
    // de lejos, si el auto está entero, se dibuja la pieza única
    if (L.one) { const useOne = far && !L.broken; L.one.visible = useOne; L.body.visible = !useOne; }
  }
  if (L.one && far) { const broken = !!(u.fwL.visible === false || u.fwR.visible === false || u.wheels.some(W => !W.holder.visible)); if (broken !== !!L.broken) { L.broken = broken; L.one.visible = !broken; L.body.visible = broken; } }
  if (far) { u.helmet.visible = false; u.visor.visible = false; }
}
/* ---------- v1.6: obstáculos sólidos: todo lo que se ve y está al alcance del auto tiene choque ---------- */
// devuelve cajas orientadas (planta) con su altura; la simulación decide cuáles quedan dentro de la zona alcanzable
function collectObstacles(W, T) {
  W.updateMatrixWorld(true);
  const out = [], m4 = new THREE.Matrix4(), corners = [...Array(8)].map(() => new THREE.Vector3());
  const soft = new Set(['arbusto', 'público', 'comisario', 'fotógrafo']);
  let lbl = '';
  const v3 = new THREE.Vector3(), pts = [];
  // solo cuenta la parte baja del objeto (de la base hasta 1,7 m): los brazos de los faroles o los techos no frenan autos
  const add = (geo, mat) => {
    const P = geo.attributes.position, n = P.count; if (!n) return;
    pts.length = 0; let ymin = 1e9;
    for (let k = 0; k < n; k++) { v3.fromBufferAttribute(P, k).applyMatrix4(mat); pts.push(v3.x, v3.y, v3.z); if (v3.y < ymin) ymin = v3.y; }
    let ux = mat.elements[0], uz = mat.elements[2]; let L = Math.hypot(ux, uz);
    if (L < 1e-4) { ux = mat.elements[8]; uz = mat.elements[10]; L = Math.hypot(ux, uz) || 1; }
    ux /= L; uz /= L;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9, y1 = -1e9, ytop = -1e9;
    for (let k = 0; k < pts.length; k += 3) {
      const x = pts[k], y = pts[k + 1], z = pts[k + 2]; ytop = Math.max(ytop, y);
      if (y > ymin + 1.7) continue;
      const u = x * ux + z * uz, v = -x * uz + z * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); y1 = Math.max(y1, y);
    }
    if (u0 > u1) return;
    const hu = (u1 - u0) / 2, hv = (v1 - v0) / 2, y0 = ymin; y1 = Math.min(ytop, ymin + 1.7);
    if (ytop - ymin < 0.35 || hu > 130 || hv > 130 || (hu < 0.04 && hv < 0.04)) return;
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    out.push({ cx: cu * ux - cv * uz, cz: cu * uz + cv * ux, ux, uz, hu: Math.max(hu, 0.08), hv: Math.max(hv, 0.08), y0, y1, lbl });
  };
  W.traverse(o => {
    if (!(o.isMesh) || o.userData.noObs) return;
    for (let q = o; q && q !== W; q = q.parent) { if (!q.visible || q.userData.noObs || q.userData.dyn || soft.has(q.userData.audit)) return; }
    const g = o.geometry; if (!g || !g.attributes.position) return;
    const mt = o.material; if (!mt || mt.type === 'ShaderMaterial' || mt.type === 'PointsMaterial' || (mt.transparent && mt.opacity < 0.5)) return;
    if (g.attributes.position.count > 4000) return; // mallas enormes (terreno, ciudad): ya tienen su propio límite
    lbl = (o.userData.audit || o.parent && o.parent.userData.audit || '') + ' ' + g.type + ' ' + mt.type + ' ' + (mt.color ? mt.color.getHexString() : '') + (o.isInstancedMesh ? ' inst' : '');
    if (o.isInstancedMesh) { for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m4); m4.premultiply(o.matrixWorld); add(g, m4); } }
    else add(g, o.matrixWorld);
  });
  return out;
}
/* ---------- v1.5: unir los objetos fijos que comparten material (cientos de llamadas de dibujo → unas pocas) ---------- */
function mergeStatic(W) {
  if (window.NO_MERGE) return; // solo para las pruebas
  const prot = new Set(), protMat = new Set(), skip = new Set([W, GFX.scene, GFX.world]);
  const addObj = o => { if (!o || skip.has(o)) return; o.traverse(x => prot.add(x)); };
  const scan = (v, d) => {
    if (!v || d > 4 || typeof v !== 'object') return;
    if (v.isObject3D) return addObj(v);
    if (v.isMaterial) { protMat.add(v); return; }
    if (v.isTexture || v.isBufferGeometry || ArrayBuffer.isView(v) || v instanceof THREE.Color || v instanceof THREE.Vector3) return;
    if ((typeof Node !== 'undefined' && v instanceof Node) || v === window || (typeof CanvasRenderingContext2D !== 'undefined' && v instanceof CanvasRenderingContext2D) || (typeof AudioNode !== 'undefined' && v instanceof AudioNode)) return; // elementos de la página: no tienen objetos 3D
    if (Array.isArray(v)) { for (const x of v) scan(x, d + 1); return; }
    if (v instanceof Map || v instanceof Set) { v.forEach(x => scan(x, d + 1)); return; }
    for (const k in v) scan(v[k], d + 1);
  };
  const G = { AMB: typeof AMB !== 'undefined' ? AMB : null, LIFE: typeof LIFE !== 'undefined' ? LIFE : null, GAR: typeof GAR !== 'undefined' ? GAR : null, MFLAG: typeof MFLAG !== 'undefined' ? MFLAG : null, LENS: typeof LENS !== 'undefined' ? LENS : null, SKID, MIRROR };
  for (const k in G) try { scan(G[k], 0); } catch (e) { }
  for (const k in GFX) if (!['scene', 'world', 'camera', 'renderer', 'cars'].includes(k)) try { scan(GFX[k], 0); } catch (e) { }
  W.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(W.matrixWorld).invert(), groups = new Map(), tmp = new THREE.Matrix4();
  W.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || prot.has(o) || !o.visible || !o.frustumCulled || o.renderOrder) return;
    for (let q = o; q && q !== W; q = q.parent) if (q.userData.dyn || !q.visible) return;
    const mat = o.material, g = o.geometry;
    if (!mat || Array.isArray(mat) || mat.transparent || !g || !g.attributes.position || !g.attributes.normal || g.attributes.color || g.morphAttributes.position) return;
    if (protMat.has(mat) || mat.userData.dyn || mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return;
    const p = o.getWorldPosition(new THREE.Vector3());
    const key = matSig(mat) + '|' + o.castShadow + '|' + o.receiveShadow + '|' + Math.floor(p.x / 350) + ',' + Math.floor(p.z / 350);
    let L = groups.get(key); if (!L) groups.set(key, L = []); L.push(o);
  });
  let merged = 0, made = 0;
  for (const list of groups.values()) {
    if (list.length < 3) continue;
    const parts = list.map(o => ({ geo: o.geometry, m: tmp.copy(inv).multiply(o.matrixWorld).clone() }));
    const geo = mergeGeos(parts); geo.computeBoundingSphere();
    const a = list[0], mm = new THREE.Mesh(geo, a.material); mm.castShadow = a.castShadow; mm.receiveShadow = a.receiveShadow; mm.matrixAutoUpdate = false; mm.updateMatrix();
    for (const o of list) o.parent && o.parent.remove(o);
    W.add(mm); merged += list.length; made++;
  }
  GFX.mergeInfo = { merged, made };
}
// "firma" de un material: dos materiales con la misma firma se ven igual y se pueden dibujar juntos
function matSig(m) {
  const c = x => x && x.isColor ? x.getHexString() : '', t = x => x ? x.uuid : '';
  return [m.type, c(m.color), c(m.emissive), m.emissiveIntensity, t(m.map), t(m.emissiveMap), t(m.alphaMap), t(m.normalMap), m.roughness, m.metalness, m.side, m.vertexColors, m.flatShading, m.alphaTest, m.fog, m.depthWrite, m.depthTest, m.toneMapped, m.wireframe, m.opacity, m.clearcoat, m.envMapIntensity].join('~');
}
/* ---------- sincronizar autos ---------- */
function syncCars(race, dt, camMode, playerCar) {
  for (const c of race.cars) {
    let m = GFX.cars.get(c);
    if (!m) { m = makeCarMesh(c.team, c.driver); GFX.cars.set(c, m); GFX.scene.add(m); }
    // nunca ocultar un auto (el bug original): si la posición no es válida se mantiene la anterior
    if (fin(c.x) && fin(c.z)) m.position.set(c.x, (c.y || 0), c.z);
    m.rotation.order = 'YXZ'; m.rotation.y = c.h;
    { const pt = roadPitch(race.T, c); if (pt) { m.position.y = pt.y; m.rotation.x = pt.pitch; } else m.rotation.x = 0; }
    const u = m.userData;
    // inclinación por aceleraciones
    u.body.rotation.z = clamp(-(c.latG || 0) * 0.012, -0.04, 0.04);
    u.body.rotation.x = clamp((c.longG || 0) * 0.01, -0.03, 0.03);
    // vibración en pianos
    u.body.position.y = c.pit && c.pit.phase === 'stop' ? 0.14 : c.kerbT > 0 ? (Math.random() - 0.5) * 0.05 : 0; // en el box el auto queda levantado en los gatos
    for (const w of u.wheels) { w.w.rotation.x = c.wheelRot; if (w.front) w.holder.rotation.y = -c.steer * maxSteer(c.speed) * 2.2; }
    // daños visibles: mitad del alerón que se dobla y se cae, alerón trasero torcido, goma pinchada
    const fwHit = c.dmgSide > 0 ? u.fwR : u.fwL, fwOk = c.dmgSide > 0 ? u.fwL : u.fwR;
    fwHit.visible = c.wing < 0.7 && !fwHit.userData.hide; fwOk.visible = c.wing < 0.97 && !fwOk.userData.hide;
    fwHit.rotation.set(c.wing > 0.3 ? (c.wing - 0.3) * 0.9 : 0, 0, c.wing > 0.3 ? (c.dmgSide > 0 ? 1 : -1) * (c.wing - 0.3) * 0.5 : 0); fwHit.position.y = 0.09 - (c.wing > 0.3 ? (c.wing - 0.3) * 0.12 : 0);
    fwOk.rotation.set(c.wing > 0.85 ? 0.25 : 0, 0, 0);
    u.rwing.visible = c.rw < 0.85 && !u.rwing.userData.hide; u.flap.visible = c.rw < 0.6 && !u.flap.userData.hide;
    u.rwing.rotation.set(c.rw > 0.35 ? (c.rw - 0.35) * 0.8 : 0, 0, c.rw > 0.35 ? (c.rw - 0.35) * 0.4 : 0);
    for (let wi = 0; wi < 4; wi++) { const ww = u.wheels[wi].w, flat = c.punct === wi; ww.scale.set(1, flat ? 0.82 : 1, flat ? 0.82 : 1); ww.position.y = flat ? -0.06 : 0; }
    // golpes fuertes: ruedas que faltan, suspensión rota, pontones aplastados, salto y vuelco del auto
    {
      const wo = c.wheelOff || [0, 0, 0, 0]; let roll = 0, pitch = 0, drop = 0;
      for (let wi = 0; wi < 4; wi++) {
        const W = u.wheels[wi]; W.holder.visible = !wo[wi];
        if (wo[wi]) { roll += wi % 2 ? 0.11 : -0.11; pitch += wi < 2 ? 0.07 : -0.06; drop += 0.11; }
        W.holder.rotation.z = 0;
      }
      const sp = Math.abs(c.susp || 0);
      if (sp > 0.35) { const wi = c.susp > 0 ? 1 : 0; if (!wo[wi]) { u.wheels[wi].holder.rotation.z = (c.susp > 0 ? 1 : -1) * (sp - 0.35) * 0.55; } if (!wo[wi + 2]) u.wheels[wi + 2].holder.rotation.z = (c.susp > 0 ? 1 : -1) * (sp - 0.35) * 0.3; }
      const pL = c.podL || 0, pR = c.podR || 0;
      u.podL.scale.set(1 - pL * 0.35, 1 - pL * 0.3, 1 - pL * 0.12); u.podL.position.x = -0.66 * pL * 0.35 * 0.5; u.podL.rotation.z = pL * 0.08;
      u.podR.scale.set(1 - pR * 0.35, 1 - pR * 0.3, 1 - pR * 0.12); u.podR.position.x = 0.66 * pR * 0.35 * 0.5; u.podR.rotation.z = -pR * 0.08;
      // salto/vuelco amortiguado tras el impacto
      const dd = Math.min(dt, 0.05);
      u.hopV -= 9.8 * dd; u.hopY += u.hopV * dd; if (u.hopY < 0) { u.hopY = 0; u.hopV = Math.abs(u.hopV) > 1.2 ? -u.hopV * 0.3 : 0; }
      u.hopRollV += (-u.hopRoll * 60 - u.hopRollV * 6) * dd; u.hopRoll += u.hopRollV * dd;
      u.hopPitchV += (-u.hopPitch * 60 - u.hopPitchV * 6) * dd; u.hopPitch += u.hopPitchV * dd;
      u.body.rotation.z += roll + u.hopRoll; u.body.rotation.x += pitch + u.hopPitch; u.body.position.y += u.hopY - drop;
    }
    u.flap.rotation.x = c.drsOpen ? -0.9 : 0;
    u.flap.position.y = c.drsOpen ? 1.08 : 1.03;
    u.tyreBand.color.set(COMPOUNDS[c.tyre].color);
    if (u.tyreComp !== c.tyre) { u.tyreComp = c.tyre; u.M.tyre.map = tyreTex(u.era && u.era !== '80s' && !COMPOUNDS[c.tyre].wet ? 'G' : c.tyre); }
    const rainLight = race.wetness > 0.3 || (c.pit && c.pit.phase !== 'stop');
    u.light.material.color.set(rainLight && (performance.now() % 500 < 250) ? '#ff2020' : (c.ers > 0.05 && c.brake > 0.3 ? '#ff4040' : '#330000'));
    // el casco del jugador se oculta en cámara cockpit
    u.helmet.visible = u.visor.visible = !(c === playerCar && (camMode === 'cockpit' || camMode === 'helmet'));
    carLOD(m, u);
    c.brakeHeat = clamp((c.brakeHeat || 0) + (c.brake > 0.3 && c.speed > 20 ? dt * c.brake * c.speed * 0.03 : -dt * 0.6), 0, 1.5);
    u.M.disc.emissiveIntensity = clamp(c.brakeHeat - 0.4, 0, 1) * 2.5;
    if (u.swHolder) { u.swHolder.visible = c === playerCar && (camMode === 'cockpit' || camMode === 'helmet'); if (u.swHolder.visible) updateSteeringWheel(c, m); }
    // alerón dañado
    u.body.children[1].visible = true;
  }
}

/* ---------- cámara ---------- */
const CAM = { mode: 'chase', pos: new THREE.Vector3(), look: new THREE.Vector3(), init: false, shake: 0, tv: null, orbit: 0 };
const CAM_MODES = ['chase', 'far', 'tcam', 'cockpit', 'helmet', 'tv', 'dir'];
const CAM_NAMES = { chase: 'Persecución', far: 'Persecución lejana', tcam: 'T-Cam', cockpit: 'Cockpit', helmet: 'Cámara de casco', tv: 'TV', dir: 'Director de TV' };
const isTvCam = m => m === 'tv' || m === 'dir';
function updateCamera(car, dt, T) {
  const cam = GFX.camera;
  const fx = Math.sin(car.h), fz = Math.cos(car.h), y = car.y || 0;
  const v = car.speed;
  let target = new THREE.Vector3(), look = new THREE.Vector3(), fov = 65, lerpK = 1;
  const mode = CAM.mode;
  if (mode === 'chase' || mode === 'far') {
    const back = mode === 'far' ? 11 : 7.2, up = mode === 'far' ? 3.6 : 2.2;
    // seguir la dirección de la velocidad suavizada
    CAM.dir = CAM.dir == null ? car.h : CAM.dir + wrapAngle(car.h - CAM.dir) * Math.min(1, dt * 6);
    const dx = Math.sin(CAM.dir), dz = Math.cos(CAM.dir);
    target.set(car.x - dx * back, y + up, car.z - dz * back);
    look.set(car.x + dx * 6, y + 0.9, car.z + dz * 6);
    fov = 60 + Math.min(16, v * 0.17);
    lerpK = Math.min(1, dt * 12);
  } else if (mode === 'tcam') {
    target.set(car.x - fx * 0.5, y + 1.32, car.z - fz * 0.5);
    look.set(car.x + fx * 20, y + 0.9, car.z + fz * 20); fov = 72 + Math.min(10, v * 0.1);
  } else if (mode === 'cockpit') {
    const rx = -fz, rz = fx, lg = clamp(car.latG || 0, -5, 5), ag = clamp(car.longG || 0, -5, 5);
    target.set(car.x + fx * (0.2 - ag * 0.012) + rx * lg * 0.012, y + 1.0 + (car.kerbT > 0 ? (Math.random() - 0.5) * 0.02 : 0), car.z + fz * (0.2 - ag * 0.012) + rz * lg * 0.012);
    look.set(car.x + fx * 20, y + 0.75, car.z + fz * 20); fov = 78 + Math.min(10, v * 0.1);
  } else if (mode === 'helmet') {
    // dentro del casco: la cabeza se mueve con las fuerzas G y vibra con la velocidad y los pianos
    const rx = -fz, rz = fx, lg = clamp(car.latG || 0, -5, 5), ag = clamp(car.longG || 0, -5, 5);
    CAM.headL = (CAM.headL || 0) + (lg * 0.028 - (CAM.headL || 0)) * Math.min(1, dt * 6);
    CAM.headF = (CAM.headF || 0) + (-ag * 0.022 - (CAM.headF || 0)) * Math.min(1, dt * 6);
    const vib = (v > 30 ? (v - 30) * 0.00045 : 0) + (car.kerbT > 0 ? 0.035 : 0) + (car.surface === 'grass' || car.surface === 'gravel' ? 0.04 : 0);
    target.set(car.x + fx * (0.12 + CAM.headF) + rx * CAM.headL + (Math.random() - 0.5) * vib, y + 1.06 + (Math.random() - 0.5) * vib, car.z + fz * (0.12 + CAM.headF) + rz * CAM.headL + (Math.random() - 0.5) * vib);
    look.set(car.x + fx * 25 + rx * lg * 0.6, y + 0.7, car.z + fz * 25 + rz * lg * 0.6); fov = 70 + Math.min(8, v * 0.08); lerpK = 1;
  } else if (isTvCam(mode)) {
    // cámara de TV más cercana por delante
    let best = null, bd = 1e9;
    for (const c of GFX.tvCams) { let ds = c.s - car.s; if (ds < -T.L / 2) ds += T.L; if (ds > T.L / 2) ds -= T.L; if (ds > -140 && ds < 220) { const d = Math.abs(ds - 40); if (d < bd) { bd = d; best = c; } } }
    if (!best) best = GFX.tvCams[0];
    target.set(best.x, best.y, best.z); look.set(car.x, y + 0.6, car.z);
    const dist = Math.hypot(best.x - car.x, best.z - car.z);
    fov = clamp(1800 / Math.max(dist, 10), 8, 60);
    lerpK = 1;
  }
  // v1.6: mirar alrededor con el stick derecho: afuera la cámara gira alrededor del auto, adentro gira la cabeza
  const fy = CAM.freeYaw || 0, fp = CAM.freePitch || 0;
  if ((Math.abs(fy) > 0.005 || Math.abs(fp) > 0.005) && !isTvCam(mode) && !CAM.lookBack) {
    const cs = Math.cos(fy), sn = Math.sin(fy);
    if (mode === 'chase' || mode === 'far') {
      const ox = target.x - car.x, oz = target.z - car.z;
      target.set(car.x + ox * cs + oz * sn, target.y + Math.max(0, fp) * 5 - Math.min(0, fp) * 1.2, car.z - ox * sn + oz * cs);
      const t = Math.min(1, Math.abs(fy) / 1.2); look.lerp(new THREE.Vector3(car.x, y + 0.9, car.z), t);
    } else {
      const lx = look.x - target.x, lz = look.z - target.z;
      look.set(target.x + lx * cs + lz * sn, look.y + fp * 12, target.z - lx * sn + lz * cs);
    }
    lerpK = 1;
  }
  if (CAM.lookBack && !isTvCam(mode)) {
    target.set(car.x + fx * 2.5, y + 1.4, car.z + fz * 2.5); look.set(car.x - fx * 30, y + 0.8, car.z - fz * 30); fov = 70; lerpK = 1;
  }
  if (!CAM.init || lerpK === 1) { CAM.pos.copy(target); CAM.look.copy(look); CAM.init = true; }
  else { CAM.pos.lerp(target, lerpK); CAM.look.lerp(look, Math.min(1, dt * 18)); }
  cam.position.copy(CAM.pos);
  // vibración
  CAM.shake = Math.max(0, CAM.shake - dt * 2.5);
  const sh = CAM.shake + (car.kerbT > 0 ? 0.03 : 0) + (car.surface === 'grass' || car.surface === 'gravel' ? 0.05 : 0) + (v > 70 ? (v - 70) * 0.0008 : 0);
  if (sh > 0 && !isTvCam(mode)) cam.position.add(new THREE.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh));
  cam.lookAt(CAM.look);
  if ((mode === 'cockpit' || mode === 'tcam') && !CAM.lookBack) cam.rotateZ(clamp(car.latG || 0, -5, 5) * 0.006);
  else if (mode === 'helmet' && !CAM.lookBack) cam.rotateZ(clamp(car.latG || 0, -5, 5) * 0.016);
  else if (mode === 'chase' && !CAM.lookBack) cam.rotateZ(clamp(car.latG || 0, -5, 5) * 0.004);
  if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
  // sombra sigue la cámara
  if (GFX.sun) { GFX.sun.position.set(car.x + GFX.sunDir.x * 150, y + GFX.sunDir.y * 150, car.z + GFX.sunDir.z * 150); GFX.sun.target.position.set(car.x, y, car.z); }
  if (GFX.sky) GFX.sky.position.copy(cam.position);
}
function orbitCamera(T, t, center) {
  const cam = GFX.camera;
  const p = center || sampleAt(T, 30);
  const a = t * 0.12;
  cam.position.set(p.x + Math.sin(a) * 9, (p.y || 0) + 2.6 + Math.sin(t * 0.3) * 0.6, p.z + Math.cos(a) * 9);
  cam.lookAt(p.x, (p.y || 0) + 0.5, p.z);
  if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
  if (GFX.sun) { GFX.sun.position.set(p.x + GFX.sunDir.x * 150, GFX.sunDir.y * 150, p.z + GFX.sunDir.z * 150); GFX.sun.target.position.set(p.x, 0, p.z); }
  if (GFX.sky) GFX.sky.position.copy(cam.position);
}

/* ---------- Cámara de presentación antes de la largada ---------- */
function introCamera(race, t, dur) {
  const T = race.T, cam = GFX.camera, k = clamp(t / dur, 0, 1);
  // vuelo bajo a lo largo de la grilla desde adelante hacia atrás
  const s0 = T.L + 30 - k * 200;
  const p = sampleAt(T, s0), side = Math.sin(k * Math.PI) * 9 + 3;
  cam.position.set(p.x + p.nx * side, p.y + 1.6 + k * 5, p.z + p.nz * side);
  const q = sampleAt(T, s0 - 14); cam.lookAt(q.x, q.y + 0.6, q.z);
  if (cam.fov !== 55) { cam.fov = 55; cam.updateProjectionMatrix(); }
  if (GFX.sun) { GFX.sun.position.set(p.x + GFX.sunDir.x * 150, p.y + GFX.sunDir.y * 150, p.z + GFX.sunDir.z * 150); GFX.sun.target.position.set(p.x, p.y, p.z); }
  if (GFX.sky) GFX.sky.position.copy(cam.position);
}

/* ---------- Marcas de neumáticos en el asfalto ---------- */
const SKID = { n: 3000, head: 0, mesh: null };
function buildSkids(W) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(SKID.n * 4 * 3).fill(0), idx = [];
  for (let k = 0; k < SKID.n; k++) { const b = k * 4; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }));
  m.frustumCulled = false; m.renderOrder = 1; W.add(m); SKID.mesh = m; SKID.head = 0;
}
function addSkid(c) {
  if (!SKID.mesh) return;
  const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -fz, rz = fx, y = (c.y || 0) + 0.025;
  const cur = [-1, 1].map(sd => [c.x - fx * 1.65 + rx * sd * 0.84, c.z - fz * 1.65 + rz * sd * 0.84]);
  const prev = c.skidPrev; c.skidPrev = cur;
  if (!prev || Math.hypot(cur[0][0] - prev[0][0], cur[0][1] - prev[0][1]) > 4) return;
  const pa = SKID.mesh.geometry.attributes.position, a = pa.array;
  for (let w = 0; w < 2; w++) {
    const [x0, z0] = prev[w], [x1, z1] = cur[w], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, ox = -dz / l * 0.17, oz = dx / l * 0.17;
    const b = SKID.head * 12; SKID.head = (SKID.head + 1) % SKID.n;
    a.set([x0 + ox, y, z0 + oz, x0 - ox, y, z0 - oz, x1 + ox, y, z1 + oz, x1 - ox, y, z1 - oz], b);
  }
  pa.needsUpdate = true;
}

/* ---------- Espejo retrovisor ---------- */
const MIRROR = { cam: null };
function renderMirror(car) {
  const r = GFX.renderer; if (!r) return;
  if (!MIRROR.cam) MIRROR.cam = new THREE.PerspectiveCamera(48, 3.6, 0.5, 900);
  const W = innerWidth, w = Math.min(380, W * 0.32), h = w / 3.6, x = (W - w) / 2, y = innerHeight - h - 8;
  const cam = MIRROR.cam, fx = Math.sin(car.h), fz = Math.cos(car.h), cy = (car.y || 0);
  cam.position.set(car.x + fx * 0.6, cy + 1.25, car.z + fz * 0.6); cam.lookAt(car.x - fx * 40, cy + 0.6, car.z - fz * 40);
  const sky = GFX.sky; const sp = sky && sky.position.clone(); if (sky) sky.position.copy(cam.position);
  r.setScissorTest(true); r.setViewport(x, y, w, h); r.setScissor(x, y, w, h);
  r.clear(); r.render(GFX.scene, cam);
  r.setScissorTest(false); r.setViewport(0, 0, W, innerHeight);
  if (sky) sky.position.copy(sp);
  const el = document.getElementById('mirror'); if (el) { el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.left = x + 'px'; el.style.display = 'block'; }
}

/* ---------- v1.4: del atardecer a la noche (k = 0 atardecer · 1 noche cerrada) ---------- */
function updateDusk(k) {
  const D = GFX.dusk, B = GFX.wxBase; if (!D || !B) return;
  k = clamp(k, 0, 1); if (Math.abs(k - D.k) < 0.003) return; D.k = k;
  const C = (a, b) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
  B.top0 = C('#26335f', '#03060f'); B.hor0 = C('#f0955a', '#0f1830'); B.cloudCol0 = C('#ffc9a0', '#20283a'); B.sunCol0 = C('#ff9a4a', '#8899cc');
  B.sun0 = lerp(1.05, 0.55, k); B.hemi0 = lerp(D.hemiDusk, D.hemiNight, k); B.last = null;
  if (GFX.sun) GFX.sun.color.set(C('#ffc08a', '#c8d4ff'));
  if (GFX.sunDir) { const a = new THREE.Vector3(-0.8, 0.12, 0.5).normalize(), b = new THREE.Vector3(0.3, 0.55, -0.6).normalize(); GFX.sunDir.copy(a.lerp(b, k).normalize()); if (GFX.sky && GFX.sky.material.uniforms.sunDir) GFX.sky.material.uniforms.sunDir.value.copy(GFX.sunDir); }
  if (D.hemi) { D.hemi.color.set(C('#dfefff', '#4a5a88')); D.hemi.groundColor.set(C('#4a5a3a', '#1a1a1a')); }
  if (GFX.sky && GFX.sky.material.uniforms.night) GFX.sky.material.uniforms.night.value = smooth01(0.45, 0.9, k);
  // se prenden las luces del circuito
  const L = smooth01(0.35, 0.55, k); D.lit = L > 0.5;
  if (D.amb) D.amb.intensity = 0.35 * L; if (D.fl) D.fl.intensity = 0.55 * L; if (D.lampM) D.lampM.color.set(L > 0.5 ? '#fff8e0' : '#6b6b66');
  for (const [m, i0] of D.mats) m.emissiveIntensity = i0 * L;
}
/* ---------- Clima en vivo: cielo, nubes, sol, luz y niebla siguen a la simulación ---------- */
function updateWeatherVisuals(cloud, rain) {
  const B = GFX.wxBase, sky = GFX.sky; if (!B || !sky || !GFX.scene.fog) return;
  if (B.last && Math.abs(B.last[0] - cloud) < 0.002 && Math.abs(B.last[1] - rain) < 0.002) return;
  B.last = [cloud, rain];
  const night = B.tod === 'night', k = smooth01(0.4, 1.0, cloud), dark = Math.min(1, k * 0.8 + rain * 0.4);
  const ovTop = night ? '#05070c' : B.tod === 'sunset' ? '#3b3d4c' : '#5b6672', ovHor = night ? '#121722' : B.tod === 'sunset' ? '#8f8278' : '#9aa3ab';
  const top = new THREE.Color(B.top0).lerp(new THREE.Color(ovTop), dark), hor = new THREE.Color(B.hor0).lerp(new THREE.Color(ovHor), dark);
  const U = sky.material.uniforms;
  U.top.value.copy(top); U.hor.value.copy(hor); U.cloud.value = Math.max(B.cloud0 * (1 - k), cloud);
  U.cloudCol.value.copy(new THREE.Color(B.cloudCol0).lerp(new THREE.Color(night ? '#11141c' : '#6c7279'), smooth01(0.55, 1, cloud) * (0.4 + 0.6 * Math.min(1, rain * 2))));
  U.sunCol.value.copy(new THREE.Color(B.sunCol0).multiplyScalar(1 - 0.85 * dark));
  const f = GFX.scene.fog; f.color.copy(hor); f.near = lerp(350, 130, rain); f.far = lerp(2600, 850, rain) * (1 - 0.12 * k);
  if (GFX.sun) GFX.sun.intensity = B.sun0 * (1 - 0.68 * dark);
  if (GFX.hemi) GFX.hemi.intensity = B.hemi0 + 0.15 * dark;
}

/* ---------- v26: charcos que aparecen con la pista muy mojada ---------- */
function buildPuddles(W, T) {
  GFX.puddles = [];
  const list = typeof makePuddles === 'function' ? makePuddles(T) : [];
  for (const pd of list) {
    const pos = [], idx = [], n = 22, p0 = sampleAt(T, pd.s);
    pos.push(0, 0, 0);
    for (let k = 0; k <= n; k++) {
      const a = k / n * Math.PI * 2, wob = 1 + 0.18 * Math.sin(a * 3 + pd.s) + 0.1 * Math.cos(a * 5 + pd.lat);
      const along = Math.sin(a) * pd.len / 2 * wob, side = Math.cos(a) * pd.w / 2 * wob;
      const q = sampleAt(T, pd.s + along), x = q.x + q.nx * (pd.lat + side), z = q.z + q.nz * (pd.lat + side);
      pos.push(x - p0.x, q.y - p0.y, z - p0.z);
      if (k) idx.push(0, k, k + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#1b2128', roughness: 0.03, metalness: 0.75, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    m.position.set(p0.x, p0.y + 0.03, p0.z); m.renderOrder = 2; m.visible = false;
    W.add(m); GFX.puddles.push({ m, pd });
  }
}
function updatePuddles(race) {
  if (!GFX.puddles || !race || !race.wetAt) return;
  for (const P of GFX.puddles) { const w = race.wetAt(P.pd.s), a = clamp((w - 0.3) / 0.4, 0, 1) * 0.85; P.m.visible = a > 0.02; P.m.material.opacity = a; }
}
/* ---------- v26: mangas de viento (muestran hacia dónde y qué tan fuerte sopla) ---------- */
function buildWindsocks(W, T) {
  GFX.socks = [];
  const tex = canvasTex(64, 16, (cx, w, h) => { for (let k = 0; k < 5; k++) { cx.fillStyle = k % 2 ? '#ffffff' : '#ff5a00'; cx.fillRect(k * w / 5, 0, w / 5 + 1, h); } });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#c8ccd2', roughness: 0.5, metalness: 0.6 });
  const sockMat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 });
  const cone = new THREE.CylinderGeometry(0.22, 0.42, 2.4, 12, 1, true); cone.rotateZ(Math.PI / 2); cone.translate(1.25, 0, 0);
  const pole = new THREE.CylinderGeometry(0.06, 0.09, 6, 8); pole.translate(0, 3, 0);
  for (const f of [0.04, 0.37, 0.7]) {
    const i = Math.floor(f * T.N) % T.N, side0 = f > 0.3 && f < 0.6 ? -1 : 1;
    // buscar un lugar que no caiga sobre otro tramo de la pista (en Mónaco quedaba plantada en el asfalto)
    let x = null, z = null;
    for (const side of [side0, -side0]) { for (const extra of [3.5, 6, 9, 13]) { const dd = (side > 0 ? T.wr[i] : T.wl[i]) + extra, px = T.x[i] + T.nx[i] * side * dd, pz = T.z[i] + T.nz[i] * side * dd, ni = nearestIdx(T, px, pz); if (ni >= 0) { const l2 = (px - T.x[ni]) * T.nx[ni] + (pz - T.z[ni]) * T.nz[ni]; if (Math.abs(l2) < (l2 > 0 ? T.wr[ni] : T.wl[ni]) + 2) continue; } x = px; z = pz; break; } if (x != null) break; }
    if (x == null) continue;
    const y = GFX.groundY ? GFX.groundY(x, z) : T.y[i];
    const grp = new THREE.Group(); grp.position.set(x, y, z);
    const pm = new THREE.Mesh(pole, poleMat); pm.castShadow = true; grp.add(pm);
    const piv = new THREE.Group(); piv.position.y = 5.8; grp.add(piv);
    const sm = new THREE.Mesh(cone, sockMat); sm.castShadow = true; piv.add(sm);
    grp.userData.audit = 'manga de viento'; W.add(grp); GFX.socks.push({ piv, sm, ph: f * 10 });
  }
}
function updateWindsocks(race, t) {
  if (!GFX.socks || !race || !race.wind) return;
  const w = race.wind, v = w.v * (1 + 0.25 * Math.sin(race.time * 0.31 + 1.7) + 0.15 * Math.sin(race.time * 1.13));
  for (const S of GFX.socks) {
    S.piv.rotation.y = w.dir - Math.PI / 2 + Math.sin(t * 1.7 + S.ph) * 0.08 * Math.min(1, v / 4);
    S.piv.rotation.z = -(1 - Math.min(1, v / 8)) * 1.25 + Math.sin(t * 3.1 + S.ph) * 0.05;
  }
}
