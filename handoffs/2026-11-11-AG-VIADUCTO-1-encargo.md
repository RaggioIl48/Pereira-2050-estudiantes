# AG-VIADUCTO-1 — Viaduct and approach validation

Queued for the next Antigravity turn. Check `handoffs/STATE.md` before writing. Use the existing Pereira 3D checkout and the unified city at `/`.

## Deliverable

Verify how the corrected viaduct reads and feels from street level. Capture its deck, the Avenida del Ferrocarril approach in Pereira, and the Avenida Simón Bolívar approach in Dosquebradas. At each location, record a reproducible camera position, mode, viewport and route to reach it. Use the same camera and viewport for any before/after pair.

Walk onto the bridge from both sides and inspect the exit ramp and its pedestrian crossing. For each visible discontinuity, record the road ID, position or node, reproduction steps and a screenshot. Distinguish the deck geometry from the ground profile. Confirm that changing an approach node and using Undo restore the intended road shape. Use a fresh browser context for saves.

Add one Chromium regression for the ordinary `/` entry and **Herramientas → Lugares → Viaducto**. Use the existing Playwright configuration and record the exact result. Leave a ranked list of the three fixes with the biggest effect on the experience of walking or driving through this corridor. Identify where the separate Megabús branches meet the road graph. The cached OSM access tags exclude general traffic on those branches.

## Allowed edit surfaces

- `tests/e2e/viaduct-visual.spec.ts`
- `docs/evidence/G1/AG-VIADUCTO-1/*`
- `handoffs/2026-11-11-AG-VIADUCTO-1-resumen.md`

Codex owns deck geometry, terrain grading, data and future traffic logic. Return suspected problems in those areas with evidence. Reuse the same project, map and save entry. Return the turn through `STATE.md` upon delivery.
