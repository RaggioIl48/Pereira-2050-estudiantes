# SALTO-1 — Análisis para el salto de rendimiento, gráfico y de herramientas

**Autor:** Claude Code · **Fecha:** 19/11/2026 · **Rama:** `claude/unity-visual-port`
**Método:** lectura del código con CodeGraph, datos del mundo (`public/data/pereira-ampliada/world.json`), censo de la escena y mediciones por interruptor en la Radeon 760M de este equipo (sección 2), auditoría previa de herramientas (`handoffs/2026-11-16-auditoria-herramientas-y-rendimiento.md`) y consulta de fuentes públicas sobre GTA IV/V, The Sims 4, Cities: Skylines II y GPT-6 Astra (sección 9). Las afirmaciones sobre juegos comerciales vienen de análisis de terceros y foros; se marcan así.

Regla de este análisis: **no se reescribe lo que funciona.** Cada mejora es una tarjeta pequeña, medible y con pruebas, sobre el código existente.

---

## 0. Resumen

PENDIENTE_RESUMEN

---

## 1. Pedido del coordinador

L1 (19/11/2026, textual): «Bueno, necesito optimizar el juego, necesitamos optimizarlo, necesitamos optimizar esta maqueta digital como tal. Quiero que poner algunos puentes, quiero poner en Vico, quiero organizar toda la circunvalar, quiero mejorar esos detalles, así como está la Plaza de Bolívar. Quiero que la Plaza de Bolívar realmente pueda aumentar ese estilo gráfico. La idea es que pueda dar ese salto gráfico que necesitamos. Me parece que podríamos basarnos también un poco en Grand Theft Auto 4, así que por favor busca qué posibilidades hay allí y de otros juegos como los Sims, como hemos dicho, juegos de construcción que permita construir edificios, que permita modificarlos, que permita mejorar en general todo. La idea es poder dar ese salto. Creo que nos hemos estado tardando bastante para poder lograrlo. Creo que Astra 6.2 podría ayudarnos también mucho con ese diseño de polígonos, con ese diseño en general para lograr dar ese salto gráfico. Sin embargo, necesito que hagas un análisis al finalizar muy amplio, muy bueno, para lograr dar ese salto que necesitamos para que este juego llegue al objetivo que tiene. Llevamos meses trabajando y la idea es lograr que esa maqueta sea funcional. Se va a funcionar lo más rápido posible. Quiero reestructurar las herramientas. Por ejemplo, los edificios casi siempre son los mismos para poderlos poner. Quisiera que en el modo vista, aunque uno le dé clic a los edificios, no se puedan editar ni modificar. Solamente cuando uno le dé en editar se puede hacer.»

Lo pedido se separa en seis frentes:

| Frente | Estado tras esta sesión |
|---|---|
| Modo vista sin edición | **Entregado** (sección 6.1) |
| Optimizar | Diagnóstico medido y plan (sección 3) |
| Salto gráfico «como la Plaza de Bolívar», referencia GTA IV | Plan (sección 4) |
| Circunvalar y puentes («Vico») | Plan; «Vico» sin identificar (sección 5) |
| Herramientas de construcción (Sims, juegos de construcción) | Plan (sección 6) |
| Astra 6.2 para el modelado | Evaluación (sección 7) |

---

## 2. Dónde estamos, con datos

### 2.1 La ciudad

| Dato | Valor | Fuente |
|---|---|---|
| Edificios | 38.180 | `world.json` |
| Tipo «otro» | 33.572 (88 %); residencial 4.245, comercial 186, institucional 152, religioso 25 | `world.json` |
| Edificios con fachada de detalle (kit) | 193 (0,5 %): 51 completos y 142 intermedios, alrededor de la Plaza de Bolívar | guía visual §7 |
| Vías | 9.476 tramos OSM, 178 marcados como puente | `world.json` |
| Avenida Circunvalar | 27 tramos, 1,55 km, x 442–1.807 m, z 615–896 m, ningún puente | `world.json` |
| Cámara orbital | `far` = 9.000 m (`src/scene/ViewControls.tsx:152`) | código |
| Niebla | 900–4.200 m (`src/scene/SceneContents.tsx:32`) | código |

Lectura: el 99,5 % de la ciudad se dibuja como extrusión ligera, y el 88 % de los edificios no tiene tipo. Por eso «los edificios casi siempre son los mismos»: no hay dato que los distinga, y la familia de fachada sale de una tirada sembrada por id (guía §6.1), no de una elección.

### 2.2 Censo de la escena y coste por ingrediente

PENDIENTE_CENSO

---

## 3. Rendimiento

PENDIENTE_RENDIMIENTO

---

## 4. Plaza de Bolívar: el salto gráfico

La plaza es el lugar más trabajado de la maqueta: luz con sombras y oclusión, materiales PBR, fachadas con profundidad (51 edificios con detalle completo), Catedral de Blender, mobiliario y personas. **Aun así, a la altura de los ojos se lee como maqueta.** Esta sección dice por qué, con capturas, y cómo cerrarlo con tarjetas medibles.

### 4.1 Cómo está hoy

Evidencia: `docs/evidence/G1/UNITY-PORT-1/despues-06-monumento-y-catedral.png` (altura de los ojos) y `despues-07-plaza-oblicua-benchmark.png` (oblicua), del 13/11; limitaciones registradas en la guía visual §16.

| Elemento | Qué se ve hoy | Por qué | Archivo |
|---|---|---|---|
| Monumento a Bolívar | Caballo y jinete de pocos polígonos, caras planas, verde liso sin aspecto de bronce; pedestal como caja gris | Geometría procedural sencilla, nunca rehecha (guía §16) | `src/scene/geometry/landmarkGeometry.ts`, `RoadsLayer.tsx` (`bolivar-desnudo`) |
| Árboles | Copas de esferas facetadas: se leen como bolas verdes | Copas hechas con `blob` (icosfera deformada) | `art/props/build_street_props.py` → `public/models/props/street-props.glb` |
| Piso | Losas planas sin relieve, juntas ni desgaste; desde arriba, una sola mancha beige | Sombreador procedural de AG-PLAZA-1, sin texturas | `stylePlazaPaving` en `src/scene/geometry/plazaBolivar/plazaMaterials.ts` |
| Personas y vehículos | Quietos, pocas poses | VIDA-1 no existe aún (guía §16) | `src/domain/world/streetLife.ts` |
| Kiosco | Pérgola reducida a una losa plana | Volumen provisional | `PLAZA_KIOSK_POSITION`, `src/domain/world/plazaBolivar.ts:390` |
| Catedral | Buen modelo, pero proporciones aproximadas y altura de torre estimada | Sin medición (guía §16) | `art/plaza-bolivar/build_cathedral_unity_port.py` |
| Frentes | Republicanos convincentes; los edificios modernos altos son rejillas repetidas y las plantas bajas tienen poca vida comercial | Familias genéricas del kit | `facades.ts`, `PLAZA_BOLIVAR_BUILDINGS` |
| Bordes | Franjas de terreno verde entre andén y fachada fuera del corredor de CAP-C2; esquinas sin envolver; pocas cebras | La sección de calle solo cubre el corredor | `streetSection.ts` |
| Atmósfera | Luz limpia «de plástico»: sin gradación de color, sin bruma cercana, sin desgaste ni suciedad | No hay gradación ni calcomanías | `PostEffects.tsx` |
| Etiquetas | «Cuba» o «Aeropuerto Matecaña» flotan sobre la plaza a la altura de los ojos | Las etiquetas lejanas no se filtran por distancia | `Landmarks` en `RoadsLayer.tsx` |

### 4.2 La meta

**Que una captura a la altura de los ojos no se lea como maqueta.** Para eso hacen falta cuatro cosas: materiales con relieve y desgaste, vegetación creíble, gente que se mueve y luz con atmósfera. Se mide con trípticos foto real / antes / después desde las mismas cámaras (las cinco de AG-PLAZA-1 más la `06` y la `07` de UNITY-PORT-1), y la aprueba el coordinador. Presupuesto de todo el paquete en la vista oblicua: **+40 llamadas de dibujo y +250.000 triángulos como máximo**, con el p95 dentro de 33,3 ms. Cada tarjeta lleva su propio A/B alternado.

### 4.3 Tarjetas de la plaza (por impacto visible)

| Tarjeta | Qué cambia | Agente | Tamaño | Hecho si |
|---|---|---|---|---|
| PLAZA-0 | Referencias con licencia: monumento, Catedral, cuatro frentes, piso, árboles, kiosco y faroles; medidas de clase D/E como en CAP-A1 | Codex | S | `docs/evidence/G1/PLAZA-SALTO/REFERENCIAS.md` con fuente, licencia y punto (x, z) por foto |
| PLAZA-1 | Monumento nuevo en Blender: bronce PBR con pátina, sombreado suave, pedestal de piedra con escalones; mismo anclaje y orientación (centroide −1,24 / 1,11, 173°) | Codex | M | ≤ 25.000 triángulos y ≤ 2 MB (guía §8.6); tríptico desde la cámara `06` |
| PLAZA-2 | Piso con texturas PBR CC0 a escala real: franja perimetral, dibujo alrededor del monumento, senderos frente a jardineras; juntas con relieve (mapa normal) y calcomanías de desgaste, tapas y manchas | Claude Code | M | Oblicua y altura de los ojos comparadas; ≤ +3 llamadas |
| PLAZA-3 | Árboles y arbustos nuevos: copas con hojas en tarjetas recortadas (o mallas densas con buenas normales), especies según PLAZA-0, variación de color, arbustos y césped con textura en jardineras | Codex | M | Se dibujan con instancias; ≤ 3.000 triángulos por árbol cercano; tríptico |
| PLAZA-4 | Atmósfera: gradación de color con tabla (LUT) calibrada con las fotos, bruma cercana, tres horas del día (mañana, tarde dorada y noche) con ventanas encendidas, faroles con charco de luz y Catedral iluminada | Claude Code | M | Interruptores `?grade=0` y `?hora=`; coste ≤ 0,5 ms de día |
| PLAZA-5 | Kiosco y mobiliario: pérgola real (columnas y cubierta), bancas, canecas y faroles según las fotos | Codex | S | Modelos en la biblioteca de props; mismas posiciones de `plazaFurnitureLayout` |
| PLAZA-6 | Frentes: plantas bajas con vitrinas, toldos y rótulos genéricos (sin marcas); variación de los edificios modernos (aletas, bandas, antepechos) según las fotos | Codex, con revisión de Claude Code | M | Tríptico de los cuatro frentes; `owners` por triángulo intactos |
| PLAZA-7 | Bordes: sección de calle en las cuatro calles de la plaza, esquinas que envuelven, cebras y rebajes; sin franjas de terreno entre andén y fachada | Claude Code | M | Caminar pisa el andén en todo el perímetro (prueba con puntos de control) |
| PLAZA-8 | Catedral: proporciones y altura de torre corregidas con PLAZA-0; rosetón, cornisas e iluminación nocturna | Codex | M | ≤ 25.000 triángulos; tríptico desde `02` y `06` |
| PLAZA-9 | Etiquetas de lugares: a la altura de los ojos solo las cercanas o las que señala el cursor | Antigravity | S | Prueba de integración; captura `06` sin etiquetas lejanas |
| PLAZA-10 | Paseo E2E por la plaza con trípticos de las siete cámaras y medición por tarjeta | Antigravity | S | Spec en verde en Chromium; galería en `docs/evidence/G1/PLAZA-SALTO/` |

La gente en movimiento (peatones que caminan y vehículos en las calles del perímetro) depende de VIDA-1 y no entra en este paquete: es la siguiente fase (sección 10).

**Nota sobre el monumento:** es una obra de autor reconocible (1963). La maqueta lo representa como una interpretación estilizada para orientarse, no como réplica; si se busca más parecido, el coordinador decide hasta dónde llegar.

### 4.4 Qué se puede tomar de GTA IV y GTA V (y qué no)

**Lo documentado sobre GTA IV es poco.** GTA IV (2008) fue el primer juego del motor RAGE, y sus personajes usaban Euphoria (NaturalMotion): animación procedural que reacciona a fuerzas y al entorno. Sobre su render hay poca información pública y las fuentes no coinciden: una secundaria lo describe como *forward*, no diferido, así que este documento no afirma cómo iluminaba. El análisis técnico serio es el de Adrian Courrèges sobre GTA V en PC, del mismo motor (sección 9). De él salen casi todas las técnicas de la tabla. Somos WebGL en una GPU integrada, así que se toma el método, no la implementación.

| Técnica documentada | Cómo la usa RAGE (GTA V, Courrèges) | Cómo la integramos | Tarjeta |
|---|---|---|---|
| LOD por distancia con transición punteada | Cada objeto se dibuja con más o menos polígonos, o nada, según la distancia; el cambio se disimula con un damero que lo hace parecer semitransparente («alpha stippling») | Niveles por distancia a la cámara para teselas y objetos; transición con `discard` punteado en el sombreador, sin transparencias | REND-3 |
| Regiones lejanas como una sola malla barata | Una colina lejana entera es una llamada de unos 2.500 triángulos; la niebla oculta los edificios lejanos simplificados | Anillo lejano de la ciudad con una malla simplificada por tesela (volúmenes sin fachada) y corte tras la niebla | REND-1, REND-3 |
| Vegetación con corte por distancia | Hierba y flores no se dibujan más allá de cierta distancia | Corte por clase: personas y mobiliario a unos 150 m, árboles simplificados más lejos | REND-3, PLAZA-3 |
| Luces lejanas falsas | Faroles lejanos como cuadros con textura de 32×32 instanciados; faros de auto como dos cuadros hasta que el auto se acerca | Noche: faroles y ventanas lejanas como destellos instanciados; luces reales solo cerca de la cámara | PLAZA-4, VIS-4 |
| Tono fílmico, exposición adaptativa y bloom | Tonemapping Hable («Uncharted 2»); exposición desde la luminancia media, que se adapta poco a poco y más rápido de oscuro a claro; bloom por umbral | Exposición que se adapta al entrar a un soportal o al anochecer; bloom solo en faroles y ventanas | PLAZA-4 |
| Sombras en cascadas | Cuatro mapas en una sola textura, con más resolución cerca | Hoy, un cuadro de sombra alrededor de la cámara; cascadas solo en calidad alta y solo si el A/B lo permite | REND-2 |
| Oclusión ambiental a media resolución | SSAO a media resolución con un desenfoque que respeta la profundidad | Medir nuestro GTAO a media resolución | REND-2 |
| Reflejos baratos | Cubemap de 128 px por cara hecho con geometría simplificada; agua y espejos a 240×120 | Sonda de reflexión estática en la plaza, calculada una vez al cargar, para el bronce del monumento y los vidrios | PLAZA-1, PLAZA-4 |
| Streaming escondido en una transición | Cambiar de personaje satura el streaming unos 5 s y el juego lo tapa alejando y acercando la cámara; al volar baja el LOD | El vuelo a «Lugares» ya es esa transición: construir el detalle de la zona destino mientras la cámara vuela, con LOD bajo durante el vuelo | REND-5 |
| Personajes que reaccionan (GTA IV, Euphoria) | Animación procedural que responde a fuerzas y al entorno | Fuera de alcance en el navegador. Sí cabe: peatones con ciclo de caminar que se detienen y esquivan, solo cerca de la cámara | VIDA-1 |

La densidad de objetos de calle (postes, cables, señales, canecas, manchas) es una observación propia del análisis de las capturas, no una técnica documentada de RAGE: va en PLAZA-2 y VIS-2.

Lo que **no** se toma: activos, mapas, logotipos ni el aspecto reconocible del juego (regla del proyecto y licencias). Se toma el método: densidad, atmósfera y LOD.

### 4.5 Después de la plaza: el resto de la ciudad por capas

La plaza sirve de banco de pruebas: lo que funcione allí se extiende con el mismo código.

| Tarjeta | Contenido | Dónde | Medida de terminado |
|---|---|---|---|
| VIS-1 | La gradación, la bruma y las horas del día de PLAZA-4, en toda la ciudad | `PostEffects.tsx`, `SceneEnvironment.tsx` | Comparativa en 4 cámaras fuera de la plaza; coste ≤ 0,3 ms |
| VIS-2 | Kit de calle: postes con cables, señales, canecas, vendedores, alcantarillas; calcomanías de desgaste en andén y asfalto | `art/props/`, `streetLife.ts` | Corredor de CENTRO-A-PIE-1 vestido; ≤ +12 llamadas |
| VIS-3 | Familias de fachada nuevas tomadas de Pereira: casa de bahareque de dos pisos, edificio de apartamentos de ladrillo (5–8 pisos), local de esquina con marquesina | `facades.ts` (`makeStyle`) | Una manzana de referencia por familia, con foto |
| VIS-4 | Noche en toda la ciudad: ventanas emisivas con patrón por edificio y faroles con luz solo cerca de la cámara | `facadeMaterial.ts`, `SunLight.tsx` | p95 de noche dentro del presupuesto |
| VIS-5 | Fachada ligera más rica para el 99,5 % restante: zócalo, cornisa y ritmo de ventanas en el sombreador, sin geometría nueva | `styleFacades` | Vista aérea con la misma geometría y captura comparativa |

---

## 5. Circunvalar y puentes

### 5.1 Circunvalar

Hoy son 27 tramos OSM sin graduar, sin sección (andén, separador, arborización) y con edificios en extrusión ligera. El método de CENTRO-A-PIE-1 ya sirve tal cual:

1. **CIRC-A1 — Referencias** (Codex): fotos con licencia por tramo, sección medida o estimada (calzadas, separador central, andenes, árboles), frentes notables.
2. **CIRC-C1 — Rasante y sección** (Claude Code): añadir los 27 tramos a `GRADED_STREETS` con sus secciones; el separador central es un caso nuevo de `streetSection` (dos calzadas con bulevar).
3. **CIRC-C2 — Zona de detalle** (Claude Code): `ZoneSpec` «circunvalar» con fachadas de detalle a lo largo del eje, no por radio (requiere REND-3, porque el eje mide 1,55 km).
4. **Vida urbana** (Codex, dentro de VIS-2): arborización del separador y mobiliario con la biblioteca de props.

### 5.2 Puentes

Ya existen 178 tramos de puente con tablero calculado (`computeBridgeDecks`) y estructura del viaducto. Falta:

- **Biblioteca de tipos de puente** parametrizada (viga de concreto, arco, peatonal metálico, atirantado) elegida por atributo del tramo, en vez de una sola estructura genérica.
- **Herramienta de puente/elevación** al estilo Cities: Skylines II: subir y bajar la rasante del tramo que se dibuja, con la pendiente visible en porcentaje; de cota negativa a trinchera y luego a túnel. Hoy el puente solo es automático sobre agua o depresiones de más de 6 m (`roadTool.ts:75-94`).
- **«Vico»:** no aparece en los datos ni en las fuentes consultadas. Hace falta que el coordinador diga qué lugar o puente es (sección 8).

---

## 6. Herramientas

### 6.1 Entregado hoy: modo Vista y modo Editar

- La aplicación abre en **modo Vista**. Se puede recorrer la ciudad y hacer clic en edificios y vías para ver sus datos, pero el inspector queda deshabilitado y muestra «Modo vista: los datos no se pueden cambiar» con un botón **Editar**.
- En Vista no hay arrastre, ni nodos de vía, ni «+» para insertar nodos, ni atajos que cambien la ciudad (`Supr`, `R`, `Ctrl+D`, `Ctrl+Z/Y`, `2`, `3`, `4`). La caja de herramientas solo ofrece Seleccionar; Edificio, Carretera, Demoler, Deshacer/Rehacer e importar modelo aparecen al pulsar **Editar**.
- **Terminar edición** vuelve a Vista y a la herramienta Seleccionar.
- Código: `editMode` en `src/state/editorStore.ts`; guardas en `useGroundDrag.ts`, `RoadEditing.tsx`, `SceneCanvas.tsx`; interfaz en `Toolbox.tsx` y `PropertiesPanel.tsx`. Pruebas en `tests/integration/EditMode.test.tsx` y `tests/unit/scene/groundDragEditMode.test.ts`.

### 6.2 Lo que enseñan The Sims y los juegos de construcción

Fuentes: entrevista de Maxis, wiki y guías de la comunidad, y el sitio y diario de desarrollo de Paradox (sección 9). Casi todo sale de material de comunidad, no de documentación oficial de diseño.

| Juego | Lo documentado | Cómo lo integramos | Tarjeta |
|---|---|---|---|
| The Sims 4 | Modo Vivir y modo Construir separados; al entrar a Construir el tiempo se pausa; F1, F2 y F3 cambian de modo | **Ya está:** Vista = Vivir, Editar = Construir. Falta un atajo de teclado y, cuando exista VIDA, pausar la simulación mientras se edita | HERR-10 ✅, HERR-14 |
| The Sims 4 | Cuentagotas (tecla E): copia un objeto o un acabado para aplicarlo en otro sitio | «Copiar estilo»: tomar familia, color, pisos y cubierta de un edificio y aplicarlos a otro | HERR-14 |
| The Sims 4 | El deshacer solo cubre la sesión de construcción en curso | Nosotros conservamos 100 pasos entre modos; se añade «Descartar los cambios de esta edición» al terminar | HERR-14 |
| The Sims 4 | Catálogo con categorías y buscador; herramienta de diseño que cambia color o patrón sin coste | Catálogo de arquetipos y ficha de estilo | HERR-11 |
| The Sims 4 | Principio de Maxis «rápido, divertido, que perdona»; habitaciones que se agrandan arrastrando las paredes; los tejados sin presets en L o en U, lo más criticado | Asas para arrastrar ancho y fondo, botones de ± piso, vista previa antes de confirmar; tejado siempre automático y elegible en la ficha | HERR-11 |
| Cities: Skylines II | Guías de carretera con la pendiente en número; elevación negativa que crea trinchera y luego túnel; muelles con muro de contención; herramienta de mejora sobre un tramo existente | Elevación de vías (HERR-12), mejora de tramos (HERR-8) e intersecciones automáticas (HERR-3) | HERR-3, HERR-8, HERR-12 |

### 6.3 Catálogo de edificios (resuelve «los edificios casi siempre son los mismos»)

Hoy colocar un edificio da una caja con 5 tamaños por tipo (`BUILDING_DEFAULTS`, `src/domain/constants.ts:37-42`) y la familia de fachada sale al azar. Propuesta:

1. **Arquetipos con nombre** (datos, no mallas): «Casa republicana de 2 pisos», «Local comercial de esquina», «Edificio de apartamentos de 6 pisos», «Torre de oficinas de 15 pisos», «Iglesia», «Colegio», «Casa de bahareque». Cada uno fija familia del kit, pisos, huella por defecto, paleta y cubierta.
2. **Panel Catálogo** en modo Editar con miniatura generada por el propio kit, buscador y categorías (Antigravity).
3. **Ficha editable** en el inspector: familia, pisos, color de muro, cubierta. Cambia solo ese edificio y se deshace en un paso.
4. **Dato persistido nuevo** (`Building.style` o `archetypeId`): cambia el esquema, así que lleva migración, prueba con el guardado actual y aprobación previa del coordinador (🔒, regla 10 y AGENTS.md).
5. **Fachada ligera según el estilo** (VIS-5): el estilo elegido también se ve lejos, no solo en las zonas de detalle.

### 6.4 Plan de herramientas actualizado

La tabla HERR-0 a HERR-9 de la auditoría del 16/11 sigue vigente y ninguna tarjeta está hecha. Se añaden:

| Tarjeta | Agente | Tamaño | Contenido |
|---|---|---|---|
| HERR-10 ✅ | Claude Code | S | Modo Vista / Editar (entregado hoy) |
| HERR-11 🔒 | Claude Code (modelo y migración) → Antigravity (panel) | L | Catálogo de arquetipos y ficha de estilo (6.3) |
| HERR-12 | Claude Code → Codex | M | Herramienta de elevación de vías: subir/bajar, pendiente visible, trinchera y túnel |
| HERR-13 | Codex | M | Biblioteca de tipos de puente parametrizada |
| HERR-14 | Claude Code (estado) → Antigravity (interfaz) | M | Atajo para Editar, «Copiar estilo» (cuentagotas) y «Descartar los cambios de esta edición»; pausa de VIDA al editar cuando exista |

Orden recomendado: HERR-3 (intersecciones) y HERR-11 (catálogo) son las de más impacto para que la maqueta «se sienta» como un juego de construcción.

---

## 7. Astra 6.2 (GPT-6 Astra) para el modelado

No se encontró ningún producto llamado «Astra 6.2». Lo más cercano es **GPT-6 Astra** de OpenAI (anunciado el 3/9/2026), un modelo que maneja programas de escritorio como Blender mediante uso del computador. Lo que se sabe viene de prensa y demostraciones, no de una evaluación independiente (sección 9):

- **Puede servir para** generar hitos y objetos urbanos en Blender a partir de fotos o descripciones, y para reducir polígonos a presupuesto de juego.
- **Límites reportados:** la topología y la reconstrucción fiel de lugares reales siguen necesitando revisión humana; iterar dentro del modelo consume mucho presupuesto; los resultados pueden parecer más terminados de lo que están.

Cómo encajaría sin romper el proyecto:

1. **Como herramienta de autoría, no como servicio de la aplicación.** La maqueta sigue sin nube ni servicios pagos en ejecución (regla 11). El GLB resultante entra al repositorio como cualquier hito.
2. **Con el mismo contrato que ya cumplen los hitos de Blender** (guía visual §8): materiales `Kind_RRGGBB`, sin imágenes dentro del GLB, ≤ 25.000 triángulos y ≤ 2 MB por hito, orientación +Z y anclaje a su `Building` editable. El script que lo genera queda versionado en `art/`, para que se pueda regenerar.
3. **Como un agente más del protocolo**, con turno y tarjeta (`docs/roadmap/PROTOCOLO-AGENTES.md`), y revisado por otro agente.
4. **Prueba piloto acotada** antes de adoptarlo: un hito (por ejemplo, un puente peatonal de la Circunvalar) comparado contra el mismo hito hecho con `meshkit.py`, midiendo triángulos, tiempo y calidad visual.

---

## 8. Decisiones que necesita el coordinador

1. **«Vico»:** ¿qué lugar o puente es? No figura en los datos OSM ni en las fuentes consultadas.
2. **Catálogo de edificios (HERR-11):** cambia el esquema del proyecto; requiere su aprobación.
3. **Astra:** confirmar si se refería a GPT-6 Astra y si autoriza el piloto (sección 7).
4. ~~**Orden:** ¿la plaza antes que CAP-X1 y CAP-X2?~~ Resuelto el 19/11: la plaza primero (sección 10.2).
5. **Paralelo:** ¿autoriza que Codex haga el arte de la plaza en un worktree aparte mientras Claude Code trabaja en `src/`? (sección 10.3).
6. **Monumento:** ¿hasta qué grado de parecido con la obra original? (nota de la sección 4.3).

---

## 9. Fuentes

- Rockstar Advanced Game Engine (Wikipedia): https://en.wikipedia.org/wiki/Rockstar_Advanced_Game_Engine
- Adrian Courrèges, *GTA V — Graphics Study* (partes 1 y 2): https://www.adriancourreges.com/blog/2015/11/02/gta-v-graphics-study/ y https://adriancourreges.com/blog/2015/11/02/gta-v-graphics-study-part-2
- three.js, `BatchedMesh`: https://threejs.org/docs/pages/BatchedMesh.html; ejemplo de LOD con BVH: https://threejs.org/examples/webgl_batch_lod_bvh.html; extensión: https://github.com/agargaro/batched-mesh-extensions/
- Foro de three.js sobre LOD y llamadas de dibujo: https://discourse.threejs.org/t/when-is-it-actually-beneficial-to-use-lod-in-three-js-for-performance/87697
- Euphoria en GTA IV: https://en.wikipedia.org/wiki/Euphoria_(software) y https://www.gamedeveloper.com/pc/product-i-grand-theft-auto-iv-i-using-naturalmotion-s-euphoria
- The Sims 4, modo construcción (wiki): https://www.thesimswiki.com/wiki/Build_mode_(The_Sims_4); arte conceptual y entrevista de Maxis: https://www.ea.com/news/see-early-concept-art-from-the-sims-4; atajos de Vivir, Construir y Comprar y cuentagotas: https://simscommunity.info/2022/01/24/the-sims-4-build-buy-hotkey-guide/ y https://simscommunity.info/2016/06/16/the-sims-4-build-mode-tool-tips
- Cities: Skylines II, herramientas de carretera: https://paradoxinteractive.com/games/cities-skylines-ii/features/road-tools; diario de desarrollo de muelles: https://admin-forum.paradoxplaza.com/forum/developer-diary/quays-piers-developer-diary.1766166
- GPT-6 Astra: https://gigazine.net/news/20260904-openai-gpt-6-astra/, https://runtimewire.com/article/gpt-6-astra-blender-scene-control-stefan-vaskevich, https://community.openai.com/t/how-does-gpt-6-actually-generate-3d-models-in-release-demo-via-codex-local-blender-or-mcps-apis/1395391, https://hackernoon.com/gpt-6-astra-vs-meshy-7-for-3d-creation-what-three-creator-workflows-reveal

---

## 10. Reparto y hoja de ruta

### 10.1 Qué se delega y qué se queda en Claude Code

Criterio: Claude Code conserva lo que define la arquitectura o toca el núcleo compartido (render a escala, rendimiento, modelo de datos y migraciones 🔒, calles y rasantes) y revisa todo lo delegado (AGENTS.md, regla 4). Se delega lo que tiene un contrato cerrado: arte en Blender, referencias, paneles, pruebas E2E y auditoría.

| Agente | Tareas delegadas | Por qué a ese agente |
|---|---|---|
| **Codex** | Plaza: PLAZA-0, PLAZA-1, PLAZA-3, PLAZA-5, PLAZA-6, PLAZA-8 · Corredor: CAP-X1, CAP-X2 (ya en cola) · Circunvalar: CIRC-A1 (referencias) · Herramientas: HERR-2, HERR-3 🔒, HERR-4 🔒, HERR-5, HERR-13 (puentes) · Ciudad: VIS-2, VIS-3 | Hizo el piloto de la plaza (GLB de la Catedral), CAP-A1 y el viaducto; maneja Blender y referencias con licencia |
| **Antigravity** | PLAZA-9, PLAZA-10 · HERR-1, HERR-6 · panel del catálogo de HERR-11 y la interfaz de HERR-14 (después del modelo) | Interfaz y pruebas E2E, según el protocolo |
| **OpenCode** | Auditoría en solo lectura al cerrar cada fase: mediciones reproducibles, fidelidad frente a las referencias e intento de editar en modo Vista por cualquier camino | Mirada independiente |
| **Claude Code** (no se delega) | REND-1 a REND-6 · PLAZA-2, PLAZA-4, PLAZA-7 · HERR-11 (modelo y migración 🔒), HERR-12 (diseño) · CIRC-C1, CIRC-C2 · CAP-C3, CAP-C4 (en cola) · revisión de cada lote | Núcleo compartido y decisiones de arquitectura |

### 10.2 Orden propuesto

Lotes de dos tarjetas como máximo (protocolo, límite de consumo).

| Fase | Claude Code | Codex | Antigravity | Puerta |
|---|---|---|---|---|
| A — Plaza y margen de rendimiento | REND-1, REND-2 → PLAZA-2 → PLAZA-4 | Lote 1: PLAZA-0, PLAZA-1 · Lote 2: PLAZA-3, PLAZA-5 | — | Revisión de cada lote |
| B — Plaza completa | PLAZA-7 | Lote 3: PLAZA-6, PLAZA-8 | PLAZA-9, PLAZA-10 | OpenCode audita la plaza; el coordinador aprueba con los trípticos |
| C — Corredor y herramientas | CAP-C3, HERR-11 (modelo 🔒), HERR-14 (estado), REND-3 | CAP-X1, CAP-X2 → HERR-3 🔒 | Paneles de HERR-11 y HERR-14 | OpenCode |
| D — Circunvalar y puentes | CIRC-C1, CIRC-C2, REND-5 | CIRC-A1, HERR-13 | HERR-6 | OpenCode |
| E — Ciudad | VIS-1, VIS-4, VIS-5, CAP-C4 | VIS-2, VIS-3 | E2E de la ciudad | Puerta de fase |

La plaza va antes que CAP-X1 y CAP-X2, que estaban en cola para Codex: lo decidió el coordinador el 19/11 («si, dale a la plaza primero»).

### 10.3 Ir más rápido sin romper la regla 1

Las tarjetas de arte de Codex (PLAZA-0, -1, -3, -5 y -8) solo tocan `art/`, `public/models/` y `docs/evidence/G1/PLAZA-SALTO/`, y Claude Code no toca esos archivos. Por eso pueden hacerse **en paralelo, en un worktree aparte**, como ya se hizo con CIUDAD-VICTORIA-1 el 17/11. Claude Code integra y revisa cada lote. Hace falta la autorización expresa del coordinador para cada lote. Las tarjetas que tocan `src/` siguen con un solo escritor por turno.
