# City exploration and landmarks
Branch: feat/g1-prototipo-pereira. Baseline: 7c560c3. Local delivery, Vitest and Chromium. Inline implementation, one writer. Forecast: 420 changed lines.

## Specs
- S1 «quiero que la vista 3d, me permita igual moverme por el mapa con asdw». WASD pans the orbit camera and its target along the horizontal camera axes. Shift moves faster. Mouse orbit, zoom and building editing still work. Text entry and blur suppress movement.
- S2 «la idea es montar el bolivar desnudo en la plaza de bolivar que la catedral sea la catedral y no un edificio cualquiera, se debe continuar haciendo mejoras visuales». Replace the plaza placeholder with an original stylized equestrian sculpture and give the editable cathedral a dedicated brick exterior facing the plaza. Both appear during walking.
- S3 «hay que optimizar ahora la forma en la que el juego se comporta». Reduce rendering work in the sky and bound high-DPI buffer cost. Reuse the existing geometry batching, and verify visually and with browser checks.
- S4 «usa REA para invesitgar el videojuego o usa sus datos para mejorar en general toda la mecanica de este proyecto». Seek a local GTA artifact with REA evidence. Use the official GTA V manual for observed camera patterns if the artifact is unavailable.

## Tasks
- T1 S1 | inline | verified | Camera-relative pan, bounds, diagonal normalization and Chromium text-entry guard.
- T2 S2 | inline | verified | Original monument, cathedral silhouette and retained triangle ownership. Captured both landmarks in walk mode.
- T3 S3–S4 | inline | verified within available evidence | No sky mesh, DPR capped at 1.5. GTA artifact unavailable in searched locations. Used published camera documentation.

## Log
- L1 «Ahora, quiero que tomes como referencia tmabién, el juego de grand theft auto para mejorar muchos aspectos de la ciudad, hay que optimizar ahora la forma en la que el juego se comporta, la idea es montar el bolivar desnudo en la plaza de bolivar que la catedral sea la catedral y no un edificio cualquiera, se debe continuar haciendo mejoras visuales, quiero que la vista 3d, me permita igual moverme por el mapa con asdw, usa REA para invesitgar el videojuego o usa sus datos para mejorar en general toda la mecanica de este proyecto.»
- L2: REA ledger empty and common GTA install paths, running processes and uninstall entries did not identify an artifact. Official GTA V manual documents separate first/third person camera modes. City landmarks use Pereira's municipal sources and original schematic geometry. Keep the inherited STATE edit.
- L3: First browser run 5/5 covered orbit, walking, GLB persistence/rejection and the ordinary building drag regression. Visual inspection found a floating cathedral base over sloped ground. Independent verifier found a walking fallback regression for imported maps without Plaza de Bolívar. Restored the previous named-place fallback and extended the cathedral plinth to the ground. The slope assertion failed first and passed after the correction.
- L4: Final unit/integration suite 233/233 and lint passed. Independent focused check 37/37 after the corrections. Final Chromium scenario 1/1 and screenshot visually inspected. Canvas at devicePixelRatio 2 rendered at 1.5, using about 44% fewer buffer pixels than 2 at the same viewport size. No hardware FPS comparison or A4-1 acceptance.
- L5: Native review preflight `immutable_review_transport_unsupported`, `not_started`. Global review mode remains on. Risk item 3 applies to shared building geometry and camera controls.
- L6: References: [GTA V Game Help](https://dlassets-ssl.xboxlive.com/public/content/4f0a3089-ba2c-4f3d-9e38-102a41cbd885/GameManual/9dfeb637-1cb0-46c8-b7d7-0c58cf990494/en-GB/index.html), [Concejo de Pereira, Bolívar Desnudo](https://concejopereira.gov.co/es/bolivar-desnudo-PG64), [Pereira Travel, cathedral](https://pereira.travel/arquitectura-patrimonial/), [cathedral façade photograph](https://commons.wikimedia.org/wiki/File:Catedral_de_Pereira_-_Fachada_2.jpg). Original landmark geometry is an exterior approximation.
- L7: Final production build passed (693 modules). Existing Vite warnings on the bundle size and mixed model loader imports remain. Final visual evidence: [Plaza in walking mode](../../docs/evidence/G1/2026-11-09-plaza-landmarks.png).
