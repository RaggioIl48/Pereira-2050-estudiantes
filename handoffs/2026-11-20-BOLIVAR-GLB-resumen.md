# 2026-11-20 — Bolívar Desnudo de Gemini integrado (PLAZA-1)

**Autor:** Claude Code (turno de rama principal según `handoffs/STATE.md`, tarjeta PLAZA-1).
**Rama:** `claude/unity-visual-port`. Evidencia completa: `docs/evidence/G1/PLAZA-SALTO/seleccion-bolivar/README.md`.

## Qué cambió

- **El modelo.** `public/models/plaza-bolivar/bolivar-desnudo.glb` es ahora el modelo de Gemini optimizado:
  - SHA-256 `8ab1891b…41409c`; 24 516 triángulos; 1,06 MB.
  - Sin imágenes. Materiales `Bronze_6e6046` y `Stone_b5b7bb`. Salto hacia +X.
  - Etiqueta `extras.buildingId`.
  - Sale del original `modelos/bolivar-desnudo-ag/bolivar_desnudo.glb` (SHA `955493a4…647371`, intacto) con `tools/optimize_ag.py`: rotación de −90° y decimación por pieza.
- **Guarda B1** en `src/scene/RoadsLayer.tsx`.
  - `bundledBolivarShown` deja de dibujar el monumento incluido (GLB o procedural) cuando el edificio `bolivar-pedestal` tiene su propio `modelId` con modelo existente. Así hay una sola representación.
  - `BolivarMonument` delega en `BundledBolivar`. El respaldo procedural se conserva.
- **Sin cambios** en el esquema, el versionado, `ensureBolivarMonument`, el ID ni el sistema de guardado.

## Respaldo recuperable

- **El modelo anterior** (16 252 triángulos) está en Git, commit `8c5ba43`:
  ```
  git show 8c5ba43:public/models/plaza-bolivar/bolivar-desnudo.glb
  ```
  También hay una copia idéntica en `modelos/bolivar-desnudo.glb`.
- **El original de Gemini** sigue en `modelos/` **sin commit**: esa carpeta no es de Claude Code. Que entre en Git o no lo decide el usuario.

## Verificado

- **Unitarias/integración:** 396/396 (incluye `tests/unit/scene/bolivarRepresentation.test.ts`, observado en rojo y luego en verde).
- **Calidad:** `tsc --noEmit` limpio; ESLint limpio en los archivos tocados.
- **E2E `tests/e2e/plaza-monument.spec.ts`:** 2/2 con un worker (2,9 min), sobre el GLB nuevo. Cubre:
  - Vista: consulta sin mover.
  - Editar: mover, girar 15° y deshacer.
  - No se demuele.
  - Guardar y recargar.
- **Navegador (escena real):**
  - 1 grupo `model-building-bolivar-pedestal` y 0 mallas procedurales.
  - 24 516 triángulos.
  - Base exactamente al nivel del suelo (y = 4,95 m); altura 7,31 m.
  - Materiales de la biblioteca.
- **Capturas** en `seleccion-bolivar/integracion/`: peatonal de perfil, peatonal de tres cuartos, aérea y oblicua 07. En la carrera de 5 s: 0 errores, 950 draw calls.

## Hallazgo de entorno (importante para el próximo agente)

El puerto **5173 estaba ocupado por un servidor de otro worktree** (código anterior a `58fb1fc`, sin `ModelBuilding`). Como `playwright.config.ts` usa `reuseExistingServer`, las E2E corrieron contra ese código y fallaron al esperar el modelo. Eso no es una regresión. No se cerró ese servidor porque no es nuestro.

Para correr las E2E contra este checkout, levantá un servidor propio en 5174 y usá:

```powershell
node node_modules/@playwright/test/cli.js test -c docs/evidence/G1/PLAZA-SALTO/seleccion-bolivar/tools/playwright.existing-server.config.ts plaza-monument
```

## Pendiente (no verificado o decisión del coordinador)

1. **Tamaño: resuelto en un segundo commit, autorizado por el usuario.**
   - `BOLIVAR_MONUMENT_SPEC` pasa a 7,6 × 4,6 × 7,3 m, el tamaño propio del modelo, así que el inspector y el obstáculo de recorrido coinciden con lo visible.
   - `ensureBolivarMonument` (`places.ts`) actualiza al cargar los monumentos que conservan **exactamente** las medidas viejas por defecto (9,6 × 4,8 × 8,6). Mantiene su posición y su giro, y respeta cualquier otro tamaño.
   - Sin cambio de esquema ni de versión.
   - `places.ts` es de PLAZA-9, que no había empezado; el cambio se limita a esa función.
   - Hay un caso límite: quien fije a mano exactamente 9,6 × 4,8 × 8,6 recibirá el tamaño nuevo en la próxima carga.
   - El respaldo procedural (`landmarkGeometry.ts`) sigue midiendo 9,6 m y no escala con los datos, igual que antes; solo se ve mientras carga el GLB.
2. **Rendimiento A/B.** Las tres parejas alternadas con la GPU libre no se hicieron: la máquina estaba ocupada por otros agentes. Hay una sola carrera de 5 s: mediana 5,3 ms, p95 11,6 ms. No sirve como comparación.
3. **Fidelidad.**
   - Las banderas se ven ruidosas y estrechas, y la llama parece un manojo.
   - El pedestal es más corto que el real.
   - La pátina por vértice y el PBR propio se pierden con el material de biblioteca.
4. **Procedencia.** Falta la licencia por foto de las referencias del modelo de Gemini.
5. **Otras E2E.** Solo se corrió `plaza-monument`. La suite completa tenía 7 fallos previos sin atribuir (bitácora del 19/11).

## Dependencias con otros agentes

- **HERR-15a (Codex) y AG-EDIT-2 (Antigravity):** no empezaron. Sus ramas no tienen commits por encima de `10fabf8`. Si se asigna un modelo importado al monumento, la guarda B1 ya evita el doble dibujo; no la reimplementen.
- **PLAZA-9 (Antigravity) es dueño de `Landmarks`.** No se tocó: la guarda vive en `BolivarMonument`, que es de PLAZA-1. PLAZA-9 ya puede empezar, porque el monumento editable está integrado.
