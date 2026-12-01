# Registro de cambios

Todas las versiones publicadas del juego. Las más nuevas, arriba.

## v1.8 — Menús ordenados

Todas las pantallas, salvo el menú principal (que ya se había ordenado en la v1.6), quedaron más limpias y fáciles de recorrer.

### Ajustes
- Antes eran 23 opciones en una sola lista. Ahora están en **5 pestañas**:
  - 🏎 **Manejo:** ayudas y neutralización.
  - 🖥 **Pantalla:** gráficos y lo que se ve en carrera.
  - 🔊 **Sonido:** volúmenes y voces.
  - 🎮 **Controles:** joystick y pantalla táctil.
  - 👤 **Perfil:** nombre, número y auto.
- Cada opción tiene abajo una explicación corta de lo que hace.
- **Accesos directos:**
  - a **Cambiar teclas y botones**, al editor de botones táctiles y a **Mi auto y casco**;
  - al volver, regresás a Ajustes y no al menú principal.
- La sensibilidad de inclinación solo aparece si elegiste manejar inclinando el celular.

### Carrera rápida, Contrarreloj, Frenada y Director de equipo
- **Tres pestañas:** Circuito · Piloto (Equipo en Director) · Opciones. Cada pestaña muestra lo que elegiste, por ejemplo "GP Argentina", "Colapinto" o "5 vueltas · Arcade".
- **Barra fija abajo** con el resumen de la partida y el botón **LARGAR**. Ya no hay que bajar hasta el final para empezar.
- El encabezado y las pestañas no se mueven: solo se desplaza la lista.
- **Opciones agrupadas:**
  - Reglas;
  - Carrera;
  - Condiciones;
  - 🔧 Puesta a punto del auto (plegada);
  - ⚖️ Reglamento y realismo (plegada).
- La opción de sprint solo aparece si elegís fin de semana completo.
- En el celular, la lista de pilotos de Contrarreloj ya no se sale de la pantalla.

### Controles
- Arriba, las opciones de manejo; los ajustes finos del joystick quedan plegados.
- La tabla de teclas está dividida en secciones:
  - 🏎 Manejo;
  - 🔧 Box y estrategia;
  - 📷 Cámara y pantalla;
  - ⏸ General.

### Pausa
- **Continuar** grande.
- Una fila de íconos: Repetición · Foto · Telemetría · Ajustes.
- Abajo, Reiniciar y **Abandonar** (en rojo, para no tocarlo sin querer).
- La lista de controles quedó plegada en "Ver controles". Ahora entra entera en el celular.

### Control (joystick)
- Las secciones plegables también se abren con el control.

### Arreglo
- **Ruedas de los autos lejanos:** las ruedas de los rivales que están lejos se veían del color de la carrocería.
  - **Causa:** cuando un auto está lejos se dibuja como una sola pieza, y a las piezas con textura se les ponía el color del equipo, pensando que eran la carrocería pintada. Las cubiertas también tienen textura (la franja del compuesto), así que quedaban pintadas.
  - **Ahora:** las cubiertas son negras de cerca y de lejos, en los 10 equipos.

## v1.7 — Reglas por partida: Arcade, Normal o Simulación

Arriba de la configuración de la **Carrera rápida** y de la sala **Online** hay un selector nuevo, "Reglas de la partida". Cada opción ajusta varias cosas de una vez. Después se puede cambiar cualquier opción suelta.

| | 🕹 Arcade | 🏁 Normal | 🎯 Simulación |
|---|---|---|---|
| Daños | No | Visuales | Realistas |
| Choques entre autos | Suaves: no hacen trompo ni rompen nada | Normales | Normales |
| Sanciones | Solo límites de pista | Todas | Todas |
| Desgaste de neumáticos | No | Acelerado | Realista |
| Fallas mecánicas | No | No | Raras |
| Vuelta de formación | No | No | Sí |
| Frenado asistido | Siempre activo | Según Ajustes | Según Ajustes |
| Largada con embrague | No (sale sola) | Según Ajustes | Según Ajustes |

### Arcade, en detalle
- **Choques:** chocar contra otro auto o contra el muro no rompe nada. No se pierden ruedas ni alerones, y el auto no queda fuera de carrera.
- **Toques entre autos:** empujan mucho menos y no hacen trompo.
- **Sin sanciones por:**
  - provocar choques;
  - salida en falso;
  - exceso de velocidad en el pit lane;
  - banderas azules;
  - Safety Car o VSC;
  - la regla de los dos compuestos.

  Tampoco hay descalificaciones.
- **Se mantienen los límites de pista:**
  - 3 advertencias y después +5 s;
  - en clasificación se borra la vuelta;
  - si ganás un puesto por fuera de la pista, hay que devolverlo.
- **Online:** el host elige las reglas en la sala. Los invitados ven cuáles se van a usar, y valen igual para todos.

## v1.6 — Menú más limpio, mirar con el stick y objetos sólidos

### Menú principal
- Los modos quedaron ordenados en tres niveles:
  - **Arriba, cuatro tarjetas grandes:** Carrera rápida, Modo carrera, Online y Contrarreloj.
  - **"Más modos":** los demás, en una fila de botones chicos (Director, Licencias, Escenarios, Frenada y Desafíos).
  - **Abajo, una fila de íconos:** Garaje, Logros, Repeticiones, Álbum, Controles, Ajustes y Pantalla completa.
- En celulares en horizontal entra todo sin tapar nada. Si la pantalla es muy baja, la fila de modos se desliza de costado.

### Mirar alrededor con el stick derecho
- Con control, el **stick derecho mueve la cámara**:
  - en la cámara de atrás, gira alrededor del auto hasta verlo de costado;
  - en las cámaras de cabina y casco, gira la cabeza hacia los costados y arriba o abajo.
- Al soltar el stick, la cámara vuelve sola a su lugar.
- Se puede apagar en **Ajustes → Mirar con el stick derecho (control)**.
- El **cambio de modo de ERS** pasó del stick derecho (hacia abajo) al botón **R3** (apretar el stick derecho).
  - La **torre de posiciones** queda sin botón asignado y se puede volver a asignar en **Controles**.
  - Los controles ya configurados se adaptan solos.

### Objetos que se podían atravesar
- **Postes, carteles, pórticos, puestos de comisarios, pilas de neumáticos y estructuras al costado de la pista ahora son sólidos.** Si un auto llega hasta ellos, choca como contra una pared.
  - El choque usa solo la parte baja de cada objeto. Por eso la IA no frena por los brazos de las luces que pasan por encima de la pista.
  - Lo que está sobre la pista o en el aire (pórticos de largada, dirigible, puentes) no cuenta para el choque.
- **Objetos mal ubicados que quedaban dentro de la zona donde se puede manejar:**
  - Los carteles de frenada ahora van pegados a la pared.
  - El pórtico de largada es más ancho que la pista en todos los circuitos.
  - Los puestos de comisarios van detrás de la pared más alejada del tramo.
  - Las mangas de viento ya no caen sobre otra parte del circuito (en Mónaco caía una sobre la pista).
- **Probado:**
  - En los 26 circuitos se lanzó un auto a 100 km/h contra los objetos, y ninguno los atravesó.
  - En Monza se probó la primera curva, a fondo y sin doblar, desde 9 trayectorias distintas: el auto siempre choca con la pared y la frena.

### Otros
- La compilación revisa que el código no tenga errores de sintaxis antes de generar el juego. Así no se publica un juego que se quede en la pantalla de carga.

## v1.5 — Rendimiento: fluido en celulares de gama media

En el iPhone 16 Pro la carrera se trababa en gráficos altos y ultra, sobre todo al principio. Al medirlo, el problema no era el JavaScript (2 a 4 ms por cuadro) sino la cantidad de cosas que se mandaban a dibujar.

### Qué se cambió
- **Cabezas del público:** cada espectador tenía una esfera de 140 triángulos como cabeza, y hay unos 8.000 entre tribunas y gente al lado de la pista. Solo las cabezas sumaban 1,1 millones de triángulos. Ahora usan entre 24 y 80 según la calidad; de lejos se ven igual.
- **Autos según la distancia:**
  - **Cerca:** con todo el detalle, como antes.
  - **A media distancia:** ruedas simples y sin casco ni detalles chicos.
  - **De lejos:** cada auto se dibuja como una sola pieza con los colores de su equipo. Pasa de 33 llamadas de dibujo a 2, y de 9.000 triángulos a unos 2.000.
  - **Daños:** si un auto lejano pierde una rueda o el alerón, vuelve a dibujarse con todas sus piezas para que el daño se vea.
- **Objetos fijos unidos:** carteles, pilas de neumáticos, vallas, estructuras y boxes que comparten el mismo aspecto se juntan en una sola pieza por zona del circuito. Se unen unos 700 objetos por pista; lo que se mueve (comisarios, grúa, pantallas, la rueda gigante y los barcos) queda aparte.
- **Precarga:** los efectos gráficos se preparan y las texturas se suben durante la pantalla de carga. Así no aparecen tirones la primera vez que se ve cada cosa, que era lo que hacía que la primera vuelta anduviera peor.
- **Resolución dinámica:** si el dispositivo baja de unos 45 cuadros por segundo, la resolución baja de a poco, y vuelve a subir cuando sobra potencia. Se puede desactivar en **Ajustes**.
- **Celulares:**
  - Resolución máxima y sombras más moderadas (Ultra usa 2048 en vez de 4096) y sombras más simples de calcular.
  - Pintura de los autos sin barniz (clearcoat), salvo en Ultra.
  - Un poco menos de gente alrededor de la pista.

### Resultado (largada en Mónaco, celular en horizontal)
| | Antes | Ahora |
|---|---|---|
| Llamadas de dibujo por cuadro | ~1.490 | ~480 |
| Triángulos en gráficos bajos | 1,37 millones | 0,52 millones |
| Triángulos en gráficos altos | 1,82 millones | 0,86 millones |
| Triángulos en ultra | 1,83 millones | 1,10 millones |

En la vuelta 2 quedan entre 230 y 520 llamadas de dibujo.

## v1.4 — Online con amigos y mucho más

### 🌐 Online con código de sala
- **Crear sala y unirse con un código.** Desde **Online**, uno crea la sala y recibe un código; los demás lo ponen en **Unirse**.
- **Hasta 8 jugadores**, con o sin autos de la IA. El host elige:
  - Circuito, vueltas y clima.
  - Largada: por clasificación simulada o al azar.
  - Dificultad de la IA y daños.

  Cada jugador elige su auto.
- **Sin servidores pagos.** El que crea la sala hace de host desde su propio navegador, en el celular o en la compu: simula la IA, el clima, el semáforo, el Safety Car y las banderas. Cada jugador simula su propio auto, así el manejo no tiene demora, y manda su posición varias veces por segundo. Para que los jugadores se encuentren se usa el servicio gratuito de PeerJS; después, los datos van directo entre los dispositivos.
- **Servidor local opcional** (carpeta `server/`): un programa que corrés en tu compu para jugar todo dentro de tu Wi-Fi, sin nada de internet. Con él, el código de la sala tiene 4 números.
- **Resultados para todos**, con un resumen de quién le ganó a quién, y botón para volver a la sala y correr otra.
- **Pausa online:** la carrera sigue para los demás y tu auto lo maneja la IA mientras estás en pausa. Si alguien se desconecta, su auto abandona.
- **La pantalla no se apaga durante la carrera online** (si el celular del host se duerme, la carrera se congelaría para todos).
- **Funciona aunque un celular vaya lento:** la simulación sigue el reloj real, así nadie corre en cámara lenta.

### Nuevo para jugar
- **Largada con embrague:** durante el semáforo controlás las vueltas del motor con el acelerador y tenés que dejarlas en la zona verde. Según dónde estén al apagarse las luces, sale una largada perfecta, buena, con el motor ahogado o con las ruedas patinando. Se puede volver a la largada automática en **Ajustes**.
- **Pit stop interactivo:** en el box esperás la luz verde y acelerás. El juego te dice tu tiempo de reacción. Si salís antes de la luz verde es **suelta insegura** (+5 s).
- **Licencias de piloto:** 8 pruebas en tramos reales, como la frenada de Monza, las eses de Suzuka, la Piscina de Mónaco sin tocar el muro o Eau Rouge bajo la lluvia. Dan medalla de oro, plata o bronce, y las referencias se calculan con tu mismo auto. Con las 8 aprobadas sacás la Superlicencia y desbloqueás los **Prototipos del futuro** en la carrera de leyendas.
- **Director de equipo:** no manejás. Dirigís a los dos pilotos de un equipo desde el muro:
  - Cuándo paran y qué neumáticos ponen.
  - Modo del motor de cada uno.
  - Invertir o mantener posiciones.
  - A cuál de los dos sigue la cámara.
- **Carrera de atardecer a noche:** el horario nuevo **Atardecer → noche** arranca con el sol bajo y va oscureciendo durante la carrera. Al llegar la noche se prenden los reflectores y las luces de los edificios.

### Para competir y seguir tu progreso
- **Desafío por link:** desde la contrarreloj, **Desafiar a un amigo** arma un link para mandar por WhatsApp. Al abrirlo, tu amigo corre contra tu fantasma en las mismas condiciones, y si te gana se lo avisa.
- **Telemetría:** en la pausa, **📈 Telemetría** muestra tres gráficos de tu última vuelta comparada con tu mejor vuelta:
  - La velocidad en cada punto del circuito.
  - Dónde ganaste o perdiste tiempo.
  - Cuándo aceleraste y cuándo frenaste.
- **44 logros**, desde "Bautismo de fuego" hasta "Hat-trick", "Desde el fondo" o "Ganale a tus amigos".
- **Estadísticas:** carreras, victorias, podios, poles, vueltas rápidas, kilómetros, largadas perfectas, resultados por circuito, online y como director.

### Celular
- **Botones táctiles que se pueden mover y agrandar:** en **Ajustes → Mover y agrandar los botones táctiles**, arrastrás cada botón y elegís su tamaño.

### Cambios
- **Menú principal:** más compacto, con las opciones nuevas en dos columnas. Si no entra en la pantalla, se puede deslizar.

## v1.3 — Chequeo completo del juego

### Arreglos de jugabilidad
- **Largada con lluvia detrás del Safety Car:** los autos del fondo de la grilla quedaban quietos unos 30 segundos y, en pendiente (Spa), se iban para atrás. Cada auto esperaba a que el de adelante se alejara 16 metros, así que la fila arrancaba de a uno. Ahora la fila sale casi junta y los autos detenidos pisan el freno. Lo mismo pasaba, más leve, en la vuelta de formación.
- **Clasificación simulada desbalanceada:** las diferencias entre autos eran 1,7 veces más grandes que en carrera. Con un auto de punta, la pole pedía una vuelta casi 4 segundos más rápida que lo que ese auto hace en pista; con uno del fondo se clasificaba demasiado adelante. Ahora usa las mismas diferencias que se ven en carrera.
- **"Fallas mecánicas: No" no apagaba las roturas de la IA**, y "Frecuentes" no las aumentaba. Ahora "No" las apaga y "Frecuentes" las multiplica por 2,5.
- **Vueltas borradas que contaban como mejor vuelta:** en clasificación y contrarreloj, una vuelta anulada por límites de pista aparecía como "Mejor". Ahora no cuenta.
- **Volver a la pista con R** en clasificación y contrarreloj ahora anula la vuelta. Antes servía para cortar camino.

### Arreglos de modos de juego
- **Fin de semana completo:** tocar **Abandonar sesión** en las prácticas o en una Q salteaba toda la clasificación y la sprint, y te mandaba a la carrera con una grilla inventada. Ahora termina solo esa sesión y pasa a la siguiente.
- **Modo carrera mezclado con otros modos:** si dejabas un fin de semana o un desafío a medias y entrabas al modo carrera, la clasificación seguía el flujo de Q1/Q2/Q3 de ese fin de semana, se aplicaba el bonus de las prácticas y el desafío se evaluaba en la carrera del campeonato.
- **Modo carrera trabado al final de la temporada:** si tu equipo no te renovaba y nadie te hacía una oferta, no quedaba ningún botón habilitado y la partida no podía seguir. Ahora el equipo te da una última oportunidad: 1 año con sueldo reducido.
- **Desafíos semanales:**
  - Después de tocar **Jugar** se podían cambiar vueltas, largada o clima en la configuración. Ahora las condiciones del desafío quedan fijas.
  - El cartel decía que se renuevan el lunes, pero cambiaban el sábado. Ahora cambian el lunes.
  - La **Revancha** de un desafío no cumplido no contaba. Ahora sí.
  - La fecha sale en formato argentino.

### Arreglos visuales
- **Podio:** el cartel con los nombres tapaba la cabeza del ganador. La cámara ahora encuadra más abajo y el cartel es más compacto, sobre todo en el celular.
- **Tabla de posiciones:** a veces mostraba "—" en vez de la diferencia con el auto de adelante (en un 6% de los casos). Ahora la diferencia se mide en el mismo punto del circuito para los dos autos. La radio del ingeniero usa el mismo cálculo.
- **Repeticiones y álbum de podios:** si el navegador no respondía al pedir lo guardado (modo privado de Safari), quedaban en "Cargando…" para siempre. Ahora, a los 4 segundos, muestran la lista vacía.

### Cómo se probó
- **Simulación:** las 26 pistas en seco y 10 con tormenta (Mónaco, Singapur, Spa, Interlagos, Suzuka, Madrid, Bakú, Las Vegas, Canadá y Buenos Aires), sin valores rotos ni autos trabados.
- **Navegador:** se recorrieron todos los modos y no hubo errores de JavaScript.
  - Los menús.
  - 6 carreras rápidas con distintos climas.
  - La carrera de leyendas.
  - El fin de semana completo con sprint.
  - Los 12 escenarios.
  - La contrarreloj y el entrenamiento.
  - El modo carrera de piloto (temporada completa hasta el mercado de pases) y el de escudería.
  - Los desafíos.
  - La pausa, el modo foto y la repetición.
- **Análisis del código:** se revisó con un analizador estático (variables sin definir y código que nunca se ejecuta).
- **Celulares:** se repitió el escaneo de 12 tamaños de celular y siguen las 84 de 84 pantallas sin superposiciones.
- **Pruebas puntuales de los arreglos:** fin de temporada sin ofertas, condiciones fijas de los desafíos, podio en escritorio y en celular, fallas mecánicas con las tres opciones, diferencias de la tabla y largada con Safety Car en Spa y Mónaco.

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
