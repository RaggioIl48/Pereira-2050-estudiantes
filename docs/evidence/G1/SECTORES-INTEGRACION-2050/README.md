# Road sector integration

Local branch `codex/pereira-2050-sectores-integracion`, based on the latest road consolidation found in Git, `16d2741`. The city uses 500 m road cells with frustum culling. One production build provides the sector-on and sector-off views.

## Results

The first round gained **4–18% FPS** and reduced p95 by **6–12%** with sectors active. The comparison ran on Chromium 130.0.6723.31 and AMD Radeon 760M via Direct3D 11, with fixed cameras, a 1280 × 720 viewport, 1.25 DPR, a 1599 × 849 drawing buffer and `quality=high`. Each scene used 4 s of warm-up and three 4 s windows. FPS and p95 are the harness medians. Triangles and draw calls describe an entire renderer frame, including shadow and post-processing passes.

Each value below reads **FPS / p95 ms / million triangles / draw calls**. The base build includes only the production measurement probe on top of `16d2741`. Off and On use the same integrated build. The [host log](metrics/host-log.jsonl) records CPU load before launch and the order of the runs.

| Scene | Round 1 base | Round 1 off | Round 1 on |
| --- | ---: | ---: | ---: |
| Victoria | 16.3 / 75.8 / 11.63 / 3,340 | 40.1 / 33.6 / 11.40 / 2,628 | 45.0 / 30.2 / 7.54 / 2,720 |
| Circunvalar | 13.6 / 84.9 / 14.84 / 12,054 | 37.3 / 33.5 / 12.33 / 3,758 | 41.9 / 29.7 / 8.43 / 3,850 |
| Pinares | 18.1 / 59.8 / 11.06 / 5,640 | 42.5 / 29.4 / 10.21 / 2,802 | 49.4 / 27.5 / 6.40 / 2,910 |
| Driving | 19.4 / 57.6 / 9.17 / 862 | 50.1 / 26.6 / 9.06 / 856 | 52.1 / 23.6 / 6.42 / 1,026 |
| Student editor | 17.9 / 63.0 / 11.25 / 1,528 | 46.7 / 26.0 / 11.25 / 1,528 | 55.2 / 22.9 / 7.08 / 1,596 |

Round 2 reversed the order and showed more variable frame timing. The results remain separate. The ten within-round FPS comparisons favored sectors. The editor p95 was higher with sectors in round 2.

| Scene | Round 2 base | Round 2 off | Round 2 on |
| --- | ---: | ---: | ---: |
| Victoria | 15.5 / 71.5 / 11.63 / 3,340 | 31.2 / 110.0 / 11.40 / 2,628 | 45.8 / 27.8 / 7.54 / 2,720 |
| Circunvalar | 12.1 / 92.0 / 14.84 / 12,054 | 25.1 / 57.7 / 12.33 / 3,758 | 41.6 / 29.8 / 8.43 / 3,850 |
| Pinares | 14.6 / 77.9 / 11.06 / 5,640 | 32.2 / 62.4 / 10.21 / 2,802 | 50.5 / 25.2 / 6.40 / 2,910 |
| Driving | 16.7 / 63.6 / 9.17 / 862 | 39.4 / 35.9 / 9.17 / 862 | 50.3 / 24.0 / 6.42 / 1,026 |
| Student editor | 16.3 / 66.9 / 11.25 / 1,528 | 31.4 / 30.3 / 11.25 / 1,528 | 39.2 / 38.8 / 7.08 / 1,596 |

The editor-only confirmation used the same build, camera and render settings, 6 s of warm-up and three 4 s windows. Launch CPU load was 9.1–12.7%. In the first pair, FPS rose from 30.0 to 41.0 and p95 fell from 40.1 to 33.7 ms. In the reversed pair, FPS rose from 31.0 to 39.0 and p95 fell from 50.2 to 36.3 ms. [First off](metrics/editor-r1-off-metrics.json), [first on](metrics/editor-r1-on-metrics.json), [second off](metrics/editor-r2-off-metrics.json), [second on](metrics/editor-r2-on-metrics.json).

Raw runs for [round 1 base](metrics/r1-base-metrics.json), [off](metrics/r1-off-metrics.json), [on](metrics/r1-on-metrics.json), [round 2 base](metrics/r2-base-metrics.json), [off](metrics/r2-off-metrics.json), and [on](metrics/r2-on-metrics.json) include frames, CPU and GPU timings, renderer counters, screenshots' camera poses and page errors. [Visual off](metrics/visual-off-metrics.json) and [visual on](metrics/visual-on-metrics.json) use shorter windows for the visual checks.

## Chromium and visual evidence

| Check | Evidence |
| --- | --- |
| Circunvalar through Calle 8 | [Aerial](recorridos/circunvalar-aereo.png), [street](recorridos/circunvalar-calle8.png), [drive, traffic and v3 road edit](metrics/circunvalar-verification.txt) |
| Gobernación bridges and underpasses | Separate upper and lower drives and active traffic in [Chromium log](metrics/chromium-verification.txt) |
| Catalog editing | [Drag](recorridos/03-edificio-catalogo-arrastrado.png), [height](recorridos/04-edificio-catalogo-mas-alto.png), [demolition](recorridos/06-edificio-catalogo-demolido.png), [undo](recorridos/07-edificio-catalogo-recuperado.png) |
| Eastern slopes | [Edited catalog house after reload](recorridos/04-ladera-editado-recargado.png) |
| Student editor | [Trees](recorridos/06-tres-arboles.png), [before](recorridos/07a-comparacion-antes.png), [after](recorridos/07b-comparacion-despues.png) |
| Project files and roads | v3 export, import and reload, and both road editing tests in [Chromium log](metrics/chromium-verification.txt) |

| Camera | Consolidated base | Integrated, sectors off | Integrated, sectors on |
| --- | --- | --- | --- |
| Victoria | [Capture](capturas/r1-base-victoria.png) | [Capture](capturas/r1-off-victoria.png) | [Capture](capturas/r1-on-victoria.png) |
| Circunvalar | [Capture](capturas/r1-base-circunvalar.png) | [Capture](capturas/r1-off-circunvalar.png) | [Capture](capturas/r1-on-circunvalar.png) |
| Pinares | [Capture](capturas/r1-base-pinares.png) | [Capture](capturas/r1-off-pinares.png) | [Capture](capturas/r1-on-pinares.png) |
| Driving | [Capture](capturas/r1-base-driving.png) | [Capture](capturas/r1-off-driving.png) | [Capture](capturas/r1-on-driving.png) |
| Editor | [Capture](capturas/r1-base-editor.png) | [Capture](capturas/r1-off-editor.png) | [Capture](capturas/r1-on-editor.png) |
| Aerial city | | [Capture](capturas/visual-off-aerial.png) | [Capture](capturas/visual-on-aerial.png) |
| Aerial zoom | | [Capture](capturas/visual-off-aerial-zoom.png) | [Capture](capturas/visual-on-aerial-zoom.png) |
| Distant | | [Capture](capturas/visual-off-distant.png) | [Capture](capturas/visual-on-distant.png) |
| Moving camera with traffic | | [Capture](capturas/visual-off-moving-traffic.png) | [Capture](capturas/visual-on-moving-traffic.png) |

Side-by-side inspection covered the Circunvalar pavement at street and aerial scale, the far orbital camera and the consolidated baseline. Across seven static A/B pairs, 0.1186–0.6677% of pixels changed by more than 8 levels on any color channel, and up to 0.0078% changed by more than 40 levels. The sampled road markings and pavement remained continuous across cell boundaries. A Chromium test moved through 37 camera poses with fog, saw cells hide and return, and verified that every hidden cell remained fully past the fog cutoff.

TypeScript, ESLint and the Vite production build exited 0. Vitest passed 669 tests in 97 files, up from 633 on the base. Ten Chromium tests passed across the GPU run and targeted reruns. The first software-rendered persistence test timed out. An intermediate GPU run exposed a Windows file watcher conflict with the export fixture. Running Chromium on the Radeon and placing its artifacts outside Vite's tree resolved both environment issues. Vite reported the existing chunk-size and mixed import warnings. The independent contract probe confirmed identical v3 source bytes and equivalent monolithic reader results. The native receipt gate reported `immutable_review_transport_unsupported` before starting.

## Integration decisions

The branches share `57cd1b0`. Claude's six commits after `9e4ae04` are `2b0de54`, `902b3d4`, `c8094db`, `3966427`, `ee937a9` and `de02869`. The runtime port uses the production probe, road sectors, and the release fix. The fix uses the instancing dependency from `6c0b466` and the high and low building-detail thresholds from `d695276`. The existing renderer profiles and UI stay in place. The editor tests exercise the consolidated layout. The producer's measurement and inventory commits serve as background for the new campaign.

- Catalog selection releases the pick mesh through `THREE.InstancedMesh.prototype.dispose`, including when React Three Fiber sets the instance property to `null`. The regression test reproduced the error before the fix.
- Road fog uses nearest camera-space depth and restores cells at `fog.far`. The full-detail aerial mode retains embankments. Shared road vertex attributes survive cleanup and reuse while each sector releases its own GPU buffers.
- The Circunvalar evidence reader handles the road group and monolithic mesh. The junction reader explicitly requests the monolithic comparison path. The eastern-sector E2E resolves the original building ID in the instanced pick set. The education E2E exits edit mode before comparing.

The next optimization candidate is sectorized terrain. Its raycast must remain available for placement, selection and movement. Meshopt and KTX2 remain at the inventory stage.
