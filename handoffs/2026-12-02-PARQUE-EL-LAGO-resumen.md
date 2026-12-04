# Parque El Lago Uribe Uribe — resumen de traspaso

Rama `claude/parque-el-lago`, worktree `Pereira 3D-worktrees/parque-el-lago`. Sin merge ni push.

## Base

- La base indicada (`codex/pereira-2050-circunvalar-final` @ `1213dca`) **no existe** en este repositorio. Se usó `d0f48e3` ("docs(perf): record matched Pereira road sector verification"), el commit del que parten las ramas de otras tareas visibles aquí (`antigravity/la-rebeca-*`, `claude/circunvalar-vial-rebeca-arboleda`). Si la base correcta es otra, hay que rebasar o confirmar antes de integrar.

## Qué entra

- Sector autocontenido: `src/domain/world/parqueElLago.{ts,data.json,design.json}`, `src/scene/ParqueElLagoSectorLayer.tsx`, `public/models/zones/parque-el-lago/` (6 GLB + manifiesto), fuentes Blender en `art/zones/parque-el-lago/`, scripts en `scripts/parque-el-lago/`.
- Tocados en módulos compartidos (4 archivos, una línea o dos cada uno):
  - `src/domain/world/zones.ts`: registra `PARQUE_EL_LAGO_ZONE` en `ZONES`.
  - `src/scene/SceneContents.tsx`: monta `ParqueElLagoSectorLayer`.
  - `src/domain/world/sectors.ts`: lugar "Parque El Lago Uribe Uribe" en la lista de lugares.
  - `src/scene/TreesLayer.tsx`: excluye del esparcido genérico los árboles dentro del sector (el parque siembra su inventario).
- No se tocó colisión, cámara, vías, tráfico ni persistencia.

## Defectos de infraestructura ajena (no corregidos)

1. **El terreno base cubre cualquier cuenca**: la malla de terreno es continua bajo los huecos del parque y pinta de azul las áreas de agua OSM. Un lago hundido bajo el nivel del terreno queda invisible. Se resolvió subiendo la lámina de agua del modelo a +0,07 m. Una solución limpia es que el terreno deje un hueco (o una máscara) bajo las áreas de agua.
2. **Registrar una zona activa fachadas con detalle completo para todos los edificios dentro de `fullRadiusM`** (`zoneDetailLevel`), y siempre para los de `buildingSpecs`. Cada zona nueva suma cientos de llamadas de dibujo; no hay presupuesto ni aviso. Se midió: ≈ +440 llamadas en la vista general con 55/100 m.
3. Cuatro nodos de árbol OSM (palmas manila, ids 7495253845, 46, 49, 50) caen dentro de los polígonos del agua; se omiten.
4. `art/zones/gobernacion/__pycache__/*.pyc` está versionado. No se tocó.

## Verificación hecha

- `npm run typecheck`, `npm run lint`, `npm run build`: sin errores.
- `npx vitest run`: 98 archivos, 686 pruebas, todas pasan (17 nuevas en `tests/unit/domain/parqueElLago.test.ts`).
- E2E `tests/e2e/parque-el-lago.spec.ts` pasa con `E2E_PORT=5199` contra el dev server de este worktree.
- Pendiente: verificación manual del usuario y el resto de la suite E2E (solo se corrió el spec nuevo).

## Cómo reproducir

```
blender --background --python art/zones/parque-el-lago/build_all.py     # GLB + manifiesto
node scripts/parque-el-lago/extract-osm.mjs                              # datos OSM (red)
node scripts/parque-el-lago/capture.mjs --port 5199 --views general,central
node scripts/parque-el-lago/compose-comparison.mjs
```
