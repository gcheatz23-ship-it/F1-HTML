/* ======================================================================
   ONLINE: salas con código, sin servidor pago
   - El que crea la sala es el "host": su navegador simula la IA, el clima,
     el semáforo y el Safety Car, y le manda a todos dónde está cada auto.
   - Cada jugador simula SU auto en su dispositivo (así no hay demora al
     manejar) y le manda su posición al host varias veces por segundo.
   - Para encontrarse se usa PeerJS (WebRTC): con el servicio público y gratis
     de PeerJS, o con el servidor local de la carpeta server/ (todo en tu red).
   ====================================================================== */
const NET_VER = 1, NET_PREFIX = 'f1gp3d-v1-', NET_MAX = 8, NET_HZ_HOST = 12, NET_HZ_CLIENT = 20;
const NET = { role: null, peer: null, conns: new Map(), host: null, code: null, players: [], cfg: null, local: null, status: '', busy: false, race: null, ready: new Set(), sendT: 0, wxT: 0, ldT: null, results: null, inRace: false, myId: 'host' };
const NET_TYRES = 'SMHIW', NET_PIT = [null, 'in', 'stop', 'out'];
function netDefaultCfg() { return { track: QS.track || 'mon', laps: 5, weather: 'dry', tod: 'auto', diff: 'normal', ai: true, grid: 'sim', damage: 'real', wear: 'fast', rules: 'sim' }; }
function netShort(name) { const w = String(name || 'Jugador').trim().split(/\s+/), ok = w.filter(x => x.length >= 3 && !/^\d+$/.test(x)), num = /^\d+$/.test(w[w.length - 1]) ? w[w.length - 1] : ''; return ((ok[ok.length - 1] || w[0] || 'Jugador').slice(0, 10) + num).slice(0, 12); }
function netClean(name) { return String(name || '').replace(/[<>&"]/g, '').trim().slice(0, 24) || 'Jugador'; }

// ¿El juego se abrió desde el servidor local (server/)? Ese servidor publica f1-servidor.json
async function netDetectLocal() {
  if (NET.local != null) return NET.local;
  NET.local = false;
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    try { const r = await fetch('f1-servidor.json', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (j && j.peerPath) NET.local = j; } } catch (e) { }
  }
  return NET.local;
}
function netLoadLib() {
  return new Promise((res, rej) => {
    if (window.Peer) return res();
    const s = document.createElement('script');
    s.src = NET.local ? 'peerjs.min.js' : 'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js';
    s.onload = () => window.Peer ? res() : rej(new Error('lib'));
    s.onerror = () => rej(new Error('No se pudo cargar la conexión. ¿Tenés internet?'));
    document.head.appendChild(s);
  });
}
function netPeerOpts() {
  const L = NET.local, ice = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] };
  if (L) return { host: location.hostname, port: +location.port || (location.protocol === 'https:' ? 443 : 80), path: L.peerPath, secure: location.protocol === 'https:', debug: 0, config: ice };
  return { debug: 0, config: ice };
}
function netOpenPeer(id) {
  return new Promise((res, rej) => {
    const p = id ? new Peer(id, netPeerOpts()) : new Peer(netPeerOpts());
    let done = false;
    const to = setTimeout(() => { if (!done) { done = true; try { p.destroy(); } catch (e) { } rej(Object.assign(new Error('timeout'), { type: 'timeout' })); } }, 25000);
    p.on('open', () => { if (done) return; done = true; clearTimeout(to); res(p); });
    p.on('error', e => { if (done) return; done = true; clearTimeout(to); try { p.destroy(); } catch (x) { } rej(e); });
  });
}
function netErrText(e) {
  const t = e && e.type;
  if (t === 'peer-unavailable') return 'No hay ninguna sala con ese código. Fijate que esté bien y que el host siga en la sala.';
  if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'timeout') return NET.local ? 'No se pudo conectar con el servidor local.' : 'No se pudo conectar. Revisá tu internet y probá de nuevo.';
  if (t === 'browser-incompatible') return 'Este navegador no permite jugar online.';
  return (e && e.message) || 'Error de conexión';
}

/* ---------------- crear y unirse ---------------- */
async function netCreate() {
  if (NET.busy) return; NET.busy = true; NET.status = 'Creando la sala…'; renderOnline();
  try {
    await netDetectLocal(); await netLoadLib();
    let peer = null, code = null;
    for (let k = 0; k < 6 && !peer; k++) {
      // con el servidor local alcanza con 4 números; con el servicio público, 6 (hay muchas salas)
      code = NET.local ? String(1000 + Math.floor(Math.random() * 9000)) : String(100000 + Math.floor(Math.random() * 900000));
      try { peer = await netOpenPeer(NET_PREFIX + code); } catch (e) { if (e.type !== 'unavailable-id') throw e; }
    }
    if (!peer) throw new Error('No se pudo reservar un código. Probá de nuevo.');
    Object.assign(NET, { role: 'host', peer, code, conns: new Map(), players: [{ id: 'host', name: netClean(SET.name), driver: QS.driver || DRIVERS[0].id }], cfg: NET.cfg || netDefaultCfg(), myId: 'host', inRace: false, status: '' });
    peer.on('connection', conn => netAccept(conn));
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
  } catch (e) { NET.status = '⚠ ' + netErrText(e); NET.role = null; }
  NET.busy = false; renderOnline();
}
async function netJoin(code) {
  code = String(code || '').replace(/\D/g, '');
  if (code.length < 4 || code.length > 6) { NET.status = '⚠ El código tiene entre 4 y 6 números.'; return renderOnline(); }
  if (NET.busy) return; NET.busy = true; NET.status = 'Buscando la sala ' + code + '…'; renderOnline();
  try {
    await netDetectLocal(); await netLoadLib();
    const peer = await netOpenPeer(null);
    const conn = await new Promise((res, rej) => {
      const c = peer.connect(NET_PREFIX + code, { reliable: true, serialization: 'json' });
      const to = setTimeout(() => rej(Object.assign(new Error('timeout'), { type: 'peer-unavailable' })), 25000);
      c.on('open', () => { clearTimeout(to); res(c); });
      peer.on('error', e => { clearTimeout(to); rej(e); });
    });
    Object.assign(NET, { role: 'client', peer, host: conn, code, myId: peer.id, players: [], inRace: false, status: 'Conectado. Esperando la sala…' });
    conn.on('data', d => { try { netOnClient(d); } catch (e) { console.error(e); } });
    conn.on('close', () => netLost('Se cortó la conexión con el host.'));
    conn.send({ t: 'hello', v: NET_VER, name: netClean(SET.name), driver: QS.driver });
  } catch (e) { console.warn('NETDBG join', e && e.type, e && e.message); NET.status = '⚠ ' + netErrText(e); netReset(true); }
  NET.busy = false; renderOnline();
}
function netReset(keepStatus) {
  try { if (NET.host) NET.host.close(); } catch (e) { }
  for (const c of NET.conns.values()) { try { c.close(); } catch (e) { } }
  try { if (NET.peer) NET.peer.destroy(); } catch (e) { }
  const st = NET.status;
  Object.assign(NET, { role: null, peer: null, conns: new Map(), host: null, code: null, players: [], inRace: false, ready: new Set(), results: null, ldT: null, race: null, status: keepStatus ? st : '' });
  APP.online = false; netWake(false);
}
function netLeave() {
  if (NET.role === 'client' && NET.host) { try { NET.host.send({ t: 'bye' }); } catch (e) { } }
  if (NET.role === 'host') netBroadcast({ t: 'closed' });
  setTimeout(() => netReset(), 150);
}
function netLost(why) {
  if (!NET.role) return;
  const inRace = APP.online && APP.race;
  netReset(); NET.status = '⚠ ' + why;
  if (inRace) { toast(why); goMenu(); } else if (APP.screen === 'online') renderOnline();
}

/* ---------------- host: sala ---------------- */
function netAccept(conn) {
  conn.on('data', d => { try { netOnHost(conn, d); } catch (e) { console.error(e); } });
  conn.on('close', () => netDrop(conn, 'se desconectó'));
  conn.on('error', () => netDrop(conn, 'se desconectó'));
}
function netFreeDriver(want) {
  const taken = new Set(NET.players.map(p => p.driver));
  if (want && !taken.has(want) && DRIVERS.some(d => d.id === want)) return want;
  return (DRIVERS.find(d => !taken.has(d.id)) || {}).id;
}
function netOnHost(conn, d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hello') {
    if (d.v !== NET_VER) return conn.send({ t: 'deny', why: 'Tienen versiones distintas del juego. Recarguen la página los dos.' }), setTimeout(() => conn.close(), 300);
    if (NET.inRace) return conn.send({ t: 'deny', why: 'La carrera ya empezó. Esperá a que termine y volvé a entrar.' }), setTimeout(() => conn.close(), 300);
    if (NET.players.length >= NET_MAX) return conn.send({ t: 'deny', why: `La sala está llena (máximo ${NET_MAX} jugadores).` }), setTimeout(() => conn.close(), 300);
    NET.conns.set(conn.peer, conn);
    const pl = { id: conn.peer, name: netClean(d.name), driver: netFreeDriver(d.driver) };
    NET.players = NET.players.filter(p => p.id !== conn.peer).concat([pl]);
    toast('🌐 ' + pl.name + ' entró a la sala'); AUDIO.click && AUDIO.click();
    netLobbySync();
  } else if (d.t === 'pick') {
    const pl = NET.players.find(p => p.id === conn.peer); if (!pl || NET.inRace) return;
    if (d.driver && !NET.players.some(p => p.driver === d.driver && p !== pl) && DRIVERS.some(x => x.id === d.driver)) pl.driver = d.driver;
    if (d.name) pl.name = netClean(d.name);
    netLobbySync();
  } else if (d.t === 'ready') { NET.ready.add(conn.peer); }
  else if (d.t === 'st') { const r = APP.race; if (!r || !NET.inRace) return; const c = r.cars.find(x => x.netId === conn.peer); if (c) netApplyCar(r, c, d.p, d.why); }
  else if (d.t === 'bye') netDrop(conn, 'salió de la sala');
}
function netDrop(conn, why) {
  if (NET.role !== 'host' || !NET.conns.has(conn.peer)) return;
  NET.conns.delete(conn.peer);
  const pl = NET.players.find(p => p.id === conn.peer);
  NET.players = NET.players.filter(p => p.id !== conn.peer); NET.ready.delete(conn.peer);
  if (pl) toast('🌐 ' + pl.name + ' ' + why);
  const r = APP.race;
  if (r && NET.inRace) { const c = r.cars.find(x => x.netId === conn.peer); if (c && !c.retired && !c.finished) { c.remote = false; c.autopilot = true; r.retire(c, 'Se desconectó'); } }
  netLobbySync();
}
function netBroadcast(msg, except) { for (const [id, c] of NET.conns) if (id !== except && c.open) { try { c.send(msg); } catch (e) { } } }
function netLobbySync() {
  if (NET.role !== 'host') return;
  netBroadcast({ t: 'lobby', code: NET.code, players: NET.players, cfg: NET.cfg, inRace: NET.inRace });
  if (APP.screen === 'online') renderOnline();
}

/* ---------------- cliente: mensajes ---------------- */
function netOnClient(d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'lobby') { NET.players = d.players; NET.cfg = d.cfg; NET.code = d.code; NET.status = ''; if (APP.screen === 'online') renderOnline(); }
  else if (d.t === 'deny') { NET.status = '⚠ ' + d.why; netReset(true); renderOnline(); }
  else if (d.t === 'closed') netLost('El host cerró la sala.');
  else if (d.t === 'start') { NET.inRace = true; NET.results = null; NET.ldT = null; startSession(Object.assign(d.cfg, { net: 'client', me: d.me })); }
  else if (d.t === 's') netApplySnap(d);
  else if (d.t === 'res') netShowResults(d);
}

/* ---------------- largada ---------------- */
function netStartRace() {
  if (NET.role !== 'host' || NET.inRace) return;
  const C = NET.cfg, T = getTrack(C.track);
  const drivers = DRIVERS.map(d => Object.assign({}, d));
  for (const h of NET.players) { const d = drivers.find(x => x.id === h.driver); if (d) { d.name = h.name; d.short = netShort(h.name); d.human = h.id; } }
  const field = C.ai ? drivers : drivers.filter(d => d.human);
  const teams = TEAMS.map(t => Object.assign({}, t, { reliability: 0.85, pitCrew: 0.4 + (t.perf - 78) / 40 }));
  const base = { kind: 'online', rules: C.rules || 'sim', track: C.track, laps: C.laps, weather: C.weather, tod: C.tod, diff: C.diff, wear: C.wear, damage: C.damage, tyre: 'auto', formation: false, failures: C.rules === 'sim' || !C.rules ? 'rare' : 'off', wind: C.rules !== 'arcade', teams, drivers: field, mode: 'race' };
  const ids = field.map(d => d.id);
  base.gridOrder = C.grid === 'random' ? shuffle(ids.slice()) : simQualiTimes(base, T).map(x => x.id).filter(id => ids.includes(id));
  base.gridOrderOriginal = base.gridOrder;
  NET.inRace = true; NET.ready = new Set(); NET.results = null; NET.ldT = null;
  for (const h of NET.players) if (h.id !== 'host') { const c = NET.conns.get(h.id); if (c && c.open) c.send({ t: 'start', cfg: base, me: h.driver }); }
  const mine = NET.players.find(p => p.id === 'host');
  startSession(Object.assign({}, base, { net: 'host', me: mine.driver }));
}
// llamado desde startSessionNow cuando la sesión es online
function netSetupRace(race, cfg) {
  APP.online = true; NET.race = race;
  for (const c of race.cars) {
    c.human = !!c.driver.human; c.netId = c.driver.human || null;
    c.remote = cfg.net === 'client' ? c.driver.id !== cfg.me : (c.human && c.driver.human !== 'host');
  }
  NET.sendT = 0; NET.wxT = 0;
  if (cfg.net === 'client' && NET.host) NET.host.send({ t: 'ready' });
  netWake(true);
}
// que la pantalla no se apague durante la carrera online (si el host se duerme, la carrera se congela para todos)
async function netWake(on) {
  try {
    if (on && navigator.wakeLock && !NET.wake) { NET.wake = await navigator.wakeLock.request('screen'); NET.wake.addEventListener('release', () => { NET.wake = null; }); }
    else if (!on && NET.wake) { await NET.wake.release(); NET.wake = null; }
  } catch (e) { NET.wake = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && APP.online) netWake(true); });

/* ---------------- envío de estados ---------------- */
const r2 = v => Math.round(v * 100) / 100;
function netPackCar(c) {
  const fl = (c.retired ? 1 : 0) | (c.finished ? 2 : 0) | (c.pit ? 4 : 0) | (c.drsOpen ? 8 : 0) | (c.brake > 0.2 ? 16 : 0) | (c.noseOff ? 32 : 0) | (c.dsq ? 64 : 0);
  const wo = c.wheelOff ? (c.wheelOff[0] | c.wheelOff[1] << 1 | c.wheelOff[2] << 2 | c.wheelOff[3] << 3) : 0;
  return [r2(c.x), r2(c.y || 0), r2(c.z), r2(c.h), r2(Math.max(0, c.speed)), r2(c.steer || 0), fl, NET_TYRES.indexOf(c.tyre), Math.round((c.wear || 0) * 100), c.penalty || 0, c.pits || 0, isFinite(c.bestLap) ? r2(c.bestLap) : 0, c.pit ? Math.max(0, NET_PIT.indexOf(c.pit.phase)) : 0, r2(c.progress), r2(c.wing || 0), r2(c.rw || 0), wo];
}
function netApplyCar(race, c, a, why) {
  if (!a || a.length < 17 || !a.slice(0, 6).every(Number.isFinite)) return;
  const now = performance.now();
  (c.netBuf = c.netBuf || []).push({ rt: now, x: a[0], y: a[1], z: a[2], h: a[3], v: a[4], st: a[5], pr: a[13] });
  if (c.netBuf.length > 30) c.netBuf.splice(0, c.netBuf.length - 30);
  const fl = a[6];
  c.tyre = NET_TYRES[a[7]] || c.tyre; c.wear = a[8] / 100; c.pits = a[10]; if (a[11] > 0) c.bestLap = a[11];
  if (a[9] !== c.penalty) { if (c.finished) c.finishTime += a[9] - (c.penalty || 0); c.penalty = a[9]; }
  c.drsOpen = !!(fl & 8); c.brake = fl & 16 ? 1 : 0; c.throttle = fl & 16 ? 0 : 1; c.noseOff = !!(fl & 32); c.wing = a[14]; c.rw = a[15];
  c.wheelOff = [a[16] & 1, (a[16] >> 1) & 1, (a[16] >> 2) & 1, (a[16] >> 3) & 1];
  const ph = NET_PIT[a[12]]; c.pit = fl & 4 ? { phase: ph || 'in', net: true } : null;
  if ((fl & 1) && !c.retired) {
    c.x = a[0]; c.z = a[2]; c.h = a[3]; c.speed = 0; c.updateTrackPos();
    if (fl & 64) c.dsq = true;
    if (race.netRole === 'host') { c.remote = true; race.retire(c, why || 'Abandono'); }
    else { c.retired = true; c.retireReason = why || 'Abandono'; race.emit('retire', { car: c, why: c.retireReason }); }
  }
  if ((fl & 2) && !c.finished && !c.retired) {
    c.progress = a[13]; c.lap = race.laps + 1;
    if (!race.leaderDone) { race.leaderDone = true; race.emit('chequered', { car: c }); }
    race.finish(c);
  }
}
// online: la simulación sigue el reloj real aunque el dispositivo vaya lento (pasos de 50 ms)
function netUpdate(race, rawDt) {
  let left = Math.min(0.5, rawDt); const evs = [];
  while (left > 1e-4) { const h = Math.min(0.05, left); race.update(h); evs.push(...race.events); left -= h; }
  race.events = evs;
}
// cada cuadro: el host manda la carrera, el cliente manda su auto
function netTick(race, dt) {
  if (!APP.online || !race) return;
  NET.sendT += dt;
  if (NET.role === 'host') {
    // esperar a que todos carguen el circuito antes del semáforo (máx. 25 s)
    if (APP.intro && race.state === 'grid') { APP.intro.wait = (APP.intro.wait || 0) + dt; const humans = NET.players.filter(p => p.id !== 'host'); if (humans.some(h => !NET.ready.has(h.id)) && APP.intro.wait < 25) APP.intro.t = Math.min(APP.intro.t, APP.intro.dur - 1); }
    if (NET.sendT >= 1 / NET_HZ_HOST) {
      NET.sendT = 0; NET.wxT += 1 / NET_HZ_HOST;
      const m = { t: 's', st: race.state, lo: race.lightsOn, ge: race.state === 'run' ? r2(race.time - race.goT) : 0, ld: race.leaderDone ? 1 : 0, c: race.cars.map(netPackCar) };
      if (race.sc) m.sc = [r2(race.sc.x), r2(race.sc.y || 0), r2(race.sc.z), r2(race.sc.h), r2(race.sc.speed), r2(race.sc.progress)];
      if (race.vsc) m.vsc = [race.vsc.sc ? 1 : 0, race.vsc.red ? 1 : 0, r2(race.vsc.until - race.time)];
      if (NET.wxT >= 1) { NET.wxT = 0; const RF = race.rainFront; m.w = [r2(race.rain), r2(race.cloud), r2(race.wetness), r2(RF.c), r2(RF.cover), r2(race.wind.v), r2(race.wind.dir)].concat(Array.from(race.wetSeg, r2)); m.why = race.cars.map(c => c.retired ? c.retireReason : 0); }
      netBroadcast(m);
    }
    // fin: cuando todos terminaron o 75 s después de la bandera a cuadros
    if (race.leaderDone && NET.ldT == null) NET.ldT = race.time;
    if (!NET.results && (race.state === 'done' || (NET.ldT != null && race.time - NET.ldT > 75 && race.player && (race.player.finished || race.player.retired)))) netFinishRace(race);
  } else if (NET.role === 'client' && NET.host && NET.host.open) {
    if (NET.sendT >= 1 / NET_HZ_CLIENT) { NET.sendT = 0; const p = race.player; NET.host.send({ t: 'st', p: netPackCar(p), why: p.retired ? p.retireReason : undefined }); }
  }
}
function netApplySnap(d) {
  const race = APP.race; if (!race || !APP.online || race.netRole !== 'client') return;
  race.netApplying = true;
  try {
    d.c.forEach((a, i) => { const c = race.cars[i]; if (c && c.remote) netApplyCar(race, c, a, d.why && d.why[i]); });
    // semáforo y largada
    if (d.st === 'lights' && race.state === 'grid') { race.state = 'lights'; race.lightsT = 0; race.lightsOn = 0; }
    if ((d.st === 'lights' || d.st === 'grid') && d.lo > race.lightsOn) { race.lightsOn = d.lo; race.emit('light', { n: d.lo }); }
    if ((d.st === 'run' || d.st === 'done') && (race.state === 'grid' || race.state === 'lights')) {
      race.state = 'run'; race.lightsOn = 0; race.goT = race.time - d.ge; race.emit('go'); race.planFailures(); race.applyLaunch();
      const p = race.player; if (p && p.jumpStart && !p.jumpPen) { p.jumpPen = true; race.addPenalty(p, 5, 'salida en falso'); }
    }
    if (d.ld && !race.leaderDone) { race.leaderDone = true; race.emit('chequered', { car: (race.order || race.cars)[0] }); }
    // neutralizaciones
    const V = d.vsc;
    if (V && (!race.vsc || !!race.vsc.red !== !!V[1] || !!race.vsc.sc !== !!V[0])) {
      const wasRed = race.vsc && race.vsc.red;
      race.vsc = { sc: !!V[0], red: !!V[1], until: race.time + V[2], start: race.time };
      if (V[1]) race.emit('red', { on: true }); else { if (wasRed) race.emit('red', { on: false, rolling: true }); race.emit('vsc', { on: true, sc: !!V[0] }); }
    } else if (V && race.vsc) race.vsc.until = race.time + V[2];
    else if (!V && race.vsc) { const red = race.vsc.red; race.vsc = null; race.greenT = race.time; race.emit(red ? 'red' : 'vsc', { on: false }); }
    if (d.sc) {
      if (!race.sc) { const sc = new Car(race, SC_DRIVER, SC_TEAM, 99); sc.isSC = true; sc.remote = true; sc.tyre = 'M'; sc.x = d.sc[0]; sc.z = d.sc[2]; sc.h = d.sc[3]; sc.updateTrackPos(); race.sc = sc; race.scRel = new Map(); }
      const sc = race.sc; (sc.netBuf = sc.netBuf || []).push({ rt: performance.now(), x: d.sc[0], y: d.sc[1], z: d.sc[2], h: d.sc[3], v: d.sc[4], st: 0, pr: d.sc[5] }); if (sc.netBuf.length > 30) sc.netBuf.shift();
    } else if (race.sc && race.sc.remote) { race.sc = null; race.emit('scIn'); }
    // clima
    if (d.w) {
      const w = d.w, prev = race.rain; race.rain = w[0]; race.cloud = w[1]; race.wetness = w[2]; race.rainFront.c = w[3]; race.rainFront.cover = w[4]; race.wind = { v: w[5], dir: w[6] };
      for (let k = 0; k < WSEG && k + 7 < w.length; k++) race.wetSeg[k] = w[7 + k];
      if (prev < 0.08 && race.rain >= 0.08) race.emit('rainStart', { heavy: race.rain > 0.6, part: race.rainFront.cover < 0.9, sec: 1 });
      if (prev >= 0.08 && race.rain < 0.08) race.emit('rainStop');
      if (race.wetness > 0.2) race.hadRain = true;
    }
  } finally { race.netApplying = false; }
}

/* ---------------- resultados ---------------- */
function netFinishRace(race) {
  const res = classify(race);
  const rows = res.map(r => ({ pos: r.pos, name: r.car.driver.name, team: r.car.team.name, c1: r.car.team.c1, gap: r.gap, best: r.best, grid: r.grid, pits: r.pits, pts: r.pts, pen: r.car.penalty || 0, human: r.car.human ? 1 : 0, did: r.car.driver.id, fl: race.fastest.car === r.car ? 1 : 0 }));
  NET.results = { t: 'res', gp: race.T.def.gp, track: race.T.def.id, rows };
  netBroadcast(NET.results);
  netShowResults(NET.results);
}
function netShowResults(d) {
  NET.results = d; NET.inRace = NET.role === 'host' ? false : NET.inRace;
  const me = APP.cfg && APP.cfg.me, my = d.rows.find(r => r.did === me);
  APP.state = 'results'; hidePrompt();
  let html = `<table class="std"><tr><th>Pos</th><th>Piloto</th><th>Equipo</th><th>Tiempo</th><th>Mejor vuelta</th><th>Largó</th><th>Paradas</th><th>Pts</th></tr>`;
  for (const r of d.rows) html += `<tr class="${r.did === me ? 'me' : ''}"><td><b>${r.pos}</b></td><td><span class="tb" style="background:${r.c1}"></span>${r.human ? '🌐 ' : ''}${r.name}</td><td class="mut">${r.team}</td><td>${r.gap}${r.pen ? ` <small style="color:#ff6b6b">(+${r.pen} s)</small>` : ''}</td><td style="${r.fl ? 'color:#c084fc;font-weight:700' : ''}">${fmtT(r.best)}</td><td>${r.grid}</td><td>${r.pits}</td><td>${r.pts || ''}</td></tr>`;
  html += '</table>';
  const humans = d.rows.filter(r => r.human);
  $('#res-title').innerHTML = `🌐 ${flagHTML(d.track)} ${d.gp} — ${my ? (/ABANDONO|DSQ/.test(my.gap) ? 'Abandono' : 'Terminaste P' + my.pos) : 'Resultados'}`;
  $('#res-body').innerHTML = (humans.length > 1 ? `<div class="box" style="margin-bottom:10px"><b>Entre ustedes:</b> ${humans.map((r, k) => `${k + 1}. ${r.name}`).join(' · ')}</div>` : '') + html;
  const acts = $('#res-actions'); acts.innerHTML = '';
  const btn = (t, f, cta) => { const b = document.createElement('button'); b.textContent = t; if (cta) b.className = 'cta'; b.onclick = () => { AUDIO.click(); f(); }; acts.appendChild(b); };
  btn('Salir de la sala', () => { netLeave(); goMenu(); });
  btn('Volver a la sala ▶', () => netBackToLobby(), true);
  show('results');
  try { if (typeof statsOnline === 'function' && my) statsOnline(my, humans); } catch (e) { }
}
function netBackToLobby() {
  netWake(false);
  NET.inRace = false; APP.online = false; APP.race = null; $('#hud').classList.add('hidden');
  try { speechSynthesis.cancel(); } catch (e) { }
  if (!APP.worldIsMenu) { show(null); withLoader('Volviendo a la sala', [['Preparando el escenario…', () => setupMenuScene()]]).then(() => { show('online'); renderOnline(); if (NET.role === 'host') netLobbySync(); }); }
  else { show('online'); renderOnline(); if (NET.role === 'host') netLobbySync(); }
}

/* ---------------- pantalla de la sala ---------------- */
function renderOnline() {
  const el = $('#online-body'); if (!el) return;
  const esc = s => String(s).replace(/[<>&"]/g, '');
  const where = NET.local ? '🏠 Servidor local en esta red (no sale nada a internet)' : '☁️ Sin servidor: el que crea la sala hace de host desde su navegador';
  if (!NET.role) {
    el.innerHTML = `<div class="grid2">
      <div class="box"><h3>Tu nombre</h3><input id="on-name" class="txt" maxlength="24" value="${esc(SET.name)}">
        <h3 style="margin-top:14px">Crear una sala</h3><p class="mut">Te damos un código para pasarle a tus amigos. Tu dispositivo hace de host: dejá la pantalla prendida durante la carrera.</p><button id="on-create" class="cta" ${NET.busy ? 'disabled' : ''}>Crear sala</button></div>
      <div class="box"><h3>Unirse a una sala</h3><p class="mut">Pedile el código al que creó la sala.</p><input id="on-code" class="txt code" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="123456"><button id="on-join" class="cta" style="margin-top:10px" ${NET.busy ? 'disabled' : ''}>Unirse</button></div>
    </div>
    ${NET.status ? `<p class="on-status">${esc(NET.status)}</p>` : ''}
    <div class="box" style="margin-top:12px"><h3>Cómo funciona</h3><p class="mut" style="font-size:13px">Hasta ${NET_MAX} jugadores por sala, con o sin autos de la IA. Cada uno maneja su auto en su dispositivo y el host reparte las posiciones.<br>Ahora: <b>${where}</b>.<br>Para jugar todo dentro de tu Wi-Fi, sin usar nada de internet, abrí el juego desde el servidor local (carpeta <b>server</b> del repositorio: ver LEEME).</p></div>`;
    $('#on-name').onchange = e => { SET.name = netClean(e.target.value); saveSettings(); };
    $('#on-create').onclick = () => { AUDIO.init(); AUDIO.click(); SET.name = netClean($('#on-name').value); saveSettings(); netCreate(); };
    $('#on-join').onclick = () => { AUDIO.init(); AUDIO.click(); SET.name = netClean($('#on-name').value); saveSettings(); netJoin($('#on-code').value); };
    $('#on-code').onkeydown = e => { if (e.key === 'Enter') $('#on-join').click(); };
    return;
  }
  const host = NET.role === 'host', C = NET.cfg || netDefaultCfg(), me = NET.players.find(p => p.id === NET.myId);
  const taken = new Set(NET.players.map(p => p.driver));
  const opts = sel => DRIVERS.map(d => { const t = TEAMS.find(x => x.id === d.team); return `<option value="${d.id}" ${d.id === sel ? 'selected' : ''} ${taken.has(d.id) && d.id !== sel ? 'disabled' : ''}>${d.name} · ${t.name}</option>`; }).join('');
  const trackName = (TRACKS.find(t => t.id === C.track) || {}).gp || C.track;
  el.innerHTML = `<div class="grid2">
    <div class="box"><h3>Código de la sala</h3><div class="on-code">${NET.code || '—'}</div><p class="mut" style="font-size:13px">${host ? 'Pasale este código a tus amigos: lo ponen en <b>Online → Unirse</b>.' : 'Estás en la sala. El host elige el circuito y larga.'}</p>
      <h3>Jugadores (${NET.players.length}/${NET_MAX})</h3>
      <div class="on-players">${NET.players.map(p => { const d = DRIVERS.find(x => x.id === p.driver) || {}, t = TEAMS.find(x => x.id === d.team) || {}; return `<div class="on-pl"><span class="tb" style="background:${t.c1 || '#888'}"></span><b>${esc(p.name)}</b>${p.id === 'host' ? ' <span class="pill">host</span>' : ''}${p.id === NET.myId ? ' <span class="pill">vos</span>' : ''}<span class="mut"> · ${t.name || ''}</span></div>`; }).join('')}</div>
      <h3>Tu auto</h3><select id="on-drv" class="txt">${opts(me && me.driver)}</select>
    </div>
    <div class="box"><h3>Carrera</h3><div id="on-cfg"></div>
      ${host ? `<button id="on-go" class="cta" style="margin-top:12px;width:100%">🏁 Largar la carrera</button>` : `<p class="mut">⏳ Esperando que el host largue…<br>${esc(trackName)} · ${C.laps} vueltas</p>`}
      <button id="on-leave" style="margin-top:10px;width:100%">Salir de la sala</button></div>
  </div>${NET.status ? `<p class="on-status">${esc(NET.status)}</p>` : ''}`;
  const cfgEl = $('#on-cfg');
  if (host) {
    const tsel = document.createElement('div'); tsel.className = 'opt'; tsel.innerHTML = `<label>Circuito</label><select id="on-track" class="txt">${TRACKS.map(t => `<option value="${t.id}" ${t.id === C.track ? 'selected' : ''}>${t.gp}</option>`).join('')}</select>`;
    cfgEl.append(rulesPicker(C.rules || 'sim', (k, set) => { C.rules = k; C.wear = set.wear; if (k !== 'arcade') C.damage = set.damage === 'real' ? 'real' : 'visual'; netLobbySync(); }), tsel,
      segOpt('Vueltas', [[3, '3'], [5, '5'], [8, '8'], [12, '12'], [20, '20']], C.laps, v => { C.laps = v; netLobbySync(); }),
      segOpt('Clima', [['dry', '☀️'], ['cloudy', '☁️'], ['light', '🌦'], ['heavy', '⛈'], ['variable', '🔀']], C.weather, v => { C.weather = v; netLobbySync(); }),
      segOpt('Autos de la IA', [[true, 'Sí, grilla llena'], [false, 'No, solo nosotros']], C.ai, v => { C.ai = v; netLobbySync(); }),
      segOpt('Largada', [['sim', 'Clasificación simulada'], ['random', 'Al azar']], C.grid, v => { C.grid = v; netLobbySync(); }),
      segOpt('Dificultad de la IA', [['easy', 'Fácil'], ['normal', 'Normal'], ['hard', 'Difícil']], C.diff, v => { C.diff = v; netLobbySync(); }),
      ...(C.rules === 'arcade' ? [] : [segOpt('Daños', [['visual', 'Visuales'], ['real', 'Realistas']], C.damage, v => { C.damage = v; netLobbySync(); })]));
    $('#on-track').onchange = e => { C.track = e.target.value; netLobbySync(); };
    $('#on-go').onclick = () => { AUDIO.init(); AUDIO.click(); if (IS_TOUCH) goFullscreen(); netStartRace(); };
  } else {
    cfgEl.innerHTML = `<div class="mut">${(RULE_PRESETS[C.rules || 'sim'] || RULE_PRESETS.sim).ico} Reglas: <b>${(RULE_PRESETS[C.rules || 'sim'] || RULE_PRESETS.sim).name}</b> · ${esc(trackName)} · ${C.laps} vueltas · ${({ dry: '☀️ seco', cloudy: '☁️ nublado', light: '🌦 lluvia', heavy: '⛈ tormenta', variable: '🔀 variable' })[C.weather] || ''} · ${C.ai ? 'con IA' : 'solo jugadores'} · IA ${({ easy: 'fácil', normal: 'normal', hard: 'difícil' })[C.diff] || ''}</div>`;
  }
  $('#on-drv').onchange = e => { const v = e.target.value; if (host) { const pl = NET.players.find(p => p.id === 'host'); if (!NET.players.some(p => p.driver === v && p !== pl)) pl.driver = v; QS.driver = v; netLobbySync(); } else { QS.driver = v; NET.host.send({ t: 'pick', driver: v }); } };
  $('#on-leave').onclick = () => { AUDIO.click(); netLeave(); setTimeout(renderOnline, 200); };
}
