# Pereira 2050 consolidation

Branch `codex/pereira-2050-consolidacion` from the verified `091cfe6` Pinares integration. The last approved educational release found in local Git was `e4d928d`. Local delivery only.
Verification used Vitest, TypeScript, ESLint, Vite, Chromium and the existing road evidence runner.

## Specs

- S1. “No vuelvas a integrar commits que ya son ancestros de la base.” Reconcile Git ancestry, handoffs and tracked state before selecting deliveries.
- S2. “Incorpora únicamente las entregas terminadas y verificadas.” Preserve the producer commits. Connect existing Gemini models to the shipped scene through the existing asset loaders.
- S3. “Mantén compatibles” the v3 schema, `metadata.proposal`, `metadata.appliedSectorIds`, optional road `osmId`, separate reference and proposal, player edits and demolitions, traffic and driving.
- S4. “Verifica visualmente los sectores, no solamente la compilación.” Exercise all nine Chromium cases and record captures and results.
- S5. “No desarrolles nuevas funcionalidades.” Verify and publish the integration record locally after the checks.

| Delivery | Source | Result |
| --- | --- | --- |
| Pinares–Álamos | `091cfe6` | Already in the branch starting point. Forty editable footprints, no new roads, full demolition regression retained. |
| Codex road pilots | `3f14fe4` | Both pavement and edge-band pilots in `85bfb86`. |
| Gemini Circunvalar identity | `77b5d50` | Verified delivery in `85bfb86`. Four GLBs and all 75 existing library placements wired in the live scene by this commit. |
| Claude group proposals | `df467a4` | Committed code and tests in `50ea9b8`. The producer's pending guide, captures and E2E file stayed in its worktree. Two overlapping schema/type declarations were combined additively. |

### Verification

- Focused persistence, GIS and proposal checks passed 40 tests across six files. Full Vitest passed 620 tests across 90 files. TypeScript, ESLint and Vite production build passed. Vite retained the mixed-import and large-chunk warnings.
- In Chromium's low quality preset the live scene loaded the Capitol, Fundadores, La Julia and La Rebeca models and all 75 corridor placements, with Ciudad Victoria and the two road meshes present. The camera visited Circunvalar, Ciudad Victoria and Pinares–Álamos. The 40 Pinares footprints were present in the reference.
- In the full city a school group created a Pinares proposal, changed a building to 23 m, repainted a facade and demolished a neighboring building. Before/after held the same camera focus and switched between 40 locked reference buildings and 39 proposal buildings. The actual v3 file downloaded, re-imported and reloaded with description, sector marker, road OSM IDs, facade, height and demolition intact.
- The existing Chromium road evidence runner crossed Circunvalar × Calle 6 and Calle 17 × Carrera 12 on foot and in the player vehicle. The car passed the centers by 3.21 m and 3.06 m, respectively, and the maximum observed vertical change per frame was under 0.03 m. Traffic reported 40 active vehicles in each test area.
- Independent verification confirmed the expected Git ancestry, all 118 original public files, the four GLB hashes and OSM IDs, the 75 existing catalog placements, the dual-metadata persistence path, and the reference lock.

### Visual evidence

[Fundadores and Capitol](../../docs/evidence/G1/CONSOLIDACION-2050/01-circunvalar-fundadores-capitol.png) · [La Julia](../../docs/evidence/G1/CONSOLIDACION-2050/02-parque-la-julia.png) · [La Rebeca](../../docs/evidence/G1/CONSOLIDACION-2050/03-parque-la-rebeca.png) · [Ciudad Victoria](../../docs/evidence/G1/CONSOLIDACION-2050/04-ciudad-victoria.png) · [Pinares–Álamos](../../docs/evidence/G1/CONSOLIDACION-2050/05-pinares-alamos.png)

[Before](../../docs/evidence/G1/CONSOLIDACION-2050/06-propuesta-antes.png) · [After](../../docs/evidence/G1/CONSOLIDACION-2050/07-propuesta-despues.png) · [Driving in Circunvalar](../../docs/evidence/G1/CONSOLIDACION-2050/after-circunvalar-calle6-driving.png) · [Driving in Centro](../../docs/evidence/G1/CONSOLIDACION-2050/after-centro-calle17-carrera12-driving.png)

### Known limits

- The actual `e4d928d` parser and writer drop the new proposal description and sector marker. AMCO attribution and road IDs survive. Returning to the consolidated version recovers the sector marker and preserves all 40 demolitions when that credit survives. A project stripped of the marker, credit and all canonical sector IDs can be treated as a project that has not yet received Pinares–Álamos. Other older revisions were not certified.
- The new junction treatments cover the two delivered pilots. The Gemini handoff defers Parque Arboleda and Popular Modelo. Park terraces are visual assets on existing terrain. The Chromium walkthrough used the low preset and did not measure default-profile frame times.

### Open the consolidation

From the consolidation worktree:

```powershell
npm.cmd run dev -- --host 127.0.0.1 --port 5240 --strictPort --open
```

## Tasks

- [x] C1 · S1–S2 · inline · verify refs, tracked state and handoffs. Base `091cfe6`, road/Gemini merge `85bfb86`.
- [x] C2 · S2–S3 · inline · group integration `50ea9b8`, schema remains 3. Independent verification passed.
- [x] C3 · S2–S5 · inline · this commit, existing visual assets mounted and full Chromium flow verified. Candidate comparison proof above.

## Log

- L1 (2026-11-24), user request:

  > # PEREIRA 2050 — CONSOLIDACIÓN FINAL DE ENTREGAS TERMINADAS
  >
  > Actúa como ingeniero principal de integración.
  >
  > ## OBJETIVO
  >
  > Reunir en una única versión funcional todas las entregas recientes que estén terminadas.
  >
  > La última base educativa verificada fue `e4d928d`.
  >
  > La integración de Pinares–Álamos está en:
  >
  > - Rama: `codex/pereira-2050-pinares-integracion`
  > - Commit: `091cfe6`
  >
  > Este commit ya superó 580 pruebas y la comprobación de demoliciones completas.
  >
  > ## 1. DESCUBRIR EL ESTADO ACTUAL
  >
  > Consulta Git y los handoffs para identificar la última integración aprobada.
  >
  > Localiza las entregas finales de:
  >
  > - Mejoras viales de Codex.
  > - Identidad visual de Circunvalar de Gemini.
  > - Proyectos por grupos de Claude.
  > - Pinares–Álamos `091cfe6`.
  >
  > Comprueba cuáles ya están incorporadas.
  >
  > No vuelvas a integrar commits que ya son ancestros de la base.
  >
  > No asumas que una rama está terminada si contiene cambios sin confirmar.
  >
  > ## 2. INTEGRAR
  >
  > Crea un worktree independiente de consolidación.
  >
  > Incorpora únicamente las entregas terminadas y verificadas.
  >
  > Mantén compatibles:
  >
  > - El esquema v3.
  > - `metadata.proposal`.
  > - `metadata.appliedSectorIds`.
  > - `osmId` opcional.
  > - La ciudad de referencia.
  > - Las propuestas y demoliciones de estudiantes.
  > - El tráfico y la conducción.
  > - Las mejoras viales.
  > - Los nuevos elementos visuales.
  >
  > No reescribas los sistemas de persistencia o GIS sin necesidad.
  >
  > ## 3. VERIFICAR
  >
  > Ejecuta pruebas focalizadas de los puntos de integración y una suite completa al finalizar.
  >
  > Comprueba en Chromium:
  >
  > 1. Recorrer Circunvalar.
  > 2. Ver los nuevos modelos arquitectónicos.
  > 3. Visitar Pinares–Álamos.
  > 4. Editar y demoler edificios.
  > 5. Crear una propuesta escolar.
  > 6. Exportar e importar el proyecto.
  > 7. Alternar antes/después.
  > 8. Comprobar que las demoliciones y personalizaciones se conservan.
  > 9. Conducir sobre las carreteras mejoradas.
  >
  > Verifica visualmente los sectores, no solamente la compilación.
  >
  > ## 4. HERRAMIENTAS
  >
  > Utiliza Git como fuente de verdad y Engram como memoria complementaria.
  >
  > Reutiliza las herramientas de pruebas existentes.
  >
  > No instales QGIS, REA ni otros plugins para esta integración.
  >
  > No modifiques worktrees de otros agentes.
  >
  > ## ENTREGA
  >
  > Quiero:
  >
  > - Una sola rama de consolidación.
  > - Commit final.
  > - Tabla de entregas incorporadas.
  > - Pruebas aprobadas.
  > - Capturas visuales de los sectores principales.
  > - Riesgos pendientes.
  > - Comando PowerShell para abrir la versión consolidada.
  >
  > No hagas merge a main ni push.
  >
  > Actualiza el registro de consolidación y Engram únicamente cuando hayas verificado el resultado.
  >
  > **No desarrolles nuevas funcionalidades. Quiero una versión completa para probar personalmente.**

- L2. Checked current source commits and worktrees before consolidation. Claude's tracked code was clean and the uncommitted files were in documentation and E2E evidence. Final review covered only the committed code.
- L3. The Capitol integration test failed before scene registration and passed after wiring. Model and furniture transforms follow the delivered manifest and existing terrain conventions. Existing catalog materials preserve embedded sign maps.
- L4. Risk items 1 and 3 cover combined v3 save migration and the previously verified shared road geometry. Parent and independent verification completed before this record was written.
