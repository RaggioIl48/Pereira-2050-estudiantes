# CENTRO-A-PIE-1 · Tarjetas por agente

**Claude Code, 18/11/2026.** Base `c549afe` en `claude/unity-visual-port`. Parte de la fase 1 ya entregada: [registro del corredor](../docs/evidence/G1/CENTRO-A-PIE-1/REGISTRO-CORREDOR.md) y [cámaras](../docs/evidence/G1/CENTRO-A-PIE-1/cameras.json). Encargo: [CENTRO-A-PIE-1](2026-11-17-CENTRO-A-PIE-1-encargo.md). Base técnica: [RASANTES-1](2026-11-17-RASANTES-1-encargo.md).

**Toda tarjeta obedece la [guía visual Pereira 2050](../docs/GUIA-VISUAL-PEREIRA-2050.md).** Quien no la haya leído completa no empieza. Las tarjetas citan sus secciones (§) en lugar de repetirlas.

## Qué falta para que la ciudad se vea muy bien

La plaza ya demostró la receta (§1): luz con sombras, oclusión de contacto, PBR calibrado y detalle de kit. Lo que hoy rompe la ilusión a pie, en orden de impacto:

1. **No existe la calle como sección.** Calzada pegada a la fachada, sin andén, sardinel ni ciclorruta fuera del borde de la plaza (§16). Es lo primero que nota un pereirano.
2. **Cortes y saltos del suelo.** Pavimento atravesado por el terreno (Calle 4, cauce) y umbrales que flotan o se entierran en ladera (registro, §2).
3. **Planta baja genérica.** El kit asigna familia por tirada sembrada (§6.1); sin evidencia, los frentes no se reconocen.
4. **Arbolado primitivo** fuera de las zonas de detalle: troncos y conos (`TreesLayer.tsx`, §9.4, R-3).
5. **Vida quieta y transiciones de pavimento** entre plaza, andén y calzada.

Las tarjetas atacan esos cinco puntos sobre el corredor de 554 m, con la manzana Carrera 8 / Calle 17 / Carrera 9 / Calle 18 como estándar.

## Orden de turnos

Un solo escritor a la vez (`AGENTS.md`, regla 1). Lotes de 2 tarjetas como máximo (protocolo, límite de consumo). El coordinador pasa el turno en `STATE.md`.

| Turno | Agente | Lote | Depende de |
|---|---|---|---|
| 1 | Codex | CAP-A1 | registro de fase 1 |
| 2 | Claude Code | CAP-C1, CAP-C2 | CAP-A1 (anchos y umbrales) |
| 3 | Claude Code | CAP-C5 | CAP-C1 |
| 4 | Codex | CAP-X1, CAP-X2 | CAP-C1, CAP-C5 |
| 5 | Claude Code | CAP-C3 | CAP-C2, CAP-X2 |
| 6 | Codex | CAP-A2, CAP-A3 | CAP-C3 |
| 7 | Codex | CAP-X3 | CAP-C3 (no toca sus archivos) |
| 8 | Claude Code | CAP-C4 | todo lo anterior |
| 9 | Codex | CAP-A4 | CAP-C4 |
| 10 | OpenCode | CAP-O1, CAP-O2 (solo lectura) | CAP-A4 |

CAP-C5 se insertó como turno 3 por decisión del coordinador (19/11/2026), antes de CAP-X2.

Lista común de terminado en todas: prueba vista fallar antes del cambio (§0.7), `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`; E2E pertinentes; un commit por tarjeta con Conventional Commits; capturas «antes» y «después» con `cameras.json` (§13.3); A/B alternado en la Radeon 760M con el equipo registrado (§12.3); `git checkout -- docs/evidence` tras las E2E salvo lo que la tarjeta crea (§13.2). Nadie declara aceptación visual: el coordinador aprueba (§0.8).

---

## Codex

### CAP-A1 — Referencias a pie del corredor
Antigravity · M · Depende de: registro de fase 1
Archivos: `docs/evidence/G1/CENTRO-A-PIE-1/REFERENCIAS.md`, `docs/evidence/G1/CENTRO-A-PIE-1/fotos/**` (solo imágenes con licencia que permita guardarlas), `docs/evidence/G1/CENTRO-A-PIE-1/REGISTRO-CORREDOR.md` (solo filas P → D/E de las secciones 5 y 6)
Contrato:
- Por cada una de las 6 cámaras y por cada frente de la manzana de referencia: al menos una foto a pie con URL, autor, licencia, fecha, orientación (rumbo) y punto (x, z) del proyecto. Fuentes admitidas: fotos del coordinador, Wikimedia Commons, Mapillary (CC BY-SA). Street View solo como consulta, sin guardar capturas.
- Tabla de medidas por tramo 5 y 6: calzada, ciclorruta, andén por lado, altura de sardinel, pavimento, árboles y mobiliario. Cada valor con clase D (medido en foto con referencia de escala citada), E (estimado y por qué) o P.
- Umbral de cada acceso de los frentes norte y este de la manzana: escalones contados, rampa sí/no.
- Familia de fachada por edificio de los dos frentes (`republican_arcade`, `commercial_gallery`, `office_tower`… §6.2) solo cuando la foto la sostiene.
- Los nombres «plaza Botío», «cerco Umbalá» y «plazas de descanso del vectorio»: confirmar con punto, foto y fuente, o descartarlos por escrito.
Pruebas: no aplica código; la verificación es que cada fila tenga fuente y clase.
Hecho si: las 6 vistas y los 18 edificios de los dos frentes (la esquina NE cuenta una vez) tienen al menos una referencia; ninguna medida sin clase; licencias en la tabla.

### CAP-A2 — Accesos de Éxito, Centro Comercial Victoria y bordes de las plazas
Antigravity · L · Depende de: CAP-C3
Archivos: `art/zones/ciudad-victoria/build_exito_victoria.py`, `art/zones/ciudad-victoria/build_centro_comercial_victoria.py`, `public/models/zones/ciudad-victoria/exito-victoria.glb`, `public/models/zones/ciudad-victoria/centro-comercial-victoria.glb`, `src/domain/world/zones.ts` (solo `CIUDAD_VICTORIA_ZONE`), `docs/evidence/G1/CENTRO-A-PIE-1/A2/**`, pruebas unitarias de colocación existentes
Contrato:
- Conservar IDs, huellas y anclajes (`bld_osm_w132158834`, `bld_osm_w511379937`). Fachada principal a `+Z` local, origen en el centro de la fachada a nivel del suelo (§8.3).
- El acceso más visible de cada edificio: retranqueo, marquesina con vuelo y altura libre medidos sobre foto, paños de vidrio `Glass_`/`GlassLit_`, zócalo. La marquesina y el umbral quedan sobre la cota de andén que devuelve CAP-C1 en ese punto (≤ 5 cm).
- Materiales solo `Kind_RRGGBB` existentes (§5); sin imágenes en el GLB (§0.3). ≤ 25.000 triángulos y ≤ 2 MB por hito (§8.6). Sin marcas comerciales.
- Bordes de ambas plazas: transición de pavimento plaza → andén con los tipos `Paving`/`Sidewalk`/`Curb` (no tipos nuevos sin aprobación, §5.6).
- Tabla «elemento en la foto → cambio en el GLB» en `A2/README.md`.
Pruebas: colocación con datos por defecto, mover/girar/redimensionar/demoler (patrón `cathedralModel.test.ts`, §8.4); la marquesina no invade la calzada.
Hecho si: comparativa foto / antes / después desde `02-peatonal-exito` y desde Calle 17; presupuesto de triángulos y p95 registrados.

### CAP-A3 — Frentes de Calle 17 y mobiliario observado
Antigravity · M · Depende de: CAP-C3
Archivos: `src/domain/world/zones.ts` (nueva entrada `buildingSpecs` de una zona `centro-a-pie`, creada por CAP-C3), `src/domain/world/streetLife.ts` (solo puntos observados), `tests/unit/domain/streetLife.test.ts`, `tests/unit/domain/zones.test.ts`, `docs/evidence/G1/CENTRO-A-PIE-1/A3/**`
Contrato:
- Extender el estándar de CAP-C3 a los frentes de Calle 17 entre Carrera 9 y Ciudad Victoria: arquetipo por edificio **solo** con foto de CAP-A1; `heightEvidence` honesto.
- Árboles, faroles, bancas y paradas en las posiciones observadas, no por la tirada genérica (§9.2). Nada dentro de edificios, calzada ni ciclorruta.
Pruebas: conteos exactos de objetos y edificios detallados, determinismo, no solapamiento (§13.1).
Hecho si: capturas desde `03` y `04`, conteos y p95 registrados.

### CAP-A4 — Paseo E2E y comparativa por parada
Antigravity · M · Depende de: CAP-C4
Archivos: `tests/e2e/centro-a-pie.spec.ts`, `docs/evidence/G1/CENTRO-A-PIE-1/paseo/**`, `docs/MANUAL_TESTS.md` (una fila, estado vacío)
Contrato:
- Playwright recorre en Caminar la ruta del registro: salida de Plaza de Bolívar, cruce de Calle 18, giro a Calle 17, Megabús, llegada a Victoria y acceso a Éxito o al centro comercial. En cada parada: altura de los pies vs. superficie visible ≤ 5 cm, sin caída ni flotación.
- Recorrido aparte por el viaducto (`viaduct-visual.spec.ts` sin cambiar su contrato).
- Por parada, triptico foto real / antes / después con `scripts/evidence/compose-comparison.ps1` y nota de qué cambió y qué dato lo sostiene: ancho de andén frente a calzada, ritmo de fachadas, línea de cubierta, posición de entradas, nivel de acceso.
Pruebas: la propia spec; falla con la base `c549afe` en al menos una parada (flotación o corte documentado).
Hecho si: spec verde en Chromium, trípticos de las 6 cámaras, fila en `MANUAL_TESTS.md`.

---

## Claude Code

### CAP-C1 — Núcleo de rasantes compartidas 🔒
Claude Code · L · Depende de: CAP-A1
Archivos: `src/domain/geometry/gradeProfile.ts` (nuevo), `src/domain/geometry/roadMesh.ts`, `src/domain/terrainConditioning.ts`, `src/domain/walk.ts`, `src/scene/RoadsLayer.tsx`, `src/scene/RoadEditing.tsx`, `src/persistence/loadWorld.ts`, `src/state/worldStore.ts`, `scripts/evidence/audit-road-grades.ts`, pruebas en `tests/unit/domain/geometry/`
Contrato:
- Un perfil vertical por vía derivado de sus nodos y de **puntos de altura** con procedencia (`source: "terrain" | "junction" | "deck" | "reference"`, más `evidence: observed | derived | estimated`).
- Superficie única `surfaceHeightAt(x, z, level)` consultada por malla vial, marcas, previsualización de edición y Caminar. `level` separa tablero, calle baja y cauce en cruces superpuestos.
- Empalmes a nivel comparten cota: bordes que deben unirse a ≤ 5 cm. Corte y relleno local con transición, sin tocar la cuadrícula de origen.
- IDs, Deshacer y carga de guardados intactos. Si el perfil necesita persistirse, sube versión de esquema con migración y prueba de carga del guardado actual; requiere aprobación previa del coordinador (por eso 🔒).
Pruebas: caso determinista de perfil; Caminar = superficie visible ≤ 5 cm en puntos de control; los 2.970 puntos de 113 puentes sin intersecciones nuevas; mover nodo → regenera; Deshacer; reabrir guardado.
Hecho si: auditoría de pendientes repetida dentro y fuera del perímetro; p95 sin regresión medible.

### CAP-C2 — Sección de calle: calzada, ciclorruta, sardinel y andén
Claude Code · L · Depende de: CAP-C1
Archivos: `src/domain/geometry/streetSection.ts` (nuevo), `src/domain/geometry/roadMesh.ts`, `src/scene/RoadsLayer.tsx`, `src/scene/materials/surfaceMaterials.ts` (sin tipos con textura nuevos), `src/domain/walk.ts`, pruebas en `tests/unit/domain/geometry/` y `tests/unit/scene/rendering.test.ts`
Contrato:
- Sección derivada de los datos de la vía (tipo, carriles, etiquetas OSM de ciclorruta y acera) con valores por defecto marcados como estimados y anulables por los anchos de CAP-A1.
- Andén `Sidewalk_` a cota de sardinel (`Curb_`, altura de CAP-A1 o 0,15 m estimado), ciclorruta con `Marking_`/`Paint_`, rebajes en cruces peatonales. Todo sobre `surfaceHeightAt`.
- El andén reemplaza la franja de terreno entre calzada y fachada: Caminar pisa el andén, no el terreno.
- Fusión por tipo de material (§5.5), `raycast` desactivado en decoración, interruptor de calidad propio (§11.3).
Pruebas: anchos por tipo; la calzada no invade el andén; el andén no invade edificios (margen 0,1 m); sardinel continuo salvo rebajes; regenera al mover un nodo.
Hecho si: corredor completo con sección; capturas `01`–`04` muestran andén, sardinel y ciclorruta; p95 y draw calls registrados.

### CAP-C3 — Manzana de referencia
Claude Code · L · Depende de: CAP-C2, CAP-X2
Archivos: `src/domain/world/zones.ts` (zona `centro-a-pie`), `src/scene/geometry/facadeKit/{facades,detailedBuildings,meshBuilder}.ts`, `experiments/unity-catedral-urp/pipeline/meshkit.py` (solo si se añade primitiva, §6.4), `art/zones/centro-a-pie/**`, `public/models/zones/centro-a-pie/**`, pruebas en `tests/unit/scene/facadeKit.test.ts` y `tests/unit/domain/zones.test.ts`, `docs/evidence/G1/CENTRO-A-PIE-1/C3/**`
Contrato:
- Manzana Carrera 8 / Calle 17 / Carrera 9 / Calle 18 (45 edificios del registro) desde el terreno hasta la altura de los ojos.
- Zócalo y umbral de cada edificio a la cota de andén en su puerta (no al centro de la huella), con escalones cuando la ladera lo pide.
- Planta baja por evidencia de CAP-A1: profundidad de vitrinas y accesos, marquesinas y toldos con vuelo medido, rótulos genéricos sin marcas.
- GLB solo para piezas singulares que lo justifiquen (§8), vinculadas a su `Building`.
- Fija los datos y archivos que consumen CAP-A2 y CAP-A3 (contrato escrito en `C3/README.md`).
Pruebas: determinismo por id, `owners` por triángulo intactos, seguimiento de ediciones, umbral sobre el andén ≤ 5 cm.
Hecho si: comparativa foto / antes / después de `02`, `03` y `05`; zonas lejanas sin aumento de coste (A/B).

### CAP-C4 — Integración y uniones entre zonas
Claude Code · M · Depende de: todas las anteriores
Archivos: los de las tarjetas previas, solo para resolver uniones; `handoffs/STATE.md`; `docs/LIMITATIONS.md`; resumen del lote
Contrato: el paseo completo funciona en la aplicación normal (`/`) con Three.js r160 y R3F; uniones plaza ↔ andén ↔ calle continuas; regresiones documentadas.
Hecho si: suite completa y `npm run test:e2e` verdes; A/B final draw calls, triángulos y p95 a 1080p (§12); limitaciones registradas.

### CAP-C5 — Nivel de la plaza de Ciudad Victoria frente a Calle 17
Claude Code · M · Depende de: CAP-C1 · Abierta por el coordinador el 19/11/2026 (hallazgo L8 de CAP-C1)
Archivos: `src/domain/terrainConditioning.ts` (solo `flattenPlazas` y sus constantes), `src/domain/world/streetGrades.ts` (solo si cambia el tramo de Calle 17), `scripts/evidence/audit-road-grades.ts`, pruebas en `tests/unit/domain/` (terreno y `gradeProfile.test.ts`), `docs/evidence/G1/CENTRO-A-PIE-1/C5/**`
Problema: en el terreno acondicionado de base, Carrera 9 × Calle 17 queda a −15,5 m (nivel de la plaza de Ciudad Victoria) en vez de −7,2 m (cuadrícula de origen). `flattenPlazas` fija la plaza a la mediana de las cotas de su borde y arrastra el entorno con una transición de 60 m. Resultado: Calle 17 entre Carreras 9 y 8 sube unos 14 m en unos 70 m (31 % en 5 m) donde el origen da cerca de un 6 %. Es anterior a CAP-C1.
Contrato:
- Diagnóstico primero, en `C5/README.md`: qué plazas se agrupan con la de Ciudad Victoria, cota de cada una frente al origen y qué vértices de Calle 17 caen dentro de la transición.
- La pendiente de Calle 17 entre Carreras 9 y 8 queda cerca de la del origen (objetivo ≤ 12 % en 5 m, a confirmar con el diagnóstico) sin que el terreno atraviese pavimento ni andén.
- La plaza sigue plana y su cota cambia lo mínimo: los hitos de CIUDAD-VICTORIA-1 (Éxito, Centro Comercial Victoria, pavimento de la plaza) siguen apoyados en el suelo sin flotar ni enterrarse (≤ 5 cm en sus anclajes).
- Plaza de Bolívar y el resto de plazas no cambian de cota (comparación exacta antes/después).
- Sin cambio de esquema ni de guardados; la cuadrícula de origen no se toca.
Pruebas: falla antes del cambio con la pendiente actual de Calle 17; anclajes de los hitos de Ciudad Victoria sobre el terreno; cotas de las demás plazas idénticas; las pruebas de `gradeProfile` y del viaducto siguen verdes.
Hecho si: auditoría de pendientes repetida (red completa y corredor); capturas `03` y `04` antes/después; p95 registrado.
Orden: turno 3, antes de CAP-X2 (decisión del coordinador, 19/11/2026), porque los empalmes del corredor en Calle 17 dependen de esta cota.

---

## Codex

### CAP-X1 — Calle 4 y tramo del cauce con el contrato del núcleo
Codex · M · Depende de: CAP-C1
Archivos: puntos de altura de `road_osm_75563672` y `road_osm_1008845798` en el registro que defina CAP-C1, `scripts/evidence/audit-road-grades.ts`, `tests/unit/domain/terrainConditioning.test.ts`, `tests/unit/domain/geometry/viaduct.test.ts`, `docs/evidence/G1/RASANTES-1/**`
Contrato: aplicar los puntos de altura de RASANTES-1 sin cambiar el núcleo. Si el núcleo no basta, parar y avisar a Claude Code (no parchear `gradeProfile.ts`).
Pruebas: pendientes en ventanas de 5 y 20 m dentro del intervalo justificado por tramo; terreno sin atravesar pavimento; tablero y cauce independientes; 2.970 puntos sin intersecciones nuevas.
Hecho si: perfiles antes/después por tramo y capturas peatonal y oblicua.

### CAP-X2 — Empalmes del corredor
Codex · M · Depende de: CAP-C1
Archivos: puntos de altura de las 10 vías y 11 empalmes del registro (sección 2.1), `tests/unit/domain/geometry/` (casos del corredor), `docs/evidence/G1/CENTRO-A-PIE-1/X2/**`
Contrato: perfil longitudinal por tramo; bordes a ≤ 5 cm en cada empalme a nivel; rampas y rebajes donde CAP-A1 los observó; revisar los dos máximos de origen (20,1 % en 5 m en `jct_osm_901471149`; 18,2 % en 20 m antes de Calle 18) y decir si son cuadrícula o ladera.
Pruebas: un caso por empalme; Caminar cruza cada uno sin salto.
Hecho si: tabla de empalmes con cota, procedencia y desvío medido.

### CAP-X3 — Arbolado de ciudad con la biblioteca
Codex · M · Depende de: CAP-C3 (sin tocar sus archivos)
Archivos: `src/scene/TreesLayer.tsx`, `src/scene/props/propLibrary.ts`, `tests/unit/scene/` (prueba nueva), `docs/evidence/G1/CENTRO-A-PIE-1/X3/**`
Contrato: reemplazar tronco + cono por `tree_lite` instanciado (`InstancedMesh`, §9.4 y §12.5) en toda la ciudad, con variante y escala sembradas por posición; sin árboles en calzada, andén ni ciclorruta; interruptor de calidad.
Pruebas: conteo igual al actual, determinismo, ninguna instancia sobre superficie vial.
Hecho si: vista aérea y oblicua antes/después; p95 dentro del presupuesto con A/B alternado.

---

## OpenCode (solo lectura)

### CAP-O1 — Referencias frente a geometría
OpenCode · S · Depende de: CAP-A4
Archivos: ninguno (informe en el chat del coordinador o en `handoffs/<fecha>-CENTRO-A-PIE-1-auditoria.md` si el coordinador le da ese turno)
Contrato: para cada fila D de `REFERENCIAS.md`, comprobar en la aplicación que la geometría la respeta (anchos, umbrales, familias, marquesinas). Cada hallazgo con evidencia, archivo, pasos e impacto (`AGENTS.md`, regla 13).

### CAP-O2 — Recorrido, empalmes y puentes
OpenCode · S · Depende de: CAP-A4
Archivos: ninguno
Contrato: verificar que el paseo pasa por los 11 empalmes del registro; que los ajustes del viaducto respetan niveles y que las pruebas de otros puentes siguen verdes; que no hay datos ni guardados alterados fuera del perímetro.

---

## Lo que no se negocia en ningún lote

- Datos editables mandan; ninguna malla es fuente de verdad (§0.1).
- Solo arte con licencia verificable; sin modelos de terceros (§0.4).
- Lo observado, derivado y estimado se marca (§0.5).
- p95 ≤ 33,3 ms a 1080p en el equipo escolar; hasta medir allí, comparación en Radeon 760M y validación pendiente (§12.1).
- No se baja calidad para ganar FPS sin medir y sin decisión del coordinador (§0.6).
