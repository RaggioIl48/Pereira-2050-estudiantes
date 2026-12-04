# F0 — Preparación del equipo

**Objetivo:** que los agentes puedan arrancar sin ambigüedad. Sin código de aplicación.

### F0-T1 — Aprobar decisiones ✅ Hecha el 2026-11-06
Usuario + Claude Code · S · Depende de: nada
**Contrato:** el usuario aprobó D-013…D-020 y D-1…D-8 de la remediación (ver [README](README.md)). Quedaron registradas en `docs/DECISIONS.md`; las enmiendas E-1 a E-3 del dictamen de Opus quedaron aplicadas al plan de arquitectura.

### F0-T2 — Enmendar `AGENTS.md` ✅ Hecha el 2026-11-06 (D-022)
Claude Code, a petición expresa del usuario · S · Depende de: F0-T1
**Contrato:** `AGENTS.md` contradecía el flujo: sus roles nombraban a Opus y Sonnet, y las reglas 2 y 3 decían que solo Antigravity modificaba código y que OpenCode era de solo lectura. Se enmendaron los roles y las reglas 2, 3, 4 y 14: Antigravity y OpenCode modifican código por turnos y dentro de su tarjeta; el auditor trabaja en solo lectura; Claude Code diseña y revisa.
**Hecho si:** `AGENTS.md` y el protocolo no se contradicen. ✅

### F0-T3 — Ordenar el repositorio
Usuario + Claude Code · S · Depende de: F0-T1
**Contrato:**
1. ✅ Carpeta `Pereira 3D - handoff/`: eliminada el 2026-11-06. Sus archivos eran copias, dos de ellas desactualizadas. Su guía maestra, corregida, es ahora `docs/GUIA-DEL-USUARIO.md`.
2. ✅ Eliminados el flujo de 5 agentes (`docs/SEQUENCE.md`, `prompts/01` a `05`) y sus referencias.
3. ✅ `docs/simulator-roadmap` integrada en `main` el 2026-11-06 (avance rápido).
4. Pendiente (usuario): la identidad de Git es el marcador `Tu nombre`; configurar `git config user.name` antes de más commits.
5. Spec-kit: el CLI `specify` está instalado, pero el repositorio **no** está inicializado. Recomendación: no hacerlo todavía; evaluarlo en una rama al abrir F4 con `specify init --here --integration claude`, revisando el diff antes de aceptar. Evitar `--force`.
**Hecho si:** `git status` está limpio y `main` contiene la hoja de ruta.

---

# F1 — Cerrar T1

**Objetivo:** ejecutar `reviews/REMEDIATION_PLAN_01.md`. Ese plan es el contrato y esta fase solo lo ordena en tarjetas: **no repite su contenido**; cada tarjeta indica qué líneas leer.
**Rama:** `fix/t1-remediation-01`, creada desde `main` una vez integrada la hoja de ruta. **Un commit por tarjeta** (Conventional Commits).
**Agente de toda la fase:** Antigravity, salvo F1-T7.
**Lotes (D-021):** **F1-A** = F1-T1, F1-T2, F1-T3 (interacción y campos; tocan los mismos archivos de escena y de propiedades) y **F1-B** = F1-T4, F1-T5, F1-T6 (semilla, higiene y documentación). Tras F1-A, Claude Code revisa y hay una ronda de ajuste antes de F1-B.

**Documentos de la fase (lecturas permitidas):**
- `reviews/REMEDIATION_PLAN_01.md`, **solo las líneas que cita la tarjeta**.
- `reviews/OPUS_REMEDIATION_REVIEW_01.md` §1.3 y §1.4 (líneas 42 a 76), obligatorias para F1-T1.
- `docs/OPUS_ARCHITECTURE_PLAN.md` §5.2 y §8.3, y `docs/DECISIONS.md`.
- **No** tomar como evidencia `docs/MANUAL_TESTS.md` actual: certifica pasos que no se ejecutaron (hallazgo H-06). Se rehace en F1-T6.
- No leer `reviews/OPENCODE_AUDIT_01.md` ni `reviews/SONNET_REVIEW_01.md` salvo que una tarjeta lo pida.

**Regla de oro de la fase (plan, riesgos):** las pruebas de H-01 y H-02 se escriben primero, se **demuestra que fallan** contra el código actual y no se debilita ninguna prueba existente para ponerla en verde.

---

### F1-T1 — Campos numéricos con borrador (H-01, H-02)
Antigravity · M · Depende de: nada
**Contrato:** `reviews/REMEDIATION_PLAN_01.md` líneas 49-91 (Paso 1) **más** las precisiones P-1 a P-6 y las 4 pruebas adicionales de `reviews/OPUS_REMEDIATION_REVIEW_01.md` líneas 42-76. Resumen de lo no negociable:
- Teclear no despacha nada al `projectStore`; `Enter` o `blur` confirman un solo `dispatch` si el valor es válido y distinto del actual; si es inválido, el modelo no cambia y al salir se restaura el último valor válido.
- `Esc` con borrador lo descarta **sin** deseleccionar y sin confirmar (P-1); con el campo limpio deselecciona como hoy.
- El borrador pertenece al edificio que se editaba (P-4): montar el panel con `key={building.id}`.
- Posición tecleada fuera de ±200 se rechaza; arrastrada se acota (P-5).
**Archivos:** `src/ui/BuildingProperties.tsx`, `src/ui/NumericField.tsx` (nuevo; D-5), `src/scene/SceneCanvas.tsx` (solo el manejador de `Escape`, líneas 19-24), `tests/integration/BuildingProperties.test.tsx`, `tests/e2e/t1-building-edit.spec.ts`
**Pruebas:** las tablas de integración y E2E del plan (Paso 1) más P-1, P-1 bis, P-3 y P-4. Mostrar la salida de que fallan antes de implementar.
**Hecho si:** todas pasan, los criterios 8 y 9 de `docs/OPUS_ARCHITECTURE_PLAN.md` §8.3 son verificables, y ninguna prueba existente se debilitó. Sin dependencias nuevas.

### F1-T2 — Umbral de arrastre y selección previa (H-04)
Antigravity · M · Depende de: F1-T1
**Contrato:** `reviews/REMEDIATION_PLAN_01.md` líneas 95-114 (Paso 2), con D-2 aprobada: el arrastre exige selección previa y supera 4 px. Constante única y nombrada.
**Archivos:** `src/scene/interaction/useGroundDrag.ts`, `src/scene/interaction/dragThreshold.ts` (nuevo), `tests/unit/scene/dragThreshold.test.ts` (nuevo). No hace falta tocar `vitest.config.ts`: ya incluye `tests/unit/**`.
**Pruebas:** unitarias de `exceedsDragThreshold` (0, 3, 4, 10 px, diagonal, umbral personalizado). Las comprobaciones manuales 1 a 4 del plan se **ejecutan y se anotan en el resumen**; la matriz oficial se rehace en F1-T6.
**Hecho si:** un clic con temblor no cambia `position`; el arrastre real sigue funcionando; la órbita se reactiva siempre al soltar.

### F1-T3 — Deseleccionar con clic real (H-03, S-01, S-05)
Antigravity · S · Depende de: F1-T2
**Contrato:** `reviews/REMEDIATION_PLAN_01.md` líneas 118-133 (Paso 3). Reutiliza `exceedsDragThreshold`.
**Archivos:** `src/scene/Ground.tsx`, `src/scene/SceneCanvas.tsx`
**Pruebas:** las comprobaciones manuales 1 a 6 del plan, anotadas en el resumen con el JSON del inspector.
**Hecho si:** el flujo «seleccionar → orbitar → leer el panel» conserva la selección y `Ctrl+R` no rota el edificio.

### F1-T4 — Etiquetas neutras en la semilla (H-05)
Antigravity · S · Depende de: F1-T3
**Contrato:** `reviews/REMEDIATION_PLAN_01.md` líneas 137-150 (Paso 4) con D-3 aprobada: `Volumen religioso 1`, `Volumen institucional 1`, `Volumen comercial 1`. `metadata.name` y el disclaimer se conservan.
**Archivos:** `src/seed/defaultProject.ts`, `tests/unit/seed/defaultProject.test.ts`
**Pruebas:** patrón permitido `/^Volumen (religioso|institucional|comercial) \d+$/`, y la corrección del nombre de la prueba de tamaños (S-04).
**Hecho si:** ningún texto visible nombra edificios reales y la prueba impide reintroducirlos.

### F1-T5 — Higiene previa a T2 (B-05, B-08, B-01, B-02, B-04)
Antigravity · S · Depende de: F1-T4
**Contrato:** `reviews/REMEDIATION_PLAN_01.md` líneas 154-162 (Paso 5), con D-4 aprobada (conservar `@testing-library/user-event`; retirar `@testing-library/jest-dom` si no se usa).
**Archivos:** `package.json`, `package-lock.json`, `src/domain/commands/buildings.ts`, `src/scene/BuildingMesh.tsx`, `tests/unit/domain/commands/buildings.test.ts`
**Parada obligatoria extra:** si regenerar el lockfile cambia versiones distintas de `@types/node` y `jest-dom`, detenerse e informar.
**Hecho si:** `npm ls --depth=0` y `npm run build` sin diferencias salvo lo pedido.

### F1-T6 — Documentación y verificación manual con evidencia (H-06)
Antigravity + Usuario · M · Depende de: F1-T5
**Contrato:** `reviews/REMEDIATION_PLAN_01.md` líneas 166-178 (Paso 6). Ningún paso se marca `Aprobado` sin artefacto. Si el agente no puede ejecutar un paso (p. ej. el arrastre 3D), lo registra como `No ejecutado`, no como aprobado. El usuario ejecuta personalmente el recorrido de los criterios 3 a 10.
**Archivos:** `docs/MANUAL_TESTS.md`, `docs/LIMITATIONS.md`, `docs/evidence/T1/*` (nuevo; D-6)
**Hecho si:** la matriz tiene evidencia por fila y `LIMITATIONS.md` lista lo que el plan pide (incluida la coma decimal rechazada, D-7).

### F1-T7 — Cierre de la fase
Claude Code + Usuario (auditor opcional: OpenCode, solo lectura) · S · Depende de: F1-T6
**Contrato:** sustituye al Paso 7 del plan, que citaba el flujo de 5 agentes:
1. Auditoría de OpenCode, en solo lectura, de H-01 a H-06 (`reviews/OPENCODE_AUDIT_02.md`). Recomendada: Antigravity escribió el código y Claude Code lo diseñó.
2. Revisión de Claude Code: `handoffs/<fecha>-F1-revision.md`.
3. El usuario ejecuta el recorrido manual y aprueba.
**Hecho si:** se cumple el apartado 5 de `reviews/REMEDIATION_PLAN_01.md` con esa sustitución. Integración a `main` y etiqueta `v0.1.0`, decididas por el usuario.

**Puntos de ataque:** teclear `500` lentamente en un campo con límite 200; `-` a solas en rotación; `Esc` con borrador; cambiar de edificio con un borrador pendiente; orbitar arrancando el gesto sobre un edificio seleccionado; soltar el ratón fuera de la ventana durante un arrastre.
