# Entrega COLISIONES-2050 (Claude Code → Usuario → Codex)

**Rama:** `claude/pereira-2050-colisiones`, worktree `../Pereira 3D-worktrees/colisiones-2050`, desde `d0f48e3` (`codex/pereira-2050-sectores-integracion`). Sin push ni merge.
**Commits:** `d648722`, `d7e4462`, `1b134f2` y el commit de cierre de este handoff.
**Documentos:** arquitectura y contratos en `docs/COLISIONES-2050.md`; evidencia en `docs/evidence/G1/COLISIONES-2050/README.md`; decisión D-034; registro de tareas en `odd/tasks/pereira-2050-colisiones.md`.

## Estado

- **Pruebas:** 698/698 Vitest. E2E en desarrollo: 12 de 13 pasan (incluidas `collision-pilots` y `gobernacion-bridges`). `g1-persistence` falla tras importar y no se pudo comparar con la base. `road-sector-visibility` pasa en producción y agota el tiempo en desarrollo.
- **Validación en navegador (D3D11):**
  - Gobernación: arriba y abajo de los Complejos 1 y 2; baranda a 12 y 22 m/s; Calle 17 (`375276875`); tráfico.
  - Circunvalar: 504 m; choque frontal contra un edificio.
  - Flujo educativo y sectores de render.
  - Resultados por escena en la evidencia.
- **Lo que NO quedó validado:**
  - el resto de la ciudad;
  - un obstáculo lateral en la Circunvalar (la salida probada da a terreno libre);
  - el clic de importación de `g1-persistence` frente a la base.

## Instrucciones para Codex (integración)

1. Crear un worktree propio desde la consolidación vigente (no reutilizar el de Claude). Si sigue siendo `d0f48e3`, la rama aplica sin conflictos; si no, fusionar `claude/pereira-2050-colisiones` y resolver solo en estos archivos compartidos:
   - `src/domain/walk.ts`
   - `src/domain/driving.ts`
   - `src/scene/DriveView.tsx`
   - `src/scene/ViewControls.tsx`
   - `src/scene/TrafficLayer.tsx`
   - `src/scene/RoadsLayer.tsx`
   - `src/scene/SceneContents.tsx`
   - `src/sim/traffic.ts`
   - `src/domain/geometry/roadSurface.ts`
   - `src/domain/geometry/gradeProfile.ts`
   - `src/domain/geometry/roadMesh.ts`
   - `src/App.tsx`
   - `src/styles.css`
2. Reglas que la integración debe conservar:
   - `CollisionSync` montado fuera de capas y sectores.
   - `RoadsLayer` publica sus triángulos (`setDrawnRoads`).
   - El tráfico lleva `roads` por tramo.
   - `STRUCTURE_BRIDGE_IDS` es la única lista de puentes con subestructura GLB.
   - La banda de parapeto usa `hasDeckParapet`.
3. Si se cambia un GLB de Gobernación: `npx vite-node scripts/collision/extract-structure-colliders.ts`; la prueba de deriva lo exige.
4. Verificar en la integración:
   - `npx vitest run`.
   - `E2E_PORT=<puerto> npx playwright test tests/e2e/collision-pilots.spec.ts tests/e2e/gobernacion-bridges.spec.ts`.
   - `node scripts/evidence/collision-pilots.mjs integracion` con GPU.
   - `perf-2050.mjs --server preview` frente a la base, alternando el orden.
5. Ejecutar `tests/e2e/g1-persistence.spec.ts` **en `d0f48e3`** en el worktree de integración. Si también falla allí, es anterior a esta rama y se registra aparte. Si pasa, investigar la interacción del listado tras `adoptProposal` con esta rama.
6. No corregir aquí los solapes de pavimento dibujado de `docs/COLISIONES-2050.md` §6: son geometría vial, no colisiones. Los tableros `74584355`/`926279613` tienen cotas contratadas por Antigravity y cambiarlas requiere la aprobación del usuario.

## Decisiones pendientes del usuario

- Aceptar o no los +38 MB de memoria del índice de obstáculos y la posible regresión pequeña de la vista estática de la Circunvalar (−6 % de FPS de media en 4 rondas, sin causa identificada).
- Si se dibuja baranda en los demás puentes de la ciudad (la colisión la seguiría sola).
