# Second-generation road junctions

Origin: consolidated educational release `e4d928d`. The app uses the new surface only at the two mapped junctions below. Circunvalar uses a wider corner return to cover its curved approaches. The centre uses inset, bevelled corners and narrows the edge bands near the mapped footpath `road_osm_1568535773`. The existing cross-sections supply the cut edges, and the centreline height samples supply the new pavement. Kerbs, gutters, sidewalks and verge run in connected bands and reuse the installed street kit.

## Matched captures

The aerial and pedestrian-height images use identical camera positions in both builds. The driving images use the same inbound spawn and the actual chase camera. The driving probe then crosses the junction using the normal keyboard controls. The separate walk probe enters the pedestrian mode and checks movement. All frames use the full city and the same low graphics preset.

| Junction and view | Before | After |
| --- | --- | --- |
| Circunvalar × Calle 6 · Aerial | [PNG](before-circunvalar-calle6-aerial.png) | [PNG](after-circunvalar-calle6-aerial.png) |
| Circunvalar × Calle 6 · Pedestrian | [PNG](before-circunvalar-calle6-pedestrian.png) | [PNG](after-circunvalar-calle6-pedestrian.png) |
| Circunvalar × Calle 6 · Driving | [PNG](before-circunvalar-calle6-driving.png) | [PNG](after-circunvalar-calle6-driving.png) |
| Calle 17 × Carrera 12 · Aerial | [PNG](before-centro-calle17-carrera12-aerial.png) | [PNG](after-centro-calle17-carrera12-aerial.png) |
| Calle 17 × Carrera 12 · Pedestrian | [PNG](before-centro-calle17-carrera12-pedestrian.png) | [PNG](after-centro-calle17-carrera12-pedestrian.png) |
| Calle 17 × Carrera 12 · Driving | [PNG](before-centro-calle17-carrera12-driving.png) | [PNG](after-centro-calle17-carrera12-driving.png) |

## Results

| Junction | Vertical probes | Pavement overlaps before → after | Minimum pavement clearance above terrain | Driving distance past centre | Active traffic vehicles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Circunvalar × Calle 6 (`jct_osm_881234221`) | 10,192 | 820 → 0 | 0.257 m | 3.80 m | 40 |
| Calle 17 × Carrera 12 (`jct_osm_881267263`) | 10,192 | 1,009 → 0 | 0.251 m | 3.04 m | 40 |

The grid found zero new openings and zero overlaps between new pavement or edge bands and neighbouring mapped roads. Axis elevation agreed to within 1 mm. An independent exact triangle check measured 0 m² of self-overlap in the new pavement, kerbs, sidewalks and verge at both crossings and 0 m² against the mapped footpath. The test removes a real arm using the student editor command, verifies its removal from the traffic graph and restores the exact plan and graph with undo. The previous Circunvalar and bridge mesh buffers match their reference values. GIS, persistence and dependency manifests match `e4d928d`.

Vitest passed 577 tests in 84 files. TypeScript, ESLint, the Vite production build and Git diff checks passed. Chromium recorded all twelve frames across both builds. The final run walked 8.99 m at Circunvalar and 8.68 m at Calle 17 and reported zero page or street-kit errors during both driving and traffic checks. The build reported the existing bundle-size and mixed-import notices.

## Reproduce

Run the commands from the feature worktree. `<base-checkout>` is a clean checkout of `e4d928d` with the locked dependencies available.

```powershell
npm.cmd test -- tests/unit/gis/junctionPavement.test.ts tests/unit/gis/circunvalarGrade.test.ts
node scripts/evidence/road-junctions.mjs before "<base-checkout>" docs/evidence/ROAD-JUNCTIONS 5223
node scripts/evidence/road-junctions.mjs after . docs/evidence/ROAD-JUNCTIONS 5224
```

The optional `PEREIRA_CHROMIUM` environment variable selects a local Chromium executable. The integration base is `e4d928d`. The branch uses the repository's existing dependencies and assets. To extend the pilots, add a junction to the allowlist in [junctionPavement.ts](../../../src/domain/geometry/junctionPavement.ts) and validate its road coverage, existing paths, elevation and editor behaviour with the same checks.
