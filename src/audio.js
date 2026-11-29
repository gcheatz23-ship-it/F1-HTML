/* =========================================================================
   AUDIO procedural (WebAudio): motor V6 híbrido, turbo, neumáticos, viento,
   golpes, lluvia, público, pianos, semáforo y radio del ingeniero (voz)
   ========================================================================= */
const AUDIO = {
  ctx: null, master: null, on: true, vol: { master: 0.8, engine: 0.8, fx: 0.8 }, voice: true,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.knee.value = 12; comp.connect(ctx.destination);
    this.master = ctx.createGain(); this.master.gain.value = this.vol.master; this.master.connect(comp);
    this.engBus = ctx.createGain(); this.engBus.gain.value = this.vol.engine; this.engBus.connect(this.master);
    this.fxBus = ctx.createGain(); this.fxBus.gain.value = this.vol.fx; this.fxBus.connect(this.master);
    // ruido blanco compartido
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    // curva de distorsión
    const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 2.6); }
    this.curve = curve;
    this.player = this.makeEngine(true);
    this.others = [this.makeEngine(false), this.makeEngine(false), this.makeEngine(false), this.makeEngine(false)];
    this.wind = this.makeNoise('lowpass', 400, 0.3);
    this.squeal = this.makeNoise('bandpass', 1100, 2.5);
    this.squealTone = ctx.createOscillator(); this.squealTone.type = 'sine'; this.squealTone.frequency.value = 6;
    this.sqG = ctx.createGain(); this.sqG.gain.value = 0; this.squealTone.connect(this.sqG); this.sqG.connect(this.squeal.g.gain); this.squealTone.start(); // trémolo irregular
    this.gravel = this.makeNoise('bandpass', 250, 1.2);
    this.rain = this.makeNoise('highpass', 2500, 0.5);
    this.crowd = this.makeNoise('bandpass', 900, 0.8);
    // pianos: golpeteo grave (ruido filtrado modulado por la velocidad sobre las franjas)
    const kn = this.makeNoise('lowpass', 160, 0.7); kn.g.gain.value = 0;
    this.kerb = ctx.createOscillator(); this.kerb.type = 'sine'; this.kerb.frequency.value = 30;
    const km = ctx.createGain(); km.gain.value = 0.5; kn.f.disconnect(); const kam = ctx.createGain(); kam.gain.value = 0.5; kn.f.connect(kam); kam.connect(kn.g); this.kerb.connect(km); km.connect(kam.gain); // modulación antes del volumen: con volumen 0 hay silencio
    this.kerbG = kn.g; this.kerb.start();

    this.initExtra();
  },
  setVolumes() { if (!this.ctx) return; this.musicBus && (this.musicVol = this.musicVol); this.master.gain.value = this.on ? this.vol.master : 0; this.engBus.gain.value = this.vol.engine; this.fxBus.gain.value = this.vol.fx; },
  makeNoise(type, freq, q) {
    const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(this.fxBus); src.start(0, Math.random() * 1.5);
    return { src, f, g };
  },
  // Muestra procedural de motor: cada explosión de cilindro es un pulso de presión con resonancia
  // del escape + ruido, con pequeñas diferencias entre cilindros (lo que da el "carácter" real)
  makeEngineBuffer(seed, bright) {
    const ctx = this.ctx, sr = ctx.sampleRate, fireHz = 300;          // 300 explosiones/s = V6 a 6000 rpm
    const P = Math.round(sr / fireHz), nFire = 96, len = P * nFire;
    this.engBaseRpm = sr / P * 20;
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const cyl = [1.0, 0.86, 0.95, 0.9, 1.04, 0.83];
    const reso = 2.6 + bright * 1.6;
    for (let k = 0; k < nFire; k++) {
      const amp = cyl[k % 6] * (0.85 + rnd() * 0.3), start = k * P + Math.round((rnd() - 0.5) * P * 0.12);
      const decay = P * (0.22 + rnd() * 0.06), ph = rnd() * 6.28;
      for (let t = 0; t < P * 2.2; t++) {
        const i = (start + t + len) % len, e = Math.exp(-t / decay);
        const body = Math.sin(2 * Math.PI * t * 0.5 / P + ph) * Math.exp(-t / (P * 0.7)) * 0.55;  // golpe grave
        const ring = Math.sin(2 * Math.PI * t * reso / P) * e * 0.5;                               // resonancia del escape
        const n = (rnd() * 2 - 1) * e * (0.35 + bright * 0.2);                                     // aspereza
        d[i] += amp * (body + ring + n) * (t < 6 ? t / 6 : 1);
      }
    }
    // suavizado (paso bajo de un polo) + quitar continua + normalizar
    let y = 0, mean = 0; const a2 = 0.55 - bright * 0.15;
    for (let i = 0; i < len * 2; i++) { const j = i % len; y += (d[j] - y) * (1 - a2); if (i >= len) d[j] = y; }
    for (let i = 0; i < len; i++) mean += d[i]; mean /= len;
    let mx = 0; for (let i = 0; i < len; i++) { d[i] -= mean; mx = Math.max(mx, Math.abs(d[i])); }
    for (let i = 0; i < len; i++) d[i] /= mx || 1;
    return buf;
  },
  makeEngine(isPlayer) {
    const ctx = this.ctx;
    if (!this.engBufs) this.engBufs = [this.makeEngineBuffer(12345, 0), this.makeEngineBuffer(777, 1), this.makeEngineBuffer(4242, 0.4)];
    const mk = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = buf.duration; return s; };
    const a = mk(this.engBufs[0]), b = mk(this.engBufs[1]);
    const ga = ctx.createGain(), gb = ctx.createGain(); ga.gain.value = 0.7; gb.gain.value = 0.3;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500; lp.Q.value = 0.5;
    const body = ctx.createBiquadFilter(); body.type = 'lowshelf'; body.frequency.value = 250; body.gain.value = 5;
    const hs = ctx.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 4500; hs.gain.value = -10;
    const out = ctx.createGain(); out.gain.value = 0;
    a.connect(ga); b.connect(gb); ga.connect(lp); gb.connect(lp); lp.connect(body); body.connect(hs); hs.connect(out);
    // sub-grave (sensación de cuerpo, sobre todo dentro del auto)
    const sub = ctx.createOscillator(); sub.type = 'sine'; const subG = ctx.createGain(); subG.gain.value = 0; sub.connect(subG); subG.connect(out);
    let pan = null;
    if (!isPlayer && ctx.createStereoPanner) { pan = ctx.createStereoPanner(); out.connect(pan); pan.connect(this.engBus); } else out.connect(this.engBus);
    // turbo muy sutil y aire de admisión
    const tb = ctx.createOscillator(); tb.type = 'sine'; const tg = ctx.createGain(); tg.gain.value = 0; tb.connect(tg); tg.connect(out);
    const ns = ctx.createBufferSource(); ns.buffer = this.noiseBuf; ns.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.Q.value = 0.8; const ng = ctx.createGain(); ng.gain.value = 0;
    ns.connect(nf); nf.connect(ng); ng.connect(out);
    a.start(0, Math.random() * a.buffer.duration); b.start(0, Math.random() * b.buffer.duration); sub.start(); tb.start(); ns.start(0, Math.random());
    return { a, b, lp, out, pan, tb, tg, nf, ng, sub, subG, car: null };
  },
  setEngine(e, rpm, thr, gain, doppler) {
    if (!fin(rpm)) rpm = 6000; if (!fin(thr)) thr = 0; if (!fin(gain)) gain = 0; if (!fin(doppler)) doppler = 1;
    const t = this.ctx.currentTime, rate = clamp(rpm / this.engBaseRpm * doppler, 0.3, 3);
    e.a.playbackRate.setTargetAtTime(rate, t, 0.02);
    e.b.playbackRate.setTargetAtTime(rate * 1.004, t, 0.02);
    // con el pie levantado el sonido es más apagado y "petardeado"; acelerando se abre
    e.lp.frequency.setTargetAtTime(700 + thr * 3800 + rpm * 0.12, t, 0.04);
    e.out.gain.setTargetAtTime(gain * (0.32 + thr * 0.68), t, 0.04);
    e.sub.frequency.setTargetAtTime(rpm / 40 * doppler, t, 0.03);
    e.subG.gain.setTargetAtTime(gain * (0.18 + thr * 0.22) * (CAM.mode === 'cockpit' ? 1.6 : 0.8), t, 0.04);
    e.tb.frequency.setTargetAtTime(3200 + rpm * 0.25, t, 0.08);
    e.tg.gain.setTargetAtTime(gain * thr * 0.006, t, 0.08);
    e.nf.frequency.setTargetAtTime(500 + rpm * 0.08, t, 0.05);
    e.ng.gain.setTargetAtTime(gain * (0.05 + thr * 0.12), t, 0.05);
  },
  update(race, player, cam, dt, paused, menu) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const silent = paused || !race || menu;
    if (silent) {
      this.setEngine(this.player, 4000, 0, 0); // en menú y en pausa el motor queda en silencio
      for (const e of this.others) e.out.gain.setTargetAtTime(0, t, 0.05), e.tg.gain.setTargetAtTime(0, t, 0.05), e.ng.gain.setTargetAtTime(0, t, 0.05);
      for (const n of [this.wind, this.squeal, this.gravel, this.rain]) n.g.gain.setTargetAtTime(0, t, 0.1);
      this.crowd.g.gain.setTargetAtTime(menu ? 0.015 : 0, t, 0.3);
      this.sqG.gain.setTargetAtTime(0, t, 0.05); this.kerbG.gain.setTargetAtTime(0, t, 0.05);
      return;
    }
    const p = player, v = p.speed;
    // cockpit = más fuerte y grave
    const inside = CAM.mode === 'cockpit' || CAM.mode === 'tcam';
    const tvCam = CAM.mode === 'tv' || CAM.mode === 'dir';
    let pg = inside ? 0.55 : 0.4;
    if (tvCam) { const d = cam.position.distanceTo(new THREE.Vector3(p.x, p.y, p.z)); pg = clamp(30 / (d + 10), 0.03, 0.4); }
    const thr = p.shiftT > 0 ? 0.1 : p.throttle;
    this.setEngine(this.player, p.rpm, thr, pg);
    // autos cercanos
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
    const near = race.cars.filter(c => c !== p && !c.retired).map(c => ({ c, d: Math.hypot(c.x - cam.position.x, c.z - cam.position.z) })).sort((a, b) => a.d - b.d).slice(0, this.others.length);
    this.others.forEach((e, k) => {
      const n = near[k];
      if (!n) { e.out.gain.setTargetAtTime(0, t, 0.1); return; }
      const c = n.c, dx = c.x - cam.position.x, dz = c.z - cam.position.z, d = n.d || 1;
      // doppler: velocidad radial relativa
      const vr = ((c.vx - p.vx) * dx + (c.vz - p.vz) * dz) / d;
      const dop = clamp(340 / (340 + vr), 0.7, 1.4);
      const g = clamp(18 / (d + 6), 0, 0.5) * 0.55;
      this.setEngine(e, c.rpm || 8000, c.throttle, g, dop);
      if (e.pan) e.pan.pan.setTargetAtTime(clamp((dx * right.x + dz * right.z) / d, -1, 1) * 0.8, t, 0.05);
    });
    // viento
    this.wind.g.gain.setTargetAtTime(clamp(v / 90, 0, 1) ** 2 * (inside ? 0.35 : 0.2), t, 0.05);
    this.wind.f.frequency.setTargetAtTime(300 + v * 12, t, 0.1);
    // chirrido de neumáticos
    const sq = (p.surface === 'asphalt' || p.surface === 'kerb') && v > 8 ? clamp((p.slip - 0.25) * 1.3, 0, 1) : 0;
    this.squeal.g.gain.setTargetAtTime(sq * 0.09, t, 0.06); this.squeal.f.frequency.setTargetAtTime(900 + v * 4 + Math.random() * 150, t, 0.1);
    this.sqG.gain.setTargetAtTime(sq * 0.03, t, 0.1);
    this.squealTone.frequency.setTargetAtTime(5 + Math.random() * 9, t, 0.2);
    // grava / pasto
    const off = (p.surface === 'gravel' || p.surface === 'grass') && v > 2 ? clamp(v / 40, 0.2, 1) : 0;
    this.gravel.g.gain.setTargetAtTime(off * (p.surface === 'gravel' ? 0.5 : 0.25), t, 0.05);
    // pianos
    this.kerbG.gain.setTargetAtTime(p.surface === 'kerb' && v > 10 ? 0.5 : 0, t, 0.02);
    this.kerb.frequency.setTargetAtTime(v * 0.9, t, 0.05);
    // lluvia
    this.rain.g.gain.setTargetAtTime(race.rain * 0.18, t, 0.3);
    // público (más fuerte en la recta principal)
    const nearStart = Math.min(p.s, race.T.L - p.s) < 300 ? 1 : 0.4;
    this.crowd.g.gain.setTargetAtTime(0.02 * nearStart * (race.leaderDone ? 3 : 1), t, 0.5);
  },
  impact(strength) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const s = clamp(strength / 15, 0.15, 1);
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + s * 2500;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.9 * s, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25 + s * 0.4);
    src.connect(f); f.connect(g); g.connect(this.fxBus); src.start(t, Math.random()); src.stop(t + 1);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.3);
    const og = ctx.createGain(); og.gain.setValueAtTime(0.8 * s, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(og); og.connect(this.fxBus); o.start(t); o.stop(t + 0.4);
    // tintineo de piezas de carbono
    if (s > 0.4) for (let k = 0; k < 5; k++) { const b = ctx.createOscillator(); b.type = 'triangle'; b.frequency.value = 1800 + Math.random() * 2500; const bg = ctx.createGain(); const tt = t + 0.05 + Math.random() * 0.3; bg.gain.setValueAtTime(0, t); bg.gain.setValueAtTime(0.06, tt); bg.gain.exponentialRampToValueAtTime(0.001, tt + 0.08); b.connect(bg); bg.connect(this.fxBus); b.start(t); b.stop(tt + 0.1); }
  },
  beep(freq, dur, vol) {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + (dur || 0.15));
    o.connect(g); g.connect(this.fxBus); o.start(t); o.stop(t + (dur || 0.15) + 0.05);
  },
  click() { this.beep(1800, 0.04, 0.08); },
  // fanfarria corta de ceremonia (bronces sintetizados, melodía propia)
  fanfare(vol) {
    if (!this.ctx || !this.on) return;
    const ctx = this.ctx, t0 = ctx.currentTime + 0.05, v = (vol || 0.5) * this.vol.master * this.vol.fx;
    const notes = [[0, 392, 0.3], [0.3, 523, 0.3], [0.6, 659, 0.3], [0.9, 784, 0.7], [1.7, 659, 0.25], [1.95, 784, 1.2]];
    for (const [dt, f, dur] of notes) for (const mul of [1, 1.5, 2]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = mul === 1 ? 'sawtooth' : 'triangle'; o.frequency.value = f * (mul === 1.5 ? 0.5 : mul / 2 + 0.5) * (mul === 1.5 ? 1.5 : 1);
      g.gain.setValueAtTime(0, t0 + dt); g.gain.linearRampToValueAtTime(v * (mul === 1 ? 0.1 : 0.05), t0 + dt + 0.04); g.gain.setTargetAtTime(0, t0 + dt + dur * 0.8, 0.12);
      o.connect(g); g.connect(this.master || ctx.destination); o.start(t0 + dt); o.stop(t0 + dt + dur + 0.6);
    }
  },
  shift() {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3000; f.Q.value = 2;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(f); f.connect(g); g.connect(this.fxBus); src.start(t, Math.random()); src.stop(t + 0.1);
  },
  radioBlip() {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 1;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(f); f.connect(g); g.connect(this.fxBus); src.start(t, Math.random()); src.stop(t + 0.2);
  },
  cheer() {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.8); g.gain.linearRampToValueAtTime(0, t + 5);
    src.connect(f); f.connect(g); g.connect(this.fxBus); src.start(t); src.stop(t + 5.2);
  },
  say(text) {
    if (!this.voice || !window.speechSynthesis || !this.on) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const vs = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang));
      const pref = vs.find(v => /AR|419|MX|US/i.test(v.lang)) || vs[0]; if (pref) u.voice = pref;
      u.lang = pref ? pref.lang : 'es-AR'; u.rate = 1.12; u.pitch = 0.95; u.volume = Math.min(1, this.vol.master + 0.2);
      this.radioBlip();
      u.onend = () => this.radioBlip();
      speechSynthesis.speak(u);
    } catch (e) { }
  },
};

/* ---------- Sonidos extra: música, explosiones de escape, pistolas de box, helicóptero, ambiente ---------- */
Object.assign(AUDIO, {
  musicVol: 0.5,
  initExtra() {
    const ctx = this.ctx;
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0; this.musicBus.connect(this.master);
    // helicóptero: ruido grave modulado ~18 Hz
    const h = this.makeNoise('lowpass', 260, 0.8);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 17; const lg = ctx.createGain(); lg.gain.value = 0.5;
    const hg = ctx.createGain(); hg.gain.value = 0;
    h.g.disconnect(); h.g.gain.value = 0.5; lfo.connect(lg); lg.connect(h.g.gain); h.g.connect(hg); hg.connect(this.fxBus); lfo.start();
    this.heli = hg;
    // grillos (noche)
    const cr = this.makeNoise('bandpass', 4600, 12); const clfo = ctx.createOscillator(); clfo.frequency.value = 22; const cg = ctx.createGain(); cg.gain.value = 0.5; cr.f.disconnect(); const cam2 = ctx.createGain(); cam2.gain.value = 0.5; cr.f.connect(cam2); cam2.connect(cr.g); clfo.connect(cg); cg.connect(cam2.gain); clfo.start(); this.crickets = cr;
    // silbido de transmisión
    this.whine = ctx.createOscillator(); this.whine.type = 'sine'; this.whineG = ctx.createGain(); this.whineG.gain.value = 0; this.whine.connect(this.whineG); this.whineG.connect(this.engBus); this.whine.start();
    this.music = { step: 0, next: 0, on: false };
  },
  pop(n) {
    if (!this.ctx) return; const ctx = this.ctx, t0 = ctx.currentTime;
    for (let k = 0; k < (n || 3); k++) {
      const t = t0 + k * (0.04 + Math.random() * 0.07);
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 300 + Math.random() * 500; f.Q.value = 1.5;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35 + Math.random() * 0.3, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      src.connect(f); f.connect(g); g.connect(this.engBus); src.start(t, Math.random()); src.stop(t + 0.1);
    }
  },
  airGuns(vol) {
    if (!this.ctx) return; const ctx = this.ctx, t0 = ctx.currentTime;
    for (let k = 0; k < 8; k++) {
      const t = t0 + 0.15 + (k % 4) * 0.08 + (k >= 4 ? 1.9 : 0);
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 2;
      const am = ctx.createOscillator(); am.type = 'square'; am.frequency.value = 70; const amg = ctx.createGain(); amg.gain.value = 0.5;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25 * (vol || 1), t + 0.02); g.gain.linearRampToValueAtTime(0, t + 0.35);
      am.connect(amg); amg.connect(g.gain); src.connect(f); f.connect(g); g.connect(this.fxBus);
      src.start(t, Math.random()); src.stop(t + 0.4); am.start(t); am.stop(t + 0.4);
    }
  },
  boom(dist) {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime + Math.min(1.5, (dist || 100) / 340);
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    const g = ctx.createGain(); const v = clamp(60 / ((dist || 100) + 30), 0.05, 0.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    src.connect(f); f.connect(g); g.connect(this.fxBus); src.start(t, Math.random()); src.stop(t + 1.3);
  },
  chirp() {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime;
    const n = 2 + (Math.random() * 3) | 0, base = 2600 + Math.random() * 1800;
    for (let k = 0; k < n; k++) {
      const o = ctx.createOscillator(); o.type = 'sine'; const tt = t + k * 0.12;
      o.frequency.setValueAtTime(base, tt); o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), tt + 0.07);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.008, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.09);
      o.connect(g); g.connect(this.fxBus); o.start(tt); o.stop(tt + 0.1);
    }
  },
  thunder(delay) {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime + (delay || 0);
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(90, t + 2.5);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.55, t + 0.05); g.gain.setValueAtTime(0.35, t + 0.4); g.gain.linearRampToValueAtTime(0.45, t + 0.7); g.gain.exponentialRampToValueAtTime(0.001, t + 3.2);
    src.connect(f); f.connect(g); g.connect(this.fxBus); src.start(t, Math.random()); src.stop(t + 3.3);
  },
  announce(text) {
    if (!window.speechSynthesis || !this.on || !this.voice) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      const vs = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang));
      const pref = vs.find(v => /ES|MX/i.test(v.lang) && v !== vs[0]) || vs[1] || vs[0]; if (pref) u.voice = pref;
      u.lang = pref ? pref.lang : 'es-ES'; u.rate = 1.18; u.pitch = 1.15; u.volume = Math.min(1, this.vol.master);
      speechSynthesis.speak(u);
    } catch (e) { }
  },
  // música del menú: synthwave procedural
  musicTick(on) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx, M = this.music, t = ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(on && this.on ? this.musicVol * 0.5 : 0, t, 0.6);
    if (!on) { M.on = false; return; }
    if (!M.on) { M.on = true; M.next = t + 0.1; }
    const bpm = 112, st = 60 / bpm / 4;
    const chords = [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 55]];
    const mf = n => 440 * Math.pow(2, (n - 69) / 12);
    while (M.next < t + 0.25) {
      const step = M.step % 64, bar = Math.floor(step / 16), ch = chords[bar], tt = M.next;
      // bajo
      if (step % 2 === 0) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(ch[0] - 12 + (step % 8 === 6 ? 12 : 0));
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, tt); f.frequency.exponentialRampToValueAtTime(180, tt + st * 1.8);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.22, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.001, tt + st * 1.9);
        o.connect(f); f.connect(g); g.connect(this.musicBus); o.start(tt); o.stop(tt + st * 2);
      }
      // bombo
      if (step % 4 === 0) { const o = ctx.createOscillator(); o.frequency.setValueAtTime(140, tt); o.frequency.exponentialRampToValueAtTime(40, tt + 0.12); const g = ctx.createGain(); g.gain.setValueAtTime(0.5, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.2); o.connect(g); g.connect(this.musicBus); o.start(tt); o.stop(tt + 0.22); }
      // platillo
      if (step % 2 === 1) { const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 8000; const g = ctx.createGain(); g.gain.setValueAtTime(0.06, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.05); src.connect(f); f.connect(g); g.connect(this.musicBus); src.start(tt, Math.random()); src.stop(tt + 0.06); }
      // caja
      if (step % 8 === 4) { const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; const g = ctx.createGain(); g.gain.setValueAtTime(0.16, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.15); src.connect(f); f.connect(g); g.connect(this.musicBus); src.start(tt, Math.random()); src.stop(tt + 0.16); }
      // pad de acordes
      if (step % 16 === 0) for (const n of ch.slice(1)) for (const det of [-6, 6]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(n); o.detune.value = det;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.025, tt + 0.4); g.gain.linearRampToValueAtTime(0.0001, tt + st * 16);
        o.connect(f); f.connect(g); g.connect(this.musicBus); o.start(tt); o.stop(tt + st * 16 + 0.05);
      }
      // arpegio
      if (step % 2 === 0 && bar % 2 === 1 || step % 4 === 2) {
        const n = ch[(step / 2 | 0) % 4] + 12;
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mf(n);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.035, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + st * 1.5);
        o.connect(g); g.connect(this.musicBus); o.start(tt); o.stop(tt + st * 1.6);
      }
      M.step++; M.next += st;
    }
  },
  updateExtra(race, p, cam, dt, silent) {
    if (!this.heli) return;
    const t = this.ctx.currentTime;
    if (silent || !p) { this.heli.gain.setTargetAtTime(0, t, 0.2); this.crickets.g.gain.setTargetAtTime(0, t, 0.3); this.whineG.gain.setTargetAtTime(0, t, 0.1); return; }
    // helicóptero
    const H = LIFE.sky && LIFE.sky.heli;
    if (H) { const d = cam.position.distanceTo(H.pos); this.heli.gain.setTargetAtTime(clamp(40 / (d + 20), 0, 0.35), t, 0.3); }
    // grillos / pájaros
    this.crickets.g.gain.setTargetAtTime(GFX.night ? 0.008 : 0, t, 0.5);
    if (!GFX.night && race.rain < 0.2 && Math.random() < dt * 0.25) this.chirp();
    // transmisión
    this.whine.frequency.setTargetAtTime(p.speed * 38 + 200, t, 0.05);
    this.whineG.gain.setTargetAtTime(p.speed > 5 ? 0.003 * (CAM.mode === 'cockpit' ? 1.6 : 1) : 0, t, 0.1);
    // público según cercanía a tribunas
    let dmin = 1e9; for (const st of LIFE.stands) dmin = Math.min(dmin, Math.hypot(st.x - p.x, st.z - p.z));
    const ex = LIFE.u.excite.value;
    this.crowd.g.gain.setTargetAtTime(clamp(80 / (dmin + 40), 0.005, 0.12) * (0.5 + ex * 1.5) + (race.leaderDone ? 0.05 : 0), t, 0.4);
    // limitador de vueltas
    if (p.limiter) { const on = Math.floor(performance.now() / 45) % 2; this.player.out.gain.setTargetAtTime(on ? 0.15 : 0.5, t, 0.005); }
    // explosiones del escape al soltar el acelerador a alto régimen
    if (this.lastThr > 0.8 && p.throttle < 0.1 && p.rpm > 9500 && Math.random() < 0.7) this.pop(2 + (Math.random() * 4 | 0));
    this.lastThr = p.throttle;
  },
});
