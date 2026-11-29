# Registro de cambios

Todas las versiones publicadas del juego. Las más nuevas, arriba.

## v1.2 — Pantalla completa y escaneo de celulares

### Arreglos
- **El botón "Pantalla completa" no hacía nada en el iPhone.** Safari en el iPhone no permite poner una página web en pantalla completa.
  - En el iPhone, el botón ahora explica el único método que funciona: **Compartir → Agregar a pantalla de inicio** y abrir el juego desde ese ícono.
  - En Android y iPad usa la pantalla completa del navegador, y tocándolo de nuevo se sale.
  - Si el juego ya está abierto como app, el botón no aparece.
- **Se agregó lo necesario para instalarlo como app:** el manifiesto web (`manifest.webmanifest`) y los íconos. Desde la pantalla de inicio se abre ocupando toda la pantalla, en horizontal y sin las barras de Safari o Chrome.
- **Superposiciones en celulares chicos o angostos**, encontradas con el escaneo:
  - En celulares de hasta 760 px de ancho, la fila de botones táctiles chocaba con el tiempo de vuelta y la radio. Ahora empieza después del tiempo, con botones un poco más chicos.
  - Con Safety Car o VSC, el cartel tapaba la radio y las preguntas de estrategia. Ahora esas dos bajan debajo del cartel.
  - La pregunta de estrategia y la radio repetían el mismo texto y se encimaban. Mientras la pregunta está abierta, la radio se oculta.
  - En pantallas de hasta 320 px de alto, los avisos de los comisarios tocaban el pedal de acelerar. Ahora pedales, tablero y avisos son más chicos.
  - La etiqueta de penalización se metía debajo del tiempo de vuelta. Ahora está más abajo y más angosta.
  - El aviso "Tocá la pantalla para activar el sonido" tapaba botones del menú, de la configuración y de los resultados. En pantallas táctiles ya no aparece: el primer toque activa el sonido igual.
  - En pantallas muy bajas, el botón de pantalla completa del menú quedaba fuera de la pantalla.

### Cómo se probó
El escaneo automático recorre 12 tamaños de celular en horizontal:
- iPhone SE, iPhone 13 mini, iPhone 16 y iPhone 16 Pro Max, cada uno con las barras de Safari y como app.
- Android chico, Android con barras de Chrome y Android grande.
- Un celular muy chico de 568×280.

En cada uno revisa el menú, la configuración de la carrera, la carrera (con radio, comisarios, bandera y comentarista a la vez), la carrera con pregunta de estrategia, Safety Car y gráfico de TV al mismo tiempo, la pausa, el podio y los resultados. Resultado: **84 de 84 pantallas sin superposiciones ni elementos fuera de pantalla.**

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
