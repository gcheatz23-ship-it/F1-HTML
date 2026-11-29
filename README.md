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
- Teclado, joystick o pantalla táctil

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
