# Unity visual port to Three.js

Objective: bring the visual gains of the Unity URP experiment (`experiments/unity-catedral-urp`) into the Three.js project while keeping buildings and roads as editable data.
Branch: `claude/unity-visual-port` (from `ed5cd3f`). Delivery: `ask-on-risk`. Test runner: `npm test` (vitest), `npm run test:e2e` (Playwright), `npm run typecheck`, `npm run lint`.

## Specs

- **S1** — Port, do not migrate. User choice: "Portar a Three.js (Recomendado)": "Llevo al proyecto web lo que produjo la mejora: modelos de Blender, texturas PBR CC0, sombras, oclusión ambiental, cielo HDRI y tono ACES. Se conservan el editor, los datos editables, guardar/cargar y las pruebas."
- **S2** — Lighting and atmosphere: one sun with real shadow maps, ambient occlusion, HDRI sky/environment, ACES tone mapping. Addresses "Iluminación excesivamente uniforme y materiales poco naturales" and "Falta de sombras de contacto y profundidad ambiental".
- **S3** — Materials: CC0 PBR textures (Poly Haven) on brick, plaster, concrete, stone, roof tiles, paving, sidewalks and asphalt, with provenance recorded. Addresses "Pavimentos repetitivos que dominan demasiado la imagen".
- **S4** — Facades with depth near the plaza: recessed openings, frames, sills, balconies, awnings, cornices and roofs, varied per building and derived from the editable `Building` data (editing height/size regenerates them). Addresses "Edificios secundarios demasiado genéricos y repetitivos" and "Fachadas con ventanas planas y poca profundidad".
- **S5** — Cathedral: the Blender exterior from the experiment replaces the bundled GLB, still resolved by ID and still editable (select, move, rotate, height, demolish, undo).
- **S6** — Street life: trees, palms, planters, benches, lamps, bins, bollards, vendor carts, pedestrians and vehicles around the plaza, derived from project data. Addresses "Ausencia de vegetación, peatones, vehículos y mobiliario urbano" and "Calles y andenes con escasos detalles".
- **S7** — Keep `AGENTS.md` rules 7–10: buildings and roads remain data; visuals derive from data; save/load rebuilds the scene. No new runtime dependencies, accounts or services (rule 11).
- **S8** — Evidence: captures from the same viewpoints as `docs/evidence/G1/AG-PLAZA-1`, before/after, plus frame-time measurements on the real GPU with the existing protocol (10 s warm-up, three 30 s runs). Original requirement: "No declares el trabajo terminado hasta disponer de una comparación visual y datos de rendimiento."

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S7 | inline | done | `d13243d` |
| T2 | S2, S3 | inline | done | `ef1aad9`, `0463f08` |
| T3 | S4, S7 | inline | done | `8606646` |
| T4 | S5, S7 | inline | done | `309cf91` |
| T5 | S6, S7 | inline | done | `78ece20` |
| T6 | S8 | inline | done | `a97d945`, `5d694a0` (optimisation), evidence commit |

- T1: record the experiment (pipeline, captures, licences) and claim the turn in `handoffs/STATE.md`.
- T2: renderer: shadows, GTAO, HDRI, ACES, PBR material library and web-sized textures in `public/textures`.
- T3: TypeScript facade kit for buildings within the plaza detail radius; other buildings keep the light extrusion.
- T4: Blender cathedral exported as GLB; anchor and scale from the editable building.
- T5: Blender prop library (GLB) instanced from a TypeScript layout derived from plaza and road data.
- T6: before/after captures, GPU benchmark, documentation, limitations.

Route evidence: no writer trigger holds (units depend on the shared material library from T2), so all tasks run inline in order.

## Log

- **L1** (2026-11-12, user): "Implementa el experimento de unity al proyecto original." Answer to the integration question: "Portar a Three.js (Recomendado)".
- **L2** (2026-11-12): Unity experiment verified before porting: build and six captures produced in `experiments/unity-catedral-urp/Captures/unity`. Three.js r160 provides GTAOPass, OutputPass, EffectComposer and RGBELoader, so no dependency is added. Poly Haven ARM maps match Three's channel layout (aoMap R, roughnessMap G, metalnessMap B).
- **L3** (2026-11-13): T2 findings. Sun shadows were invisible because the sunny HDRI's own sun filled every shadow through image-based light; the environment copy used for lighting is scaled to 25%. The CC0 colour maps are dark (linear luminance 0.09–0.28), so textured materials are calibrated to a target albedo per kind.
- **L4** (2026-11-13): T5 finding. GLTFLoader r160 strips ":" from node names and keeps the original in `userData.name`; the prop library reads that first.
- **L5** (2026-11-13): T6 first measurements on the real GPU (Radeon 760M, D3D11, 1280×720 at DPR 1.5): before 3.3 ms median / 68.7 ms p95, 92 draw calls; after 35.6 / 50.7 ms, 3,596 draw calls; low preset 3.2 / 7.3 ms. Profiling put the cost in draw calls of the facades (~5 ms) and props (~3.4 ms), so tints moved to vertex colours and static props were merged (`a97d945`). Single runs vary a lot because the integrated GPU is shared with other desktop apps (ChatGPT, Claude, Spotify, Antigravity, Chrome); evidence uses three alternating A/B rounds.
- **L6** (2026-11-13): Native review (`gentle-ai`) is not installed on this machine: review status unavailable for every work unit.
- **L7** (2026-11-13): Batching cut draw calls 3,596 → 948 but not frame time. Per-switch profiling found GTAO over the multisampled depth target cost ~40 ms; FXAA replaces MSAA under GTAO (`5d694a0`). Final A/B (three rounds, median of rounds): before 1.8 / 3.0 ms, after 4.5 / 7.4 ms, low 2.5 ms median. Pilot criterion p95 ≤ 33.3 ms met on this machine; not measured on the school reference machine. E2E suite not run in this lot. Remaining gap to Unity: procedural plaza paving, sidewalks only around the plaza, static traffic.
