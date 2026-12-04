# UNITY-PORT-1 · informe técnico y guía para extender la mejora a otras zonas

Preparado por Claude Code el 13 de noviembre de 2026. Rama `claude/unity-visual-port` (parte de `codex/plaza-bolivar-pilot`, commit `ed5cd3f`). Registro del lote: `odd/tasks/unity-visual-port.md`. Evidencia: `docs/evidence/G1/UNITY-PORT-1/README.md`.

Este documento tiene tres usos: explicar qué se hizo y por qué funcionó, decir qué falta antes de repartir trabajo, y servir de base para las tarjetas de Codex y Antigravity. La sección 9 trae el texto listo para pegar.

## 1. Resumen

- El experimento Unity URP (`experiments/unity-catedral-urp`) se construyó para separar dos preguntas: si el motor o el arte y la luz producían el salto visual. Mostró que era el arte y la luz.
- No hay Unity en el producto. Lo que se llevó a Three.js fue la receta: datos abiertos → Blender → kit de fachadas y objetos → materiales PBR CC0 → iluminación con sombras, oclusión ambiental y cielo. El proyecto sigue siendo web, editable y sin servicios externos.
- Resultado en la Plaza de Bolívar: ver las comparaciones antes, después y Unity en la carpeta de evidencia.
- La mejora está **implementada y probada con tests unitarios, no integrada**. Faltan decisiones y comprobaciones tuyas antes de repartir zonas (sección 2).

## 2. ¿Hay que implementar algo del handoff antes de las zonas?

**De lo que dejé yo: no hay nada por implementar.** El código está hecho en la rama. Lo que falta son decisiones y verificaciones, en este orden:

| # | Qué falta | Quién | Por qué bloquea |
|---|---|---|---|
| 1 | Revisar las comparaciones visuales y aprobar o pedir cambios | Usuario | Regla 4 de `AGENTS.md`: lo de Claude Code lo verifica el usuario |
| 2 | Decidir el criterio de rendimiento (ver §8) | Usuario | La regla A4-1 del proyecto marca un empeoramiento mayor al 10 %; esta entrega lo supera en términos relativos |
| 3 | Resultado de las pruebas E2E de Chromium | Claude Code | Pendiente al escribir esto (ver §8) |
| 4 | Fila de verificación manual en `docs/MANUAL_TESTS.md` | Usuario + Claude Code | Regla 15: una funcionalidad visual no está terminada sin verificación manual documentada. No la he hecho |
| 5 | Elegir la rama base de trabajo e integrar | Usuario | Mi rama parte de `codex/plaza-bolivar-pilot`. Las zonas deben salir de donde esté integrada la mejora |
| 6 | Tarjeta ZONAS-0 (§7): generalizar lo que hoy está atado a la plaza | Claude Code o Codex | Sin ella, cada zona nueva copia y pega código de la plaza |

**Los cinco documentos de Pereira 2050 y Cities: Skylines** (REA, guía de implementación, tráfico, construcción, análisis visual) **no los escribí yo**; me los pasaste al empezar. Son otra hoja de ruta (movilidad, edición de construcción, indicadores educativos) y **no son prerrequisito** para mejorar zonas visualmente. Qué cubre y qué no esta entrega de esa guía:

| Elemento de `PEREIRA_2050_IMPLEMENTATION_GUIDE.md` | Estado |
|---|---|
| P0 Medir la escena actual (frame time, draw calls, triángulos, MB) | Hecho para la plaza. No se auditó CRS y unidades |
| P0 Luz y paisaje (sombra acotada a cámara, paleta, copas) | Hecho, con árboles fusionados y no instanciados por sector |
| P0 Kit de fachadas (3 arquetipos, semilla) | Hecho como código TypeScript; no se exportó a GLB |
| P0 Sección y esquinas de calle (andén, sardinel, calzada continua) | **No hecho** |
| P1 Construcción con vista previa y T, P1 Movilidad, P2 Indicadores | **No hecho**. Es trabajo aparte |
| Protocolo A/B B1-B2-B3 con tres cámaras (1,65 m, oblicua, aérea) | Hecho con las seis cámaras de AG-PLAZA-1 |

Recomendación: no mezclar las dos hojas de ruta. Primero cerrar la mejora visual por zonas; después, la sección de calle continua (P0 pendiente) probablemente conviene como tarjeta propia porque cambia geometría vial.

## 3. Qué se usó

| Herramienta | Versión | Para qué | ¿En el producto? |
|---|---|---|---|
| Unity | 6000.3.28f1 LTS, URP 17.3.0 | Prototipo de referencia visual | No |
| Blender | 5.2.2 LTS, scripts Python | Modelos: Catedral y biblioteca de objetos urbanos (GLB) | Solo los GLB exportados |
| Three.js | r160 (`GTAOPass`, `OutputPass`, `FXAAShader`, `RGBELoader`, `PMREMGenerator`) | Render | Sí; sin dependencias nuevas |
| React Three Fiber | 8.17.10 | Capas de escena | Sí |
| Poly Haven | CC0 | 7 juegos de texturas PBR y 1 HDRI de cielo | Sí, redimensionados (4,8 MB) |
| Playwright + Chromium | 1.48.2, ANGLE D3D11 | Capturas y medición en GPU real | Solo pruebas |

Investigadas pero **no usadas**: Kenney City Kit y Quaternius (CC0). Todo el arte salió de geometría propia y texturas de Poly Haven. Licencias en `public/textures/LICENSES.md` y `experiments/unity-catedral-urp/Assets/ThirdParty/PolyHaven/LICENSES.md`.

## 4. Arquitectura

### Flujo

```
Datos abiertos (world.json, OSM)
   └─► UrbanProject: Building, Road, Area  (fuente de verdad, editable, guardado)
          ├─► Dominio:   streetLife.ts (qué objetos y dónde), plazaBolivar.ts, random.ts (semilla)
          ├─► Geometría: facadeKit/{meshBuilder, facades, detailedBuildings}, cathedralModel
          ├─► Materiales: surfaceMaterials  (convención Kind_RRGGBB)
          ├─► Render:    rendering/{SunLight, SceneEnvironment, PostEffects, renderQuality}
          └─► Capas R3F: BuildingsLayer, StreetLifeLayer, RoadsLayer, ModelBuildingsLayer

Offline (Blender):  art/plaza-bolivar, art/props, art/textures  ─►  public/models, public/textures
```

### Por qué esta arquitectura permitió la mejora

1. **Los datos siguen mandando (reglas 7 a 10).** Las fachadas, los objetos y la Catedral se derivan de `Building`, `Road` y `Area`. Mover, girar, redimensionar o demoler un edificio regenera su fachada; un guardado antiguo se ve mejorado sin migrar nada.
2. **Un contrato único entre Blender y la web: el nombre del material.** Todo material se llama `Kind_RRGGBB` (por ejemplo `Plaster_e9dfc8`, `Brick_b5553c`). `surfaceMaterials.ts` lee el tipo para elegir textura, rugosidad y metal, y el color como tinte. Los GLB no llevan imágenes; Blender y TypeScript hablan con el mismo vocabulario.
3. **Cada triángulo recuerda a su edificio** (`owners`). Por eso las fachadas fusionadas en teselas de 80 m siguen permitiendo seleccionar, arrastrar y demoler.
4. **Agrupar por tipo de material, no por tinte.** El tinte viaja en colores de vértice; todos los revoques comparten un material. Esto bajó las llamadas de dibujo de 3.596 a 922.
5. **Calidad escalable por URL.** `?quality=low` conserva el aspecto anterior; `?ao`, `?shadows`, `?sky`, `?facades`, `?props`, `?msaa` aceptan 0 o 1. Es la válvula para equipos escolares.
6. **Medir con A/B alternado.** La GPU integrada se comparte con el escritorio; una corrida suelta varió entre 10 y 36 ms. Se alternan versiones y se toma la mediana de rondas.

### Mapa de archivos

| Archivo | Rol |
|---|---|
| `src/scene/rendering/SunLight.tsx` | Sol con sombra que sigue la cámara, ajustada a texeles |
| `src/scene/rendering/SceneEnvironment.tsx` | Cielo HDRI y luz ambiental al 25 % |
| `src/scene/rendering/PostEffects.tsx` | GTAO y FXAA, sin segunda pasada de escena |
| `src/scene/rendering/renderQuality.ts` | Presets e interruptores por URL |
| `src/scene/materials/surfaceMaterials.ts` | Biblioteca PBR, calibración de albedo, materiales por grupo |
| `src/scene/geometry/facadeKit/meshBuilder.ts` | Primitivas: cajas, arcos, vanos con profundidad, agrupación y owners |
| `src/scene/geometry/facadeKit/facades.ts` | Tres familias de fachada, cubiertas, semilla por ID |
| `src/scene/geometry/facadeKit/detailedBuildings.ts` | Nivel de detalle por distancia y datos de entrada |
| `src/scene/geometry/cathedralModel.ts` | Ubica el GLB de la Catedral sobre el edificio editable |
| `src/domain/world/streetLife.ts` | Distribución de árboles, mobiliario, peatones y vehículos |
| `src/scene/StreetLifeLayer.tsx`, `src/scene/props/propLibrary.ts` | Carga de la biblioteca y fusión en mallas |
| `art/plaza-bolivar/build_cathedral_unity_port.py`, `art/props/build_street_props.py` | Generan los GLB |
| `experiments/unity-catedral-urp/pipeline/{meshkit,buildings,cathedral,props,build_models}.py` | Origen del arte; la versión Unity |
| `scripts/evidence/*` | Capturas, A/B y comparaciones lado a lado |

## 5. Lecciones técnicas (para no repetirlas)

| Hallazgo | Consecuencia |
|---|---|
| El HDRI trae un sol propio; como luz ambiental borraba las sombras del sol | La copia usada para iluminar se escala al 25 % |
| Las texturas CC0 son oscuras (luminancia lineal 0,09 a 0,28) | Cada material se calibra a un albedo objetivo en lugar de multiplicar a ojo |
| `GLTFLoader` r160 quita `:` de los nombres de nodo y guarda el original en `userData.name` | La biblioteca de objetos lee `userData.name` |
| GTAO sobre un destino multimuestreado costaba unos 40 ms por cuadro | FXAA en lugar de MSAA; el perfil por interruptor lo encontró |
| Las llamadas de dibujo no eran el cuello de botella, aunque lo parecían | No optimizar sin perfilar efecto por efecto |
| `Set-Content` de Windows PowerShell 5.1 escribe BOM y rompe tildes | Editar con herramientas que conserven UTF-8; no reescribir fuentes con PowerShell |
| Vite sirvió módulos en caché tras mover archivos | Reiniciar el servidor de desarrollo ante un `ReferenceError` imposible |
| Las E2E existentes reescriben capturas **rastreadas** en `docs/evidence` | Tras correrlas, restaurar con `git checkout -- docs/evidence` salvo que el cambio sea deliberado |

## 6. Qué es reutilizable y qué está atado a la plaza

**Reutilizable tal cual:** `meshBuilder`, `facades` (cualquier huella y altura), `surfaceMaterials`, `propLibrary`, `PostEffects`, `SunLight`, `SceneEnvironment`, el asfalto, `renderQuality`, la biblioteca de objetos (48 variantes) y los scripts de evidencia.

**Atado a la Plaza de Bolívar (hay que generalizar en ZONAS-0):**

| Dónde | Qué está fijo |
|---|---|
| `detailedBuildings.ts` → `detailLevel` | Distancia medida al centro de **la** plaza (`plazaPlace`); radios 105 y 150 m |
| `BuildingsLayer.tsx` | Una sola plaza como centro; usa `getPlazaBuildingSpec` y la Catedral por ID |
| `streetLife.ts` | Requiere un `Area` de plaza y su centro; ángulo de cuadrícula `-7°`, posición del quiosco, listas de jardineras |
| `cathedralModel.ts` | Constantes medidas para esa huella (83,41 × 47,63 m, rotación 82,4°, desplazamiento 6,9 / -4,27) |
| `build_models.py` (Unity) | Centro, anexo parroquial y vector de frente escritos a mano |
| `PlazaBolivarLayer.tsx` | Pavimento procedural de AG-PLAZA-1 |

Cobertura actual: **193 de 38.180 edificios** reciben el kit (51 completos, 142 intermedios). Cualquier otra zona sigue con la extrusión ligera.

## 7. Receta para una zona nueva

1. Elegir centro y radios; registrar procedencia de los datos.
2. Capturar el estado actual desde las mismas cámaras que se usarán después (peatonal a 1,65 m, oblicua, aérea).
3. Inventariar los edificios singulares con ID, fuente, pisos observados y qué dato es observado, derivado o estimado. No inventar nombres ni medidas.
4. Para cada hito (iglesia, edificio institucional): modelarlo en Blender con materiales `Kind_RRGGBB`, exportar GLB y ubicarlo como `cathedralPlacement`; la huella y los datos del `Building` siguen siendo la fuente.
5. El resto lo cubre el kit de fachadas; ajustar familia por arquetipo solo donde haya evidencia.
6. Medir antes y después con el protocolo de §8.
7. Registrar limitaciones por zona.

### Tarjetas propuestas (formato de `docs/roadmap/PROTOCOLO-AGENTES.md`)

**ZONAS-0 — Registro de zonas**
Agente: Claude Code (núcleo y render según el protocolo; Codex solo si el usuario lo decide) · Tamaño M · Depende de: aceptación de UNITY-PORT-1
Archivos: `src/domain/world/zones.ts` (nuevo), `src/domain/world/plazaBolivar.ts`, `src/domain/world/streetLife.ts`, `src/scene/geometry/facadeKit/detailedBuildings.ts`, `src/scene/geometry/cathedralModel.ts`, `src/scene/BuildingsLayer.tsx`, `src/scene/StreetLifeLayer.tsx`, `tests/unit/domain/zones.test.ts` (nuevo), pruebas existentes del kit y de `streetLife`, `handoffs/STATE.md`. Todo lo demás está prohibido.
Contrato: `ZoneSpec { id; label; centre | areaId; fullRadiusM; liteRadiusM; streetLifeRadiusM; gridAngleDeg?; landmarks: { buildingId; modelUrl; placement }[]; archetypes: Record<buildingId, archetype> }`. La Plaza de Bolívar pasa a ser la primera zona. Con una sola zona la salida debe ser **idéntica** a la actual.
Pruebas (deben fallar primero): la plaza como `ZoneSpec` reproduce 368 objetos urbanos (16 jardineras, 25 árboles, 8 palmas, 49 + 34 peatones, 104 autos, 3 buses, entre otros) y 51 edificios completos y 142 intermedios; una zona ficticia sin plaza no rompe; dos zonas no duplican edificios ni objetos solapados.
Hecho si: lista común de terminado y el A/B de la plaza no empeora frente a la entrega UNITY-PORT-1.

**ZONAS-N — Mejorar la zona X** (una por zona, secuenciales)
Agente: Codex (Blender y TypeScript), por decisión del usuario · Tamaño M a L · Depende de: ZONAS-0
Archivos: `art/zones/<id>/**`, `public/models/zones/<id>/**`, `src/domain/world/zones.ts` (solo su entrada), `tests/unit/**` de la zona, `docs/evidence/G1/ZONAS-<id>/**`, `handoffs/STATE.md`.
Contrato: pasos 1 a 7 de la receta. Un GLB por hito y todo con materiales `Kind_RRGGBB`.
Hecho si: lista común, comparación antes y después desde las mismas cámaras, A/B alternado y sección de limitaciones de la zona.

**ZONAS-UI — Calidad gráfica visible** (opcional)
Agente: Antigravity · Tamaño S · Depende de: ZONAS-0
Archivos: `src/ui/**` (un control), `tests/integration/**`, `tests/e2e/**`, `docs/MANUAL_TESTS.md`.
Contrato: control que recarga con `?quality=low|high` y los interruptores existentes. No crear otro guardado ni restaurar el selector de mapas (STATE: está sustituido).
Hecho si: E2E del control y fila con evidencia en `MANUAL_TESTS.md`.

**ZONAS-PERF — Coste de generación al cargar** (según la medición)
Agente: Claude Code · Tamaño M · Depende de: ZONAS-0
Contrato: medir el tiempo de construir las teselas detalladas al abrir la ciudad con 1, 3 y 8 zonas; si supera el presupuesto, mover la generación a un Web Worker. **No** pre-hornear fachadas en GLB: se perdería la edición (regla 7).

## 8. Rendimiento y verificación

Protocolo: cámara oblicua de AG-PLAZA-1, 10 s de calentamiento, tres corridas de 30 s, GPU real (ANGLE D3D11, sin límite de cuadros), tres rondas alternadas.

| Versión (Radeon 760M, 1080p) | Mediana | p95 | Llamadas | Triángulos |
|---|---|---|---|---|
| Antes (`ed5cd3f`) | 1,8 ms | 3,0 ms | 88 | 5,76 M |
| Después | 4,5 ms | 7,4 ms | 922 | 7,83 M |
| Después, `?quality=low` | 2,5 ms | 38,5 ms (rondas: 38,5 / 5,3 / 43,2) | 96 | 5,79 M |

El p95 de `?quality=low` es ruido: dos de tres rondas tuvieron picos de unos 40 ms y su mediana es de 1,9 a 2,6 ms. La versión "antes" mostró el mismo patrón en una ronda (41,8 ms). Con la GPU compartida, el p95 es la cifra menos fiable; la mediana es la estable.

**Atención a la regla A4-1:** el proyecto marca un empeoramiento mayor al 10 % de mediana o p95 como pendiente de aceptación. Esta entrega lo supera en términos relativos (+150 % en mediana). En absoluto es pequeño: 7,4 ms contra el objetivo de 33,3 ms de la guía. `STATE.md` ya contemplaba "aceptar con un criterio absoluto". **Decisión del usuario (13 de noviembre de 2026): aceptado un criterio absoluto de p95 ≤ 33,3 ms a 1080p en el equipo escolar de referencia, en lugar del 10 % relativo.** Se cumple en la Radeon 760M (7,4 ms); sigue sin medirse en el equipo escolar. Cada zona nueva debe respetarlo y registrar su medición.

| Verificación | Estado |
|---|---|
| `npm test` | 315 de 315 |
| `npm run typecheck` y `npm run lint` | Limpios |
| `npm run build` | Se compiló la versión de producción de la rama y de la base; no se ejecutó el script `build` completo (`tsc && vite build`) tras el último commit |
| E2E Chromium (`npm run test:e2e`) | **Pendiente al escribir esto** |
| Fila en `docs/MANUAL_TESTS.md` | No hecha |
| Pruebas escritas antes del código (regla del protocolo) | **No se cumplió**: en general escribí las pruebas después de la implementación. Las pruebas existen y pasan, pero no hay evidencia de que fallaran primero |
| Revisión nativa (`gentle-ai`) | No instalada en este equipo |
| Equipo escolar de referencia | No medido |
| Tiempo de generar las fachadas al abrir la ciudad | No medido por separado |

## 9. Instrucciones para Codex o Antigravity

Pegar este texto al abrir una sesión, junto con la tarjeta correspondiente de la sección 7:

```text
Lee AGENTS.md, handoffs/STATE.md, docs/roadmap/PROTOCOLO-AGENTES.md y handoffs/2026-11-13-UNITY-PORT-1-informe-y-guia-zonas.md completo. Trabaja solo cuando STATE te dé el turno y solo en los archivos de tu tarjeta.

Contexto: la mejora visual de la Plaza de Bolívar (sombras, GTAO, HDRI, materiales PBR CC0, kit de fachadas, Catedral de Blender, objetos urbanos) está en la rama claude/unity-visual-port. Unity no forma parte del producto; es una referencia. Reutiliza el kit de fachadas, surfaceMaterials y la biblioteca de objetos; no los copies.

Reglas que no se negocian:
1. Edificios y vías siguen siendo datos editables; la decoración se deriva de ellos y debe seguirlos al mover, girar, redimensionar o demoler.
2. Todo material de Blender se llama Kind_RRGGBB y los GLB no llevan imágenes ni recursos externos.
3. Escribe las pruebas primero y conserva la salida de cuando fallaron.
4. Mide con el A/B alternado de scripts/evidence y registra hardware y método. No inventes cifras.
5. Después de correr las E2E restaura con `git checkout -- docs/evidence` cualquier captura rastreada que no sea tuya.
6. No instales dependencias ni configures servicios sin pedírselo al coordinador. No publiques ramas.
7. Detente y devuelve el turno si necesitas un archivo que no está en tu tarjeta, o si una prueba existente falla y la tarjeta no pedía cambiarla.
8. No declares aceptación visual en nombre del usuario.
```

**Orden y turnos.** Un solo agente modifica el repositorio a la vez (regla 1). Para mejorar varias zonas en paralelo haría falta que autorices copias de trabajo separadas, como se hizo el 11 de noviembre con la ampliación; yo no lo asumo. Secuencia recomendada: aceptación de UNITY-PORT-1 → ZONAS-0 → ZONAS-1 (primera zona) → revisión → ZONAS-2 en adelante. ZONAS-UI puede ir en cualquier punto tras ZONAS-0.

## 10. Limitaciones conocidas de esta entrega

- El piso de la plaza sigue siendo el sombreador procedural de AG-PLAZA-1; es la mayor diferencia que queda frente a Unity.
- Hay sardineles y andenes con geometría real solo en el borde de la plaza; no hay sección de calle continua.
- Los peatones y vehículos están quietos; no hay simulación de tráfico.
- El monumento a Bolívar no cambió.
- La Catedral tiene proporciones aproximadas y la altura de la torre es una estimación (el dato abierto trae 3 m y estaba corregido a mano en 25 m).
- El 73 % de los edificios de la ciudad no trae altura en los datos y usa una estimada.
- La sombra cubre solo un cuadro alrededor de la cámara; es deliberado para mantener el costo.
- Quedan en el equipo, fuera del producto: Unity Hub y el editor 6000.3.28f1 (unos 8 GB), un worktree de línea base en `Pereira 3D-worktrees/baseline-ed5cd3f` (se quita con `git worktree remove`) y una carpeta `.claude/` sin versionar con la configuración de arranque del servidor.
