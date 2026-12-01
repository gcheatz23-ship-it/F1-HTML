/* =========================================================================
   SIMULACIÓN: auto, física, IA, colisiones, boxes, carrera
   ========================================================================= */
function teamPerf(team) {
  // rating ~75..100 -> multiplicadores (por área si el equipo tiene desarrollo propio)
  const R = x => clamp((x - 85) / 15, -1.2, 1.2);
  const base = team.perfNow != null ? team.perfNow : team.perf;
  const e = R(team.pe != null ? team.pe : base), a = R(team.pa != null ? team.pa : base), ch = R(team.pc != null ? team.pc : base);
  return { power: 1 + e * 0.07, aero: 1 + a * 0.09, grip: 1 + ch * 0.035 }; // el OVR del auto pesa de verdad
}

const SC_DRIVER = { id: 'sc', name: 'Safety Car', short: 'Safety Car', num: 0, skill: 90, agr: 0.2, cons: 1 };
const SC_TEAM = { id: 'sc', name: 'FIA', c1: '#b9bec4', c2: '#e10600', perf: 92, pe: 92, pa: 85, pc: 90, pitCrew: 1 };
class Car {
  constructor(race, driver, team, idx) {
    this.race = race; this.T = race.T; this.driver = driver; this.team = team; this.id = idx;
    this.isPlayer = false;
    this.perf = teamPerf(team);
    this.x = 0; this.z = 0; this.h = 0; this.vx = 0; this.vz = 0; this.yawRate = 0; this.steer = 0;
    this.speed = 0; this.vf = 0; this.vr = 0;
    this.gear = 1; this.rpm = 4000; this.shiftT = 0; this.throttle = 0; this.brake = 0;
    this.idx = 0; this.s = 0; this.lat = 0; this.lap = 0; this.progress = 0;
    this.lapStart = 0; this.lastLap = 0; this.bestLap = Infinity; this.lapTimes = [];
    this.sector = 0; this.secStart = 0; this.sectors = [0, 0, 0]; this.bestSec = [Infinity, Infinity, Infinity];
    this.finished = false; this.finishTime = 0; this.retired = false; this.retireReason = '';
    this.tyre = 'M'; this.wear = 0; this.temp = 85; this.usedCompounds = new Set();
    this.damage = 0; this.wing = 0; // 0..1 (wing = alerón delantero)
    this.rw = 0; this.susp = 0; this.punct = -1; this.eng = 0; this.dmgSide = 1; this.wheelOff = [0, 0, 0, 0]; this.noseOff = false; this.podL = 0; this.podR = 0; this.fireUntil = 0; // alerón trasero, suspensión (-1..1 tira), pinchazo (rueda), motor
    this.ers = 1; this.ot = false; this.drsAvail = false; this.drsOpen = false; this.drsEligible = false;
    this.pit = null; this.boxReq = null; this.pits = 0;
    this.surface = 'asphalt'; this.slip = 0; this.lock = 0; this.kerbT = 0;
    this.aiOff = 0; this.aiOffT = 0; this.mistakeT = 0; this.reverseT = 0;
    this.gap = 0; this.interval = 0; this.cp = 0; this.pos = idx + 1; this.startPos = idx + 1;
    this.penalty = 0; this.jump = false; this.stuckT = 0; this.lastGood = null;
    this.wheelRot = 0; this.input = { thr: 0, brk: 0, steer: 0, drs: false, ot: false };
    this.contactT = 0; this.sparks = 0; this.impact = 0;
    this.skillF = 1; this.strategy = null;
    // combustible y modos de motor (0 ahorro · 1 normal · 2 ataque), fallas, temperaturas por rueda, setup
    this.fuel = null; this.engMode = 1; this.fuelOut = false; this.maxGear = 8; this.failure = null;
    this.tw = [85, 85, 85, 85]; this.btF = 300; this.btR = 280; this.setup = { wing: 0, diff: 0, susp: 0 };
    this.blueIgnored = 0;
    // v26: modo de ERS (0 recarga · 1 normal · 2 ataque · 3 vuelta rápida), ampollas, planos, aquaplaning, superlicencia, drive-through
    this.ersMode = 1; this.blister = 0; this.flat = 0; this.aquaT = 0; this.slp = 0; this.dtPen = null;
    // online: un auto remoto no se simula acá, se mueve con lo que llega por la red
    this.remote = false; this.netBuf = null;
  }
  get name() { return this.driver.short; }
  place(s, lat, speed) {
    const p = sampleAt(this.T, s);
    this.x = p.x + p.nx * lat; this.z = p.z + p.nz * lat; this.h = Math.atan2(p.tx, p.tz);
    this.vx = p.tx * speed; this.vz = p.tz * speed; this.yawRate = 0; this.steer = 0;
    this.idx = p.i; this.updateTrackPos(true);
  }
  updateTrackPos(reset) {
    const T = this.T;
    this.idx = locate(T, this.x, this.z, reset ? null : this.idx);
    const i = this.idx, dx = this.x - T.x[i], dz = this.z - T.z[i];
    this.lat = dx * T.nx[i] + dz * T.nz[i];
    let s = i * DS + dx * T.tx[i] + dz * T.tz[i];
    this.s = ((s % T.L) + T.L) % T.L;
    this.y = lerp(T.y[i], T.y[(i + 1) % T.N], clamp((this.s - i * DS) / DS, 0, 1));
  }
  tyreGrip() {
    const C = COMPOUNDS[this.tyre], R = this.race;
    let mu = C.mu * this.perf.grip;
    const w = this.wear;
    mu *= 1 - 0.10 * w * w - (w > 0.8 ? (w - 0.8) * 0.9 : 0);
    const dT = Math.abs(this.temp - C.opt);
    mu *= 1 - Math.min(0.12, Math.max(0, dT - 12) * 0.004);
    mu *= 1 - (this.blister || 0) * 0.07 - (this.flat || 0) * 0.03;
    // agua
    const wet = this.wetLocal != null ? this.wetLocal : R.wetness;
    if (!C.wet) mu *= 1 - wet * 0.48;
    else if (C.id === 'I') mu *= wet < 0.15 ? 0.86 : wet > 0.7 ? 0.82 - (wet - 0.7) * 0.4 : 0.93;
    else mu *= wet < 0.3 ? 0.80 : wet > 0.6 ? 0.92 : 0.86;
    return mu;
  }
}

class Race {
  constructor(opts) {
    this.opts = opts;
    this.netRole = opts.netRole || null; // online: 'host' (simula IA, clima y largada) o 'client' (solo su auto)
    this.T = opts.track; this.mode = opts.mode || 'race'; // race | quali | tt
    this.laps = opts.laps || 5; this.time = 0; this.state = 'grid'; // grid, lights, run, done
    this.lightsT = 0; this.lightsOn = 0; this.goT = 0;
    this.cars = []; this.player = null; this.finishOrder = []; this.leaderDone = false;
    this.rng0 = mulberry32((Math.random() * 1e9) | 0);
    this.wx = new Weather(opts.weatherMode || (opts.rain > 0.6 ? 'heavy' : opts.rain > 0.2 ? 'light' : opts.variable ? 'variable' : 'dry'), opts.baseCloud != null ? opts.baseCloud : 0.3,
      (opts.mode === 'race' ? (opts.laps || 5) * (opts.track.refLap || 90) * 1.1 + 40 : 900), this.rng0);
    this.wx.update(0); this.rain = this.wx.rain; this.cloud = this.wx.cloud; this.wetness = this.rain > 0.05 ? Math.min(1, this.rain * 1.1) : 0;
    this.events = []; // para UI/audio
    this.inv = []; // investigaciones de los comisarios
    this.cpN = 60; this.cpTimes = new Map();
    this.diff = opts.diff != null ? opts.diff : 0.93;
    this.wearMode = opts.wear || 'fast';
    this.damageMode = opts.damage || 'real';
    // reglas de la partida: 'arcade' = sin daños, choques suaves y solo se sancionan los límites de pista
    this.rules = opts.rules || 'sim';
    if (this.rules === 'arcade') this.damageMode = 'off';
    this.pens = this.rules === 'arcade' ? 'limits' : 'all';
    this.soft = this.rules === 'arcade';
    this.fastest = { t: Infinity, car: null };
    this.timeScale = 1; this.rng = mulberry32((Math.random() * 1e9) | 0);
    this.ttBest = null;
    // viento: dirección hacia donde sopla (ángulo en el plano) y velocidad en m/s
    this.wind = opts.wind === false ? { v: 0, dir: 0 } : { v: 0.8 + this.rng() * (opts.windMax || 6.5), dir: this.rng() * Math.PI * 2 };
    // lluvia parcial: el agua se lleva por tramos del circuito; el frente cubre una parte del trazado
    this.wetSeg = new Float32Array(WSEG).fill(this.wetness);
    this.rainFront = { c: this.rng() * this.T.L, cover: this.wx.mode === 'variable' ? 0.35 : 1 };
    this.puddles = makePuddles(this.T);
    this.flPoint = !!opts.flPoint;
    // pronóstico que puede fallar: el radar muestra una nube que al final pasa de largo
    this.fakeWx = null;
    if (this.mode === 'race' && (this.wx.mode === 'cloudy' || this.wx.mode === 'variable' || (this.wx.mode === 'dry' && (opts.baseCloud || 0) > 0.4)) && this.rng() < 0.55) {
      const D = (opts.laps || 5) * (opts.track.refLap || 90), t = D * (0.15 + this.rng() * 0.45);
      let clash = false; for (let u = t - 200; u < t + 300; u += 10) if (this.wx.at(Math.max(0, u))[1] > 0.02) clash = true;
      if (!clash) this.fakeWx = { t, prob: 30 + ((this.rng() * 35) | 0), done: 0 };
    }
  }
  // agua local (interpolada entre tramos)
  wetAt(s) {
    const L = this.T.L, f = ((s % L) + L) % L / L * WSEG - 0.5, k0 = Math.floor(f), u = f - k0;
    const a = this.wetSeg[(k0 + WSEG) % WSEG], b = this.wetSeg[(k0 + 1) % WSEG];
    return a + (b - a) * u;
  }
  // intensidad de lluvia en un punto del circuito (0..1 del total)
  rainK(s) {
    const RF = this.rainFront; if (!RF || RF.cover >= 0.999) return 1;
    const L = this.T.L; let d = Math.abs(((s - RF.c) % L + L) % L); if (d > L / 2) d = L - d;
    const half = RF.cover / 2 * L, edge = 0.05 * L;
    return 1 - smooth01(half - edge, half + edge, d);
  }
  rainAt(s) { return this.rain * this.rainK(s); }
  emit(type, data) { this.events.push(Object.assign({ type }, data || {})); }
  addCar(driver, team, isPlayer) {
    const c = new Car(this, driver, team, this.cars.length);
    c.isPlayer = !!isPlayer;
    const sk = (driver.skill - 80) / 20; // ~ -0.15..0.85
    c.skillF = driverSkillF(this.diff, driver.skill);
    c.aggr = driver.agr || 0.6; c.cons = driver.cons || 0.85;
    if (isPlayer) this.player = c;
    this.cars.push(c); return c;
  }
  lifeLaps(comp) {
    const C = COMPOUNDS[comp];
    if (this.wearMode === 'off') return 1e9;
    if (this.wearMode === 'real') return Math.max(3, C.life * 55);
    // acelerado: hay que parar una vez, pero un juego de medios aguanta buena parte de la carrera
    if (this.laps < 5) return Math.max(this.laps * 1.5, C.life * 1.35 * this.laps);
    return Math.max(2.6, C.life * 1.35 * this.laps);
  }
  setupGrid(order) {
    // order: lista de autos en orden de largada
    this.cars = order.slice();
    order.forEach((c, k) => {
      const s = this.T.L - 14 - k * 8.5;
      const lat = (k % 2 === 0 ? -1 : 1) * 2.6;
      c.place(s, lat, 0); c.lap = 0; c.startPos = k + 1; c.pos = k + 1;
      c.progress = c.s - this.T.L; c.gridS = s; c.gridLat = lat;
      c.usedCompounds.add(c.tyre);
      c.temp = COMPOUNDS[c.tyre].opt - 10;
      const rel = c.team.reliability != null ? c.team.reliability : 0.75;
      if (this.mode === 'race' && !c.isPlayer && this.opts.failures !== false && this.opts.failures !== 'off' && this.rng() < (1 - rel) * 0.06 * (this.opts.failures === 'often' ? 2.5 : 1) * Math.min(3, this.laps / 6 + 0.5)) {
        c.failAt = this.rng() * this.laps * this.T.L; c.failWhy = ['Motor', 'Caja de cambios', 'Hidráulica', 'Frenos', 'Sistema eléctrico'][(this.rng() * 5) | 0];
      }
    });
    this.state = this.mode === 'race' ? 'grid' : 'run';
    this.lightsT = 0;
  }
  // largada: con embrague el jugador define si sale perfecto, se le ahoga el motor o patina; la IA varía un poco
  applyLaunch() {
    if (this.mode !== 'race') return;
    for (const c of this.cars) {
      if (c.remote || c.isSC) continue;
      let q = 'ok', k = 1;
      if (c.isPlayer && this.opts.clutch && !c.autopilot) {
        const r = c.launchRpm || 0;
        if (r < 0.5) { q = 'bog'; k = 0.5; } else if (r > 0.84) { q = 'spin'; k = 0.62; } else { q = r >= 0.6 && r <= 0.78 ? 'perfect' : 'good'; k = q === 'perfect' ? 1.14 : 1.04; }
        c.launchQ = q; c.launchR = r; this.emit('launch', { car: c, q, r });
      } else if (!c.isPlayer) { const u = this.rng(); k = u < 0.12 ? 0.72 : u < 0.3 ? 1.08 : 1; }
      c.launchK = k; c.launchUntil = this.time + 2.2;
    }
  }
  setupRolling(car, startS, speed) {
    car.place(startS, 0, speed); car.lap = 0; car.progress = car.s - this.T.L; car.temp = COMPOUNDS[car.tyre].opt;
    this.state = 'run'; this.goT = 0;
  }
  start() {
    if (this.mode === 'race') for (const c of this.cars) if (c.fuel == null) c.fuel = this.laps * this.T.L * 0.00034 * 1.08 + 1.5;
    if (this.netRole === 'client') return; // la largada la maneja el host
    if (this.opts.formation && this.mode === 'race' && !this.formationDone) return this.startFormation();
    this.state = 'lights'; this.lightsT = 0; this.lightsOn = 0; this.outT = 4.2 + 0.3 + Math.random() * 1.8;
  }
  // vuelta de formación: todos en fila detrás del poleman, calentando gomas; al volver se forma la grilla
  planFailures() {
    if (this.mode !== 'race' || this.opts.failures === 'off' || !this.player) return;
    const p = this.player, est = this.laps * this.T.refLap;
    if (this.rng() < (this.opts.failures === 'often' ? 0.45 : 0.12) * (1 + (this.opts.puRisk || 0))) p.failPlan = { t: this.time + est * (0.2 + this.rng() * 0.6), type: ['gearbox', 'hyd', 'mguk', 'brakes'][(this.rng() * 4) | 0] };
  }
  startFormation() {
    this.state = 'formation'; this.formT = 0;
    this.fOrder = this.cars.slice().sort((a, b) => a.startPos - b.startPos);
    this.fOrder.forEach((c, k) => { c.fAhead = k ? this.fOrder[k - 1] : null; c.fdist = 0; });
    this.emit('formation', { on: true });
  }
  endFormation() {
    for (const c of this.cars) {
      if (c.retired) continue;
      c.place(c.gridS, c.gridLat, 0); c.lap = 0; c.prevS = c.s; c.progress = c.s - this.T.L; c.lapHigh = null;
      c.temp = Math.max(c.temp, COMPOUNDS[c.tyre].opt - 3); c.tw = c.tw.map(() => c.temp); c.btF = Math.max(c.btF, 380); c.btR = Math.max(c.btR, 340);
    }
    if (this.player && this.player.fPassT > 0 && !this.player.fPassPen) { this.player.fPassPen = true; this.addPenalty(this.player, 5, 'adelantar en la vuelta de formación'); }
    this.formationDone = true; this.state = 'lights'; this.lightsT = 0; this.lightsOn = 0; this.outT = 4.5 + Math.random() * 1.8;
    this.emit('formation', { on: false });
  }

  update(dt) {
    this.events.length = 0;
    const sub = 4, h = dt / sub;
    for (let k = 0; k < sub; k++) this.step(h);
  }
  step(dt) {
    this.time += dt;
    const T = this.T;
    // semáforo
    if (this.state === 'lights') {
      this.lightsT += dt;
      const p = this.player;
      if (p && this.mode === 'race' && this.pens !== 'limits' && !p.jumpStart && p.gridS != null) { const g = sampleAt(this.T, p.gridS), gx = g.x + g.nx * p.gridLat, gz = g.z + g.nz * p.gridLat; if (Math.hypot(p.x - gx, p.z - gz) > 0.7) { p.jumpStart = true; this.emit('jumpStart', { car: p }); } }
      const n = Math.min(5, Math.floor(this.lightsT / 0.9));
      if (n > this.lightsOn && this.netRole !== 'client') { this.lightsOn = n; this.emit('light', { n }); }
      if (this.lightsT >= this.outT && this.netRole !== 'client') { this.state = 'run'; this.lightsOn = 0; this.goT = this.time; this.emit('go'); this.applyLaunch(); this.planFailures(); if (this.player && this.player.jumpStart && !this.player.jumpPen) { this.player.jumpPen = true; this.addPenalty(this.player, 5, 'salida en falso'); } if (this.opts.wetStartSC && this.rain > 0.6 && this.opts.scMode === 'sc' && this.mode === 'race') { this.vsc = { until: this.time + 45, start: this.time, sc: true }; this.deploySC(); this.emit('vsc', { on: true, sc: true, wetStart: true }); } for (const c of this.cars) { c.lapStart = this.time; c.secStart = this.time; } }
    }
    if (this.vsc && this.time > this.vsc.until && this.netRole !== 'client') {
      if (this.vsc.sc && this.sc) { if (!this.sc.leaving) { this.sc.leaving = true; this.emit('scIn'); } }
      else if (this.vsc.red && this.opts.scMode === 'sc' && this.mode === 'race' && !this.leaderDone) {
        // tras la bandera roja se relanza detrás del Safety Car (largada lanzada)
        this.emit('red', { on: false, rolling: true }); this.vsc = { until: this.time + 25, start: this.time, sc: true }; this.deploySC(); this.emit('vsc', { on: true, sc: true, restart: true });
      }
      else { const red = this.vsc.red; this.vsc = null; this.sc = null; this.ghostSC = null; this.greenT = this.time; this.emit(red ? 'red' : 'vsc', { on: false }); }
    }
    if (this.wetness > 0.2) this.hadRain = true;
    if (this.incidents && this.incidents.length > 30) this.incidents = this.incidents.filter(e => this.time - e.t < 40);
    if (this.slick && this.slick.length > 20) this.slick = this.slick.filter(e => this.time - e.t < 30);
    this.stewards();
    // clima
    // clima: primero se nubla, después llueve; al parar se despeja y la pista se seca de a poco
    if (this.netRole !== 'client') {
    const prevRain = this.rain;
    this.wx.update(this.time); this.rain = this.wx.rain; this.cloud = this.wx.cloud;
    if (prevRain < 0.08 && this.rain >= 0.08) { const part = this.rainFront.cover < 0.9; this.emit('rainStart', { heavy: this.wx.peak > 0.6, part, sec: Math.floor(this.rainFront.c / this.T.L * 3) % 3 + 1 }); this.rainFlagT = this.time; }
    if (prevRain >= 0.08 && this.rain < 0.08) this.emit('rainStop');
    const fc = this.wx.nextRain(this.time);
    if (fc && this.state === 'run') for (const w of [150, 45]) {
      const onset = this.time + fc.in, list = this.wx.warned[w] = this.wx.warned[w] || [];
      if (fc.in <= w && !list.some(t0 => Math.abs(t0 - onset) < 60)) { list.push(onset); this.emit('wxSoon', { secs: fc.in, prob: fc.prob, heavy: fc.peak > 0.6 }); }
    }
    // lluvia parcial: el frente avanza despacio y cubre más circuito cuanto más fuerte llueve
    const RF = this.rainFront;
    if (this.wx.mode === 'variable') { RF.c = (RF.c + dt * 5) % this.T.L; if (this.rain > 0.02) RF.cover = clamp(0.25 + 0.85 * this.rain / Math.max(0.05, this.wx.peak), 0.3, 1); }
    else RF.cover = 1;
    let wsum = 0;
    for (let k = 0; k < WSEG; k++) {
      const r = this.rain * this.rainK((k + 0.5) * this.T.L / WSEG), tw = r > 0.05 ? Math.min(1, r * 1.1) : 0, w = this.wetSeg[k];
      this.wetSeg[k] = w + (tw - w) * dt * (tw > w ? 0.02 + r * 0.02 : 0.007); wsum += this.wetSeg[k];
    }
    this.wetness = wsum / WSEG;
    // pronóstico falso: aviso y después "pasó de largo"
    const FW = this.fakeWx;
    if (FW && this.state === 'run') {
      if (FW.done === 0 && this.time > FW.t) { FW.done = 1; FW.active = true; this.emit('wxSoon', { secs: 150, prob: FW.prob, heavy: false, fake: true }); }
      else if (FW.done === 1 && this.time > FW.t + 170) { FW.done = 2; FW.active = false; this.emit('wxMiss'); }
    }
    }

    if (this.sc) {
      // fila detrás del Safety Car: cada auto sigue al que tiene adelante en el orden de carrera
      const live = this.cars.filter(c => !c.retired && !c.finished && !c.pit); live.push(this.sc);
      live.sort((a, b) => b.progress - a.progress);
      for (let k = 0; k < live.length; k++) live[k].scAhead = k ? live[k - 1] : null;
    }
    for (const c of this.cars) {
      if (c.retired) continue;
      if (c.remote) { this.netPuppet(c, dt); continue; }
      if (c.isPlayer && !c.finished && !c.autopilot) this.playerControl(c, dt); else this.aiControl(c, dt);
      if (c.pit) this.pitStep(c, dt); else this.physics(c, dt);
    }
    if (this.sc) { if (this.sc.remote) this.netPuppet(this.sc, dt); else this.scStep(dt); }
    if (this.ghostSC) this.ghostStep(dt);
    if (this.state === 'formation') {
      this.formT += dt;
      for (const c of this.cars) if (!c.retired) c.fdist += Math.max(0, c.speed) * dt;
      const lead = this.fOrder.find(c => !c.retired);
      if (lead && (lead.fdist > this.T.L - 110 || this.formT > 420)) this.endFormation();
    }
    // pista que se seca: la línea ideal se seca antes que el resto
    this.drying = this.rain < 0.05 && this.wetness > 0.04;
    this.collisions();
    for (const c of this.cars) if (!c.retired) this.bookkeeping(c, dt);
    // posiciones
    if (this.mode === 'race') {
      const live = this.cars.slice().sort((a, b) => {
        if (a.finished && b.finished) return a.finishRank - b.finishRank;
        if (a.finished) return -1; if (b.finished) return 1;
        if (a.retired !== b.retired) return a.retired ? 1 : -1;
        return b.progress - a.progress;
      });
      live.forEach((c, k) => {
        if (c.pos !== k + 1 && this.state === 'run') {
          if (c.isPlayer) this.emit('pos', { from: c.pos, to: k + 1 });
          else if (k + 1 < c.pos && !c.pit && this.time - this.goT > 6 && !c.finished) { const victim = live[k + 1]; if (victim && !victim.pit && !victim.retired) this.emit('overtake', { car: c, victim, pos: k + 1 }); }
        }
        c.pos = k + 1;
      });
      this.order = live;
      if (this.netRole !== 'client' && this.leaderDone && this.cars.every(c => c.finished || c.retired)) this.state = 'done';
    } else this.order = this.cars;
  }

  formationPlayer(c, dt) {
    const I = c.input;
    let thr = I.thr; if (c.speed > 62) thr = Math.min(thr, 0.3); // solo un tope de velocidad en recta, nunca frena por vos
    c.throttle = thr; c.brake = I.brk; c.steerIn = I.steer; c.reverse = false; c.ot = false; c.drsOpen = false;
    // prohibido adelantar en la vuelta de formación
    const a = c.fAhead; if (a && !a.retired) { let gap = (a.s - c.s) % this.T.L; if (gap > this.T.L / 2) gap -= this.T.L; if (gap < -6 && a.fdist > 30) { c.fPassT = (c.fPassT || 0) + dt; if (!c.fWarn) { c.fWarn = true; this.emit('formationPass', { car: c, other: a }); } } else if (gap > 4) { c.fPassT = 0; c.fWarn = false; } }
  }
  playerControl(c, dt) {
    const I = c.input, o = this.opts;
    if (this.state === 'formation') return this.formationPlayer(c, dt);
    if (this.state === 'lights' && this.opts.clutch && this.mode === 'race') {
      // largada con embrague: el acelerador sube las vueltas (con inercia); a la luz verde se suelta el embrague solo
      const tgt = I.thr * 1.08; c.launchRpm = clamp((c.launchRpm || 0) + (tgt - (c.launchRpm || 0)) * dt * (tgt > (c.launchRpm || 0) ? 1.9 : 1.4), 0, 1);
      c.throttle = I.thr; c.brake = 1; c.steerIn = I.steer; c.revving = I.thr > 0.3; return;
    }
    if (this.state === 'lights' && I.thr < 0.2) c.lightsArmed = true;
    if (this.state === 'lights' && c.lightsArmed && this.lightsT > 1.2 && I.thr > 0.5 && I.brk < 0.3 && this.mode === 'race') { c.throttle = I.thr * 0.6; c.brake = 0; c.steerIn = I.steer; c.revving = true; return; } // se puede adelantar… y es salida en falso
    if (this.state !== 'run') { c.throttle = I.thr; c.brake = 1; c.steerIn = I.steer; if (this.state === 'lights' && I.thr > 0.5) c.revving = true; return; }
    let thr = I.thr, brk = I.brk;
    if (o.brakeAssist && !c.pit) {
      // mirar adelante según distancia de frenado
      const v = c.speed, look = Math.max(12, v * v / 50);
      let vt = 1e9; for (let d = 6; d < look + 10; d += 6) vt = Math.min(vt, sampleAt(this.T, c.s + d).vp);
      const mu = c.tyreGrip() / 1.73; vt *= Math.sqrt(Math.max(0.3, mu)) * 1.03;
      if (c.boxReq && this.mode === 'race') { let dp = this.T.pitIn - c.s; if (dp < 0) dp += this.T.L; if (dp < 400) vt = Math.min(vt, Math.sqrt(48 * 48 + 2 * 14 * Math.max(0, dp - 8))); }
      if (v > vt + 1.5) { brk = Math.max(brk, clamp((v - vt) / 10, 0.25, 1) * 0.9); thr = Math.min(thr, 0.2); }
    }
    // marcha atrás: mantener freno detenido
    if (I.brk > 0.5 && c.speed < 0.8 && I.thr < 0.1) c.revHold = (c.revHold || 0) + dt; else if (I.thr > 0.1 || I.brk < 0.1) c.revHold = 0;
    c.reverse = c.revHold > 0.6;
    if (c.reverse) brk = 0;
    if (this.vsc && this.vsc.sc && !c.pit) {
      // Safety Car físico: podés alcanzar la fila (limitador suave), pero no adelantar
      const lim = sampleAt(this.T, c.s + 20).vp * 0.85; if (c.speed > lim) thr = Math.min(thr, 0.3);
      c.vscOver = !!(this.sc && c.progress > this.sc.progress + 6); c.vscOverT = 0;
    } else if (this.vsc && !c.pit) {
      const lim = sampleAt(this.T, c.s + 20).vp * (this.vsc.red ? 0.42 : 0.62), grace = this.time - this.vsc.start < (this.vsc.red ? 8 : 6);
      // con el fantasma del VSC: pasarlo es ir más rápido que el delta
      const g = this.ghostSC, ahead = g ? c.progress > g.progress + 4 : false;
      c.vscOver = !grace && (g ? ahead : c.speed > lim * 1.1 + 3); if (c.speed > lim) thr = Math.min(thr, 0.15);
      // solo cuenta si estás pasado del delta de forma CONTINUA (frenar o un pico breve no suma)
      c.vscOverT = c.vscOver ? (c.vscOverT || 0) + dt : 0;
      if (c.vscOverT > (this.ghostSC ? 4 : 6) && !c.vscInv) { c.vscInv = true; this.investigate(c, 'vsc', { ghost: !!this.ghostSC }); }
    } else { c.vscOver = false; c.vscOverT = 0; c.vscInv = false; }
    c.throttle = thr; c.brake = brk; c.steerIn = I.steer; c.ot = I.ot;
    if (I.drs && c.drsAvail) c.drsOpen = true;
  }

  aiControl(c, dt) {
    const T = this.T;
    if ((this.state !== 'run' && this.state !== 'formation') || c.pit) { c.throttle = 0; c.brake = 1; c.steerIn = 0; return; }
    const v = Math.max(c.speed, 0);
    // velocidad objetivo
    const mu = c.tyreGrip() / 1.73, aeroF = c.perf.aero * (1 - c.wing * 0.3);
    let skill = c.skillF * (c.finished || c.autopilot ? 0.9 : 1);
    if (c.isPlayer && c.autopilot) skill = c.director ? c.skillF : 0.9;
    let vt = 1e9;
    const look = 4 + v * v / 70;
    for (let d = 0; d <= look; d += 5) {
      const p = sampleAt(T, c.s + d);
      const corner = p.vp * Math.sqrt(Math.max(0.25, mu * (0.85 + 0.15 * aeroF)));
      // margen de frenada: distancia disponible
      const vmax = Math.sqrt(corner * corner + 2 * 0.83 * mu * (9.81 + 0.0022 * v * v * 0.6) * Math.max(0, d - v * 0.12));
      vt = Math.min(vt, vmax);
    }
    vt *= skill * (c.eraK || 1);
    if (this.puddles.length && this.state === 'run') { const wl = this.wetAt(c.s); if (wl > 0.45) for (const pd of this.puddles) { let dd = pd.s - c.s; if (dd < 0) dd += T.L; if (dd < 60 && Math.abs(pd.lat - c.lat) < 3) { vt = Math.min(vt, Math.max(45, v * 0.985)); break; } } }
    // entrar a boxes debajo de ~180 km/h (si no, es exceso de velocidad en el pit lane)
    if (c.boxReq && this.mode === 'race' && this.state === 'run') { let dp = T.pitIn - c.s; if (dp < 0) dp += T.L; if (dp < 400) vt = Math.min(vt, Math.sqrt(48 * 48 + 2 * 14 * Math.max(0, dp - 8))); }
    if (this.state === 'formation') {
      const a = c.fAhead, vp = sampleAt(T, c.s + 20).vp;
      vt = Math.min(vt, a ? vp * 0.8 : Math.min(vp * 0.6, 52));
      if (a && !a.retired) { let gap = (a.s - c.s) % T.L; if (gap > T.L / 2) gap -= T.L; if (gap < -T.L / 2) gap += T.L; vt = Math.min(vt, Math.max(0, a.speed + (gap - Math.min(14, 7 + a.speed * 0.6)) * 0.35)); }
      if (vp > 55) c.aiOffT = Math.sin(this.time * 1.7 + c.id) * 1.3; else c.aiOffT *= 0.9;
    }
    if (this.vsc) vt = Math.min(vt, sampleAt(T, c.s + 20).vp * (this.vsc.red ? 0.4 : this.vsc.sc ? 0.9 : 0.6));
    if (c.wheelOff && c.wheelOff.some(Boolean)) vt = Math.min(vt, 9);
    if (c.letBy && !c.letBy.retired) { let d = (c.s - c.letBy.s) % T.L; if (d < 0) d += T.L; if (d < 90) { vt *= 0.86; c.aiOffT = (c.letBy.lat > c.lat ? -1 : 1) * (T.hw[c.idx] - 1.8) - T.rl[c.idx]; } }
    // distancia objetivo según la velocidad: parados en la grilla arrancan casi juntos (antes la fila salía de a uno y el último perdía 30 s)
    if (this.sc && c.scAhead && !c.pit) { const gap = c.scAhead.progress - c.progress; vt = Math.min(vt, Math.max(0, c.scAhead.speed + (gap - Math.min(16, 7 + c.scAhead.speed * 0.6)) * 0.3)); }
    // amarilla: levantar el pie en la zona del incidente
    if (this.incidents && this.incidents.length) for (const e of this.incidents) {
      const age = this.time - e.t; if (age > (e.until ? e.until - e.t : e.big ? 14 : 9)) continue;
      let d = (e.s - c.s) % T.L; if (d < 0) d += T.L; if (d < 300 || d > T.L - 40) { vt *= e.big ? 0.9 : 0.96; break; }
    }
    // errores ocasionales
    if (c.mistakeT > 0) { c.mistakeT -= dt; vt *= 1.10; }
    else if (this.rng() < dt * 0.004 * (1 - c.cons) * (1 + this.wetness * 2)) c.mistakeT = 0.6 + this.rng() * 0.8;
    // tráfico
    let ahead = null, ad = 1e9;
    for (const o of (this.sc ? this.cars.concat([this.sc]) : this.cars)) {
      if (o === c || o.retired || o.pit) continue;
      let ds = o.s - c.s; if (ds < -T.L / 2) ds += T.L; if (ds > T.L / 2) ds -= T.L;
      if (ds > 0 && ds < 40 && ds < ad && Math.abs(o.lat - (c.lat)) < 2.6) { ad = ds; ahead = o; }
      // lateral: evitar autos al lado
      if (Math.abs(ds) < 6 && Math.abs(o.lat - c.lat) < 3.2) {
        const push = o.lat > c.lat ? -1 : 1;
        c.aiOffT = clamp(c.aiOffT + push * dt * 4, -T.hw[c.idx] + 1.4 - T.rl[c.idx], T.hw[c.idx] - 1.4 - T.rl[c.idx]);
      }
    }
    if (ahead) {
      const closing = c.speed - ahead.speed;
      if (ad < 30 && (closing > -1 || ad < 12) && !this.vsc) {
        // intentar pasar por el lado con más espacio
        if (c.passSide == null || Math.abs(c.aiOffT) < 0.5) {
          const rl = T.rl[c.idx], room = ahead.lat - rl;
          c.passSide = room > 0 ? -1 : 1;
          if (Math.abs(ahead.lat + c.passSide * 3.2) > T.hw[c.idx] - 1.2) c.passSide = -c.passSide;
        }
        const tgt = ahead.lat + c.passSide * 3.2 - T.rl[c.idx];
        c.aiOffT = lerp(c.aiOffT, tgt, Math.min(1, dt * 1.5 * (0.6 + c.aggr)));
      }
      // auto parado o muy lento adelante (ej. el jugador que no larga): esquivarlo en vez de quedarse atrás
      const stuckAhead = ahead.speed < 6 && !this.vsc && this.state === 'run';
      if (stuckAhead && ad < 35) {
        if (c.passSide == null) { const rl = T.rl[c.idx]; c.passSide = ahead.lat - rl > 0 ? -1 : 1; if (Math.abs(ahead.lat + c.passSide * 3.4) > T.hw[c.idx] - 1.2) c.passSide = -c.passSide; }
        c.aiOffT = ahead.lat + c.passSide * 3.4 - T.rl[c.idx]; c.dodge = 0.6;
      }
      if (c.holdPos > this.time && ahead.team === c.team && ad < 30) vt = Math.min(vt, ahead.speed + (ad - 14) * 0.3); // orden de mantener posiciones
      if (ad < 10 + v * 0.12 && Math.abs(ahead.lat - c.lat) < 2.1) vt = Math.min(vt, stuckAhead ? Math.max(3.5, (ad - 4.5) * 1.3) : ahead.speed - 0.5 + (ad - 6) * 0.3);
      if (this.vsc && ad < 40) vt = Math.min(vt, ahead.speed + (ad - 15) * 0.2);
    } else { c.aiOffT *= Math.max(0, 1 - dt * 0.35); c.passSide = null; }
    c.aiOffT = clamp(c.aiOffT, -T.hw[c.idx] + 1.3 - T.rl[c.idx], T.hw[c.idx] - 1.3 - T.rl[c.idx]);
    if (c.dodge > 0) c.dodge -= dt;
    c.aiOff = lerp(c.aiOff, c.aiOffT, Math.min(1, dt * (c.dodge > 0 ? 5 : 2)));
    // pedales
    const e = vt - v;
    c.throttle = clamp(e * 0.35 + 0.15, 0, 1);
    c.brake = e < -0.8 ? clamp(-e * 0.18, 0, 1) : 0;
    if (vt < 0.6 && v < 1.5) { c.throttle = 0; c.brake = 1; } // detenido esperando: pisar el freno (en pendiente se iba para atrás)
    if (c.brake > 0) c.throttle = 0;
    // dirección: pure pursuit
    const ld = 7 + v * 0.38;
    const p = sampleAt(T, c.s + ld);
    const tx = p.x + p.nx * (p.rl + c.aiOff), tz = p.z + p.nz * (p.rl + c.aiOff);
    const dx = tx - c.x, dz = tz - c.z;
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    const rx = -fz, rz = fx;
    const along = dx * fx + dz * fz, side = dx * rx + dz * rz;
    const alpha = Math.atan2(side, Math.max(0.1, along));
    const delta = Math.atan(2 * PHYS.wheelbase * Math.sin(alpha) / Math.max(4, Math.hypot(dx, dz)));
    c.steerIn = clamp(delta / maxSteer(v), -1, 1);
    // atascado (fuera de pista / contra muro) -> marcha atrás
    if (v < 2 && this.state === 'run' && !c.finishedStop) { c.stuckT += dt; } else c.stuckT = Math.max(0, c.stuckT - dt);
    if (c.stuckT > 2.5) { c.reverseAI = 1.2; c.stuckT = 0; c.stuckN = (c.stuckN || 0) + 1; }
    if (v > 8) c.stuckN = 0;
    if (c.stuckN >= 3) { c.stuckN = 0; c.place(c.s, clamp(c.lat, -this.T.hw[c.idx] + 1.5, this.T.hw[c.idx] - 1.5), 0); }
    if (c.reverseAI > 0) { c.reverseAI -= dt; c.throttle = 0; c.brake = 0; c.reverse = true; c.steerIn = -c.steerIn; } else c.reverse = false;
    // DRS / ERS
    if (c.drsAvail) c.drsOpen = true;
    c.ot = ahead && ad < 25 && c.ers > 0.3 && c.speed > 50;
    // estrategia de boxes
    if (!c.boxReq && !c.finished && this.mode === 'race') { if (c.dtPen && !c.dtPen.served && c.lap >= 1) c.boxReq = c.tyre; else this.aiStrategy(c); }
  }
  aiStrategy(c) {
    const lapsLeft = this.laps - c.lap + (1 - c.s / this.T.L);
    const wet = this.wetness;
    const isWet = COMPOUNDS[c.tyre].wet;
    let want = null;
    if (!isWet && wet > 0.38) want = wet > 0.72 ? 'W' : 'I';
    else if (c.tyre === 'I' && wet > 0.78) want = 'W';
    else if (c.tyre === 'W' && wet < 0.45) want = 'I';
    else if (isWet && wet < 0.15 && lapsLeft > 1.2) want = lapsLeft < this.lifeLaps('S') ? 'S' : 'M';
    else if (!isWet) {
      const lifeLeft = (1 - c.wear) * this.lifeLaps(c.tyre);
      const thresh = (this.vsc ? 0.45 : 0.70) + c.aggr * 0.1;
      const needTwo = this.laps >= 5 && this.wetness < 0.1 && c.usedCompounds.size < 2 && this.wearMode !== 'off';
      if ((c.wear > thresh && lapsLeft > 1.3) || (needTwo && lapsLeft < 1.6 && lapsLeft > 0.6) || ((c.wing > 0.6 || c.punct >= 0 || c.rw > 0.5 || c.eng > 0.55) && lapsLeft > 0.8)) {
        // elegir compuesto que llegue al final
        const opts = ['S', 'M', 'H'].filter(k => this.lifeLaps(k) * 0.92 >= lapsLeft);
        want = opts.length ? opts[0] : 'H';
        if (needTwo && want === c.tyre) want = c.tyre === 'H' ? 'M' : c.tyre === 'M' ? 'H' : 'M';
      }
      if (lifeLeft > lapsLeft * 1.02 && !(needTwo && lapsLeft < 1.6) && c.wing < 0.6 && c.punct < 0 && c.rw <= 0.5 && c.eng <= 0.55) want = null;
    }
    if (want) c.boxReq = want;
  }

  physics(c, dt) {
    const T = this.T, m = PHYS.m;
    const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -fz, rz = fx;
    let vf = c.vx * fx + c.vz * fz, vr = c.vx * rx + c.vz * rz;
    const v = Math.hypot(c.vx, c.vz);
    // superficie
    const al = Math.abs(c.lat), i = c.idx;
    let surf = 'asphalt', sg = 1, sdrag = 0;
    const hwi = T.hw[i];
    if (al > hwi + 0.1) {
      const onKerb = T.kerb[i] && al < hwi + 1.4;
      if (onKerb) { surf = 'kerb'; sg = 0.95 - ((c.setup && c.setup.susp) || 0) * 0.05; }
      else {
        const gravel = c.lat > 0 ? T.gravelR[i] : T.gravelL[i];
        const pitLane = c.lat > hwi && this.inPitZone(c.s) && al < T.pitLat + 4;
        if (pitLane) { surf = 'asphalt'; }
        else if (T.def.street) { surf = 'asphalt'; sg = 0.9; }
        else if (gravel && al > hwi + 3) { surf = 'gravel'; sg = 0.5; sdrag = 300 + v * 160; }
        else { surf = 'grass'; sg = 0.55; sdrag = 200 + v * 30; }
      }
    }
    c.surface = surf;
    const wetSurf = surf === 'grass' ? 0.8 : 1;
    const wl0 = this.wetAt(c.s); c.wetLocal = this.drying ? wl0 * (Math.abs(c.lat - T.rl[i]) < 1.7 ? 0.5 : 1.06) : wl0;
    const DR = this.dmgReal();
    let mu = c.tyreGrip() * sg * wetSurf * (1 + Math.min(1, (this.rubber || 0) / 160) * 0.03 * (1 - this.wetness)) * (DR ? (1 - c.damage * 0.08) * (1 - c.wing * 0.06) * (c.punct >= 0 ? 0.68 : 1) : 1);
    const wOff = DR && c.wheelOff ? c.wheelOff[0] + c.wheelOff[1] + c.wheelOff[2] + c.wheelOff[3] : 0;
    // charcos: con la pista muy mojada, pasar rápido por un charco hace flotar el auto (aquaplaning)
    if (this.puddles.length && c.wetLocal > 0.45 && v > 22 && !c.isSC) for (const pd of this.puddles) {
      let dd = c.s - pd.s; if (dd > T.L / 2) dd -= T.L; if (dd < -T.L / 2) dd += T.L;
      if (Math.abs(dd) < pd.len / 2 && Math.abs(c.lat - pd.lat) < pd.w / 2 + 0.7) {
        if (c.aquaT < 0.05) { const depth = (c.wetLocal - 0.45) / 0.55; c.aquaT = (0.2 + depth * 0.35) * Math.min(1.4, v / 60); c.aquaDir = this.rng() < 0.5 ? -1 : 1; if (c.isPlayer && this.time - (c.aquaEmT || -9) > 2) { c.aquaEmT = this.time; this.emit('aqua', { car: c, depth }); } }
        break;
      }
    }
    if (c.aquaT > 0) { c.aquaT = Math.max(0, c.aquaT - dt); const wetT = COMPOUNDS[c.tyre].wet; mu *= c.isPlayer ? (wetT ? 0.72 : 0.42) : (wetT ? 0.9 : 0.75); if (c.isPlayer) c.yawRate += c.aquaDir * dt * (wetT ? 0.25 : 0.8) * Math.min(1.5, v / 60); }
    // viento: de frente da más carga y más resistencia (menos punta); de cola, al revés
    const Wd = this.wind; let vAir = v;
    if (Wd && Wd.v > 0) { const gust = Wd.v * (1 + 0.25 * Math.sin(this.time * 0.31 + 1.7) + 0.15 * Math.sin(this.time * 1.13)); const along = (Math.sin(Wd.dir) * fx + Math.cos(Wd.dir) * fz) * gust; vAir = Math.max(0, v - along); c.windAlong = along; }
    if (wOff) mu *= 0.42;
    const S = c.setup || { wing: 0, diff: 0, susp: 0 };
    const aero = (1 + S.wing * 0.08) * c.perf.aero * (DR ? 1 - c.wing * 0.35 - c.rw * 0.3 - ((c.podL || 0) + (c.podR || 0)) * 0.06 - (c.noseOff ? 0.1 : 0) : 1) * (c.drsOpen ? 0.9 : 1);
    const N = m * PHYS.g + m * PHYS.cDown * aero * vAir * vAir;
    const Fmax = mu * N;
    // motor / caja
    const gearTop = PHYS.gearTop;
    if (!c.reverse) {
      if (c.manual) {
        if (c.shiftReq) {
          const g2 = clamp(c.gear + c.shiftReq, 1, Math.min(8, c.maxGear || 8));
          // no permitir rebajes que pasen de vueltas
          if (g2 !== c.gear && !(c.shiftReq < 0 && PHYS.rpmMax * Math.max(vf, 0) / gearTop[g2] > 12900)) { c.gear = g2; c.shiftT = 0.05; this.emit('shift', { car: c, up: c.shiftReq > 0 }); }
          c.shiftReq = 0;
        }
      } else if (vf > 0) {
        let rpm = PHYS.rpmMax * vf / gearTop[c.gear];
        if (rpm > 12000 && c.gear < Math.min(8, c.maxGear || 8)) { c.gear++; c.shiftT = 0.06; this.emit('shift', { car: c, up: true }); }
        else if (c.gear > 1 && PHYS.rpmMax * vf / gearTop[c.gear - 1] < 10600) { c.gear--; c.shiftT = 0.04; this.emit('shift', { car: c, up: false }); }
      }
      c.rpm = clamp(PHYS.rpmMax * Math.max(vf, 0) / gearTop[c.gear], 4200, PHYS.rpmMax + 100);
      if (this.state !== 'run' && this.state !== 'formation' && c.isPlayer) c.rpm = 4200 + c.throttle * 7800;
    } else c.rpm = 6000;
    c.shiftT = Math.max(0, c.shiftT - dt);
    let P = PHYS.powerICE * c.perf.power * (DR ? (1 - c.damage * 0.05) * (1 - c.eng * 0.35) : 1) * (c.crippled ? 0.25 : 1) * (wOff ? 0.3 : 1);
    P *= [0.95, 1, 1.035][c.engMode == null ? 1 : c.engMode] * (1 - (c.fuel || 0) * 0.0005) * (c.failure === 'mguk' ? 0.95 : 1);
    if (c.fuelOut) P = 0;
    if (c.fuel != null && this.state === 'run' && !c.isSC && !c.pit) { c.fuel -= (0.62 + 0.38 * c.throttle) / 0.88 * Math.max(0, vf) * dt * 0.00034 * [0.9, 1, 1.08][c.engMode == null ? 1 : c.engMode]; if (c.fuel <= 0) { c.fuel = 0; if (!c.fuelOut) { c.fuelOut = true; this.emit('fuelOut', { car: c }); } } }
    // ERS
    let deploy = 0;
    const EM = c.ersMode == null ? 1 : c.ersMode, depK = [0, 1, 1.3, 1.55][EM], drainK = [0, 1, 1.75, 2.7][EM];
    if (c.throttle > 0.9 && c.ers > 0 && vf > 20 && c.failure !== 'mguk' && (EM > 0 || c.ot)) { deploy = (c.ot ? PHYS.powerOT : PHYS.powerERS * depK) * (c.engMode === 2 ? 1.15 : c.engMode === 0 ? 0.8 : 1); c.ers -= dt * (c.ot ? 0.045 : 0.018 * drainK) * (c.engMode === 2 ? 1.3 : c.engMode === 0 ? 0.7 : 1); }
    if (c.failure === 'mguk') c.ers = 0;
    if (c.brake > 0.2) c.ers += dt * 0.05 * c.brake * (EM === 0 ? 1.35 : 1); else if (c.throttle < 0.1) c.ers += dt * 0.012;
    else if (EM === 0 && c.ers < 1 && c.failure !== 'mguk') { c.ers += dt * 0.009; P *= 0.97; } // recarga en recta: el MGU-K le roba un poco al motor
    c.ers = clamp(c.ers, 0, 1);
    P += deploy;
    const rpmF = 0.62 + 0.38 * smooth01(5500, 11000, c.rpm);
    const limiter = c.rpm >= PHYS.rpmMax ? 0 : 1; c.limiter = !limiter && c.throttle > 0.5;
    let drive = c.shiftT > 0 ? 0 : c.throttle * P * rpmF * limiter / Math.max(vf, 6);
    drive = Math.min(drive, 12500);
    if (c.launchK && this.time < c.launchUntil && vf < 45) drive *= c.launchK;
    if (c.reverse) drive = vf > -6 ? -4500 : 0;
    // tracción (TC): no más que el agarre disponible del eje trasero
    const tract = Fmax * 0.62 * (1 + S.diff * 0.06);
    drive = clamp(drive, -tract, tract);
    // frenos
    let brakeF = 0;
    const bEff = (c.btF < 250 ? 0.86 + c.btF / 250 * 0.14 : c.btF > 950 ? 0.85 : 1) * (c.failure === 'brakes' ? 0.78 : 1);
    const brakeCap = (Fmax * 1.3 + 4000) * bEff;
    // temperatura de frenos (delante / atrás)
    const heat = c.brake * Math.max(0, vf) * dt * 2.3, amb = this.ambient() + 120, cool = dt * (0.06 + Math.max(0, vf) * 0.0018);
    c.btF += heat * 1.25 - (c.btF - amb) * cool; c.btR += heat * 0.8 - (c.btR - amb) * cool; c.btF = clamp(c.btF, amb - 100, 1150); c.btR = clamp(c.btR, amb - 100, 1100);
    if (c.brake > 0 && Math.abs(vf) > 0.3) brakeF = Math.min(c.brake * brakeCap, brakeCap) * Math.sign(vf);
    else if (c.brake > 0) { vf *= 0.9; }
    // bloqueo: más fácil con gomas delanteras o frenos fríos
    const C0 = COMPOUNDS[c.tyre], coldF = (C0.opt - (c.tw[0] + c.tw[1]) / 2) > 14 || c.btF < 220;
    c.lock = c.isPlayer && v > 40 && ((c.brake > 0.95 && Math.abs(c.steerIn || 0) > 0.6) || (coldF && c.brake > 0.85)) ? (coldF ? 0.45 : 0.3) : 0;
    let Flong = drive - brakeF;
    Flong = clamp(Flong, -brakeCap, Fmax);
    // dirección
    const ms = maxSteer(v);
    const rate = (Math.abs(c.steerIn) < Math.abs(c.steer) ? 9 : 5.5) * (c.isPlayer ? (c.steerRate || 1) : 2) * (c.failure === 'hyd' ? 0.55 : 1);
    c.steer += clamp(c.steerIn - c.steer, -rate * dt, rate * dt);
    // suspensión torcida o pinchazo: el auto tira para un lado
    let pull = DR ? c.susp * 0.07 + (c.punct >= 0 ? (c.punct % 2 ? 0.06 : -0.06) : 0) : 0;
    if (wOff) for (let w = 0; w < 4; w++) if (c.wheelOff[w]) pull += w % 2 ? 0.16 : -0.16; // el auto se va hacia la esquina sin rueda
    const delta = (c.steer + pull) * ms;
    const rDes = vf * Math.tan(delta) / PHYS.wheelbase;
    const latAvail = Math.max(Math.sqrt(Math.max(Fmax * Fmax - Flong * Flong, 0)), Fmax * 0.55);
    const rMax = latAvail / m / Math.max(Math.abs(vf), 1) * 1.04 * (1 - S.diff * 0.03) * (1 + S.susp * 0.015);
    const rT = clamp(rDes, -rMax, rMax);
    c.under = Math.abs(rDes) > rMax * 1.02 && v > 10 ? Math.min(1, (Math.abs(rDes) - rMax) / rMax) : 0;
    // después de un golpe fuerte el auto queda girando sin agarre (trompo)
    const spinning = c.spinT > 0; if (spinning) c.spinT -= dt;
    c.yawRate += (rT - c.yawRate) * Math.min(1, dt * (spinning ? 1.1 : 14));
    if (c.failure === 'brakes' && c.brake > 0.3) c.yawRate += c.brake * 0.25 * dt * Math.sign(vf);
    // impulso de giro por colisiones se integra aquí también
    c.h = wrapAngle(c.h - c.yawRate * dt);
    const fx2 = Math.sin(c.h), fz2 = Math.cos(c.h), rx2 = -fz2, rz2 = fx2;
    vf = c.vx * fx2 + c.vz * fz2; vr = c.vx * rx2 + c.vz * rz2;
    // fuerza lateral para alinear la velocidad
    const need = -vr * m / dt;
    const latA = spinning ? latAvail * 0.3 : latAvail, Flat = clamp(need, -latA, latA);
    c.slip = Math.min(1, Math.abs(vr) / 3 + c.under * 0.8 + c.lock);
    // arrastre
    const drag = PHYS.kDrag * (c.drsOpen ? 0.82 : 1) * (1 + c.wing * 0.1) * (1 + S.wing * 0.07) * vAir * vAir + PHYS.roll * m * PHYS.g * (v > 0.5 ? 1 : 0) + sdrag + (DR && c.punct >= 0 ? 500 + v * 8 : 0) + (wOff ? (2200 + v * v * 1.2) * wOff : 0);
    // rebufo
    const tow = this.slipstream(c);
    const dragF = drag * (1 - tow * 0.25);
    const ax = (fx2 * Flong + rx2 * Flat) / m, az = (fz2 * Flong + rz2 * Flat) / m;
    c.vx += ax * dt; c.vz += az * dt;
    const vNew = Math.hypot(c.vx, c.vz);
    if (vNew > 0.01) {
      const dv = Math.min(vNew, dragF / m * dt);
      c.vx -= c.vx / vNew * dv; c.vz -= c.vz / vNew * dv;
    }
    if (this.state !== 'run' && this.state !== 'formation' && !(c.isPlayer && this.mode !== 'race') && !(c.isPlayer && this.state === 'lights' && c.throttle > 0 && c.brake === 0)) { c.vx = 0; c.vz = 0; c.yawRate = 0; }
    c.x += c.vx * dt; c.z += c.vz * dt;
    c.vf = vf; c.vr = vr;
    c.speed = Math.max(0, vf);
    c.latG = (vf * c.yawRate) / 9.81; c.longG = Flong / m / 9.81;
    // neumáticos: desgaste y temperatura
    const life = this.lifeLaps(c.tyre) * T.L;
    // los trompos y golpes no gastan la goma como si fuera un derrape largo (antes un choque se comía 10-20%)
    const hitNow = c.spinT > 0 || this.time - (c.hitT || -99) < 2.5 || c.contactT > 0;
    const load = 1 + Math.min(4, Math.abs(c.latG)) * 0.25 + Math.min(4, Math.abs(c.longG)) * 0.15 + (hitNow ? 0 : Math.min(c.slip, 0.6) * 1.6);
    c.wear = Math.min(1, c.wear + v * dt / life * load * (surf === 'grass' || surf === 'gravel' ? 1.25 : 1) * (2 - c.perf.grip) * (1 + (c.blister || 0) * 0.6));
    const C = COMPOUNDS[c.tyre];
    const eqT = 45 + this.ambient() * 0.5 + v * 0.45 + (Math.abs(c.latG) + Math.abs(c.longG)) * 10 + c.slip * 40 - this.wetness * (C.wet ? 15 : 40);
    c.temp += (eqT - c.temp) * dt * 0.08;
    // temperatura por rueda: las exteriores en curva y las delanteras al frenar se calientan más
    for (let w = 0; w < 4; w++) {
      const right = w % 2 === 1, front = w < 2, latS = (right ? -1 : 1) * (c.latG || 0), lonS = front ? -(c.longG || 0) : (c.longG || 0);
      const tgt = c.temp + clamp(latS, -4, 4) * 5 + clamp(lonS, -3, 3) * 4 + (front && c.lock ? 25 : 0);
      c.tw[w] += (tgt - c.tw[w]) * Math.min(1, dt * 0.5);
    }
    // ampollas (goma recalentada mucho tiempo) y planos (bloqueos)
    if (!c.isSC && this.state === 'run') {
      const over = c.temp - C.opt - BLISTER_T;
      if (!C.wet && over > 0 && v > 20) { c.blister = Math.min(1, c.blister + dt * over * 0.0016); if (c.blister > 0.2 && !c.blisterWarn) { c.blisterWarn = true; this.emit('blister', { car: c }); } }
      if (c.lock > 0 && v > 25) { c.flat = Math.min(1, c.flat + dt * 0.1 * Math.min(1.5, v / 60)); if (c.flat > 0.12 && !c.flatWarn) { c.flatWarn = true; this.emit('flatspot', { car: c }); } }
    }
    // muros
    this.walls(c, dt);
    if (this.obsBins) this.obstacles(c);
    this.updateTrackPosSafe(c);
    c.wheelRot += vf * dt / 0.36;
  }
  ambient() { return this.opts.ambient != null ? this.opts.ambient : 24; }
  slipstream(c) {
    if (c.speed < 40) return 0;
    let best = 0;
    for (const o of this.cars) {
      if (o === c || o.pit) continue;
      let ds = o.s - c.s; if (ds < -this.T.L / 2) ds += this.T.L;
      if (ds > 4 && ds < 45 && Math.abs(o.lat - c.lat) < 2.5) best = Math.max(best, 1 - ds / 45);
    }
    c.tow = best; return best;
  }
  walls(c, dt) {
    const T = this.T, i = c.idx;
    let wr = T.wr[i], wl = T.wl[i];
    if (this.inPitZone(c.s)) { wr = T.pitLat + 4.5; }
    const lim = 1.0;
    let side = 0, over = 0;
    if (c.lat > wr - lim) { side = 1; over = c.lat - (wr - lim); }
    else if (c.lat < -wl + lim) { side = -1; over = -wl + lim - c.lat; }
    // muro de pit (entre pista y pit lane) cuando no estás entrando a boxes
    if (this.inPitWall(c.s) && !c.pit) {
      const wall = T.hw[i] + 2.5;
      if (c.lat > wall - lim && c.lat < wall + 1.5) { side = 1; over = c.lat - (wall - lim); }
    }
    if (side) {
      const nx = T.nx[i] * side, nz = T.nz[i] * side;
      this.surfaceHit(c, nx, nz, over, Math.atan2(T.tx[i], T.tz[i]), side);
    }
  }
  // v1.6: obstáculos sólidos del mundo 3D. Se quedan solo los que el auto puede alcanzar (misma regla que los muros)
  setObstacles(list) {
    const T = this.T, bins = new Map(), keep = []; let onTrack = 0;
    const reach = (x, z) => {
      const i = locate(T, x, z, null), dx = x - T.x[i], dz = z - T.z[i], lat = dx * T.nx[i] + dz * T.nz[i], along = dx * T.tx[i] + dz * T.tz[i], s = i * DS;
      if (Math.abs(along) > DS * 1.2) return { i, r: 0 };
      let lim = lat > 0 ? T.wr[i] : T.wl[i];
      if (lat > 0 && this.inPitZone(s)) lim = T.pitLat + 4.5;
      if (lat > 0 && this.inPitWall(s)) lim = T.hw[i] + 2.5;
      return { i, r: Math.abs(lat) < T.hw[i] + 0.2 ? 2 : Math.abs(lat) < lim + 0.6 ? 1 : 0 };
    };
    for (const o of list || []) {
      // puntos del contorno de la caja (cada ~2 m)
      const nu = Math.max(1, Math.ceil(o.hu / 1)), nv = Math.max(1, Math.ceil(o.hv / 1)); let hit = 0, on = false, idx = [];
      const pts = [[0, 0]];
      for (let a = -nu; a <= nu; a++) pts.push([a / nu * o.hu, o.hv], [a / nu * o.hu, -o.hv]);
      for (let b = -nv; b <= nv; b++) pts.push([o.hu, b / nv * o.hv], [-o.hu, b / nv * o.hv]);
      for (const [pu, pv] of pts) {
        const x = o.cx + pu * o.ux - pv * o.uz, z = o.cz + pu * o.uz + pv * o.ux, R = reach(x, z);
        if (R.r === 2) on = true; else if (R.r === 1) { hit++; idx.push(R.i); }
      }
      if (on) { onTrack++; (this.obsOn = this.obsOn || []).push(o); continue; } // algo apoyado sobre la pista (pintura, decoración): no frena autos
      if (!hit) continue;
      const iy = idx[0]; if (o.y1 < T.y[iy] + 0.35 || o.y0 > T.y[iy] + 1.4) continue; // por arriba del auto (puentes, pórticos) o al ras del piso
      keep.push(o);
      for (const i0 of new Set(idx)) for (let k = -2; k <= 2; k++) { const bkey = ((i0 + k) % T.N + T.N) % T.N; let L = bins.get(bkey); if (!L) bins.set(bkey, L = []); if (!L.includes(o)) L.push(o); }
    }
    this.obs = keep; this.obsBins = keep.length ? bins : null; this.obsOnTrack = onTrack;
    return keep.length;
  }
  obstacles(c) {
    const L = this.obsBins.get(c.idx); if (!L) return;
    const fx = Math.sin(c.h), fz = Math.cos(c.h), y = c.y || 0;
    for (const o of L) {
      if (y + 1.3 < o.y0 || y + 0.25 > o.y1) continue;
      for (const off of [1.75, 0, -1.65]) {
        const dx = c.x + fx * off - o.cx, dz = c.z + fz * off - o.cz;
        const lu = dx * o.ux + dz * o.uz, lv = -dx * o.uz + dz * o.ux;
        const eu = lu - clamp(lu, -o.hu, o.hu), ev = lv - clamp(lv, -o.hv, o.hv), d = Math.hypot(eu, ev), r = 0.95;
        if (d >= r) continue;
        let nu, nv, pen;
        if (d > 1e-4) { nu = eu / d; nv = ev / d; pen = r - d; }
        else { const du = o.hu - Math.abs(lu), dv = o.hv - Math.abs(lv); if (du < dv) { nu = Math.sign(lu) || 1; nv = 0; pen = du + r; } else { nu = 0; nv = Math.sign(lv) || 1; pen = dv + r; } }
        const wx = nu * o.ux - nv * o.uz, wz = nu * o.uz + nv * o.ux; // normal: del obstáculo hacia el auto
        let th = Math.atan2(-wz, wx); if (Math.sin(th) * fx + Math.cos(th) * fz < 0) th += Math.PI; // al rozar, alinearse con la cara
        const rs = -Math.cos(c.h) * -wx + Math.sin(c.h) * -wz;
        this.surfaceHit(c, -wx, -wz, Math.min(pen, 1.2), th, rs > 0 ? 1 : -1);
        c.obsT = this.time;
        break;
      }
    }
  }
  // choque contra una superficie fija (muro u obstáculo): n apunta desde el auto hacia la superficie
  surfaceHit(c, nx, nz, over, alignH, side) {
    c.x -= nx * over; c.z -= nz * over;
    const vn = c.vx * nx + c.vz * nz;
    const vBefore = Math.hypot(c.vx, c.vz);
    if (vn > 1.5) c.wallT = this.time; // golpe de verdad (no un roce)
    if (vn > 0) {
      // golpe durísimo contra el muro (>150 km/h y con ángulo): abandono
      if (vBefore * 3.6 > 150 && vn > vBefore * 0.4 && this.canWreck() && !c.crippled) { this.emit('impact', { car: c, v: vn, x: c.x, z: c.z, wall: true }); const into0 = Math.sin(c.h) * nx + Math.cos(c.h) * nz, rs0 = -Math.cos(c.h) * nx + Math.sin(c.h) * nz; this.heavyHit(c, Math.max(151, vBefore * 3.6 * 0.8), into0 > 0.55 ? 'front' : into0 < -0.55 ? 'rear' : 'side', rs0 > 0 ? 1 : -1); this.cripple(c, vBefore * 3.6, null, null); }
      const kmhHit = vn * 3.6 + Math.max(0, vBefore - vn) * 3.6 * 0.15, hard = kmhHit > 45 && this.dmgReal();
      c.vx -= nx * vn * (hard ? 1.45 : 1.35); c.vz -= nz * vn * (hard ? 1.45 : 1.35);
      const scrub = clamp(1 - vn * (hard ? 0.016 : 0.012), 0.45, 1);
      c.vx *= scrub; c.vz *= scrub;
      if (!hard) {
        // roce: alinear un poco el auto con el muro
        const th = alignH;
        c.h = wrapAngle(c.h + wrapAngle(th - c.h) * 0.3);
        c.yawRate *= 0.3;
      } else {
        const into = Math.sin(c.h) * nx + Math.cos(c.h) * nz, rs = -Math.cos(c.h) * nx + Math.sin(c.h) * nz;
        this.heavyHit(c, kmhHit, into > 0.55 ? 'front' : into < -0.55 ? 'rear' : 'side', rs > 0 ? 1 : -1);
      }
      if (vn > 2) {
        const into = Math.sin(c.h) * nx + Math.cos(c.h) * nz; // > 0: de trompa contra el muro
        this.applyDamage(c, vn * 0.018, into > 0.55 ? 'front' : 'side', side);
        this.emit('impact', { car: c, v: vn, x: c.x, z: c.z, wall: true });
        if (vn > 6) (this.incidents = this.incidents || []).push({ s: c.s, t: this.time, big: vn > 14 });
      } else c.sparks = Math.max(c.sparks, 0.3);
    }
  }
  canWreck() { return this.mode === 'race' && this.state === 'run' && this.damageMode === 'real'; }
  // ---------- COMISARIOS ----------
  investigate(c, type, info) {
    if (c.remote) return;
    if (c.isSC) return;
    if (c.retired || c.finished && type !== 'limits') return;
    if (this.pens === 'limits' && type !== 'limits') return; // arcade: no se investigan choques ni Safety Car
    if (type === 'limits' && this.time - (c.lastLimInv || -9) < 2) return; c.lastLimInv = this.time;
    const labels = { limits: this.mode === 'race' ? 'Límites de pista' + (info && info.corner ? ' · ' + info.corner : '') : 'Límites de pista (tiempo de vuelta)', collision: 'Provocar una colisión' + (info && info.victim ? ' con ' + info.victim.driver.short : ''), crash: 'Accidente grave', vsc: this.ghostSC ? 'Pasar el auto del VSC (delta)' : 'Exceso de velocidad bajo VSC', scPass: 'Adelantar al Safety Car', scOvertake: 'Adelantar bajo Safety Car' + (info && info.victim ? ' a ' + info.victim.driver.short : '') };
    const v = { car: c, type, info: info || {}, at: this.time + 3 + this.rng() * 4, label: labels[type], done: false };
    this.inv.push(v); this.emit('investigation', { car: c, kind: type, label: v.label, at: v.at });
    return v;
  }
  // online: mueve un auto remoto interpolando los estados que llegaron por la red (con ~0,12 s de colchón)
  netPuppet(c, dt) {
    const B = c.netBuf; if (!B || !B.length) return;
    const rt = performance.now() - 120;
    while (B.length > 2 && B[1].rt <= rt) B.shift();
    const a = B[0], b = B.length > 1 && B[1].rt > a.rt ? B[1] : null;
    let x, z, y, h, v, st, pr;
    if (b && rt >= a.rt) {
      const k = clamp((rt - a.rt) / (b.rt - a.rt), 0, 1); let dh = b.h - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      x = a.x + (b.x - a.x) * k; z = a.z + (b.z - a.z) * k; y = a.y + (b.y - a.y) * k; h = a.h + dh * k; v = a.v + (b.v - a.v) * k; st = a.st + (b.st - a.st) * k; pr = a.pr != null && b.pr != null ? a.pr + (b.pr - a.pr) * k : b.pr;
      if (Math.hypot(b.x - a.x, b.z - a.z) > 60) { x = b.x; z = b.z; y = b.y; h = b.h; } // salto (boxes, volver a la pista)
    } else {
      // sin datos nuevos: seguir un poquito en línea recta (máx. 0,3 s)
      const last = B[B.length - 1], e = clamp((rt - last.rt) / 1000, 0, 0.3);
      x = last.x + Math.sin(last.h) * last.v * e; z = last.z + Math.cos(last.h) * last.v * e; y = last.y; h = last.h; v = last.v; st = last.st; pr = last.pr != null ? last.pr + last.v * e : null;
    }
    c.x = x; c.z = z; c.h = h; c.speed = v; c.vx = Math.sin(h) * v; c.vz = Math.cos(h) * v; c.steer = st || 0; c.yawRate = 0;
    c.wheelRot = (c.wheelRot || 0) + v * dt / 0.33;
    c.gear = clamp(1 + Math.floor(v * 3.6 / 42), 1, 8); c.rpm = 6500 + ((v * 3.6) % 42) / 42 * 5000;
    c.updateTrackPos(); if (y != null && isFinite(y)) c.y = y;
    // la vuelta sale del progreso que manda el dueño del auto (así coincide en todos los dispositivos)
    if (pr != null && isFinite(pr)) { c.progress = pr; c.lap = pr < 0 ? 0 : Math.floor(pr / this.T.L) + 1; c.prevS = c.s; }
  }
  // diferencia real con el auto de adelante: los dos tiempos en el mismo punto de control (antes salía "—" cuando estaban en puntos distintos)
  intervalTo(c, prev) {
    if (!c || !prev) return NaN;
    const k = c.gapKey, a = c.cpHist && c.cpHist.get(k), b = prev.cpHist && prev.cpHist.get(k);
    if (a != null && b != null) return Math.max(0, a - b);
    const iv = (c.gap || 0) - (prev.gap || 0); return iv >= 0 ? iv : NaN;
  }
  pendingFor(c, type) { return this.inv.some(v => v.car === c && v.type === type && !v.done); }
  verdict(c, kind, result, text, extra) { this.emit('verdict', Object.assign({ car: c, kind, result, text }, extra || {})); }
  addPenalty(c, secs, why, noPts) {
    if (this.pens === 'limits' && !/^límites de pista|ventaja fuera de pista/.test(why)) return; // arcade: solo límites de pista
    c.penalty += secs; c.penList = c.penList || []; c.penList.push(secs + ' s: ' + why);
    if (c.finished) c.finishTime += secs; // sanción después de la bandera: se suma al tiempo final
    const sl = noPts ? 0 : secs >= 20 ? 3 : secs >= 10 ? 2 : 1; c.slp = (c.slp || 0) + sl;
    this.verdict(c, 'pen', 'pen', `+${secs} s · ${why}`, { secs, sl });
    if (c.penalty >= 45 && !c.retired) this.dsq(c, 'acumuló demasiadas sanciones');
  }
  // stop & go: entrar a boxes y quedarse 10 s detenido sin que toquen el auto, en las próximas 3 vueltas (en las últimas 3 se convierte en +20 s)
  // (en este juego el pit lane es corto: un drive-through costaría menos que 5 s, por eso la sanción más dura es el stop & go)
  driveThrough(c, why) {
    if (c.retired || c.dtPen || this.pens === 'limits') return;
    const lapsLeft = this.laps - c.lap + 1;
    if (this.mode !== 'race' || c.finished || this.leaderDone || lapsLeft <= 3) return this.addPenalty(c, 20, why + ' (stop & go convertido en tiempo)');
    c.dtPen = { why, by: c.lap + 3, served: false }; c.slp = (c.slp || 0) + 3;
    this.verdict(c, 'dt', 'dt', `STOP & GO 10 s · ${why} · cumplir antes de la vuelta ${c.dtPen.by + 1}`, { sl: 3 });
  }
  pitSpeeding(c, kmh) {
    if (this.pens === 'limits') return;
    if (this.mode === 'race') this.addPenalty(c, 5, `exceso de velocidad en el pit lane (${kmh} km/h, límite ${Math.round(PIT_LIMIT * 3.6)})`);
    else this.verdict(c, 'pitspeed', 'warn', `Exceso de velocidad en el pit lane (${kmh} km/h) · multa al equipo`);
  }
  dsq(c, why) {
    if (c.dsq || this.pens === 'limits') return; c.dsq = true; c.dsqT = this.time; c.slp = (c.slp || 0) + 3;
    if (!c.finished) this.retire(c, 'Descalificado · ' + why); else c.retireReason = 'Descalificado · ' + why;
    this.verdict(c, 'dsq', 'dsq', 'DESCALIFICADO · ' + why);
  }
  cornerName(s) { const cs = this.T.corners; let best = 0, bd = 1e9; cs.forEach((c, k) => { const d = sdist(this.T, s, c.s); if (d < bd) { bd = d; best = k; } }); return 'curva ' + (best + 1); }
  // golpe muy fuerte: el auto queda muy dañado y los comisarios deciden en unos segundos
  cripple(c, kmh, fault, other) {
    if (c.isSC || c.remote) return;
    if (c.retired || c.finished || c.crippled) return;
    c.crippled = true; c.wing = 1; c.rw = Math.max(c.rw, 0.8); c.eng = Math.max(c.eng, 0.7); if (c.punct < 0) { const w = [0, 1, 2, 3].find(w => !(c.wheelOff && c.wheelOff[w])); if (w != null) c.punct = w; } c.damage = Math.max(c.damage, 0.85); c.crashKmh = Math.round(kmh);
    c.vx *= 0.35; c.vz *= 0.35;
    (this.incidents = this.incidents || []).push({ s: c.s, t: this.time, big: true, until: this.time + 18 });
    (this.bigCrashes = this.bigCrashes || []).push({ t: this.time, kmh });
    this.investigate(c, 'crash', { kmh, fault, other });
    if (c.isPlayer) this.emit('crashHit', { car: c, kmh });
  }
  stewards() {
    for (const v of this.inv) {
      if (v.done || this.time < v.at) continue;
      v.done = true; const c = v.car, I = v.info;
      if (v.type === 'limits') {
        if (this.mode !== 'race') {
          if (c.lap === I.lap) { c.validLap = false; this.verdict(c, 'limits', 'deleted', 'Tiempo de vuelta borrado · límites de pista'); }
          else this.verdict(c, 'limits', 'deleted', 'Tiempo de vuelta borrado · límites de pista', { deletedLap: I.lap });
          continue;
        }
        c.tl = (c.tl || 0) + 1;
        if (c.tl === 3) { c.bwLap = c.lap; c.bwT = this.time; }
        if (c.tl <= 3) this.verdict(c, 'limits', 'warn', c.tl === 3 ? 'Advertencia 3/3 · bandera blanca y negra' : `Advertencia ${c.tl}/3 · límites de pista`);
        else if ((c.tl - 4) % 3 === 0) this.addPenalty(c, 5, 'límites de pista reiterados');
        else this.verdict(c, 'limits', 'warn', `Límites de pista (${c.tl}) · bajo observación`);
        if (I.pos0 && c.pos < I.pos0 && !c.retired && c.isPlayer) { c.giveBack = { pos: I.pos0, until: this.time + 10 }; this.emit('giveBack', { car: c, pos: I.pos0, victim: (this.order || [])[I.pos0 - 1] }); }
      } else if (v.type === 'collision') {
        const sp = I.victim && (I.victim.retired || I.victim.crippled);
        if (!c.isPlayer && !sp && I.sev < 12) { this.verdict(c, 'collision', 'ok', 'Incidente de carrera · sin acción'); continue; }
        if (I.sev > 17 || (sp && I.sev > 9)) this.driveThrough(c, 'provocar una colisión con ' + I.victim.driver.short);
        else if (I.sev > 12 || sp) this.addPenalty(c, 10, 'provocar una colisión con ' + I.victim.driver.short);
        else if (I.sev > 7) this.addPenalty(c, 5, 'provocar una colisión con ' + I.victim.driver.short);
        else this.verdict(c, 'collision', 'ok', 'Incidente de carrera · sin acción');
        c.collisions = (c.collisions || 0) + (I.sev > 7 || sp ? 1 : 0);
        if (c.collisions >= 4 && !c.retired) this.dsq(c, 'conducción peligrosa (bandera negra)');
      } else if (v.type === 'crash') {
        if (I.fault === c) this.dsq(c, `provocó un accidente a ${c.crashKmh} km/h`);
        else { this.retire(c, `Daño irreparable · accidente a ${c.crashKmh} km/h`); this.verdict(c, 'crash', 'dnf', `ABANDONO · daño irreparable (${c.crashKmh} km/h)`); }
        this.emit('bigCrash', { car: c, kmh: c.crashKmh, dsq: I.fault === c });
      } else if (v.type === 'vsc') this.addPenalty(c, 5, this.ghostSC || I.ghost ? 'ir más rápido que el delta del VSC' : 'exceso de velocidad bajo VSC');
      else if (v.type === 'scPass') this.addPenalty(c, 10, 'adelantar al Safety Car');
      else if (v.type === 'scOvertake') {
        // si devolvió la posición antes de la decisión, no hay sanción
        if (I.victim && I.victim.progress > c.progress) this.verdict(c, 'scOvertake', 'ok', 'Posición devuelta · sin sanción');
        else this.addPenalty(c, 5, 'adelantar a ' + (I.victim ? I.victim.driver.short : 'un rival') + ' bajo Safety Car');
      }
    }
  }
  wreck(c, kmh) {
    if (c.retired || c.finished) return;
    c.crashKmh = Math.round(kmh);
    this.retire(c, `Accidente (${Math.round(kmh)} km/h)`);
    this.emit('bigCrash', { car: c, kmh });
  }
  // zone: 'front' (alerón delantero), 'rear' (alerón trasero), 'side' (suspensión / pinchazo); side: +1 derecha, -1 izquierda
  applyDamage(c, d, zone, side) {
    if (c.remote) return;
    if (c.isSC) return;
    if (this.damageMode === 'off' || !(d > 0)) return;
    zone = zone || 'front'; side = side || (this.rng() < 0.5 ? -1 : 1);
    const before = { wing: c.wing, rw: c.rw, punct: c.punct, eng: c.eng };
    if (zone === 'front') { c.wing = clamp(c.wing + d, 0, 1); c.dmgSide = side; if (d > 0.1 && this.rng() < d) c.susp = clamp(c.susp + side * d * 0.4, -1, 1); }
    else if (zone === 'rear') { c.rw = clamp(c.rw + d * 1.1, 0, 1); if (d > 0.1 && this.rng() < d * 1.5 && c.punct < 0) c.punct = side > 0 ? 3 : 2; }
    else { c.susp = clamp(c.susp + side * d * 0.7, -1, 1); if (d > 0.06 && this.rng() < d * 2.2 && c.punct < 0) c.punct = (side > 0 ? 1 : 0) + (this.rng() < 0.5 ? 0 : 2); }
    if (d > 0.12) c.eng = clamp(c.eng + d * 0.45, 0, 1);
    c.damage = clamp(c.damage + d * 0.3, 0, 1);
    if ((before.wing < 0.7 && c.wing >= 0.7) || (before.rw < 0.8 && c.rw >= 0.8)) (this.slick = this.slick || []).push({ s: c.s, t: this.time });
    if (before.wing < 0.7 && c.wing >= 0.7) this.emit('debris', { car: c, part: 'fw' });
    if (before.rw < 0.8 && c.rw >= 0.8) this.emit('debris', { car: c, part: 'rw' });
    if (c.isPlayer) {
      const parts = [];
      if (c.punct >= 0 && before.punct < 0) parts.push('pinchazo');
      if (c.wing >= 0.7 && before.wing < 0.7) parts.push('alerón delantero roto');
      else if (c.wing > 0.3 && before.wing <= 0.3) parts.push('alerón delantero dañado');
      if (c.rw >= 0.5 && before.rw < 0.5) parts.push('alerón trasero dañado');
      if (c.eng >= 0.3 && before.eng < 0.3) parts.push('daño en el motor');
      if (parts.length || d > 0.15) this.emit('damage', { car: c, wing: c.wing, parts });
    }
  }
  dmgReal() { return this.damageMode === 'real'; }
  // golpe fuerte: según la velocidad del impacto se rompen piezas grandes y se pueden salir ruedas
  //  zone: front/rear/side · side: +1/-1 (lado del auto que golpeó) · kmh: velocidad del impacto
  heavyHit(c, kmh, zone, side) {
    if (c.remote) return;
    if (c.isSC) return;
    if (this.damageMode !== 'real' || !(kmh > 40) || c.retired) return;
    const ai = !c.isPlayer; if (ai && kmh < 70) return; // la IA aguanta toques medianos (evita choques en cadena)
    const r = this.rng; if (!c.wheelOff) c.wheelOff = [0, 0, 0, 0];
    side = side > 0 ? 1 : -1;
    // trompo: el golpe hace girar el auto
    const spin = Math.min(5.5, kmh * 0.035) * (zone === 'side' ? 0.7 : 1);
    c.yawRate = clamp(c.yawRate + (r() < 0.5 ? -1 : 1) * spin, -7, 7);
    c.hitT = this.time; c.spinT = Math.max(c.spinT || 0, Math.min(ai ? 0.6 : 1.8, (kmh - 30) / 70));
    // ruedas: arrancan a salir desde ~65 km/h de impacto; arriba de 150 siempre se va al menos una
    const rear = zone === 'rear' || (zone === 'side' && r() < 0.45);
    const wi = (rear ? 2 : 0) + (side > 0 ? 1 : 0);
    const pOff = kmh > 150 ? 1 : ai ? clamp((kmh - 95) / 110, 0, 0.7) : clamp((kmh - 65) / 85, 0, 0.9);
    const lost = [];
    if (!c.wheelOff[wi] && r() < pOff) lost.push(wi);
    if (kmh > 120 && r() < (kmh - 110) / 120) { const w2 = wi ^ 2; if (!c.wheelOff[w2]) lost.push(w2); }
    for (const w of lost) { c.wheelOff[w] = 1; if (c.punct === w) c.punct = -1; this.emit('wheelOff', { car: c, wheel: w, kmh, side }); }
    // carrocería
    const was = { nose: c.noseOff, rw: c.rw };
    if (zone === 'front' && kmh > 55) { c.noseOff = true; c.wing = 1; }
    if (zone === 'rear' && kmh > 60) c.rw = 1;
    const k = side > 0 ? 'podR' : 'podL';
    c[k] = clamp((c[k] || 0) + kmh / (zone === 'side' ? 110 : 260), 0, 1);
    c.susp = clamp(c.susp + side * kmh / 170, -1, 1);
    c.eng = clamp(c.eng + kmh / 400, 0, 1);
    c.damage = clamp(c.damage + kmh / 300, 0, 1);
    if (kmh > 130 && r() < 0.35) c.fireUntil = this.time + 9 + r() * 6;
    this.emit('heavyHit', { car: c, kmh, zone, side, lost: lost.length, nose: c.noseOff && !was.nose, rwing: c.rw >= 1 && was.rw < 1 });
    if (c.noseOff && !was.nose) (this.slick = this.slick || []).push({ s: c.s, t: this.time });
    if (c.isPlayer) {
      const parts = [];
      if (lost.length) parts.push(lost.length > 1 ? 'perdiste dos ruedas' : 'perdiste una rueda');
      if (c.noseOff && !was.nose) parts.push('trompa destrozada');
      if (c.rw >= 1 && was.rw < 1) parts.push('alerón trasero arrancado');
      if (c[k] > 0.5) parts.push('pontón ' + (side > 0 ? 'derecho' : 'izquierdo') + ' destruido');
      if (Math.abs(c.susp) > 0.5) parts.push('suspensión rota');
      this.emit('damage', { car: c, wing: c.wing, parts, heavy: true });
    }
  }
  // Banderas de los puestos de comisarios (reglamento FIA, simplificado):
  //  y = amarilla · yy = doble amarilla · g = verde (fin de la zona / primera vuelta / reanudación)
  //  b = azul (auto doblado) · w = blanca (auto lento adelante) · r = roja · oil = rojo-amarilla (pista resbaladiza)
  flagAt(s) {
    if (this.state !== 'run') return null;
    const T = this.T, L = T.L, t = this.time;
    if (this.vsc && this.vsc.red) return 'r';
    if (this.leaderDone) return null;
    if (this.vsc) return 'yy';
    let best = null, rank = 0;
    const set = (f, r) => { if (r > rank) { rank = r; best = f; } };
    const fwd = (a, b) => { let d = b - a; d %= L; if (d < 0) d += L; return d; }; // distancia de a hasta b hacia adelante
    for (const e of this.incidents || []) {
      const dur = e.until ? e.until - e.t : (e.big ? 14 : 9), age = t - e.t;
      if (age > dur + 5) continue;
      const ahead = fwd(s, e.s), behind = fwd(e.s, s);
      if (age < dur && ahead < 420) set(e.big || ahead < 160 ? 'yy' : 'y', e.big ? 6 : 5);
      else if (behind > 15 && behind < 260) set('g', 2);
    }
    for (const e of this.slick || []) if (t - e.t < 25 && fwd(s, e.s) < 320) set('oil', 3);
    if (this.rainFlagT != null && t - this.rainFlagT < 30) set('oil', 3);
    if (this.greenT != null && t - this.greenT < 10) set('g', 4);
    if (this.mode === 'race' && this.order && this.order[0] && this.order[0].lap <= 1) set('g', 1);
    if (this.mode !== 'race' && t - this.goT < 25) set('g', 1);
    if (rank < 3) for (const c of this.cars) {
      if (c.retired || c.finished || c.pit) continue;
      const d = fwd(s, c.s);
      if (d > 320) continue;
      if (c.crippled || (this.mode === 'race' && t - this.goT > 15 && c.speed < Math.min(25, sampleAt(T, c.s).vp * 0.45))) { set('w', 3); continue; }
      if (this.mode === 'race' && d < 180) for (const o of this.cars) {
        if (o === c || o.retired || o.pit) continue;
        const dp = o.progress - c.progress;
        if (dp > L * 0.5 && fwd(o.s, c.s) < 140) { set('b', 2.5); break; }
      }
    }
    return best;
  }
  updateTrackPosSafe(c) {
    // protección contra NaN: el bug del original (el auto desaparece) era por estados inválidos
    const bad = ['x', 'z', 'vx', 'vz', 'h', 'yawRate', 'steer', 'temp', 'wear', 'ers', 'rpm', 'wing', 'damage', 'speed'].some(k => !fin(c[k]));
    if (bad) {
      const g = c.lastGood || { s: fin(c.s) ? c.s : 0, temp: 90, wear: 0, ers: 0.5 };
      c.temp = fin(g.temp) ? g.temp : 90; c.wear = fin(g.wear) ? g.wear : 0; c.ers = fin(g.ers) ? g.ers : 0.5;
      c.steer = 0; c.rpm = 6000; c.speed = 0; c.vf = c.vr = 0;
      if (!fin(c.wing)) c.wing = 0; if (!fin(c.damage)) c.damage = 0;
      c.place(g.s, 0, 0);
      return;
    }
    c.updateTrackPos(false);
    // si quedó fuera de los muros por algún motivo (ej. empujón), reubicar
    if (Math.abs(c.lat) > Math.max(this.T.wl[c.idx], this.T.wr[c.idx], this.T.pitLat) + 8) {
      c.place(c.s, clamp(c.lat, -this.T.hw[c.idx] + 1, this.T.hw[c.idx] - 1), Math.min(c.speed, 20));
    }
    c.lastGood = { s: c.s, temp: c.temp, wear: c.wear, ers: c.ers };
  }
  inPitZone(s) { return s > this.T.pitIn || s < this.T.pitOut; }
  inPitWall(s) { return s > this.T.pitIn + 30 || s < this.T.pitOut - 30; }

  collisions() {
    const cars = this.sc ? this.cars.concat([this.sc]) : this.cars;
    for (let a = 0; a < cars.length; a++) {
      const A = cars[a]; if (A.retired || A.pit) continue;
      for (let b = a + 1; b < cars.length; b++) {
        const B = cars[b]; if (B.retired || B.pit) continue;
        const dx0 = B.x - A.x, dz0 = B.z - A.z;
        if (dx0 * dx0 + dz0 * dz0 > 64) continue;
        if (Math.abs((A.y || 0) - (B.y || 0)) > 2.5) continue; // distinto nivel (puente de Suzuka)
        if (this.state !== 'run' && this.state !== 'formation') continue;
        // cada auto = 3 círculos (adelante, medio, atrás)
        let hit = null, best = 0;
        for (const oa of [-1.6, 0, 1.6]) for (const ob of [-1.6, 0, 1.6]) {
          const ax = A.x + Math.sin(A.h) * oa, az = A.z + Math.cos(A.h) * oa;
          const bx = B.x + Math.sin(B.h) * ob, bz = B.z + Math.cos(B.h) * ob;
          const dx = bx - ax, dz = bz - az, d2 = dx * dx + dz * dz, R = 2.0;
          if (d2 < R * R) { const d = Math.sqrt(d2) || 0.01, pen = R - d; if (pen > best) { best = pen; hit = { nx: dx / d, nz: dz / d, pen, oa, ob, px: (ax + bx) / 2, pz: (az + bz) / 2 }; } }
        }
        if (!hit) continue;
        const { nx, nz, pen } = hit;
        // separar (limitado para evitar saltos/NaN)
        const sep = Math.min(pen, 0.6) * 0.5 + 0.01;
        A.x -= nx * sep; A.z -= nz * sep; B.x += nx * sep; B.z += nz * sep;
        const rvx = B.vx - A.vx, rvz = B.vz - A.vz, vn = rvx * nx + rvz * nz;
        if (vn < 0) {
          const e = this.soft ? 0.12 : 0.25, j = -(1 + e) * vn / 2; // masas iguales
          A.vx -= nx * j; A.vz -= nz * j; B.vx += nx * j; B.vz += nz * j;
          // torsión según punto de contacto
          const tq = (o, car, sgn) => { const fxx = Math.sin(car.h), fzz = Math.cos(car.h); const cross = (fxx * nz - fzz * nx) * o * sgn; car.yawRate = clamp(car.yawRate + cross * j * (this.soft ? 0.012 : 0.06), this.soft ? -0.8 : -3, this.soft ? 0.8 : 3); };
          tq(hit.oa, A, -1); tq(hit.ob, B, 1);
          const sev = -vn;
          // choque muy fuerte (velocidad de impacto > 150 km/h): quedan fuera los dos
          const fault = hit.oa > 0.5 && hit.ob < -0.5 ? A : hit.ob > 0.5 && hit.oa < -0.5 ? B : null; // trompa contra cola = culpable
          const zoneOf2 = (o) => o > 0.5 ? 'front' : o < -0.5 ? 'rear' : 'side';
          const sideOf2 = (car, ox, oz) => { const rx = -Math.cos(car.h), rz = Math.sin(car.h); return (ox - car.x) * rx + (oz - car.z) * rz > 0 ? 1 : -1; };
          if (sev * 3.6 > ((A.isPlayer || B.isPlayer) ? 45 : 75) && this.dmgReal() && this.state === 'run') { this.heavyHit(A, sev * 3.6, zoneOf2(hit.oa), sideOf2(A, B.x, B.z)); this.heavyHit(B, sev * 3.6, zoneOf2(hit.ob), sideOf2(B, A.x, A.z)); }
          if (sev * 3.6 > 150 && this.canWreck()) {
            this.emit('impact', { car: A, other: B, v: sev, x: hit.px, z: hit.pz });
            this.cripple(A, sev * 3.6, fault, B); this.cripple(B, sev * 3.6, fault, A);
            continue;
          }
          // los comisarios solo miran toques de verdad; en la primera vuelta son más permisivos (como en la F1)
          const minSev = (this.time - this.goT < 25 ? 9 : 5.5) + (fault && !fault.isPlayer ? 5 : 0);
          if (fault && sev > minSev && this.mode === 'race' && this.state === 'run') {
            const victim = fault === A ? B : A;
            if (!this.pendingFor(fault, 'collision')) this.investigate(fault, 'collision', { victim, sev });
          }
          if (sev > 2.5) {
            const zoneOf = (o) => o > 0.5 ? 'front' : o < -0.5 ? 'rear' : 'side';
            const sideOf = (car, ox, oz) => { const rx = -Math.cos(car.h), rz = Math.sin(car.h); return (ox - car.x) * rx + (oz - car.z) * rz > 0 ? 1 : -1; };
            this.applyDamage(A, sev * (hit.oa > 0.5 ? 0.011 : 0.006), zoneOf(hit.oa), sideOf(A, B.x, B.z));
            this.applyDamage(B, sev * (hit.ob > 0.5 ? 0.011 : 0.006), zoneOf(hit.ob), sideOf(B, A.x, A.z));
            this.emit('impact', { car: A, other: B, v: sev, x: hit.px, z: hit.pz });
            if (sev > 5) (this.incidents = this.incidents || []).push({ s: A.s, t: this.time, big: sev > 11 });
          }
          A.contactT = B.contactT = 0.5;
        }
      }
    }
  }

  bookkeeping(c, dt) {
    if (this.state === 'formation') { c.prevS = c.s; return; }
    const T = this.T, prev = c.prevS == null ? c.s : c.prevS;
    if (c.fuelOut && !c.retired && !c.finished && c.speed < 3 && this.state === 'run' && !c.remote) this.retire(c, 'Sin combustible');
    // falla mecánica programada (rara)
    if (c.failPlan && !c.failure && this.state === 'run' && this.time > c.failPlan.t && !c.finished && !c.remote) {
      c.failure = c.failPlan.type; if (c.failure === 'gearbox') c.maxGear = 6;
      this.emit('failure', { car: c, type: c.failure });
    }
    // IA: modo de motor según combustible y pelea
    if (!c.isPlayer && !c.remote && c.engOverride == null && c.fuel != null && this.mode === 'race') {
      const left = Math.max(0, this.laps - c.lap + 1 - c.s / T.L) * T.L * 0.00034;
      c.engMode = c.fuel < left * 1.03 ? 0 : (c.fuel > left * 1.09 && ((c.interval != null && c.interval < 0.8) || this.laps - c.lap < 2)) ? 2 : 1;
    }
    // compañero que deja pasar (orden de equipo)
    if (c.letBy) { const p = c.letBy; if (p.retired || p.progress > c.progress + 8 || this.time > c.letByUntil) { if (p.progress > c.progress) this.emit('teamOrderDone', { car: c, by: p }); c.letBy = null; } }
    // bandera azul ignorada: si el que te dobla sigue atrás 9 s después
    if (c.isPlayer && c.blueCar && this.time - c.blueT > 9) {
      const o = c.blueCar; let d = (c.s - o.s) % T.L; if (d < 0) d += T.L;
      if (!o.retired && !o.pit && o.progress < c.progress + T.L && d < 150 && !c.pit) { c.blueIgnored++; this.emit('blueIgnored', { car: c, n: c.blueIgnored }); if (c.blueIgnored === 3) this.addPenalty(c, 5, 'ignorar banderas azules'); }
      c.blueCar = null;
    }
    // cruce de línea (los autos remotos traen la vuelta y el progreso por la red)
    if (!c.remote) {
      if (prev > T.L * 0.75 && c.s < T.L * 0.25) this.crossLine(c);
      else if (prev < T.L * 0.25 && c.s > T.L * 0.75) { c.lap--; }
      c.prevS = c.s;
      c.progress = (c.lap - 1) * T.L + c.s;
      if (c.lap === 0) c.progress = c.s - T.L;
    }
    // sectores
    const sec = c.s < T.L / 3 ? 0 : c.s < 2 * T.L / 3 ? 1 : 2;
    if (sec !== c.sector && c.lap > 0 && this.state === 'run') {
      if (sec === (c.sector + 1) % 3 && sec !== 0) {
        const t = this.time - c.secStart; c.sectors[c.sector] = t;
        const pb = t < c.bestSec[c.sector]; if (pb) c.bestSec[c.sector] = t;
        if (c.isPlayer) this.emit('sector', { n: c.sector, t, pb, overall: this.isOverallSector(c.sector, t) });
        c.secStart = this.time;
      }
      c.sector = sec;
    }
    // checkpoints para gaps
    const cp = Math.floor(c.s / T.L * this.cpN);
    if (cp !== c.cp && this.state === 'run' && this.mode === 'race') {
      c.cp = cp; const key = c.lap * this.cpN + cp;
      if (!this.cpTimes.has(key)) this.cpTimes.set(key, this.time);
      c.gap = this.time - this.cpTimes.get(key); c.gapKey = key;
      const h = c.cpHist || (c.cpHist = new Map()); h.set(key, this.time); if (h.size > this.cpN * 2) h.delete(h.keys().next().value);
    }
    if (c.remote) return;
    // DRS
    c.drsAvail = false;
    if (this.vsc) { c.drsOpen = false; }
    if (this.state === 'run' && !this.vsc && c.lap >= (this.mode === 'race' ? 2 : 0) && this.wetness < 0.3 && !c.pit) {
      for (const z of T.drs) {
        const inZone = z.a < z.b ? (c.s > z.a && c.s < z.b) : (c.s > z.a || c.s < z.b);
        if (inZone && (c.drsEligible || this.mode !== 'race') && c.failure !== 'hyd') c.drsAvail = true;
        // punto de detección
        if (Math.abs(c.s - z.det) < 3) c.drsEligible = this.mode !== 'race' || (c.interval > 0 && c.interval < 1.0);
      }
    }
    if (!c.drsAvail || c.brake > 0.1) c.drsOpen = false;
    // boxes
    if (c.boxReq && !c.pit && !c.finished && this.mode === 'race' && sdist(T, c.s, T.pitIn) < 6 && c.lap >= 1) this.enterPit(c);
    // límites de pista
    // límites de pista solo donde hay escapatoria (en un callejero tocar el muro no es salirse)
    const runoff = (c.lat > 0 ? T.wr[c.idx] : T.wl[c.idx]) > T.hw[c.idx] + 4.5;
    if (!c.pit && runoff && Math.abs(c.lat) > T.hw[c.idx] + 2.4 && this.state === 'run' && c.lap >= 1) {
      if (!c.excursion && c.speed > 20 && (this.mode !== 'race' || Math.abs(T.ks[c.idx]) > 1 / 400)) {
        c.excursion = true;
        if (this.mode !== 'race') { if (c.validLap !== false && !this.pendingFor(c, 'limits')) this.investigate(c, 'limits', { lap: c.lap }); }
        else if (c.isPlayer || (Math.abs(c.lat) > T.hw[c.idx] + 3.5 && this.rng() < 0.3)) this.investigate(c, 'limits', { pos0: c.pos, corner: this.cornerName(c.s) });
      }
    } else if (Math.abs(c.lat) < T.hw[c.idx]) c.excursion = false;
    // devolver la posición ganada fuera de pista
    if (c.giveBack) {
      if (c.pos >= c.giveBack.pos || c.retired) { this.verdict(c, 'giveback', 'ok', 'Posición devuelta · sin sanción'); c.giveBack = null; }
      else if (this.time > c.giveBack.until) { c.giveBack = null; this.addPenalty(c, 5, 'ganar ventaja fuera de pista (no devolvió la posición)'); }
    }
    // bandera azul: el líder (o alguien una vuelta adelante) está por pasarte
    if (c.isPlayer && this.mode === 'race' && this.state === 'run' && !c.finished && this.time - (c.blueT || -99) > 12) {
      for (const o of this.cars) { if (o === c || o.retired || o.pit) continue; const dp = o.progress - c.progress; if (dp > T.L * 0.5 && ((dp % T.L) > T.L - 120 || (dp % T.L) < 1)) { c.blueT = this.time; c.blueCar = o; this.emit('blue', { car: o }); break; } }
    }
    if (c.dtPen && !c.dtPen.served && !c.pit && !c.finished && !c.retired && this.mode === 'race') {
      if (this.leaderDone) { c.dtPen.served = true; this.addPenalty(c, 20, 'stop & go sin cumplir al final', true); }
      else if (c.lap > c.dtPen.by) { c.dtPen.served = true; this.dsq(c, 'no cumplió el stop & go'); }
    }
    // bandera negra y naranja (auto peligroso): tiene que entrar a boxes
    if (c.isPlayer && this.mode === 'race' && this.state === 'run' && !c.pit && !c.finished && !c.retired && this.dmgReal()) {
      const bad = c.wing >= 0.7 || c.punct >= 0 || c.rw >= 0.7 || c.eng >= 0.55 || c.noseOff || (c.wheelOff && c.wheelOff.some(Boolean));
      if (bad && !c.meatball) { c.meatball = { lap: c.lap + 2 }; this.emit('meatball', { car: c }); }
      if (c.meatball && c.lap > c.meatball.lap) { c.meatball = null; this.dsq(c, 'ignoró la bandera negra y naranja'); }
    }
    if (!c.retired && !c.finished && this.state === 'run' && c.wheelOff && c.wheelOff.some(Boolean) && !c.pit) {
      // IA: abandona; jugador: si queda detenido 6 s sin poder seguir, abandona (o puede arrastrarse hasta boxes)
      c.wStuckT = c.speed < 2 ? (c.wStuckT || 0) + dt : 0;
      // en la F1 perder una rueda es abandono obligatorio: el auto se detiene y queda afuera
      if ((this.time - (c.hitT || 0) > 2.5 && c.speed < 10) || c.wStuckT > 3 || this.time - (c.hitT || 0) > 8) this.retire(c, 'Perdió una rueda');
    }
    // fallas mecánicas (solo IA, nunca hacen desaparecer el auto: se estaciona fuera de pista)
    if (!c.isPlayer && this.mode === 'race' && this.state === 'run' && !c.finished && c.failAt != null && c.lap >= 1 && c.progress > c.failAt) this.retire(c, c.failWhy);
    // contacto / chispas
    c.contactT = Math.max(0, c.contactT - dt);
    c.sparks = Math.max(0, c.sparks - dt);
    c.kerbT = c.surface === 'kerb' ? 0.15 : Math.max(0, c.kerbT - dt);
    // si queda atascado mucho tiempo, el jugador puede reiniciar con R (lo maneja la UI)
  }
  isOverallSector(n, t) { return this.cars.every(o => o.bestSec[n] >= t - 1e-6); }
  crossLine(c) {
    const now = this.time;
    // re-cruce tras haber retrocedido sobre la línea: no cuenta como vuelta nueva
    if (c.lapHigh != null && c.lap < c.lapHigh) { c.lap++; return; }
    if (c.lap >= 1 && this.state === 'run') {
      const lt = now - c.lapStart; c.lastLap = lt; c.lapTimes.push(lt);
      c.sectors[2] = now - c.secStart; if (c.sectors[2] < c.bestSec[2]) c.bestSec[2] = c.sectors[2];
      const pend = this.inv.some(v => v.car === c && v.type === 'limits' && !v.done && v.info.lap === c.lap);
      // en clasificación y contrarreloj una vuelta borrada (o en revisión) no cuenta como mejor vuelta
      const pb = lt < c.bestLap && (this.mode === 'race' || (c.validLap !== false && !pend)); if (pb) c.bestLap = lt;
      if (lt < this.fastest.t && (c.validLap !== false) && !pend) { this.fastest = { t: lt, car: c }; this.emit('fastest', { car: c, t: lt }); }
      if (c.isPlayer) this.emit('lap', { t: lt, pb, lap: c.lap, valid: c.validLap !== false, pending: pend });
    }
    c.lapStart = now; c.secStart = now; c.validLap = true;
    c.lap++; c.lapHigh = c.lap; this.rubber = (this.rubber || 0) + 1;
    if (this.mode === 'race') {
      if (c.lap > this.laps && !c.finished) {
        if (!this.leaderDone) { this.leaderDone = true; this.emit('chequered', { car: c }); }
        this.finish(c);
      } else if (this.leaderDone && !c.finished) this.finish(c);
      else if (c.isPlayer && c.lap === this.laps) this.emit('lastLap');
    }
  }
  retire(c, why) {
    if (this.mode === 'race' && this.state === 'run' && !this.leaderDone && this.netRole !== 'client') {
      (this.retT = this.retT || []).push(this.time);
      const recent = this.retT.filter(t => this.time - t < 8).length, brutal = (this.bigCrashes || []).some(b => this.time - b.t < 8 && b.kmh > 210);
      if ((recent >= 2 || brutal) && !c.dsq) this.startRed(); else this.startVSC();
    }
    (this.incidents = this.incidents || []).push({ s: c.s, t: this.time, big: true, until: this.time + 26 });
    c.retired = true; c.retireReason = why || 'Mecánica';
    const side = c.lat >= 0 ? 1 : -1;
    const wall = side > 0 ? this.T.wr[c.idx] : this.T.wl[c.idx];
    c.place(c.s, side * Math.max(this.T.hw[c.idx] + 2.5, wall - 2.2), 0); c.throttle = 0; c.brake = 1;
    this.emit('retire', { car: c, why: c.retireReason });
  }
  startRed() {
    if (this.netRole === 'client' && !this.netApplying) return;
    if (this.opts.vsc === false) return;
    if (this.vsc && this.vsc.red) return;
    const was = !!this.vsc;
    this.vsc = { until: this.time + 38, start: this.time, red: true }; this.sc = null; this.ghostSC = null;
    if (was) this.emit('vsc', { on: false, silent: true });
    this.emit('red', { on: true });
  }
  // Safety Car físico: sale delante del líder, la fila se arma detrás, no se puede adelantar
  deploySC() {
    const lead = (this.order || this.cars).find(c => !c.retired && !c.finished && !c.pit) || this.cars[0];
    const sc = new Car(this, SC_DRIVER, SC_TEAM, 99); sc.isSC = true; sc.tyre = 'M'; sc.temp = COMPOUNDS.M.opt; sc.skillF = 1; sc.aggr = 0.2; sc.cons = 1;
    const s0 = lead.s + 260; sc.place(s0, 0, Math.min(Math.max(lead.speed, 20), 45));
    sc.progress = lead.progress + 260; sc.lap = lead.lap; sc.leaving = false;
    this.sc = sc; this.scRel = new Map();
  }
  scControl(c, dt) {
    const T = this.T, v = Math.max(c.speed, 0);
    // ritmo del SC: lento en curvas, ~200 km/h en recta; más lento si la fila todavía no lo alcanzó
    const lead = (this.order || this.cars).find(o => !o.retired && !o.finished && !o.pit);
    const gap = lead ? c.progress - lead.progress : 0;
    const k = c.leaving ? 0.7 : gap > 90 ? 0.5 : 0.62;
    let vt = 1e9; const look = 4 + v * v / 60;
    for (let dd = 0; dd <= look; dd += 5) { const p = sampleAt(T, c.s + dd); vt = Math.min(vt, Math.sqrt((p.vp * k) ** 2 + 2 * 6.5 * Math.max(0, dd - v * 0.15))); }
    vt = Math.min(vt, c.leaving ? 62 : 55);
    // tráfico delante (autos doblados): no los choca
    for (const o of this.cars) { if (o.retired || o.pit) continue; let ds = o.s - c.s; if (ds < -T.L / 2) ds += T.L; if (ds > 0 && ds < 35 && Math.abs(o.lat - c.lat) < 2.6) vt = Math.min(vt, o.speed + (ds - 12) * 0.3); }
    const e = vt - v; c.throttle = clamp(e * 0.35 + 0.15, 0, 1); c.brake = e < -0.8 ? clamp(-e * 0.18, 0, 1) : 0; if (c.brake > 0) c.throttle = 0;
    // al final, se abre hacia la entrada de boxes
    let off = 0; if (c.leaving) { let dp = (T.pitIn - c.s) % T.L; if (dp < 0) dp += T.L; if (dp < 160) off = (T.hw[c.idx] - 1.6) * (1 - dp / 160); }
    c.aiOff = lerp(c.aiOff || 0, off, Math.min(1, dt * 1.5));
    const ld = 7 + v * 0.38, p = sampleAt(T, c.s + ld), lat = c.leaving ? c.aiOff : p.rl * 0.6;
    const tx = p.x + p.nx * lat, tz = p.z + p.nz * lat, dx = tx - c.x, dz = tz - c.z;
    const fx = Math.sin(c.h), fz = Math.cos(c.h), along = dx * fx + dz * fz, side = dx * -fz + dz * fx;
    const delta = Math.atan(2 * PHYS.wheelbase * Math.sin(Math.atan2(side, Math.max(0.1, along))) / Math.max(4, Math.hypot(dx, dz)));
    c.steerIn = clamp(delta / maxSteer(v), -1, 1); c.reverse = false; c.ot = false; c.drsOpen = false;
  }
  scStep(dt) {
    const c = this.sc, T = this.T;
    const s0 = c.s;
    this.scControl(c, dt); this.physics(c, dt);
    c.updateTrackPos(false); let ds = c.s - s0; if (ds < -T.L / 2) ds += T.L; if (ds > T.L / 2) ds -= T.L; c.progress += ds;
    c.wheelRot = (c.wheelRot || 0) + c.speed * dt / 0.34;
    if (c.leaving) { const dp = ((c.s - T.pitIn) % T.L + T.L) % T.L; if (dp < 30) { this.sc = null; this.vsc = null; this.greenT = this.time; this.emit('vsc', { on: false, sc: true }); return; } }
    // adelantamientos prohibidos (jugador): al SC +10 s, a otro auto +5 s
    const p = this.player;
    if (!p || p.retired || p.finished || p.pit || this.time - this.vsc.start < 2) return;
    if (p.progress > c.progress + 6) { p.scPassT = (p.scPassT || 0) + dt; if (p.scPassT > 1 && !p.scPassInv) { p.scPassInv = true; this.investigate(p, 'scPass'); } }
    else { p.scPassT = 0; if (p.progress < c.progress - 10) p.scPassInv = false; }
    for (const o of this.cars) {
      if (o === p || o.retired || o.finished) continue;
      const now = o.progress > p.progress, was = this.scRel.get(o);
      if (was === true && !now && !o.pit && o.speed > 8 && !o.crippled && !(o.wheelOff && o.wheelOff.some(Boolean)) && !this.pendingFor(p, 'scOvertake')) this.investigate(p, 'scOvertake', { victim: o });
      this.scRel.set(o, now);
    }
  }
  // VSC: auto "fantasma" que marca el ritmo del delta; solo lo ve el jugador y no se puede tocar
  ghostStep(dt) {
    const g = this.ghostSC, T = this.T, p = this.player; if (!g || !p) return;
    const v = sampleAt(T, g.s + 20).vp * 0.62; g.speed = v; g.progress += v * dt; g.s = ((g.progress % T.L) + T.L) % T.L;
    if (p.pit) { g.progress = p.progress + 80; g.s = ((g.progress % T.L) + T.L) % T.L; }
    if (g.progress - p.progress > 260) { g.progress = p.progress + 140; g.s = ((g.progress % T.L) + T.L) % T.L; } // no se escapa de la vista
  }
  startVSC() {
    if (this.netRole === 'client' && !this.netApplying) return;
    if (this.opts.vsc === false) return;
    if (this.vsc && this.vsc.red) { this.vsc.until = Math.max(this.vsc.until, this.time + 15); return; }
    const scMode = this.opts.scMode === 'sc' && this.mode === 'race';
    if (this.vsc && this.vsc.sc) { this.vsc.until = Math.max(this.vsc.until, this.time + 25); if (this.sc && this.sc.leaving) { this.sc.leaving = false; } return; }
    if (scMode && !this.leaderDone) {
      this.vsc = { until: this.time + 40 + this.rng() * 15, start: this.time, sc: true };
      this.deploySC(); this.emit('vsc', { on: true, sc: true }); return;
    }
    const was = !!this.vsc; this.vsc = { until: this.time + 22 + this.rng() * 10, start: was ? this.vsc.start : this.time };
    if (!was) {
      const p = this.player;
      if (p && this.opts.scMode !== 'sc' && !p.retired && !p.finished) { this.ghostSC = { progress: p.progress + 70, s: 0, speed: 0 }; this.ghostSC.s = ((this.ghostSC.progress % this.T.L) + this.T.L) % this.T.L; }
      this.emit('vsc', { on: true });
    }
  }
  finish(c) {
    if (this.laps >= 5 && this.pens !== 'limits' && this.wearMode !== 'off' && !this.hadRain && c.usedCompounds.size < 2 && !c.retired && !c.remote) {
      c.penalty += 30; this.verdict(c, 'pen', 'pen', '+30 s · no usó dos compuestos de neumáticos', { secs: 30 });
    }
    c.finished = true; c.finishTime = this.time - this.goT + c.penalty; c.finishRank = this.finishOrder.length; c.lapsDone = c.lap - 1;
    this.finishOrder.push(c);
    if (c.isPlayer) this.emit('finish', { car: c });
  }

  enterPit(c) {
    const T = this.T;
    const teamIdx = Math.max(0, this.teamOrder.indexOf(c.team.id));
    // posición del box: entre pitIn+60 y pitOut-60 (en s "desenrollada")
    const boxD = pitBoxD(T, teamIdx);
    c.pit = { phase: 'in', d: 0, boxD, total: (T.L - T.pitIn) + T.pitOut, lat0: c.lat, v: c.speed, stopT: 0, comp: c.boxReq, dt: !!(c.dtPen && !c.dtPen.served) };
    c.drsOpen = false;
    if (c.isPlayer) this.emit('pitIn', { car: c });
  }
  pitStep(c, dt) {
    const T = this.T, P = c.pit;
    const limit = PIT_LIMIT;
    if (P.phase === 'in' || P.phase === 'out') {
      // frenada real hasta la marca del box (v = raíz de 2·a·d) y aceleración fuerte al salir
      const target = P.phase === 'in' ? Math.min(limit, Math.sqrt(2 * 18 * Math.max(0, P.boxD - P.d)) + 0.6) : (P.d > P.total - 30 ? 58 : limit);
      P.v += clamp(target - P.v, -dt * (P.phase === 'in' ? 34 : 30), dt * (P.phase === 'out' && P.d > P.total - 30 ? 28 : 19));
      P.d += P.v * dt;
      // línea de control de velocidad al comienzo del pit lane
      if (!P.lineChk && P.d >= PIT_ENTRY + 20) { P.lineChk = true; if (P.v > limit + 1.5 && c.isPlayer && this.state === 'run') this.pitSpeeding(c, Math.round(P.v * 3.6)); }
      if (P.phase === 'in' && P.dt && P.d >= P.boxD - 0.3) { P.phase = 'stop'; P.v = 0; P.stopT = 10; P.stop0 = 10; this.emit('pitStop', { car: c, t: 10, sg: true }); }
      else if (P.phase === 'in' && P.d >= P.boxD - 0.3) { P.phase = 'stop'; P.v = 0; P.stopT = this.pitDuration(c); P.stop0 = P.stopT; this.emit('pitStop', { car: c, t: P.stopT }); }
      if (P.phase === 'out' && P.d >= P.total + 40) {
        // reincorporación
        c.pit = null; c.boxReq = null;
        if (P.dt && c.dtPen) { c.dtPen.served = true; this.verdict(c, 'dt', 'ok', 'Stop & go cumplido'); }
        const so = (T.pitIn + P.d) % T.L, p = sampleAt(T, so);
        c.place(so, T.hw[p.i] - 1.8, P.v);
        c.aiOff = c.aiOffT = (T.hw[p.i] - 1.8) - T.rl[p.i];
        if (c.isPlayer) this.emit('pitOut', { car: c });
        return;
      }
    } else if (P.phase === 'stop') {
      P.stopT -= dt;
      // pit stop interactivo: el jugador sale cuando se prende la luz verde (si acelera antes, suelta insegura)
      const game = c.isPlayer && this.opts.pitGame && !P.dt && this.state === 'run' && !c.autopilot;
      const thrIn = (c.input && c.input.thr) || 0;
      if (game) {
        if (thrIn < 0.2) P.armed = true;
        if (P.armed && thrIn > 0.5 && P.stopT > 0.35 && !P.unsafe) { P.unsafe = true; P.stopT = 0; this.addPenalty(c, 5, 'suelta insegura del box'); this.emit('pitRelease', { car: c, unsafe: true }); }
      }
      if (P.stopT <= 0 && P.dt) P.phase = 'out'; // stop & go: nadie toca el auto
      else if (P.stopT <= 0 && P.serviced) {
        const wait = -P.stopT;
        if ((P.armed && thrIn > 0.5) || wait > 3) { P.phase = 'out'; this.emit('pitRelease', { car: c, react: wait, auto: wait > 3 }); }
      }
      else if (P.stopT <= 0) {
        P.serviced = true;
        c.tyre = P.comp; c.wear = 0; c.temp = COMPOUNDS[c.tyre].opt - 5; c.usedCompounds.add(c.tyre); c.blister = 0; c.flat = 0; c.blisterWarn = false; c.flatWarn = false; c.tw = c.tw.map(() => c.temp);
        c.wing = 0; c.rw = 0; c.susp = 0; c.punct = -1; c.wheelOff = [0, 0, 0, 0]; c.noseOff = false; c.podL = 0; c.podR = 0; c.fireUntil = 0; c.eng = Math.max(0, c.eng - 0.5); c.meatball = null; c.damage = Math.max(0, c.damage - 0.5); c.pits++; c.ers = Math.min(1, c.ers + 0.15);
        if (!game || P.unsafe) P.phase = 'out';
      }
    }
    // posicionar el auto sobre el pit lane
    let s = T.pitIn + P.d; s = s % T.L;
    const enter = smooth01(0, 24, P.d), exitK = smooth01(P.total - 30, P.total + 40, P.d);
    const pe = sampleAt(T, s), edge = T.hw[pe.i] - 1.8;
    const lat = P.phase === 'out' && exitK > 0 ? lerp(T.pitLat, edge, exitK) : lerp(P.lat0, T.pitLat, enter);
    const p = sampleAt(T, s);
    c.x = p.x + p.nx * lat; c.z = p.z + p.nz * lat;
    const ha = Math.atan2(p.tx, p.tz);
    c.h = ha; c.vx = p.tx * P.v; c.vz = p.tz * P.v; c.speed = P.v; c.vf = P.v; c.yawRate = 0;
    c.rpm = 5000 + P.v * 150; c.gear = P.v > 15 ? 2 : 1; c.throttle = P.phase === 'stop' ? 0 : 0.3; c.brake = 0;
    c.updateTrackPos(false); c.lat = lat; c.s = s;
    c.wheelRot += P.v * dt / 0.36;
  }
  pitDuration(c) {
    const crew = c.team.pitCrew != null ? c.team.pitCrew : 0.5;
    // parada normal 2-3 s; cambio de alerón +1,5 s; alguna parada lenta. Nunca más de 3,8 s detenido (la parada completa queda en <10 s)
    const t = 1.5 + (1 - crew) * 0.7 + this.rng() * 0.4 + (c.wing > 0.05 || c.rw > 0.05 || c.punct >= 0 || Math.abs(c.susp) > 0.1 ? 1.5 : 0) + (this.rng() < 0.05 ? 0.8 + this.rng() * 0.8 : 0);
    // reparaciones grandes: rueda nueva completa +5 s, trompa nueva +2 s
    return Math.min(t, 3.8) + (c.wheelOff && c.wheelOff.some(Boolean) ? 5 : 0) + (c.noseOff ? 2 : 0);
  }
  resetPlayer(c) {
    // reubicar en el centro de la pista (penalización de tiempo implícita)
    const s = c.s;
    c.place(s, 0, 0); c.reverse = false;
    // en clasificación y contrarreloj, volver a la pista con la R anula la vuelta (antes servía para cortar camino)
    if (this.mode !== 'race' && c.lap >= 1) c.validLap = false;
    this.emit('reset', { car: c });
  }
}
// la "media" del piloto pesa: un 97 va ~6% más rápido que un 80 en el mismo auto
function driverSkillF(diff, skill) { return clamp(diff - 0.035 + (skill - 80) / 20 * 0.07, 0.8, 1.0); }
function maxSteer(v) { return 0.40 / (1 + v * 0.05); }

/* ---------- CLIMA: línea de tiempo de nubes y lluvia ---------- */
class Weather {
  constructor(mode, baseCloud, dur, rng) {
    this.mode = mode; this.k = []; this.warned = {}; this.peak = 0;
    const c0 = baseCloud;
    const K = (t, cloud, rain) => this.k.push([t, cloud, rain]);
    if (mode === 'dry') K(0, c0, 0);
    else if (mode === 'cloudy') K(0, 0.72, 0);
    else if (mode === 'light') { K(0, 0.9, 0.4); this.peak = 0.4; }
    else if (mode === 'heavy') { K(0, 1, 0.85); this.peak = 0.85; }
    else {
      // variable: se elige un "frente" con sentido físico
      const r = rng(), D = dur;
      if (r < 0.5) {            // empieza seco, se nubla y llueve a mitad de carrera
        const t1 = D * (0.15 + rng() * 0.3), I = 0.35 + rng() * 0.5, len = D * (0.25 + rng() * 0.3);
        K(0, c0, 0); K(t1, c0 + 0.1, 0); K(t1 + 110, 0.9, 0); K(t1 + 150, 0.95, I * 0.4); K(t1 + 200, 1, I);
        K(t1 + 200 + len, 0.95, I); K(t1 + 250 + len, 0.85, 0); K(t1 + 400 + len, 0.55, 0); this.peak = I;
      } else if (r < 0.75) {    // carrera en mojado que se va secando
        const t1 = D * (0.12 + rng() * 0.25), I = 0.45 + rng() * 0.35;
        K(0, 1, I); K(t1, 0.95, I * 0.6); K(t1 + 60, 0.85, 0); K(t1 + 220, 0.5, 0); this.peak = I;
      } else {                  // amenaza de lluvia: se nubla, chaparrón corto y se despeja
        const t1 = D * (0.2 + rng() * 0.4), I = 0.25 + rng() * 0.2;
        K(0, c0, 0); K(t1, 0.75, 0); K(t1 + 90, 0.88, 0); K(t1 + 120, 0.9, I); K(t1 + 200, 0.88, I); K(t1 + 240, 0.8, 0); K(t1 + 380, 0.45, 0); this.peak = I;
      }
    }
    this.cloud = this.k[0][1]; this.rain = this.k[0][2]; this.warned = {};
  }
  at(t) {
    const k = this.k; if (t <= k[0][0] || k.length === 1) return [k[0][1], k[0][2]];
    for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const a = k[i - 1], b = k[i], u = (t - a[0]) / (b[0] - a[0]), e = u * u * (3 - 2 * u); return [lerp(a[1], b[1], e), lerp(a[2], b[2], e)]; }
    const l = k[k.length - 1]; return [l[1], l[2]];
  }
  update(t) {
    const [c, r] = this.at(t);
    this.cloud = clamp(c, 0, 1);
    this.rain = Math.min(r, smooth01(0.72, 0.88, this.cloud)) * (r > 0 ? 1 : 0); // sin nubes cargadas no llueve
  }
  // pronóstico del radar: próxima lluvia (o cuándo para)
  nextRain(t) {
    if (this.rain >= 0.08) return null;
    for (let dt = 5; dt <= 420; dt += 5) { const [c, r] = this.at(t + dt); if (Math.min(r, smooth01(0.72, 0.88, c)) >= 0.08) return { in: dt, t: Math.round((t + dt) / 10), prob: dt < 90 ? 95 : dt < 180 ? 80 : dt < 300 ? 60 : 40, peak: this.peak }; }
    return null;
  }
  nextStop(t) {
    if (this.rain < 0.08) return null;
    for (let dt = 5; dt <= 420; dt += 5) { const [c, r] = this.at(t + dt); if (Math.min(r, smooth01(0.72, 0.88, c)) < 0.08) return { in: dt }; }
    return null;
  }
}

// ---- pit lane compartido por simulación y gráficos ----
const PIT_LIMIT = 37; // m/s (~130 km/h)
const PIT_ENTRY = 24, PIT_BOX = 10.5, PIT_EXIT = 24;
function pitBoxD(T, k) { return PIT_ENTRY + PIT_BOX * (k + 0.5); }

// ---- v26: tramos de pista mojada, charcos y umbral de ampollas ----
const WSEG = 24;
const BLISTER_T = 16; // grados por encima de la temperatura ideal
function makePuddles(T) {
  if (T._puddles) return T._puddles;
  let h = 7; for (const ch of T.def.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const r = mulberry32(h >>> 0), out = [], L = T.L;
  const ok = s => s > 220 && s < L - 260 && !(s > T.pitIn - 80 || s < T.pitOut + 120) && out.every(q => Math.abs(q - s) > 160);
  // primero los puntos bajos del trazado (ahí se junta el agua)
  const lows = [];
  for (let i = 0; i < T.N; i += 10) { let low = true; for (let dd = -40; dd <= 40; dd += 4) { const j = (i + dd + T.N) % T.N; if (T.y[j] < T.y[i] - 0.03) { low = false; break; } } if (low) lows.push(i * DS); }
  for (const s of shuffleR(lows, r)) { if (out.length >= 4) break; if (ok(s)) out.push(s); }
  for (let k = 0; k < 60 && out.length < 8; k++) { const s = r() * L; if (ok(s)) out.push(s); }
  T._puddles = out.map(s => { const i = Math.floor(s / DS) % T.N, hw = T.hw[i]; return { s, lat: (r() * 2 - 1) * Math.max(0, hw - 2.4), len: 7 + r() * 8, w: 1.6 + r() * 1.2 }; });
  return T._puddles;
}
function shuffleR(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
