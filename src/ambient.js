/* =========================================================================
   AMBIENTE DE CARRERA: pantallas gigantes, grúas de rescate, ceremonia de grilla,
   la ola y flashes en las tribunas, paraguas con lluvia, autos de servicio,
   goma en la pista, fotógrafos y humo de largada
   ========================================================================= */
const AMB = { screens: [], cranes: new Map(), grid: null, flashes: null, umbrellas: null, marbles: null, rubber: null, parked: [], wave: { on: 0, next: 50, t: 0 } };

// distancia libre a la pista (borde del muro más cercano)
function ambClear(T, x, z, minD) {
  let bd = 1e18, bi = 0;
  for (let i = 0; i < T.N; i += 3) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  return Math.sqrt(bd) - Math.max(T.wl[bi], T.wr[bi]) > minD;
}
function buildAmbient(W, T, env) {
  AMB.screens = []; AMB.cranes = new Map(); AMB.grid = null; AMB.parked = []; AMB.T = T; AMB.W = W; AMB.wave = { on: 0, next: 45 + Math.random() * 40, t: 0 };
  const tries = [buildBigScreens, buildParkedService, buildMarbles, buildPhotographers, buildCrowdExtras];
  for (const f of tries) { try { f(W, T, env || {}); } catch (e) { console.warn('ambiente', f.name, e); } }
}

/* ---------- pantallas gigantes con la transmisión de tiempos ---------- */
function buildBigScreens(W, T) {
  const cands = [T.L - 280, T.L * 0.5];
  if (T.corners.length) { const c = T.corners[Math.floor(T.corners.length * 0.5)]; cands[1] = c.s - 60; if (T.corners.length > 4) cands.push(T.corners[Math.floor(T.corners.length * 0.25)].s - 60); }
  const legM = new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.6, metalness: 0.5 }), frameM = new THREE.MeshStandardMaterial({ color: '#111216', roughness: 0.5 });
  for (const s0 of cands) {
    let placed = false;
    for (const side of [1, -1]) {
      if (placed) break;
      for (const extra of [12, 18, 26]) {
        const p = sampleAt(T, s0), wall = side > 0 ? T.wr[p.i] : T.wl[p.i], out = wall + extra;
        const cx = p.x + p.nx * side * out, cz = p.z + p.nz * side * out;
        let ok = true;
        for (const a of [-7, 0, 7]) for (const o of [out - 1.5, out + 2]) { const x = p.x + p.tx * a + p.nx * side * o, z = p.z + p.tz * a + p.nz * side * o; if (!ambClear(T, x, z, 6)) ok = false; }
        if (ok && LIFE.stands.some(st => Math.hypot(st.x - cx, st.z - cz) < (st.len || 60) / 2 + 12)) ok = false;
        if (ok && AMB.screens.some(S => Math.hypot(S.x - cx, S.z - cz) < 120)) ok = false;
        if (ok && T.def.urban && GFX.groundY && Math.abs(GFX.groundY(cx, cz) - p.y) > 3) ok = false;
        if (!ok) continue;
        const gy = GFX.groundY ? GFX.groundY(cx, cz) : p.y - 0.5;
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 288;
        const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
        const grp = new THREE.Group(); grp.position.set(cx, gy, cz); grp.rotation.y = Math.atan2(-p.nx * side, -p.nz * side);
        const H = Math.max(6.5, p.y - gy + 6.5);
        for (const lx of [-4, 4]) { const leg = new THREE.Mesh(BOX, legM); leg.scale.set(0.45, H, 0.45); leg.position.set(lx, H / 2, -0.4); leg.castShadow = true; grp.add(leg); }
        const fr = new THREE.Mesh(BOX, frameM); fr.scale.set(11.8, 7, 0.5); fr.position.set(0, H + 3.2, -0.3); fr.castShadow = true; grp.add(fr);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(11, 6.2), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(0, H + 3.2, 0.0); grp.add(scr);
        grp.userData.audit = 'pantalla';
        W.add(grp);
        const S = { cv, g: cv.getContext('2d'), tex, x: cx, z: cz, t: 0, page: 0 };
        AMB.screens.push(S); drawScreen(S, null, T); placed = true; break;
      }
    }
  }
}
function drawScreen(S, race, T) {
  const g = S.g, w = 512, h = 288;
  g.fillStyle = '#05070b'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e10600'; g.fillRect(0, 0, w, 34); g.fillStyle = '#fff'; g.font = 'bold 22px Arial'; g.textBaseline = 'middle';
  g.fillText('F1 · EN VIVO', 12, 18); g.textAlign = 'right'; g.fillText(T ? T.def.name.slice(0, 26) : '', w - 12, 18); g.textAlign = 'left';
  if (!race) { g.font = 'bold 34px Arial'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(T ? T.def.gp : 'Gran Premio', w / 2, h / 2); g.textAlign = 'left'; S.tex.needsUpdate = true; return; }
  if (race.vsc) {
    const red = race.vsc.red, sc = race.vsc.sc;
    g.fillStyle = red ? '#d71920' : '#ffd400'; g.fillRect(0, 34, w, h - 34);
    g.fillStyle = red ? '#fff' : '#111'; g.font = 'bold 64px Arial'; g.textAlign = 'center'; g.fillText(red ? 'BANDERA ROJA' : sc ? 'SAFETY CAR' : 'VSC', w / 2, h / 2 + 10); g.textAlign = 'left';
    S.tex.needsUpdate = true; return;
  }
  const o = race.order || race.cars;
  if (race.mode !== 'race') {
    const p = race.player; g.font = 'bold 30px Arial'; g.fillStyle = '#fff'; g.fillText(race.mode === 'tt' ? 'CONTRARRELOJ' : 'CLASIFICACIÓN', 16, 70);
    g.font = 'bold 26px Arial'; g.fillStyle = '#c084fc'; g.fillText(p && fin(p.bestLap) ? 'Mejor vuelta ' + fmtT(p.bestLap) : 'Sin tiempo todavía', 16, 120);
    S.tex.needsUpdate = true; return;
  }
  // tabla de posiciones (10 por página, alterna)
  const lead = o[0]; g.font = 'bold 18px Arial'; g.fillStyle = '#9aa4ae';
  g.fillText(race.state === 'run' && lead ? `VUELTA ${Math.max(1, Math.min(lead.lap, race.laps))}/${race.laps}` : race.state === 'formation' ? 'VUELTA DE FORMACIÓN' : 'GRILLA DE LARGADA', 14, 52);
  const from = S.page * 10, rows = o.slice(from, from + 10);
  rows.forEach((c, k) => {
    const y = 76 + k * 21; g.fillStyle = k % 2 ? '#0d1118' : '#121722'; g.fillRect(8, y - 10, w - 16, 20);
    g.fillStyle = c.team.c1; g.fillRect(48, y - 8, 5, 16);
    g.fillStyle = c.isPlayer ? '#ffd400' : '#fff'; g.font = 'bold 16px Arial'; g.fillText(String(from + k + 1), 16, y); g.fillText(c.driver.short.toUpperCase(), 62, y);
    g.textAlign = 'right'; g.fillStyle = c.retired ? '#ef4444' : '#cfd6de';
    const gap = c.retired ? 'OUT' : c.pit ? 'PIT' : from + k === 0 ? 'LÍDER' : (lead && lead.progress - c.progress > race.T.L) ? '+' + Math.floor((lead.progress - c.progress) / race.T.L) + ' V' : (c.gap != null && lead.gap != null ? '+' + Math.max(0, c.gap - lead.gap).toFixed(1) : '');
    g.fillText(gap, w - 70, y); g.fillStyle = COMPOUNDS[c.tyre] ? COMPOUNDS[c.tyre].color : '#fff'; g.fillText(c.tyre, w - 20, y); g.textAlign = 'left';
  });
  S.tex.needsUpdate = true;
}

/* ---------- Safety Car y auto médico esperando al final del pit lane ---------- */
function buildParkedService(W, T) {
  const medTex = canvasTex(512, 96, (cx, w, h) => { cx.fillStyle = '#f2f4f6'; cx.fillRect(0, 0, w, h); cx.fillStyle = '#e10600'; cx.fillRect(0, h * 0.66, w, h * 0.12); cx.fillStyle = '#1f5fbf'; cx.font = 'bold 44px Arial Black, Arial'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('MEDICAL CAR', w / 2, h * 0.36); });
  for (const [d, kind] of [[144, 'sc'], [154, 'med']]) {
    const s = (T.pitIn + d) % T.L, p = sampleAt(T, s), m = makeSafetyCar(false);
    if (kind === 'med') {
      const sideM = new THREE.MeshStandardMaterial({ map: medTex, roughness: 0.35, metalness: 0.3 }), white = new THREE.MeshStandardMaterial({ color: '#f2f4f6', roughness: 0.35, metalness: 0.3 });
      m.traverse(o => { if (Array.isArray(o.material)) o.material = [sideM, sideM, white, white, white, white]; else if (o.material && o.material.color && o.material.metalness > 0.5 && o.material.roughness < 0.35 && o.material.color.r > 0.3) o.material = white; });
      for (const L of m.userData.lamps) L.color.set('#3a8bff');
    }
    const lat = T.pitLat + 6.2;
    m.position.set(p.x + p.nx * lat, p.y, p.z + p.nz * lat); m.rotation.y = Math.atan2(p.tx, p.tz);
    W.add(m); AMB.parked.push({ m, kind });
  }
}

/* ---------- goma en la trazada y "bolitas" de goma fuera de la línea (aparecen con las vueltas) ---------- */
function buildMarbles(W, T) {
  const tex = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 140; k++) { const cx = Math.random() * w, cy = Math.random() * h; for (let j = 0; j < 4; j++) { g.fillStyle = `rgba(16,14,12,${(0.55 + Math.random() * 0.45).toFixed(2)})`; g.beginPath(); g.arc(cx + (Math.random() - 0.5) * 10, cy + (Math.random() - 0.5) * 10, 1.6 + Math.random() * 2.6, 0, 7); g.fill(); } } }, true);
  const pos = [], uv = [], idx = [];
  const strip = (s0, s1, latA, latB) => {
    const b = pos.length / 3; let n = 0;
    for (let s = s0; s <= s1; s += 4) {
      const q = sampleAt(T, s), a = latA(q), c = latB(q); if (c - a < 0.3) continue;
      pos.push(q.x + q.nx * a, q.y + 0.016, q.z + q.nz * a, q.x + q.nx * c, q.y + 0.016, q.z + q.nz * c);
      uv.push(0, (s - s0) / 3.5, (c - a) / 3.5, (s - s0) / 3.5);
      if (n) { const k = b + (n - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      n++;
    }
  };
  for (const c of T.corners) {
    strip(c.s - 40, c.s + 70, q => q.rl + 2.3, q => T.hw[q.i] - 0.3);
    strip(c.s - 40, c.s + 70, q => -T.hw[q.i] + 0.3, q => q.rl - 2.3);
  }
  if (pos.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.renderOrder = 1; m.visible = false; W.add(m); AMB.marbles = m;
  }
  AMB.rubber = null; // la goma sobre la trazada ya la dibuja el circuito
}

/* ---------- fotógrafos con chaleco naranja en las curvas ---------- */
function buildPhotographers(W, T) {
  const vest = '#ff7a00', camM = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.4, metalness: 0.4 });
  const lensG = new THREE.CylinderGeometry(0.07, 0.09, 0.45, 10); lensG.rotateX(Math.PI / 2);
  let n = 0;
  T.corners.forEach((c, k) => {
    if (k % 3 !== 1 || n >= 8) return;
    const p = sampleAt(T, c.s + 15), side = T.roomR[p.i] - T.wr[p.i] > T.roomL[p.i] - T.wl[p.i] ? 1 : -1;
    const wall = side > 0 ? T.wr[p.i] : T.wl[p.i], room = side > 0 ? T.roomR[p.i] : T.roomL[p.i];
    if (room - wall < 2.4) return;
    for (const a of [-1.4, 1.4]) {
      const d = wall + 1.5, x = p.x + p.nx * side * d + p.tx * a, z = p.z + p.nz * side * d + p.tz * a;
      if (LIFE.stands.some(st => Math.hypot(st.x - x, st.z - z) < (st.len || 60) / 2 + 6)) continue;
      const ni = nearestIdx(T, x, z); if (ni >= 0) { const sl2 = (x - T.x[ni]) * T.nx[ni] + (z - T.z[ni]) * T.nz[ni]; if (Math.abs(sl2) <= (sl2 > 0 ? T.wr[ni] : T.wl[ni]) + 0.6) continue; if (Math.abs(T.y[ni] - p.y) > 1) continue; }
      const gy = GFX.groundY ? GFX.groundY(x, z) : p.y;
      if (gy > p.y + 1.2) continue;
      const per = makePerson(vest, false, SKIN[(k + n) % SKIN.length]); per.position.set(x, gy, z);
      per.rotation.y = Math.atan2(-p.nx * side, -p.nz * side) + (a > 0 ? -0.5 : 0.5);
      const cam = new THREE.Group(); const body = new THREE.Mesh(BOX, camM); body.scale.set(0.16, 0.13, 0.13); cam.add(body); const lens = new THREE.Mesh(lensG, camM); lens.position.z = 0.28; cam.add(lens);
      cam.position.set(0, 1.62, 0.2); per.add(cam);
      per.userData.audit = 'fotógrafo'; W.add(per); n++;
    }
  });
}

/* ---------- público: la ola, flashes de cámaras y paraguas cuando llueve ---------- */
function buildCrowdExtras(W, T, env) {
  const P = (LIFE.crowdPos || []).concat(LIFE.fanPos || []);
  AMB.flashes = null; AMB.umbrellas = null;
  if (!P.length) return;
  // flashes
  const FN = 140, fg = new THREE.BufferGeometry(), fp = new Float32Array(FN * 3).fill(-9999);
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const fm = new THREE.PointsMaterial({ color: '#ffffff', size: 1.4, map: TEX.soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const fpts = new THREE.Points(fg, fm); fpts.frustumCulled = false; W.add(fpts);
  AMB.flashes = { pts: fpts, p: fp, life: new Float32Array(FN), n: FN, head: 0, src: P };
  // paraguas (solo se ven si llueve)
  const ug = new THREE.ConeGeometry(0.62, 0.28, 8, 1, true); ug.translate(0, 1.95, 0);
  const cols = ['#e10600', '#1e88e5', '#ffd400', '#111111', '#43a047', '#ffffff', '#8e24aa', '#ff8000'];
  const pick = P.filter((_, k) => k % 2 === 0).slice(0, 1600);
  const um = new THREE.InstancedMesh(ug, new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), Math.max(1, pick.length));
  const d = new THREE.Object3D(), col = new THREE.Color();
  pick.forEach((q, k) => { d.position.set(q[0], q[1] - 1.0, q[2]); d.rotation.set((k % 5 - 2) * 0.06, k, 0); d.scale.setScalar(1); d.updateMatrix(); um.setMatrixAt(k, d.matrix); col.set(cols[k % cols.length]).convertSRGBToLinear(); um.setColorAt(k, col); });
  um.count = pick.length; if (um.instanceColor) um.instanceColor.needsUpdate = true; um.frustumCulled = false; um.visible = (env.rain || 0) > 0.25; W.add(um);
  AMB.umbrellas = um;
}

/* ---------- ceremonia de grilla: mecánicos y sombrillas alrededor de cada auto ---------- */
function buildGridCeremony(race) {
  clearGridCeremony();
  if (!GFX.world || race.mode !== 'race') return;
  const T = race.T, grp = new THREE.Group(); GFX.world.add(grp);
  const umG = new THREE.ConeGeometry(1.15, 0.45, 10, 1, true), poleG = new THREE.CylinderGeometry(0.025, 0.025, 2.1, 5);
  const poleM = new THREE.MeshStandardMaterial({ color: '#d0d0d0', metalness: 0.6, roughness: 0.4 });
  const blanketM = new THREE.MeshStandardMaterial({ color: '#202020', roughness: 0.9 });
  for (const c of race.cars) {
    if (c.gridS == null) continue;
    const q = sampleAt(T, c.gridS), lat = c.gridLat, fx = q.tx, fz = q.tz, nx = q.nx, nz = q.nz;
    const at = (along, side) => [q.x + nx * (lat + side) + fx * along, q.y, q.z + nz * (lat + side) + fz * along];
    const face = (x, z) => Math.atan2(c.x - x, c.z - z);
    const spots = [[1.75, 1.8], [-1.65, -1.8], [0.2, -1.6]];
    spots.forEach(([al, sd], k) => {
      const [x, y, z] = at(al, sd); const per = makePerson(k === 2 ? '#f2f2f2' : c.team.c1, false, SKIN[(c.id * 3 + k) % SKIN.length]);
      per.position.set(x, y, z); per.rotation.y = face(x, z); grp.add(per);
      if (k === 2) { // sombrilla sobre el cockpit
        const um = new THREE.Mesh(umG, new THREE.MeshStandardMaterial({ color: c.team.c1, roughness: 0.6, side: THREE.DoubleSide })); const [ux, , uz] = at(-0.2, 0);
        um.position.set(ux, y + 2.25, uz); grp.add(um);
        const pole = new THREE.Mesh(poleG, poleM); pole.position.set((x + ux) / 2, y + 1.2, (z + uz) / 2); pole.rotation.z = 0.35 * Math.sign(sd); pole.rotation.y = Math.atan2(nx, nz); grp.add(pole);
      }
    });
    // mantas térmicas en las cuatro ruedas
    for (const [al, sd] of [[1.6, 0.85], [1.6, -0.85], [-1.55, 0.85], [-1.55, -0.85]]) { const [x, y, z] = at(al, sd); const b = new THREE.Mesh(BOX, blanketM); b.scale.set(0.42, 0.72, 0.72); b.position.set(x, y + 0.36, z); b.rotation.y = Math.atan2(fx, fz); grp.add(b); }
  }
  AMB.grid = { grp, race };
}
function clearGridCeremony() { if (AMB.grid && AMB.grid.grp.parent) AMB.grid.grp.parent.remove(AMB.grid.grp); AMB.grid = null; }

/* ---------- grúa que retira los autos abandonados ---------- */
function makeCrane() {
  const g = new THREE.Group(), y = new THREE.MeshStandardMaterial({ color: '#ffc21a', roughness: 0.5, metalness: 0.2 }), dk = new THREE.MeshStandardMaterial({ color: '#25272b', roughness: 0.6 });
  const box = (m, sx, sy, sz, x, yy, z) => { const o = new THREE.Mesh(BOX, m); o.scale.set(sx, sy, sz); o.position.set(x, yy, z); o.castShadow = true; g.add(o); return o; };
  box(y, 2.4, 1.2, 6.2, 0, 1.1, 0); box(y, 2.3, 1.4, 1.8, 0, 2.3, 2.1); box(dk, 2.0, 0.7, 0.1, 0, 2.5, 3.0);
  const wg = new THREE.CylinderGeometry(0.5, 0.5, 0.4, 12); wg.rotateZ(Math.PI / 2);
  for (const [x, z] of [[1.2, 2.1], [-1.2, 2.1], [1.2, -1.6], [-1.2, -1.6]]) { const w = new THREE.Mesh(wg, dk); w.position.set(x, 0.5, z); g.add(w); }
  const bg = new THREE.BoxGeometry(0.35, 0.35, 1); bg.translate(0, 0, 0.5);
  const boom = new THREE.Mesh(bg, y); boom.castShadow = true; g.add(boom);
  const cg = new THREE.BoxGeometry(0.05, 1, 0.05); cg.translate(0, -0.5, 0);
  const cable = new THREE.Mesh(cg, dk); g.add(cable);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff9a00' })); beacon.position.set(0, 3.1, 2.1); g.add(beacon);
  g.userData = { boom, cable, beacon };
  return g;
}
function updateRecovery(race, dt) {
  if (!race || race.mode !== 'race' || !GFX.world) return;
  const T = race.T;
  for (const c of race.cars) {
    if (!c.retired || c.isPlayer || c.finished) continue;
    const m = GFX.cars.get(c); if (!m) continue;
    let R = AMB.cranes.get(c);
    if (!R) { R = { t0: race.time, crane: null, done: false }; AMB.cranes.set(c, R); }
    const age = race.time - R.t0;
    if (R.done) { m.visible = false; continue; }
    if (age > 5 && !R.crane) {
      const q = sampleAt(T, c.s), side = c.lat >= 0 ? 1 : -1, wall = side > 0 ? T.wr[q.i] : T.wl[q.i];
      const d = wall + 4.2, x = q.x + q.nx * side * d, z = q.z + q.nz * side * d, gy = GFX.groundY ? GFX.groundY(x, z) : q.y;
      const cr = makeCrane(); cr.position.set(x, Math.min(gy, q.y + 0.5), z); cr.rotation.y = Math.atan2(q.tx, q.tz); GFX.world.add(cr); cr.updateMatrixWorld(true);
      R.crane = cr; R.base = new THREE.Vector3(c.x, (c.y || 0), c.z); R.out = new THREE.Vector3(x, cr.position.y, z);
    }
    if (R.crane) {
      const u = R.crane.userData, lift = smooth01(9, 14, age), swing = smooth01(14, 18, age);
      const car = R.base.clone(); car.y += lift * 3.6 + swing * 0.6; car.lerp(new THREE.Vector3(R.out.x, car.y, R.out.z), swing * 0.75);
      if (age > 9) { m.position.copy(car); m.rotation.z = Math.sin(age * 1.3) * 0.04 * lift; }
      // pluma desde la parte trasera del camión hasta arriba del auto
      const base = new THREE.Vector3(0, 2.0, -2.2).applyMatrix4(R.crane.matrixWorld), tip = car.clone(); tip.y += 4.8;
      const inv = new THREE.Matrix4().copy(R.crane.matrixWorld).invert(), lb = base.clone().applyMatrix4(inv), lt = tip.clone().applyMatrix4(inv);
      u.boom.position.copy(lb); u.boom.lookAt(lt.clone().applyMatrix4(R.crane.matrixWorld)); u.boom.scale.z = Math.max(1, lb.distanceTo(lt));
      u.cable.position.copy(lt); u.cable.scale.y = Math.max(0.3, 4.8 - 1.2);
      u.beacon.visible = (race.time * 3) % 1 < 0.5;
      if (age > 19) { m.visible = false; R.done = true; }
      if (age > 26 && R.crane.parent) { R.crane.parent.remove(R.crane); }
    }
  }
}

/* ---------- actualización por cuadro ---------- */
function updateAmbient(race, dt, cam) {
  if (!race) return;
  const night = !!GFX.night || (GFX.wxBase && GFX.wxBase.tod === 'night');
  // pantallas: cada 1 s, alternando páginas de la tabla
  for (const S of AMB.screens) { S.t -= dt; if (S.t <= 0) { S.t = 1; S.flip = (S.flip || 0) + 1; if (S.flip % 6 === 0) S.page = S.page ? 0 : 1; if ((race.order || race.cars).length <= 10) S.page = 0; drawScreen(S, race, race.T); } }
  // autos de servicio: el Safety Car sale del estacionamiento cuando lo despliegan
  for (const P of AMB.parked) { P.m.visible = P.kind === 'sc' ? !race.sc : true; const u = P.m.userData; if (u.L1) { u.L1.visible = false; u.L2.visible = false; } }
  // goma en la pista
  const k = clamp((race.rubber || 0) / 120, 0, 1), dry = 1 - clamp((race.wetness || 0) * 2.5, 0, 1);
  if (AMB.marbles) { AMB.marbles.material.opacity = 0.7 * k * dry; AMB.marbles.visible = AMB.marbles.material.opacity > 0.02; }
  if (AMB.rubber) { AMB.rubber.material.opacity = 0.17 * k * dry; AMB.rubber.visible = AMB.rubber.material.opacity > 0.01; }
  // paraguas
  if (AMB.umbrellas) AMB.umbrellas.visible = (race.rain || 0) > 0.25;
  // la ola: cada tanto en carrera, y siempre en la última vuelta y en la bandera a cuadros
  const W = AMB.wave; W.t += dt;
  if (race.state === 'run' && W.on <= 0 && W.t > W.next) { W.on = 16; W.t = 0; W.next = 70 + Math.random() * 80; }
  if (race.leaderDone && W.on <= 0 && !W.fin) { W.fin = true; W.on = 20; }
  if (W.on > 0) W.on -= dt;
  LIFE.u.wave.value += ((W.on > 0 ? 1 : 0) - LIFE.u.wave.value) * Math.min(1, dt * 1.5);
  // flashes de cámaras (más de noche, en la largada y en la llegada)
  const F = AMB.flashes;
  if (F) {
    const start = race.mode === 'race' && (race.state === 'lights' || (race.state === 'run' && race.time - race.goT < 6));
    const rate = (night ? 30 : 6) * (0.4 + LIFE.u.excite.value) * (start || race.leaderDone ? 3 : 1);
    let spawn = rate * dt; while (spawn > 0) { if (Math.random() < spawn) { const q = F.src[(Math.random() * F.src.length) | 0], i = F.head; F.head = (F.head + 1) % F.n; F.p[i * 3] = q[0]; F.p[i * 3 + 1] = q[1] + 0.2; F.p[i * 3 + 2] = q[2]; F.life[i] = 0.06 + Math.random() * 0.05; } spawn -= 1; }
    for (let i = 0; i < F.n; i++) if (F.life[i] > 0) { F.life[i] -= dt; if (F.life[i] <= 0) F.p[i * 3 + 1] = -9999; }
    F.pts.geometry.attributes.position.needsUpdate = true;
  }
  // grilla: la gente se va cuando arranca la largada
  if (AMB.grid && (AMB.grid.race !== race || race.state !== 'grid')) clearGridCeremony();
  updateRecovery(race, dt);
}
