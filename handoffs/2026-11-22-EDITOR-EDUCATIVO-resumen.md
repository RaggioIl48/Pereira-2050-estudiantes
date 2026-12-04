# EDITOR-EDUCATIVO — resumen de entrega

Rama `claude/editor-educativo` (worktree `.worktrees/claude-editor-educativo`), desde `a624352`. Sin merge ni push. Documento principal: [`docs/EDITOR_EDUCATIVO_2050.md`](../docs/EDITOR_EDUCATIVO_2050.md).

## Qué se entrega

1. **Editor sencillo por defecto** (barra de seis acciones, tarjeta del edificio, de la calle y de los árboles, insignia «Ciudad de referencia» / «Mi propuesta para Pereira 2050»). El modo avanzado, intacto, está en «Más opciones».
2. **Fachadas más simples:** color de fachada y cubierta con muestras y nombres («Ladrillo rojizo»), sustitución por otro edificio del catálogo, «Ver de cerca». Respeta emblemáticos e importados.
3. **Plantar árboles** con el catálogo de elementos urbanos existente: vista previa verde/roja con la razón, un clic, deshacer, guardado y recarga.
4. **Propuesta:** la referencia nunca se modifica; «Guardar propuesta» guarda ya; «Volver a la ciudad de referencia» y «Descargar copia».
5. **Calles:** quitar una calle (el tráfico deja de usarla, demostrado con prueba) y convertirla en corredor verde, ambas reversibles. Puentes y túneles protegidos.

## Verificación

- Vitest 564/564 (base 495 + 69 nuevas), `tsc --noEmit` y `eslint src tests` limpios.
- E2E nueva `tests/e2e/student-editor.spec.ts` 2/2 (Chromium con SwiftShader, 12 min): cambia una fachada, planta tres árboles, deshace/rehace, guarda, recarga y recupera todo; vuelve a la ciudad de referencia; el modo avanzado sigue disponible. Capturas en `docs/evidence/G1/EDITOR-EDUCATIVO/`.
- Verificación manual en el navegador integrado: plantado con vista previa, cambio de fachada y recarga con el árbol guardado. Un hallazgo corregido: con 720 px de alto la barra ocultaba Deshacer y Rehacer.
- Rendimiento de la validación de colocación: 5,4 → 1,9 ms con los 40.015 edificios y 9.621 vías.
- No se ha medido el rendimiento de fotogramas en la GPU objetivo.

## Decisiones que conviene revisar

- **`UrbanProject.props` (campo opcional en v3, sin subir la versión).** Es la única forma de guardar árboles puestos por el estudiante sin copiar modelos al proyecto. Una versión anterior de la aplicación los ignoraría en silencio. Si se prefiere que los rechace, hay que subir `schemaVersion` y eso requiere autorización.
- **El editor sencillo es el modo por defecto.** Las E2E anteriores arrancan en modo avanzado mediante `storageState` en `playwright.config.ts`.
- **`playwright.config.ts` acepta `E2E_PORT`** (por defecto 5173): el 5173 puede estar sirviendo otro worktree.
- **`deleteBuilding` y `deleteRoad` no cambiaron.** El editor sencillo usa `demolishBuilding` / `demolishRoadById`, que protegen emblemáticos y puentes; el avanzado conserva su comportamiento.

## Pendientes

- **Prueba real con 4 a 6 estudiantes** (protocolo en el documento principal): nada automático dice si un chico de 14 años lo entiende.
- **Contrato de la siguiente fase para calles** (no se hizo porque toca terreno, grafo o archivos reservados): recalcular el nivelado al cambiar las vías, quitar un tramo en vez de la vía entera, replanificar solo los vehículos afectados, parques estrechos con borde dentado y estado «vía retirada» en el esquema.
- Árboles procedurales de `TreesLayer` siguen sin ser editables y pueden coincidir con uno plantado.
- Sin medición de rendimiento en la GPU objetivo; sin comparación visual lado a lado referencia/propuesta.
