// Servidor local de F1 - Gran Premio 3D
// Sirve el juego y la conexión entre jugadores dentro de tu red (Wi-Fi o cable).
// No usa ningún servicio de internet: todo queda entre los dispositivos de tu casa.
const express = require('express');
const { ExpressPeerServer } = require('peer');
const path = require('path');
const fs = require('fs');
const os = require('os');

const PORT = +process.env.PORT || 8080;
const ROOT = path.join(__dirname, '..');
const LIB = path.join(__dirname, 'node_modules', 'peerjs', 'dist', 'peerjs.min.js');

if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
  console.error('No encuentro index.html. Dejá la carpeta "server" adentro de la carpeta del juego.');
  process.exit(1);
}

const app = express();
// el juego pregunta por este archivo para saber que está en el servidor local
app.get('/f1-servidor.json', (req, res) => res.json({ peerPath: '/peerjs', nombre: 'Servidor local' }));
app.get('/peerjs.min.js', (req, res) => res.sendFile(LIB));
app.use(express.static(ROOT, { index: 'index.html', dotfiles: 'ignore' }));

const server = app.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log('\n  🏁 Servidor de F1 - Gran Premio 3D andando\n');
  console.log('  En esta compu:          http://localhost:' + PORT);
  for (const ip of ips) console.log('  En los celus y compus de tu Wi-Fi:  http://' + ip + ':' + PORT);
  console.log('\n  Todos tienen que abrir esa dirección (no la de GitHub) y entrar a "Online".');
  console.log('  Para apagarlo: cerrá esta ventana o apretá Ctrl+C.\n');
});
server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.error('El puerto ' + PORT + ' está ocupado. Probá con otro: PORT=8090 npm start');
  else console.error(e);
  process.exit(1);
});
const peer = ExpressPeerServer(server, { path: '/', allow_discovery: false });
app.use('/peerjs', peer);
peer.on('connection', c => console.log('  + conectado', c.getId().slice(0, 18)));
peer.on('disconnect', c => console.log('  - desconectado', c.getId().slice(0, 18)));
