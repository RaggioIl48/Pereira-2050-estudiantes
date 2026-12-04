# Pinares–Álamos GIS infill
Branch `codex/pinares-alamos` from `e4d928d`. Local delivery and Vitest/Chromium verification.

## Specs

- S1. “Conserva cualquier trabajo no confirmado.” Read-only status and handoffs/Engram against Git.
- S2. “Identifica los límites geográficos reales de Pinares y Álamos.” Cross-check SIGPER polygons, existing coverage and real corridor.
- S3. “Reutiliza los generadores y datos disponibles.” Reuse transform, generator, loader and the existing terrain, drive network and assets.
- S4. “No amplíes artificialmente `maxX` únicamente para satisfacer una prueba o el contrato de guardados.” Publish a bounded AMCO building infill using stable source IDs within the current DEM.
- S5. “No cambies `schemaVersion` sin autorización.” Persist one optional sector identity and preserve prior edits and deletions across reloads.
- S6. “Captura aérea.” Capture the real educational build and record tests, extents, counts, and limitations.

## Tasks

- T1 [x] S1–S2 inline read-only recovery and overlay. e4d928d verified. No prior source change to port.
- T2 [x] S3–S5 inline. Preview in 72789b8. Application and v3 persistence verified in this integration work unit.
- T3 [x] S6 inline. Geometry, two byte-identical builds, aerial renderer, editing and reload verified. Driving on the existing connector verified in Chromium at 32 km/h.

- T4 [x] S1, S5 and S6 inline, this integration commit. Integrate the accepted candidate on the verified educational base and exercise full demolition, export, import, reload, and actual older reader/writer.

## Log

- L1 (2026-11-24). “Recuperar lo realizado y terminar un primer sector geográficamente correcto de Pinares–Álamos.” “Prioriza un sector pequeño, correcto y funcional frente a una expansión grande con ubicaciones incorrectas.”
- L2. OpenCode has only untracked `_probe-why.ts`, unchanged. Latest consolidated release e4d928d. SIGPER FIDs 311 and 76. OSM snapshot has 242 represented roads in the two municipal polygons and 150 omitted buildings under 12 m². No verified new street. AMCO 2026 supplies 40 reviewed footprints for the pilot, after duplicate, roadway and bounds checks.
- L3. The optional v3 applied-sector marker was proposed before implementation. Piloted sector uses the existing rectangular bounds and Terrarium grid.

- L4. Automatic approval review rejected the persistence-format edit pending user consent. The delivery is limited to offline preview and evidence. Focused test observed RED (0 rather than 40) for official loader integration. The pending integration test is outside the deliverable; existing suites remain green.
- L5. Preview and source replay are byte-identical. Vitest 573/573, TypeScript passed. Chromium rendered, edited, demolished, reloaded and drove on the existing corridor. Native immutable review was unavailable for the active runtime.

- L6 (2026-11-24), user authorization and conditions:

  > Sí, autorizo incorporar `metadata.appliedSectorIds` como campo opcional dentro del esquema v3, sin cambiar `schemaVersion` ni modificar los archivos GIS originales.
  >
  > Condiciones:
  >
  > 1. El sector Pinares–Álamos debe incorporarse una sola vez por proyecto, utilizando un identificador estable.
  > 2. Las demoliciones, modificaciones de altura, personalizaciones y demás cambios realizados por estudiantes deben permanecer intactos después de guardar, recargar, exportar e importar.
  > 3. Los proyectos anteriores que no tengan `metadata.appliedSectorIds` deben seguir funcionando. Comprueba si el sector ya existe antes de incorporarlo para evitar duplicados.
  > 4. El campo debe conservarse correctamente durante la serialización, lectura, exportación e importación.
  > 5. No utilices este campo como único mecanismo de protección: conserva también las comprobaciones existentes de IDs y demoliciones.
  > 6. Mantén separados la ciudad de referencia y los proyectos de los estudiantes. La incorporación del nuevo sector no debe destruir sus propuestas.
  > 7. No modifiques los límites geográficos actuales ni inventes nuevas carreteras.
  > 8. Añade pruebas de incorporación repetida, compatibilidad con guardados anteriores, persistencia de demoliciones y exportación/importación.
  > 9. Verifica qué sucede si una versión anterior de la aplicación abre y vuelve a guardar el proyecto, porque podría descartar el campo opcional. Documenta esa limitación y evita duplicaciones cuando sea posible.
  >
  > Después de las pruebas, termina el piloto, realiza un commit independiente y entrega el resumen para integración.
  >
  > No hagas merge a la rama consolidada ni push sin autorización.

- L7. T2 RED verified five missing runtime and persistence behaviors. GREEN passed the full suite (579), typecheck, lint and production build. Full reference and saved proposal passed the parser. Chromium confirmed startup, student save/reload and Toolbox export/import. The actual 72789b8 reader/writer dropped the marker, retained the AMCO credit and preserved the all-demolished case on return to current.
- L8. Risk item 1: additive saved-project migration. Pilot data file matches the prior preview SHA-256. Original GIS files, terrain and road engine remain byte-identical. Local integration commit is separate from 72789b8.

- L9 (2026-11-24), integration authorization:

  > Buen trabajo. Acepto `codex/pinares-alamos` en `ea53c08` como entrega candidata para integración.
  >
  > Antes de incorporarla a la versión consolidada:
  >
  > 1. Localiza la última integración verificada de Pereira 2050; no asumas que `e4d928d` sigue siendo la más reciente.
  > 2. Comprueba si `ea53c08` ya está incorporado.
  > 3. Realiza una prueba adicional del caso extremo: un proyecto donde se demuelen las 40 huellas de Pinares–Álamos, se exporta, importa y recarga. Comprueba que los edificios no reaparezcan.
  > 4. Verifica también el comportamiento al abrir y volver a guardar ese archivo en una versión antigua, si puedes reproducirlo.
  > 5. Si la compatibilidad con versiones antiguas no puede garantizarse, documenta claramente la limitación. No reescribas el sistema de persistencia para resolverla sin consultarme.
  > 6. Integra la entrega en una rama independiente utilizando el estado consolidado más reciente, sin sobrescribir trabajos de otros agentes.
  > 7. Ejecuta las pruebas pertinentes de persistencia, GIS y edición educativa.
  > 8. Comprueba que las 40 huellas aparecen en Pinares–Álamos y que se pueden editar.
  > 9. Entrega el commit de integración, resultados y comando para abrir la nueva versión.
  >
  > No hagas merge a `main`, no hagas push ni elimines worktrees.
  >
  > No desarrolles nuevas funcionalidades. El objetivo es integrar de manera segura esta expansión.

- L10. Local Git and the educational delivery log reconfirmed e4d928d as the latest verified consolidation. Later group proposals, road junctions and the Circunvalar assets are independent branches. Only the candidate branch contained ea53c08. The new branch codex/pereira-2050-pinares-integracion uses e4d928d as first parent.
- L11. Before preparing the merge, the candidate demolished the 40 buildings through the normal command, then passed serialized export/import and autosave reload. Actual e4d928d read and resave dropped the marker, kept the AMCO attribution, and returned with 0 pilot buildings. Removing that attribution as well reproduces the 40-building refill.

- L12. Integration proof: 580/580 Vitest, TypeScript, lint and production build. Chromium edited all 40 within the pilot bounds, exported and imported zero after demolition, and reloaded zero from IndexedDB. Independent verification confirmed no production/GIS delta from ea53c08 and repeated the older reader/writer test.
