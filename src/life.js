/* =========================================================================
   VIDA Y AMBIENTE: cielo realista, reflejos, montañas, vegetación, tribunas
   con público animado, banderas, helicóptero, dirigible, pájaros, comisarios,
   fuegos artificiales, volante en cockpit, gotas en la lente
   ========================================================================= */
const LIFE = { u: { time: { value: 0 }, excite: { value: 0 }, wave: { value: 0 } }, stands: [], marshals: [], update: null };

/* ---------- Cielo con sol, nubes procedurales y estrellas ---------- */
function makeSky(W, opt) {
  const geo = new THREE.SphereGeometry(4000, 48, 24);
  const u = {
    top: { value: new THREE.Color(opt.top) }, hor: { value: new THREE.Color(opt.hor) },
    sunDir: { value: opt.sunDir.clone() }, sunCol: { value: new THREE.Color(opt.sunCol) },
    cloud: { value: opt.cloud }, cloudCol: { value: new THREE.Color(opt.cloudCol) }, night: { value: opt.night ? 1 : 0 },
    time: LIFE.u.time,
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: `varying vec3 vp; void main(){ vp = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      uniform vec3 top, hor, sunDir, sunCol, cloudCol; uniform float cloud, night, time; varying vec3 vp;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return v; }
      void main(){
        vec3 d = normalize(vp); float h = d.y;
        vec3 c = mix(hor, top, pow(smoothstep(-0.02, 0.6, h), 0.8));
        float sd = max(dot(d, normalize(sunDir)), 0.0);
        // halo del sol / luna
        c += sunCol * (pow(sd, 6.0) * 0.22 + pow(sd, 60.0) * 0.35) * (1.0 - night * 0.8);
        float disk = smoothstep(0.9993 - night*0.0004, 0.9997 - night*0.0004, sd);
        c = mix(c, night > 0.5 ? vec3(0.92,0.94,1.0) : vec3(1.0,0.97,0.88)*1.6, disk);
        // estrellas
        if (night > 0.5 && h > 0.0) { vec3 q = floor(d * 380.0); float s = hash(q.xy + q.z * 7.13); c += vec3(step(0.9975, s) * (0.5 + 0.5*sin(time*3.0 + s*90.0))) * smoothstep(0.0, 0.3, h); }
        // nubes
        if (h > 0.0) {
          vec2 uv = d.xz / (h + 0.12) * 0.55 + vec2(time * 0.006, time * 0.002);
          float n = fbm(uv * 1.6);
          float th = 1.0 - cloud;
          float cm = smoothstep(th - 0.08, th + 0.32, n) * smoothstep(0.0, 0.18, h);
          float shade = fbm(uv * 1.6 + normalize(sunDir).xz * 0.08);
          vec3 cc = mix(cloudCol * 0.62, cloudCol, clamp((n - shade) * 3.0 + 0.6, 0.0, 1.0));
          cc += sunCol * pow(sd, 10.0) * 0.5 * (1.0 - night);
          c = mix(c, cc, cm * 0.92);
        }
        // bruma del horizonte
        c = mix(c, hor, smoothstep(0.12, 0.0, abs(h)) * 0.55);
        if (h < 0.0) c = mix(hor, hor * 0.75, smoothstep(0.0, -0.3, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(geo, mat); sky.frustumCulled = false; sky.renderOrder = -10; W.add(sky);
  return sky;
}

/* ---------- Mapa de entorno (reflejos en autos y pista mojada) ---------- */
function buildEnvMap(sky) {
  try {
    const r = GFX.renderer; if (!r || !THREE.PMREMGenerator) return;
    if (GFX.envRT) { GFX.envRT.dispose(); GFX.envRT = null; }
    const sc = new THREE.Scene();
    // cielo chico (dentro del alcance de la cámara cúbica) con el mismo shader
    const em = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: sky.material.uniforms,
      vertexShader: 'varying vec3 vp; void main(){ vp = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: sky.material.fragmentShader });
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), em); sc.add(s2);
    // piso para que los reflejos de abajo sean verdes/grises
    const fl = new THREE.Mesh(new THREE.CircleGeometry(39, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(GFX.groundCol || '#3a5a2a').multiplyScalar(0.6) }));
    fl.rotation.x = -Math.PI / 2; fl.position.y = -6; sc.add(fl);
    const pm = new THREE.PMREMGenerator(r);
    GFX.envRT = pm.fromScene(sc, 0.03);
    pm.dispose();
    // verificación: una esfera iluminada solo por el entorno no puede quedar negra
    if (GFX.envOK == null) {
      const rt = new THREE.WebGLRenderTarget(8, 8), ts = new THREE.Scene(); ts.environment = GFX.envRT.texture;
      ts.add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0 })));
      const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 10); cam.position.z = 3;
      r.setRenderTarget(rt); r.setClearColor('#000000', 1); r.clear(); r.render(ts, cam);
      const px = new Uint8Array(8 * 8 * 4); r.readRenderTargetPixels(rt, 0, 0, 8, 8, px); r.setRenderTarget(null); rt.dispose();
      const i = (4 * 8 + 4) * 4; GFX.envOK = px[i] + px[i + 1] + px[i + 2] > 30;
    }
    GFX.scene.environment = GFX.envOK ? GFX.envRT.texture : null;
  } catch (e) { GFX.scene.environment = null; }
}

/* ---------- Montañas lejanas ---------- */
function buildMountains(W, T, hor, tod, desert) {
  const cx = (T.bb.x0 + T.bb.x1) / 2, cz = (T.bb.z0 + T.bb.z1) / 2;
  const ext = Math.max(T.bb.x1 - T.bb.x0, T.bb.z1 - T.bb.z0) / 2;
  const rnd = mulberry32(hashStr(T.def.id + 'mtn'));
  const layer = (R, hMin, hMax, col, mix) => {
    const seg = 200, pos = [], idx = [];
    const ph = [rnd() * 6, rnd() * 6, rnd() * 6];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2;
      const n = 0.5 + 0.3 * Math.sin(a * 3 + ph[0]) + 0.15 * Math.sin(a * 7 + ph[1]) + 0.08 * Math.sin(a * 17 + ph[2]) + (rnd() - 0.5) * 0.06;
      const hh = hMin + (hMax - hMin) * clamp(n, 0, 1);
      const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
      pos.push(x, -30, z, x, hh, z);
      if (i < seg) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const c = new THREE.Color(col).lerp(new THREE.Color(hor), mix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, fog: false, side: THREE.DoubleSide }));
    m.renderOrder = -5; W.add(m);
  };
  const night = tod === 'night';
  const base = desert ? '#a07a50' : '#2f4a3a';
  layer(ext + 2300, 120, 420, night ? '#05070c' : base, night ? 0.3 : 0.62);
  layer(ext + 1500, 40, 200, night ? '#070a10' : (desert ? '#b08a5c' : '#2c4a2c'), night ? 0.2 : 0.42);
}

/* ---------- Vegetación ---------- */
function buildVegetation(W, T, terrainY, bounds, quality, desert, tod) {
  const N = T.N, rnd = mulberry32(hashStr(T.def.id + 'veg'));
  const q = quality === 'urban' ? 0.22 * Math.max(1, qv('veg')) : quality === 'urbanlow' ? 0.1 : qv('veg');
  const urban = quality === 'urban' || quality === 'urbanlow';
  const nearDist = (x, z) => { let bd = 1e18, bi = 0; for (let i = 0; i < N; i += 8) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return [Math.sqrt(bd), bi]; };
  const clusters = [...Array(14)].map(() => ({ x: bounds.x0 + rnd() * (bounds.x1 - bounds.x0), z: bounds.z0 + rnd() * (bounds.z1 - bounds.z0), r: 120 + rnd() * 260 }));
  const density = (x, z) => { let d = 0.12; for (const c of clusters) { const k = Math.hypot(x - c.x, z - c.z) / c.r; if (k < 1) d += (1 - k) * 1.2; } return d; };
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const night = tod === 'night';
  const lam = (c, extra) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, extra || {}));
  // geometrías
  const trunkG = new THREE.CylinderGeometry(0.22, 0.38, 4, 6); trunkG.translate(0, 2, 0);
  const pineG = mergeGeos([
    { geo: new THREE.ConeGeometry(2.8, 5.5, 8), m: M4(0, 4.8, 0) },
    { geo: new THREE.ConeGeometry(2.2, 4.5, 8), m: M4(0, 7.4, 0) },
    { geo: new THREE.ConeGeometry(1.5, 3.5, 8), m: M4(0, 9.8, 0) },
  ]);
  const leafG = mergeGeos([
    { geo: new THREE.IcosahedronGeometry(2.9, 1), m: M4(0, 6.2, 0, 0, 0, 0, 1, 0.85, 1) },
    { geo: new THREE.IcosahedronGeometry(2.0, 1), m: M4(1.6, 5.2, 0.6) },
    { geo: new THREE.IcosahedronGeometry(1.9, 1), m: M4(-1.4, 5.5, -0.8) },
    { geo: new THREE.IcosahedronGeometry(1.7, 1), m: M4(0.2, 8.0, 0.3) },
  ]);
  const palmG = mergeGeos([0, 1, 2, 3, 4, 5, 6].map(k => ({ geo: BOX, m: M4(Math.cos(k * 0.9) * 1.6, 7.6, Math.sin(k * 0.9) * 1.6, 0, -k * 0.9, -0.35, 3.4, 0.08, 0.7) })));
  const bushG = new THREE.IcosahedronGeometry(1.3, 1); bushG.scale(1, 0.7, 1); bushG.translate(0, 0.6, 0);
  // jitter de vértices para que no se vean perfectos
  for (const g of [pineG, leafG, bushG]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) + (rnd() - 0.5) * 0.3); p.setY(i, p.getY(i) + (rnd() - 0.5) * 0.3); p.setZ(i, p.getZ(i) + (rnd() - 0.5) * 0.3); } g.computeVertexNormals(); }
  const types = desert
    ? [{ n: 500, crown: palmG, color: [0.28, 0.45, 0.18], tall: [1.0, 1.4] }, { n: 120, crown: leafG, color: [0.35, 0.42, 0.2], tall: [0.6, 0.9] }]
    : [{ n: 1300, crown: pineG, color: [0.13, 0.3, 0.14], tall: [0.8, 1.5] }, { n: 1000, crown: leafG, color: [0.22, 0.42, 0.15], tall: [0.7, 1.3] }];
  const trunkMat = lam(desert ? '#7a5a3a' : '#4d3420');
  for (const ty of types) {
    const n = Math.round(ty.n * q);
    const trunks = new THREE.InstancedMesh(trunkG, trunkMat, n); trunks.userData.audit = 'árbol';
    const crowns = new THREE.InstancedMesh(ty.crown, lam('#ffffff'), n);
    crowns.castShadow = qv('treeShadow');
    let placed = 0, tries = 0;
    while (placed < n && tries < n * 30) {
      tries++;
      const x = bounds.x0 + rnd() * (bounds.x1 - bounds.x0), z = bounds.z0 + rnd() * (bounds.z1 - bounds.z0);
      if (rnd() > density(x, z)) continue;
      const [d, bi] = nearDist(x, z);
      if (d < Math.max(T.wl[bi], T.wr[bi], T.pitLat + 34) + 16) continue;
      const y = terrainY(x, z), s = 0.75 + rnd() * 0.6, tall = ty.tall[0] + rnd() * (ty.tall[1] - ty.tall[0]);
      dummy.position.set(x, y - 0.3, z); dummy.rotation.set((rnd() - 0.5) * 0.06, rnd() * 6.28, (rnd() - 0.5) * 0.06); dummy.scale.set(s, s * tall, s); dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix); crowns.setMatrixAt(placed, dummy.matrix);
      const v = 0.75 + rnd() * 0.5; col.setRGB(ty.color[0] * v * (0.9 + rnd() * 0.25), ty.color[1] * v, ty.color[2] * v * (0.8 + rnd() * 0.4));
      if (!desert && rnd() < 0.08) col.setRGB(0.5 * v, 0.38 * v, 0.12 * v); // algún árbol otoñal
      if (night) col.multiplyScalar(0.7);
      crowns.setColorAt(placed, col); placed++;
    }
    trunks.count = crowns.count = placed; if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    W.add(trunks); W.add(crowns);
  }
  // arbustos cerca del circuito
  {
    const n = urban ? 0 : Math.round(1400 * q);
    const bushes = new THREE.InstancedMesh(bushG, lam('#ffffff'), n); bushes.userData.audit = 'arbusto';
    let placed = 0, tries = 0;
    while (placed < n && tries < n * 12) {
      tries++;
      const i = (rnd() * N) | 0, side = rnd() < 0.5 ? -1 : 1;
      const base = (side > 0 ? T.wr[i] : T.wl[i]) + (side > 0 && (i * DS > T.pitIn - 60 || i * DS < T.pitOut + 60) ? 60 : 0);
      const dd = base + 6 + rnd() * 90;
      const x = T.x[i] + T.nx[i] * side * dd, z = T.z[i] + T.nz[i] * side * dd;
      const [d, bi] = nearDist(x, z); if (d < Math.max(T.wl[bi], T.wr[bi]) + 4) continue;
      const s = 0.6 + rnd() * 1.2;
      dummy.position.set(x, terrainY(x, z) - 0.2, z); dummy.rotation.set(0, rnd() * 6, 0); dummy.scale.set(s, s * (0.7 + rnd() * 0.6), s); dummy.updateMatrix();
      bushes.setMatrixAt(placed, dummy.matrix);
      const v = 0.7 + rnd() * 0.5; col.setRGB((desert ? 0.42 : 0.2) * v, (desert ? 0.4 : 0.38) * v, (desert ? 0.2 : 0.12) * v); if (night) col.multiplyScalar(0.7);
      bushes.setColorAt(placed, col); placed++;
    }
    bushes.count = placed; if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true; W.add(bushes);
  }
  // matas de pasto que se mueven con el viento
  if (!desert && !urban) {
    const tex = canvasTex(64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let k = 0; k < 26; k++) { const x = 4 + Math.random() * 56, lean = (Math.random() - 0.5) * 18; g.strokeStyle = `rgba(${60 + Math.random() * 60},${120 + Math.random() * 70},${30 + Math.random() * 30},1)`; g.lineWidth = 2 + Math.random() * 2; g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + lean * 0.3, 40, x + lean, 10 + Math.random() * 24); g.stroke(); }
    });
    const tg = mergeGeos([{ geo: new THREE.PlaneGeometry(1.4, 0.9), m: M4(0, 0.45, 0) }, { geo: new THREE.PlaneGeometry(1.4, 0.9), m: M4(0, 0.45, 0, 0, Math.PI / 2, 0) }]);
    const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, color: night ? '#777' : '#fff' });
    mat.onBeforeCompile = sh => {
      sh.uniforms.time = LIFE.u.time;
      sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;
        transformed.x += sin(time * 1.8 + ph) * 0.12 * position.y;
        transformed.z += cos(time * 1.3 + ph) * 0.08 * position.y;
        #endif`);
    };
    const n = Math.round(5000 * q);
    const grass = new THREE.InstancedMesh(tg, mat, n); grass.userData.audit = 'pasto';
    let placed = 0;
    for (let tries = 0; placed < n && tries < n * 4; tries++) {
      const i = (rnd() * N) | 0, side = rnd() < 0.5 ? -1 : 1;
      if (side > 0 && (i * DS > T.pitIn - 60 || i * DS < T.pitOut + 60)) continue;
      const dd = (side > 0 ? T.wr[i] : T.wl[i]) + 1.5 + rnd() * 40;
      const x = T.x[i] + T.nx[i] * side * dd, z = T.z[i] + T.nz[i] * side * dd;
      const [d, bi] = nearDist(x, z); if (d < Math.max(T.wl[bi], T.wr[bi]) + 1) continue;
      const s = 0.7 + rnd() * 0.9;
      dummy.position.set(x, terrainY(x, z) - 0.05, z); dummy.rotation.set(0, rnd() * 6, 0); dummy.scale.set(s, s, s); dummy.updateMatrix();
      grass.setMatrixAt(placed++, dummy.matrix);
    }
    grass.count = placed; W.add(grass);
  }
}

/* ---------- Tribunas con público animado ---------- */
/* ---------- Personas: cara pintada y cuerpo con piernas, torso y brazos ---------- */
function faceTexture() {
  if (TEX.face) return TEX.face;
  // esfera: u = .25 es el frente (+z), arriba del canvas = arriba de la cabeza
  TEX.face = canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#f3dccb'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3b2a1e'; g.fillRect(0, 0, w, 19); g.fillRect(w * 0.5, 0, w * 0.5, 34);        // pelo arriba y atrás
    g.beginPath(); g.ellipse(32, 19, 16, 5, 0, 0, Math.PI); g.fill();                                // flequillo
    g.fillStyle = 'rgba(190,120,100,.35)'; g.fillRect(4, 28, 6, 10); g.fillRect(54, 28, 6, 10);    // orejas
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(26, 28, 3.2, 2, 0, 0, 7); g.ellipse(38, 28, 3.2, 2, 0, 0, 7); g.fill();
    g.fillStyle = '#2b1c12'; g.beginPath(); g.arc(26, 28, 1.6, 0, 7); g.arc(38, 28, 1.6, 0, 7); g.fill();     // ojos
    g.fillStyle = '#3b2a1e'; g.fillRect(22, 23.5, 8, 1.4); g.fillRect(34, 23.5, 8, 1.4);              // cejas
    g.fillStyle = 'rgba(160,100,80,.45)'; g.fillRect(31, 29, 2, 7);                                    // nariz
    g.fillStyle = '#9c4a40'; g.beginPath(); g.ellipse(32, 41, 5, 1.6, 0, 0, Math.PI); g.fill();       // boca
    g.fillStyle = 'rgba(230,120,110,.18)'; g.beginPath(); g.arc(22, 35, 3.5, 0, 7); g.arc(42, 35, 3.5, 0, 7); g.fill(); // mejillas
  });
  return TEX.face;
}
const HUMAN = {};
// segmentos de las cabezas del público: de lejos no se nota y son miles (eran 1,1 millones de triángulos)
function headSegs() { return { low: [4, 3], mid: [5, 3], high: [6, 4], ultra: [8, 5] }[GFX.quality] || [5, 3]; }
function humanGeos() {
  if (HUMAN.suit) return HUMAN;
  const B = (x, y, z, sx, sy, sz, rx, ry, rz) => ({ geo: BOX, m: M4(x, y, z, rx, ry, rz, sx, sy, sz) });
  const limb = (r1, r2, h) => new THREE.CylinderGeometry(r1, r2, h, 7);
  const legs = [{ geo: limb(0.085, 0.07, 0.86), m: M4(0.1, 0.43, 0) }, { geo: limb(0.085, 0.07, 0.86), m: M4(-0.1, 0.43, 0) }, B(0.1, 0.04, 0.05, 0.12, 0.08, 0.26), B(-0.1, 0.04, 0.05, 0.12, 0.08, 0.26)];
  const torso = [{ geo: limb(0.21, 0.17, 0.62), m: M4(0, 1.16, 0, 0, 0, 0, 1, 1, 0.62) }, { geo: new THREE.SphereGeometry(0.06, 6, 4), m: M4(0, 1.5, 0) }];
  HUMAN.suit = mergeGeos([...legs, ...torso, { geo: limb(0.055, 0.045, 0.62), m: M4(0.28, 1.13, 0, 0, 0, 0.12) }, { geo: limb(0.055, 0.045, 0.62), m: M4(-0.28, 1.13, 0, 0, 0, -0.12) }]);
  HUMAN.suitUp = mergeGeos([...legs, ...torso, { geo: limb(0.055, 0.045, 0.62), m: M4(0.36, 1.72, 0, 0, 0, 2.7) }, { geo: limb(0.055, 0.045, 0.62), m: M4(-0.36, 1.72, 0, 0, 0, -2.7) }]);
  HUMAN.torso = mergeGeos([...legs, ...torso]);
  HUMAN.arm = mergeGeos([{ geo: limb(0.055, 0.045, 0.62), m: M4(0, -0.31, 0) }, { geo: new THREE.SphereGeometry(0.05, 6, 4), m: M4(0, -0.64, 0) }]);
  HUMAN.head = new THREE.SphereGeometry(0.12, 10, 7); HUMAN.head.scale(0.92, 1.08, 1); HUMAN.head.translate(0, 1.66, 0);
  return HUMAN;
}
const SKIN = ['#f3d5c0', '#e8bf9f', '#d9a47e', '#c08a62', '#9a6a46', '#6e4a30'];
function makePerson(suitColor, armsUp, skin) {
  const H = humanGeos(), g = new THREE.Group();
  const sm = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.75 }); sm.color.convertSRGBToLinear();
  const s = new THREE.Mesh(armsUp ? H.suitUp : H.suit, sm); s.castShadow = true; g.add(s);
  const hm = new THREE.MeshLambertMaterial({ map: faceTexture(), color: skin || '#ffffff' });
  g.add(new THREE.Mesh(H.head, hm)); return g;
}
function crowdMaterial(color, bob, map) {
  const m = new THREE.MeshLambertMaterial({ color: color || '#ffffff', map: map || null });
  if (bob) m.onBeforeCompile = sh => {
    sh.uniforms.time = LIFE.u.time; sh.uniforms.excite = LIFE.u.excite; sh.uniforms.wave = LIFE.u.wave;
    sh.vertexShader = 'uniform float time; uniform float excite; uniform float wave;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float wv = sin(time * 1.6 - (instanceMatrix[3].x + instanceMatrix[3].z) * 0.035);
      transformed.y += wave * smoothstep(0.55, 1.0, wv) * 0.5;
      float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.71;
      float jump = max(0.0, sin(time * (4.0 + fract(ph) * 5.0) + ph * 13.0));
      transformed.y += jump * (0.03 + excite * 0.32 * step(0.35, fract(ph * 3.1)));
      #endif`);
  };
  return m;
}
const FLAG_COLORS = {
  arg: ['#74acdf', '#ffffff', '#74acdf'], mon: ['#ce1126', '#ffffff'], ita: ['#009246', '#ffffff', '#ce2b37', 'v'], gbr: ['#012169', '#ffffff', '#c8102e'],
  bra: ['#009c3b', '#ffdf00', '#009c3b'],
  aus: ['#012169', '#ffffff', '#e4002b'], chn: ['#de2910', '#de2910', '#ffde00'], sau: ['#006c35', '#ffffff', '#006c35'], mia: ['#b22234', '#ffffff', '#3c3b6e'],
  esp: ['#aa151b', '#f1bf00', '#aa151b'], mad: ['#aa151b', '#f1bf00', '#aa151b'], aut: ['#ed2939', '#ffffff', '#ed2939'], bel: ['#000000', '#fdda24', '#ef3340', 'v'],
  hun: ['#ce2939', '#ffffff', '#477050'], ned: ['#ae1c28', '#ffffff', '#21468b'], aze: ['#0092bc', '#e4002b', '#00af66'], sgp: ['#ef3340', '#ffffff'],
  usa: ['#b22234', '#ffffff', '#3c3b6e'], mex: ['#006847', '#ffffff', '#ce1126', 'v'], lvg: ['#b22234', '#ffffff', '#3c3b6e'], qat: ['#ffffff', '#8a1538', '#8a1538', 'v'],
  abu: ['#00732f', '#ffffff', '#000000'], por: ['#006600', '#ff0000', '#ff0000', 'v'], bhr: ['#ce1126', '#ffffff', 'v'], can: ['#ff0000', '#ffffff', '#ff0000', 'v'], jpn: ['#ffffff', 'dot'],
};
function flagTexture(id) {
  if (typeof drawFlag === 'function' && TRACK_CC[id]) return canvasTex(96, 64, (g, w, h) => drawFlag(g, TRACK_CC[id], w, h));
  const f = FLAG_COLORS[id] || ['#e10600', '#ffffff'];
  return canvasTex(96, 64, (g, w, h) => {
    if (f[1] === 'dot') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#bc002d'; g.beginPath(); g.arc(w / 2, h / 2, 17, 0, 7); g.fill(); return; }
    const vert = f[f.length - 1] === 'v'; const cols = f.filter(c => c !== 'v');
    cols.forEach((c, k) => { g.fillStyle = c; if (vert) g.fillRect(k * w / cols.length, 0, w / cols.length + 1, h); else g.fillRect(0, k * h / cols.length, w, h / cols.length + 1); });
    if (id === 'gbr') { g.fillStyle = '#fff'; g.fillRect(0, h / 2 - 7, w, 14); g.fillRect(w / 2 - 7, 0, 14, h); g.fillStyle = '#c8102e'; g.fillRect(0, h / 2 - 4, w, 8); g.fillRect(w / 2 - 4, 0, 8, h); }
    if (id === 'arg') { g.fillStyle = '#f6b40e'; g.beginPath(); g.arc(w / 2, h / 2, 6, 0, 7); g.fill(); }
  });
}
function wavingFlagMaterial(tex) {
  const m = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.time = LIFE.u.time;
    sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float k = (position.x + 1.0) * 0.5;
      transformed.z += sin(time * 7.0 + position.x * 3.5 + modelMatrix[3].x) * 0.22 * k;
      transformed.y += cos(time * 5.0 + position.x * 2.5) * 0.05 * k;`);
  };
  return m;
}
function buildStands(W, T, quality, tod, dark, roofMat) {
  LIFE.stands = []; LIFE.crowdPos = [];
  const q = qv('stands');
  const personG = mergeGeos([{ geo: BOX, m: M4(0, 0.38, 0, 0, 0, 0, 0.42, 0.62, 0.3) }]);
  const headG = new THREE.SphereGeometry(0.13, ...headSegs()); headG.translate(0, 0.85, 0); // v1.5: cabezas livianas (antes 140 triángulos cada una)
  const seatMat = new THREE.MeshLambertMaterial({ color: '#3a3f4a' });
  const stepMat = new THREE.MeshLambertMaterial({ color: '#8a8f98' });
  const plan = [[-70, -1, 170, 9], [130, -1, 130, 8]];
  T.corners.forEach((c, k) => { if (k % (T.def.urban ? 3 : 2) === 0) plan.push([c.s - 10, c.right ? -1 : 1, 60 + (k % 3) * 25, 6]); });
  // contar público
  // las tribunas son rectas: en tramos curvos se acortan o se descartan para que nunca crucen la pista
  const clearAt = (x, z) => { let bd = 1e18, bi = 0; for (let i = 0; i < T.N; i += 2) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return Math.sqrt(bd) > Math.max(T.wl[bi], T.wr[bi], (bi * DS > T.pitIn || bi * DS < T.pitOut) ? T.pitLat + 6 : 0) + 1.5; };
  const standOK = (s, side, len, rows) => {
    const p = sampleAt(T, s), base = (side < 0 ? T.wl[p.i] : T.wr[p.i]) + 9;
    for (let a = -len / 2 - 2; a <= len / 2 + 2; a += 5) for (const out of [base - 2, base + rows * 0.65, base + rows * 1.3 + 2]) {
      if (!clearAt(p.x + p.tx * a + p.nx * side * out, p.z + p.tz * a + p.nz * side * out)) return false;
    }
    return true;
  };
  for (let k = plan.length - 1; k >= 0; k--) {
    const e = plan[k], rows = Math.round(e[3] * q); let ok = false;
    for (const f of [1, 0.65, 0.4]) { if (standOK(e[0], e[1], e[2] * f, rows)) { e[2] = Math.round(e[2] * f); ok = true; break; } }
    if (!ok) plan.splice(k, 1);
  }
  let total = 0; for (const p of plan) total += Math.floor(p[2] / 0.7) * Math.round(p[3] * q);
  const bodies = new THREE.InstancedMesh(personG, crowdMaterial('#ffffff', true), total);
  const heads = new THREE.InstancedMesh(headG, crowdMaterial('#ffffff', true, faceTexture()), total);
  const dummy = new THREE.Object3D(), col = new THREE.Color(), rnd = mulberry32(hashStr(T.def.id + 'crowd'));
  const shirt = ['#e10600', '#ffd400', '#1e88e5', '#ffffff', '#43a047', '#ff8000', '#8e24aa', '#111111', '#00d2be', '#e91e63', ...(FLAG_COLORS[T.def.id] || []).filter(c => c.startsWith('#'))];
  const flagTex = flagTexture(T.def.id), flagMat = wavingFlagMaterial(flagTex);
  const flagG = new THREE.PlaneGeometry(2.2, 1.4, 10, 2); flagG.translate(1.1, 0, 0);
  let n = 0;
  for (const [s, side, len, rowsBase] of plan) {
    const rows = Math.round(rowsBase * q);
    const p = sampleAt(T, s); const base = (side < 0 ? T.wl[p.i] : T.wr[p.i]) + 9;
    if (side > 0 && T.inPit) { }
    const head = Math.atan2(p.tx, p.tz);
    const facing = Math.atan2(-p.nx * side, -p.nz * side); // mira hacia la pista
    const at = (along, out, up) => [p.x + p.tx * along + p.nx * side * out, p.y + up, p.z + p.tz * along + p.nz * side * out];
    // escalones
    for (let r = 0; r < rows; r++) {
      const st = new THREE.Mesh(BOX, r % 2 ? stepMat : seatMat);
      const [x, y, z] = at(0, base + r * 1.3 + 0.65, r * 0.75);
      st.position.set(x, y - 0.35, z); st.rotation.y = head; st.scale.set(1.3, 0.75 + r * 1.5 + 0.1, len); st.position.y = p.y + (r * 0.75) / 2 - 0.3; st.scale.y = r * 0.75 + 0.6;
      st.receiveShadow = true; W.add(st);
    }
    // estructura trasera y techo
    const back = new THREE.Mesh(BOX, dark); const [bx, by, bz] = at(0, base + rows * 1.3 + 0.6, 0);
    back.position.set(bx, p.y + rows * 0.75 / 2 + 1.5, bz); back.rotation.y = head; back.scale.set(0.5, rows * 0.75 + 3, len + 0.5); W.add(back);
    const roof = new THREE.Mesh(BOX, roofMat); const [rx, , rz] = at(0, base + rows * 0.65, 0);
    roof.position.set(rx, p.y + rows * 0.75 + 4, rz); roof.rotation.y = head; roof.rotation.z = 0; roof.scale.set(rows * 1.3 + 3, 0.25, len + 4); roof.castShadow = true; W.add(roof);
    for (let a = -len / 2; a <= len / 2 + 0.1; a += len / 4) { const post = new THREE.Mesh(BOX, dark); const [px, , pz] = at(a, base + rows * 1.3 + 0.6, 0); post.position.set(px, p.y + (rows * 0.75 + 4) / 2, pz); post.scale.set(0.35, rows * 0.75 + 4, 0.35); W.add(post); }
    // banderas sobre el techo
    for (let a = -len / 2 + 6; a < len / 2; a += 22) {
      const [fx, , fz] = at(a, base, 0);
      const pole = new THREE.Mesh(BOX, dark); pole.position.set(fx, p.y + rows * 0.75 + 6.5, fz); pole.scale.set(0.12, 5, 0.12); W.add(pole);
      const fl = new THREE.Mesh(flagG, flagMat); fl.position.set(fx, p.y + rows * 0.75 + 8.2, fz); fl.rotation.y = head + (rnd() - 0.5) * 0.6; W.add(fl);
    }
    // público
    const cols = Math.floor(len / 0.7);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (rnd() < 0.08) continue; // algunos asientos vacíos
      const along = -len / 2 + (c + 0.5) * 0.7 + (rnd() - 0.5) * 0.15;
      const [x, y, z] = at(along, base + r * 1.3 + 0.75, r * 0.75 + 0.05);
      dummy.position.set(x, y, z); dummy.rotation.set(0, facing + (rnd() - 0.5) * 0.5, 0); const sc = 0.9 + rnd() * 0.2; dummy.scale.set(sc, sc, sc); dummy.updateMatrix();
      bodies.setMatrixAt(n, dummy.matrix); heads.setMatrixAt(n, dummy.matrix); if (n % 4 === 0) LIFE.crowdPos.push([x, y + 1.0, z]);
      col.set(shirt[(rnd() * shirt.length) | 0]); if (tod === 'night') col.multiplyScalar(0.75); bodies.setColorAt(n, col);
      col.set(SKIN[(rnd() * SKIN.length) | 0]); heads.setColorAt(n, col);
      n++;
    }
    let plinthOK = false;
    {
      const dep = rows * 1.3 + 1.2, pts = [[-len / 2, base], [len / 2, base], [-len / 2, base + dep], [len / 2, base + dep], [0, base + dep / 2]].map(([a, o]) => at(a, o, 0));
      const minG = Math.min(...pts.map(([x, , z]) => (T.groundY ? T.groundY(x, z) : T.terrainY ? T.terrainY(x, z) : p.y)));
      if (p.y - 0.3 - minG > 0.25) {
        const h = p.y - 0.3 - minG + 0.6, [cx, , cz] = at(0, base + dep / 2 - 0.3, 0);
        plinthOK = true; const plinth = new THREE.Mesh(BOX, stepMat); plinth.position.set(cx, minG - 0.3 + h / 2, cz); plinth.rotation.y = head; plinth.scale.set(dep + 0.6, h, len + 0.6); plinth.receiveShadow = true; W.add(plinth);
      }
    }
    LIFE.stands.push({ x: p.x + p.nx * side * (base + 5), z: p.z + p.nz * side * (base + 5), s, len, y: p.y, plinth: plinthOK, pts: [at(-len / 2, base, 0), at(len / 2, base, 0), at(-len / 2, base + rows * 1.3 + 0.6, 0), at(len / 2, base + rows * 1.3 + 0.6, 0)] });
  }
  bodies.count = heads.count = n;
  [bodies, heads].forEach(m => { if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; W.add(m); });
}

/* ---------- Mecánicos en los boxes ---------- */
function buildPitCrews(W, T) {
  const H = humanGeos(), per = 8;
  const suits = new THREE.InstancedMesh(H.suit, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.75 }), TEAMS.length * per);
  const heads = new THREE.InstancedMesh(H.head, new THREE.MeshLambertMaterial({ map: faceTexture() }), TEAMS.length * per);
  const span = (T.L - T.pitIn) + T.pitOut, dummy = new THREE.Object3D(), col = new THREE.Color(), rnd = mulberry32(99);
  let n = 0;
  TEAMS.forEach((tm, k) => {
    const d = 80 + (span - 160) * (k + 0.5) / TEAMS.length, s = T.pitIn + d, p = sampleAt(T, s);
    for (let j = 0; j < per; j++) {
      const along = (j % 4 - 1.5) * 1.6, out = T.pitLat + (j < 4 ? 3.4 : 4.4);
      dummy.position.set(p.x + p.tx * along + p.nx * out, p.y, p.z + p.tz * along + p.nz * out);
      dummy.rotation.set(0, Math.atan2(-p.nx, -p.nz) + (rnd() - 0.5) * 0.6, 0); dummy.updateMatrix();
      suits.setMatrixAt(n, dummy.matrix); heads.setMatrixAt(n, dummy.matrix);
      col.set(j % 3 === 0 ? tm.c2 : tm.c1).convertSRGBToLinear(); suits.setColorAt(n, col);
      col.set(SKIN[(rnd() * SKIN.length) | 0]); heads.setColorAt(n, col); n++;
    }
  });
  suits.count = heads.count = n; [suits, heads].forEach(m => { if (m.instanceColor) m.instanceColor.needsUpdate = true; W.add(m); });
}
/* ---------- Comisarios con banderas (puestos a lo largo del circuito + director en la línea) ---------- */
const MFLAG = {};
function marshalFlagTex(f) { return MFLAG[f] || (MFLAG[f] = canvasTex(128, 88, (g, w, h) => drawRaceFlag(g, f, w, h))); }
let FLAG_GEO = null, POLE_GEO = null;
function marshalFlagMat() {
  const mat = new THREE.MeshLambertMaterial({ map: marshalFlagTex('y'), side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.time = LIFE.u.time;
    sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float k = position.x;
      float ph = modelMatrix[3].x * 0.37 + modelMatrix[3].z * 0.21;
      transformed.z += (sin(time * 12.0 - position.x * 6.5 + ph) * 0.11 + sin(time * 7.3 - position.x * 3.1 + position.y * 4.0 + ph) * 0.06) * k;
      transformed.y += k * k * 0.06 + sin(time * 9.0 - position.x * 5.0 + ph) * 0.025 * k;`);
  };
  return mat;
}
// brazo articulado con mástil y bandera (o cartel con número)
function marshalArm(per, sx, suitMat, skinMat, board) {
  const H = humanGeos();
  if (!FLAG_GEO) { FLAG_GEO = new THREE.PlaneGeometry(1, 0.68, 12, 5); FLAG_GEO.translate(0.5, 0.34, 0); POLE_GEO = new THREE.CylinderGeometry(0.014, 0.014, 1.55, 5); POLE_GEO.translate(0, -1.36, 0); }
  const pv = new THREE.Group(); pv.position.set(sx * 0.27, 1.42, 0); per.add(pv);
  pv.add(new THREE.Mesh(H.arm, suitMat));
  const pole = new THREE.Mesh(POLE_GEO, POLE_MAT); pv.add(pole);
  const mat = marshalFlagMat(), flag = new THREE.Mesh(FLAG_GEO, mat); flag.position.set(0, -2.12, 0); flag.scale.x = -sx; pv.add(flag);
  let bd = null;
  if (board) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96; const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding;
    bd = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); bd.position.set(0, -0.8, 0.06); pv.add(bd); bd.userData = { cv, tex, num: null };
  }
  const A = { pv, pole, flag, mat, sx, cur: undefined, board: bd };
  armIdle(A); return A;
}
const POLE_MAT = new THREE.MeshLambertMaterial({ color: '#cfd3d6' });
function armIdle(A) { A.pv.rotation.z = A.sx * 0.12; A.pole.visible = A.flag.visible = false; if (A.board) A.board.visible = false; A.cur = null; }
function armFlag(A, f, t, ph, still) {
  if (A.cur !== f) { A.mat.map = marshalFlagTex(f); A.cur = f; }
  A.pole.visible = A.flag.visible = true;
  A.pv.rotation.z = A.sx * (still ? 2.55 : 2.62 + Math.sin(t * 6.5 + ph) * 0.62);
  A.pv.rotation.x = still ? 0 : Math.cos(t * 6.5 + ph) * 0.18;
}
function armBoard(A, num) {
  const B = A.board; if (!B) return; B.visible = true; A.pole.visible = A.flag.visible = false; A.pv.rotation.z = A.sx * 1.75; A.pv.rotation.x = 0;
  if (B.userData.num !== num) {
    B.userData.num = num; const g = B.userData.cv.getContext('2d');
    g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, 128, 96); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(5, 5, 118, 86);
    g.fillStyle = '#fff'; g.font = 'bold 64px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), 64, 52); B.userData.tex.needsUpdate = true;
  }
}
function makeMarshal(skin, suit, board) {
  const H = humanGeos(), g = new THREE.Group();
  const sm = new THREE.MeshStandardMaterial({ color: suit || '#ff7a00', roughness: 0.7 }); sm.color.convertSRGBToLinear();
  const body = new THREE.Mesh(H.torso, sm); body.castShadow = true; g.add(body);
  const hm = new THREE.MeshLambertMaterial({ map: faceTexture(), color: skin || '#ffffff' });
  g.add(new THREE.Mesh(H.head, hm));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), sm); cap.position.y = 1.7; g.add(cap);
  const R = marshalArm(g, 1, sm, hm), L = marshalArm(g, -1, sm, hm, board);
  return { g, R, L };
}
function buildMarshals(W, T) {
  LIFE.marshals = []; LIFE.director = null; LIFE.gridMarshal = null;
  const cabin = new THREE.MeshLambertMaterial({ color: '#e8e8e8' }), roof = new THREE.MeshLambertMaterial({ color: '#f57c00' });
  const postGap = Math.max(160, Math.min(260, T.L / 22)) / DS | 0;
  for (let i = 60, n = 0; i < T.N; i += postGap, n++) {
    const side = n % 2 ? 1 : -1; let wmax = 0; for (let k = -8; k <= 8; k++) { const j = (i + k + T.N) % T.N; wmax = Math.max(wmax, side > 0 ? T.wr[j] : T.wl[j]); }
    const d = wmax + 2.0; // detrás del muro también donde el escape se ensancha de golpe (Monza, curva 1)
    if (side > 0 && (i * DS > T.pitIn - 40 || i * DS < T.pitOut + 40)) continue;
    if ((side > 0 ? T.roomR[i] : T.roomL[i]) < d + 3.5) continue;
    if (T.open && T.open[i]) continue; // no bajo puentes
    const x = T.x[i] + T.nx[i] * side * d, z = T.z[i] + T.nz[i] * side * d, g0 = T.groundY ? T.groundY(x, z) : T.y[i] - 0.6;
    const y = g0;
    if (Math.abs(y - T.y[i]) > 3) continue;
    { const ni = nearestIdx(T, x, z); if (ni >= 0 && Math.abs(T.y[ni] - T.y[i]) > 1.0) continue; }
    const ox = T.nx[i] * side, oz = T.nz[i] * side, rot = Math.atan2(-ox, -oz);
    // caseta del puesto con techo naranja y panel LED
    const c = new THREE.Mesh(BOX, cabin); c.scale.set(2.2, 2.3, 1.8); c.position.set(x + ox * 1.9, y + 1.15, z + oz * 1.9); c.rotation.y = rot; W.add(c);
    const r = new THREE.Mesh(BOX, roof); r.scale.set(2.6, 0.18, 2.3); r.position.set(x + ox * 1.8, y + 2.38, z + oz * 1.8); r.rotation.y = rot; W.add(r);
    const ledM = new THREE.MeshBasicMaterial({ color: '#1a1a1a' }); ledM.color.convertSRGBToLinear();
    const led = new THREE.Mesh(BOX, ledM); led.scale.set(1.3, 0.85, 0.12); led.position.set(x + ox * 0.95 + T.tx[i] * 1.6, y + 3.0, z + oz * 0.95 + T.tz[i] * 1.6); led.rotation.y = rot; W.add(led);
    const legM = new THREE.Mesh(BOX, POLE_MAT); legM.scale.set(0.08, 2.6, 0.08); legM.position.set(led.position.x, y + 1.3, led.position.z); W.add(legM);
    const M = makeMarshal(SKIN[i % SKIN.length]); M.g.userData.audit = 'comisario'; M.g.position.set(x, y, z); M.g.rotation.y = rot; W.add(M.g);
    LIFE.marshals.push({ s: i * DS, M, led: ledM, x, y, z, i, ph: i * 0.37, cur: null });
  }
  // director de carrera en la plataforma sobre el muro de boxes (línea de llegada) y comisario al fondo de la grilla
  const stand = (s, board) => {
    const q = sampleAt(T, s), k = q.i, inPit = s > T.pitIn - 10 || s < T.pitOut + 10, lat = inPit ? T.hw[k] + 3.1 : Math.max(T.hw[k] + 3.1, T.wr[k] + 1.3), x = q.x + q.nx * lat, z = q.z + q.nz * lat, y = q.y + 1.15, rot = Math.atan2(-q.nx, -q.nz);
    const pl = new THREE.Mesh(BOX, new THREE.MeshLambertMaterial({ color: '#3a3f45' })); pl.scale.set(1.4, 0.12, 1.4); pl.position.set(x, y - 0.06, z); pl.rotation.y = rot; W.add(pl);
    const rail = new THREE.Mesh(BOX, POLE_MAT); rail.scale.set(1.4, 0.05, 0.05); rail.position.set(x - q.nx * 0.65, y + 0.95, z - q.nz * 0.65); rail.rotation.y = rot; W.add(rail);
    const M = makeMarshal(SKIN[(s | 0) % SKIN.length], '#f2f2f2', board); M.g.position.set(x + q.nx * 0.25, y, z + q.nz * 0.25); M.g.rotation.y = rot; W.add(M.g);
    return { M, s, ph: s * 0.1 };
  };
  LIFE.director = stand(1.5, true);
  LIFE.gridMarshal = stand(T.L - 14 - 8.5 * 21, false);
}
// bandera que muestra cada puesto + director (llamado desde updateLife)
const LED_COL = { g: '#16c25a', y: '#ffd400', yy: '#ffd400', r: '#ff2a1a', b: '#2b8cff', w: '#ffffff', oil: '#ff8a00' };
function updateMarshals(race, t) {
  const T = race.T, L = T.L;
  for (const p of LIFE.marshals) {
    const f = race.flagAt(p.s); p.cur = f;
    const M = p.M;
    if (!f) { if (M.R.cur !== null) { armIdle(M.R); armIdle(M.L); p.led.color.set('#1a1a1a'); p.ledOn = null; } continue; }
    const still = f === 'oil';
    armFlag(M.R, f === 'yy' ? 'y' : f, t, p.ph, still);
    if (f === 'yy') armFlag(M.L, 'y', t, p.ph + 1.7, false); else if (M.L.cur !== null) armIdle(M.L);
    // panel LED: titila en amarilla/roja/azul
    const blink = (f === 'yy' || f === 'r' || f === 'b') ? (t * 2.5 % 1 < 0.6) : true;
    const col = blink ? LED_COL[f] : '#1a1a1a'; if (p.ledOn !== col) { p.led.color.set(col).convertSRGBToLinear(); p.ledOn = col; }
  }
  const D = LIFE.director;
  if (D) {
    const M = D.M;
    let f = null, num = null;
    if (race.mode === 'race' && race.leaderDone && race.state === 'run') f = 'chk';
    else if (race.state === 'run') {
      // banderas personales mostradas en la línea con el número del auto
      const fwd = s => { let d = (0 - s) % L; if (d < 0) d += L; return d; };
      for (const c of race.cars) {
        if (c.finished || (c.retired && !c.dsq) || c.pit) continue;
        if (fwd(c.s) > 280 && !(c.dsq && race.time - (c.dsqT || 0) < 20)) continue;
        const cf = c.dsq ? 'k' : c.meatball ? 'mb' : (c.bwLap != null && c.lap <= c.bwLap + 1) ? 'bw' : null;
        if (cf) { f = cf; num = c.driver.num; if (c.isPlayer) break; }
      }
      if (!f) { f = race.flagAt(0); if (f === 'b' || f === 'w' || f === 'oil') f = null; }
    }
    if (!f) { if (M.R.cur !== null) { armIdle(M.R); armIdle(M.L); } }
    else {
      armFlag(M.R, f === 'yy' ? 'y' : f, t, D.ph, false);
      if (num != null) armBoard(M.L, num); else if (f === 'yy' || f === 'chk') armFlag(M.L, f === 'yy' ? 'y' : 'chk', t, D.ph + 1.2, false); else armIdle(M.L);
    }
    LIFE.dirFlag = f;
  }
  const G = LIFE.gridMarshal;
  if (G) {
    // en la F1 un comisario al fondo de la grilla agita la verde cuando todos están formados; después se encienden las luces
    const waving = race.state === 'lights' && race.lightsT < 2.6;
    if (waving) armFlag(G.M.R, 'g', t, G.ph, false); else if (G.M.R.cur !== null) armIdle(G.M.R);
  }
}
// bandera que ve el auto (puesto siguiente dentro de 280 m)
function flagForCar(race, c) {
  if (!race || !c) return null;
  if (c.finished && race.mode === 'race') return 'chk';
  if (c.dsq) return 'k';
  if (race.vsc && race.vsc.red) return 'r';
  if (c.meatball) return 'mb';
  if (c.bwLap != null && c.lap <= c.bwLap + 1 && race.time - (c.bwT || 0) < 25) return 'bw';
  if (race.mode === 'race' && race.leaderDone) return 'chk';
  if (race.time - (c.blueT || -99) < 5) return 'b';
  const L = race.T.L; let best = null, bd = 1e9;
  for (const p of LIFE.marshals) { let d = (p.s - c.s) % L; if (d < 0) d += L; if (d < 280 && d < bd && p.cur) { bd = d; best = p.cur; } }
  if (!best && race.vsc) return 'yy';
  return best;
}

/* ---------- Helicóptero, dirigible, pájaros ---------- */
function buildSkyLife(W, T, tod, rain) {
  const g = {};
  // helicóptero de TV
  const heli = new THREE.Group();
  const hm = new THREE.MeshStandardMaterial({ color: '#1b3a6b', roughness: 0.4, metalness: 0.5 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 8), hm); body.scale.set(1, 0.9, 1.7); heli.add(body);
  const tail = new THREE.Mesh(BOX, hm); tail.scale.set(0.25, 0.3, 4.5); tail.position.set(0, 0.2, -3.6); heli.add(tail);
  const fin = new THREE.Mesh(BOX, hm); fin.scale.set(0.1, 1.2, 0.6); fin.position.set(0, 0.7, -5.7); heli.add(fin);
  const rotorM = new THREE.MeshBasicMaterial({ color: '#111', transparent: true, opacity: 0.55 });
  const rotor = new THREE.Mesh(BOX, rotorM); rotor.scale.set(9, 0.05, 0.25); rotor.position.y = 1.3; heli.add(rotor);
  const rotor2 = rotor.clone(); rotor2.rotation.y = Math.PI / 2; heli.add(rotor2);
  const skid = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: '#222' })); skid.scale.set(1.8, 0.08, 2.4); skid.position.y = -1.25; heli.add(skid);
  const blink = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff2020' })); blink.position.set(0, -0.9, 0); heli.add(blink);
  heli.position.set(0, 300, 0); W.add(heli); g.heli = { m: heli, rotor, rotor2, blink, a: 0, pos: new THREE.Vector3() };
  // dirigible
  if (rain < 0.5) {
    const blimp = new THREE.Group();
    const adTex = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#f4f4f4'; c.fillRect(0, 0, w, h); c.fillStyle = '#e10600'; c.font = 'bold 70px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('VELOX · F1', w / 2, h / 2 + 4); });
    const bm = new THREE.MeshStandardMaterial({ map: adTex, roughness: 0.6, emissive: tod === 'night' ? '#555' : '#000', emissiveMap: tod === 'night' ? adTex : null });
    const env = new THREE.Mesh(new THREE.SphereGeometry(8, 24, 12), bm); env.scale.set(1, 1, 3.2); env.rotation.y = Math.PI / 2; blimp.add(env);
    const gon = new THREE.Mesh(BOX, new THREE.MeshLambertMaterial({ color: '#333' })); gon.scale.set(2.5, 1.6, 5); gon.position.y = -8.4; gon.rotation.y = Math.PI / 2; blimp.add(gon);
    for (const r of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { const f = new THREE.Mesh(BOX, new THREE.MeshLambertMaterial({ color: '#e10600' })); f.scale.set(0.3, 5, 4); f.position.set(-24, 0, 0); f.rotation.x = r; f.translateY(4); blimp.add(f); }
    blimp.position.set(0, 260, 0); W.add(blimp); g.blimp = { m: blimp, a: Math.random() * 6 };
  }
  // pájaros
  g.birds = [];
  if (tod !== 'night' && rain < 0.3) {
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, -0.9, 0.25, -0.2, 0, 0, -0.2, 0, 0, 0.3, 0.9, 0.25, -0.2, 0, 0, -0.2], 3));
    bg.computeVertexNormals();
    const bmat = new THREE.MeshBasicMaterial({ color: '#222', side: THREE.DoubleSide });
    const rnd = mulberry32(hashStr(T.def.id + 'birds'));
    for (let f = 0; f < 4; f++) {
      const cx = T.bb.x0 + rnd() * (T.bb.x1 - T.bb.x0), cz = T.bb.z0 + rnd() * (T.bb.z1 - T.bb.z0);
      const flock = { cx, cz, r: 80 + rnd() * 150, h: 45 + rnd() * 50, sp: 0.08 + rnd() * 0.08, a: rnd() * 6, b: [] };
      for (let k = 0; k < 10; k++) { const m = new THREE.Mesh(bg, bmat); m.userData.o = [(rnd() - 0.5) * 14, (rnd() - 0.5) * 5, (rnd() - 0.5) * 14, rnd() * 6]; W.add(m); flock.b.push(m); }
      g.birds.push(flock);
    }
  }
  // fuegos artificiales / confeti (puntos con color por partícula)
  const FN = 1500, fg = new THREE.BufferGeometry();
  const fp = new Float32Array(FN * 3).fill(-9999), fc = new Float32Array(FN * 3);
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('color', new THREE.BufferAttribute(fc, 3));
  const fw = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.9, map: TEX.soft, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  fw.frustumCulled = false; W.add(fw);
  g.fw = { pts: fw, p: fp, c: fc, v: new Float32Array(FN * 3), life: new Float32Array(FN), n: FN, head: 0 };
  LIFE.sky = g;
}
function fireworkBurst(x, y, z) {
  const F = LIFE.sky && LIFE.sky.fw; if (!F) return;
  const hue = Math.random(), col = new THREE.Color().setHSL(hue, 1, 0.6), col2 = new THREE.Color().setHSL((hue + 0.15) % 1, 1, 0.7);
  for (let k = 0; k < 140; k++) {
    const i = F.head; F.head = (F.head + 1) % F.n;
    const th = Math.random() * 6.28, ph = Math.acos(2 * Math.random() - 1), sp = 14 + Math.random() * 6;
    F.p[i * 3] = x; F.p[i * 3 + 1] = y; F.p[i * 3 + 2] = z;
    F.v[i * 3] = Math.sin(ph) * Math.cos(th) * sp; F.v[i * 3 + 1] = Math.cos(ph) * sp; F.v[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp;
    const c = k % 3 ? col : col2; F.c[i * 3] = c.r; F.c[i * 3 + 1] = c.g; F.c[i * 3 + 2] = c.b; F.life[i] = 1.6 + Math.random() * 0.8;
  }
  if (AUDIO.ctx) AUDIO.boom(Math.hypot(x - GFX.camera.position.x, z - GFX.camera.position.z));
}

/* ---------- Volante + guantes (cámara cockpit) ---------- */
function buildSteeringWheel(team) {
  const g = new THREE.Group();
  const carbon = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.45, metalness: 0.4 });
  const grip = new THREE.MeshStandardMaterial({ color: '#2a2a2e', roughness: 0.9 });
  const body = new THREE.Mesh(BOX, carbon); body.scale.set(0.3, 0.15, 0.04); g.add(body);
  for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.17, 8), grip); h.position.set(sx * 0.165, 0, 0); g.add(h); }
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
  const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.06), new THREE.MeshBasicMaterial({ map: tex })); scr.position.set(0, 0.01, -0.022); scr.rotation.y = Math.PI; g.add(scr);
  const btnCols = ['#e10600', '#ffd400', '#1e88e5', '#22c55e'];
  btnCols.forEach((c, k) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 8), new THREE.MeshBasicMaterial({ color: c })); b.rotation.x = Math.PI / 2; b.position.set((k < 2 ? -1 : 1) * 0.1, (k % 2 ? -0.04 : 0.04), -0.022); g.add(b); });
  const leds = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: '#22c55e' })); leds.scale.set(0.16, 0.01, 0.01); leds.position.set(0, 0.07, -0.022); g.add(leds);
  const glove = new THREE.MeshStandardMaterial({ color: team.c1, roughness: 0.8 });
  for (const sx of [-1, 1]) { const gl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), glove); gl.scale.set(1, 1.4, 1); gl.position.set(sx * 0.165, 0, 0.01); g.add(gl); }
  g.userData = { cv, tex, leds };
  return g;
}
function updateSteeringWheel(car, mesh) {
  if (!mesh) return;
  const u = mesh.userData.sw;
  if (!u) return;
  u.rotation.z = car.steer * 1.6;
  const d = u.userData; d.t = (d.t || 0) + 1;
  if (d.t % 4) return;
  const g = d.cv.getContext('2d'); g.fillStyle = '#05070a'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#fff'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.fillText(car.reverse ? 'R' : car.gear, 64, 44);
  g.font = 'bold 14px Arial'; g.fillStyle = '#9cf'; g.fillText(Math.round(car.speed * 3.6), 22, 30); g.fillStyle = '#ffd400'; g.fillText(Math.round(car.ers * 100) + '%', 106, 30);
  g.fillStyle = car.drsOpen ? '#22c55e' : '#333'; g.fillRect(4, 50, 30, 10);
  d.tex.needsUpdate = true;
  const f = clamp((car.rpm - 9000) / 3300, 0, 1); d.leds.scale.x = 0.01 + 0.15 * f; d.leds.material.color.set(f > 0.97 ? '#3b82f6' : f > 0.6 ? '#ef4444' : '#22c55e');
}
function attachSteeringWheel(car) {
  const m = GFX.cars.get(car); if (!m || m.userData.sw) return;
  const sw = buildSteeringWheel(car.team); sw.position.set(0, 0.74, 0.82); sw.rotation.x = -0.35; sw.scale.setScalar(0.8);
  // la rueda gira sobre su propio eje: grupo intermedio
  const holder = new THREE.Group(); holder.position.copy(sw.position); holder.rotation.x = -0.35; sw.position.set(0, 0, 0); sw.rotation.set(0, 0, 0);
  holder.scale.setScalar(0.8); holder.add(sw); m.userData.body.add(holder); m.userData.sw = sw; m.userData.swHolder = holder;
}

/* ---------- Gotas en la lente (lluvia) ---------- */
const LENS = { drops: [], cv: null };
function updateLens(dt, rain, speed, mode) {
  const cv = LENS.cv || (LENS.cv = document.getElementById('lens')); if (!cv) return;
  const active = rain > 0.1 && (mode === 'cockpit' || mode === 'tcam' || mode === 'chase');
  cv.style.opacity = active ? (mode === 'chase' ? 0.5 : 0.9) : 0;
  if (!active) { LENS.drops.length = 0; return; }
  const W = cv.width = Math.round(innerWidth / 2), H = cv.height = Math.round(innerHeight / 2), g = cv.getContext('2d');
  if (Math.random() < rain * dt * 30 && LENS.drops.length < 120) LENS.drops.push({ x: Math.random() * W, y: Math.random() * H, r: 2 + Math.random() * 6, life: 2 + Math.random() * 4 });
  g.clearRect(0, 0, W, H);
  for (let i = LENS.drops.length - 1; i >= 0; i--) {
    const d = LENS.drops[i];
    d.life -= dt; d.y += dt * (8 + speed * 0.9) * (d.r / 5); d.x += (d.x - W / 2) * dt * speed * 0.01;
    if (d.life <= 0 || d.y > H + 10) { LENS.drops.splice(i, 1); continue; }
    const gr = g.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.3, 0, d.x, d.y, d.r);
    gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.7, 'rgba(180,200,220,0.15)'); gr.addColorStop(1, 'rgba(20,30,40,0.35)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(d.x, d.y, d.r, d.r * (1 + speed * 0.01), 0, 0, 7); g.fill();
  }
}

/* ---------- Actualización por cuadro ---------- */
function updateLife(dt, race, focus) {
  LIFE.u.time.value += dt;
  if (typeof updateCity === 'function') updateCity(dt);
  LIFE.u.excite.value = Math.max(0, LIFE.u.excite.value - dt * 0.15);
  const G = LIFE.sky; if (!G) return;
  const t = LIFE.u.time.value;
  // helicóptero sigue al líder (o al foco) a distancia
  if (G.heli) {
    const H = G.heli; let tx = focus ? focus.x : 0, tz = focus ? focus.z : 0, ty = focus ? (focus.y || 0) : 0;
    if (race && race.order && race.order[0] && race.mode === 'race') { const l = race.order[0]; tx = l.x; tz = l.z; ty = l.y || 0; }
    H.a += dt * 0.25;
    const goal = new THREE.Vector3(tx + Math.cos(H.a) * 90, ty + 55, tz + Math.sin(H.a) * 90);
    if (H.pos.lengthSq() === 0) H.pos.copy(goal);
    H.pos.lerp(goal, Math.min(1, dt * 0.4));
    H.m.position.copy(H.pos); H.m.lookAt(tx, ty, tz); H.m.rotateX(0.15);
    H.rotor.rotation.y += dt * 40; H.rotor2.rotation.y += dt * 40;
    H.blink.visible = (t % 1) < 0.15;
  }
  if (G.blimp) {
    const B = G.blimp, T = race ? race.T : null; if (T) {
      B.a += dt * 0.012; const cx = (T.bb.x0 + T.bb.x1) / 2, cz = (T.bb.z0 + T.bb.z1) / 2, R = Math.max(T.bb.x1 - T.bb.x0, T.bb.z1 - T.bb.z0) * 0.45;
      B.m.position.set(cx + Math.cos(B.a) * R, 260, cz + Math.sin(B.a) * R); B.m.rotation.y = -B.a;
    }
  }
  for (const f of G.birds) {
    f.a += dt * f.sp;
    const bx = f.cx + Math.cos(f.a) * f.r, bz = f.cz + Math.sin(f.a) * f.r, dir = f.a + Math.PI / 2;
    for (const m of f.b) {
      const o = m.userData.o; m.position.set(bx + o[0], f.h + o[1] + Math.sin(t * 0.7 + o[3]) * 2, bz + o[2]); m.rotation.y = -dir;
      m.scale.y = 0.4 + Math.abs(Math.sin(t * 9 + o[3])) * 1.2;
    }
  }
  // fuegos artificiales
  const F = G.fw;
  for (let i = 0; i < F.n; i++) {
    if (F.life[i] <= 0) continue; F.life[i] -= dt;
    if (F.life[i] <= 0) { F.p[i * 3 + 1] = -9999; continue; }
    F.v[i * 3 + 1] -= 6 * dt; const dr = 1 - dt * 1.2; F.v[i * 3] *= dr; F.v[i * 3 + 2] *= dr;
    F.p[i * 3] += F.v[i * 3] * dt; F.p[i * 3 + 1] += F.v[i * 3 + 1] * dt; F.p[i * 3 + 2] += F.v[i * 3 + 2] * dt;
    const fade = Math.min(1, F.life[i]); F.c[i * 3] *= 0.995; F.c[i * 3 + 1] *= 0.995; F.c[i * 3 + 2] *= 0.995; if (fade < 0.3) { F.c[i * 3] *= 0.9; F.c[i * 3 + 1] *= 0.9; F.c[i * 3 + 2] *= 0.9; }
  }
  F.pts.geometry.attributes.position.needsUpdate = true; F.pts.geometry.attributes.color.needsUpdate = true;
  // banderas de comisarios
  if (race && race.flagAt) updateMarshals(race, t);
}

/* ---------- Espectadores parados junto a las vallas (más vida fuera de la pista) ---------- */
function buildSpectators(W, T, quality, tod) {
  const urban = !!T.def.urban, N = T.N, rnd = mulberry32(hashStr(T.def.id + 'spect')); LIFE.fanPos = [];
  const q = qv('crowd') * (GFX.mobile ? 0.7 : 1); // en celulares un poco menos de gente alrededor de la pista
  const body = mergeGeos([
    { geo: BOX, m: M4(0.09, 0.42, 0, 0, 0, 0, 0.13, 0.84, 0.15) }, { geo: BOX, m: M4(-0.09, 0.42, 0, 0, 0, 0, 0.13, 0.84, 0.15) },
    { geo: BOX, m: M4(0, 1.13, 0, 0, 0, 0, 0.4, 0.6, 0.24) }, { geo: BOX, m: M4(0.25, 1.12, 0, 0, 0, 0.1, 0.1, 0.58, 0.11) }, { geo: BOX, m: M4(-0.25, 1.12, 0, 0, 0, -0.1, 0.1, 0.58, 0.11) },
  ]);
  const head = new THREE.SphereGeometry(0.12, ...headSegs()); head.translate(0, 1.6, 0);
  // zonas con público: en la ciudad casi toda la vuelta, en autódromos sobre todo cerca de las curvas
  const zone = new Float32Array(N);
  const ph = [rnd() * 6, rnd() * 6, rnd() * 6];
  for (let i = 0; i < N; i++) {
    const u = i / N * Math.PI * 2, wave = 0.5 + 0.3 * Math.sin(u * 7 + ph[0]) + 0.2 * Math.sin(u * 17 + ph[1]);
    const nearCorner = Math.min(1, Math.abs(T.ks[i]) * 160);
    zone[i] = urban ? 0.45 + 0.55 * wave : Math.max(0, wave - 0.45) * 1.6 + nearCorner * 0.6;
  }
  const z = smoothArr(zone, 25, 1);
  const maxN = Math.round((urban ? 9000 : 5000) * q);
  const bodies = new THREE.InstancedMesh(body, crowdMaterial('#ffffff', true), maxN); bodies.userData.audit = 'público';
  const heads = new THREE.InstancedMesh(head, crowdMaterial('#ffffff', true, faceTexture()), maxN);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const shirts = ['#e10600', '#ffd400', '#1e88e5', '#ffffff', '#43a047', '#ff8000', '#8e24aa', '#111111', '#00d2be', '#e91e63', '#f2f2f2', '#2b2b2b', ...TEAMS.map(t => t.c1)];
  const avoid = LIFE.stands.map(s => ({ x: s.x, z: s.z, r: (s.len || 80) / 2 + 6 }));
  const inPit = i => i * DS > T.pitIn - 40 || i * DS < T.pitOut + 40;
  let n = 0;
  for (let i = 0; i < N && n < maxN; i++) for (const side of [-1, 1]) {
    if (n >= maxN) break;
    if (side > 0 && inPit(i)) continue;
    if (rnd() > z[i] * (urban ? 0.9 : 0.55)) continue;
    const wall = side > 0 ? T.wr[i] : T.wl[i], room = side > 0 ? T.roomR[i] : T.roomL[i];
    const rows = 1 + ((rnd() * (urban ? 3 : 2.5)) | 0);
    for (let r = 0; r < rows && n < maxN; r++) {
      const d = wall + 1.4 + r * 0.75 + rnd() * 0.3; if (d > room - 0.4) break;
      const along = (rnd() - 0.5) * 1.6;
      const x = T.x[i] + T.nx[i] * side * d + T.tx[i] * along, zz = T.z[i] + T.nz[i] * side * d + T.tz[i] * along;
      if (avoid.some(a => Math.hypot(a.x - x, a.z - zz) < a.r)) break;
      const gy = T.groundY ? T.groundY(x, zz) : T.y[i] - 0.6;
      let y = gy + 0.03;
      if (gy > T.y[i] + 1.2 || (T.open && T.open[i])) break; // adentro de un terraplén o bajo un puente: no
      { const ni = nearestIdx(T, x, zz); if (ni >= 0 && Math.abs(T.y[ni] - T.y[i]) > 1.0) break; // debajo/encima de otro tramo
        if (ni >= 0) { const sl2 = (x - T.x[ni]) * T.nx[ni] + (zz - T.z[ni]) * T.nz[ni]; if (Math.abs(sl2) <= (sl2 > 0 ? T.wr[ni] : T.wl[ni]) + 0.8) break; } } // dentro de la pista/escape de otro punto (horquillas, tramos cercanos)
      dummy.position.set(x, y, zz); dummy.rotation.set(0, Math.atan2(-T.nx[i] * side, -T.nz[i] * side) + (rnd() - 0.5) * 0.8, 0);
      const sc = 0.92 + rnd() * 0.16; dummy.scale.set(sc, sc, sc); dummy.updateMatrix();
      bodies.setMatrixAt(n, dummy.matrix); heads.setMatrixAt(n, dummy.matrix); if (n % 3 === 0) LIFE.fanPos.push([x, y + 1.7, zz]);
      col.set(shirts[(rnd() * shirts.length) | 0]).convertSRGBToLinear(); if (tod === 'night') col.multiplyScalar(0.8); bodies.setColorAt(n, col);
      col.set(SKIN[(rnd() * SKIN.length) | 0]); heads.setColorAt(n, col); n++;
    }
  }
  bodies.count = heads.count = n;
  [bodies, heads].forEach(m => { if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; W.add(m); });
  LIFE.spectators = n;
}

/* ---------- Garajes de cada equipo + mecánicos que atienden la parada ---------- */

/* ---------- Interior detallado de los garajes (todo fusionado con colores por vértice: 2 draw calls por garaje) ---------- */
function mergeColored(list) {
  let n = 0; const parts = [];
  for (const it of list) { const g = it.geo.index ? it.geo.toNonIndexed() : it.geo.clone(); g.applyMatrix4(it.m); parts.push([g, it.c]); n += g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), c = new THREE.Color();
  let o = 0;
  for (const [g, cc] of parts) {
    const k = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    c.set(cc).convertSRGBToLinear(); for (let i = 0; i < k; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
    o += k; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
let TELE_TEX = null;
function telemetryTex() {
  if (TELE_TEX) return TELE_TEX;
  return TELE_TEX = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#060a12'; g.fillRect(0, 0, w, h);
    const rnd = mulberry32(77);
    // 4 paneles: velocidad, acelerador/freno, mapa, tiempos
    g.strokeStyle = '#1b2a40'; g.lineWidth = 1; for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const trace = (col, y0, amp, f) => { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); for (let x = 0; x < w / 2; x++) { const v = Math.sin(x * f) * 0.6 + Math.sin(x * f * 2.7 + 1) * 0.3 + (rnd() - 0.5) * 0.15; x ? g.lineTo(x, y0 - v * amp) : g.moveTo(x, y0 - v * amp); } g.stroke(); };
    trace('#3fe07a', 30, 18, 0.09); trace('#ff4d4d', 62, 10, 0.13); trace('#4dabff', 96, 14, 0.07);
    g.strokeStyle = '#ffd400'; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.2) { const r = 26 + Math.sin(a * 3) * 8 + Math.cos(a * 5) * 4, x = w * 0.75 + Math.cos(a) * r, y = 38 + Math.sin(a) * r * 0.6; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke();
    g.fillStyle = '#e6edf7'; g.font = 'bold 11px monospace';
    ['P1  1:21.304', 'P2  1:21.512', 'P3  1:21.987', 'S1 26.1 S2 28.0'].forEach((t, k) => g.fillText(t, w * 0.53, 82 + k * 12));
  });
}
function garageInterior(tm, W2, depth, tod) {
  const L = [], scr = [];
  const B = (x, y, z, sx, sy, sz, c, ry) => L.push({ geo: BOX, m: M4(x, y, z, 0, ry || 0, 0, sx, sy, sz), c });
  const CY = new THREE.CylinderGeometry(1, 1, 1, 12), CYs = new THREE.CylinderGeometry(1, 1, 1, 7), TOR = new THREE.TorusGeometry(1, 0.22, 6, 18);
  const C = (x, y, z, r, h, c, rx, rz, lo) => L.push({ geo: lo ? CYs : CY, m: M4(x, y, z, rx || 0, 0, rz || 0, r, h, r), c });
  const hx = W2 / 2 - 0.2, dark = '#23262d', steel = '#9aa1ab', black = '#121316', c1 = tm.c1, c2 = tm.c2;
  // piso epoxi: contorno del auto, franjas del equipo y zona de seguridad amarilla
  for (const [x, z, sx, sz] of [[-1.15, 5.6, 0.08, 5.8], [1.15, 5.6, 0.08, 5.8], [0, 2.7, 2.38, 0.08], [0, 8.5, 2.38, 0.08]]) B(x, 0.07, z, sx, 0.012, sz, '#e8e8e8');
  for (const sd of [-1, 1]) B(sd * (hx - 0.35), 0.07, depth / 2, 0.22, 0.012, depth - 0.4, c1);
  B(0, 0.07, 0.35, W2 - 0.5, 0.012, 0.12, '#ffd400');
  // ductos y bandejas de cables en el techo
  for (const sd of [-1, 1]) { C(sd * 3.2, 4.25, depth / 2, 0.22, depth - 0.6, '#b8bec6', Math.PI / 2, 0, true); B(sd * 1.6, 4.4, depth / 2, 0.35, 0.06, depth - 0.8, '#5b616b'); }
  for (let z = 1.5; z < depth - 1; z += 2.4) B(0, 4.32, z, W2 - 0.6, 0.05, 0.06, '#5b616b');
  // mangueras de aire que bajan del techo para las pistolas
  for (const x of [-2.2, 2.2]) { C(x, 3.4, 0.8, 0.035, 1.8, '#f0c419', 0, 0, true); TOR && L.push({ geo: TOR, m: M4(x, 2.45, 0.8, Math.PI / 2, 0, 0, 0.18, 0.18, 0.18), c: '#f0c419' }); }
  // pared de herramientas (izquierda): panel perforado + herramientas colgadas
  B(-hx + 0.05, 1.75, 7.6, 0.06, 1.6, 3.8, '#3a3e46');
  const rnd = mulberry32(hashStr(tm.id + 'tools'));
  for (let i = 0; i < 22; i++) {
    const z = 5.9 + (i % 11) * 0.32, y = i < 11 ? 2.2 : 1.45, kind = (rnd() * 4) | 0, tcol = ['#c62828', steel, '#1565c0', '#f9a825'][(rnd() * 4) | 0];
    if (kind === 0) B(-hx + 0.11, y, z, 0.03, 0.42, 0.05, steel); // llave
    else if (kind === 1) { B(-hx + 0.11, y - 0.1, z, 0.035, 0.26, 0.05, tcol); B(-hx + 0.11, y + 0.1, z, 0.03, 0.16, 0.025, steel); } // destornillador
    else if (kind === 2) { B(-hx + 0.11, y, z, 0.035, 0.32, 0.045, tcol); B(-hx + 0.11, y + 0.18, z, 0.05, 0.07, 0.16, '#555'); } // martillo
    else { B(-hx + 0.11, y, z, 0.04, 0.22, 0.12, tcol); } // pinza / medidor
  }
  // bancos de trabajo (derecha) con cajonera del equipo, morsa, caja de herramientas y notebook
  for (const z of [6.2, 8.7]) {
    B(hx - 0.42, 0.95, z, 0.8, 0.06, 2.2, '#8d6e4f');
    B(hx - 0.42, 0.48, z, 0.74, 0.86, 2.1, c2);
    for (let q = 0; q < 4; q++) { B(hx - 0.81, 0.18 + q * 0.21, z, 0.02, 0.012, 1.9, black); B(hx - 0.82, 0.25 + q * 0.21, z, 0.02, 0.025, 0.4, steel); }
    B(hx - 0.4, 1.12, z - 0.6, 0.38, 0.28, 0.6, '#c62828'); B(hx - 0.4, 1.28, z - 0.6, 0.06, 0.04, 0.3, black); // caja roja
    B(hx - 0.55, 1.06, z + 0.4, 0.16, 0.14, 0.22, '#37474f'); B(hx - 0.68, 1.1, z + 0.4, 0.06, 0.06, 0.3, steel); // morsa
    B(hx - 0.3, 0.99, z + 0.85, 0.32, 0.02, 0.24, '#2b2b2b'); // notebook
    scr.push({ geo: new THREE.PlaneGeometry(0.3, 0.2), m: M4(hx - 0.17, 1.09, z + 0.85, 0, -Math.PI / 2, 0.35) });
  }
  // gabinete rodante grande del equipo con cajones y manijas
  for (const [x, z] of [[-hx + 0.6, 9.8], [-hx + 0.6, 3.2]]) {
    B(x, 0.62, z, 0.75, 1.1, 1.3, c1); B(x, 1.2, z, 0.8, 0.05, 1.35, '#cfd3d8');
    for (let q = 0; q < 6; q++) { B(x + 0.39, 0.22 + q * 0.17, z, 0.02, 0.01, 1.2, black); B(x + 0.4, 0.28 + q * 0.17, z, 0.03, 0.02, 0.5, steel); }
    C(x - 0.2, 0.06, z - 0.5, 0.06, 0.08, black, Math.PI / 2, 0, true); C(x - 0.2, 0.06, z + 0.5, 0.06, 0.08, black, Math.PI / 2, 0, true);
  }
  // rack de neumáticos con mantas térmicas (juego listo para la parada)
  B(-1.8, 1.2, depth - 0.55, 3.2, 0.05, 0.75, steel); B(-1.8, 0.05, depth - 0.55, 3.2, 0.05, 0.75, steel);
  for (const x of [-3.35, -0.25]) B(x, 1.2, depth - 0.55, 0.05, 2.4, 0.05, steel);
  for (let q = 0; q < 4; q++) {
    const x = -3.0 + q * 0.8;
    C(x, 1.6, depth - 0.55, 0.37, 0.33, black, Math.PI / 2); C(x, 1.6, depth - 0.55, 0.39, 0.25, q % 2 ? c1 : '#d32f2f', Math.PI / 2); // manta
    B(x, 1.6, depth - 0.39, 0.05, 0.05, 0.03, '#ffd400'); // cable de la manta
  }
  // carrito con el juego de ruedas para la próxima parada, cerca de la entrada
  B(3.6, 0.28, 1.4, 1.4, 0.06, 0.9, steel); for (const [a, b] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]]) C(3.6 + a, 0.1, 1.4 + b, 0.08, 0.06, black, Math.PI / 2, 0, true);
  for (const q of [-0.35, 0.35]) { C(3.6 + q, 0.62, 1.4, 0.36, 0.33, black); C(3.6 + q, 0.62, 1.4, 0.38, 0.22, '#d32f2f'); }
  // pistolas neumáticas en su soporte
  B(-3.9, 1.0, 1.0, 0.08, 2.0, 0.08, '#555'); B(-3.9, 1.55, 1.0, 0.7, 0.05, 0.25, '#555');
  for (let q = 0; q < 4; q++) { const x = -4.2 + q * 0.2; C(x, 1.42, 1.0, 0.045, 0.22, black, 0, 0, true); B(x, 1.3, 0.94, 0.05, 0.12, 0.05, '#f0c419'); }
  // gatos delantero y trasero apoyados en la pared
  B(4.4, 0.5, 4.2, 0.12, 1.0, 0.12, c2, 0); B(4.4, 0.08, 3.7, 0.5, 0.12, 0.7, c2); B(4.4, 1.02, 4.2, 0.6, 0.05, 0.05, black);
  B(4.4, 0.5, 9.9, 0.12, 1.0, 0.12, c2, 0); B(4.4, 0.08, 10.4, 0.5, 0.12, 0.7, c2);
  // trompa de repuesto en su soporte
  B(-1.6, 0.5, 9.7, 0.6, 0.5, 0.6, '#444'); B(-1.6, 0.85, 9.7, 0.36, 0.22, 1.9, c1); B(-1.6, 0.8, 8.8, 1.5, 0.05, 0.4, c1);
  // matafuegos y tubos de aire comprimido
  C(hx - 0.25, 0.32, 0.8, 0.09, 0.62, '#d32f2f'); C(hx - 0.25, 0.68, 0.8, 0.03, 0.1, black);
  for (const z of [10.4, 10.75]) C(hx - 0.3, 0.75, z, 0.13, 1.5, '#2e7d32');
  // muro del fondo: panel oscuro con logo (el cartel va aparte) y soporte de pantallas de telemetría
  B(0, 2.9, depth - 0.2, W2 * 0.7, 1.6, 0.06, '#15171c');
  B(2.6, 1.4, depth - 1.6, 0.08, 1.6, 0.08, '#555'); B(2.6, 2.2, depth - 1.6, 2.0, 0.06, 0.06, '#555');
  for (const x of [1.95, 2.6, 3.25]) { B(x, 2.35, depth - 1.62, 0.62, 0.38, 0.05, black); scr.push({ geo: new THREE.PlaneGeometry(0.56, 0.32), m: M4(x, 2.35, depth - 1.65, 0, Math.PI, 0) }); }
  // escritorio de ingenieros con 2 monitores
  B(-0.6, 0.75, depth - 2.3, 2.0, 0.05, 0.8, '#3a3e46'); B(-0.6, 0.38, depth - 2.3, 1.9, 0.72, 0.05, '#2a2d33');
  for (const x of [-1.1, -0.1]) { B(x, 1.1, depth - 2.5, 0.75, 0.45, 0.04, black); scr.push({ geo: new THREE.PlaneGeometry(0.7, 0.4), m: M4(x, 1.1, depth - 2.53, 0, Math.PI, 0) }); }
  for (const x of [-1.1, -0.1]) { B(x, 0.45, depth - 1.6, 0.45, 0.06, 0.45, '#222'); B(x, 0.22, depth - 1.6, 0.05, 0.4, 0.05, steel); }
  // caballetes para el auto
  for (const z of [3.6, 7.6]) for (const x of [-0.7, 0.7]) { B(x, 0.22, z, 0.08, 0.4, 0.08, '#e0a000'); B(x, 0.03, z, 0.35, 0.04, 0.35, '#e0a000'); }
  const geo = mergeColored(L);
  const sgeo = scr.length ? mergeGeos(scr) : null;
  return { geo, sgeo };
}
const GAR = { teams: [], crew: null, heads: null };
function garageSign(team) {
  return canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#0d0f14'; g.fillRect(0, 0, w, h); g.fillStyle = team.c1; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
    g.fillStyle = '#fff'; g.font = 'bold 40px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(team.name.toUpperCase(), w / 2, h / 2 + 2); });
}
function buildGarages(W, T, teams, tod) {
  GAR.teams = []; const H = humanGeos(), per = 10, n = teams.length * per;
  const floorM = new THREE.MeshStandardMaterial({ color: '#2b2e35', roughness: 0.6, metalness: 0.1 }), wallM = new THREE.MeshStandardMaterial({ color: '#d9dde3', roughness: 0.7 });
  const tyreM = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.9 }), lightM = new THREE.MeshBasicMaterial({ color: '#f4f7ff' });
  const tyreG = new THREE.CylinderGeometry(0.34, 0.34, 0.3, 14), bandG = new THREE.TorusGeometry(0.3, 0.025, 4, 16); bandG.rotateX(Math.PI / 2);
  const crew = new THREE.InstancedMesh(H.suit, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.75 }), n);
  const heads = new THREE.InstancedMesh(H.head, new THREE.MeshLambertMaterial({ map: faceTexture() }), n);
  const col = new THREE.Color(), rnd = mulberry32(31);
  teams.forEach((tm, k) => {
    const dBox = pitBoxD(T, k), s = T.pitIn + dBox, p = sampleAt(T, s), head = Math.atan2(p.tx, p.tz);
    const at = (along, out, y) => new THREE.Vector3(p.x + p.tx * along + p.nx * out, p.y + (y || 0), p.z + p.tz * along + p.nz * out);
    const G = new THREE.Group(); W.add(G);
    const put = (mesh, along, out, y, sx, sy, sz) => { mesh.position.copy(at(along, out, y)); mesh.rotation.y = head; if (sx) mesh.scale.set(sx, sy, sz); G.add(mesh); return mesh; };
    const tc1 = new THREE.MeshStandardMaterial({ color: tm.c1, roughness: 0.5 }), tc2 = new THREE.MeshStandardMaterial({ color: tm.c2, roughness: 0.5 });
    tc1.color.convertSRGBToLinear(); tc2.color.convertSRGBToLinear();
    const o0 = T.pitLat + 4.6, depth = 11.6, mid = o0 + depth / 2, W2 = PIT_BOX;
    // estructura: piso, paredes laterales, fondo con los colores del equipo, techo con cartel
    const fl = put(new THREE.Mesh(BOX, floorM), 0, mid, 0.03, W2 - 0.2, 0.06, depth); fl.rotation.y = head + Math.PI / 2;
    for (const sd of [-1, 1]) { const w = put(new THREE.Mesh(BOX, wallM), sd * W2 / 2, mid, 2.3, 0.25, 4.6, depth); w.rotation.y = head + Math.PI / 2; }
    put(new THREE.Mesh(BOX, tc1), 0, o0 + depth, 2.3, 0.3, 4.6, W2).rotation.y = head + Math.PI / 2;
    const back = G.children[G.children.length - 1]; back.scale.set(W2, 4.6, 0.3);
    const roof = put(new THREE.Mesh(BOX, wallM), 0, mid, 4.75, 1, 1, 1); roof.rotation.y = head + Math.PI / 2; roof.scale.set(W2 + 0.3, 0.3, depth + 0.6);
    const fascia = put(new THREE.Mesh(BOX, tc2), 0, o0 - 0.1, 4.45, 1, 1, 1); fascia.rotation.y = head + Math.PI / 2; fascia.scale.set(W2 + 0.2, 0.75, 0.2);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(W2 * 0.92, 0.6), new THREE.MeshBasicMaterial({ map: garageSign(tm) }));
    sign.position.copy(at(0, o0 - 0.22, 4.45)); sign.rotation.y = Math.atan2(-p.nx, -p.nz); G.add(sign);
    for (const a of [-2.5, 2.5]) { const lt = put(new THREE.Mesh(BOX, lightM), a, mid, 4.55, 1, 1, 1); lt.rotation.y = head + Math.PI / 2; lt.scale.set(0.5, 0.06, depth * 0.8); }
    // neumáticos apilados (blandos, medios, duros) con su franja de color
    ['S', 'M', 'H'].forEach((cp, j) => { for (let t = 0; t < 4; t++) {
      const ty = new THREE.Mesh(tyreG, tyreM); ty.position.copy(at(-W2 / 2 + 1.0 + j * 0.8, o0 + depth - 1.0, 0.15 + t * 0.31)); G.add(ty);
      const bd = new THREE.Mesh(bandG, new THREE.MeshBasicMaterial({ color: COMPOUNDS[cp].color })); bd.position.copy(ty.position); bd.position.y += 0.15; G.add(bd); } });
    // gabinetes de herramientas, pantallas y alerón de repuesto en la pared
    for (const a of [2.2, 3.6]) { const cab = put(new THREE.Mesh(BOX, tc2), a, o0 + depth - 0.6, 0.55, 1, 1, 1); cab.rotation.y = head + Math.PI / 2; cab.scale.set(1.2, 1.1, 0.6); }
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), new THREE.MeshBasicMaterial({ color: tod === 'night' ? '#4aa3ff' : '#2b6fd6' }));
    scr.position.copy(at(0.2, o0 + depth - 0.17, 2.1)); scr.rotation.y = Math.atan2(-p.nx, -p.nz); G.add(scr);
    const wing = put(new THREE.Mesh(BOX, tc1), -0.2, o0 + depth - 0.2, 3.3, 1, 1, 1); wing.rotation.y = head; wing.scale.set(1.8, 0.35, 0.06); wing.position.copy(at(0, o0 + depth - 0.2, 3.3)); wing.rotation.y = head + Math.PI / 2; wing.scale.set(1.9, 0.35, 0.06);
    // interior detallado: un grupo local con x = a lo largo del pit, z = hacia el fondo del garaje
    {
      const IG = new THREE.Group(); IG.position.copy(at(0, o0, 0)); IG.rotation.y = Math.atan2(p.nx, p.nz); G.add(IG);
      const inter = garageInterior(tm, W2, depth, tod);
      const im = new THREE.Mesh(inter.geo, GAR.propMat || (GAR.propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.15 }))); im.receiveShadow = true; IG.add(im);
      if (inter.sgeo) IG.add(new THREE.Mesh(inter.sgeo, GAR.scrMat || (GAR.scrMat = new THREE.MeshBasicMaterial({ map: telemetryTex(), side: THREE.DoubleSide }))));
      // logo grande del equipo en el fondo
      const logo = new THREE.Mesh(new THREE.PlaneGeometry(W2 * 0.66, 0.85), new THREE.MeshBasicMaterial({ map: garageSign(tm) })); logo.position.set(0, 3.15, depth - 0.25); logo.rotation.y = Math.PI; IG.add(logo);
    }
    // semáforo de salida del box (rojo con el auto detenido, verde al soltarlo)
    const pole = put(new THREE.Mesh(BOX, wallM), W2 / 2 - 0.4, T.pitLat + 3.6, 1.1, 1, 1, 1); pole.scale.set(0.12, 2.2, 0.12);
    const lampM = new THREE.MeshBasicMaterial({ color: '#2a0000' }); const lamp = put(new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), lampM), W2 / 2 - 0.4, T.pitLat + 3.6, 2.25);
    // marca del box en el pit lane
    const mk = new THREE.Mesh(new THREE.PlaneGeometry(3, 6.5), new THREE.MeshBasicMaterial({ color: tm.c2, transparent: true, opacity: 0.5 }));
    mk.position.copy(at(0, T.pitLat, 0.02)); mk.rotation.order = 'YXZ'; mk.rotation.y = head; mk.rotation.x = -Math.PI / 2; G.add(mk);
    // mecánicos: posición de espera (dentro del garaje) y de trabajo (alrededor del auto)
    const idle = [], work = [];
    for (let j = 0; j < per; j++) idle.push([-3.6 + (j % 5) * 1.8, o0 + 3 + Math.floor(j / 5) * 2.2]);
    // pistolas (4), portadores de ruedas (4), gato delantero y trasero
    [[1.75, -1.5], [1.75, 1.5], [-1.65, -1.5], [-1.65, 1.5], [1.75, -2.4], [1.75, 2.4], [-1.65, -2.4], [-1.65, 2.4], [3.6, 0], [-3.3, 0]].forEach(([a, l]) => work.push([a, T.pitLat + l]));
    const team = { id: tm.id, k, p, head, idle, work, lampM, blend: 0, base: k * per, c1: tm.c1, c2: tm.c2 };
    GAR.teams.push(team);
    for (let j = 0; j < per; j++) { col.set(j === 8 || j === 9 ? tm.c2 : tm.c1).convertSRGBToLinear(); crew.setColorAt(team.base + j, col); col.set(SKIN[(rnd() * SKIN.length) | 0]); heads.setColorAt(team.base + j, col); }
  });
  GAR.crew = crew; GAR.heads = heads; GAR.dummy = new THREE.Object3D();
  [crew, heads].forEach(m => { if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; W.add(m); });
  for (const t of GAR.teams) placeCrew(t, true);
}
function placeCrew(t, force) {
  const D = GAR.dummy, p = t.p, e = t.blend * t.blend * (3 - 2 * t.blend);
  for (let j = 0; j < t.idle.length; j++) {
    const a = lerp(t.idle[j][0], t.work[j][0], e), o = lerp(t.idle[j][1], t.work[j][1], e);
    D.position.set(p.x + p.tx * a + p.nx * o, p.y, p.z + p.tz * a + p.nz * o);
    // esperando: miran al pit lane; trabajando: miran al auto
    const lookA = lerp(0, t.work[j][0] > 0 ? -1 : 1, e), lookO = lerp(-1, (T_LAT_CAR(t) - o) > 0 ? 1 : -1, e);
    D.rotation.set(0, Math.atan2(p.tx * lookA + p.nx * lookO, p.tz * lookA + p.nz * lookO), 0); D.scale.setScalar(1); D.updateMatrix();
    GAR.crew.setMatrixAt(t.base + j, D.matrix); GAR.heads.setMatrixAt(t.base + j, D.matrix);
  }
  GAR.crew.instanceMatrix.needsUpdate = true; GAR.heads.instanceMatrix.needsUpdate = true;
}
function T_LAT_CAR(t) { return t.work[8][1]; }
function updateGarages(race, dt) {
  if (!GAR.crew || !race) return;
  for (const t of GAR.teams) {
    // ¿viene un auto del equipo? los mecánicos salen a la calle de boxes
    let want = 0, lamp = '#2a0000';
    for (const c of race.cars) {
      if (!c.pit || c.team.id !== t.id) continue;
      const P = c.pit;
      if (P.phase === 'stop') { want = 1; lamp = '#ff1a1a'; }
      else if (P.phase === 'in' && P.d > P.boxD - 90) want = 1;
      else if (P.phase === 'out' && P.d < P.boxD + 8) { want = 1; lamp = '#22ff55'; }
    }
    t.lampM.color.set(lamp);
    const nb = clamp(t.blend + (want ? dt * 1.6 : -dt * 0.7), 0, 1);
    if (nb !== t.blend) { t.blend = nb; placeCrew(t); }
  }
}
