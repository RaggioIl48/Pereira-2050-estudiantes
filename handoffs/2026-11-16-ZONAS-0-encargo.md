# Encargo ZONAS-0 — Registro de zonas (para Codex)

**Agente:** Codex · **Tamaño:** M · **Revisor:** Claude Code · **Fecha:** 16/11/2026
**Depende de:** UNITY-PORT-1 integrado en la rama base (ver «Rama»). Dependencias de código comprobadas el 16/11/2026 (sección 2).
**Lectura obligatoria antes de empezar:** `AGENTS.md`, `handoffs/STATE.md`, `docs/roadmap/PROTOCOLO-AGENTES.md`, `docs/GUIA-VISUAL-PEREIRA-2050.md` (secciones 0, 6, 7, 9, 12 y 13).

## 1. Objetivo

Hoy toda la mejora visual de UNITY-PORT-1 está atada a **una** plaza: el centro de detalle, la vida urbana y la Catedral se buscan por constantes de la Plaza de Bolívar. ZONAS-0 introduce un **registro de zonas** declarativo para que cada zona futura (VIADUCTO-2, CIRCUNVALAR-1, CIUDAD-VICTORIA-1) sea una entrada de datos y no una copia de código.

**Con una sola zona registrada (la plaza), la ciudad debe verse y comportarse exactamente igual que hoy.** ZONAS-0 es un refactor con contrato de igualdad, no una mejora visual.

No hay razón técnica que impida que lo haga Codex: los puntos de contacto son pocos, todos tienen pruebas y la igualdad se puede comprobar con conteos exactos y capturas.

## 2. Dependencias comprobadas

| Pieza atada a la plaza | Dónde | Quién la usa |
|---|---|---|
| Centro de detalle = `plazaPlace(areas)` | `src/scene/BuildingsLayer.tsx:278-280` | `detailLevel` |
| Radios 105 / 150 m y prioridad de `getPlazaBuildingSpec` | `src/scene/geometry/facadeKit/detailedBuildings.ts:9-25` | `BuildingsLayer`, `tests/unit/scene/facadeKit.test.ts` |
| Arquetipo y altura de los frentes | `facadeInput` en `detailedBuildings.ts:28-41` → `PLAZA_BOLIVAR_BUILDINGS` en `src/domain/world/plazaBolivar.ts:52` | kit de fachadas |
| Área de la plaza (`PLAZA_BOLIVAR_AREA_ID` o etiqueta «Bolívar») y centro | `src/scene/StreetLifeLayer.tsx:109-113` | `streetLifeLayout` |
| Ángulo de cuadrícula `-7°`, quiosco, radio 165 m, 60 peatones, semilla | `src/domain/world/streetLife.ts:34-35,88-105`; `plazaBolivar.ts:7,391` | vida urbana, `Ground.tsx` |
| GLB de la Catedral por `CATHEDRAL_ID` y su colocación | `BuildingsLayer.tsx:274-303,356-358`; `src/scene/geometry/cathedralModel.ts` | `ModelBuilding` |
| Cámaras de evidencia y carpeta de salida | `scripts/evidence/visual-port.mjs:25,33`; `visual-port-ab.mjs:21` | protocolo de medición |

`plazaPlace` también lo usan `PlazaBolivarLayer`, `ViewControls` y `listPlaces`: **no se toca** su comportamiento.

## 3. Rama

- Recomendado: el usuario integra UNITY-PORT-1 en `main` (avance rápido, ver `handoffs/2026-11-16-UNITY-PORT-1-cierre.md`) y Codex crea `codex/zonas-0` desde `main`.
- Si el usuario aún no integra: `codex/zonas-0` desde `claude/unity-visual-port`.
- Un solo escritor en este checkout. Si el usuario quiere trabajo en paralelo, Codex trabaja en un worktree propio: `git worktree add "../Pereira 3D-worktrees/zonas-0" -b codex/zonas-0 <base>`.

## 4. Archivos autorizados

Crear:
- `src/domain/world/zones.ts`
- `tests/unit/domain/zones.test.ts`
- `scripts/evidence/cameras/plaza-bolivar.json`
- `docs/evidence/G1/ZONAS-0/**`
- `handoffs/<fecha>-ZONAS-0-resumen.md`

Modificar:
- `src/domain/world/plazaBolivar.ts` (solo para exportar lo que el registro necesita; sin cambiar valores)
- `src/domain/world/streetLife.ts`
- `src/scene/geometry/facadeKit/detailedBuildings.ts`
- `src/scene/geometry/cathedralModel.ts`
- `src/scene/BuildingsLayer.tsx`
- `src/scene/StreetLifeLayer.tsx`
- `scripts/evidence/visual-port.mjs`, `scripts/evidence/visual-port-ab.mjs`, `scripts/evidence/bench-generation.ts`
- `tests/unit/scene/facadeKit.test.ts`, `tests/unit/domain/streetLife.test.ts`, `tests/unit/scene/cathedralModel.test.ts` (solo añadir casos; no debilitar los existentes)
- `docs/LIMITATIONS.md`, `docs/MANUAL_TESTS.md` (una fila), `handoffs/STATE.md`

Todo lo demás está prohibido. En particular: `src/ui/**`, `src/state/**`, `src/persistence/**`, `src/domain/types.ts` (el registro **no** entra en el esquema del proyecto ni en el guardado), `public/**`, `art/**`.

## 5. Contrato de datos

```ts
// src/domain/world/zones.ts — dominio puro: sin Three, sin React, sin zustand.
import type { Area, Building, Vec2 } from "../types";

/** Cómo encontrar el centro de una zona en los datos del proyecto. */
export type ZoneCentre =
  | { kind: "plazaPlace" }                    // exactamente plazaPlace(areas), solo para la Plaza de Bolívar
  | { kind: "area"; areaId: string }          // centroide por área (polygonCentroid) del área con ese id
  | { kind: "point"; point: Vec2 };           // punto fijo, con su fuente citada en `sources`

/** Medidas de un GLB de hito respecto a su edificio editable (generaliza CATHEDRAL_MODEL). */
export interface LandmarkModelSpec {
  referenceWidth: number;
  referenceDepth: number;
  referenceHeight: number;
  /** Rumbo de la fachada local +Z respecto al norte, en grados. */
  rotationDeg: number;
  /** Desplazamiento del cuerpo dentro de la huella, en el marco del modelo, en metros. */
  offset: Vec2;
}

export interface ZoneLandmark {
  buildingId: string;
  /** Relativa a import.meta.env.BASE_URL, p. ej. "models/plaza-bolivar/cathedral.glb". */
  modelUrl: string;
  model: LandmarkModelSpec;
}

export interface ZoneBuildingSpec {
  id: string;
  archetype: string;            // clave de ARCHETYPE_KIND
  referenceHeight?: number;
  observedFloors?: number;
  /** "observed" | "derived" | "estimated", con fuente en `sources`. */
  heightEvidence: "observed" | "derived" | "estimated";
}

export interface ZoneStreetLife {
  /** Área tipo plaza cuyo mobiliario se dispone; ausente = solo calles. */
  plazaAreaId?: string;
  radiusM: number;              // plaza: 165
  gridAngleDeg: number;         // plaza: -7
  plazaPeople: number;          // plaza: 60
  seed: string;                 // plaza: "pereira-street-life"
  kioskPosition?: Vec2;         // plaza: PLAZA_KIOSK_POSITION
}

export interface ZoneSpec {
  id: string;                   // "plaza-bolivar"
  label: string;                // "Plaza de Bolívar"
  centre: ZoneCentre;
  fullRadiusM: number;          // 105
  liteRadiusM: number;          // 150
  streetLife?: ZoneStreetLife;
  landmarks: readonly ZoneLandmark[];
  buildingSpecs: readonly ZoneBuildingSpec[];
  /** Procedencia de centro, radios, hitos y alturas (URL o archivo). */
  sources: readonly string[];
}

export const PLAZA_BOLIVAR_ZONE: ZoneSpec;   // construida con los valores actuales, sin cambiarlos
export const ZONES: readonly ZoneSpec[];     // [PLAZA_BOLIVAR_ZONE]

export interface ResolvedZone { zone: ZoneSpec; centre: Vec2 }

/** Zonas cuyo centro existe en estos datos; las demás se omiten sin error. Orden estable por `id`. */
export function resolveZones(zones: readonly ZoneSpec[], areas: readonly Area[]): ResolvedZone[];

/** Máximo nivel entre zonas; 0 para modelos (`modelId`) y para edificios con hito GLB cargado. */
export function zoneDetailLevel(building: Building, zones: readonly ResolvedZone[]): 0 | 1 | 2;

/** Especificación del edificio en cualquier zona (primera por orden de id), o undefined. */
export function zoneBuildingSpec(id: string, zones?: readonly ZoneSpec[]): ZoneBuildingSpec | undefined;

/** Zona dueña de un punto para la vida urbana: la de centro más cercano entre las que lo cubren. */
export function zoneOwning(point: Vec2, zones: readonly ResolvedZone[]): ResolvedZone | undefined;
```

Reglas:

1. `PLAZA_BOLIVAR_ZONE` toma sus valores de las constantes existentes (`DETAIL_RADIUS_FULL_M`, `DETAIL_RADIUS_LITE_M`, `STREET_LIFE_RADIUS_M`, `PLAZA_GRID_ANGLE_DEG`, `PLAZA_KIOSK_POSITION`, `CATHEDRAL_MODEL`, `PLAZA_BOLIVAR_BUILDINGS`). No se duplica ningún número.
2. `detailLevel(building, centre)` sigue existiendo con su firma actual (lo usan las pruebas); `zoneDetailLevel` se apoya en él.
3. `cathedralPlacement(building, nativeSize)` sigue existiendo; se reescribe como `landmarkPlacement(building, CATHEDRAL_MODEL, nativeSize)`. `landmarkPlacement` se exporta desde `cathedralModel.ts`.
4. `streetLifeLayout` recibe los parámetros de `ZoneStreetLife` en lugar de leer constantes. Sus valores por defecto reproducen la plaza.
5. Con varias zonas, un punto de vida urbana solo lo coloca la zona que lo posee (`zoneOwning`). Un edificio en dos zonas toma el nivel máximo y aparece **una sola vez**.
6. `BuildingsLayer` carga un GLB por cada hito de las zonas resueltas (hoy solo la Catedral) con el mismo manejo de error y liberación que hoy.
7. Los scripts de evidencia aceptan `--zone <id>` (por defecto `plaza-bolivar`) y `--out <carpeta>` (por defecto `docs/evidence/G1/UNITY-PORT-1`). Las cámaras de la plaza se mueven, **sin cambiar valores**, a `scripts/evidence/cameras/plaza-bolivar.json`.
8. `scripts/evidence/bench-generation.ts` lee los centros de `ZONES` más una lista de prueba en lugar de su lista fija.

## 6. Pruebas (deben existir y verse fallar primero)

Pega en el resumen la salida en rojo de cada una.

1. **Igualdad de la plaza (dato real).** Con `public/data/pereira-ampliada/world.json` y `ZONES`:
   - 368 instancias de vida urbana, con la misma secuencia exacta (tipo, variante, x, z, rotación, escala) que `streetLifeLayout` produce hoy. Guardar la salida actual como instantánea **antes** del refactor.
   - Entre ellas: 16 jardineras, 83 peatones (`person` + `person_standing`) y 107 vehículos (104 autos y 3 buses), además de 25 árboles y 8 palmas.
   - 51 edificios de nivel 2 y 142 de nivel 1.
2. **Igualdad de colocación.** `cathedralPlacement` y `landmarkPlacement(…, CATHEDRAL_MODEL, …)` dan el mismo resultado (tolerancia 1e-9) para datos por defecto, ediciones de tamaño y rotación.
3. **Centro.** `resolveZones(ZONES, areas)` da el mismo centro que `plazaPlace(areas)` (1e-9) en los dos conjuntos de datos (`pereira-centro` y `pereira-ampliada`).
4. **Zona sin plaza.** Una zona ficticia con `centre: { kind: "point" }` y sin `plazaAreaId` produce detalle y vida urbana solo de calles, sin lanzar errores.
5. **Zona sin centro en los datos.** Una zona con `areaId` inexistente se omite sin errores.
6. **Dos zonas solapadas.** Ningún edificio se dibuja dos veces y ningún objeto queda a menos de 0,5 m de otro de la otra zona.
7. **Determinismo.** Dos ejecuciones dan exactamente la misma salida.
8. **Edición.** Mover un edificio dentro de una zona cambia su nivel según la nueva distancia; demolerlo lo quita de las teselas.

## 7. Restricciones de compatibilidad

- Sin cambios de esquema, guardado ni migraciones. Un guardado existente abre igual.
- `?quality=low` y todos los interruptores se comportan igual.
- Selección, resaltado, arrastre y demolición de edificios detallados siguen funcionando (los `owners` por triángulo no cambian).
- No se toca la paleta, las texturas, los radios, el sol ni el posproceso.
- No se añaden dependencias.

## 8. Rendimiento

- **Visual:** capturas de las seis vistas de la plaza con `node scripts/evidence/visual-port.mjs --root . --label zonas0 --out docs/evidence/G1/ZONAS-0`, comparadas con `docs/evidence/G1/UNITY-PORT-1/despues-*.png`. Deben ser indistinguibles; cualquier diferencia se explica o es un bloqueo.
- **Cuadro:** A/B alternado de tres rondas contra la punta de UNITY-PORT-1 (`5d694a0` o la base de la rama). Mediana de rondas dentro de ±10 %, que es el ruido observado en este equipo; un empeoramiento mayor es un bloqueo.
- **Generación:** `npx vite-node scripts/evidence/bench-generation.ts` antes y después. El tiempo de construir las teselas de la plaza no debe subir más de un 10 %.
- Registrar hardware, resolución, navegador y método. No inventar cifras.

## 9. Hecho si

- Lista común de terminado de `PROTOCOLO-AGENTES.md` (pruebas vistas en rojo; `typecheck`, `lint`, `test`, `build` y `test:e2e` en verde; consola sin errores; un commit por tarjeta con Conventional Commits).
- Las ocho pruebas de la sección 6 existen y pasan.
- Capturas y A/B de la sección 8 en `docs/evidence/G1/ZONAS-0/` con su `README.md`.
- `docs/MANUAL_TESTS.md` tiene una fila con evidencia y estado **pendiente de revisión del usuario**.
- Capturas versionadas de `docs/evidence` restauradas tras las E2E (`git checkout -- docs/evidence`, excepto `ZONAS-0/`).
- `handoffs/STATE.md`: progreso y **Turno activo = Claude Code** para la revisión.

## 10. Paradas obligatorias

Detente y devuelve el turno si una prueba de igualdad no puede pasar sin cambiar un valor visual, si necesitas un archivo fuera de la sección 4, o si `resolveZones` y `plazaPlace` no coinciden en algún conjunto de datos.

## 11. Prompt para pegar a Codex

```text
Proyecto Pereira 3D. Eres Codex, implementador de la tarjeta ZONAS-0.
Lee en este orden: handoffs/STATE.md (si el turno no es codex o el lote no es ZONAS-0, detente y avísame), AGENTS.md, docs/roadmap/PROTOCOLO-AGENTES.md, docs/GUIA-VISUAL-PEREIRA-2050.md (secciones 0, 6, 7, 9, 12, 13) y handoffs/2026-11-16-ZONAS-0-encargo.md completo.
Trabaja solo en los archivos de la sección 4 del encargo. Escribe primero las pruebas de la sección 6 y guarda su salida en rojo; guarda la instantánea actual de streetLifeLayout antes de tocar código.
Con una sola zona la salida debe ser idéntica a la actual. No cambies radios, colores, texturas, luces ni el esquema del proyecto. No instales dependencias ni publiques ramas.
Al terminar: suite completa en verde, evidencia en docs/evidence/G1/ZONAS-0/, restaura las capturas de docs/evidence que pisen las E2E, resumen en handoffs/<fecha>-ZONAS-0-resumen.md y STATE.md con Turno activo = Claude Code.
```
