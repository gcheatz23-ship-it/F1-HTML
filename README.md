# F1 – Gran Premio 3D

Juego de Fórmula 1 en 3D que corre directo en el navegador, sin instalar nada.

## 🎮 Jugar

**👉 https://gcheatz23-ship-it.github.io/F1-HTML/**

Funciona en computadora y en celular (en iPhone, abrilo desde Safari; se puede agregar a la pantalla de inicio).

## Qué incluye

- 26 circuitos con trazado real, de día y de noche
- Neumáticos, combustible, ERS, DRS, boxes, daños, Safety Car, VSC y bandera roja
- Clima dinámico: lluvia parcial, charcos y viento
- Modo carrera como piloto o dueño de escudería
- Carrera rápida, fin de semana completo, escenarios, contrarreloj y entrenamiento de frenada
- Repeticiones, modo foto y cámaras de TV
- Teclado, joystick o pantalla táctil (con botones que se pueden mover y agrandar)
- **Online con amigos** con un código de sala, sin pagar servidores
- Licencias de piloto, director de equipo, logros y estadísticas
- Largada con embrague, pit stop interactivo y telemetría de cada vuelta
- Desafíos por link: mandale tu vuelta a un amigo para que intente ganarle a tu fantasma

## 🌐 Online

1. Uno entra a **Online → Crear sala** y recibe un código.
2. Los demás entran a **Online → Unirse** y ponen ese código.
3. El que creó la sala elige el circuito y larga.

Pueden jugar hasta 8 personas, con o sin autos de la IA.

- **Sin servidor:** el que crea la sala hace de host desde su propio celular o compu, que tiene que quedar prendido durante la carrera. La conexión inicial usa el servicio gratuito de [PeerJS](https://peerjs.com) para que los jugadores se encuentren; después, los datos van directo entre los dispositivos.
- **100% en tu casa:** si preferís que no pase nada por internet, prendé el servidor local de la carpeta [`server/`](server/LEEME.md) en una compu y abran el juego desde la dirección que muestra.

## Controles (teclado)

| Acción | Tecla |
|---|---|
| Acelerar / frenar | W / S o ↑ / ↓ |
| Girar | A / D o ← / → |
| DRS | Espacio |
| ERS overtake | Shift |
| Pedir box | P |
| Cambiar cámara | C |
| Modo de motor | F |
| Modo de ERS | G |
| Modo foto | H |
| Repetición instantánea | X |
| Pausa | Esc |

Todos los controles se pueden cambiar en el menú **Controles**.

## Código

El juego está separado en módulos dentro de `src/` (simulación, gráficos, ambiente, sonido, interfaz). Para armar `index.html` después de un cambio:

```
python3 build.py
```

Los cambios de cada versión están en [CHANGELOG.md](CHANGELOG.md).

## Créditos

- Trazados de circuitos: [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT)
- Motor 3D: [three.js](https://threejs.org) (MIT)

*Fan game no oficial, sin relación con la Fórmula 1, la FIA ni los equipos.*
