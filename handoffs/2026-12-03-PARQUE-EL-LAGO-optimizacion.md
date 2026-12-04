# Parque El Lago — optimización de llamadas de dibujo: traspaso para integración (Codex)

Rama `claude/parque-el-lago`, worktree `Pereira 3D-worktrees/parque-el-lago`. Un commit nuevo sobre `1ef9c22`. Sin merge, sin push, sin rebase.

## Base

`codex/pereira-2050-circunvalar-final` @ `1213dca` **no está** en este repositorio (`git cat-file -t 1213dca` → "Not a valid object name"). No se rebasó ni se intentó sustituir ese trabajo. La rama sigue sobre `d0f48e3` → `1ef9c22` → este commit. Al integrar sobre `1213dca`, revisar los tres módulos compartidos de abajo.

## Qué cambia

Detalle y cifras en `docs/assets/PARQUE_EL_LAGO_REFERENCIAS.md` (sección Rendimiento).

1. **Baldosa única de fachadas para la zona** (causa principal: 132 de 220 llamadas adicionales por fotograma en la vista general).
   - `src/domain/world/zones.ts`: campo opcional `ZoneSpec.mergeDetailTile` y función `zoneDetailTile(building, zones)`. Sin el campo, todo sigue igual.
   - `src/domain/geometry/chunks.ts`: parámetro opcional `keyOf` en `groupByChunk`. Sin él, el resultado es el mismo de antes.
   - `src/scene/BuildingsLayer.tsx`: una llamada (agrupación de `detailedChunks`) pasa `keyOf`, y una dependencia de `useMemo`.
   - `src/domain/world/parqueElLago.ts`: `mergeDetailTile: true` en la zona del parque.
2. **Agua y borde** (solo el sector): `parqueElLago.design.json` (agua 0,07 → 0,03 m, borde 0,55 → 0,40 m, `stumpTopM` 0,31), `art/zones/parque-el-lago/build_park.py`, GLB del parque reconstruido con Blender 5.2, `polygonOffset` local en el material del agua y sin sombra proyectada para las superficies planas (`ParqueElLagoSectorLayer.tsx`). El terreno común no se tocó.
3. Herramientas: `scripts/parque-el-lago/diagnose-calls.mjs` (atribución de llamadas por fotograma y tiempos CPU/GPU), `probe-facades.ts`, `compose-optimization.mjs`.

## Resultados (por fotograma, build de producción, 1280×720, DPR 1)

| Vista | Base → previa → optimizada | Adicionales previa → optimizada |
|---|---|---|
| General | 134 → 354 → 241 | 220 → 107 (−51 %) |
| Calzada | 431 → 642 → 526 | 211 → 95 (−55 %) |
| Iglesia | 115 → 272 → 204 | 157 → 89 (−43 %) |
| Aérea | 238 → 510 → 351 | 272 → 113 (−58 %) |

Las cifras de la entrega previa (268 → 708, etc.) sumaban dos fotogramas; las proporciones no cambian. Los tiempos CPU/GPU están en el documento de referencias; varían 5–8 ms entre corridas idénticas y no se usan como prueba.

## Riesgos de integración

- **Contrato compartido (aditivo)**: `ZoneSpec` gana un campo opcional y `groupByChunk` un parámetro opcional. Si `1213dca` cambió la agrupación de fachadas detalladas en `BuildingsLayer.tsx`, reaplicar a mano la línea de `keyOf`.
- Editar un edificio del sector reconstruye la baldosa entera (≈ 0,2 s medido en jsdom) en lugar de la de 80 m.
- Si otra zona con prioridad de orden (por id) reclama primero un edificio del parque, ese edificio vuelve a la cuadrícula: lo cubre la prueba "no other zone claims the park's spec'd facades first".
- El agua sigue sobre el terreno, no hundida: hundirla exige un hueco o máscara del terreno bajo las áreas de agua (infraestructura).

## Verificación hecha

- `npm run typecheck`, `npm run lint`, `vite build`: sin errores.
- `npx vitest run`: 98 archivos, 691 pruebas, todas pasan (nuevas: agrupación por clave, baldosa única, zonas que no fusionan, nivel de agua/borde, GLB del agua, grupos de material fusionados vs cuadrícula).
- E2E contra el dev server del worktree (`E2E_PORT=5199`), un spec por vez:
  - `parque-el-lago.spec.ts`: 2/2 pasan en dos corridas seguidas (incluye la prueba nueva de edición: seleccionar un edificio de la baldosa fusionada, subirle 9 m, deseleccionar y deshacer; la baldosa sigue siendo una sola y se reconstruye en cada paso). Una corrida anterior falló la primera prueba por espera de carga de 90 s mientras otros servidores competían por la máquina; no se reprodujo.
  - `t1-building-edit.spec.ts`: 4/4. `perf-motor-instanced.spec.ts`: 1/1.
  - `gobernacion-bridges.spec.ts`: **falla** (`lowerDrive.maxY` = 0, se espera ≤ −21,5, línea 163). **Falla igual en la base `d0f48e3`** (copia limpia por `git archive`, mismo error): preexistente, conducción bajo Puentes Calle 17, ajena a este sector.
  - `plaza-bolivar.spec.ts`: **falla** por agotar su límite de 540 s. **Falla igual en la base `d0f48e3`**: preexistente.
- Los specs de Plaza Bolívar y PERF-MOTOR reescriben sus capturas de evidencia; se restauraron, no entran en el commit.
- Pendiente: verificación manual del usuario; resto de la suite E2E no ejecutado.

## Cómo reproducir las medidas

```
npx vite build --outDir <dir>
npx vite preview --outDir <dir> --port 5203 --strictPort --host 127.0.0.1
node scripts/parque-el-lago/diagnose-calls.mjs --port 5203 [--baseline true] --out <file.json>
node scripts/parque-el-lago/capture.mjs --port 5203 --out docs/evidence/parque-el-lago/optimizacion --label optimizado --views general,central,church,aerial,promenade
node scripts/parque-el-lago/compose-optimization.mjs --calls '{"general":[354,241],"central":[642,526],"church":[272,204],"aerial":[510,351]}'
```
