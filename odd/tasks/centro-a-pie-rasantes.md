# CENTRO-A-PIE-1 · CAP-C1 and CAP-C2 (shared street grades and street section)

Objective: one shared street surface for pavement, marks, editing overlays, terrain and walking on the Plaza de Bolívar–Ciudad Victoria corridor, then a street section with sidewalk, kerb and cycle lane on top of it.
Branch `claude/unity-visual-port`, base `6c4f2df`. Delivery: work-unit commits on this branch (ask-on-risk). Test runner: Vitest (`npm test`), Playwright for Chromium checks.

## Specs

S1 (CAP-C1, card «Contrato»): «Un perfil vertical por vía derivado de sus nodos y de **puntos de altura** con procedencia (`source: "terrain" | "junction" | "deck" | "reference"`, más `evidence: observed | derived | estimated`).»

S2 (CAP-C1): «Superficie única `surfaceHeightAt(x, z, level)` consultada por malla vial, marcas, previsualización de edición y Caminar. `level` separa tablero, calle baja y cauce en cruces superpuestos.»

S3 (CAP-C1): «Empalmes a nivel comparten cota: bordes que deben unirse a ≤ 5 cm. Corte y relleno local con transición, sin tocar la cuadrícula de origen.»

S4 (CAP-C1): «IDs, Deshacer y carga de guardados intactos. Si el perfil necesita persistirse, sube versión de esquema con migración y prueba de carga del guardado actual; requiere aprobación previa del coordinador (por eso 🔒).»
Decision: the profile is derived, not persisted. No schema change, so no 🔒 approval is needed.

S5 (CAP-C1, «Pruebas»): «caso determinista de perfil; Caminar = superficie visible ≤ 5 cm en puntos de control; los 2.970 puntos de 113 puentes sin intersecciones nuevas; mover nodo → regenera; Deshacer; reabrir guardado.»

S6 (CAP-C1, «Hecho si»): «auditoría de pendientes repetida dentro y fuera del perímetro; p95 sin regresión medible.»

S7 (CAP-C2, «Contrato»): «Sección derivada de los datos de la vía (tipo, carriles, etiquetas OSM de ciclorruta y acera) con valores por defecto marcados como estimados y anulables por los anchos de CAP-A1.»

S8 (CAP-C2): «Andén `Sidewalk_` a cota de sardinel (`Curb_`, altura de CAP-A1 o 0,15 m estimado), ciclorruta con `Marking_`/`Paint_`, rebajes en cruces peatonales. Todo sobre `surfaceHeightAt`.»

S9 (CAP-C2): «El andén reemplaza la franja de terreno entre calzada y fachada: Caminar pisa el andén, no el terreno.»

S10 (CAP-C2): «Fusión por tipo de material (§5.5), `raycast` desactivado en decoración, interruptor de calidad propio (§11.3).»

S11 (CAP-C2, «Pruebas»): «anchos por tipo; la calzada no invade el andén; el andén no invade edificios (margen 0,1 m); sardinel continuo salvo rebajes; regenera al mover un nodo.»

S12 (CAP-C2, «Hecho si»): «corredor completo con sección; capturas `01`–`04` muestran andén, sardinel y ciclorruta; p95 y draw calls registrados.»

Inputs: provisional sections and control points from `docs/evidence/G1/CENTRO-A-PIE-1/REFERENCIAS.md` (all class E). Corridor roads and junctions from `REGISTRO-CORREDOR.md` §2.

Assumptions (marked): the pilot grades only the registry roads; the rest of the city keeps `ground + 0.25 m`. Pavement sits 0.25 m above the graded terrain, as today, so ungraded roads that meet a graded junction join it without special cases.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S1–S3 | inline | done (RED: module missing; GREEN 13/13) | `ce6af9e` |
| T2 | S2, S5 (walk, mesh, overlays, sync) | inline | done (worldStore 3/3, suite 356/356) | `ce6af9e` |
| T3 | S5, S6 (bridges, audit, browser, A/B) | inline | done; S6 p95 +3.6 ms accepted by the coordinator on the absolute budget (L11) | `d524023`, `6ca3098` |
| T4 | S7–S11 | inline | done (streetSection 14/14, suite 371/371) | `d524023`, `277e1a0` |
| T5 | S12 | inline | done (captures 01–06 before/after, p95 and draw calls recorded) | `6ca3098` |

Route evidence: inline because CAP-C1 and CAP-C2 depend on each other (C2 sits on C1's surface); no writer trigger holds.

## Log

L1 (2026-11-18, user, verbatim): «Claude Code tiene el turno para CAP-C1 → CAP-C2. El traspaso quedó registrado y la implementación sigue pendiente de arrancar en Claude Code. Codex retoma CAP-X1 y CAP-X2 cuando esté disponible el núcleo de rasantes y reciba el turno.»

L2: `STATE.md` on disk still said «Turno activo: Usuario». Took the turn on the coordinator's instruction and updated it. CAP-A1 was delivered by Codex (`REFERENCIAS.md`, untracked) and the card table now assigns the former Antigravity cards to Codex.

L3: Design. Current pavement = `groundAt + 0.25` sampled every 5 m; walking uses `groundAt` (0.25 m below the visible pavement); the 10 m terrain triangles can rise between road samples. Pilot: registry of graded roads → smoothed profile from the base terrain with flat plateaus pinned at junctions → terrain cut/fill to `profile − 0.25` with a smooth shoulder and a clearance pass under every pavement sample → road mesh, overlays and walking read the profile.

L4 (C1 checks): typecheck, lint, 356/356 Vitest and build passed at `ce6af9e`. In the app (Vite dev, `/`) the world loads with 10 graded profiles and no console errors; at Carrera 8 × Calle 18 the pavement sits 0.26 m above the graded terrain. Native review (`gentle-ai`) is not installed on this machine: unavailable.

L5 (A/B, discarded): the first alternating round served the working tree while CAP-C2 files were being edited; `despues-r1` logged one page error and 77 MB of hot reloads. Stopped; the A/B is repeated once for C1 + C2 with the tree frozen.

L6 (C2, and C1 corrections found by the tests):
- Carrera 8 (`road_osm_402784719`) continues to Calle 14 and Calle 17 (`road_osm_543034162`) is mapped northward to Carrera 6. Added graded stretches by node (`fromNodeId`/`toNodeId`) and fixed the Calle 17 sides (right = east 1.4 m, left = west 1.6 m). Ending at a pinned junction leaves no seam.
- Analytic queries used perpendicular rectangles while the mesh uses mitred, interpolated sample normals. `locateOnSegment` now inverts the mesh strip exactly; the corner fallback was removed.
- Terrain targets: the first full-weight segment won even when its clamped end was metres away (up to 0.6 m off on a 12 % street); now the nearest segment wins.
- The clearance pass lowered whole 10 m cells (trenches beside steep streets); it now drops the three triangle vertices by exactly the excess, iterated.
- With one pin the correction shifted the whole street; it now fades out over 30 m beyond the outermost pins.
- Sidewalk skirts reach 1 m below the pavement. `useWorldLoader.ts` (one line, outside the card's file list) passes the roads to `setReady`, so the terrain is graded once at load.

L7 (audit S6, `docs/evidence/G1/CENTRO-A-PIE-1/C1/auditoria-{antes,despues}.json`): outside the perimeter the network counts barely move (over 50 %: 214 → 214; over 30 %: 2,060 → 2,057; changed > 20 pp: 549 → 547). Terrain above pavement on Carrera 8 tramo 5: +0.173 m → −0.082 m. Trade-off: the level junction platforms raise the 5 m maximum grade there from 16.7 % to 19.5 % (20 m: 15.5 → 16.7 %). Calle 17 tramo 6: 33.5 → 31.1 % (5 m).

L8 (finding, needs the coordinator): in the base conditioned terrain Carrera 9 × Calle 17 sits at −15.5 m, the Ciudad Victoria plaza level, not −7.2 m as in the source grid. `flattenPlazas` (60 m transition) pulls the area down, so Calle 17 between Carreras 9 and 8 climbs about 14 m in about 70 m (31 % in 5 m) where the source grid gives about 6 %. Pre-existing (before CAP-C1); fixing it changes the Ciudad Victoria plaza levelling and is outside CAP-C1.

L9 (A/B and captures, `docs/evidence/G1/CENTRO-A-PIE-1/C1/README.md`): Radeon 760M, aerial corridor view, alternating rounds `6c4f2df` vs `d524023`. Median of round p95: 12.9 → 16.6 ms; draw calls 1,136 → 1,144; triangles +0.03 %. Within the 33.3 ms budget except one atypical round. S6 is not met as written. Captures 01–06 before (`6c4f2df`) and after (`277e1a0`). Suite 371/371, typecheck, lint and build at `277e1a0`.

L10 (2026-11-19, user, verbatim, repeated): «Claude Code tiene el turno para CAP-C1 → CAP-C2. El traspaso quedó registrado y la implementación sigue pendiente de arrancar en Claude Code. Codex retoma CAP-X1 y CAP-X2 cuando esté disponible el núcleo de rasantes y reciba el turno.» Reconciled: implementation was already committed (`ce6af9e`…`6ca3098`); only this document and `STATE.md` were stale. Closed the batch and returned the turn to the coordinator with two open decisions (S6 p95, L8 plaza level). The grading core is available for CAP-X1/CAP-X2.

L11 (2026-11-19, user, verbatim): «Sí, aceptar» — accepts the +3.6 ms p95 regression on the absolute criterion (p95 ≤ 33.3 ms). S6 closed. L8 (Calle 17 / Ciudad Victoria plaza level) stays open.

L12 (2026-11-19, user, verbatim): «Sí, abrir tarjeta» — L8 becomes card CAP-C5 in `handoffs/2026-11-18-CENTRO-A-PIE-1-tarjetas.md`. Not implemented; turn order is the coordinator's.

L13 (2026-11-19, CAP-C5 delivered, user granted the turn with «Sí, arrancar C5»): cause was `area_osm_r7428556`, an OSM pedestrian relation imported as `plaza` (15.6 m relief), levelled together with the Ciudad Victoria plaza. Excluded from `flattenPlazas`. Calle 17 C9→C8: 31.1 → 14.6 % (5 m); the card's ≤ 12 % target is not reached because of the C1 junction plateau (source max 10.8 % there); the test pins ≤ 1.5 × source. Plaza → C9 block now carries 15 %. Only the Ciudad Victoria plaza moves (−0.32 m). Evidence: `docs/evidence/G1/CENTRO-A-PIE-1/C5/README.md`.
