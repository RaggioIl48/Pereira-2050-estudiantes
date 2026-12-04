# Pereira 2050 — second-generation junctions
Branch `codex/pereira-road-junctions` from `e4d928d`. Local commits only. Forecast about 500–650 authored lines including tests and evidence runner. Delivery strategy `exception-ok` for the local branch.
Runners: Vitest, TypeScript, ESLint, Vite and Playwright Chromium.

## Specs

S1. “Selecciona dos intersecciones representativas: una de Circunvalar y otra del centro o Ciudad Victoria.” “Comprueba cómo se construyen actualmente las superficies de pavimento.”
S2. “Corrige las uniones entre las vías y las intersecciones.” “Genera superficies de cruce continuas cuando corresponda, ajustando los extremos de los tramos para evitar solapamientos.”
S3. “Asegura continuidad de bordillos, aceras y cunetas.” “Mejora la transición visual entre terreno y carretera.” “Reutiliza el kit visual de calles ya integrado.”
S4. “Conserva los perfiles de altura transitables y los puentes.” “Mantén compatibilidad con eliminación y restauración de vías en el editor educativo.” “No modifiques los datos GIS originales ni la persistencia.”
S5. “Compara exactamente las mismas intersecciones antes y después.” “Incluye vistas aéreas, peatonales y de conducción.” “Comprueba que no aparezcan nuevas aberturas, superficies superpuestas ni errores de tráfico.”
S6. “Entrega commits, pruebas y resumen breve.” “No apliques automáticamente los cambios a toda la ciudad hasta validar los dos pilotos.” “El resultado debe permitir extender posteriormente la solución al resto de Pereira.”

## Tasks

- [x] T1 · S1–S4 · inline · a48d797 + a607c60 · road geometry, scene materials and verified edge-band correction.
- [x] T2 · S5–S6 · inline · evidence commit containing this log · twelve matched frames and executable comparison.

## Log

L1. User request:

> # PEREIRA 2050 — SEGUNDA GENERACIÓN DE CARRETERAS
>
> Partiendo del último commit consolidado de Pereira 2050, continúa la mejora visual y geométrica de las carreteras.
>
> Ya existe un piloto exitoso Fundadores–La Julia, con pendiente máxima del 12 %, materiales PBR, bordillos y pavimento mejorado.
>
> No reconstruyas esos sistemas.
>
> ## OBJETIVO
>
> Eliminar progresivamente el efecto de cintas superpuestas.
>
> ## TRABAJO
>
> 1. Selecciona dos intersecciones representativas: una de Circunvalar y otra del centro o Ciudad Victoria.
> 2. Comprueba cómo se construyen actualmente las superficies de pavimento.
> 3. Corrige las uniones entre las vías y las intersecciones.
> 4. Genera superficies de cruce continuas cuando corresponda, ajustando los extremos de los tramos para evitar solapamientos.
> 5. Asegura continuidad de bordillos, aceras y cunetas.
> 6. Mejora la transición visual entre terreno y carretera.
> 7. Conserva los perfiles de altura transitables y los puentes.
> 8. Mantén compatibilidad con eliminación y restauración de vías en el editor educativo.
> 9. Reutiliza el kit visual de calles ya integrado.
>
> No modifiques los datos GIS originales ni la persistencia.
>
> Trabaja en una rama independiente y no hagas merge.
>
> ## PRUEBAS
>
> Compara exactamente las mismas intersecciones antes y después.
>
> Incluye vistas aéreas, peatonales y de conducción.
>
> Comprueba que no aparezcan nuevas aberturas, superficies superpuestas ni errores de tráfico.
>
> Entrega commits, pruebas y resumen breve.
>
> No apliques automáticamente los cambios a toda la ciudad hasta validar los dos pilotos.
>
> El resultado debe permitir extender posteriormente la solución al resto de Pereira.

L2. Git, the educational delivery log and Engram confirm e4d928d includes cd56ad2, Ciudad Victoria and the editor. Chosen nodes are Circunvalar × Calle 6 (jct_osm_881234221, outside the previous pilot) and Calle 17 × Carrera 12 (jct_osm_881267263). Both have four ordinary road ends. Existing Vitest baseline passed 573/573.

L3. Cut each approach at an existing cross-section. Preserve all axis height samples, use the street kit for local continuous edge bands, and limit edge width near the mapped pedestrian route in Centro. The two-entry allowlist keeps citywide rollout separate.
L4. The independent verifier detected self-overlaps inside the initial sidewalk and verge. The correction confines each offset band to its endpoint cross-sections and interpolates the bounded displacement. Author and independent exact-triangle checks returned zero self-overlap in all new bands. The grid measured 820 and 1,009 baseline pavement overlaps over 10,192 positions per junction, with zero after.
L5. Final checks passed: 577/577 Vitest, TypeScript, ESLint, Vite build, and the protected GIS, persistence and package diff. Chromium crossed both junctions, verified walking, rendered the same three views per revision and reported 40 active vehicles per area. See docs/evidence/ROAD-JUNCTIONS/README.md.
L6. Risk: item 3 (shared road mesh and sidewalk height contract). Immutable receipt review returned immutable_review_transport_unsupported before starting. The independent geometry and compatibility verification above passed. No new integration dependencies.
