/* ======================================================================
   v1.4: estadísticas, logros, licencias, director de equipo, código de
   desafío, telemetría y editor de botones táctiles
   (se usa "var" para que nada falle si se llama antes de cargar este archivo)
   ====================================================================== */

/* ---------------- ESTADÍSTICAS ---------------- */
var STATS_ = null;
function stats() {
  if (!STATS_) STATS_ = Object.assign({ races: 0, wins: 0, podiums: 0, points: 0, poles: 0, fl: 0, dnf: 0, laps: 0, km: 0, perfect: 0, bestGain: 0, online: 0, onlineWins: 0, onlineBeat: 0, champs: 0, teamChamps: 0, tracks: {}, scen: {}, weekly: 0, codeWins: 0, ttRec: 0, dirRaces: 0, dirWins: 0, dir12: 0, legWins: 0, photos: 0, tel: 0, maxLaps: 0, rainWins: 0, nightWins: 0, pitFast: 0, unsafe: 0, since: Date.now() }, LS.get('stats', {}));
  return STATS_;
}
function saveStats() { LS.set('stats', stats()); }
function statsLap(race, e) { const S = stats(); S.laps++; S.km += race.T.L / 1000; saveStats(); achEvent('lap'); }
function statsRace(res, race, cfg) {
  const S = stats(), me = res.find(r => r.car.isPlayer); if (!me || race.mode !== 'race') return;
  const id = race.T.def.id, tr = S.tracks[id] || (S.tracks[id] = { r: 0, w: 0, best: 99 });
  if (cfg.director) {
    S.dirRaces++; const mine = res.filter(r => r.car.team.id === me.car.team.id && !r.car.retired);
    const best = Math.min(99, ...mine.map(r => r.pos)); if (best === 1) S.dirWins++; if (mine.length === 2 && mine.every(r => r.pos <= 2)) S.dir12++;
    saveStats(); return achEvent('director', { best, oneTwo: mine.length === 2 && mine.every(r => r.pos <= 2) });
  }
  S.races++; tr.r++;
  const out = me.car.retired || me.car.dsq;
  if (out) S.dnf++;
  else {
    tr.best = Math.min(tr.best, me.pos); S.points += me.pts || 0;
    if (me.pos === 1) { S.wins++; tr.w++; if (race.hadRain) S.rainWins++; if (GFX.night) S.nightWins++; if (cfg.era && cfg.era !== 'modern') S.legWins++; }
    if (me.pos <= 3) S.podiums++;
    S.bestGain = Math.max(S.bestGain, (me.grid || 0) - me.pos);
  }
  if (race.fastest.car === me.car) S.fl++;
  S.maxLaps = Math.max(S.maxLaps, out ? 0 : race.laps);
  saveStats();
  achEvent('race', { me, race, cfg, res, out });
}
function statsOnline(my, humans) {
  const S = stats(); S.online++;
  const out = /ABANDONO|DSQ/.test(my.gap);
  if (!out && my.pos === 1) S.onlineWins++;
  const beat = humans.length > 1 && humans[0].did === my.did && !out; if (beat) S.onlineBeat++;
  saveStats(); achEvent('online', { pos: my.pos, beat });
}

/* ---------------- LOGROS ---------------- */
var ACH = [
  ['first', '🏁', 'Bautismo de fuego', 'Terminá tu primera carrera', S => S.races - S.dnf >= 1],
  ['win', '🏆', 'Primera victoria', 'Ganá una carrera', S => S.wins >= 1],
  ['podium', '🥉', 'Al podio', 'Terminá entre los 3 primeros', S => S.podiums >= 1],
  ['wins10', '👑', 'Diez veces campeón del domingo', 'Ganá 10 carreras', S => S.wins >= 10],
  ['races50', '🛞', 'Kilometraje', 'Corré 50 carreras', S => S.races >= 50],
  ['pole', '⏱️', 'Pole position', 'Largá primero después de clasificar', S => S.poles >= 1],
  ['fl', '💜', 'Vuelta rápida', 'Marcá la vuelta más rápida de una carrera', S => S.fl >= 1],
  ['hat', '🎩', 'Hat-trick', 'Pole, victoria y vuelta rápida en la misma carrera', (S, t, d) => t === 'race' && !d.out && d.me.pos === 1 && d.me.grid === 1 && d.race.fastest.car === d.me.car],
  ['gain15', '📈', 'Remontada histórica', 'Terminá 15 puestos más adelante de donde largaste', S => S.bestGain >= 15],
  ['backwin', '🚀', 'Desde el fondo', 'Ganá largando último', (S, t, d) => t === 'race' && !d.out && d.me.pos === 1 && d.me.grid >= d.res.length],
  ['rain', '🌧️', 'Rey de la lluvia', 'Ganá una carrera con lluvia', S => S.rainWins >= 1],
  ['night', '🌙', 'Bajo los reflectores', 'Ganá una carrera de noche', S => S.nightWins >= 1],
  ['monaco', '🎰', 'La joya de la corona', 'Ganá en Mónaco', S => (S.tracks.mon || {}).w >= 1],
  ['home', '🇦🇷', 'Locales en Gálvez', 'Ganá el Gran Premio de Argentina', S => (S.tracks.arg || {}).w >= 1],
  ['tracks26', '🗺️', 'Trotamundos', 'Corré en los 26 circuitos', S => Object.values(S.tracks).filter(x => x.r > 0).length >= 26],
  ['winTracks10', '🌍', 'Ganador en todos lados', 'Ganá en 10 circuitos distintos', S => Object.values(S.tracks).filter(x => x.w > 0).length >= 10],
  ['clean', '😇', 'Carrera limpia', 'Terminá top 5 sin ninguna sanción', (S, t, d) => t === 'race' && !d.out && d.me.pos <= 5 && !d.me.car.penalty && !(d.me.car.tl > 0)],
  ['launch', '🚀', 'Reflejos de felino', 'Hacé una largada perfecta con embrague', S => S.perfect >= 1],
  ['launch5', '🐆', 'Especialista en largadas', '5 largadas perfectas', S => S.perfect >= 5],
  ['pitfast', '⚡', 'Salida relámpago', 'Salí del box con menos de 0,25 s de reacción', S => S.pitFast >= 1],
  ['unsafe', '🙈', 'Suelta insegura', 'Salí del box antes de la luz verde (no se hace)', S => S.unsafe >= 1],
  ['laps500', '🔁', 'Vuelta y vuelta', 'Completá 500 vueltas', S => S.laps >= 500],
  ['km1000', '🛣️', 'Mil kilómetros', 'Manejá 1000 km', S => S.km >= 1000],
  ['dnf', '💥', 'Así es el automovilismo', 'Abandoná una carrera', S => S.dnf >= 1],
  ['marathon', '🏃', 'Maratón', 'Terminá una carrera de 20 vueltas o más', S => S.maxLaps >= 20],
  ['online1', '🌐', 'Conectados', 'Corré una carrera online', S => S.online >= 1],
  ['onlineBeat', '🤝', 'Ganale a tus amigos', 'Terminá adelante de todos los jugadores en una carrera online', S => S.onlineBeat >= 1],
  ['onlineWin', '🏅', 'Campeón de la sala', 'Ganá una carrera online', S => S.onlineWins >= 1],
  ['champ', '🏆', 'Campeón del mundo', 'Salí campeón en el modo carrera', S => S.champs >= 1],
  ['teamChamp', '🏭', 'Campeón de constructores', 'Ganá el campeonato de constructores con tu escudería', S => S.teamChamps >= 1],
  ['scenGold', '🥇', 'Guionista', 'Medalla de oro en un escenario', S => Object.values(S.scen).includes('gold')],
  ['scenAll', '📜', 'Todos los guiones', 'Medalla en los 12 escenarios', S => Object.keys(S.scen).length >= 12],
  ['licB', '🪪', 'Licencia B', 'Aprobá las 4 pruebas de la licencia B', () => licDone('B')],
  ['licA', '🎫', 'Superlicencia', 'Aprobá las 8 pruebas de licencia', () => licDone('B') && licDone('A')],
  ['licGold', '🌟', 'Alumno ejemplar', 'Oro en las 8 pruebas de licencia', () => LICENSES.every(l => licMedal(l.id) === 'gold')],
  ['tt', '👻', 'Contra mí mismo', 'Mejorá tu récord en contrarreloj', S => S.ttRec >= 1],
  ['weekly', '🎯', 'Desafiante', 'Completá un desafío semanal', S => S.weekly >= 1],
  ['code', '🔗', 'Desafío aceptado', 'Ganale al desafío que te mandó un amigo', S => S.codeWins >= 1],
  ['dir', '🎧', 'Desde el muro', 'Ganá una carrera como director de equipo', S => S.dirWins >= 1],
  ['dir12', '🥂', 'Doblete', 'Hacé 1-2 como director de equipo', S => S.dir12 >= 1],
  ['legend', '🏎️', 'Leyenda', 'Ganá una carrera de leyendas', S => S.legWins >= 1],
  ['photo', '📷', 'Fotógrafo', 'Guardá una foto en el modo foto', S => S.photos >= 1],
  ['tel', '📈', 'Ingeniero de datos', 'Mirá la telemetría de una vuelta', S => S.tel >= 1],
  ['all', '💎', 'Coleccionista', 'Desbloqueá 30 logros', () => Object.keys(achGot()).length >= 30],
];
function achGot() { return LS.get('ach', {}); }
function achEvent(type, d) {
  try {
    const S = stats(); d = d || {};
    if (type === 'launch' && d.q === 'perfect') S.perfect++;
    if (type === 'pitReact' && d.r < 0.25) S.pitFast++;
    if (type === 'unsafe') S.unsafe++;
    if (type === 'pole') S.poles++;
    if (type === 'scen' && d.medal) { const r = { gold: 3, silver: 2, bronze: 1 }; if (!S.scen[d.id] || r[d.medal] > r[S.scen[d.id]]) S.scen[d.id] = d.medal; }
    if (type === 'weekly') S.weekly++;
    if (type === 'codeWin') S.codeWins++;
    if (type === 'ttRecord') S.ttRec++;
    if (type === 'photo') S.photos++;
    if (type === 'tel') S.tel++;
    if (type === 'champ') { if (d.driver) S.champs++; if (d.team) S.teamChamps++; }
    saveStats();
    const got = achGot(); let changed = false;
    for (const [id, ico, name, , test] of ACH) {
      if (got[id]) continue;
      let ok = false; try { ok = !!test(S, type, d); } catch (e) { }
      if (ok) { got[id] = Date.now(); changed = true; setTimeout(() => { toast(`🏅 Logro desbloqueado: ${ico} ${name}`); try { AUDIO.click(); } catch (e) { } }, 400); }
    }
    if (changed) LS.set('ach', got);
  } catch (e) { }
}
function renderAch() {
  const S = stats(), got = achGot(), el = $('#ach-body'); if (!el) return;
  const n = Object.keys(got).length, pct = v => S.races ? Math.round(v / S.races * 100) + '%' : '—';
  const top = Object.entries(S.tracks).filter(([, v]) => v.r).sort((a, b) => b[1].w - a[1].w || a[1].best - b[1].best).slice(0, 8);
  el.innerHTML = `<div class="grid2"><div class="box"><h3>📊 Tu carrera deportiva</h3><div class="st-grid">
    ${[['Carreras', S.races], ['Victorias', S.wins + ' <small>' + pct(S.wins) + '</small>'], ['Podios', S.podiums + ' <small>' + pct(S.podiums) + '</small>'], ['Poles', S.poles], ['Vueltas rápidas', S.fl], ['Abandonos', S.dnf], ['Puntos', S.points], ['Mejor remontada', S.bestGain > 0 ? '+' + S.bestGain : '—'], ['Vueltas', S.laps], ['Kilómetros', Math.round(S.km).toLocaleString('es-AR')], ['Largadas perfectas', S.perfect], ['Títulos', S.champs], ['Online', S.online + (S.online ? ' <small>' + S.onlineWins + ' ganadas</small>' : '')], ['Como director', S.dirRaces + (S.dirRaces ? ' <small>' + S.dirWins + ' ganadas</small>' : '')]].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}
    </div>${top.length ? `<h3>Por circuito</h3><table class="std small"><tr><th>Circuito</th><th>Carreras</th><th>Victorias</th><th>Mejor</th></tr>${top.map(([id, v]) => `<tr><td>${flagHTML(id)} ${(TRACKS.find(t => t.id === id) || {}).name || id}</td><td>${v.r}</td><td>${v.w}</td><td>${v.best < 99 ? 'P' + v.best : '—'}</td></tr>`).join('')}</table>` : ''}</div>
    <div class="box"><h3>🏅 Logros · ${n} de ${ACH.length}</h3><div class="ach-bar"><i style="width:${(n / ACH.length * 100).toFixed(0)}%"></i></div><div class="ach-list">
    ${ACH.map(([id, ico, name, desc]) => `<div class="ach ${got[id] ? 'on' : ''}"><span class="ai">${got[id] ? ico : '🔒'}</span><div><b>${name}</b><small>${desc}</small></div></div>`).join('')}</div></div></div>`;
}

/* ---------------- LICENCIAS ---------------- */
// pruebas cortas sobre un tramo real: medalla según el tiempo (calculado con un auto de la IA en el mismo tramo)
var LICENSES = [
  { id: 'b1', lic: 'B', name: 'Frenada de Monza', track: 'ita', s0: 250, s1: 920, v0: 300, desc: 'Llegás a 300 km/h a la primera chicana. Frená fuerte, doblá limpio y acelerá.' },
  { id: 'b2', lic: 'B', name: 'Las eses de Suzuka', track: 'jpn', s0: 380, s1: 1720, v0: 250, desc: 'El primer sector de Suzuka: ritmo, curvas encadenadas y sin salirse.' },
  { id: 'b3', lic: 'B', name: 'La Piscina de Mónaco', track: 'mon', s0: 1150, s1: 1560, v0: 170, noWall: true, desc: 'Entre los muros de Mónaco. Si tocás el muro, la prueba no vale.' },
  { id: 'b4', lic: 'B', name: 'Vuelta a Austria', track: 'aut', s0: 40, s1: 40 + 4302, v0: 240, lap: true, desc: 'Una vuelta lanzada completa al Red Bull Ring.' },
  { id: 'a1', lic: 'A', name: 'Eau Rouge bajo la lluvia', track: 'bel', s0: 650, s1: 1450, v0: 190, wet: true, desc: 'Llueve fuerte en Spa. Bajá por Eau Rouge y subí Raidillon sin perder el auto.' },
  { id: 'a2', lic: 'A', name: 'Maggots y Becketts', track: 'gbr', s0: 640, s1: 1460, v0: 285, desc: 'Las curvas rápidas de Silverstone: precisión a 250 km/h.' },
  { id: 'a3', lic: 'A', name: 'El castillo de Bakú', track: 'aze', s0: 1450, s1: 2160, v0: 220, noWall: true, desc: 'La parte más angosta del calendario. Sin tocar el muro.' },
  { id: 'a4', lic: 'A', name: 'Las Vegas de noche', track: 'lvg', s0: 40, s1: 40 + 6210, v0: 240, lap: true, night: true, desc: 'Una vuelta completa al Strip, de noche y con el piso frío.' },
];
function licMedal(id) { return (LS.get('lic', {}))[id] || null; }
function licDone(L) { return LICENSES.filter(l => l.lic === L).every(l => licMedal(l.id)); }
function protoUnlocked() { return licDone('B') && licDone('A'); }
// tiempo de referencia: un auto de la IA con distinto nivel recorre el mismo tramo
function licRefTimes(L, teamId) {
  const team = TEAMS.find(t => t.id === teamId) || TEAMS[0], key = 'licref3_' + L.id + '_' + team.id, cached = LS.get(key, null); if (cached) return cached;
  // una sola pasada de la IA a nivel "oro" con tu mismo auto; plata y bronce salen como porcentajes
  const T = getTrack(L.track);
  const race = new Race({ track: T, mode: 'tt', laps: 99, diff: 1, rain: L.wet ? 0.85 : 0, weatherMode: L.wet ? 'heavy' : 'dry', wind: false });
  const c = race.addCar(DRIVERS[0], team, false); c.tyre = L.wet ? 'W' : 'S';
  race.setupRolling(c, L.s0 % T.L, L.v0 / 3.6); c.temp = COMPOUNDS[c.tyre].opt; c.tw = c.tw.map(() => c.temp); c.skillF = 0.985; c.lap = 1; c.progress = c.s;
  if (L.wet) { race.wetSeg.fill(0.9); race.wetness = 0.9; }
  const p0 = c.progress; let t = 0;
  while (t < 400 && !c.retired) { race.update(1 / 20); t += 1 / 20; if (c.progress - p0 >= L.s1 - L.s0) break; }
  const g = Math.round(t * 1000) / 1000, out = [g, Math.round(g * 1035) / 1000, Math.round(g * 1080) / 1000];
  LS.set(key, out); return out;
}
function startLicense(L) {
  const drv = DRIVERS.find(d => d.id === QS.driver) || DRIVERS[0];
  const cfg = { kind: 'license', license: L.id, mode: 'tt', track: L.track, laps: 1, weather: L.wet ? 'heavy' : 'dry', tod: L.night ? 'night' : 'day', diff: 'normal', wear: 'off', damage: 'real', tyre: L.wet ? 'W' : 'S',
    teams: TEAMS.map(t => Object.assign({}, t)), drivers: DRIVERS.map(d => Object.assign({}, d)), playerId: drv.id };
  APP.weekend = null; APP.challenge = null;
  startSession(cfg);
}
function setupLicense(race, cfg) {
  const L = LICENSES.find(l => l.id === cfg.license); if (!L) return;
  const p = race.player, T = race.T;
  p.tyre = L.wet ? 'W' : 'S'; p.temp = COMPOUNDS[p.tyre].opt; p.tw = p.tw.map(() => p.temp); p.btF = 520; p.btR = 460;
  race.setupRolling(p, L.s0 % T.L, L.v0 / 3.6); p.lap = 1; p.progress = p.s; p.prevS = p.s; p.lapStart = race.time; p.validLap = true;
  if (L.wet) { race.wetSeg.fill(0.9); race.wetness = 0.9; }
  APP.lic = { L, p0: p.progress, t0: race.time, done: false, wall0: 0, dmg0: p.damage, wallHit: false, ref: null };
  APP.ghost = null; if (APP.ghostMesh) { GFX.scene.remove(APP.ghostMesh); APP.ghostMesh = null; }
  try { APP.lic.ref = licRefTimes(L, p.team.id); } catch (e) { APP.lic.ref = null; }
  const r = APP.lic.ref;
  showMsg('🪪 ' + L.name, r ? `🥇 ${fmtT(r[0])} · 🥈 ${fmtT(r[1])} · 🥉 ${fmtT(r[2])}` : L.desc, 4500, '#ffd400');
  radio(L.desc);
}
function licenseTick(race, p) {
  const A = APP.lic; if (!A || A.done || race.state !== 'run') return;
  const L = A.L;
  if (L.noWall && (p.wallT || 0) > A.t0) A.wallHit = true;
  const fail = A.wallHit ? 'Tocaste el muro' : (p.excursion ? 'Te saliste de la pista' : p.retired || p.crippled ? 'Rompiste el auto' : (p.damage - A.dmg0 > 0.15 ? 'Dañaste el auto' : null));
  if (fail) return licenseEnd(race, null, fail);
  if (p.progress - A.p0 >= L.s1 - L.s0) licenseEnd(race, race.time - A.t0, null);
}
function licenseEnd(race, t, fail) {
  const A = APP.lic; A.done = true; const L = A.L, r = A.ref;
  const medal = !fail && r ? (t <= r[0] ? 'gold' : t <= r[1] ? 'silver' : t <= r[2] ? 'bronze' : null) : null;
  const all = LS.get('lic', {}), rank = { gold: 3, silver: 2, bronze: 1 }, improved = medal && (!all[L.id] || rank[medal] > rank[all[L.id]]);
  const hadProto = protoUnlocked();
  if (improved) { all[L.id] = medal; LS.set('lic', all); }
  achEvent('license', { id: L.id, medal });
  APP.state = 'results';
  $('#res-title').innerHTML = `🪪 ${L.name} — ${fail ? '❌ ' + fail : medal ? MEDAL[medal] + ' ' + { gold: 'Oro', silver: 'Plata', bronze: 'Bronce' }[medal] : '⏱ Sin medalla'}`;
  $('#res-body').innerHTML = `<div class="box"><p style="font-size:20px">${fail ? 'La prueba no vale: ' + fail.toLowerCase() + '.' : 'Tu tiempo: <b>' + fmtT(t) + '</b>' + (improved ? ' <span class="mut">(nuevo récord)</span>' : '')}</p>${r ? `<p>🥇 ${fmtT(r[0])} · 🥈 ${fmtT(r[1])} · 🥉 ${fmtT(r[2])}</p>` : ''}<p class="mut">${L.desc}</p>${!hadProto && protoUnlocked() ? '<p style="color:#22c55e;font-weight:800">🎉 ¡Superlicencia! Desbloqueaste los <b>Prototipos del futuro</b> en la carrera de leyendas.</p>' : ''}</div>`;
  const acts = $('#res-actions'); acts.innerHTML = '';
  const btn = (tx, f, cta) => { const b = document.createElement('button'); b.textContent = tx; if (cta) b.className = 'cta'; b.onclick = () => { AUDIO.click(); f(); }; acts.appendChild(b); };
  btn('Licencias', () => { APP.lic = null; goMenu(); setTimeout(() => { show('lic'); renderLicenses(); }, 60); });
  const next = LICENSES[LICENSES.indexOf(L) + 1];
  if (next && medal && (next.lic === L.lic || licDone(L.lic))) btn('Siguiente prueba ▶', () => { APP.lic = null; show(null); startLicense(next); });
  btn('Reintentar ↺', () => { APP.lic = null; show(null); startLicense(L); }, true);
  show('results');
}
function renderLicenses() {
  const el = $('#lic-body'); if (!el) return;
  const box = lic => { const unlocked = lic === 'B' || licDone('B'); return `<div class="box"><h3>${lic === 'B' ? '🪪 Licencia B' : '🎫 Licencia A · Superlicencia'} ${licDone(lic) ? '✅' : ''}</h3>${unlocked ? '' : '<p class="mut">Aprobá la licencia B para habilitarla.</p>'}<div class="lic-list">${LICENSES.filter(l => l.lic === lic).map(l => { const m = licMedal(l.id); return `<div class="lic"><div class="lf">${flagHTML(l.track)}</div><div class="grow"><b>${l.name}</b> ${m ? MEDAL[m] : ''}<div class="mut">${l.desc}</div></div><button data-l="${l.id}" class="${m ? '' : 'cta'}" ${unlocked ? '' : 'disabled'}>${m ? 'Repetir' : 'Hacer'}</button></div>`; }).join('')}</div></div>`; };
  el.innerHTML = `<p class="mut">Pruebas cortas en tramos reales. Con bronce o más en las 8 sacás la <b>Superlicencia</b> y desbloqueás los <b>Prototipos del futuro</b> (más rápidos que los autos actuales) en la carrera de leyendas.${protoUnlocked() ? ' <b style="color:#22c55e">¡Ya los tenés!</b>' : ''}</p><div class="grid2">${box('B')}${box('A')}</div>`;
  el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { AUDIO.init(); AUDIO.click(); startLicense(LICENSES.find(l => l.id === b.dataset.l)); });
}

/* ---------------- DIRECTOR DE EQUIPO ---------------- */
// no manejás: el auto de tu piloto y el de su compañero los maneja la IA y vos das las órdenes desde el muro
function setupDirector(race) {
  const p = race.player; p.autopilot = true; p.director = true;
  const mate = race.cars.find(c => c !== p && c.team.id === p.team.id);
  APP.dir = { cars: [p, mate].filter(Boolean), comp: ['M', 'M'], follow: 0 };
  CAM.mode = 'dir';
  $('#dirpanel').classList.remove('hidden'); document.body.classList.add('director'); APP.dirTowerWas = $('#tower').classList.contains('compact'); $('#tower').classList.add('compact');
  renderDirPanel(race, true);
  setTimeout(() => radio('Estás en el muro. Desde acá decidís las paradas, el ritmo del motor y las órdenes de equipo.'), 1200);
}
function renderDirPanel(race, full) {
  const D = APP.dir, el = $('#dirpanel'); if (!D || !el) return;
  if (full) {
    el.innerHTML = D.cars.map((c, k) => `<div class="dp-car" data-k="${k}"><div class="dp-h"><span class="tb" style="background:${c.team.c1}"></span><b>${c.driver.short}</b> <span class="dp-pos"></span></div><div class="dp-info"></div>
      <div class="dp-btns"><button data-a="box">🔧 Box</button><button data-a="comp">M</button><button data-a="eng">🟡 Normal</button><button data-a="cam">🎥</button></div></div>`).join('') + `<div class="dp-team"><button data-a="swap">🔁 Invertir posiciones</button><button data-a="hold">🤝 Mantener posiciones</button></div>`;
    el.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); AUDIO.click(); dirAction(race, b.dataset.a, +((b.closest('.dp-car') || {}).dataset || {}).k || 0); });
  }
  D.cars.forEach((c, k) => {
    const card = el.querySelector(`.dp-car[data-k="${k}"]`); if (!card) return;
    card.querySelector('.dp-pos').textContent = c.retired ? 'OUT' : 'P' + c.pos;
    const ahead = (race.order || [])[c.pos - 2], gap = ahead ? race.intervalTo(c, ahead) : NaN;
    card.querySelector('.dp-info').innerHTML = `${COMPOUNDS[c.tyre].name} ${Math.round(c.wear * 100)}% · ${c.pits} parada${c.pits === 1 ? '' : 's'}${isFinite(gap) && c.pos > 1 ? ` · a ${gap.toFixed(1)} s de ${ahead.driver.short}` : ''}${c.boxReq ? ' · <b style="color:#ffd400">entra a boxes</b>' : ''}${c.pit ? ' · <b>en boxes</b>' : ''}`;
    card.querySelector('[data-a=comp]').textContent = D.comp[k];
    card.querySelector('[data-a=eng]').textContent = ['🟢 Ahorro', '🟡 Normal', '🔴 Ataque'][c.engOverride == null ? 1 : c.engOverride];
    card.querySelector('[data-a=box]').classList.toggle('on', !!c.boxReq);
    card.classList.toggle('follow', D.follow === k);
  });
}
function dirAction(race, a, k) {
  const D = APP.dir, c = D.cars[k];
  if (a === 'box' && c && !c.retired) { if (c.boxReq) { c.boxReq = null; toast(c.driver.short + ': parada cancelada'); } else { c.boxReq = D.comp[k]; c.dirBox = true; toast(`📢 ${c.driver.short}: box esta vuelta (${COMPOUNDS[D.comp[k]].name})`); radio(`${c.driver.short}, box, box. Ponemos ${COMPOUNDS[D.comp[k]].name.toLowerCase()}.`); } }
  if (a === 'comp') { const L = 'SMHIW'; D.comp[k] = L[(L.indexOf(D.comp[k]) + 1) % 5]; if (c && c.boxReq) c.boxReq = D.comp[k]; }
  if (a === 'eng' && c) { c.engOverride = ((c.engOverride == null ? 1 : c.engOverride) + 1) % 3; c.engMode = c.engOverride; toast(c.driver.short + ': motor ' + ['ahorro', 'normal', 'ataque'][c.engOverride]); }
  if (a === 'cam') { D.follow = k; CAM.mode = CAM.mode === 'dir' ? 'tv' : CAM.mode; CAM.init = false; toast('🎥 Siguiendo a ' + c.driver.short); }
  if (a === 'swap' && D.cars.length === 2) { const [x, y] = D.cars, front = x.progress > y.progress ? x : y, back = front === x ? y : x; front.letBy = back; front.letByUntil = race.time + 25; radio(`${front.driver.short}, dejá pasar a ${back.driver.short}. Es una orden de equipo.`); }
  if (a === 'hold' && D.cars.length === 2) { for (const x of D.cars) x.holdPos = race.time + 60; radio('A los dos: mantengan posiciones, no se peleen entre ustedes.'); }
  renderDirPanel(race);
}
function directorTick(race, dt) {
  const D = APP.dir; if (!D) return;
  if ((D.t = (D.t || 0) + dt) > 0.5) { D.t = 0; renderDirPanel(race); }
  const f = D.cars[D.follow]; if (f && CAM.mode !== 'dir') APP.dirFollow = f; else APP.dirFollow = null;
}
function endDirector() { if (APP.dir && APP.dirTowerWas === false) $('#tower').classList.remove('compact'); APP.dir = null; APP.dirFollow = null; const el = $('#dirpanel'); if (el) el.classList.add('hidden'); document.body.classList.remove('director'); }

/* ---------------- CÓDIGO DE DESAFÍO (link para mandar por WhatsApp) ---------------- */
function b64u(bytes) { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(str) { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
function makeChallengeCode(track) {
  const g = LS.get('ghost_' + track, null); if (!g || !g.f || g.f.length < 10) return null;
  // 10 cuadros por segundo, posiciones cada 10 cm, diferencias de 16 bits
  const fr = []; let last = -1; for (const f of g.f) if (f[0] - last >= 0.099) { fr.push(f); last = f[0]; }
  const n = fr.length, buf = new DataView(new ArrayBuffer(n * 5));
  let px = Math.round(fr[0][1] * 10), pz = Math.round(fr[0][3] * 10), pt = Math.round(fr[0][0] * 100);
  for (let i = 0; i < n; i++) {
    const x = Math.round(fr[i][1] * 10), z = Math.round(fr[i][3] * 10), t = Math.round(fr[i][0] * 100);
    buf.setInt16(i * 5, clamp(x - px, -32768, 32767)); buf.setInt16(i * 5 + 2, clamp(z - pz, -32768, 32767)); buf.setUint8(i * 5 + 4, clamp(t - pt, 0, 255));
    px = x; pz = z; pt = t;
  }
  const head = { v: 1, tr: track, w: QS.weather || 'dry', tod: QS.tod || 'auto', d: QS.driver, who: SET.name, t: Math.round(g.t * 1000) / 1000, x0: Math.round(fr[0][1] * 10), z0: Math.round(fr[0][3] * 10), t0: Math.round(fr[0][0] * 100) };
  return 'F1D1.' + b64u(new TextEncoder().encode(JSON.stringify(head))) + '.' + b64u(new Uint8Array(buf.buffer));
}
function parseChallengeCode(code) {
  code = String(code || '').trim(); const m = code.match(/F1D1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)/); if (!m) throw new Error('formato');
  const H = JSON.parse(new TextDecoder().decode(unb64u(m[1])));
  if (!H || H.v !== 1 || !TRACKS.some(t => t.id === H.tr) || !fin(+H.t)) throw new Error('datos');
  const bin = unb64u(m[2]), dv = new DataView(bin.buffer), n = Math.floor(bin.length / 5); if (n < 10) throw new Error('corto');
  const T = getTrack(H.tr), f = [];
  let x = H.x0, z = H.z0, t = H.t0;
  for (let i = 0; i < n; i++) { x += dv.getInt16(i * 5); z += dv.getInt16(i * 5 + 2); t += dv.getUint8(i * 5 + 4); f.push([t / 100, x / 10, 0, z / 10, 0]); }
  let idx = null;
  for (let i = 0; i < n; i++) { const a = f[i], b = f[Math.min(n - 1, i + 1)], c = f[Math.max(0, i - 1)]; a[4] = Math.atan2(b[1] - c[1], b[3] - c[3]); idx = locate(T, a[1], a[3], idx); a[2] = T.y[idx]; }
  const sm = []; idx = null; for (const a of f) { idx = locate(T, a[1], a[3], idx); sm.push([a[0], idx * DS]); }
  const mono = []; for (const q of sm) { if (q[1] > T.L - 40 && q[0] < 10) continue; if (!mono.length || q[1] >= mono[mono.length - 1][1]) mono.push(q); }
  return { head: H, ghost: { t: +H.t, who: String(H.who || 'Amigo').slice(0, 24), f, s: mono } };
}
function acceptChallenge(code, silent) {
  try {
    const { head: H, ghost } = parseChallengeCode(code);
    LS.set('ghostImp_' + H.tr, ghost);
    Object.assign(QS, { track: H.tr, ghostSrc: 'imp', weather: ['dry', 'cloudy', 'light', 'heavy', 'variable'].includes(H.w) ? H.w : 'dry', tod: H.tod || 'auto' }); if (DRIVERS.some(d => d.id === H.d)) QS.driver = H.d; LS.set('quick', QS);
    APP.codeChal = { who: ghost.who, t: ghost.t, track: H.tr };
    const tn = TRACKS.find(t => t.id === H.tr);
    if (!silent) toast(`🔗 Desafío de ${ghost.who}: ${fmtT(ghost.t)} en ${tn.name}`);
    return H;
  } catch (e) { toast('Ese código de desafío no es válido'); return null; }
}
function shareChallenge(track) {
  const code = makeChallengeCode(track); if (!code) return toast('Primero marcá una vuelta en este circuito');
  const url = location.origin + location.pathname + '#d=' + code, g = LS.get('ghost_' + track, null), tn = TRACKS.find(t => t.id === track);
  const text = `🏎️ Te desafío en F1 - Gran Premio 3D: ${fmtT(g.t)} en ${tn.name}. ¿Me ganás?`;
  const box = $('#modal'); box.classList.remove('hidden');
  box.innerHTML = `<div class="panel small"><h2>🔗 Compartir desafío</h2><p>Mandale este link a un amigo. Al abrirlo, juega contra tu fantasma en las mismas condiciones.</p><textarea class="txt" rows="4" readonly style="font-size:12px">${text}\n${url}</textarea><div class="row2" style="margin-top:10px"><button id="ch-share" class="cta">Compartir</button><button id="ch-copy">Copiar</button></div><button id="ch-close" style="margin-top:8px;width:100%">Cerrar</button></div>`;
  $('#ch-share').onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'Desafío F1', text, url }); else throw 0; } catch (e) { $('#ch-copy').click(); } };
  $('#ch-copy').onclick = async () => { const ta = box.querySelector('textarea'); try { await navigator.clipboard.writeText(ta.value); toast('Copiado'); } catch (e) { ta.select(); document.execCommand && document.execCommand('copy'); toast('Copiado'); } };
  $('#ch-close').onclick = () => box.classList.add('hidden');
}
function pasteChallenge() {
  const box = $('#modal'); box.classList.remove('hidden');
  box.innerHTML = `<div class="panel small"><h2>📥 Desafío de un amigo</h2><p>Pegá acá el link o el código que te mandaron.</p><textarea id="ch-in" class="txt" rows="4" placeholder="https://…#d=F1D1…"></textarea><div class="row2" style="margin-top:10px"><button id="ch-ok" class="cta">Aceptar desafío</button><button id="ch-cancel">Cancelar</button></div></div>`;
  $('#ch-cancel').onclick = () => box.classList.add('hidden');
  $('#ch-ok').onclick = () => { if (acceptChallenge($('#ch-in').value)) { box.classList.add('hidden'); openSetup('tt'); } };
}
// link abierto con #d=…: preguntar si acepta el desafío
function checkChallengeLink() {
  const h = location.hash || ''; if (!h.startsWith('#d=')) return;
  const code = decodeURIComponent(h.slice(3)); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
  let P; try { P = parseChallengeCode(code); } catch (e) { return toast('El link de desafío está incompleto'); }
  const tn = TRACKS.find(t => t.id === P.head.tr), box = $('#modal'); box.classList.remove('hidden');
  box.innerHTML = `<div class="panel small"><h2>🔗 ¡Te desafiaron!</h2><p><b>${P.ghost.who.replace(/[<>&]/g, '')}</b> marcó <b>${fmtT(P.ghost.t)}</b> en ${flagHTML(P.head.tr)} ${tn.name}.</p><p class="mut">Vas a correr una contrarreloj contra su fantasma, en las mismas condiciones.</p><div class="row2"><button id="ch-go" class="cta">Aceptar ▶</button><button id="ch-no">Ahora no</button></div></div>`;
  $('#ch-no').onclick = () => box.classList.add('hidden');
  $('#ch-go').onclick = () => { AUDIO.init(); AUDIO.click(); box.classList.add('hidden'); if (acceptChallenge(code, true)) openSetup('tt'); };
}

/* ---------------- TELEMETRÍA ---------------- */
var TEL = { cur: [], last: null, best: null, acc: 0, lapT: 0 };
function telReset() { TEL.cur = []; TEL.last = null; TEL.best = null; TEL.acc = 0; }
function telRecord(race, p, dt) {
  if (race.state !== 'run' || !p || p.lap < 1 || p.pit) return;
  TEL.acc += dt; if (TEL.acc < 0.05) return; TEL.acc = 0;
  TEL.cur.push([Math.round(p.s), Math.round(p.speed * 3.6), Math.round(p.throttle * 100), Math.round(p.brake * 100), Math.round((race.time - p.lapStart) * 1000) / 1000]);
}
function telLap(race, e) {
  const lap = { t: e.t, n: e.lap, d: TEL.cur.filter(x => x[0] < race.T.L * 0.98 || x[4] > 5) };
  TEL.cur = [];
  if (lap.d.length < 20) return;
  TEL.last = lap; if (e.valid !== false && (!TEL.best || e.t < TEL.best.t)) TEL.best = lap;
}
function openTelemetry() {
  const race = APP.race; if (!race) return;
  const box = $('#modal'); box.classList.remove('hidden');
  const A = TEL.last, B = TEL.best && TEL.best !== TEL.last ? TEL.best : null;
  if (!A) { box.innerHTML = `<div class="panel small"><h2>📈 Telemetría</h2><p>Completá una vuelta para ver tus datos.</p><button id="tl-x" class="cta">Cerrar</button></div>`; $('#tl-x').onclick = () => box.classList.add('hidden'); return; }
  achEvent('tel');
  box.innerHTML = `<div class="panel wide tel"><h2>📈 Telemetría · vuelta ${A.n} (${fmtT(A.t)})${B ? ` vs mejor vuelta (${fmtT(B.t)})` : ''}</h2><canvas id="tl-c" width="1000" height="420"></canvas>
    <div class="mut" style="font-size:12px"><span style="color:#ffd400">━ esta vuelta</span>${B ? ' · <span style="color:#c084fc">━ tu mejor vuelta</span> · abajo: diferencia acumulada (arriba de la línea = perdiendo tiempo)' : ''} · franjas: <span style="color:#22c55e">acelerador</span> / <span style="color:#ef4444">freno</span></div><button id="tl-x" class="cta" style="margin-top:8px">Cerrar</button></div>`;
  $('#tl-x').onclick = () => box.classList.add('hidden');
  const cv = $('#tl-c'), g = cv.getContext('2d'), W = cv.width, H = cv.height, L = race.T.L;
  g.fillStyle = '#0d1017'; g.fillRect(0, 0, W, H);
  const X = s => 40 + s / L * (W - 50), sp = { top: 10, h: 230 }, dl = { top: 260, h: 90 }, pd = { top: 362, h: 50 };
  const vmax = Math.max(...A.d.map(x => x[1]), ...(B ? B.d.map(x => x[1]) : [0]), 100);
  const Y = v => sp.top + sp.h - v / vmax * sp.h;
  g.strokeStyle = '#222836'; g.fillStyle = '#7b8496'; g.font = '11px sans-serif';
  for (let v = 0; v <= vmax; v += 50) { g.beginPath(); g.moveTo(40, Y(v)); g.lineTo(W - 10, Y(v)); g.stroke(); g.fillText(v, 6, Y(v) + 4); }
  for (const k of [1, 2]) { g.strokeStyle = '#39404f'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(L * k / 3), sp.top); g.lineTo(X(L * k / 3), pd.top + pd.h); g.stroke(); g.setLineDash([]); g.fillText('S' + (k + 1), X(L * k / 3) + 4, sp.top + 12); }
  g.fillText('S1', X(0) + 4, sp.top + 12);
  for (const c of race.T.corners) { g.fillStyle = '#3a4152'; g.fillRect(X(c.s) - 0.5, sp.top + sp.h - 4, 1, 4); }
  const line = (d, col) => { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); d.forEach((x, i) => { i ? g.lineTo(X(x[0]), Y(x[1])) : g.moveTo(X(x[0]), Y(x[1])); }); g.stroke(); g.lineWidth = 1; };
  if (B) line(B.d, '#c084fc'); line(A.d, '#ffd400');
  // diferencia acumulada contra la mejor vuelta
  if (B) {
    const tAt = (d, s) => { let lo = 0, hi = d.length - 1; if (s <= d[0][0]) return d[0][4]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m][0] <= s) lo = m; else hi = m; } const a = d[lo], b = d[hi]; return a[4] + (b[4] - a[4]) * clamp((s - a[0]) / Math.max(1, b[0] - a[0]), 0, 1); };
    const pts = []; for (let s = 0; s < L; s += L / 300) pts.push([s, tAt(A.d, s) - tAt(B.d, s)]);
    const m = Math.max(0.3, ...pts.map(p => Math.abs(p[1]))), DY = v => dl.top + dl.h / 2 - v / m * dl.h / 2;
    g.strokeStyle = '#39404f'; g.beginPath(); g.moveTo(40, DY(0)); g.lineTo(W - 10, DY(0)); g.stroke();
    g.strokeStyle = '#4ade80'; g.lineWidth = 2; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), DY(p[1])) : g.moveTo(X(p[0]), DY(p[1]))); g.stroke(); g.lineWidth = 1;
    g.fillStyle = '#7b8496'; g.fillText('+' + m.toFixed(2) + ' s', 2, dl.top + 10); g.fillText('-' + m.toFixed(2) + ' s', 2, dl.top + dl.h);
  }
  // pedales
  for (let i = 1; i < A.d.length; i++) { const a = A.d[i - 1], b = A.d[i], x0 = X(a[0]), w = Math.max(1, X(b[0]) - x0); if (b[0] < a[0]) continue;
    g.fillStyle = `rgba(34,197,94,${b[2] / 100})`; g.fillRect(x0, pd.top, w, pd.h / 2 - 2); g.fillStyle = `rgba(239,68,68,${b[3] / 100})`; g.fillRect(x0, pd.top + pd.h / 2, w, pd.h / 2 - 2); }
}

/* ---------------- EDITOR DE BOTONES TÁCTILES ---------------- */
var TEDIT = { on: false, sel: null };
var TEDIT_IDS = ['#t-gas', '#t-brake', '#t-left', '#t-right', '#t-slide', '#touch .ttop'];
function applyTouchLayout() {
  const L = SET.touchLayout || {};
  for (const id of TEDIT_IDS) { const el = document.querySelector(id); if (!el) continue; const v = L[id]; el.style.translate = v ? `${v.dx}px ${v.dy}px` : ''; el.style.scale = v && v.s !== 1 ? String(v.s) : ''; }
}
function openTouchEditor() {
  if (TEDIT.on) return; TEDIT.on = true; TEDIT.sel = null;
  SET.touchLayout = SET.touchLayout || {};
  const hud = $('#hud'); TEDIT.hudWasHidden = hud.classList.contains('hidden'); hud.classList.remove('hidden'); hud.classList.add('tedit');
  $('#touch').classList.remove('hidden'); show(null);
  const bar = document.createElement('div'); bar.id = 'tedit-bar';
  bar.innerHTML = `<b>✋ Arrastrá los botones · tocá uno para cambiar el tamaño</b><input id="te-size" type="range" min="0.6" max="1.6" step="0.05" value="1" disabled><button id="te-reset">Restablecer</button><button id="te-ok" class="cta">Listo</button>`;
  document.body.appendChild(bar);
  const size = $('#te-size');
  const pick = el => { TEDIT_IDS.forEach(id => { const e = document.querySelector(id); e && e.classList.remove('te-sel'); }); TEDIT.sel = el; if (!el) return; el.classList.add('te-sel'); const v = SET.touchLayout[el.dataset.teid] || { s: 1 }; size.disabled = false; size.value = v.s || 1; };
  TEDIT_IDS.forEach(id => { const el = document.querySelector(id); if (el) { el.dataset.teid = id; el.classList.add('te-edit'); } });
  let drag = null;
  TEDIT.down = e => { const el = e.target.closest('.te-edit'); if (!el) return; e.preventDefault(); e.stopPropagation(); pick(el); const v = SET.touchLayout[el.dataset.teid] || { dx: 0, dy: 0, s: 1 }; drag = { el, id: el.dataset.teid, x: e.clientX, y: e.clientY, dx: v.dx || 0, dy: v.dy || 0, s: v.s || 1, pid: e.pointerId }; };
  TEDIT.move = e => { if (!drag || e.pointerId !== drag.pid) return; e.preventDefault(); e.stopPropagation(); const v = { dx: Math.round(drag.dx + e.clientX - drag.x), dy: Math.round(drag.dy + e.clientY - drag.y), s: drag.s }; SET.touchLayout[drag.id] = v; applyTouchLayout(); };
  TEDIT.up = e => { if (drag && e.pointerId === drag.pid) { drag = null; saveSettings(); } };
  const T = $('#touch'); T.addEventListener('pointerdown', TEDIT.down, true); addEventListener('pointermove', TEDIT.move, true); addEventListener('pointerup', TEDIT.up, true);
  size.oninput = () => { if (!TEDIT.sel) return; const id = TEDIT.sel.dataset.teid, v = SET.touchLayout[id] || { dx: 0, dy: 0, s: 1 }; v.s = +size.value; SET.touchLayout[id] = v; applyTouchLayout(); saveSettings(); };
  $('#te-reset').onclick = () => { SET.touchLayout = {}; saveSettings(); applyTouchLayout(); pick(null); size.disabled = true; };
  $('#te-ok').onclick = () => closeTouchEditor();
}
function closeTouchEditor() {
  if (!TEDIT.on) return; TEDIT.on = false;
  const T = $('#touch'); T.removeEventListener('pointerdown', TEDIT.down, true); removeEventListener('pointermove', TEDIT.move, true); removeEventListener('pointerup', TEDIT.up, true);
  TEDIT_IDS.forEach(id => { const el = document.querySelector(id); if (el) el.classList.remove('te-edit', 'te-sel'); });
  const hud = $('#hud'); hud.classList.remove('tedit'); if (TEDIT.hudWasHidden) hud.classList.add('hidden');
  if (!IS_TOUCH) T.classList.add('hidden');
  const b = $('#tedit-bar'); if (b) b.remove();
  saveSettings(); APP.settingsBack = 'menu'; renderSettings(); show('settings');
}
