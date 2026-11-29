/* =========================================================================
   UTILIDADES + CONSTRUCCIÓN DE CIRCUITO (geometría, línea ideal, perfil de velocidad)
   ========================================================================= */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const fin = v => Number.isFinite(v);
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

const PHYS = {
  m: 800, g: 9.81, cDown: 0.0022, kDrag: 0.80, roll: 0.012, wheelbase: 3.6,
  powerICE: 560000, powerERS: 90000, powerOT: 125000,
  gearTop: [0, 24, 36, 47, 57, 66, 75, 84, 95], rpmMax: 12500,
};
const DS = 2; // separación de muestras del circuito (m)

function catmullClosed(pts, perSeg) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    // centrípeta (alpha 0.5)
    const d = (a, b) => Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5) || 1e-4;
    const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    for (let j = 0; j < perSeg; j++) {
      const t = t1 + (t2 - t1) * j / perSeg;
      const A1 = [0, 1].map(k => (t1 - t) / (t1 - t0) * p0[k] + (t - t0) / (t1 - t0) * p1[k]);
      const A2 = [0, 1].map(k => (t2 - t) / (t2 - t1) * p1[k] + (t - t1) / (t2 - t1) * p2[k]);
      const A3 = [0, 1].map(k => (t3 - t) / (t3 - t2) * p2[k] + (t - t2) / (t3 - t2) * p3[k]);
      const B1 = [0, 1].map(k => (t2 - t) / (t2 - t0) * A1[k] + (t - t0) / (t2 - t0) * A2[k]);
      const B2 = [0, 1].map(k => (t3 - t) / (t3 - t1) * A2[k] + (t - t1) / (t3 - t1) * A3[k]);
      out.push([0, 1].map(k => (t2 - t) / (t2 - t1) * B1[k] + (t - t1) / (t2 - t1) * B2[k]));
    }
  }
  return out;
}

function buildTrack(def) {
  const sc = def.scale || 1;
  // y del papel -> z del mundo (invertido para que la vista desde arriba coincida con el minimapa)
  const raw = catmullClosed(def.pts.map(p => [p[0] * sc, -p[1] * sc]), 40);
  // remuestreo uniforme
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const Ltot = cum[cum.length - 1];
  const N = Math.round(Ltot / DS);
  let px = new Float64Array(N), pz = new Float64Array(N);
  let j = 0;
  for (let i = 0; i < N; i++) {
    const s = i * Ltot / N;
    while (cum[j + 1] < s) j++;
    const a = raw[j], b = raw[(j + 1) % raw.length], t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
    px[i] = lerp(a[0], b[0], t); pz[i] = lerp(a[1], b[1], t);
  }
  // pequeño suavizado
  for (let it = 0; it < 6; it++) {
    const nx = new Float64Array(N), nz = new Float64Array(N);
    for (let i = 0; i < N; i++) { const a = (i - 1 + N) % N, b = (i + 1) % N; nx[i] = (px[a] + px[i] * 2 + px[b]) / 4; nz[i] = (pz[a] + pz[i] * 2 + pz[b]) / 4; }
    px = nx; pz = nz;
  }
  // el índice 0 debe estar en la mitad de la recta principal: los pts empiezan en (0,0) y la recta va hasta p2
  const p2 = def.pts[2], p1 = def.pts[1];
  // circuitos reales: el primer punto del trazado es la línea de llegada
  const target = def.real ? [def.pts[0][0] * sc, -def.pts[0][1] * sc] : [(p1[0] + (p2[0] - p1[0]) * 0.15) * sc, -(p1[1] + (p2[1] - p1[1]) * 0.15) * sc];
  let best = 0, bd = 1e18;
  for (let i = 0; i < N; i++) { const d = (px[i] - target[0]) ** 2 + (pz[i] - target[1]) ** 2; if (d < bd) { bd = d; best = i; } }
  const rx = new Float64Array(N), rz = new Float64Array(N);
  for (let i = 0; i < N; i++) { rx[i] = px[(i + best) % N]; rz[i] = pz[(i + best) % N]; }
  px = rx; pz = rz;
  const L = N * DS;
  const T = { def, N, L, x: px, z: pz, w: def.width, half: def.width / 2 };
  T.tx = new Float64Array(N); T.tz = new Float64Array(N); T.nx = new Float64Array(N); T.nz = new Float64Array(N);
  T.head = new Float64Array(N); T.k = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = (i - 1 + N) % N, b = (i + 1) % N;
    let dx = px[b] - px[a], dz = pz[b] - pz[a]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    T.tx[i] = dx; T.tz[i] = dz; T.nx[i] = -dz; T.nz[i] = dx; // n = derecha
    T.head[i] = Math.atan2(dx, dz);
  }
  for (let i = 0; i < N; i++) { const a = (i - 1 + N) % N, b = (i + 1) % N; T.k[i] = -wrapAngle(T.head[b] - T.head[a]) / (2 * DS); } // + = curva a la derecha
  // curvatura suavizada
  T.ks = smoothArr(T.k, 6, 3);
  // elevación periódica
  const rnd = mulberry32(hashStr(def.id));
  const ph1 = rnd() * 6.28, ph2 = rnd() * 6.28, ph3 = rnd() * 6.28;
  T.y = new Float64Array(N);
  const E = def.elev || 0;
  for (let i = 0; i < N; i++) {
    const u = i / N * Math.PI * 2;
    T.y[i] = E * (0.55 * Math.sin(u + ph1) + 0.3 * Math.sin(2 * u + ph2) + 0.15 * Math.sin(3 * u + ph3));
  }
  // aplanar la recta principal (pit lane)
  const y0 = T.y[0];
  for (let i = 0; i < N; i++) {
    const s = i * DS; const d = Math.min(s, L - s);
    const f = smooth01(260, 520, d);
    T.y[i] = lerp(y0, T.y[i], f) - y0;
  }
  // grilla espacial de muestras
  T.cell = 24; T.grid = new Map();
  for (let i = 0; i < N; i++) { const key = gkey(T, px[i], pz[i]); let a = T.grid.get(key); if (!a) T.grid.set(key, a = []); a.push(i); }
  flattenParallel(T);
  buildBridges(T);
  buildWidth(T);
  buildWalls(T);
  buildRacingLine(T);
  buildSpeedProfile(T, 1.73, 1.0, 1.0);
  buildZones(T);
  // bounding box
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < N; i++) { x0 = Math.min(x0, px[i]); x1 = Math.max(x1, px[i]); z0 = Math.min(z0, pz[i]); z1 = Math.max(z1, pz[i]); }
  T.bb = { x0, x1, z0, z1 };
  return T;
}
function gkey(T, x, z) { return Math.floor(x / T.cell) * 100003 + Math.floor(z / T.cell); }
function smoothArr(a, r, passes) {
  let src = a; const N = a.length;
  for (let p = 0; p < passes; p++) {
    const o = new Float64Array(N);
    for (let i = 0; i < N; i++) { let s = 0; for (let k = -r; k <= r; k++) s += src[(i + k + N) % N]; o[i] = s / (2 * r + 1); }
    src = o;
  }
  return src;
}
// distancia (s) envuelta
function sdist(T, a, b) { let d = Math.abs(a - b) % T.L; return Math.min(d, T.L - d); }

function nearestOther(T, x, z, iSelf, minGapS) {
  // muestra más cercana que esté lejos en s de iSelf
  const cx = Math.floor(x / T.cell), cz = Math.floor(z / T.cell);
  let bd = 1e18, bi = -1;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const arr = T.grid.get((cx + a) * 100003 + (cz + b)); if (!arr) continue;
    for (const i of arr) {
      if (sdist(T, i * DS, iSelf * DS) < minGapS) continue;
      const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; }
    }
  }
  return bi < 0 ? 1e9 : Math.sqrt(bd);
}

// muestra más cercana de OTRA parte del circuito al mismo nivel (ignora el cruce de un puente)
function nearestOtherLevel(T, x, z, iSelf, minGapS, y) {
  const cx = Math.floor(x / T.cell), cz = Math.floor(z / T.cell);
  let bd = 1e18, bi = -1;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const arr = T.grid.get((cx + a) * 100003 + (cz + b)); if (!arr) continue;
    for (const i of arr) {
      if (sdist(T, i * DS, iSelf * DS) < minGapS || Math.abs(T.y[i] - y) > 4) continue;
      const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; }
    }
  }
  return bi < 0 ? [1e9, -1] : [Math.sqrt(bd), bi];
}
// ancho por tramo: donde el trazado real pasa muy pegado a otra parte (ej. el casco viejo de Bakú)
// la pista se angosta como en la realidad, en vez de superponerse
function buildWidth(T) {
  const N = T.N, hw = new Float64Array(N);
  for (let i = 0; i < N; i++) { const [o] = nearestOtherLevel(T, T.x[i], T.z[i], i, 60, T.y[i]); hw[i] = clamp(o / 2 - 0.9, 3.8, T.half); }
  const m = new Float64Array(N); for (let i = 0; i < N; i++) { let v = 1e9; for (let k = -20; k <= 20; k++) v = Math.min(v, hw[(i + k + N) % N]); m[i] = v; }
  T.hw = smoothArr(m, 8, 2);
  T.narrow = 0; for (let i = 0; i < N; i++) if (T.hw[i] < T.half - 0.3) T.narrow++;
}
function buildWalls(T) {
  const N = T.N, h = T.half, base = T.def.runoff, hw = T.hw;
  const wl = new Float64Array(N), wr = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const k = T.ks[i];
    const curv = Math.min(1, Math.abs(k) * 120);
    const extra = T.def.street ? curv * 3 : curv * 26;
    // exterior de una curva a la derecha = izquierda (lat negativa)
    wr[i] = hw[i] + base + (k < 0 ? extra : extra * 0.25);
    wl[i] = hw[i] + base + (k > 0 ? extra : extra * 0.25);
  }
  // recta principal: pit lane a la derecha
  const sm = (a) => {
    const o = smoothArr(a, 10, 2);
    // nunca más lejos que el original sin suavizar (mantener mínimos)
    return o;
  };
  let WL = sm(wl), WR = sm(wr);
  // limitar para no invadir otras partes del circuito
  for (let i = 0; i < N; i++) {
    for (const side of [-1, 1]) {
      const W = side > 0 ? WR : WL;
      for (let d = hw[i] + 1; d <= W[i]; d += 1.5) {
        const qx = T.x[i] + T.nx[i] * side * d, qz = T.z[i] + T.nz[i] * side * d;
        const od = nearestOther(T, qx, qz, i, 70);
        if (od < h + 4) { W[i] = Math.max(hw[i] + 1.2, d * 0.5 + hw[i] * 0.5 - 1); break; }
      }
    }
  }
  // tomar mínimo local para que el suavizado no reintroduzca la invasión
  const minFilt = (a) => { const o = new Float64Array(N); for (let i = 0; i < N; i++) { let m = 1e9; for (let k = -6; k <= 6; k++) m = Math.min(m, a[(i + k + N) % N]); o[i] = m; } return smoothArr(o, 4, 2); };
  T.wl = minFilt(WL); T.wr = minFilt(WR);
  T.roomL = new Float64Array(N); T.roomR = new Float64Array(N);
  for (let i = 0; i < N; i++) for (const side of [-1, 1]) {
    const W = side > 0 ? T.wr : T.wl, at = d => [T.x[i] + T.nx[i] * side * d, T.z[i] + T.nz[i] * side * d];
    const blocked = d => { const [x, z] = at(d); const [o, j] = nearestOtherLevel(T, x, z, i, 12, T.y[i]); return j >= 0 && o < hw[j] + 0.6; };
    while (W[i] > hw[i] + 0.7 && (blocked(W[i]) || blocked(W[i] + 0.6))) W[i] -= 0.4;
    let room = W[i]; while (room < W[i] + 8 && !blocked(room + 0.5)) room += 0.5;
    (side > 0 ? T.roomR : T.roomL)[i] = room;
  }
  // pit lane: largo según la recta real y del lado que tenga lugar (T.ps = +1 derecha, -1 izquierda)
  T.pitLat = h + 9;
  const straight = (dir) => { let d = 0, acc = 0; for (let k = 1; k < N / 3; k++) { const i = ((dir * k) % N + N) % N; acc += Math.abs(T.ks[i]) * DS; if (acc > 0.5) break; d += DS; } return d; };
  const fwd = straight(1), back = straight(-1);
  // pit lane corto: 10 garajes de 11,5 m + entrada y salida; centrado en la línea de llegada
  const pitLen = 24 + 10.5 * 11 + 24; T.pitIn = T.L - pitLen * 0.5; T.pitOut = pitLen * 0.5;
  const room = side => { let blocked = 0; for (let s = T.pitIn - T.L; s < T.pitOut; s += 8) { const i = ((Math.round(s / DS)) % N + N) % N; for (const d of [h + 6, T.pitLat, T.pitLat + 6]) { if (nearestOther(T, T.x[i] + T.nx[i] * side * d, T.z[i] + T.nz[i] * side * d, i, 60) < h + 3) blocked++; } } return blocked; };
  T.ps = 1; T.pitRoom = [room(1), room(-1)]; // el pit lane siempre va a la derecha (todo el código lo asume)
  for (let i = 0; i < N; i++) {
    const s = i * DS; const d = s > T.L / 2 ? s - T.L : s;
    if (d > T.pitIn - T.L && d < T.pitOut) { if (T.ps > 0) T.wr[i] = Math.max(T.wr[i], h + 2.5); else T.wl[i] = Math.max(T.wl[i], h + 2.5); }
  }
  // superficie de escape: grava en exterior de curvas fuertes
  T.gravelL = new Uint8Array(N); T.gravelR = new Uint8Array(N); T.kerb = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const k = Math.abs(T.ks[i]);
    if (!T.def.street && k > 1 / 160 && hw[i] > h - 0.5) { if (T.ks[i] > 0) T.gravelL[i] = 1; else T.gravelR[i] = 1; }
  }
  // pianos donde hay curva (extendido)
  const kb = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (Math.abs(T.ks[i]) > 1 / 320) for (let k = -10; k <= 10; k++) kb[(i + k + N) % N] = 1;
  T.kerb = kb;
}

function buildRacingLine(T) {
  const N = T.N, limA = T.hw;
  const o = new Float64Array(N);
  const P = (i) => [T.x[i] + T.nx[i] * o[i], T.z[i] + T.nz[i] * o[i]];
  for (const step of [32, 16, 8, 4, 2, 1]) {
    for (let it = 0; it < 120; it++) {
      for (let i = 0; i < N; i++) {
        const a = P((i - step + N) % N), b = P((i + step) % N);
        const mx = (a[0] + b[0]) / 2 - T.x[i], mz = (a[1] + b[1]) / 2 - T.z[i];
        const target = mx * T.nx[i] + mz * T.nz[i];
        const lim = limA[i] - 1.35; o[i] = clamp(lerp(o[i], target, 0.6), -lim, lim);
      }
    }
  }
  T.rl = smoothArr(o, 3, 2);
  // curvatura de la línea ideal
  const hx = new Float64Array(N), k = new Float64Array(N);
  const rx = new Float64Array(N), rz = new Float64Array(N);
  for (let i = 0; i < N; i++) { rx[i] = T.x[i] + T.nx[i] * T.rl[i]; rz[i] = T.z[i] + T.nz[i] * T.rl[i]; }
  for (let i = 0; i < N; i++) { const a = (i - 2 + N) % N, b = (i + 2) % N; hx[i] = Math.atan2(rx[b] - rx[a], rz[b] - rz[a]); }
  for (let i = 0; i < N; i++) {
    const a = (i - 2 + N) % N, b = (i + 2) % N;
    const len = Math.hypot(rx[b] - rx[a], rz[b] - rz[a]) || 1;
    k[i] = Math.abs(wrapAngle(hx[b] - hx[a])) / len;
  }
  T.rx = rx; T.rz = rz; T.rk = smoothArr(k, 3, 2);
}

// perfil de velocidad máxima sobre la línea ideal para un auto de referencia
function buildSpeedProfile(T, mu, aero, power) {
  const N = T.N, g = PHYS.g, cD = PHYS.cDown * aero;
  const v = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const k = T.rk[i];
    const den = k - mu * cD;
    v[i] = den <= 1e-5 ? 100 : Math.min(100, Math.sqrt(mu * g / den));
  }
  const decel = (vv) => 0.80 * mu * (g + cD * vv * vv) + PHYS.kDrag * vv * vv / PHYS.m;
  const accel = (vv) => {
    const P = (PHYS.powerICE + PHYS.powerERS) * power;
    return Math.max(0.3, Math.min(P / (PHYS.m * Math.max(vv, 5)), mu * g * 0.75) - PHYS.kDrag * vv * vv / PHYS.m);
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let c = 0; c < N * 2; c++) { const i = (N * 2 - c) % N, nx = (i + 1) % N; v[i] = Math.min(v[i], Math.sqrt(v[nx] * v[nx] + 2 * decel(v[nx]) * DS)); }
    for (let c = 0; c < N * 2; c++) { const i = c % N, nx = (i + 1) % N; v[nx] = Math.min(v[nx], Math.sqrt(v[i] * v[i] + 2 * accel(v[i]) * DS)); }
  }
  T.vp = v;
  let t = 0; for (let i = 0; i < N; i++) t += DS / v[i];
  T.refLap = t;
  return v;
}

function buildZones(T) {
  const N = T.N;
  // rectas para DRS
  const straight = []; let start = -1;
  // empezar desde un punto en curva para no partir una recta en dos
  let i0 = 0; for (let i = 0; i < N; i++) if (Math.abs(T.ks[i]) > 1 / 400) { i0 = i; break; }
  for (let c = 0; c <= N; c++) {
    const i = (i0 + c) % N; const st = Math.abs(T.ks[i]) < 1 / 700;
    if (st && start < 0) start = c;
    if ((!st || c === N) && start >= 0) { const len = (c - start) * DS; if (len > 300) straight.push({ a: (i0 + start) % N, len }); start = -1; }
  }
  straight.sort((a, b) => b.len - a.len);
  T.drs = straight.slice(0, 2).map(st => {
    const a = (st.a + 50) % N, b = (st.a + Math.round(st.len / DS) - 20) % N;
    return { a: a * DS, b: b * DS, det: ((a - 75 + N) % N) * DS };
  });
  // curvas (para nombres y carteles de frenada)
  T.corners = [];
  let inC = false, peak = 0, pk = -1, cs = 0;
  for (let c = 0; c < N; c++) {
    const i = c, k = Math.abs(T.ks[i]);
    if (k > 1 / 220) { if (!inC) { inC = true; peak = 0; cs = i; } if (k > peak) { peak = k; pk = i; } }
    else if (inC) { inC = false; if ((i - cs) * DS > 12) T.corners.push({ i: pk, s: pk * DS, k: peak, right: T.ks[pk] > 0 }); }
  }
  // carteles de frenada: donde la velocidad cae mucho
  T.brakeBoards = [];
  for (const c of T.corners) {
    // buscar hacia atrás el punto donde empieza la frenada
    let i = c.i, minV = T.vp[c.i];
    for (let k = 0; k < 200; k++) { const j = (c.i - k + N) % N; if (T.vp[j] > minV + 1 && T.vp[(j - 1 + N) % N] <= T.vp[j] + 0.01) { i = j; } if (T.vp[j] >= T.vp[(j - 1 + N) % N] - 0.001 && k > 5 && T.vp[j] > minV + 20) { i = j; break; } }
    const drop = T.vp[i] - minV;
    if (drop > 22) T.brakeBoards.push({ i, right: !c.right });
  }
}

// posición en el circuito: devuelve índice cercano (búsqueda local)
function locate(T, x, z, hint) {
  const N = T.N;
  let bi = hint, bd = 1e18;
  if (hint == null || hint < 0) {
    for (let i = 0; i < N; i += 2) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  }
  if (hint == null || hint < 0) {
    for (let k = -30; k <= 30; k++) { const i = (bi + k + N) % N; const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  } else {
    // seguimiento continuo desde el punto anterior (en horquillas cerradas no salta a la otra rama)
    bd = (T.x[bi] - x) ** 2 + (T.z[bi] - z) ** 2;
    for (const dir of [1, -1]) {
      let i = bi, cur = bd;
      for (let k = 0; k < 40; k++) { const j = (i + dir + N) % N, d = (T.x[j] - x) ** 2 + (T.z[j] - z) ** 2; if (d > cur && k > 3) break; if (d < cur) { cur = d; i = j; } else if (k <= 3) { i = j; } }
      if (cur < bd) { bd = cur; bi = i; }
    }
  }
  // si quedó lejos (teletransporte), búsqueda global
  if (bd > 60 * 60) { for (let i = 0; i < N; i++) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } }
  return bi;
}
// muestreo interpolado en s
function sampleAt(T, s) {
  s = ((s % T.L) + T.L) % T.L;
  const f = s / DS, i = Math.floor(f) % T.N, j = (i + 1) % T.N, t = f - Math.floor(f);
  return { i, x: lerp(T.x[i], T.x[j], t), z: lerp(T.z[i], T.z[j], t), y: lerp(T.y[i], T.y[j], t),
    tx: lerp(T.tx[i], T.tx[j], t), tz: lerp(T.tz[i], T.tz[j], t), nx: lerp(T.nx[i], T.nx[j], t), nz: lerp(T.nz[i], T.nz[j], t),
    rl: lerp(T.rl[i], T.rl[j], t), vp: lerp(T.vp[i], T.vp[j], t), head: T.head[i] };
}

// puentes: donde el trazado se cruza a sí mismo (Suzuka) se eleva el tramo de arriba
function buildBridges(T) {
  T.bridges = [];
  const N = T.N, seen = new Set();
  for (let i = 0; i < N; i += 2) {
    const cx = Math.floor(T.x[i] / T.cell), cz = Math.floor(T.z[i] / T.cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const arr = T.grid.get((cx + a) * 100003 + (cz + b)); if (!arr) continue;
      for (const j of arr) {
        if (j <= i || sdist(T, i * DS, j * DS) < 250) continue;
        if ((T.x[i] - T.x[j]) ** 2 + (T.z[i] - T.z[j]) ** 2 > 9) continue;
        const key = Math.round(i / 100) + ':' + Math.round(j / 100); if (seen.has(key)) continue; seen.add(key);
        T.bridges.push({ lo: i, hi: j });
      }
    }
  }
  for (const br of T.bridges) {
    const need = 8.5 - (T.y[br.hi] - T.y[br.lo]);
    if (need <= 0) continue;
    const span = 220;
    for (let k = -span / DS; k <= span / DS; k++) {
      const i = ((br.hi + k) % N + N) % N, w = 0.5 + 0.5 * Math.cos(Math.PI * k * DS / span);
      T.y[i] += need * w;
    }
  }
}

// tramos que corren pegados y en paralelo (no un cruce): igualar la altura para que una parte no flote sobre la otra
function flattenParallel(T) {
  const N = T.N;
  for (let pass = 0; pass < 6; pass++) {
    const dy = new Float64Array(N), wt = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const j = nearestOtherIdx(T, T.x[i], T.z[i], i, 60); if (j < 0) continue;
      const dd = Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j]);
      if (dd > T.w + 12 || Math.abs(T.tx[i] * T.tx[j] + T.tz[i] * T.tz[j]) < 0.85) continue;
      dy[i] += ((T.y[i] + T.y[j]) / 2 - T.y[i]); wt[i] += 1;
    }
    let any = false; for (let i = 0; i < N; i++) if (wt[i]) { dy[i] /= wt[i]; any = true; }
    if (!any) return;
    const sm = smoothArr(dy, 30, 2);
    for (let i = 0; i < N; i++) T.y[i] += sm[i] * 1.6;
  }
}
function nearestOtherIdx(T, x, z, iSelf, minGapS) {
  const cx = Math.floor(x / T.cell), cz = Math.floor(z / T.cell); let bd = 1e18, bi = -1;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const arr = T.grid.get((cx + a) * 100003 + (cz + b)); if (!arr) continue; for (const i of arr) { if (sdist(T, i * DS, iSelf * DS) < minGapS) continue; const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } }
  return bi;
}

function nearestIdx(T, x, z) {
  const cx = Math.floor(x / T.cell), cz = Math.floor(z / T.cell); let bd = 1e18, bi = -1;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const arr = T.grid.get((cx + a) * 100003 + (cz + b)); if (!arr) continue; for (const i of arr) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } }
  return bi;
}
