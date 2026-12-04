# SALTO-1 · Lotes siguientes para Codex y Antigravity

**Fecha:** 19/11/2026 · **Autor:** Claude Code · **Origen:** pedido del coordinador (monumento movible, reemplazar edificios emblemáticos por GLB propios, modo Vista/Editar) y entrega de PS-A (`93b97ea`).
Complementa `handoffs/2026-11-19-PLAZA-SALTO-tarjetas.md` (PLAZA-5, PLAZA-8, PLAZA-9, PLAZA-10 siguen como allí) y `docs/roadmap/PROTOCOLO-AGENTES.md` (paradas obligatorias, lista común de terminado).

## Reglas de convivencia (nuevas, por lo ocurrido el 19/11)

1. **Un solo proceso pesado a la vez.** Una medición A/B con GPU y una E2E larga en paralelo dejaron la máquina sin procesos (`fork: Resource temporarily unavailable`) y cortaron una medición. Antes de una corrida de más de 5 minutos, anotarlo en `handoffs/STATE.md`; correr una sola E2E a la vez y sin `--workers` mayores de 1.
2. **Servidor de desarrollo:** `scripts/iniciar-servidor.ps1` (puerto 5173, el mismo de las E2E; si está abierto, las E2E lo reutilizan). No arrancar otro en ese puerto.
3. **Cada agente toca solo los archivos de su tarjeta.** El commit va en su rama, un commit por tarjeta, y el resumen en `handoffs/<fecha>-<lote>-resumen.md`. Claude Code revisa e integra.
4. **El modo Vista/Editar existe** (`editMode` en `src/state/editorStore.ts`). Toda prueba que edite entra a edición con el botón `btn-edit-mode` o con `enterEditMode` (`tests/e2e/helpers/editMode.ts`).

## Codex

### PS-B · PLAZA-5 y PLAZA-8
Las tarjetas están en `handoffs/2026-11-19-PLAZA-SALTO-tarjetas.md` (kiosco y mobiliario; Catedral). Siguen en el worktree `../Pereira 3D-worktrees/codex-plaza-salto`.

### PLAZA-0b — Cerrar las referencias de la plaza
Codex · S · Depende de: —
Archivos: `docs/evidence/G1/PLAZA-SALTO/REFERENCIAS.md`, `docs/evidence/G1/PLAZA-SALTO/fotos/**`.
Contrato: lo que PS-A dejó pendiente, cada fila con fuente, licencia, rumbo y punto (x, z), y clase D o E en las medidas:
- una foto que identifique el pabellón oriental (la huella OSM es solo `building=yes`: si no se puede confirmar su uso o aspecto, decirlo por escrito);
- las canecas;
- la parcela de cada fachada que aún no está asociada.
Hecho si: no queda ninguna fila sin fuente y las que no se pudieron cerrar dicen por qué.

### HERR-15a — Asignar un modelo propio a un edificio existente
Codex · S · Depende de: —
Archivos: `src/domain/commands/modelBuildings.ts`, `tests/unit/domain/commands/modelBuildings.test.ts` (nuevo).
Contexto: hoy `addModelBuilding` agrega un edificio nuevo. El coordinador quiere **reemplazar** edificios emblemáticos (con su id, huella, posición y etiqueta) por GLB que él sube. `Building.modelId` y `project.models` ya existen en el esquema 2, y `BuildingsLayer` ya omite la extrusión de los edificios con `modelId` (`src/scene/BuildingsLayer.tsx:258-398`).
Contrato (firmas fijas, porque Antigravity programa contra ellas):
- `assignBuildingModel(project, buildingId, asset: ModelAsset, dimensions?: { width: number; depth: number; height: number }): UrbanProject`
  - Registra el asset en `project.models` bajo `model_<buildingId>` (mismo patrón que `addModelBuilding`) y pone `modelId` en el edificio.
  - Conserva `id`, `position`, `rotationDeg`, `label`, `type` y `footprint`.
  - Con `dimensions`, aplica la misma validación que `updateBuilding` (`BUILDING_LIMITS`); un valor inválido no cambia nada.
  - Devuelve **la misma referencia** si el edificio no existe o no hay cambio. Un solo paso de deshacer.
- `clearBuildingModel(project, buildingId): UrbanProject`: quita `modelId` (el edificio vuelve a la extrusión) y deja el asset en `models` (la purga es HERR-4).
Pruebas (vistas fallar primero): el edificio conserva su identidad; deshacer lo restaura; guardar y cargar (`serializeProject` / `parseProject`) conserva `modelId` y `models`; dimensiones inválidas; edificio inexistente; un edificio con arquetipo de plaza (`getPlazaBuildingSpec`) acepta el modelo.
**Parada obligatoria:** si hace falta cambiar el esquema o la versión de guardado, detenerse y avisar (🔒).
Hecho si: lista común de terminado y las firmas exactamente como arriba.

## Antigravity

Trabaja en un worktree aparte, `../Pereira 3D-worktrees/antigravity-edit-ui`, rama `antigravity/edit-ui`. Lo crea Claude Code desde el último commit de la rama principal cuando el coordinador autorice el turno.

### AG-EDIT-1 — Ayuda y atajo del modo Vista/Editar
Antigravity · S · Depende de: —
Archivos: `src/ui/HelpPanel.tsx`, `src/ui/useEditShortcut.ts` (nuevo), `src/App.tsx` (solo montar el hook), `tests/integration/EditShortcut.test.tsx` (nuevo), `docs/MANUAL_TESTS.md` (una fila, estado vacío).
Contrato:
- La ayuda explica los dos modos: en **Vista** se mira y se consultan datos; en **Editar** se cambia la ciudad. Los atajos `2`, `3`, `4`, `R`, `Supr`, `Ctrl+D` y `Ctrl+Z/Y` solo valen en Editar; `1` y `Esc` valen siempre. Corrige también el hallazgo T3 de la auditoría: Demoler quita edificios **y** vías.
- La tecla `E` alterna el modo con `useEditorStore.getState().setEditMode(!editMode)`. Se ignora dentro de `input`, `textarea`, `select`, y con `Ctrl`, `Alt` o `Meta`.
Pruebas: `E` alterna; no actúa escribiendo en un campo ni con `Ctrl+E`; la ayuda menciona Editar y Vista.
Hecho si: lista común de terminado; captura de la ayuda en `docs/evidence/G1/SALTO-1/`.

### AG-EDIT-2 — «Reemplazar por modelo» en el inspector
Antigravity · M · Depende de: HERR-15a (Codex) integrado en la rama principal
Archivos: `src/ui/ReplaceWithModel.tsx` (nuevo), `src/ui/BuildingProperties.tsx` (solo montar el componente), `src/ui/ModelImport.tsx` (solo extraer, si hace falta, el helper de lectura y validación del archivo, sin cambiar su comportamiento), `tests/integration/ReplaceWithModel.test.tsx` (nuevo), `tests/e2e/replace-model.spec.ts` (nuevo), `docs/evidence/G1/SALTO-1/**`.
Contrato:
- Con un edificio seleccionado y en modo Editar, el inspector muestra **«Reemplazar por modelo…»**: abre el selector de archivos (`.glb`, hasta 10 MB), valida con las mismas funciones que `ModelImport` (`decodeModelAsset`, `inspectGlb`, `loadBuildingModel`), muestra nombre y tamaño y ofrece **Aplicar**, que llama a `assignBuildingModel(project, id, asset, dimensions)` (firma fija de HERR-15a) en un solo paso de deshacer.
- Si el edificio ya tiene modelo, el inspector ofrece **«Quitar modelo»** (`clearBuildingModel`).
- Un GLB inválido o con recursos externos muestra el error en el propio panel y **no cambia la ciudad**.
- En modo Vista el botón no se puede usar (el `fieldset` del panel ya lo deshabilita).
- No duplicar la lectura de archivos: reutilizar la de `ModelImport`.
Pruebas: aplicar y deshacer; quitar; GLB inválido; el modelo queda deshabilitado en Vista. E2E: reemplazar un edificio de la ciudad real con un GLB de prueba (`tests/helpers/modelGlb.ts`), mover y girar el edificio y ver que el modelo lo sigue, recargar y comprobar que se conserva.
Hecho si: lista común de terminado; el modelo reemplazado se ve en la escena y la extrusión del edificio no.

### PLAZA-9 y PLAZA-10
Siguen como en `handoffs/2026-11-19-PLAZA-SALTO-tarjetas.md`. **PLAZA-9 arranca cuando STATE.md diga que el monumento editable de Claude Code está integrado** (toca `Landmarks` en `RoadsLayer.tsx` y `places.ts`, que Claude Code está cambiando). PLAZA-10 va al final.

## Orden

| Agente | Ahora | Después |
|---|---|---|
| Claude Code | Monumento editable (`ensureBolivarMonument`, hito de Blender movible); causa del arranque del piloto de la Catedral; A/B completo del monumento | Revisar e integrar lo que entreguen los demás |
| Codex | PS-B (PLAZA-5, PLAZA-8) | HERR-15a, PLAZA-0b |
| Antigravity | AG-EDIT-1 | AG-EDIT-2 (tras HERR-15a), PLAZA-9 (tras el monumento editable), PLAZA-10 (al final) |

## Prompts de arranque (copiar y pegar)

### A Codex

```
Proyecto Pereira 3D. Eres el implementador de arte y dominio (Codex).
Lee, en este orden y nada más:
1. handoffs/STATE.md. Si el lote activo de codex no es PS-B, detente y avísame.
2. docs/roadmap/PROTOCOLO-AGENTES.md (secciones "Lotes" y "Paradas obligatorias").
3. handoffs/2026-11-19-SALTO-1-lotes-siguientes.md (reglas de convivencia) y las tarjetas PLAZA-5 y PLAZA-8 de handoffs/2026-11-19-PLAZA-SALTO-tarjetas.md.
4. Solo los archivos que esas tarjetas nombran.

Trabaja en el worktree ../Pereira 3D-worktrees/codex-plaza-salto (rama codex/plaza-salto). Implementa PLAZA-5 y luego PLAZA-8: prueba vista fallar primero, un commit por tarjeta (tú mismo, Conventional Commits), suite en verde. Una sola corrida pesada a la vez; avisa en STATE.md antes de una de más de 5 minutos. Si una tarjeta dispara una parada obligatoria o falla dos intentos, detente ahí y dímelo. Termina con handoffs/<fecha>-PS-B-resumen.md y el progreso en STATE.md.
Después, en lotes aparte y solo si STATE.md lo indica: HERR-15a y PLAZA-0b (están en handoffs/2026-11-19-SALTO-1-lotes-siguientes.md).
```

### A Antigravity (AG-EDIT-1)

```
Proyecto Pereira 3D. Eres el implementador de interfaz y E2E (Antigravity).
Lee, en este orden y nada más:
1. handoffs/STATE.md. Si el lote activo de Antigravity no es AG-EDIT-1, detente y avísame.
2. docs/roadmap/PROTOCOLO-AGENTES.md (secciones "Lotes" y "Paradas obligatorias").
3. handoffs/2026-11-19-SALTO-1-lotes-siguientes.md: las reglas de convivencia y la tarjeta AG-EDIT-1.
4. Solo los archivos que la tarjeta nombra.

Trabaja en el worktree ../Pereira 3D-worktrees/antigravity-edit-ui (rama antigravity/edit-ui). Implementa AG-EDIT-1: prueba vista fallar primero, un commit, suite en verde (npm run typecheck, lint, test y build), verificación en el navegador con el servidor de scripts/iniciar-servidor.ps1 y captura en docs/evidence/G1/SALTO-1/. Una sola corrida pesada a la vez. Si dispara una parada obligatoria o falla dos intentos, detente y dímelo. Termina con handoffs/<fecha>-AG-EDIT-1-resumen.md y el progreso en STATE.md.
Después, en lotes aparte y solo si STATE.md lo indica: AG-EDIT-2, PLAZA-9 y PLAZA-10.
```
