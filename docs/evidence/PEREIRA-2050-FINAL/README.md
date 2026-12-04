# Pereira 2050 integration evidence

This worktree starts at `4d8d5d7` and includes Calle 3E and Calle 8 (`420db44`), Circunvalar (`21f32ea`), and the Gemini urban elements library (`a324b74`). The shipped GIS strips and GLBs match their source commits.

## Visual checks

Open **Herramientas → Lugares** to visit the sectors. The four orbit views confirm that terrain, buildings, and roads render at their navigation references.

- [Calle 3E east of the original sector](calle-3e-este.png)
- [Calle 8 and the eastern coverage boundary](oriente-contiguo.png)
- [Circunvalar at Fundadores](circunvalar-fundadores.png)
- [Circunvalar at La Julia](circunvalar-la-julia.png)

Open **Herramientas → Vistas → Elementos urbanos de prueba** to see [the 23 Gemini models at scale in Ciudad Victoria](elementos-urbanos.png). The stand is a temporary scene preview. It uses the delivered catalog and the existing GLB loader, including the embedded sign textures.

## Automated checks

- `npm run typecheck` and `npm run build` passed.
- Vitest passed 495 tests. After moving the showcase to Ciudad Victoria, the focused Toolbox and GIS run passed 10 tests.
- The graph test loads both eastern strips through the runtime world loader and checks drivable joins plus a Circunvalar route from Fundadores to La Julia.
- The standalone Gemini validator passed for all 23 original GLBs on the delivery branch. All 23 bundled models also loaded in the consolidated scene.

- Playwright finished with **7 passed** in Chromium using Radeon/D3D11 and the app's low graphics preset. The run covered G1 autosave/export/restore/import, the eastern-sector edit/reload, Prompt 4A–4D (cameras, building appearance, traffic and driving), and the 23 urban assets with the original vehicle preview.
- The G1 test now waits for the app's own reload after Restore. The Windows test server ran with file watching disabled after a screenshot write caused an `EBUSY` watcher error.
- Native immutable review was unavailable in this session (`immutable_review_transport_unsupported`).
