# Registro de cambios

Todas las versiones publicadas del juego. Las más nuevas, arriba.

## v1.1 — Celular en horizontal

### Arreglos
- **Menú principal cortado en el celular.** En horizontal, con las barras de Safari, la pantalla queda en unos 300 px de alto: el título y el botón **Carrera rápida** quedaban fuera de la pantalla y no se podía deslizar para verlos.
  - El menú ahora pone el logo a la izquierda y los botones en dos columnas.
  - En pantallas muy bajas oculta los subtítulos de los botones.
  - Todas las pantallas se pueden deslizar si su contenido no entra.
- **Pantalla de carrera superpuesta en el celular.** Los botones táctiles, la radio, la bandera, los comisarios y el clima se pisaban entre sí y tapaban los pedales. En pantallas de hasta 500 px de alto:
  - Posición y tiempo arriba a la izquierda, más chicos, con la tabla de posiciones compacta debajo.
  - Botones DRS, ERS, modo de ERS, BOX, neumático, cámara y pausa en una fila arriba al centro.
  - Radio del equipo, Safety Car, VSC y preguntas de estrategia justo debajo de esa fila.
  - Minimapa más chico arriba a la derecha; debajo, bandera y comisarios (como máximo 2 avisos a la vez).
  - Velocidad abajo al centro y pedales abajo a la derecha, un poco más chicos.
  - El cartel del clima se oculta en esas pantallas.
  - El aviso "Tocá la pantalla para activar el sonido" ya no tapa el tablero.

### Cambios
- **Código fuente en el repositorio.** El código del juego ahora está en `src/`, y `python3 build.py` lo junta en `index.html`.

Probado con un iPhone simulado: 844×300 y 932×340 en el menú, 844×330 y 932×390 en carrera, sin superposiciones. En computadora no cambia nada.

## v1.0 — Primera versión pública

### Lo que trae el juego
- **Circuitos:** 26 con trazado real, de día y de noche, con ambientación propia: pantallas gigantes con la tabla en vivo, grúa que retira los autos abandonados, ceremonia de grilla, la ola en las tribunas, flashes, paraguas con lluvia, fotógrafos y goma en la pista.
- **Carrera:** semáforo, vuelta de formación opcional, neumáticos (desgaste, temperatura, ampollas y planos), combustible, modos de motor y de ERS, DRS, rebufo, boxes, daños (incluso perder una rueda), Safety Car o VSC y bandera roja.
- **Clima:** lluvia que puede caer solo en parte del circuito, pista que se seca, charcos con aquaplaning, viento y pronósticos que pueden fallar.
- **Reglamento:** límites de pista, sanciones de 5 y 10 s, stop & go, exceso de velocidad en el pit lane, banderas azules, bandera negra y naranja, puntos de superlicencia y punto por vuelta rápida opcional.
- **Modo carrera:** como piloto o dueño de escudería. Mercado de pases y precontratos, foco del desarrollo, piloto 1 o 2, objetivos por carrera, conferencia de prensa, motores y cajas con cupo, sprints, calendario a elección y suspensión por superlicencia.
- **Otros modos:** carrera rápida, fin de semana completo (prácticas y Q1-Q3), 12 escenarios con medallas, contrarreloj con fantasmas exportables, entrenamiento de frenada, desafíos semanales y carreras de leyendas.
- **Presentación:** cámaras de TV y director de transmisión, comentarista, gráficos de estrategia, repeticiones, podio con banderas y modo foto.
- **Controles:** teclado, joysticks de PlayStation, Xbox y otros (con vibración según el piso) o pantalla táctil.

### Arreglos más importantes antes de publicar
- El joystick no respondía a varias acciones en carrera: modo de motor, repetición, espejo, radio y neumático del box.
- Al quedarse sin JavaScript (por ejemplo, en la vista previa de Archivos, Drive o Claude en el iPhone) el juego quedaba trabado en "Cargando" o en una pantalla negra. Ahora muestra un aviso que explica cómo abrirlo.
- La IA quedaba descalificada por sumar sanciones en carreras cortas.
- Laderas grises lisas en los circuitos callejeros: ahora son muros de piedra, y en todos los circuitos las pendientes empinadas tienen color de roca o tierra.
- Salida de boxes que teletransportaba el auto al medio de la pista: ahora tiene un carril de aceleración.
- Salidas en falso mal contadas y una "asistencia de frenado" fantasma en la vuelta de formación.
- La IA no esperaba el semáforo o se quedaba a 5 km/h en la largada.
- Autos que atravesaban el piso en los cambios de altura (Zandvoort, Interlagos) y objetos flotando (puentes de Suzuka, estructuras de Interlagos).
- El podio quedaba fijo en pantalla, y los colores de los sectores de la clasificación pasaban a la carrera.
- Abandono obligatorio al perder una rueda, con menú para volver al menú o reintentar.
- Desgaste exagerado de los neumáticos en los choques, y el modo carrera que siempre largaba con medios.
