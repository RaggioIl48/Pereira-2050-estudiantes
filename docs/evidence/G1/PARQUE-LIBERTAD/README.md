# Evidencia — Parque de la Libertad y Entorno (Pereira 2050)

## Base Git y aislamiento

- **Base verificada:** `e703f10` (`antigravity/circunvalar-facades-wave2`, en el repositorio bare `.worktrees/integracion-circunvalar-final-repo`).
- **Rama nueva:** `antigravity/parque-libertad-expansion`
- **Worktree independiente:** `.worktrees/antigravity-parque-libertad-expansion`
- No se modificaron los worktrees ni ramas paralelas (`claude/parque-el-lago`, `codex/pereira-2050-perf-render`, `codex/pereira-2050-arboleda-pinares-perf`, `antigravity/circunvalar-facades-wave2`).

## Fuentes e inventario GIS utilizado

- Inventario GIS de entrada: `C:\Users\Usuario Admin\Documents\Inventario Parque Libertad 1213dca\INVENTARIO_PARQUE_LIBERTAD.md` (40 huellas cercanas sobre `public/data/pereira-ampliada/world.json`).
- Polígono del parque: `area_osm_r6038746` (*Parque La Libertad*, ~8.089 m², centroide `(552.61, 66.38)`, plateau de terreno condicionado `flattenPlazas` = `-0.7179 m`).
- Vías perimetrales verificadas: Calle 14 (Oeste), Carrera 7 (Norte), Carrera 8 (Sur), Calle 13 y carril exclusivo Megabús (Este).

## Activos construidos y presupuesto geométrico

Todos los modelos fueron generados mediante Blender 5.2 LTS headless (`art/zones/parque-libertad/build_parque_libertad_kit.py`), reutilizando `art/zones/la-rebeca/{geometry_utils.py,materials.py}` y el sistema `InstancedUrbanElementSet` con materiales compartidos `Kind_RRGGBB` en formato Core glTF 2.0 sin imágenes ni extensiones.

| Nivel | Activo / Entidad | ID / Archivo | Triángulos | Tamaño GLB | Despeje vial mín. |
|---|---|---|---:|---:|---:|
| Espacio público | Parque de la Libertad y Monumento al Estudiante | `area_osm_r6038746` / `parque-la-libertad.glb` | 3.616 | 239.900 B | 1,20 m |
| Nivel A | Iglesia Nuestra Señora de la Valvanera (1935, Art Decó) | `bld_osm_w1571643720` / `iglesia-la-valvanera.glb` | 1.200 | 91.488 B | — |
| Nivel A | Estación Megabús Libertad CL 13-K8 | `bld_osm_r7736584` / `estacion-libertad.glb` | 336 | 31.096 B | — |
| **Total GLB** | **3 modelos propios** | `public/models/zones/parque-libertad/manifest.json` | **5.152** | **362.484 B** | **>= 1,20 m** |

- **Elementos urbanos reutilizados e instanciados (`public/models/urban-elements/catalog.json`):** 25 instancias (`arbol-guayacan-amarillo`, `arbol-guayacan-rosado`, `arbol-urbano-alcorque`, `luminaria-residencial-brazo`, `luminaria-avenida-simple`, `punto-ecologico-reciclaje`, `jardinera-anden-compacta`, `semaforo-peatonal-cruce`, `hidrante-urbano`).
- **Exclusión de árboles genéricos:** `isParqueLibertadManagedPark` en `src/domain/world/parqueLibertadSector.ts` evita conos procedurales genéricos dentro de `area_osm_r6038746`.
- **Elementos del parque:** trazado perimetral, plazoleta central abierta, 4 jardineras cuadrantes, 11 bancas madera/concreto, 8 palmas de dos niveles y el mural cerámico **Monumento al Estudiante (Lucy Tejada, 1958)**. No se agregaron fuentes ni esculturas ausentes.

## Nivel B y Nivel C — Fachadas del entorno y declaración de incertidumbre

- **12 fachadas prioritarias (Nivel B, `src/domain/world/parqueLibertadSpecs.ts`):**
  - Frente norte (Carrera 7): `bld_osm_w1571645188`, `bld_osm_w1576120189`, `bld_osm_w1575817776`, `bld_osm_w1572450467`, `bld_osm_w1572450445`.
  - Frente sur (Carrera 8): `bld_osm_w1574721488`, `bld_osm_w1574721489`, `bld_osm_w1574721504`, `bld_osm_w1574721486`, `bld_osm_w1574721485`.
  - Frentes occidental y oriental (Calle 14 y Calle 13): `bld_osm_w1573295749`, `bld_osm_w1574347768`.
- **Resto del inventario (Nivel C):** cubierto por `PARQUE_LIBERTAD_ZONE` (`fullRadiusM: 95`, `liteRadiusM: 145`, `defaultFacadeKind: "commercial"`).
- **Declaración explícita de incertidumbre de alturas:** las 12 edificaciones prioritarias, la Iglesia La Valvanera y la Estación Libertad carecen de etiquetas medidas `height` o `building:levels` en `world.json` (`heightSource: "default"`). Por ello todas se declaran con `heightEvidence: "estimated"`; los perfiles visuales de 3 a 5 pisos (`visualHeightM`) y la altura de nave/torre de La Valvanera (~14,5 m / ~27,5 m) son aproximaciones arquitectónicas coherentes con el centro tradicional de Pereira, no levantamiento topográfico oficial.

## Capturas de verificación (Chromium `1280×720`)

1. [Vista oblicua general del Parque de la Libertad](01-parque-oblique.png)
2. [Vista desde el parque hacia Iglesia La Valvanera (Carrera 7)](02-iglesia-valvanera.png)
3. [Vista peatonal del Monumento al Estudiante y entorno norte](03-monumento-estudiante.png)
4. [Vista hacia frentes de Carrera 8 y Estación Megabús Libertad CL 13-K8](04-carrera8-facades.png)

## Verificación ejecutada

- `npm run typecheck`: OK (0 errores).
- `npm run lint`: OK (0 errores).
- `npm run build`: OK (`tsc && vite build`).
- `npx vitest run`: 111 archivos / 752 pruebas pasando (incluye `tests/unit/domain/parqueLibertadIntegration.test.ts` con validación `inspectGlb` de los 3 GLB).
- `npx playwright test tests/e2e/parque-libertad.spec.ts`: 1/1 pasando en Chromium, con inspección visual de las 4 capturas.
