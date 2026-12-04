# Resumen de lote AG-SECTORES-2

Fecha: 2026-11-11 · Rama: `feat/g1-prototipo-pereira` · Commit: `25601d8` · Autor: **Antigravity**

---

## 1. Qué se hizo (Tarjeta AG-SECTORES-2)

- **Selector de mapas compacto ([MapSelector.tsx](file:///c:/Users/Usuario%20Admin/Documents/Claude%20projects/Pereira%203D/src/ui/MapSelector.tsx)):**
  - Opciones de cambio entre **Centro** y **Pereira ampliada**, con `aria-pressed` e identificación clara del mapa activo.
  - Nota explicativa: *"Cada mapa conserva sus propios cambios de forma independiente."*
  - Guardado previo obligatorio: al cambiar de mapa, aguarda el guardado asíncrono en la base de datos IndexedDB del mapa actual (`pereira3d` o `pereira3d-expanded`) antes de navegar.
  - Excepción para modo demo: omite el guardado si `?demo` está activo para preservar la regla de "nunca guardar demo".
  - Manejo de errores: si el guardado falla, la interfaz muestra el error (`data-testid="map-save-error"`, `role="alert"`), no navega y rehabilita los controles.
  - Prevención de clics repetidos y estado de espera con `data-testid="map-saving-status"`.
  - Helper puro `buildTargetUrl` para preservar parámetros de URL no relacionados y remover `demo`.
- **Integración en la interfaz ([Toolbox.tsx](file:///c:/Users/Usuario%20Admin/Documents/Claude%20projects/Pereira%203D/src/ui/toolbox/Toolbox.tsx)):**
  - Montado al inicio del grupo **Archivo**, manteniendo los 5 grupos estándar accesibles y ordenados.
  - Navegación fluida a sectores prioritarios (`Providencia · zona prioritaria`, `La Lorena · parque`, `Cuba`, `Pinares`, `Álamos`, `Alfonso López`) mediante los botones existentes del grupo **Lugares**.
  - La edición precisa de nodos de carretera (AG-VIAL-1) se mantiene 100 % operativa en ambos mapas.

---

## 2. Archivos modificados y nuevos

### Modificados
- `src/ui/toolbox/Toolbox.tsx`
- `handoffs/STATE.md`

### Nuevos
- `src/ui/MapSelector.tsx`
- `tests/integration/MapSelector.test.tsx`
- `tests/e2e/expanded-map-selector.spec.ts`
- `docs/evidence/G1/AG-SECTORES-2/selector-mapa-ampliada.png`
- `docs/evidence/G1/AG-SECTORES-2/sector-providencia.png`
- `docs/evidence/G1/AG-SECTORES-2/retorno-centro.png`
- `handoffs/2026-11-10-AG-SECTORES-2-resumen.md`

---

## 3. Salida de prueba fallando primero (Test-First RED)

Al crear `tests/integration/MapSelector.test.tsx`, la prueba falló antes de implementar el componente:

```
 RUN  v2.1.4 C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D

 ❯ tests/integration/MapSelector.test.tsx  (0 test)

⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/integration/MapSelector.test.tsx [ tests/integration/MapSelector.test.tsx ]
Error: Failed to resolve import "../../src/ui/MapSelector" from "tests/integration/MapSelector.test.tsx". Does the file exist?
  Plugin: vite:import-analysis
  File: C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/tests/integration/MapSelector.test.tsx:4:44
```

---

## 4. Última línea de cada comando de verificación

- `npm run typecheck`:
  `> tsc --noEmit` (código de salida 0)
- `npm run lint`:
  `> eslint src tests` (código de salida 0)
- `npm run test`:
  `Test Files  31 passed (31) | Tests  255 passed (255)`
- `npm run build`:
  `✓ built in 9.27s`
- `npx playwright test tests/e2e/expanded-map-selector.spec.ts tests/e2e/g1-road-editing.spec.ts`:
  `3 passed (1.2m)`

---

## 5. Capturas de evidencia generadas

- `docs/evidence/G1/AG-SECTORES-2/selector-mapa-ampliada.png`: muestra el selector de mapas con **Pereira ampliada** activa y el grupo Lugares con los destinos de Providencia y La Lorena.
- `docs/evidence/G1/AG-SECTORES-2/sector-providencia.png`: vista tras pulsar el botón de `Providencia · zona prioritaria`.
- `docs/evidence/G1/AG-SECTORES-2/retorno-centro.png`: vista tras volver a **Centro**, confirmando la transición limpia y la restauración de la lista de lugares histórica.

---

## 6. Siguiente paso

El selector de mapas y el flujo de navegación entre Centro y Pereira ampliada están listos y verificados. Turno devuelto a **codex** (o **Usuario** para inspección).
