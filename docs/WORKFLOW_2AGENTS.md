# Flujo de trabajo con 2 agentes — Pereira 3D

Este documento reemplaza al flujo de 5 agentes (Opus, Antigravity, OpenCode, Sonnet y usuario),
cuyos archivos (`docs/SEQUENCE.md` y `prompts/01` a `05`) se eliminaron el 2026-11-06; siguen en el
historial de Git. El spec (`specs/01-plaza-bolivar-editable-model.md`) sigue vigente. `AGENTS.md`
también, **mientras el usuario no lo enmiende (F0-T2)**: sus roles nombran a Opus y Sonnet, y las
reglas 2 y 3 dicen que solo Antigravity modifica código y que OpenCode es de solo lectura. En ese
intervalo, donde haya conflicto, vale lo más restrictivo: OpenCode no escribe código.

> **Actualización 2026-11-06 (D-014):** OpenCode pasa a ser un segundo implementador por turnos
> en cuanto el usuario enmiende `AGENTS.md`. `Turno activo` admite también `OpenCode`. El ciclo de
> este documento se mantiene; el reparto y las reglas están en `docs/roadmap/PROTOCOLO-AGENTES.md`,
> que prevalece donde este texto diga que solo Antigravity escribe código.

## Por qué cambiamos

El ciclo de 5 agentes (Opus, Antigravity, OpenCode, Sonnet, usuario) generaba informes
de 20–30 KB que cada agente releía en cada turno, multiplicando el consumo de tokens.
Para un proyecto de este tamaño pasamos a **2 agentes + coordinador**.

## Quién hace qué

| Agente | Rol | ¿Escribe código? | ¿Escribe docs? |
|---|---|---|---|
| **Claude Code** | Arquitecto + revisor técnico + decisiones de diseño | **No** | Sí (docs, handoffs, specs) |
| **Antigravity** | Implementador + correcciones + pruebas | **Sí (único)** | Sí (resúmenes, evidencia) |
| **Usuario (vos)** | Coordinador: aprueba alcance, decisiones, commits y versiones | — | — |

Regla madre que no cambia (`AGENTS.md` reglas 1 y 2): **nunca dos agentes modifican el
repositorio a la vez; solo Antigravity modifica código.** Claude Code es de solo lectura
sobre `src/` y `tests/`; solo escribe en `docs/` y `handoffs/`.

### Limitación aceptada
Con 2 agentes se pierde la auditoría independiente (OpenCode). La revisión de Claude Code
no es independiente de su propio diseño. Se asume este riesgo a cambio de menor costo.
Registrado también en `docs/LIMITATIONS.md`.

## El canal de comunicación: el repositorio

Los agentes **no comparten conversación**. El repositorio local compartido es la única
fuente de verdad. El traspaso de información se hace con tres mecanismos:

1. **`handoffs/STATE.md`** — el "baton" o testigo. Dice de quién es el turno, cuál es la
   tarea activa y qué decisiones están pendientes. **Se lee primero, siempre.**
2. **`handoffs/*.md`** — mensajes puntuales: resúmenes de los implementadores e informes de revisión. Los encargos ahora son las tarjetas de `docs/roadmap/`.
3. **Git** — `git diff` y los commits son la evidencia objetiva de lo implementado.

No se adjunta el proyecto entero a cada agente. Cada uno **lee por ruta** los archivos que
necesita.

## El testigo (baton): `handoffs/STATE.md`

Un único archivo controla el turno. Su campo `Turno activo` solo puede valer
`Claude Code`, `Antigravity` o `Usuario`.

- Un agente **solo actúa si el turno es suyo**. Si no, se detiene y avisa.
- Al terminar su trabajo, el agente actualiza `STATE.md`: cambia el turno, resume qué hizo
  y deja el siguiente paso explícito.
- Antes de escribir código, Antigravity confirma que el turno es `Antigravity`.
- Vos (usuario) sos quien pasa el turno a un agente tras aprobar.

## Ciclo de trabajo (una tarea vertical)

```
[Claude Code] diseña las tarjetas de la fase en docs/roadmap/ (tarea, archivos permitidos,
   contrato, pruebas esperadas) y las revisa al abrir la fase
   → turno: Usuario (aprueba la fase y las tarjetas, una vez por fase)
   │
[Usuario] pone Lote activo = <lote> y Turno activo = Antigravity (u OpenCode) en STATE.md
   │
[Implementador] implementa SOLO las tarjetas del lote, en orden: por cada una
   test-first, suite en verde y un commit. Al final, verifica manual y escribe un
   RESUMEN del lote en handoffs/ (lotes de 2 a 4 tarjetas; ver docs/roadmap/PROTOCOLO-AGENTES.md)
   → turno: Claude Code (revisión del lote en una pasada)
   │
[Claude Code] revisa diff + resumen + pruebas contra el spec, clasifica hallazgos
   (válido / parcial / inválido) en un informe CORTO, propone correcciones
   → turno: Usuario
   │
[Usuario] decide qué se corrige
   → turno: Antigravity (si hay correcciones)  |  cierra la tarea (si no)
```

## Reglas de bajo costo (para no repetir el problema anterior)

1. **Informes cortos y accionables**, nunca de 20–30 KB. Un hallazgo = id + archivo:línea +
   repro + impacto, en pocas líneas. Nada de volcar el archivo completo en el informe.
2. **No releer informes enteros**: cada agente lee solo los hallazgos abiertos de `STATE.md`,
   no los documentos históricos completos.
3. **Una sola pasada de revisión por tarea**, no ida y vuelta sobre cada detalle.
4. **Lecturas acotadas** (por rango de líneas), no leer archivos completos repetidamente.
5. **Sesiones temáticas**: un lote por sesión; al terminar, cerrar la conversación.
6. **El diff es la evidencia**, no una narración larga. Pegar `git diff` o `--stat`, no prosa.

## Dónde lee cada agente al empezar

**Claude Code (diseño/revisión):**
- `handoffs/STATE.md` (siempre primero)
- `AGENTS.md`, `specs/01-plaza-bolivar-editable-model.md`
- `docs/DECISIONS.md`, `docs/OPUS_ARCHITECTURE_PLAN.md`
- Para revisar: `git diff` y el último `handoffs/*-resumen.md` de Antigravity
- Su prompt de rol: `prompts/claude-code-architect-reviewer.md`

**Antigravity (implementación):**
- `handoffs/STATE.md` (siempre primero)
- `docs/roadmap/PROTOCOLO-AGENTES.md` y la tarjeta activa en `docs/roadmap/`
- `AGENTS.md`, el spec, y los archivos de `src/` que la tarjeta nombra
- Su prompt de rol: `prompts/antigravity-implementer-2agents.md`

## Git

- Rama de trabajo por funcionalidad; `main` queda para estados aprobados.
- Un commit por paso revisable, mensaje en estilo Conventional Commits.
- Commitear también los documentos de handoff y los informes (son el historial del equipo).
- Antes de pasar el turno, `git status` debe estar limpio o con cambios explicados en STATE.md.
