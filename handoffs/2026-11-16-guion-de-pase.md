# Guion de pase de tareas — Pereira 2050

**Uso:** sigue este orden. Cada paso dice qué pegar, qué documentos debe leer el agente y si puede correr al mismo tiempo que otro.

## Reglas que aplican a todos los pasos

1. **Un turno por checkout.** Antes de pegar un prompt, pon en `handoffs/STATE.md` el *Turno activo* y el *Lote activo* del agente que va a trabajar. Si el turno no coincide, el agente debe detenerse.
2. **Un prompt por sesión.** Abre una sesión nueva del agente, pega el prompt y espera a que termine antes de pasar al siguiente paso de su misma columna.
3. **Los documentos los lee el agente del repositorio.** No tienes que adjuntarlos. Solo pega el prompt. Si el agente no tiene acceso al repositorio, adjunta la guía y el encargo de su tarjeta.
4. **Simultáneo solo en worktrees.** Dos agentes solo trabajan a la vez si cada uno tiene su propio worktree (ver sección 3 de `handoffs/2026-11-16-plan-ejecucion-agentes.md`).
5. **E2E una a la vez.** Solo puede correr una suite Playwright; el puerto 5173 es fijo.

## Documentos que lee cada agente

Todos leen estos cuatro, en este orden, además de su encargo:

| # | Documento | Para qué |
|---|---|---|
| 1 | `handoffs/STATE.md` | Confirma que le toca el turno |
| 2 | `AGENTS.md` | Reglas del proyecto |
| 3 | `docs/roadmap/PROTOCOLO-AGENTES.md` | Lista común de terminado y paradas obligatorias |
| 4 | `docs/GUIA-VISUAL-PEREIRA-2050.md` | Guía obligatoria de arte y rendimiento (la leen todos los que tocan la ciudad) |
| 5 | Su encargo | Archivos, contrato, pruebas, criterios |

**Respuesta corta a «¿cuántos documentos pasamos?»:** el agente recibe **un** prompt pegado. Dentro del prompt van los cinco documentos en orden. Lo único que cambia de una tarea a otra es el encargo (el quinto).

## Guion

### Paso 0 · Usuario (antes de todo)

- Revisa visualmente UNITY-PORT-1 y decide si lo integras en `main`.
- Aprueba o corrige la enmienda del protocolo (ya aplicada en `PROTOCOLO-AGENTES.md`, sección «Prohibido»).
- Aprueba la arquitectura de VIDA (`docs/roadmap/VIDA-arquitectura.md`).
- Pone en STATE: Turno activo = Usuario, y sigue con el paso 1.

### Paso 1 · Codex — ZONAS-0

- **Pegar:** el prompt de la sección 11 de `handoffs/2026-11-16-ZONAS-0-encargo.md`.
- **Documentos:** los cinco de la tabla. Quinto: `handoffs/2026-11-16-ZONAS-0-encargo.md`.
- **Rama:** `codex/zonas-0`, desde `main` si el paso 0 lo integró; si no, desde `claude/unity-visual-port`.
- **Simultáneo con:** paso 1b (Antigravity, solo investigación) en su worktree.
- **Termina con:** Turno activo = Claude Code.

### Paso 1b · Antigravity — CIUDAD-VICTORIA-1, solo investigación (en paralelo con el paso 1)

- **Pegar:** el prompt de `handoffs/2026-11-16-CIUDAD-VICTORIA-1-encargo.md` (sección 8), añadiendo esta línea al final:
  > «Esta pasada es solo la sección 3 del encargo. No escribas código, pruebas ni GLB hasta que STATE te asigne la implementación.»
- **Documentos:** los cinco de la tabla. Quinto: `handoffs/2026-11-16-CIUDAD-VICTORIA-1-encargo.md`.
- **Worktree:** `antigravity/victoria-investigacion`, creado con `git worktree add`. Solo escribe en `docs/evidence/G1/CIUDAD-VICTORIA-1/`.
- **Simultáneo con:** paso 1.
- **Termina con:** `REFERENCIAS.md` listo. STATE no cambia de turno por esta pasada.

### Paso 2 · Claude Code — revisión de ZONAS-0

- **Pegar:** «Lee `handoffs/STATE.md` y revisa la rama `codex/zonas-0` contra `handoffs/2026-11-16-ZONAS-0-encargo.md`. Comprueba las pruebas de igualdad y la salida en rojo.»
- **Documentos:** STATE, el encargo, `PROTOCOLO-AGENTES.md`.
- **Después:** integra en la rama de integración y corre la suite completa.
- **Termina con:** Turno activo = Usuario, para tu revisión visual.

### Paso 3 · Codex — VIADUCTO-2

- **Pegar:** el prompt de `handoffs/2026-11-16-VIADUCTO-2-encargo.md` (sección 8).
- **Documentos:** los cinco. Quinto: `handoffs/2026-11-16-VIADUCTO-2-encargo.md`. Además, el agente lee `handoffs/2026-11-11-codex-fidelidad-viaducto.md` y `handoffs/2026-11-11-AG-VIADUCTO-1-resumen.md`, que el prompt ya nombra.
- **Rama:** `codex/viaducto-2`, desde la integración del paso 2.
- **Simultáneo con:** paso 3b, en worktrees distintos.
- **Termina con:** Turno activo = Claude Code.

### Paso 3b · Antigravity — CIUDAD-VICTORIA-1, implementación

- **Requisito:** el paso 1b terminó y tú revisaste su `REFERENCIAS.md`.
- **Pegar:** el prompt de la sección 8 del encargo, sin la línea del paso 1b.
- **Documentos:** los cinco. Quinto: el encargo de CIUDAD-VICTORIA-1.
- **Worktree:** `antigravity/ciudad-victoria-1`, desde la integración del paso 2.
- **Simultáneo con:** paso 3.
- **Termina con:** Turno activo = Claude Code.

### Paso 4 · Claude Code — revisión e integración de 3 y 3b

- **Pegar:** «Lee STATE y revisa `codex/viaducto-2` y `antigravity/ciudad-victoria-1`. Integra primero VIADUCTO-2 y después CIUDAD-VICTORIA-1.»
- **Documentos:** STATE, los dos encargos, `PROTOCOLO-AGENTES.md`.
- **Termina con:** Turno activo = Usuario.

### Paso 5 · Codex — VIDA-1

- **Estado:** el prompt de VIDA-1 **todavía no está escrito**. La tarjeta está en `docs/roadmap/VIDA-arquitectura.md`, sección 4. Hay que escribir el prompt y un encargo propio antes de este paso.
- **Documentos previstos:** los cinco, con `docs/roadmap/VIDA-arquitectura.md` como quinto.
- **Rama:** `codex/vida-1`.
- **Simultáneo con:** paso 5b, en worktree distinto.

### Paso 5b · Antigravity — HERR-1 (ayuda, avisos y cursores)

- **Estado:** HERR-1 está descrita en una fila de la auditoría (`handoffs/2026-11-16-auditoria-herramientas-y-rendimiento.md`, sección A.5). **Todavía no tiene encargo propio.**
- **Simultáneo con:** paso 5.

### Paso 6 · Claude Code — revisión de VIDA-1 y HERR-1

- Igual que el paso 4, con sus ramas.

### Paso 7 · Codex — CIRCUNVALAR-1a

- **Pegar:** el prompt de `handoffs/2026-11-16-CIRCUNVALAR-1-encargo.md` con `<1a>` y `Codex`.
- **Documentos:** los cinco. Quinto: el encargo de Circunvalar, sección 1a.
- **Requisito:** paso 6 revisado.

### Paso 8 · Antigravity — CIRCUNVALAR-1b

- **Requisito:** revisión de 7 terminada.
- **Pegar:** el mismo encargo con `<1b>` y `Antigravity`.
- **Documentos:** los cinco.

### Paso 9 · Claude Code + OpenCode — puerta de fase

- Claude Code revisa todo el lote; OpenCode audita en solo lectura.
- Tú haces la prueba manual y decides la integración en `main`.

## Huecos que quedan antes de pasar tareas

1. Prompt y encargo de **VIDA-1** (paso 5).
2. Encargo de **HERR-1** (paso 5b).
3. Encargo de **CIRCUNVALAR-1** ya existe; falta confirmar que el prompt usa `<1a>`/`<1b>` reemplazados.
