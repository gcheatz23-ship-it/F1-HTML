'use strict';
/* =========================================================================
   DATOS: equipos, pilotos, circuitos, neumáticos, puntos
   ========================================================================= */
const TEAMS = [
  { id:'mcl', pe:93, pa:97, pc:95, name:'McLaren',      short:'MCL', c1:'#ff8000', c2:'#111111', c3:'#47c7fc', perf:95, budget:140, rep:92 },
  { id:'fer', pe:93, pa:90, pc:91, name:'Ferrari',      short:'FER', c1:'#dc0000', c2:'#ffe800', c3:'#111111', perf:91, budget:150, rep:96 },
  { id:'rbr', pe:91, pa:94, pc:90, name:'Red Bull',     short:'RBR', c1:'#16224f', c2:'#e8002d', c3:'#ffcc00', perf:92, budget:145, rep:94 },
  { id:'mer', pe:95, pa:89, pc:90, name:'Mercedes',     short:'MER', c1:'#9aa3a8', c2:'#00d2be', c3:'#111111', perf:91, budget:150, rep:93 },
  { id:'ast', pe:84, pa:81, pc:82, name:'Aston Martin', short:'AMR', c1:'#00594f', c2:'#cedc00', c3:'#111111', perf:82, budget:120, rep:80 },
  { id:'alp', pe:76, pa:81, pc:80, name:'Alpine',       short:'ALP', c1:'#0067c6', c2:'#ff87bc', c3:'#ffffff', perf:79, budget:105, rep:72 },
  { id:'wil', pe:85, pa:83, pc:84, name:'Williams',     short:'WIL', c1:'#00a0de', c2:'#041e42', c3:'#ffffff', perf:84, budget:100, rep:74 },
  { id:'rb', pe:82, pa:84, pc:83,  name:'Racing Bulls', short:'RB',  c1:'#e9ecf2', c2:'#1634cc', c3:'#e8002d', perf:83, budget:95,  rep:70 },
  { id:'haa', pe:82, pa:80, pc:81, name:'Haas',         short:'HAA', c1:'#e6e6e6', c2:'#b6000b', c3:'#222222', perf:81, budget:85,  rep:66 },
  { id:'sau', pe:79, pa:81, pc:80, name:'Sauber',       short:'SAU', c1:'#2a2a2a', c2:'#52e252', c3:'#ffffff', perf:80, budget:90,  rep:64 },
];

// skill 0-100 (ritmo), agr = agresividad 0-1, cons = consistencia 0-1
const DRIVERS = [
  { id:'ver', name:'Max Verstappen',    short:'Verstappen', num:1,  team:'rbr', skill:97, agr:0.85, cons:0.95, nat:'NED', age:28 },
  { id:'tsu', name:'Yuki Tsunoda',      short:'Tsunoda',    num:22, team:'rbr', skill:84, agr:0.70, cons:0.80, nat:'JPN', age:25 },
  { id:'nor', name:'Lando Norris',      short:'Norris',     num:4,  team:'mcl', skill:93, agr:0.65, cons:0.88, nat:'GBR', age:26 },
  { id:'pia', name:'Oscar Piastri',     short:'Piastri',    num:81, team:'mcl', skill:93, agr:0.60, cons:0.92, nat:'AUS', age:25 },
  { id:'lec', name:'Charles Leclerc',   short:'Leclerc',    num:16, team:'fer', skill:93, agr:0.70, cons:0.86, nat:'MON', age:28 },
  { id:'ham', name:'Lewis Hamilton',    short:'Hamilton',   num:44, team:'fer', skill:90, agr:0.60, cons:0.90, nat:'GBR', age:40 },
  { id:'rus', name:'George Russell',    short:'Russell',    num:63, team:'mer', skill:91, agr:0.65, cons:0.90, nat:'GBR', age:27 },
  { id:'ant', name:'Kimi Antonelli',    short:'Antonelli',  num:12, team:'mer', skill:85, agr:0.70, cons:0.78, nat:'ITA', age:19 },
  { id:'alo', name:'Fernando Alonso',   short:'Alonso',     num:14, team:'ast', skill:90, agr:0.80, cons:0.94, nat:'ESP', age:44 },
  { id:'str', name:'Lance Stroll',      short:'Stroll',     num:18, team:'ast', skill:80, agr:0.55, cons:0.75, nat:'CAN', age:27 },
  { id:'gas', name:'Pierre Gasly',      short:'Gasly',      num:10, team:'alp', skill:85, agr:0.60, cons:0.85, nat:'FRA', age:29 },
  { id:'col', name:'Franco Colapinto',  short:'Colapinto',  num:43, team:'alp', skill:80, agr:0.75, cons:0.76, nat:'ARG', age:22 },
  { id:'alb', name:'Alexander Albon',   short:'Albon',      num:23, team:'wil', skill:86, agr:0.55, cons:0.88, nat:'THA', age:29 },
  { id:'sai', name:'Carlos Sainz',      short:'Sainz',      num:55, team:'wil', skill:88, agr:0.62, cons:0.90, nat:'ESP', age:31 },
  { id:'law', name:'Liam Lawson',       short:'Lawson',     num:30, team:'rb',  skill:82, agr:0.78, cons:0.78, nat:'NZL', age:23 },
  { id:'had', name:'Isack Hadjar',      short:'Hadjar',     num:6,  team:'rb',  skill:83, agr:0.70, cons:0.80, nat:'FRA', age:21 },
  { id:'oco', name:'Esteban Ocon',      short:'Ocon',       num:31, team:'haa', skill:84, agr:0.72, cons:0.84, nat:'FRA', age:29 },
  { id:'bea', name:'Oliver Bearman',    short:'Bearman',    num:87, team:'haa', skill:82, agr:0.66, cons:0.80, nat:'GBR', age:20 },
  { id:'hul', name:'Nico Hülkenberg',   short:'Hülkenberg', num:27, team:'sau', skill:85, agr:0.55, cons:0.90, nat:'GER', age:38 },
  { id:'bor', name:'Gabriel Bortoleto', short:'Bortoleto',  num:5,  team:'sau', skill:81, agr:0.60, cons:0.80, nat:'BRA', age:21 },
];
// Pilotos libres / de F2 para el mercado de fichajes
const FREE_AGENTS = [
  { id:'f2a', name:'Mateo Ríos',        short:'Ríos',       num:28, skill:79, agr:0.70, cons:0.75, nat:'ARG', age:20, salary:2 },
  { id:'f2b', name:'Lucas Brenner',     short:'Brenner',    num:34, skill:78, agr:0.60, cons:0.80, nat:'GER', age:21, salary:2 },
  { id:'f2c', name:'Hugo Laurent',      short:'Laurent',    num:21, skill:80, agr:0.65, cons:0.78, nat:'FRA', age:22, salary:3 },
  { id:'f2d', name:'Kenji Morita',      short:'Morita',     num:9,  skill:77, agr:0.55, cons:0.82, nat:'JPN', age:19, salary:1.5 },
  { id:'f2e', name:'Tomás Herrera',     short:'Herrera',    num:47, skill:81, agr:0.75, cons:0.74, nat:'MEX', age:23, salary:3.5 },
  { id:'f2f', name:'Jack Doohan',       short:'Doohan',     num:7,  skill:79, agr:0.65, cons:0.76, nat:'AUS', age:22, salary:2.5 },
  { id:'f2g', name:'Valtteri Bottas',   short:'Bottas',     num:77, skill:84, agr:0.45, cons:0.90, nat:'FIN', age:36, salary:5 },
  { id:'f2h', name:'Sergio Pérez',      short:'Pérez',      num:11, skill:84, agr:0.60, cons:0.82, nat:'MEX', age:35, salary:6 },
];

// Neumáticos: mu = agarre base; life = fracción de la carrera que dura (desgaste "acelerado")
// opt = temperatura ideal
const COMPOUNDS = {
  S: { id:'S', name:'Blando',     color:'#ff2a2a', mu:1.80, life:0.42, wearK:1.55, opt:95,  wet:false },
  M: { id:'M', name:'Medio',      color:'#ffd400', mu:1.73, life:0.62, wearK:1.00, opt:100, wet:false },
  H: { id:'H', name:'Duro',       color:'#f2f2f2', mu:1.66, life:0.90, wearK:0.68, opt:108, wet:false },
  I: { id:'I', name:'Intermedio', color:'#2fd24a', mu:1.50, life:0.70, wearK:1.10, opt:75,  wet:true  },
  W: { id:'W', name:'Lluvia',     color:'#2f8cff', mu:1.38, life:0.80, wearK:0.90, opt:60,  wet:true  },
};

const POINTS = [25,18,15,12,10,8,6,4,2,1];

/* Circuitos REALES: el trazado sale de TRACK_PTS (datos geográficos); acá van los datos de ambiente.
   urban = circuito callejero/semiurbano: edificios, veredas, faroles, skyline en vez de montañas. */
const TRACKS = [
  { id:'aus', name:'Albert Park', gp:'Gran Premio de Australia', city:'Melbourne', flag:'🇦🇺', width:14, elev:4, runoff:9, ground:'#4f8f3a', sky:'clear', park:true },
  { id:'chn', name:'Shanghai International Circuit', gp:'Gran Premio de China', city:'Shanghái', flag:'🇨🇳', width:15, elev:3, runoff:14, ground:'#5a8f45', sky:'cloudy' },
  { id:'jpn', name:'Suzuka', gp:'Gran Premio de Japón', city:'Suzuka', flag:'🇯🇵', width:13, elev:18, runoff:10, ground:'#47863c', sky:'cloudy' },
  { id:'bhr', name:'Bahrain International Circuit', gp:'Gran Premio de Baréin', city:'Sakhir', flag:'🇧🇭', width:15, elev:5, runoff:14, ground:'#c9a96e', sky:'desert', night:true, desert:true },
  { id:'sau', name:'Jeddah Corniche Circuit', gp:'Gran Premio de Arabia Saudita', city:'Yeda', flag:'🇸🇦', width:12, elev:2, runoff:3, street:true, night:true, desert:true, ground:'#cdb68a', sky:'desert',
    urban:{ h:[12,70], rows:2, palms:true, look:'modern' } },
  { id:'mia', name:'Miami International Autodrome', gp:'Gran Premio de Miami', city:'Miami', flag:'🇺🇸', width:14, elev:2, runoff:5, street:true, ground:'#4f9a45', sky:'clear',
    urban:{ h:[8,30], rows:2, palms:true, look:'modern', landmark:'stadium' } },
  { id:'can', name:'Circuit Gilles Villeneuve', gp:'Gran Premio de Canadá', city:'Montreal', flag:'🇨🇦', width:13, elev:2, runoff:4, ground:'#46863a', sky:'clear', park:true },
  { id:'mon', name:'Circuit de Monaco', gp:'Gran Premio de Mónaco', city:'Montecarlo', flag:'🇲🇨', width:11, elev:30, runoff:2, street:true, ground:'#7b7f74', sky:'clear',
    urban:{ h:[15,60], rows:4, palms:true, look:'classic', landmark:'harbour' } },
  { id:'esp', name:'Circuit de Barcelona-Catalunya', gp:'Gran Premio de Barcelona', city:'Montmeló', flag:'🇪🇸', width:14, elev:12, runoff:12, ground:'#6d8f45', sky:'clear' },
  { id:'aut', name:'Red Bull Ring', gp:'Gran Premio de Austria', city:'Spielberg', flag:'🇦🇹', width:14, elev:32, runoff:12, ground:'#3f8a35', sky:'clear' },
  { id:'gbr', name:'Silverstone', gp:'Gran Premio de Gran Bretaña', city:'Silverstone', flag:'🇬🇧', width:15, elev:4, runoff:14, ground:'#3f7f35', sky:'cloudy' },
  { id:'bel', name:'Spa-Francorchamps', gp:'Gran Premio de Bélgica', city:'Stavelot', flag:'🇧🇪', width:14, elev:38, runoff:12, ground:'#3a7f30', sky:'cloudy' },
  { id:'hun', name:'Hungaroring', gp:'Gran Premio de Hungría', city:'Budapest', flag:'🇭🇺', width:13, elev:12, runoff:9, ground:'#5f8f3f', sky:'clear' },
  { id:'ned', name:'Zandvoort', gp:'Gran Premio de Países Bajos', city:'Zandvoort', flag:'🇳🇱', width:13, elev:14, runoff:8, ground:'#8a9a60', sky:'cloudy' },
  { id:'ita', name:'Autodromo Nazionale Monza', gp:'Gran Premio de Italia', city:'Monza', flag:'🇮🇹', width:14, elev:3, runoff:10, ground:'#4b8a34', sky:'clear', park:true },
  { id:'mad', name:'Madring', gp:'Gran Premio de España', city:'Madrid', flag:'🇪🇸', width:13, elev:8, runoff:4, street:true, ground:'#8a8f75', sky:'clear',
    urban:{ h:[10,45], rows:2, palms:false, look:'modern' } },
  { id:'aze', name:'Baku City Circuit', gp:'Gran Premio de Azerbaiyán', city:'Bakú', flag:'🇦🇿', width:12, elev:10, runoff:3, street:true, ground:'#8a8576', sky:'clear',
    urban:{ h:[14,55], rows:3, palms:false, look:'classic', landmark:'flame' } },
  { id:'sgp', name:'Marina Bay', gp:'Gran Premio de Singapur', city:'Singapur', flag:'🇸🇬', width:12, elev:2, runoff:3, street:true, night:true, ground:'#6f7a70', sky:'cloudy',
    urban:{ h:[20,110], rows:3, palms:true, look:'modern', landmark:'wheel' } },
  { id:'usa', name:'Circuit of the Americas', gp:'Gran Premio de Estados Unidos', city:'Austin', flag:'🇺🇸', width:15, elev:26, runoff:14, ground:'#7a8f45', sky:'clear' },
  { id:'mex', name:'Autódromo Hermanos Rodríguez', gp:'Gran Premio de la Ciudad de México', city:'Ciudad de México', flag:'🇲🇽', width:14, elev:4, runoff:10, ground:'#5f8f3a', sky:'clear' },
  { id:'bra', name:'Interlagos', gp:'Gran Premio de São Paulo', city:'São Paulo', flag:'🇧🇷', width:14, elev:28, runoff:8, ground:'#4a8a3c', sky:'cloudy' },
  { id:'lvg', name:'Las Vegas Strip Circuit', gp:'Gran Premio de Las Vegas', city:'Las Vegas', flag:'🇺🇸', width:14, elev:1, runoff:4, street:true, night:true, desert:true, ground:'#8c8578', sky:'desert',
    urban:{ h:[25,160], rows:3, palms:true, look:'neon', landmark:'sphere' } },
  { id:'qat', name:'Lusail International Circuit', gp:'Gran Premio de Catar', city:'Lusail', flag:'🇶🇦', width:15, elev:3, runoff:16, desert:true, night:true, ground:'#cbb27e', sky:'desert' },
  { id:'abu', name:'Yas Marina', gp:'Gran Premio de Abu Dabi', city:'Abu Dabi', flag:'🇦🇪', width:15, elev:3, runoff:12, desert:true, night:true, ground:'#c9b07c', sky:'desert' },
  { id:'por', name:'Autódromo do Algarve', gp:'Gran Premio de Portugal', city:'Portimão', flag:'🇵🇹', width:14, elev:30, runoff:12, ground:'#7f9050', sky:'clear' },
  { id:'arg', name:'Autódromo Oscar y Juan Gálvez', gp:'Gran Premio de Argentina', city:'Buenos Aires', flag:'🇦🇷', width:14, elev:3, runoff:9, ground:'#4f8f3a', sky:'clear', park:true },
];
TRACKS.forEach(t => { t.pts = TRACK_PTS[t.id]; t.real = true; t.scale = 1; });
// orden real del calendario para el modo carrera (Argentina queda como carrera extra)
const CALENDAR_ORDER = ['aus','chn','jpn','bhr','sau','mia','can','mon','esp','aut','gbr','bel','hun','ned','ita','mad','aze','sgp','usa','mex','bra','lvg','qat','abu','por','arg'];

// OVR del auto: motor 35% · aerodinámica 40% · chasis 25%
function carOVR(t) { const e = t.pe != null ? t.pe : t.perf, a = t.pa != null ? t.pa : t.perf, c = t.pc != null ? t.pc : t.perf; return Math.round(e * 0.35 + a * 0.4 + c * 0.25); }

// Carrera de leyendas: equipos y pilotos INVENTADOS de otras épocas
const LEGEND_NAMES = ['Ramón Etcheverry', 'Tomás Galván', 'Hugo Kessler', 'Pierre Lamarque', 'Niko Virtanen', 'Dario Ferraz', 'Alain Rousseau', 'Kenji Morimoto', 'Bruno Vasconcelos', 'Erik Lindqvist',
  'Marco Pellegrini', 'Owen Fairbanks', 'Rolf Hartmann', 'Luis Medrano', 'Jack Pemberton', 'Henri Duval', 'Sandro Ricci', 'Victor Amaral', 'Colin Ashford', 'Mateo Larrañaga'];
const ERA_TEAMS = [
  ['rossa', 'Rossa Veloce', 'RVE', '#c1121f', '#f1c40f', '#ffffff'], ['verde', 'Verde Británico', 'VBR', '#0b5d3b', '#f4f1de', '#c9a227'], ['azur', 'Azur Racing', 'AZR', '#1d4ed8', '#ffffff', '#111111'],
  ['argento', 'Argento', 'ARG', '#b8bcc2', '#111111', '#00a19c'], ['tango', 'Tango Motors', 'TNG', '#74acdf', '#ffffff', '#f6b40e'], ['oro', 'Oro Negro', 'ORN', '#111111', '#d4af37', '#ffffff'],
  ['nord', 'Nordwind', 'NRD', '#f2f2f2', '#c1121f', '#1d3557'], ['pampa', 'Pampa Corse', 'PMP', '#f77f00', '#003049', '#ffffff'], ['kestrel', 'Kestrel', 'KST', '#5a189a', '#ffbe0b', '#ffffff'], ['aurora', 'Aurora', 'AUR', '#00b4d8', '#ff006e', '#ffffff'],
];
const ERAS = {
  '60s': { name: 'Leyendas de los 60', perf: { aero: 0.32, power: 0.8, grip: 0.87 }, lapK: 1.42 },
  '80s': { name: 'Turbo de los 80', perf: { aero: 0.75, power: 1.12, grip: 0.9 }, lapK: 1.21 },
  '90s': { name: 'V10 de los 90', perf: { aero: 0.88, power: 0.97, grip: 0.9 }, lapK: 1.17 },
  // se desbloquea con la Superlicencia: los autos actuales, pero más livianos y con más carga
  proto: { name: 'Prototipos del futuro', perf: { aero: 1.1, power: 1.08, grip: 1.06 }, lapK: 0.92 },
};
function eraField(era, playerDrv, playerTeamIdx) {
  const teams = ERA_TEAMS.map(([id, name, short, c1, c2, c3], k) => ({ id: era + '_' + id, era, name, short, c1, c2, c3, perf: 92 - k * 1.6 + ((k * 7) % 3), pe: null, pa: null, pc: null, reliability: 0.75, pitCrew: 0.5 }));
  teams.forEach(t => { t.pe = t.pa = t.pc = Math.round(t.perf); });
  const drivers = LEGEND_NAMES.map((n, k) => ({ id: 'leg' + k, name: n, short: n.split(' ').slice(-1)[0], num: [1, 2, 5, 7, 8, 11, 12, 15, 17, 19, 20, 22, 23, 25, 27, 28, 30, 33, 36, 40][k], team: teams[k >> 1].id, skill: 94 - (k >> 1) * 1.3 - (k % 2) * 1.5, agr: 0.6 + (k % 3) * 0.1, cons: 0.8 + (k % 4) * 0.04, nat: '', age: 30 }));
  const ti = clamp(playerTeamIdx, 0, teams.length - 1), seat = drivers.findIndex(x => x.team === teams[ti].id);
  drivers[seat] = Object.assign({}, playerDrv, { team: teams[ti].id });
  return { teams, drivers };
}
