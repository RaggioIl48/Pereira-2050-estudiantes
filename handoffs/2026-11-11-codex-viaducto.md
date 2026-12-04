# Viaducto César Gaviria Trujillo

The unified city has a continuous deck on both main carriageways. Each profile follows the length of the current editable road nodes between its existing abutments. The Pereira exit ramp uses the corrected fork elevation and descends independently. Its pedestrian crossing, short connector and adjoining footways share the ramp elevation at their junctions. An edit that would break a shared elevation falls back to the generic bridge profile.

The main deck has a concrete fascia and raised edge strips. The 68 stays end on the carriageway edge. The ten mapped one-way, two-lane road segments use a dashed white separator. Lane count and travel direction were checked against the local OSM snapshot (`.cache/osm/roads.json`, base timestamp `2026-11-07T01:24:47Z`). That snapshot also marks ways `540455170` and `540455184` as bus-only. The visual markings do not encode traffic permissions or drive movement.

## Evidence and limits

- At the ramp fork the previous deck height split was about 7.18 m. The regression test requires less than 0.35 m between the two carriageways at that station and exact continuity at the ramp joint.
- An independent numerical recheck measured 14 corridor junctions with zero elevation gap. The crossing and connector are level and the sampled walking height matches the road deck. The 68 stays reach the pavement edge within 1 cm. An ordinary street joined through the editor at the elevated fork retains the baseline joint elevation.
- The approaches still inherit the approximate terrain. Observed modeled slopes include an initial segment of Avenida del Ferrocarril around 68% and a segment of Avenida Simón Bolívar around 27%. The interior footway peaks around 12.5% after connecting it to the corrected deck. These are model outputs and need calibration before driving or claiming real grades.
- The next core work is to grade approaches and resolve intersections, then build a directed road graph with access rules and turn constraints. Megabús routes and schedules require their own verified inputs.
- Verification on the final code: 269/269 Vitest tests, `npm run build` (TypeScript and Vite), lint, and 4/4 Chromium cases in `integrated-mobility.spec.ts` and `g1-road-editing.spec.ts`. The sandboxed Chromium run stalled before the suite, and the authorized local Chromium run passed. The independent functional check passed after one correction. Native receipt review was unavailable (`immutable_review_transport_unsupported`).

## Review in the existing app

Open `/`, choose **Herramientas → Lugares → Viaducto**, and zoom toward the towers and ramp. The project still uses the same editable roads and save. The next Antigravity card covers street-level comparisons, walking both approaches and road editing/undo in the browser.

The inspected Chromium capture is `docs/evidence/G1/VIADUCTO-CORRIDOR/viaducto-corregido.png`. The earlier Antigravity capture is `docs/evidence/G1/AG-GRAFICA-MOVILIDAD-1/viaducto-despues.png`.
