# Editor educativo Pereira 2050

Entrega de la rama `claude/editor-educativo` (desde `a624352`, sin merge ni push). Pensado para estudiantes de unos 14 años que no saben modelado 3D.

## Qué puede hacer un estudiante

Al abrir la aplicación aparece el **editor sencillo**. Todo se hace con estas acciones, siempre a la vista:

| Acción | Dónde | Qué hace |
|---|---|---|
| Ir a un lugar | Barra izquierda | Lleva la cámara a la Plaza de Bolívar, la Catedral, el Viaducto… |
| Editar mi propuesta | Barra izquierda | Activa la edición. Sin ella la ciudad solo se mira. |
| Elegir edificio | Barra izquierda | Un clic en un edificio abre su tarjeta a la derecha. |
| Cambiar apariencia | Tarjeta del edificio | Color de la fachada, cubierta, o sustituirlo por otro edificio del catálogo. Cada cambio se ve al instante. |
| Plantar árbol | Barra izquierda | Se elige el árbol, se ve la vista previa (círculo verde o rojo con la razón) y un clic lo planta. |
| Demoler | Barra izquierda o tarjeta | Quita un edificio, un árbol o una calle. |
| Calles | Tarjeta de la calle | «Quitar esta calle» o «Convertir en corredor verde». |
| Deshacer / Rehacer | Barra izquierda | Revierte o repite el último cambio. |
| Guardar propuesta | Barra izquierda | Guarda ya, y dice a qué hora. Además se guarda sola. |

La insignia de arriba dice qué ciudad se ve: **Ciudad de referencia** (los datos abiertos tal como llegan) o **Mi propuesta para Pereira 2050** (la referencia más los cambios del estudiante). La referencia nunca se modifica: los cambios viven en el almacenamiento del navegador y «Volver a la ciudad de referencia» (en «Más opciones») los descarta, con confirmación. «Descargar copia de mi propuesta» guarda un archivo.

El **modo avanzado** (la caja de herramientas y los paneles de siempre) está en «Más opciones → Abrir herramientas avanzadas», y desde la caja avanzada se vuelve con «Volver al editor sencillo». La elección se recuerda; `?modo=avanzado` y `?modo=sencillo` la fuerzan.

### Protecciones

- Los edificios emblemáticos (Catedral, frentes de la plaza, hitos) conservan su aspecto y no se pueden demoler en el editor sencillo; la tarjeta lo explica y la herramienta Demoler avisa.
- Los modelos importados se conservan tal como se cargaron.
- Los puentes y túneles (el viaducto) no se pueden quitar en el editor sencillo.
- El modo avanzado conserva su comportamiento anterior.

## Cómo está hecho (sin editor paralelo)

Todo pasa por los comandos y el almacén de proyecto que ya existían: cada cambio es un comando sobre `UrbanProject`, así que deshacer, rehacer, autoguardado, exportar e importar funcionan sin código nuevo.

| Pieza | Archivos |
|---|---|
| Interfaz sencilla | `src/ui/student/*` (barra, tarjetas de edificio, calle y árbol, insignia), elegida en `src/App.tsx` por `src/state/uiModeStore.ts` |
| Lenguaje claro | `src/domain/studentAppearance.ts`: nombres («Ladrillo rojizo»), qué ofrece cada edificio, protecciones |
| Árboles | `src/domain/propPlacement.ts` (reglas), `src/domain/commands/props.ts`, `src/scene/PlacedPropsLayer.tsx`, `src/scene/PlantingGhost.tsx`, `src/scene/plantActions.ts`, `src/scene/props/urbanElements.ts` |
| Demolición segura | `demolishBuilding` (`commands/buildings.ts`), `src/state/demolish.ts` |
| Corredor verde | `convertRoadToGreenCorridor` y `corridorPolygon` (`commands/roads.ts`) |
| Propuesta | `src/state/proposalStore.ts`, `src/ui/projectFiles.ts` |

`useBuildingModelSwap` es la lógica de «sustituir por otro edificio del catálogo»: la comparten el panel avanzado y la tarjeta sencilla.

### Árboles: reutilizan el catálogo, no hay una segunda biblioteca

Los árboles salen de `public/models/urban-elements/catalog.json` (categoría `arboles`: guayacán amarillo, guayacán rosado y árbol de andén con alcorque). El proyecto solo guarda `{ id, elementId, position, rotationDeg }`; el modelo nunca se copia al archivo. Cada GLB se carga una vez y se clona por árbol.

Reglas de colocación (`checkTreePlacement`), con mensaje en español: dentro de la ciudad; no dentro de un edificio; no sobre la calzada (el andén sí); no en agua; no a menos de 3 m de otro árbol; los puentes y túneles no cuentan como suelo.

Los árboles que ya dibujaba la ciudad (`TreesLayer`, dispersión procedural) son otra cosa: no se guardan y no se pueden editar. No hay forma barata de saber si hay uno exactamente en el punto, así que un árbol plantado puede quedar junto a uno procedural.

### Persistencia: campo aditivo, versión intacta

`UrbanProject.props` es un campo **opcional** del esquema v3. No se subió `schemaVersion`:

- Los proyectos anteriores se abren igual (sin `props`).
- La validación (`schema.ts`) exige un `elementId` con forma de identificador del catálogo (`^[a-z0-9][a-z0-9-]{0,79}$`) e ids únicos.
- Una versión anterior de la aplicación que abra un archivo con árboles los ignorará en silencio (zod descarta claves desconocidas). Si se quiere que lo rechace, hace falta subir la versión, que requiere autorización.

## Fase 5: calles y la siguiente entrega

### Lo que ya funciona

Quitar una calle usa `deleteRoad`, que ya existía. La calle sale de `project.roads`, de donde se construye el grafo del tráfico (`buildRoadGraph`), así que **el tráfico deja de usarla**, no solo se oculta el pavimento. `tests/unit/domain/roadRemoval.test.ts` lo demuestra: con la calle quitada, ninguna ruta de ningún vehículo la cruza (y la prueba de control confirma que sí la cruzaban antes). Es un paso de deshacer, sobrevive a guardar y cargar, y no toca el grafo, `RoadsLayer.tsx` ni el esquema.

«Convertir en corredor verde» (`convertRoadToGreenCorridor`) quita la calle y añade un `Area` de tipo `parque` con el espacio de la calle y sus andenes. Los parques ya se pintan y se pueblan de árboles, y no alteran el terreno al recargar (el acondicionamiento solo mira `plaza` y `agua`).

### Lo que NO se hizo y qué se necesita

Estos puntos tocan el grafo, la persistencia o archivos reservados, así que se dejan como contrato:

1. **El terreno bajo una calle quitada.** `worldStore.setReady` calcula una sola vez, al cargar, el nivelado de las calles (`streets`, `groundAt`). Una calle quitada deja su desmonte/terraplén durante la sesión y lo pierde al recargar (el terreno vuelve a su pendiente natural). *Contrato:* que `streets`/`groundAt` se recalculen cuando cambie `project.roads` (o se deriven de ella), de modo que sesión y recarga coincidan. Archivos: `worldStore.ts`, `streetGrades.ts`, `gradeProfile.ts`, `terrainConditioning.ts`.
2. **Quitar un tramo, no la calle entera.** Una vía es un camino completo: la mediana mide 56 m y el 90 % menos de 167 m, pero 284 pasan de 300 m y 7 de 1 km (máx. 1,57 km). *Contrato:* comandos `splitRoadAt(project, roadId, nodeId)` y `removeRoadSpan(project, roadId, fromNodeId, toNodeId)` que respeten los empalmes (`cleanJunctions`) y generen ids estables.
3. **El tráfico se reinicia entero.** `TrafficLayer` recrea todos los vehículos cuando cambia el grafo; al quitar una calle hay un salto visible. *Contrato:* replanificar solo los vehículos cuya ruta usaba una arista quitada.
4. **Parques estrechos con borde dentado.** El suelo se pinta en un lienzo de 4096 px sobre toda la ciudad (≈ 2,3 m por píxel), así que una calle de 8 m son 3 px. *Contrato:* pintar las áreas estrechas como geometría o calcomanía (`Ground.tsx`, `RoadsLayer.tsx`).
5. **Vías «retiradas» recuperables como dato.** Hoy una calle quitada desaparece del proyecto y solo vuelve con Deshacer o restaurando la referencia. Para mostrar «qué cambió respecto a la referencia» haría falta un estado (`Road.closed`, o una lista de ids retirados): es un cambio de esquema y requiere autorización.

## Prueba de usabilidad

### Qué verifican las pruebas automáticas

| Prueba | Qué demuestra |
|---|---|
| `tests/e2e/student-editor.spec.ts` | El recorrido de tres acciones en el navegador: cambia la fachada, planta tres árboles, deshace y rehace, guarda, recarga y encuentra todo; vuelve a la referencia. Capturas en `docs/evidence/G1/EDITOR-EDUCATIVO/`. |
| `tests/integration/StudentEditor.test.tsx` | Las seis acciones, las protecciones, el aviso de guardado fallido y que **no se ve ningún término técnico** (GLB, shader, slot, schemaVersion, códigos de material). |
| `tests/unit/domain/commands/props.test.ts` | Reglas de colocación, deshacer, guardar y cargar árboles. |
| `tests/unit/domain/studentAppearance.test.ts` | Nombres comprensibles y qué ofrece cada edificio. |
| `tests/unit/domain/roadRemoval.test.ts`, `.../greenCorridor.test.ts` | El tráfico no usa la calle quitada; el corredor verde. |

### Qué NO pueden decir: se necesita una prueba con estudiantes

Las pruebas comprueban que las funciones existen y funcionan. No pueden saber si un estudiante de 14 años las **entiende**. Falta probar con 4 a 6 estudiantes, uno por vez, sin explicarles nada:

1. Tarea 1: «Cambia el color de la fachada de un edificio». Tarea 2: «Planta tres árboles». Tarea 3: «Guarda tu trabajo, cierra y vuelve a abrir».
2. Observar sin ayudar: tiempo hasta el primer cambio, dudas, clics en el sitio equivocado, y si encuentran «Editar mi propuesta» solos.
3. Preguntar: «¿Qué crees que hace el círculo rojo?», «¿Cómo sabes que tu trabajo quedó guardado?», «¿Qué pasaría si pulsas Volver a la ciudad de referencia?».
4. Puntos con más riesgo: que descubran que hay que pulsar «Editar mi propuesta» antes de cambiar; que entiendan que la **ciudad de referencia no se pierde**; que el color «Automático» (la «A») se interprete bien; que las calles largas se quitan completas.

Criterio sugerido: 5 de 6 completan las tres tareas sin ayuda en menos de 10 minutos.

## Límites conocidos

- La aproximación geográfica es la de los datos abiertos; las alturas sin dato siguen marcadas como estimadas.
- No se ha medido el rendimiento con la GPU objetivo. La validación de colocación cuesta unos 2 ms con los 40 015 edificios y 9 621 vías (medido en el navegador).
- No hay comparación visual lado a lado entre la referencia y la propuesta; la insignia solo dice cuál se ve.
- El selector «Ir a un lugar» muestra los lugares que ya listaba la caja avanzada.
