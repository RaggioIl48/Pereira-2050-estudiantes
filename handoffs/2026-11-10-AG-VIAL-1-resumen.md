# Resumen de lote AG-VIAL-1

Fecha: 2026-11-10 · Rama: `feat/g1-prototipo-pereira` · Commit: `e291191` · Autor: **Antigravity** · Turno saliente: **codex**

---

## 1. Qué se hizo (Tarjeta AG-V1 — Edición precisa de nodos viales)

- **Inspector de carretera enriquecido con edición de nodo ([RoadProperties.tsx](file:///c:/Users/Usuario%20Admin/Documents/Claude%20projects/Pereira%203D/src/ui/RoadProperties.tsx)):**
  - Muestra la ficha "Nodo seleccionado" con `road-node-id` (ID estable) y `road-node-order` (`index + 1 / total`).
  - Entradas de coordenadas `Posición X (m)` y `Posición Z (m)` implementadas con `NumericField` validando contra los límites del mundo (`getWorldBounds`).
  - Claves dinámicas de campo `${road.id}-${selected.node.id}-x` y `${road.id}-${selected.node.id}-z` que aseguran que cambiar de nodo con un borrador pendiente lo aplique al nodo correspondiente al desmontar.
  - Conexión con `dispatch(moveRoadNode, road.id, selected.node.id, position)`: el comando del dominio traslada automáticamente todos los nodos de intersecciones compartidas en un solo paso de store y un único registro de historial (undo/redo).
  - Manejo de selección obsoleta: si `nodeId` no existe en la vía, se oculta el editor de nodo y el botón `btn-remove-node`, preservando usable el resto del inspector de carretera.
  - Ficha de datos OSM: muestra `Túnel: Sí` (`road-tunnel`) y `Nivel OSM (layer)` (`road-layer`) en modo solo lectura cuando están definidos en la entidad `Road`.

---

## 2. Archivos modificados y nuevos

### Modificados
- `src/ui/RoadProperties.tsx` (implementación de AG-V1)
- `tests/integration/RoadProperties.test.tsx` (7 nuevos tests de integración)
- `tests/e2e/g1-road-editing.spec.ts` (nuevo escenario E2E completo)
- `docs/MANUAL_TESTS.md` (matriz de verificación manual V1 a V6)
- `docs/LIMITATIONS.md` (limitaciones técnicas documentadas)

### Nuevos
- `docs/evidence/G1/AG-VIAL-1/g1-editor-nodo-vial.png` (captura de evidencia de interfaz con nodo seleccionado y campos X/Z)
- `handoffs/2026-11-10-AG-VIAL-1-encargo.md`
- `handoffs/2026-11-10-AG-VIAL-1-preparacion.md`
- `handoffs/2026-11-10-AG-VIAL-1-resumen.md`

---

## 3. Salida de pruebas fallando primero (Test-First)

Al añadir las pruebas de integración en `tests/integration/RoadProperties.test.tsx`, se observó el fallo esperado antes de implementar:

```
 RUN  v2.1.4 C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D

 ❯ tests/integration/RoadProperties.test.tsx  (11 tests | 6 failed) 149ms
   × RoadProperties integration (G1-T11 Contract) > muestra ID estable, orden del nodo y campos X/Z al seleccionar un nodo
     → Unable to find an element by: [data-testid="road-node-editor"]
   × RoadProperties integration (G1-T11 Contract) > editar Posición X conserva Z, actualiza longitud y permite undo/redo en un paso
     → Unable to find an element by: [data-testid="road-node-x"]
   × RoadProperties integration (G1-T11 Contract) > muestra tunnel y layer (Nivel OSM) en solo lectura solo cuando están definidos
     → Unable to find an element by: [data-testid="road-tunnel"]
```

---

## 4. Última línea de cada comando de la suite completa

- `npm run typecheck`:
  `> tsc --noEmit` (código de salida 0)
- `npm run lint`:
  `> eslint src tests` (código de salida 0)
- `npm run test`:
  `Test Files  28 passed (28) | Tests  240 passed (240)`
- `npm run build`:
  `✓ built in 6.83s`
- `npx playwright test`:
  `20 passed (6.1m)`

---

## 5. Capturas de evidencia

- `docs/evidence/G1/AG-VIAL-1/g1-editor-nodo-vial.png`: capturada durante la prueba E2E demostrando la selección del nodo y los campos de edición de coordenadas `Posición X (m)` y `Posición Z (m)`.

---

## 6. Trabajo delegado a Codex

1. Revisar la implementación de AG-V1 y verificar que se adecúe al modelo de datos de carreteras.
2. Continuar con la investigación de cobertura del nuevo dataset de Pereira (2.44 × 2 km) y la preservación de atributos viales en el pipeline OSM.
