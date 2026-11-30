/* =========================================================================
   CIUDAD para circuitos callejeros: edificios con ventanas (de noche se
   prenden), veredas, faroles, skyline y monumentos de cada ciudad
   ========================================================================= */
const CITY = { anim: [] };
function buildingTextures(look, night) {
  const key = look + (night ? 'n' : 'd');
  if (TEX['bld' + key]) return TEX['bld' + key];
  const draw = (lit) => canvasTex(256, 256, (g, w, h) => {
    // 4x4 ventanas; la esquina superior izquierda queda como pared (techo)
    g.fillStyle = lit ? '#000' : (look === 'modern' ? '#c9d2dc' : '#e8ded0'); g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = c * 64 + (look === 'modern' ? 6 : 14), y = r * 64 + (look === 'modern' ? 10 : 16), ww = look === 'modern' ? 52 : 36, hh = look === 'modern' ? 44 : 34;
      if (lit) { const on = Math.random() < (look === 'neon' ? 0.75 : 0.45); g.fillStyle = on ? ['#ffd98a', '#fff1c4', '#ffe7a8', '#cfe8ff'][(Math.random() * 4) | 0] : '#000'; }
      else g.fillStyle = look === 'modern' ? `rgb(${40 + Math.random() * 30},${70 + Math.random() * 30},${100 + Math.random() * 30})` : `rgb(${50 + Math.random() * 30},${60 + Math.random() * 30},${70 + Math.random() * 25})`;
      g.fillRect(x, y, ww, hh);
      if (!lit && look !== 'modern') { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - 3, y + hh, ww + 6, 4); }
    }
    if (!lit) { g.fillStyle = look === 'modern' ? '#c9d2dc' : '#e8ded0'; g.fillRect(0, 0, 5, 5); }
  });
  const t = { map: draw(false), lit: draw(true) };
  t.map.encoding = THREE.sRGBEncoding; t.lit.encoding = THREE.sRGBEncoding;
  return TEX['bld' + key] = t;
}
function buildingMaterial(look, night) {
  const tx = buildingTextures(look, night);
  const m = new THREE.MeshLambertMaterial({ map: tx.map, emissiveMap: tx.lit, emissive: night ? (look === 'neon' ? '#ffffff' : '#e8e0c8') : '#000000' });
  m.onBeforeCompile = sh => {
    // UV según el tamaño real de cada edificio: las ventanas siempre miden lo mismo
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 scB = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      #else
        vec3 scB = vec3(1.0);
      #endif
      if (abs(normal.y) > 0.5) vUv = vec2(0.005, 0.995);
      else vUv = vec2((abs(normal.x) > 0.5 ? position.z * scB.z : position.x * scB.x) / 12.0, position.y * scB.y / 14.0);`);
    if (look === 'neon') sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #ifdef USE_INSTANCING_COLOR
        totalEmissiveRadiance *= normalize(vColor + 0.15) * 2.2;
      #endif`);
  };
  return m;
}
function freeSpot(T, minD, maxD, rnd, avoid) {
  // busca un punto lejos de la pista (para monumentos / puerto)
  let best = null, bestScore = -1;
  for (let k = 0; k < 400; k++) {
    const x = T.bb.x0 - 200 + rnd() * (T.bb.x1 - T.bb.x0 + 400), z = T.bb.z0 - 200 + rnd() * (T.bb.z1 - T.bb.z0 + 400);
    let bd = 1e18; for (let i = 0; i < T.N; i += 4) bd = Math.min(bd, (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2);
    const d = Math.sqrt(bd); if (d < minD || d > maxD) continue;
    if (avoid && avoid.some(a => Math.hypot(a.x - x, a.z - z) < a.r)) continue;
    const sc = d + rnd() * 20; if (sc > bestScore) { bestScore = sc; best = { x, z, d }; }
  }
  return best;
}
function buildCity(W, T, opt) {
  const U = T.def.urban, night = opt.tod === 'night', rnd = mulberry32(hashStr(T.def.id + 'city'));
  const N = T.N, q = qv('city');
  CITY.anim = [];
  const nearInfo = (x, z) => { let bd = 1e18, bi = 0; for (let i = 0; i < N; i += 3) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return [Math.sqrt(bd), bi]; };
  const avoid = LIFE.stands.map(s => ({ x: s.x, z: s.z, r: (s.len || 80) / 2 + 12 }));
  const bp = sampleAt(T, 0); avoid.push({ x: bp.x + bp.nx * (T.pitLat + 14), z: bp.z + bp.nz * (T.pitLat + 14), r: 60 });
  // ---- monumento ----
  const lm = U.landmark ? freeSpot(T, U.landmark === 'harbour' ? 60 : 90, U.landmark === 'harbour' ? 400 : 320, rnd, avoid) : null;
  if (lm) { avoid.push({ x: lm.x, z: lm.z, r: U.landmark === 'harbour' ? lm.d - 20 : 120 }); buildLandmark(W, U.landmark, lm, night, T); }
  // ---- edificios junto a la pista ----
  const max = Math.round(900 * q), dummy = new THREE.Object3D(), col = new THREE.Color();
  const geo = BOX.clone(); geo.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, buildingMaterial(U.look, night), max); mesh.userData.audit = 'edificio';
  mesh.castShadow = qv('treeShadow'); mesh.receiveShadow = true;
  const placed = [], cell = 60, hash = new Map(), hk = (x, z) => Math.floor(x / cell) + ':' + Math.floor(z / cell);
  const fits = (x, z, r) => { const cx = Math.floor(x / cell), cz = Math.floor(z / cell); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const arr = hash.get((cx + a) + ':' + (cz + b)); if (arr) for (const o of arr) if (Math.hypot(o.x - x, o.z - z) < (o.r + r) * 0.78) return false; } return true; };
  const palette = U.look === 'neon' ? ['#4a2a6a', '#22375e', '#5e2140', '#2c2c36', '#6a5420', '#1f4f58', '#6b2a24', '#3a3a48']
    : U.look === 'modern' ? ['#dfe6ee', '#c4d1de', '#e9eef2', '#b8c6d4', '#d6dde4', '#a9bccd']
      : ['#f3e3c8', '#efd2b5', '#e8c9a4', '#f5eadb', '#e3b99a', '#d9cbb8', '#f0dcc0'];
  let n = 0;
  for (let row = 0; row < U.rows && n < max; row++) {
    for (let s0 = 0; s0 < T.L && n < max; s0 += 22 + row * 6) {
      for (const side of [-1, 1]) {
        if (n >= max) break;
        const p = sampleAt(T, s0 + rnd() * 8), wall = side > 0 ? T.wr[p.i] : T.wl[p.i];
        let wAl = 14 + rnd() * 20, dep = 12 + rnd() * 16; const hr = U.h, tall = row / Math.max(1, U.rows - 1);
        const hgt = hr[0] + (hr[1] - hr[0]) * Math.pow(rnd(), 1.6 - tall * 0.8) * (0.6 + tall * 0.4);
        const dist = wall + 7 + row * 36 + dep / 2 + rnd() * 5;
        const x = p.x + p.nx * side * dist, z = p.z + p.nz * side * dist;
        // las 4 esquinas y el centro tienen que quedar fuera de la pista y sus muros
        const okCorner = (ax, az) => { const [dd, ii] = nearInfo(ax, az); return dd > Math.max(T.wl[ii], T.wr[ii]) + 2.5; };
        let clear = false;
        for (let tryN = 0; tryN < 2 && !clear; tryN++) {
          clear = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].every(([a, b]) => okCorner(x + p.tx * a * wAl / 2 + p.nx * b * dep / 2, z + p.tz * a * wAl / 2 + p.nz * b * dep / 2));
          if (!clear) { wAl *= 0.6; dep *= 0.7; }
        }
        const r = Math.hypot(wAl, dep) / 2, bi = nearInfo(x, z)[1];
        CITY.rej = CITY.rej || [0, 0, 0];
        if (!clear) { CITY.rej[0]++; continue; }
        if (avoid.some(a => Math.hypot(a.x - x, a.z - z) < a.r + r)) { CITY.rej[1]++; continue; }
        if (!fits(x, z, r)) { CITY.rej[2]++; continue; }
        let gMin = T.y[bi] - 0.5; if (T.groundY) for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) gMin = Math.min(gMin, T.groundY(x + p.tx * a * wAl / 2 + p.nx * b * dep / 2, z + p.tz * a * wAl / 2 + p.nz * b * dep / 2) - 0.3);
        dummy.position.set(x, gMin, z); dummy.rotation.set(0, Math.atan2(p.tx, p.tz), 0); dummy.scale.set(dep, hgt + 0.5 + (T.y[bi] - 0.5 - gMin), wAl); dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix); col.set(palette[(rnd() * palette.length) | 0]); if (night) col.multiplyScalar(U.look === 'neon' ? 0.55 : 0.32); mesh.setColorAt(n, col); n++;
        const o = { x, z, r }; const key = hk(x, z); if (!hash.has(key)) hash.set(key, []); hash.get(key).push(o); placed.push(o);
      }
    }
  }
  CITY.stats = { n, max }; mesh.count = n; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; W.add(mesh);
  // ---- skyline lejano ----
  const sky = new THREE.InstancedMesh(geo, buildingMaterial(U.look, night), Math.round(320 * q));
  const cx = (T.bb.x0 + T.bb.x1) / 2, cz = (T.bb.z0 + T.bb.z1) / 2, ext = Math.max(T.bb.x1 - T.bb.x0, T.bb.z1 - T.bb.z0) / 2;
  let m = 0;
  for (let k = 0; k < sky.count * 3 && m < sky.count; k++) {
    const a = rnd() * Math.PI * 2, R = ext + 350 + rnd() * 900, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
    const [d] = nearInfo(x, z); if (d < 200) continue;
    const hgt = U.h[0] + (U.h[1] * 1.6 - U.h[0]) * Math.pow(rnd(), 1.4);
    dummy.position.set(x, -2, z); dummy.rotation.set(0, rnd() * 3, 0); dummy.scale.set(20 + rnd() * 30, hgt, 20 + rnd() * 30); dummy.updateMatrix();
    sky.setMatrixAt(m, dummy.matrix); col.set(palette[(rnd() * palette.length) | 0]).multiplyScalar(night ? 0.25 : 0.85); sky.setColorAt(m, col); m++;
  }
  sky.count = m; if (sky.instanceColor) sky.instanceColor.needsUpdate = true; W.add(sky);
  // ---- faroles ----
  const poleG = mergeGeos([{ geo: new THREE.CylinderGeometry(0.12, 0.16, 9, 6), m: M4(0, 4.5, 0) }, { geo: BOX, m: M4(0, 8.9, -1.1, 0, 0, 0, 0.12, 0.12, 2.4) }]);
  const headG = BOX.clone(); headG.translate(0, 0, 0);
  const lamps = Math.round(T.L / 45 * 2);
  const poles = new THREE.InstancedMesh(poleG, new THREE.MeshLambertMaterial({ color: '#4a4f57' }), lamps); poles.userData.audit = 'farol';
  const heads = new THREE.InstancedMesh(headG, new THREE.MeshBasicMaterial({ color: night ? '#fff1c8' : '#d8dde2' }), lamps);
  let l = 0;
  for (let s0 = 0; s0 < T.L; s0 += 45) for (const side of [-1, 1]) {
    const p = sampleAt(T, s0), i = p.i;
    if (side > 0 && (s0 > T.pitIn - 30 || s0 < T.pitOut + 30)) continue;
    if ((side > 0 ? T.roomR[i] : T.roomL[i]) < (side > 0 ? T.wr[i] : T.wl[i]) + 3.5) continue;
    const d = (side > 0 ? T.wr[i] : T.wl[i]) + 2.6, x = p.x + p.nx * side * d, z = p.z + p.nz * side * d;
    const ly = T.groundY ? T.groundY(x, z) : p.y;
    dummy.position.set(x, ly, z); dummy.rotation.set(0, Math.atan2(p.nx * side, p.nz * side), 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); poles.setMatrixAt(l, dummy.matrix);
    dummy.position.set(x - p.nx * side * 2.2, ly + 8.8, z - p.nz * side * 2.2); dummy.scale.set(0.5, 0.18, 0.9); dummy.updateMatrix(); heads.setMatrixAt(l, dummy.matrix);
    l++;
  }
  poles.count = heads.count = l; W.add(poles); W.add(heads);
}
function buildLandmark(W, type, at, night, T) {
  const y = -0.4;
  if (type === 'sphere') {
    // esfera gigante con pantalla LED animada
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding;
    const m = new THREE.Mesh(new THREE.SphereGeometry(48, 48, 32), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(at.x, y + 42, at.z); W.add(m);
    let t = 0;
    CITY.anim.push(dt => {
      t += dt; if ((t * 8 | 0) === (CITY.lastS || -1)) return; CITY.lastS = t * 8 | 0;
      const g = cv.getContext('2d'), mode = Math.floor(t / 6) % 4;
      if (mode === 0) { const gr = g.createLinearGradient(0, 0, 512, 0); for (let k = 0; k <= 6; k++) gr.addColorStop(k / 6, `hsl(${(k * 60 + t * 40) % 360},90%,55%)`); g.fillStyle = gr; g.fillRect(0, 0, 512, 256); }
      else if (mode === 1) { g.fillStyle = '#0a1a3a'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#e10600'; g.font = 'bold 70px Arial Black, Arial'; g.textAlign = 'center'; g.fillText('F1 · LAS VEGAS', (t * 120) % 1024 - 256, 150); g.fillText('F1 · LAS VEGAS', (t * 120) % 1024 + 256, 150); }
      else if (mode === 2) { g.fillStyle = '#ffd400'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#111'; for (const cx of [128, 384]) { g.beginPath(); g.arc(cx - 25, 110, 12, 0, 7); g.arc(cx + 25, 110, 12, 0, 7); g.fill(); g.lineWidth = 9; g.beginPath(); g.arc(cx, 130, 45, 0.2, Math.PI - 0.2); g.stroke(); } }
      else { for (let x = 0; x < 512; x += 32) for (let yy = 0; yy < 256; yy += 32) { g.fillStyle = ((x + yy) / 32 + (t * 4 | 0)) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x, yy, 32, 32); } }
      tex.needsUpdate = true;
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(30, 34, 10, 24), new THREE.MeshLambertMaterial({ color: '#2b2d33' })); base.position.set(at.x, y + 5, at.z); W.add(base);
  } else if (type === 'wheel') {
    // noria de observación
    const g = new THREE.Group(); g.position.set(at.x, y, at.z); W.add(g);
    const steel = new THREE.MeshStandardMaterial({ color: '#dfe4ea', roughness: 0.4, metalness: 0.6, emissive: night ? '#3a5fff' : '#000', emissiveIntensity: 0.4 });
    for (const sx of [-6, 6]) { const leg = new THREE.Mesh(BOX, steel); leg.scale.set(2, 90, 2); leg.position.set(sx, 45, 0); leg.rotation.z = sx > 0 ? -0.2 : 0.2; g.add(leg); }
    const rot = new THREE.Group(); rot.position.y = 92; g.add(rot);
    rot.add(new THREE.Mesh(new THREE.TorusGeometry(75, 1.2, 8, 96), steel));
    const capM = new THREE.MeshStandardMaterial({ color: '#cfe8ff', roughness: 0.1, metalness: 0.3, emissive: night ? '#88aaff' : '#000', emissiveIntensity: 0.6 });
    for (let k = 0; k < 28; k++) {
      const a = k / 28 * Math.PI * 2, sp = new THREE.Mesh(BOX, steel); sp.scale.set(0.4, 75, 0.4); sp.position.set(Math.cos(a) * 37.5, Math.sin(a) * 37.5, 0); sp.rotation.z = a - Math.PI / 2; rot.add(sp);
      const c = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 6), capM); c.scale.set(1.4, 0.9, 0.9); c.position.set(Math.cos(a) * 77, Math.sin(a) * 77, 0); rot.add(c);
    }
    g.rotation.y = Math.random() * 3;
    rot.userData.dyn = true; CITY.anim.push(dt => { rot.rotation.z += dt * 0.02; });
  } else if (type === 'stadium') {
    // estadio ovalado con público
    const g = new THREE.Group(); g.position.set(at.x, y, at.z); W.add(g);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(95, 70, 30, 48, 1, true), new THREE.MeshLambertMaterial({ map: TEX.crowd, side: THREE.DoubleSide }));
    TEX.crowd.repeat && ring.material.map.repeat.set(1, 1); ring.scale.set(1.35, 1, 1); ring.position.y = 15; g.add(ring);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(96, 2.5, 6, 64), new THREE.MeshLambertMaterial({ color: '#f2a900' })); rim.rotation.x = Math.PI / 2; rim.scale.set(1.35, 1, 1); rim.position.y = 31; g.add(rim);
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(98, 98, 32, 48, 1, true), new THREE.MeshLambertMaterial({ color: '#d7dbe0', side: THREE.DoubleSide })); outer.scale.set(1.35, 1, 1); outer.position.y = 16; g.add(outer);
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(110, 50), new THREE.MeshLambertMaterial({ color: '#2f8f3a' })); pitch.rotation.x = -Math.PI / 2; pitch.position.y = 0.6; g.add(pitch);
    for (const k of [0, 1, 2, 3]) { const a = k * Math.PI / 2 + 0.6, lt = new THREE.Mesh(BOX, new THREE.MeshLambertMaterial({ color: '#555' })); lt.scale.set(1.5, 55, 1.5); lt.position.set(Math.cos(a) * 125, 27, Math.sin(a) * 95); g.add(lt); }
  } else if (type === 'flame') {
    // tres torres con forma de llama
    const glass = new THREE.MeshStandardMaterial({ color: '#7fa6c9', roughness: 0.15, metalness: 0.7, emissive: night ? '#ff5a00' : '#000', emissiveIntensity: night ? 0.7 : 0 });
    [[0, 0, 190], [70, 30, 160], [-60, 45, 150]].forEach(([dx, dz, hh]) => {
      const g = new THREE.ConeGeometry(26, hh, 24, 8); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const yy = p.getY(i) / hh + 0.5; p.setX(i, p.getX(i) * (0.55 + 0.45 * Math.sin(yy * Math.PI * 0.95))); p.setZ(i, p.getZ(i) * (0.55 + 0.45 * Math.sin(yy * Math.PI * 0.95)) + yy * yy * 18); }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, glass); m.position.set(at.x + dx, y + hh / 2 + 20, at.z + dz); W.add(m);
    });
    if (night) { let t = 0; glass.userData.dyn = true; CITY.anim.push(dt => { t += dt; glass.emissive.setHSL(0.04 + 0.03 * Math.sin(t * 2), 1, 0.45); }); }
  } else if (type === 'harbour') {
    // puerto: agua y yates
    const R = Math.max(40, at.d - 25);
    const water = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshStandardMaterial({ color: '#1f5f86', roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.95 }));
    water.rotation.x = -Math.PI / 2; water.position.set(at.x, -0.2, at.z); W.add(water);
    const hull = new THREE.MeshStandardMaterial({ color: '#f7f7f7', roughness: 0.3 }), deck = new THREE.MeshStandardMaterial({ color: '#2b3a4a', roughness: 0.2, metalness: 0.4 });
    const rnd = mulberry32(7);
    for (let k = 0; k < 16; k++) {
      const a = rnd() * Math.PI * 2, r = R * (0.25 + rnd() * 0.65), L = 18 + rnd() * 30;
      const g = new THREE.Group(); g.position.set(at.x + Math.cos(a) * r, 0.6, at.z + Math.sin(a) * r); g.rotation.y = rnd() * 6; W.add(g);
      const h = new THREE.Mesh(BOX, hull); h.scale.set(L * 0.28, 2.4, L); g.add(h);
      const d1 = new THREE.Mesh(BOX, deck); d1.scale.set(L * 0.22, 2, L * 0.55); d1.position.set(0, 2.2, -L * 0.05); g.add(d1);
      const d2 = new THREE.Mesh(BOX, hull); d2.scale.set(L * 0.18, 1.6, L * 0.32); d2.position.set(0, 3.9, -L * 0.1); g.add(d2);
      g.userData.dyn = true; CITY.anim.push(dt => { g.position.y = 0.6 + Math.sin(performance.now() / 1300 + k) * 0.12; });
    }
  }
}
function updateCity(dt) { for (const f of CITY.anim) f(dt); }
