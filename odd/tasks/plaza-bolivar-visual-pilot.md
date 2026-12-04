# Plaza de Bolívar visual pilot

Branch `codex/plaza-bolivar-pilot` from `28f54301`. Single local delivery, without opening a PR. Vitest, Playwright, ESLint and Vite.
Review the four fixed camera pairs and matched SwiftShader metrics before considering a wider rollout.

## Specs

1. S1 “Corregir la continuidad entre Plaza de Bolívar, andenes y vías.”
2. S2 “Integrar un modelo GLB mejorado de la Catedral de Pereira, conservando su posición geográfica y su vinculación con el sistema de edificios editables.”
3. S3 “Mejorar las fachadas de los edificios inmediatamente cercanos.”
4. S4 “Incorporar materiales PBR, detalles arquitectónicos y vegetación de mejor calidad.”
5. S5 “Mejorar iluminación, sombras, exposición y profundidad visual sin comprometer demasiado el rendimiento.”
6. S6 “Tomar capturas antes y después desde las mismas posiciones de cámara.”
7. S7 “Medir draw calls, triángulos y rendimiento.”

The user's approval authorizes implementation in the existing Three.js and React Three Fiber stack, using local Blender and Playwright, retaining the prior Git bundle and limiting changes to the pilot. No Unity migration.

## Tasks

- [x] T1 · S2, S4 · inline · Cathedral GLB integrated and verified with Playwright.
- [x] T2 · S1, S3–S5 · inline · Local street transitions and material/geometry improvements verified with Vitest and Chromium.
- [x] T3 · S6–S7 · inline · Five matched camera pairs and SwiftShader metrics delivered.

## Log

### L1

Apruebo el alcance de AG-PLAZA-1, pero quiero que esta siguiente etapa produzca una mejora visual real, no solamente una corrección de geometría o continuidad entre la plaza, los andenes y la calzada.

Trabaja sobre el proyecto existente en Three.js r160 y React Three Fiber.

Prioridades:

1. Corregir la continuidad entre Plaza de Bolívar, andenes y vías.
2. Integrar un modelo GLB mejorado de la Catedral de Pereira, conservando su posición geográfica y su vinculación con el sistema de edificios editables.
3. Mejorar las fachadas de los edificios inmediatamente cercanos.
4. Incorporar materiales PBR, detalles arquitectónicos y vegetación de mejor calidad.
5. Mejorar iluminación, sombras, exposición y profundidad visual sin comprometer demasiado el rendimiento.
6. Tomar capturas antes y después desde las mismas posiciones de cámara.
7. Medir draw calls, triángulos y rendimiento.

No migres a Unity todavía.

Utiliza Playwright y Blender si ya están disponibles. Si necesitas un MCP adicional, verifica primero si realmente aporta funcionalidades que no tenemos.

El objetivo es que el sector piloto presente una mejora visual claramente perceptible.

No te limites a planificar. Implementa los cambios, verifica las pruebas existentes y entrégame las capturas comparativas y los archivos modificados.

Mantén el respaldo Git existente y evita modificar el resto de la ciudad innecesariamente.

### L2

The unmodified `28f54301` baseline was served from a separate archive on localhost. The Git recovery bundle still verifies. No packages or MCPs were installed.

Blender exported eight material primitives and 5,164 triangles with one original embedded brick texture. Cathedral position X/Z, orientation and height follow the live entity. The browser test confirms height, rotation, demolition and undo.

The road mesh retains its existing surface offset. The pilot uses the same sampled road edges, keeps the sidewalk width across mid-block splits, and recesses the curb at corners. The independent geometry probe found a residual 0.026 m² near Calle 19 and no raised vertices or triangle centroids inside the seven adjoining carriageways.

The focused sidewalk test reproduced the missing mid-block width and passed after correction. The full suite exposed a façade detail that changed when moved; the front direction now rotates with the building. Final source checks observed 283/283 Vitest, lint and build success, and 9/9 targeted Chromium. Immutable receipt review returned `immutable_review_transport_unsupported` before starting.

The five capture pairs match on position, quaternion, FOV, scene lights, browser and DPR. The oblique SwiftShader run changed from 33 to 44 calls and 2,871,284 to 2,881,302 triangles. Median frame interval increased 17.9% and p95 increased 7.0% in that run. GPU hardware acceptance remains pending. Visual inspection and the comparison gallery accompany this delivery.
